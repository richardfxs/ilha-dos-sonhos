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

export function buildIslandGateway(m) {
  const root = new THREE.Group();
  root.name = 'IslandGateway';

  // Grand sculpted stone & terracotta columns
  for (const x of [-2.4, 2.4]) {
    addBox(root, [1.2, 0.3, 1.1], m.sandStone, 'Plinth', [x, 0.15, 0]);
    addLathe(root, [
      [0.44, 0], [0.5, 0.14], [0.4, 0.28], [0.35, 0.45],
      [0.32, 2.8], [0.42, 3.0], [0.52, 3.16], [0.48, 3.28], [0, 3.28],
    ], 14, m.cream, 'Column', [x, 0.3, 0]);
    addBox(root, [1.1, 0.22, 1.0], m.coral, 'Capital', [x, 3.68, 0]);
    addBox(root, [0.96, 0.12, 0.9], m.gold, 'Abacus', [x, 3.84, 0]);

    // Warm glass lantern crown
    addBox(root, [0.68, 0.14, 0.62], m.iron, 'LampBase', [x, 3.96, 0]);
    addSphere(root, 0.3, 8, 6, m.glowWarm, 'LampCore', [x, 4.28, 0]);
    addCone(root, 0.46, 0.34, 6, m.teal, 'LampRoof', [x, 4.66, 0]);
    addSphere(root, 0.1, 6, 5, m.gold, 'LampFinial', [x, 4.88, 0]);
  }

  // Sweeping coral & gold tropical arch
  const archPts = [[-2.35, 3.7, 0], [-2.0, 4.35, 0], [-1.25, 4.78, 0], [0, 4.95, 0], [1.25, 4.78, 0], [2.0, 4.35, 0], [2.35, 3.7, 0]];
  addTube(root, archPts, 0.24, m.coral, 'MainArch', 10);
  addTube(root, archPts.map(([x, y, z]) => [x, y + 0.18, z]), 0.06, m.cream, 'ArchTrimTop', 7);
  addTube(root, archPts.map(([x, y, z]) => [x, y - 0.15, z + 0.18]), 0.045, m.gold, 'ArchTrimGold', 6);

  // Sunburst shell medallion & tropical welcome sign
  addBox(root, [2.75, 0.64, 0.22], m.darkWood, 'SignBoard', [0, 4.25, 0.24]);
  addBox(root, [2.56, 0.46, 0.08], m.teal, 'SignFace', [0, 4.25, 0.36]);
  addTorus(root, 0.46, 0.08, 8, 24, m.gold, 'SunRing', [0, 4.95, 0.24]);
  addSphere(root, 0.28, 10, 8, m.turquoise, 'SunCore', [0, 4.95, 0.28]);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    addCone(root, 0.07, 0.28, 5, m.gold, 'SunRay', [Math.cos(a) * 0.62, 4.95 + Math.sin(a) * 0.62, 0.24], [0, 0, a - Math.PI / 2]);
  }

  // Flanking tropical planters & welcome bollards
  for (const side of [-1, 1]) {
    addPlanterBox(root, 1.15, 0.85, 0.65, m.coral, m.leaf, side > 0 ? m.flamingo : m.mango, [side * 3.65, 0, 0.15]);
    addCylinder(root, 0.16, 0.2, 0.85, 8, m.sandStone, 'Bollard', [side * 1.45, 0.425, 0.65]);
    addSphere(root, 0.16, 8, 6, m.gold, 'BollardCap', [side * 1.45, 0.9, 0.65]);
  }

  return root;
}

