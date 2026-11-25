/**
 * Integrated Coin Store Modal Controller for Ilha dos Sonhos.
 *
 * Features:
 * - 4 approved coin packs (Brisa 10k / R$ 4,90, Maré 35k / R$ 11,90, Arquipélago 100k / R$ 27,90, Horizonte 250k / R$ 59,90).
 * - Single currency (R$), NO 2nd currency, NO VIP, NO subscriptions, NO remove-ads option.
 * - Voluntary Email OTP authentication & wallet recovery (F2P players never need an account).
 * - Complete payment state UI: pendente, aprovado, cancelado, erro, offline, indisponível, recuperação.
 * - Connected exclusively to Cloudflare Workers + D1 staging & Mercado Pago Sandbox (no real charges).
 */

import { COIN_PACKS, GAME_CURRENCY_SYMBOL } from './config.js';
import { STORE_STATES } from './wallet.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function getStateMeta(state, isSandbox) {
  switch (state) {
    case STORE_STATES.OFFLINE:
      return { tone: 'warn', badge: 'SEM CONEXÃO', title: 'Conexão necessária' };
    case STORE_STATES.PENDING_CONFIRMATION:
      return { tone: 'info', badge: 'PAGAMENTO PENDENTE', title: 'Aguardando confirmação oficial' };
    case STORE_STATES.CONFIRMED:
      return {
        tone: 'ok',
        badge: isSandbox ? 'HOMOLOGAÇÃO SANDBOX' : 'LOJA PRONTA',
        title: isSandbox ? 'Mercado Pago Sandbox (sem cobrança real)' : 'Carteira sincronizada',
      };
    case STORE_STATES.CANCELLED:
      return { tone: 'warn', badge: 'CANCELADO', title: 'Pagamento cancelado ou recusado' };
    case STORE_STATES.RECOVERING:
      return { tone: 'info', badge: 'CONTA E RECUPERAÇÃO', title: 'Vinculação voluntária por e-mail' };
    case STORE_STATES.ERROR:
      return { tone: 'err', badge: 'ERRO', title: 'Não foi possível concluir' };
    case STORE_STATES.UNAVAILABLE:
    default:
      return { tone: 'neutral', badge: 'INDISPONÍVEL', title: 'Compras indisponíveis neste canal' };
  }
}

