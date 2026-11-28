/**
 * Catálogo unificado e extensível de assets 3D para o Editor de Mundo de Ilha dos Sonhos.
 *
 * Integra todos os diretórios reais do projeto:
 * - ../ILHA_DOS_SONHOS_ASSETS_VILA/ASSETS/VINISH_DEV  (servido em /assets/models/vinish/)
 * - ../ILHA_DOS_SONHOS_ASSETS_VILA/ASSETS/SHURIKEN_STUDIO (servido em /assets/models/shuriken/)
 * - public/assets/environment/kaykit-dungeon/...
 * - public/assets/buildings/kaykit-medieval/...
 * - public/assets/monsters/kaykit-skeletons/...
 * - public/assets/models/characters/...
 * - public/assets/models/hero/...
 * - public/assets/models/equipment/...
 *
 * Preserva licença e atribuição de cada asset e permite registro dinâmico de futuros
 * pacotes importados sem alterar a arquitetura do editor.
 */

export const EDITOR_ASSET_CATEGORIES = [
  { id: 'all', label: 'Todos' },
  { id: 'houses', label: 'Casas e Edifícios' },
  { id: 'medieval', label: 'Estruturas Medievais' },
  { id: 'ruins', label: 'Ruínas e Masmorras' },
  { id: 'bridges_roads', label: 'Pontes e Estradas' },
  { id: 'vegetation', label: 'Árvores e Vegetação' },
  { id: 'rocks_terrain', label: 'Rochas e Terreno' },
  { id: 'furniture', label: 'Móveis e Decorações' },
  { id: 'characters', label: 'Personagens e NPCs' },
  { id: 'monsters', label: 'Monstros' },
  { id: 'misc', label: 'Diversos e Ambiente' }
];

const LICENSES = {
  vinish: {
    license: 'CC BY 4.0',
    attribution: 'Modelos 3D por vinish.dev (https://vinish.dev/free-3d-models/) — CC BY 4.0',
    source: 'https://vinish.dev/free-3d-models/'
  },
  shuriken: {
    license: 'Shuriken Studio Free Model License',
    attribution: 'Medieval Village Kit por Shuriken Studio (https://shuriken.studio) — Uso em jogos; proibida redistribuição isolada',
    source: 'https://shuriken.studio/kits/medieval-village'
  },
  kaykit_dungeon: {
    license: 'CC0 1.0',
    attribution: 'KayKit Dungeon Remastered 1.0 por Kay Lousberg (CC0 1.0 Domínio Público)',
    source: 'https://github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0'
  },
  kaykit_medieval: {
    license: 'CC0 1.0',
    attribution: 'KayKit Medieval Hexagon Pack 1.0 por Kay Lousberg (CC0 1.0 Domínio Público)',
    source: 'https://github.com/KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack-1.0'
  },
  kaykit_skeletons: {
    license: 'CC0 1.0',
    attribution: 'KayKit Character Pack: Skeletons 1.0 por Kay Lousberg (CC0 1.0 Domínio Público)',
    source: 'https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0'
  },
  kaykit_halloween: {
    license: 'CC0 1.0',
    attribution: 'KayKit Halloween Bits 1.0 por Kay Lousberg (CC0 1.0 Domínio Público)',
    source: 'https://github.com/KayKit-Game-Assets/KayKit-Halloween-Bits-1.0'
  },
  quaternius: {
    license: 'CC0 1.0',
    attribution: 'Quaternius — Tomás Laulhé (https://quaternius.com) — CC0 1.0 Domínio Público',
    source: 'https://quaternius.com'
  }
};

const DUNGEON_BASE = '/assets/environment/kaykit-dungeon/addons/kaykit_dungeon_remastered/Assets/gltf';
const MEDIEVAL_BASE = '/assets/buildings/kaykit-medieval/addons/kaykit_medieval_hexagon_pack/Assets/gltf';
const SKELETON_BASE = '/assets/monsters/kaykit-skeletons/addons/kaykit_character_pack_skeletons';
const HALLOWEEN_BASE = '/assets/packs/kaykit-halloween/KayKit-Halloween-Bits-1.0-main/addons/kaykit_halloween_bits/Assets/gltf';

function detectFormat(url) {
  return url.toLowerCase().endsWith('.gltf') ? 'gltf' : 'glb';
}

function makeEntry(def) {
  const lic = LICENSES[def.pack] || {
    license: def.license || 'Personalizado',
    attribution: def.attribution || 'Asset importado pelo usuário',
    source: def.source || ''
  };
  return {
    id: def.id,
    name: def.name,
    category: def.category,
    url: def.url,
    format: def.format || detectFormat(def.url),
    pack: def.pack || 'custom',
    catalogKey: def.catalogKey || null,
    piece: def.piece || null,
    defaultScale: def.defaultScale ?? 1.0,
    isRigged: Boolean(def.isRigged),
    defaultCollision: def.defaultCollision || { enabled: true, shape: 'box' },
    tags: def.tags || [],
    license: def.license || lic.license,
    attribution: def.attribution || lic.attribution,
    source: def.source || lic.source
  };
}

