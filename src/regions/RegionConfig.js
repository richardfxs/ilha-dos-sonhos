// Configuração das 6 grandes regiões da Ilha dos Sonhos (2400x2400m — 5,76 km²)
// Vale de Eldoria preservado no centro (0, 15) com spawn em (0, 24).

export const WORLD_SIZE = 2400;
export const WORLD_HALF = WORLD_SIZE / 2;
export const WATER_LEVEL = 1.65;

export const REGIONS = {
  eldoria: {
    id: 'eldoria',
    name: 'Vale de Eldoria',
    subtitle: 'Último bastião dos homens livres',
    center: { x: 0, z: 15 },
    radius: 340,
    spawn: { x: 0, z: 24 },
    fogColor: 0x3a322e,
    fogDensity: 0.0068,
    skyTop: 0x26293d,
    skyHorizon: 0x765c4b,
    sunColor: 0xffe4b8,
    sunIntensity: 2.35,
    hemiSky: 0x99a9c8,
    hemiGround: 0x4b3b2d,
    hemiIntensity: 0.72,
    particleColor: 0xffd578,
    minimapColor: '#4c5f3b'
  },
  forest: {
    id: 'forest',
    name: 'Floresta dos Sussurros',
    subtitle: 'Onde as árvores antigas murmuram segredos',
    center: { x: -620, z: -140 },
    radius: 480,
    spawn: { x: -480, z: -90 },
    fogColor: 0x1e2c26,
    fogDensity: 0.0092,
    skyTop: 0x162226,
    skyHorizon: 0x3b4e45,
    sunColor: 0xcfe8c8,
    sunIntensity: 1.85,
    hemiSky: 0x6c8a7c,
    hemiGround: 0x283226,
    hemiIntensity: 0.65,
    particleColor: 0xa8e69a,
    minimapColor: '#243c2c'
  },
  swamp: {
    id: 'swamp',
    name: 'Pântano das Sombras',
    subtitle: 'Águas turvas e neblina de maus presságios',
    center: { x: 620, z: 240 },
    radius: 470,
    spawn: { x: 460, z: 170 },
    fogColor: 0x202a24,
    fogDensity: 0.0112,
    skyTop: 0x171f1d,
    skyHorizon: 0x3d4b40,
    sunColor: 0xbad1a4,
    sunIntensity: 1.45,
    hemiSky: 0x62735e,
    hemiGround: 0x272a20,
    hemiIntensity: 0.62,
    particleColor: 0x9ec47c,
    minimapColor: '#2d3a2c'
  },
  mountains: {
    id: 'mountains',
    name: 'Montanhas de Ferro',
    subtitle: 'Escarpa cinzenta e picos nevados das antigas minas',
    center: { x: 380, z: -680 },
    radius: 500,
    spawn: { x: 260, z: -490 },
    fogColor: 0x343a44,
    fogDensity: 0.0058,
    skyTop: 0x222a38,
    skyHorizon: 0x5c6472,
    sunColor: 0xdfeafc,
    sunIntensity: 2.15,
    hemiSky: 0x8ea2be,
    hemiGround: 0x3f3c3a,
    hemiIntensity: 0.72,
    particleColor: 0xd8e8ff,
    minimapColor: '#5b5e66'
  },
  wastes: {
    id: 'wastes',
    name: 'Terras Devastadas',
    subtitle: 'Cinzas de aldeias tombadas e ecos da guerra',
    center: { x: -240, z: 680 },
    radius: 520,
    spawn: { x: -120, z: 440 },
    fogColor: 0x2d2420,
    fogDensity: 0.0086,
    skyTop: 0x241918,
    skyHorizon: 0x5e3d2d,
    sunColor: 0xffb380,
    sunIntensity: 1.8,
    hemiSky: 0x876759,
    hemiGround: 0x36241d,
    hemiIntensity: 0.62,
    particleColor: 0xff7a42,
    minimapColor: '#563c2d'
  },
  sanctuary: {
    id: 'sanctuary',
    name: 'Santuário Proibido',
    subtitle: 'Altar profano sob vigília de pedra antiga',
    center: { x: -760, z: -760 },
    radius: 420,
    spawn: { x: -560, z: -560 },
    fogColor: 0x211929,
    fogDensity: 0.0095,
    skyTop: 0x140e22,
    skyHorizon: 0x452c52,
    sunColor: 0xd0a8ff,
    sunIntensity: 1.65,
    hemiSky: 0x7c5ca1,
    hemiGround: 0x2b1d33,
    hemiIntensity: 0.62,
    particleColor: 0xc78cff,
    minimapColor: '#3d284b'
  }
};

