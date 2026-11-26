/**
 * Recoverable Wallet & Idempotent Server-Confirmed Transaction Service.
 *
 * Security & Integrity Invariants:
 * 1. NEVER trusts localStorage or browser return URLs (?checkout=return) to grant coins.
 * 2. Strictly separates local gameplay balance (save slot) from server-confirmed credits.
 * 3. Voluntary Email OTP authentication: F2P players never need an account, and local saves
 *    are NEVER migrated automatically to commercial wallet balance.
 * 4. Every confirmed server credit carries a unique serverTxId and is applied AT MOST ONCE
 *    across all local save slots (anti-double-crediting guard).
 * 5. Session token is kept in memory / sessionStorage only (never logged or placed in URLs).
 */

import { COIN_PACK_BY_ID, MONETIZATION_RUNTIME } from './config.js';
import { getChannelCapabilities, getDistributionChannel } from './channels.js';

const WALLET_CACHE_KEY = 'ilha-dos-sonhos-wallet-cache-v1';
const SESSION_TOKEN_KEY = 'ilha-dos-sonhos-wallet-session-v1';

export const STORE_STATES = Object.freeze({
  UNAVAILABLE: 'unavailable',
  OFFLINE: 'offline',
  PENDING_CONFIRMATION: 'pending_confirmation',
  CONFIRMED: 'confirmed',
  CANCELLED: 'cancelled',
  ERROR: 'error',
  RECOVERING: 'recovering',
});

function createDefaultCache() {
  return {
    version: 1,
    account: {
      linked: false,
      accountId: null,
      recoveryMethod: null, // 'email_magic_link' | null
      accountHint: null,    // e.g. 'm***@gmail.com' (display only, never a secret)
    },
    serverConfirmedBalanceTotal: 0,
    lastSyncedAt: null,
    claimedBySlot: {}, // { [serverTxId]: slotId } prevents crediting one purchase into 2 different local save slots
    transactions: [],  // Display cache only; authoritative source is always backend D1!
  };
}

