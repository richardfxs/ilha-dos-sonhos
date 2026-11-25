import * as THREE from 'three';
import { loadParkAsset } from '../assets/asset-library.js';
import { sampleTerrain } from './island.js';

function makeRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function instantiateGLB(parent, templateScene, transforms, castShadow = true) {
  if (!transforms.length) return [];
  templateScene.updateMatrixWorld(true);
  const created = [];
  const dummy = new THREE.Object3D();
  const meshMat = new THREE.Matrix4();

  templateScene.traverse((node) => {
    if (!node.isMesh) return;
    const inst = new THREE.InstancedMesh(node.geometry, node.material, transforms.length);
    inst.castShadow = castShadow;
    inst.receiveShadow = true;
    inst.frustumCulled = false;

    for (let i = 0; i < transforms.length; i++) {
      const t = transforms[i];
      dummy.position.set(t.x, t.y, t.z);
      dummy.rotation.set(t.rx || 0, t.rot || 0, t.rz || 0);
      dummy.scale.set(t.sx || t.scale || 1, t.sy || t.scale || 1, t.sz || t.scale || 1);
      dummy.updateMatrix();
      meshMat.multiplyMatrices(dummy.matrix, node.matrixWorld);
      inst.setMatrixAt(i, meshMat);
    }
    inst.instanceMatrix.needsUpdate = true;
    parent.add(inst);
    created.push(inst);
  });
  return created;
}

