import * as THREE from 'three';
import {
  addBox,
  addCone,
  addCylinder,
  addHipRoof,
  addLathe,
  addMesh,
  addPitchedRoof,
  addPlanterBox,
  addSphere,
  addStripedAwning,
  addTorus,
  addTube,
} from './helpers.mjs';

// ============================================================
// 1. ILHA DA AVENTURA (Temple Ruins, Waterfall Cave, Suspension Bridge, Zipline)
// ============================================================

export function buildTempleRuins(m) {
  const root = new THREE.Group();
  root.name = 'TempleRuins';

  // Stepped ancient stone pyramid base
  addBox(root, [5.6, 0.55, 4.8], m.stoneGray, 'Tier1', [0, 0.275, 0]);
  addBox(root, [4.6, 0.55, 3.8], m.sandStone, 'Tier2', [0, 0.82, 0]);
  addBox(root, [3.5, 0.5, 2.8], m.stoneGray, 'Tier3', [0, 1.34, 0]);

  // Central stone staircase
  for (let s = 0; s < 5; s++) {
    addBox(root, [1.55, 0.26, 0.42], m.sandStone, 'Stair', [0, 0.14 + s * 0.28, 2.35 - s * 0.34]);
  }

  // Carved sanctuary doorway & broken temple columns
  for (const sx of [-1.25, 1.25]) {
    addBox(root, [0.65, 2.2, 0.65], m.sandStone, 'Pillar', [sx, 2.65, -0.35]);
    addBox(root, [0.82, 0.24, 0.82], m.stoneGray, 'Capital', [sx, 3.8, -0.35]);
    // Torch brazier
    addCylinder(root, 0.22, 0.14, 0.32, 8, m.iron, 'Brazier', [sx * 1.45, 1.25, 1.45]);
    addSphere(root, 0.18, 7, 5, m.glowCoral, 'Flame', [sx * 1.45, 1.52, 1.45]);
  }
  addBox(root, [3.5, 0.48, 0.92], m.stoneGray, 'Lintel', [0, 4.12, -0.35]);
  addBox(root, [2.1, 0.38, 0.72], m.gold, 'SunCrest', [0, 4.52, -0.35]);

  // Jungle moss & overgrown vines draping the ruins
  for (const [vx, vy, vz, vr] of [[-2.1, 0.8, 1.6, 0.62], [2.2, 1.2, -1.2, 0.68], [-1.3, 4.3, -0.2, 0.52], [1.4, 3.9, -0.1, 0.48], [0, 4.7, -0.4, 0.45]]) {
    addSphere(root, vr, 7, 5, m.leafDark, 'Moss', [vx, vy, vz], [1.25, 0.65, 1.1]);
  }
  return root;
}

export function buildWaterfallCave(m) {
  const root = new THREE.Group();
  root.name = 'WaterfallCave';

  // Sculpted jungle cliff mass with recessed dark cave mouth
  addSphere(root, 2.8, 9, 7, m.cliffRock, 'CliffMain', [0, 2.2, -1.2], [1.45, 1.15, 0.95]);
  addSphere(root, 2.1, 8, 6, m.cliffDark, 'CliffL', [-2.4, 1.6, -0.6], [1.05, 1.0, 0.95]);
  addSphere(root, 2.15, 8, 6, m.cliffDark, 'CliffR', [2.4, 1.7, -0.7], [1.05, 1.05, 0.95]);
  addSphere(root, 1.85, 8, 6, m.cliffRock, 'CliffTop', [0.2, 4.1, -1.4], [1.4, 0.75, 0.9]);
  // Dark cave interior arch
  addCylinder(root, 1.35, 1.45, 1.6, 10, m.iron, 'CaveMouth', [0, 0.95, 0.45], [Math.PI / 2, 0, 0]);

  // Lush jungle canopy topping the waterfall ridge
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addSphere(root, 0.78, 7, 5, i % 2 ? m.leaf : m.leafLight, 'RidgeFoliage', [Math.cos(a) * 2.2, 4.5 + (i % 2) * 0.45, -1.2 + Math.sin(a) * 1.1], [1.2, 0.7, 1.1]);
  }

  // Turquoise plunge pool at base
  addCylinder(root, 2.95, 3.15, 0.24, 20, m.water, 'PlungePool', [0, 0.14, 2.15]);

  // Animated cascading waterfall & mist
  const cascade = new THREE.Group();
  cascade.name = 'Anim_Waterfall';
  cascade.position.set(0, 2.2, 0.95);
  addBox(cascade, [1.55, 4.1, 0.26], m.water, 'WaterCurtain', [0, 0, 0], [-0.14, 0, 0]);
  addBox(cascade, [1.25, 4.0, 0.3], m.waterFoam, 'WaterStreak', [0, 0.05, 0.06], [-0.14, 0, 0]);
  for (let i = -2; i <= 2; i++) {
    addSphere(cascade, 0.42, 7, 5, m.waterFoam, 'SplashMist', [i * 0.42, -1.95, 0.42], [1.2, 0.55, 1.1]);
  }
  root.add(cascade);
  return root;
}

export function buildSuspensionBridge(m) {
  // 13m tropical rope-and-timber suspension bridge spanning along X axis
  const root = new THREE.Group();
  root.name = 'SuspensionBridge';

  const span = 13.0;
  const width = 2.6;
  const planks = 30;
  for (let i = 0; i < planks; i++) {
    const t = (i + 0.5) / planks;
    const x = (t - 0.5) * span;
    const sagY = 0.85 - Math.sin(Math.PI * t) * 0.42;
    addBox(root, [span / planks - 0.06, 0.14, width], i % 2 ? m.lightWood : m.wood, 'DeckPlank', [x, sagY, 0]);
  }

  // Twin timber A-frame towers at each end
  for (const tx of [-span * 0.46, span * 0.46]) {
    for (const tz of [-width * 0.52, width * 0.52]) {
      addCylinder(root, 0.14, 0.18, 3.6, 8, m.darkWood, 'TowerPost', [tx, 1.85, tz]);
      addSphere(root, 0.18, 6, 5, m.glowWarm, 'TowerLantern', [tx, 3.72, tz]);
    }
    addBox(root, [0.24, 0.24, width + 0.4], m.wood, 'TowerCross', [tx, 3.25, 0]);
  }

  // Main catenary suspension ropes & vertical suspender cords
  for (const sideZ of [-width * 0.5, width * 0.5]) {
    const topPts = [];
    const midPts = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const x = (t - 0.5) * span * 0.92;
      const sag = Math.sin(Math.PI * t);
      const cableY = 3.25 - sag * 1.45;
      const deckY = 0.85 - sag * 0.42;
      topPts.push([x, cableY, sideZ]);
      midPts.push([x, deckY + 0.88, sideZ]);
      if (i > 0 && i < 14) {
        const len = cableY - deckY;
        addCylinder(root, 0.024, 0.024, len, 5, m.cream, 'DropRope', [x, deckY + len * 0.5, sideZ]);
      }
    }
    addTube(root, topPts, 0.075, m.bamboo, 'MainCable', 6);
    addTube(root, midPts, 0.045, m.cream, 'HandRope', 5);
  }
  return root;
}

