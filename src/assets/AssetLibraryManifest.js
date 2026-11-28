/**
 * Manifesto Mestre da Biblioteca de Assets de Ilha dos Sonhos.
 * Cataloga todas as coleções licenciadas (CC0 1.0, CC BY 3.0/4.0 e Shuriken Free License)
 * com caminho, formato, origem, licença, atribuição e status honesto de integração.
 *
 * Os assets não são pré-carregados em memória de uma vez; o jogo utiliza carregamento sob demanda.
 */

export const ASSET_LIBRARY_COLLECTIONS = {
  game_icons_complete: {
    id: 'game_icons_complete',
    displayName: 'Game-Icons.net — Coleção Completa de Ícones RPG',
    category: 'icons',
    subCategories: ['items', 'weapons', 'armor', 'skills', 'talents', 'consumables', 'materials', 'ui'],
    path: '/assets/icons/game-icons/',
    format: 'svg',
    fileCount: 4240,
    distinctAssets: 4239,
    source: 'https://github.com/game-icons/icons',
    creator: 'Game-Icons.net Contributors (Lorc, Delapouite, Skoll, Carl Olsen, Sbed, etc.)',
    license: 'CC BY 3.0',
    attribution: 'Icons by Game-Icons.net contributors (https://game-icons.net) — CC BY 3.0',
    licenseFile: '/assets/icons/game-icons/LICENSE_CC_BY_3.0.txt',
    integrationStatus: 'partially_integrated',
    notes: 'Usado nos ícones de itens, equipamentos, consumíveis, materiais e HUD; restante pronto para futuras habilidades e itens.'
  },
  painterly_spell_icons_full: {
    id: 'painterly_spell_icons_full',
    displayName: 'Painterly Spell Icons (Parts 1–4) — Biblioteca Completa 256×256',
    category: 'icons',
    subCategories: ['skills', 'talents', 'magic'],
    path: '/assets/icons/skills/painterly/',
    format: 'png',
    fileCount: 403,
    distinctAssets: 402,
    source: 'https://opengameart.org/content/painterly-spell-icons-part-1',
    creator: 'J. W. Bjerk (eleazzaar)',
    license: 'CC BY 3.0',
    attribution: 'Painterly Spell Icons by J. W. Bjerk (eleazzaar) — CC BY 3.0',
    licenseFile: '/assets/icons/skills/painterly/LICENSE_CC_BY_3.0.txt',
    integrationStatus: 'partially_integrated',
    notes: '60 ícones já integrados em public/assets/icons/talents/; biblioteca completa de 402 PNGs 256×256 pronta para as 40 habilidades ativas futuras.'
  },
  kaykit_skeletons: {
    id: 'kaykit_skeletons',
    displayName: 'KayKit Character Pack: Skeletons 1.0',
    category: 'monsters',
    subCategories: ['monsters', 'undead', 'weapons', 'shields'],
    path: '/assets/monsters/kaykit-skeletons/',
    format: 'glb/gltf',
    fileCount: 34,
    distinctAssets: 17,
    source: 'https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0',
    creator: 'Kay Lousberg (KayKit)',
    license: 'CC0 1.0',
    attribution: 'KayKit by Kay Lousberg (CC0 1.0 Public Domain)',
    licenseFile: '/assets/monsters/kaykit-skeletons/addons/kaykit_character_pack_skeletons/LICENSE.txt',
    integrationStatus: 'partially_integrated',
    notes: '4 esqueletos rigados/animados (Warrior, Mage, Rogue, Minion) + 13 armas/escudos/besta/cajado. Esqueleto Guerreiro, Cajado e Besta integrados no catálogo.'
  },
  kaykit_dungeon_remastered: {
    id: 'kaykit_dungeon_remastered',
    displayName: 'KayKit Dungeon Remastered 1.0',
    category: 'environment',
    subCategories: ['dungeons', 'crypts', 'props', 'walls'],
    path: '/assets/environment/kaykit-dungeon/',
    format: 'gltf',
    fileCount: 205,
    distinctAssets: 100,
    source: 'https://github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0',
    creator: 'Kay Lousberg (KayKit)',
    license: 'CC0 1.0',
    attribution: 'KayKit by Kay Lousberg (CC0 1.0 Public Domain)',
    licenseFile: '/assets/environment/kaykit-dungeon/addons/kaykit_dungeon_remastered/LICENSE.txt',
    integrationStatus: 'downloaded_not_integrated',
    notes: 'Módulos de masmorra, criptas, baús, tochas, pilares e decorações prontos para futuras dungeons.'
  },
  kaykit_medieval_hexagon: {
    id: 'kaykit_medieval_hexagon',
    displayName: 'KayKit Medieval Hexagon Pack 1.0',
    category: 'buildings',
    subCategories: ['buildings', 'castles', 'towers', 'terrain', 'trees', 'bridges'],
    path: '/assets/buildings/kaykit-medieval/',
    format: 'gltf',
    fileCount: 457,
    distinctAssets: 220,
    source: 'https://github.com/KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack-1.0',
    creator: 'Kay Lousberg (KayKit)',
    license: 'CC0 1.0',
    attribution: 'KayKit by Kay Lousberg (CC0 1.0 Public Domain)',
    licenseFile: '/assets/buildings/kaykit-medieval/addons/kaykit_medieval_hexagon_pack/LICENSE.txt',
    integrationStatus: 'downloaded_not_integrated',
    notes: 'Castelos, torres, casas medievais, pontes, árvores, montanhas e terrenos prontos para expansão do mundo.'
  },
  quaternius_hero_and_equipment: {
    id: 'quaternius_hero_and_equipment',
    displayName: 'Quaternius — Herói, Armaduras Modulares, Armas, Escudos, Acessórios e UAL 1 & 2',
    category: 'equipment',
    subCategories: ['hero', 'armor', 'weapons', 'shields', 'accessories', 'animations'],
    path: '/assets/models/equipment/',
    format: 'glb/gltf',
    fileCount: 112,
    distinctAssets: 70,
    source: 'https://quaternius.com',
    creator: 'Quaternius (Tomás Laulhé)',
    license: 'CC0 1.0',
    attribution: 'Quaternius (CC0 1.0 Public Domain)',
    licenseFile: '/assets/models/hero/License_Standard.txt',
    integrationStatus: 'integrated',
    notes: 'Protagonista Male_Superhero, roupas comuns Male_Peasant, armadura modular Male_Ranger, 21 armas, 5 escudos, 16 acessórios e 86 animações UAL1/UAL2.'
  },
  vinish_vfx_sheets: {
    id: 'vinish_vfx_sheets',
    displayName: 'Vinish Free VFX Library (Sprite Sheets 1024×1024 8×8)',
    category: 'vfx',
    subCategories: ['fire', 'ice', 'lightning', 'shadow', 'magic', 'slash', 'projectile', 'shield', 'portal', 'impact', 'poison'],
    path: '/assets/vfx/vinish/',
    format: 'png',
    fileCount: 21,
    distinctAssets: 20,
    source: 'https://vinish.dev/free-vfx/categories',
    creator: 'vinish.dev',
    license: 'CC BY 4.0',
    attribution: 'VFX Sprite Sheets by vinish.dev — CC BY 4.0',
    licenseFile: '/assets/vfx/vinish/LICENSE_CC_BY_4.0.txt',
    integrationStatus: 'downloaded_not_integrated',
    notes: '20 sprite sheets 8×8 prontos para futuras habilidades ativas.'
  },
  kenney_particle_pack: {
    id: 'kenney_particle_pack',
    displayName: 'Kenney Particle Pack (24 Sprites 512×512)',
    category: 'vfx',
    subCategories: ['particles', 'combat', 'skills'],
    path: '/assets/vfx/',
    format: 'png',
    fileCount: 25,
    distinctAssets: 24,
    source: 'https://kenney.nl/assets/particle-pack',
    creator: 'Kenney Vleugels',
    license: 'CC0 1.0',
    attribution: 'Kenney.nl (CC0 1.0 Public Domain)',
    licenseFile: '/assets/vfx/License.txt',
    integrationStatus: 'integrated',
    notes: 'Integrado no VFXSystem (level-up, habilidades ativas e partículas).'
  }
};

export function getAssetCollectionsByCategory(category) {
  return Object.values(ASSET_LIBRARY_COLLECTIONS).filter(
    (c) => c.category === category || (c.subCategories && c.subCategories.includes(category))
  );
}

export function getAssetLibrarySummary() {
  const list = Object.values(ASSET_LIBRARY_COLLECTIONS);
  return {
    collectionCount: list.length,
    totalFiles: list.reduce((acc, c) => acc + (c.fileCount || 0), 0),
    totalDistinctAssets: list.reduce((acc, c) => acc + (c.distinctAssets || 0), 0),
    integrated: list.filter((c) => c.integrationStatus === 'integrated').map((c) => c.id),
    partiallyIntegrated: list.filter((c) => c.integrationStatus === 'partially_integrated').map((c) => c.id),
    notYetIntegrated: list.filter((c) => c.integrationStatus === 'downloaded_not_integrated').map((c) => c.id)
  };
}
