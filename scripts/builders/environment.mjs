import * as THREE from 'three';
import {
  addBox,
  addCone,
  addCylinder,
  addHipRoof,
  addLathe,
  addMesh,
  addPlanterBox,
  addSphere,
  addStripedAwning,
  addTorus,
  addTube,
} from './helpers.mjs';

function makePalmTree(m, height, curveX, frondCount, hasCoconuts = true) {
  const g = new THREE.Group();
  const trunkPts = [
    [0, 0, 0],
    [curveX * 0.22, height * 0.34, 0],
    [curveX * 0.66, height * 0.68, 0.08],
    [curveX, height, 0.12],
  ];
  const curve = new THREE.CatmullRomCurve3(trunkPts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const segs = 12;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const p0 = curve.getPoint(t0);
    const p1 = curve.getPoint(t1);
    const mid = p0.clone().lerp(p1, 0.5);
    const len = p0.distanceTo(p1) * 1.15;
    const rBot = THREE.MathUtils.lerp(0.25, 0.095, t0);
    const rTop = THREE.MathUtils.lerp(0.21, 0.082, t1);
    const dir = p1.clone().sub(p0).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const euler = new THREE.Euler().setFromQuaternion(q);
    addCylinder(g, rTop, rBot, len, 7, i % 2 ? m.palmBark : m.wood, 'TrunkSeg', [mid.x, mid.y, mid.z], [euler.x, euler.y, euler.z]);
  }

  const crown = new THREE.Vector3(curveX, height, 0.12);
  if (hasCoconuts) {
    for (let c = 0; c < 4; c++) {
      const a = (c / 4) * Math.PI * 2 + 0.3;
      addSphere(g, 0.135, 7, 5, m.darkWood, 'Coconut', [crown.x + Math.cos(a) * 0.17, crown.y - 0.14, crown.z + Math.sin(a) * 0.17]);
    }
  }

  // Sculpted arching feathered fronds with V-folded leaflet clusters
  for (let i = 0; i < frondCount; i++) {
    const a = (i / frondCount) * Math.PI * 2 + (i % 2) * 0.16;
    const fLen = 1.72 + (i % 3) * 0.24;
    const lift = 0.48 + (i % 2) * 0.26;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    const sx = -dz;
    const sz = dx;
    const fMat = i % 3 === 0 ? m.leafLight : i % 2 === 0 ? m.leaf : m.leafDark;

    addTube(g, [
      [crown.x, crown.y, crown.z],
      [crown.x + dx * fLen * 0.45, crown.y + lift, crown.z + dz * fLen * 0.45],
      [crown.x + dx * fLen, crown.y - 0.28, crown.z + dz * fLen],
    ], 0.036, m.leafDark, 'FrondStem', 5);

    for (let s = 1; s <= 5; s++) {
      const t = s / 5.4;
      const fx = crown.x + dx * fLen * t;
      const fz = crown.z + dz * fLen * t;
      const fy = crown.y + Math.sin(Math.PI * t) * lift - t * 0.28;
      const w = Math.sin(Math.PI * t) * 0.42 + 0.12;
      for (const side of [-1, 1]) {
        addSphere(g, 0.22, 5, 4, fMat, 'Leaflet', [fx + sx * side * w * 0.55, fy - 0.04, fz + sz * side * w * 0.55], [w * 1.1, 0.14, w * 1.1]);
      }
    }
  }
  return g;
}

export function buildPalmTall(m) {
  const root = new THREE.Group();
  root.name = 'PalmTall';
  root.add(makePalmTree(m, 4.2, 0.76, 9, true));
  return root;
}