export function buildZiplineAdventure(m) {
  // Jungle Adventure Treehouse & Zipline Tower attraction
  const root = new THREE.Group();
  root.name = 'ZiplineAdventure';

  // High Launch Tower (-3.2, 0, 0) & Landing Platform (+3.2, 0, 0)
  for (const [tx, h] of [[-3.2, 4.6], [3.2, 2.3]]) {
    for (const dx of [-0.95, 0.95]) {
      for (const dz of [-0.95, 0.95]) {
        addCylinder(root, 0.1, 0.13, h, 7, m.darkWood, 'TowerLeg', [tx + dx, h * 0.5, dz]);
      }
    }
    addBox(root, [2.3, 0.18, 2.3], m.lightWood, 'Platform', [tx, h, 0]);
    addHipRoof(root, 2.6, 2.6, 0.95, m.terracotta, m.gold, [tx, h + 1.5, 0]);
    for (const dx of [-0.95, 0.95]) {
      for (const dz of [-0.95, 0.95]) {
        addCylinder(root, 0.06, 0.06, 1.5, 6, m.wood, 'RoofPost', [tx + dx, h + 0.78, dz]);
      }
    }
  }
  // Twin steel zipline cables
  addTube(root, [[-3.2, 5.4, -0.3], [0, 4.1, -0.3], [3.2, 3.1, -0.3]], 0.045, m.chrome, 'ZipCable1', 6);
  addTube(root, [[-3.2, 5.4, 0.3], [0, 4.1, 0.3], [3.2, 3.1, 0.3]], 0.045, m.chrome, 'ZipCable2', 6);

  // Animated Gliding Zipline Carriage
  const glider = new THREE.Group();
  glider.name = 'Anim_ZiplineGlider';
  glider.position.set(0, 4.1, 0);
  addBox(glider, [0.65, 0.16, 0.85], m.gold, 'Trolley', [0, 0.12, 0]);
  addBox(glider, [0.55, 0.45, 0.7], m.coral, 'HarnessSeat', [0, -0.45, 0]);
  addSphere(glider, 0.14, 6, 5, m.glowWarm, 'GliderLight', [0.34, 0.1, 0]);
  root.add(glider);

  return root;
}

// ============================================================
// 2. BAÍA AQUÁTICA (Water Slide, Resort Pool, Beach Club)
// ============================================================

export function buildWaterSlide(m) {
  const root = new THREE.Group();
  root.name = 'WaterSlide';

  // Splashdown turquoise pool
  addCylinder(root, 3.6, 3.85, 0.42, 24, m.sandStone, 'PoolWall', [0, 0.21, 0]);
  addCylinder(root, 3.32, 3.32, 0.38, 24, m.water, 'PoolWater', [0, 0.26, 0]);

  // Tall timber slide tower
  const towerH = 6.2;
  for (const dx of [-0.75, 0.75]) {
    for (const dz of [-0.75, 0.75]) {
      addCylinder(root, 0.09, 0.12, towerH, 7, m.wood, 'SlidePost', [-1.8 + dx, towerH * 0.5, -1.6 + dz]);
    }
  }
  addBox(root, [1.9, 0.18, 1.9], m.lightWood, 'LaunchDeck', [-1.8, towerH, -1.6]);
  addHipRoof(root, 2.3, 2.3, 0.9, m.coral, m.gold, [-1.8, towerH + 1.45, -1.6]);
  for (const dx of [-0.75, 0.75]) {
    for (const dz of [-0.75, 0.75]) {
      addCylinder(root, 0.06, 0.06, 1.45, 6, m.wood, 'TopPost', [-1.8 + dx, towerH + 0.72, -1.6 + dz]);
    }
  }

  // Sweeping helical turquoise & mango water slide tubes!
  const spiralPts1 = [];
  const spiralPts2 = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    const ang = t * Math.PI * 2.15 + 0.6;
    const rad = THREE.MathUtils.lerp(1.4, 2.35, t);
    const y = THREE.MathUtils.lerp(towerH - 0.2, 0.62, t);
    spiralPts1.push([Math.cos(ang) * rad, y, Math.sin(ang) * rad]);
    const ang2 = ang + 1.5;
    spiralPts2.push([Math.cos(ang2) * (rad * 0.78), THREE.MathUtils.lerp(towerH - 0.5, 0.62, t), Math.sin(ang2) * (rad * 0.78)]);
  }
  addTube(root, spiralPts1, 0.44, m.turquoise, 'MainSlideTube', 10);
  addTube(root, spiralPts2, 0.36, m.mango, 'SecondSlideTube', 9);

  // Animated splashdown water ring
  const splash = new THREE.Group();
  splash.name = 'Anim_WaterSplash';
  splash.position.set(1.3, 0.46, 1.5);
  addTorus(splash, 0.75, 0.16, 7, 16, m.waterFoam, 'SplashRing', [0, 0, 0], [Math.PI / 2, 0, 0]);
  addCone(splash, 0.42, 0.65, 8, m.waterFoam, 'SplashPlume', [0, 0.32, 0]);
  root.add(splash);

  return root;
}

export function buildResortPool(m) {
  const root = new THREE.Group();
  root.name = 'ResortPool';

  // Sunlit stone pool deck
  addBox(root, [7.2, 0.24, 5.4], m.cream, 'PoolDeck', [0, 0.12, 0]);
  addBox(root, [5.6, 0.28, 3.8], m.water, 'MainPool', [-0.3, 0.16, 0]);

  // Swim-up Tiki Bar pavilion on the right side
  addCylinder(root, 1.15, 1.2, 0.85, 8, m.wood, 'BarCounter', [2.5, 0.65, 0]);
  addCone(root, 1.65, 0.85, 8, m.bamboo, 'TikiRoof', [2.5, 2.35, 0]);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    addCylinder(root, 0.06, 0.07, 1.55, 6, m.darkWood, 'BarPost', [2.5 + Math.cos(a) * 0.95, 1.45, Math.sin(a) * 0.95]);
  }

  // Colorful floating pool rings & beach balls
  addTorus(root, 0.42, 0.14, 7, 14, m.flamingo, 'Float1', [-1.5, 0.38, 0.6], [Math.PI / 2, 0, 0]);
  addTorus(root, 0.38, 0.13, 7, 14, m.mango, 'Float2', [0.4, 0.38, -0.75], [Math.PI / 2, 0, 0]);
  addSphere(root, 0.24, 8, 6, m.coral, 'BeachBall', [-0.6, 0.44, -0.15]);

  // 3 poolside loungers
  for (let i = -1; i <= 1; i++) {
    addBox(root, [0.65, 0.16, 1.35], m.lightWood, 'Lounger', [i * 1.55 - 0.5, 0.32, 2.25]);
    addBox(root, [0.56, 0.08, 1.2], m.turquoise, 'LoungerPad', [i * 1.55 - 0.5, 0.42, 2.25]);
  }
  return root;
}

