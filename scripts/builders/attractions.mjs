import * as THREE from 'three';
import {
  addBox,
  addCone,
  addCylinder,
  addLathe,
  addMesh,
  addPitchedRoof,
  addPlanterBox,
  addSphere,
  addStripedAwning,
  addTorus,
  addTube,
} from './helpers.mjs';

export function buildFerrisWheel(m) {
  const root = new THREE.Group();
  root.name = 'FerrisWheel';

  // Elevated stone & timber boarding platform with entrance stairs
  addCylinder(root, 3.2, 3.45, 0.26, 20, m.sandStone, 'Plinth', [0, 0.13, 0]);
  addBox(root, [4.8, 0.18, 2.9], m.lightWood, 'Deck', [0, 0.3, 0]);
  addBox(root, [1.8, 0.12, 0.55], m.sandStone, 'EntryStep', [0, 0.18, 1.65]);

  // Perimeter wrought-iron safety railing with gold finials
  for (const z of [-1.36, 1.36]) {
    addBox(root, [4.6, 0.06, 0.06], m.cream, 'RailTop', [0, 0.88, z]);
    addBox(root, [4.6, 0.04, 0.04], m.steelLight, 'RailMid', [0, 0.62, z]);
    for (let x = -2.2; x <= 2.21; x += 0.73) {
      addCylinder(root, 0.035, 0.04, 0.58, 6, m.steel, 'RailPost', [x, 0.58, z]);
      addSphere(root, 0.055, 6, 5, m.gold, 'RailCap', [x, 0.92, z]);
    }
  }

  // Sculpted twin A-frame support legs with bolted gusset plates & X-bracing
  const hubY = 4.7;
  const wheelR = 3.28;
  for (const sideZ of [-0.66, 0.66]) {
    addTube(root, [[-1.9, 0.25, sideZ * 1.35], [-1.02, 2.35, sideZ * 1.1], [0, hubY, sideZ]], 0.145, m.steel, 'LegL', 8);
    addTube(root, [[1.9, 0.25, sideZ * 1.35], [1.02, 2.35, sideZ * 1.1], [0, hubY, sideZ]], 0.145, m.steel, 'LegR', 8);
    // Cross beams & diagonal steel truss
    addTube(root, [[-1.38, 1.4, sideZ * 1.2], [1.38, 1.4, sideZ * 1.2]], 0.08, m.gold, 'Brace1', 6);
    addTube(root, [[-0.86, 2.65, sideZ * 1.08], [0.86, 2.65, sideZ * 1.08]], 0.07, m.cream, 'Brace2', 6);
    addTube(root, [[-1.32, 1.42, sideZ * 1.2], [0.82, 2.62, sideZ * 1.08]], 0.045, m.steelLight, 'Diag1', 5);
    addTube(root, [[1.32, 1.42, sideZ * 1.2], [-0.82, 2.62, sideZ * 1.08]], 0.045, m.steelLight, 'Diag2', 5);
    // Bolted steel base shoes & rivets
    for (const bx of [-1.9, 1.9]) {
      addBox(root, [0.56, 0.22, 0.54], m.coral, 'Shoe', [bx, 0.34, sideZ * 1.35]);
      addBox(root, [0.64, 0.07, 0.62], m.iron, 'BasePlate', [bx, 0.42, sideZ * 1.35]);
      for (const rx of [-0.24, 0.24]) {
        for (const rz of [-0.22, 0.22]) {
          addCylinder(root, 0.032, 0.032, 0.08, 6, m.chrome, 'Bolt', [bx + rx, 0.46, sideZ * 1.35 + rz]);
        }
      }
    }
    // Apex bearing housing with flange bolts
    addCylinder(root, 0.36, 0.36, 0.22, 12, m.steel, 'BearingHousing', [0, hubY, sideZ], [Math.PI / 2, 0, 0]);
    for (let b = 0; b < 6; b++) {
      const ba = (b / 6) * Math.PI * 2;
      addSphere(root, 0.038, 5, 4, m.chrome, 'HubBolt', [Math.cos(ba) * 0.26, hubY + Math.sin(ba) * 0.26, sideZ + (sideZ > 0 ? 0.12 : -0.12)]);
    }
  }
  // Main chrome axle
  addCylinder(root, 0.24, 0.24, 1.65, 16, m.chrome, 'Axle', [0, hubY, 0], [Math.PI / 2, 0, 0]);

  // Animated Rotor
  const rotor = new THREE.Group();
  rotor.name = 'Anim_Rotor';
  rotor.position.set(0, hubY, 0);

  for (const zOff of [-0.36, 0.36]) {
    addTorus(rotor, wheelR, 0.105, 10, 52, m.gold, 'OuterRim', [0, 0, zOff]);
    addTorus(rotor, wheelR * 0.74, 0.055, 8, 42, m.cream, 'MidRim', [0, 0, zOff]);
    addTorus(rotor, wheelR * 0.38, 0.048, 8, 30, m.turquoise, 'InnerRim', [0, 0, zOff]);
  }

  // 12 radial double spokes + rim cross-struts + 24 festive bulbs
  const spokes = 12;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const cx = Math.cos(a);
    const sy = Math.sin(a);
    for (const zOff of [-0.36, 0.36]) {
      addTube(rotor, [[cx * 0.44, sy * 0.44, zOff], [cx * wheelR, sy * wheelR, zOff]], 0.046, m.warmWhite, 'Spoke', 6);
    }
    // Cross-truss connecting front & back rims
    addCylinder(rotor, 0.042, 0.042, 0.76, 6, m.chrome, 'HangerBar', [cx * wheelR, sy * wheelR, 0], [Math.PI / 2, 0, 0]);
    addCylinder(rotor, 0.032, 0.032, 0.72, 6, m.steelLight, 'MidStrut', [cx * wheelR * 0.74, sy * wheelR * 0.74, 0], [Math.PI / 2, 0, 0]);

    // Festive rim lights (outer + mid ring)
    for (const zSign of [-1, 1]) {
      addSphere(rotor, 0.088, 6, 5, i % 2 === 0 ? m.glowWarm : m.glowCyan, 'BulbOuter', [cx * (wheelR + 0.13), sy * (wheelR + 0.13), zSign * 0.38]);
      addSphere(rotor, 0.062, 5, 4, i % 2 === 0 ? m.glowCyan : m.glowWarm, 'BulbMid', [cx * (wheelR * 0.74), sy * (wheelR * 0.74), zSign * 0.42]);
    }
  }

  // Sunburst hub medallion on both faces
  for (const zSign of [-1, 1]) {
    addCylinder(rotor, 0.58, 0.58, 0.12, 16, m.coral, 'HubFace', [0, 0, zSign * 0.46], [Math.PI / 2, 0, 0]);
    addTorus(rotor, 0.58, 0.045, 6, 20, m.gold, 'HubRing', [0, 0, zSign * 0.5], [0, 0, 0]);
    addCylinder(rotor, 0.36, 0.36, 0.15, 16, m.glowWarm, 'HubCore', [0, 0, zSign * 0.48], [Math.PI / 2, 0, 0]);
  }

  // 12 Detailed Gondolas with interior benches, window mullions & curved roofs
  const gondolaMats = [m.coral, m.turquoise, m.mango, m.orchid, m.flamingo, m.skyBlue];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const gondola = new THREE.Group();
    gondola.name = `Anim_Gondola_${i}`;
    gondola.position.set(Math.cos(a) * wheelR, Math.sin(a) * wheelR, 0);

    const gMat = gondolaMats[i % gondolaMats.length];
    addCylinder(gondola, 0.032, 0.032, 0.34, 6, m.chrome, 'Stem', [0, -0.17, 0]);
    addCone(gondola, 0.46, 0.22, 8, m.warmWhite, 'Canopy', [0, -0.28, 0]);
    addSphere(gondola, 0.06, 6, 5, m.gold, 'RoofFinial', [0, -0.17, 0]);
    addCylinder(gondola, 0.37, 0.29, 0.42, 8, gMat, 'Cabin', [0, -0.68, 0]);
    addCylinder(gondola, 0.35, 0.35, 0.24, 8, m.glass, 'Glass', [0, -0.46, 0]);
    // 4 window corner mullions + interior bench
    for (let k = 0; k < 4; k++) {
      const ka = (k / 4) * Math.PI * 2 + Math.PI / 4;
      addCylinder(gondola, 0.018, 0.018, 0.26, 5, m.gold, 'Mullion', [Math.cos(ka) * 0.35, -0.46, Math.sin(ka) * 0.35]);
    }
    addBox(gondola, [0.46, 0.08, 0.18], m.lightWood, 'CabinBench', [0, -0.58, 0]);
    addTorus(gondola, 0.37, 0.028, 6, 14, m.gold, 'Trim', [0, -0.52, 0], [Math.PI / 2, 0, 0]);

    rotor.add(gondola);
  }

  root.add(rotor);
  addPlanterBox(root, 0.95, 0.55, 0.44, m.terracotta, m.leaf, m.flamingo, [-2.05, 0.26, 1.58]);
  addPlanterBox(root, 0.95, 0.55, 0.44, m.terracotta, m.leaf, m.mango, [2.05, 0.26, 1.58]);

  return root;
}

