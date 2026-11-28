/**
 * Camada esparsa de edições de terreno (relevo e pintura de materiais PBR)
 * do Editor de Mundo de Ilha dos Sonhos.
 *
 * - Opera na mesma grade de 2,0m dos vértices dos chunks de TerrainBuilder.
 * - Interpolação bilinear contínua para que TerrainHeight, NavGrid, PlayerController,
 *   NPCSystem e VegetationSystem reflitam fielmente qualquer escultura no runtime.
 * - Custo zero quando vazia (early-return em O(1)).
 */

import { WORLD_HALF } from '../regions/RegionConfig.js';

export const TERRAIN_EDIT_STEP = 2.0; // Alinhado ao CHUNK_SIZE(80) / CHUNK_SEGMENTS(40)
export const TERRAIN_MATERIAL_CHANNELS = [
  { id: 0, key: 'grass', label: 'Grama', color: '#4f6d31' },
  { id: 1, key: 'dirt', label: 'Terra / Estrada', color: '#7a6248' },
  { id: 2, key: 'stone', label: 'Pedra / Rocha', color: '#6b7078' },
  { id: 3, key: 'cobble', label: 'Paralelepípedo', color: '#8a8275' },
  { id: 4, key: 'mud', label: 'Lama / Pântano', color: '#3b3c28' },
  { id: 5, key: 'moss', label: 'Musgo Florestal', color: '#2f522b' },
  { id: 6, key: 'ash', label: 'Cinzas / Devastadas', color: '#4d3b32' },
  { id: 7, key: 'snow', label: 'Neve Alpina', color: '#cfdbe8' }
];

const MIN_DELTA = -16.0;
const MAX_DELTA = 22.0;
const EPS_DELTA = 0.004;
const MIN_GRID = Math.floor(-WORLD_HALF / TERRAIN_EDIT_STEP);
const MAX_GRID = Math.ceil(WORLD_HALF / TERRAIN_EDIT_STEP);

function cellKey(gx, gz) {
  return `${gx},${gz}`;
}

function clampGrid(g) {
  return Math.max(MIN_GRID, Math.min(MAX_GRID, g));
}

function falloffWeight(dist, radius) {
  if (dist >= radius) return 0;
  const t = 1 - dist / radius;
  return t * t * (3 - 2 * t);
}

class TerrainEditLayer {
  constructor() {
    // key ("gx,gz") -> deltaY em metros
    this.heightDeltas = new Map();
    // key ("gx,gz") -> { weights: Float32Array(8), alpha: number (0..1) }
    this.materialPaints = new Map();
    this.version = 0;
  }

  hasHeightEdits() {
    return this.heightDeltas.size > 0;
  }

  hasMaterialEdits() {
    return this.materialPaints.size > 0;
  }

  clear() {
    this.heightDeltas.clear();
    this.materialPaints.clear();
    this.version++;
  }

  getHeightDeltaCell(gx, gz) {
    return this.heightDeltas.get(cellKey(gx, gz)) || 0;
  }

  setHeightDeltaCell(gx, gz, delta) {
    const k = cellKey(gx, gz);
    const clamped = Math.max(MIN_DELTA, Math.min(MAX_DELTA, delta));
    if (Math.abs(clamped) < EPS_DELTA) {
      this.heightDeltas.delete(k);
    } else {
      this.heightDeltas.set(k, clamped);
    }
  }