export function buildPalmFan(m) {
  // Palmeira Leque (Washingtonia) — stout textured trunk + dramatic pleated fan fronds!
  const root = new THREE.Group();
  root.name = 'PalmFan';

  for (let i = 0; i < 8; i++) {
    const y = i * 0.34 + 0.17;
    const r = THREE.MathUtils.lerp(0.32, 0.2, i / 8);
    addCylinder(root, r * 0.94, r, 0.38, 8, i % 2 ? m.palmBark : m.darkWood, 'FanTrunk', [0, y, 0]);
  }
  const topY = 2.85;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const tier = i % 2;
    const pitch = tier ? 0.52 : 0.92;
    const len = tier ? 1.15 : 1.38;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    addTube(root, [[0, topY, 0], [dx * len * 0.65, topY + Math.cos(pitch) * 0.65, dz * len * 0.65]], 0.038, m.leafDark, 'Petiole', 5);
    // Fan blade rosette at tip
    const tipX = dx * len * 0.85;
    const tipY = topY + Math.cos(pitch) * 0.72;
    const tipZ = dz * len * 0.85;
    addCylinder(root, 0.58, 0.12, 0.08, 7, tier ? m.leafLight : m.leaf, 'FanBlade', [tipX, tipY, tipZ], [Math.sin(a) * 0.45, -a, -Math.cos(a) * 0.45]);
  }
  return root;
}

export function buildPalmRoyal(m) {
  // Palmeira Imperial — tall slender ringed column, smooth emerald crownshaft & majestic crown!
  const root = new THREE.Group();
  root.name = 'PalmRoyal';

  addCylinder(root, 0.18, 0.28, 3.8, 10, m.sandStone, 'RoyalTrunk', [0, 1.9, 0]);
  for (let y = 0.4; y < 3.7; y += 0.42) {
    addTorus(root, THREE.MathUtils.lerp(0.27, 0.19, y / 3.8), 0.018, 5, 10, m.palmBark, 'TrunkRing', [0, y, 0], [Math.PI / 2, 0, 0]);
  }
  addCylinder(root, 0.16, 0.19, 1.15, 10, m.crownShaft, 'Crownshaft', [0, 4.35, 0]);

  const crownY = 4.92;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    const fLen = 1.95;
    const lift = i % 2 === 0 ? 0.72 : 0.25;
    const fMat = i % 2 === 0 ? m.leafLight : m.leaf;
    addTube(root, [
      [0, crownY, 0],
      [dx * fLen * 0.5, crownY + lift, dz * fLen * 0.5],
      [dx * fLen, crownY - 0.15, dz * fLen],
    ], 0.036, m.leafDark, 'RoyalFrond', 5);
    for (let s = 1; s <= 4; s++) {
      const t = s / 4.4;
      const w = Math.sin(Math.PI * t) * 0.54 + 0.14;
      addSphere(root, 0.24, 5, 4, fMat, 'RoyalLeaf', [dx * fLen * t, crownY + Math.sin(Math.PI * t) * lift - t * 0.15, dz * fLen * t], [w, 0.16, w]);
    }
  }
  return root;
}

export function buildPalmCluster(m) {
  const root = new THREE.Group();
  root.name = 'PalmCluster';
  const p1 = makePalmTree(m, 4.3, 0.88, 8, true);
  p1.position.set(-0.35, 0, -0.2);
  p1.rotation.y = 0.4;
  const p2 = makePalmTree(m, 3.05, 0.64, 7, true);
  p2.position.set(0.45, 0, 0.35);
  p2.rotation.y = 3.2;
  root.add(p1, p2);
  addSphere(root, 0.4, 7, 5, m.leafLight, 'BaseFern1', [0.1, 0.22, -0.25], [1.4, 0.6, 1.2]);
  addSphere(root, 0.34, 7, 5, m.sandStone, 'BaseRock', [-0.45, 0.16, 0.38], [1.2, 0.65, 1.0]);
  return root;
}

