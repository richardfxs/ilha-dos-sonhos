import { PROGRESSION_CONFIG, ENEMY_XP_REWARDS, getXpForNextLevel } from './ProgressionConfig.js';

/**
 * Sistema modular de Experiência (XP), Níveis e pontos da Árvore de Talentos.
 * Desacoplado de DOM/renderização via EventBus.
 */
export class ProgressionSystem {
  constructor(bus) {
    this.bus = bus;
    this.level = PROGRESSION_CONFIG.startingLevel;
    this.currentXp = 0;
    this.totalXp = 0;
    this.xpToNextLevel = getXpForNextLevel(this.level);
    this.availableTalentPoints = 0;
    this._rewardedDeaths = new Set();

    this.bus.on('combat:enemyDied', (payload) => this._onEnemyDied(payload));
  }

  init() {
    this._emitState();
  }

  /**
   * Converte pontos não gastos legados (se existirem) em pontos de talento.
   */
  convertLegacyPoints(unspentPoints = 0) {
    const extra = Math.max(0, Math.floor(unspentPoints || 0));
    if (extra <= 0) return 0;
    this.availableTalentPoints += extra;
    this._emitState();
    return extra;
  }

  _onEnemyDied({ enemy, deathId } = {}) {
    if (!enemy) return;
    const key = deathId || `${enemy.id}#${enemy.deathCount || 1}`;
    if (this._rewardedDeaths.has(key)) return;
    this._rewardedDeaths.add(key);

    const archId = enemy.archetype?.id;
    const reward = enemy.archetype?.xpReward ?? ENEMY_XP_REWARDS[archId] ?? ENEMY_XP_REWARDS.default;
    const pos = {
      x: enemy.x,
      y: enemy.y + (enemy.archetype?.pickHeight ?? 1.8) + 0.35,
      z: enemy.z
    };
    this.grantXp(reward, { type: 'enemy', enemyId: enemy.id, deathId: key }, pos);
  }

  grantXp(amount, source = null, worldPos = null) {
    const gained = Math.max(0, Math.floor(amount || 0));
    if (gained <= 0) return { gained: 0, levelsGained: 0 };

    this.totalXp += gained;
    let levelsGained = 0;
    let pointsGained = 0;

    if (this.level < PROGRESSION_CONFIG.maxLevel) {
      this.currentXp += gained;
      while (
        this.level < PROGRESSION_CONFIG.maxLevel &&
        this.xpToNextLevel > 0 &&
        this.currentXp >= this.xpToNextLevel
      ) {
        this.currentXp -= this.xpToNextLevel;
        this.level++;
        levelsGained++;
        pointsGained += PROGRESSION_CONFIG.talentPointsPerLevel;
        this.availableTalentPoints += PROGRESSION_CONFIG.talentPointsPerLevel;
        this.xpToNextLevel = getXpForNextLevel(this.level);
      }
      if (this.level >= PROGRESSION_CONFIG.maxLevel) {
        this.currentXp = 0;
      }
    }

    this.bus.emit('progression:xpGained', {
      amount: gained,
      source,
      worldPos,
      state: this.getState()
    });

    if (levelsGained > 0) {
      this.bus.emit('progression:levelUp', {
        level: this.level,
        levelsGained,
        pointsGained,
        availableTalentPoints: this.availableTalentPoints,
        state: this.getState()
      });
    }

    this._emitState();
    return { gained, levelsGained, pointsGained };
  }

  /**
   * Consome pontos de talento com validação estrita.
   */
  spendTalentPoint(count = 1) {
    if (!Number.isInteger(count) || count < 1) return false;
    if (this.availableTalentPoints < count) return false;
    this.availableTalentPoints -= count;
    this._emitState();
    return true;
  }

  /**
   * Restaura estado salvo já validado pelo SaveManager.
   * Não emite xpGained/levelUp, impedindo concessão duplicada de recompensas.
   */
  restoreState({ level, currentXp, totalXp, availableTalentPoints }) {
    this.level = level;
    this.currentXp = currentXp;
    this.totalXp = totalXp;
    this.xpToNextLevel = getXpForNextLevel(level);
    this.availableTalentPoints = Math.max(0, Math.floor(availableTalentPoints || 0));
    this._emitState();
  }

  getState() {
    return {
      level: this.level,
      maxLevel: PROGRESSION_CONFIG.maxLevel,
      currentXp: this.currentXp,
      xpToNextLevel: this.xpToNextLevel,
      totalXp: this.totalXp,
      availableTalentPoints: this.availableTalentPoints
    };
  }

  _emitState() {
    this.bus.emit('progression:changed', this.getState());
  }
}