export function buildRestaurant(m) {
  const root = new THREE.Group();
  root.name = 'Restaurant';

  // Elevated veranda terrace
  addBox(root, [4.6, 0.3, 3.8], m.sandStone, 'Terrace', [0, 0.15, 0]);
  addBox(root, [4.3, 0.12, 3.5], m.lightWood, 'Deck', [0, 0.34, 0]);

  // Main two-tier tropical stucco building
  addBox(root, [3.6, 2.05, 2.55], m.cream, 'GroundFloor', [0, 1.4, -0.25]);
  addBox(root, [2.4, 1.15, 1.85], m.warmWhite, 'UpperTier', [0, 3.05, -0.25]);

  // Terracotta hip roofs on both tiers
  addHipRoof(root, 4.1, 3.05, 0.95, m.terracotta, m.gold, [0, 2.42, -0.25]);
  addHipRoof(root, 2.9, 2.35, 0.85, m.coral, m.gold, [0, 3.62, -0.25]);

  // Arched front entrance & warm glowing windows
  addBox(root, [0.95, 1.48, 0.14], m.darkWood, 'DoorFrame', [0, 1.12, 1.02]);
  addBox(root, [0.76, 1.32, 0.16], m.glowWarm, 'DoorGlass', [0, 1.12, 1.04]);
  for (const wx of [-1.22, 1.22]) {
    addBox(root, [0.78, 0.88, 0.12], m.teal, 'WinFrame', [wx, 1.35, 1.02]);
    addBox(root, [0.64, 0.72, 0.14], m.glowWarm, 'WinGlass', [wx, 1.35, 1.04]);
    addPlanterBox(root, 0.84, 0.34, 0.28, m.coral, m.leafLight, m.mango, [wx, 0.65, 1.18]);
  }

  // Striped veranda awning
  addStripedAwning(root, 3.6, 1.05, 0.34, 10, m.coral, m.warmWhite, [0, 2.16, 1.48]);
  for (const px of [-1.72, 1.72]) {
    addCylinder(root, 0.07, 0.08, 1.75, 7, m.wood, 'PorchPost', [px, 1.24, 1.82]);
  }

  // Two outdoor patio umbrella tables
  for (const tx of [-1.45, 1.45]) {
    addCylinder(root, 0.42, 0.42, 0.07, 10, m.warmWhite, 'TableTop', [tx, 0.96, 1.52]);
    addCylinder(root, 0.06, 0.12, 0.56, 7, m.iron, 'TableLeg', [tx, 0.68, 1.52]);
    addCylinder(root, 0.035, 0.035, 1.35, 6, m.wood, 'UmbrellaPole', [tx, 1.55, 1.52]);
    addCone(root, 0.72, 0.28, 8, tx < 0 ? m.turquoise : m.mango, 'Umbrella', [tx, 2.18, 1.52]);
  }

  // Rooftop gold signboard
  addBox(root, [1.9, 0.48, 0.12], m.navy, 'SignBoard', [0, 2.82, 0.74]);
  addBox(root, [1.74, 0.34, 0.14], m.gold, 'SignTrim', [0, 2.82, 0.75]);

  return root;
}

export function buildKiosk(m) {
  const root = new THREE.Group();
  root.name = 'Kiosk';

  // Stone base & rounded timber counter
  addBox(root, [2.5, 0.2, 2.05], m.sandStone, 'Base', [0, 0.1, 0]);
  addBox(root, [2.05, 1.12, 1.48], m.mango, 'Body', [0, 0.76, 0]);
  addBox(root, [2.35, 0.14, 1.76], m.wood, 'CounterBase', [0, 1.34, 0.06]);
  addBox(root, [2.42, 0.1, 1.82], m.warmWhite, 'CounterTop', [0, 1.44, 0.06]);

  // Decorative front panel & colorful tropical drinks/ice-cream display
  addBox(root, [1.45, 0.62, 0.08], m.flamingo, 'FrontPanel', [0, 0.68, 0.76]);
  addBox(root, [1.56, 0.08, 0.1], m.gold, 'PanelTrim', [0, 1.02, 0.77]);
  for (let i = -1; i <= 1; i++) {
    addCylinder(root, 0.09, 0.07, 0.24, 8, i === 0 ? m.turquoise : m.coral, 'DrinkJar', [i * 0.42, 1.62, 0.56]);
  }

  // Corner timber posts
  for (const px of [-0.98, 0.98]) {
    for (const pz of [-0.68, 0.68]) {
      addCylinder(root, 0.065, 0.08, 2.35, 7, m.darkWood, 'Post', [px, 1.32, pz]);
    }
  }

  // Striped gable canopy roof
  addStripedAwning(root, 2.65, 1.15, 0.42, 8, m.crimson, m.warmWhite, [0, 2.66, 0.54]);
  addStripedAwning(root, 2.65, 1.15, 0.42, 8, m.crimson, m.warmWhite, [0, 2.66, -0.54], [0, Math.PI, 0]);
  addBox(root, [2.72, 0.14, 0.18], m.gold, 'Ridge', [0, 2.88, 0]);

  // Hanging lanterns & rooftop ice cream cone icon
  for (const lx of [-0.68, 0, 0.68]) {
    addSphere(root, 0.11, 7, 6, m.glowWarm, 'Lantern', [lx, 2.28, 0.85]);
  }
  addCone(root, 0.22, 0.55, 10, m.lightWood, 'IconCone', [0, 3.22, 0], [Math.PI, 0, 0]);
  addSphere(root, 0.26, 8, 7, m.flamingo, 'IconScoop', [0, 3.55, 0]);
  addSphere(root, 0.16, 7, 6, m.banana, 'IconScoop2', [0.06, 3.76, 0.04]);

  return root;
}

