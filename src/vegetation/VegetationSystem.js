import * as THREE from 'three';
import { WORLD_HALF, WATER_LEVEL, getRegionWeights, WORLD_POIS } from '../regions/RegionConfig.js';
import { getTerrainHeight, getTerrainSlope, distanceToForestStream, FOREST_STREAM_LEVEL } from '../world/TerrainHeight.js';
import { getRoadFactor } from '../world/RoadNetwork.js';

// Vegetação instanciada em setores dinâmicos sob demanda (80×80m) para o mundo 2400×2400m.
// Preserva 100% da exclusão da vila de Eldoria e limpa estradas e POIs automaticamente.

const SECTOR_SIZE = 80;
const ACTIVE_RADIUS = 2; // 5×5 = 25 setores ativos (~400×400m ao redor do jogador)
const BOOT_IMMEDIATE_RADIUS = 1; // 3×3 = 9 setores imediatos no boot; resto carrega em background
const UNLOAD_RADIUS = 4;
const MIN_SECTOR = Math.floor(-WORLD_HALF / SECTOR_SIZE);
const MAX_SECTOR = Math.ceil(WORLD_HALF / SECTOR_SIZE) - 1;

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function mergeGeometries(geos) {
  let totalVerts = 0;
  let totalIdx = 0;
  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalIdx += g.index ? g.index.count : g.attributes.position.count;
  }

  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  const idx = new Uint32Array(totalIdx);

  let vOffset = 0;
  let iOffset = 0;

  for (const g of geos) {
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const u = g.attributes.uv;
    pos.set(p.array, vOffset * 3);
    norm.set(n.array, vOffset * 3);
    if (u) uv.set(u.array, vOffset * 2);

    if (g.index) {
      const arr = g.index.array;
      for (let i = 0; i < arr.length; i++) {
        idx[iOffset + i] = arr[i] + vOffset;
      }
      iOffset += arr.length;
    } else {
      for (let i = 0; i < p.count; i++) {
        idx[iOffset + i] = vOffset + i;
      }
      iOffset += p.count;
    }
    vOffset += p.count;
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

function createCrossedGrassGeometry(bladeCount = 4, height = 0.56, width = 0.14) {
  const parts = [];
  for (let i = 0; i < bladeCount; i++) {
    const g = new THREE.PlaneGeometry(width, height, 1, 2);
    g.translate(0, height * 0.5, 0);
    const pos = g.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const y = pos.getY(v);
      const t = y / height;
      pos.setX(v, pos.getX(v) * (1 - t * 0.8));
      pos.setZ(v, pos.getZ(v) + t * t * 0.12);
    }
    g.rotateY((i / bladeCount) * Math.PI + (i % 2) * 0.35);
    g.rotateZ((i % 2 === 0 ? 1 : -1) * 0.14);
    g.translate((Math.sin(i * 2.4) * 0.12), 0, (Math.cos(i * 1.9) * 0.12));
    g.computeVertexNormals();
    parts.push(g);
  }
  return mergeGeometries(parts);
}

function createFernGeometry() {
  const parts = [];
  for (let i = 0; i < 6; i++) {
    const g = new THREE.PlaneGeometry(0.28, 0.72, 1, 3);
    g.translate(0, 0.36, 0);
    const pos = g.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const y = pos.getY(v);
      const t = y / 0.72;
      pos.setX(v, pos.getX(v) * Math.sin(t * Math.PI));
      pos.setZ(v, t * t * 0.34);
    }
    g.rotateX(0.45);
    g.rotateY((i / 6) * Math.PI * 2);
    g.computeVertexNormals();
    parts.push(g);
  }
  return mergeGeometries(parts);
}

function createWildflowerGeometry() {
  const parts = [];
  for (let i = 0; i < 3; i++) {
    const stem = new THREE.CylinderGeometry(0.012, 0.018, 0.38, 4);
    stem.translate((i - 1) * 0.09, 0.19, (i % 2) * 0.06);
    parts.push(stem);
    const blossom = new THREE.DodecahedronGeometry(0.065, 0);
    blossom.translate((i - 1) * 0.09, 0.40, (i % 2) * 0.06);
    parts.push(blossom);
  }
  return mergeGeometries(parts);
}

