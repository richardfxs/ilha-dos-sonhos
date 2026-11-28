/**
 * Zonas naturais de spawn regional de Ilha dos Sonhos (2400×2400m).
 * Carregadas sob demanda por proximidade em CombatSystem (135m carga / 185m hibernação),
 * substituindo os antigos 5 saqueadores temporários de teste ao norte de Eldoria.
 */

export const REGIONAL_SPAWN_ZONES = [
  // ==================== VALE DE ELDORIA (ARREDORES & ESTRADAS) ====================
  {
    id: 'zone_eldoria_south_bandits',
    region: 'eldoria',
    name: 'Acampamento dos Salteadores da Estrada Sul',
    x: -34,
    z: 116,
    spawns: [
      { id: 'eld_bandit_1', archetype: 'shadow_bandit', dx: -4, dz: -2 },
      { id: 'eld_bandit_2', archetype: 'shadow_bandit', dx: 4, dz: -3 },
      { id: 'eld_crossbow_1', archetype: 'bandit_crossbowman', dx: 0, dz: 5 }
    ]
  },
  {
    id: 'zone_eldoria_east_chapel',
    region: 'eldoria',
    name: 'Saqueadores da Capela Arruinada',
    x: 126,
    z: 48,
    spawns: [
      { id: 'eld_chapel_bandit_1', archetype: 'shadow_bandit', dx: -4, dz: 2 },
      { id: 'eld_chapel_crossbow_1', archetype: 'bandit_crossbowman', dx: 5, dz: -2 }
    ]
  },

  // ==================== FLORESTA DOS SUSSURROS ====================
  {
    id: 'zone_forest_lumber_outskirts',
    region: 'forest',
    name: 'Bordas do Vilarejo dos Lenhadores',
    x: -512,
    z: -108,
    spawns: [
      { id: 'for_lumb_stalker_1', archetype: 'forest_stalker', dx: -5, dz: 2 },
      { id: 'for_lumb_stalker_2', archetype: 'forest_stalker', dx: 4, dz: -3 },
      { id: 'for_lumb_druid_1', archetype: 'corrupted_druid', dx: -1, dz: -6 }
    ]
  },
  {
    id: 'zone_forest_hunter_camp',
    region: 'forest',
    name: 'Emboscada do Acampamento dos Caçadores',
    x: -332,
    z: -28,
    spawns: [
      { id: 'for_stalker_1', archetype: 'forest_stalker', dx: -4, dz: 2 },
      { id: 'for_stalker_2', archetype: 'forest_stalker', dx: 4, dz: -3 }
    ]
  },
  {
    id: 'zone_forest_glade_shrine',
    region: 'forest',
    name: 'Guardiões Corrompidos da Clareira',
    x: -684,
    z: -242,
    spawns: [
      { id: 'for_glade_stalker_1', archetype: 'forest_stalker', dx: -6, dz: 3 },
      { id: 'for_glade_stalker_2', archetype: 'forest_stalker', dx: 6, dz: 2 },
      { id: 'for_glade_druid_1', archetype: 'corrupted_druid', dx: 0, dz: -5 }
    ]
  },
  {
    id: 'zone_forest_stone_circle',
    region: 'forest',
    name: 'Círculo de Pedras dos Sussurros',
    x: -756,
    z: 114,
    spawns: [
      { id: 'for_circle_stalker_1', archetype: 'forest_stalker', dx: -5, dz: 4 },
      { id: 'for_circle_druid_1', archetype: 'corrupted_druid', dx: 4, dz: -4 }
    ]
  },

  // ==================== PÂNTANO DAS SOMBRAS ====================
  {
    id: 'zone_swamp_stilt_edge',
    region: 'swamp',
    name: 'Margens da Vila Palafita',
    x: 492,
    z: 188,
    spawns: [
      { id: 'swp_stilt_ghoul_1', archetype: 'swamp_ghoul', dx: -4, dz: 2 },
      { id: 'swp_stilt_ghoul_2', archetype: 'swamp_ghoul', dx: 4, dz: -2 },
      { id: 'swp_stilt_necro_1', archetype: 'bog_necromancer', dx: 2, dz: 5 }
    ]
  },
  {
    id: 'zone_swamp_pier',
    region: 'swamp',
    name: 'Mortos do Cais Apodrecido',
    x: 336,
    z: 132,
    spawns: [
      { id: 'swp_ghoul_1', archetype: 'swamp_ghoul', dx: -4, dz: 2 },
      { id: 'swp_ghoul_2', archetype: 'swamp_ghoul', dx: 4, dz: -2 }
    ]
  },
  {
    id: 'zone_swamp_sunken_temple',
    region: 'swamp',
    name: 'Culto do Templo Afundado',
    x: 716,
    z: 332,
    spawns: [
      { id: 'swp_temple_ghoul_1', archetype: 'swamp_ghoul', dx: -6, dz: 4 },
      { id: 'swp_temple_ghoul_2', archetype: 'swamp_ghoul', dx: 6, dz: 4 },
      { id: 'swp_temple_necro_1', archetype: 'bog_necromancer', dx: 0, dz: -3 }
    ]
  },

  // ==================== MONTANHAS DE FERRO ====================
  {
    id: 'zone_mountains_collapsed_mine',
    region: 'mountains',
    name: 'Invasores da Mina Desabada',
    x: 174,
    z: -312,
    spawns: [
      { id: 'mtn_raider_1', archetype: 'mountain_raider', dx: -4, dz: 2 },
      { id: 'mtn_raider_2', archetype: 'mountain_raider', dx: 4, dz: -3 }
    ]
  },
  {
    id: 'zone_mountains_pedraferro',
    region: 'mountains',
    name: 'Guarnição de Pedraferro',
    x: 274,
    z: -482,
    spawns: [
      { id: 'mtn_pf_raider_1', archetype: 'mountain_raider', dx: -6, dz: 3 },
      { id: 'mtn_pf_juggernaut_1', archetype: 'iron_juggernaut', dx: 4, dz: -2 }
    ]
  },
  {
    id: 'zone_mountains_khaz_iron',
    region: 'mountains',
    name: 'Defensores de Khaz-Iron',
    x: 520,
    z: -722,
    spawns: [
      { id: 'mtn_khaz_raider_1', archetype: 'mountain_raider', dx: -7, dz: 4 },
      { id: 'mtn_khaz_raider_2', archetype: 'mountain_raider', dx: 7, dz: 4 },
      { id: 'mtn_khaz_juggernaut_1', archetype: 'iron_juggernaut', dx: 0, dz: -2 }
    ]
  },

  // ==================== TERRAS DEVASTADAS ====================
  {
    id: 'zone_wastes_ashvale',
    region: 'wastes',
    name: 'Patrulha das Cinzas em Cinzavale',
    x: -116,
    z: 458,
    spawns: [
      { id: 'wst_ash_skel_1', archetype: 'skeleton_warrior', dx: -5, dz: 2 },
      { id: 'wst_ash_skel_2', archetype: 'skeleton_warrior', dx: 5, dz: -2 },
      { id: 'wst_ash_mage_1', archetype: 'skeleton_mage', dx: 0, dz: 6 }
    ]
  },
  {
    id: 'zone_wastes_cemetery',
    region: 'wastes',
    name: 'Legião do Cemitério dos Esquecidos',
    x: 120,
    z: 662,
    spawns: [
      { id: 'wst_cem_skel_1', archetype: 'skeleton_warrior', dx: -5, dz: 3 },
      { id: 'wst_cem_skel_2', archetype: 'skeleton_warrior', dx: 5, dz: 3 },
      { id: 'wst_cem_mage_1', archetype: 'skeleton_mage', dx: 0, dz: -4 }
    ]
  },
  {
    id: 'zone_wastes_morvath_boss',
    region: 'wastes',
    name: 'Pátio do Castelo de Morvath (Chefe)',
    x: -260,
    z: 878,
    spawns: [
      { id: 'wst_morvath_guard_1', archetype: 'skeleton_warrior', dx: -7, dz: 5 },
      { id: 'wst_morvath_guard_2', archetype: 'skeleton_warrior', dx: 7, dz: 5 },
      { id: 'wst_morvath_boss', archetype: 'crypt_overlord_boss', dx: 0, dz: -2 }
    ]
  },

  // ==================== SANTUÁRIO PROIBIDO ====================
  {
    id: 'zone_sanctuary_pilgrim_guard',
    region: 'sanctuary',
    name: 'Vigia do Assentamento dos Peregrinos',
    x: -586,
    z: -584,
    spawns: [
      { id: 'snc_pilg_cultist_1', archetype: 'abyssal_cultist', dx: -5, dz: 3 },
      { id: 'snc_pilg_cultist_2', archetype: 'abyssal_cultist', dx: 5, dz: -3 },
      { id: 'snc_pilg_mage_1', archetype: 'skeleton_mage', dx: 0, dz: -6 }
    ]
  },
  {
    id: 'zone_sanctuary_arena',
    region: 'sanctuary',
    name: 'Anfiteatro Ritualístico',
    x: -738,
    z: -732,
    spawns: [
      { id: 'snc_cultist_1', archetype: 'abyssal_cultist', dx: -6, dz: 4 },
      { id: 'snc_cultist_2', archetype: 'abyssal_cultist', dx: 6, dz: 4 },
      { id: 'snc_mage_1', archetype: 'skeleton_mage', dx: 0, dz: -5 }
    ]
  },
  {
    id: 'zone_sanctuary_temple_boss',
    region: 'sanctuary',
    name: 'Templo Monumental (Chefe)',
    x: -880,
    z: -876,
    spawns: [
      { id: 'snc_temple_cultist_1', archetype: 'abyssal_cultist', dx: -7, dz: 5 },
      { id: 'snc_temple_cultist_2', archetype: 'abyssal_cultist', dx: 7, dz: 5 },
      { id: 'snc_temple_boss', archetype: 'sanctuary_guardian_boss', dx: 0, dz: -2 }
    ]
  }
];
