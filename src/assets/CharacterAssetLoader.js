import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export const CHARACTER_ASSETS = [
  'knight.glb',
  'equip-helmet-hero.glb',
  'equip-helmet-guard.glb',
  'equip-pauldrons.glb',
  'equip-sword.glb',
  'equip-hammer.glb',
  'equip-spear.glb',
  'equip-shield.glb',
  'npc-blacksmith.glb',
  'npc-innkeeper.glb',
  'npc-merchant.glb',
  'npc-priest.glb',
  'npc-scout.glb',
  'npc-guard-east.glb'
];

/**
 * Carrega uma única vez os modelos humanoides e equipamentos CC0 (Quaternius),
 * aplica calibragem PBR dark-fantasy e permite instanciar clones com esqueleto
 * compartilhando geometrias, texturas e clipes de animação.
 */
export class CharacterAssetLoader {
  constructor(textures = null) {
    this.loader = new GLTFLoader();
    this.textures = textures;
    this.cache = new Map();
    this._materialCache = new Map();
  }

  async loadFile(file) {
    if (this.cache.has(file)) return this.cache.get(file);
    const gltf = await this.loader.loadAsync(`/assets/models/characters/${file}`);
    this.cache.set(file, gltf);
    return gltf;
  }

  async preloadAll(onProgress = null) {
    let done = 0;
    const total = CHARACTER_ASSETS.length;
    let cursor = 0;
    const worker = async () => {
      while (cursor < total) {
        const idx = cursor++;
        const file = CHARACTER_ASSETS[idx];
        await this.loadFile(file);
        done++;
        if (onProgress) onProgress(done, total, file);
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
  }

  _enhanceMaterial(mat, roleKey, paletteOverrides = null) {
    if (!mat) return mat;
    const matName = (mat.name || '').trim();
    const overrideHex = paletteOverrides && paletteOverrides[matName];
    const cacheKey = `${mat.uuid}::${roleKey}::${overrideHex ?? 'base'}`;
    if (this._materialCache.has(cacheKey)) {
      return this._materialCache.get(cacheKey);
    }

    const m = mat.clone();
    const lower = matName.toLowerCase();

    if (overrideHex !== undefined && m.color) {
      m.color.setHex(overrideHex);
    } else if (m.color && !lower.includes('skin') && !lower.includes('eye')) {
      const hsl = {};
      m.color.getHSL(hsl);
      hsl.s = Math.min(hsl.s, 0.48);
      hsl.l = Math.max(0.07, Math.min(hsl.l * 0.82, 0.66));
      m.color.setHSL(hsl.h, hsl.s, hsl.l);
    }

    if (lower.includes('armor') || lower.includes('metal') || lower.includes('steel') || lower.includes('grey')) {
      m.metalness = Math.max(m.metalness || 0.45, 0.72);
      m.roughness = Math.min(Math.max(m.roughness || 0.36, 0.32), 0.46);
      if (this.textures?.stoneBump) {
        m.bumpMap = this.textures.stoneBump;
        m.bumpScale = 0.015;
      }
    } else if (lower.includes('gold')) {
      m.metalness = 0.82;
      m.roughness = 0.28;
    } else if (lower.includes('skin') || lower.includes('eye') || lower.includes('hair')) {
      m.metalness = 0.02;
      m.roughness = 0.74;
    } else if (lower.includes('wood')) {
      m.metalness = 0.04;
      m.roughness = 0.85;
      if (this.textures?.woodBump) {
        m.bumpMap = this.textures.woodBump;
        m.bumpScale = 0.03;
      }
    } else {
      m.metalness = Math.min(m.metalness || 0.05, 0.14);
      m.roughness = Math.max(m.roughness || 0.72, 0.78);
    }

    m.needsUpdate = true;
    this._materialCache.set(cacheKey, m);
    return m;
  }

  _findBone(root, aliases) {
    const candidates = Array.isArray(aliases) ? aliases : [aliases];
    for (const name of candidates) {
      let found = null;
      root.traverse((o) => {
        if (!found && o.name === name) found = o;
      });
      if (found) return found;
    }
    return null;
  }

  _attachEquipment(modelRoot, spec, roleKey) {
    const gltf = this.cache.get(spec.file);
    if (!gltf) return;

    const bone = this._findBone(modelRoot, spec.bones);
    if (!bone) return;

    modelRoot.updateMatrixWorld(true);
    const boneScale = new THREE.Vector3();
    bone.getWorldScale(boneScale);

    const equip = gltf.scene.clone(true);
    equip.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.material = Array.isArray(obj.material)
          ? obj.material.map((mm) => this._enhanceMaterial(mm, `${roleKey}_eq`, spec.palette))
          : this._enhanceMaterial(obj.material, `${roleKey}_eq`, spec.palette);
      }
    });