export function buildRollerCoaster(m) {
  const root = new THREE.Group();
  root.name = 'RollerCoaster';

  const pts = [
    [-4.8, 1.15, 1.8],
    [-4.9, 1.85, -0.8],
    [-3.6, 3.85, -2.5],
    [-1.4, 5.45, -2.8],
    [0.9, 3.25, -2.2],
    [2.6, 1.75, -1.2],
    [4.4, 2.75, -0.2],
    [4.9, 4.35, 1.4],
    [3.1, 2.35, 2.7],
    [0.8, 1.35, 2.6],
    [-1.6, 1.85, 2.3],
    [-3.4, 1.15, 2.2],
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z));

  const trackCurve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.22);

  const railSamples = 116;
  const leftPts = [];
  const rightPts = [];
  const spinePts = [];
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < railSamples; i++) {
    const t = i / railSamples;
    const p = trackCurve.getPointAt(t);
    const tang = trackCurve.getTangentAt(t).normalize();
    const side = new THREE.Vector3().crossVectors(tang, up);
    if (side.lengthSq() < 0.001) side.set(1, 0, 0);
    else side.normalize();
    leftPts.push(p.clone().addScaledVector(side, -0.29));
    rightPts.push(p.clone().addScaledVector(side, 0.29));
    spinePts.push(p.clone().add(new THREE.Vector3(0, -0.22, 0)));
  }

  addMesh(root, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(leftPts, true), 156, 0.085, 7, true), m.mango, 'RailLeft');
  addMesh(root, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rightPts, true), 156, 0.085, 7, true), m.mango, 'RailRight');
  addMesh(root, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spinePts, true), 156, 0.115, 7, true), m.coral, 'TrackSpine');

  // Ties + glowing track beacons
  const tieCount = 56;
  for (let i = 0; i < tieCount; i++) {
    const t = i / tieCount;
    const p = trackCurve.getPointAt(t);
    const tang = trackCurve.getTangentAt(t).normalize();
    const yaw = Math.atan2(tang.x, tang.z);
    addBox(root, [0.7, 0.08, 0.14], m.steel, 'Tie', [p.x, p.y - 0.12, p.z], [0, yaw, 0]);
    if (i % 4 === 0) {
      addSphere(root, 0.068, 5, 4, i % 8 === 0 ? m.glowWarm : m.glowCyan, 'TrackBeacon', [p.x, p.y - 0.06, p.z]);
    }
  }

  // Structural steel columns with bolted base flanges & collar rings
  const colCount = 22;
  for (let i = 0; i < colCount; i++) {
    const t = i / colCount;
    const p = trackCurve.getPointAt(t);
    const h = Math.max(0.9, p.y - 0.18);
    addCylinder(root, 0.105, 0.145, h, 8, m.teal, 'Column', [p.x, h / 2, p.z]);
    addCylinder(root, 0.28, 0.34, 0.18, 8, m.sandStone, 'Footing', [p.x, 0.09, p.z]);
    addCylinder(root, 0.22, 0.22, 0.06, 8, m.iron, 'BaseFlange', [p.x, 0.2, p.z]);
    if (h > 2.2) {
      addTorus(root, 0.14, 0.032, 5, 10, m.chrome, 'ColCollar', [p.x, h * 0.55, p.z], [Math.PI / 2, 0, 0]);
      addTube(root, [[p.x - 0.58, 0.14, p.z], [p.x, h * 0.68, p.z]], 0.055, m.steel, 'ColBrace', 5);
    }
  }

  // Boarding station pavilion with overhead illuminated entry arch & queue gates
  const station = new THREE.Group();
  station.position.set(-2.4, 0, 2.35);
  addBox(station, [3.3, 0.45, 2.3], m.sandStone, 'StationDeck', [0, 0.225, 0]);
  for (const sx of [-1.45, 1.45]) {
    for (const sz of [-0.98, 0.98]) {
      addCylinder(station, 0.09, 0.11, 2.35, 7, m.wood, 'StationPost', [sx, 1.48, sz]);
    }
  }
  addPitchedRoof(station, 3.2, 2.2, 0.92, 0.32, m.terracotta, m.gold, [0, 2.6, 0]);
  addStripedAwning(station, 2.9, 0.68, 0.26, 8, m.coral, m.warmWhite, [0, 2.4, 1.35]);
  // Illuminated station sign & boarding gates
  addBox(station, [1.9, 0.42, 0.1], m.navy, 'StationSign', [0, 2.72, 1.24]);
  addBox(station, [1.74, 0.28, 0.12], m.glowWarm, 'StationSignGlow', [0, 2.72, 1.25]);
  for (let gx = -1.0; gx <= 1.01; gx += 0.5) {
    addBox(station, [0.36, 0.62, 0.05], m.gold, 'Gate', [gx, 0.76, 1.05]);
  }
  root.add(station);

  addSphere(root, 1.15, 7, 6, m.cliffRock, 'TrackRock1', [-1.5, 0.6, -2.5], [1.4, 0.85, 1.1]);
  addSphere(root, 0.85, 7, 6, m.cliffDark, 'TrackRock2', [3.2, 0.45, 0.5], [1.2, 0.75, 1.0]);

  // 3 Detailed Animated Coaster Cars with headlights, chrome bumpers & padded seats
  const carMats = [m.crimson, m.skyBlue, m.mango];
  for (let i = 0; i < 3; i++) {
    const car = new THREE.Group();
    car.name = `Anim_CoasterCar_${i}`;
    addBox(car, [0.58, 0.34, 0.98], carMats[i], 'CarBody', [0, 0.22, 0]);
    addSphere(car, 0.29, 8, 6, carMats[i], 'CarNose', [0, 0.22, 0.46], [1.0, 0.62, 0.92]);
    addBox(car, [0.48, 0.16, 0.54], m.warmWhite, 'Seats', [0, 0.38, -0.05]);
    addBox(car, [0.46, 0.22, 0.1], m.navy, 'SeatBack', [0, 0.46, -0.32]);
    addTorus(car, 0.19, 0.028, 6, 12, m.chrome, 'LapBar', [0, 0.47, 0.12]);
    if (i === 0) {
      addSphere(car, 0.075, 6, 5, m.glowWarm, 'HeadlightL', [-0.16, 0.26, 0.68]);
      addSphere(car, 0.075, 6, 5, m.glowWarm, 'HeadlightR', [0.16, 0.26, 0.68]);
    }
    for (const wx of [-0.28, 0.28]) {
      for (const wz of [-0.28, 0.28]) {
        addCylinder(car, 0.115, 0.115, 0.08, 8, m.iron, 'Wheel', [wx, 0.08, wz], [0, 0, Math.PI / 2]);
        addSphere(car, 0.045, 5, 4, m.chrome, 'Hubcap', [wx * 1.12, 0.08, wz]);
      }
    }
    root.add(car);
  }

  return root;
}