function createReedGeometry() {
  const parts = [];
  for (let i = 0; i < 5; i++) {
    const h = 1.05 + (i % 3) * 0.25;
    const stalk = new THREE.CylinderGeometry(0.015, 0.028, h, 4);
    const ox = Math.cos(i * 1.3) * 0.16;
    const oz = Math.sin(i * 1.3) * 0.16;
    stalk.rotateZ((i - 2) * 0.06);
    stalk.translate(ox, h * 0.5, oz);
    parts.push(stalk);
  }
  return mergeGeometries(parts);
}

function createBushGeometry() {
  const parts = [];
  const spheres = [
    [0, 0.42, 0, 0.56],
    [-0.36, 0.34, 0.16, 0.42],
    [0.34, 0.36, -0.14, 0.44],
    [0.06, 0.68, 0.04, 0.38]
  ];
  for (const [x, y, z, r] of spheres) {
    const g = new THREE.IcosahedronGeometry(r, 1);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const n = 0.85 + 0.25 * Math.sin(vx * 5 + vy * 3) * Math.cos(vz * 4);
      pos.setXYZ(i, vx * n, vy * n * 0.86, vz * n);
    }
    g.translate(x, y, z);
    g.computeVertexNormals();
    parts.push(g);
  }
  return mergeGeometries(parts);
}

function createPineParts() {
  const trunk = new THREE.CylinderGeometry(0.14, 0.34, 3.8, 7);
  trunk.translate(0, 1.9, 0);

  const cones = [];
  const tiers = [
    { y: 3.1, r: 2.05, h: 2.7 },
    { y: 4.8, r: 1.62, h: 2.4 },
    { y: 6.3, r: 1.15, h: 2.1 },
    { y: 7.5, r: 0.65, h: 1.4 }
  ];
  for (const t of tiers) {
    const c = new THREE.ConeGeometry(t.r, t.h, 8);
    c.translate(0, t.y, 0);
    cones.push(c);
  }
  return { trunk, foliage: mergeGeometries(cones) };
}

function createDeciduousParts() {
  const trunkParts = [];
  const base = new THREE.CylinderGeometry(0.18, 0.38, 3.2, 7);
  base.translate(0, 1.6, 0);
  trunkParts.push(base);

  const branch1 = new THREE.CylinderGeometry(0.08, 0.14, 1.7, 5);
  branch1.rotateZ(0.55);
  branch1.translate(0.5, 3.1, 0);
  trunkParts.push(branch1);

  const branch2 = new THREE.CylinderGeometry(0.08, 0.14, 1.6, 5);
  branch2.rotateZ(-0.52);
  branch2.rotateY(1.2);
  branch2.translate(-0.45, 3.0, 0.2);
  trunkParts.push(branch2);

  const foliageParts = [];
  const puffs = [
    [0, 4.3, 0, 1.85],
    [-1.15, 3.8, 0.55, 1.35],
    [1.2, 3.9, -0.45, 1.4],
    [0.25, 3.7, 1.15, 1.25],
    [-0.4, 5.2, -0.3, 1.2]
  ];
  for (const [x, y, z, r] of puffs) {
    const g = new THREE.IcosahedronGeometry(r, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i);
      const vy = p.getY(i);
      const vz = p.getZ(i);
      const w = 0.86 + 0.22 * Math.sin(vx * 3.1 + vz * 2.7);
      p.setXYZ(i, vx * w, vy * w * 0.85, vz * w);
    }
    g.translate(x, y, z);
    g.computeVertexNormals();
    foliageParts.push(g);
  }

  return { trunk: mergeGeometries(trunkParts), foliage: mergeGeometries(foliageParts) };
}

function createDeadTreeGeometry() {
  const parts = [];
  const main = new THREE.CylinderGeometry(0.12, 0.32, 4.2, 6);
  main.rotateZ(0.09);
  main.translate(0, 2.0, 0);
  parts.push(main);

  const limbs = [
    [0.5, 3.2, 0.1, 0.65, 0.2, 1.6],
    [-0.45, 3.5, -0.15, -0.72, 0.9, 1.4],
    [0.15, 4.1, -0.3, 0.45, 2.2, 1.1],
    [-0.25, 2.6, 0.4, -0.58, -1.0, 1.2]
  ];
  for (const [x, y, z, rz, ry, len] of limbs) {
    const b = new THREE.CylinderGeometry(0.035, 0.10, len, 5);
    b.rotateZ(rz);
    b.rotateY(ry);
    b.translate(x, y, z);
    parts.push(b);
  }
  return mergeGeometries(parts);
}