export function buildSouvenirShop(m) {
  const root = new THREE.Group();
  root.name = 'SouvenirShop';

  addBox(root, [3.6, 0.24, 2.9], m.sandStone, 'Plinth', [0, 0.12, 0]);
  addBox(root, [3.1, 2.1, 2.25], m.turquoise, 'MainWalls', [0, 1.29, -0.1]);
  // Timber corner trim
  for (const cx of [-1.52, 1.52]) {
    for (const cz of [-1.2, 1.0]) {
      addBox(root, [0.16, 2.15, 0.16], m.warmWhite, 'CornerTrim', [cx, 1.3, cz]);
    }
  }

  // Pitched coral roof with dormer
  addPitchedRoof(root, 3.15, 2.3, 1.1, 0.34, m.coral, m.gold, [0, 2.34, -0.1]);

  // Shopfront bay windows & striped awning
  addBox(root, [0.85, 1.48, 0.14], m.wood, 'Door', [-0.65, 0.98, 1.03]);
  addBox(root, [1.12, 1.05, 0.14], m.glowCyan, 'DisplayWindow', [0.65, 1.12, 1.03]);
  addBox(root, [1.24, 0.14, 0.24], m.warmWhite, 'WindowSill', [0.65, 0.58, 1.08]);
  addStripedAwning(root, 3.0, 0.85, 0.3, 8, m.mango, m.warmWhite, [0, 2.08, 1.35]);

  // Decorative surfboards leaning outside
  addSphere(root, 0.24, 8, 6, m.flamingo, 'Surfboard1', [-1.72, 1.05, 0.72], [0.22, 3.4, 0.92]);
  addSphere(root, 0.24, 8, 6, m.banana, 'Surfboard2', [-1.82, 0.98, 0.35], [0.22, 3.1, 0.92]);

  // Rooftop shell / star crest
  addSphere(root, 0.42, 8, 6, m.gold, 'RoofCrest', [0, 3.68, 0.2], [1.2, 0.85, 0.35]);
  addPlanterBox(root, 0.95, 0.45, 0.36, m.terracotta, m.leaf, m.orchid, [1.1, 0.24, 1.25]);

  return root;
}