export function buildTropicalTree(m) {
  const root = new THREE.Group();
  root.name = 'TropicalTree';

  addCylinder(root, 0.18, 0.34, 1.9, 8, m.wood, 'Trunk', [0, 0.95, 0]);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    addTube(root, [[0, 1.35, 0], [Math.cos(a) * 0.62, 2.0, Math.sin(a) * 0.62]], 0.105, m.wood, 'Branch', 6);
  }

  const puffs = [
    [0, 2.8, 0, 1.18, m.leaf],
    [-0.82, 2.38, 0.42, 0.84, m.leafLight],
    [0.84, 2.42, -0.35, 0.88, m.leafDark],
    [0.15, 2.48, 0.82, 0.8, m.leafLime],
    [-0.36, 2.58, -0.76, 0.82, m.leaf],
    [0.2, 3.3, 0.1, 0.74, m.leafLight],
  ];
  for (const [x, y, z, r, mat] of puffs) {
    addSphere(root, r, 9, 7, mat, 'CanopyPuff', [x, y, z], [1.12, 0.8, 1.12]);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addSphere(root, 0.165, 6, 5, i % 3 === 0 ? m.flamingo : i % 2 ? m.mango : m.coral, 'TreeBlossom', [Math.cos(a) * 1.0, 2.52 + (i % 3) * 0.24, Math.sin(a) * 1.0]);
  }
  return root;
}

export function buildTropicalBush(m) {
  // Broadleaf tropical bush with monstera-like leaves & vibrant heliconia blooms
  const root = new THREE.Group();
  root.name = 'TropicalBush';

  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const r = 0.25 + (i % 2) * 0.2;
    addSphere(root, 0.34, 7, 5, i % 2 ? m.leaf : m.leafDark, 'BushBody', [Math.cos(a) * r, 0.28 + (i % 2) * 0.1, Math.sin(a) * r], [1.2, 0.75, 1.1]);
  }
  // Arching broad tropical leaves
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.2;
    addSphere(root, 0.28, 6, 4, m.leafLight, 'BroadLeaf', [Math.cos(a) * 0.52, 0.56, Math.sin(a) * 0.52], [1.4, 0.22, 0.85]);
  }
  // Red/orange tropical heliconia spikes
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    addCone(root, 0.08, 0.32, 6, i === 0 ? m.coral : m.mango, 'Heliconia', [Math.cos(a) * 0.24, 0.76, Math.sin(a) * 0.24], [Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25]);
  }
  return root;
}

export function buildFlowerBed(m) {
  // Circular stone-edged tropical flower bed
  const root = new THREE.Group();
  root.name = 'FlowerBed';

  addCylinder(root, 1.15, 1.24, 0.2, 12, m.sandStone, 'BedRing', [0, 0.1, 0]);
  addCylinder(root, 1.0, 1.0, 0.18, 12, m.darkWood, 'Soil', [0, 0.13, 0]);
  const flowerMats = [m.flamingo, m.mango, m.orchid, m.coral, m.banana];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r = i < 4 ? 0.32 : 0.74;
    addSphere(root, 0.2, 6, 5, i % 2 ? m.leafLight : m.leaf, 'Foliage', [Math.cos(a) * r, 0.28, Math.sin(a) * r], [1.1, 0.65, 1.1]);
    addSphere(root, 0.12, 6, 5, flowerMats[i % flowerMats.length], 'Flower', [Math.cos(a) * r, 0.42 + (i < 4 ? 0.1 : 0), Math.sin(a) * r]);
  }
  return root;
}