export function buildBeachClub(m) {
  const root = new THREE.Group();
  root.name = 'BeachClub';

  // Elevated timber veranda over sand/shallow water
  addBox(root, [5.4, 0.24, 4.2], m.lightWood, 'ClubDeck', [0, 0.68, 0]);
  for (const px of [-2.4, 0, 2.4]) {
    for (const pz of [-1.8, 1.8]) {
      addCylinder(root, 0.11, 0.13, 1.1, 7, m.darkWood, 'Stilt', [px, 0.18, pz]);
    }
  }
  addBox(root, [3.8, 1.85, 2.4], m.warmWhite, 'ClubHouse', [0, 1.72, -0.45]);
  addHipRoof(root, 4.6, 3.2, 1.1, m.turquoise, m.gold, [0, 2.65, -0.45]);
  addStripedAwning(root, 3.8, 1.15, 0.34, 10, m.skyBlue, m.warmWhite, [0, 2.38, 1.25]);
  addBox(root, [1.6, 1.1, 0.12], m.glowWarm, 'ClubWindow', [0, 1.55, 0.78]);
  // Hanging string lanterns
  for (let i = -2; i <= 2; i++) {
    addSphere(root, 0.11, 6, 5, m.glowWarm, 'ClubLantern', [i * 0.85, 2.15, 1.8]);
  }
  return root;
}

// ============================================================
// 3. ILHA VULCÂNICA (Volcano Peak, Lava Coaster, Obsidian Arch)
// ============================================================

export function buildVolcanoPeak(m) {
  const root = new THREE.Group();
  root.name = 'VolcanoPeak';

  // Towering multi-faceted volcanic basalt mountain cone (10.2m tall!)
  addCylinder(root, 2.4, 7.2, 9.6, 12, m.cliffDark, 'VolcanoCone', [0, 4.8, 0]);
  // Sculpted jagged rocky ridges around flanks
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addCone(root, 2.1, 6.2 + (i % 3) * 1.1, 6, i % 2 ? m.cliffDark : m.cliffRock, 'VolcanoRidge', [Math.cos(a) * 3.8, 3.1, Math.sin(a) * 3.8]);
  }

  // Glowing molten lava crater rim & core!
  addTorus(root, 2.35, 0.42, 8, 16, m.cliffDark, 'CraterRim', [0, 9.55, 0], [Math.PI / 2, 0, 0]);
  addCylinder(root, 2.1, 1.8, 0.4, 14, m.glowCoral, 'LavaLake', [0, 9.25, 0]);

  // Glowing decorative lava streams flowing down the flanks
  for (const ang of [0.4, 2.1, 4.3]) {
    const pts = [];
    for (let s = 0; s <= 6; s++) {
      const t = s / 6;
      const r = THREE.MathUtils.lerp(2.1, 6.6, t);
      const y = THREE.MathUtils.lerp(9.3, 0.5, t);
      pts.push([Math.cos(ang + Math.sin(t * 4) * 0.12) * r, y, Math.sin(ang + Math.sin(t * 4) * 0.12) * r]);
    }
    addTube(root, pts, 0.32, m.glowCoral, 'LavaFlow', 6);
  }

  // Volcanic cave mouth at base
  addCylinder(root, 1.4, 1.5, 2.2, 8, m.iron, 'VolcanoCave', [0, 1.1, 6.2], [Math.PI / 2, 0, 0]);

  // Animated Rising Volcanic Smoke Plume!
  const smoke = new THREE.Group();
  smoke.name = 'Anim_VolcanoSmoke';
  smoke.position.set(0, 10.2, 0);
  addSphere(smoke, 1.35, 8, 6, m.stoneGray, 'SmokePuff1', [0, 0.4, 0], [1.2, 0.85, 1.2]);
  addSphere(smoke, 1.75, 8, 6, m.stoneGray, 'SmokePuff2', [0.6, 2.1, -0.4], [1.3, 0.9, 1.25]);
  addSphere(smoke, 1.55, 8, 6, m.warmWhite, 'SmokePuff3', [-0.5, 3.8, 0.3], [1.25, 0.85, 1.2]);
  root.add(smoke);

  return root;
}

export function buildLavaCoaster(m) {
  // Extreme Volcanic Roller Coaster ("Fúria do Vulcão")
  const root = new THREE.Group();
  root.name = 'LavaCoaster';

  const pts = [
    [-5.4, 1.2, 2.0],
    [-5.5, 2.5, -1.2],
    [-3.8, 5.6, -3.2],
    [-1.0, 6.9, -3.0],
    [1.8, 3.6, -2.5],
    [3.8, 1.8, -1.0],
    [5.4, 4.6, 1.0],
    [3.6, 5.4, 2.8],
    [1.0, 2.2, 3.0],
    [-1.8, 2.8, 2.6],
    [-3.8, 1.2, 2.4],
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z));

  const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.22);
  const samples = 110;
  const leftPts = [];
  const rightPts = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < samples; i++) {
    const t = i / samples;
    const p = curve.getPointAt(t);
    const tang = curve.getTangentAt(t).normalize();
    const side = new THREE.Vector3().crossVectors(tang, up).normalize();
    leftPts.push(p.clone().addScaledVector(side, -0.3));
    rightPts.push(p.clone().addScaledVector(side, 0.3));
  }
  addMesh(root, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(leftPts, true), 140, 0.09, 7, true), m.crimson, 'LavaRailL');
  addMesh(root, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rightPts, true), 140, 0.09, 7, true), m.crimson, 'LavaRailR');
  addMesh(root, new THREE.TubeGeometry(curve, 140, 0.12, 7, true), m.gold, 'LavaSpine');

  for (let i = 0; i < 20; i++) {
    const p = curve.getPointAt(i / 20);
    const h = Math.max(0.9, p.y - 0.15);
    addCylinder(root, 0.11, 0.15, h, 7, m.iron, 'ObsidianCol', [p.x, h * 0.5, p.z]);
    if (i % 3 === 0) addSphere(root, 0.09, 6, 5, m.glowCoral, 'LavaBeacon', [p.x, p.y + 0.08, p.z]);
  }

  // Volcanic rock tunnel & boarding station
  addSphere(root, 1.65, 7, 6, m.cliffDark, 'TunnelRock', [3.8, 1.2, -1.0], [1.4, 1.1, 1.2]);
  addBox(root, [3.2, 0.45, 2.2], m.cliffDark, 'StationBase', [-2.6, 0.22, 2.4]);
  addPitchedRoof(root, 3.2, 2.2, 0.9, 0.28, m.crimson, m.gold, [-2.6, 2.45, 2.4]);
  for (const sx of [-3.9, -1.3]) {
    for (const sz of [1.5, 3.3]) addCylinder(root, 0.09, 0.1, 2.1, 6, m.iron, 'StationCol', [sx, 1.4, sz]);
  }

  // 3 Animated Fire-Dragon Coaster Cars
  for (let i = 0; i < 3; i++) {
    const car = new THREE.Group();
    car.name = `Anim_LavaCar_${i}`;
    addBox(car, [0.6, 0.36, 1.02], i === 0 ? m.gold : m.crimson, 'CarBody', [0, 0.24, 0]);
    addSphere(car, 0.28, 7, 5, m.glowCoral, 'CarGlow', [0, 0.26, 0.5]);
    root.add(car);
  }
  return root;
}

