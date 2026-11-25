/**
 * Voluntary Rewarded Ad Boat Offer System for Ilha dos Sonhos.
 *
 * Strict Guarantees:
 * - Zero heavy 3D meshes (uses lightweight 2D-projected golden emblem in worldOverlay).
 * - At most ONE active rewarded-ad indicator in the entire archipelago at a time.
 * - NEVER competes with or attaches to a boat carrying an active maritime event.
 * - NEVER interrupts gameplay or forces ads.
 * - Without a connected ad provider & backend SSV, NEVER grants coins or simulates ad completion.
 */

import * as THREE from 'three';
import { WATER_LEVEL } from '../world/island.js';
import {
  computeRewardedAdQuote,
  GAME_CURRENCY_SYMBOL,
  MONETIZATION_RUNTIME,
  REWARDED_AD_CONFIG,
} from './config.js';
import { getChannelCapabilities, getDistributionChannel } from './channels.js';

/**
 * Pure helper exported for automated tests: picks one eligible cruising boat
 * that is NOT carrying an active maritime event and avoids repeating the last boat when possible.
 */
export function selectEligibleAdBoat(cruisingBoats, activeEventBoatId, lastAdBoatId) {
  if (!Array.isArray(cruisingBoats) || cruisingBoats.length === 0) return null;
  const eligible = cruisingBoats.filter((b) => b && b.mesh && b.id && b.id !== activeEventBoatId);
  if (eligible.length === 0) return null;
  const fresh = eligible.length > 1 && lastAdBoatId
    ? eligible.filter((b) => b.id !== lastAdBoatId)
    : eligible;
  const pool = fresh.length ? fresh : eligible;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function createBoatRewardedAdSystem({
  overlayLayer,
  modalEl,
  bodyEl,
  closeBtnEl,
  getCruisingBoats,
  getActiveMaritimeEventBoatId,
  getUnlockedIslandCount,
  getSatisfaction,
  onNotify,
  runtime = MONETIZATION_RUNTIME,
  channelOverride = null,
}) {
  const channel = channelOverride || getDistributionChannel();
  const capabilities = getChannelCapabilities(channel, runtime);

  // Reusable projection vectors (zero per-frame allocations!)
  const anchorVec = new THREE.Vector3();
  const projVec = new THREE.Vector3();

  let activeOffer = null; // { boatId, vesselName, mesh, el, elapsed, duration }
  let spawnTimer = 38;
  let lastAdBoatId = null;
  let modalOpen = false;

  // Server-synced quota mirror (authoritative enforcement always lives on backend!)
  const serverQuotaMirror = {
    adsWatchedLast24h: 0,
    coinsGrantedLast24h: 0,
    lastCompletedAtMs: 0,
  };

  function getCooldownRemainingSec(nowMs = Date.now()) {
    if (!serverQuotaMirror.lastCompletedAtMs) return 0;
    const elapsedSec = Math.floor((nowMs - serverQuotaMirror.lastCompletedAtMs) / 1000);
    return Math.max(0, REWARDED_AD_CONFIG.minCooldownSec - elapsedSec);
  }

  function getCurrentQuote() {
    return computeRewardedAdQuote({
      phase: getUnlockedIslandCount?.() || 1,
      satisfaction: getSatisfaction?.() || 85,
      coinsGrantedLast24h: serverQuotaMirror.coinsGrantedLast24h,
      adsWatchedLast24h: serverQuotaMirror.adsWatchedLast24h,
    });
  }

  function createOfferBalloon(vesselName) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'world-balloon sev-ad-offer';
    el.setAttribute('aria-label', `Oportunidade voluntária de moedas em ${vesselName}`);
    el.title = `Bônus voluntário de moedas — ${vesselName}`;
    el.innerHTML = `
      <span class="wb-badge">
        <span class="wb-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><polygon points="10 8.5 16 12 10 15.5 10 8.5" fill="currentColor" stroke="none"/></svg>
        </span>
        <span class="wb-tip"></span>
      </span>
    `;
    el._lastX = -9999;
    el._lastY = -9999;

    let handledAt = 0;
    const openHandler = (e) => {
      e.stopPropagation();
      e.preventDefault();
      const now = performance.now();
      if (now - handledAt < 300) return;
      handledAt = now;
      openOfferModal();
    };
    el.addEventListener('pointerdown', openHandler);
    el.addEventListener('pointerup', (e) => e.stopPropagation());
    el.addEventListener('click', openHandler);
    overlayLayer?.appendChild(el);
    return el;
  }

  function clearActiveOffer(nextDelaySec = 55) {
    if (activeOffer) {
      activeOffer.el?.remove();
      activeOffer = null;
    }
    spawnTimer = nextDelaySec;
  }

  function spawnOfferIfEligible() {
    // STRICT: Remain completely dormant when no approved ad provider + backend SSV is configured!
    if (!capabilities.adsAvailable) return;
    if (activeOffer) return; // Strict max 1 concurrent offer!
    const quote = getCurrentQuote();
    if (!quote.eligible || getCooldownRemainingSec() > 0) {
      spawnTimer = 30;
      return;
    }

    const boats = getCruisingBoats?.() || [];
    const activeEventBoatId = getActiveMaritimeEventBoatId?.() || null;
    const picked = selectEligibleAdBoat(boats, activeEventBoatId, lastAdBoatId);
    if (!picked) {
      spawnTimer = 20;
      return;
    }

    lastAdBoatId = picked.id;
    const el = createOfferBalloon(picked.name || 'Barco do Arquipélago');
    activeOffer = {
      boatId: picked.id,
      vesselName: picked.name || 'Barco do Arquipélago',
      mesh: picked.mesh,
      el,
      elapsed: 0,
      duration: 42,
    };
  }

  function renderOfferModal() {
    if (!bodyEl) return;
    const quote = getCurrentQuote();
    const cooldownSec = getCooldownRemainingSec();
    const providerReady = capabilities.adsAvailable;
    const online = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
    const canWatch = providerReady && online && quote.eligible && cooldownSec === 0;

    let statusNote = capabilities.adsReason;
    if (!online) {
      statusNote = 'Sem conexão com a internet. Os anúncios recompensados exigem conexão ativa para validação no servidor.';
    } else if (cooldownSec > 0) {
      const m = Math.ceil(cooldownSec / 60);
      statusNote = `Intervalo de segurança ativo. Próxima oportunidade disponível em cerca de ${m} min.`;
    } else if (!quote.eligible) {
      statusNote = 'Limite diário de 6 anúncios em 24 horas atingido. Novas oportunidades serão liberadas automaticamente na janela móvel.';
    }

    bodyEl.innerHTML = `
      <div class="ad-offer-hero">
        <span class="ad-offer-kicker">OPORTUNIDADE VOLUNTÁRIA NO MAR</span>
        <div class="ad-offer-reward">+${GAME_CURRENCY_SYMBOL} ${quote.finalReward.toLocaleString('pt-BR')}</div>
        <p class="ad-offer-sub">
          Assista a um anúncio curto opcional na embarcação <strong>${activeOffer?.vesselName || 'do arquipélago'}</strong> para receber moedas confirmadas pelo servidor.
        </p>
      </div>

      <div class="ad-offer-stats">
        <div>
          <small>FASE ATUAL</small>
          <strong>Fase ${quote.phase}</strong>
        </div>
        <div>
          <small>COTA (24H MÓVEL)</small>
          <strong>${quote.remainingAds} / ${REWARDED_AD_CONFIG.maxAdsPerRolling24h}</strong>
        </div>
        <div>
          <small>TETO DIÁRIO</small>
          <strong>${GAME_CURRENCY_SYMBOL} ${quote.dailyCapCoins.toLocaleString('pt-BR')}</strong>
        </div>
      </div>

      <p class="ad-offer-status ${providerReady ? 'ok' : 'prep'}" role="status">
        ${statusNote}
      </p>

      <div class="ad-offer-actions">
        <button
          type="button"
          class="ad-watch-btn"
          id="btnWatchRewardedAd"
          ${canWatch ? '' : 'disabled aria-disabled="true"'}
        >
          ${canWatch ? `Assistir anúncio (+${GAME_CURRENCY_SYMBOL} ${quote.finalReward.toLocaleString('pt-BR')})` : 'Anúncio em preparação'}
        </button>
        <button type="button" class="ad-decline-btn" id="btnDeclineRewardedAd">Agora não</button>
      </div>
    `;

    bodyEl.querySelector('#btnWatchRewardedAd')?.addEventListener('click', () => {
      // STRICT: Never grant coins or simulate completion when provider/SSV is not active!
      if (!canWatch) {
        onNotify?.(statusNote);
        return;
      }
      onNotify?.('Aguardando confirmação oficial do provedor de anúncios.');
    });

    bodyEl.querySelector('#btnDeclineRewardedAd')?.addEventListener('click', () => {
      closeOfferModal();
      clearActiveOffer(65);
    });
  }

  function openOfferModal() {
    if (!modalEl) return;
    modalOpen = true;
    renderOfferModal();
    modalEl.classList.add('open');
    modalEl.setAttribute('aria-hidden', 'false');
  }

  function closeOfferModal() {
    if (!modalEl) return;
    modalOpen = false;
    modalEl.classList.remove('open');
    modalEl.setAttribute('aria-hidden', 'true');
  }

  closeBtnEl?.addEventListener('click', closeOfferModal);

  function update(dt, camera, width, height) {
    // STRICT: When no approved ad provider is active, keep system 100% disabled (zero balloons, zero CPU overhead).
    if (!capabilities.adsAvailable) {
      if (activeOffer) clearActiveOffer(60);
      return;
    }

    // If the boat we attached to just received a regular maritime event, yield immediately!
    const activeEventBoatId = getActiveMaritimeEventBoatId?.() || null;
    if (activeOffer && activeEventBoatId && activeOffer.boatId === activeEventBoatId) {
      clearActiveOffer(35);
    }

    if (!activeOffer) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnOfferIfEligible();
      }
      return;
    }

    activeOffer.elapsed += dt;
    if (activeOffer.elapsed >= activeOffer.duration && !modalOpen) {
      clearActiveOffer(58 + Math.random() * 24);
      return;
    }

    // Project single golden badge above the eligible boat (zero allocations)
    const pos = activeOffer.mesh.position;
    anchorVec.set(pos.x, WATER_LEVEL + 3.9, pos.z);
    projVec.copy(anchorVec).project(camera);
    const el = activeOffer.el;
    if (projVec.z > 1 || projVec.z < -1) {
      if (el.style.display !== 'none') el.style.display = 'none';
      return;
    }
    const sx = Math.round((projVec.x * 0.5 + 0.5) * width);
    const sy = Math.round((-projVec.y * 0.5 + 0.5) * height);
    if (sx < -48 || sx > width + 48 || sy < -48 || sy > height + 48) {
      if (el.style.display !== 'none') el.style.display = 'none';
      return;
    }
    if (el.style.display !== 'flex') el.style.display = 'flex';
    if (Math.abs(sx - el._lastX) >= 1 || Math.abs(sy - el._lastY) >= 1) {
      el._lastX = sx;
      el._lastY = sy;
      el.style.left = `${sx}px`;
      el.style.top = `${sy}px`;
    }
  }

  function reset() {
    closeOfferModal();
    clearActiveOffer(38);
    lastAdBoatId = null;
  }

  return {
    update,
    reset,
    openOfferModal,
    closeOfferModal,
    getActiveOffer: () => activeOffer,
    getCurrentQuote,
  };
}
