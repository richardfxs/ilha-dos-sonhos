// Grade de navegação 2D em chunks sob demanda (60×60m) com A* e colisão deslizante
// Suporta o mundo aberto de 2400×2400m com baixo uso de memória e boot instantâneo.

import { WORLD_SIZE, WORLD_HALF, WATER_LEVEL } from '../regions/RegionConfig.js';
import { getTerrainHeight, getTerrainSlope } from '../world/TerrainHeight.js';
import { getBridgeDeckHeight, getRoadFactor } from '../world/RoadNetwork.js';

const NAV_CHUNK = 60; // 60×60 células por nav-chunk (~18 KB cada)
const MAX_CACHED_NAV_CHUNKS = 140;

class MinHeap {
  constructor() {
    this.data = [];
  }
  get size() {
    return this.data.length;
  }
  push(item) {
    this.data.push(item);
    let i = this.data.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.data[p].f <= this.data[i].f) break;
      const tmp = this.data[p];
      this.data[p] = this.data[i];
      this.data[i] = tmp;
      i = p;
    }
  }
  pop() {
    const top = this.data[0];
    const last = this.data.pop();
    if (this.data.length > 0) {
      this.data[0] = last;
      let i = 0;
      const n = this.data.length;
      while (true) {
        let smallest = i;
        const l = i * 2 + 1;
        const r = i * 2 + 2;
        if (l < n && this.data[l].f < this.data[smallest].f) smallest = l;
        if (r < n && this.data[r].f < this.data[smallest].f) smallest = r;
        if (smallest === i) break;
        const tmp = this.data[i];
        this.data[i] = this.data[smallest];
        this.data[smallest] = tmp;
        i = smallest;
      }
    }
    return top;
  }
}

export class NavGrid {
  constructor(cellSize = 1.0) {
    this.cellSize = cellSize;
    this.cols = Math.floor(WORLD_SIZE / cellSize);
    this.rows = Math.floor(WORLD_SIZE / cellSize);

    // Chunks de navegação sob demanda: Map<chunkKey, { walkable: Uint8Array, cost: Float32Array, lastUsed: number }>
    this.chunks = new Map();
    this._accessTick = 0;

    // Lista de obstáculos para colisão contínua + indexação por nav-chunk
    this.obstacles = [];
    this.chunkObstacles = new Map();
    this.spatialHash = new Map();
    this.hashCellSize = 8;
  }

  worldToGrid(x, z) {
    const gx = Math.floor((x + WORLD_HALF) / this.cellSize);
    const gz = Math.floor((z + WORLD_HALF) / this.cellSize);
    return {
      gx: Math.max(0, Math.min(this.cols - 1, gx)),
      gz: Math.max(0, Math.min(this.rows - 1, gz))
    };
  }

  gridToWorld(gx, gz) {
    return {
      x: (gx + 0.5) * this.cellSize - WORLD_HALF,
      z: (gz + 0.5) * this.cellSize - WORLD_HALF
    };
  }

  _navChunkKey(ncx, ncz) {
    return `${ncx},${ncz}`;
  }

  _hashKey(hx, hz) {
    return (hx + 10000) * 20000 + (hz + 10000);
  }

