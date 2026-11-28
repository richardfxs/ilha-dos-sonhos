import { ITEM_RARITIES } from './EquipmentSchema.js';
import { getItemIcon } from './ItemIconManifest.js';

/**
 * Catálogo completo de armas (todos os 9 tipos), armaduras modulares (encaixe real no rig UAL),
 * cintos, amuletos, anéis, consumíveis empilháveis e materiais de forja/alquimia.
 * Todos os ícones vêm do manifesto centralizado ItemIconManifest.js (29/29 únicos).
 */

const W = (file) => `/assets/models/equipment/weapons/${file}`;
const S = (file) => `/assets/models/equipment/shields/${file}`;
const A = (file) => `/assets/models/equipment/accessories/${file}`;
const KK = (file) => `/assets/monsters/kaykit-skeletons/addons/kaykit_character_pack_skeletons/Assets/gltf/${file}`;
const ARM = (file) => `/assets/models/hero/outfits/Exports/glTF (Godot-Unreal)/Modular Parts/${file}`;

export const ITEM_CATALOG = {
  // ==================== ARMAS (9 TIPOS COMPLETOS) ====================
  wpn_sword_iron: {
    id: 'wpn_sword_iron', name: 'Espada Longa de Eldoria', category: 'weapon', weaponType: 'sword',
    slot: 'mainHand', setId: 'crimson_oath', rarity: 'common', minLevel: 1, maxStack: 1,
    description: 'Espada de aço temperado forjada pela guarda de Eldoria.',
    stats: { physicalDamage: 10, critChanceBonus: 0.03 },
    icon: getItemIcon('wpn_sword_iron'),
    assetFile: W('Sword.glb'), targetSize: 1.05,
    license: 'Quaternius CC0 1.0'
  },
  wpn_sword_golden: {
    id: 'wpn_sword_golden', name: 'Lâmina do Alvorecer', category: 'weapon', weaponType: 'sword',
    slot: 'mainHand', setId: null, rarity: 'epic', minLevel: 5, maxStack: 1,
    description: 'Espada consagrada que canaliza vigor físico e poder arcano.',
    stats: { physicalDamage: 22, magicPower: 12, critChanceBonus: 0.06 },
    icon: getItemIcon('wpn_sword_golden'),
    assetFile: W('Sword_Golden.glb'), targetSize: 1.12,
    license: 'Quaternius CC0 1.0'
  },
  wpn_claymore: {
    id: 'wpn_claymore', name: 'Montante Carmesim', category: 'weapon', weaponType: 'greatsword',
    slot: 'mainHand', setId: 'crimson_oath', rarity: 'rare', minLevel: 2, maxStack: 1,
    description: 'Espada pesada de duas mãos capaz de fender armaduras em golpes amplos.',
    stats: { physicalDamage: 24, critMultiplierBonus: 0.2, attackRangeBonus: 0.35 },
    icon: getItemIcon('wpn_claymore'),
    assetFile: W('Claymore.glb'), targetSize: 1.25,
    license: 'Quaternius CC0 1.0'
  },
  wpn_sword_big_golden: {
    id: 'wpn_sword_big_golden', name: 'Execradora Solar', category: 'weapon', weaponType: 'greatsword',
    slot: 'mainHand', setId: null, rarity: 'unique', minLevel: 6, maxStack: 1,
    description: 'Relíquia única forjada em ouro rúnico; incendeia críticos com força descomunal.',
    stats: { physicalDamage: 36, critChanceBonus: 0.08, critMultiplierBonus: 0.35, elementalDamagePct: 0.18 },
    icon: getItemIcon('wpn_sword_big_golden'),
    assetFile: W('Sword_big_Golden.glb'), targetSize: 1.32,
    license: 'Quaternius CC0 1.0'
  },
  wpn_axe: {
    id: 'wpn_axe', name: 'Machado de Guerra', category: 'weapon', weaponType: 'axe',
    slot: 'mainHand', setId: null, rarity: 'magic', minLevel: 1, maxStack: 1,
    description: 'Machado pesado de gume largo, ideal para impactos brutais.',
    stats: { physicalDamage: 14, heavyAttackBonusPct: 0.14 },
    icon: getItemIcon('wpn_axe'),
    assetFile: W('Axe.glb'), targetSize: 1.02,
    license: 'Quaternius CC0 1.0'
  },
  wpn_dagger_1: {
    id: 'wpn_dagger_1', name: 'Adaga de Batedor', category: 'weapon', weaponType: 'dagger',
    slot: 'mainHand', setId: null, rarity: 'common', minLevel: 1, maxStack: 1,
    description: 'Lâmina leve e rápida para ataques críticos e golpes velozes.',
    stats: { physicalDamage: 8, attackSpeedBonus: 0.14, critChanceBonus: 0.07 },
    icon: getItemIcon('wpn_dagger_1'),
    assetFile: W('Dagger.glb'), targetSize: 0.56,
    license: 'Quaternius CC0 1.0'
  },
  wpn_dagger_shadow: {
    id: 'wpn_dagger_shadow', name: 'Presa das Sombras', category: 'weapon', weaponType: 'dagger',
    slot: 'mainHand', setId: null, rarity: 'rare', minLevel: 3, maxStack: 1,
    description: 'Adaga enegrecida embebida em toxina sombria.',
    stats: { physicalDamage: 15, critChanceBonus: 0.1, poisonDps: 7, poisonDuration: 4.0 },
    icon: getItemIcon('wpn_dagger_shadow'),
    assetFile: W('Dagger_2.glb'), targetSize: 0.62,
    license: 'Quaternius CC0 1.0'
  },
  wpn_bow_wood: {
    id: 'wpn_bow_wood', name: 'Arco de Caçador', category: 'weapon', weaponType: 'bow',
    slot: 'mainHand', setId: null, rarity: 'common', minLevel: 1, maxStack: 1,
    description: 'Arco flexível de freixo para disparos precisos e maior alcance.',
    stats: { physicalDamage: 12, projectileDamagePct: 0.14, attackRangeBonus: 0.45 },
    icon: getItemIcon('wpn_bow_wood'),
    assetFile: W('Bow_Wooden.glb'), targetSize: 1.15,
    license: 'Quaternius CC0 1.0'
  },
  wpn_crossbow_bone: {
    id: 'wpn_crossbow_bone', name: 'Besta dos Ossos', category: 'weapon', weaponType: 'crossbow',
    slot: 'mainHand', setId: null, rarity: 'rare', minLevel: 2, maxStack: 1,
    description: 'Besta pesada recuperada das catacumbas, dispara virotes perfurantes.',
    stats: { physicalDamage: 18, projectileDamagePct: 0.22, critChanceBonus: 0.06, attackRangeBonus: 0.5 },
    icon: getItemIcon('wpn_crossbow_bone'),
    assetFile: KK('Skeleton_Crossbow.gltf'), targetSize: 0.92,
    license: 'KayKit CC0 1.0'
  },
  wpn_staff_necrotic: {
    id: 'wpn_staff_necrotic', name: 'Cajado das Cinzas Arcanas', category: 'weapon', weaponType: 'staff',
    slot: 'mainHand', setId: 'arcane_conclave', rarity: 'rare', minLevel: 2, maxStack: 1,
    description: 'Cajado ritualístico que amplifica magias elementais e reduz recargas.',
    stats: { magicPower: 22, maxMana: 35, elementalDamagePct: 0.16, cooldownReductionPct: 0.08 },
    icon: getItemIcon('wpn_staff_necrotic'),
    assetFile: KK('Skeleton_Staff.gltf'), targetSize: 1.48,
    license: 'KayKit CC0 1.0'
  },
  wpn_wand_crystal: {
    id: 'wpn_wand_crystal', name: 'Varinha de Cristal Lunar', category: 'weapon', weaponType: 'wand',
    slot: 'mainHand', setId: 'arcane_conclave', rarity: 'magic', minLevel: 1, maxStack: 1,
    description: 'Varinha leve de uma mão que acelera conjurações e eleva o poder mágico.',
    stats: { magicPower: 14, maxMana: 20, attackSpeedBonus: 0.08, spellCritChanceBonus: 0.06 },
    icon: getItemIcon('wpn_wand_crystal'),
    assetFile: W('Hammer_Small.glb'), targetSize: 0.58,
    license: 'Quaternius CC0 1.0'
  },

  // ==================== ESCUDOS (MÃO SECUNDÁRIA) ====================
  shd_round: {
    id: 'shd_round', name: 'Broquel de Madeira', category: 'shield', weaponType: 'shield',
    slot: 'offHand', setId: null, rarity: 'common', minLevel: 1, maxStack: 1,
    description: 'Escudo leve de carvalho reforçado com aros de ferro.',
    stats: { physicalDefense: 4, maxHp: 18 },
    icon: getItemIcon('shd_round'),
    assetFile: S('Shield_Round.glb'), targetSize: 0.46,
    license: 'Quaternius CC0 1.0'
  },
  shd_heater: {
    id: 'shd_heater', name: 'Escudo da Guarda de Eldoria', category: 'shield', weaponType: 'shield',
    slot: 'offHand', setId: 'crimson_oath', rarity: 'magic', minLevel: 1, maxStack: 1,
    description: 'Escudo heráldico confiável para absorver golpes frontais.',
    stats: { physicalDefense: 7, maxHp: 30, damageReductionPct: 0.04 },
    icon: getItemIcon('shd_heater'),
    assetFile: S('Shield_Heater.glb'), targetSize: 0.48,
    license: 'Quaternius CC0 1.0'
  },
  shd_celtic_golden: {
    id: 'shd_celtic_golden', name: 'Égide Celta Dourada', category: 'shield', weaponType: 'shield',
    slot: 'offHand', setId: null, rarity: 'legendary', minLevel: 5, maxStack: 1,
    description: 'Escudo ancestral banhado em ouro; concede proteção física e arcana.',
    stats: { physicalDefense: 14, magicResist: 14, maxHp: 60, damageReductionPct: 0.08 },
    icon: getItemIcon('shd_celtic_golden'),
    assetFile: S('Shield_Celtic_Golden.glb'), targetSize: 0.54,
    license: 'Quaternius CC0 1.0'
  },

  // ==================== ARMADURAS MODULARES VISÍVEIS NO HERÓI (RIG UAL 65 OSSOS) ====================
  arm_ranger_hood: {
    id: 'arm_ranger_hood', name: 'Capuz do Patrulheiro', category: 'armor',
    slot: 'helmet', setId: 'ranger_of_eldoria', rarity: 'magic', minLevel: 1, maxStack: 1,
    description: 'Capuz de couro tratado que protege contra intempéries e golpes de raspão.',
    stats: { physicalDefense: 4, evasionChance: 0.04, maxHp: 18 },
    icon: getItemIcon('arm_ranger_hood'),
    visualParts: [ARM('Male_Ranger_Head_Hood.gltf')],
    license: 'Quaternius CC0 1.0'
  },
  arm_ranger_chest: {
    id: 'arm_ranger_chest', name: 'Couraça do Patrulheiro', category: 'armor',
    slot: 'chest', setId: 'ranger_of_eldoria', rarity: 'magic', minLevel: 1, maxStack: 1,
    description: 'Peitoral reforçado com ombreira e proteção de pernas da ordem de Eldoria.',
    stats: { physicalDefense: 8, maxHp: 42, hpRegenPerSec: 1.0 },
    icon: getItemIcon('arm_ranger_chest'),
    visualParts: [
      ARM('Male_Ranger_Body.gltf'),
      ARM('Male_Ranger_Legs.gltf'),
      ARM('Male_Ranger_Acc_Pauldron.gltf')
    ],
    license: 'Quaternius CC0 1.0'
  },
  arm_ranger_gloves: {
    id: 'arm_ranger_gloves', name: 'Braçadeiras do Patrulheiro', category: 'armor',
    slot: 'gloves', setId: 'ranger_of_eldoria', rarity: 'common', minLevel: 1, maxStack: 1,
    description: 'Luvas e braçadeiras ajustadas para firmeza no combate.',
    stats: { physicalDefense: 3, attackSpeedBonus: 0.06, critChanceBonus: 0.03 },
    icon: getItemIcon('arm_ranger_gloves'),
    visualParts: [ARM('Male_Ranger_Arms.gltf')],
    license: 'Quaternius CC0 1.0'
  },
  arm_ranger_boots: {
    id: 'arm_ranger_boots', name: 'Botas do Patrulheiro', category: 'armor',
    slot: 'boots', setId: 'ranger_of_eldoria', rarity: 'common', minLevel: 1, maxStack: 1,
    description: 'Botas reforçadas para marchas rápidas por estradas e trilhas sombrias.',
    stats: { physicalDefense: 3, moveSpeedPct: 0.08, evasionChance: 0.03 },
    icon: getItemIcon('arm_ranger_boots'),
    visualParts: [ARM('Male_Ranger_Feet_Boots.gltf')],
    license: 'Quaternius CC0 1.0'
  },
  arm_belt_leather: {
    id: 'arm_belt_leather', name: 'Cinto de Couro Reforçado', category: 'armor',
    slot: 'belt', setId: 'crimson_oath', rarity: 'magic', minLevel: 1, maxStack: 1,
    description: 'Cinturão largo com fivelas de ferro que sustenta o vigor em batalha.',
    stats: { maxHp: 28, physicalDefense: 3, hpRegenPerSec: 1.2 },
    icon: getItemIcon('arm_belt_leather'),
    license: 'Game-Icons CC BY 3.0'
  },

  // ==================== ACESSÓRIOS (AMULETOS E ANÉIS) ====================
  acc_amulet_1: {
    id: 'acc_amulet_1', name: 'Amuleto de Cobre Antigo', category: 'accessory',
    slot: 'amulet', setId: 'arcane_conclave', rarity: 'common', minLevel: 1, maxStack: 1,
    description: 'Pingente gravado com runas de proteção vital e foco arcano.',
    stats: { maxHp: 22, maxMana: 20, magicResist: 5 },
    icon: getItemIcon('acc_amulet_1'),
    assetFile: A('Necklace1.glb'),
    license: 'Quaternius CC0 1.0'
  },
  acc_amulet_priest: {
    id: 'acc_amulet_priest', name: 'Medalhão do Santuário', category: 'accessory',
    slot: 'amulet', setId: 'arcane_conclave', rarity: 'rare', minLevel: 3, maxStack: 1,
    description: 'Relíquia sagrada que reduz recargas e eleva o poder mágico.',
    stats: { magicPower: 14, magicResist: 10, cooldownReductionPct: 0.07, hpRegenPerSec: 1.5 },
    icon: getItemIcon('acc_amulet_priest'),
    assetFile: A('Necklace2.glb'),
    license: 'Quaternius CC0 1.0'
  },
  acc_ring_1: {
    id: 'acc_ring_1', name: 'Anel de Ferro Simples', category: 'accessory',
    slot: 'ring1', setId: null, rarity: 'common', minLevel: 1, maxStack: 1,
    description: 'Anel discreto que fortalece o vigor do portador.',
    stats: { maxHp: 18, physicalDamage: 3 },
    icon: getItemIcon('acc_ring_1'),
    assetFile: A('Ring1.glb'),
    license: 'Quaternius CC0 1.0'
  },
  acc_ring_crimson: {
    id: 'acc_ring_crimson', name: 'Anel Rubi Carmesim', category: 'accessory',
    slot: 'ring2', setId: null, rarity: 'rare', minLevel: 2, maxStack: 1,
    description: 'Gema rubra que alimenta acertos críticos e dreno vital.',
    stats: { physicalDamage: 7, critChanceBonus: 0.05, lifeOnHit: 3 },
    icon: getItemIcon('acc_ring_crimson'),
    assetFile: A('Ring4.glb'),
    license: 'Quaternius CC0 1.0'
  },

  // ==================== CONSUMÍVEIS EMPILHÁVEIS ====================
  con_potion_hp: {
    id: 'con_potion_hp', name: 'Poção Rubra de Vitalidade', category: 'consumable',
    slot: null, rarity: 'common', minLevel: 1, maxStack: 20,
    description: 'Restaura 65 pontos de Vida imediatamente ao beber.',
    stats: { healHp: 65 },
    icon: getItemIcon('con_potion_hp'),
    assetFile: A('Potion1_Filled.glb'),
    license: 'Quaternius CC0 1.0'
  },
  con_potion_mana: {
    id: 'con_potion_mana', name: 'Elixir Azul Arcano', category: 'consumable',
    slot: null, rarity: 'magic', minLevel: 1, maxStack: 20,
    description: 'Restaura 50 pontos de Mana instantaneamente.',
    stats: { restoreMana: 50 },
    icon: getItemIcon('con_potion_mana'),
    assetFile: A('Potion2_Filled.glb'),
    license: 'Quaternius CC0 1.0'
  },
  con_potion_antidote: {
    id: 'con_potion_antidote', name: 'Tônico Purificador', category: 'consumable',
    slot: null, rarity: 'magic', minLevel: 1, maxStack: 20,
    description: 'Purifica venenos e restaura 30 pontos de Vida.',
    stats: { healHp: 30, cleanse: 1 },
    icon: getItemIcon('con_potion_antidote'),
    assetFile: A('Potion3_Filled.glb'),
    license: 'Quaternius CC0 1.0'
  },

  // ==================== MATERIAIS DE FORJA E ALQUIMIA EMPILHÁVEIS ====================
  mat_iron_ore: {
    id: 'mat_iron_ore', name: 'Minério de Ferro Bruto', category: 'material',
    slot: null, rarity: 'common', minLevel: 1, maxStack: 99,
    description: 'Metal bruto utilizado na forja de armas e armaduras.',
    stats: {},
    icon: getItemIcon('mat_iron_ore'),
    license: 'Game-Icons CC BY 3.0'
  },
  mat_shadow_essence: {
    id: 'mat_shadow_essence', name: 'Essência Sombria', category: 'material',
    slot: null, rarity: 'rare', minLevel: 1, maxStack: 99,
    description: 'Resíduo etéreo extraído de saqueadores e mortos-vivos corrompidos.',
    stats: {},
    icon: getItemIcon('mat_shadow_essence'),
    license: 'Game-Icons CC BY 3.0'
  },
  mat_arcane_scroll: {
    id: 'mat_arcane_scroll', name: 'Pergaminho Rúnico', category: 'material',
    slot: null, rarity: 'magic', minLevel: 1, maxStack: 99,
    description: 'Pergaminho inscrito com glifos para encantamento futuro.',
    stats: {},
    icon: getItemIcon('mat_arcane_scroll'),
    assetFile: A('Scroll.glb'),
    license: 'Quaternius CC0 1.0'
  }
};