  /**
   * Amostragem bilinear contínua do delta de relevo em qualquer (x, z).
   */
  sampleHeightDelta(x, z) {
    if (this.heightDeltas.size === 0) return 0;
    const fx = x / TERRAIN_EDIT_STEP;
    const fz = z / TERRAIN_EDIT_STEP;
    const gx0 = Math.floor(fx);
    const gz0 = Math.floor(fz);
    const tx = fx - gx0;
    const tz = fz - gz0;

    const d00 = this.heightDeltas.get(cellKey(gx0, gz0)) || 0;
    const d10 = this.heightDeltas.get(cellKey(gx0 + 1, gz0)) || 0;
    const d01 = this.heightDeltas.get(cellKey(gx0, gz0 + 1)) || 0;
    const d11 = this.heightDeltas.get(cellKey(gx0 + 1, gz0 + 1)) || 0;

    if (d00 === 0 && d10 === 0 && d01 === 0 && d11 === 0) return 0;

    const dx0 = d00 + (d10 - d00) * tx;
    const dx1 = d01 + (d11 - d01) * tx;
    return dx0 + (dx1 - dx0) * tz;
  }

  /**
   * Retorna pintura de material no vértice/ponto (x, z), ou null se não pintado.
   * Para vértices da grade de 2m, faz lookup exato em O(1); fora dela, bilinear.
   */
  sampleMaterialOverride(x, z) {
    if (this.materialPaints.size === 0) return null;
    const fx = x / TERRAIN_EDIT_STEP;
    const fz = z / TERRAIN_EDIT_STEP;
    const rx = Math.round(fx);
    const rz = Math.round(fz);

    if (Math.abs(fx - rx) < 1e-3 && Math.abs(fz - rz) < 1e-3) {
      return this.materialPaints.get(cellKey(rx, rz)) || null;
    }

    const gx0 = Math.floor(fx);
    const gz0 = Math.floor(fz);
    const tx = fx - gx0;
    const tz = fz - gz0;

    const m00 = this.materialPaints.get(cellKey(gx0, gz0));
    const m10 = this.materialPaints.get(cellKey(gx0 + 1, gz0));
    const m01 = this.materialPaints.get(cellKey(gx0, gz0 + 1));
    const m11 = this.materialPaints.get(cellKey(gx0 + 1, gz0 + 1));
    if (!m00 && !m10 && !m01 && !m11) return null;

    const w00 = (1 - tx) * (1 - tz);
    const w10 = tx * (1 - tz);
    const w01 = (1 - tx) * tz;
    const w11 = tx * tz;

    const weights = new Float32Array(8);
    let alpha = 0;
    const accum = (entry, bw) => {
      if (!entry || bw <= 0) return;
      alpha += entry.alpha * bw;
      for (let i = 0; i < 8; i++) {
        weights[i] += entry.weights[i] * entry.alpha * bw;
      }
    };
    accum(m00, w00);
    accum(m10, w10);
    accum(m01, w01);
    accum(m11, w11);

    if (alpha < 0.005) return null;
    let sum = 0;
    for (let i = 0; i < 8; i++) sum += weights[i];
    if (sum > 1e-5) {
      for (let i = 0; i < 8; i++) weights[i] /= sum;
    }
    return { weights, alpha: Math.min(1, alpha) };
  }