function createSwampTreeParts() {
  const trunkParts = [];
  const main = new THREE.CylinderGeometry(0.18, 0.54, 3.6, 7);
  main.rotateZ(0.12);
  main.translate(0, 1.7, 0);
  trunkParts.push(main);

  // Galhos retorcidos visíveis do cipreste de pântano
  const limbSpecs = [
    [0.55, 3.2, 0.15, 0.58, 0.3, 1.7],
    [-0.5, 3.3, -0.2, -0.62, 1.1, 1.6],
    [0.1, 3.6, -0.45, 0.42, 2.4, 1.35]
  ];
  for (const [x, y, z, rz, ry, len] of limbSpecs) {
    const limb = new THREE.CylinderGeometry(0.05, 0.13, len, 5);
    limb.rotateZ(rz);
    limb.rotateY(ry);
    limb.translate(x, y, z);
    trunkParts.push(limb);
  }

  for (let i = 0; i < 4; i++) {
    const root = new THREE.CylinderGeometry(0.06, 0.19, 1.55, 5);
    root.rotateZ(0.75);
    root.rotateY((i / 4) * Math.PI * 2);
    root.translate(Math.cos((i / 4) * Math.PI * 2) * 0.55, 0.45, Math.sin((i / 4) * Math.PI * 2) * 0.55);
    trunkParts.push(root);
  }

  // Copa em camadas de folhagem de cipreste (sem esferas pretas malformadas; normais sempre recalculadas)
  const foliageParts = [];
  const tiers = [
    [0.15, 4.1, 0.0, 1.65, 1.15],
    [-0.95, 3.7, 0.45, 1.15, 0.9],
    [1.0, 3.8, -0.35, 1.18, 0.92],
    [0.1, 4.85, -0.1, 1.05, 0.85]
  ];
  for (const [x, y, z, r, h] of tiers) {
    const c = new THREE.ConeGeometry(r, h, 7);
    c.translate(x, y, z);
    c.computeVertexNormals();
    foliageParts.push(c);
  }
  return { trunk: mergeGeometries(trunkParts), foliage: mergeGeometries(foliageParts) };
}

function createBoulderGeometry() {
  const g = new THREE.DodecahedronGeometry(1.0, 1);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n = 0.78 + 0.34 * Math.sin(vx * 2.7 + vy * 1.9) * Math.cos(vz * 2.3);
    pos.setXYZ(i, vx * n * 1.18, vy * n * 0.76, vz * n * 1.05);
  }
  g.computeVertexNormals();
  return g;
}

function createCrystalGeometry() {
  const parts = [];
  const specs = [
    [0, 1.1, 0, 0.28, 2.2, 0, 0],
    [0.32, 0.72, 0.18, 0.18, 1.45, 0.25, 0.3],
    [-0.28, 0.65, -0.22, 0.16, 1.3, -0.22, -0.25]
  ];
  for (const [x, y, z, r, h, rx, rz] of specs) {
    const c = new THREE.ConeGeometry(r, h, 6);
    c.rotateX(rx);
    c.rotateZ(rz);
    c.translate(x, y, z);
    parts.push(c);
  }
  return mergeGeometries(parts);
}

function createFallenLogGeometry() {
  const parts = [];
  const trunk = new THREE.CylinderGeometry(0.24, 0.32, 3.6, 7);
  trunk.rotateZ(Math.PI * 0.5);
  trunk.translate(0, 0.24, 0);
  parts.push(trunk);

  const stub = new THREE.CylinderGeometry(0.08, 0.13, 0.9, 5);
  stub.rotateZ(0.65);
  stub.translate(0.7, 0.52, 0.12);
  parts.push(stub);
  return mergeGeometries(parts);
}

function createTreeStumpGeometry() {
  const parts = [];
  const body = new THREE.CylinderGeometry(0.32, 0.46, 0.72, 7);
  body.translate(0, 0.34, 0);
  parts.push(body);
  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2 + 0.4;
    const root = new THREE.CylinderGeometry(0.07, 0.16, 0.75, 5);
    root.rotateZ(0.9);
    root.rotateY(ang);
    root.translate(Math.cos(ang) * 0.36, 0.16, Math.sin(ang) * 0.36);
    parts.push(root);
  }
  return mergeGeometries(parts);
}

export class VegetationSystem {
  constructor(scene, navGrid, textures, materials) {
    this.scene = scene;
    this.navGrid = navGrid;
    this.textures = textures;
    this.materials = materials;
    this.group = new THREE.Group();
    this.group.name = 'VegetationGroup';
    this.scene.add(this.group);

    this.sectors = [];
    this.sectorMap = new Map();
    this.densityMultiplier = 1.0;
    this._lastCenterSX = Infinity;
    this._lastCenterSZ = Infinity;

    this._initSharedAssets();
  }