export const REGION_LIST = Object.values(REGIONS);

// Pontos de Interesse (POIs) da expansão do mundo aberto.
// Compartilhados por TerrainHeight (platôs suaves), RoadNetwork, VegetationSystem, HUD e WorldExpansion.
export const WORLD_POIS = [
  // Arredores do Vale de Eldoria (cenas acessíveis logo ao sair pelos portões + novos assentamentos)
  { id: 'eldoria_destroyed_cart', name: 'Carroça Destruída da Estrada Sul', region: 'eldoria', x: -16, z: 90, radius: 18, targetY: null, tier: 'minor' },
  { id: 'eldoria_south_bandit_camp', name: 'Acampamento dos Salteadores', region: 'eldoria', x: -34, z: 116, radius: 22, targetY: null, tier: 'minor' },
  { id: 'eldoria_south_inn', name: 'Pousada da Estrada Sul', region: 'eldoria', x: -72, z: 165, radius: 24, targetY: null, tier: 'minor' },
  { id: 'eldoria_farms', name: 'Fazendas do Sul e Moinho', region: 'eldoria', x: -115, z: 215, radius: 42, targetY: 6.0, tier: 'major' },
  { id: 'eldoria_east_mill', name: 'Moinho do Riacho Leste', region: 'eldoria', x: 96, z: -55, radius: 24, targetY: null, tier: 'minor' },
  { id: 'eldoria_ribeiraverde', name: 'Vila de Ribeiraverde', region: 'eldoria', x: 195, z: -95, radius: 48, targetY: 6.2, tier: 'major' },
  { id: 'eldoria_hills_crypt', name: 'Cripta Subterrânea das Colinas', region: 'eldoria', x: 185, z: -205, radius: 36, targetY: 6.4, tier: 'major' },
  { id: 'eldoria_west_post', name: 'Posto da Encruzilhada Oeste', region: 'eldoria', x: -215, z: 25, radius: 34, targetY: 6.1, tier: 'major' },
  { id: 'eldoria_saint_valerio_abbey', name: 'Abadia de São Valério', region: 'eldoria', x: -255, z: -185, radius: 44, targetY: 8.2, tier: 'major' },
  { id: 'eldoria_north_tower', name: 'Torre de Vigia do Passo Norte', region: 'eldoria', x: 122, z: -215, radius: 26, targetY: 6.8, tier: 'minor' },
  { id: 'eldoria_roadside_chapel', name: 'Capela Arruinada da Estrada Leste', region: 'eldoria', x: 124, z: 38, radius: 26, targetY: null, tier: 'minor' },
  { id: 'eldoria_nw_watch_ruins', name: 'Ruínas da Velha Torre do Vale', region: 'eldoria', x: -140, z: -112, radius: 24, targetY: null, tier: 'minor' },
  { id: 'eldoria_golden_shrine', name: 'Santuário da Colina Dourada', region: 'eldoria', x: -185, z: 130, radius: 20, targetY: 7.4, tier: 'minor' },

  // Floresta dos Sussurros
  { id: 'forest_hunter_camp', name: 'Acampamento dos Caçadores', region: 'forest', x: -320, z: -20, radius: 24, targetY: null, tier: 'minor' },
  { id: 'forest_lumber_village', name: 'Vilarejo dos Lenhadores — Madeiravale', region: 'forest', x: -480, z: -90, radius: 48, targetY: 7.1, tier: 'major' },
  { id: 'forest_silvaguarda', name: 'Bastilha Verde de Silvaguarda', region: 'forest', x: -440, z: 190, radius: 48, targetY: 7.2, tier: 'major' },
  { id: 'forest_hermit_cabin', name: 'Cabana Abandonada do Eremita', region: 'forest', x: -580, z: 65, radius: 24, targetY: 7.4, tier: 'minor' },
  { id: 'forest_waterfall_glade', name: 'Cachoeira da Clareira Oculta', region: 'forest', x: -585, z: -340, radius: 34, targetY: 5.9, tier: 'minor' },
  { id: 'forest_glade_shrine', name: 'Santuário da Clareira Antiga', region: 'forest', x: -690, z: -250, radius: 36, targetY: 7.8, tier: 'major' },
  { id: 'forest_stone_circle', name: 'Círculo de Pedras dos Sussurros', region: 'forest', x: -760, z: 120, radius: 36, targetY: 7.5, tier: 'major' },
  { id: 'forest_deep_tower', name: 'Torre Velha da Mata Profunda', region: 'forest', x: -820, z: -110, radius: 28, targetY: null, tier: 'minor' },
  { id: 'forest_root_catacombs', name: 'Catacumbas das Raízes Antigas', region: 'forest', x: -895, z: -210, radius: 44, targetY: 7.6, tier: 'boss' },
  { id: 'forest_west_hunters', name: 'Vila dos Caçadores do Oeste', region: 'forest', x: -920, z: 45, radius: 34, targetY: 7.4, tier: 'minor' },
  { id: 'forest_witch_clearing', name: 'Cabana da Clareira Sombria', region: 'forest', x: -795, z: 260, radius: 24, targetY: 7.0, tier: 'minor' },

  // Pântano das Sombras
  { id: 'swamp_rotting_pier', name: 'Cais Apodrecido do Delta', region: 'swamp', x: 325, z: 122, radius: 26, targetY: 2.35, tier: 'minor' },
  { id: 'swamp_delta_village', name: 'Povoado dos Barqueiros do Delta', region: 'swamp', x: 325, z: 325, radius: 36, targetY: 2.25, tier: 'major' },
  { id: 'swamp_stilt_village', name: 'Vila Palafita de Lodoal', region: 'swamp', x: 460, z: 170, radius: 48, targetY: 2.25, tier: 'major' },
  { id: 'swamp_boardwalk_ruin', name: 'Passarela das Ruínas Submersas', region: 'swamp', x: 590, z: 255, radius: 26, targetY: 2.05, tier: 'minor' },
  { id: 'swamp_sunken_temple', name: 'Templo Afundado do Pântano', region: 'swamp', x: 720, z: 340, radius: 46, targetY: 2.45, tier: 'boss' },
  { id: 'swamp_blackmarsh_fort', name: 'Forte do Charco Negro', region: 'swamp', x: 855, z: 85, radius: 46, targetY: 3.1, tier: 'major' },
  { id: 'swamp_mist_crypt', name: 'Cripta Submersa das Névoas', region: 'swamp', x: 865, z: 455, radius: 42, targetY: 2.5, tier: 'major' },
  { id: 'swamp_marsh_outpost', name: 'Posto Avançado do Charco', region: 'swamp', x: 610, z: -60, radius: 32, targetY: 2.95, tier: 'minor' },
  { id: 'swamp_fisher_refuge', name: 'Refúgio Submerso dos Pescadores', region: 'swamp', x: 480, z: 410, radius: 28, targetY: 2.15, tier: 'minor' },
  { id: 'swamp_totem_island', name: 'Círculo de Totens do Pântano', region: 'swamp', x: 680, z: 145, radius: 22, targetY: 2.2, tier: 'minor' },

  // Montanhas de Ferro
  { id: 'mountains_collapsed_mine', name: 'Acampamento da Mina Desabada', region: 'mountains', x: 165, z: -320, radius: 28, targetY: 9.8, tier: 'minor' },
  { id: 'mountains_mining_hamlet', name: 'Cidade Mineradora de Pedraferro', region: 'mountains', x: 260, z: -490, radius: 54, targetY: 12.2, tier: 'major' },
  { id: 'mountains_east_mine_pass', name: 'Passo da Mina do Leste', region: 'mountains', x: 415, z: -455, radius: 28, targetY: 12.8, tier: 'minor' },
  { id: 'mountains_blackiron_mine', name: 'Mina Profunda de Ferro-Negro', region: 'mountains', x: 685, z: -530, radius: 46, targetY: 13.6, tier: 'boss' },
  { id: 'mountains_dwarven_fortress', name: 'Fortaleza de Khaz-Iron', region: 'mountains', x: 520, z: -740, radius: 56, targetY: 15.8, tier: 'boss' },
  { id: 'mountains_gelovale', name: 'Vila Alpina de Gelovale', region: 'mountains', x: 745, z: -830, radius: 44, targetY: 16.9, tier: 'major' },
  { id: 'mountains_frost_tower', name: 'Torre do Cume Gelado', region: 'mountains', x: 160, z: -860, radius: 30, targetY: 17.6, tier: 'minor' },
  { id: 'mountains_snow_monastery', name: 'Mosteiro do Pico Nevado', region: 'mountains', x: 115, z: -960, radius: 42, targetY: 18.4, tier: 'major' },
  { id: 'mountains_cliff_cave', name: 'Caverna do Penhasco de Ferro', region: 'mountains', x: 360, z: -820, radius: 30, targetY: 16.4, tier: 'minor' },
  { id: 'mountains_ice_lair', name: 'Covil da Caverna Gelada', region: 'mountains', x: 255, z: -920, radius: 24, targetY: 17.2, tier: 'minor' },

  // Terras Devastadas
  { id: 'wastes_survivors_bastion', name: 'Bastilha dos Sobreviventes', region: 'wastes', x: -55, z: 295, radius: 32, targetY: 6.1, tier: 'minor' },
  { id: 'wastes_burned_farm', name: 'Fazenda Incendiada da Fronteira', region: 'wastes', x: -120, z: 325, radius: 24, targetY: 6.1, tier: 'minor' },
  { id: 'wastes_ashvale_village', name: 'Aldeia Queimada de Cinzavale', region: 'wastes', x: -120, z: 440, radius: 52, targetY: 6.4, tier: 'major' },
  { id: 'wastes_west_burned_church', name: 'Igreja Incendiada do Oeste', region: 'wastes', x: -455, z: 455, radius: 28, targetY: 6.5, tier: 'minor' },
  { id: 'wastes_battlefield', name: 'Campo da Muralha Quebrada', region: 'wastes', x: -360, z: 620, radius: 54, targetY: 6.8, tier: 'major' },
  { id: 'wastes_pedracinza_city', name: 'Cidade Arruinada de Pedracinza', region: 'wastes', x: -560, z: 770, radius: 56, targetY: 6.9, tier: 'major' },
  { id: 'wastes_cemetery', name: 'Cemitério dos Esquecidos', region: 'wastes', x: 120, z: 670, radius: 46, targetY: 5.8, tier: 'major' },
  { id: 'wastes_ghost_hamlet', name: 'Vila Fantasma do Sul', region: 'wastes', x: 15, z: 790, radius: 32, targetY: 6.2, tier: 'minor' },
  { id: 'wastes_morvath_castle', name: 'Castelo e Criptas de Morvath', region: 'wastes', x: -260, z: 890, radius: 62, targetY: 8.4, tier: 'boss' },
  { id: 'wastes_ash_catacombs', name: 'Fosso das Catacumbas de Cinza', region: 'wastes', x: 175, z: 920, radius: 46, targetY: 5.6, tier: 'boss' },

  // Santuário Proibido
  { id: 'sanctuary_corrupted_obelisk', name: 'Obelisco da Fronteira Profana', region: 'sanctuary', x: -395, z: -395, radius: 26, targetY: 9.4, tier: 'minor' },
  { id: 'sanctuary_abyss_monastery', name: 'Mosteiro Profano do Abismo', region: 'sanctuary', x: -310, z: -760, radius: 42, targetY: 11.4, tier: 'major' },
  { id: 'sanctuary_pilgrim_ruins', name: 'Cidade dos Peregrinos', region: 'sanctuary', x: -560, z: -560, radius: 48, targetY: 10.6, tier: 'major' },
  { id: 'sanctuary_pillar_corridor', name: 'Corredor dos Pilares Antigos', region: 'sanctuary', x: -650, z: -650, radius: 30, targetY: 11.2, tier: 'minor' },
  { id: 'sanctuary_ritual_arena', name: 'Anfiteatro Ritualístico', region: 'sanctuary', x: -740, z: -740, radius: 46, targetY: 11.8, tier: 'major' },
  { id: 'sanctuary_ancients_citadel', name: 'Cidadela dos Antigos', region: 'sanctuary', x: -520, z: -880, radius: 52, targetY: 12.6, tier: 'major' },
  { id: 'sanctuary_forbidden_temple', name: 'Templo Monumental e Catacumbas', region: 'sanctuary', x: -880, z: -890, radius: 62, targetY: 12.8, tier: 'boss' },
  { id: 'sanctuary_shadow_labyrinth', name: 'Labirinto das Sombras Proibidas', region: 'sanctuary', x: -990, z: -510, radius: 48, targetY: 11.4, tier: 'boss' },
  { id: 'sanctuary_forgotten_altar', name: 'Cripta do Altar Esquecido', region: 'sanctuary', x: -920, z: -640, radius: 30, targetY: 11.6, tier: 'minor' }
];

