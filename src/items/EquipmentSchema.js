/**
 * Esquemas e regras puras para o sistema de inventário, 10 slots de equipamento,
 * 9 tipos de armas, 6 raridades em pt-BR, comparação de itens, bônus de conjuntos
 * e compatibilidade futura entre habilidades ativas e tipos de arma.
 */

export const EQUIPMENT_SLOTS = {
  mainHand: { id: 'mainHand', label: 'Mão Principal', visualMode: 'boneSocket', bone: 'hand_r' },
  offHand: { id: 'offHand', label: 'Mão Secundária', visualMode: 'boneSocket', bone: 'lowerarm_l' },
  helmet: { id: 'helmet', label: 'Capacete', visualMode: 'skinnedMesh', bone: 'Head' },
  chest: { id: 'chest', label: 'Peitoral', visualMode: 'skinnedMesh', bone: 'spine_02' },
  gloves: { id: 'gloves', label: 'Luvas', visualMode: 'skinnedMesh', bone: 'hand_r' },
  boots: { id: 'boots', label: 'Botas', visualMode: 'skinnedMesh', bone: 'foot_r' },
  belt: { id: 'belt', label: 'Cinto', visualMode: 'statOnly', bone: 'pelvis' },
  amulet: { id: 'amulet', label: 'Amuleto', visualMode: 'statOnly', bone: null },
  ring1: { id: 'ring1', label: 'Anel I', visualMode: 'statOnly', bone: null },
  ring2: { id: 'ring2', label: 'Anel II', visualMode: 'statOnly', bone: null }
};

export const EQUIPMENT_SLOT_ORDER = [
  'helmet', 'amulet', 'chest', 'gloves', 'belt', 'boots', 'mainHand', 'offHand', 'ring1', 'ring2'
];

export const WEAPON_TYPES = {
  sword: { id: 'sword', label: 'Espada', twoHanded: false, slot: 'mainHand' },
  greatsword: { id: 'greatsword', label: 'Montante', twoHanded: true, slot: 'mainHand' },
  axe: { id: 'axe', label: 'Machado', twoHanded: false, slot: 'mainHand' },
  dagger: { id: 'dagger', label: 'Adaga', twoHanded: false, slot: 'mainHand' },
  bow: { id: 'bow', label: 'Arco', twoHanded: true, slot: 'mainHand' },
  crossbow: { id: 'crossbow', label: 'Besta', twoHanded: true, slot: 'mainHand' },
  staff: { id: 'staff', label: 'Cajado', twoHanded: true, slot: 'mainHand' },
  wand: { id: 'wand', label: 'Varinha', twoHanded: false, slot: 'mainHand' },
  shield: { id: 'shield', label: 'Escudo', twoHanded: false, slot: 'offHand' }
};

export const ITEM_RARITIES = {
  common: { id: 'common', label: 'Comum', color: '#cfc8bc', bg: 'rgba(207, 200, 188, 0.10)', multiplier: 1.0, affixCount: 0, order: 1 },
  magic: { id: 'magic', label: 'Mágico', color: '#5da4ff', bg: 'rgba(93, 164, 255, 0.14)', multiplier: 1.22, affixCount: 1, order: 2 },
  rare: { id: 'rare', label: 'Raro', color: '#f2d054', bg: 'rgba(242, 208, 84, 0.15)', multiplier: 1.48, affixCount: 2, order: 3 },
  epic: { id: 'epic', label: 'Épico', color: '#bd72ff', bg: 'rgba(189, 114, 255, 0.16)', multiplier: 1.8, affixCount: 3, order: 4 },
  legendary: { id: 'legendary', label: 'Lendário', color: '#ff9b3d', bg: 'rgba(255, 155, 61, 0.18)', multiplier: 2.2, affixCount: 4, order: 5 },
  unique: { id: 'unique', label: 'Único', color: '#e6633c', bg: 'rgba(230, 99, 60, 0.20)', multiplier: 2.4, affixCount: 3, order: 6 }
};

export const STAT_LABELS_PT = {
  physicalDamage: 'Dano Físico',
  magicPower: 'Poder Mágico',
  maxHp: 'Vida Máxima',
  maxMana: 'Mana Máxima',
  physicalDefense: 'Defesa Física',
  magicResist: 'Resist. Mágica',
  critChanceBonus: 'Chance Crítica',
  critMultiplierBonus: 'Dano Crítico',
  attackSpeedBonus: 'Vel. Ataque',
  moveSpeedPct: 'Vel. Movimento',
  evasionChance: 'Esquiva',
  cooldownReductionPct: 'Red. Recarga',
  elementalDamagePct: 'Dano Elemental',
  projectileDamagePct: 'Dano Projéteis',
  areaDamagePct: 'Dano em Área',
  hpRegenPerSec: 'Regen. Vida/s',
  lifeOnHit: 'Vida ao Atingir',
  poisonDps: 'Veneno/s',
  damageReductionPct: 'Mitigação',
  attackRangeBonus: 'Alcance',
  healHp: 'Restaura Vida',
  restoreMana: 'Restaura Mana'
};

export const PERCENT_STAT_KEYS = new Set([
  'critChanceBonus', 'critMultiplierBonus', 'attackSpeedBonus', 'moveSpeedPct',
  'evasionChance', 'cooldownReductionPct', 'elementalDamagePct', 'projectileDamagePct',
  'areaDamagePct', 'damageReductionPct'
]);