export function buildObsidianArch(m) {
  const root = new THREE.Group();
  root.name = 'ObsidianArch';
  addTube(root, [[-2.4, 0, 0], [-2.1, 2.6, 0], [-1.0, 3.8, 0], [0, 4.1, 0], [1.0, 3.8, 0], [2.1, 2.6, 0], [2.4, 0, 0]], 0.48, m.cliffDark, 'BasaltArch', 7);
  for (const sx of [-2.4, 2.4]) {
    addSphere(root, 0.85, 6, 5, m.cliffDark, 'BaseBoulder', [sx, 0.55, 0], [1.1, 0.8, 1.1]);
    addSphere(root, 0.24, 6, 5, m.glowCoral, 'LavaCrystal', [sx * 0.85, 1.5, 0.45]);
  }
  return root;
}

// ============================================================
// 4. PORTO DAS MARAVILHAS (Maritime Terminal, Harbor Hotel, Marina Docks, Market Plaza)
// ============================================================

export function buildMaritimeTerminal(m) {
  const root = new THREE.Group();
  root.name = 'MaritimeTerminal';

  addBox(root, [6.4, 0.36, 3.6], m.sandStone, 'TerminalQuay', [0, 0.18, 0]);
  addBox(root, [5.6, 2.4, 2.6], m.cream, 'MainHall', [0, 1.56, -0.2]);
  addPitchedRoof(root, 5.8, 2.8, 1.15, 0.35, m.teal, m.gold, [0, 2.78, -0.2]);

  // Central Nautical Clock Tower
  addBox(root, [1.55, 2.6, 1.55], m.warmWhite, 'ClockTower', [0, 4.1, -0.2]);
  addHipRoof(root, 1.85, 1.85, 1.0, m.coral, m.gold, [0, 5.4, -0.2]);
  addCylinder(root, 0.44, 0.44, 0.12, 16, m.gold, 'ClockRim', [0, 4.45, 0.58], [Math.PI / 2, 0, 0]);
  addCylinder(root, 0.36, 0.36, 0.14, 16, m.glowWarm, 'ClockFace', [0, 4.45, 0.6], [Math.PI / 2, 0, 0]);

  // Arched boarding gates & striped promenade awning
  addStripedAwning(root, 5.4, 0.95, 0.28, 12, m.skyBlue, m.warmWhite, [0, 2.38, 1.48]);
  for (const gx of [-1.8, 0, 1.8]) {
    addBox(root, [1.05, 1.55, 0.12], m.glass, 'GateGlass', [gx, 1.15, 1.12]);
  }
  return root;
}

export function buildHarborHotel(m) {
  const root = new THREE.Group();
  root.name = 'HarborHotel';

  // Grand 3-story sunlit tropical resort hotel!
  addBox(root, [6.2, 0.32, 4.6], m.sandStone, 'HotelPlinth', [0, 0.16, 0]);
  addBox(root, [5.4, 4.8, 3.4], m.cream, 'HotelBody', [0, 2.72, -0.2]);
  addBox(root, [5.6, 0.22, 3.6], m.coral, 'FloorTrim1', [0, 1.9, -0.2]);
  addBox(root, [5.6, 0.22, 3.6], m.coral, 'FloorTrim2', [0, 3.5, -0.2]);
  addHipRoof(root, 5.9, 3.9, 1.25, m.terracotta, m.gold, [0, 5.12, -0.2]);

  // Balconies & warm glowing suite windows across 3 floors
  for (let floor = 0; floor < 3; floor++) {
    const wy = 1.15 + floor * 1.58;
    for (const wx of [-1.7, 0, 1.7]) {
      addBox(root, [0.95, 0.92, 0.12], m.glowWarm, 'SuiteWindow', [wx, wy, 1.52]);
      if (floor > 0) {
        addBox(root, [1.22, 0.12, 0.56], m.warmWhite, 'BalconyFloor', [wx, wy - 0.5, 1.76]);
        addBox(root, [1.22, 0.36, 0.06], m.gold, 'BalconyRail', [wx, wy - 0.28, 2.02]);
      }
    }
  }
  // Entrance canopy & resort pool out front
  addStripedAwning(root, 2.6, 1.1, 0.3, 8, m.turquoise, m.warmWhite, [0, 1.92, 2.02]);
  return root;
}

export function buildMarinaDocks(m) {
  const root = new THREE.Group();
  root.name = 'MarinaDocks';

  // T-shaped harbor timber pier extending +Z
  addBox(root, [2.4, 0.24, 9.6], m.lightWood, 'MainJetty', [0, 0.45, 4.2]);
  addBox(root, [9.2, 0.24, 2.2], m.lightWood, 'CrossJetty', [0, 0.45, 8.6]);
  for (const x of [-4.2, -1.1, 1.1, 4.2]) {
    addCylinder(root, 0.14, 0.16, 2.2, 8, m.darkWood, 'Piling', [x, -0.1, 8.6]);
    addSphere(root, 0.18, 6, 5, m.gold, 'PilingCap', [x, 1.05, 8.6]);
  }

  // Coastal Striped Lighthouse at the end of the marina!
  const lh = new THREE.Group();
  lh.position.set(3.8, 0.55, 8.6);
  addCylinder(lh, 0.58, 0.85, 1.4, 10, m.crimson, 'LH1', [0, 0.7, 0]);
  addCylinder(lh, 0.48, 0.58, 1.4, 10, m.warmWhite, 'LH2', [0, 2.1, 0]);
  addCylinder(lh, 0.4, 0.48, 1.4, 10, m.crimson, 'LH3', [0, 3.5, 0]);
  addCylinder(lh, 0.46, 0.46, 0.65, 10, m.glowWarm, 'LanternRoom', [0, 4.5, 0]);
  addCone(lh, 0.58, 0.65, 10, m.teal, 'LHDome', [0, 5.15, 0]);
  root.add(lh);

  // Two moored luxury yachts
  for (const [bx, bz, hullMat] of [[-2.6, 5.4, m.warmWhite], [2.6, 4.8, m.skyBlue]]) {
    const y = new THREE.Group();
    y.position.set(bx, -0.08, bz);
    addSphere(y, 0.82, 10, 8, hullMat, 'YachtHull', [0, 0.16, 0], [0.85, 0.46, 2.3]);
    addBox(y, [1.05, 0.52, 1.45], m.warmWhite, 'YachtCabin', [0, 0.62, -0.2]);
    addBox(y, [1.08, 0.2, 0.95], m.glass, 'YachtGlass', [0, 0.68, -0.05]);
    root.add(y);
  }
  return root;
}

