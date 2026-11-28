import { PLAYER_COMBAT_CONFIG } from '../combat/CombatConfig.js';
import {
  BUILD_ARCHETYPES,
  STARTER_TALENT_NODES,
  TALENT_UNLOCK_STATES,
  TALENT_CONNECTION_STATES
} from './TalentSchema.js';

/**
 * Núcleo escalável da Árvore de Talentos estilo Path of Exile.
 * Gerencia grafo de pré-requisitos, gasto seguro de pontos via ProgressionSystem,
 * recálculo idempotente dos stats derivados e disparo opcional de VFX de ativação.
 */
export class TalentSystem {
  constructor(bus, progressionSystem, vfxSystem = null, playerController = null, nodes = STARTER_TALENT_NODES) {
    this.bus = bus;
    this.progression = progressionSystem;
    this.vfx = vfxSystem;
    this.player = playerController;

    this.nodes = nodes;
    this.nodeMap = new Map(nodes.map((n) => [n.id, n]));
    this.allocatedIds = new Set();

    for (const n of nodes) {
      if (n.nodeType === 'start' || n.unlockState === TALENT_UNLOCK_STATES.unlocked) {
        this.allocatedIds.add(n.id);
      }
    }

    this.edges = this._buildEdges();
    this.inventory = null;
    this.derivedStats = this._computeDerivedStats();
    this._allocating = false;
  }

  setInventorySystem(inventorySystem) {
    this.inventory = inventorySystem;
    if (this.bus) {
      this.bus.on('equipment:changed', () => {
        this.derivedStats = this._computeDerivedStats();
        this._emitChanged(null);
      });
    }
    this.derivedStats = this._computeDerivedStats();
    this._emitChanged(null);
  }

  init() {
    this._emitChanged(null);
  }

