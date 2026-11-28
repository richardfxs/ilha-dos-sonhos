import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ASSET_CATALOG } from './AssetCatalog.js';
import { ModelOptimizer } from './ModelOptimizer.js';
import { getTerrainHeight } from '../world/TerrainHeight.js';

export class AssetManager {
  constructor(textures, navGrid) {
    this.loader = new GLTFLoader();
    this.optimizer = new ModelOptimizer(textures);
    this.navGrid = navGrid;
    this.rawCache = new Map();
    this.templateCache = new Map();
    this.animatedParts = [];
    this.placedCount = 0;
  }

  _getUrl(entry) {
    return `/assets/models/${entry.pack}/${entry.file}`;
  }

  async loadRaw(key) {
    if (this.rawCache.has(key)) return this.rawCache.get(key);
    const entry = ASSET_CATALOG[key];
    if (!entry) throw new Error(`Asset desconhecido no catálogo: ${key}`);

    const gltf = await this.loader.loadAsync(this._getUrl(entry));
    this.rawCache.set(key, gltf);
    return gltf;
  }

  async preloadKeys(keys, onProgress = null) {
    let done = 0;
    const total = keys.length;
    const concurrency = 6;
    let cursor = 0;

    const worker = async () => {
      while (cursor < total) {
        const idx = cursor++;
        const k = keys[idx];
        await this.loadRaw(k);
        done++;
        if (onProgress) onProgress(done, total, k);
      }
    };

    await Promise.all(Array.from({ length: concurrency }, worker));
  }

  _buildTemplate(key, { piece = null, tintMode = null } = {}) {
    const tKey = `${key}::${piece || 'full'}::${tintMode || 'std'}`;
    if (this.templateCache.has(tKey)) {
      return this.templateCache.get(tKey);
    }

    const entry = ASSET_CATALOG[key];
    const gltf = this.rawCache.get(key);
    if (!gltf) throw new Error(`Asset não pré-carregado: ${key}`);

    let sourceNode = null;
    if (piece) {
      const found = gltf.scene.getObjectByName(piece);
      if (!found) {
        console.warn(`Peça "${piece}" não encontrada em ${key}; usando cena completa.`);
        sourceNode = gltf.scene.clone(true);
      } else {
        sourceNode = found.clone(true);
        // Zera translação original da peça no kit para recentralizar no mundo
        sourceNode.position.set(0, 0, 0);
      }
    } else {
      sourceNode = gltf.scene.clone(true);
    }

    const optimized = this.optimizer.optimizeRoot(sourceNode, {
      pack: entry.pack,
      mergeStatic: entry.mergeStatic && !entry.animPart,
      tintMode
    });

    // Normaliza escala, centraliza pivô X/Z e garante minY = 0 sem alterar o arquivo original
    const wrapper = new THREE.Group();
    wrapper.name = `${key}${piece ? '_' + piece : ''}`;
    optimized.scale.setScalar(entry.scale);
    optimized.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(optimized);
    if (!box.isEmpty()) {
      const center = new THREE.Vector3();
      const size = new THREE.Vector3();
      box.getCenter(center);
      box.getSize(size);
      optimized.position.x -= center.x;
      optimized.position.z -= center.z;
      optimized.position.y -= box.min.y;
      wrapper.userData.footprint = {
        halfW: Math.max(0.45, size.x * 0.5),
        halfD: Math.max(0.45, size.z * 0.5)
      };
    } else {
      wrapper.userData.footprint = { halfW: 1.0, halfD: 1.0 };
    }

    wrapper.add(optimized);
    this.templateCache.set(tKey, wrapper);
    return wrapper;
  }

  place(parentGroup, key, opts = {}) {
    const {
      x = 0,
      z = 0,
      y = null,
      rotY = 0,
      rotX = 0,
      rotZ = 0,
      scaleMul = 1.0,
      sinkY = 0.06,
      piece = null,
      tintMode = null,
      registerCollision = true,
      collisionRadius = null,
      collisionBox = null,
      castShadow = true
    } = opts;

    const entry = ASSET_CATALOG[key];
    const template = this._buildTemplate(key, { piece, tintMode });
    const instance = template.clone(true);

    const groundY = y !== null ? y : getTerrainHeight(x, z) - sinkY;
    instance.position.set(x, groundY, z);
    instance.rotation.set(rotX, rotY, rotZ);
    if (scaleMul !== 1.0) instance.scale.setScalar(scaleMul);

    if (!castShadow) {
      instance.traverse((o) => {
        if (o.isMesh) o.castShadow = false;
      });
    }

    parentGroup.add(instance);
    this.placedCount++;

    // Registra nós animáveis (ex: Sails do moinho de vento, Mill_Wheel do moinho d'água)
    if (entry.animPart) {
      const animNode = instance.getObjectByName(entry.animPart);
      if (animNode) {
        this.animatedParts.push({
          node: animNode,
          axis: entry.animAxis || 'z',
          speed: entry.animSpeed || 0.6
        });
      }
    }

    // Registra obstáculos reais (OBB ou pilares) no NavGrid
    if (registerCollision && this.navGrid) {
      if (entry.splitPillars) {
        const cos = Math.cos(rotY);
        const sin = Math.sin(rotY);
        for (const p of entry.splitPillars) {
          const wx = x + p.dx * scaleMul * cos + p.dz * scaleMul * sin;
          const wz = z - p.dx * scaleMul * sin + p.dz * scaleMul * cos;
          this.navGrid.addCircleObstacle(wx, wz, p.r * scaleMul);
        }
      } else if (collisionBox) {
        this.navGrid.addBoxObstacle(x, z, collisionBox.halfW * scaleMul, collisionBox.halfD * scaleMul, rotY);
      } else if (collisionRadius !== null) {
        if (collisionRadius > 0.1) {
          this.navGrid.addCircleObstacle(x, z, collisionRadius);
        }
      } else {
        const fp = template.userData.footprint;
        if (fp) {
          const hw = Math.max(0.38, fp.halfW * scaleMul - 0.16);
          const hd = Math.max(0.38, fp.halfD * scaleMul - 0.16);
          this.navGrid.addBoxObstacle(x, z, hw, hd, rotY);
        } else if (entry.radius * scaleMul > 0.1) {
          this.navGrid.addCircleObstacle(x, z, entry.radius * scaleMul);
        }
      }
    }

    return instance;
  }

  releaseRawCache() {
    for (const gltf of this.rawCache.values()) {
      gltf.scene.traverse((obj) => {
        if (obj.isMesh) {
          if (obj.geometry) obj.geometry.dispose();
        }
      });
    }
    this.rawCache.clear();
  }

  updateAnimations(dt) {
    for (let i = 0; i < this.animatedParts.length; i++) {
      const item = this.animatedParts[i];
      item.node.rotation[item.axis] += item.speed * dt;
    }
  }
}