export function buildPlanterPot(m) {
  // Ornate terracotta tropical planter urn
  const root = new THREE.Group();
  root.name = 'PlanterPot';

  addLathe(root, [[0.28, 0], [0.34, 0.1], [0.28, 0.22], [0.46, 0.56], [0.5, 0.66], [0.42, 0.68], [0, 0.55]], 12, m.terracotta, 'Urn');
  addTorus(root, 0.48, 0.038, 6, 16, m.gold, 'UrnRim', [0, 0.65, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addSphere(root, 0.22, 6, 5, i % 2 ? m.leafLight : m.leaf, 'PlantLeaf', [Math.cos(a) * 0.26, 0.78, Math.sin(a) * 0.26], [1.2, 0.7, 1.0]);
    if (i % 2 === 0) {
      addSphere(root, 0.1, 6, 5, i === 0 ? m.flamingo : m.mango, 'PlantBloom', [Math.cos(a) * 0.22, 0.96, Math.sin(a) * 0.22]);
    }
  }
  return root;
}

export function buildBeachUmbrella(m) {
  // Striped tropical beach umbrella + wooden sun lounger & rolled towel!
  const root = new THREE.Group();
  root.name = 'BeachUmbrella';

  // Tilted umbrella pole & striped canopy
  const umb = new THREE.Group();
  umb.position.set(-0.45, 0, -0.2);
  umb.rotation.z = -0.14;
  addCylinder(umb, 0.045, 0.05, 2.25, 8, m.lightWood, 'UmbrellaPole', [0, 1.12, 0]);
  const segs = 10;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const geo = new THREE.ConeGeometry(1.38, 0.48, 1, 1, false, a0, a1 - a0);
    addMesh(umb, geo, i % 2 === 0 ? m.coral : m.warmWhite, 'UmbrellaWedge', [0, 2.15, 0]);
  }
  addSphere(umb, 0.09, 6, 5, m.gold, 'UmbrellaCap', [0, 2.42, 0]);
  root.add(umb);

  // Wooden sun lounger with turquoise cushion & rolled pillow
  const lounger = new THREE.Group();
  lounger.position.set(0.52, 0, 0.15);
  lounger.rotation.y = 0.25;
  addBox(lounger, [0.78, 0.08, 1.75], m.wood, 'LoungerFrame', [0, 0.26, 0]);
  for (const lx of [-0.32, 0.32]) {
    for (const lz of [-0.68, 0.68]) {
      addBox(lounger, [0.07, 0.26, 0.07], m.darkWood, 'LoungerLeg', [lx, 0.13, lz]);
    }
  }
  addBox(lounger, [0.7, 0.07, 1.15], m.turquoise, 'CushionFlat', [0, 0.34, 0.24]);
  addBox(lounger, [0.7, 0.07, 0.62], m.turquoise, 'CushionBack', [0, 0.54, -0.56], [0.58, 0, 0]);
  addCylinder(lounger, 0.09, 0.09, 0.56, 8, m.mango, 'Pillow', [0, 0.72, -0.74], [0, 0, Math.PI / 2]);
  root.add(lounger);

  return root;
}

export function buildPatioTable(m) {
  // Outdoor tropical cafe table with 4 chairs & turquoise umbrella
  const root = new THREE.Group();
  root.name = 'PatioTable';

  addCylinder(root, 0.68, 0.68, 0.08, 14, m.warmWhite, 'TableTop', [0, 0.78, 0]);
  addTorus(root, 0.68, 0.028, 6, 18, m.gold, 'TableRim', [0, 0.78, 0], [Math.PI / 2, 0, 0]);
  addCylinder(root, 0.07, 0.18, 0.76, 8, m.iron, 'TablePedestal', [0, 0.38, 0]);
  addCylinder(root, 0.038, 0.038, 1.65, 6, m.wood, 'CenterPole', [0, 1.56, 0]);

  // Striped turquoise & cream cafe umbrella
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * Math.PI * 2;
    const a1 = ((i + 1) / 8) * Math.PI * 2;
    const geo = new THREE.ConeGeometry(1.18, 0.42, 1, 1, false, a0, a1 - a0);
    addMesh(root, geo, i % 2 === 0 ? m.turquoise : m.warmWhite, 'PatioUmb', [0, 2.34, 0]);
  }

  // 4 Cafe chairs around table
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const chair = new THREE.Group();
    chair.position.set(Math.cos(a) * 0.92, 0, Math.sin(a) * 0.92);
    chair.rotation.y = -a - Math.PI / 2;
    addBox(chair, [0.42, 0.06, 0.42], m.lightWood, 'ChairSeat', [0, 0.45, 0]);
    addBox(chair, [0.42, 0.44, 0.06], m.coral, 'ChairBack', [0, 0.68, -0.18]);
    for (const cx of [-0.16, 0.16]) {
      for (const cz of [-0.16, 0.16]) {
        addCylinder(chair, 0.025, 0.025, 0.45, 5, m.iron, 'ChairLeg', [cx, 0.225, cz]);
      }
    }
    root.add(chair);
  }
  return root;
}

