import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { ASSET_CATALOG } from '../assets/AssetCatalog.js';
import { editorAssetRegistry } from '../editor/EditorAssetCatalog.js';
import { validateWorldData } from '../editor/WorldDataSchema.js';
import { terrainEditLayer } from './TerrainEditLayer.js';

const STREAM_CELL_SIZE = 80;
const STREAM_LOAD_RADIUS = 235;
const STREAM_UNLOAD_RADIUS = 320;

/**
 * Runtime leve e somente-leitura do Mundo Autorado (produção).
 *
 * - Carrega e transmite sob demanda (80×80m) todos os assentamentos, fortalezas,
 *   masmorras, relevo esculpido e pintura PBR construídos para as 6 regiões.
 * - Não importa nem inicializa nenhuma interface, gizmo, câmera, histórico ou
 *   atalho do Editor de Mundo interno.
 */
export class AuthoredWorldRuntime {
  constructor(deps) {
    this.engine = deps.engine;
    this.assets = deps.assets;
    this.terrainBuilder = deps.terrainBuilder;
    this.navGrid = deps.navGrid;

    this.authoredRoot = new THREE.Group();
    this.authoredRoot.name = 'AuthoredWorld_Runtime';
    this.engine.scene.add(this.authoredRoot);

    this.placements = new Map();
    this._cellIndex = new Map();
    this._loadedIds = new Set();
    this._lastStreamFocus = new THREE.Vector3(Infinity, 0, Infinity);

    this._gltfLoader = new GLTFLoader();
    this._rawCache = new Map();
    this._templateCache = new Map();
    this._templatePromises = new Map();
  }

  loadWorld(baseWorldBuilder, focusPos = { x: 0, z: 24 }) {
    if (typeof baseWorldBuilder !== 'function') return;
    const data = validateWorldData(baseWorldBuilder());

    terrainEditLayer.importEdits({
      terrainEdits: data.layers?.terrainEdits || [],
      terrainMaterials: data.layers?.terrainMaterials || []
    });
    this.terrainBuilder?.refreshAllLoaded();
    this.navGrid?.invalidateAll();

    for (const item of data.placements) {
      const cellKey = this._cellCoords(item.position[0], item.position[2]);
      const rec = { data: item, object3D: null, cellKey, loading: false };
      this.placements.set(item.id, rec);
      this._indexCell(item.id, cellKey);
      this._syncCollision(item);
    }

    this.updateStreaming(focusPos, true);
  }

  _cellCoords(x, z) {
    return `${Math.floor(x / STREAM_CELL_SIZE)},${Math.floor(z / STREAM_CELL_SIZE)}`;
  }

  _indexCell(id, cellKey) {
    let set = this._cellIndex.get(cellKey);
    if (!set) {
      set = new Set();
      this._cellIndex.set(cellKey, set);
    }
    set.add(id);
  }

  updateStreaming(focusPos, immediate = false) {
    if (!focusPos || this.placements.size === 0) return;
    const fx = focusPos.x;
    const fz = focusPos.z;
    if (!immediate && Math.hypot(fx - this._lastStreamFocus.x, fz - this._lastStreamFocus.z) < 8) {
      return;
    }

    const loadRSq = STREAM_LOAD_RADIUS * STREAM_LOAD_RADIUS;
    const unloadRSq = STREAM_UNLOAD_RADIUS * STREAM_UNLOAD_RADIUS;
    const cellSpan = Math.ceil(STREAM_LOAD_RADIUS / STREAM_CELL_SIZE);
    const centerCX = Math.floor(fx / STREAM_CELL_SIZE);
    const centerCZ = Math.floor(fz / STREAM_CELL_SIZE);

    let budget = immediate ? 36 : 6;
    for (let dz = -cellSpan; dz <= cellSpan && budget > 0; dz++) {
      for (let dx = -cellSpan; dx <= cellSpan && budget > 0; dx++) {
        const set = this._cellIndex.get(`${centerCX + dx},${centerCZ + dz}`);
        if (!set) continue;
        for (const id of set) {
          if (budget <= 0) break;
          const rec = this.placements.get(id);
          if (!rec || rec.object3D || rec.loading) continue;
          const px = rec.data.position[0];
          const pz = rec.data.position[2];
          if ((px - fx) * (px - fx) + (pz - fz) * (pz - fz) <= loadRSq) {
            this._streamLoad(rec);
            budget--;
          }
        }
      }
    }

    for (const id of Array.from(this._loadedIds)) {
      const rec = this.placements.get(id);
      if (!rec || !rec.object3D) {
        this._loadedIds.delete(id);
        continue;
      }
      const px = rec.data.position[0];
      const pz = rec.data.position[2];
      if ((px - fx) * (px - fx) + (pz - fz) * (pz - fz) > unloadRSq) {
        this.authoredRoot.remove(rec.object3D);
        rec.object3D = null;
        this._loadedIds.delete(id);
      }
    }

    this._lastStreamFocus.set(fx, 0, fz);
  }