export const ITEM_AFFIX_POOL = [
  { id: 'feroz', name: 'Feroz', stats: { physicalDamage: 4 } },
  { id: 'brutal', name: 'Brutal', stats: { physicalDamage: 7, critMultiplierBonus: 0.1 } },
  { id: 'preciso', name: 'Preciso', stats: { critChanceBonus: 0.04 } },
  { id: 'celere', name: 'Célere', stats: { attackSpeedBonus: 0.07 } },
  { id: 'vital', name: 'do Vigor', stats: { maxHp: 22 } },
  { id: 'ferreo', name: 'de Ferro', stats: { physicalDefense: 4 } },
  { id: 'arcano', name: 'Arcano', stats: { magicPower: 8, maxMana: 18 } },
  { id: 'elemental', name: 'Elemental', stats: { elementalDamagePct: 0.1 } },
  { id: 'espectral', name: 'das Sombras', stats: { evasionChance: 0.05, moveSpeedPct: 0.04 } },
  { id: 'venenoso', name: 'Peçonhento', stats: { poisonDps: 4, poisonDuration: 3.5 } },
  { id: 'eficiente', name: 'da Cadência', stats: { cooldownReductionPct: 0.05 } },
  { id: 'sanguineo', name: 'Sanguíneo', stats: { lifeOnHit: 3, hpRegenPerSec: 1.0 } }
];