export function buildBeachProps(m) {
  // Surfboards planted in sand + lifebuoy ring + beach basket & starfish
  const root = new THREE.Group();
  root.name = 'BeachProps';

  addSphere(root, 0.26, 8, 6, m.flamingo, 'Surfboard1', [-0.36, 0.95, 0], [0.22, 3.6, 0.92]);
  addSphere(root, 0.24, 8, 6, m.turquoise, 'Surfboard2', [0.12, 0.88, -0.14], [0.22, 3.2, 0.88]);
  addSphere(root, 0.22, 8, 6, m.mango, 'Surfboard3', [0.54, 0.82, 0.08], [0.22, 3.0, 0.84]);
  // Lifebuoy ring resting on sand
  addTorus(root, 0.32, 0.095, 8, 16, m.crimson, 'Lifebuoy', [-0.65, 0.12, 0.52], [Math.PI / 2, 0, 0]);
  addTorus(root, 0.32, 0.1, 6, 8, m.warmWhite, 'LifebuoyTrim', [-0.65, 0.125, 0.52], [Math.PI / 2, 0, 0.4]);
  // Woven beach basket & starfish
  addCylinder(root, 0.28, 0.22, 0.34, 8, m.bamboo, 'Basket', [0.48, 0.17, 0.55]);
  addSphere(root, 0.14, 5, 4, m.coral, 'Starfish', [0.05, 0.04, 0.68], [1.2, 0.25, 1.2]);
  return root;
}

export function buildDecorativeKiosk(m) {
  // Info / Island Map Decorative Gazebo Kiosk
  const root = new THREE.Group();
  root.name = 'DecorativeKiosk';

  addBox(root, [1.85, 0.2, 1.15], m.sandStone, 'Base', [0, 0.1, 0]);
  for (const x of [-0.74, 0.74]) {
    addCylinder(root, 0.075, 0.09, 2.25, 7, m.wood, 'Post', [x, 1.22, 0]);
  }
  // Island Map Display Board
  addBox(root, [1.36, 1.05, 0.14], m.darkWood, 'MapFrame', [0, 1.32, 0]);
  addBox(root, [1.22, 0.88, 0.16], m.turquoise, 'MapWater', [0, 1.32, 0]);
  addSphere(root, 0.34, 7, 5, m.leafLight, 'MapIsland', [-0.08, 1.34, 0.08], [1.25, 0.85, 0.18]);
  addSphere(root, 0.14, 6, 4, m.leafLime, 'MapIslet', [0.36, 1.32, 0.08], [0.9, 1.1, 0.16]);
  // Tropical hip roof + warm hanging lantern
  addHipRoof(root, 2.15, 1.35, 0.68, m.terracotta, m.gold, [0, 2.34, 0]);
  addSphere(root, 0.11, 6, 5, m.glowWarm, 'InfoLamp', [0, 2.15, 0.28]);
  addPlanterBox(root, 1.35, 0.38, 0.3, m.coral, m.leafLight, m.mango, [0, 0.2, 0.36]);
  return root;
}

