/**
 * Configurações de experiência, curva de nível e pontos de talento por nível.
 */

export const PROGRESSION_CONFIG = {
  startingLevel: 1,
  maxLevel: 60,
  talentPointsPerLevel: 2,
  xpCurve: {
    baseXp: 100,
    linearStep: 35,
    growthFactor: 1.28
  }
};

export const ENEMY_XP_REWARDS = {
  shadow_bandit: 45,
  default: 30
};

/**
 * Calcula a quantidade de XP necessária para avançar do nível atual ao próximo.
 */
export function getXpForNextLevel(level) {
  if (level >= PROGRESSION_CONFIG.maxLevel) return 0;
  const { baseXp, linearStep, growthFactor } = PROGRESSION_CONFIG.xpCurve;
  const n = Math.max(0, level - 1);
  return Math.round(baseXp * Math.pow(growthFactor, n) + n * linearStep);
}
