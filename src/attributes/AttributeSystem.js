import {
  ATTRIBUTE_DEFINITIONS,
  ATTRIBUTE_MAP,
  createInitialAttributes,
  computeDerivedStats
} from './AttributeConfig.js';

/**
 * Sistema modular de atributos do personagem conectado ao ProgressionSystem
 * via EventBus. Recalcula stats derivados a cada mudança sem duplicar XP/nível.
 */
export class AttributeSystem {
  constructor(bus, progressionSystem) {
    this.bus = bus;
    this.progression = progressionSystem;
    this.attributes = createInitialAttributes();
    this.externalBonuses = {};
    this.derivedStats = computeDerivedStats(this.attributes, this.externalBonuses);
    this._spending = false;
  }

  init() {
    this._emitChanged(null);
  }

  getAvailablePoints() {
    return this.progression ? this.progression.availableAttributePoints : 0;
  }

  getAttributes() {
    return { ...this.attributes };
  }

  getDerivedStats() {
    return { ...this.derivedStats };
  }

  getState() {
    return {
      attributes: this.getAttributes(),
      derivedStats: this.getDerivedStats(),
      availablePoints: this.getAvailablePoints()
    };
  }

  /**
   * Permite injetar bônus externos futuros (equipamentos/conjuntos) mantendo as mesmas fórmulas.
   */
  setExternalBonuses(bonuses = {}) {
    this.externalBonuses = { ...bonuses };
    this.derivedStats = computeDerivedStats(this.attributes, this.externalBonuses);
    this._emitChanged(null);
  }

  /**
   * Gasta exatamente 1 ponto disponível no atributo informado.
   */
  spendPoint(attrId) {
    if (this._spending) return { ok: false, reason: 'spend_in_progress' };
    const def = ATTRIBUTE_MAP[attrId];
    if (!def) return { ok: false, reason: 'invalid_attribute' };

    const current = this.attributes[attrId];
    if (!Number.isInteger(current) || current < def.baseValue) {
      return { ok: false, reason: 'invalid_state' };
    }

    if (!this.progression || this.getAvailablePoints() < 1) {
      return { ok: false, reason: 'no_points_available' };
    }

    this._spending = true;
    try {
      const spent = this.progression.spendAttributePoint(1);
      if (!spent) return { ok: false, reason: 'spend_rejected' };

      this.attributes[attrId] = current + 1;
      this.derivedStats = computeDerivedStats(this.attributes, this.externalBonuses);
      this._emitChanged(attrId);
      return {
        ok: true,
        attrId,
        newValue: this.attributes[attrId],
        availablePoints: this.getAvailablePoints(),
        derivedStats: this.getDerivedStats()
      };
    } finally {
      this._spending = false;
    }
  }

  _emitChanged(spentAttrId = null) {
    this.bus.emit('attributes:changed', {
      spentAttrId,
      attributes: this.getAttributes(),
      derivedStats: this.getDerivedStats(),
      availablePoints: this.getAvailablePoints(),
      definitions: ATTRIBUTE_DEFINITIONS
    });
  }
}