const INITIAL_ASSETS = [
  // =========================================================================
  // 1. VINISH.DEV — 14 modelos arquitetônicos PBR (CC BY 4.0)
  // =========================================================================
  makeEntry({ id: 'vinish:v_half_timbered_house', name: 'Casa Enxaimel', category: 'houses', pack: 'vinish', catalogKey: 'v_half_timbered_house', url: '/assets/models/vinish/half-timbered-house.glb', tags: ['casa', 'vila', 'enxaimel'] }),
  makeEntry({ id: 'vinish:v_thatched_cottage', name: 'Chalé de Palha', category: 'houses', pack: 'vinish', catalogKey: 'v_thatched_cottage', url: '/assets/models/vinish/thatched-cottage.glb', tags: ['casa', 'chalé', 'palha'] }),
  makeEntry({ id: 'vinish:v_village_inn', name: 'Estalagem da Vila', category: 'houses', pack: 'vinish', catalogKey: 'v_village_inn', url: '/assets/models/vinish/village-inn.glb', tags: ['estalagem', 'taverna', 'casa'] }),
  makeEntry({ id: 'vinish:v_tithe_barn', name: 'Celeiro Grande', category: 'houses', pack: 'vinish', catalogKey: 'v_tithe_barn', url: '/assets/models/vinish/tithe-barn.glb', tags: ['celeiro', 'fazenda'] }),
  makeEntry({ id: 'vinish:v_granary', name: 'Celeiro de Grãos', category: 'houses', pack: 'vinish', catalogKey: 'v_granary', url: '/assets/models/vinish/granary.glb', tags: ['grãos', 'fazenda'] }),
  makeEntry({ id: 'vinish:v_dovecote', name: 'Pombal de Pedra', category: 'houses', pack: 'vinish', catalogKey: 'v_dovecote', url: '/assets/models/vinish/dovecote.glb', tags: ['pombal', 'torre'] }),
  makeEntry({ id: 'vinish:v_stone_church', name: 'Igreja de Pedra', category: 'medieval', pack: 'vinish', catalogKey: 'v_stone_church', url: '/assets/models/vinish/stone-church.glb', tags: ['igreja', 'templo', 'pedra'] }),
  makeEntry({ id: 'vinish:v_gatehouse', name: 'Portão Fortificado', category: 'medieval', pack: 'vinish', catalogKey: 'v_gatehouse', url: '/assets/models/vinish/gatehouse.glb', tags: ['portão', 'muralha', 'castelo'] }),
  makeEntry({ id: 'vinish:v_smithy', name: 'Ferraria', category: 'medieval', pack: 'vinish', catalogKey: 'v_smithy', url: '/assets/models/vinish/smithy.glb', tags: ['ferreiro', 'forja'] }),
  makeEntry({ id: 'vinish:v_stable', name: 'Estábulo Medieval', category: 'medieval', pack: 'vinish', catalogKey: 'v_stable', url: '/assets/models/vinish/stable.glb', tags: ['estábulo', 'cavalos'] }),
  makeEntry({ id: 'vinish:v_post_windmill', name: 'Moinho de Vento (Madeira)', category: 'medieval', pack: 'vinish', catalogKey: 'v_post_windmill', url: '/assets/models/vinish/post-windmill.glb', tags: ['moinho', 'vento', 'fazenda'] }),
  makeEntry({ id: 'vinish:v_water_mill', name: 'Moinho d\'Água', category: 'medieval', pack: 'vinish', catalogKey: 'v_water_mill', url: '/assets/models/vinish/water-mill.glb', tags: ['moinho', 'água', 'rio'] }),
  makeEntry({ id: 'vinish:v_market_cross', name: 'Cruz do Mercado', category: 'medieval', pack: 'vinish', catalogKey: 'v_market_cross', url: '/assets/models/vinish/market-cross.glb', tags: ['praça', 'monumento', 'mercado'] }),
  makeEntry({ id: 'vinish:v_stocks', name: 'Pelourinho de Madeira', category: 'furniture', pack: 'vinish', catalogKey: 'v_stocks', url: '/assets/models/vinish/stocks.glb', tags: ['praça', 'medieval', 'prop'] }),

  // =========================================================================
  // 2. SHURIKEN STUDIO — 26 modelos medievais (escala normalizada via AssetManager)
  // =========================================================================
  makeEntry({ id: 'shuriken:s_half_timbered_tavern', name: 'Taverna Enxaimel', category: 'houses', pack: 'shuriken', catalogKey: 's_half_timbered_tavern', url: '/assets/models/shuriken/half-timbered-tavern.glb', tags: ['taverna', 'casa'] }),
  makeEntry({ id: 'shuriken:s_half_timbered_townhouse', name: 'Sobrado Enxaimel', category: 'houses', pack: 'shuriken', catalogKey: 's_half_timbered_townhouse', url: '/assets/models/shuriken/half-timbered-townhouse.glb', tags: ['casa', 'sobrado'] }),
  makeEntry({ id: 'shuriken:s_storybook_cottage', name: 'Chalé de Contos', category: 'houses', pack: 'shuriken', catalogKey: 's_storybook_cottage', url: '/assets/models/shuriken/thatched-storybook-cottage.glb', tags: ['chalé', 'casa'] }),
  makeEntry({ id: 'shuriken:s_village_chapel', name: 'Capela da Vila', category: 'medieval', pack: 'shuriken', catalogKey: 's_village_chapel', url: '/assets/models/shuriken/village-chapel.glb', tags: ['capela', 'igreja'] }),
  makeEntry({ id: 'shuriken:s_blacksmith_workshop', name: 'Oficina de Ferreiro', category: 'medieval', pack: 'shuriken', catalogKey: 's_blacksmith_workshop', url: '/assets/models/shuriken/blacksmith-workshop.glb', tags: ['ferreiro', 'oficina'] }),
  makeEntry({ id: 'shuriken:s_castle_gatehouse', name: 'Portão de Castelo', category: 'medieval', pack: 'shuriken', catalogKey: 's_castle_gatehouse', url: '/assets/models/shuriken/castle-gatehouse.glb', tags: ['castelo', 'portão'] }),
  makeEntry({ id: 'shuriken:s_horse_stable', name: 'Cavalariça Medieval', category: 'medieval', pack: 'shuriken', catalogKey: 's_horse_stable', url: '/assets/models/shuriken/medieval-horse-stable.glb', tags: ['estábulo', 'cavalos'] }),
  makeEntry({ id: 'shuriken:s_stone_windmill', name: 'Moinho de Pedra', category: 'medieval', pack: 'shuriken', catalogKey: 's_stone_windmill', url: '/assets/models/shuriken/medieval-stone-windmill.glb', tags: ['moinho', 'pedra'] }),
  makeEntry({ id: 'shuriken:s_water_sawmill', name: 'Serraria Hidráulica', category: 'medieval', pack: 'shuriken', catalogKey: 's_water_sawmill', url: '/assets/models/shuriken/medieval-water-sawmill.glb', tags: ['serraria', 'rio', 'madeira'] }),
  makeEntry({ id: 'shuriken:s_wall_kit', name: 'Kit Muralha de Castelo', category: 'medieval', pack: 'shuriken', catalogKey: 's_wall_kit', url: '/assets/models/shuriken/modular-castle-wall-kit.glb', tags: ['muralha', 'castelo'] }),
  makeEntry({ id: 'shuriken:s_wall_tower', name: 'Torre Redonda de Pedra', category: 'medieval', pack: 'shuriken', catalogKey: 's_wall_kit', piece: 'Tower_Round', url: '/assets/models/shuriken/modular-castle-wall-kit.glb', tags: ['torre', 'muralha', 'castelo'] }),
  makeEntry({ id: 'shuriken:s_wall_straight', name: 'Muralha Reta de Pedra', category: 'medieval', pack: 'shuriken', catalogKey: 's_wall_kit', piece: 'Wall_Straight', url: '/assets/models/shuriken/modular-castle-wall-kit.glb', tags: ['muralha', 'castelo'] }),
  makeEntry({ id: 'shuriken:s_wall_corner', name: 'Canto de Muralha de Pedra', category: 'medieval', pack: 'shuriken', catalogKey: 's_wall_kit', piece: 'Wall_Corner', url: '/assets/models/shuriken/modular-castle-wall-kit.glb', tags: ['muralha', 'canto'] }),
  makeEntry({ id: 'shuriken:s_wall_gate', name: 'Portão de Muralha de Pedra', category: 'medieval', pack: 'shuriken', catalogKey: 's_wall_kit', piece: 'Wall_Gate', url: '/assets/models/shuriken/modular-castle-wall-kit.glb', tags: ['portão', 'muralha'] }),
  makeEntry({ id: 'shuriken:s_lantern_post', name: 'Poste de Lanterna', category: 'furniture', pack: 'shuriken', catalogKey: 's_signs_kit', piece: 'LanternPost', url: '/assets/models/shuriken/village-signs-set.glb', defaultCollision: { enabled: true, shape: 'circle', radius: 0.45 }, tags: ['lanterna', 'poste', 'luz'] }),
  makeEntry({ id: 'shuriken:s_signpost', name: 'Placa de Estrada', category: 'furniture', pack: 'shuriken', catalogKey: 's_signs_kit', piece: 'Signpost', url: '/assets/models/shuriken/village-signs-set.glb', defaultCollision: { enabled: true, shape: 'circle', radius: 0.45 }, tags: ['placa', 'estrada'] }),
  makeEntry({ id: 'shuriken:s_milestone', name: 'Marco de Pedra', category: 'furniture', pack: 'shuriken', catalogKey: 's_signs_kit', piece: 'Milestone', url: '/assets/models/shuriken/village-signs-set.glb', defaultCollision: { enabled: true, shape: 'circle', radius: 0.55 }, tags: ['marco', 'estrada'] }),
  makeEntry({ id: 'shuriken:s_banner_pole', name: 'Estandarte Alto', category: 'furniture', pack: 'shuriken', catalogKey: 's_banners_kit', piece: 'Banner_TallPole', url: '/assets/models/shuriken/medieval-banners-set.glb', defaultCollision: { enabled: true, shape: 'circle', radius: 0.4 }, tags: ['bandeira', 'estandarte'] }),
  makeEntry({ id: 'shuriken:s_firewood', name: 'Feixe de Lenha', category: 'furniture', pack: 'shuriken', catalogKey: 's_farm_sacks_kit', piece: 'Firewood_Bundle', url: '/assets/models/shuriken/farm-sacks-and-bales.glb', defaultCollision: { enabled: true, shape: 'circle', radius: 0.7 }, tags: ['lenha', 'acampamento'] }),
  makeEntry({ id: 'shuriken:s_grain_sack', name: 'Sacos de Grãos', category: 'furniture', pack: 'shuriken', catalogKey: 's_farm_sacks_kit', piece: 'Sack_Grain', url: '/assets/models/shuriken/farm-sacks-and-bales.glb', defaultCollision: { enabled: true, shape: 'circle', radius: 0.65 }, tags: ['saco', 'fazenda'] }),
  makeEntry({ id: 'shuriken:s_hay_bales', name: 'Pilha de Feno', category: 'furniture', pack: 'shuriken', catalogKey: 's_farm_sacks_kit', piece: 'HayBale_Stack', url: '/assets/models/shuriken/farm-sacks-and-bales.glb', defaultCollision: { enabled: true, shape: 'circle', radius: 0.9 }, tags: ['feno', 'fazenda'] }),
  makeEntry({ id: 'shuriken:s_weapon_rack', name: 'Suporte de Armas (Peça)', category: 'furniture', pack: 'shuriken', catalogKey: 's_weapon_rack_kit', piece: 'WeaponRack', url: '/assets/models/shuriken/medieval-weapon-rack.glb', defaultCollision: { enabled: true, shape: 'circle', radius: 0.85 }, tags: ['armas', 'acampamento'] }),
  makeEntry({ id: 'shuriken:s_archery_range', name: 'Campo de Arquearia', category: 'medieval', pack: 'shuriken', catalogKey: 's_archery_range', url: '/assets/models/shuriken/archery-range-set.glb', tags: ['treino', 'arco'] }),
  makeEntry({ id: 'shuriken:s_knights_tent_camp', name: 'Acampamento de Cavaleiros', category: 'medieval', pack: 'shuriken', catalogKey: 's_knights_tent_camp', url: '/assets/models/shuriken/knights-tent-camp.glb', tags: ['acampamento', 'tenda'] }),
  makeEntry({ id: 'shuriken:s_siege_catapult', name: 'Catapulta de Cerco', category: 'medieval', pack: 'shuriken', catalogKey: 's_siege_catapult', url: '/assets/models/shuriken/siege-catapult.glb', tags: ['cerco', 'guerra'] }),
  makeEntry({ id: 'shuriken:s_fountain', name: 'Fonte da Praça', category: 'furniture', pack: 'shuriken', catalogKey: 's_fountain', url: '/assets/models/shuriken/village-square-fountain.glb', tags: ['fonte', 'praça'] }),
  makeEntry({ id: 'shuriken:s_cloth_stall', name: 'Barraca de Tecidos', category: 'furniture', pack: 'shuriken', catalogKey: 's_cloth_stall', url: '/assets/models/shuriken/cloth-merchant-stall.glb', tags: ['mercado', 'barraca'] }),
  makeEntry({ id: 'shuriken:s_fish_stall', name: 'Barraca de Peixes', category: 'furniture', pack: 'shuriken', catalogKey: 's_fish_stall', url: '/assets/models/shuriken/fishmongers-market-stall.glb', tags: ['mercado', 'barraca'] }),
  makeEntry({ id: 'shuriken:s_produce_stall', name: 'Barraca de Hortifruti', category: 'furniture', pack: 'shuriken', catalogKey: 's_produce_stall', url: '/assets/models/shuriken/medieval-produce-stall.glb', tags: ['mercado', 'barraca'] }),
  makeEntry({ id: 'shuriken:s_feast_table', name: 'Mesa de Banquete', category: 'furniture', pack: 'shuriken', catalogKey: 's_feast_table', url: '/assets/models/shuriken/medieval-feast-table.glb', tags: ['mesa', 'móvel'] }),
  makeEntry({ id: 'shuriken:s_tavern_bar', name: 'Balcão de Taverna', category: 'furniture', pack: 'shuriken', catalogKey: 's_tavern_bar', url: '/assets/models/shuriken/tavern-bar-counter.glb', tags: ['balcão', 'taverna'] }),
  makeEntry({ id: 'shuriken:s_bedroom_kit', name: 'Conjunto de Quarto Medieval', category: 'furniture', pack: 'shuriken', catalogKey: 's_bedroom_kit', url: '/assets/models/shuriken/medieval-bedroom-set.glb', tags: ['cama', 'móvel'] }),
  makeEntry({ id: 'shuriken:s_banners_kit', name: 'Conjunto de Estandartes', category: 'furniture', pack: 'shuriken', catalogKey: 's_banners_kit', url: '/assets/models/shuriken/medieval-banners-set.glb', tags: ['bandeira', 'decoração'] }),
  makeEntry({ id: 'shuriken:s_weapon_rack_kit', name: 'Suporte de Armas', category: 'furniture', pack: 'shuriken', catalogKey: 's_weapon_rack_kit', url: '/assets/models/shuriken/medieval-weapon-rack.glb', tags: ['armas', 'suporte'] }),
  makeEntry({ id: 'shuriken:s_farm_sacks_kit', name: 'Sacos e Fardos de Fazenda', category: 'furniture', pack: 'shuriken', catalogKey: 's_farm_sacks_kit', url: '/assets/models/shuriken/farm-sacks-and-bales.glb', tags: ['sacos', 'feno'] }),
  makeEntry({ id: 'shuriken:s_signs_kit', name: 'Placas de Vila', category: 'furniture', pack: 'shuriken', catalogKey: 's_signs_kit', url: '/assets/models/shuriken/village-signs-set.glb', tags: ['placa', 'sinalização'] }),
  makeEntry({ id: 'shuriken:s_hay_cart', name: 'Carroça de Feno', category: 'misc', pack: 'shuriken', catalogKey: 's_hay_cart', url: '/assets/models/shuriken/medieval-hay-cart.glb', tags: ['carroça', 'feno'] }),
  makeEntry({ id: 'shuriken:s_merchant_wagon', name: 'Carruagem de Mercador', category: 'misc', pack: 'shuriken', catalogKey: 's_merchant_wagon', url: '/assets/models/shuriken/merchants-covered-wagon.glb', tags: ['carroça', 'mercador'] }),

  // =========================================================================
  // 3. KAYKIT DUNGEON REMASTERED — Ruínas, Masmorras e Decorações (CC0 1.0)
  // =========================================================================
  makeEntry({ id: 'dungeon:wall', name: 'Muro de Masmorra', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/wall.gltf.glb`, tags: ['muro', 'pedra', 'masmorra'] }),
  makeEntry({ id: 'dungeon:wall_arched', name: 'Muro em Arco', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/wall_arched.gltf.glb`, tags: ['arco', 'ruína'] }),
  makeEntry({ id: 'dungeon:wall_broken', name: 'Muro Quebrado', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/wall_broken.gltf.glb`, tags: ['ruína', 'quebrado'] }),
  makeEntry({ id: 'dungeon:wall_cracked', name: 'Muro Rachado', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/wall_cracked.gltf.glb`, tags: ['ruína', 'rachado'] }),
  makeEntry({ id: 'dungeon:wall_corner', name: 'Canto de Muro', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/wall_corner.gltf.glb`, tags: ['canto', 'muro'] }),
  makeEntry({ id: 'dungeon:wall_doorway', name: 'Portal de Masmorra', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/wall_doorway.glb`, tags: ['portal', 'porta', 'entrada'] }),
  makeEntry({ id: 'dungeon:wall_gated', name: 'Grade de Masmorra', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/wall_gated.gltf.glb`, tags: ['grade', 'portão'] }),
  makeEntry({ id: 'dungeon:wall_archedwindow_open', name: 'Janela Arqueada Aberta', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/wall_archedwindow_open.gltf.glb`, tags: ['janela', 'arco'] }),
  makeEntry({ id: 'dungeon:wall_pillar', name: 'Pilar de Muro', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/wall_pillar.gltf.glb`, tags: ['pilar', 'pedra'] }),
  makeEntry({ id: 'dungeon:pillar', name: 'Pilar Antigo', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/pillar.gltf.glb`, tags: ['pilar', 'coluna'] }),
  makeEntry({ id: 'dungeon:pillar_decorated', name: 'Pilar Ornamentado', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/pillar_decorated.gltf.glb`, tags: ['pilar', 'templo'] }),
  makeEntry({ id: 'dungeon:column', name: 'Coluna de Pedra', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/column.gltf.glb`, tags: ['coluna', 'ruína'] }),
  makeEntry({ id: 'dungeon:stairs', name: 'Escadaria de Pedra', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/stairs.gltf.glb`, tags: ['escada', 'pedra'] }),
  makeEntry({ id: 'dungeon:stairs_wide', name: 'Escadaria Larga', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/stairs_wide.gltf.glb`, tags: ['escada', 'templo'] }),
  makeEntry({ id: 'dungeon:stairs_wood', name: 'Escada de Madeira', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/stairs_wood.gltf.glb`, tags: ['escada', 'madeira'] }),
  makeEntry({ id: 'dungeon:rubble_large', name: 'Escombros Grandes', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/rubble_large.gltf.glb`, tags: ['escombros', 'ruína'] }),
  makeEntry({ id: 'dungeon:rubble_half', name: 'Escombros Médios', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/rubble_half.gltf.glb`, tags: ['escombros', 'pedra'] }),
  makeEntry({ id: 'dungeon:floor_tile_large', name: 'Piso de Pedra Grande', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/floor_tile_large.gltf.glb`, defaultCollision: { enabled: false, shape: 'none' }, tags: ['piso', 'pedra'] }),
  makeEntry({ id: 'dungeon:floor_tile_big_grate', name: 'Piso com Grade', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/floor_tile_big_grate.gltf.glb`, defaultCollision: { enabled: false, shape: 'none' }, tags: ['piso', 'grade'] }),
  makeEntry({ id: 'dungeon:floor_tile_big_spikes', name: 'Armadilha de Espinhos', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/floor_tile_big_spikes.glb`, defaultCollision: { enabled: false, shape: 'none' }, tags: ['armadilha', 'masmorra'] }),
  makeEntry({ id: 'dungeon:floor_wood_large_dark', name: 'Tablado de Madeira Escura', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/floor_wood_large_dark.gltf.glb`, defaultCollision: { enabled: false, shape: 'none' }, tags: ['piso', 'madeira', 'palafita', 'passarela'] }),
  makeEntry({ id: 'dungeon:wall_open_scaffold', name: 'Estrutura de Mina / Andaime', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/wall_open_scaffold.gltf.glb`, tags: ['mina', 'andaime', 'túnel'] }),
  makeEntry({ id: 'dungeon:wall_half', name: 'Muro Baixo de Pedra', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/wall_half.gltf.glb`, tags: ['muro', 'ruína'] }),
  makeEntry({ id: 'dungeon:barrier', name: 'Barricada de Pedra', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/barrier.gltf.glb`, tags: ['barricada', 'muro'] }),

  // Móveis e Decorações KayKit Dungeon
  makeEntry({ id: 'dungeon:chest', name: 'Baú de Tesouro', category: 'furniture', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/chest.glb`, tags: ['baú', 'tesouro'] }),
  makeEntry({ id: 'dungeon:chest_gold', name: 'Baú Dourado', category: 'furniture', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/chest_gold.glb`, tags: ['baú', 'ouro'] }),
  makeEntry({ id: 'dungeon:barrel_large', name: 'Barril Grande', category: 'furniture', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/barrel_large.gltf.glb`, tags: ['barril', 'prop'] }),
  makeEntry({ id: 'dungeon:barrel_small_stack', name: 'Pilha de Barris', category: 'furniture', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/barrel_small_stack.gltf.glb`, tags: ['barril', 'pilha'] }),
  makeEntry({ id: 'dungeon:crates_stacked', name: 'Caixotes Empilhados', category: 'furniture', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/crates_stacked.gltf.glb`, tags: ['caixas', 'armazém'] }),
  makeEntry({ id: 'dungeon:box_large', name: 'Caixa de Madeira Grande', category: 'furniture', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/box_large.gltf.glb`, tags: ['caixa', 'madeira'] }),
  makeEntry({ id: 'dungeon:table_long', name: 'Mesa Longa', category: 'furniture', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/table_long.gltf.glb`, tags: ['mesa', 'madeira'] }),
  makeEntry({ id: 'dungeon:table_long_decorated_A', name: 'Mesa Longa Decorada', category: 'furniture', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/table_long_decorated_A.gltf.glb`, tags: ['mesa', 'banquete'] }),
  makeEntry({ id: 'dungeon:table_small', name: 'Mesa Pequena', category: 'furniture', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/table_small.gltf.glb`, tags: ['mesa'] }),
  makeEntry({ id: 'dungeon:chair', name: 'Cadeira de Madeira', category: 'furniture', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/chair.gltf.glb`, tags: ['cadeira', 'móvel'] }),
  makeEntry({ id: 'dungeon:stool', name: 'Banqueta', category: 'furniture', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/stool.gltf.glb`, tags: ['banco', 'móvel'] }),
  makeEntry({ id: 'dungeon:bed_decorated', name: 'Cama Decorada', category: 'furniture', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/bed_decorated.gltf.glb`, tags: ['cama', 'quarto'] }),
  makeEntry({ id: 'dungeon:shelf_large', name: 'Estante Grande', category: 'furniture', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/shelf_large.gltf.glb`, tags: ['estante', 'prateleira'] }),
  makeEntry({ id: 'dungeon:torch_lit', name: 'Tocha Acesa', category: 'furniture', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/torch_lit.gltf.glb`, defaultCollision: { enabled: false, shape: 'none' }, tags: ['tocha', 'luz', 'fogo'] }),
  makeEntry({ id: 'dungeon:torch_mounted', name: 'Tocha de Parede', category: 'furniture', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/torch_mounted.gltf.glb`, defaultCollision: { enabled: false, shape: 'none' }, tags: ['tocha', 'parede'] }),
  makeEntry({ id: 'dungeon:candle_triple', name: 'Candelabro Triplo', category: 'furniture', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/candle_triple.gltf.glb`, defaultCollision: { enabled: false, shape: 'none' }, tags: ['vela', 'luz'] }),
  makeEntry({ id: 'dungeon:banner_red', name: 'Estandarte Vermelho', category: 'furniture', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/banner_red.gltf.glb`, defaultCollision: { enabled: false, shape: 'none' }, tags: ['estandarte', 'bandeira'] }),
  makeEntry({ id: 'dungeon:banner_blue', name: 'Estandarte Azul', category: 'furniture', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/banner_blue.gltf.glb`, defaultCollision: { enabled: false, shape: 'none' }, tags: ['estandarte', 'bandeira'] }),
  makeEntry({ id: 'dungeon:keg_decorated', name: 'Tonel de Taverna', category: 'furniture', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/keg_decorated.gltf.glb`, tags: ['tonel', 'barril'] }),

  // =========================================================================
  // 4. KAYKIT MEDIEVAL HEXAGON PACK — Pontes, Estradas, Árvores, Rochas, Estruturas (CC0 1.0)
  // =========================================================================
  // Pontes e Estradas
  makeEntry({ id: 'medieval:bridge_A', name: 'Ponte de Pedra A', category: 'bridges_roads', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/buildings/neutral/building_bridge_A.gltf`, defaultScale: 3.0, tags: ['ponte', 'rio', 'pedra'] }),
  makeEntry({ id: 'medieval:bridge_B', name: 'Ponte de Madeira B', category: 'bridges_roads', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/buildings/neutral/building_bridge_B.gltf`, defaultScale: 3.0, tags: ['ponte', 'rio', 'madeira'] }),
  makeEntry({ id: 'medieval:road_A', name: 'Trecho de Estrada Reta', category: 'bridges_roads', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/tiles/roads/hex_road_A.gltf`, defaultScale: 2.5, defaultCollision: { enabled: false, shape: 'none' }, tags: ['estrada', 'caminho'] }),
  makeEntry({ id: 'medieval:road_B', name: 'Trecho de Estrada Curva', category: 'bridges_roads', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/tiles/roads/hex_road_B.gltf`, defaultScale: 2.5, defaultCollision: { enabled: false, shape: 'none' }, tags: ['estrada', 'curva'] }),
  makeEntry({ id: 'medieval:road_C', name: 'Encruzilhada de Estrada', category: 'bridges_roads', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/tiles/roads/hex_road_C.gltf`, defaultScale: 2.5, defaultCollision: { enabled: false, shape: 'none' }, tags: ['estrada', 'cruzamento'] }),
  makeEntry({ id: 'medieval:river_crossing_A', name: 'Travessia de Rio A', category: 'bridges_roads', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/tiles/rivers/hex_river_crossing_A.gltf`, defaultScale: 2.5, defaultCollision: { enabled: false, shape: 'none' }, tags: ['rio', 'ponte', 'travessia'] }),

  // Estruturas Medievais Neutras / Castelo / Cercas
  makeEntry({ id: 'medieval:wall_straight', name: 'Muralha Reta Modular', category: 'medieval', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/buildings/neutral/wall_straight.gltf`, defaultScale: 3.0, tags: ['muralha', 'castelo'] }),
  makeEntry({ id: 'medieval:wall_straight_gate', name: 'Portão de Muralha Modular', category: 'medieval', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/buildings/neutral/wall_straight_gate.gltf`, defaultScale: 3.0, tags: ['portão', 'muralha'] }),
  makeEntry({ id: 'medieval:fence_wood', name: 'Cerca de Madeira', category: 'medieval', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/buildings/neutral/fence_wood_straight.gltf`, defaultScale: 2.8, tags: ['cerca', 'madeira'] }),
  makeEntry({ id: 'medieval:fence_stone', name: 'Mureta de Pedra', category: 'medieval', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/buildings/neutral/fence_stone_straight.gltf`, defaultScale: 2.8, tags: ['muro', 'pedra', 'cerca'] }),
  makeEntry({ id: 'medieval:scaffolding', name: 'Andaime de Construção', category: 'medieval', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/buildings/neutral/building_scaffolding.gltf`, defaultScale: 2.8, tags: ['andaime', 'obra'] }),
  makeEntry({ id: 'medieval:building_destroyed', name: 'Edifício Destruído', category: 'ruins', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/buildings/neutral/building_destroyed.gltf`, defaultScale: 3.2, tags: ['ruína', 'destruído'] }),
  makeEntry({ id: 'medieval:castle_blue', name: 'Castelo Medieval', category: 'medieval', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/buildings/blue/building_castle_blue.gltf`, defaultScale: 3.5, tags: ['castelo', 'fortaleza'] }),
  makeEntry({ id: 'medieval:tower_A', name: 'Torre de Vigia A', category: 'medieval', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/buildings/blue/building_tower_A_blue.gltf`, defaultScale: 3.2, tags: ['torre', 'vigia'] }),
  makeEntry({ id: 'medieval:tower_B', name: 'Torre de Vigia B', category: 'medieval', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/buildings/blue/building_tower_B_blue.gltf`, defaultScale: 3.2, tags: ['torre', 'castelo'] }),
  makeEntry({ id: 'medieval:well', name: 'Poço de Pedra', category: 'furniture', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/buildings/blue/building_well_blue.gltf`, defaultScale: 2.4, tags: ['poço', 'vila', 'água'] }),

  // Árvores e Vegetação
  makeEntry({ id: 'medieval:tree_single_A', name: 'Árvore Isolada A', category: 'vegetation', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/nature/tree_single_A.gltf`, defaultScale: 3.2, defaultCollision: { enabled: true, shape: 'circle', radius: 0.9 }, tags: ['árvore', 'floresta'] }),
  makeEntry({ id: 'medieval:tree_single_B', name: 'Árvore Isolada B', category: 'vegetation', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/nature/tree_single_B.gltf`, defaultScale: 3.2, defaultCollision: { enabled: true, shape: 'circle', radius: 0.9 }, tags: ['árvore', 'floresta'] }),
  makeEntry({ id: 'medieval:trees_A_large', name: 'Bosque Grande A', category: 'vegetation', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/nature/trees_A_large.gltf`, defaultScale: 3.2, defaultCollision: { enabled: true, shape: 'circle', radius: 2.0 }, tags: ['árvores', 'bosque'] }),
  makeEntry({ id: 'medieval:trees_A_medium', name: 'Bosque Médio A', category: 'vegetation', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/nature/trees_A_medium.gltf`, defaultScale: 3.0, defaultCollision: { enabled: true, shape: 'circle', radius: 1.5 }, tags: ['árvores', 'bosque'] }),
  makeEntry({ id: 'medieval:trees_B_large', name: 'Bosque de Pinheiros Grande', category: 'vegetation', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/nature/trees_B_large.gltf`, defaultScale: 3.2, defaultCollision: { enabled: true, shape: 'circle', radius: 2.0 }, tags: ['pinheiro', 'floresta'] }),
  makeEntry({ id: 'medieval:trees_B_medium', name: 'Bosque de Pinheiros Médio', category: 'vegetation', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/nature/trees_B_medium.gltf`, defaultScale: 3.0, defaultCollision: { enabled: true, shape: 'circle', radius: 1.5 }, tags: ['pinheiro', 'floresta'] }),
  makeEntry({ id: 'medieval:tree_single_A_cut', name: 'Toco de Árvore', category: 'vegetation', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/nature/tree_single_A_cut.gltf`, defaultScale: 2.8, defaultCollision: { enabled: true, shape: 'circle', radius: 0.7 }, tags: ['toco', 'madeira'] }),
  makeEntry({ id: 'medieval:waterlily_A', name: 'Vitória-Régia A', category: 'vegetation', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/nature/waterlily_A.gltf`, defaultScale: 2.4, defaultCollision: { enabled: false, shape: 'none' }, tags: ['água', 'pântano', 'planta'] }),
  makeEntry({ id: 'medieval:waterplant_A', name: 'Planta Aquática A', category: 'vegetation', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/nature/waterplant_A.gltf`, defaultScale: 2.4, defaultCollision: { enabled: false, shape: 'none' }, tags: ['água', 'pântano', 'junco'] }),

  // Rochas e Terreno
  makeEntry({ id: 'medieval:rock_single_A', name: 'Rocha Grande A', category: 'rocks_terrain', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/nature/rock_single_A.gltf`, defaultScale: 3.0, tags: ['rocha', 'pedra'] }),
  makeEntry({ id: 'medieval:rock_single_B', name: 'Rocha Grande B', category: 'rocks_terrain', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/nature/rock_single_B.gltf`, defaultScale: 3.0, tags: ['rocha', 'pedra'] }),
  makeEntry({ id: 'medieval:rock_single_C', name: 'Rocha Média C', category: 'rocks_terrain', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/nature/rock_single_C.gltf`, defaultScale: 2.8, tags: ['rocha', 'pedra'] }),
  makeEntry({ id: 'medieval:rock_single_D', name: 'Afloramento Rochoso D', category: 'rocks_terrain', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/nature/rock_single_D.gltf`, defaultScale: 2.8, tags: ['rocha', 'pedra'] }),
  makeEntry({ id: 'medieval:hill_single_A', name: 'Colina Rochosa A', category: 'rocks_terrain', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/nature/hill_single_A.gltf`, defaultScale: 4.0, tags: ['colina', 'terreno'] }),
  makeEntry({ id: 'medieval:mountain_A', name: 'Pico Montanhoso A', category: 'rocks_terrain', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/nature/mountain_A.gltf`, defaultScale: 5.0, tags: ['montanha', 'pico'] }),
  makeEntry({ id: 'medieval:resource_stone', name: 'Veio de Pedra', category: 'rocks_terrain', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/props/resource_stone.gltf`, defaultScale: 2.6, tags: ['minério', 'pedra'] }),
  makeEntry({ id: 'medieval:resource_lumber', name: 'Pilha de Troncos', category: 'rocks_terrain', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/props/resource_lumber.gltf`, defaultScale: 2.6, tags: ['madeira', 'lenha'] }),

  // Props Diversos KayKit Medieval
  makeEntry({ id: 'medieval:tent', name: 'Tenda de Acampamento', category: 'furniture', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/props/tent.gltf`, defaultScale: 2.8, tags: ['tenda', 'acampamento'] }),
  makeEntry({ id: 'medieval:wheelbarrow', name: 'Carrinho de Mão', category: 'misc', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/props/wheelbarrow.gltf`, defaultScale: 2.4, tags: ['ferramenta', 'fazenda'] }),
  makeEntry({ id: 'medieval:target', name: 'Alvo de Arquearia', category: 'misc', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/props/target.gltf`, defaultScale: 2.4, tags: ['alvo', 'treino'] }),
  makeEntry({ id: 'medieval:ladder', name: 'Escada de Mão', category: 'misc', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/props/ladder.gltf`, defaultScale: 2.4, tags: ['escada', 'prop'] }),
  makeEntry({ id: 'medieval:crate_A_big', name: 'Caixote Grande', category: 'misc', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/props/crate_A_big.gltf`, defaultScale: 2.4, tags: ['caixa', 'carga'] }),
  makeEntry({ id: 'medieval:sack', name: 'Saco de Suprimentos', category: 'misc', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/props/sack.gltf`, defaultScale: 2.4, tags: ['saco', 'prop'] }),

  // =========================================================================
  // 5. PERSONAGENS E NPCs (Quaternius CC0 1.0)
  // =========================================================================
  makeEntry({ id: 'char:npc_blacksmith', name: 'NPC Ferreiro', category: 'characters', pack: 'quaternius', url: '/assets/models/characters/npc-blacksmith.glb', isRigged: true, defaultCollision: { enabled: true, shape: 'circle', radius: 0.6 }, tags: ['npc', 'ferreiro'] }),
  makeEntry({ id: 'char:npc_innkeeper', name: 'NPC Estalajadeira', category: 'characters', pack: 'quaternius', url: '/assets/models/characters/npc-innkeeper.glb', isRigged: true, defaultCollision: { enabled: true, shape: 'circle', radius: 0.6 }, tags: ['npc', 'taverna'] }),
  makeEntry({ id: 'char:npc_merchant', name: 'NPC Mercador', category: 'characters', pack: 'quaternius', url: '/assets/models/characters/npc-merchant.glb', isRigged: true, defaultCollision: { enabled: true, shape: 'circle', radius: 0.6 }, tags: ['npc', 'mercador'] }),
  makeEntry({ id: 'char:npc_priest', name: 'NPC Sacerdote', category: 'characters', pack: 'quaternius', url: '/assets/models/characters/npc-priest.glb', isRigged: true, defaultCollision: { enabled: true, shape: 'circle', radius: 0.6 }, tags: ['npc', 'igreja'] }),
  makeEntry({ id: 'char:npc_scout', name: 'NPC Batedor', category: 'characters', pack: 'quaternius', url: '/assets/models/characters/npc-scout.glb', isRigged: true, defaultCollision: { enabled: true, shape: 'circle', radius: 0.6 }, tags: ['npc', 'patrulha'] }),
  makeEntry({ id: 'char:npc_guard_east', name: 'NPC Guarda da Cidade', category: 'characters', pack: 'quaternius', url: '/assets/models/characters/npc-guard-east.glb', isRigged: true, defaultCollision: { enabled: true, shape: 'circle', radius: 0.6 }, tags: ['npc', 'guarda'] }),
  makeEntry({ id: 'char:hero_base', name: 'Base Humanoide (glTF)', category: 'characters', pack: 'quaternius', url: '/assets/models/hero/Superhero_Male_FullBody.gltf', isRigged: true, defaultCollision: { enabled: true, shape: 'circle', radius: 0.6 }, tags: ['herói', 'gltf', 'personagem'] }),

  // =========================================================================
  // 6. MONSTROS (KayKit Skeletons CC0 1.0)
  // =========================================================================
  makeEntry({ id: 'monster:skeleton_warrior', name: 'Esqueleto Guerreiro', category: 'monsters', pack: 'kaykit_skeletons', url: `${SKELETON_BASE}/Characters/gltf/Skeleton_Warrior.glb`, isRigged: true, defaultCollision: { enabled: true, shape: 'circle', radius: 0.7 }, tags: ['monstro', 'esqueleto', 'guerreiro'] }),
  makeEntry({ id: 'monster:skeleton_mage', name: 'Esqueleto Mago', category: 'monsters', pack: 'kaykit_skeletons', url: `${SKELETON_BASE}/Characters/gltf/Skeleton_Mage.glb`, isRigged: true, defaultCollision: { enabled: true, shape: 'circle', radius: 0.7 }, tags: ['monstro', 'esqueleto', 'mago'] }),
  makeEntry({ id: 'monster:skeleton_rogue', name: 'Esqueleto Ladino', category: 'monsters', pack: 'kaykit_skeletons', url: `${SKELETON_BASE}/Characters/gltf/Skeleton_Rogue.glb`, isRigged: true, defaultCollision: { enabled: true, shape: 'circle', radius: 0.7 }, tags: ['monstro', 'esqueleto', 'ladino'] }),
  makeEntry({ id: 'monster:skeleton_minion', name: 'Esqueleto Lacaio', category: 'monsters', pack: 'kaykit_skeletons', url: `${SKELETON_BASE}/Characters/gltf/Skeleton_Minion.glb`, isRigged: true, defaultCollision: { enabled: true, shape: 'circle', radius: 0.65 }, tags: ['monstro', 'esqueleto'] }),

  // =========================================================================
  // 7. DIVERSOS E AMBIENTE (Props adicionais)
  // =========================================================================
  makeEntry({ id: 'dungeon:coin_stack_large', name: 'Pilha de Moedas', category: 'misc', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/coin_stack_large.gltf.glb`, defaultCollision: { enabled: false, shape: 'none' }, tags: ['ouro', 'tesouro'] }),
  makeEntry({ id: 'dungeon:bottle_A_green', name: 'Frasco de Poção Verde', category: 'misc', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/bottle_A_green.gltf.glb`, defaultCollision: { enabled: false, shape: 'none' }, tags: ['poção', 'garrafa'] }),
  makeEntry({ id: 'dungeon:sword_shield', name: 'Espada e Escudo Decorativos', category: 'misc', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/sword_shield.gltf.glb`, defaultCollision: { enabled: false, shape: 'none' }, tags: ['armas', 'decoração'] }),
  makeEntry({ id: 'dungeon:sword_shield_broken', name: 'Espada e Escudo Quebrados', category: 'misc', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/sword_shield_broken.gltf.glb`, defaultCollision: { enabled: false, shape: 'none' }, tags: ['batalha', 'armas', 'ruína'] }),
  makeEntry({ id: 'dungeon:sword_shield_gold', name: 'Troféu Dourado de Guerra', category: 'misc', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/sword_shield_gold.gltf.glb`, defaultCollision: { enabled: false, shape: 'none' }, tags: ['armas', 'ouro', 'templo'] }),
  makeEntry({ id: 'dungeon:trunk_large_A', name: 'Tronco Caído Grande A', category: 'vegetation', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/trunk_large_A.gltf.glb`, tags: ['tronco', 'floresta'] }),
  makeEntry({ id: 'dungeon:trunk_large_B', name: 'Tronco Caído Grande B', category: 'vegetation', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/trunk_large_B.gltf.glb`, tags: ['tronco', 'floresta'] }),
  makeEntry({ id: 'dungeon:trunk_large_C', name: 'Tronco Caído Grande C', category: 'vegetation', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/trunk_large_C.gltf.glb`, tags: ['tronco', 'floresta'] }),

  // =========================================================================
  // 8. EXPANSÃO MODULAR DE MASMORRAS (KayKit Dungeon Remastered CC0 1.0)
  // =========================================================================
  makeEntry({ id: 'dungeon:wall_crossing', name: 'Cruzamento de Muros', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/wall_crossing.gltf.glb`, tags: ['masmorra', 'muro', 'cruzamento'] }),
  makeEntry({ id: 'dungeon:wall_Tsplit', name: 'Junção T de Muros', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/wall_Tsplit.gltf.glb`, tags: ['masmorra', 'muro', 'junção'] }),
  makeEntry({ id: 'dungeon:wall_doorway_Tsplit', name: 'Portal em Junção T', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/wall_doorway_Tsplit.gltf.glb`, tags: ['masmorra', 'portal', 'porta'] }),
  makeEntry({ id: 'dungeon:wall_doorway_scaffold', name: 'Portal de Mina com Andaime', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/wall_doorway_scaffold.glb`, tags: ['mina', 'portal', 'masmorra'] }),
  makeEntry({ id: 'dungeon:wall_doorway_sides', name: 'Arco de Entrada Lateral', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/wall_doorway_sides.gltf.glb`, tags: ['portal', 'entrada', 'masmorra'] }),
  makeEntry({ id: 'dungeon:wall_corner_gated', name: 'Canto de Muro com Grade', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/wall_corner_gated.gltf.glb`, tags: ['canto', 'grade', 'prisão'] }),
  makeEntry({ id: 'dungeon:wall_corner_scaffold', name: 'Canto de Mina com Andaime', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/wall_corner_scaffold.gltf.glb`, tags: ['mina', 'canto', 'andaime'] }),
  makeEntry({ id: 'dungeon:wall_archedwindow_gated', name: 'Janela Arqueada Gradeada', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/wall_archedwindow_gated.gltf.glb`, tags: ['janela', 'grade', 'masmorra'] }),
  makeEntry({ id: 'dungeon:wall_window_open', name: 'Muro com Janela Aberta', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/wall_window_open.gltf.glb`, tags: ['janela', 'muro', 'masmorra'] }),
  makeEntry({ id: 'dungeon:wall_scaffold', name: 'Muro com Escoramento de Mina', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/wall_scaffold.gltf.glb`, tags: ['mina', 'andaime', 'muro'] }),
  makeEntry({ id: 'dungeon:wall_shelves', name: 'Muro com Prateleiras', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/wall_shelves.gltf.glb`, tags: ['muro', 'estante', 'masmorra'] }),
  makeEntry({ id: 'dungeon:wall_sloped', name: 'Muro em Declive', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/wall_sloped.gltf.glb`, tags: ['muro', 'escada', 'masmorra'] }),
  makeEntry({ id: 'dungeon:wall_endcap', name: 'Terminação de Muro', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/wall_endcap.gltf.glb`, tags: ['muro', 'ruína'] }),
  makeEntry({ id: 'dungeon:floor_foundation_allsides', name: 'Fundação de Pedra Monumental', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/floor_foundation_allsides.gltf.glb`, defaultCollision: { enabled: false, shape: 'none' }, tags: ['fundação', 'pedra', 'templo'] }),
  makeEntry({ id: 'dungeon:floor_foundation_front', name: 'Fundação de Pedra Frontal', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/floor_foundation_front.gltf.glb`, defaultCollision: { enabled: false, shape: 'none' }, tags: ['fundação', 'terraço'] }),
  makeEntry({ id: 'dungeon:floor_tile_extralarge_grates', name: 'Piso Extra-Grande com Grades', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/floor_tile_extralarge_grates.gltf.glb`, defaultCollision: { enabled: false, shape: 'none' }, tags: ['piso', 'grade', 'masmorra'] }),
  makeEntry({ id: 'dungeon:floor_tile_large_rocks', name: 'Piso de Pedra com Rochas', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/floor_tile_large_rocks.gltf.glb`, defaultCollision: { enabled: false, shape: 'none' }, tags: ['piso', 'mina', 'pedra'] }),
  makeEntry({ id: 'dungeon:floor_dirt_large_rocky', name: 'Solo Rochoso de Mina', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/floor_dirt_large_rocky.gltf.glb`, defaultCollision: { enabled: false, shape: 'none' }, tags: ['piso', 'mina', 'terra'] }),
  makeEntry({ id: 'dungeon:floor_wood_large', name: 'Tablado de Madeira Claro', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/floor_wood_large.gltf.glb`, defaultCollision: { enabled: false, shape: 'none' }, tags: ['piso', 'madeira', 'passarela'] }),
  makeEntry({ id: 'dungeon:stairs_walled', name: 'Escadaria Murada de Pedra', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/stairs_walled.gltf.glb`, defaultCollision: { enabled: false, shape: 'none' }, tags: ['escada', 'masmorra', 'cripta'] }),
  makeEntry({ id: 'dungeon:stairs_wood_decorated', name: 'Escada de Madeira Decorada', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/stairs_wood_decorated.gltf.glb`, defaultCollision: { enabled: false, shape: 'none' }, tags: ['escada', 'madeira'] }),
  makeEntry({ id: 'dungeon:barrier_column', name: 'Barricada com Coluna', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/barrier_column.gltf.glb`, tags: ['barricada', 'muro', 'coluna'] }),
  makeEntry({ id: 'dungeon:barrier_corner', name: 'Canto de Barricada', category: 'ruins', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/barrier_corner.gltf.glb`, tags: ['barricada', 'canto'] }),
  makeEntry({ id: 'dungeon:shelves', name: 'Prateleiras de Masmorra', category: 'furniture', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/shelves.gltf.glb`, tags: ['estante', 'móvel'] }),
  makeEntry({ id: 'dungeon:shelf_small_candles', name: 'Prateleira com Velas', category: 'furniture', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/shelf_small_candles.gltf.glb`, tags: ['velas', 'altar', 'móvel'] }),
  makeEntry({ id: 'dungeon:table_long_broken', name: 'Mesa Longa Quebrada', category: 'furniture', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/table_long_broken.gltf.glb`, tags: ['mesa', 'ruína', 'quebrado'] }),
  makeEntry({ id: 'dungeon:table_long_tablecloth', name: 'Altar / Mesa com Toalha', category: 'furniture', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/table_long_tablecloth_decorated_A.gltf.glb`, tags: ['mesa', 'altar', 'templo'] }),
  makeEntry({ id: 'dungeon:banner_triple_red', name: 'Estandarte Triplo Vermelho', category: 'furniture', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/banner_triple_red.gltf.glb`, defaultCollision: { enabled: false, shape: 'none' }, tags: ['estandarte', 'castelo'] }),
  makeEntry({ id: 'dungeon:banner_triple_blue', name: 'Estandarte Triplo Azul', category: 'furniture', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/banner_triple_blue.gltf.glb`, defaultCollision: { enabled: false, shape: 'none' }, tags: ['estandarte', 'castelo'] }),
  makeEntry({ id: 'dungeon:banner_shield_red', name: 'Estandarte com Escudo', category: 'furniture', pack: 'kaykit_dungeon', url: `${DUNGEON_BASE}/banner_shield_red.gltf.glb`, defaultCollision: { enabled: false, shape: 'none' }, tags: ['estandarte', 'escudo'] }),

  // =========================================================================
  // 9. EXPANSÃO MEDIEVAL & NATUREZA (KayKit Medieval Hexagon CC0 1.0)
  // =========================================================================
  makeEntry({ id: 'medieval:fence_stone_gate', name: 'Portão de Mureta de Pedra', category: 'medieval', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/buildings/neutral/fence_stone_straight_gate.gltf`, defaultScale: 2.8, defaultCollision: { enabled: false, shape: 'none' }, tags: ['portão', 'muro', 'pedra'] }),
  makeEntry({ id: 'medieval:fence_wood_gate', name: 'Porteira de Madeira', category: 'medieval', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/buildings/neutral/fence_wood_straight_gate.gltf`, defaultScale: 2.8, defaultCollision: { enabled: false, shape: 'none' }, tags: ['portão', 'cerca', 'fazenda'] }),
  makeEntry({ id: 'medieval:wall_corner_A', name: 'Canto de Muralha A', category: 'medieval', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/buildings/neutral/wall_corner_A_outside.gltf`, defaultScale: 3.0, tags: ['muralha', 'canto', 'castelo'] }),
  makeEntry({ id: 'medieval:wall_corner_B', name: 'Canto de Muralha B', category: 'medieval', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/buildings/neutral/wall_corner_B_outside.gltf`, defaultScale: 3.0, tags: ['muralha', 'canto', 'castelo'] }),
  makeEntry({ id: 'medieval:building_mine', name: 'Entrada de Mina Medieval', category: 'medieval', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/buildings/blue/building_mine_blue.gltf`, defaultScale: 3.2, tags: ['mina', 'montanha'] }),
  makeEntry({ id: 'medieval:building_barracks', name: 'Quartel Medieval', category: 'medieval', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/buildings/blue/building_barracks_blue.gltf`, defaultScale: 3.2, tags: ['quartel', 'fortaleza'] }),
  makeEntry({ id: 'medieval:building_tower_catapult', name: 'Torre com Catapulta', category: 'medieval', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/buildings/blue/building_tower_catapult_blue.gltf`, defaultScale: 3.2, tags: ['torre', 'cerco', 'castelo'] }),
  makeEntry({ id: 'medieval:mountain_B', name: 'Pico Montanhoso B', category: 'rocks_terrain', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/nature/mountain_B.gltf`, defaultScale: 5.2, tags: ['montanha', 'rocha'] }),
  makeEntry({ id: 'medieval:mountain_C', name: 'Pico Montanhoso C', category: 'rocks_terrain', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/nature/mountain_C.gltf`, defaultScale: 5.2, tags: ['montanha', 'rocha'] }),
  makeEntry({ id: 'medieval:hill_single_B', name: 'Colina Rochosa B', category: 'rocks_terrain', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/nature/hill_single_B.gltf`, defaultScale: 4.0, tags: ['colina', 'rocha'] }),
  makeEntry({ id: 'medieval:rock_single_E', name: 'Afloramento Rochoso E', category: 'rocks_terrain', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/nature/rock_single_E.gltf`, defaultScale: 3.0, tags: ['rocha', 'pedra'] }),
  makeEntry({ id: 'medieval:waterlily_B', name: 'Vitória-Régia B', category: 'vegetation', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/nature/waterlily_B.gltf`, defaultScale: 2.5, defaultCollision: { enabled: false, shape: 'none' }, tags: ['água', 'pântano'] }),
  makeEntry({ id: 'medieval:waterplant_B', name: 'Planta Aquática B', category: 'vegetation', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/nature/waterplant_B.gltf`, defaultScale: 2.5, defaultCollision: { enabled: false, shape: 'none' }, tags: ['água', 'pântano'] }),
  makeEntry({ id: 'medieval:bucket_water', name: 'Balde de Água', category: 'misc', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/props/bucket_water.gltf`, defaultScale: 2.4, defaultCollision: { enabled: false, shape: 'none' }, tags: ['balde', 'poço', 'prop'] }),
  makeEntry({ id: 'medieval:crate_open', name: 'Caixote Aberto', category: 'misc', pack: 'kaykit_medieval', url: `${MEDIEVAL_BASE}/decoration/props/crate_open.gltf`, defaultScale: 2.4, tags: ['caixa', 'mercado'] }),

  // =========================================================================
  // 10. KAYKIT HALLOWEEN BITS 1.0 — Criptas, Cemitérios, Altares & Árvores Mortas (CC0 1.0)
  // =========================================================================
  makeEntry({ id: 'halloween:crypt', name: 'Cripta Gótica de Pedra', category: 'ruins', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/crypt.gltf`, defaultScale: 1.55, tags: ['cripta', 'cemitério', 'masmorra', 'gótico'] }),
  makeEntry({ id: 'halloween:arch', name: 'Arco Gótico de Pedra', category: 'ruins', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/arch.gltf`, defaultScale: 1.5, defaultCollision: { enabled: false, shape: 'none' }, tags: ['arco', 'cemitério', 'templo'] }),
  makeEntry({ id: 'halloween:arch_gate', name: 'Portão Gótico de Ferro', category: 'ruins', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/arch_gate.gltf`, defaultScale: 1.5, defaultCollision: { enabled: false, shape: 'none' }, tags: ['portão', 'arco', 'cemitério'] }),
  makeEntry({ id: 'halloween:shrine', name: 'Santuário de Pedra', category: 'ruins', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/shrine.gltf`, defaultScale: 1.45, tags: ['santuário', 'altar', 'estrada'] }),
  makeEntry({ id: 'halloween:shrine_candles', name: 'Santuário com Velas', category: 'ruins', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/shrine_candles.gltf`, defaultScale: 1.45, tags: ['santuário', 'altar', 'velas'] }),
  makeEntry({ id: 'halloween:coffin', name: 'Caixão de Pedra / Madeira', category: 'ruins', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/coffin.gltf`, defaultScale: 1.2, tags: ['caixão', 'cripta', 'catacumba'] }),
  makeEntry({ id: 'halloween:coffin_decorated', name: 'Sarcófago Decorado', category: 'ruins', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/coffin_decorated.gltf`, defaultScale: 1.25, tags: ['sarcófago', 'cripta', 'masmorra'] }),
  makeEntry({ id: 'halloween:fence', name: 'Grade de Ferro Gótica', category: 'medieval', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/fence.gltf`, defaultScale: 1.4, tags: ['grade', 'cerca', 'cemitério'] }),
  makeEntry({ id: 'halloween:fence_broken', name: 'Grade de Ferro Quebrada', category: 'ruins', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/fence_broken.gltf`, defaultScale: 1.4, tags: ['grade', 'ruína', 'cemitério'] }),
  makeEntry({ id: 'halloween:fence_gate', name: 'Portão de Grade de Ferro', category: 'medieval', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/fence_gate.gltf`, defaultScale: 1.4, defaultCollision: { enabled: false, shape: 'none' }, tags: ['portão', 'grade', 'cemitério'] }),
  makeEntry({ id: 'halloween:fence_pillar', name: 'Pilar de Grade Gótica', category: 'ruins', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/fence_pillar.gltf`, defaultScale: 1.4, defaultCollision: { enabled: true, shape: 'circle', radius: 0.45 }, tags: ['pilar', 'grade', 'cemitério'] }),
  makeEntry({ id: 'halloween:grave_A', name: 'Túmulo de Pedra A', category: 'ruins', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/grave_A.gltf`, defaultScale: 1.25, tags: ['túmulo', 'cemitério', 'lápide'] }),
  makeEntry({ id: 'halloween:grave_A_destroyed', name: 'Túmulo Profanado', category: 'ruins', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/grave_A_destroyed.gltf`, defaultScale: 1.25, tags: ['túmulo', 'cemitério', 'ruína'] }),
  makeEntry({ id: 'halloween:grave_B', name: 'Túmulo de Pedra B', category: 'ruins', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/grave_B.gltf`, defaultScale: 1.25, tags: ['túmulo', 'cemitério'] }),
  makeEntry({ id: 'halloween:gravemarker_A', name: 'Cruz / Marco Funerário A', category: 'ruins', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/gravemarker_A.gltf`, defaultScale: 1.3, defaultCollision: { enabled: true, shape: 'circle', radius: 0.4 }, tags: ['lápide', 'cemitério'] }),
  makeEntry({ id: 'halloween:gravemarker_B', name: 'Marco Funerário B', category: 'ruins', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/gravemarker_B.gltf`, defaultScale: 1.3, defaultCollision: { enabled: true, shape: 'circle', radius: 0.4 }, tags: ['lápide', 'cemitério'] }),
  makeEntry({ id: 'halloween:gravestone', name: 'Lápide Antiga', category: 'ruins', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/gravestone.gltf`, defaultScale: 1.35, defaultCollision: { enabled: true, shape: 'circle', radius: 0.45 }, tags: ['lápide', 'cemitério'] }),
  makeEntry({ id: 'halloween:tree_dead_large', name: 'Árvore Morta Grande', category: 'vegetation', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/tree_dead_large.gltf`, defaultScale: 1.75, defaultCollision: { enabled: true, shape: 'circle', radius: 0.85 }, tags: ['árvore', 'morta', 'pântano', 'devastadas'] }),
  makeEntry({ id: 'halloween:tree_dead_large_decorated', name: 'Árvore Morta com Lanternas', category: 'vegetation', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/tree_dead_large_decorated.gltf`, defaultScale: 1.75, defaultCollision: { enabled: true, shape: 'circle', radius: 0.85 }, tags: ['árvore', 'morta', 'lanterna'] }),
  makeEntry({ id: 'halloween:tree_dead_medium', name: 'Árvore Morta Média', category: 'vegetation', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/tree_dead_medium.gltf`, defaultScale: 1.65, defaultCollision: { enabled: true, shape: 'circle', radius: 0.7 }, tags: ['árvore', 'morta'] }),
  makeEntry({ id: 'halloween:tree_pine_orange_large', name: 'Pinheiro Outonal Laranja', category: 'vegetation', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/tree_pine_orange_large.gltf`, defaultScale: 1.75, defaultCollision: { enabled: true, shape: 'circle', radius: 0.8 }, tags: ['pinheiro', 'árvore', 'outono', 'floresta'] }),
  makeEntry({ id: 'halloween:tree_pine_yellow_large', name: 'Pinheiro Outonal Dourado', category: 'vegetation', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/tree_pine_yellow_large.gltf`, defaultScale: 1.75, defaultCollision: { enabled: true, shape: 'circle', radius: 0.8 }, tags: ['pinheiro', 'árvore', 'outono', 'floresta'] }),
  makeEntry({ id: 'halloween:post_lantern', name: 'Poste Gótico com Lanterna', category: 'furniture', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/post_lantern.gltf`, defaultScale: 1.35, defaultCollision: { enabled: true, shape: 'circle', radius: 0.35 }, tags: ['lanterna', 'poste', 'luz'] }),
  makeEntry({ id: 'halloween:post_skull', name: 'Totem / Estaca de Crânios', category: 'ruins', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/post_skull.gltf`, defaultScale: 1.35, defaultCollision: { enabled: true, shape: 'circle', radius: 0.35 }, tags: ['totem', 'crânio', 'pântano', 'santuário'] }),
  makeEntry({ id: 'halloween:lantern_standing', name: 'Lanterna de Pedra de Chão', category: 'furniture', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/lantern_standing.gltf`, defaultScale: 1.3, defaultCollision: { enabled: false, shape: 'none' }, tags: ['lanterna', 'luz', 'santuário'] }),
  makeEntry({ id: 'halloween:plaque_candles', name: 'Estela Memorial com Velas', category: 'ruins', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/plaque_candles.gltf`, defaultScale: 1.35, tags: ['memorial', 'velas', 'cemitério'] }),
  makeEntry({ id: 'halloween:bench_decorated', name: 'Banco de Pedra Gótico', category: 'furniture', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/bench_decorated.gltf`, defaultScale: 1.3, tags: ['banco', 'pedra', 'praça'] }),
  makeEntry({ id: 'halloween:ribcage', name: 'Ossada Gigante / Costelas', category: 'misc', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/ribcage.gltf`, defaultScale: 1.4, defaultCollision: { enabled: false, shape: 'none' }, tags: ['ossos', 'batalha', 'caverna', 'covil'] }),
  makeEntry({ id: 'halloween:skull_candle', name: 'Crânio Ritualístico com Vela', category: 'misc', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/skull_candle.gltf`, defaultScale: 1.4, defaultCollision: { enabled: false, shape: 'none' }, tags: ['crânio', 'vela', 'ritual'] }),
  makeEntry({ id: 'halloween:path_A', name: 'Laje de Caminho Antigo A', category: 'bridges_roads', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/path_A.gltf`, defaultScale: 1.6, defaultCollision: { enabled: false, shape: 'none' }, tags: ['caminho', 'pedra', 'trilha'] }),
  makeEntry({ id: 'halloween:path_B', name: 'Laje de Caminho Antigo B', category: 'bridges_roads', pack: 'kaykit_halloween', url: `${HALLOWEEN_BASE}/path_B.gltf`, defaultScale: 1.6, defaultCollision: { enabled: false, shape: 'none' }, tags: ['caminho', 'pedra', 'trilha'] })
];

class EditorAssetRegistry {
  constructor(initialList) {
    this._map = new Map();
    this._listeners = new Set();
    for (const item of initialList) {
      this._map.set(item.id, item);
    }
  }

  getAll() {
    return Array.from(this._map.values());
  }

  getById(id) {
    return this._map.get(id) || null;
  }

  search({ category = 'all', query = '' } = {}) {
    const q = (query || '').trim().toLowerCase();
    return this.getAll().filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.pack.toLowerCase().includes(q) ||
        (item.tags && item.tags.some((t) => t.toLowerCase().includes(q)))
      );
    });
  }

  /**
   * Registra um novo asset 3D (.glb/.gltf) dinamicamente sem modificar a arquitetura do editor.
   * Preserva informações de licença e atribuição.
   */
  registerAsset(def) {
    if (!def || !def.id || !def.url) {
      throw new Error('Asset inválido: informe ao menos id e url.');
    }
    const entry = makeEntry(def);
    this._map.set(entry.id, entry);
    this._notify();
    return entry;
  }

  /**
   * Registra um pacote inteiro de assets (ex: manifesto JSON de novos modelos baixados).
   */
  registerPack(packManifest) {
    if (!packManifest || !Array.isArray(packManifest.assets)) return [];
    const added = [];
    for (const item of packManifest.assets) {
      const merged = {
        ...item,
        pack: item.pack || packManifest.pack || 'custom',
        license: item.license || packManifest.license || 'Personalizado',
        attribution: item.attribution || packManifest.attribution || '',
        source: item.source || packManifest.source || ''
      };
      added.push(this.registerAsset(merged));
    }
    return added;
  }

  onChange(fn) {
    this._listeners.add(fn);
    return () => this._listeners.delete(fn);
  }

  _notify() {
    for (const fn of this._listeners) fn();
  }
}

export const editorAssetRegistry = new EditorAssetRegistry(INITIAL_ASSETS);
