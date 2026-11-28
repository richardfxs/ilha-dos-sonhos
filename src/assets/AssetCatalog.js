/**
 * Catálogo completo e declarativo dos 40 modelos GLB originais:
 * - 14 da Vinish.dev (escala métrica 1.0, CC BY 4.0)
 * - 26 da Shuriken Studio (escala normalizada de studs para metros: 0.34–0.38)
 */
export const ASSET_CATALOG = {
  // === VINISH.DEV (14 modelos) ===
  v_dovecote: {
    pack: 'vinish', file: 'dovecote.glb', scale: 1.0,
    mergeStatic: false, radius: 2.8, credit: 'Dovecote (vinish.dev, CC BY 4.0)'
  },
  v_gatehouse: {
    pack: 'vinish', file: 'gatehouse.glb', scale: 1.0,
    mergeStatic: false, radius: 0, credit: 'Gatehouse (vinish.dev, CC BY 4.0)',
    // Portão possui vão central: registra dois pilares laterais em vez de bloco único
    splitPillars: [{ dx: -3.9, dz: 0, r: 1.9 }, { dx: 3.9, dz: 0, r: 1.9 }]
  },
  v_granary: {
    pack: 'vinish', file: 'granary.glb', scale: 1.0,
    mergeStatic: false, radius: 2.5, credit: 'Granary (vinish.dev, CC BY 4.0)'
  },
  v_half_timbered_house: {
    pack: 'vinish', file: 'half-timbered-house.glb', scale: 1.0,
    mergeStatic: false, radius: 3.6, credit: 'Half-Timbered House (vinish.dev, CC BY 4.0)'
  },
  v_market_cross: {
    pack: 'vinish', file: 'market-cross.glb', scale: 1.0,
    mergeStatic: false, radius: 1.8, credit: 'Market Cross (vinish.dev, CC BY 4.0)'
  },
  v_post_windmill: {
    pack: 'vinish', file: 'post-windmill.glb', scale: 1.0,
    mergeStatic: false, radius: 3.6, animPart: 'Sails', animAxis: 'z', animSpeed: 0.55,
    credit: 'Post Windmill (vinish.dev, CC BY 4.0)'
  },
  v_smithy: {
    pack: 'vinish', file: 'smithy.glb', scale: 1.0,
    mergeStatic: false, radius: 3.6, credit: 'Smithy (vinish.dev, CC BY 4.0)'
  },
  v_stable: {
    pack: 'vinish', file: 'stable.glb', scale: 1.0,
    mergeStatic: false, radius: 4.1, credit: 'Stable (vinish.dev, CC BY 4.0)'
  },
  v_stocks: {
    pack: 'vinish', file: 'stocks.glb', scale: 1.0,
    mergeStatic: false, radius: 1.1, credit: 'Stocks (vinish.dev, CC BY 4.0)'
  },
  v_stone_church: {
    pack: 'vinish', file: 'stone-church.glb', scale: 1.0,
    mergeStatic: false, radius: 6.2, credit: 'Stone Church (vinish.dev, CC BY 4.0)'
  },
  v_thatched_cottage: {
    pack: 'vinish', file: 'thatched-cottage.glb', scale: 1.0,
    mergeStatic: false, radius: 3.4, credit: 'Thatched Cottage (vinish.dev, CC BY 4.0)'
  },
  v_tithe_barn: {
    pack: 'vinish', file: 'tithe-barn.glb', scale: 1.0,
    mergeStatic: false, radius: 6.4, credit: 'Tithe Barn (vinish.dev, CC BY 4.0)'
  },
  v_village_inn: {
    pack: 'vinish', file: 'village-inn.glb', scale: 1.0,
    mergeStatic: false, radius: 4.6, credit: 'Village Inn (vinish.dev, CC BY 4.0)'
  },
  v_water_mill: {
    pack: 'vinish', file: 'water-mill.glb', scale: 1.0,
    mergeStatic: false, radius: 4.5, animPart: 'Mill_Wheel', animAxis: 'x', animSpeed: 1.05,
    credit: 'Water Mill (vinish.dev, CC BY 4.0)'
  },

  // === SHURIKEN STUDIO (26 modelos) ===
  s_archery_range: {
    pack: 'shuriken', file: 'archery-range-set.glb', scale: 0.35,
    mergeStatic: true, radius: 3.2
  },
  s_blacksmith_workshop: {
    pack: 'shuriken', file: 'blacksmith-workshop.glb', scale: 0.36,
    mergeStatic: true, radius: 4.2
  },
  s_castle_gatehouse: {
    pack: 'shuriken', file: 'castle-gatehouse.glb', scale: 0.34,
    mergeStatic: true, radius: 0,
    splitPillars: [{ dx: -4.4, dz: 0, r: 2.3 }, { dx: 4.4, dz: 0, r: 2.3 }]
  },
  s_cloth_stall: {
    pack: 'shuriken', file: 'cloth-merchant-stall.glb', scale: 0.36,
    mergeStatic: true, radius: 1.8
  },
  s_farm_sacks_kit: {
    pack: 'shuriken', file: 'farm-sacks-and-bales.glb', scale: 0.36,
    mergeStatic: true, isKit: true, radius: 1.1
  },
  s_fish_stall: {
    pack: 'shuriken', file: 'fishmongers-market-stall.glb', scale: 0.36,
    mergeStatic: true, radius: 2.0
  },
  s_half_timbered_tavern: {
    pack: 'shuriken', file: 'half-timbered-tavern.glb', scale: 0.38,
    mergeStatic: true, radius: 4.6
  },
  s_half_timbered_townhouse: {
    pack: 'shuriken', file: 'half-timbered-townhouse.glb', scale: 0.36,
    mergeStatic: true, radius: 3.1
  },
  s_knights_tent_camp: {
    pack: 'shuriken', file: 'knights-tent-camp.glb', scale: 0.36,
    mergeStatic: true, radius: 3.4
  },
  s_banners_kit: {
    pack: 'shuriken', file: 'medieval-banners-set.glb', scale: 0.36,
    mergeStatic: true, isKit: true, radius: 0.7
  },
  s_bedroom_kit: {
    pack: 'shuriken', file: 'medieval-bedroom-set.glb', scale: 0.35,
    mergeStatic: true, isKit: true, radius: 1.0
  },
  s_feast_table: {
    pack: 'shuriken', file: 'medieval-feast-table.glb', scale: 0.36,
    mergeStatic: true, radius: 1.9
  },
  s_hay_cart: {
    pack: 'shuriken', file: 'medieval-hay-cart.glb', scale: 0.36,
    mergeStatic: true, radius: 1.7
  },
  s_horse_stable: {
    pack: 'shuriken', file: 'medieval-horse-stable.glb', scale: 0.36,
    mergeStatic: true, radius: 4.2
  },
  s_produce_stall: {
    pack: 'shuriken', file: 'medieval-produce-stall.glb', scale: 0.36,
    mergeStatic: true, radius: 1.8
  },
  s_stone_windmill: {
    pack: 'shuriken', file: 'medieval-stone-windmill.glb', scale: 0.38,
    mergeStatic: true, radius: 3.6
  },
  s_water_sawmill: {
    pack: 'shuriken', file: 'medieval-water-sawmill.glb', scale: 0.34,
    mergeStatic: true, radius: 5.5
  },
  s_weapon_rack_kit: {
    pack: 'shuriken', file: 'medieval-weapon-rack.glb', scale: 0.36,
    mergeStatic: true, isKit: true, radius: 1.1
  },
  s_merchant_wagon: {
    pack: 'shuriken', file: 'merchants-covered-wagon.glb', scale: 0.36,
    mergeStatic: true, radius: 2.0
  },
  s_wall_kit: {
    pack: 'shuriken', file: 'modular-castle-wall-kit.glb', scale: 0.35,
    mergeStatic: true, isKit: true, radius: 2.4
  },
  s_siege_catapult: {
    pack: 'shuriken', file: 'siege-catapult.glb', scale: 0.36,
    mergeStatic: true, radius: 3.1
  },
  s_tavern_bar: {
    pack: 'shuriken', file: 'tavern-bar-counter.glb', scale: 0.36,
    mergeStatic: true, radius: 2.2
  },
  s_storybook_cottage: {
    pack: 'shuriken', file: 'thatched-storybook-cottage.glb', scale: 0.36,
    mergeStatic: true, radius: 4.2
  },
  s_village_chapel: {
    pack: 'shuriken', file: 'village-chapel.glb', scale: 0.36,
    mergeStatic: true, radius: 5.2
  },
  s_signs_kit: {
    pack: 'shuriken', file: 'village-signs-set.glb', scale: 0.36,
    mergeStatic: true, isKit: true, radius: 0.75
  },
  s_fountain: {
    pack: 'shuriken', file: 'village-square-fountain.glb', scale: 0.35,
    mergeStatic: true, radius: 4.1
  }
};