  async _streamLoad(rec) {
    if (rec.loading || rec.object3D) return;
    rec.loading = true;
    try {
      const inst = await this._createInstance(rec.data.assetId);
      if (!inst || rec.object3D) return;
      const d = rec.data;
      inst.name = `world_${d.id}`;
      const fp = inst.userData.footprint;
      let footprintUpdated = false;
      if (fp && (!d.collision.halfW || d.collision.halfW === 1.5)) {
        d.collision.halfW = Math.max(0.4, fp.halfW - 0.22);
        d.collision.halfD = Math.max(0.4, fp.halfD - 0.22);
        footprintUpdated = true;
      }
      inst.position.set(d.position[0], d.position[1], d.position[2]);
      inst.rotation.set(d.rotation[0], d.rotation[1], d.rotation[2]);
      inst.scale.set(d.scale[0], d.scale[1], d.scale[2]);
      inst.visible = d.visible !== false;
      this._applyMaterialOverrides(inst, d.materialOverrides);
      this.authoredRoot.add(inst);
      rec.object3D = inst;
      this._loadedIds.add(d.id);
      if (footprintUpdated) this._syncCollision(d);
    } catch (err) {
      console.warn(`[WorldRuntime] Falha ao carregar asset (${rec.data.assetId}):`, err);
    } finally {
      rec.loading = false;
    }
  }

  async _loadTemplate(assetId) {
    if (this._templateCache.has(assetId)) return this._templateCache.get(assetId);
    if (this._templatePromises.has(assetId)) return this._templatePromises.get(assetId);

    const p = this._buildTemplate(assetId).finally(() => {
      this._templatePromises.delete(assetId);
    });
    this._templatePromises.set(assetId, p);
    return p;
  }

  async _buildTemplate(assetId) {
    const entry = editorAssetRegistry.getById(assetId);
    if (!entry) return null;

    let wrapper = null;
    if (entry.catalogKey && this.assets) {
      const pieceName = entry.piece || null;
      const tKey = `${entry.catalogKey}::${pieceName || 'full'}::std`;
      if (!this.assets.templateCache.has(tKey)) {
        await this.assets.loadRaw(entry.catalogKey);
      }
      const tpl = this.assets._buildTemplate(entry.catalogKey, { piece: pieceName });
      wrapper = tpl.clone(true);
      wrapper.userData.footprint = tpl.userData.footprint ? { ...tpl.userData.footprint } : this._computeFootprint(wrapper);
    } else {
      let rawP = this._rawCache.get(entry.url);
      if (!rawP) {
        rawP = this._gltfLoader.loadAsync(entry.url).catch((e) => {
          this._rawCache.delete(entry.url);
          throw e;
        });
        this._rawCache.set(entry.url, rawP);
      }
      const gltf = await rawP;
      const clone = entry.isRigged ? SkeletonUtils.clone(gltf.scene) : gltf.scene.clone(true);
      const lights = [];
      clone.traverse((o) => {
        if (o.isLight) lights.push(o);
        if (o.isMesh || o.isSkinnedMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          if (o.isSkinnedMesh) o.frustumCulled = false;
        }
      });
      for (const l of lights) l.parent?.remove(l);

      wrapper = new THREE.Group();
      wrapper.name = entry.id;
      clone.scale.setScalar(entry.defaultScale || 1.0);
      clone.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(clone);
      if (!box.isEmpty()) {
        const center = new THREE.Vector3();
        const size = new THREE.Vector3();
        box.getCenter(center);
        box.getSize(size);
        clone.position.x -= center.x;
        clone.position.z -= center.z;
        clone.position.y -= box.min.y;
        wrapper.userData.footprint = {
          halfW: Math.max(0.35, size.x * 0.5),
          halfD: Math.max(0.35, size.z * 0.5),
          height: Math.max(0.5, size.y)
        };
      } else {
        wrapper.userData.footprint = { halfW: 0.75, halfD: 0.75, height: 1.5 };
      }
      wrapper.add(clone);
    }

    this._templateCache.set(assetId, wrapper);
    return wrapper;
  }

