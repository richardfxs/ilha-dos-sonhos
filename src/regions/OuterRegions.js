import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BRIDGES } from '../world/RoadNetwork.js';
import { createSeededRng } from '../world/Noise.js';

function mergeGroupByMaterial(procGroup, castShadow = true, receiveShadow = true) {
  procGroup.updateMatrixWorld(true);
  const buckets = new Map();
  const invRoot = new THREE.Matrix4().copy(procGroup.matrixWorld).invert();
  const localMat = new THREE.Matrix4();

  procGroup.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    localMat.multiplyMatrices(invRoot, obj.matrixWorld);
    const geo = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
    geo.applyMatrix4(localMat);
    if (!geo.getAttribute('normal')) geo.computeVertexNormals();
    if (!geo.getAttribute('uv')) {
      const count = geo.getAttribute('position').count;
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    for (const k of Object.keys(geo.attributes)) {
      if (k !== 'position' && k !== 'normal' && k !== 'uv') geo.deleteAttribute(k);
    }

    const mat = obj.material;
    if (!buckets.has(mat)) buckets.set(mat, []);
    buckets.get(mat).push(geo);
  });

  const mergedGroup = new THREE.Group();
  mergedGroup.name = `${procGroup.name || 'Merged'}_Batched`;

  for (const [mat, geos] of buckets.entries()) {
    if (!geos.length) continue;
    const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (geos.length > 1) geos.forEach((g) => g.dispose());
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    mergedGroup.add(mesh);
  }

  return mergedGroup;
}

/**
 * Constrói todas as pontes caminháveis do mundo (com cabeceiras conectadas às margens e estradas)
 * e os marcos de estrada nos arredores imediatos de Eldoria.
 * As antigas estruturas deslocadas do mini-mapa 300×300m (mina preta ao norte, catacumba solta
 * a noroeste e ruínas espremidas ao sul) foram removidas para eliminar objetos pretos malformados;
 * todos os 25 POIs regionais agora vivem em suas coordenadas reais em WorldExpansion.js.
 */
export function buildOuterRegions(scene, assets, materials, _lightPool, navGrid) {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'OuterRegions_Bridges';
  scene.add(rootGroup);

  const bridgesGroup = new THREE.Group();
  bridgesGroup.name = 'RegionGroup_Bridges';
  rootGroup.add(bridgesGroup);

  const bridgeMeshes = [];
  const bridgePickMeshes = [];
  const pickMat = new THREE.MeshBasicMaterial({
    colorWrite: false,
    depthWrite: false,
    transparent: true,
    opacity: 0
  });

  for (const b of BRIDGES) {
    const rawBridge = buildBridge(b, materials);
    const batchedBridge = mergeGroupByMaterial(rawBridge, true, true);
    batchedBridge.position.copy(rawBridge.position);
    batchedBridge.rotation.copy(rawBridge.rotation);
    batchedBridge.name = `Bridge_${b.id}`;
    bridgesGroup.add(batchedBridge);
    bridgeMeshes.push(batchedBridge);

    // Caixa invisível de raycasting para click-to-move sobre o tabuleiro da ponte
    const dx = b.x2 - b.x1;
    const dz = b.z2 - b.z1;
    const len = Math.hypot(dx, dz);
    const pickBox = new THREE.Mesh(new THREE.BoxGeometry(b.halfWidth * 2, 0.35, len + 2.4), pickMat);
    pickBox.position.set((b.x1 + b.x2) * 0.5, b.deckY + (b.archHeight || 0.45) * 0.45, (b.z1 + b.z2) * 0.5);
    pickBox.rotation.y = Math.atan2(dx, dz);
    pickBox.name = `BridgePick_${b.id}`;
    bridgesGroup.add(pickBox);
    bridgePickMeshes.push(pickBox);

    if (navGrid) {
      navGrid.addWalkableBridge(b.x, b.z, len + 2.0, b.halfWidth * 2, Math.atan2(dx, dz));
    }
  }

  // Marcos de estrada originais de Eldoria
  const milestones = [
    [3.5, -36, 0.2], [32.5, 18.2, -0.4], [-44, 12.2, 0.7], [-12, 61, 0.3]
  ];
  for (const [mx, mz, mr] of milestones) {
    assets.place(bridgesGroup, 's_signs_kit', { piece: 'Milestone', x: mx, z: mz, rotY: mr, collisionRadius: 0.7 });
  }

  return { group: rootGroup, regionGroups: [], bridgeMeshes, bridgePickMeshes };
}