  /**
   * Aplica pincel de escultura ('raise' | 'lower' | 'smooth' | 'flatten') e retorna
   * a área mundial afetada { minX, maxX, minZ, maxZ } ou null.
   */
  applySculptBrush({
    mode,
    x,
    z,
    radius = 8,
    strength = 0.5,
    dt = 0.016,
    flattenY = null,
    getBaseHeight,
    recordBefore = null
  }) {
    const r = Math.max(1.5, Math.min(48, radius));
    const gxMin = clampGrid(Math.floor((x - r) / TERRAIN_EDIT_STEP));
    const gxMax = clampGrid(Math.ceil((x + r) / TERRAIN_EDIT_STEP));
    const gzMin = clampGrid(Math.floor((z - r) / TERRAIN_EDIT_STEP));
    const gzMax = clampGrid(Math.ceil((z + r) / TERRAIN_EDIT_STEP));

    const stepDt = Math.min(Math.max(dt, 0.008), 0.08);
    const rate = Math.max(0.05, Math.min(1.0, strength));

    // Para 'smooth', lê alturas atuais antes de gravar para evitar viés direcional
    let smoothTargets = null;
    if (mode === 'smooth') {
      smoothTargets = new Map();
      for (let gz = gzMin; gz <= gzMax; gz++) {
        for (let gx = gxMin; gx <= gxMax; gx++) {
          const wx = gx * TERRAIN_EDIT_STEP;
          const wz = gz * TERRAIN_EDIT_STEP;
          const dist = Math.hypot(wx - x, wz - z);
          if (dist >= r) continue;

          const sampleAt = (cx, cz) => {
            const bx = cx * TERRAIN_EDIT_STEP;
            const bz = cz * TERRAIN_EDIT_STEP;
            return getBaseHeight(bx, bz) + this.getHeightDeltaCell(cx, cz);
          };
          const avg =
            (sampleAt(gx, gz) * 2 +
              sampleAt(gx - 1, gz) +
              sampleAt(gx + 1, gz) +
              sampleAt(gx, gz - 1) +
              sampleAt(gx, gz + 1) +
              sampleAt(gx - 1, gz - 1) * 0.5 +
              sampleAt(gx + 1, gz - 1) * 0.5 +
              sampleAt(gx - 1, gz + 1) * 0.5 +
              sampleAt(gx + 1, gz + 1) * 0.5) /
            8.0;
          smoothTargets.set(cellKey(gx, gz), avg);
        }
      }
    }

    let modified = false;

    for (let gz = gzMin; gz <= gzMax; gz++) {
      for (let gx = gxMin; gx <= gxMax; gx++) {
        const wx = gx * TERRAIN_EDIT_STEP;
        const wz = gz * TERRAIN_EDIT_STEP;
        const dist = Math.hypot(wx - x, wz - z);
        const w = falloffWeight(dist, r);
        if (w <= 0.001) continue;

        const k = cellKey(gx, gz);
        const prevDelta = this.heightDeltas.get(k) || 0;
        if (recordBefore && !recordBefore.has(k)) {
          recordBefore.set(k, prevDelta);
        }

        let nextDelta = prevDelta;

        if (mode === 'raise') {
          nextDelta = prevDelta + w * rate * 5.4 * stepDt;
        } else if (mode === 'lower') {
          nextDelta = prevDelta - w * rate * 5.4 * stepDt;
        } else if (mode === 'smooth') {
          const baseY = getBaseHeight(wx, wz);
          const curY = baseY + prevDelta;
          const targetAvg = smoothTargets.get(k);
          if (targetAvg !== undefined) {
            const blend = Math.min(0.85, w * rate * 6.5 * stepDt);
            const nextY = curY + (targetAvg - curY) * blend;
            nextDelta = nextY - baseY;
          }
        } else if (mode === 'flatten' && flattenY !== null) {
          const baseY = getBaseHeight(wx, wz);
          const curY = baseY + prevDelta;
          const blend = Math.min(0.92, w * rate * 8.0 * stepDt);
          const nextY = curY + (flattenY - curY) * blend;
          nextDelta = nextY - baseY;
        }

        if (Math.abs(nextDelta - prevDelta) > 1e-5) {
          this.setHeightDeltaCell(gx, gz, nextDelta);
          modified = true;
        }
      }
    }

    if (!modified) return null;
    this.version++;
    return {
      minX: (gxMin - 1) * TERRAIN_EDIT_STEP,
      maxX: (gxMax + 1) * TERRAIN_EDIT_STEP,
      minZ: (gzMin - 1) * TERRAIN_EDIT_STEP,
      maxZ: (gzMax + 1) * TERRAIN_EDIT_STEP
    };
  }

