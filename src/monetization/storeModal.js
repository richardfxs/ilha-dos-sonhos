/**
 * Integrated Coin Store Modal Controller for Ilha dos Sonhos.
 * Single currency (R$), 4 approved packs, full state machine UI,
 * zero fake coin grants or simulated checkouts.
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

function getStateMeta(state) {
  switch (state) {
    case STORE_STATES.OFFLINE:
      return { tone: 'warn', badge: 'SEM CONEXÃO', title: 'Conexão necessária' };
    case STORE_STATES.PENDING_CONFIRMATION:
      return { tone: 'info', badge: 'AGUARDANDO CONFIRMAÇÃO', title: 'Processando pedido' };
    case STORE_STATES.CONFIRMED:
      return { tone: 'ok', badge: 'CONFIRMADA', title: 'Loja pronta' };
    case STORE_STATES.RECOVERING:
      return { tone: 'info', badge: 'RECUPERAÇÃO', title: 'Recuperação de compras' };
    case STORE_STATES.ERROR:
      return { tone: 'err', badge: 'ERRO', title: 'Não foi possível concluir' };
    case STORE_STATES.UNAVAILABLE:
    default:
      return { tone: 'neutral', badge: 'PREPARAÇÃO SEGURA', title: 'Compras temporariamente desativadas' };
  }
}

export function createStoreModalController({
  modalEl,
  bodyEl,
  closeBtnEl,
  walletService,
  getLocalBalance,
  getServerConfirmedCredits,
  onNotify,
}) {
  let isOpen = false;

  function render() {
    if (!bodyEl) return;
    const snap = walletService.getSnapshot();
    const stateMeta = getStateMeta(snap.storeState);
    const localBalance = Math.max(0, Math.floor(Number(getLocalBalance?.()) || 0));
    const confirmedCredits = Math.max(0, Math.floor(Number(getServerConfirmedCredits?.()) || 0));
    const canCheckout = snap.online && snap.capabilities.billingAvailable;

    const packsHtml = COIN_PACKS.map((pack) => {
      const badgeHtml = pack.badge
        ? `<span class="store-pack-badge">${escapeHtml(pack.badge)}</span>`
        : '';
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
              ${canCheckout ? '' : 'disabled aria-disabled="true"'}
            >
              ${canCheckout ? 'Comprar' : 'Indisponível'}
            </button>
          </div>
        </article>
      `;
    }).join('');

    const txHtml = snap.transactions.length > 0
      ? `<ul class="store-tx-list">${snap.transactions.slice(0, 6).map((tx) => `
          <li>
            <span>${escapeHtml(tx.label)}</span>
            <strong class="${tx.coinsDelta >= 0 ? 'pos' : 'neg'}">${tx.coinsDelta >= 0 ? '+' : ''}${GAME_CURRENCY_SYMBOL} ${Math.abs(tx.coinsDelta).toLocaleString('pt-BR')}</strong>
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

      <section class="store-recovery-box" aria-label="Carteira e recuperação de compras">
        <div class="store-recovery-head">
          <div>
            <b>Carteira e Recuperação</b>
            <small>${snap.account.linked ? `Conta vinculada: ${escapeHtml(snap.account.accountHint || 'Ativa')}` : 'Conta ainda não vinculada (vinculação será habilitada com o servidor oficial)'}</small>
          </div>
          <button type="button" class="store-secondary-btn" id="btnStoreRecover">Recuperar compras</button>
        </div>
        <div class="store-tx-section">
          <small class="store-tx-title">HISTÓRICO CONFIRMADO PELO SERVIDOR</small>
          ${txHtml}
        </div>
      </section>

      <p class="store-legal-foot">
        Moeda única do jogo (${GAME_CURRENCY_SYMBOL}). Sem assinatura, sem VIP e sem bloqueios na progressão gratuita. Compras só são creditadas após validação oficial no servidor.
      </p>
    `;

    bodyEl.querySelectorAll('.store-buy-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const packId = btn.getAttribute('data-pack-id');
        const res = await walletService.requestPackPurchase(packId);
        render();
        if (!res.ok) {
          onNotify?.(walletService.getSnapshot().statusMessage);
        }
      });
    });

    const recoverBtn = bodyEl.querySelector('#btnStoreRecover');
    if (recoverBtn) {
      recoverBtn.addEventListener('click', async () => {
        await walletService.recoverPurchases();
        render();
      });
    }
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