export function buildMarketPlaza(m) {
  const root = new THREE.Group();
  root.name = 'MarketPlaza';

  addBox(root, [5.8, 0.24, 3.4], m.sandStone, 'MarketBase', [0, 0.12, 0]);
  // Three colorful boutique bays in a single coastal gallery
  const bayColors = [m.coral, m.mango, m.turquoise];
  for (let i = 0; i < 3; i++) {
    const bx = (i - 1) * 1.82;
    addBox(root, [1.65, 1.85, 2.2], m.warmWhite, 'BayWall', [bx, 1.15, -0.25]);
    addStripedAwning(root, 1.68, 0.85, 0.28, 6, bayColors[i], m.warmWhite, [bx, 1.98, 1.18]);
    addBox(root, [1.15, 0.95, 0.12], m.glowCyan, 'ShopGlass', [bx, 1.05, 0.88]);
  }
  addPitchedRoof(root, 5.7, 2.4, 0.95, 0.28, m.terracotta, m.gold, [0, 2.1, -0.25]);
  return root;
}

// =========================================================================
// NEW MEGA EXPANSION ASSETS — GRAND TOURIST SHIP + 4 NEW ISLAND LANDMARKS
// =========================================================================

export function buildTouristShip(m) {
  const root = new THREE.Group();
  root.name = 'TouristShip';

  // Sculpted multi-deck cruise hull (significantly larger than cruising-boat!)
  addSphere(root, 2.4, 16, 10, m.navy, 'ShipHullLower', [0, 0.48, 0], [0.85, 0.42, 2.55]);
  addSphere(root, 2.25, 16, 10, m.warmWhite, 'ShipHullUpper', [0, 1.02, 0.15], [0.86, 0.34, 2.42]);
  // Gold & turquoise accent stripe along the hull
  addBox(root, [3.62, 0.18, 7.2], m.turquoise, 'HullStripe', [0, 0.96, 0.1]);
  addBox(root, [3.66, 0.1, 7.0], m.gold, 'HullTrim', [0, 1.12, 0.1]);

  // Teak promenade main deck
  addBox(root, [3.4, 0.18, 7.6], m.lightWood, 'MainDeck', [0, 1.38, -0.1]);

  // Tier 1 Passenger Cabin Deck with warm glowing night windows
  addBox(root, [2.75, 1.05, 5.4], m.warmWhite, 'Deck1Cabin', [0, 1.98, -0.35]);
  for (let i = -2; i <= 2; i++) {
    addBox(root, [0.1, 0.38, 0.56], m.glowWarm, 'WinL1', [-1.39, 2.02, -0.35 + i * 0.98]);
    addBox(root, [0.1, 0.38, 0.56], m.glowWarm, 'WinR1', [1.39, 2.02, -0.35 + i * 0.98]);
  }

  // Tier 2 Panoramic Lounge + Captain's Bridge
  addBox(root, [2.25, 0.92, 3.8], m.cream, 'Deck2Cabin', [0, 2.92, -0.15]);
  addBox(root, [2.32, 0.38, 1.15], m.glowCyan, 'BridgeWindows', [0, 3.04, 1.32]);
  for (let i = -1; i <= 1; i++) {
    addBox(root, [0.1, 0.34, 0.65], m.glowWarm, 'WinL2', [-1.14, 2.95, -0.45 + i * 1.0]);
    addBox(root, [0.1, 0.34, 0.65], m.glowWarm, 'WinR2', [1.14, 2.95, -0.45 + i * 1.0]);
  }

  // Sun Deck Canopy + Twin Iconic Funnels
  addBox(root, [2.1, 0.14, 3.4], m.turquoise, 'SunRoof', [0, 3.42, -0.25]);
  for (const fz of [-0.65, -1.65]) {
    addCylinder(root, 0.34, 0.42, 1.15, 12, m.coral, 'Funnel', [0, 4.02, fz]);
    addCylinder(root, 0.37, 0.37, 0.24, 12, m.navy, 'FunnelTop', [0, 4.55, fz]);
  }

  // Forward Mast & Glowing Navigation Beacon
  addCylinder(root, 0.06, 0.09, 1.9, 8, m.warmWhite, 'Mast', [0, 4.35, 1.1]);
  addSphere(root, 0.22, 10, 8, m.glowWarm, 'MastLight', [0, 5.38, 1.1]);

  // Lifeboats on port & starboard
  for (const sx of [-1.62, 1.62]) {
    for (const sz of [-1.2, 0.3]) {
      addSphere(root, 0.32, 8, 6, m.mango, 'Lifeboat', [sx, 1.72, sz], [0.65, 0.55, 1.6]);
    }
  }

  // Animated stern foam wake
  const wake = new THREE.Group();
  wake.name = 'Anim_ShipWake';
  wake.position.set(0, 0.12, -5.6);
  addBox(wake, [2.6, 0.06, 3.2], m.waterFoam, 'WakeCenter', [0, 0, -1.2]);
  addBox(wake, [3.6, 0.04, 2.2], m.waterFoam, 'WakeTail', [0, -0.01, -2.9]);
  root.add(wake);

  return root;
}

export function buildCrystalLagoonRide(m) {
  const root = new THREE.Group();
  root.name = 'CrystalLagoonRide';

  // Turquoise crystal lagoon basin
  addCylinder(root, 4.3, 4.5, 0.48, 22, m.sandStone, 'BasinRim', [0, 0.24, 0]);
  addCylinder(root, 3.9, 3.9, 0.36, 22, m.water, 'CrystalWater', [0, 0.32, 0]);
  addCylinder(root, 1.15, 1.55, 3.4, 12, m.cliffLight, 'CenterSpire', [0, 1.75, 0]);
  addCylinder(root, 0.65, 1.05, 1.6, 10, m.glowCyan, 'CrystalTop', [0, 3.85, 0]);

  // Animated crystal gondolas orbiting around the glowing spire
  const orbit = new THREE.Group();
  orbit.name = 'Anim_BoatsOrbit';
  orbit.position.y = 0.54;
  const gondolaMats = [m.turquoise, m.coral, m.mango, m.lavender, m.skyBlue, m.gold];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const gx = Math.cos(a) * 2.7;
    const gz = Math.sin(a) * 2.7;
    const boat = new THREE.Group();
    boat.position.set(gx, 0, gz);
    boat.rotation.y = -a;
    addSphere(boat, 0.56, 10, 8, gondolaMats[i], 'CrystalBoat', [0, 0.1, 0], [0.85, 0.45, 1.45]);
    addSphere(boat, 0.14, 8, 6, m.glowWarm, 'BoatLantern', [0, 0.48, 0.45]);
    orbit.add(boat);
  }
  root.add(orbit);

  return root;
}

