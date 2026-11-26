/**
 * Approved Commercial Configuration & Pure Math for Ilha dos Sonhos.
 * Single currency (R$), zero fake credentials, zero secrets.
 */

export const CURRENCY_CODE = 'BRL';
export const GAME_CURRENCY_SYMBOL = 'R$';
export const GOOGLE_OAUTH_WEB_CLIENT_ID = String(import.meta.env?.VITE_GOOGLE_WEB_CLIENT_ID || '').trim();

/**
 * Approved Coin Packs (single in-game currency, no VIP / no subscriptions / no 2nd currency).
 */
export const COIN_PACKS = Object.freeze([
  Object.freeze({
    id: 'pack_brisa_10k',
    skuAndroidPlay: 'ilha_coins_brisa_10000',
    skuWeb: 'web_coins_brisa_10000',
    name: 'Brisa',
    tagline: 'Impulso inicial para sua próxima expansão',
    coins: 10000,
    priceBrlCents: 490,
    priceFormatted: 'R$ 4,90',
    badge: null,
  }),
  Object.freeze({
    id: 'pack_mare_35k',
    skuAndroidPlay: 'ilha_coins_mare_35000',
    skuWeb: 'web_coins_mare_35000',
    name: 'Maré',
    tagline: 'Ótimo equilíbrio para acelerar ilhas intermediárias',
    coins: 35000,
    priceBrlCents: 1190,
    priceFormatted: 'R$ 11,90',
    badge: 'Popular',
  }),
  Object.freeze({
    id: 'pack_arquipelago_100k',
    skuAndroidPlay: 'ilha_coins_arquipelago_100000',
    skuWeb: 'web_coins_arquipelago_100000',
    name: 'Arquipélago',
    tagline: 'Grande reserva para expansões avançadas',
    coins: 100000,
    priceBrlCents: 2790,
    priceFormatted: 'R$ 27,90',
    badge: 'Melhor Valor',
  }),
  Object.freeze({
    id: 'pack_horizonte_250k',
    skuAndroidPlay: 'ilha_coins_horizonte_250000',
    skuWeb: 'web_coins_horizonte_250000',
    name: 'Horizonte',
    tagline: 'Tesouro completo para grandes administradores',
    coins: 250000,
    priceBrlCents: 5990,
    priceFormatted: 'R$ 59,90',
    badge: 'Máximo',
  }),
]);

export const COIN_PACK_BY_ID = Object.freeze(
  Object.fromEntries(COIN_PACKS.map((p) => [p.id, p])),
);

/**
 * Approved Rewarded Ads Configuration (Voluntary Boat Offers).
 * - Base per-phase rewards (1..10)
 * - Max 6 ads per rolling 24h window (86.400s)
 * - Min 6 minutes (360s) cooldown between valid completions
 * - Strict 24h accumulated coin cap = baseReward * 6 (NEVER exceeded by rounding or satisfaction multipliers!)
 */
export const REWARDED_AD_CONFIG = Object.freeze({
  maxAdsPerRolling24h: 6,
  rollingWindowSec: 86400,
  minCooldownSec: 360,
  maxConcurrentBoatOffers: 1,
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

/**
 * Staging Sandbox runtime flags.
 * Connected EXCLUSIVELY to Cloudflare Workers + D1 staging (Mercado Pago Sandbox + Resend OTP).
 * Production billing, real charges, Google Play Billing, AdMob and Web Ads remain strictly DISABLED.
 */
export const MONETIZATION_RUNTIME = Object.freeze({
  mode: 'staging_sandbox',
  backendBaseUrl: 'https://ilha-dos-sonhos-api-staging.memphicons.workers.dev',
  providers: Object.freeze({
    googlePlayBilling: false,
    webCheckout: true,
    emailOtp: true,
    admobRewarded: false,
    webHtml5Rewarded: false,
  }),
});

/**
 * Computes the strict 24h accumulated coin cap for a given phase (1..10).
 * Guaranteed invariant: final granted coins in any rolling 24h window can NEVER exceed this value.
 */
export function getStrictDailyCoinCap(phase) {
  const clampedPhase = Math.max(1, Math.min(10, Math.floor(Number(phase) || 1)));
  const base = REWARDED_AD_CONFIG.baseRewardByPhase[clampedPhase];
  return base * REWARDED_AD_CONFIG.maxAdsPerRolling24h;
}

/**
 * Computes the preview / server-side-compatible reward for one rewarded ad,
 * applying satisfaction adjustment BEFORE the strict accumulated 24h cap.
 *
 * @param {object} params
 * @param {number} params.phase - Current unlocked island count (1..10)
 * @param {number} [params.satisfaction=85] - Current park satisfaction (35..99)
 * @param {number} [params.coinsGrantedLast24h=0] - Server-confirmed ad coins already granted in rolling 24h
 * @param {number} [params.adsWatchedLast24h=0] - Server-confirmed ad count in rolling 24h
 * @returns {{ eligible: boolean, phase: number, baseReward: number, satisfactionMult: number, adjustedReward: number, finalReward: number, dailyCapCoins: number, remainingCapCoins: number, remainingAds: number }}
 */
export function computeRewardedAdQuote({
  phase,
  satisfaction = 85,
  coinsGrantedLast24h = 0,
  adsWatchedLast24h = 0,
}) {
  const clampedPhase = Math.max(1, Math.min(10, Math.floor(Number(phase) || 1)));
  const baseReward = REWARDED_AD_CONFIG.baseRewardByPhase[clampedPhase];
  const dailyCapCoins = getStrictDailyCoinCap(clampedPhase);
  const grantedSoFar = Math.max(0, Math.floor(Number(coinsGrantedLast24h) || 0));
  const countSoFar = Math.max(0, Math.floor(Number(adsWatchedLast24h) || 0));

  const remainingAds = Math.max(0, REWARDED_AD_CONFIG.maxAdsPerRolling24h - countSoFar);
  const remainingCapCoins = Math.max(0, dailyCapCoins - grantedSoFar);

  // Subtle satisfaction adjustment applied strictly BEFORE daily cap (0.95x low, 1.00x normal, 1.05x high)
  const sat = Number(satisfaction) || 85;
  const satisfactionMult = sat >= 92 ? 1.05 : sat < 70 ? 0.95 : 1.0;

  // Always round down (floor) to avoid upward rounding leaks
  const adjustedReward = Math.floor(baseReward * satisfactionMult);

  // Strict cap enforcement: NEVER exceed remainingCapCoins or dailyCapCoins
  const finalReward = remainingAds > 0 && remainingCapCoins > 0
    ? Math.max(0, Math.min(adjustedReward, remainingCapCoins))
    : 0;

  return {
    eligible: finalReward > 0 && remainingAds > 0,
    phase: clampedPhase,
    baseReward,
    satisfactionMult,
    adjustedReward,
    finalReward,
    dailyCapCoins,
    remainingCapCoins,
    remainingAds,
  };
}