export function createWalletService({
  storage = globalThis.localStorage,
  sessionStorageRef = globalThis.sessionStorage,
  fetchFn = globalThis.fetch,
  runtime = MONETIZATION_RUNTIME,
  channelOverride = null,
  isOnlineFn = () => (typeof navigator === 'undefined' ? true : navigator.onLine !== false),
  onApplyConfirmedCredit = null,
  onStateChange = null,
} = {}) {
  const channel = channelOverride || getDistributionChannel();
  const capabilities = getChannelCapabilities(channel, runtime);
  const apiBase = String(runtime?.backendBaseUrl || '').replace(/\/+$/, '');

  let cache = loadCache();
  let sessionToken = loadSessionToken();
  let pendingOtp = null; // { challengeId, accountHint, expiresAt }
  let pendingCheckout = null; // { orderId, mpOrderId, packId, checkoutUrl }

  // If no live token exists in sessionStorage, treat session as unauthenticated until OTP sign-in
  if (!sessionToken && cache.account.linked) {
    cache.account.linked = false;
  }

  let storeState = !isOnlineFn()
    ? STORE_STATES.OFFLINE
    : capabilities.billingAvailable
      ? STORE_STATES.CONFIRMED
      : STORE_STATES.UNAVAILABLE;
  let statusMessage = !isOnlineFn()
    ? 'Sem conexão com a internet. Reconecte-se para verificar compras ou sincronizar sua carteira.'
    : capabilities.billingReason;
  let lastError = null;
  const listeners = new Set();

  function loadSessionToken() {
    try {
      const tok = sessionStorageRef?.getItem?.(SESSION_TOKEN_KEY);
      return typeof tok === 'string' && tok.includes('.') ? tok : null;
    } catch {
      return null;
    }
  }

  function saveSessionToken(tok) {
    sessionToken = tok || null;
    try {
      if (tok) sessionStorageRef?.setItem?.(SESSION_TOKEN_KEY, tok);
      else sessionStorageRef?.removeItem?.(SESSION_TOKEN_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  function loadCache() {
    try {
      const raw = storage?.getItem?.(WALLET_CACHE_KEY);
      if (!raw) return createDefaultCache();
      const parsed = JSON.parse(raw);
      return {
        version: 1,
        account: {
          linked: Boolean(parsed?.account?.linked),
          accountId: typeof parsed?.account?.accountId === 'string' ? parsed.account.accountId : null,
          recoveryMethod: typeof parsed?.account?.recoveryMethod === 'string' ? parsed.account.recoveryMethod : null,
          accountHint: typeof parsed?.account?.accountHint === 'string' ? parsed.account.accountHint : null,
        },
        serverConfirmedBalanceTotal: Math.max(0, Math.floor(Number(parsed?.serverConfirmedBalanceTotal) || 0)),
        lastSyncedAt: typeof parsed?.lastSyncedAt === 'number' ? parsed.lastSyncedAt : null,
        claimedBySlot: parsed?.claimedBySlot && typeof parsed.claimedBySlot === 'object' ? { ...parsed.claimedBySlot } : {},
        transactions: Array.isArray(parsed?.transactions) ? parsed.transactions.slice(0, 50) : [],
      };
    } catch {
      return createDefaultCache();
    }
  }

  function persistCache() {
    try {
      storage?.setItem?.(WALLET_CACHE_KEY, JSON.stringify(cache));
    } catch {
      // Ignore storage quota errors
    }
  }

  function emit() {
    const snap = getSnapshot();
    onStateChange?.(snap);
    for (const fn of listeners) fn(snap);
  }

  function setStatus(nextState, message, err = null) {
    storeState = nextState;
    statusMessage = message;
    lastError = err;
    emit();
  }

  function clearExpiredSession(reasonMsg = 'Sua sessão expirou ou foi revogada. Informe seu e-mail novamente para reconectar sua carteira.') {
    saveSessionToken(null);
    cache.account.linked = false;
    persistCache();
    setStatus(STORE_STATES.RECOVERING, reasonMsg, 'SESSION_EXPIRED');
  }

  function refreshConnectivity() {
    if (!isOnlineFn()) {
      setStatus(
        STORE_STATES.OFFLINE,
        'Sem conexão com a internet. A loja e a recuperação de compras exigem conexão ativa com o servidor.',
      );
      return false;
    }
    if (storeState === STORE_STATES.OFFLINE) {
      setStatus(
        capabilities.billingAvailable ? STORE_STATES.CONFIRMED : STORE_STATES.UNAVAILABLE,
        capabilities.billingReason,
      );
    }
    return true;
  }

  /**
   * Idempotently applies a list of SERVER-CONFIRMED transactions (returned by backend D1)
   * onto the active save slot's appliedServerTxIds set.
   * Prevents duplicate credits both inside the same slot AND across multiple local save slots!
   */
  function reconcileServerTransactions(serverTransactions, appliedServerTxIdsSet, activeSlotId = 'default') {
    if (!Array.isArray(serverTransactions) || !(appliedServerTxIdsSet instanceof Set)) {
      return { appliedCount: 0, netDelta: 0, skippedDuplicates: 0, skippedOtherSlot: 0 };
    }

    let appliedCount = 0;
    let netDelta = 0;
    let skippedDuplicates = 0;
    let skippedOtherSlot = 0;

    for (const tx of serverTransactions) {
      if (!tx || typeof tx.serverTxId !== 'string' || !tx.serverTxId.trim()) continue;
      if (tx.status !== 'confirmed' && tx.status !== 'refunded') continue;
      if (appliedServerTxIdsSet.has(tx.serverTxId)) {
        skippedDuplicates++;
        continue;
      }
      const existingSlot = cache.claimedBySlot[tx.serverTxId];
      if (existingSlot && existingSlot !== activeSlotId) {
        skippedOtherSlot++;
        continue;
      }
      if (tx.targetSlotId && tx.targetSlotId !== activeSlotId) {
        skippedOtherSlot++;
        continue;
      }

      const amount = Math.trunc(Number(tx.coinsDelta) || 0);
      if (amount === 0) continue;

      if (tx.status === 'confirmed' && amount < 0) continue;
      if (tx.status === 'refunded' && amount > 0) continue;

      appliedServerTxIdsSet.add(tx.serverTxId);
      cache.claimedBySlot[tx.serverTxId] = activeSlotId;
      appliedCount++;
      netDelta += amount;

      onApplyConfirmedCredit?.({
        serverTxId: tx.serverTxId,
        type: tx.type,
        coinsDelta: amount,
        label: tx.label || (tx.status === 'refunded' ? 'Ajuste de reembolso' : 'Crédito confirmado'),
        createdAt: tx.createdAt || Date.now(),
      });

      if (!cache.transactions.some((t) => t.serverTxId === tx.serverTxId)) {
        cache.transactions.unshift({
          serverTxId: tx.serverTxId,
          type: tx.type,
          status: tx.status,
          coinsDelta: amount,
          label: tx.label || 'Transação confirmada',
          createdAt: tx.createdAt || Date.now(),
        });
      }
    }

    if (cache.transactions.length > 50) cache.transactions.length = 50;
    if (appliedCount > 0) {
      cache.serverConfirmedBalanceTotal = Math.max(0, cache.serverConfirmedBalanceTotal + netDelta);
      cache.lastSyncedAt = Date.now();
      persistCache();
      emit();
    }

    return { appliedCount, netDelta, skippedDuplicates, skippedOtherSlot };
  }

  /**
   * Voluntary Email OTP Step 1: Request 6-digit single-use code via staging backend (Resend).
   */
  async function requestEmailOtp(email) {
    if (!refreshConnectivity()) return { ok: false, code: 'OFFLINE' };
    if (!apiBase || !runtime?.providers?.emailOtp) {
      setStatus(STORE_STATES.UNAVAILABLE, 'Autenticação por e-mail indisponível no momento.', 'OTP_DISABLED');
      return { ok: false, code: 'OTP_DISABLED' };
    }

    setStatus(STORE_STATES.RECOVERING, 'Enviando código de verificação para o seu e-mail...');
    try {
      const res = await fetchFn(`${apiBase}/v1/identity/otp/request`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: String(email || '').trim(), channel }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        const msg = data?.message || 'Não foi possível enviar o código de verificação.';
        setStatus(STORE_STATES.ERROR, msg, data?.code || `HTTP_${res.status}`);
        return { ok: false, code: data?.code || `HTTP_${res.status}`, message: msg };
      }

      pendingOtp = {
        challengeId: data.challengeId,
        accountHint: data.accountHint,
        expiresAt: data.expiresAt,
      };
      setStatus(
        STORE_STATES.RECOVERING,
        `Código de 6 dígitos enviado para ${data.accountHint} (válido por 10 minutos). Digite o código abaixo para vincular sua carteira.`,
      );
      return { ok: true, challengeId: data.challengeId, accountHint: data.accountHint };
    } catch {
      setStatus(STORE_STATES.ERROR, 'Falha de comunicação ao solicitar código de verificação.', 'NETWORK_ERROR');
      return { ok: false, code: 'NETWORK_ERROR' };
    }
  }

  /**
   * Voluntary Email OTP Step 2: Verify 6-digit code, store revocable session token,
   * optionally link active save slot (NEVER migrating local money!) and reconcile server credits.
   */
  async function verifyEmailOtp(code, { activeSlotId = null, activeSlotLabel = null, appliedServerTxIdsSet = null } = {}) {
    if (!refreshConnectivity()) return { ok: false, code: 'OFFLINE' };
    if (!pendingOtp?.challengeId) {
      setStatus(STORE_STATES.ERROR, 'Solicite um código de verificação antes de confirmar.', 'NO_PENDING_OTP');
      return { ok: false, code: 'NO_PENDING_OTP' };
    }

    setStatus(STORE_STATES.RECOVERING, 'Validando código de verificação no servidor...');
    try {
      const res = await fetchFn(`${apiBase}/v1/identity/otp/verify`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          challengeId: pendingOtp.challengeId,
          code: String(code || '').trim(),
          deviceLabel: capabilities.channelLabel,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok || !data?.sessionToken) {
        const msg = data?.code === 'OTP_MAX_ATTEMPTS_EXCEEDED'
          ? 'Limite de tentativas excedido. Solicite um novo código.'
          : data?.code === 'OTP_EXPIRED'
            ? 'Código expirado. Solicite um novo código.'
            : data?.code === 'OTP_ALREADY_USED'
              ? 'Este código já foi utilizado. Solicite um novo código.'
              : 'Código inválido. Verifique os 6 dígitos enviados ao seu e-mail.';
        if (data?.code === 'OTP_MAX_ATTEMPTS_EXCEEDED' || data?.code === 'OTP_EXPIRED' || data?.code === 'OTP_ALREADY_USED') {
          pendingOtp = null;
        }
        setStatus(STORE_STATES.ERROR, msg, data?.code || `HTTP_${res.status}`);
        return { ok: false, code: data?.code || `HTTP_${res.status}`, message: msg };
      }

      saveSessionToken(data.sessionToken);
      pendingOtp = null;
      cache.account = {
        linked: true,
        accountId: data.playerId,
        recoveryMethod: 'email_magic_link',
        accountHint: data.accountHint,
      };
      persistCache();

      if (activeSlotId) {
        await linkActiveSlot(activeSlotId, activeSlotLabel || 'Partida');
      }
      if (appliedServerTxIdsSet instanceof Set) {
        await reconcileWithServer(appliedServerTxIdsSet, activeSlotId || 'default');
      } else {
        setStatus(
          STORE_STATES.CONFIRMED,
          data.recovered
            ? `Carteira recuperada (${data.accountHint}). Saldo local preservado.`
            : `Conta vinculada (${data.accountHint}). Saldo local preservado.`,
        );
      }

      return { ok: true, recovered: Boolean(data.recovered), playerId: data.playerId, accountHint: data.accountHint };
    } catch {
      setStatus(STORE_STATES.ERROR, 'Falha de comunicação ao validar o código.', 'NETWORK_ERROR');
      return { ok: false, code: 'NETWORK_ERROR' };
    }
  }

  /**
   * Voluntarily links the active save slot ID to the player's server account (never migrates local balance).
   */
  async function linkActiveSlot(slotId, slotLabel = 'Partida') {
    if (!sessionToken || !apiBase || !slotId) return { ok: false };
    try {
      const res = await fetchFn(`${apiBase}/v1/identity/slots/link`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${sessionToken}` },
        body: JSON.stringify({ slotId, slotLabel, channel }),
      });
      if (res.status === 401) {
        clearExpiredSession();
        return { ok: false, code: 'SESSION_EXPIRED' };
      }
      return { ok: res.ok };
    } catch {
      return { ok: false, code: 'NETWORK_ERROR' };
    }
  }

  /**
   * Revokes the current session on the server and disconnects the local device cleanly
   * (local save & local gameplay balance remain 100% untouched).
   */
  async function revokeSession() {
    const tok = sessionToken;
    saveSessionToken(null);
    pendingOtp = null;
    pendingCheckout = null;
    cache.account.linked = false;
    persistCache();

    let revokeResult = { ok: !tok };
    if (tok && apiBase && isOnlineFn()) {
      try {
        const res = await fetchFn(`${apiBase}/v1/identity/session/revoke`, {
          method: 'POST',
          headers: { authorization: `Bearer ${tok}` },
        });
        const data = await res.json().catch(() => ({}));
        revokeResult = res.ok && data?.ok
          ? { ok: true }
          : { ok: false, code: data?.code || `HTTP_${res.status}` };
      } catch {
        revokeResult = { ok: false, code: 'SESSION_REVOKE_FAILED' };
      }
    } else if (tok) {
      revokeResult = { ok: false, code: 'OFFLINE' };
    }

    setStatus(
      revokeResult.ok
        ? (capabilities.billingAvailable ? STORE_STATES.CONFIRMED : STORE_STATES.UNAVAILABLE)
        : STORE_STATES.ERROR,
      revokeResult.ok
        ? 'Sessão encerrada com segurança neste dispositivo. Seu progresso local continua intacto.'
        : 'Sessão removida deste dispositivo, mas não foi possível confirmar a revogação no servidor.',
      revokeResult.ok ? null : revokeResult.code,
    );
    return revokeResult;
  }

  function acceptAuthenticatedSession(data) {
    if (!data?.ok || typeof data.playerId !== 'string' || typeof data.sessionToken !== 'string' || !data.sessionToken.includes('.')) {
      return { ok: false, code: 'INVALID_AUTH_SESSION' };
    }

    if (cache.account.accountId && cache.account.accountId !== data.playerId) {
      cache.serverConfirmedBalanceTotal = 0;
      cache.lastSyncedAt = null;
      cache.claimedBySlot = {};
      cache.transactions = [];
    }
    saveSessionToken(data.sessionToken);
    cache.account = {
      linked: true,
      accountId: data.playerId,
      recoveryMethod: 'google_oidc',
      accountHint: typeof data.accountHint === 'string' ? data.accountHint : 'Conta Google',
    };
    persistCache();
    setStatus(
      STORE_STATES.CONFIRMED,
      `Conta autenticada (${cache.account.accountHint}). Carteira e saves permanecem separados.`,
    );
    return { ok: true, playerId: data.playerId, accountHint: cache.account.accountHint };
  }

  async function fetchWithSession(path, options = {}) {
    if (!apiBase || !sessionToken || !cache.account.linked) {
      throw Object.assign(new Error('Autenticação necessária.'), { code: 'AUTH_REQUIRED' });
    }
    const res = await fetchFn(`${apiBase}${path}`, {
      ...options,
      headers: {
        ...(options.headers || {}),
        authorization: `Bearer ${sessionToken}`,
      },
    });
    if (res.status === 401) clearExpiredSession();
    return res;
  }

  /**
   * Queries authoritative backend `/v1/wallet/reconcile` and applies any newly confirmed
   * purchases or refunds idempotently. NEVER trusts browser return URLs alone!
   */
  async function reconcileWithServer(appliedServerTxIdsSet, activeSlotId = 'default') {
    if (!refreshConnectivity()) return { ok: false, state: STORE_STATES.OFFLINE, code: 'OFFLINE' };
    if (!apiBase) {
      setStatus(STORE_STATES.UNAVAILABLE, 'Servidor de carteira não configurado.', 'BACKEND_NOT_CONFIGURED');
      return { ok: false, state: STORE_STATES.UNAVAILABLE, code: 'BACKEND_NOT_CONFIGURED' };
    }
    if (!sessionToken || !cache.account.linked) {
      setStatus(
        STORE_STATES.RECOVERING,
        'Vincule seu e-mail por código OTP abaixo para sincronizar ou recuperar compras confirmadas.',
        'ACCOUNT_UNLINKED',
      );
      return { ok: false, state: STORE_STATES.RECOVERING, code: 'ACCOUNT_UNLINKED' };
    }

    setStatus(STORE_STATES.RECOVERING, 'Consultando transações confirmadas no servidor...');
    try {
      const res = await fetchFn(`${apiBase}/v1/wallet/reconcile`, {
        method: 'POST',
        headers: { authorization: `Bearer ${sessionToken}` },
      });
      if (res.status === 401) {
        clearExpiredSession();
        return { ok: false, state: STORE_STATES.RECOVERING, code: 'SESSION_EXPIRED' };
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        setStatus(STORE_STATES.ERROR, 'Não foi possível consultar a carteira no servidor agora.', data?.code || `HTTP_${res.status}`);
        return { ok: false, state: STORE_STATES.ERROR, code: data?.code || `HTTP_${res.status}` };
      }

      const serverTxs = Array.isArray(data.transactions) ? data.transactions : [];
      const rec = reconcileServerTransactions(serverTxs, appliedServerTxIdsSet, activeSlotId);
      cache.lastSyncedAt = Date.now();
      persistCache();

      if (rec.appliedCount > 0 && rec.netDelta > 0) {
        pendingCheckout = null;
        setStatus(
          STORE_STATES.CONFIRMED,
          `Pagamento confirmado pelo servidor! +R$ ${rec.netDelta.toLocaleString('pt-BR')} adicionados à sua carteira.`,
        );
      } else if (rec.appliedCount > 0 && rec.netDelta < 0) {
        setStatus(
          STORE_STATES.CONFIRMED,
          `Reembolso/estorno reconciliado pelo servidor (R$ ${rec.netDelta.toLocaleString('pt-BR')}).`,
        );
      } else if (pendingCheckout) {
        setStatus(
          STORE_STATES.PENDING_CONFIRMATION,
          'Pagamento ainda aguardando confirmação oficial do Mercado Pago. Clique em "Verificar confirmação" em instantes.',
        );
      } else {
        setStatus(
          STORE_STATES.CONFIRMED,
          'Carteira sincronizada com o servidor. Nenhum crédito pendente para aplicar neste save.',
        );
      }

      return { ok: true, state: storeState, ...rec };
    } catch {
      setStatus(STORE_STATES.ERROR, 'Falha de conexão ao sincronizar a carteira com o servidor.', 'NETWORK_ERROR');
      return { ok: false, state: STORE_STATES.ERROR, code: 'NETWORK_ERROR' };
    }
  }

  /**
   * Initiates a real Mercado Pago Sandbox Order via `/v1/billing/web/checkout`.
   * Sends ONLY `{ packId, targetSlotId }` — NEVER price, coins, or status!
   * NEVER mints coins locally!
   */
  async function requestPackPurchase(packId, { targetSlotId = null } = {}) {
    const pack = COIN_PACK_BY_ID[packId];
    if (!pack) {
      setStatus(STORE_STATES.ERROR, 'Pacote de moedas inválido.', 'INVALID_PACK');
      return { ok: false, state: STORE_STATES.ERROR, code: 'INVALID_PACK' };
    }

    if (!refreshConnectivity()) {
      return { ok: false, state: STORE_STATES.OFFLINE, code: 'OFFLINE' };
    }

    if (!capabilities.billingAvailable) {
      setStatus(STORE_STATES.UNAVAILABLE, capabilities.billingReason, 'BILLING_DISABLED');
      return { ok: false, state: STORE_STATES.UNAVAILABLE, code: 'BILLING_DISABLED' };
    }

    if (!sessionToken || !cache.account.linked) {
      setStatus(
        STORE_STATES.RECOVERING,
        `Para comprar o pacote ${pack.name} com recuperação garantida, informe seu e-mail abaixo e confirme o código OTP.`,
        'AUTH_REQUIRED',
      );
      return { ok: false, state: STORE_STATES.RECOVERING, code: 'AUTH_REQUIRED' };
    }

    setStatus(
      STORE_STATES.PENDING_CONFIRMATION,
      `Criando pedido seguro do pacote ${pack.name} (${pack.coins.toLocaleString('pt-BR')} moedas)...`,
    );

    try {
      const res = await fetchFn(`${apiBase}/v1/billing/web/checkout`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          packId: pack.id,
          ...(targetSlotId ? { targetSlotId } : {}),
        }),
      });

      if (res.status === 401) {
        clearExpiredSession();
        return { ok: false, state: STORE_STATES.RECOVERING, code: 'SESSION_EXPIRED' };
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok || !data?.checkoutUrl) {
        const msg = data?.message || 'Não foi possível iniciar o checkout no Mercado Pago Sandbox.';
        setStatus(STORE_STATES.ERROR, msg, data?.code || `HTTP_${res.status}`);
        return { ok: false, state: STORE_STATES.ERROR, code: data?.code || `HTTP_${res.status}`, message: msg };
      }

      pendingCheckout = {
        orderId: data.orderId,
        mpOrderId: data.mpOrderId,
        packId: pack.id,
        checkoutUrl: data.checkoutUrl,
      };

      setStatus(
        STORE_STATES.PENDING_CONFIRMATION,
        `Pedido ${pack.name} criado em Sandbox. Conclua o pagamento na aba do Mercado Pago e clique em "Verificar confirmação" — moedas só são liberadas após aprovação no servidor.`,
      );

      return {
        ok: true,
        state: STORE_STATES.PENDING_CONFIRMATION,
        orderId: data.orderId,
        mpOrderId: data.mpOrderId,
        checkoutUrl: data.checkoutUrl,
      };
    } catch {
      setStatus(STORE_STATES.ERROR, 'Erro de conexão ao criar pedido no servidor.', 'NETWORK_ERROR');
      return { ok: false, state: STORE_STATES.ERROR, code: 'NETWORK_ERROR' };
    }
  }

  /**
   * Handles browser return parameters (`?checkout=return|pending|failure`) safely.
   * CRITICAL: NEVER grants coins based on URL parameters — ONLY reconciles with the backend!
   */
  async function handleCheckoutReturnParam(checkoutParam, appliedServerTxIdsSet, activeSlotId = 'default') {
    const clean = String(checkoutParam || '').toLowerCase();
    if (clean === 'failure' || clean === 'cancelled') {
      pendingCheckout = null;
      setStatus(
        STORE_STATES.CANCELLED,
        'Pagamento cancelado ou recusado no Mercado Pago. Nenhuma moeda foi creditada.',
      );
      return { ok: true, state: STORE_STATES.CANCELLED, credited: false };
    }
    if (clean === 'pending') {
      setStatus(
        STORE_STATES.PENDING_CONFIRMATION,
        'Pagamento pendente no Mercado Pago. As moedas serão creditadas somente após aprovação confirmada pelo servidor.',
      );
      if (sessionToken && appliedServerTxIdsSet instanceof Set) {
        return reconcileWithServer(appliedServerTxIdsSet, activeSlotId);
      }
      return { ok: true, state: STORE_STATES.PENDING_CONFIRMATION, credited: false };
    }
    if (clean === 'return' || clean === 'success') {
      setStatus(
        STORE_STATES.PENDING_CONFIRMATION,
        'Retorno do checkout detectado. Validando confirmação oficial no servidor...',
      );
      if (sessionToken && appliedServerTxIdsSet instanceof Set) {
        return reconcileWithServer(appliedServerTxIdsSet, activeSlotId);
      }
      return { ok: true, state: STORE_STATES.PENDING_CONFIRMATION, credited: false };
    }
    return { ok: false, state: storeState, credited: false };
  }

  async function recoverPurchases(appliedServerTxIdsSet = null, activeSlotId = 'default') {
    if (appliedServerTxIdsSet instanceof Set) {
      return reconcileWithServer(appliedServerTxIdsSet, activeSlotId);
    }
    if (!refreshConnectivity()) {
      return { ok: false, state: STORE_STATES.OFFLINE, code: 'OFFLINE' };
    }
    if (!apiBase) {
      setStatus(
        STORE_STATES.UNAVAILABLE,
        'Recuperação de compras indisponível enquanto o servidor oficial de carteira não estiver conectado.',
        'BACKEND_NOT_CONFIGURED',
      );
      return { ok: false, state: STORE_STATES.UNAVAILABLE, code: 'BACKEND_NOT_CONFIGURED' };
    }
    if (!sessionToken || !cache.account.linked) {
      setStatus(
        STORE_STATES.RECOVERING,
        'Vincule uma conta recuperável por e-mail OTP para restaurar compras em outro aparelho ou após reinstalação.',
        'ACCOUNT_UNLINKED',
      );
      return { ok: false, state: STORE_STATES.RECOVERING, code: 'ACCOUNT_UNLINKED' };
    }
    setStatus(STORE_STATES.RECOVERING, 'Verificando compras confirmadas no servidor...');
    return { ok: false, state: STORE_STATES.RECOVERING, code: 'SLOT_SET_REQUIRED' };
  }

  function getSnapshot() {
    return {
      mode: runtime.mode,
      channel,
      capabilities,
      online: isOnlineFn(),
      storeState,
      statusMessage,
      lastError,
      account: { ...cache.account },
      hasActiveSession: Boolean(sessionToken && cache.account.linked),
      pendingOtp: pendingOtp ? { ...pendingOtp } : null,
      pendingCheckout: pendingCheckout ? { ...pendingCheckout } : null,
      serverConfirmedBalanceTotal: cache.serverConfirmedBalanceTotal,
      lastSyncedAt: cache.lastSyncedAt,
      transactions: cache.transactions.slice(0, 20),
    };
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  return {
    getSnapshot,
    subscribe,
    refreshConnectivity,
    requestEmailOtp,
    verifyEmailOtp,
    linkActiveSlot,
    revokeSession,
    acceptAuthenticatedSession,
    fetchWithSession,
    requestPackPurchase,
    reconcileWithServer,
    handleCheckoutReturnParam,
    recoverPurchases,
    reconcileServerTransactions,
  };
}