export function buildCarousel(m) {
  const root = new THREE.Group();
  root.name = 'Carousel';

  addCylinder(root, 3.15, 3.35, 0.26, 24, m.sandStone, 'BaseStep1', [0, 0.13, 0]);
  addCylinder(root, 2.9, 3.0, 0.18, 24, m.coral, 'BaseStep2', [0, 0.35, 0]);

  // Decorative perimeter fence posts with warm entry lanterns
  for (let i = 0; i < 12; i++) {
    if (i === 3) continue; // Entry opening
    const a = (i / 12) * Math.PI * 2;
    const fx = Math.cos(a) * 3.12;
    const fz = Math.sin(a) * 3.12;
    addCylinder(root, 0.04, 0.045, 0.68, 6, m.iron, 'FencePost', [fx, 0.6, fz]);
    addSphere(root, 0.06, 5, 4, m.gold, 'FenceCap', [fx, 0.96, fz]);
  }

  const spinner = new THREE.Group();
  spinner.name = 'Anim_CarouselSpin';
  spinner.position.set(0, 0.44, 0);

  addCylinder(spinner, 2.75, 2.78, 0.14, 24, m.lightWood, 'Deck', [0, 0.07, 0]);
  addTorus(spinner, 2.75, 0.065, 8, 32, m.gold, 'DeckTrim', [0, 0.14, 0], [Math.PI / 2, 0, 0]);

  // Central mirrored column with gilded trim rings
  addCylinder(spinner, 0.68, 0.8, 2.85, 12, m.cream, 'CenterCol', [0, 1.5, 0]);
  addCylinder(spinner, 0.76, 0.76, 0.18, 12, m.gold, 'ColBandBot', [0, 0.45, 0]);
  addCylinder(spinner, 0.76, 0.76, 0.18, 12, m.gold, 'ColBandMid', [0, 1.55, 0]);
  addCylinder(spinner, 0.76, 0.76, 0.18, 12, m.gold, 'ColBandTop', [0, 2.65, 0]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addBox(spinner, [0.38, 1.65, 0.06], m.glass, 'MirrorPanel', [Math.cos(a) * 0.73, 1.55, Math.sin(a) * 0.73], [0, -a + Math.PI / 2, 0]);
  }

  // 8 Detailed Carousel Steeds with saddles, manes & tails
  const horseMats = [m.warmWhite, m.flamingo, m.skyBlue, m.mango, m.orchid, m.coral, m.turquoise, m.banana];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = 1.94;
    const hx = Math.cos(a) * r;
    const hz = Math.sin(a) * r;
    addCylinder(spinner, 0.042, 0.042, 2.85, 8, m.gold, 'Pole', [hx, 1.5, hz]);

    const horse = new THREE.Group();
    horse.name = `Anim_Horse_${i}`;
    horse.position.set(hx, 0.98 + (i % 2) * 0.22, hz);
    horse.rotation.y = -a;
    const hMat = horseMats[i % horseMats.length];
    addSphere(horse, 0.24, 8, 7, hMat, 'Torso', [0, 0, 0], [0.78, 0.75, 1.55]);
    addBox(horse, [0.3, 0.09, 0.36], m.gold, 'Saddle', [0, 0.19, -0.02]);
    addCylinder(horse, 0.1, 0.14, 0.42, 7, hMat, 'Neck', [0, 0.22, 0.3], [0.45, 0, 0]);
    addBox(horse, [0.06, 0.32, 0.1], m.mango, 'Mane', [0, 0.28, 0.22], [0.45, 0, 0]);
    addSphere(horse, 0.13, 7, 6, hMat, 'Head', [0, 0.42, 0.45], [0.8, 0.85, 1.35]);
    addCone(horse, 0.07, 0.32, 6, m.mango, 'Tail', [0, 0.04, -0.44], [-0.55, 0, 0]);
    for (const lx of [-0.11, 0.11]) {
      addCylinder(horse, 0.04, 0.03, 0.38, 6, hMat, 'FrontLeg', [lx, -0.22, 0.24], [0.42, 0, 0]);
      addCylinder(horse, 0.04, 0.03, 0.38, 6, hMat, 'BackLeg', [lx, -0.22, -0.24], [-0.35, 0, 0]);
    }
    spinner.add(horse);
  }

  // Ornate striped canopy with 24 warm festive cornice bulbs
  const tentY = 2.95;
  addCylinder(spinner, 2.92, 3.0, 0.44, 20, m.coral, 'Frieze', [0, tentY, 0]);
  addTorus(spinner, 2.98, 0.075, 8, 32, m.gold, 'FriezeTrimBot', [0, tentY - 0.19, 0], [Math.PI / 2, 0, 0]);
  addTorus(spinner, 2.92, 0.065, 8, 32, m.gold, 'FriezeTrimTop', [0, tentY + 0.19, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    addSphere(spinner, 0.078, 6, 5, i % 3 === 0 ? m.glowCyan : m.glowWarm, 'CorniceBulb', [Math.cos(a) * 3.0, tentY, Math.sin(a) * 3.0]);
  }
  const wedges = 16;
  for (let i = 0; i < wedges; i++) {
    const a0 = (i / wedges) * Math.PI * 2;
    const a1 = ((i + 1) / wedges) * Math.PI * 2;
    const geo = new THREE.ConeGeometry(2.98, 1.68, 1, 1, false, a0, a1 - a0);
    addMesh(spinner, geo, i % 2 === 0 ? m.crimson : m.warmWhite, 'TentWedge', [0, tentY + 1.04, 0]);
  }
  addLathe(spinner, [[0, 0], [0.24, 0.08], [0.1, 0.28], [0.2, 0.45], [0.04, 0.92], [0, 0.98]], 10, m.gold, 'Finial', [0, tentY + 1.84, 0]);

  root.add(spinner);
  return root;
}