// Distorção orgânica multi-escala (domain warp) escalada para 2400x2400m
function warpCoord(x, z) {
  const wx =
    x +
    Math.sin(z * 0.0048 + 0.7) * 58 +
    Math.cos((x + z) * 0.0095) * 26 +
    Math.sin(z * 0.022 - x * 0.017) * 11;
  const wz =
    z +
    Math.cos(x * 0.0046 - 0.5) * 58 +
    Math.sin((x - z) * 0.0092) * 26 +
    Math.cos(x * 0.021 + z * 0.018) * 11;
  return { wx, wz };
}

// Retorna os pesos normalizados (soma = 1) de influência das 6 regiões em (x, z)
export function getRegionWeights(x, z) {
  // Protege o núcleo histórico do Vale de Eldoria (vila e arredores imediatos)
  const dVillage = Math.hypot(x - 0, z - 15);
  if (dVillage < 115) {
    return {
      eldoria: 1,
      forest: 0,
      swamp: 0,
      mountains: 0,
      wastes: 0,
      sanctuary: 0
    };
  }

  const { wx, wz } = warpCoord(x, z);
  const weights = {};
  let sum = 0;

  for (const reg of REGION_LIST) {
    const dx = wx - reg.center.x;
    const dz = wz - reg.center.z;
    const d = Math.hypot(dx, dz) / reg.radius;
    const w = Math.exp(-d * d * 2.15) + 0.0001;
    weights[reg.id] = w;
    sum += w;
  }

  for (const reg of REGION_LIST) {
    weights[reg.id] /= sum;
  }
  return weights;
}

export function getDominantRegion(x, z) {
  const weights = getRegionWeights(x, z);
  let best = REGIONS.eldoria;
  let bestW = -1;
  for (const reg of REGION_LIST) {
    if (weights[reg.id] > bestW) {
      bestW = weights[reg.id];
      best = reg;
    }
  }
  return best;
}