export function buildEnchantedTreehouse(m) {
  const root = new THREE.Group();
  root.name = 'EnchantedTreehouse';

  // Mossy stone terrace & massive stylized banyan trunk
  addCylinder(root, 3.8, 4.2, 0.4, 16, m.mossStone, 'BaseTerrace', [0, 0.2, 0]);
  addCylinder(root, 1.15, 1.75, 5.2, 12, m.trunk, 'MainTrunk', [0, 2.7, 0]);

  // Elevated wooden canopy deck & treehouse pavilion
  addCylinder(root, 3.3, 3.0, 0.32, 14, m.lightWood, 'CanopyDeck', [0, 4.4, 0]);
  addCylinder(root, 1.6, 1.75, 1.8, 10, m.warmWood, 'TreeCabin', [0, 5.45, 0]);
  addCone(root, 2.35, 1.55, 10, m.emerald, 'LeafRoof', [0, 6.95, 0]);

  // Lush layered enchanted foliage crowns + glowing fairy lanterns
  const crowns = [
    [-2.1, 5.4, 1.4, 1.85], [2.2, 5.7, 1.1, 1.75], [0.2, 5.9, -2.2, 1.95],
    [-1.7, 6.5, -1.3, 1.6], [1.8, 6.4, -1.2, 1.55], [0, 7.6, 0, 1.4],
  ];
  for (const [cx, cy, cz, r] of crowns) {
    addSphere(root, r, 10, 8, m.foliageLight, 'CanopyLeaf', [cx, cy, cz], [1.15, 0.72, 1.15]);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addSphere(root, 0.2, 8, 6, m.glowWarm, 'FairyLantern', [Math.cos(a) * 3.1, 4.15, Math.sin(a) * 3.1]);
  }
  return root;
}

export function buildLightPavilion(m) {
  const root = new THREE.Group();
  root.name = 'LightPavilion';

  // Grand illuminated festival stage & luminous dome
  addCylinder(root, 4.4, 4.7, 0.45, 20, m.warmWhite, 'StageBase', [0, 0.22, 0]);
  addCylinder(root, 3.8, 4.0, 0.22, 20, m.turquoise, 'StageFloor', [0, 0.52, 0]);

  // 8 slender columns with warm glowing capitals
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const x = Math.cos(a) * 3.4;
    const z = Math.sin(a) * 3.4;
    addCylinder(root, 0.14, 0.18, 4.2, 8, m.warmWhite, 'Col', [x, 2.6, z]);
    addSphere(root, 0.24, 8, 6, i % 2 === 0 ? m.glowWarm : m.glowCyan, 'ColGlow', [x, 4.75, z]);
  }

  // Luminous arched dome & animated starlight crown
  addSphere(root, 3.55, 16, 10, m.lavender, 'DomeShell', [0, 4.65, 0], [1, 0.52, 1]);
  const ring = new THREE.Group();
  ring.name = 'Anim_LightCrown';
  ring.position.y = 5.45;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    addSphere(ring, 0.22, 8, 6, i % 2 === 0 ? m.glowWarm : m.glowMagenta, 'StarOrb', [Math.cos(a) * 2.5, 0, Math.sin(a) * 2.5]);
  }
  addSphere(ring, 0.55, 10, 8, m.glowWarm, 'CenterStar', [0, 1.35, 0]);
  root.add(ring);

  return root;
}

export function buildHorizonLighthouse(m) {
  const root = new THREE.Group();
  root.name = 'HorizonLighthouse';

  // Stone coastal bastion base + tall iconic striped lighthouse tower
  addCylinder(root, 3.4, 3.9, 1.2, 14, m.sandStone, 'Bastion', [0, 0.6, 0]);
  addCylinder(root, 1.55, 2.05, 2.8, 14, m.warmWhite, 'Tower1', [0, 2.5, 0]);
  addCylinder(root, 1.28, 1.55, 2.6, 14, m.coral, 'Tower2', [0, 5.2, 0]);
  addCylinder(root, 1.05, 1.28, 2.4, 14, m.warmWhite, 'Tower3', [0, 7.7, 0]);
  addCylinder(root, 1.42, 1.42, 0.24, 14, m.navy, 'GalleryDeck', [0, 9.0, 0]);
  addCylinder(root, 0.92, 0.92, 1.35, 12, m.glowWarm, 'LanternGlass', [0, 9.8, 0]);
  addCone(root, 1.22, 1.15, 12, m.teal, 'RoofCap', [0, 11.0, 0]);

  // Rotating beacon beam
  const beamGroup = new THREE.Group();
  beamGroup.name = 'Anim_LighthouseBeam';
  beamGroup.position.y = 9.8;
  addCone(beamGroup, 0.95, 5.5, 10, m.glowWarm, 'Beam1', [2.8, 0, 0], [1, 1, 1], [0, 0, Math.PI / 2]);
  addCone(beamGroup, 0.95, 5.5, 10, m.glowWarm, 'Beam2', [-2.8, 0, 0], [1, 1, 1], [0, 0, -Math.PI / 2]);
  root.add(beamGroup);

  // Keeper's coastal lodge beside the tower
  addBox(root, [2.6, 1.6, 2.2], m.cream, 'Lodge', [2.4, 1.6, 0.8]);
  addPitchedRoof(root, 2.8, 2.4, 0.85, 0.2, m.terracotta, m.gold, [2.4, 2.45, 0.8]);
  addBox(root, [0.7, 0.55, 0.1], m.glowWarm, 'LodgeWin', [2.4, 1.65, 1.92]);

  return root;
}

export function buildHorizonPier(m) {
  const root = new THREE.Group();
  root.name = 'HorizonPier';

  // Grand stone-and-timber ocean terminal pier for the Tourist Ship
  addBox(root, [3.8, 0.36, 12.0], m.lightWood, 'PierDeck', [0, 0.62, 5.0]);
  addBox(root, [8.6, 0.36, 3.0], m.lightWood, 'BerthDeck', [0, 0.62, 10.6]);
  for (const x of [-3.8, -1.4, 1.4, 3.8]) {
    addCylinder(root, 0.2, 0.22, 2.6, 8, m.darkWood, 'PierPile', [x, -0.2, 10.6]);
    addSphere(root, 0.22, 8, 6, m.glowWarm, 'PierLamp', [x, 1.45, 10.6]);
  }
  // Welcome Harbor Archway
  addCylinder(root, 0.22, 0.26, 3.4, 8, m.warmWhite, 'ArchL', [-1.8, 2.3, 1.2]);
  addCylinder(root, 0.22, 0.26, 3.4, 8, m.warmWhite, 'ArchR', [1.8, 2.3, 1.2]);
  addBox(root, [4.2, 0.55, 0.5], m.turquoise, 'ArchBanner', [0, 4.1, 1.2]);
  addBox(root, [3.4, 0.22, 0.56], m.glowWarm, 'ArchSignGlow', [0, 4.1, 1.2]);

  return root;
}

// =========================================================================
// PASSENGER LINER, GRAND TERMINAL PIER & LUMINOUS PANORAMIC TOWER (60 GLBs)
// =========================================================================