export function buildDropTower(m) {
  const root = new THREE.Group();
  root.name = 'DropTower';

  addCylinder(root, 2.35, 2.65, 0.36, 14, m.sandStone, 'Plinth', [0, 0.18, 0]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addSphere(root, 0.68, 7, 5, i % 2 ? m.cliffRock : m.cliffDark, 'BaseRock', [Math.cos(a) * 1.92, 0.38, Math.sin(a) * 1.92], [1.2, 0.75, 1.0]);
  }

  const towerH = 9.9;
  addCylinder(root, 0.42, 0.56, towerH, 10, m.steel, 'CoreShaft', [0, towerH / 2 + 0.3, 0]);
  const legs = [];
  for (let c = 0; c < 4; c++) {
    const a = (c / 4) * Math.PI * 2 + Math.PI / 4;
    const rx = Math.cos(a) * 0.7;
    const rz = Math.sin(a) * 0.7;
    legs.push([rx, rz]);
    addCylinder(root, 0.08, 0.095, towerH, 7, m.coral, 'TrussLeg', [rx, towerH / 2 + 0.3, rz]);
  }
  // Horizontal riveted flange rings + diagonal X-bracing
  for (let y = 1.2; y < towerH; y += 1.15) {
    addTorus(root, 0.7, 0.048, 6, 14, m.gold, 'TrussRing', [0, y, 0], [Math.PI / 2, 0, 0]);
    for (let c = 0; c < 4; c++) {
      const [x0, z0] = legs[c];
      const [x1, z1] = legs[(c + 1) % 4];
      addTube(root, [[x0, y, z0], [x1, Math.min(towerH, y + 1.15), z1]], 0.028, m.chrome, 'XBrace', 4);
    }
  }

  // Dramatic Volcanic Crown with spotlights & glowing beacon
  const topY = towerH + 0.3;
  addCylinder(root, 1.32, 0.76, 0.96, 10, m.terracotta, 'CrownBase', [0, topY + 0.45, 0]);
  addTorus(root, 1.28, 0.14, 8, 20, m.gold, 'CrownRing', [0, topY + 0.94, 0], [Math.PI / 2, 0, 0]);
  addSphere(root, 0.54, 10, 8, m.glowCoral, 'BeaconCore', [0, topY + 1.38, 0]);
  addCone(root, 0.18, 1.15, 8, m.gold, 'Spire', [0, topY + 2.1, 0]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addSphere(root, 0.125, 6, 5, i % 2 ? m.glowWarm : m.glowCyan, 'CrownBulb', [Math.cos(a) * 1.34, topY + 0.94, Math.sin(a) * 1.34]);
  }

  // Animated Passenger Carriage with contoured seats & shoulder harnesses
  const carriage = new THREE.Group();
  carriage.name = 'Anim_DropCarriage';
  carriage.position.set(0, 1.4, 0);

  addCylinder(carriage, 1.38, 1.3, 0.36, 14, m.steel, 'CarriageRing', [0, 0, 0]);
  addTorus(carriage, 1.4, 0.08, 8, 24, m.mango, 'CarriageTrim', [0, 0.18, 0], [Math.PI / 2, 0, 0]);
  const seatMats = [m.crimson, m.turquoise, m.mango, m.orchid];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const sx = Math.cos(a) * 1.5;
    const sz = Math.sin(a) * 1.5;
    const seat = new THREE.Group();
    seat.position.set(sx, 0.2, sz);
    seat.rotation.y = -a + Math.PI / 2;
    addBox(seat, [0.44, 0.58, 0.12], seatMats[i % seatMats.length], 'SeatBack', [0, 0.29, -0.14]);
    addBox(seat, [0.44, 0.12, 0.36], m.warmWhite, 'SeatBase', [0, 0.04, 0.04]);
    addTorus(seat, 0.17, 0.032, 5, 10, m.chrome, 'Harness', [0, 0.44, 0.02]);
    addBox(seat, [0.36, 0.05, 0.14], m.iron, 'Footrest', [0, -0.18, 0.18]);
    carriage.add(seat);
  }
  root.add(carriage);

  return root;
}