export async function populateVegetation(scene, pathSystem, occupiedSpots) {
  const vegGroup = new THREE.Group();
  vegGroup.name = 'TropicalVegetation';
  scene.add(vegGroup);

  const detailLodGroup = new THREE.Group();
  detailLodGroup.name = 'VegetationCloseDetailLOD';
  vegGroup.add(detailLodGroup);

  const rand = makeRandom(20261125);
  const placedMajor = [];

  function isClear(x, z, clearance, checkMajor = true) {
    if (pathSystem.isNearPath(x, z, clearance)) return false;
    for (const s of occupiedSpots) {
      if (Math.hypot(x - s.x, z - s.z) < s.radius + clearance) return false;
    }
    if (checkMajor) {
      for (const m of placedMajor) {
        if (Math.hypot(x - m.x, z - m.z) < m.spacing) return false;
      }
    }
    return true;
  }

  function scatter(count, { minH = 0.72, maxH = 3.0, clearance = 1.6, spacing = 2.6, scale = [0.75, 1.18], beachBias = false, recordMajor = true, regions = null } = {}) {
    const out = [];
    let attempts = 0;
    while (out.length < count && attempts < count * 110) {
      attempts++;
      const x = (rand() * 2 - 1) * 134;
      const z = (rand() * 2 - 1) * 116;
      const info = sampleTerrain(x, z);
      if (info.height < minH || info.height > maxH) continue;
      if (regions && !regions.includes(info.regionId)) continue;
      if (beachBias && info.coastDist < 0.6) continue;
      if (!isClear(x, z, clearance, recordMajor)) continue;
      if (out.some((p) => Math.hypot(x - p.x, z - p.z) < spacing)) continue;
      const s = THREE.MathUtils.lerp(scale[0], scale[1], rand());
      const item = {
        x,
        y: info.height - 0.06,
        z,
        rot: rand() * Math.PI * 2,
        scale: s,
        sx: s * (0.94 + rand() * 0.12),
        sy: s * (0.9 + rand() * 0.22),
        sz: s * (0.94 + rand() * 0.12),
        spacing: spacing * 0.75,
      };
      out.push(item);
      if (recordMajor) placedMajor.push(item);
    }
    return out;
  }

  // Load ALL 7 distinct authored GLB vegetation & rock species in parallel!
  const [palmTall, palmFan, palmRoyal, palmCluster, tropicalTree, tropicalBush, cliffRock] = await Promise.all([
    loadParkAsset('environment/palm-tall.glb'),
    loadParkAsset('environment/palm-fan.glb'),
    loadParkAsset('environment/palm-royal.glb'),
    loadParkAsset('environment/palm-cluster.glb'),
    loadParkAsset('environment/tropical-tree.glb'),
    loadParkAsset('environment/tropical-bush.glb'),
    loadParkAsset('environment/cliff-rock.glb'),
  ]);

  // 1. Coastal leaning coconut palms (all lush islands, including Crystal, Lights & Horizon)
  const beachPalms = scatter(118, { minH: 0.48, maxH: 1.25, clearance: 1.35, spacing: 3.1, scale: [0.76, 1.2], beachBias: true, regions: ['main', 'islet', 'adventure', 'aquatic', 'harbor', 'crystal', 'lights', 'horizon'] });
  instantiateGLB(vegGroup, palmTall, beachPalms, true);

  // 2. Washingtonia Fan Palms (across all 10 islands)
  const fanPalms = scatter(76, { minH: 0.65, maxH: 2.7, clearance: 1.4, spacing: 3.1, scale: [0.78, 1.18] });
  instantiateGLB(vegGroup, palmFan, fanPalms, true);

  // 3. Tall Majestic Royal Palms (Harbor, Main, Islet, Crystal, Lights, Horizon)
  const royalPalms = scatter(56, { minH: 0.9, maxH: 2.8, clearance: 1.65, spacing: 4.2, scale: [0.85, 1.18], regions: ['main', 'islet', 'harbor', 'aquatic', 'crystal', 'lights', 'horizon'] });
  instantiateGLB(vegGroup, palmRoyal, royalPalms, true);

  // 4. Twin Palm Clusters framing coves & viewpoints (including Floresta Encantada)
  const clusters = scatter(36, { minH: 0.7, maxH: 2.8, clearance: 1.8, spacing: 4.6, scale: [0.78, 1.08], regions: ['main', 'islet', 'adventure', 'aquatic', 'harbor', 'enchanted'] });
  instantiateGLB(vegGroup, palmCluster, clusters, true);

  // 5. Dense Flowering Jungle Trees (extra lush on Ilha da Aventura & Ilha da Floresta Encantada!)
  const trees = scatter(98, { minH: 0.9, maxH: 2.85, clearance: 1.7, spacing: 3.1, scale: [0.76, 1.24], regions: ['main', 'islet', 'adventure', 'aquatic', 'harbor', 'enchanted'] });
  instantiateGLB(vegGroup, tropicalTree, trees, true);

  // 6. Broadleaf Tropical Bushes with Heliconia Blooms (including Floresta Encantada!)
  const bushes = scatter(140, { minH: 0.86, maxH: 2.85, clearance: 0.85, spacing: 1.95, scale: [0.72, 1.22], recordMajor: false, regions: ['main', 'islet', 'adventure', 'aquatic', 'harbor', 'enchanted'] });
  instantiateGLB(vegGroup, tropicalBush, bushes, false);

  // 7. Sculpted Cliff & Volcanic Rocks (extra dramatic on Volcanic & Adventure!)
  const cliffRocks = scatter(42, { minH: 0.52, maxH: 2.6, clearance: 1.5, spacing: 3.8, scale: [0.75, 1.4], regions: ['volcanic', 'adventure', 'main', 'aquatic', 'harbor'] });
  instantiateGLB(vegGroup, cliffRock, cliffRocks, true);

  // 8. Close-up Detail LOD Layer: vibrant tropical wildflowers & grass tufts
  const flowerSpots = scatter(200, { minH: 0.9, maxH: 2.82, clearance: 0.4, spacing: 0.82, scale: [0.65, 1.15], recordMajor: false });
  const flowerGeo = new THREE.OctahedronGeometry(0.16, 0);
  const flowerMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 });
  const flowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerSpots.length);
  const flowerPalette = ['#f26a9c', '#ffb84a', '#fce068', '#ff7750', '#b284eb'];
  const dummy = new THREE.Object3D();
  flowerSpots.forEach((p, i) => {
    dummy.position.set(p.x, p.y + 0.14 * p.scale, p.z);
    dummy.rotation.set(0, p.rot, 0);
    dummy.scale.set(p.scale, p.scale * 0.7, p.scale);
    dummy.updateMatrix();
    flowerMesh.setMatrixAt(i, dummy.matrix);
    flowerMesh.setColorAt(i, new THREE.Color(flowerPalette[i % flowerPalette.length]));
  });
  detailLodGroup.add(flowerMesh);

  // Subtle natural grass tufts along lawns & path margins
  const tuftSpots = scatter(220, { minH: 0.88, maxH: 2.8, clearance: 0.25, spacing: 0.72, scale: [0.6, 1.15], recordMajor: false });
  const tuftGeo = new THREE.ConeGeometry(0.14, 0.34, 4);
  const tuftMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.88 });
  const tuftMesh = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftSpots.length);
  const tuftPalette = ['#5cb852', '#7ccf5e', '#49a34c', '#8ed663'];
  tuftSpots.forEach((p, i) => {
    dummy.position.set(p.x, p.y + 0.14 * p.scale, p.z);
    dummy.rotation.set(0, p.rot, 0);
    dummy.scale.set(p.scale, p.scale, p.scale);
    dummy.updateMatrix();
    tuftMesh.setMatrixAt(i, dummy.matrix);
    tuftMesh.setColorAt(i, new THREE.Color(tuftPalette[i % tuftPalette.length]));
  });
  detailLodGroup.add(tuftMesh);

  // Fluttering tropical butterflies
  const butterflyCount = 14;
  const wingGeo = new THREE.PlaneGeometry(0.22, 0.18);
  const wingMat = new THREE.MeshStandardMaterial({ color: '#ffffff', side: THREE.DoubleSide, roughness: 0.38 });
  const wingMesh = new THREE.InstancedMesh(wingGeo, wingMat, butterflyCount * 2);
  const bColors = ['#ffd15b', '#f274a3', '#52d4e8', '#ff8c52', '#c39cf2'];
  const butterflies = Array.from({ length: butterflyCount }, (_, i) => {
    const f = flowerSpots[(i * 11) % Math.max(1, flowerSpots.length)] || { x: 0, y: 1, z: 0 };
    const col = new THREE.Color(bColors[i % bColors.length]);
    wingMesh.setColorAt(i * 2, col);
    wingMesh.setColorAt(i * 2 + 1, col);
    return { x: f.x, y: f.y + 0.95, z: f.z, phase: rand() * Math.PI * 2, speed: 0.55 + rand() * 0.35, radius: 0.8 + rand() * 0.7 };
  });
  vegGroup.add(wingMesh);

  const bDummy = new THREE.Object3D();

  return {
    vegGroup,
    update(time, cameraDistance = 40) {
      // Android-friendly LOD: hide micro grass tufts & tiny petals only when zoomed very far out
      detailLodGroup.visible = cameraDistance < 70;

      for (let i = 0; i < butterflies.length; i++) {
        const b = butterflies[i];
        const a = time * b.speed + b.phase;
        const bx = b.x + Math.cos(a) * b.radius;
        const bz = b.z + Math.sin(a * 0.85) * b.radius * 0.8;
        const by = b.y + Math.sin(a * 2.1) * 0.25;
        const yaw = Math.atan2(-Math.sin(a), Math.cos(a));
        const flap = Math.sin(time * 14 + b.phase) * 0.78;
        for (let s = 0; s < 2; s++) {
          const sign = s === 0 ? -1 : 1;
          bDummy.position.set(bx, by, bz);
          bDummy.rotation.set(0, yaw, sign * flap);
          bDummy.translateX(sign * 0.11);
          bDummy.scale.set(1, 1, 1);
          bDummy.updateMatrix();
          wingMesh.setMatrixAt(i * 2 + s, bDummy.matrix);
        }
      }
      wingMesh.instanceMatrix.needsUpdate = true;
    },
  };
}
