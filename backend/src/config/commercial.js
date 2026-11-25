/**
 * Authoritative Server-Side Commercial Rules for Ilha dos Sonhos.
 * Must stay strictly synchronized with src/monetization/config.js.
 */

export const APPROVED_PACKS = Object.freeze({
  pack_brisa_10k: Object.freeze({
    id: 'pack_brisa_10k',
    skuAndroidPlay: 'ilha_coins_brisa_10000',
    skuWeb: 'web_coins_brisa_10000',
    name: 'Brisa',
    coins: 10000,
    priceBrlCents: 490,
  }),
  pack_mare_35k: Object.freeze({
    id: 'pack_mare_35k',
    skuAndroidPlay: 'ilha_coins_mare_35000',
    skuWeb: 'web_coins_mare_35000',
    name: 'Maré',
    coins: 35000,
    priceBrlCents: 1190,
  }),
  pack_arquipelago_100k: Object.freeze({
    id: 'pack_arquipelago_100k',
    skuAndroidPlay: 'ilha_coins_arquipelago_100000',
    skuWeb: 'web_coins_arquipelago_100000',
    name: 'Arquipélago',
    coins: 100000,
    priceBrlCents: 2790,
  }),
  pack_horizonte_250k: Object.freeze({
    id: 'pack_horizonte_250k',
    skuAndroidPlay: 'ilha_coins_horizonte_250000',
    skuWeb: 'web_coins_horizonte_250000',
    name: 'Horizonte',
    coins: 250000,
    priceBrlCents: 5990,
  }),
});

export const APPROVED_AD_RULES = Object.freeze({
  maxAdsPerRolling24h: 6,
  rollingWindowMs: 24 * 60 * 60 * 1000,
  minCooldownMs: 6 * 60 * 1000,
  baseRewardByPhase: Object.freeze({
    1: 220,
    2: 420,
    3: 700,
    4: 1100,
    5: 1750,
    6: 2400,
    7: 3250,
    8: 4250,
    9: 5500,
    10: 6000,
  }),
});

export function getServerDailyCoinCap(phase) {
  const p = Math.max(1, Math.min(10, Math.floor(Number(phase) || 1)));
  return APPROVED_AD_RULES.baseRewardByPhase[p] * APPROVED_AD_RULES.maxAdsPerRolling24h;
}
