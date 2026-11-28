import { CHUNK_SIZE } from './TerrainBuilder.js';

/**
 * Gerencia visibilidade progressiva por distância de chunks do terreno,
 * grupos regionais e setores de vegetação para eliminar travamentos por frame.
 */
export class RegionStreamer {
  constructor(terrainChunks, regionAnchors = [], vegetationSectors = []) {
    this.terrainChunks = terrainChunks;
    this.regionAnchors = regionAnchors; // [{ id?, group, x, z, radius }]
    this.vegetationSectors = vegetationSectors; // [{ group, x, z, radius }]
    this.maxDrawDistance = 175;
    this._lastCheckX = Infinity;
    this._lastCheckZ = Infinity;
    this._activationQueue = [];
    this._queuedSet = new Set();
  }

  setDrawDistance(dist) {
    this.maxDrawDistance = dist;
    this._lastCheckX = Infinity;
  }

  _enqueueShow(obj) {
    if (obj.visible || this._queuedSet.has(obj)) return;
    this._queuedSet.add(obj);
    this._activationQueue.push(obj);
  }

  _cancelQueued(obj) {
    if (!this._queuedSet.has(obj)) return;
    this._queuedSet.delete(obj);
    const idx = this._activationQueue.indexOf(obj);
    if (idx !== -1) this._activationQueue.splice(idx, 1);
  }

  _evaluateTargets(playerPos, immediate = false) {
    const chunkLim = this.maxDrawDistance + CHUNK_SIZE * 0.85;
    const chunkLimSq = chunkLim * chunkLim;

    for (let i = 0; i < this.terrainChunks.length; i++) {
      const c = this.terrainChunks[i];
      const dx = c.centerX - playerPos.x;
      const dz = c.centerZ - playerPos.z;
      const show = (dx * dx + dz * dz) <= chunkLimSq;
      if (show) {
        if (immediate) c.mesh.visible = true;
        else this._enqueueShow(c.mesh);
      } else {
        this._cancelQueued(c.mesh);
        c.mesh.visible = false;
      }
    }

    for (let i = 0; i < this.regionAnchors.length; i++) {
      const reg = this.regionAnchors[i];
      const lim = this.maxDrawDistance + reg.radius;
      const dx = reg.x - playerPos.x;
      const dz = reg.z - playerPos.z;
      const show = (dx * dx + dz * dz) <= lim * lim;
      if (show) {
        if (immediate) reg.group.visible = true;
        else this._enqueueShow(reg.group);
      } else {
        this._cancelQueued(reg.group);
        reg.group.visible = false;
      }
    }

    for (let i = 0; i < this.vegetationSectors.length; i++) {
      const sec = this.vegetationSectors[i];
      const lim = this.maxDrawDistance + sec.radius;
      const dx = sec.x - playerPos.x;
      const dz = sec.z - playerPos.z;
      const show = (dx * dx + dz * dz) <= lim * lim;
      if (show) {
        if (immediate) sec.group.visible = true;
        else this._enqueueShow(sec.group);
      } else {
        this._cancelQueued(sec.group);
        sec.group.visible = false;
      }
    }
  }

  updateImmediate(playerPos) {
    this._activationQueue.length = 0;
    this._queuedSet.clear();
    this._lastCheckX = playerPos.x;
    this._lastCheckZ = playerPos.z;
    this._evaluateTargets(playerPos, true);
  }

  update(playerPos) {
    // Ativação escalonada: revela no máximo 2 grupos por frame para evitar picos
    let budget = 2;
    while (budget > 0 && this._activationQueue.length > 0) {
      const obj = this._activationQueue.shift();
      this._queuedSet.delete(obj);
      obj.visible = true;
      budget--;
    }

    const dx = playerPos.x - this._lastCheckX;
    const dz = playerPos.z - this._lastCheckZ;
    if (dx * dx + dz * dz < 36) {
      return;
    }
    this._lastCheckX = playerPos.x;
    this._lastCheckZ = playerPos.z;
    this._evaluateTargets(playerPos, false);
  }

  dispose() {
    const disposeNode = (root) => {
      root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
          else o.material.dispose();
        }
      });
    };
    this.terrainChunks.forEach((c) => disposeNode(c.mesh));
    this.regionAnchors.forEach((r) => disposeNode(r.group));
    this.vegetationSectors.forEach((s) => disposeNode(s.group));
    this._activationQueue.length = 0;
    this._queuedSet.clear();
  }
}