  _registerObstacleInHash(obs) {
    const minHX = Math.floor((obs.x - obs.boundR) / this.hashCellSize);
    const maxHX = Math.floor((obs.x + obs.boundR) / this.hashCellSize);
    const minHZ = Math.floor((obs.z - obs.boundR) / this.hashCellSize);
    const maxHZ = Math.floor((obs.z + obs.boundR) / this.hashCellSize);
    for (let hx = minHX; hx <= maxHX; hx++) {
      for (let hz = minHZ; hz <= maxHZ; hz++) {
        const k = this._hashKey(hx, hz);
        let bucket = this.spatialHash.get(k);
        if (!bucket) {
          bucket = [];
          this.spatialHash.set(k, bucket);
        }
        bucket.push(obs);
      }
    }

    // Também indexa nos nav-chunks afetados e invalida chunks já cacheados
    const pad = obs.boundR + 1.0;
    const minG = this.worldToGrid(obs.x - pad, obs.z - pad);
    const maxG = this.worldToGrid(obs.x + pad, obs.z + pad);
    const minNCX = Math.floor(minG.gx / NAV_CHUNK);
    const maxNCX = Math.floor(maxG.gx / NAV_CHUNK);
    const minNCZ = Math.floor(minG.gz / NAV_CHUNK);
    const maxNCZ = Math.floor(maxG.gz / NAV_CHUNK);

    for (let ncz = minNCZ; ncz <= maxNCZ; ncz++) {
      for (let ncx = minNCX; ncx <= maxNCX; ncx++) {
        const ck = this._navChunkKey(ncx, ncz);
        let list = this.chunkObstacles.get(ck);
        if (!list) {
          list = [];
          this.chunkObstacles.set(ck, list);
        }
        list.push(obs);
        // Se o chunk já foi assado, invalida para incluir o novo obstáculo
        if (this.chunks.has(ck)) {
          this.chunks.delete(ck);
        }
      }
    }
  }

  addBoxObstacle(x, z, halfW, halfD, rotationY = 0, tag = '') {
    const boundR = Math.hypot(halfW, halfD) + 0.5;
    const obs = {
      type: 'box',
      x,
      z,
      halfW,
      halfD,
      cos: Math.cos(-rotationY),
      sin: Math.sin(-rotationY),
      boundR,
      tag
    };
    this.obstacles.push(obs);
    this._registerObstacleInHash(obs);
  }

  addCircleObstacle(x, z, radius, tag = '') {
    const obs = {
      type: 'circle',
      x,
      z,
      radius,
      boundR: radius + 0.4,
      tag
    };
    this.obstacles.push(obs);
    this._registerObstacleInHash(obs);
  }

  removeObstaclesByTag(tag) {
    if (!tag) return 0;
    const removed = [];
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      if (this.obstacles[i].tag === tag) {
        removed.push(this.obstacles[i]);
        this.obstacles.splice(i, 1);
      }
    }
    if (removed.length === 0) return 0;