export function buildCruisingBoat(m) {
  // Animated scenic sailboat cruising around the island's turquoise coves!
  const root = new THREE.Group();
  root.name = 'CruisingBoat';

  addSphere(root, 0.72, 10, 8, m.warmWhite, 'Hull', [0, 0.12, 0], [0.78, 0.44, 2.15]);
  addBox(root, [0.95, 0.1, 2.1], m.lightWood, 'Deck', [0, 0.36, 0]);
  addBox(root, [0.72, 0.36, 0.82], m.coral, 'Cabin', [0, 0.56, -0.25]);
  addBox(root, [0.74, 0.14, 0.55], m.glass, 'CabinWin', [0, 0.6, -0.18]);
  addCylinder(root, 0.04, 0.055, 2.45, 7, m.wood, 'Mast', [0, 1.56, 0.18]);
  // Billowing main sail + jib sail
  const mainShape = new THREE.Shape();
  mainShape.moveTo(0, 0);
  mainShape.lineTo(0, 1.95);
  mainShape.lineTo(-1.22, 0.14);
  mainShape.closePath();
  addMesh(root, new THREE.ExtrudeGeometry(mainShape, { depth: 0.04, bevelEnabled: false }), m.warmWhite, 'MainSail', [0, 0.74, 0.14], [0, Math.PI / 2, 0]);

  const jibShape = new THREE.Shape();
  jibShape.moveTo(0, 0);
  jibShape.lineTo(0, 1.45);
  jibShape.lineTo(0.85, 0.08);
  jibShape.closePath();
  addMesh(root, new THREE.ExtrudeGeometry(jibShape, { depth: 0.04, bevelEnabled: false }), m.mango, 'JibSail', [0, 0.68, 0.24], [0, Math.PI / 2, 0]);

  // Subtle white wake foam trail behind stern
  addBox(root, [0.68, 0.04, 1.4], m.waterFoam, 'Wake', [0, 0.04, -1.95]);
  return root;
}

export function buildFountain(m) {
  const root = new THREE.Group();
  root.name = 'Fountain';

  addCylinder(root, 2.28, 2.44, 0.48, 16, m.cream, 'OuterBasin', [0, 0.24, 0]);
  addTorus(root, 2.24, 0.14, 8, 28, m.sandStone, 'BasinRim', [0, 0.48, 0], [Math.PI / 2, 0, 0]);
  addCylinder(root, 2.04, 2.04, 0.4, 24, m.water, 'BasinWater', [0, 0.26, 0]);

  addLathe(root, [[0.52, 0], [0.36, 0.35], [0.28, 0.95], [1.14, 1.15], [1.2, 1.32], [0.96, 1.32], [0.24, 1.2], [0.2, 1.95], [0.64, 2.1], [0.68, 2.22], [0, 2.12]], 18, m.cream, 'TierPedestal', [0, 0.35, 0]);
  addCylinder(root, 0.96, 0.96, 0.08, 18, m.water, 'MidWater', [0, 1.62, 0]);
  addSphere(root, 0.25, 10, 8, m.gold, 'FinialOrb', [0, 2.66, 0]);

  const jets = new THREE.Group();
  jets.name = 'Anim_FountainJets';
  jets.position.set(0, 2.66, 0);
  addCone(jets, 0.16, 0.88, 8, m.waterFoam, 'TopJet', [0, 0.46, 0]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addTube(jets, [
      [0, 0.12, 0],
      [Math.cos(a) * 0.56, 0.36, Math.sin(a) * 0.56],
      [Math.cos(a) * 1.18, -1.06, Math.sin(a) * 1.18],
    ], 0.048, m.waterFoam, 'WaterArc', 6);
  }
  root.add(jets);
  return root;
}