  /**
   * Aplica pincel de pintura de material (channel 0..7, ou erase = true para restaurar bioma).
   */
  applyMaterialBrush({
    channel = 0,
    erase = false,
    x,
    z,
    radius = 8,
    strength = 0.65,
    dt = 0.016,
    recordBefore = null
  }) {
    const r = Math.max(1.5, Math.min(48, radius));
    const gxMin = clampGrid(Math.floor((x - r) / TERRAIN_EDIT_STEP));
    const gxMax = clampGrid(Math.ceil((x + r) / TERRAIN_EDIT_STEP));
    const gzMin = clampGrid(Math.floor((z - r) / TERRAIN_EDIT_STEP));
    const gzMax = clampGrid(Math.ceil((z + r) / TERRAIN_EDIT_STEP));

    const stepDt = Math.min(Math.max(dt, 0.008), 0.08);
    const rate = Math.max(0.05, Math.min(1.0, strength));
    const ch = Math.max(0, Math.min(7, channel | 0));
    let modified = false;

    for (let gz = gzMin; gz <= gzMax; gz++) {
      for (let gx = gxMin; gx <= gxMax; gx++) {
        const wx = gx * TERRAIN_EDIT_STEP;
        const wz = gz * TERRAIN_EDIT_STEP;
        const dist = Math.hypot(wx - x, wz - z);
        const w = falloffWeight(dist, r);
        if (w <= 0.001) continue;

        const k = cellKey(gx, gz);
        const existing = this.materialPaints.get(k);

        if (recordBefore && !recordBefore.has(k)) {
          recordBefore.set(
            k,
            existing ? { weights: Array.from(existing.weights), alpha: existing.alpha } : null
          );
        }

        const step = Math.min(1.0, w * rate * 7.5 * stepDt);

        if (erase) {
          if (!existing) continue;
          const nextAlpha = existing.alpha - step;
          if (nextAlpha <= 0.01) {
            this.materialPaints.delete(k);
          } else {
            existing.alpha = nextAlpha;
          }
          modified = true;
        } else {
          let entry = existing;
          if (!entry) {
            entry = { weights: new Float32Array(8), alpha: 0 };
            entry.weights[ch] = 1.0;
            this.materialPaints.set(k, entry);
          }

          // Mistura pesos rumo ao canal escolhido e aumenta opacidade do paint override
          const mixFactor = Math.min(1.0, step * 1.15);
          for (let i = 0; i < 8; i++) {
            const target = i === ch ? 1.0 : 0.0;
            entry.weights[i] = entry.weights[i] + (target - entry.weights[i]) * mixFactor;
          }
          // Normaliza
          let sum = 0;
          for (let i = 0; i < 8; i++) sum += entry.weights[i];
          if (sum > 1e-5) {
            for (let i = 0; i < 8; i++) entry.weights[i] /= sum;
          }
          entry.alpha = Math.min(1.0, entry.alpha + step);
          modified = true;
        }
      }
    }

    if (!modified) return null;
    this.version++;
    return {
      minX: (gxMin - 1) * TERRAIN_EDIT_STEP,
      maxX: (gxMax + 1) * TERRAIN_EDIT_STEP,
      minZ: (gzMin - 1) * TERRAIN_EDIT_STEP,
      maxZ: (gzMax + 1) * TERRAIN_EDIT_STEP
    };
  }

