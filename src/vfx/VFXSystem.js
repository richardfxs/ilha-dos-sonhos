import * as THREE from 'three';
import { VFX_SPRITES } from '../skills/SkillVFXCatalog.js';
import { disposeVFXGroup } from './VFXShaders.js';
import { createLevelUpEffect } from './LevelUpEffect.js';
import {
  createFireCataclysm,
  createFrostShatter,
  createLightningStrike,
  createShadowTendrils,
  createHolyConsecration,
  createBloodRend,
  createArcaneResonance
} from './SkillEffects.js';

export const VFX_REGISTRY = {
  level_up: createLevelUpEffect,
  fire_cataclysm: createFireCataclysm,
  frost_shatter: createFrostShatter,
  lightning_strike: createLightningStrike,
  shadow_tendrils: createShadowTendrils,
  holy_consecration: createHolyConsecration,
  blood_rend: createBloodRend,
  arcane_resonance: createArcaneResonance
};

/**
 * Gerenciador reutilizável de efeitos visuais orgânicos (shaders fBM + partículas
 * 512x512 suaves + iluminação controlada). Limpa recursos automaticamente ao concluir.
 */
export class VFXSystem {
  constructor(scene) {
    this.scene = scene;
    this.loader = new THREE.TextureLoader();
    this.textures = new Map();
    this.activeEffects = [];
  }

  getTexture(key) {
    const def = VFX_SPRITES[key];
    if (!def) return null;
    if (this.textures.has(key)) return this.textures.get(key);
    const tex = this.loader.load(def.file);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    this.textures.set(key, tex);
    return tex;
  }

  play(effectId, origin, options = {}) {
    const factory = VFX_REGISTRY[effectId];
    if (!factory) return null;

    const originVec = origin?.isVector3
      ? origin.clone()
      : new THREE.Vector3(origin?.x ?? 0, origin?.y ?? 0, origin?.z ?? 0);

    const instance = factory(originVec, {
      ...options,
      getTexture: (key) => this.getTexture(key)
    });

    if (instance?.group) {
      this.scene.add(instance.group);
      this.activeEffects.push(instance);
    }
    return instance;
  }

  update(dt) {
    for (let i = this.activeEffects.length - 1; i >= 0; i--) {
      const fx = this.activeEffects[i];
      const alive = fx.update(dt);
      if (!alive) {
        this.scene.remove(fx.group);
        disposeVFXGroup(fx.group);
        this.activeEffects.splice(i, 1);
      }
    }
  }

  dispose() {
    for (const fx of this.activeEffects) {
      this.scene.remove(fx.group);
      disposeVFXGroup(fx.group);
    }
    this.activeEffects.length = 0;
    for (const tex of this.textures.values()) {
      tex.dispose();
    }
    this.textures.clear();
  }
}