export function buildPassengerLiner(m) {
  const root = new THREE.Group();
  root.name = 'PassengerLiner';

  // Grand sculpted hull with defined bow (+Z) & stern (-Z)
  addSphere(root, 2.75, 18, 12, m.navy, 'LinerHullBottom', [0, 0.45, 0], [0.84, 0.4, 2.85]);
  addSphere(root, 2.6, 18, 12, m.warmWhite, 'LinerHullTop', [0, 1.05, 0.12], [0.85, 0.34, 2.72]);
  addBox(root, [4.15, 0.18, 8.8], m.coral, 'LinerStripe', [0, 0.96, 0.05]);
  addBox(root, [4.2, 0.1, 8.6], m.gold, 'LinerGoldLine', [0, 1.12, 0.05]);

  // Main Promenade Deck & Guardrails
  addBox(root, [3.95, 0.18, 9.4], m.lightWood, 'PromenadeDeck', [0, 1.4, -0.05]);
  for (const sx of [-1.92, 1.92]) {
    addBox(root, [0.08, 0.42, 8.6], m.warmWhite, 'DeckRail', [sx, 1.68, -0.05]);
  }

  // Passenger Deck 1 (with illuminated cabin windows)
  addBox(root, [3.15, 1.1, 6.8], m.warmWhite, 'PassengerDeck1', [0, 2.02, -0.25]);
  for (let i = -3; i <= 3; i++) {
    addBox(root, [0.1, 0.4, 0.58], m.glowWarm, 'CabWinL1', [-1.59, 2.05, -0.25 + i * 0.92]);
    addBox(root, [0.1, 0.4, 0.58], m.glowWarm, 'CabWinR1', [1.59, 2.05, -0.25 + i * 0.92]);
  }

  // Passenger Deck 2 & Panoramic Wheelhouse Bridge
  addBox(root, [2.6, 0.98, 5.1], m.cream, 'PassengerDeck2', [0, 3.04, -0.1]);
  addBox(root, [2.68, 0.42, 1.35], m.glowCyan, 'BridgeGlass', [0, 3.16, 1.95]);
  for (let i = -2; i <= 2; i++) {
    addBox(root, [0.1, 0.36, 0.62], m.glowWarm, 'CabWinL2', [-1.32, 3.05, -0.35 + i * 0.92]);
    addBox(root, [0.1, 0.36, 0.62], m.glowWarm, 'CabWinR2', [1.32, 3.05, -0.35 + i * 0.92]);
  }

  // Upper Sun Deck + Twin Tourist Funnels + Decorative Night String Lights
  addBox(root, [2.4, 0.14, 4.6], m.turquoise, 'SunDeckRoof', [0, 3.58, -0.2]);
  for (const fz of [-0.5, -1.75]) {
    addCylinder(root, 0.38, 0.48, 1.35, 12, m.turquoise, 'LinerFunnel', [0, 4.25, fz]);
    addCylinder(root, 0.41, 0.41, 0.28, 12, m.coral, 'FunnelBand', [0, 4.82, fz]);
  }
  addCylinder(root, 0.07, 0.1, 2.1, 8, m.warmWhite, 'FrontMast', [0, 4.55, 1.55]);
  addSphere(root, 0.26, 10, 8, m.glowWarm, 'MastBeacon', [0, 5.7, 1.55]);

  // Decorative glowing bulbs along the upper promenade
  for (let i = -2; i <= 2; i++) {
    addSphere(root, 0.12, 6, 5, i % 2 === 0 ? m.glowWarm : m.glowCyan, 'FestoonL', [-1.3, 3.72, -0.2 + i * 0.95]);
    addSphere(root, 0.12, 6, 5, i % 2 === 0 ? m.glowWarm : m.glowCyan, 'FestoonR', [1.3, 3.72, -0.2 + i * 0.95]);
  }

  // Stern foam wake (visible while sailing)
  const wake = new THREE.Group();
  wake.name = 'Anim_ShipWake';
  wake.position.set(0, 0.1, -6.8);
  addBox(wake, [3.0, 0.06, 3.8], m.waterFoam, 'WakeMain', [0, 0, -1.4]);
  addBox(wake, [4.2, 0.04, 2.6], m.waterFoam, 'WakeSpread', [0, -0.01, -3.5]);
  root.add(wake);

  return root;
}

export function buildCentralPier(m) {
  const root = new THREE.Group();
  root.name = 'CentralMaritimePier';

  // Main long ocean terminal pier extending +Z from shore (z=0) to berth (z=15.5)
  addBox(root, [4.6, 0.38, 15.2], m.lightWood, 'MainPierDeck', [0, 0.72, 7.6]);
  // Wide boarding platform at the seaward end
  addBox(root, [8.4, 0.4, 4.2], m.lightWood, 'BerthPlatform', [0, 0.72, 13.8]);
  // Stone shore abutment so pier connects flush to dry land
  addBox(root, [5.4, 1.4, 2.4], m.sandStone, 'ShoreAbutment', [0, 0.22, 0.6]);

  // Heavy pilings into seabed + side guardrails + glowing harbor lamps
  for (let z = 2.5; z <= 14.5; z += 3.0) {
    for (const sx of [-2.15, 2.15]) {
      addCylinder(root, 0.18, 0.22, 3.2, 8, m.darkWood, 'PierPiling', [sx, -0.5, z]);
      addCylinder(root, 0.08, 0.09, 1.05, 8, m.warmWhite, 'RailPost', [sx, 1.38, z]);
      if (z === 2.5 || z === 8.5 || z === 14.5) {
        addSphere(root, 0.2, 8, 6, m.glowWarm, 'PierLantern', [sx, 2.02, z]);
      }
    }
  }
  addBox(root, [0.12, 0.12, 12.2], m.warmWhite, 'RailL', [-2.15, 1.72, 8.2]);
  addBox(root, [0.12, 0.12, 12.2], m.warmWhite, 'RailR', [2.15, 1.72, 8.2]);

  // Terminal Boarding Shelter with striped coastal awning
  addCylinder(root, 0.14, 0.16, 2.8, 8, m.warmWhite, 'ShelP1', [-1.8, 2.25, 3.2]);
  addCylinder(root, 0.14, 0.16, 2.8, 8, m.warmWhite, 'ShelP2', [1.8, 2.25, 3.2]);
  addCylinder(root, 0.14, 0.16, 2.8, 8, m.warmWhite, 'ShelP3', [-1.8, 2.25, 6.2]);
  addCylinder(root, 0.14, 0.16, 2.8, 8, m.warmWhite, 'ShelP4', [1.8, 2.25, 6.2]);
  addStripedAwning(root, 4.2, 3.4, 0.42, 8, m.turquoise, m.warmWhite, [0, 3.65, 4.7]);

  // Mooring bollards along berth edge
  for (const bx of [-3.6, -1.8, 1.8, 3.6]) {
    addCylinder(root, 0.16, 0.2, 0.55, 8, m.gold, 'Bollard', [bx, 1.15, 15.5]);
  }
  return root;
}

