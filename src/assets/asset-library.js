import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MODEL_BASE } from '../data/parkData.js';

const loader = new GLTFLoader();
const modelCache = new Map();

/**
 * Load a project-owned GLB once and return a fresh clone with independent materials
 * so each island's models can smoothly transition between locked-twilight and full-sunlit colors,
 * and glowing lanterns/windows can brighten naturally at night.
 */
export async function loadParkAsset(relativeOrFullUrl) {
  const url = (relativeOrFullUrl.startsWith('/') || relativeOrFullUrl.startsWith('./') || relativeOrFullUrl.startsWith('http'))
    ? relativeOrFullUrl
    : `${MODEL_BASE}${relativeOrFullUrl}`;
  let pending = modelCache.get(url);
  if (!pending) {
    pending = loader.loadAsync(url).then(({ scene }) => {
      scene.traverse((node) => {
        if (!node.isMesh) return;
        node.castShadow = true;
        node.receiveShadow = true;
        node.frustumCulled = true;
      });
      return scene;
    }).catch((err) => {
      modelCache.delete(url);
      throw err;
    });
    modelCache.set(url, pending);
  }
  const template = await pending;
  const clone = template.clone(true);
  clone.traverse((node) => {
    if (!node.isMesh || !node.material) return;
    if (Array.isArray(node.material)) {
      node.material = node.material.map((m) => cloneMatWithMeta(m));
    } else {
      node.material = cloneMatWithMeta(node.material);
    }
  });
  return clone;
}

function cloneMatWithMeta(mat) {
  const c = mat.clone();
  c.userData.baseColor = c.color ? c.color.clone() : new THREE.Color('#ffffff');
  c.userData.baseEmissiveIntensity = typeof c.emissiveIntensity === 'number' ? c.emissiveIntensity : 0;
  c.userData.isEmissive = !!(c.emissive && (c.emissive.r > 0.05 || c.emissive.g > 0.05 || c.emissive.b > 0.05));
  return c;
}

const _duskTint = new THREE.Color('#47576e');
const _tmpCol = new THREE.Color();

export function applyModelVisualState(root, unlockFactor, nightFactor) {
  root.traverse((node) => {
    if (!node.isMesh || !node.material) return;
    const mats = Array.isArray(node.material) ? node.material : [node.material];
    for (const m of mats) {
      if (m.userData.baseColor && m.color) {
        _tmpCol.copy(m.userData.baseColor).multiply(_duskTint);
        m.color.copy(_tmpCol).lerp(m.userData.baseColor, unlockFactor);
      }
      if (m.userData.isEmissive) {
        const baseE = m.userData.baseEmissiveIntensity || 1.2;
        const nightBoost = 1.0 + nightFactor * 1.45;
        m.emissiveIntensity = baseE * nightBoost * (0.18 + 0.82 * unlockFactor);
      }
    }
  });
}