export function buildTicketBooth(m) {
  const root = new THREE.Group();
  root.name = 'TicketBooth';

  // Octagonal stone base & pavilion body
  addCylinder(root, 1.42, 1.54, 0.22, 8, m.sandStone, 'Plinth', [0, 0.11, 0]);
  addCylinder(root, 1.18, 1.22, 1.08, 8, m.cream, 'LowerBody', [0, 0.76, 0]);
  addCylinder(root, 1.28, 1.28, 0.12, 8, m.wood, 'CounterLedge', [0, 1.34, 0]);
  // Upper glass booth section
  addCylinder(root, 1.08, 1.08, 0.88, 8, m.glass, 'GlassBooth', [0, 1.84, 0]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    addCylinder(root, 0.055, 0.055, 0.94, 6, m.gold, 'CornerMullion', [Math.cos(a) * 1.12, 1.84, Math.sin(a) * 1.12]);
  }
  // Ornate turquoise & gold dome roof
  addCylinder(root, 1.48, 1.56, 0.22, 8, m.coral, 'Eave', [0, 2.38, 0]);
  addSphere(root, 1.26, 12, 8, m.teal, 'Dome', [0, 2.45, 0], [1, 0.72, 1]);
  addTorus(root, 1.44, 0.06, 6, 16, m.gold, 'EaveTrim', [0, 2.34, 0], [Math.PI / 2, 0, 0]);
  addCone(root, 0.16, 0.65, 8, m.gold, 'Spire', [0, 3.55, 0]);
  addSphere(root, 0.14, 8, 6, m.glowWarm, 'SpireOrb', [0, 3.22, 0]);

  return root;
}

export function buildRestroom(m) {
  const root = new THREE.Group();
  root.name = 'Restroom';

  addBox(root, [3.1, 0.22, 2.45], m.sandStone, 'Base', [0, 0.11, 0]);
  addBox(root, [2.75, 1.88, 1.95], m.warmWhite, 'Walls', [0, 1.16, 0]);
  // Stone wainscot
  addBox(root, [2.82, 0.56, 2.02], m.sandStone, 'Wainscot', [0, 0.5, 0]);
  // Tropical hip roof with raised ventilation cupola
  addHipRoof(root, 3.25, 2.45, 0.85, m.teal, m.gold, [0, 2.1, 0]);
  addBox(root, [0.95, 0.32, 0.75], m.cream, 'Cupola', [0, 2.86, 0]);
  addHipRoof(root, 1.2, 0.98, 0.35, m.coral, m.gold, [0, 3.02, 0]);

  // Twin entrance doors (left & right) with skyBlue & flamingo plaques
  addBox(root, [0.68, 1.38, 0.1], m.wood, 'DoorL', [-0.68, 0.92, 0.98]);
  addBox(root, [0.68, 1.38, 0.1], m.wood, 'DoorR', [0.68, 0.92, 0.98]);
  addBox(root, [0.32, 0.32, 0.08], m.skyBlue, 'SignL', [-0.68, 1.78, 1.01]);
  addBox(root, [0.32, 0.32, 0.08], m.flamingo, 'SignR', [0.68, 1.78, 1.01]);
  addPlanterBox(root, 0.55, 0.42, 0.32, m.terracotta, m.leafLight, m.mango, [0, 0.22, 1.1]);

  return root;
}

export function buildStaffCenter(m) {
  const root = new THREE.Group();
  root.name = 'StaffCenter';

  addBox(root, [3.8, 0.24, 2.9], m.sandStone, 'Base', [0, 0.12, 0]);
  addBox(root, [3.2, 1.95, 2.15], m.cream, 'Body', [0, 1.21, -0.15]);
  addBox(root, [3.26, 0.38, 2.22], m.navy, 'BaseBand', [0, 0.42, -0.15]);
  addPitchedRoof(root, 3.3, 2.25, 0.95, 0.32, m.navy, m.gold, [0, 2.18, -0.15]);

  // Porch overhang & supply crates
  addStripedAwning(root, 2.8, 0.78, 0.24, 6, m.teal, m.warmWhite, [0, 1.95, 1.25]);
  addBox(root, [0.82, 1.45, 0.12], m.wood, 'Door', [-0.55, 0.96, 0.94]);
  addBox(root, [0.95, 0.8, 0.12], m.glowWarm, 'OfficeWindow', [0.65, 1.25, 0.94]);
  addBox(root, [0.46, 0.42, 0.46], m.lightWood, 'Crate1', [1.45, 0.45, 0.85]);
  addBox(root, [0.36, 0.36, 0.36], m.wood, 'Crate2', [1.45, 0.84, 0.85], [0, 0.4, 0]);

  // Operations radio mast & weathervane on roof
  addCylinder(root, 0.04, 0.06, 1.4, 6, m.steelLight, 'AntennaMast', [0.85, 3.55, -0.15]);
  addSphere(root, 0.12, 6, 5, m.glowCyan, 'AntennaBeacon', [0.85, 4.25, -0.15]);

  return root;
}