export function buildGazebo(m) {
  const root = new THREE.Group();
  root.name = 'Gazebo';
  addCylinder(root, 2.0, 2.15, 0.26, 8, m.sandStone, 'Floor', [0, 0.13, 0]);
  addCylinder(root, 1.85, 1.85, 0.08, 8, m.lightWood, 'Deck', [0, 0.28, 0]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const x = Math.cos(a) * 1.68;
    const z = Math.sin(a) * 1.68;
    addCylinder(root, 0.08, 0.1, 2.15, 7, m.warmWhite, 'Pillar', [x, 1.38, z]);
    addSphere(root, 0.12, 6, 5, m.gold, 'Cap', [x, 2.48, z]);
  }
  addCone(root, 2.35, 1.15, 8, m.coral, 'Roof', [0, 3.05, 0]);
  addTorus(root, 2.2, 0.07, 6, 16, m.gold, 'RoofTrim', [0, 2.5, 0], [Math.PI / 2, 0, 0]);
  addSphere(root, 0.16, 8, 6, m.gold, 'RoofFinial', [0, 3.7, 0]);
  addSphere(root, 0.18, 8, 6, m.glowWarm, 'Chandelier', [0, 2.28, 0]);
  return root;
}

export function buildWoodenBridge(m) {
  const root = new THREE.Group();
  root.name = 'WoodenBridge';
  const span = 6.4;
  const width = 2.6;
  const planks = 18;
  for (let i = 0; i < planks; i++) {
    const t = (i + 0.5) / planks;
    const x = (t - 0.5) * span;
    const archY = Math.sin(Math.PI * t) * 0.85;
    const slope = Math.cos(Math.PI * t) * (Math.PI * 0.85 / span);
    addBox(root, [span / planks - 0.04, 0.14, width], i % 2 ? m.lightWood : m.wood, 'BridgePlank', [x, archY + 0.08, 0], [0, 0, Math.atan(slope)]);
  }
  for (const sideZ of [-width / 2 + 0.1, width / 2 - 0.1]) {
    const beamPts = [];
    const railPts = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const x = (t - 0.5) * span;
      const y = Math.sin(Math.PI * t) * 0.85;
      beamPts.push([x, y, sideZ]);
      railPts.push([x, y + 0.92, sideZ]);
      if (i % 2 === 0) {
        addCylinder(root, 0.075, 0.09, 1.05, 7, m.darkWood, 'RailPost', [x, y + 0.48, sideZ]);
        addSphere(root, 0.1, 6, 5, i === 4 ? m.glowWarm : m.gold, 'PostCap', [x, y + 1.04, sideZ]);
      }
    }
    addTube(root, beamPts, 0.12, m.darkWood, 'ArchBeam', 7);
    addTube(root, railPts, 0.06, m.wood, 'Handrail', 6);
  }
  return root;
}

export function buildBench(m) {
  const root = new THREE.Group();
  root.name = 'Bench';
  for (let i = 0; i < 3; i++) {
    addBox(root, [1.4, 0.06, 0.14], i === 1 ? m.lightWood : m.wood, 'SeatSlat', [0, 0.42, -0.14 + i * 0.15]);
    addBox(root, [1.4, 0.06, 0.12], i === 1 ? m.lightWood : m.wood, 'BackSlat', [0, 0.58 + i * 0.14, -0.24 - i * 0.03], [-0.22, 0, 0]);
  }
  for (const x of [-0.58, 0.58]) {
    addBox(root, [0.09, 0.44, 0.44], m.iron, 'Leg', [x, 0.22, 0]);
    addBox(root, [0.08, 0.5, 0.08], m.iron, 'BackSupport', [x, 0.68, -0.26], [-0.22, 0, 0]);
    addBox(root, [0.07, 0.06, 0.36], m.gold, 'Armrest', [x, 0.62, -0.02]);
  }
  return root;
}

