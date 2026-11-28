/**
 * Construção Artesanal das Regiões 1 e 2:
 * - VALE DE ELDORIA (preservando 100% a vila original [-37..32, -24..48]):
 *   Cidades/vilas rurais (Vila de Ribeiraverde, Fazendas do Sul), Abadia de São Valério,
 *   Cripta Subterrânea das Colinas (masmorra modular), Posto da Encruzilhada Oeste,
 *   Torre Norte, Moinho Leste, Pousada da Estrada Sul, Capela Arruinada com cemitério 3D,
 *   e descobertas de estrada.
 * - FLORESTA DOS SUSSURROS:
 *   Vilarejo dos Lenhadores (Madeiravale expandida), Bastilha Verde de Silvaguarda,
 *   Catacumbas das Raízes Antigas (masmorra florestal completa), Cachoeira da Clareira Oculta,
 *   Santuário da Clareira Antiga, Círculo de Pedras, Vila dos Caçadores do Oeste,
 *   Cabana da Clareira Sombria e acampamentos/altares de trilha.
 */

export function buildEldoriaAndForestRegions(ctx) {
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
  // 1. VALE DE ELDORIA — ZONA RURAL, VILAS, ABADIA, CRIPTA & DESCOBERTAS
  //    (Núcleo aprovado de Eldoria [-37..32, -24..48] 100% intocado)
  // =========================================================================

  // 1A. Carroça Emboscada da Estrada Sul (-16, 90) — junto ao mercador ferido Bram (-11.5, 86)
  {
    const x = -16, z = 90;
    paintDisc(x, z, 11, 1, 0.58);
    add('eldoria', 'cart', 'shuriken:s_merchant_wagon', x - 3.2, z + 1.4, { rotY: 0.78, rotZ: 0.22, sinkY: 0.26, tintMode: 'weathered', name: 'Carruagem Emboscada' });
    add('eldoria', 'cart', 'shuriken:s_grain_sack', x + 2.6, z - 1.2, { rotY: 0.6, tintMode: 'weathered' });
    add('eldoria', 'cart', 'shuriken:s_firewood', x - 5.2, z - 2.6, { rotY: 1.2, tintMode: 'weathered' });
    add('eldoria', 'cart', 'shuriken:s_lantern_post', x + 5.2, z + 2.8, { rotY: -0.4, tintMode: 'weathered' });
    add('eldoria', 'cart', 'dungeon:crates_stacked', x + 1.2, z + 3.6, { rotY: 0.5, scale: 1.1 });
    add('eldoria', 'cart', 'dungeon:barrel_large', x - 4.2, z + 4.0, { rotX: 0.45, rotY: 0.9, rotZ: 0.28, scale: 1.05 });
    add('eldoria', 'cart', 'dungeon:barrel_small_stack', x + 3.4, z + 1.8, { rotY: 1.4 });
  }

  // 1B. Acampamento dos Salteadores da Estrada Sul (-34, 116)
  {
    const x = -34, z = 116;
    paintDisc(x, z, 15, 1, 0.65);
    add('eldoria', 'bandits', 'shuriken:s_knights_tent_camp', x - 7.5, z - 5.5, { rotY: 0.72, tintMode: 'weathered', name: 'Tenda dos Salteadores' });
    add('eldoria', 'bandits', 'medieval:tent', x + 8.0, z - 4.5, { rotY: -0.9, tintMode: 'weathered', scale: 1.05 });
    add('eldoria', 'bandits', 'shuriken:s_weapon_rack', x + 5.5, z + 4.5, { rotY: -0.5, tintMode: 'weathered' });
    add('eldoria', 'bandits', 'shuriken:s_firewood', x - 2.5, z + 5.8, { rotY: 0.4, tintMode: 'weathered' });
    add('eldoria', 'bandits', 'dungeon:barrier', x - 8.5, z + 4.2, { rotY: 0.9, scale: 1.15 });
    add('eldoria', 'bandits', 'dungeon:crates_stacked', x + 7.2, z + 2.4, { rotY: 0.3, scale: 1.1 });
    add('eldoria', 'bandits', 'dungeon:chest', x - 5.2, z - 7.2, { rotY: 0.6, scale: 1.1 });
    add('eldoria', 'bandits', 'shuriken:s_hay_cart', x - 11.0, z - 0.5, { rotY: 1.45, tintMode: 'weathered' });
  }

  // 1B2. Pousada da Estrada Sul (-72, 165) — abrigo de viajantes entre Eldoria e as Fazendas
  {
    const x = -72, z = 165;
    paintDisc(x, z, 18, 1, 0.65);
    paintDisc(x, z, 10, 3, 0.55);
    add('eldoria', 'southinn', 'shuriken:s_half_timbered_tavern', x - 10.5, z - 6.0, { rotY: 0.75, name: 'Pousada do Carvalho Caído' });
    add('eldoria', 'southinn', 'vinish:v_stable', x + 11.0, z - 5.5, { rotY: -0.95, name: 'Estábulo dos Viajantes' });
    add('eldoria', 'southinn', 'shuriken:s_merchant_wagon', x + 9.5, z + 7.5, { rotY: 0.4 });
    add('eldoria', 'southinn', 'medieval:well', x - 2.5, z + 6.5, { rotY: 0.3 });
    add('eldoria', 'southinn', 'shuriken:s_feast_table', x - 5.5, z + 2.5, { rotY: 0.75 });
    add('eldoria', 'southinn', 'shuriken:s_lantern_post', x + 2.0, z - 6.0, { rotY: 0.3 });
    add('eldoria', 'southinn', 'shuriken:s_signpost', x + 5.5, z + 2.5, { rotY: -0.5 });
    add('eldoria', 'southinn', 'medieval:fence_wood', x - 12.0, z + 8.0, { rotY: 0.25 });
  }

  // 1C. Fazendas do Sul e Moinho de Eldoria (-115, 215) — povoado agrícola próspero
  {
    const x = -115, z = 215;
    paintDisc(x, z, 28, 1, 0.68);
    paintDisc(x, z, 13, 3, 0.58);
    add('eldoria', 'farms', 'vinish:v_post_windmill', x - 18, z - 14, { rotY: 0.48, name: 'Moinho de Vento do Sul' });
    add('eldoria', 'farms', 'shuriken:s_stone_windmill', x + 21, z - 15, { rotY: -0.75, name: 'Moinho de Pedra da Colina' });
    add('eldoria', 'farms', 'vinish:v_tithe_barn', x + 16, z + 10, { rotY: -1.15, name: 'Grande Celeiro do Vale' });
    add('eldoria', 'farms', 'vinish:v_granary', x - 19, z + 9, { rotY: 1.25 });
    add('eldoria', 'farms', 'vinish:v_thatched_cottage', x - 10, z + 20, { rotY: 2.95, name: 'Casa do Moleiro' });
    add('eldoria', 'farms', 'shuriken:s_storybook_cottage', x + 6, z - 19, { rotY: 0.15, name: 'Casa da Fazenda Sul' });
    add('eldoria', 'farms', 'vinish:v_half_timbered_house', x - 24, z - 3, { rotY: 1.45, name: 'Casa do Feitor' });
    add('eldoria', 'farms', 'vinish:v_dovecote', x + 24, z - 2, { rotY: -1.2 });
    add('eldoria', 'farms', 'vinish:v_stable', x + 10, z + 23, { rotY: 3.0 });
    add('eldoria', 'farms', 'medieval:well', x - 1.5, z + 1.5, { rotY: 0.4, name: 'Poço da Fazenda' });
    add('eldoria', 'farms', 'shuriken:s_produce_stall', x - 7.5, z - 5.5, { rotY: 0.6 });
    add('eldoria', 'farms', 'shuriken:s_hay_cart', x + 6.5, z - 2.5, { rotY: 0.85 });
    add('eldoria', 'farms', 'shuriken:s_hay_bales', x + 16, z - 4.0, { rotY: 0.3 });
    add('eldoria', 'farms', 'shuriken:s_grain_sack', x - 9.5, z - 4.5, { rotY: 0.6 });
    add('eldoria', 'farms', 'shuriken:s_lantern_post', x + 6.5, z + 6.0, { rotY: -0.4 });
    add('eldoria', 'farms', 'shuriken:s_lantern_post', x - 8.5, z + 6.0, { rotY: 0.4 });
    add('eldoria', 'farms', 'shuriken:s_signpost', x + 2.5, z - 11.5, { rotY: 0.2 });
    add('eldoria', 'farms', 'medieval:wheelbarrow', x - 5.5, z + 9.5, { rotY: 1.1 });
    add('eldoria', 'farms', 'medieval:fence_wood', x - 22, z + 18, { rotY: 0.1 });
    add('eldoria', 'farms', 'medieval:fence_wood_gate', x - 15, z + 25, { rotY: 0.1 });
    add('eldoria', 'farms', 'medieval:fence_wood', x + 15, z + 19, { rotY: -0.2 });
  }

  // 1D. Moinho do Riacho Leste (96, -55) — composição rural na margem leste do rio
  {
    const x = 96, z = -55;
    paintDisc(x, z, 16, 1, 0.6);
    add('eldoria', 'eastmill', 'vinish:v_water_mill', x - 9.5, z + 1.5, { rotY: 1.65, name: 'Moinho do Riacho Leste' });
    add('eldoria', 'eastmill', 'vinish:v_thatched_cottage', x + 8.5, z - 6.5, { rotY: -0.95 });
    add('eldoria', 'eastmill', 'vinish:v_granary', x + 9.5, z + 7.5, { rotY: -2.1 });
    add('eldoria', 'eastmill', 'shuriken:s_hay_cart', x + 1.5, z + 3.0, { rotY: 0.5 });
    add('eldoria', 'eastmill', 'shuriken:s_firewood', x + 4.5, z - 10.5, { rotY: 0.8 });
    add('eldoria', 'eastmill', 'shuriken:s_grain_sack', x - 2.5, z - 5.0, { rotY: 0.2 });
    add('eldoria', 'eastmill', 'shuriken:s_lantern_post', x + 1.0, z - 2.0, { rotY: 0.4 });
    add('eldoria', 'eastmill', 'medieval:fence_stone', x + 14.5, z + 0.5, { rotY: 1.55 });
  }

  // 1D2. NOVA CIDADE MERCANTIL: Vila de Ribeiraverde (195, -95) — próspera vila murada a leste do rio
  {
    const x = 195, z = -95;
    sculptPlateau(x, z, 28, 44, 0.35);
    paintDisc(x, z, 34, 1, 0.65);
    paintRect(x, z, 22, 6, 3, 0.78);
    paintRect(x, z, 6, 20, 3, 0.78);
    paintDisc(x, z, 13, 3, 0.86);

    // Praça central com fonte, barracas de mercado e postes de lanterna
    add('eldoria', 'ribeira', 'shuriken:s_fountain', x, z, { rotY: 0, name: 'Fonte de Ribeiraverde' });
    add('eldoria', 'ribeira', 'shuriken:s_cloth_stall', x - 9.5, z - 6.5, { rotY: 0.55 });
    add('eldoria', 'ribeira', 'shuriken:s_produce_stall', x + 9.5, z - 6.5, { rotY: -0.55 });
    add('eldoria', 'ribeira', 'shuriken:s_fish_stall', x + 9.5, z + 6.5, { rotY: -2.4 });
    add('eldoria', 'ribeira', 'vinish:v_market_cross', x - 9.0, z + 7.0, { rotY: 0.3 });

    // Quarteirão residencial, estalagem, ferraria, capela e estábulos
    add('eldoria', 'ribeira', 'vinish:v_village_inn', x - 20.0, z - 16.5, { rotY: 0.45, name: 'Estalagem da Ponte Leste' });
    add('eldoria', 'ribeira', 'shuriken:s_half_timbered_townhouse', x + 19.5, z - 16.0, { rotY: -0.45, name: 'Casa do Comerciante' });
    add('eldoria', 'ribeira', 'shuriken:s_village_chapel', x + 22.0, z + 14.5, { rotY: -2.55, name: 'Capela de Ribeiraverde' });
    add('eldoria', 'ribeira', 'vinish:v_smithy', x - 21.0, z + 15.5, { rotY: 2.3, name: 'Forja de Ribeiraverde' });
    add('eldoria', 'ribeira', 'vinish:v_half_timbered_house', x - 1.0, z - 24.5, { rotY: 0.05 });
    add('eldoria', 'ribeira', 'shuriken:s_storybook_cottage', x + 16.5, z - 25.0, { rotY: -0.25 });
    add('eldoria', 'ribeira', 'vinish:v_thatched_cottage', x - 16.5, z + 26.0, { rotY: 3.0 });
    add('eldoria', 'ribeira', 'vinish:v_granary', x + 11.0, z + 26.5, { rotY: 3.1 });
    add('eldoria', 'ribeira', 'shuriken:s_horse_stable', x - 28.0, z + 2.0, { rotY: 1.55 });

    // Entrada oeste (vindo da ponte) com portão de pedra e guaritas
    add('eldoria', 'ribeira', 'shuriken:s_wall_gate', x - 31.5, z - 2.0, { rotY: Math.PI / 2, name: 'Portão Oeste de Ribeiraverde' });
    add('eldoria', 'ribeira', 'shuriken:s_wall_tower', x - 31.5, z - 14.0, { rotY: 0.2 });
    add('eldoria', 'ribeira', 'shuriken:s_wall_tower', x - 31.5, z + 12.0, { rotY: -0.2 });
    add('eldoria', 'ribeira', 'medieval:fence_stone', x + 30.0, z - 8.0, { rotY: Math.PI / 2 });
    add('eldoria', 'ribeira', 'medieval:fence_stone', x + 30.0, z + 6.0, { rotY: Math.PI / 2 });

    // Detalhes de vida urbana
    add('eldoria', 'ribeira', 'shuriken:s_merchant_wagon', x - 15.5, z + 1.5, { rotY: 0.15 });
    add('eldoria', 'ribeira', 'shuriken:s_hay_cart', x + 15.5, z - 1.5, { rotY: 1.2 });
    for (const [lx, lz] of [[-7, -11], [7, -11], [-7, 11], [7, 11], [-22, -4]]) {
      add('eldoria', 'ribeira', 'shuriken:s_lantern_post', x + lx, z + lz, { rotY: 0.4 });
    }
    add('eldoria', 'ribeira', 'shuriken:s_signpost', x - 14.5, z - 8.5, { rotY: 0.5 });
    add('eldoria', 'ribeira', 'shuriken:s_banner_pole', x - 29.0, z - 7.0, { rotY: 0 });
    add('eldoria', 'ribeira', 'shuriken:s_banner_pole', x - 29.0, z + 3.0, { rotY: 0 });
  }

  // 1D3. NOVA MASMORRA DO VALE: Cripta Subterrânea das Colinas (185, -205)
  {
    const x = 185, z = -205;
    sculptMound(x, z - 16, 20, 2.2); // barranco rochoso atrás da cripta
    paintDisc(x, z, 28, 2, 0.8);
    paintDisc(x, z + 12, 14, 1, 0.65);
    buildDungeonComplex('eldoria', 'hillcrypt', x, z, {
      theme: 'crypt',
      scale: 1.35,
      tintHex: '#84838a',
      entranceName: 'Entrada da Cripta das Colinas'
    });
    add('eldoria', 'hillcrypt', 'halloween:arch_gate', x, z + 19.5, { rotY: 0, scale: 1.65, name: 'Pórtico da Cripta das Colinas' });
    add('eldoria', 'hillcrypt', 'halloween:gravestone', x - 8.5, z + 17.5, { rotY: 0.2 });
    add('eldoria', 'hillcrypt', 'halloween:grave_A', x + 8.5, z + 17.5, { rotY: -0.25 });
    add('eldoria', 'hillcrypt', 'halloween:tree_dead_large', x - 14.0, z + 14.0, { rotY: 0.7 });
    add('eldoria', 'hillcrypt', 'medieval:rock_single_A', x - 16.5, z - 12.0, { rotY: 0.4, scale: 1.7 });
    add('eldoria', 'hillcrypt', 'medieval:rock_single_B', x + 16.5, z - 12.0, { rotY: -0.7, scale: 1.7 });
  }

  // 1E. Posto da Encruzilhada Oeste (-215, 25) — guarnição fortificada e estalagem de estrada
  {
    const x = -215, z = 25;
    paintDisc(x, z, 24, 1, 0.68);
    paintDisc(x, z, 13, 3, 0.6);
    add('eldoria', 'westpost', 'shuriken:s_wall_tower', x - 14, z - 11, { rotY: 0.3, tintMode: 'weathered', name: 'Torre da Encruzilhada Oeste' });
    add('eldoria', 'westpost', 'shuriken:s_wall_tower', x + 14, z - 11, { rotY: -0.3, tintMode: 'weathered' });
    add('eldoria', 'westpost', 'shuriken:s_wall_straight', x - 4.5, z - 13.0, { rotY: 0.08, tintMode: 'weathered' });
    add('eldoria', 'westpost', 'shuriken:s_wall_straight', x + 5.5, z - 13.0, { rotY: -0.08, tintMode: 'weathered' });
    add('eldoria', 'westpost', 'shuriken:s_half_timbered_tavern', x - 15.0, z + 12.0, { rotY: 1.15, name: 'Estalagem da Fronteira Oeste' });
    add('eldoria', 'westpost', 'shuriken:s_horse_stable', x + 15.5, z + 11.5, { rotY: -2.25, tintMode: 'weathered' });
    add('eldoria', 'westpost', 'vinish:v_smithy', x + 19.0, z - 1.0, { rotY: -1.5, tintMode: 'weathered' });
    add('eldoria', 'westpost', 'shuriken:s_knights_tent_camp', x - 18.0, z - 2.0, { rotY: 0.85, tintMode: 'weathered' });
    add('eldoria', 'westpost', 'shuriken:s_cloth_stall', x - 5.5, z + 11.0, { rotY: 2.8 });
    add('eldoria', 'westpost', 'shuriken:s_merchant_wagon', x + 3.5, z + 11.5, { rotY: 0.45, tintMode: 'weathered' });
    add('eldoria', 'westpost', 'medieval:well', x, z - 2.5, { rotY: 0.2 });
    add('eldoria', 'westpost', 'shuriken:s_weapon_rack', x + 5.5, z - 6.0, { rotY: 0.3, tintMode: 'weathered' });
    add('eldoria', 'westpost', 'shuriken:s_signpost', x - 4.5, z + 5.5, { rotY: 0.65, tintMode: 'weathered' });
    add('eldoria', 'westpost', 'shuriken:s_banner_pole', x - 8.5, z - 7.5, { rotY: 0.2, tintMode: 'weathered' });
    add('eldoria', 'westpost', 'shuriken:s_lantern_post', x + 4.5, z + 5.0, { rotY: -0.5, tintMode: 'weathered' });
  }

  // 1E2. NOVO COMPLEXO MONUMENTAL: Abadia de São Valério (-255, -185) — mosteiro fortificado no alto da colina
  {
    const x = -255, z = -185;
    sculptPlateau(x, z, 26, 42, 1.35);
    paintDisc(x, z, 32, 2, 0.72);
    paintRect(x, z, 18, 20, 3, 0.82);

    // Grande igreja central + capela do claustro + biblioteca/dormitório dos monges
    add('eldoria', 'abbey', 'vinish:v_stone_church', x, z - 16.5, { rotY: 0, name: 'Igreja da Abadia de São Valério' });
    add('eldoria', 'abbey', 'shuriken:s_village_chapel', x - 18.0, z - 4.0, { rotY: Math.PI / 2, name: 'Claustro dos Noviços' });
    add('eldoria', 'abbey', 'vinish:v_village_inn', x + 18.5, z - 3.5, { rotY: -Math.PI / 2, name: 'Refeitório e Hospedaria da Abadia' });
    add('eldoria', 'abbey', 'vinish:v_dovecote', x - 18.0, z - 18.0, { rotY: 0.4, name: 'Torre do Sino' });
    add('eldoria', 'abbey', 'vinish:v_granary', x + 18.0, z - 18.0, { rotY: -0.4 });

    // Claustro em arcos de pedra ao redor da praça central
    for (const ax of [-10.5, 10.5]) {
      add('eldoria', 'abbey', 'dungeon:wall_arched', x + ax, z + 6.5, { rotY: 0, scale: 1.45, tintHex: '#9c968c' });
    }
    add('eldoria', 'abbey', 'shuriken:s_fountain', x, z + 1.5, { rotY: 0, name: 'Fonte do Claustro' });
    add('eldoria', 'abbey', 'dungeon:stairs_wide', x, z + 14.5, { rotY: 0, scale: 1.45, collision: false, tintHex: '#9c968c' });
    add('eldoria', 'abbey', 'shuriken:s_wall_gate', x, z + 21.5, { rotY: 0, name: 'Portão da Abadia' });
    add('eldoria', 'abbey', 'shuriken:s_wall_straight', x - 12.0, z + 21.5, { rotY: 0 });
    add('eldoria', 'abbey', 'shuriken:s_wall_straight', x + 12.0, z + 21.5, { rotY: 0 });
    add('eldoria', 'abbey', 'shuriken:s_wall_tower', x - 22.0, z + 21.5, { rotY: 0.2 });
    add('eldoria', 'abbey', 'shuriken:s_wall_tower', x + 22.0, z + 21.5, { rotY: -0.2 });

    // Pequeno cemitério dos monges ao lado leste
    add('eldoria', 'abbey', 'halloween:crypt', x + 26.5, z + 10.0, { rotY: -Math.PI / 2, scale: 1.45, name: 'Cripta dos Abades' });
    add('eldoria', 'abbey', 'halloween:gravestone', x + 22.0, z + 12.0, { rotY: -0.2 });
    add('eldoria', 'abbey', 'halloween:gravemarker_A', x + 22.0, z + 16.0, { rotY: 0.1 });
    add('eldoria', 'abbey', 'halloween:shrine_candles', x - 10.0, z - 8.5, { rotY: 0.4 });
    add('eldoria', 'abbey', 'halloween:bench_decorated', x - 6.5, z + 1.5, { rotY: Math.PI / 2 });
    add('eldoria', 'abbey', 'halloween:bench_decorated', x + 6.5, z + 1.5, { rotY: -Math.PI / 2 });
    add('eldoria', 'abbey', 'shuriken:s_lantern_post', x - 6.0, z + 16.5, { rotY: 0.2 });
    add('eldoria', 'abbey', 'shuriken:s_lantern_post', x + 6.0, z + 16.5, { rotY: -0.2 });
  }

  // 1F. Torre de Vigia do Passo Norte (122, -215) — bastião de pedra elevado acima da Ponte Norte
  {
    const x = 122, z = -215;
    sculptPlateau(x, z, 12, 22, 0.85);
    paintDisc(x, z, 18, 2, 0.65);
    add('eldoria', 'northtower', 'shuriken:s_wall_tower', x + 8.5, z - 6.5, { rotY: -0.5, tintMode: 'weathered', name: 'Torre do Passo Norte' });
    add('eldoria', 'northtower', 'shuriken:s_wall_straight', x + 1.5, z - 10.0, { rotY: 0.3, tintMode: 'weathered' });
    add('eldoria', 'northtower', 'shuriken:s_wall_corner', x - 6.5, z - 8.0, { rotY: 0.8, tintMode: 'weathered' });
    add('eldoria', 'northtower', 'shuriken:s_knights_tent_camp', x - 8.5, z + 7.5, { rotY: 1.05, tintMode: 'weathered' });
    add('eldoria', 'northtower', 'shuriken:s_weapon_rack', x + 3.5, z + 5.5, { rotY: -0.4, tintMode: 'weathered' });
    add('eldoria', 'northtower', 'shuriken:s_banner_pole', x + 6.5, z + 2.5, { rotY: 0.1, tintMode: 'weathered' });
    add('eldoria', 'northtower', 'shuriken:s_lantern_post', x - 3.0, z + 3.5, { rotY: 0.6, tintMode: 'weathered' });
    add('eldoria', 'northtower', 'dungeon:rubble_large', x - 9.5, z - 2.5, { rotY: 1.1, scale: 1.25 });
    add('eldoria', 'northtower', 'dungeon:crates_stacked', x + 9.0, z + 6.0, { rotY: 0.4, scale: 1.1 });
  }

  // 1G. Capela Arruinada da Estrada Leste (124, 38) — ruína sagrada + cemitério 3D real
  {
    const x = 124, z = 38;
    paintDisc(x, z, 18, 1, 0.58);
    add('eldoria', 'eastchapel', 'shuriken:s_village_chapel', x - 7.5, z - 7.0, { rotY: 0.42, sinkY: 0.25, tintMode: 'weathered', name: 'Capela Arruinada do Leste' });
    add('eldoria', 'eastchapel', 'shuriken:s_wall_corner', x + 9.5, z - 4.5, { rotY: -0.45, sinkY: 0.4, tintMode: 'weathered' });
    add('eldoria', 'eastchapel', 'dungeon:wall_broken', x + 8.5, z + 5.5, { rotY: 0.85, scale: 1.35, tintHex: '#8a847c' });
    add('eldoria', 'eastchapel', 'dungeon:wall_cracked', x - 11.5, z + 6.5, { rotY: -0.35, scale: 1.3, tintHex: '#8a847c' });
    add('eldoria', 'eastchapel', 'dungeon:rubble_large', x - 2.0, z + 6.0, { rotY: 0.6, scale: 1.3 });
    add('eldoria', 'eastchapel', 'halloween:grave_A', x - 11.5, z + 11.0, { rotY: 0.2 });
    add('eldoria', 'eastchapel', 'halloween:gravestone', x - 7.5, z + 12.0, { rotY: -0.15 });
    add('eldoria', 'eastchapel', 'halloween:grave_B', x - 3.5, z + 11.5, { rotY: 0.1 });
    add('eldoria', 'eastchapel', 'halloween:fence_broken', x - 7.5, z + 15.0, { rotY: 0.08 });
    add('eldoria', 'eastchapel', 'shuriken:s_lantern_post', x + 3.5, z + 3.5, { rotY: 0.5, tintMode: 'weathered' });
    add('eldoria', 'eastchapel', 'medieval:tent', x + 11.0, z + 11.0, { rotY: -1.1, tintMode: 'weathered' });
  }

  // 1H. Ruínas da Velha Torre do Vale (-140, -112) & Santuário da Colina Dourada (-185, 130)
  {
    const x = -140, z = -112;
    paintDisc(x, z, 15, 2, 0.55);
    add('eldoria', 'nwwatch', 'shuriken:s_wall_tower', x - 5.5, z - 5.0, { rotY: 0.5, rotZ: 0.06, sinkY: 0.5, tintMode: 'weathered', name: 'Torre Arruinada do Vale' });
    add('eldoria', 'nwwatch', 'dungeon:wall_arched', x + 5.5, z - 4.5, { rotY: -0.5, scale: 1.4, tintHex: '#87837e' });
    add('eldoria', 'nwwatch', 'dungeon:wall_broken', x + 6.5, z + 5.5, { rotY: 0.9, scale: 1.35, tintHex: '#87837e' });
    add('eldoria', 'nwwatch', 'dungeon:rubble_large', x - 1.5, z + 5.0, { rotY: 1.6, scale: 1.35 });
    add('eldoria', 'nwwatch', 'dungeon:chest', x - 2.0, z - 8.0, { rotY: 0.3, scale: 1.1 });
    add('eldoria', 'nwwatch', 'shuriken:s_milestone', x + 10.5, z + 1.5, { rotY: 0.3, tintMode: 'weathered' });
  }
  {
    const x = -185, z = 130;
    sculptMound(x, z, 18, 1.4);
    paintDisc(x, z, 13, 3, 0.65);
    add('eldoria', 'goldshrine', 'halloween:shrine_candles', x, z - 2.5, { rotY: 0.2, scale: 1.65, name: 'Santuário da Colina Dourada' });
    add('eldoria', 'goldshrine', 'halloween:arch', x, z + 6.5, { rotY: 0, scale: 1.55 });
    add('eldoria', 'goldshrine', 'halloween:bench_decorated', x - 5.5, z + 1.5, { rotY: Math.PI / 2 });
    add('eldoria', 'goldshrine', 'halloween:bench_decorated', x + 5.5, z + 1.5, { rotY: -Math.PI / 2 });
    add('eldoria', 'goldshrine', 'halloween:tree_pine_yellow_large', x - 9.5, z - 6.5, { rotY: 0.5 });
    add('eldoria', 'goldshrine', 'halloween:tree_pine_orange_large', x + 9.5, z - 6.0, { rotY: -0.8 });
    add('eldoria', 'goldshrine', 'halloween:lantern_standing', x - 3.0, z + 4.5, { rotY: 0 });
    add('eldoria', 'goldshrine', 'halloween:lantern_standing', x + 3.0, z + 4.5, { rotY: 0 });
  }

  // Descobertas de estrada no Vale de Eldoria (Cabana do Pescador no Rio Sul, Acampamento Mercador, Marcos)
  {
    const x = 35, z = 96;
    paintDisc(x, z, 11, 1, 0.55);
    add('eldoria', 'fisher', 'vinish:v_thatched_cottage', x - 5.5, z - 3.5, { rotY: 0.9, name: 'Cabana do Pescador do Vale' });
    add('eldoria', 'fisher', 'shuriken:s_fish_stall', x + 4.5, z + 1.5, { rotY: -0.7 });
    add('eldoria', 'fisher', 'dungeon:barrel_small_stack', x - 1.5, z + 4.5, { rotY: 0.5 });
    add('eldoria', 'fisher', 'shuriken:s_lantern_post', x + 2.5, z - 4.0, { rotY: 0.3 });
  }
  add('eldoria', 'road', 'shuriken:s_milestone', -62, 18, { rotY: 0.3, tintMode: 'weathered' });
  add('eldoria', 'road', 'shuriken:s_signpost', -96, -4, { rotY: -0.4, tintMode: 'weathered' });
  add('eldoria', 'road', 'shuriken:s_lantern_post', 44, -95, { rotY: 0.5, tintMode: 'weathered' });
  add('eldoria', 'road', 'shuriken:s_milestone', -64, 158, { rotY: 0.7, tintMode: 'weathered' });
  add('eldoria', 'road', 'halloween:shrine', 150, 56, { rotY: -0.6, scale: 1.35, name: 'Altar da Estrada Leste' });
  add('eldoria', 'road', 'shuriken:s_merchant_wagon', 142, -92, { rotY: 0.1, name: 'Caravana de Ribeiraverde' });
  add('eldoria', 'road', 'shuriken:s_lantern_post', 138, -86, { rotY: 0.3 });

  // =========================================================================
  // 2. FLORESTA DOS SUSSURROS — MADEIRAVALE, SILVAGUARDA, CACHOEIRA & CATACUMBAS
  // =========================================================================

  // 2A. Acampamento Abandonado dos Caçadores (-320, -20)
  {
    const x = -320, z = -20;
    paintDisc(x, z, 15, 1, 0.58);
    add('forest', 'hunters', 'shuriken:s_knights_tent_camp', x - 6.0, z - 5.0, { rotY: 0.65, tintMode: 'weathered', name: 'Acampamento dos Caçadores' });
    add('forest', 'hunters', 'medieval:tent', x + 6.5, z - 4.0, { rotY: -0.8, tintMode: 'weathered' });
    add('forest', 'hunters', 'shuriken:s_firewood', x + 2.5, z + 4.5, { rotY: 0.8, tintMode: 'weathered' });
    add('forest', 'hunters', 'shuriken:s_weapon_rack', x + 5.5, z + 1.5, { rotY: -0.6, tintMode: 'weathered' });
    add('forest', 'hunters', 'dungeon:barrier', x - 7.5, z + 4.5, { rotY: 1.2, scale: 1.15, tintHex: '#7d8a75' });
    add('forest', 'hunters', 'dungeon:crates_stacked', x - 2.5, z + 6.5, { rotY: 0.4, scale: 1.05 });
    add('forest', 'hunters', 'dungeon:trunk_large_A', x + 9.0, z + 5.5, { rotY: 0.7, scale: 1.25 });
    add('forest', 'hunters', 'medieval:target', x - 9.5, z - 1.0, { rotY: 1.1 });
  }

  // 2B. Vilarejo dos Lenhadores — Madeiravale (-480, -90) — cidade florestal média expandida
  //     (Respeita NPC Selene em -476, -86 e estrada principal)
  {
    const x = -480, z = -90;
    paintDisc(x, z, 32, 1, 0.65);
    paintDisc(x, z, 14, 5, 0.45);
    paintRect(x, z, 16, 5, 1, 0.75);
    add('forest', 'lumber', 'shuriken:s_water_sawmill', x - 24.0, z + 6.5, { rotY: 1.4, tintMode: 'weathered', name: 'Serraria Hidráulica de Madeiravale' });
    add('forest', 'lumber', 'vinish:v_thatched_cottage', x - 16.5, z - 14.5, { rotY: 0.55, tintMode: 'weathered', name: 'Cabana do Chefe Lenhador' });
    add('forest', 'lumber', 'shuriken:s_half_timbered_tavern', x + 16.5, z - 15.0, { rotY: -0.7, tintMode: 'weathered', name: 'Taverna do Pinheiro Velho' });
    add('forest', 'lumber', 'shuriken:s_storybook_cottage', x + 18.5, z + 12.0, { rotY: -2.2, tintMode: 'weathered', name: 'Chalé dos Lenheiros' });
    add('forest', 'lumber', 'vinish:v_half_timbered_house', x - 15.5, z + 21.0, { rotY: 2.6, tintMode: 'weathered' });
    add('forest', 'lumber', 'shuriken:s_blacksmith_workshop', x + 26.0, z - 1.5, { rotY: -1.55, tintMode: 'weathered', name: 'Oficina de Machados' });
    add('forest', 'lumber', 'vinish:v_granary', x - 23.0, z - 5.5, { rotY: 1.45, tintMode: 'weathered' });
    add('forest', 'lumber', 'vinish:v_stable', x + 4.5, z + 23.5, { rotY: 3.05, tintMode: 'weathered' });
    add('forest', 'lumber', 'shuriken:s_produce_stall', x + 7.5, z + 11.5, { rotY: -2.6 });
    add('forest', 'lumber', 'medieval:well', x - 2.0, z - 4.0, { rotY: 0.3 });
    add('forest', 'lumber', 'shuriken:s_hay_cart', x + 9.5, z - 3.5, { rotY: 0.9, tintMode: 'weathered' });
    add('forest', 'lumber', 'medieval:resource_lumber', x - 13.5, z + 4.5, { rotY: 0.35, scale: 1.2 });
    add('forest', 'lumber', 'medieval:resource_lumber', x + 11.5, z + 3.5, { rotY: -0.5, scale: 1.15 });
    add('forest', 'lumber', 'shuriken:s_firewood', x + 5.5, z + 7.0, { rotY: 0.5, tintMode: 'weathered' });
    add('forest', 'lumber', 'shuriken:s_lantern_post', x - 6.5, z + 3.5, { rotY: 0.2, tintMode: 'weathered' });
    add('forest', 'lumber', 'shuriken:s_lantern_post', x + 8.5, z - 9.5, { rotY: -0.6, tintMode: 'weathered' });
    add('forest', 'lumber', 'shuriken:s_signpost', x + 10.5, z + 0.5, { rotY: 0.7, tintMode: 'weathered' });
    add('forest', 'lumber', 'medieval:tree_single_A_cut', x - 7.5, z + 12.0, { rotY: 0.4, scale: 1.1 });
    add('forest', 'lumber', 'halloween:tree_pine_yellow_large', x - 27.0, z - 16.0, { rotY: 0.4 });
    add('forest', 'lumber', 'halloween:tree_pine_orange_large', x + 27.0, z + 15.0, { rotY: 1.1 });
    add('forest', 'lumber', 'medieval:fence_wood', x - 4.0, z - 20.5, { rotY: 0.05 });
    add('forest', 'lumber', 'medieval:fence_wood', x + 4.0, z - 20.5, { rotY: -0.1 });
  }

  // 2B2. NOVA VILA FORTIFICADA: Bastilha Verde de Silvaguarda (-440, 190) — cidade de patrulheiros
  {
    const x = -440, z = 190;
    sculptPlateau(x, z, 24, 42, 0.45);
    paintDisc(x, z, 34, 1, 0.65);
    paintDisc(x, z, 18, 3, 0.65);
    buildFortressWalls('forest', 'silva', x, z, 24, 22, {
      gateSide: 'north',
      gateName: 'Portão Norte de Silvaguarda',
      tintMode: 'weathered'
    });
    // Interior da cidade dos patrulheiros
    add('forest', 'silva', 'shuriken:s_archery_range', x - 12.5, z - 10.5, { rotY: 0.2, name: 'Campo de Tiro dos Patrulheiros' });
    add('forest', 'silva', 'vinish:v_village_inn', x + 12.5, z - 10.5, { rotY: -0.5, tintMode: 'weathered', name: 'Salão dos Guardiões da Mata' });
    add('forest', 'silva', 'shuriken:s_blacksmith_workshop', x - 13.0, z + 10.5, { rotY: 1.4, tintMode: 'weathered' });
    add('forest', 'silva', 'vinish:v_half_timbered_house', x + 13.0, z + 10.5, { rotY: -1.45, tintMode: 'weathered' });
    add('forest', 'silva', 'shuriken:s_storybook_cottage', x - 1.5, z + 13.5, { rotY: 3.1, tintMode: 'weathered' });
    add('forest', 'silva', 'medieval:well', x, z - 1.0, { rotY: 0.2 });
    add('forest', 'silva', 'shuriken:s_weapon_rack', x - 7.5, z + 2.0, { rotY: 0.4 });
    add('forest', 'silva', 'shuriken:s_merchant_wagon', x + 7.5, z + 2.5, { rotY: -0.6 });
    add('forest', 'silva', 'shuriken:s_lantern_post', x - 6.0, z - 6.0, { rotY: 0.3 });
    add('forest', 'silva', 'shuriken:s_lantern_post', x + 6.0, z + 6.0, { rotY: -0.3 });
    // Arredores fora da muralha
    add('forest', 'silva', 'vinish:v_stable', x + 32.0, z - 8.0, { rotY: -1.4 });
    add('forest', 'silva', 'vinish:v_thatched_cottage', x - 33.0, z + 10.0, { rotY: 1.2 });
    add('forest', 'silva', 'halloween:tree_pine_orange_large', x - 31.0, z - 18.0, { rotY: 0.7 });
    add('forest', 'silva', 'halloween:tree_pine_yellow_large', x + 31.0, z + 18.0, { rotY: -0.5 });
  }

  // 2C. Cabana Abandonada do Eremita (-580, 65) — clareira oeste do riacho
  {
    const x = -580, z = 65;
    paintDisc(x, z, 15, 5, 0.7);
    add('forest', 'hermit', 'vinish:v_thatched_cottage', x - 4.5, z - 5.5, { rotY: 0.7, rotZ: 0.05, sinkY: 0.25, tintMode: 'weathered', name: 'Cabana Abandonada da Floresta' });
    add('forest', 'hermit', 'shuriken:s_hay_cart', x + 7.0, z + 3.5, { rotY: 1.3, rotZ: 0.14, sinkY: 0.2, tintMode: 'weathered' });
    add('forest', 'hermit', 'dungeon:pillar', x + 8.5, z - 7.5, { rotY: 0.4, scale: 1.35, tintHex: '#7d947f' });
    add('forest', 'hermit', 'dungeon:rubble_half', x + 6.5, z - 5.5, { rotY: 1.1, scale: 1.15, tintHex: '#7d947f' });
    add('forest', 'hermit', 'shuriken:s_firewood', x - 9.0, z + 2.5, { rotY: 0.3, tintMode: 'weathered' });
    add('forest', 'hermit', 'dungeon:barrel_small_stack', x - 7.5, z - 1.5, { rotY: 0.8 });
    add('forest', 'hermit', 'medieval:fence_wood', x + 1.0, z + 9.0, { rotY: 0.2 });
    add('forest', 'hermit', 'medieval:rock_single_A', x - 11.0, z - 8.0, { rotY: 0.5, scale: 1.25 });
  }

  // 2C2. LOCAL SECRETO: Cachoeira da Clareira Oculta (-585, -340) — lago, escarpa e capela druídica
  {
    const x = -585, z = -340;
    sculptMound(x, z - 22, 22, 5.2); // escarpa de onde cai a cachoeira
    paintDisc(x, z - 22, 20, 2, 0.85);
    paintDisc(x, z, 28, 5, 0.75);
    add('forest', 'waterfall', 'medieval:rock_single_A', x - 10.5, z - 17.0, { rotY: 0.5, scale: 2.2 });
    add('forest', 'waterfall', 'medieval:rock_single_B', x + 10.5, z - 17.0, { rotY: -0.6, scale: 2.2 });
    add('forest', 'waterfall', 'medieval:rock_single_D', x - 16.5, z - 11.0, { rotY: 1.1, scale: 1.9 });
    add('forest', 'waterfall', 'medieval:rock_single_C', x + 16.5, z - 11.0, { rotY: -0.9, scale: 1.9 });
    add('forest', 'waterfall', 'shuriken:s_village_chapel', x + 19.5, z + 6.5, { rotY: -1.1, tintMode: 'weathered', name: 'Ermida da Cachoeira Oculta' });
    add('forest', 'waterfall', 'halloween:shrine_candles', x - 17.5, z + 8.5, { rotY: 0.9, scale: 1.5 });
    add('forest', 'waterfall', 'dungeon:pillar_decorated', x - 14.0, z + 14.5, { rotY: 0.3, scale: 1.45, tintHex: '#7d9b82' });
    add('forest', 'waterfall', 'dungeon:pillar_decorated', x + 14.0, z + 14.5, { rotY: -0.3, scale: 1.45, tintHex: '#7d9b82' });
    add('forest', 'waterfall', 'medieval:waterlily_A', x - 5.5, z + 3.0, { rotY: 0.4, collision: false });
    add('forest', 'waterfall', 'medieval:waterlily_B', x + 6.0, z - 2.0, { rotY: 1.3, collision: false });
    add('forest', 'waterfall', 'dungeon:chest_gold', x - 18.0, z + 3.5, { rotY: 0.8, scale: 1.15 });
  }

  // 2D. Santuário da Clareira Antiga (-690, -250) — arquitetura druídica monumental
  {
    const x = -690, z = -250;
    sculptPlateau(x, z, 16, 28, 0.9);
    paintDisc(x, z, 24, 5, 0.78);
    paintDisc(x, z, 13, 2, 0.65);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      add('forest', 'glade', 'dungeon:pillar_decorated', x + Math.cos(ang) * 14.0, z + Math.sin(ang) * 14.0, {
        rotY: ang,
        scale: 1.55,
        tintHex: '#84a188',
        name: 'Pilar Antigo da Clareira'
      });
    }
    add('forest', 'glade', 'dungeon:wall_arched', x, z - 17.0, { rotY: 0, scale: 1.6, tintHex: '#84a188' });
    add('forest', 'glade', 'dungeon:wall_broken', x - 12.5, z - 13.5, { rotY: 0.65, scale: 1.4, tintHex: '#7d9981' });
    add('forest', 'glade', 'dungeon:wall_broken', x + 12.5, z - 13.5, { rotY: -0.65, scale: 1.4, tintHex: '#7d9981' });
    add('forest', 'glade', 'dungeon:stairs_wide', x, z + 13.0, { rotY: 0, scale: 1.35, collision: false, tintHex: '#84a188' });
    add('forest', 'glade', 'dungeon:floor_tile_large', x, z, { rotY: 0, scale: 2.5, collision: false, tintHex: '#7d9680' });
    add('forest', 'glade', 'halloween:shrine_candles', x, z - 8.5, { rotY: 0, scale: 1.55 });
    add('forest', 'glade', 'dungeon:rubble_large', x + 7.5, z + 7.0, { rotY: 1.2, scale: 1.25, tintHex: '#7c937f' });
    add('forest', 'glade', 'medieval:rock_single_B', x - 16.5, z + 6.0, { rotY: 0.9, scale: 1.45 });
  }

  // 2E. Círculo de Pedras dos Sussurros (-760, 120) — megalitos antigos
  {
    const x = -760, z = 120;
    paintDisc(x, z, 22, 5, 0.75);
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      add('forest', 'circle', i % 2 === 0 ? 'dungeon:column' : 'dungeon:pillar', x + Math.cos(ang) * 16.0, z + Math.sin(ang) * 16.0, {
        rotY: ang,
        scale: 1.4 + (i % 2) * 0.35,
        tintHex: '#7d9480',
        name: 'Monólito dos Sussurros'
      });
    }
    add('forest', 'circle', 'dungeon:floor_tile_large', x, z, { rotY: 0.4, scale: 2.5, collision: false, tintHex: '#768c79' });
    add('forest', 'circle', 'dungeon:wall_arched', x, z - 18.0, { rotY: 0, scale: 1.55, tintHex: '#7a917d' });
    add('forest', 'circle', 'halloween:plaque_candles', x, z - 8.0, { rotY: 0, scale: 1.45 });
    add('forest', 'circle', 'medieval:rock_single_A', x - 19.5, z + 8.0, { rotY: 0.6, scale: 1.5 });
    add('forest', 'circle', 'medieval:rock_single_C', x + 19.0, z - 9.0, { rotY: 1.7, scale: 1.4 });
    add('forest', 'circle', 'dungeon:trunk_large_B', x + 9.0, z + 11.5, { rotY: 0.8, scale: 1.3 });
  }

  // 2F. Torre Velha da Mata Profunda (-820, -110)
  {
    const x = -820, z = -110;
    paintDisc(x, z, 18, 2, 0.6);
    add('forest', 'deeptower', 'shuriken:s_wall_tower', x, z - 6.0, { rotY: 0.4, sinkY: 0.45, tintMode: 'weathered', name: 'Torre da Mata Profunda' });
    add('forest', 'deeptower', 'dungeon:wall_broken', x - 8.5, z + 3.5, { rotY: 0.6, scale: 1.4, tintHex: '#7b8c7d' });
    add('forest', 'deeptower', 'dungeon:wall_cracked', x + 8.5, z + 3.5, { rotY: -0.5, scale: 1.4, tintHex: '#7b8c7d' });
    add('forest', 'deeptower', 'dungeon:barrier', x - 3.5, z + 9.5, { rotY: 0.15, scale: 1.2 });
    add('forest', 'deeptower', 'dungeon:rubble_large', x + 4.5, z + 8.5, { rotY: 1.3, scale: 1.3 });
    add('forest', 'deeptower', 'dungeon:chest', x - 5.0, z - 1.5, { rotY: 0.8, scale: 1.1 });
  }

  // 2G. NOVA MASMORRA FLORESTAL: Catacumbas das Raízes Antigas (-895, -210)
  {
    const x = -895, z = -210;
    sculptMound(x, z - 18, 22, 2.4);
    paintDisc(x, z, 34, 5, 0.85);
    paintDisc(x, z, 22, 2, 0.72);
    buildDungeonComplex('forest', 'rootcat', x, z, {
      theme: 'forest',
      scale: 1.5,
      tintHex: '#758f7a',
      entranceName: 'Portal das Catacumbas das Raízes'
    });
    add('forest', 'rootcat', 'halloween:arch', x, z + 21.0, { rotY: 0, scale: 1.8 });
    add('forest', 'rootcat', 'dungeon:trunk_large_A', x - 16.0, z + 15.0, { rotY: 0.5, scale: 1.5 });
    add('forest', 'rootcat', 'dungeon:trunk_large_C', x + 16.0, z + 14.0, { rotY: -0.7, scale: 1.45 });
    add('forest', 'rootcat', 'halloween:tree_dead_large_decorated', x - 20.0, z + 6.0, { rotY: 0.4 });
    add('forest', 'rootcat', 'halloween:tree_dead_large', x + 20.0, z + 6.0, { rotY: -0.8 });
    add('forest', 'rootcat', 'halloween:crypt', x - 19.5, z - 12.0, { rotY: 0.65, scale: 1.5 });
  }

  // 2H. NOVA VILA REMOTA: Vila dos Caçadores do Oeste (-920, 45) & Cabana Sombria (-795, 260)
  {
    const x = -920, z = 45;
    paintDisc(x, z, 24, 1, 0.65);
    add('forest', 'westhunt', 'vinish:v_thatched_cottage', x - 12.5, z - 10.0, { rotY: 0.65, tintMode: 'weathered', name: 'Casa dos Caçadores do Oeste' });
    add('forest', 'westhunt', 'shuriken:s_storybook_cottage', x + 12.5, z - 9.5, { rotY: -0.75, tintMode: 'weathered' });
    add('forest', 'westhunt', 'vinish:v_granary', x - 12.0, z + 11.5, { rotY: 2.1, tintMode: 'weathered', name: 'Defumadouro de Caça' });
    add('forest', 'westhunt', 'shuriken:s_archery_range', x + 12.5, z + 11.5, { rotY: -2.2 });
    add('forest', 'westhunt', 'shuriken:s_knights_tent_camp', x, z - 18.0, { rotY: 0.1, tintMode: 'weathered' });
    add('forest', 'westhunt', 'medieval:well', x, z + 1.0, { rotY: 0.2 });
    add('forest', 'westhunt', 'shuriken:s_hay_cart', x - 6.5, z + 3.0, { rotY: 0.8 });
    add('forest', 'westhunt', 'shuriken:s_lantern_post', x + 6.0, z - 2.0, { rotY: -0.4 });
    add('forest', 'westhunt', 'halloween:tree_pine_orange_large', x - 20.0, z - 2.0, { rotY: 0.5 });
  }
  {
    const x = -795, z = 260;
    paintDisc(x, z, 16, 5, 0.8);
    add('forest', 'witch', 'vinish:v_thatched_cottage', x - 4.0, z - 4.5, { rotY: 0.55, sinkY: 0.25, tintMode: 'corrupted', name: 'Cabana da Clareira Sombria' });
    add('forest', 'witch', 'halloween:tree_dead_large_decorated', x + 8.5, z - 5.5, { rotY: 0.4 });
    add('forest', 'witch', 'halloween:tree_dead_medium', x - 10.5, z + 5.5, { rotY: -0.7 });
    add('forest', 'witch', 'halloween:shrine_candles', x + 7.5, z + 5.5, { rotY: -0.8, scale: 1.4 });
    add('forest', 'witch', 'halloween:post_skull', x - 2.5, z + 7.5, { rotY: 0.3 });
    add('forest', 'witch', 'halloween:post_skull', x + 3.5, z + 7.5, { rotY: -0.3 });
    add('forest', 'witch', 'dungeon:barrel_large', x - 8.5, z - 2.0, { rotY: 0.9 });
  }

  // Cenas de estrada na Floresta dos Sussurros
  add('forest', 'roadscene', 'shuriken:s_hay_cart', -402, -46, { rotY: 0.9, rotZ: 0.15, sinkY: 0.2, tintMode: 'weathered', name: 'Carroça de Madeira Abandonada' });
  add('forest', 'roadscene', 'medieval:resource_lumber', -394, -44, { rotY: 0.4, scale: 1.15 });
  add('forest', 'roadscene', 'shuriken:s_lantern_post', -396, -60, { rotY: -0.5, tintMode: 'weathered' });
  add('forest', 'roadscene', 'dungeon:barrel_large', -404, -52, { rotX: 0.4, rotY: 0.8 });

  add('forest', 'roadscene', 'dungeon:wall_arched', -646, 30, { rotY: 0.6, scale: 1.4, tintHex: '#7d947f', name: 'Arco Antigo da Trilha' });
  add('forest', 'roadscene', 'dungeon:pillar_decorated', -638, 38, { rotY: 0.3, scale: 1.35, tintHex: '#7d947f' });
  add('forest', 'roadscene', 'halloween:shrine_candles', -642, 34, { rotY: 0.5, scale: 1.3 });
  add('forest', 'roadscene', 'medieval:rock_single_C', -651, 36, { rotY: 0.5, scale: 1.3 });

  // Acampamento de Lenhadores do Norte (-575, -180)
  add('forest', 'roadscene', 'medieval:tent', -578, -176, { rotY: 0.5, tintMode: 'weathered', name: 'Acampamento dos Lenhadores do Norte' });
  add('forest', 'roadscene', 'medieval:resource_lumber', -570, -182, { rotY: -0.4, scale: 1.2 });
  add('forest', 'roadscene', 'shuriken:s_firewood', -574, -185, { rotY: 0.8 });
  add('forest', 'roadscene', 'halloween:tree_pine_yellow_large', -585, -184, { rotY: 0.2 });
}