function buildBridge(b, materials) {
  const g = new THREE.Group();
  g.name = `Bridge_${b.id}`;

  const dx = b.x2 - b.x1;
  const dz = b.z2 - b.z1;
  const length = Math.hypot(dx, dz);
  const angle = Math.atan2(dx, dz);
  const centerX = (b.x1 + b.x2) * 0.5;
  const centerZ = (b.z1 + b.z2) * 0.5;

  g.position.set(centerX, 0, centerZ);
  g.rotation.y = angle;

  const isStone = b.type === 'stone';
  const deckMat = isStone ? materials.stoneDark : materials.woodWet;
  const railMat = isStone ? materials.stoneDark : materials.woodAged;
  const segments = Math.max(10, Math.round(length / 1.4));
  const segLen = length / segments;
  const width = b.halfWidth * 2;
  const archH = b.archHeight || 0.45;
  const rng = createSeededRng(Math.round(Math.abs(b.x1 * 31 + b.z2 * 17)) + 11);

  for (let i = 0; i < segments; i++) {
    const t = (i + 0.5) / segments;
    const localZ = -length * 0.5 + t * length;
    const archY = Math.sin(t * Math.PI) * archH;
    const y = b.deckY + archY;

    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(width, isStone ? 0.48 : 0.2, segLen * 1.04),
      deckMat
    );
    plank.position.set(0, y - (isStone ? 0.24 : 0.1), localZ);
    g.add(plank);

    const sideOffset = b.halfWidth - 0.16;
    if (isStone) {
      for (const sx of [-sideOffset, sideOffset]) {
        const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.74, segLen * 1.03), railMat);
        parapet.position.set(sx, y + 0.34, localZ);
        g.add(parapet);
        if (i % 2 === 0) {
          const cap = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, segLen * 0.72), materials.catacombFloor);
          cap.position.set(sx, y + 0.75, localZ);
          g.add(cap);
        }
      }
    } else if (i % 2 === 0) {
      for (const sx of [-sideOffset, sideOffset]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 2.0, 6), railMat);
        post.position.set(sx, y - 0.2, localZ);
        post.rotation.z = (rng() - 0.5) * 0.04;
        g.add(post);
      }
    }
  }

  // Rampas de cabeceira em ambas as extremidades para encaixe físico perfeito nas margens
  for (const endSign of [-1, 1]) {
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(width + 0.3, 0.55, 3.2), deckMat);
    ramp.position.set(0, b.deckY - 0.36, endSign * (length * 0.5 + 1.2));
    ramp.rotation.x = endSign * 0.14;
    g.add(ramp);
  }

  if (!isStone) {
    for (const sx of [-b.halfWidth + 0.16, b.halfWidth - 0.16]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, length + 0.4), railMat);
      rail.position.set(sx, b.deckY + 0.66 + archH * 0.5, 0);
      g.add(rail);
    }
  }

  // Pilares fundos cravados no leito do rio (nunca flutuam)
  const pillarCount = isStone ? 3 : 4;
  for (let p = 0; p < pillarCount; p++) {
    const t = (p + 0.5) / pillarCount;
    const localZ = -length * 0.5 + t * length;
    const y = b.deckY + Math.sin(t * Math.PI) * archH;
    const colH = y + 2.8;
    for (const sx of [-b.halfWidth + 0.35, b.halfWidth - 0.35]) {
      const col = new THREE.Mesh(
        new THREE.BoxGeometry(isStone ? 0.68 : 0.24, colH, isStone ? 0.85 : 0.24),
        railMat
      );
      col.position.set(sx, y - colH * 0.5, localZ);
      g.add(col);
    }
  }

  return g;
}