export function buildLagoonPier(m) {
  const root = new THREE.Group();
  root.name = 'LagoonPier';

  // Long weathered timber pier extending +Z into the harbor
  const pierLen = 8.4;
  const pierW = 2.8;
  addBox(root, [pierW, 0.24, pierLen], m.wood, 'MainDeck', [0, 0.48, pierLen / 2 - 1.2]);
  // Individual plank highlights
  for (let i = 0; i < 20; i++) {
    const z = -1.0 + i * 0.41;
    addBox(root, [pierW - 0.14, 0.06, 0.32], i % 2 ? m.lightWood : m.wood, 'Plank', [0, 0.62, z]);
  }
  // Support pilings extending deep into the water
  for (const x of [-1.22, 1.22]) {
    for (let z = -0.8; z <= 6.8; z += 1.52) {
      addCylinder(root, 0.13, 0.16, 2.35, 8, m.darkWood, 'Piling', [x, -0.12, z]);
      addSphere(root, 0.16, 7, 5, m.gold, 'PostCap', [x, 1.08, z]);
    }
    // Rope handrail
    addTube(root, [[x, 0.92, -0.8], [x, 0.92, 0.72], [x, 0.92, 2.24], [x, 0.92, 3.76], [x, 0.92, 5.28], [x, 0.92, 6.8]], 0.045, m.cream, 'RopeRail', 6);
  }

  // Harbor Master's shade gazebo at landward end
  for (const gx of [-1.15, 1.15]) {
    for (const gz of [-0.65, 1.15]) {
      addCylinder(root, 0.075, 0.09, 2.2, 7, m.wood, 'GazeboPost', [gx, 1.65, gz]);
    }
  }
  addHipRoof(root, 2.7, 2.2, 0.75, m.terracotta, m.gold, [0, 2.75, 0.25]);
  // Warm pier lamp at the tip
  addCylinder(root, 0.055, 0.08, 2.05, 8, m.iron, 'TipLampPost', [1.05, 1.62, 6.45]);
  addSphere(root, 0.2, 8, 6, m.glowWarm, 'TipLampBulb', [1.05, 2.72, 6.45]);
  addCone(root, 0.32, 0.2, 8, m.teal, 'TipLampCap', [1.05, 2.94, 6.45]);

  // Two moored colorful harbor sailboats!
  const boats = [
    { pos: [-2.45, -0.18, 4.4], rot: 0.22, hull: m.coral, sail: m.warmWhite },
    { pos: [2.55, -0.18, 5.5], rot: -0.35, hull: m.skyBlue, sail: m.banana },
  ];
  for (let bIdx = 0; bIdx < boats.length; bIdx++) {
    const b = boats[bIdx];
    const boat = new THREE.Group();
    boat.name = `Anim_HarborBoat_${bIdx}`;
    boat.position.set(...b.pos);
    boat.rotation.y = b.rot;
    addSphere(boat, 0.68, 10, 8, b.hull, 'Hull', [0, 0.12, 0], [0.82, 0.45, 2.15]);
    addBox(boat, [0.9, 0.1, 2.1], m.lightWood, 'BoatDeck', [0, 0.36, 0]);
    addBox(boat, [0.68, 0.35, 0.78], m.warmWhite, 'Cabin', [0, 0.56, -0.25]);
    addCylinder(boat, 0.04, 0.055, 2.35, 7, m.wood, 'Mast', [0, 1.52, 0.15]);
    // Triangular sail
    const sailShape = new THREE.Shape();
    sailShape.moveTo(0, 0);
    sailShape.lineTo(0, 1.85);
    sailShape.lineTo(-1.15, 0.15);
    sailShape.closePath();
    const sailGeo = new THREE.ExtrudeGeometry(sailShape, { depth: 0.04, bevelEnabled: false });
    addMesh(boat, sailGeo, b.sail, 'MainSail', [0, 0.72, 0.1], [0, Math.PI / 2, 0]);
    root.add(boat);
  }

  return root;
}