export function buildLuminousTower(m) {
  const root = new THREE.Group();
  root.name = 'LuminousTower';

  // Illuminated plaza base + tall slender panoramic observation spire
  addCylinder(root, 3.5, 3.9, 0.55, 18, m.warmWhite, 'TowerPlinth', [0, 0.28, 0]);
  addCylinder(root, 3.0, 3.2, 0.2, 18, m.glowCyan, 'PlinthGlow', [0, 0.62, 0]);
  addCylinder(root, 0.72, 1.05, 11.2, 14, m.warmWhite, 'CenterMast', [0, 6.1, 0]);
  addCylinder(root, 0.84, 0.84, 0.3, 14, m.glowMagenta, 'AccentBand1', [0, 4.0, 0]);
  addCylinder(root, 0.8, 0.8, 0.3, 14, m.glowWarm, 'AccentBand2', [0, 7.6, 0]);
  addSphere(root, 0.95, 12, 10, m.glowWarm, 'SpireCrown', [0, 12.1, 0]);

  // Animated rising & rotating panoramic observation cabin ring!
  const skyRing = new THREE.Group();
  skyRing.name = 'Anim_SkyRing';
  skyRing.position.y = 5.5;
  addCylinder(skyRing, 2.55, 2.4, 0.95, 18, m.turquoise, 'CabinBody', [0, 0, 0]);
  addCylinder(skyRing, 2.62, 2.62, 0.48, 18, m.glowCyan, 'CabinWindows', [0, 0.05, 0]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addSphere(skyRing, 0.18, 6, 5, i % 2 === 0 ? m.glowWarm : m.glowMagenta, 'RingLight', [Math.cos(a) * 2.65, -0.42, Math.sin(a) * 2.65]);
  }
  root.add(skyRing);

  return root;
}

// =========================================================================
// COMMERCIAL GALLERY, FOOD CART, FIRST-AID/INFO POST & PHOTO SPOT (64 GLBs)
// =========================================================================

export function buildMiniShopping(m) {
  const root = new THREE.Group();
  root.name = 'MiniShoppingCenter';

  // Spacious stone courtyard terrace
  addBox(root, [7.6, 0.28, 5.4], m.sandStone, 'MallPlaza', [0, 0.14, 0]);
  // Ground floor main gallery building with 3 illuminated boutique storefronts
  addBox(root, [6.8, 2.2, 3.6], m.warmWhite, 'MallGround', [0, 1.38, -0.5]);
  const awnings = [m.coral, m.turquoise, m.mango];
  for (let i = -1; i <= 1; i++) {
    const bx = i * 2.1;
    addBox(root, [1.55, 1.35, 0.14], m.glowWarm, 'StoreWin', [bx, 1.15, 1.32]);
    addStripedAwning(root, 1.85, 0.95, 0.28, 6, awnings[i + 1], m.warmWhite, [bx, 2.25, 1.75]);
  }
  // Upper café terrace & glass pavilion
  addBox(root, [5.4, 1.75, 2.8], m.cream, 'MallUpper', [0, 3.32, -0.7]);
  addBox(root, [4.6, 0.95, 0.14], m.glowCyan, 'UpperGlass', [0, 3.35, 0.72]);
  addPitchedRoof(root, 5.8, 3.2, 1.05, 0.28, m.terracotta, m.gold, [0, 4.2, -0.7]);
  // Decorative rooftop sign & entrance lanterns
  addBox(root, [2.6, 0.55, 0.18], m.turquoise, 'MallSignBoard', [0, 2.75, 1.35]);
  addBox(root, [2.1, 0.22, 0.22], m.glowWarm, 'MallSignGlow', [0, 2.75, 1.35]);
  for (const sx of [-3.3, 3.3]) {
    addCylinder(root, 0.08, 0.1, 2.2, 8, m.navy, 'MallLampPost', [sx, 1.3, 2.1]);
    addSphere(root, 0.22, 8, 6, m.glowWarm, 'MallLampGlow', [sx, 2.52, 2.1]);
  }
  return root;
}

export function buildFoodCart(m) {
  const root = new THREE.Group();
  root.name = 'TropicalFoodCart';

  // Compact wooden cart body + wheels + counter + colorful striped canopy
  addBox(root, [1.65, 0.92, 0.98], m.warmWhite, 'CartBody', [0, 0.68, 0]);
  addBox(root, [1.75, 0.14, 1.12], m.coral, 'CartCounter', [0, 1.18, 0]);
  for (const wx of [-0.62, 0.62]) {
    addCylinder(root, 0.28, 0.28, 0.12, 12, m.darkWood, 'Wheel', [wx, 0.28, 0.54], [1, 1, 1], [Math.PI / 2, 0, 0]);
    addCylinder(root, 0.28, 0.28, 0.12, 12, m.darkWood, 'WheelB', [wx, 0.28, -0.54], [1, 1, 1], [Math.PI / 2, 0, 0]);
  }
  for (const px of [-0.72, 0.72]) {
    addCylinder(root, 0.04, 0.04, 1.25, 6, m.gold, 'CanopyPole', [px, 1.82, -0.38]);
    addCylinder(root, 0.04, 0.04, 1.25, 6, m.gold, 'CanopyPoleF', [px, 1.82, 0.38]);
  }
  addStripedAwning(root, 2.05, 1.35, 0.32, 6, m.mango, m.warmWhite, [0, 2.48, 0]);
  addSphere(root, 0.12, 8, 6, m.glowWarm, 'CartLamp', [0, 2.24, 0.45]);
  return root;
}

export function buildFirstAidPost(m) {
  const root = new THREE.Group();
  root.name = 'FirstAidAndInfoPost';

  // Clean welcoming tropical medical/info pavilion
  addBox(root, [3.2, 0.22, 2.6], m.sandStone, 'PostBase', [0, 0.11, 0]);
  addBox(root, [2.6, 1.85, 2.0], m.warmWhite, 'PostWalls', [0, 1.14, -0.1]);
  addPitchedRoof(root, 3.0, 2.4, 0.85, 0.22, m.turquoise, m.warmWhite, [0, 2.08, -0.1]);
  addBox(root, [0.95, 0.78, 0.12], m.glowCyan, 'ServiceWindow', [0, 1.12, 0.92]);
  // Emblem badge above door
  addBox(root, [0.52, 0.16, 0.14], m.coral, 'CrossH', [0, 1.82, 0.95]);
  addBox(root, [0.16, 0.52, 0.14], m.coral, 'CrossV', [0, 1.82, 0.95]);
  addSphere(root, 0.16, 8, 6, m.glowWarm, 'Beacon', [0, 2.98, -0.1]);
  return root;
}

export function buildPhotoSpot(m) {
  const root = new THREE.Group();
  root.name = 'TropicalPhotoSpot';

  // Scenic tropical photo archway with glowing star garland
  addCylinder(root, 1.55, 1.7, 0.18, 16, m.sandStone, 'PhotoPlatform', [0, 0.09, 0]);
  addCylinder(root, 0.12, 0.15, 2.5, 8, m.lightWood, 'ArchL', [-1.05, 1.35, 0]);
  addCylinder(root, 0.12, 0.15, 2.5, 8, m.lightWood, 'ArchR', [1.05, 1.35, 0]);
  addBox(root, [2.45, 0.28, 0.26], m.turquoise, 'ArchTop', [0, 2.65, 0]);
  for (let i = -2; i <= 2; i++) {
    addSphere(root, 0.14, 8, 6, i % 2 === 0 ? m.glowWarm : m.coral, 'Garland', [i * 0.48, 2.86, 0]);
  }
  return root;
}
