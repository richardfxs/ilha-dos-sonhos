/**
 * Construção Artesanal das Regiões 3 e 4:
 * - PÂNTANO DAS SOMBRAS:
 *   Vila Palafita de Lodoal (expandida), Povoado dos Barqueiros do Delta, Cais Apodrecido,
 *   Passarela das Ruínas Submersas, Templo Afundado + Masmorra do Pântano,
 *   Forte do Charco Negro, Cripta Submersa das Névoas (catacumba completa),
 *   Posto do Charco, Refúgio dos Pescadores, Círculo de Totens e cenas de estrada.
 * - MONTANHAS DE FERRO:
 *   Cidade Mineradora de Pedraferro (grande cidade fortificada), Fortaleza de Khaz-Iron
 *   (cidadela monumental), Mina Profunda de Ferro-Negro (masmorra/mina modular completa),
 *   Vila Alpina de Gelovale, Mosteiro do Pico Nevado, Torre do Cume Gelado,
 *   Caverna do Penhasco, Covil da Caverna Gelada e descobertas das encostas.
 */

export function buildSwampAndMountainsRegions(ctx) {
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
  // 3. PÂNTANO DAS SOMBRAS — PALAFITAS, FORTE DO CHARCO, TEMPLO & CRIPTA
  // =========================================================================

  // 3A. Cais Apodrecido do Delta (325, 122)
  {
    const x = 325, z = 122;
    paintDisc(x, z, 18, 4, 0.82);
    add('swamp', 'pier', 'vinish:v_granary', x - 8.5, z - 6.5, { rotY: 0.55, rotZ: 0.04, sinkY: 0.16, tintMode: 'weathered', name: 'Armazém do Cais' });
    add('swamp', 'pier', 'shuriken:s_lantern_post', x + 4.5, z + 4.5, { rotY: 0.4, tintMode: 'weathered' });
    add('swamp', 'pier', 'dungeon:barrel_large', x - 4.0, z + 3.0, { rotY: 0.5, scale: 1.15, tintHex: '#7a8a76' });
    add('swamp', 'pier', 'dungeon:crates_stacked', x + 5.5, z - 3.0, { rotY: 1.1, scale: 1.15, tintHex: '#7a8a76' });
    add('swamp', 'pier', 'shuriken:s_fish_stall', x + 8.5, z + 4.0, { rotY: -1.1, tintMode: 'weathered' });
    add('swamp', 'pier', 'halloween:tree_dead_medium', x - 14.0, z + 7.0, { rotY: 0.6 });
    add('swamp', 'pier', 'medieval:waterlily_A', x - 2.0, z + 12.0, { rotY: 0.8, collision: false });
    add('swamp', 'pier', 'medieval:waterplant_A', x + 10.0, z + 11.0, { rotY: 1.4, collision: false });
  }

  // 3A2. NOVO POVOADO PALAFITA: Povoado dos Barqueiros do Delta (325, 325)
  {
    const x = 325, z = 325;
    paintDisc(x, z, 26, 4, 0.85);
    add('swamp', 'delta', 'vinish:v_thatched_cottage', x - 13.5, z - 11.0, { rotY: 0.55, sinkY: 0.12, tintMode: 'weathered', name: 'Palafita dos Barqueiros' });
    add('swamp', 'delta', 'shuriken:s_storybook_cottage', x + 13.5, z - 10.5, { rotY: -0.75, sinkY: 0.12, tintMode: 'weathered' });
    add('swamp', 'delta', 'vinish:v_granary', x - 13.0, z + 12.0, { rotY: 1.9, sinkY: 0.12, tintMode: 'weathered', name: 'Defumadouro do Delta' });
    add('swamp', 'delta', 'vinish:v_half_timbered_house', x + 13.0, z + 12.5, { rotY: -2.2, sinkY: 0.14, tintMode: 'weathered' });
    add('swamp', 'delta', 'shuriken:s_fish_stall', x - 6.0, z + 3.0, { rotY: 0.8, tintMode: 'weathered' });
    add('swamp', 'delta', 'shuriken:s_produce_stall', x + 6.5, z + 3.0, { rotY: -0.8, tintMode: 'weathered' });
    add('swamp', 'delta', 'halloween:post_lantern', x - 4.5, z - 5.5, { rotY: 0.2 });
    add('swamp', 'delta', 'halloween:post_lantern', x + 5.5, z + 6.5, { rotY: -0.3 });
    add('swamp', 'delta', 'halloween:tree_dead_large', x - 20.5, z - 2.0, { rotY: 0.9 });
    add('swamp', 'delta', 'medieval:waterlily_B', x + 18.0, z + 1.0, { rotY: 0.4, collision: false });
    add('swamp', 'delta', 'medieval:waterplant_B', x - 18.0, z + 16.0, { rotY: 1.2, collision: false });
  }

  // 3B. Vila Palafita de Lodoal (460, 170) — grande cidade palafita expandida sobre o charco
  //     (Respeita Irmão Mateus em 456, 174 e passarelas em WorldExpansion.js)
  {
    const x = 460, z = 170;
    paintDisc(x, z, 34, 4, 0.88);
    add('swamp', 'stilt', 'vinish:v_thatched_cottage', x - 16.5, z - 12.5, { rotY: 0.55, rotZ: 0.03, sinkY: 0.12, tintMode: 'weathered', name: 'Palafita Oeste' });
    add('swamp', 'stilt', 'vinish:v_granary', x + 16.0, z - 13.0, { rotY: -0.7, rotZ: -0.03, sinkY: 0.12, tintMode: 'weathered', name: 'Celeiro do Pântano' });
    add('swamp', 'stilt', 'shuriken:s_storybook_cottage', x + 16.5, z + 14.0, { rotY: 2.35, sinkY: 0.12, tintMode: 'weathered', name: 'Cabana do Charco' });
    add('swamp', 'stilt', 'vinish:v_thatched_cottage', x - 16.0, z + 15.0, { rotY: 1.35, rotX: 0.03, sinkY: 0.12, tintMode: 'weathered', name: 'Palafita Sul' });
    add('swamp', 'stilt', 'shuriken:s_half_timbered_tavern', x + 1.0, z - 22.5, { rotY: 0.05, sinkY: 0.14, tintMode: 'weathered', name: 'Taverna da Névoa de Lodoal' });
    add('swamp', 'stilt', 'vinish:v_half_timbered_house', x - 24.5, z + 1.5, { rotY: 1.45, sinkY: 0.14, tintMode: 'weathered' });
    add('swamp', 'stilt', 'shuriken:s_village_chapel', x + 25.0, z + 1.5, { rotY: -1.55, sinkY: 0.16, tintMode: 'weathered', name: 'Capela das Águas Turvas' });
    add('swamp', 'stilt', 'vinish:v_smithy', x - 10.5, z + 24.5, { rotY: 2.9, sinkY: 0.14, tintMode: 'weathered' });
    add('swamp', 'stilt', 'shuriken:s_fish_stall', x - 10.5, z + 1.0, { rotY: 0.9, tintMode: 'weathered' });
    add('swamp', 'stilt', 'shuriken:s_cloth_stall', x + 8.5, z - 3.5, { rotY: -0.8, tintMode: 'weathered' });
    add('swamp', 'stilt', 'halloween:post_lantern', x - 4.0, z - 4.5, { rotY: 0.4 });
    add('swamp', 'stilt', 'halloween:post_lantern', x + 6.5, z + 5.5, { rotY: -0.5 });
    add('swamp', 'stilt', 'halloween:post_lantern', x - 12.0, z + 8.0, { rotY: 0.2 });
    add('swamp', 'stilt', 'dungeon:barrel_small_stack', x + 5.5, z - 6.5, { rotY: 0.6, scale: 1.1, tintHex: '#7c8c78' });
    add('swamp', 'stilt', 'dungeon:crates_stacked', x - 7.5, z - 6.0, { rotY: 1.2, scale: 1.1, tintHex: '#7c8c78' });
    add('swamp', 'stilt', 'halloween:tree_dead_large_decorated', x - 26.0, z - 16.0, { rotY: 0.7 });
    add('swamp', 'stilt', 'halloween:tree_dead_large', x + 26.0, z + 16.0, { rotY: -0.8 });
    add('swamp', 'stilt', 'medieval:waterlily_A', x - 22.0, z + 10.0, { rotY: 0.4, collision: false });
    add('swamp', 'stilt', 'medieval:waterplant_A', x + 22.0, z - 10.0, { rotY: 1.8, collision: false });
  }

  // 3C. Passarela das Ruínas Submersas (590, 255)
  {
    const x = 590, z = 255;
    paintDisc(x, z, 18, 4, 0.86);
    add('swamp', 'subruin', 'dungeon:wall_arched', x - 8.0, z - 8.5, { rotY: 0.55, sinkY: 0.65, scale: 1.5, tintHex: '#738570', name: 'Arco Submerso do Charco' });
    add('swamp', 'subruin', 'dungeon:wall_broken', x + 9.5, z + 7.5, { rotY: -0.6, sinkY: 0.6, scale: 1.45, tintHex: '#738570' });
    add('swamp', 'subruin', 'dungeon:pillar', x + 8.5, z - 7.0, { rotY: 0.2, rotZ: 0.14, sinkY: 0.5, scale: 1.45, tintHex: '#6f806c' });
    add('swamp', 'subruin', 'dungeon:pillar', x - 9.0, z + 7.5, { rotY: 0.9, rotX: -0.12, sinkY: 0.5, scale: 1.4, tintHex: '#6f806c' });
    add('swamp', 'subruin', 'dungeon:rubble_large', x - 4.5, z + 6.5, { rotY: 0.4, scale: 1.25, tintHex: '#6d7d6a' });
    add('swamp', 'subruin', 'halloween:post_lantern', x + 3.5, z - 3.5, { rotY: -0.4 });
    add('swamp', 'subruin', 'halloween:tree_dead_medium', x - 14.0, z - 2.0, { rotY: 0.5 });
    add('swamp', 'subruin', 'medieval:waterlily_A', x + 12.0, z - 1.0, { rotY: 0.6, collision: false });
  }

  // 3D. Templo Afundado do Pântano (720, 340) — templo monumental + masmorra submersa completa
  {
    const x = 720, z = 340;
    paintDisc(x, z, 34, 4, 0.88);
    paintDisc(x, z, 18, 2, 0.65);
    add('swamp', 'temple', 'vinish:v_stone_church', x, z - 22.0, { rotY: 0, sinkY: 0.45, tintMode: 'weathered', name: 'Templo Afundado do Pântano' });
    buildDungeonComplex('swamp', 'templedung', x, z + 1.0, {
      theme: 'swamp',
      scale: 1.4,
      tintHex: '#72856f',
      entranceName: 'Pórtico Submerso do Templo'
    });
    add('swamp', 'temple', 'halloween:tree_dead_large_decorated', x - 20.0, z + 14.0, { rotY: 0.4 });
    add('swamp', 'temple', 'halloween:tree_dead_large', x + 20.0, z + 14.0, { rotY: -0.6 });
    add('swamp', 'temple', 'halloween:post_skull', x - 7.5, z + 17.5, { rotY: 0.2 });
    add('swamp', 'temple', 'halloween:post_skull', x + 7.5, z + 17.5, { rotY: -0.2 });
    add('swamp', 'temple', 'medieval:waterplant_B', x + 18.5, z + 18.0, { rotY: 0.5, collision: false });
  }

  // 3D2. NOVA FORTALEZA DO PÂNTANO: Forte do Charco Negro (855, 85) — ilha fortificada no charco leste
  {
    const x = 855, z = 85;
    sculptPlateau(x, z, 24, 38, 1.15);
    paintDisc(x, z, 32, 2, 0.78);
    paintDisc(x, z, 18, 3, 0.68);
    buildFortressWalls('swamp', 'bmfort', x, z, 22, 20, {
      gateSide: 'south',
      gateName: 'Portão do Forte do Charco Negro',
      tintMode: 'weathered',
      ruined: true
    });
    add('swamp', 'bmfort', 'vinish:v_tithe_barn', x - 11.0, z - 9.0, { rotY: 0.35, tintMode: 'weathered', name: 'Quartel do Charco Negro' });
    add('swamp', 'bmfort', 'vinish:v_smithy', x + 11.5, z - 8.5, { rotY: -0.45, tintMode: 'weathered' });
    add('swamp', 'bmfort', 'shuriken:s_half_timbered_townhouse', x - 11.0, z + 7.5, { rotY: 1.4, tintMode: 'weathered' });
    add('swamp', 'bmfort', 'shuriken:s_knights_tent_camp', x + 10.5, z + 7.5, { rotY: -1.4, tintMode: 'weathered' });
    add('swamp', 'bmfort', 'medieval:well', x, z - 1.0, { rotY: 0.3 });
    add('swamp', 'bmfort', 'shuriken:s_weapon_rack', x - 5.5, z + 9.5, { rotY: 0.4, tintMode: 'weathered' });
    add('swamp', 'bmfort', 'dungeon:crates_stacked', x + 6.5, z + 10.0, { rotY: 0.8, scale: 1.15 });
    add('swamp', 'bmfort', 'halloween:tree_dead_large', x - 27.0, z - 14.0, { rotY: 0.6 });
    add('swamp', 'bmfort', 'halloween:tree_dead_large_decorated', x + 27.0, z + 14.0, { rotY: -0.7 });
  }

  // 3D3. NOVA MASMORRA DO PÂNTANO: Cripta Submersa das Névoas (865, 455)
  {
    const x = 865, z = 455;
    sculptPlateau(x, z, 20, 34, 0.75);
    paintDisc(x, z, 30, 4, 0.85);
    paintDisc(x, z, 18, 2, 0.72);
    buildDungeonComplex('swamp', 'mistcrypt', x, z, {
      theme: 'swamp',
      scale: 1.45,
      tintHex: '#6c7e6a',
      entranceName: 'Portal da Cripta das Névoas'
    });
    add('swamp', 'mistcrypt', 'halloween:arch_gate', x, z + 20.0, { rotY: 0, scale: 1.65 });
    add('swamp', 'mistcrypt', 'halloween:crypt', x - 19.0, z + 11.0, { rotY: 0.55, scale: 1.55 });
    add('swamp', 'mistcrypt', 'halloween:grave_A_destroyed', x + 14.5, z + 16.0, { rotY: -0.3 });
    add('swamp', 'mistcrypt', 'halloween:gravestone', x - 11.5, z + 17.0, { rotY: 0.25 });
    add('swamp', 'mistcrypt', 'halloween:tree_dead_large_decorated', x + 19.0, z + 12.0, { rotY: -0.5 });
  }

  // 3E. Posto Avançado do Charco (610, -60) & Refúgio dos Pescadores (480, 410) & Ilha de Totens (680, 145)
  {
    const x = 610, z = -60;
    paintDisc(x, z, 20, 4, 0.72);
    paintDisc(x, z, 11, 1, 0.65);
    add('swamp', 'outpost', 'shuriken:s_wall_tower', x - 9.0, z - 6.5, { rotY: 0.4, tintMode: 'weathered', name: 'Torre do Charco' });
    add('swamp', 'outpost', 'shuriken:s_wall_straight', x - 2.0, z - 9.0, { rotY: 0.1, tintMode: 'weathered' });
    add('swamp', 'outpost', 'shuriken:s_knights_tent_camp', x + 8.5, z + 4.5, { rotY: -1.1, tintMode: 'weathered' });
    add('swamp', 'outpost', 'vinish:v_thatched_cottage', x - 8.5, z + 9.0, { rotY: 1.2, tintMode: 'weathered' });
    add('swamp', 'outpost', 'dungeon:barrier', x + 7.5, z - 5.5, { rotY: 1.35, scale: 1.2 });
    add('swamp', 'outpost', 'dungeon:crates_stacked', x + 1.0, z + 7.5, { rotY: 0.9, scale: 1.1 });
    add('swamp', 'outpost', 'shuriken:s_weapon_rack', x + 3.5, z - 2.5, { rotY: -0.4, tintMode: 'weathered' });
    add('swamp', 'outpost', 'shuriken:s_banner_pole', x - 5.0, z - 3.5, { rotY: 0.2, tintMode: 'weathered' });
  }
  {
    const x = 480, z = 410;
    paintDisc(x, z, 18, 4, 0.85);
    add('swamp', 'fisher', 'vinish:v_thatched_cottage', x - 8.0, z - 6.0, { rotY: 0.85, rotZ: 0.05, sinkY: 0.2, tintMode: 'weathered', name: 'Cabana Alagada' });
    add('swamp', 'fisher', 'vinish:v_granary', x + 9.0, z + 5.0, { rotY: -1.9, sinkY: 0.18, tintMode: 'weathered' });
    add('swamp', 'fisher', 'dungeon:wall_broken', x + 7.0, z - 8.5, { rotY: -0.5, scale: 1.3, tintHex: '#738270' });
    add('swamp', 'fisher', 'shuriken:s_hay_cart', x - 6.0, z + 7.5, { rotY: 0.4, rotZ: 0.14, sinkY: 0.2, tintMode: 'weathered' });
    add('swamp', 'fisher', 'dungeon:barrel_large', x + 2.0, z + 2.0, { rotY: 0.6, scale: 1.1 });
    add('swamp', 'fisher', 'halloween:tree_dead_medium', x - 14.0, z + 2.0, { rotY: 0.8 });
  }
  {
    const x = 680, z = 145;
    paintDisc(x, z, 16, 4, 0.88);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      add('swamp', 'totem', 'halloween:post_skull', x + Math.cos(ang) * 9.5, z + Math.sin(ang) * 9.5, { rotY: ang, scale: 1.55, name: 'Totem do Pântano' });
    }
    add('swamp', 'totem', 'halloween:shrine_candles', x, z - 3.5, { rotY: 0, scale: 1.5 });
    add('swamp', 'totem', 'halloween:ribcage', x + 4.5, z + 4.0, { rotY: 0.6, scale: 1.4 });
    add('swamp', 'totem', 'halloween:tree_dead_large_decorated', x - 12.5, z - 7.0, { rotY: 0.5 });
    add('swamp', 'totem', 'dungeon:chest', x - 4.0, z - 5.0, { rotY: 0.4, scale: 1.1 });
  }

  // Cenas de estrada no Pântano (Marco/Cais 210,82; Capela Afundada 540,355; Alquimistas 565,70)
  add('swamp', 'roadscene', 'shuriken:s_signpost', 206, 77, { rotY: 0.4, tintMode: 'weathered', name: 'Placa do Pântano das Sombras' });
  add('swamp', 'roadscene', 'dungeon:floor_wood_large_dark', 214, 86, { rotY: 0.3, scale: 1.4, collision: false, tintHex: '#727f6e' });
  add('swamp', 'roadscene', 'dungeon:crates_stacked', 217, 84, { rotY: 0.8, scale: 1.1, tintHex: '#738270' });
  add('swamp', 'roadscene', 'halloween:post_lantern', 209, 86, { rotY: -0.4 });
  add('swamp', 'roadscene', 'shuriken:s_village_chapel', 540, 355, { rotY: 0.6, rotZ: 0.08, sinkY: 0.55, tintMode: 'weathered', name: 'Capela Afundada do Lodo' });
  add('swamp', 'roadscene', 'halloween:gravestone', 532, 362, { rotY: 0.3 });
  add('swamp', 'roadscene', 'halloween:grave_A_destroyed', 546, 364, { rotY: -0.2 });
  add('swamp', 'roadscene', 'medieval:tent', 565, 70, { rotY: 0.8, tintMode: 'weathered', name: 'Acampamento de Alquimistas do Charco' });
  add('swamp', 'roadscene', 'dungeon:table_small', 561, 74, { rotY: 0.4, scale: 1.15 });
  add('swamp', 'roadscene', 'dungeon:bottle_A_green', 561, 74, { rotY: 0.2, scale: 1.4, collision: false });

  // =========================================================================
  // 4. MONTANHAS DE FERRO — PEDRAFERRO, KHAZ-IRON, MINA FERRO-NEGRO & GELOVALE
  // =========================================================================

  // 4A. Acampamento da Mina Desabada (165, -320)
  {
    const x = 165, z = -320;
    paintDisc(x, z, 20, 2, 0.74);
    add('mountains', 'mine', 'dungeon:wall_open_scaffold', x - 4.0, z - 8.5, { rotY: 0.15, scale: 1.45, tintHex: '#9ba2ab', name: 'Boca da Mina Desabada' });
    add('mountains', 'mine', 'dungeon:wall_doorway_scaffold', x + 1.5, z - 9.5, { rotY: 0.15, scale: 1.45, tintHex: '#8d949e' });
    add('mountains', 'mine', 'dungeon:rubble_large', x + 2.5, z - 6.0, { rotY: 0.7, scale: 1.45, tintHex: '#8a9099' });
    add('mountains', 'mine', 'medieval:rock_single_A', x - 11.5, z - 9.5, { rotY: 0.4, scale: 1.65 });
    add('mountains', 'mine', 'medieval:rock_single_B', x + 10.5, z - 9.0, { rotY: -0.8, scale: 1.55 });
    add('mountains', 'mine', 'shuriken:s_knights_tent_camp', x - 9.5, z + 6.5, { rotY: 0.8, tintMode: 'weathered' });
    add('mountains', 'mine', 'shuriken:s_hay_cart', x + 7.5, z + 4.0, { rotY: 1.6, tintMode: 'weathered', name: 'Carroça de Minério' });
    add('mountains', 'mine', 'medieval:resource_stone', x + 8.0, z - 2.0, { rotY: 0.5, scale: 1.2 });
    add('mountains', 'mine', 'medieval:scaffolding', x - 9.0, z - 3.5, { rotY: 0.4 });
    add('mountains', 'mine', 'medieval:wheelbarrow', x + 3.5, z + 2.5, { rotY: 1.1 });
    add('mountains', 'mine', 'dungeon:crates_stacked', x - 3.0, z + 8.5, { rotY: 0.5, scale: 1.1 });
  }

  // 4B. CIDADE MINERADORA DE PEDRAFERRO (260, -490) — grande cidade fortificada das montanhas
  //     (Respeita Doran em 256, -486 e guarnição em 274, -482)
  {
    const x = 260, z = -490;
    sculptPlateau(x, z, 32, 48, 0.55);
    paintDisc(x, z, 40, 2, 0.76);
    paintRect(x, z, 24, 6, 3, 0.78);
    paintRect(x, z, 6, 24, 3, 0.78);
    paintDisc(x, z, 15, 3, 0.82);

    // Núcleo de forjas, estalagem, taverna, sobrados, igreja de pedra e depósitos
    add('mountains', 'pedraferro', 'vinish:v_smithy', x - 17.0, z - 12.5, { rotY: 0.55, tintMode: 'weathered', name: 'Grande Forja de Pedraferro' });
    add('mountains', 'pedraferro', 'shuriken:s_blacksmith_workshop', x + 17.0, z - 13.5, { rotY: -0.65, tintMode: 'weathered', name: 'Oficina dos Mineradores' });
    add('mountains', 'pedraferro', 'vinish:v_village_inn', x - 18.5, z + 14.0, { rotY: 1.45, tintMode: 'weathered', name: 'Estalagem do Minério' });
    add('mountains', 'pedraferro', 'shuriken:s_half_timbered_townhouse', x + 18.0, z + 14.5, { rotY: -2.2, tintMode: 'weathered', name: 'Casa da Guilda de Ferro' });
    add('mountains', 'pedraferro', 'vinish:v_stone_church', x + 0.5, z - 27.5, { rotY: 0, tintMode: 'weathered', name: 'Capela da Montanha' });
    add('mountains', 'pedraferro', 'shuriken:s_half_timbered_tavern', x - 27.5, z + 1.0, { rotY: 1.55, tintMode: 'weathered', name: 'Taverna da Bigorna' });
    add('mountains', 'pedraferro', 'vinish:v_tithe_barn', x + 28.5, z - 1.5, { rotY: -1.55, tintMode: 'weathered', name: 'Grande Depósito de Ferro' });
    add('mountains', 'pedraferro', 'vinish:v_half_timbered_house', x - 18.0, z - 25.0, { rotY: 0.35, tintMode: 'weathered' });
    add('mountains', 'pedraferro', 'shuriken:s_storybook_cottage', x + 18.5, z - 24.5, { rotY: -0.35, tintMode: 'weathered' });
    add('mountains', 'pedraferro', 'vinish:v_stable', x - 12.0, z + 26.5, { rotY: 3.1, tintMode: 'weathered' });
    add('mountains', 'pedraferro', 'vinish:v_granary', x + 13.5, z + 26.5, { rotY: 3.0, tintMode: 'weathered' });

    // Portão sul da cidade e torres defensivas
    add('mountains', 'pedraferro', 'shuriken:s_wall_gate', x, z + 32.0, { rotY: 0, tintMode: 'weathered', name: 'Portão Sul de Pedraferro' });
    add('mountains', 'pedraferro', 'shuriken:s_wall_tower', x - 24.0, z + 30.0, { rotY: 0.25, tintMode: 'weathered' });
    add('mountains', 'pedraferro', 'shuriken:s_wall_tower', x + 24.0, z + 30.0, { rotY: -0.25, tintMode: 'weathered' });
    add('mountains', 'pedraferro', 'shuriken:s_wall_straight', x - 12.5, z + 31.5, { rotY: 0, tintMode: 'weathered' });
    add('mountains', 'pedraferro', 'shuriken:s_wall_straight', x + 12.5, z + 31.5, { rotY: 0, tintMode: 'weathered' });

    // Entrada da mina da cidade + barracas + carroças
    add('mountains', 'pedraferro', 'dungeon:wall_open_scaffold', x - 33.5, z - 12.5, { rotY: 1.55, scale: 1.55, tintHex: '#939aa3', name: 'Galeria da Mina de Pedraferro' });
    add('mountains', 'pedraferro', 'medieval:resource_stone', x - 26.5, z - 11.5, { rotY: 0.3, scale: 1.25 });
    add('mountains', 'pedraferro', 'medieval:resource_stone', x + 11.5, z - 2.5, { rotY: 1.2, scale: 1.15 });
    add('mountains', 'pedraferro', 'shuriken:s_merchant_wagon', x + 6.0, z + 11.5, { rotY: 0.5, tintMode: 'weathered' });
    add('mountains', 'pedraferro', 'shuriken:s_produce_stall', x - 9.5, z - 5.5, { rotY: 0.6 });
    add('mountains', 'pedraferro', 'shuriken:s_weapon_rack', x + 8.5, z - 7.5, { rotY: -0.3, tintMode: 'weathered' });
    for (const [lx, lz] of [[-6, -8], [7, 4], [-8, 12], [8, -14]]) {
      add('mountains', 'pedraferro', 'shuriken:s_lantern_post', x + lx, z + lz, { rotY: 0.4, tintMode: 'weathered' });
    }
    add('mountains', 'pedraferro', 'medieval:fence_stone', x - 28.0, z + 17.5, { rotY: Math.PI / 2 });
    add('mountains', 'pedraferro', 'medieval:fence_stone', x + 28.0, z + 17.5, { rotY: Math.PI / 2 });
  }

  // 4C. Passo da Mina do Leste (415, -455)
  {
    const x = 415, z = -455;
    paintDisc(x, z, 20, 2, 0.74);
    add('mountains', 'eastpass', 'shuriken:s_wall_tower', x - 9.0, z - 7.0, { rotY: 0.3, tintMode: 'weathered', name: 'Torre do Passo Leste' });
    add('mountains', 'eastpass', 'shuriken:s_wall_straight', x - 2.0, z - 9.5, { rotY: 0.15, tintMode: 'weathered' });
    add('mountains', 'eastpass', 'dungeon:wall_open_scaffold', x + 9.0, z - 6.5, { rotY: -0.5, scale: 1.4, tintHex: '#949ca6' });
    add('mountains', 'eastpass', 'medieval:resource_stone', x + 7.5, z + 2.5, { rotY: 0.4, scale: 1.25 });
    add('mountains', 'eastpass', 'shuriken:s_hay_cart', x - 5.5, z + 6.5, { rotY: 1.1, tintMode: 'weathered' });
    add('mountains', 'eastpass', 'medieval:tent', x + 4.5, z + 8.5, { rotY: -0.8, tintMode: 'weathered' });
    add('mountains', 'eastpass', 'medieval:rock_single_A', x + 14.0, z - 4.0, { rotY: 0.7, scale: 1.5 });
  }

  // 4C2. NOVA MASMORRA / MINA MODULAR: Mina Profunda de Ferro-Negro (685, -530)
  {
    const x = 685, z = -530;
    sculptMound(x, z - 20, 24, 3.6);
    paintDisc(x, z, 36, 2, 0.86);
    buildDungeonComplex('mountains', 'blackiron', x, z, {
      theme: 'mine',
      scale: 1.5,
      tintHex: '#8d95a0',
      entranceName: 'Grande Portal da Mina Ferro-Negro'
    });
    add('mountains', 'blackiron', 'medieval:rock_single_A', x - 21.0, z - 12.0, { rotY: 0.4, scale: 2.2 });
    add('mountains', 'blackiron', 'medieval:rock_single_B', x + 21.0, z - 12.0, { rotY: -0.6, scale: 2.2 });
    add('mountains', 'blackiron', 'medieval:scaffolding', x - 15.0, z + 16.0, { rotY: 0.4 });
    add('mountains', 'blackiron', 'shuriken:s_hay_cart', x + 13.0, z + 17.5, { rotY: -0.5, tintMode: 'weathered' });
    add('mountains', 'blackiron', 'shuriken:s_knights_tent_camp', x - 18.0, z + 21.0, { rotY: 0.7, tintMode: 'weathered' });
    add('mountains', 'blackiron', 'shuriken:s_blacksmith_workshop', x + 20.0, z + 12.0, { rotY: -1.4, tintMode: 'weathered', name: 'Fundição da Mina' });
  }

  // 4D. Fortaleza de Khaz-Iron (520, -740) — cidadela monumental das montanhas
  {
    const x = 520, z = -740;
    sculptPlateau(x, z, 30, 48, 1.45);
    paintDisc(x, z, 42, 2, 0.82);
    paintDisc(x, z, 24, 3, 0.75);
    buildFortressWalls('mountains', 'khaz', x, z, 25, 23, {
      gateSide: 'south',
      gateName: 'Portão Monumental de Khaz-Iron',
      tintMode: 'weathered'
    });
    // Interior da cidadela com grande salão, forja real, oficinas e pátio de armas
    add('mountains', 'khaz', 'vinish:v_stone_church', x, z - 15.5, { rotY: 0, tintMode: 'weathered', name: 'Grande Cidadela de Khaz-Iron' });
    add('mountains', 'khaz', 'vinish:v_smithy', x - 14.5, z - 10.5, { rotY: 0.4, tintMode: 'weathered', name: 'Forja Real de Khaz-Iron' });
    add('mountains', 'khaz', 'vinish:v_tithe_barn', x + 14.5, z - 10.5, { rotY: -0.35, tintMode: 'weathered', name: 'Salão das Armas' });
    add('mountains', 'khaz', 'shuriken:s_blacksmith_workshop', x - 14.5, z + 7.5, { rotY: 1.4, tintMode: 'weathered' });
    add('mountains', 'khaz', 'shuriken:s_half_timbered_townhouse', x + 14.5, z + 8.0, { rotY: -1.45, tintMode: 'weathered' });
    add('mountains', 'khaz', 'shuriken:s_siege_catapult', x - 15.0, z + 28.5, { rotY: 0.2, tintMode: 'weathered' });
    add('mountains', 'khaz', 'shuriken:s_siege_catapult', x + 15.0, z + 28.5, { rotY: -0.2, tintMode: 'weathered' });
    add('mountains', 'khaz', 'dungeon:stairs_wide', x, z - 1.5, { rotY: 0, scale: 1.5, collision: false, tintHex: '#9da5b0' });
    add('mountains', 'khaz', 'dungeon:pillar_decorated', x - 7.5, z - 5.5, { rotY: 0, scale: 1.65, tintHex: '#9da5b0' });
    add('mountains', 'khaz', 'dungeon:pillar_decorated', x + 7.5, z - 5.5, { rotY: 0, scale: 1.65, tintHex: '#9da5b0' });
    add('mountains', 'khaz', 'dungeon:banner_triple_blue', x - 7.0, z - 13.0, { rotY: 0, scale: 1.35, collision: false });
    add('mountains', 'khaz', 'dungeon:banner_triple_blue', x + 7.0, z - 13.0, { rotY: 0, scale: 1.35, collision: false });
    add('mountains', 'khaz', 'shuriken:s_weapon_rack', x - 6.0, z + 13.0, { rotY: 0.4, tintMode: 'weathered' });
    add('mountains', 'khaz', 'shuriken:s_weapon_rack', x + 6.0, z + 13.0, { rotY: -0.4, tintMode: 'weathered' });
  }

  // 4D2. NOVA VILA ALPINA NEVADA: Vila Alpina de Gelovale (745, -830)
  {
    const x = 745, z = -830;
    paintDisc(x, z, 36, 7, 0.9);
    paintDisc(x, z, 15, 3, 0.55);
    add('mountains', 'gelovale', 'shuriken:s_half_timbered_tavern', x - 14.5, z - 12.0, { rotY: 0.55, tintMode: 'weathered', name: 'Taverna do Urso Branco' });
    add('mountains', 'gelovale', 'vinish:v_smithy', x + 14.5, z - 12.0, { rotY: -0.65, tintMode: 'weathered', name: 'Forja de Gelovale' });
    add('mountains', 'gelovale', 'vinish:v_half_timbered_house', x - 15.5, z + 12.0, { rotY: 2.1, tintMode: 'weathered' });
    add('mountains', 'gelovale', 'shuriken:s_storybook_cottage', x + 15.5, z + 12.0, { rotY: -2.1, tintMode: 'weathered' });
    add('mountains', 'gelovale', 'vinish:v_thatched_cottage', x, z - 20.5, { rotY: 0, tintMode: 'weathered' });
    add('mountains', 'gelovale', 'vinish:v_granary', x - 22.0, z + 1.0, { rotY: 1.45, tintMode: 'weathered' });
    add('mountains', 'gelovale', 'shuriken:s_wall_tower', x + 23.0, z + 2.0, { rotY: -0.4, tintMode: 'weathered', name: 'Torre de Vigia de Gelovale' });
    add('mountains', 'gelovale', 'medieval:well', x, z, { rotY: 0.2 });
    add('mountains', 'gelovale', 'shuriken:s_firewood', x - 6.5, z + 5.5, { rotY: 0.4 });
    add('mountains', 'gelovale', 'shuriken:s_hay_cart', x + 7.5, z + 4.5, { rotY: -0.8, tintMode: 'weathered' });
    add('mountains', 'gelovale', 'shuriken:s_lantern_post', x - 5.5, z - 5.5, { rotY: 0.3 });
    add('mountains', 'gelovale', 'shuriken:s_lantern_post', x + 6.5, z - 4.5, { rotY: -0.3 });
    add('mountains', 'gelovale', 'medieval:rock_single_A', x - 24.0, z - 16.0, { rotY: 0.8, scale: 1.6 });
    add('mountains', 'gelovale', 'medieval:rock_single_B', x + 25.0, z - 14.0, { rotY: -0.5, scale: 1.6 });
  }

  // 4E. Torre do Cume Gelado (160, -860) & Mosteiro do Pico Nevado (115, -960)
  {
    const x = 160, z = -860;
    paintDisc(x, z, 24, 7, 0.88);
    add('mountains', 'frost', 'shuriken:s_wall_tower', x, z - 5.5, { rotY: 0.3, tintMode: 'weathered', name: 'Torre do Cume Gelado' });
    add('mountains', 'frost', 'dungeon:wall_cracked', x - 9.5, z + 4.0, { rotY: 0.55, scale: 1.4, tintHex: '#b4c2d4' });
    add('mountains', 'frost', 'dungeon:wall_broken', x + 9.5, z + 4.0, { rotY: -0.45, scale: 1.4, tintHex: '#b4c2d4' });
    add('mountains', 'frost', 'dungeon:pillar', x - 8.0, z - 8.5, { rotY: 0.2, scale: 1.45, tintHex: '#b4c2d4' });
    add('mountains', 'frost', 'dungeon:pillar', x + 8.0, z - 8.5, { rotY: -0.2, scale: 1.45, tintHex: '#b4c2d4' });
    add('mountains', 'frost', 'medieval:tent', x + 9.5, z + 10.5, { rotY: -1.2, tintMode: 'weathered' });
    add('mountains', 'frost', 'medieval:rock_single_A', x - 14.5, z - 4.0, { rotY: 0.8, scale: 1.55 });
    add('mountains', 'frost', 'medieval:rock_single_B', x + 15.0, z - 3.5, { rotY: -0.6, scale: 1.5 });
  }
  {
    const x = 115, z = -960;
    sculptPlateau(x, z, 22, 36, 1.3);
    paintDisc(x, z, 36, 7, 0.92);
    paintRect(x, z, 14, 16, 2, 0.65);
    add('mountains', 'snowmon', 'vinish:v_stone_church', x, z - 15.0, { rotY: 0, tintMode: 'weathered', name: 'Mosteiro do Pico Nevado' });
    add('mountains', 'snowmon', 'shuriken:s_village_chapel', x - 16.5, z - 2.0, { rotY: Math.PI / 2, tintMode: 'weathered' });
    add('mountains', 'snowmon', 'vinish:v_village_inn', x + 16.5, z - 2.0, { rotY: -Math.PI / 2, tintMode: 'weathered', name: 'Refúgio dos Monges da Neve' });
    add('mountains', 'snowmon', 'dungeon:wall_arched', x - 10.0, z + 10.5, { rotY: 0, scale: 1.5, tintHex: '#b5c3d6' });
    add('mountains', 'snowmon', 'dungeon:wall_arched', x + 10.0, z + 10.5, { rotY: 0, scale: 1.5, tintHex: '#b5c3d6' });
    add('mountains', 'snowmon', 'dungeon:stairs_wide', x, z + 12.0, { rotY: 0, scale: 1.45, collision: false, tintHex: '#b5c3d6' });
    add('mountains', 'snowmon', 'halloween:arch', x, z + 18.5, { rotY: 0, scale: 1.65, name: 'Pórtico do Mosteiro Nevado' });
    add('mountains', 'snowmon', 'halloween:shrine_candles', x, z - 3.0, { rotY: 0, scale: 1.5 });
    add('mountains', 'snowmon', 'halloween:crypt', x - 19.5, z + 12.0, { rotY: 0.45, scale: 1.45 });
    add('mountains', 'snowmon', 'medieval:mountain_B', x - 24.0, z - 18.0, { rotY: 0.5, scale: 1.45 });
    add('mountains', 'snowmon', 'medieval:mountain_C', x + 24.0, z - 18.0, { rotY: -0.6, scale: 1.45 });
  }

  // 4F. Caverna do Penhasco de Ferro (360, -820) & Covil da Caverna Gelada (255, -920)
  {
    const x = 360, z = -820;
    paintDisc(x, z, 20, 2, 0.78);
    add('mountains', 'cave', 'dungeon:wall_doorway', x, z - 8.5, { rotY: 0, scale: 1.75, tintHex: '#8d949e', name: 'Entrada da Caverna de Ferro' });
    add('mountains', 'cave', 'dungeon:wall_arched', x - 6.5, z - 7.5, { rotY: 0.4, scale: 1.55, tintHex: '#8d949e' });
    add('mountains', 'cave', 'dungeon:wall_arched', x + 6.5, z - 7.5, { rotY: -0.4, scale: 1.55, tintHex: '#8d949e' });
    add('mountains', 'cave', 'medieval:rock_single_A', x - 12.0, z - 6.5, { rotY: 0.6, scale: 1.9 });
    add('mountains', 'cave', 'medieval:rock_single_B', x + 12.0, z - 6.5, { rotY: -0.5, scale: 1.85 });
    add('mountains', 'cave', 'dungeon:wall_open_scaffold', x - 5.0, z + 2.5, { rotY: 0.7, scale: 1.3, tintHex: '#939aa3' });
    add('mountains', 'cave', 'dungeon:rubble_large', x + 7.5, z + 3.5, { rotY: 1.1, scale: 1.4 });
    add('mountains', 'cave', 'dungeon:crates_stacked', x - 6.5, z + 8.0, { rotY: 0.4, scale: 1.1 });
  }
  {
    const x = 255, z = -920;
    paintDisc(x, z, 20, 7, 0.9);
    add('mountains', 'icelair', 'dungeon:wall_doorway', x, z - 8.0, { rotY: 0, scale: 1.8, tintHex: '#a5b5c9', name: 'Covil da Caverna Gelada' });
    add('mountains', 'icelair', 'medieval:rock_single_A', x - 11.0, z - 6.5, { rotY: 0.5, scale: 2.0 });
    add('mountains', 'icelair', 'medieval:rock_single_B', x + 11.0, z - 6.5, { rotY: -0.6, scale: 2.0 });
    add('mountains', 'icelair', 'halloween:ribcage', x - 4.5, z + 3.0, { rotY: 0.8, scale: 1.65 });
    add('mountains', 'icelair', 'halloween:ribcage', x + 5.0, z + 5.5, { rotY: -0.5, scale: 1.45 });
    add('mountains', 'icelair', 'halloween:post_skull', x - 7.5, z + 6.5, { rotY: 0.3 });
    add('mountains', 'icelair', 'dungeon:chest_gold', x + 1.0, z - 2.0, { rotY: 0.2, scale: 1.2 });
  }

  // Descobertas de estrada nas Montanhas de Ferro
  add('mountains', 'roadscene', 'dungeon:wall_broken', 436, -286, { rotY: 0.5, scale: 1.45, tintHex: '#8d949c', name: 'Guarita do Passo Leste' });
  add('mountains', 'roadscene', 'medieval:tent', 450, -274, { rotY: -0.9, tintMode: 'weathered' });
  add('mountains', 'roadscene', 'shuriken:s_firewood', 446, -282, { rotY: 0.4, tintMode: 'weathered' });
  add('mountains', 'roadscene', 'medieval:rock_single_D', 432, -278, { rotY: 1.1, scale: 1.4 });

  add('mountains', 'roadscene', 'dungeon:pillar', 368, -606, { rotY: 0.4, scale: 1.4, tintHex: '#9ba2ab' });
  add('mountains', 'roadscene', 'medieval:resource_stone', 382, -596, { rotY: 0.7, scale: 1.25 });
  add('mountains', 'roadscene', 'shuriken:s_lantern_post', 378, -604, { rotY: -0.3, tintMode: 'weathered' });
  add('mountains', 'roadscene', 'medieval:rock_single_A', 364, -598, { rotY: 0.6, scale: 1.45 });

  // Cemitério dos Mineiros Caídos (345, -545)
  add('mountains', 'roadscene', 'halloween:shrine_candles', 345, -550, { rotY: 0.2, scale: 1.4, name: 'Memorial dos Mineiros Caídos' });
  add('mountains', 'roadscene', 'halloween:gravestone', 340, -544, { rotY: 0.1 });
  add('mountains', 'roadscene', 'halloween:grave_A', 346, -542, { rotY: -0.15 });
  add('mountains', 'roadscene', 'halloween:gravemarker_A', 351, -545, { rotY: 0.2 });

  // Guarita do Cânion Norte (310, -355) & Acampamento de Garimpeiros (555, -390)
  add('mountains', 'roadscene', 'shuriken:s_wall_tower', 310, -355, { rotY: 0.4, tintMode: 'weathered', name: 'Guarita do Cânion Norte' });
  add('mountains', 'roadscene', 'shuriken:s_banner_pole', 306, -349, { rotY: 0.2, tintMode: 'weathered' });
  add('mountains', 'roadscene', 'medieval:tent', 555, -390, { rotY: 0.7, tintMode: 'weathered', name: 'Acampamento de Garimpeiros' });
  add('mountains', 'roadscene', 'medieval:resource_stone', 562, -386, { rotY: 0.3, scale: 1.3 });
  add('mountains', 'roadscene', 'medieval:wheelbarrow', 559, -394, { rotY: 1.1 });
}