  _buildEdges() {
    const seen = new Set();
    const edges = [];
    for (const node of this.nodes) {
      for (const targetId of node.connections || []) {
        if (!this.nodeMap.has(targetId)) continue;
        const key = node.id < targetId ? `${node.id}::${targetId}` : `${targetId}::${node.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        edges.push({ key, a: node.id, b: targetId });
      }
    }
    return edges;
  }

  getAvailablePoints() {
    return this.progression ? this.progression.availableTalentPoints : 0;
  }

  isAllocated(nodeId) {
    return this.allocatedIds.has(nodeId);
  }

  getArchetypeCounts() {
    const counts = {
      guerreiro: 0,
      mago: 0,
      arqueiro: 0,
      assassino: 0
    };
    for (const id of this.allocatedIds) {
      const node = this.nodeMap.get(id);
      if (!node) continue;
      if (node.archetype && Object.prototype.hasOwnProperty.call(counts, node.archetype)) {
        counts[node.archetype] += 1;
      }
      if (Array.isArray(node.archetypeTags)) {
        for (const tag of node.archetypeTags) {
          if (Object.prototype.hasOwnProperty.call(counts, tag)) counts[tag] += 1;
        }
      }
    }
    return counts;
  }

  getMissingRequirements(nodeId) {
    const node = this.nodeMap.get(nodeId);
    const reqs = node?.requirements?.minArchetypePoints;
    if (!reqs) return [];
    const counts = this.getArchetypeCounts();
    const missing = [];
    for (const [archetype, required] of Object.entries(reqs)) {
      const current = counts[archetype] || 0;
      if (current < required) {
        missing.push({
          archetype,
          archetypeLabel: BUILD_ARCHETYPES[archetype]?.label || archetype,
          required,
          current
        });
      }
    }
    return missing;
  }

  isNodeConnectedToAllocated(nodeId) {
    const node = this.nodeMap.get(nodeId);
    if (!node) return false;
    for (const neighborId of node.connections || []) {
      if (this.allocatedIds.has(neighborId)) return true;
    }
    return false;
  }

  isNodeAvailable(nodeId) {
    if (this.allocatedIds.has(nodeId)) return false;
    if (!this.isNodeConnectedToAllocated(nodeId)) return false;
    return this.getMissingRequirements(nodeId).length === 0;
  }

  getNodeState(nodeId) {
    if (this.isAllocated(nodeId)) return TALENT_UNLOCK_STATES.unlocked;
    if (this.isNodeAvailable(nodeId)) return TALENT_UNLOCK_STATES.available;
    return TALENT_UNLOCK_STATES.locked;
  }

  getConnectionState(edge) {
    const aOn = this.allocatedIds.has(edge.a);
    const bOn = this.allocatedIds.has(edge.b);
    if (aOn && bOn) return TALENT_CONNECTION_STATES.active;
    if (aOn || bOn) return TALENT_CONNECTION_STATES.reachable;
    return TALENT_CONNECTION_STATES.inactive;
  }

  canAllocate(nodeId) {
    const node = this.nodeMap.get(nodeId);
    if (!node || this.isAllocated(nodeId) || !this.isNodeConnectedToAllocated(nodeId)) {
      return { ok: false, reason: 'prereq_not_met' };
    }
    const missingReqs = this.getMissingRequirements(nodeId);
    if (missingReqs.length > 0) {
      return {
        ok: false,
        reason: 'specialization_not_met',
        ...missingReqs[0]
      };
    }
    const cost = node.cost ?? 1;
    if (this.getAvailablePoints() < cost) return { ok: false, reason: 'not_enough_points', cost };
    return { ok: true, cost };
  }

  allocateNode(nodeId) {
    if (this._allocating) return { ok: false, reason: 'in_progress' };
    const node = this.nodeMap.get(nodeId);
    if (!node) return { ok: false, reason: 'unknown_node' };

    const check = this.canAllocate(nodeId);
    if (!check.ok) return check;

    this._allocating = true;
    try {
      const spent = this.progression.spendTalentPoint(check.cost);
      if (!spent) return { ok: false, reason: 'spend_rejected' };

      this.allocatedIds.add(nodeId);
      this.derivedStats = this._computeDerivedStats();

      if (this.vfx && node.activationVfx && this.player?.position) {
        this.vfx.play(node.activationVfx, this.player.position);
      }

      this.bus.emit('talents:allocated', { node, state: this.getState() });
      this._emitChanged(nodeId);
      return { ok: true, nodeId, state: this.getState() };
    } finally {
      this._allocating = false;
    }
  }

  /**
   * Recálculo idempotente a partir dos valores base e nós alocados únicos (Set).
   * Garante zero duplicação de bônus independentemente da UI.
   */
  _computeDerivedStats() {
    const stats = {
      maxHp: PLAYER_COMBAT_CONFIG.maxHp,
      physicalDamage: PLAYER_COMBAT_CONFIG.damage,
      attackSpeed: PLAYER_COMBAT_CONFIG.attackSpeed,
      attackRangeBonus: 0,
      critChance: 0.05,
      critMultiplier: 1.5,
      physicalDefense: 0,
      damageReductionPct: 0,
      moveSpeedPct: 0,
      hpRegenPerSec: 0,
      lifeOnHit: 0,
      lifeOnKill: 0,
      critFireBurstDamage: 0,
      critLightningDamage: 0,
      onHitSlowPct: 0,
      onHitSlowDuration: 0,
      thornsDamage: 0,
      magicPower: 10,
      maxMana: 50,
      magicResist: 4,
      skillEfficiencyPct: 100,
      elementalDamagePct: 0,
      projectileDamagePct: 0,
      projectilePierceCount: 0,
      areaDamagePct: 0,
      spellCritChanceBonus: 0,
      cooldownReductionPct: 0,
      evasionChance: 0,
      poisonDps: 0,
      poisonDuration: 0,
      heavyAttackBonusPct: 0,
      backstabBurstPct: 0
    };

    for (const id of this.allocatedIds) {
      const node = this.nodeMap.get(id);
      const fx = node?.effects;
      if (!fx) continue;

      if (fx.maxHp) stats.maxHp += fx.maxHp;
      if (fx.physicalDamage) stats.physicalDamage += fx.physicalDamage;
      if (fx.attackSpeedBonus) stats.attackSpeed += fx.attackSpeedBonus;
      if (fx.attackRangeBonus) stats.attackRangeBonus += fx.attackRangeBonus;
      if (fx.critChanceBonus) stats.critChance += fx.critChanceBonus;
      if (fx.critMultiplierBonus) stats.critMultiplier += fx.critMultiplierBonus;
      if (fx.physicalDefense) stats.physicalDefense += fx.physicalDefense;
      if (fx.damageReductionPct) stats.damageReductionPct += fx.damageReductionPct;
      if (fx.moveSpeedPct) stats.moveSpeedPct += fx.moveSpeedPct;
      if (fx.hpRegenPerSec) stats.hpRegenPerSec += fx.hpRegenPerSec;
      if (fx.lifeOnHit) stats.lifeOnHit += fx.lifeOnHit;
      if (fx.lifeOnKill) stats.lifeOnKill += fx.lifeOnKill;
      if (fx.critFireBurstDamage) stats.critFireBurstDamage += fx.critFireBurstDamage;
      if (fx.critLightningDamage) stats.critLightningDamage += fx.critLightningDamage;
      if (fx.onHitSlowPct) stats.onHitSlowPct = Math.max(stats.onHitSlowPct, fx.onHitSlowPct);
      if (fx.onHitSlowDuration) stats.onHitSlowDuration = Math.max(stats.onHitSlowDuration, fx.onHitSlowDuration);
      if (fx.thornsDamage) stats.thornsDamage += fx.thornsDamage;
      if (fx.magicPower) stats.magicPower += fx.magicPower;
      if (fx.maxMana) stats.maxMana += fx.maxMana;
      if (fx.magicResist) stats.magicResist += fx.magicResist;
      if (fx.skillEfficiencyPct) stats.skillEfficiencyPct += fx.skillEfficiencyPct;
      if (fx.elementalDamagePct) stats.elementalDamagePct += fx.elementalDamagePct;
      if (fx.projectileDamagePct) stats.projectileDamagePct += fx.projectileDamagePct;
      if (fx.projectilePierceCount) stats.projectilePierceCount += fx.projectilePierceCount;
      if (fx.areaDamagePct) stats.areaDamagePct += fx.areaDamagePct;
      if (fx.spellCritChanceBonus) stats.spellCritChanceBonus += fx.spellCritChanceBonus;
      if (fx.cooldownReductionPct) stats.cooldownReductionPct += fx.cooldownReductionPct;
      if (fx.evasionChance) stats.evasionChance += fx.evasionChance;
      if (fx.poisonDps) stats.poisonDps += fx.poisonDps;
      if (fx.poisonDuration) stats.poisonDuration = Math.max(stats.poisonDuration, fx.poisonDuration);
      if (fx.heavyAttackBonusPct) stats.heavyAttackBonusPct += fx.heavyAttackBonusPct;
      if (fx.backstabBurstPct) stats.backstabBurstPct += fx.backstabBurstPct;
    }

    // Mescla bônus de equipamentos equipados exatamente uma vez (idempotente)
    const eq = this.inventory?.getEquipmentDerivedStats?.();
    if (eq) {
      if (eq.maxHp) stats.maxHp += eq.maxHp;
      if (eq.physicalDamage) stats.physicalDamage += eq.physicalDamage;
      if (eq.attackSpeedBonus) stats.attackSpeed += eq.attackSpeedBonus;
      if (eq.attackRangeBonus) stats.attackRangeBonus += eq.attackRangeBonus;
      if (eq.critChanceBonus) stats.critChance += eq.critChanceBonus;
      if (eq.critMultiplierBonus) stats.critMultiplier += eq.critMultiplierBonus;
      if (eq.physicalDefense) stats.physicalDefense += eq.physicalDefense;
      if (eq.damageReductionPct) stats.damageReductionPct += eq.damageReductionPct;
      if (eq.moveSpeedPct) stats.moveSpeedPct += eq.moveSpeedPct;
      if (eq.hpRegenPerSec) stats.hpRegenPerSec += eq.hpRegenPerSec;
      if (eq.lifeOnHit) stats.lifeOnHit += eq.lifeOnHit;
      if (eq.lifeOnKill) stats.lifeOnKill += eq.lifeOnKill;
      if (eq.thornsDamage) stats.thornsDamage += eq.thornsDamage;
      if (eq.magicPower) stats.magicPower += eq.magicPower;
      if (eq.maxMana) stats.maxMana += eq.maxMana;
      if (eq.magicResist) stats.magicResist += eq.magicResist;
      if (eq.skillEfficiencyPct) stats.skillEfficiencyPct += eq.skillEfficiencyPct;
      if (eq.elementalDamagePct) stats.elementalDamagePct += eq.elementalDamagePct;
      if (eq.projectileDamagePct) stats.projectileDamagePct += eq.projectileDamagePct;
      if (eq.projectilePierceCount) stats.projectilePierceCount += eq.projectilePierceCount;
      if (eq.areaDamagePct) stats.areaDamagePct += eq.areaDamagePct;
      if (eq.spellCritChanceBonus) stats.spellCritChanceBonus += eq.spellCritChanceBonus;
      if (eq.cooldownReductionPct) stats.cooldownReductionPct += eq.cooldownReductionPct;
      if (eq.evasionChance) stats.evasionChance += eq.evasionChance;
      if (eq.poisonDps) stats.poisonDps += eq.poisonDps;
      if (eq.poisonDuration) stats.poisonDuration = Math.max(stats.poisonDuration, eq.poisonDuration);
      if (eq.heavyAttackBonusPct) stats.heavyAttackBonusPct += eq.heavyAttackBonusPct;
      if (eq.backstabBurstPct) stats.backstabBurstPct += eq.backstabBurstPct;
    }

    stats.critChance = Math.min(0.65, Number(stats.critChance.toFixed(3)));
    stats.attackSpeed = Math.min(2.2, Number(stats.attackSpeed.toFixed(3)));
    stats.damageReductionPct = Math.min(0.5, Number(stats.damageReductionPct.toFixed(3)));
    stats.evasionChance = Math.min(0.45, Number(stats.evasionChance.toFixed(3)));
    stats.cooldownReductionPct = Math.min(0.45, Number(stats.cooldownReductionPct.toFixed(3)));
    stats.projectilePierceCount = Math.min(3, Math.floor(stats.projectilePierceCount));
    stats.elementalDamagePct = Math.min(1.5, Number(stats.elementalDamagePct.toFixed(3)));
    stats.projectileDamagePct = Math.min(1.5, Number(stats.projectileDamagePct.toFixed(3)));
    stats.areaDamagePct = Math.min(1.5, Number(stats.areaDamagePct.toFixed(3)));
    stats.spellCritChanceBonus = Math.min(0.45, Number(stats.spellCritChanceBonus.toFixed(3)));
    stats.heavyAttackBonusPct = Math.min(1.0, Number(stats.heavyAttackBonusPct.toFixed(3)));
    stats.backstabBurstPct = Math.min(1.0, Number(stats.backstabBurstPct.toFixed(3)));
    return stats;
  }

  getDerivedStats() {
    return { ...this.derivedStats };
  }

  getSpentPoints() {
    let spent = 0;
    for (const id of this.allocatedIds) {
      const node = this.nodeMap.get(id);
      if (!node || node.nodeType === 'start') continue;
      spent += node.cost ?? 1;
    }
    return spent;
  }

  /**
   * Restaura alocações salvas sem gastar pontos do ProgressionSystem nem disparar VFX.
   * Reaplica em passes sucessivos respeitando conexões, requisitos de especialização
   * e o orçamento de pontos ganhos; IDs desconhecidos, duplicados ou inválidos são descartados.
   */
  restoreAllocations(savedIds = [], pointBudget = 0) {
    this.allocatedIds = new Set();
    for (const n of this.nodes) {
      if (n.nodeType === 'start' || n.unlockState === TALENT_UNLOCK_STATES.unlocked) {
        this.allocatedIds.add(n.id);
      }
    }

    const budget = Math.max(0, Math.floor(pointBudget || 0));
    const seen = new Set();
    const pending = [];
    const droppedIds = [];
    for (const id of savedIds) {
      if (seen.has(id)) continue;
      seen.add(id);
      if (this.allocatedIds.has(id)) continue;
      if (!this.nodeMap.has(id)) {
        droppedIds.push(id);
        continue;
      }
      pending.push(id);
    }

    let spent = 0;
    let progress = true;
    while (progress && pending.length) {
      progress = false;
      for (let i = 0; i < pending.length; i++) {
        const id = pending[i];
        const cost = this.nodeMap.get(id).cost ?? 1;
        if (spent + cost > budget || !this.isNodeAvailable(id)) continue;
        this.allocatedIds.add(id);
        spent += cost;
        pending.splice(i, 1);
        i--;
        progress = true;
      }
    }
    droppedIds.push(...pending);

    this.derivedStats = this._computeDerivedStats();
    return { spent, droppedIds };
  }

  notifyRestored() {
    this._emitChanged(null);
  }

  getState() {
    return {
      allocatedIds: [...this.allocatedIds],
      allocatedCount: this.allocatedIds.size,
      totalNodes: this.nodes.length,
      availablePoints: this.getAvailablePoints(),
      archetypeCounts: this.getArchetypeCounts(),
      derivedStats: this.getDerivedStats()
    };
  }

  _emitChanged(allocatedNodeId = null) {
    this.bus.emit('talents:changed', {
      allocatedNodeId,
      ...this.getState()
    });
  }
}