export function createStoreModalController({
  modalEl,
  bodyEl,
  closeBtnEl,
  walletService,
  getLocalBalance,
  getServerConfirmedCredits,
  getActiveSlotId,
  getActiveSlotName,
  getAppliedServerTxIds,
  onNotify,
}) {
  let isOpen = false;
  let busy = false;
  let emailDraft = '';

  function openExternalCheckout(url) {
    if (!url || !String(url).startsWith('https://')) return;
    try {
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch {
      window.location.href = url;
    }
  }

  function render() {
    if (!bodyEl) return;
    const snap = walletService.getSnapshot();
    const isSandbox = snap.mode === 'staging_sandbox';
    const stateMeta = getStateMeta(snap.storeState, isSandbox);
    const localBalance = Math.max(0, Math.floor(Number(getLocalBalance?.()) || 0));
    const confirmedCredits = Math.max(0, Math.floor(Number(getServerConfirmedCredits?.()) || 0));
    const canStartCheckout = snap.online && snap.capabilities.billingAvailable && !busy;

    const packsHtml = COIN_PACKS.map((pack) => {
      const badgeHtml = pack.badge
        ? `<span class="store-pack-badge">${escapeHtml(pack.badge)}</span>`
        : '';
      const btnLabel = !snap.capabilities.billingAvailable
        ? 'Indisponível'
        : !snap.hasActiveSession
          ? 'Vincular e Comprar'
          : isSandbox
            ? 'Testar (Sandbox)'
            : 'Comprar';

      return `
        <article class="store-pack-card">
          ${badgeHtml}
          <div class="store-pack-head">
            <strong>${escapeHtml(pack.name)}</strong>
            <span class="store-pack-coins">${GAME_CURRENCY_SYMBOL} ${pack.coins.toLocaleString('pt-BR')}</span>
          </div>
          <p class="store-pack-desc">${escapeHtml(pack.tagline)}</p>
          <div class="store-pack-foot">
            <span class="store-pack-price">${escapeHtml(pack.priceFormatted)}</span>
            <button
              type="button"
              class="store-buy-btn"
              data-pack-id="${escapeHtml(pack.id)}"
              ${canStartCheckout ? '' : 'disabled aria-disabled="true"'}
            >
              ${btnLabel}
            </button>
          </div>
        </article>
      `;
    }).join('');

    const pendingCheckoutHtml = snap.pendingCheckout
      ? `
        <div class="store-pending-box">
          <div>
            <b>Pedido em andamento (${escapeHtml(snap.pendingCheckout.orderId)})</b>
            <small>Conclua o checkout Sandbox e clique em verificar — moedas só são creditadas após confirmação do servidor.</small>
          </div>
          <div class="store-pending-actions">
            <button type="button" class="store-secondary-btn" id="btnReopenCheckout">Abrir Checkout</button>
            <button type="button" class="store-buy-btn" id="btnVerifyPending" ${busy ? 'disabled' : ''}>Verificar confirmação</button>
          </div>
        </div>
      `
      : '';

    const accountHtml = snap.hasActiveSession
      ? `
        <div class="store-recovery-head">
          <div>
            <b>Carteira Vinculada (${escapeHtml(snap.account.accountHint || 'Ativa')})</b>
            <small>Save atual preservado sem migração automática do saldo local.</small>
          </div>
          <div class="store-account-btns">
            <button type="button" class="store-secondary-btn" id="btnStoreRecover" ${busy ? 'disabled' : ''}>Verificar / Recuperar</button>
            <button type="button" class="store-ghost-btn" id="btnStoreLogout" ${busy ? 'disabled' : ''}>Sair</button>
          </div>
        </div>
      `
      : `
        <div class="store-recovery-head">
          <div>
            <b>Conta Opcional (E-mail OTP)</b>
            <small>Jogue 100% grátis sem conta. Vincule apenas se quiser comprar moedas ou recuperar compras em outro aparelho.</small>
          </div>
        </div>
        <div class="store-otp-form">
          <div class="store-otp-row">
            <input
              type="email"
              id="storeOtpEmail"
              class="store-input"
              placeholder="seuemail@exemplo.com"
              value="${escapeHtml(emailDraft)}"
              autocomplete="email"
              ${busy ? 'disabled' : ''}
            />
            <button type="button" class="store-secondary-btn" id="btnSendOtp" ${busy || !snap.online ? 'disabled' : ''}>
              ${snap.pendingOtp ? 'Reenviar código' : 'Enviar código'}
            </button>
          </div>
          ${snap.pendingOtp ? `
            <div class="store-otp-row">
              <input
                type="text"
                id="storeOtpCode"
                class="store-input"
                inputmode="numeric"
                maxlength="6"
                placeholder="Código de 6 dígitos"
                autocomplete="one-time-code"
                ${busy ? 'disabled' : ''}
              />
              <button type="button" class="store-buy-btn" id="btnVerifyOtp" ${busy || !snap.online ? 'disabled' : ''}>
                Confirmar código
              </button>
            </div>
          ` : ''}
        </div>
      `;

    const txHtml = snap.transactions.length > 0
      ? `<ul class="store-tx-list">${snap.transactions.slice(0, 8).map((tx) => `
          <li>
            <span>${escapeHtml(tx.label)}</span>
            <strong class="${tx.coinsDelta >= 0 ? 'pos' : 'neg'}">${tx.coinsDelta >= 0 ? '+' : '-'}${GAME_CURRENCY_SYMBOL} ${Math.abs(tx.coinsDelta).toLocaleString('pt-BR')}</strong>
          </li>
        `).join('')}</ul>`
      : '<p class="store-empty-note">Nenhuma transação confirmada pelo servidor registrada nesta conta.</p>';

    bodyEl.innerHTML = `
      <div class="store-status-banner tone-${stateMeta.tone}" role="status" aria-live="polite">
        <div class="store-status-head">
          <span class="store-status-pill">${stateMeta.badge}</span>
          <span class="store-channel-pill">${escapeHtml(snap.capabilities.channelLabel)}</span>
        </div>
        <strong>${escapeHtml(stateMeta.title)}</strong>
        <p>${escapeHtml(snap.statusMessage)}</p>
      </div>

      ${pendingCheckoutHtml}

      <div class="store-balance-grid">
        <div class="store-balance-box">
          <small>SALDO LOCAL DO PARQUE</small>
          <strong>${GAME_CURRENCY_SYMBOL} ${localBalance.toLocaleString('pt-BR')}</strong>
        </div>
        <div class="store-balance-box">
          <small>CRÉDITOS CONFIRMADOS (SERVIDOR)</small>
          <strong>${GAME_CURRENCY_SYMBOL} ${confirmedCredits.toLocaleString('pt-BR')}</strong>
        </div>
      </div>

      <div class="store-packs-grid" aria-label="Pacotes de moedas aprovados">
        ${packsHtml}
      </div>

      <section class="store-recovery-box" aria-label="Carteira, autenticação voluntária e histórico">
        ${accountHtml}
        <div class="store-tx-section">
          <small class="store-tx-title">HISTÓRICO CONFIRMADO PELO SERVIDOR</small>
          ${txHtml}
        </div>
      </section>

      <p class="store-legal-foot">
        Moeda única do jogo (${GAME_CURRENCY_SYMBOL}). Sem assinatura, sem VIP, sem opção de remover anúncios e sem bloqueios na progressão gratuita. ${isSandbox ? 'Ambiente Sandbox: nenhuma cobrança real é efetuada.' : ''}
      </p>
    `;

    // Pack purchase buttons
    bodyEl.querySelectorAll('.store-buy-btn[data-pack-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (busy) return;
        const packId = btn.getAttribute('data-pack-id');
        busy = true;
        render();
        const res = await walletService.requestPackPurchase(packId, {
          targetSlotId: getActiveSlotId?.() || null,
        });
        busy = false;
        render();
        if (res.ok && res.checkoutUrl) {
          openExternalCheckout(res.checkoutUrl);
          onNotify?.('Checkout Sandbox aberto. Conclua o pagamento e clique em "Verificar confirmação".');
        } else if (res.code === 'AUTH_REQUIRED') {
          bodyEl.querySelector('#storeOtpEmail')?.focus();
          onNotify?.('Vincule seu e-mail por código OTP para continuar.');
        } else if (!res.ok) {
          onNotify?.(walletService.getSnapshot().statusMessage);
        }
      });
    });

    // Pending checkout actions
    bodyEl.querySelector('#btnReopenCheckout')?.addEventListener('click', () => {
      const url = walletService.getSnapshot().pendingCheckout?.checkoutUrl;
      if (url) openExternalCheckout(url);
    });

    bodyEl.querySelector('#btnVerifyPending')?.addEventListener('click', async () => {
      if (busy) return;
      busy = true;
      render();
      const res = await walletService.reconcileWithServer(getAppliedServerTxIds?.(), getActiveSlotId?.() || 'default');
      busy = false;
      render();
      onNotify?.(walletService.getSnapshot().statusMessage);
      return res;
    });

    // Email OTP request & verify
    const emailInput = bodyEl.querySelector('#storeOtpEmail');
    emailInput?.addEventListener('input', () => { emailDraft = emailInput.value; });

    bodyEl.querySelector('#btnSendOtp')?.addEventListener('click', async () => {
      if (busy) return;
      const email = emailInput?.value?.trim() || '';
      emailDraft = email;
      busy = true;
      render();
      await walletService.requestEmailOtp(email);
      busy = false;
      render();
      bodyEl.querySelector('#storeOtpCode')?.focus();
    });

    bodyEl.querySelector('#btnVerifyOtp')?.addEventListener('click', async () => {
      if (busy) return;
      const code = bodyEl.querySelector('#storeOtpCode')?.value?.trim() || '';
      busy = true;
      render();
      const res = await walletService.verifyEmailOtp(code, {
        activeSlotId: getActiveSlotId?.() || null,
        activeSlotLabel: getActiveSlotName?.() || 'Partida',
        appliedServerTxIdsSet: getAppliedServerTxIds?.() || null,
      });
      busy = false;
      render();
      if (res.ok) {
        emailDraft = '';
        onNotify?.(walletService.getSnapshot().statusMessage);
      }
    });

    // Recover / sync & logout
    bodyEl.querySelector('#btnStoreRecover')?.addEventListener('click', async () => {
      if (busy) return;
      busy = true;
      render();
      await walletService.reconcileWithServer(getAppliedServerTxIds?.(), getActiveSlotId?.() || 'default');
      busy = false;
      render();
      onNotify?.(walletService.getSnapshot().statusMessage);
    });

    bodyEl.querySelector('#btnStoreLogout')?.addEventListener('click', async () => {
      if (busy) return;
      busy = true;
      render();
      await walletService.revokeSession();
      busy = false;
      render();
      onNotify?.('Sessão da carteira encerrada.');
    });
  }

  function open() {
    if (!modalEl) return;
    isOpen = true;
    walletService.refreshConnectivity();
    render();
    modalEl.classList.add('open');
    modalEl.setAttribute('aria-hidden', 'false');
  }

  function close() {
    if (!modalEl) return;
    isOpen = false;
    modalEl.classList.remove('open');
    modalEl.setAttribute('aria-hidden', 'true');
  }

  closeBtnEl?.addEventListener('click', close);
  walletService.subscribe(() => {
    if (isOpen) render();
  });

  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => {
      walletService.refreshConnectivity();
      if (isOpen) render();
    });
    window.addEventListener('offline', () => {
      walletService.refreshConnectivity();
      if (isOpen) render();
    });
  }

  return {
    open,
    close,
    render,
    isOpen: () => isOpen,
  };
}
