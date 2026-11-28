import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function normalizeGeometry(geo, matrixWorld) {
  const g = geo.clone();
  if (g.index) {
    const nonIdx = g.toNonIndexed();
    g.dispose();
    return finalizeGeo(nonIdx, matrixWorld);
  }
  return finalizeGeo(g, matrixWorld);
}

function finalizeGeo(g, matrixWorld) {
  g.applyMatrix4(matrixWorld);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  // Remove atributos extras incompatíveis entre sub-meshes (ex: tangent, color)
  for (const attr of Object.keys(g.attributes)) {
    if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') {
      g.deleteAttribute(attr);
    }
  }
  return g;
}

export class ModelOptimizer {
  constructor(textures) {
    this.textures = textures;
    this.materialCache = new Map();
  }

  /**
   * Ajusta materiais para estética dark-fantasy consistente e reduz saturação excessiva
   * dos materiais planos do kit Shuriken Studio.
   */
  enhanceMaterial(mat, pack, tintMode = null) {
    if (!mat) return mat;
    const cacheKey = `${mat.uuid}_${pack}_${tintMode || 'std'}`;
    if (this.materialCache.has(cacheKey)) {
      return this.materialCache.get(cacheKey);
    }

    const m = mat.clone();
    const name = (m.name || '').toLowerCase();

    if (pack === 'shuriken') {
      // Reduz brilho plástico e suaviza saturação para combinar com iluminação sombria
      if (m.color) {
        const hsl = {};
        m.color.getHSL(hsl);
        hsl.s = Math.min(hsl.s, 0.52);
        hsl.l = Math.max(0.08, Math.min(hsl.l * 0.84, 0.72));
        m.color.setHSL(hsl.h, hsl.s, hsl.l);
      }

      if (name.includes('fire') || name.includes('glow') || name.includes('flame')) {
        m.emissive = m.emissive && m.emissive.getHex() > 0 ? m.emissive : new THREE.Color(0xff6b1a);
        m.emissiveIntensity = Math.max(m.emissiveIntensity || 1.2, 2.0);
        m.roughness = 0.4;
      } else if (!tintMode && (name.includes('window') || name.includes('glass') || name.includes('lantern'))) {
        m.emissive = new THREE.Color(0xff9c3e);
        m.emissiveIntensity = 0.85;
        m.roughness = 0.35;
      } else if (name.includes('iron') || name.includes('metal') || name.includes('gold')) {
        m.metalness = Math.max(m.metalness || 0.4, 0.62);
        m.roughness = Math.max(m.roughness || 0.35, 0.42);
      } else if (name.includes('wood') || name.includes('hay') || name.includes('straw')) {
        m.roughness = 0.88;
        m.metalness = 0.03;
        m.bumpMap = this.textures.woodBump;
        m.bumpScale = 0.04;
      } else {
        m.roughness = Math.max(m.roughness || 0.6, 0.82);
        m.metalness = Math.min(m.metalness || 0.08, 0.12);
        m.bumpMap = this.textures.stoneBump;
        m.bumpScale = 0.035;
      }
    } else {
      // Vinish já possui texturas PBR; ajusta rugosidade e brilho acolhedor nas janelas da cidade
      if (m.roughness !== undefined) {
        m.roughness = Math.max(m.roughness, 0.58);
      }
      if (!tintMode && (name.includes('leaded') || name.includes('window') || name.includes('glass'))) {
        m.emissive = new THREE.Color(0xff9b3d);
        m.emissiveIntensity = 0.55;
      }
    }

    if (tintMode === 'corrupted') {
      if (m.color) m.color.multiply(new THREE.Color(0x88769e));
    } else if (tintMode === 'weathered') {
      if (m.color) m.color.multiply(new THREE.Color(0x9a9085));
    }

    m.needsUpdate = true;
    this.materialCache.set(cacheKey, m);
    return m;
  }

  /**
   * Remove luzes embutidas (KHR_lights_punctual) e funde geometrias estáticas por material
   * em modelos Shuriken para cortar draw calls drasticamente.
   */
  optimizeRoot(root, { pack, mergeStatic = false, tintMode = null }) {
    // 1. Remove quaisquer luzes embutidas do GLB
    const lightsToRemove = [];
    root.traverse((obj) => {
      if (obj.isLight) lightsToRemove.push(obj);
    });
    for (const l of lightsToRemove) {
      l.parent?.remove(l);
    }

    root.updateMatrixWorld(true);

    if (!mergeStatic) {
      root.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          obj.material = Array.isArray(obj.material)
            ? obj.material.map((mm) => this.enhanceMaterial(mm, pack, tintMode))
            : this.enhanceMaterial(obj.material, pack, tintMode);
        }
      });
      return root;
    }

    // 2. Agrupa geometrias estáticas por material
    const buckets = new Map();
    const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const localMat = new THREE.Matrix4();

    root.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry) return;
      localMat.multiplyMatrices(rootInv, obj.matrixWorld);

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const groups = obj.geometry.groups && obj.geometry.groups.length > 0 && Array.isArray(obj.material)
        ? obj.geometry.groups
        : null;

      if (!groups) {
        const mat = this.enhanceMaterial(mats[0], pack, tintMode);
        if (!buckets.has(mat)) buckets.set(mat, []);
        buckets.get(mat).push(normalizeGeometry(obj.geometry, localMat));
      } else {
        // Fallback seguro para multi-material groups: mantém não-fundido apenas se necessário
        const mat = this.enhanceMaterial(mats[0], pack, tintMode);
        if (!buckets.has(mat)) buckets.set(mat, []);
        buckets.get(mat).push(normalizeGeometry(obj.geometry, localMat));
      }
    });

    const optimized = new THREE.Group();
    optimized.name = root.name || 'OptimizedGLB';

    for (const [mat, geos] of buckets.entries()) {
      if (geos.length === 0) continue;
      let merged = null;
      try {
        merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
      } catch {
        merged = null;
      }

      if (merged) {
        const mesh = new THREE.Mesh(merged, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        optimized.add(mesh);
        if (geos.length > 1) {
          for (const g of geos) g.dispose();
        }
      } else {
        for (const g of geos) {
          const mesh = new THREE.Mesh(g, mat);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          optimized.add(mesh);
        }
      }
    }

    return optimized;
  }
}