export function buildLagoonBoats(m) {
  const root = new THREE.Group();
  root.name = 'LagoonBoats';

  addCylinder(root, 3.65, 3.88, 0.44, 24, m.sandStone, 'BasinWall', [0, 0.22, 0]);
  addTorus(root, 3.68, 0.12, 7, 28, m.cream, 'BasinCoping', [0, 0.44, 0], [Math.PI / 2, 0, 0]);
  addCylinder(root, 3.4, 3.4, 0.38, 24, m.water, 'WaterPool', [0, 0.28, 0]);

  addSphere(root, 1.25, 8, 6, m.cliffRock, 'CenterRock1', [0, 0.72, 0], [1.2, 0.9, 1.0]);
  addSphere(root, 0.85, 7, 6, m.cliffDark, 'CenterRock2', [0.55, 1.22, -0.25], [1.0, 1.05, 0.9]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addSphere(root, 0.38, 7, 5, i % 2 ? m.leaf : m.leafLight, 'RockBush', [Math.cos(a) * 0.55, 1.55, Math.sin(a) * 0.55], [1.2, 0.7, 1.0]);
  }
  addBox(root, [0.5, 1.15, 0.18], m.waterFoam, 'Waterfall', [0.45, 0.85, 0.65], [-0.25, 0.3, 0]);

  addBox(root, [2.1, 0.24, 1.2], m.wood, 'Dock', [0, 0.44, 3.45]);
  for (const dx of [-0.92, 0.92]) {
    addCylinder(root, 0.08, 0.09, 1.4, 7, m.darkWood, 'DockPost', [dx, 0.84, 3.9]);
    addSphere(root, 0.13, 6, 5, m.glowWarm, 'DockLamp', [dx, 1.58, 3.9]);
  }
  addStripedAwning(root, 2.0, 0.98, 0.28, 6, m.turquoise, m.warmWhite, [0, 1.75, 3.48]);

  const orbit = new THREE.Group();
  orbit.name = 'Anim_BoatsOrbit';
  orbit.position.set(0, 0.46, 0);

  const boatColors = [m.coral, m.mango, m.skyBlue, m.flamingo];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const r = 2.34;
    const boat = new THREE.Group();
    boat.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    boat.rotation.y = -a;
    addSphere(boat, 0.4, 8, 6, boatColors[i], 'Hull', [0, 0.08, 0], [0.85, 0.48, 1.65]);
    addBox(boat, [0.52, 0.08, 0.22], m.lightWood, 'Bench', [0, 0.18, -0.08]);
    addBox(boat, [0.52, 0.08, 0.22], m.lightWood, 'Bench2', [0, 0.18, 0.22]);
    addCylinder(boat, 0.025, 0.03, 0.88, 6, m.wood, 'Mast', [0, 0.54, 0.08]);
    addBox(boat, [0.04, 0.54, 0.48], m.warmWhite, 'Sail', [0.05, 0.66, -0.08]);
    orbit.add(boat);
  }
  root.add(orbit);
  return root;
}