  _initSharedAssets() {
    this.pine = createPineParts();
    this.deciduous = createDeciduousParts();
    this.swampTree = createSwampTreeParts();
    this.deadTree = createDeadTreeGeometry();
    this.boulderGeo = createBoulderGeometry();
    this.crystalGeo = createCrystalGeometry();
    this.fallenLogGeo = createFallenLogGeometry();
    this.stumpGeo = createTreeStumpGeometry();
    this.grassGeo = createCrossedGrassGeometry(4, 0.56, 0.14);
    this.bushGeo = createBushGeometry();
    this.fernGeo = createFernGeometry();
    this.flowerGeo = createWildflowerGeometry();
    this.reedGeo = createReedGeometry();

    this.trunkMat = new THREE.MeshStandardMaterial({
      map: this.textures.bark,
      bumpMap: this.textures.woodBump,
      bumpScale: 0.12,
      roughness: 0.92,
      color: 0xffffff
    });
    this.deadBarkMat = new THREE.MeshStandardMaterial({
      map: this.textures.bark,
      bumpMap: this.textures.woodBump,
      bumpScale: 0.1,
      roughness: 0.94,
      color: 0xc2b6a8
    });
    this.pineFoliageMat = new THREE.MeshStandardMaterial({
      roughness: 0.88,
      metalness: 0.02,
      color: 0xffffff
    });
    this.deciduousFoliageMat = new THREE.MeshStandardMaterial({
      roughness: 0.86,
      metalness: 0.02,
      color: 0xffffff
    });
    this.swampFoliageMat = new THREE.MeshStandardMaterial({
      roughness: 0.9,
      metalness: 0.02,
      color: 0xffffff
    });
    this.boulderMat = new THREE.MeshStandardMaterial({
      map: this.textures.rock,
      bumpMap: this.textures.stoneBump,
      bumpScale: 0.18,
      roughness: 0.94,
      color: 0xffffff
    });
    this.crystalMat = new THREE.MeshStandardMaterial({
      color: 0x9b5be8,
      emissive: 0x4b1d85,
      emissiveIntensity: 0.72,
      roughness: 0.22,
      metalness: 0.35
    });
    this.grassMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      side: THREE.DoubleSide
    });
    this.bushMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9
    });
    this.fernMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.86,
      side: THREE.DoubleSide
    });
    this.flowerMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.78
    });
    this.reedMat = new THREE.MeshStandardMaterial({
      color: 0x6f7a44,
      roughness: 0.86
    });
  }

  _sectorKey(sx, sz) {
    return `${sx},${sz}`;
  }

  _isInsidePOIClearance(x, z) {
    for (let i = 0; i < WORLD_POIS.length; i++) {
      const p = WORLD_POIS[i];
      const r = p.radius * 0.92;
      const dx = x - p.x;
      const dz = z - p.z;
      if (dx * dx + dz * dz < r * r) return true;
    }
    return false;
  }

  build(initialPos = { x: 0, z: 24 }) {
    this.updateAround(initialPos, true, null, BOOT_IMMEDIATE_RADIUS);
    this._pendingComplete = false;
  }

  updateAround(playerPos, immediate = false, moveDir = null, radiusOverride = null) {
    const centerSX = Math.floor(playerPos.x / SECTOR_SIZE);
    const centerSZ = Math.floor(playerPos.z / SECTOR_SIZE);
    const activeRad = radiusOverride !== null ? radiusOverride : ACTIVE_RADIUS;

    if (!immediate && centerSX === this._lastCenterSX && centerSZ === this._lastCenterSZ && this._pendingComplete) {
      return false;
    }
    if (radiusOverride === null && (centerSX !== this._lastCenterSX || centerSZ !== this._lastCenterSZ)) {
      this._lastCenterSX = centerSX;
      this._lastCenterSZ = centerSZ;
      this._pendingComplete = false;
    }

    const dirX = moveDir ? moveDir.x : 0;
    const dirZ = moveDir ? moveDir.z : 0;
    const hasDir = dirX * dirX + dirZ * dirZ > 0.01;

    const needed = [];
    for (let dz = -activeRad; dz <= activeRad; dz++) {
      const sz = centerSZ + dz;
      if (sz < MIN_SECTOR || sz > MAX_SECTOR) continue;
      for (let dx = -activeRad; dx <= activeRad; dx++) {
        const sx = centerSX + dx;
        if (sx < MIN_SECTOR || sx > MAX_SECTOR) continue;
        const key = this._sectorKey(sx, sz);
        if (!this.sectorMap.has(key)) {
          let score = dx * dx + dz * dz;
          if (hasDir) {
            const dot = dx * dirX + dz * dirZ;
            score -= dot * 0.85;
          }
          needed.push({ sx, sz, score });
        }
      }
    }

    let didWork = false;
    if (needed.length === 0) {
      if (radiusOverride === null) this._pendingComplete = true;
    } else {
      needed.sort((a, b) => a.score - b.score);
      // Em exploração, gera no máximo 1 setor por frame para manter FPS estável
      const budget = immediate ? needed.length : 1;
      const count = Math.min(budget, needed.length);
      for (let i = 0; i < count; i++) {
        this._buildSector(needed[i].sx, needed[i].sz);
      }
      didWork = count > 0;
      if (radiusOverride === null && count === needed.length) {
        this._pendingComplete = true;
      }
    }

    // Descarrega setores além de UNLOAD_RADIUS (libera buffers de instância sem destruir geometrias/materiais compartilhados)
    for (const [key, sector] of this.sectorMap.entries()) {
      const dx = Math.abs(sector.sx - centerSX);
      const dz = Math.abs(sector.sz - centerSZ);
      if (dx > UNLOAD_RADIUS || dz > UNLOAD_RADIUS) {
        this._disposeSector(key, sector);
      }
    }

    return didWork;
  }

  _disposeSector(key, sector) {
    this.group.remove(sector.group);
    for (let i = 0; i < sector.meshes.length; i++) {
      sector.meshes[i].dispose();
    }
    this.sectorMap.delete(key);
    const idx = this.sectors.indexOf(sector);
    if (idx !== -1) this.sectors.splice(idx, 1);
  }

  _buildSector(sx, sz) {
    const x0 = sx * SECTOR_SIZE;
    const z0 = sz * SECTOR_SIZE;
    const x1 = x0 + SECTOR_SIZE;
    const z1 = z0 + SECTOR_SIZE;
    const cx = x0 + SECTOR_SIZE * 0.5;
    const cz = z0 + SECTOR_SIZE * 0.5;

    // Seed determinístico por coordenada do setor
    const seed = (((sx + 500) * 73856093) ^ ((sz + 500) * 19349663)) >>> 0;
    const rand = seededRand(seed);

    const sectorGroup = new THREE.Group();
    sectorGroup.name = `VegSector_${sx}_${sz}`;

    const pineTransforms = [];
    const decTransforms = [];
    const swampTransforms = [];
    const deadTransforms = [];
    const boulderTransforms = [];
    const crystalTransforms = [];
    const fallenLogTransforms = [];
    const stumpTransforms = [];
    const grassTransforms = [];
    const bushTransforms = [];
    const fernTransforms = [];
    const flowerTransforms = [];
    const reedTransforms = [];

    const tmpMatrix = new THREE.Matrix4();
    const tmpPos = new THREE.Vector3();
    const tmpQuat = new THREE.Quaternion();
    const tmpScale = new THREE.Vector3();
    const tmpEuler = new THREE.Euler();

    const makeTransform = (x, y, z, sX, sY, sZ, ry, colorHex, trunkHex = 0xd8c4aa) => {
      tmpEuler.set((rand() - 0.5) * 0.08, ry, (rand() - 0.5) * 0.08);
      tmpQuat.setFromEuler(tmpEuler);
      tmpPos.set(x, y, z);
      tmpScale.set(sX, sY, sZ);
      tmpMatrix.compose(tmpPos, tmpQuat, tmpScale);
      return { matrix: tmpMatrix.clone(), color: new THREE.Color(colorHex), trunkColor: new THREE.Color(trunkHex) };
    };

    const isVillageCore = (x, z) => x > -39 && x < 34 && z > -26 && z < 50;

    // 1. Árvores e rochas por setor 80×80m
    const treeAttempts = 56;
    for (let i = 0; i < treeAttempts; i++) {
      const x = x0 + rand() * SECTOR_SIZE;
      const z = z0 + rand() * SECTOR_SIZE;

      if (Math.abs(x) > WORLD_HALF - 22 || Math.abs(z) > WORLD_HALF - 22) continue;
      if (isVillageCore(x, z)) continue;
      if (this._isInsidePOIClearance(x, z)) continue;

      const road = getRoadFactor(x, z);
      if (road.road > 0.25) continue;

      const y = getTerrainHeight(x, z);
      const slope = getTerrainSlope(x, z);
      if (y < WATER_LEVEL + 0.12 || slope > 0.32) continue;
      if (distanceToForestStream(x, z) < 5.6) continue;

      const w = getRegionWeights(x, z);
      // Modulação orgânica de densidade: alterna bosques densos e clareiras naturais (sem grade uniforme)
      const groveWave = 0.5 + 0.5 * Math.sin(x * 0.031 + Math.cos(z * 0.027) * 2.1) * Math.cos(z * 0.029 - x * 0.015);

      if (w.forest > 0.32 && rand() < 0.5 + groveWave * 0.44) {
        const s = 0.85 + rand() * 0.72;
        const r = rand();
        if (r < 0.56) {
          const shades = [0x2d4b2d, 0x264329, 0x355530, 0x233b27];
          pineTransforms.push(makeTransform(x, y - 0.15, z, s, s * (0.95 + rand() * 0.32), s, rand() * Math.PI * 2, shades[Math.floor(rand() * shades.length)], 0xc4aa8c));
        } else if (r < 0.84) {
          const shades = [0x425e2e, 0x385229, 0x58662e, 0x49592b];
          decTransforms.push(makeTransform(x, y - 0.15, z, s, s, s, rand() * Math.PI * 2, shades[Math.floor(rand() * shades.length)], 0xc9b092));
        } else if (r < 0.93) {
          fallenLogTransforms.push(makeTransform(x, y - 0.06, z, 0.85 + rand() * 0.45, 0.85 + rand() * 0.35, 0.85 + rand() * 0.45, rand() * Math.PI * 2, 0xb89f84));
        } else {
          stumpTransforms.push(makeTransform(x, y - 0.05, z, 0.8 + rand() * 0.5, 0.8 + rand() * 0.4, 0.8 + rand() * 0.5, rand() * Math.PI * 2, 0xc4ab8f));
        }
      } else if (w.eldoria > 0.4 && rand() < 0.28 + groveWave * 0.3) {
        const s = 0.78 + rand() * 0.5;
        if (rand() < 0.86) {
          const shades = [0x47662f, 0x547034, 0x6b6830, 0x3d592a];
          decTransforms.push(makeTransform(x, y - 0.15, z, s, s, s, rand() * Math.PI * 2, shades[Math.floor(rand() * shades.length)], 0xd2b898));
        } else {
          stumpTransforms.push(makeTransform(x, y - 0.05, z, 0.85, 0.85, 0.85, rand() * Math.PI * 2, 0xcab094));
        }
      } else if (w.swamp > 0.34 && rand() < 0.38 + groveWave * 0.28) {
        const s = 0.82 + rand() * 0.58;
        if (rand() < 0.62) {
          const shades = [0x435436, 0x384830, 0x4f593a];
          swampTransforms.push(makeTransform(x, y - 0.18, z, s, s, s, rand() * Math.PI * 2, shades[Math.floor(rand() * shades.length)], 0xa89a84));
        } else if (rand() < 0.86) {
          deadTransforms.push(makeTransform(x, y - 0.14, z, s * 0.92, s * 0.95, s * 0.92, rand() * Math.PI * 2, 0x9c9282));
        } else {
          fallenLogTransforms.push(makeTransform(x, y - 0.08, z, 0.9, 0.85, 0.9, rand() * Math.PI * 2, 0x99947d));
        }
      } else if (w.wastes > 0.34 && rand() < 0.36) {
        const s = 0.8 + rand() * 0.65;
        if (rand() < 0.72) {
          deadTransforms.push(makeTransform(x, y - 0.12, z, s, s, s, rand() * Math.PI * 2, 0x8e7f74));
        } else {
          fallenLogTransforms.push(makeTransform(x, y - 0.06, z, 0.85 + rand() * 0.4, 0.85, 0.85 + rand() * 0.4, rand() * Math.PI * 2, 0x7d6e64));
        }
      } else if (w.mountains > 0.34 && rand() < 0.52) {
        if (rand() < 0.52 && y < 16.5) {
          const s = 0.72 + rand() * 0.52;
          pineTransforms.push(makeTransform(x, y - 0.15, z, s, s, s, rand() * Math.PI * 2, 0x2d4035, 0xbaa48d));
        } else {
          const s = 0.9 + rand() * 2.1;
          const rockCol = y > 16.2 ? 0xc2ccd8 : 0x9096a0;
          boulderTransforms.push(makeTransform(x, y - 0.35, z, s, s * (0.7 + rand() * 0.65), s, rand() * Math.PI * 2, rockCol));
        }
      } else if (w.sanctuary > 0.32 && rand() < 0.48) {
        if (rand() < 0.52) {
          const s = 0.85 + rand() * 0.82;
          crystalTransforms.push(makeTransform(x, y - 0.1, z, s, s, s, rand() * Math.PI * 2, 0xb075ff));
        } else {
          const s = 0.85 + rand() * 0.55;
          deadTransforms.push(makeTransform(x, y - 0.15, z, s, s, s, rand() * Math.PI * 2, 0x8a7a99));
        }
      }
    }

    // 2. Rochas adicionais espalhadas
    for (let i = 0; i < 16; i++) {
      const x = x0 + rand() * SECTOR_SIZE;
      const z = z0 + rand() * SECTOR_SIZE;
      if (isVillageCore(x, z) || this._isInsidePOIClearance(x, z)) continue;
      if (getRoadFactor(x, z).road > 0.25) continue;
      const y = getTerrainHeight(x, z);
      if (y < WATER_LEVEL - 0.1) continue;
      const w = getRegionWeights(x, z);
      const s = 0.5 + rand() * (w.mountains > 0.3 ? 1.85 : 1.05);
      const rockColor = w.wastes > 0.4 ? 0x5c4f48 : w.sanctuary > 0.4 ? 0x564c66 : y > 24 ? 0x9ca6b2 : 0x7a7e82;
      boulderTransforms.push(makeTransform(x, y - 0.22, z, s, s * 0.75, s, rand() * Math.PI * 2, rockColor));
    }

    // 3. Grama densa, samambaias, arbustos, flores e juncos
    const groundAttempts = 165;
    for (let i = 0; i < groundAttempts; i++) {
      const x = x0 + rand() * SECTOR_SIZE;
      const z = z0 + rand() * SECTOR_SIZE;
      if (Math.abs(x) > WORLD_HALF - 20 || Math.abs(z) > WORLD_HALF - 20) continue;
      if (x > -24 && x < 24 && z > -8 && z < 36) continue;
      if (getRoadFactor(x, z).road > 0.32) continue;
      const y = getTerrainHeight(x, z);
      if (y < WATER_LEVEL - 0.05 || y > 25.5) continue;
      const slope = getTerrainSlope(x, z);
      if (slope > 0.28) continue;

      const w = getRegionWeights(x, z);

      if (y < WATER_LEVEL + 0.55 || (distanceToForestStream(x, z) < 6.4 && y < FOREST_STREAM_LEVEL + 0.45)) {
        const s = 0.75 + rand() * 0.55;
        reedTransforms.push(makeTransform(x, y - 0.05, z, s, s, s, rand() * Math.PI * 2, 0x6d7c46));
        continue;
      }

      if (w.eldoria + w.forest > 0.42) {
        const r = rand();
        if (r < 0.62) {
          const s = 0.75 + rand() * 0.65;
          const gCol = w.forest > 0.4 ? 0x35502c : 0x4f6d31;
          grassTransforms.push(makeTransform(x, y - 0.02, z, s, s, s, rand() * Math.PI * 2, gCol));
        } else if (r < 0.80) {
          const s = 0.65 + rand() * 0.55;
          fernTransforms.push(makeTransform(x, y - 0.02, z, s, s, s, rand() * Math.PI * 2, 0x2f5129));
        } else if (r < 0.92 && !this._isInsidePOIClearance(x, z)) {
          const s = 0.7 + rand() * 0.55;
          bushTransforms.push(makeTransform(x, y - 0.08, z, s, s, s, rand() * Math.PI * 2, 0x355125));
        } else if (w.eldoria > 0.4) {
          const fCols = [0xd6b84b, 0xc7624d, 0x7b98d9, 0xe8ddc1];
          flowerTransforms.push(makeTransform(x, y - 0.02, z, 0.8 + rand() * 0.4, 0.8 + rand() * 0.4, 0.8 + rand() * 0.4, rand() * Math.PI * 2, fCols[Math.floor(rand() * fCols.length)]));
        }
      } else if (w.swamp > 0.35) {
        if (rand() < 0.65) {
          grassTransforms.push(makeTransform(x, y - 0.02, z, 0.85, 0.9, 0.85, rand() * Math.PI * 2, 0x45522d));
        } else {
          fernTransforms.push(makeTransform(x, y - 0.02, z, 0.9, 0.9, 0.9, rand() * Math.PI * 2, 0x3b4a28));
        }
      } else if (w.wastes > 0.35 && rand() < 0.36) {
        grassTransforms.push(makeTransform(x, y - 0.02, z, 0.65, 0.6, 0.65, rand() * Math.PI * 2, 0x6e5a3b));
      } else if (w.sanctuary > 0.35 && rand() < 0.42) {
        fernTransforms.push(makeTransform(x, y - 0.02, z, 0.85, 0.85, 0.85, rand() * Math.PI * 2, 0x49355e));
      }
    }

    const meshes = [];
    const buildInstanced = (geo, mat, list, castShadow = true, isDetail = false, useTrunkColor = false) => {
      if (list.length === 0) return null;
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      im.castShadow = castShadow;
      im.receiveShadow = true;
      im.frustumCulled = false;
      im.userData.fullCount = list.length;
      im.userData.isDetail = isDetail;
      for (let i = 0; i < list.length; i++) {
        im.setMatrixAt(i, list[i].matrix);
        im.setColorAt(i, useTrunkColor && list[i].trunkColor ? list[i].trunkColor : list[i].color);
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      if (isDetail && this.densityMultiplier < 1) {
        im.count = Math.max(1, Math.floor(list.length * this.densityMultiplier));
      }
      sectorGroup.add(im);
      meshes.push(im);
      return im;
    };

    buildInstanced(this.pine.trunk, this.trunkMat, pineTransforms, true, false, true);
    buildInstanced(this.pine.foliage, this.pineFoliageMat, pineTransforms, true, false, false);
    buildInstanced(this.deciduous.trunk, this.trunkMat, decTransforms, true, false, true);
    buildInstanced(this.deciduous.foliage, this.deciduousFoliageMat, decTransforms, true, false, false);
    buildInstanced(this.swampTree.trunk, this.trunkMat, swampTransforms, true, false, true);
    buildInstanced(this.swampTree.foliage, this.swampFoliageMat, swampTransforms, true, false, false);
    buildInstanced(this.deadTree, this.deadBarkMat, deadTransforms, true, false, false);
    buildInstanced(this.boulderGeo, this.boulderMat, boulderTransforms, true, false, false);
    buildInstanced(this.crystalGeo, this.crystalMat, crystalTransforms, false, false, false);
    buildInstanced(this.fallenLogGeo, this.trunkMat, fallenLogTransforms, true, false, false);
    buildInstanced(this.stumpGeo, this.trunkMat, stumpTransforms, true, false, false);

    buildInstanced(this.grassGeo, this.grassMat, grassTransforms, false, true);
    buildInstanced(this.bushGeo, this.bushMat, bushTransforms, false, true);
    buildInstanced(this.fernGeo, this.fernMat, fernTransforms, false, true);
    buildInstanced(this.flowerGeo, this.flowerMat, flowerTransforms, false, true);
    buildInstanced(this.reedGeo, this.reedMat, reedTransforms, false, true);

    this.group.add(sectorGroup);
    const sector = { sx, sz, group: sectorGroup, cx, cz, x: cx, z: cz, radius: SECTOR_SIZE * 0.75, meshes };
    this.sectorMap.set(this._sectorKey(sx, sz), sector);
    this.sectors.push(sector);
  }

  setDensity(multiplier) {
    this.densityMultiplier = multiplier;
    for (const s of this.sectors) {
      for (const m of s.meshes) {
        if (m.userData.isDetail) {
          m.count = Math.max(1, Math.floor(m.userData.fullCount * multiplier));
        }
      }
    }
  }

  /**
   * Reconstrói apenas os setores de vegetação que cruzam [minX..maxX, minZ..maxZ]
   * após escultura de terreno no Editor de Mundo para impedir árvores flutuando ou enterradas.
   */
  refreshRegion(minX, maxX, minZ, maxZ) {
    const toRebuild = [];
    for (const [key, sector] of this.sectorMap.entries()) {
      const x0 = sector.sx * SECTOR_SIZE;
      const z0 = sector.sz * SECTOR_SIZE;
      const x1 = x0 + SECTOR_SIZE;
      const z1 = z0 + SECTOR_SIZE;
      if (x1 < minX || x0 > maxX || z1 < minZ || z0 > maxZ) continue;
      toRebuild.push({ key, sx: sector.sx, sz: sector.sz, sector });
    }
    for (const item of toRebuild) {
      this._disposeSector(item.key, item.sector);
      this._buildSector(item.sx, item.sz);
    }
  }
}