export function buildLampPost(m) {
  const root = new THREE.Group();
  root.name = 'LampPost';
  addCylinder(root, 0.16, 0.25, 0.36, 8, m.iron, 'Base', [0, 0.18, 0]);
  addCylinder(root, 0.055, 0.095, 2.38, 8, m.iron, 'Pole', [0, 1.5, 0]);
  addTorus(root, 0.13, 0.038, 6, 12, m.gold, 'Collar', [0, 2.48, 0], [Math.PI / 2, 0, 0]);
  addTube(root, [[0, 2.55, 0], [0.18, 2.9, 0], [0.44, 2.88, 0]], 0.045, m.iron, 'Arm', 6);
  addTube(root, [[0, 2.28, 0], [0.22, 2.52, 0], [0.34, 2.82, 0]], 0.024, m.gold, 'Scroll', 5);
  addSphere(root, 0.21, 8, 6, m.glowWarm, 'LanternGlass', [0.45, 2.66, 0]);
  addCone(root, 0.29, 0.22, 8, m.teal, 'LanternCap', [0.45, 2.92, 0]);
  return root;
}

export function buildTrashBin(m) {
  const root = new THREE.Group();
  root.name = 'TrashBin';
  addCylinder(root, 0.24, 0.2, 0.68, 8, m.wood, 'Body', [0, 0.34, 0]);
  addTorus(root, 0.23, 0.028, 6, 12, m.gold, 'Band1', [0, 0.18, 0], [Math.PI / 2, 0, 0]);
  addTorus(root, 0.24, 0.028, 6, 12, m.gold, 'Band2', [0, 0.56, 0], [Math.PI / 2, 0, 0]);
  addCone(root, 0.28, 0.2, 8, m.teal, 'Hood', [0, 0.84, 0]);
  return root;
}

export function buildParkSign(m) {
  const root = new THREE.Group();
  root.name = 'ParkSign';
  addCylinder(root, 0.08, 0.11, 2.28, 7, m.wood, 'Post', [0, 1.14, 0]);
  addSphere(root, 0.12, 7, 5, m.gold, 'Finial', [0, 2.32, 0]);
  addBox(root, [0.98, 0.24, 0.07], m.coral, 'Arrow1', [0.24, 1.94, 0.04], [0, 0.2, 0]);
  addBox(root, [0.92, 0.24, 0.07], m.turquoise, 'Arrow2', [-0.22, 1.58, -0.04], [0, -0.35, 0]);
  addBox(root, [0.88, 0.22, 0.07], m.mango, 'Arrow3', [0.18, 1.24, 0.04], [0, 0.48, 0]);
  return root;
}

export function buildFenceSegment(m) {
  const root = new THREE.Group();
  root.name = 'FenceSegment';
  for (const x of [-0.9, 0, 0.9]) {
    addCylinder(root, 0.07, 0.085, 0.92, 7, m.wood, 'Post', [x, 0.46, 0]);
    addSphere(root, 0.085, 6, 5, m.gold, 'Cap', [x, 0.96, 0]);
  }
  addTube(root, [[-0.9, 0.78, 0], [-0.45, 0.64, 0], [0, 0.78, 0], [0.45, 0.64, 0], [0.9, 0.78, 0]], 0.04, m.cream, 'TopRope', 6);
  addBox(root, [1.85, 0.09, 0.06], m.lightWood, 'LowerRail', [0, 0.34, 0]);
  return root;
}

export function buildCliffRock(m) {
  const root = new THREE.Group();
  root.name = 'CliffRock';
  addSphere(root, 1.15, 7, 5, m.cliffRock, 'MainBoulder', [0, 0.68, 0], [1.35, 0.9, 1.15]);
  addSphere(root, 0.72, 6, 5, m.cliffDark, 'SideBoulder', [0.95, 0.42, 0.45], [1.1, 0.72, 0.95]);
  addSphere(root, 0.55, 6, 5, m.sandStone, 'CapStone', [-0.65, 0.38, -0.52], [1.0, 0.65, 1.1]);
  addSphere(root, 0.35, 6, 5, m.leaf, 'RockShrub', [0.25, 1.48, -0.15], [1.2, 0.65, 1.1]);
  return root;
}