export function buildTeacups(m) {
  const root = new THREE.Group();
  root.name = 'Teacups';

  addCylinder(root, 2.78, 2.98, 0.26, 20, m.sandStone, 'Base', [0, 0.13, 0]);
  addTorus(root, 2.84, 0.095, 8, 28, m.flamingo, 'RimTrim', [0, 0.26, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    addSphere(root, 0.075, 5, 4, i % 2 ? m.glowWarm : m.glowCyan, 'BaseBulb', [Math.cos(a) * 2.9, 0.28, Math.sin(a) * 2.9]);
  }

  const turntable = new THREE.Group();
  turntable.name = 'Anim_TeacupsDeck';
  turntable.position.set(0, 0.28, 0);

  addCylinder(turntable, 2.6, 2.64, 0.14, 24, m.banana, 'Turntable', [0, 0.07, 0]);
  addCylinder(turntable, 1.12, 1.12, 0.16, 16, m.turquoise, 'InnerRing', [0, 0.08, 0]);

  addSphere(turntable, 0.7, 12, 10, m.turquoise, 'TeapotBody', [0, 0.74, 0], [1.0, 0.88, 1.0]);
  addTorus(turntable, 0.58, 0.06, 8, 18, m.gold, 'TeapotTrim', [0, 1.16, 0], [Math.PI / 2, 0, 0]);
  addCone(turntable, 0.45, 0.35, 12, m.coral, 'TeapotLid', [0, 1.4, 0]);
  addSphere(turntable, 0.14, 8, 6, m.gold, 'TeapotKnob', [0, 1.62, 0]);
  addTube(turntable, [[0.55, 0.62, 0], [0.96, 0.88, 0], [1.14, 1.18, 0]], 0.1, m.turquoise, 'Spout', 8);
  addTube(turntable, [[-0.56, 0.98, 0], [-1.04, 0.96, 0], [-1.04, 0.52, 0], [-0.56, 0.48, 0]], 0.08, m.gold, 'Handle', 8);

  const cupMats = [m.flamingo, m.mango, m.skyBlue, m.orchid, m.coral, m.leafLight];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const r = 1.84;
    const cup = new THREE.Group();
    cup.name = `Anim_Cup_${i}`;
    cup.position.set(Math.cos(a) * r, 0.16, Math.sin(a) * r);

    addCylinder(cup, 0.58, 0.54, 0.07, 14, m.warmWhite, 'Saucer', [0, 0.035, 0]);
    addLathe(cup, [[0, 0.06], [0.28, 0.08], [0.46, 0.32], [0.5, 0.56], [0.44, 0.58], [0.38, 0.16], [0, 0.14]], 14, cupMats[i], 'CupBody');
    addTorus(cup, 0.48, 0.038, 6, 16, m.gold, 'CupRim', [0, 0.56, 0], [Math.PI / 2, 0, 0]);
    addCylinder(cup, 0.04, 0.04, 0.46, 6, m.gold, 'WheelPost', [0, 0.32, 0]);
    addTorus(cup, 0.17, 0.028, 6, 12, m.warmWhite, 'Wheel', [0, 0.54, 0], [Math.PI / 2, 0, 0]);
    turntable.add(cup);
  }
  root.add(turntable);
  return root;
}

