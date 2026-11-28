import { createItemInstance } from './ItemCatalog.js';

/**
 * Sistema escalável de tabelas de saque (loot tables) por inimigo/categoria.
 * Garante no máximo 1 rolagem de saque por morte (deduplicada por deathId).
 */

export const RARITY_WEIGHTS = {
  normal: [
    { rarity: 'common', weight: 52 },
    { rarity: 'magic', weight: 30 },
    { rarity: 'rare', weight: 13 },
    { rarity: 'epic', weight: 4 },
    { rarity: 'legendary', weight: 0.8 },
    { rarity: 'unique', weight: 0.2 }
  ],
  elite: [
    { rarity: 'common', weight: 15 },
    { rarity: 'magic', weight: 35 },
    { rarity: 'rare', weight: 30 },
    { rarity: 'epic', weight: 14 },
    { rarity: 'legendary', weight: 4.5 },
    { rarity: 'unique', weight: 1.5 }
  ],
  boss: [
    { rarity: 'rare', weight: 35 },
    { rarity: 'epic', weight: 38 },
    { rarity: 'legendary', weight: 20 },
    { rarity: 'unique', weight: 7 }
  ]
};

export const LOOT_TABLES = {
  shadow_bandit: {
    id: 'shadow_bandit',
    tier: 'normal',
    dropChance: 0.85,
    maxDrops: 2,
    equipmentPool: [
      'wpn_sword_iron', 'wpn_axe', 'wpn_dagger_1', 'wpn_dagger_shadow',
      'wpn_bow_wood', 'shd_round', 'shd_heater', 'arm_ranger_hood',
      'arm_ranger_chest', 'arm_ranger_gloves', 'arm_ranger_boots',
      'arm_belt_leather', 'acc_ring_1', 'acc_ring_crimson', 'acc_amulet_1'
    ],
    consumablePool: ['con_potion_hp', 'con_potion_mana', 'con_potion_antidote'],
    materialPool: ['mat_iron_ore', 'mat_shadow_essence'],
    uniquePool: ['wpn_sword_big_golden']
  },
  skeleton_undead: {
    id: 'skeleton_undead',
    tier: 'normal',
    dropChance: 0.9,
    maxDrops: 2,
    equipmentPool: [
      'wpn_claymore', 'wpn_crossbow_bone', 'wpn_staff_necrotic', 'wpn_wand_crystal',
      'shd_heater', 'shd_celtic_golden', 'arm_belt_leather', 'acc_amulet_priest',
      'acc_ring_crimson', 'wpn_sword_golden'
    ],
    consumablePool: ['con_potion_hp', 'con_potion_mana'],
    materialPool: ['mat_shadow_essence', 'mat_arcane_scroll', 'mat_iron_ore'],
    uniquePool: ['wpn_sword_big_golden']
  },
  elite_undead: {
    id: 'elite_undead',
    tier: 'elite',
    dropChance: 1.0,
    maxDrops: 2,
    equipmentPool: [
      'wpn_claymore', 'wpn_sword_golden', 'wpn_crossbow_bone', 'wpn_staff_necrotic',
      'shd_celtic_golden', 'acc_amulet_priest', 'acc_ring_crimson'
    ],
    consumablePool: ['con_potion_hp', 'con_potion_mana', 'con_potion_antidote'],
    materialPool: ['mat_shadow_essence', 'mat_arcane_scroll'],
    uniquePool: ['wpn_sword_big_golden']
  }
};

function pickWeightedRarity(tier = 'normal') {
  const weights = RARITY_WEIGHTS[tier] || RARITY_WEIGHTS.normal;
  const total = weights.reduce((acc, w) => acc + w.weight, 0);
  let r = Math.random() * total;
  for (const entry of weights) {
    r -= entry.weight;
    if (r <= 0) return entry.rarity;
  }
  return 'common';
}

function pickRandom(arr) {
  if (!arr || arr.length === 0) return null;
  return arr[Math.floor(Math.random() * arr.length)];
}

export class LootSystem {
  constructor(bus, inventorySystem, progressionSystem) {
    this.bus = bus;
    this.inventory = inventorySystem;
    this.progression = progressionSystem;
    this._rolledDeaths = new Set();

    this.bus.on('combat:enemyDied', (payload) => this._onEnemyDied(payload));
  }

  _onEnemyDied({ enemy, deathId } = {}) {
    if (!enemy) return;
    const key = deathId || `${enemy.id}#${enemy.deathCount || 1}`;
    if (this._rolledDeaths.has(key)) return;
    this._rolledDeaths.add(key);

    const tableId = enemy.archetype?.lootTableId || 'shadow_bandit';
    const drops = this.rollLoot(tableId, this.progression?.level ?? 1);
    if (drops.length === 0) return;

    const collected = [];
    const overflow = [];
    for (const item of drops) {
      const res = this.inventory.addItem(item);
      if (res.ok) collected.push(item);
      else overflow.push(item);
    }

    this.bus.emit('loot:generated', {
      enemy,
      deathId: key,
      collected,
      overflow
    });
  }

  rollLoot(tableId, playerLevel = 1) {
    const table = LOOT_TABLES[tableId] || LOOT_TABLES.shadow_bandit;
    if (Math.random() > table.dropChance) return [];

    const results = [];
    // 1. Equipamento ou Único
    const rarity = pickWeightedRarity(table.tier);
    if (rarity === 'unique' && table.uniquePool?.length) {
      const u = createItemInstance(pickRandom(table.uniquePool), { rarity: 'unique', itemLevel: playerLevel });
      if (u) results.push(u);
    } else if (Math.random() < 0.65 && table.equipmentPool?.length) {
      const eq = createItemInstance(pickRandom(table.equipmentPool), { rarity, itemLevel: playerLevel });
      if (eq) results.push(eq);
    }

    // 2. Consumível ou Material (sem inundar o inventário)
    if (results.length < table.maxDrops) {
      if (Math.random() < 0.55 && table.consumablePool?.length) {
        const c = createItemInstance(pickRandom(table.consumablePool), { quantity: 1 });
        if (c) results.push(c);
      } else if (table.materialPool?.length) {
        const m = createItemInstance(pickRandom(table.materialPool), { quantity: 1 + Math.floor(Math.random() * 2) });
        if (m) results.push(m);
      }
    }

    return results;
  }
}
