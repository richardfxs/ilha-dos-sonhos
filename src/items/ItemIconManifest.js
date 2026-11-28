/**
 * Mapeamento centralizado de ícones licenciados (Game-Icons.net — CC BY 3.0)
 * com fundo transparente verdadeiro em public/assets/icons/items/ para todos os
 * 29 itens do catálogo de Ilha dos Sonhos.
 */

const IT = (file) => `/assets/icons/items/${file}`;
const PT = (file) => `/assets/icons/skills/painterly/${file}`;

export const ITEM_ICON_MANIFEST = {
  // Armas (11)
  wpn_sword_iron: IT('wpn_sword_iron.svg'),
  wpn_sword_golden: IT('wpn_sword_golden.svg'),
  wpn_claymore: IT('wpn_claymore.svg'),
  wpn_sword_big_golden: IT('wpn_sword_big_golden.svg'),
  wpn_axe: IT('wpn_axe.svg'),
  wpn_dagger_1: IT('wpn_dagger_1.svg'),
  wpn_dagger_shadow: IT('wpn_dagger_shadow.svg'),
  wpn_bow_wood: IT('wpn_bow_wood.svg'),
  wpn_crossbow_bone: IT('wpn_crossbow_bone.svg'),
  wpn_staff_necrotic: IT('wpn_staff_necrotic.svg'),
  wpn_wand_crystal: IT('wpn_wand_crystal.svg'),

  // Escudos (3)
  shd_round: IT('shd_round.svg'),
  shd_heater: IT('shd_heater.svg'),
  shd_celtic_golden: IT('shd_celtic_golden.svg'),

  // Armaduras (5)
  arm_ranger_hood: IT('arm_ranger_hood.svg'),
  arm_ranger_chest: IT('arm_ranger_chest.svg'),
  arm_ranger_gloves: IT('arm_ranger_gloves.svg'),
  arm_ranger_boots: IT('arm_ranger_boots.svg'),
  arm_belt_leather: PT('protect-orange-1.png'),

  // Acessórios (4)
  acc_amulet_1: IT('acc_amulet_1.svg'),
  acc_amulet_priest: IT('acc_amulet_priest.svg'),
  acc_ring_1: IT('acc_ring_1.svg'),
  acc_ring_crimson: IT('acc_ring_crimson.svg'),

  // Consumíveis (3)
  con_potion_hp: IT('con_potion_hp.svg'),
  con_potion_mana: IT('con_potion_mana.svg'),
  con_potion_antidote: IT('con_potion_antidote.svg'),

  // Materiais (3)
  mat_iron_ore: PT('rock-orange-1.png'),
  mat_shadow_essence: PT('horror-eerie-1.png'),
  mat_arcane_scroll: IT('mat_arcane_scroll.svg')
};

export const FALLBACK_ITEM_ICON = IT('hud_backpack.svg');

export function getItemIcon(itemId) {
  return ITEM_ICON_MANIFEST[itemId] || FALLBACK_ITEM_ICON;
}