export function buildPendulumShip(m) {
  const root = new THREE.Group();
  root.name = 'PendulumShip';

  addBox(root, [5.6, 0.28, 3.2], m.sandStone, 'BasePlinth', [0, 0.14, 0]);
  addBox(root, [5.2, 0.14, 2.8], m.lightWood, 'Deck', [0, 0.34, 0]);

  const pivotY = 5.25;
  for (const sideZ of [-1.06, 1.06]) {
    addTube(root, [[-1.78, 0.32, sideZ * 1.15], [-0.95, 2.8, sideZ * 1.05], [0, pivotY, sideZ]], 0.175, m.wood, 'TowerLegL', 8);
    addTube(root, [[1.78, 0.32, sideZ * 1.15], [0.95, 2.8, sideZ * 1.05], [0, pivotY, sideZ]], 0.175, m.wood, 'TowerLegR', 8);
    addTube(root, [[-1.25, 1.9, sideZ * 1.1], [1.25, 1.9, sideZ * 1.1]], 0.1, m.gold, 'CrossBeam', 6);
    addSphere(root, 0.14, 6, 5, m.glowWarm, 'TowerLantern', [0, 2.2, sideZ * 1.12]);
  }
  addCylinder(root, 0.22, 0.22, 2.5, 12, m.chrome, 'TopAxle', [0, pivotY, 0], [Math.PI / 2, 0, 0]);
  addSphere(root, 0.32, 8, 6, m.gold, 'AxleCap1', [0, pivotY, 1.26]);
  addSphere(root, 0.32, 8, 6, m.gold, 'AxleCap2', [0, pivotY, -1.26]);

  const pivot = new THREE.Group();
  pivot.name = 'Anim_ShipPivot';
  pivot.position.set(0, pivotY, 0);

  for (const sx of [-0.65, 0.65]) {
    addCylinder(pivot, 0.08, 0.08, 3.7, 8, m.chrome, 'SwingArmF', [sx, -1.85, 0.42]);
    addCylinder(pivot, 0.08, 0.08, 3.7, 8, m.chrome, 'SwingArmB', [sx, -1.85, -0.42]);
  }

  const ship = new THREE.Group();
  ship.position.set(0, -3.78, 0);
  addSphere(ship, 1.16, 12, 8, m.darkWood, 'HullMain', [0, 0.18, 0], [2.15, 0.62, 0.72]);
  addBox(ship, [3.65, 0.16, 1.22], m.lightWood, 'ShipDeck', [0, 0.56, 0]);
  addBox(ship, [0.95, 0.56, 1.15], m.crimson, 'SternCastle', [-1.85, 0.85, 0]);
  addBox(ship, [0.85, 0.44, 1.02], m.coral, 'ProwCastle', [1.85, 0.78, 0]);
  addSphere(ship, 0.16, 6, 5, m.glowWarm, 'SternLantern', [-2.36, 1.12, 0]);
  addCylinder(ship, 0.06, 0.11, 1.25, 8, m.gold, 'Bowsprit', [2.48, 1.08, 0], [0, 0, -1.15]);
  addBox(ship, [4.05, 0.1, 1.4], m.gold, 'GunwaleTrim', [0, 0.62, 0]);
  addCylinder(ship, 0.07, 0.1, 2.35, 8, m.wood, 'Mast', [0, 1.74, 0]);
  addBox(ship, [0.1, 1.28, 1.48], m.warmWhite, 'Sail', [0.08, 1.94, 0]);
  addBox(ship, [0.12, 0.28, 1.5], m.crimson, 'SailStripe', [0.09, 1.94, 0]);
  for (let rx = -1.1; rx <= 1.11; rx += 0.55) {
    addBox(ship, [0.24, 0.24, 0.96], m.mango, 'SeatRow', [rx, 0.72, 0]);
  }
  pivot.add(ship);
  root.add(pivot);
  return root;
}
