import * as THREE from 'three';
import { WORLD_SIZE, WORLD_HALF, WATER_LEVEL, getRegionWeights } from '../regions/RegionConfig.js';
import { getTerrainHeight, getTerrainSlope } from './TerrainHeight.js';
import { sampleTerrainMaterialOverride } from './TerrainEditLayer.js';
import { getRoadFactor } from './RoadNetwork.js';

// Terreno em chunks dinâmicos sob demanda (80×80m, espaçamento 2m) para suportar 2400×2400m
// com splatting por vértice (resolução infinita sem splatmap global) + horizonte macro distante.

export const CHUNK_SIZE = 80;
const CHUNK_SEGMENTS = 40;
const ACTIVE_RADIUS = 3; // 7x7 = 49 chunks ativos (~560x560m ao redor do jogador)
const BOOT_IMMEDIATE_RADIUS = 1; // 3x3 = 9 chunks (240x240m) imediatos no boot; resto carrega em background
const UNLOAD_RADIUS = 5;
const MIN_CHUNK_IDX = Math.floor(-WORLD_HALF / CHUNK_SIZE);
const MAX_CHUNK_IDX = Math.ceil(WORLD_HALF / CHUNK_SIZE) - 1;

function computeSplatWeights(wx, wz, y, slope) {
  const weights = getRegionWeights(wx, wz);
  const road = getRoadFactor(wx, wz);

  let grass = weights.eldoria * 0.95 + weights.forest * 0.55 + weights.swamp * 0.15;
  let dirt = weights.eldoria * 0.08 + weights.wastes * 0.42 + weights.mountains * 0.15;
  let stone = weights.mountains * 0.78 + weights.sanctuary * 0.52 + Math.max(0, slope - 0.14) * 3.8;
  let cobble = road.cobble * 1.65;

  let mud = weights.swamp * 0.88 + (y < WATER_LEVEL + 0.55 ? 1.15 : 0);
  let moss = weights.forest * 0.72 + weights.sanctuary * 0.35 + weights.swamp * 0.25;
  let ash = weights.wastes * 0.88 + weights.sanctuary * 0.25;
  // Neve de alta altitude nos picos das Montanhas de Ferro (compatível com relevo 8.5–22m)
  let snow = 0;
  if (weights.mountains > 0.25 && y > 15.8) {
    const snowH = Math.min(1, (y - 15.8) / 4.2);
    const slopePenalty = Math.max(0.25, 1 - slope * 2.2);
    snow = weights.mountains * snowH * slopePenalty * 1.45;
  }

  if (road.road > 0.05) {
    if (road.cobble > 0.35) {
      cobble += road.cobble * 2.4;
      grass *= 0.12;
      moss *= 0.12;
    } else {
      dirt += road.road * 2.1;
      grass *= 0.2;
      moss *= 0.25;
      mud *= 0.45;
    }
  }

  // Normalização conjunta dos 8 canais (aSplatA: RGBA, aSplatB: RGBA)
  const total = grass + dirt + stone + cobble + mud + moss + ash + snow + 1e-5;
  const out = [
    grass / total,
    dirt / total,
    stone / total,
    cobble / total,
    mud / total,
    moss / total,
    ash / total,
    snow / total
  ];

  // Mistura pintura manual do Editor de Mundo (se presente nesta coordenada)
  const paint = sampleTerrainMaterialOverride(wx, wz);
  if (paint && paint.alpha > 0.004) {
    const a = paint.alpha;
    const inv = 1 - a;
    for (let i = 0; i < 8; i++) {
      out[i] = out[i] * inv + paint.weights[i] * a;
    }
  }
  return out;
}

export class TerrainBuilder {
  constructor(textures) {
    this.textures = textures;
    this.group = new THREE.Group();
    this.group.name = 'TerrainGroup';
    // Array mantido em-place para raycast do PlayerController
    this.chunks = [];
    this.chunkMap = new Map();
    this.material = null;
    this.horizonMesh = null;
    this._lastCenterCX = Infinity;
    this._lastCenterCZ = Infinity;
  }

  _chunkKey(cx, cz) {
    return `${cx},${cz}`;
  }

  build(initialPos = { x: 0, z: 24 }) {
    this.material = this._createSplatMaterial();
    this._buildHorizonTerrain();
    // No boot constrói imediatamente apenas os 3x3 chunks ao redor do spawn (240x240m);
    // os chunks externos restantes são preenchidos progressivamente (1 por frame) sem travar a entrada.
    this.updateAround(initialPos, true, null, BOOT_IMMEDIATE_RADIUS);
    this._pendingComplete = false;
    return this.group;
  }