let _instanceSeq = 1;

export function generateItemInstanceId(templateId) {
  return `${templateId}_${Date.now().toString(36)}_${(_instanceSeq++).toString(36)}`;
}

export function createItemInstance(templateId, { rarity = null, quantity = 1, itemLevel = null, seed = null } = {}) {
  const tpl = ITEM_CATALOG[templateId];
  if (!tpl) return null;

  const finalRarity = ITEM_RARITIES[rarity] ? rarity : tpl.rarity;
  const rarCfg = ITEM_RARITIES[finalRarity] || ITEM_RARITIES.common;
  const maxStack = tpl.maxStack || 1;
  const qty = Math.max(1, Math.min(maxStack, Math.floor(quantity || 1)));
  const lvl = itemLevel || tpl.minLevel || 1;

  // Escala atributos base pela raridade apenas para equipamentos
  const scaledStats = { ...(tpl.stats || {}) };
  const affixes = [];
  const usedSeed = seed ?? Math.floor(Math.random() * 1e9);

  if (tpl.slot) {
    const mult = rarCfg.multiplier || 1;
    for (const [k, v] of Object.entries(scaledStats)) {
      if (typeof v !== 'number') continue;
      if (k === 'poisonDuration' || k === 'attackRangeBonus') continue;
      scaledStats[k] = v < 1 ? Number((v * mult).toFixed(3)) : Math.round(v * mult);
    }

    const affixCount = rarCfg.affixCount || 0;
    const pool = [...ITEM_AFFIX_POOL];
    let s = usedSeed;
    for (let i = 0; i < affixCount && pool.length > 0; i++) {
      s = (s * 1664525 + 1013904223) >>> 0;
      const pickIdx = s % pool.length;
      const af = pool.splice(pickIdx, 1)[0];
      affixes.push({ name: af.name, stats: { ...af.stats } });
    }
  }

  let displayName = tpl.name;
  if (tpl.slot && affixes.length > 0 && finalRarity !== 'unique') {
    displayName = `${tpl.name} ${affixes[0].name}`;
  }

  return {
    ...tpl,
    templateId: tpl.id,
    instanceId: generateItemInstanceId(tpl.id),
    name: displayName,
    rarity: finalRarity,
    quantity: qty,
    itemLevel: lvl,
    stats: scaledStats,
    affixes,
    seed: usedSeed
  };
}
