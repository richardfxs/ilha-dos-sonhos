/**
 * Construção Artesanal das Regiões 5 e 6:
 * - TERRAS DEVASTADAS:
 *   Bastilha dos Sobreviventes, Fazenda Incendiada, Aldeia Queimada de Cinzavale (expandida),
 *   Igreja Incendiada do Oeste, Campo da Muralha Quebrada (cerco épico), Cidade Arruinada
 *   de Pedracinza (grande cidade em ruínas), Cemitério dos Esquecidos (gótico 3D real),
 *   Vila Fantasma do Sul, Castelo e Criptas de Morvath (castelo + ala de masmorra completa),
 *   Fosso das Catacumbas de Cinza (masmorra subterrânea) e descobertas de guerra.
 * - SANTUÁRIO PROIBIDO:
 *   Obelisco da Fronteira Profana, Mosteiro Profano do Abismo, Cidade dos Peregrinos (expandida),
 *   Corredor dos Pilares Antigos, Anfiteatro Ritualístico, Cidadela dos Antigos (acrópole norte),
 *   Templo Monumental e Catacumbas (templo + labirinto catacumba completo),
 *   Labirinto das Sombras Proibidas (masmorra endgame), Cripta do Altar Esquecido e altares.
 */

export function buildWastesAndSanctuaryRegions(ctx) {
  const {
    add,
    paintDisc,
    paintRect,
    sculptMound,
    sculptPlateau,
    buildDungeonComplex,
    buildGothicCemetery,
    buildFortressWalls
  } = ctx;

  // =========================================================================
  // 5. TERRAS DEVASTADAS — CINZAVALE, PEDRACINZA, CEMITÉRIO, MORVATH & CATACUMBAS
  // =========================================================================

  // 5A0. NOVO POSTO FRONTEIRIÇO: Bastilha dos Sobreviventes (-55, 295) — transição Vale -> Devastadas
  {
    const x = -55, z = 295;
    paintDisc(x, z, 24, 1, 0.72);
    paintDisc(x, z, 14, 6, 0.45);
    add('wastes', 'survivors', 'shuriken:s_wall_tower', x - 14.0, z + 11.0, { rotY: 0.3, tintMode: 'weathered', name: 'Torre dos Sobreviventes' });
    add('wastes', 'survivors', 'shuriken:s_wall_tower', x + 14.0, z + 11.0, { rotY: -0.3, tintMode: 'weathered' });
    add('wastes', 'survivors', 'shuriken:s_wall_straight', x - 5.0, z + 12.5, { rotY: 0, tintMode: 'weathered' });
    add('wastes', 'survivors', 'shuriken:s_wall_straight', x + 5.0, z + 12.5, { rotY: 0, tintMode: 'weathered' });
    add('wastes', 'survivors', 'vinish:v_thatched_cottage', x - 11.5, z - 8.5, { rotY: 0.55, tintMode: 'weathered', name: 'Abrigo dos Refugiados' });
    add('wastes', 'survivors', 'shuriken:s_blacksmith_workshop', x + 11.5, z - 8.5, { rotY: -0.65, tintMode: 'weathered' });
    add('wastes', 'survivors', 'shuriken:s_knights_tent_camp', x, z - 15.0, { rotY: 0, tintMode: 'weathered' });
    add('wastes', 'survivors', 'shuriken:s_merchant_wagon', x - 9.5, z + 3.0, { rotY: 0.4, tintMode: 'weathered' });
    add('wastes', 'survivors', 'shuriken:s_weapon_rack', x + 7.5, z + 4.0, { rotY: -0.5, tintMode: 'weathered' });
    add('wastes', 'survivors', 'shuriken:s_lantern_post', x - 2.0, z + 5.5, { rotY: 0.2, tintMode: 'weathered' });
    add('wastes', 'survivors', 'dungeon:barrier', x - 16.0, z + 2.0, { rotY: Math.PI / 2, scale: 1.25 });
    add('wastes', 'survivors', 'dungeon:barrier', x + 16.0, z + 2.0, { rotY: Math.PI / 2, scale: 1.25 });
  }

  // 5A. Fazenda Incendiada da Fronteira (-120, 325)
  {
    const x = -120, z = 325;
    paintDisc(x, z, 18, 6, 0.76);
    add('wastes', 'burnedfarm', 'vinish:v_thatched_cottage', x - 9.5, z - 6.5, { rotY: 0.65, rotZ: 0.08, sinkY: 0.4, tintMode: 'weathered', name: 'Fazenda Incendiada' });
    add('wastes', 'burnedfarm', 'medieval:building_destroyed', x + 10.5, z - 5.0, { rotY: -0.5, tintHex: '#7a6c65' });
    add('wastes', 'burnedfarm', 'shuriken:s_hay_cart', x - 4.5, z + 6.5, { rotY: 1.3, rotZ: 0.2, sinkY: 0.25, tintMode: 'weathered' });
    add('wastes', 'burnedfarm', 'dungeon:wall_broken', x + 5.5, z + 7.5, { rotY: 0.4, scale: 1.3, tintHex: '#6c605a' });
    add('wastes', 'burnedfarm', 'dungeon:rubble_large', x + 1.5, z - 1.5, { rotY: 0.9, scale: 1.3, tintHex: '#685d57' });
    add('wastes', 'burnedfarm', 'halloween:tree_dead_medium', x - 14.0, z + 2.0, { rotY: 0.5 });
    add('wastes', 'burnedfarm', 'medieval:fence_wood', x - 11.5, z + 8.5, { rotY: 0.25, tintMode: 'weathered' });
  }

  // 5B. Aldeia Queimada de Cinzavale (-120, 440) — grande vila devastada pela guerra
  //     (Respeita Vaelen em -116, 436 e patrulha em -116, 458)
  {
    const x = -120, z = 440;
    paintDisc(x, z, 36, 6, 0.82);
    paintRect(x, z, 18, 5, 3, 0.48);
    add('wastes', 'ashvale', 'vinish:v_village_inn', x + 17.5, z - 14.0, { rotY: -0.6, rotZ: 0.05, sinkY: 0.35, tintMode: 'weathered', name: 'Estalagem Queimada de Cinzavale' });
    add('wastes', 'ashvale', 'vinish:v_thatched_cottage', x - 17.5, z - 13.0, { rotY: 0.55, rotX: 0.06, sinkY: 0.38, tintMode: 'weathered', name: 'Casa Calcinada Oeste' });
    add('wastes', 'ashvale', 'vinish:v_half_timbered_house', x - 18.5, z + 13.5, { rotY: 2.1, rotZ: -0.06, sinkY: 0.38, tintMode: 'weathered' });
    add('wastes', 'ashvale', 'shuriken:s_village_chapel', x + 18.5, z + 15.0, { rotY: 2.55, sinkY: 0.4, tintMode: 'weathered', name: 'Capela Destruída de Cinzavale' });
    add('wastes', 'ashvale', 'shuriken:s_half_timbered_townhouse', x - 27.5, z + 1.0, { rotY: 1.45, rotZ: 0.05, sinkY: 0.35, tintMode: 'weathered' });
    add('wastes', 'ashvale', 'vinish:v_smithy', x + 28.0, z - 1.5, { rotY: -1.5, sinkY: 0.35, tintMode: 'weathered', name: 'Ferraria Calcinada' });
    add('wastes', 'ashvale', 'medieval:building_destroyed', x - 2.0, z - 23.0, { rotY: 0.2, scale: 1.25, tintHex: '#786b64' });
    add('wastes', 'ashvale', 'medieval:building_destroyed', x - 15.0, z + 26.5, { rotY: -0.6, scale: 1.2, tintHex: '#786b64' });
    add('wastes', 'ashvale', 'vinish:v_market_cross', x - 6.0, z - 2.0, { rotY: 0.25, rotZ: 0.08, tintMode: 'weathered' });
    add('wastes', 'ashvale', 'shuriken:s_merchant_wagon', x + 9.5, z - 8.5, { rotY: 1.1, rotZ: 0.18, sinkY: 0.25, tintMode: 'weathered' });
    add('wastes', 'ashvale', 'dungeon:wall_broken', x - 10.5, z - 19.0, { rotY: 0.2, scale: 1.45, tintHex: '#6c615b' });
    add('wastes', 'ashvale', 'dungeon:barrier', x + 11.5, z + 3.0, { rotY: -0.7, scale: 1.25 });
    add('wastes', 'ashvale', 'dungeon:rubble_large', x - 8.5, z + 6.5, { rotY: 0.8, scale: 1.35, tintHex: '#665b55' });
    add('wastes', 'ashvale', 'dungeon:rubble_large', x + 9.5, z - 2.5, { rotY: 2.1, scale: 1.25, tintHex: '#665b55' });
    add('wastes', 'ashvale', 'halloween:tree_dead_large', x - 25.0, z - 18.0, { rotY: 0.4 });
    add('wastes', 'ashvale', 'halloween:tree_dead_large_decorated', x + 24.0, z + 21.0, { rotY: -0.7 });
    add('wastes', 'ashvale', 'shuriken:s_banner_pole', x - 12.5, z + 2.5, { rotY: 0.4, rotZ: 0.12, tintMode: 'weathered' });
  }

  // 5B2. Igreja Incendiada do Oeste (-455, 455) — capela destruída + pequeno cemitério de estrada
  {
    const x = -455, z = 455;
    paintDisc(x, z, 22, 6, 0.8);
    add('wastes', 'westchurch', 'vinish:v_stone_church', x, z - 10.5, { rotY: 0.15, rotZ: 0.04, sinkY: 0.35, tintMode: 'weathered', name: 'Igreja Incendiada do Oeste' });
    add('wastes', 'westchurch', 'halloween:arch_gate', x, z + 11.0, { rotY: 0, scale: 1.5 });
    add('wastes', 'westchurch', 'halloween:fence_broken', x - 5.5, z + 11.0, { rotY: 0 });
    add('wastes', 'westchurch', 'halloween:fence_broken', x + 5.5, z + 11.0, { rotY: 0 });
    add('wastes', 'westchurch', 'halloween:grave_A', x - 7.5, z + 3.5, { rotY: 0.2 });
    add('wastes', 'westchurch', 'halloween:grave_B', x + 7.5, z + 3.5, { rotY: -0.2 });
    add('wastes', 'westchurch', 'halloween:gravestone', x - 8.0, z - 1.5, { rotY: 0.1 });
    add('wastes', 'westchurch', 'halloween:tree_dead_large', x + 13.0, z - 4.0, { rotY: -0.5 });
    add('wastes', 'westchurch', 'dungeon:rubble_large', x - 10.0, z - 9.0, { rotY: 0.9, scale: 1.4, tintHex: '#665b55' });
  }

  // 5C. Campo de Batalha da Muralha Quebrada (-360, 620) — linha de cerco épica com crateras
  {
    const x = -360, z = 620;
    sculptMound(x - 10, z + 2, 10, -1.1); // cratera de catapulta
    sculptMound(x + 12, z - 2, 9, -1.0);
    paintDisc(x, z, 38, 6, 0.85);
    add('wastes', 'battle', 'shuriken:s_siege_catapult', x - 20.0, z + 13.0, { rotY: 0.55, tintMode: 'weathered', name: 'Catapulta de Cerco Oeste' });
    add('wastes', 'battle', 'shuriken:s_siege_catapult', x + 19.5, z + 12.5, { rotY: -0.45, tintMode: 'weathered', name: 'Catapulta de Cerco Leste' });
    add('wastes', 'battle', 'shuriken:s_siege_catapult', x - 2.0, z + 24.0, { rotY: 0.08, tintMode: 'weathered', name: 'Catapulta Central' });
    add('wastes', 'battle', 'shuriken:s_wall_tower', x - 20.0, z - 14.5, { rotY: 0.3, rotZ: 0.08, sinkY: 0.55, tintMode: 'weathered' });
    add('wastes', 'battle', 'shuriken:s_wall_tower', x + 22.0, z - 14.0, { rotY: -0.25, rotZ: -0.06, sinkY: 0.55, tintMode: 'weathered' });
    add('wastes', 'battle', 'shuriken:s_wall_gate', x, z - 16.0, { rotY: 0.08, sinkY: 0.7, tintMode: 'weathered', name: 'Muralha Quebrada' });
    add('wastes', 'battle', 'shuriken:s_wall_straight', x + 13.0, z - 14.5, { rotY: -0.15, rotX: 0.08, sinkY: 0.55, tintMode: 'weathered' });
    add('wastes', 'battle', 'dungeon:wall_broken', x - 10.5, z - 15.0, { rotY: 0.15, scale: 1.65, tintHex: '#6b6059' });
    add('wastes', 'battle', 'dungeon:wall_broken', x + 8.5, z - 15.0, { rotY: -0.15, scale: 1.65, tintHex: '#6b6059' });
    add('wastes', 'battle', 'shuriken:s_knights_tent_camp', x + 23.5, z + 23.0, { rotY: -2.4, tintMode: 'weathered' });
    add('wastes', 'battle', 'shuriken:s_merchant_wagon', x - 21.0, z + 24.0, { rotY: 0.9, rotZ: 0.18, sinkY: 0.25, tintMode: 'weathered' });
    add('wastes', 'battle', 'shuriken:s_banner_pole', x - 10.0, z + 15.0, { rotY: 0.3, tintMode: 'weathered' });
    add('wastes', 'battle', 'shuriken:s_banner_pole', x + 10.0, z + 15.0, { rotY: -0.3, tintMode: 'weathered' });
    add('wastes', 'battle', 'dungeon:barrier', x - 11.5, z + 3.5, { rotY: 0.25, scale: 1.35 });
    add('wastes', 'battle', 'dungeon:barrier', x + 11.5, z + 3.5, { rotY: -0.25, scale: 1.35 });
    add('wastes', 'battle', 'dungeon:rubble_large', x - 3.5, z + 6.0, { rotY: 1.2, scale: 1.5, tintHex: '#685c56' });
    add('wastes', 'battle', 'dungeon:rubble_large', x + 5.0, z - 4.5, { rotY: 2.3, scale: 1.4, tintHex: '#685c56' });
    add('wastes', 'battle', 'dungeon:sword_shield_broken', x - 5.5, z + 1.0, { rotY: 0.7, scale: 1.5 });
    add('wastes', 'battle', 'halloween:ribcage', x + 7.5, z + 1.5, { rotY: 1.1, scale: 1.45 });
    add('wastes', 'battle', 'shuriken:s_weapon_rack', x + 14.5, z + 18.0, { rotY: -0.5, tintMode: 'weathered' });
    add('wastes', 'battle', 'halloween:tree_dead_large', x - 28.0, z - 5.0, { rotY: 0.4 });
  }

  // 5C2. NOVA GRANDE CIDADE EM RUÍNAS: Cidade Arruinada de Pedracinza (-560, 770)
  {
    const x = -560, z = 770;
    sculptPlateau(x, z, 32, 48, 0.5);
    paintDisc(x, z, 44, 6, 0.85);
    paintRect(x, z, 28, 6, 3, 0.65);
    paintRect(x, z, 6, 26, 3, 0.65);
    paintDisc(x, z, 14, 3, 0.72);

    // Portão leste em ruínas + muralhas quebradas + grande avenida devastada
    add('wastes', 'pedracinza', 'shuriken:s_castle_gatehouse', x + 31.0, z, { rotY: -Math.PI / 2, tintMode: 'weathered', name: 'Portão Arruinado de Pedracinza' });
    add('wastes', 'pedracinza', 'shuriken:s_wall_tower', x + 31.0, z - 18.0, { rotY: 0.2, tintMode: 'weathered' });
    add('wastes', 'pedracinza', 'shuriken:s_wall_tower', x + 31.0, z + 18.0, { rotY: -0.2, tintMode: 'weathered' });
    add('wastes', 'pedracinza', 'dungeon:wall_broken', x + 31.0, z - 9.5, { rotY: Math.PI / 2, scale: 1.75, tintHex: '#716560' });
    add('wastes', 'pedracinza', 'dungeon:wall_broken', x + 31.0, z + 9.5, { rotY: Math.PI / 2, scale: 1.75, tintHex: '#716560' });

    // Catedral destruída, sobrados, estalagem, edifícios desabados e praça
    add('wastes', 'pedracinza', 'vinish:v_stone_church', x - 25.0, z - 16.0, { rotY: 0.45, sinkY: 0.35, tintMode: 'weathered', name: 'Catedral Caída de Pedracinza' });
    add('wastes', 'pedracinza', 'vinish:v_village_inn', x + 15.0, z - 18.0, { rotY: -0.25, rotZ: 0.05, sinkY: 0.32, tintMode: 'weathered' });
    add('wastes', 'pedracinza', 'shuriken:s_half_timbered_townhouse', x - 14.0, z + 18.5, { rotY: 2.8, rotZ: -0.05, sinkY: 0.3, tintMode: 'weathered' });
    add('wastes', 'pedracinza', 'shuriken:s_half_timbered_tavern', x + 15.5, z + 18.5, { rotY: -2.8, sinkY: 0.32, tintMode: 'weathered' });
    add('wastes', 'pedracinza', 'vinish:v_half_timbered_house', x - 28.0, z + 14.0, { rotY: 1.5, sinkY: 0.35, tintMode: 'weathered' });
    add('wastes', 'pedracinza', 'vinish:v_smithy', x - 4.0, z - 26.0, { rotY: 0.1, sinkY: 0.32, tintMode: 'weathered' });
    add('wastes', 'pedracinza', 'medieval:building_destroyed', x + 2.0, z + 26.0, { rotY: 0.3, scale: 1.35, tintHex: '#756862' });
    add('wastes', 'pedracinza', 'medieval:building_destroyed', x - 28.0, z - 1.0, { rotY: 1.4, scale: 1.3, tintHex: '#756862' });
    add('wastes', 'pedracinza', 'vinish:v_market_cross', x, z, { rotY: 0.35, rotZ: 0.09, tintMode: 'weathered', name: 'Praça das Cinzas de Pedracinza' });
    add('wastes', 'pedracinza', 'shuriken:s_merchant_wagon', x + 10.5, z + 2.0, { rotY: 0.8, rotZ: 0.18, sinkY: 0.25, tintMode: 'weathered' });
    add('wastes', 'pedracinza', 'dungeon:rubble_large', x - 10.0, z - 5.5, { rotY: 0.7, scale: 1.5, tintHex: '#685d57' });
    add('wastes', 'pedracinza', 'dungeon:rubble_large', x + 8.0, z - 9.0, { rotY: 1.8, scale: 1.45, tintHex: '#685d57' });
    add('wastes', 'pedracinza', 'halloween:tree_dead_large', x - 15.0, z - 24.0, { rotY: 0.4 });
    add('wastes', 'pedracinza', 'halloween:tree_dead_large_decorated', x + 22.0, z + 25.0, { rotY: -0.9 });
    add('wastes', 'pedracinza', 'halloween:post_lantern', x - 7.5, z + 7.5, { rotY: 0.2 });
    add('wastes', 'pedracinza', 'halloween:post_lantern', x + 7.5, z - 7.5, { rotY: -0.2 });
  }

  // 5D. Cemitério dos Esquecidos (120, 670) — cemitério gótico completo 3D real
  {
    const x = 120, z = 670;
    paintDisc(x, z, 30, 6, 0.78);
    paintDisc(x, z, 14, 2, 0.62);
    add('wastes', 'cemetery', 'vinish:v_stone_church', x, z - 21.5, { rotY: 0, sinkY: 0.25, tintMode: 'weathered', name: 'Igreja dos Esquecidos' });
    buildGothicCemetery('wastes', 'cemetery', x, z + 2.0, 19, 17, {
      gateName: 'Portão do Cemitério dos Esquecidos',
      cryptName: 'Cripta dos Esquecidos'
    });
    add('wastes', 'cemetery', 'halloween:crypt', x - 13.5, z - 9.5, { rotY: 0.45, scale: 1.65, name: 'Mausoléu Oeste' });
  }

  // 5E. Vila Fantasma do Sul (15, 790)
  {
    const x = 15, z = 790;
    paintDisc(x, z, 22, 6, 0.8);
    add('wastes', 'ghost', 'medieval:building_destroyed', x - 11.0, z - 8.5, { rotY: 0.4, scale: 1.2, tintHex: '#786b64' });
    add('wastes', 'ghost', 'vinish:v_thatched_cottage', x + 11.5, z - 9.0, { rotY: -0.8, rotZ: 0.07, sinkY: 0.35, tintMode: 'weathered', name: 'Casa Fantasma' });
    add('wastes', 'ghost', 'vinish:v_granary', x - 10.5, z + 10.5, { rotY: 1.5, sinkY: 0.35, tintMode: 'weathered' });
    add('wastes', 'ghost', 'shuriken:s_storybook_cottage', x + 12.5, z + 10.5, { rotY: -2.1, sinkY: 0.35, tintMode: 'weathered' });
    add('wastes', 'ghost', 'medieval:well', x, z + 1.0, { rotY: 0.3, tintMode: 'weathered' });
    add('wastes', 'ghost', 'dungeon:wall_broken', x + 10.0, z + 1.5, { rotY: -0.6, scale: 1.4, tintHex: '#6c625c' });
    add('wastes', 'ghost', 'halloween:tree_dead_large', x - 17.5, z + 1.5, { rotY: 0.5 });
    add('wastes', 'ghost', 'dungeon:rubble_large', x + 2.5, z - 8.0, { rotY: 0.7, scale: 1.3 });
  }

  // 5F. Castelo e Criptas de Morvath (-260, 890) — fortaleza colossal + ala de catacumbas modular completa
  {
    const x = -260, z = 890;
    sculptPlateau(x, z, 34, 52, 1.4);
    paintDisc(x, z, 46, 6, 0.84);
    paintDisc(x, z, 28, 2, 0.78);
    buildFortressWalls('wastes', 'morvath', x, z, 26, 24, {
      gateSide: 'south',
      gateName: 'Portão Sombrio de Morvath',
      tintMode: 'weathered',
      ruined: true
    });
    // Catedral sombria central + colunata do pátio do chefe
    add('wastes', 'morvath', 'vinish:v_stone_church', x, z - 16.0, { rotY: 0, tintMode: 'corrupted', name: 'Catedral Sombria de Morvath' });
    add('wastes', 'morvath', 'dungeon:stairs_wide', x, z + 4.0, { rotY: 0, scale: 1.55, collision: false, tintHex: '#75686a' });
    add('wastes', 'morvath', 'dungeon:pillar_decorated', x - 10.5, z - 2.0, { rotY: 0, scale: 1.75, tintHex: '#736665' });
    add('wastes', 'morvath', 'dungeon:pillar_decorated', x + 10.5, z - 2.0, { rotY: 0, scale: 1.75, tintHex: '#736665' });
    add('wastes', 'morvath', 'dungeon:pillar_decorated', x - 10.5, z + 10.0, { rotY: 0, scale: 1.65, tintHex: '#736665' });
    add('wastes', 'morvath', 'dungeon:pillar_decorated', x + 10.5, z + 10.0, { rotY: 0, scale: 1.65, tintHex: '#736665' });
    add('wastes', 'morvath', 'dungeon:rubble_large', x - 15.5, z + 9.0, { rotY: 0.7, scale: 1.5, tintHex: '#6b5e5b' });
    add('wastes', 'morvath', 'dungeon:rubble_large', x + 15.5, z + 9.5, { rotY: 1.8, scale: 1.45, tintHex: '#6b5e5b' });
    // Ala Leste de Masmorras & Criptas de Morvath (complexo modular completo adjacente)
    buildDungeonComplex('wastes', 'morvathcrypt', x + 46.0, z - 4.0, {
      theme: 'crypt',
      scale: 1.4,
      tintHex: '#6f6163',
      entranceName: 'Portal das Criptas de Morvath'
    });
  }

  // 5G. NOVA MASMORRA SE: Fosso das Catacumbas de Cinza (175, 920) — ossuário modular em cratera
  {
    const x = 175, z = 920;
    sculptMound(x, z, 28, -1.6);
    paintDisc(x, z, 36, 6, 0.88);
    paintDisc(x, z, 22, 2, 0.78);
    buildDungeonComplex('wastes', 'ashcat', x, z, {
      theme: 'crypt',
      scale: 1.5,
      tintHex: '#6f6664',
      entranceName: 'Portal das Catacumbas de Cinza'
    });
    add('wastes', 'ashcat', 'halloween:arch_gate', x, z + 22.0, { rotY: 0, scale: 1.75 });
    add('wastes', 'ashcat', 'halloween:ribcage', x - 13.0, z + 18.0, { rotY: 0.5, scale: 1.6 });
    add('wastes', 'ashcat', 'halloween:ribcage', x + 13.0, z + 18.0, { rotY: -0.6, scale: 1.6 });
    add('wastes', 'ashcat', 'halloween:crypt', x - 21.0, z + 12.0, { rotY: 0.5, scale: 1.6 });
    add('wastes', 'ashcat', 'halloween:tree_dead_large_decorated', x + 21.0, z + 13.0, { rotY: -0.7 });
  }

  // Descobertas de estrada nas Terras Devastadas
  add('wastes', 'roadscene', 'shuriken:s_merchant_wagon', -196, 646, { rotY: 0.6, rotZ: 0.22, sinkY: 0.26, tintMode: 'weathered', name: 'Comboio de Guerra Destruído' });
  add('wastes', 'roadscene', 'shuriken:s_hay_cart', -182, 658, { rotY: -0.8, rotZ: -0.18, sinkY: 0.22, tintMode: 'weathered' });
  add('wastes', 'roadscene', 'dungeon:barrier', -192, 656, { rotY: 0.4, scale: 1.25 });
  add('wastes', 'roadscene', 'dungeon:rubble_large', -186, 644, { rotY: 1.1, scale: 1.3, tintHex: '#685d57' });
  add('wastes', 'roadscene', 'shuriken:s_banner_pole', -198, 654, { rotY: 0.2, rotZ: 0.14, tintMode: 'weathered' });

  add('wastes', 'roadscene', 'medieval:building_destroyed', -305, 306, { rotY: 0.45, scale: 1.2, tintHex: '#786b64', name: 'Posto Fronteiriço Arruinado' });
  add('wastes', 'roadscene', 'dungeon:wall_cracked', -288, 316, { rotY: -0.4, scale: 1.35, tintHex: '#6f645e' });
  add('wastes', 'roadscene', 'shuriken:s_milestone', -290, 304, { rotY: 0.2, tintMode: 'weathered' });

  // Cemitério de Guerra (-245, 755) & Caravana Massacrada (-80, 610)
  add('wastes', 'roadscene', 'halloween:grave_A', -248, 752, { rotY: 0.2, name: 'Cemitério de Guerra' });
  add('wastes', 'roadscene', 'halloween:gravemarker_A', -242, 754, { rotY: -0.15 });
  add('wastes', 'roadscene', 'halloween:gravestone', -246, 759, { rotY: 0.1 });
  add('wastes', 'roadscene', 'dungeon:sword_shield_broken', -240, 758, { rotY: 0.8, scale: 1.4 });
  add('wastes', 'roadscene', 'halloween:tree_dead_medium', -253, 756, { rotY: 0.5 });
  add('wastes', 'roadscene', 'shuriken:s_merchant_wagon', -80, 610, { rotY: 1.2, rotZ: 0.24, sinkY: 0.25, tintMode: 'weathered', name: 'Caravana Massacrada' });
  add('wastes', 'roadscene', 'dungeon:crates_stacked', -74, 614, { rotY: 0.5, scale: 1.1 });

  // =========================================================================
  // 6. SANTUÁRIO PROIBIDO — PEREGRINOS, CIDADELA, TEMPLO & LABIRINTO ENDGAME
  // =========================================================================

  // 6A. Obelisco da Fronteira Profana (-395, -395)
  {
    const x = -395, z = -395;
    paintDisc(x, z, 18, 2, 0.74);
    add('sanctuary', 'obelisk', 'dungeon:wall_arched', x - 8.5, z - 6.0, { rotY: 0.78, scale: 1.55, tintHex: '#88729e', name: 'Arco da Fronteira Profana' });
    add('sanctuary', 'obelisk', 'dungeon:wall_arched', x + 8.5, z + 6.0, { rotY: 0.78, scale: 1.55, tintHex: '#88729e' });
    add('sanctuary', 'obelisk', 'dungeon:pillar_decorated', x - 7.5, z + 7.5, { rotY: 0.4, scale: 1.5, tintHex: '#846e99' });
    add('sanctuary', 'obelisk', 'dungeon:pillar_decorated', x + 7.5, z - 7.5, { rotY: -0.4, scale: 1.5, tintHex: '#846e99' });
    add('sanctuary', 'obelisk', 'halloween:post_skull', x + 11.0, z + 11.0, { rotY: 0.4 });
    add('sanctuary', 'obelisk', 'dungeon:rubble_large', x - 4.0, z + 9.5, { rotY: 1.2, scale: 1.25, tintHex: '#7d6991' });
  }

  // 6A2. NOVO MOSTEIRO PROFANO: Mosteiro Profano do Abismo (-310, -760) — ponte Montanhas <-> Santuário
  {
    const x = -310, z = -760;
    sculptPlateau(x, z, 22, 36, 1.25);
    paintDisc(x, z, 30, 2, 0.8);
    paintRect(x, z, 14, 16, 3, 0.72);
    add('sanctuary', 'abyssmon', 'vinish:v_stone_church', x, z - 15.0, { rotY: 0, tintMode: 'corrupted', name: 'Mosteiro Profano do Abismo' });
    add('sanctuary', 'abyssmon', 'shuriken:s_village_chapel', x - 16.5, z - 2.0, { rotY: Math.PI / 2, tintMode: 'corrupted' });
    add('sanctuary', 'abyssmon', 'shuriken:s_wall_tower', x + 17.5, z - 12.0, { rotY: -0.3, tintMode: 'corrupted' });
    add('sanctuary', 'abyssmon', 'vinish:v_granary', x + 16.5, z + 6.0, { rotY: -1.4, tintMode: 'corrupted' });
    add('sanctuary', 'abyssmon', 'halloween:arch_gate', x, z + 17.0, { rotY: 0, scale: 1.65, name: 'Portão do Abismo' });
    add('sanctuary', 'abyssmon', 'halloween:fence', x - 6.5, z + 17.0, { rotY: 0 });
    add('sanctuary', 'abyssmon', 'halloween:fence', x + 6.5, z + 17.0, { rotY: 0 });
    add('sanctuary', 'abyssmon', 'halloween:crypt', x - 18.0, z + 11.0, { rotY: 0.4, scale: 1.55 });
    add('sanctuary', 'abyssmon', 'halloween:shrine_candles', x, z - 1.5, { rotY: 0, scale: 1.55 });
    add('sanctuary', 'abyssmon', 'halloween:tree_dead_large_decorated', x + 21.0, z + 14.0, { rotY: -0.5 });
  }

  // 6B. Cidade dos Peregrinos (-560, -560) — enclave antigo corrompido expandido
  {
    const x = -560, z = -560;
    paintDisc(x, z, 32, 2, 0.76);
    paintDisc(x, z, 18, 3, 0.68);
    add('sanctuary', 'pilgrims', 'shuriken:s_village_chapel', x - 15.0, z - 12.5, { rotY: 0.5, tintMode: 'corrupted', name: 'Capela dos Peregrinos' });
    add('sanctuary', 'pilgrims', 'shuriken:s_wall_tower', x + 16.5, z - 11.5, { rotY: -0.4, tintMode: 'corrupted', name: 'Torre dos Vigias Antigos' });
    add('sanctuary', 'pilgrims', 'vinish:v_thatched_cottage', x - 16.5, z + 13.5, { rotY: 1.35, sinkY: 0.25, tintMode: 'corrupted', name: 'Abrigo dos Peregrinos' });
    add('sanctuary', 'pilgrims', 'vinish:v_granary', x + 15.0, z + 14.0, { rotY: -2.1, sinkY: 0.25, tintMode: 'corrupted' });
    add('sanctuary', 'pilgrims', 'vinish:v_half_timbered_house', x - 24.5, z - 1.0, { rotY: 1.45, sinkY: 0.25, tintMode: 'corrupted' });
    add('sanctuary', 'pilgrims', 'shuriken:s_half_timbered_townhouse', x + 24.5, z + 1.0, { rotY: -1.45, sinkY: 0.25, tintMode: 'corrupted' });
    add('sanctuary', 'pilgrims', 'dungeon:wall_arched', x + 5.5, z - 18.5, { rotY: 0.1, scale: 1.6, tintHex: '#8974a0' });
    add('sanctuary', 'pilgrims', 'dungeon:wall_broken', x - 5.5, z + 18.5, { rotY: -0.2, scale: 1.5, tintHex: '#826e98' });
    add('sanctuary', 'pilgrims', 'dungeon:floor_tile_large', x, z, { rotY: 0.78, scale: 2.6, collision: false, tintHex: '#7e6a94' });
    add('sanctuary', 'pilgrims', 'halloween:post_lantern', x - 8.5, z - 8.5, { rotY: 0.3 });
    add('sanctuary', 'pilgrims', 'halloween:post_lantern', x + 8.5, z + 8.5, { rotY: -0.3 });
    add('sanctuary', 'pilgrims', 'dungeon:rubble_large', x - 7.0, z + 9.5, { rotY: 0.9, scale: 1.3, tintHex: '#7b688f' });
    add('sanctuary', 'pilgrims', 'shuriken:s_merchant_wagon', x + 9.5, z + 4.0, { rotY: 0.9, rotZ: 0.14, sinkY: 0.2, tintMode: 'corrupted' });
  }

  // 6C. Corredor dos Pilares Antigos (-650, -650)
  {
    const x = -650, z = -650;
    paintDisc(x, z, 22, 3, 0.75);
    const diag = Math.SQRT1_2;
    for (let i = -2; i <= 2; i++) {
      const along = i * 8.5;
      const cx = x + along * diag;
      const cz = z + along * diag;
      add('sanctuary', 'corridor', 'dungeon:pillar_decorated', cx - 7.5 * diag, cz + 7.5 * diag, {
        rotY: Math.PI / 4,
        scale: 1.8,
        tintHex: '#87729e',
        name: 'Coluna do Corredor Proibido'
      });
      add('sanctuary', 'corridor', 'dungeon:pillar_decorated', cx + 7.5 * diag, cz - 7.5 * diag, {
        rotY: Math.PI / 4,
        scale: 1.8,
        tintHex: '#87729e',
        name: 'Coluna do Corredor Proibido'
      });
    }
    add('sanctuary', 'corridor', 'dungeon:wall_arched', x, z, { rotY: -Math.PI / 4, scale: 1.95, collision: false, tintHex: '#846f9c' });
    add('sanctuary', 'corridor', 'dungeon:floor_tile_large', x, z, { rotY: Math.PI / 4, scale: 2.6, collision: false, tintHex: '#7b6891' });
  }

  // 6D. Anfiteatro Ritualístico (-740, -740)
  {
    const x = -740, z = -740;
    paintDisc(x, z, 30, 2, 0.8);
    paintDisc(x, z, 20, 3, 0.68);
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      add('sanctuary', 'arena', i % 3 === 0 ? 'dungeon:wall_arched' : 'dungeon:column', x + Math.cos(ang) * 19.0, z + Math.sin(ang) * 19.0, {
        rotY: ang + Math.PI / 2,
        scale: i % 3 === 0 ? 1.7 : 1.85,
        tintHex: '#8772a0',
        name: 'Colunata do Anfiteatro'
      });
    }
    add('sanctuary', 'arena', 'dungeon:floor_tile_large', x, z, { rotY: 0, scale: 3.1, collision: false, tintHex: '#7b6892' });
    add('sanctuary', 'arena', 'dungeon:stairs_wide', x + 13.5, z + 13.5, { rotY: Math.PI / 4, scale: 1.5, collision: false, tintHex: '#85709c' });
    add('sanctuary', 'arena', 'dungeon:table_long_tablecloth', x - 5.5, z - 5.5, { rotY: 0.78, scale: 1.3, tintHex: '#8a76a0' });
    add('sanctuary', 'arena', 'halloween:shrine_candles', x - 11.5, z - 11.5, { rotY: 0.78, scale: 1.5 });
    add('sanctuary', 'arena', 'dungeon:candle_triple', x - 5.0, z - 5.0, { rotY: 0.4, scale: 1.4, collision: false });
  }

  // 6D2. NOVA ACRÓPOLE NORTE: Cidadela dos Antigos (-520, -880) — templo-fortaleza monumental
  {
    const x = -520, z = -880;
    sculptPlateau(x, z, 28, 46, 1.5);
    paintDisc(x, z, 40, 2, 0.84);
    paintDisc(x, z, 24, 3, 0.76);
    buildFortressWalls('sanctuary', 'citadel', x, z, 24, 22, {
      gateSide: 'south',
      gateName: 'Portão da Cidadela dos Antigos',
      tintMode: 'corrupted'
    });
    add('sanctuary', 'citadel', 'vinish:v_stone_church', x, z - 15.0, { rotY: 0, tintMode: 'corrupted', name: 'Basílica dos Antigos' });
    add('sanctuary', 'citadel', 'dungeon:floor_foundation_allsides', x, z + 1.0, { rotY: 0, scale: 2.6, collision: false, tintHex: '#7e6a96' });
    add('sanctuary', 'citadel', 'dungeon:stairs_wide', x, z + 10.0, { rotY: 0, scale: 1.6, collision: false, tintHex: '#8872a0' });
    add('sanctuary', 'citadel', 'halloween:crypt', x - 14.5, z - 7.0, { rotY: 0.5, scale: 1.65 });
    add('sanctuary', 'citadel', 'halloween:crypt', x + 14.5, z - 7.0, { rotY: -0.5, scale: 1.65 });
    for (const px of [-9.0, 9.0]) {
      for (const pz of [-2.0, 8.0]) {
        add('sanctuary', 'citadel', 'dungeon:pillar_decorated', x + px, z + pz, { scale: 1.85, tintHex: '#8872a0' });
      }
    }
    add('sanctuary', 'citadel', 'halloween:shrine_candles', x, z + 1.0, { rotY: 0, scale: 1.6 });
    add('sanctuary', 'citadel', 'dungeon:chest_gold', x, z - 5.5, { rotY: 0, scale: 1.2 });
  }

  // 6E. Templo Monumental e Catacumbas (-880, -890) — santuário final + ala completa de catacumbas
  {
    const x = -880, z = -890;
    sculptPlateau(x, z, 34, 52, 1.55);
    paintDisc(x, z, 46, 2, 0.86);
    paintDisc(x, z, 28, 3, 0.78);
    buildFortressWalls('sanctuary', 'temple', x, z, 25, 22, {
      gateSide: 'south',
      gateName: 'Pórtico do Santuário Proibido',
      tintMode: 'corrupted'
    });
    add('sanctuary', 'temple', 'vinish:v_stone_church', x, z - 16.0, { rotY: 0, tintMode: 'corrupted', name: 'Templo Monumental Proibido' });
    add('sanctuary', 'temple', 'dungeon:stairs_wide', x, z + 7.5, { rotY: 0, scale: 1.65, collision: false, tintHex: '#8872a0' });
    add('sanctuary', 'temple', 'dungeon:wall_doorway', x, z - 5.5, { rotY: 0, scale: 1.9, tintHex: '#7d6696', name: 'Entrada das Catacumbas Proibidas' });
    add('sanctuary', 'temple', 'dungeon:floor_tile_large', x, z + 1.5, { rotY: 0, scale: 3.1, collision: false, tintHex: '#7a6591' });
    for (const i of [-2, -1, 1, 2]) {
      add('sanctuary', 'temple', 'dungeon:pillar_decorated', x + i * 8.2, z - 1.5, { rotY: 0, scale: 1.95, tintHex: '#8872a0' });
    }
    add('sanctuary', 'temple', 'dungeon:wall_arched', x - 16.0, z + 5.0, { rotY: Math.PI / 2, scale: 1.75, tintHex: '#846e9c' });
    add('sanctuary', 'temple', 'dungeon:wall_arched', x + 16.0, z + 5.0, { rotY: Math.PI / 2, scale: 1.75, tintHex: '#846e9c' });
    // Complexo modular de catacumbas a oeste do Templo Monumental
    buildDungeonComplex('sanctuary', 'templecat', x - 44.0, z - 4.0, {
      theme: 'sanctuary',
      scale: 1.45,
      tintHex: '#826b9c',
      entranceName: 'Catacumbas Interiores do Santuário'
    });
  }

  // 6E2. NOVA MASMORRA ENDGAME: Labirinto das Sombras Proibidas (-990, -510)
  {
    const x = -990, z = -510;
    sculptPlateau(x, z, 26, 42, 0.9);
    paintDisc(x, z, 38, 2, 0.86);
    paintDisc(x, z, 22, 3, 0.72);
    buildDungeonComplex('sanctuary', 'shadowlab', x, z, {
      theme: 'sanctuary',
      scale: 1.55,
      tintHex: '#7d6796',
      entranceName: 'Portal do Labirinto das Sombras'
    });
    add('sanctuary', 'shadowlab', 'halloween:arch_gate', x, z + 22.5, { rotY: 0, scale: 1.8 });
    add('sanctuary', 'shadowlab', 'halloween:crypt', x - 21.0, z + 13.0, { rotY: 0.45, scale: 1.65 });
    add('sanctuary', 'shadowlab', 'halloween:crypt', x + 21.0, z + 13.0, { rotY: -0.45, scale: 1.65 });
    add('sanctuary', 'shadowlab', 'halloween:post_skull', x - 9.0, z + 21.0, { rotY: 0.2 });
    add('sanctuary', 'shadowlab', 'halloween:post_skull', x + 9.0, z + 21.0, { rotY: -0.2 });
    add('sanctuary', 'shadowlab', 'halloween:tree_dead_large_decorated', x - 24.0, z - 10.0, { rotY: 0.6 });
    add('sanctuary', 'shadowlab', 'halloween:tree_dead_large_decorated', x + 24.0, z - 10.0, { rotY: -0.6 });
  }

  // 6F. Cripta do Altar Esquecido (-920, -640)
  {
    const x = -920, z = -640;
    paintDisc(x, z, 22, 2, 0.8);
    add('sanctuary', 'altar', 'dungeon:wall_doorway', x, z - 9.0, { rotY: 0, scale: 1.65, tintHex: '#806a99', name: 'Cripta do Altar Esquecido' });
    add('sanctuary', 'altar', 'dungeon:wall_arched', x - 9.5, z - 4.0, { rotY: 0.7, scale: 1.5, tintHex: '#856f9e' });
    add('sanctuary', 'altar', 'dungeon:wall_arched', x + 9.5, z - 4.0, { rotY: -0.7, scale: 1.5, tintHex: '#856f9e' });
    add('sanctuary', 'altar', 'dungeon:column', x - 9.5, z + 7.0, { rotY: 0, scale: 1.6, tintHex: '#856f9e' });
    add('sanctuary', 'altar', 'dungeon:column', x + 9.5, z + 7.0, { rotY: 0, scale: 1.6, tintHex: '#856f9e' });
    add('sanctuary', 'altar', 'dungeon:floor_tile_large', x, z + 1.0, { rotY: 0, scale: 2.3, collision: false, tintHex: '#7a6591' });
    add('sanctuary', 'altar', 'halloween:coffin_decorated', x - 5.0, z + 2.0, { rotY: 0.3, scale: 1.25 });
    add('sanctuary', 'altar', 'dungeon:rubble_large', x + 6.5, z + 9.5, { rotY: 1.4, scale: 1.35, tintHex: '#7c6891' });
    add('sanctuary', 'altar', 'dungeon:chest_gold', x, z - 3.5, { rotY: 0, scale: 1.15 });
  }

  // Descobertas da Estrada Cerimonial do Santuário
  add('sanctuary', 'roadscene', 'dungeon:pillar_decorated', -263, -248, { rotY: 0.78, scale: 1.55, tintHex: '#846f9c', name: 'Pilar dos Peregrinos' });
  add('sanctuary', 'roadscene', 'dungeon:pillar_decorated', -247, -264, { rotY: 0.78, scale: 1.55, tintHex: '#846f9c' });
  add('sanctuary', 'roadscene', 'dungeon:rubble_large', -252, -250, { rotY: 0.5, scale: 1.3, tintHex: '#7a6691' });
  add('sanctuary', 'roadscene', 'halloween:arch', -475, -475, { rotY: Math.PI / 4, scale: 1.7, name: 'Arco dos Esquecidos' });
  add('sanctuary', 'roadscene', 'halloween:shrine_candles', -655, -490, { rotY: 0.3, scale: 1.55, name: 'Altar dos Sacrifícios' });
  add('sanctuary', 'roadscene', 'halloween:post_skull', -651, -486, { rotY: 0.5 });
  add('sanctuary', 'roadscene', 'halloween:plaque_candles', -810, -580, { rotY: -0.4, scale: 1.55, name: 'Santuário das Velas Eternas' });
  add('sanctuary', 'roadscene', 'halloween:lantern_standing', -806, -577, { rotY: 0 });
}