    for (const obs of removed) {
      const minHX = Math.floor((obs.x - obs.boundR) / this.hashCellSize);
      const maxHX = Math.floor((obs.x + obs.boundR) / this.hashCellSize);
      const minHZ = Math.floor((obs.z - obs.boundR) / this.hashCellSize);
      const maxHZ = Math.floor((obs.z + obs.boundR) / this.hashCellSize);
      for (let hx = minHX; hx <= maxHX; hx++) {
        for (let hz = minHZ; hz <= maxHZ; hz++) {
          const k = this._hashKey(hx, hz);
          const bucket = this.spatialHash.get(k);
          if (!bucket) continue;
          const idx = bucket.indexOf(obs);
          if (idx !== -1) bucket.splice(idx, 1);
          if (bucket.length === 0) this.spatialHash.delete(k);
        }
      }

      const pad = obs.boundR + 1.0;
      const minG = this.worldToGrid(obs.x - pad, obs.z - pad);
      const maxG = this.worldToGrid(obs.x + pad, obs.z + pad);
      const minNCX = Math.floor(minG.gx / NAV_CHUNK);
      const maxNCX = Math.floor(maxG.gx / NAV_CHUNK);
      const minNCZ = Math.floor(minG.gz / NAV_CHUNK);
      const maxNCZ = Math.floor(maxG.gz / NAV_CHUNK);

      for (let ncz = minNCZ; ncz <= maxNCZ; ncz++) {
        for (let ncx = minNCX; ncx <= maxNCX; ncx++) {
          const ck = this._navChunkKey(ncx, ncz);
          const list = this.chunkObstacles.get(ck);
          if (list) {
            const idx = list.indexOf(obs);
            if (idx !== -1) list.splice(idx, 1);
            if (list.length === 0) this.chunkObstacles.delete(ck);
          }
          this.chunks.delete(ck);
        }
      }
    }
    return removed.length;
  }

  invalidateRegion(minX, maxX, minZ, maxZ) {
    const pad = 2.5;
    const minG = this.worldToGrid(minX - pad, minZ - pad);
    const maxG = this.worldToGrid(maxX + pad, maxZ + pad);
    const minNCX = Math.floor(minG.gx / NAV_CHUNK);
    const maxNCX = Math.floor(maxG.gx / NAV_CHUNK);
    const minNCZ = Math.floor(minG.gz / NAV_CHUNK);
    const maxNCZ = Math.floor(maxG.gz / NAV_CHUNK);
    for (let ncz = minNCZ; ncz <= maxNCZ; ncz++) {
      for (let ncx = minNCX; ncx <= maxNCX; ncx++) {
        this.chunks.delete(this._navChunkKey(ncx, ncz));
      }
    }
  }

  invalidateAll() {
    this.chunks.clear();
  }

  addWalkableBridge(x, z, length, width, rotationY) {
    // Pontes são tratadas diretamente por getBridgeDeckHeight() durante o bake de cada nav-chunk
    const pad = Math.hypot(length * 0.5, width * 0.5) + 2;
    const minG = this.worldToGrid(x - pad, z - pad);
    const maxG = this.worldToGrid(x + pad, z + pad);
    const minNCX = Math.floor(minG.gx / NAV_CHUNK);
    const maxNCX = Math.floor(maxG.gx / NAV_CHUNK);
    const minNCZ = Math.floor(minG.gz / NAV_CHUNK);
    const maxNCZ = Math.floor(maxG.gz / NAV_CHUNK);
    for (let ncz = minNCZ; ncz <= maxNCZ; ncz++) {
      for (let ncx = minNCX; ncx <= maxNCX; ncx++) {
        this.chunks.delete(this._navChunkKey(ncx, ncz));
      }
    }
  }

  _bakeChunk(ncx, ncz) {
    const ck = this._navChunkKey(ncx, ncz);
    const walkable = new Uint8Array(NAV_CHUNK * NAV_CHUNK);
    const cost = new Float32Array(NAV_CHUNK * NAV_CHUNK);

    const startGX = ncx * NAV_CHUNK;
    const startGZ = ncz * NAV_CHUNK;

    // Pré-amostra alturas (NAV_CHUNK+2)^2 uma única vez e deriva inclinação por diferenças finitas
    // (3.844 chamadas getTerrainHeight vs 18.000 — ~4,7x mais rápido por nav-chunk)
    const stride = NAV_CHUNK + 2;
    const heights = new Float32Array(stride * stride);
    for (let hz = 0; hz < stride; hz++) {
      const gz = startGZ + hz - 1;
      const wz = (gz + 0.5) * this.cellSize - WORLD_HALF;
      const rowOff = hz * stride;
      for (let hx = 0; hx < stride; hx++) {
        const gx = startGX + hx - 1;
        const wx = (gx + 0.5) * this.cellSize - WORLD_HALF;
        heights[rowOff + hx] = getTerrainHeight(wx, wz);
      }
    }
    const twoEps = 2.0 * this.cellSize;

    for (let lz = 0; lz < NAV_CHUNK; lz++) {
      const gz = startGZ + lz;
      if (gz < 0 || gz >= this.rows) continue;
      const hRow = (lz + 1) * stride;
      for (let lx = 0; lx < NAV_CHUNK; lx++) {
        const gx = startGX + lx;
        if (gx < 0 || gx >= this.cols) continue;
        const idx = lz * NAV_CHUNK + lx;
        const { x, z } = this.gridToWorld(gx, gz);

        // Limite externo da ilha
        if (Math.abs(x) > WORLD_HALF - 18 || Math.abs(z) > WORLD_HALF - 18) {
          walkable[idx] = 0;
          cost[idx] = 99;
          continue;
        }

        const bridgeY = getBridgeDeckHeight(x, z);
        if (bridgeY !== null) {
          walkable[idx] = 1;
          cost[idx] = 0.85;
          continue;
        }

        const hIdx = hRow + lx + 1;
        const h = heights[hIdx];
        if (h < WATER_LEVEL - 0.12) {
          walkable[idx] = 0;
          cost[idx] = 99;
          continue;
        }

        const nx = heights[hIdx - 1] - heights[hIdx + 1];
        const nz = heights[hIdx - stride] - heights[hIdx + stride];
        const invLen = 1 / Math.hypot(nx, twoEps, nz);
        const slope = 1 - twoEps * invLen;

        if (slope > 0.34) {
          walkable[idx] = 0;
          cost[idx] = 99;
          continue;
        }

        walkable[idx] = 1;
        const rf = getRoadFactor(x, z);
        let c = 1.0 + slope * 1.4;
        if (rf.road > 0.35) c = 0.72;
        if (h < WATER_LEVEL + 0.25) c += 0.65;
        cost[idx] = c;
      }
    }

    // Aplica obstáculos registrados neste nav-chunk
    const obsList = this.chunkObstacles.get(ck);
    if (obsList) {
      const margin = 0.42;
      for (let i = 0; i < obsList.length; i++) {
        const obs = obsList[i];
        const minG = this.worldToGrid(obs.x - obs.boundR - margin, obs.z - obs.boundR - margin);
        const maxG = this.worldToGrid(obs.x + obs.boundR + margin, obs.z + obs.boundR + margin);
        const gx0 = Math.max(startGX, minG.gx);
        const gx1 = Math.min(startGX + NAV_CHUNK - 1, maxG.gx);
        const gz0 = Math.max(startGZ, minG.gz);
        const gz1 = Math.min(startGZ + NAV_CHUNK - 1, maxG.gz);

        for (let gz = gz0; gz <= gz1; gz++) {
          for (let gx = gx0; gx <= gx1; gx++) {
            const { x, z } = this.gridToWorld(gx, gz);
            if (this._pointInsideObstacle(x, z, obs, margin)) {
              const idx = (gz - startGZ) * NAV_CHUNK + (gx - startGX);
              walkable[idx] = 0;
              cost[idx] = 99;
            }
          }
        }
      }
    }

    const chunk = { walkable, cost, lastUsed: ++this._accessTick };
    this.chunks.set(ck, chunk);

    // Evicta chunks mais antigos se passar do limite de cache
    if (this.chunks.size > MAX_CACHED_NAV_CHUNKS) {
      let oldestKey = null;
      let oldestTick = Infinity;
      for (const [k, c] of this.chunks.entries()) {
        if (c.lastUsed < oldestTick) {
          oldestTick = c.lastUsed;
          oldestKey = k;
        }
      }
      if (oldestKey) this.chunks.delete(oldestKey);
    }

    return chunk;
  }

  _getChunkForCell(gx, gz) {
    const ncx = Math.floor(gx / NAV_CHUNK);
    const ncz = Math.floor(gz / NAV_CHUNK);
    const ck = this._navChunkKey(ncx, ncz);
    let chunk = this.chunks.get(ck);
    if (!chunk) {
      chunk = this._bakeChunk(ncx, ncz);
    } else {
      chunk.lastUsed = ++this._accessTick;
    }
    return { chunk, lx: gx - ncx * NAV_CHUNK, lz: gz - ncz * NAV_CHUNK };
  }

  // Pré-assa no máximo 1 nav-chunk próximo (priorizando a direção de movimento) por frame
  // para que o jogador nunca encontre uma borda de chunk sem navegação pronta.
  prewarmAround(playerPos, moveDir = null) {
    const cell = this.worldToGrid(playerPos.x, playerPos.z);
    const baseNCX = Math.floor(cell.gx / NAV_CHUNK);
    const baseNCZ = Math.floor(cell.gz / NAV_CHUNK);

    const dirX = moveDir ? moveDir.x : 0;
    const dirZ = moveDir ? moveDir.z : 0;
    const hasDir = dirX * dirX + dirZ * dirZ > 0.01;

    let best = null;
    let bestScore = Infinity;

    for (let dz = -1; dz <= 1; dz++) {
      const ncz = baseNCZ + dz;
      if (ncz < 0 || ncz * NAV_CHUNK >= this.rows) continue;
      for (let dx = -1; dx <= 1; dx++) {
        const ncx = baseNCX + dx;
        if (ncx < 0 || ncx * NAV_CHUNK >= this.cols) continue;
        const ck = this._navChunkKey(ncx, ncz);
        if (this.chunks.has(ck)) continue;
        let score = dx * dx + dz * dz;
        if (hasDir) score -= (dx * dirX + dz * dirZ) * 0.9;
        if (score < bestScore) {
          bestScore = score;
          best = { ncx, ncz };
        }
      }
    }

    if (best) {
      this._bakeChunk(best.ncx, best.ncz);
      return true;
    }
    return false;
  }

  // Pré-assa apenas o entorno imediato de Eldoria (3×3 chunks = 180×180m) no boot; o restante carrega sob demanda
  bake() {
    const center = this.worldToGrid(0, 15);
    const baseNCX = Math.floor(center.gx / NAV_CHUNK);
    const baseNCZ = Math.floor(center.gz / NAV_CHUNK);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const ncx = baseNCX + dx;
        const ncz = baseNCZ + dz;
        if (ncx < 0 || ncz < 0 || ncx * NAV_CHUNK >= this.cols || ncz * NAV_CHUNK >= this.rows) continue;
        this._bakeChunk(ncx, ncz);
      }
    }
  }

  _pointInsideObstacle(x, z, obs, pad = 0) {
    const dx = x - obs.x;
    const dz = z - obs.z;
    if (obs.type === 'circle') {
      const r = obs.radius + pad;
      return dx * dx + dz * dz < r * r;
    }
    const lx = dx * obs.cos - dz * obs.sin;
    const lz = dx * obs.sin + dz * obs.cos;
    return Math.abs(lx) < obs.halfW + pad && Math.abs(lz) < obs.halfD + pad;
  }

  isWalkableCell(gx, gz) {
    if (gx < 0 || gz < 0 || gx >= this.cols || gz >= this.rows) return false;
    const { chunk, lx, lz } = this._getChunkForCell(gx, gz);
    return chunk.walkable[lz * NAV_CHUNK + lx] === 1;
  }

  _getCellCost(gx, gz) {
    const { chunk, lx, lz } = this._getChunkForCell(gx, gz);
    return chunk.cost[lz * NAV_CHUNK + lx];
  }

  isWalkableWorld(x, z) {
    const { gx, gz } = this.worldToGrid(x, z);
    return this.isWalkableCell(gx, gz);
  }

  findNearestWalkableCell(startGX, startGZ, maxRadius = 14) {
    if (this.isWalkableCell(startGX, startGZ)) {
      return { gx: startGX, gz: startGZ };
    }
    for (let r = 1; r <= maxRadius; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
          const gx = startGX + dx;
          const gz = startGZ + dz;
          if (this.isWalkableCell(gx, gz)) {
            return { gx, gz };
          }
        }
      }
    }
    return null;
  }

  // Colisão suave deslizante com obstáculos + checagem de água/encosta
  resolveCollision(nextX, nextZ, radius = 0.45, prevX = nextX, prevZ = nextZ) {
    let x = Math.max(-WORLD_HALF + 20, Math.min(WORLD_HALF - 20, nextX));
    let z = Math.max(-WORLD_HALF + 20, Math.min(WORLD_HALF - 20, nextZ));
    let collided = x !== nextX || z !== nextZ;

    const minHX = Math.floor((x - 5) / this.hashCellSize);
    const maxHX = Math.floor((x + 5) / this.hashCellSize);
    const minHZ = Math.floor((z - 5) / this.hashCellSize);
    const maxHZ = Math.floor((z + 5) / this.hashCellSize);

    const tested = new Set();

    for (let iter = 0; iter < 2; iter++) {
      for (let hx = minHX; hx <= maxHX; hx++) {
        for (let hz = minHZ; hz <= maxHZ; hz++) {
          const bucket = this.spatialHash.get(this._hashKey(hx, hz));
          if (!bucket) continue;
          for (const obs of bucket) {
            if (tested.has(obs) && iter === 0) continue;
            tested.add(obs);

            if (obs.type === 'circle') {
              const dx = x - obs.x;
              const dz = z - obs.z;
              const distSq = dx * dx + dz * dz;
              const minR = obs.radius + radius;
              if (distSq < minR * minR) {
                const dist = Math.sqrt(distSq) || 0.001;
                const push = minR - dist + 0.01;
                x += (dx / dist) * push;
                z += (dz / dist) * push;
                collided = true;
              }
            } else {
              const dx = x - obs.x;
              const dz = z - obs.z;
              const lx = dx * obs.cos - dz * obs.sin;
              const lz = dx * obs.sin + dz * obs.cos;
              const hw = obs.halfW + radius;
              const hd = obs.halfD + radius;
              if (Math.abs(lx) < hw && Math.abs(lz) < hd) {
                const penX = hw - Math.abs(lx);
                const penZ = hd - Math.abs(lz);
                let pushLX = 0;
                let pushLZ = 0;
                if (penX < penZ) {
                  pushLX = (lx >= 0 ? 1 : -1) * (penX + 0.01);
                } else {
                  pushLZ = (lz >= 0 ? 1 : -1) * (penZ + 0.01);
                }
                const invCos = obs.cos;
                const invSin = -obs.sin;
                x += pushLX * invCos - pushLZ * invSin;
                z += pushLX * invSin + pushLZ * invCos;
                collided = true;
              }
            }
          }
        }
      }
    }

    // Impede entrar em água profunda ou precipício sem ponte
    const bridgeY = getBridgeDeckHeight(x, z);
    if (bridgeY === null) {
      const h = getTerrainHeight(x, z);
      const slope = getTerrainSlope(x, z);
      if (h < WATER_LEVEL - 0.14 || slope > 0.38) {
        collided = true;
        const tryX = this.isWalkableWorld(x, prevZ);
        const tryZ = this.isWalkableWorld(prevX, z);
        if (tryX) return { x, z: prevZ, collided };
        if (tryZ) return { x: prevX, z, collided };
        return { x: prevX, z: prevZ, collided };
      }
    }

    return { x, z, collided };
  }

  // A* 8-direcional com Map por busca (escalável para 2400x2400m) + suavização
  findPath(startX, startZ, targetX, targetZ, maxExpansions = 10000) {
    let s = this.worldToGrid(startX, startZ);
    let t = this.worldToGrid(targetX, targetZ);

    if (!this.isWalkableCell(t.gx, t.gz)) {
      const safeT = this.findNearestWalkableCell(t.gx, t.gz, 12);
      if (safeT) t = safeT;
    }
    const safeTarget = this.gridToWorld(t.gx, t.gz);

    if (!this.isWalkableCell(s.gx, s.gz)) {
      const safeS = this.findNearestWalkableCell(s.gx, s.gz, 6);
      if (safeS) s = safeS;
    }

    if (s.gx === t.gx && s.gz === t.gz) {
      return [{ x: safeTarget.x, z: safeTarget.z }];
    }

    const cols = this.cols;
    const startIdx = s.gz * cols + s.gx;
    const targetIdx = t.gz * cols + t.gx;

    const gScore = new Map();
    const cameFrom = new Map();
    const closed = new Set();

    const open = new MinHeap();
    gScore.set(startIdx, 0);
    open.push({
      idx: startIdx,
      gx: s.gx,
      gz: s.gz,
      f: Math.hypot(t.gx - s.gx, t.gz - s.gz)
    });

    const dirs = [
      [1, 0, 1.0],
      [-1, 0, 1.0],
      [0, 1, 1.0],
      [0, -1, 1.0],
      [1, 1, 1.4142],
      [-1, 1, 1.4142],
      [1, -1, 1.4142],
      [-1, -1, 1.4142]
    ];

    let expanded = 0;
    let bestIdx = startIdx;
    let bestH = Math.hypot(t.gx - s.gx, t.gz - s.gz);

    while (open.size > 0 && expanded < maxExpansions) {
      const cur = open.pop();
      if (closed.has(cur.idx)) continue;
      closed.add(cur.idx);
      expanded++;

      if (cur.idx === targetIdx) {
        bestIdx = targetIdx;
        break;
      }

      const hCur = Math.hypot(t.gx - cur.gx, t.gz - cur.gz);
      if (hCur < bestH) {
        bestH = hCur;
        bestIdx = cur.idx;
      }

      const curG = gScore.get(cur.idx);

      for (let d = 0; d < 8; d++) {
        const nx = cur.gx + dirs[d][0];
        const nz = cur.gz + dirs[d][1];
        if (!this.isWalkableCell(nx, nz)) continue;

        // Evita cortar quinas diagonais em obstáculos
        if (d >= 4) {
          if (!this.isWalkableCell(cur.gx + dirs[d][0], cur.gz) || !this.isWalkableCell(cur.gx, cur.gz + dirs[d][1])) {
            continue;
          }
        }

        const nIdx = nz * cols + nx;
        if (closed.has(nIdx)) continue;

        const stepCost = dirs[d][2] * this._getCellCost(nx, nz);
        const tentativeG = curG + stepCost;
        const prevG = gScore.get(nIdx);

        if (prevG === undefined || tentativeG < prevG) {
          gScore.set(nIdx, tentativeG);
          cameFrom.set(nIdx, cur.idx);
          const h = Math.hypot(t.gx - nx, t.gz - nz) * 0.95;
          open.push({ idx: nIdx, gx: nx, gz: nz, f: tentativeG + h });
        }
      }
    }

    const raw = [];
    let cur = bestIdx;
    let guard = 0;
    while (cur !== undefined && cur !== startIdx && guard++ < 4000) {
      const gz = Math.floor(cur / cols);
      const gx = cur - gz * cols;
      raw.push(this.gridToWorld(gx, gz));
      cur = cameFrom.get(cur);
    }
    raw.reverse();

    if (raw.length === 0) {
      return [{ x: safeTarget.x, z: safeTarget.z }];
    }

    if (bestIdx === targetIdx) {
      raw[raw.length - 1] = { x: safeTarget.x, z: safeTarget.z };
    }

    return this._smoothPath({ x: startX, z: startZ }, raw);
  }

  _hasLineOfSight(ax, az, bx, bz) {
    const dist = Math.hypot(bx - ax, bz - az);
    const steps = Math.ceil(dist / 0.7);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const x = ax + (bx - ax) * t;
      const z = az + (bz - az) * t;
      if (!this.isWalkableWorld(x, z)) return false;
    }
    return true;
  }

  _smoothPath(start, pts) {
    if (pts.length <= 2) return pts;
    const smoothed = [];
    let anchor = start;
    let i = 0;
    while (i < pts.length) {
      let furthest = i;
      for (let j = Math.min(pts.length - 1, i + 12); j > i; j--) {
        if (this._hasLineOfSight(anchor.x, anchor.z, pts[j].x, pts[j].z)) {
          furthest = j;
          break;
        }
      }
      smoothed.push(pts[furthest]);
      anchor = pts[furthest];
      i = furthest + 1;
    }
    return smoothed;
  }
}