    equip.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(equip);
    if (!box.isEmpty()) {
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const metricScale = (spec.targetSize || 0.8) / maxDim;

      const wrapper = new THREE.Group();
      wrapper.name = `Equip_${spec.file}`;

      // Centraliza se pedido (capacete/ombreiras) ou mantém pivô de empunhadura
      if (spec.centerPivot) {
        equip.position.sub(center);
      }
      wrapper.add(equip);
      wrapper.scale.set(
        metricScale / Math.max(boneScale.x, 1e-4),
        metricScale / Math.max(boneScale.y, 1e-4),
        metricScale / Math.max(boneScale.z, 1e-4)
      );

      if (spec.offset) {
        wrapper.position.set(
          spec.offset[0] / Math.max(boneScale.x, 1e-4),
          spec.offset[1] / Math.max(boneScale.y, 1e-4),
          spec.offset[2] / Math.max(boneScale.z, 1e-4)
        );
      }
      if (spec.rotation) {
        wrapper.rotation.set(spec.rotation[0], spec.rotation[1], spec.rotation[2]);
      }

      bone.add(wrapper);
    }
  }

  /**
   * Instancia um personagem rigado pronto para AnimationMixer, normalizado em metros.
   */
  instantiateCharacter(file, opts = {}) {
    const {
      roleKey = file,
      targetHeight = 1.78,
      palette = null,
      hideNodes = [],
      attachments = []
    } = opts;

    const gltf = this.cache.get(file);
    if (!gltf) {
      throw new Error(`Modelo de personagem não pré-carregado: ${file}`);
    }

    const cloned = SkeletonUtils.clone(gltf.scene);
    const hideSet = new Set(hideNodes);

    cloned.traverse((obj) => {
      if (hideSet.has(obj.name)) {
        obj.visible = false;
      }
      if (obj.isMesh || obj.isSkinnedMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        // Evita desaparecimento em SkinnedMesh quando ossos animam fora do bbox inicial
        obj.frustumCulled = false;
        obj.material = Array.isArray(obj.material)
          ? obj.material.map((mm) => this._enhanceMaterial(mm, roleKey, palette))
          : this._enhanceMaterial(obj.material, roleKey, palette);
      }
    });

    // Normaliza escala métrica exata e apoia os pés em Y = 0
    const root = new THREE.Group();
    root.name = `Char_${roleKey}`;
    root.add(cloned);
    root.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(cloned);
    if (!box.isEmpty()) {
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const scale = targetHeight / Math.max(size.y, 0.01);
      cloned.scale.multiplyScalar(scale);
      cloned.updateMatrixWorld(true);

      const scaledBox = new THREE.Box3().setFromObject(cloned);
      const scaledCenter = new THREE.Vector3();
      scaledBox.getCenter(scaledCenter);
      cloned.position.x -= scaledCenter.x;
      cloned.position.z -= scaledCenter.z;
      cloned.position.y -= scaledBox.min.y;
    }

    // Acopla capacetes, ombreiras e armas após a escala final do corpo
    for (const att of attachments) {
      this._attachEquipment(cloned, att, roleKey);
    }

    const mixer = new THREE.AnimationMixer(cloned);
    const actions = {};
    for (const clip of gltf.animations || []) {
      actions[clip.name.toLowerCase()] = mixer.clipAction(clip);
    }

    return {
      root,
      model: cloned,
      animations: gltf.animations || [],
      mixer,
      actions
    };
  }

  dispose() {
    for (const gltf of this.cache.values()) {
      gltf.scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
      });
    }
    this.cache.clear();
    for (const mat of this._materialCache.values()) {
      mat.dispose();
    }
    this._materialCache.clear();
  }
}
