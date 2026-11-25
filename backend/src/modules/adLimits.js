/**
 * Authoritative Server-Side Rewarded Ad Limit, Cooldown & Strict Cap Validator.
 *
 * Guarantees:
 * - Rolling 24h window (86.400.000 ms), max 6 ads.
 * - Minimum 6-minute (360.000 ms) cooldown between valid completions.
 * - Satisfaction adjustment is applied BEFORE the strict accumulated cap.
 * - Accumulated granted coins in any rolling 24h window NEVER exceed baseReward * 6,
 *   regardless of rounding or satisfaction multipliers.
 */

import { APPROVED_AD_RULES, getServerDailyCoinCap } from '../config/commercial.js';

export function evaluateRewardedAdGrant({
  phase,
  satisfaction = 85,
  recentGrants = [], // [{ grantedAtMs, coinsGranted }]
  nowMs = Date.now(),
}) {
  const clampedPhase = Math.max(1, Math.min(10, Math.floor(Number(phase) || 1)));
  const clampedSat = Math.max(35, Math.min(99, Math.round(Number(satisfaction) || 85)));
  const windowStart = nowMs - APPROVED_AD_RULES.rollingWindowMs;

  const grantsInWindow = recentGrants
    .filter((g) => g && Number(g.grantedAtMs) > windowStart && Number(g.grantedAtMs) <= nowMs)
    .sort((a, b) => Number(b.grantedAtMs) - Number(a.grantedAtMs));

  const adsCount = grantsInWindow.length;
  const coinsGrantedInWindow = grantsInWindow.reduce((sum, g) => sum + Math.max(0, Math.floor(Number(g.coinsGranted) || 0)), 0);
  const dailyCapCoins = getServerDailyCoinCap(clampedPhase);

  if (adsCount >= APPROVED_AD_RULES.maxAdsPerRolling24h) {
    return {
      allowed: false,
      reason: 'DAILY_AD_COUNT_LIMIT',
      coinsToGrant: 0,
      adsCountInWindow: adsCount,
      coinsGrantedInWindow,
      dailyCapCoins,
      retryAfterSec: Math.max(1, Math.ceil((grantsInWindow[grantsInWindow.length - 1].grantedAtMs + APPROVED_AD_RULES.rollingWindowMs - nowMs) / 1000)),
    };
  }

  if (grantsInWindow.length > 0) {
    const elapsedSinceLast = nowMs - Number(grantsInWindow[0].grantedAtMs);
    if (elapsedSinceLast < APPROVED_AD_RULES.minCooldownMs) {
      return {
        allowed: false,
        reason: 'COOLDOWN_ACTIVE',
        coinsToGrant: 0,
        adsCountInWindow: adsCount,
        coinsGrantedInWindow,
        dailyCapCoins,
        retryAfterSec: Math.max(1, Math.ceil((APPROVED_AD_RULES.minCooldownMs - elapsedSinceLast) / 1000)),
      };
    }
  }

  const remainingCapCoins = Math.max(0, dailyCapCoins - coinsGrantedInWindow);
  if (remainingCapCoins <= 0) {
    return {
      allowed: false,
      reason: 'DAILY_COIN_CAP_REACHED',
      coinsToGrant: 0,
      adsCountInWindow: adsCount,
      coinsGrantedInWindow,
      dailyCapCoins,
      retryAfterSec: 3600,
    };
  }

  const baseReward = APPROVED_AD_RULES.baseRewardByPhase[clampedPhase];
  const satMult = clampedSat >= 92 ? 1.05 : clampedSat < 70 ? 0.95 : 1.0;
  // Apply satisfaction adjustment BEFORE cap, always flooring to prevent rounding overflow
  const adjusted = Math.floor(baseReward * satMult);
  const coinsToGrant = Math.max(0, Math.min(adjusted, remainingCapCoins));

  if (coinsToGrant <= 0) {
    return {
      allowed: false,
      reason: 'ZERO_GRANT_AFTER_CAP',
      coinsToGrant: 0,
      adsCountInWindow: adsCount,
      coinsGrantedInWindow,
      dailyCapCoins,
      retryAfterSec: 3600,
    };
  }

  return {
    allowed: true,
    reason: 'OK',
    phase: clampedPhase,
    satisfaction: clampedSat,
    baseReward,
    satisfactionMult: satMult,
    coinsToGrant,
    adsCountInWindow: adsCount,
    coinsGrantedInWindow,
    projectedTotalInWindow: coinsGrantedInWindow + coinsToGrant,
    dailyCapCoins,
    retryAfterSec: 0,
  };
}
