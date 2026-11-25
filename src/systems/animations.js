import * as THREE from 'three';

// Matches the exact track centerline used in scripts/builders/attractions.mjs
const COASTER_POINTS = [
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

const sharedCoasterCurve = new THREE.CatmullRomCurve3(COASTER_POINTS, true, 'catmullrom', 0.22);
sharedCoasterCurve.arcLengthDivisions = 240;
sharedCoasterCurve.updateArcLengths();

const LAVA_COASTER_POINTS = [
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

const sharedLavaCurve = new THREE.CatmullRomCurve3(LAVA_COASTER_POINTS, true, 'catmullrom', 0.22);
sharedLavaCurve.arcLengthDivisions = 240;
sharedLavaCurve.updateArcLengths();

const tmpPoint = new THREE.Vector3();
const tmpTang = new THREE.Vector3();
const tmpUp = new THREE.Vector3();
const tmpSide = new THREE.Vector3();
const tmpBasis = new THREE.Matrix4();

export function createAnimationManager() {
  const animatedEntries = [];

  function register(modelRoot, animationType, regionId = null) {
    if (!animationType) return null;
    const entry = { type: animationType, root: modelRoot, regionId, phase: Math.random() * Math.PI * 2, paused: false };

    if (animationType === 'ferris') {
      entry.rotor = modelRoot.getObjectByName('Anim_Rotor');
      entry.gondolas = [];
      for (let i = 0; i < 12; i++) {
        const g = modelRoot.getObjectByName(`Anim_Gondola_${i}`);
        if (g) entry.gondolas.push(g);
      }
    } else if (animationType === 'coaster') {
      entry.cars = [];
      for (let i = 0; i < 3; i++) {
        const c = modelRoot.getObjectByName(`Anim_CoasterCar_${i}`);
        if (c) entry.cars.push(c);
      }
    } else if (animationType === 'carousel') {
      entry.spin = modelRoot.getObjectByName('Anim_CarouselSpin');
      entry.horses = [];
      for (let i = 0; i < 8; i++) {
        const h = modelRoot.getObjectByName(`Anim_Horse_${i}`);
        if (h) entry.horses.push({ node: h, baseY: h.position.y, idx: i });
      }
    } else if (animationType === 'drop') {
      entry.carriage = modelRoot.getObjectByName('Anim_DropCarriage');
    } else if (animationType === 'boats') {
      entry.orbit = modelRoot.getObjectByName('Anim_BoatsOrbit');
    } else if (animationType === 'teacups') {
      entry.deck = modelRoot.getObjectByName('Anim_TeacupsDeck');
      entry.cups = [];
      for (let i = 0; i < 6; i++) {
        const c = modelRoot.getObjectByName(`Anim_Cup_${i}`);
        if (c) entry.cups.push(c);
      }
    } else if (animationType === 'pendulum') {
      entry.pivot = modelRoot.getObjectByName('Anim_ShipPivot');
    } else if (animationType === 'fountain') {
      entry.jets = modelRoot.getObjectByName('Anim_FountainJets');
    } else if (animationType === 'pier') {
      entry.boats = [];
      for (let i = 0; i < 2; i++) {
        const b = modelRoot.getObjectByName(`Anim_HarborBoat_${i}`);
        if (b) entry.boats.push({ node: b, baseY: b.position.y, idx: i });
      }
    } else if (animationType === 'waterfall') {
      entry.waterfall = modelRoot.getObjectByName('Anim_Waterfall');
    } else if (animationType === 'zipline') {
      entry.glider = modelRoot.getObjectByName('Anim_ZiplineGlider');
    } else if (animationType === 'waterslide') {
      entry.splash = modelRoot.getObjectByName('Anim_WaterSplash');
    } else if (animationType === 'volcano') {
      entry.smoke = modelRoot.getObjectByName('Anim_VolcanoSmoke');
    } else if (animationType === 'lavacoaster') {
      entry.lavaCars = [];
      for (let i = 0; i < 3; i++) {
        const c = modelRoot.getObjectByName(`Anim_LavaCar_${i}`);
        if (c) entry.lavaCars.push(c);
      }
    } else if (animationType === 'lightpavilion') {
      entry.crown = modelRoot.getObjectByName('Anim_LightCrown');
    } else if (animationType === 'lighthouse') {
      entry.beam = modelRoot.getObjectByName('Anim_LighthouseBeam');
    } else if (animationType === 'skyring') {
      entry.skyRing = modelRoot.getObjectByName('Anim_SkyRing');
    }

    animatedEntries.push(entry);
    return entry;
  }

  let animFrame = 0;

  function update(time, isRegionUnlocked = null, camX = null, camZ = null) {
    animFrame++;
    const hasCam = typeof camX === 'number' && typeof camZ === 'number';
    for (let idx = 0; idx < animatedEntries.length; idx++) {
      const e = animatedEntries[idx];
      if (e.paused) continue;
      if (e.regionId && isRegionUnlocked && !isRegionUnlocked(e.regionId)) continue;
      // Distance-based LOD update cadence: distant attractions update at 30 Hz instead of 60 Hz
      if (hasCam && e.root && ((animFrame + idx) & 1) === 1) {
        const dx = e.root.position.x - camX;
        const dz = e.root.position.z - camZ;
        if (dx * dx + dz * dz > 18225) continue;
      }
      const t = time + e.phase;

      if (e.type === 'ferris' && e.rotor) {
        const angle = t * 0.28;
        e.rotor.rotation.z = angle;
        for (const g of e.gondolas) {
          g.rotation.z = -angle;
        }
      } else if (e.type === 'coaster' && e.cars.length) {
        for (let i = 0; i < e.cars.length; i++) {
          const prog = ((t * 0.14 - i * 0.036) % 1 + 1) % 1;
          sharedCoasterCurve.getPointAt(prog, tmpPoint);
          sharedCoasterCurve.getTangentAt(prog, tmpTang).normalize();
          tmpUp.set(0, 1, 0).projectOnPlane(tmpTang).normalize();
          if (tmpUp.lengthSq() < 0.001) tmpUp.set(0, 0, 1);
          tmpSide.crossVectors(tmpUp, tmpTang).normalize();
          tmpBasis.makeBasis(tmpSide, tmpUp, tmpTang);
          e.cars[i].position.copy(tmpPoint);
          e.cars[i].quaternion.setFromRotationMatrix(tmpBasis);
        }
      } else if (e.type === 'carousel' && e.spin) {
        e.spin.rotation.y = t * 0.55;
        for (const h of e.horses) {
          h.node.position.y = h.baseY + Math.sin(t * 2.4 + h.idx * 0.9) * 0.18;
        }
      } else if (e.type === 'drop' && e.carriage) {
        // 10-second cycle: slow climb (0..6s), suspense hold (6..7.2s), fast thrilling drop (7.2..8.1s), bounce & rest (8.1..10s)
        const cycle = t % 10.0;
        let y = 1.4;
        if (cycle < 6.0) {
          y = THREE.MathUtils.lerp(1.4, 8.8, cycle / 6.0);
        } else if (cycle < 7.2) {
          y = 8.8 + Math.sin(cycle * 28) * 0.03;
        } else if (cycle < 8.0) {
          const dropT = (cycle - 7.2) / 0.8;
          y = THREE.MathUtils.lerp(8.8, 1.4, dropT * dropT);
        } else if (cycle < 8.5) {
          const bounceT = (cycle - 8.0) / 0.5;
          y = 1.4 + Math.sin(bounceT * Math.PI) * 0.45;
        }
        e.carriage.position.y = y;
      } else if (e.type === 'boats' && e.orbit) {
        e.orbit.rotation.y = -t * 0.34;
        e.orbit.position.y = 0.46 + Math.sin(t * 2.2) * 0.03;
      } else if (e.type === 'teacups' && e.deck) {
        e.deck.rotation.y = t * 0.65;
        for (let i = 0; i < e.cups.length; i++) {
          e.cups[i].rotation.y = -t * (1.6 + (i % 2) * 0.5);
        }
      } else if (e.type === 'pendulum' && e.pivot) {
        e.pivot.rotation.z = Math.sin(t * 1.15) * 0.78;
      } else if (e.type === 'fountain' && e.jets) {
        e.jets.rotation.y = t * 0.9;
        const pulse = 1.0 + Math.sin(t * 4.5) * 0.08;
        e.jets.scale.set(1, pulse, 1);
      } else if (e.type === 'pier' && e.boats) {
        for (const b of e.boats) {
          b.node.position.y = b.baseY + Math.sin(t * 1.5 + b.idx * 2.1) * 0.08;
          b.node.rotation.z = Math.sin(t * 1.2 + b.idx * 1.4) * 0.055;
          b.node.rotation.x = Math.cos(t * 1.0 + b.idx) * 0.035;
        }
      } else if (e.type === 'waterfall' && e.waterfall) {
        const pulse = 1.0 + Math.sin(t * 5.2) * 0.05;
        e.waterfall.scale.set(pulse, 1.0, pulse);
      } else if (e.type === 'zipline' && e.glider) {
        const u = 0.5 - 0.5 * Math.cos(t * 0.9);
        const gx = THREE.MathUtils.lerp(-2.6, 2.6, u);
        const gy = THREE.MathUtils.lerp(5.15, 3.15, u) - Math.sin(Math.PI * u) * 0.25;
        e.glider.position.set(gx, gy, 0);
        e.glider.rotation.z = Math.sin(t * 2.5) * 0.08;
      } else if (e.type === 'waterslide' && e.splash) {
        e.splash.rotation.y = t * 1.8;
        const s = 0.92 + Math.sin(t * 4.2) * 0.14;
        e.splash.scale.set(s, s, s);
      } else if (e.type === 'volcano' && e.smoke) {
        e.smoke.rotation.y = t * 0.25;
        e.smoke.position.y = 10.2 + Math.sin(t * 0.85) * 0.65;
        const sc = 0.95 + Math.sin(t * 0.9) * 0.12;
        e.smoke.scale.set(sc, sc, sc);
      } else if (e.type === 'lavacoaster' && e.lavaCars.length) {
        for (let i = 0; i < e.lavaCars.length; i++) {
          const prog = ((t * 0.17 - i * 0.038) % 1 + 1) % 1;
          sharedLavaCurve.getPointAt(prog, tmpPoint);
          sharedLavaCurve.getTangentAt(prog, tmpTang).normalize();
          tmpUp.set(0, 1, 0).projectOnPlane(tmpTang).normalize();
          if (tmpUp.lengthSq() < 0.001) tmpUp.set(0, 0, 1);
          tmpSide.crossVectors(tmpUp, tmpTang).normalize();
          tmpBasis.makeBasis(tmpSide, tmpUp, tmpTang);
          e.lavaCars[i].position.copy(tmpPoint);
          e.lavaCars[i].quaternion.setFromRotationMatrix(tmpBasis);
        }
      } else if (e.type === 'lightpavilion' && e.crown) {
        e.crown.rotation.y = t * 0.45;
        e.crown.position.y = 5.45 + Math.sin(t * 1.6) * 0.14;
      } else if (e.type === 'lighthouse' && e.beam) {
        e.beam.rotation.y = t * 0.72;
      } else if (e.type === 'skyring' && e.skyRing) {
        e.skyRing.rotation.y = t * 0.42;
        e.skyRing.position.y = 6.2 + Math.sin(t * 0.55) * 3.2;
      }
    }
  }

  return { register, update };
}
