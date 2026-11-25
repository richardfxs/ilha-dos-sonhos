/**
 * Recoverable Wallet & Idempotent Server-Confirmed Transaction Architecture.
 *
 * Security & Integrity Invariants:
 * 1. NEVER trusts localStorage to validate purchases or ad rewards.
 * 2. Strictly separates local gameplay balance (save slot) from server-confirmed credits.
 * 3. NEVER uses an anonymous device-only ID as a permanent recovery mechanism;
 *    real recovery requires linking a recoverable account via the backend.
 * 4. Every confirmed server credit carries a unique serverTxId and is applied AT MOST ONCE
 *    per save slot (idempotency guard).
 * 5. In safe preparation mode (no backend/provider connected), NEVER grants fake coins
 *    or simulates purchase/ad completion.
 */

import { COIN_PACK_BY_ID, MONETIZATION_RUNTIME } from './config.js';
import { getChannelCapabilities, getDistributionChannel } from './channels.js';

const WALLET_CACHE_KEY = 'ilha-dos-sonhos-wallet-cache-v1';

export const STORE_STATES = Object.freeze({
  UNAVAILABLE: 'unavailable',
  OFFLINE: 'offline',
  PENDING_CONFIRMATION: 'pending_confirmation',
  CONFIRMED: 'confirmed',
  ERROR: 'error',
  RECOVERING: 'recovering',
});

function createDefaultCache() {
  return {
    version: 1,
    account: {
      linked: false,
      accountId: null,
      recoveryMethod: null, // 'email_magic_link' | 'google_play_games' | null
      accountHint: null,    // e.g. 'r***@email.com' (display only, never a secret)
    },
    serverConfirmedBalanceTotal: 0,
    lastSyncedAt: null,
    claimedBySlot: {}, // { [serverTxId]: slotId } prevents crediting one purchase into 2 different local save slots
    transactions: [], // Display cache only; authoritative source is always backend D1!
  };
}

export function createWalletService({
  storage = globalThis.localStorage,
  runtime = MONETIZATION_RUNTIME,
  channelOverride = null,
  isOnlineFn = () => (typeof navigator === 'undefined' ? true : navigator.onLine !== false),
  onApplyConfirmedCredit = null,
  onStateChange = null,
} = {}) {
  const channel = channelOverride || getDistributionChannel();
  const capabilities = getChannelCapabilities(channel, runtime);

  let cache = loadCache();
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
   * Idempotently applies a list of SERVER-CONFIRMED transactions (verified by backend signature/response)
   * onto the active save slot's appliedServerTxIds set.
   * Rejects any transaction without a valid serverTxId, already applied in this slot,
   * OR already claimed by another local save slot (prevents multi-slot double crediting!).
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

      // Refund adjustments must be negative; credits must be positive
      if (tx.status === 'confirmed' && amount < 0) continue;
      if (tx.status === 'refunded' && amount > 0) continue;

      appliedServerTxIdsSet.add(tx.serverTxId);
      cache.claimedBySlot[tx.serverTxId] = activeSlotId;
      appliedCount++;
      netDelta += amount;

      onApplyConfirmedCredit?.({
        serverTxId: tx.serverTxId,
        type: tx.type, // 'purchase' | 'rewarded_ad' | 'refund_adjustment'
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
   * Attempts to initiate a real purchase order.
   * NEVER mints coins or simulates completion when billing is unavailable.
   */
  async function requestPackPurchase(packId) {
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

    // Real backend checkout flow will attach here once credentials & backendBaseUrl are approved
    setStatus(
      STORE_STATES.PENDING_CONFIRMATION,
      `Aguardando confirmação oficial do pacote ${pack.name} (${pack.coins.toLocaleString('pt-BR')} moedas)...`,
    );

    return {
      ok: false,
      state: STORE_STATES.UNAVAILABLE,
      code: 'PROVIDER_NOT_CONNECTED',
    };
  }

  /**
   * Attempts to recover previous confirmed purchases from the authoritative backend.
   * Requires online connectivity + linked recoverable account + live backend.
   */
  async function recoverPurchases() {
    if (!refreshConnectivity()) {
      return { ok: false, state: STORE_STATES.OFFLINE, code: 'OFFLINE' };
    }

    if (!runtime?.backendBaseUrl) {
      setStatus(
        STORE_STATES.UNAVAILABLE,
        'Recuperação de compras indisponível enquanto o servidor oficial de carteira não estiver conectado. Nenhuma compra foi realizada neste modo.',
        'BACKEND_NOT_CONFIGURED',
      );
      return { ok: false, state: STORE_STATES.UNAVAILABLE, code: 'BACKEND_NOT_CONFIGURED' };
    }

    if (!cache.account.linked) {
      setStatus(
        STORE_STATES.RECOVERING,
        'Vincule uma conta recuperável (e-mail ou Google Play Games) para restaurar compras em outro aparelho ou após reinstalação.',
        'ACCOUNT_UNLINKED',
      );
      return { ok: false, state: STORE_STATES.RECOVERING, code: 'ACCOUNT_UNLINKED' };
    }

    setStatus(STORE_STATES.RECOVERING, 'Verificando compras confirmadas no servidor...');
    return { ok: false, state: STORE_STATES.UNAVAILABLE, code: 'BACKEND_PENDING_DEPLOY' };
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
    requestPackPurchase,
    recoverPurchases,
    reconcileServerTransactions,
  };
}