  _computeFootprint(obj) {
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    if (box.isEmpty()) return { halfW: 1.0, halfD: 1.0, height: 2.0 };
    const size = new THREE.Vector3();
    box.getSize(size);
    return {
      halfW: Math.max(0.35, size.x * 0.5),
      halfD: Math.max(0.35, size.z * 0.5),
      height: Math.max(0.5, size.y)
    };
  }

  async _createInstance(assetId) {
    const entry = editorAssetRegistry.getById(assetId);
    const tpl = await this._loadTemplate(assetId);
    if (!tpl) return null;
    const inst = entry?.isRigged ? SkeletonUtils.clone(tpl) : tpl.clone(true);
    inst.userData.footprint = { ...tpl.userData.footprint };
    inst.traverse((o) => {
      if (o.isSkinnedMesh) o.frustumCulled = false;
    });
    return inst;
  }

  _applyMaterialOverrides(root, overrides) {
    if (!overrides) return;
    const hasOverride = Boolean(
      overrides.tintHex ||
      (overrides.roughness !== null && overrides.roughness !== undefined) ||
      (overrides.metalness !== null && overrides.metalness !== undefined) ||
      overrides.tintMode
    );
    if (!hasOverride) return;

    root.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const origList = Array.isArray(o.material) ? o.material : [o.material];
      const cloned = origList.map((m) => {
        const cm = m.clone();
        if (overrides.tintHex && cm.color) cm.color.multiply(new THREE.Color(overrides.tintHex));
        if (overrides.tintMode === 'corrupted' && cm.color) cm.color.multiply(new THREE.Color(0x88769e));
        else if (overrides.tintMode === 'weathered' && cm.color) cm.color.multiply(new THREE.Color(0x9a9085));
        if (overrides.roughness !== null && overrides.roughness !== undefined && 'roughness' in cm) {
          cm.roughness = THREE.MathUtils.clamp(Number(overrides.roughness), 0, 1);
        }
        if (overrides.metalness !== null && overrides.metalness !== undefined && 'metalness' in cm) {
          cm.metalness = THREE.MathUtils.clamp(Number(overrides.metalness), 0, 1);
        }
        cm.needsUpdate = true;
        return cm;
      });
      o.material = Array.isArray(o.material) ? cloned : cloned[0];
    });
  }

  _syncCollision(data) {
    if (!this.navGrid || !data?.id) return;
    const tag = `world:${data.id}`;
    this.navGrid.removeObstaclesByTag(tag);

    if (data.visible === false || !data.collision?.enabled || data.collision.shape === 'none') return;
    const sx = Math.abs(data.scale[0] || 1);
    const sz = Math.abs(data.scale[2] || 1);
    const scaleMul = Math.max(sx, sz);
    const x = data.position[0];
    const z = data.position[2];
    const rotY = data.rotation[1] || 0;

    const entry = editorAssetRegistry.getById(data.assetId);
    const catEntry = entry?.catalogKey ? ASSET_CATALOG[entry.catalogKey] : null;
    if (catEntry?.splitPillars && !entry.piece) {
      const cos = Math.cos(rotY);
      const sin = Math.sin(rotY);
      for (const p of catEntry.splitPillars) {
        const wx = x + p.dx * scaleMul * cos + p.dz * scaleMul * sin;
        const wz = z - p.dx * scaleMul * sin + p.dz * scaleMul * cos;
        this.navGrid.addCircleObstacle(wx, wz, p.r * scaleMul, tag);
      }
      return;
    }

    if (
      data.assetId === 'dungeon:wall_arched' ||
      data.assetId === 'dungeon:wall_doorway' ||
      data.assetId === 'dungeon:wall_doorway_scaffold' ||
      data.assetId === 'dungeon:wall_gated' ||
      data.assetId === 'shuriken:s_wall_gate'
    ) {
      const offset = 1.85 * sx;
      const cos = Math.cos(rotY);
      const sin = Math.sin(rotY);
      const r = 0.65 * Math.min(scaleMul, 1.5);
      this.navGrid.addCircleObstacle(x - offset * cos, z + offset * sin, r, tag);
      this.navGrid.addCircleObstacle(x + offset * cos, z - offset * sin, r, tag);
      return;
    }

    if (data.collision.shape === 'circle') {
      const r = (data.collision.radius || 1.2) * scaleMul;
      if (r > 0.1) this.navGrid.addCircleObstacle(x, z, r, tag);
    } else {
      const hw = (data.collision.halfW || 1.4) * sx;
      const hd = (data.collision.halfD || 1.4) * sz;
      if (hw > 0.1 && hd > 0.1) {
        this.navGrid.addOrientedBoxObstacle(x, z, hw, hd, rotY, tag);
      }
    }
  }
}