  // Malha macro leve (64x64) cobrindo 2400x2400m para silhueta de montanhas e horizontes distantes
  _buildHorizonTerrain() {
    const segs = 64;
    const geom = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segs, segs);
    geom.rotateX(-Math.PI / 2);

    const pos = geom.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const col = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i);
      const wz = pos.getZ(i);
      const y = getTerrainHeight(wx, wz);
      pos.setY(i, y - 1.35);

      const w = getRegionWeights(wx, wz);
      let r =
        0.24 * w.eldoria +
        0.13 * w.forest +
        0.16 * w.swamp +
        0.30 * w.mountains +
        0.27 * w.wastes +
        0.22 * w.sanctuary;
      let g =
        0.31 * w.eldoria +
        0.23 * w.forest +
        0.21 * w.swamp +
        0.31 * w.mountains +
        0.20 * w.wastes +
        0.16 * w.sanctuary;
      let b =
        0.18 * w.eldoria +
        0.14 * w.forest +
        0.15 * w.swamp +
        0.35 * w.mountains +
        0.15 * w.wastes +
        0.28 * w.sanctuary;

      if (w.mountains > 0.3 && y > 16.0) {
        const s = Math.min(1, (y - 16.0) / 4.5);
        r = r * (1 - s) + 0.78 * s;
        g = g * (1 - s) + 0.82 * s;
        b = b * (1 - s) + 0.88 * s;
      }

      col.setRGB(r, g, b);
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }

    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geom.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.96,
      metalness: 0.02
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.receiveShadow = false;
    mesh.castShadow = false;
    mesh.name = 'HorizonMacroTerrain';
    this.horizonMesh = mesh;
    this.group.add(mesh);
  }

  _createChunk(cx, cz) {
    const startX = cx * CHUNK_SIZE;
    const startZ = cz * CHUNK_SIZE;
    const centerX = startX + CHUNK_SIZE * 0.5;
    const centerZ = startZ + CHUNK_SIZE * 0.5;

    const geom = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, CHUNK_SEGMENTS, CHUNK_SEGMENTS);
    geom.rotateX(-Math.PI / 2);

    const pos = geom.attributes.position;
    // 1. Primeiro calcula apenas as alturas dos vértices (1 chamada getTerrainHeight por vértice)
    for (let i = 0; i < pos.count; i++) {
      const wx = centerX + pos.getX(i);
      const wz = centerZ + pos.getZ(i);
      pos.setY(i, getTerrainHeight(wx, wz));
    }

    // 2. Calcula normais a partir da malha já pronta e deriva slope = 1 - normal.y (elimina 4x getTerrainHeight extras!)
    geom.computeVertexNormals();
    const norm = geom.attributes.normal;
    const splatA = new Float32Array(pos.count * 4);
    const splatB = new Float32Array(pos.count * 4);

    for (let i = 0; i < pos.count; i++) {
      const wx = centerX + pos.getX(i);
      const wz = centerZ + pos.getZ(i);
      const y = pos.getY(i);
      const slope = Math.max(0, 1 - norm.getY(i));

      const s = computeSplatWeights(wx, wz, y, slope);
      const i4 = i * 4;
      splatA[i4] = s[0];
      splatA[i4 + 1] = s[1];
      splatA[i4 + 2] = s[2];
      splatA[i4 + 3] = s[3];

      splatB[i4] = s[4];
      splatB[i4 + 1] = s[5];
      splatB[i4 + 2] = s[6];
      splatB[i4 + 3] = s[7];
    }

    geom.setAttribute('aSplatA', new THREE.BufferAttribute(splatA, 4));
    geom.setAttribute('aSplatB', new THREE.BufferAttribute(splatB, 4));
    geom.computeBoundingSphere();

    const mesh = new THREE.Mesh(geom, this.material);
    mesh.position.set(centerX, 0, centerZ);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.userData = {
      isTerrain: true,
      cx,
      cz,
      chunkCenterX: centerX,
      chunkCenterZ: centerZ
    };

    const key = this._chunkKey(cx, cz);
    const entry = { mesh, centerX, centerZ, cx, cz };
    this.chunkMap.set(key, entry);
    this.chunks.push(entry);
    this.group.add(mesh);
    return entry;
  }

  _disposeChunk(key, entry) {
    this.group.remove(entry.mesh);
    entry.mesh.geometry.dispose();
    this.chunkMap.delete(key);
    const idx = this.chunks.indexOf(entry);
    if (idx !== -1) this.chunks.splice(idx, 1);
  }

  /**
   * Atualiza vértices, normais e canais de splat em tempo real nos chunks carregados
   * que cruzam [minX..maxX, minZ..maxZ] — usado pelas ferramentas de escultura e pintura.
   */
  refreshRegion(minX, maxX, minZ, maxZ) {
    const pad = 4.0;
    const qMinX = minX - pad;
    const qMaxX = maxX + pad;
    const qMinZ = minZ - pad;
    const qMaxZ = maxZ + pad;

    for (let c = 0; c < this.chunks.length; c++) {
      const entry = this.chunks[c];
      const startX = entry.cx * CHUNK_SIZE;
      const startZ = entry.cz * CHUNK_SIZE;
      const endX = startX + CHUNK_SIZE;
      const endZ = startZ + CHUNK_SIZE;
      if (endX < qMinX || startX > qMaxX || endZ < qMinZ || startZ > qMaxZ) continue;
      this._updateChunkGeometryInPlace(entry);
    }
  }

  refreshAllLoaded() {
    for (let c = 0; c < this.chunks.length; c++) {
      this._updateChunkGeometryInPlace(this.chunks[c]);
    }
  }

  _updateChunkGeometryInPlace(entry) {
    const geom = entry.mesh.geometry;
    const pos = geom.attributes.position;
    const centerX = entry.centerX;
    const centerZ = entry.centerZ;

    for (let i = 0; i < pos.count; i++) {
      const wx = centerX + pos.getX(i);
      const wz = centerZ + pos.getZ(i);
      pos.setY(i, getTerrainHeight(wx, wz));
    }
    pos.needsUpdate = true;

    geom.computeVertexNormals();
    const norm = geom.attributes.normal;
    const splatA = geom.attributes.aSplatA.array;
    const splatB = geom.attributes.aSplatB.array;

    for (let i = 0; i < pos.count; i++) {
      const wx = centerX + pos.getX(i);
      const wz = centerZ + pos.getZ(i);
      const y = pos.getY(i);
      const slope = Math.max(0, 1 - norm.getY(i));
      const s = computeSplatWeights(wx, wz, y, slope);
      const i4 = i * 4;
      splatA[i4] = s[0];
      splatA[i4 + 1] = s[1];
      splatA[i4 + 2] = s[2];
      splatA[i4 + 3] = s[3];
      splatB[i4] = s[4];
      splatB[i4 + 1] = s[5];
      splatB[i4 + 2] = s[6];
      splatB[i4 + 3] = s[7];
    }

    geom.attributes.aSplatA.needsUpdate = true;
    geom.attributes.aSplatB.needsUpdate = true;
    geom.computeBoundingSphere();
    geom.computeBoundingBox();
  }

  // Atualiza chunks sob demanda ao redor do jogador (1 chunk/frame em exploração, priorizando direção de movimento)
  updateAround(playerPos, immediate = false, moveDir = null, radiusOverride = null) {
    const centerCX = Math.floor(playerPos.x / CHUNK_SIZE);
    const centerCZ = Math.floor(playerPos.z / CHUNK_SIZE);
    const activeRad = radiusOverride !== null ? radiusOverride : ACTIVE_RADIUS;

    if (!immediate && centerCX === this._lastCenterCX && centerCZ === this._lastCenterCZ) {
      if (this._pendingComplete) return false;
    } else if (radiusOverride === null) {
      this._lastCenterCX = centerCX;
      this._lastCenterCZ = centerCZ;
      this._pendingComplete = false;
    }

    // 1. Coleta chunks faltantes no raio ativo, priorizando distância e direção de deslocamento
    const dirX = moveDir ? moveDir.x : 0;
    const dirZ = moveDir ? moveDir.z : 0;
    const hasDir = dirX * dirX + dirZ * dirZ > 0.01;

    const needed = [];
    for (let dz = -activeRad; dz <= activeRad; dz++) {
      const cz = centerCZ + dz;
      if (cz < MIN_CHUNK_IDX || cz > MAX_CHUNK_IDX) continue;
      for (let dx = -activeRad; dx <= activeRad; dx++) {
        const cx = centerCX + dx;
        if (cx < MIN_CHUNK_IDX || cx > MAX_CHUNK_IDX) continue;
        const key = this._chunkKey(cx, cz);
        if (!this.chunkMap.has(key)) {
          let score = dx * dx + dz * dz;
          if (hasDir) {
            // Prioriza chunks à frente da direção de movimento do jogador
            const dot = dx * dirX + dz * dirZ;
            score -= dot * 0.85;
          }
          needed.push({ cx, cz, score });
        }
      }
    }

    let didWork = false;
    if (needed.length === 0) {
      if (radiusOverride === null) this._pendingComplete = true;
    } else {
      needed.sort((a, b) => a.score - b.score);
      // Em exploração, gera no máximo 1 chunk por frame para eliminar travamentos
      const budget = immediate ? needed.length : 1;
      const count = Math.min(budget, needed.length);
      for (let i = 0; i < count; i++) {
        this._createChunk(needed[i].cx, needed[i].cz);
      }
      didWork = count > 0;
      if (radiusOverride === null && count === needed.length) {
        this._pendingComplete = true;
      }
    }

    // 2. Descarrega chunks distantes além de UNLOAD_RADIUS (com histerese para evitar recriação repetida)
    for (const [key, entry] of this.chunkMap.entries()) {
      const dx = Math.abs(entry.cx - centerCX);
      const dz = Math.abs(entry.cz - centerCZ);
      if (dx > UNLOAD_RADIUS || dz > UNLOAD_RADIUS) {
        this._disposeChunk(key, entry);
      }
    }

    return didWork;
  }

  _createSplatMaterial() {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.03
    });

    const t = this.textures;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uGrass = { value: t.grass };
      shader.uniforms.uDirt = { value: t.dirt };
      shader.uniforms.uStone = { value: t.rock };
      shader.uniforms.uCobble = { value: t.cobble };
      shader.uniforms.uMud = { value: t.mud };
      shader.uniforms.uMoss = { value: t.moss };
      shader.uniforms.uAsh = { value: t.ash };
      shader.uniforms.uTileScale = { value: 0.16 };

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          attribute vec4 aSplatA;
          attribute vec4 aSplatB;
          varying vec3 vWorldPos;
          varying vec4 vSplatA;
          varying vec4 vSplatB;`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
          vec4 wpTerrain = modelMatrix * vec4(transformed, 1.0);
          vWorldPos = wpTerrain.xyz;
          vSplatA = aSplatA;
          vSplatB = aSplatB;`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform sampler2D uGrass;
          uniform sampler2D uDirt;
          uniform sampler2D uStone;
          uniform sampler2D uCobble;
          uniform sampler2D uMud;
          uniform sampler2D uMoss;
          uniform sampler2D uAsh;
          uniform float uTileScale;
          varying vec3 vWorldPos;
          varying vec4 vSplatA;
          varying vec4 vSplatB;`
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          vec2 tileUv = vWorldPos.xz * uTileScale;
          vec2 tileUvMacro = vWorldPos.xz * (uTileScale * 0.27);

          vec4 sA = vSplatA;
          vec4 sB = vSplatB;
          float totalW = sA.r + sA.g + sA.b + sA.a + sB.r + sB.g + sB.b + sB.a + 0.0001;
          sA /= totalW;
          sB /= totalW;

          vec3 cGrass = texture2D(uGrass, tileUv).rgb;
          vec3 cDirt = texture2D(uDirt, tileUv).rgb;
          vec3 cStone = texture2D(uStone, tileUv * 0.85).rgb;
          vec3 cCobble = texture2D(uCobble, tileUv * 1.45).rgb;
          vec3 cMud = texture2D(uMud, tileUv * 0.9).rgb;
          vec3 cMoss = texture2D(uMoss, tileUv).rgb;
          vec3 cAsh = texture2D(uAsh, tileUv * 0.9).rgb;
          vec3 cSnow = mix(vec3(0.76, 0.81, 0.88), vec3(0.92, 0.95, 0.98), texture2D(uStone, tileUv * 0.4).r);

          vec3 blended =
            cGrass * sA.r +
            cDirt * sA.g +
            cStone * sA.b +
            cCobble * sA.a +
            cMud * sB.r +
            cMoss * sB.g +
            cAsh * sB.b +
            cSnow * sB.a;

          // Variação macro sutil para eliminar repetição de tiling
          float macroVar = 0.86 + 0.24 * texture2D(uMoss, tileUvMacro).g;
          blended *= macroVar;

          diffuseColor.rgb *= blended;`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          roughnessFactor = mix(0.92, 0.42, clamp(vSplatB.r * 1.15 + vSplatB.a * 0.45, 0.0, 0.85));`
        );
    };

    return mat;
  }
}