export function formatStatValue(key, value) {
  if (value === undefined || value === null) return '';
  if (PERCENT_STAT_KEYS.has(key)) {
    const pct = Math.round(value * 100);
    return `${pct >= 0 ? '+' : ''}${pct}%`;
  }
  if (key === 'attackRangeBonus') return `${value >= 0 ? '+' : ''}${value.toFixed(2)}m`;
  if (key === 'hpRegenPerSec') return `${value >= 0 ? '+' : ''}${value.toFixed(1)}/s`;
  const rounded = Math.round(value * 10) / 10;
  return `${rounded >= 0 ? '+' : ''}${rounded}`;
}

/**
 * Preparação de compatibilidade futura entre habilidades ativas e tipos de arma.
 * Não impõe travas permanentes de classe; permite builds híbridas livremente.
 */
export const SKILL_WEAPON_COMPATIBILITY = {
  corte_carmesim: { preferredTypes: ['sword', 'greatsword', 'axe', 'dagger'], enforceRestriction: false },
  lanca_glacial: { preferredTypes: ['staff', 'wand', 'bow', 'crossbow'], enforceRestriction: false },
  consagracao_radiante: { preferredTypes: ['sword', 'greatsword', 'staff', 'wand', 'shield'], enforceRestriction: false }
};

export const EQUIPMENT_SETS = {
  ranger_of_eldoria: {
    id: 'ranger_of_eldoria',
    name: 'Patrulheiro de Eldoria',
    requiredSlots: ['helmet', 'chest', 'gloves', 'boots'],
    bonuses: {
      2: { physicalDefense: 4, maxHp: 25 },
      4: { physicalDamage: 8, critChanceBonus: 0.05, moveSpeedPct: 0.06 }
    }
  },
  crimson_oath: {
    id: 'crimson_oath',
    name: 'Juramento Carmesim',
    requiredSlots: ['mainHand', 'offHand', 'chest', 'belt'],
    bonuses: {
      2: { physicalDamage: 7, maxHp: 30 },
      3: { physicalDefense: 6, lifeOnHit: 3 }
    }
  },
  arcane_conclave: {
    id: 'arcane_conclave',
    name: 'Conclave Arcano',
    requiredSlots: ['mainHand', 'amulet', 'ring1', 'ring2'],
    bonuses: {
      2: { magicPower: 10, maxMana: 30 },
      3: { cooldownReductionPct: 0.08, elementalDamagePct: 0.12 }
    }
  }
};

export function isItemAllowedInSlot(item, slotId) {
  if (!item || !EQUIPMENT_SLOTS[slotId]) return false;
  if (item.slot === slotId) return true;
  if ((item.slot === 'ring1' || item.slot === 'ring2') && (slotId === 'ring1' || slotId === 'ring2')) {
    return true;
  }
  return false;
}

export function canEquipItem(item, characterState) {
  if (!item) return { ok: false, reasons: ['Item inválido'] };
  const reasons = [];
  if (!item.slot || !EQUIPMENT_SLOTS[item.slot]) {
    reasons.push('Item não equipável');
  }
  const level = characterState?.level ?? 1;
  if (item.minLevel && level < item.minLevel) {
    reasons.push(`Requer nível ${item.minLevel}`);
  }
  return { ok: reasons.length === 0, reasons };
}

export function getEffectiveItemStats(item) {
  const out = {};
  if (!item) return out;
  const add = (src) => {
    if (!src) return;
    for (const [k, v] of Object.entries(src)) {
      if (typeof v === 'number' && v !== 0) {
        out[k] = (out[k] || 0) + v;
      }
    }
  };
  add(item.stats);
  if (Array.isArray(item.affixes)) {
    for (const af of item.affixes) add(af.stats);
  }
  return out;
}

export function compareEquipment(candidate, current) {
  const candStats = getEffectiveItemStats(candidate);
  const currStats = getEffectiveItemStats(current);
  const deltas = {};
  const keys = new Set([...Object.keys(candStats), ...Object.keys(currStats)]);
  for (const k of keys) {
    const diff = (candStats[k] ?? 0) - (currStats[k] ?? 0);
    if (Math.abs(diff) > 1e-6) deltas[k] = diff;
  }
  return deltas;
}

export function computeSetBonuses(equippedMap) {
  const counts = {};
  for (const item of Object.values(equippedMap || {})) {
    if (item?.setId) counts[item.setId] = (counts[item.setId] || 0) + 1;
  }
  const activeBonuses = [];
  for (const [setId, count] of Object.entries(counts)) {
    const def = EQUIPMENT_SETS[setId];
    if (!def) continue;
    for (const [threshold, bonus] of Object.entries(def.bonuses)) {
      if (count >= Number(threshold)) {
        activeBonuses.push({ setId, name: def.name, pieces: count, threshold: Number(threshold), bonus });
      }
    }
  }
  return activeBonuses;
}

export function computeEquipmentDerivedStats(equippedMap) {
  const stats = {};
  const add = (src) => {
    if (!src) return;
    for (const [k, v] of Object.entries(src)) {
      if (typeof v !== 'number' || v === 0) continue;
      if (k === 'poisonDuration') stats[k] = Math.max(stats[k] || 0, v);
      else stats[k] = (stats[k] || 0) + v;
    }
  };
  for (const item of Object.values(equippedMap || {})) {
    if (!item) continue;
    add(getEffectiveItemStats(item));
  }
  for (const sb of computeSetBonuses(equippedMap)) {
    add(sb.bonus);
  }
  return stats;
}