  /**
   * Aplica patch de Undo/Redo para deltas de relevo.
   */
  applyHeightPatch(patchMap) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const [k, delta] of patchMap.entries()) {
      const [gxStr, gzStr] = k.split(',');
      const gx = Number(gxStr);
      const gz = Number(gzStr);
      this.setHeightDeltaCell(gx, gz, delta);
      const wx = gx * TERRAIN_EDIT_STEP;
      const wz = gz * TERRAIN_EDIT_STEP;
      if (wx < minX) minX = wx;
      if (wx > maxX) maxX = wx;
      if (wz < minZ) minZ = wz;
      if (wz > maxZ) maxZ = wz;
    }
    this.version++;
    if (!Number.isFinite(minX)) return null;
    return {
      minX: minX - TERRAIN_EDIT_STEP,
      maxX: maxX + TERRAIN_EDIT_STEP,
      minZ: minZ - TERRAIN_EDIT_STEP,
      maxZ: maxZ + TERRAIN_EDIT_STEP
    };
  }

  /**
   * Aplica patch de Undo/Redo para pintura de materiais.
   */
  applyMaterialPatch(patchMap) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const [k, val] of patchMap.entries()) {
      const [gxStr, gzStr] = k.split(',');
      const gx = Number(gxStr);
      const gz = Number(gzStr);
      if (!val || val.alpha <= 0.01) {
        this.materialPaints.delete(k);
      } else {
        this.materialPaints.set(k, {
          weights: Float32Array.from(val.weights),
          alpha: val.alpha
        });
      }
      const wx = gx * TERRAIN_EDIT_STEP;
      const wz = gz * TERRAIN_EDIT_STEP;
      if (wx < minX) minX = wx;
      if (wx > maxX) maxX = wx;
      if (wz < minZ) minZ = wz;
      if (wz > maxZ) maxZ = wz;
    }
    this.version++;
    if (!Number.isFinite(minX)) return null;
    return {
      minX: minX - TERRAIN_EDIT_STEP,
      maxX: maxX + TERRAIN_EDIT_STEP,
      minZ: minZ - TERRAIN_EDIT_STEP,
      maxZ: maxZ + TERRAIN_EDIT_STEP
    };
  }

  /**
   * Serialização compacta para WorldDataSchema.layers.{terrainEdits, terrainMaterials}.
   */
  exportEdits() {
    const terrainEdits = [];
    for (const [k, delta] of this.heightDeltas.entries()) {
      if (Math.abs(delta) < EPS_DELTA) continue;
      const [gx, gz] = k.split(',').map(Number);
      terrainEdits.push([gx, gz, Number(delta.toFixed(3))]);
    }

    const terrainMaterials = [];
    for (const [k, entry] of this.materialPaints.entries()) {
      if (!entry || entry.alpha <= 0.01) continue;
      const [gx, gz] = k.split(',').map(Number);
      terrainMaterials.push([
        gx,
        gz,
        Number(entry.alpha.toFixed(3)),
        ...Array.from(entry.weights, (v) => Number(v.toFixed(3)))
      ]);
    }

    return { terrainEdits, terrainMaterials };
  }

  importEdits({ terrainEdits = [], terrainMaterials = [] } = {}) {
    this.heightDeltas.clear();
    this.materialPaints.clear();

    if (Array.isArray(terrainEdits)) {
      for (const row of terrainEdits) {
        if (!Array.isArray(row) || row.length < 3) continue;
        const gx = Math.round(Number(row[0]));
        const gz = Math.round(Number(row[1]));
        const delta = Number(row[2]);
        if (Number.isFinite(gx) && Number.isFinite(gz) && Number.isFinite(delta)) {
          this.setHeightDeltaCell(gx, gz, delta);
        }
      }
    }

    if (Array.isArray(terrainMaterials)) {
      for (const row of terrainMaterials) {
        if (!Array.isArray(row) || row.length < 11) continue;
        const gx = Math.round(Number(row[0]));
        const gz = Math.round(Number(row[1]));
        const alpha = Math.max(0, Math.min(1, Number(row[2]) || 0));
        if (!Number.isFinite(gx) || !Number.isFinite(gz) || alpha <= 0.01) continue;
        const weights = new Float32Array(8);
        let sum = 0;
        for (let i = 0; i < 8; i++) {
          const v = Math.max(0, Number(row[3 + i]) || 0);
          weights[i] = v;
          sum += v;
        }
        if (sum > 1e-5) {
          for (let i = 0; i < 8; i++) weights[i] /= sum;
          this.materialPaints.set(cellKey(gx, gz), { weights, alpha });
        }
      }
    }

    this.version++;
  }
}

export const terrainEditLayer = new TerrainEditLayer();

export function sampleTerrainHeightDelta(x, z) {
  return terrainEditLayer.sampleHeightDelta(x, z);
}

export function sampleTerrainMaterialOverride(x, z) {
  return terrainEditLayer.sampleMaterialOverride(x, z);
}
