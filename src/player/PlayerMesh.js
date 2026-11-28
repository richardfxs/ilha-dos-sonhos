import * as THREE from 'three';

/**
 * Representação 3D do protagonista em Action RPG dark fantasy usando o herói
 * modular UAL (Male_Superhero + Male_Ranger) ou fallback para knight.glb.
 */
export class PlayerMesh {
  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'PlayerCharacter';

    this.model = null;
    this.mixer = null;
    this.actions = {};
    this.activeAction = null;
    this.activeState = null;
    this._attackTimer = 0;
    this._hitReactTimer = 0;
    this._attackIndex = 0;
    this._isDead = false;
    this._hitFlashTimer = 0;
    this._flashSaved = [];
    this.attackActions = [];

    // Luz cálida suave posicionada acima/à frente (evita estourar o rosto do herói)
    this.heroLight = new THREE.PointLight(0xffc98a, 1.65, 9.5, 2.0);
    this.heroLight.position.set(0, 2.55, 0.95);
    this.root.add(this.heroLight);
  }

  /**
   * Monta instância do herói (HeroAssembler UAL ou fallback CharacterAssetLoader).
   */
  mountCharacter(charInstance) {
    if (this.model) {
      this.root.remove(this.model);
    }
    if (this.mixer) {
      this.mixer.stopAllAction();
    }

    this._charInstance = charInstance;
    this.model = charInstance.root;
    this.mixer = charInstance.mixer;
    this.actions = charInstance.actions || {};
    this.activeAction = null;
    this.activeState = null;
    this._attackTimer = 0;
    this._hitReactTimer = 0;
    this._isDead = false;
    this.root.add(this.model);

    if (charInstance.isUALRig) {
      this.idleAction =
        this.actions.idle_shield_loop ||
        this.actions.sword_idle ||
        this.actions.idle_loop ||
        Object.values(this.actions)[0] ||
        null;

      this.walkAction =
        this.actions.walk_loop ||
        this.actions.jog_fwd_loop ||
        this.idleAction;

      this.runAction =
        this.actions.jog_fwd_loop ||
        this.actions.sprint_loop ||
        this.walkAction;

      this.attackActions = [
        this.actions.sword_regular_a,
        this.actions.sword_regular_b,
        this.actions.sword_regular_combo,
        this.actions.sword_attack
      ].filter(Boolean);
      this.attackAction = this.attackActions[0] || this.idleAction;

      this.blockAction =
        this.actions.sword_block ||
        this.actions.idle_shield_loop ||
        this.idleAction;

      this.hitAction =
        this.actions.hit_chest ||
        this.actions.hit_knockback ||
        null;

      this.deathAction =
        this.actions.death01 ||
        this.idleAction;
    } else {
      // Fallback legado (knight.glb)
      this.idleAction =
        this.actions['humanarmature|idle_swordright'] ||
        this.actions['humanarmature|idle'] ||
        this.actions.idle ||
        Object.values(this.actions)[0] ||
        null;

      this.walkAction =
        this.actions['humanarmature|walking'] ||
        this.actions.walk ||
        this.actions['humanarmature|run'] ||
        this.idleAction;

      this.runAction =
        this.actions['humanarmature|run_swordright'] ||
        this.actions['humanarmature|run'] ||
        this.actions.run ||
        this.walkAction;

      this.attackAction =
        this.actions['humanarmature|run_swordattack'] ||
        this.actions['humanarmature|swordattackjump'] ||
        this.idleAction;
      this.attackActions = this.attackAction ? [this.attackAction] : [];
      this.blockAction = this.idleAction;
      this.hitAction = null;

      this.deathAction =
        this.actions['humanarmature|death'] ||
        this.idleAction;
    }

    this._rebuildFlashCache();

    if (this.idleAction) {
      this.idleAction.reset().play();
      this.activeAction = this.idleAction;
      this.activeState = 'idle';
    }
  }

  _rebuildFlashCache() {
    if (this._hitFlashTimer > 0) {
      this._hitFlashTimer = 0;
      for (const s of this._flashSaved) {
        s.mat.emissive.copy(s.emissive);
        s.mat.emissiveIntensity = s.intensity;
      }
    }
    this._flashSaved = [];
    if (!this.model) return;
    this.model.traverse((o) => {
      if (!o.isMesh && !o.isSkinnedMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (m && 'emissive' in m) {
          this._flashSaved.push({
            mat: m,
            emissive: m.emissive.clone(),
            intensity: m.emissiveIntensity ?? 1
          });
        }
      }
    });
  }

  async applyEquipment(equippedMap) {
    if (!this._charInstance?.applyEquipment) return { applied: false };
    const res = await this._charInstance.applyEquipment(equippedMap);
    if (res?.applied) this._rebuildFlashCache();
    return res;
  }

  _crossfadeTo(targetAction, stateName, fadeSec = 0.2, { loopOnce = false, speed = 1 } = {}) {
    if (!targetAction || (this.activeState === stateName && !loopOnce)) return;
    if (this.activeAction && this.activeAction !== targetAction) {
      this.activeAction.fadeOut(fadeSec);
    }
    targetAction.reset();
    targetAction.setLoop(loopOnce ? THREE.LoopOnce : THREE.LoopRepeat, loopOnce ? 1 : Infinity);
    targetAction.clampWhenFinished = loopOnce;
    targetAction.setEffectiveTimeScale(speed).setEffectiveWeight(1).fadeIn(fadeSec).play();
    this.activeAction = targetAction;
    this.activeState = stateName;
  }

  playAttack(speedScale = 1.05) {
    if (this._isDead) return;
    const pool = this.attackActions.length > 0 ? this.attackActions : [this.attackAction];
    const clipAction = pool[this._attackIndex % pool.length];
    this._attackIndex++;
    if (!clipAction) return;

    const dur = clipAction.getClip()?.duration || 0.65;
    this._attackTimer = Math.max(0.42, Math.min(0.85, dur / speedScale));
    this._hitReactTimer = 0;
    this._crossfadeTo(clipAction, 'attack', 0.08, { loopOnce: true, speed: speedScale });
  }

  playSkill(clipKey, speedScale = 1.1) {
    if (this._isDead) return;
    const action = (clipKey && this.actions[clipKey.toLowerCase()]) || this.attackAction || this.idleAction;
    if (!action) return;
    const dur = action.getClip()?.duration || 0.7;
    this._attackTimer = Math.max(0.42, Math.min(0.95, dur / speedScale));
    this._hitReactTimer = 0;
    this._crossfadeTo(action, 'skill', 0.08, { loopOnce: true, speed: speedScale });
  }

  playBlock() {
    if (this._isDead || !this.blockAction) return;
    this._crossfadeTo(this.blockAction, 'block', 0.14, { loopOnce: false, speed: 1 });
  }

  playHitReaction() {
    if (this._isDead || this._attackTimer > 0 || !this.hitAction) return;
    this._hitReactTimer = 0.28;
    this._crossfadeTo(this.hitAction, 'hit', 0.06, { loopOnce: true, speed: 1.15 });
  }

  playDeath() {
    this._isDead = true;
    this._attackTimer = 0;
    this._hitReactTimer = 0;
    this._crossfadeTo(this.deathAction, 'death', 0.14, { loopOnce: true, speed: 1 });
  }

  playRespawn() {
    this._isDead = false;
    this._attackTimer = 0;
    this._hitReactTimer = 0;
    this._crossfadeTo(this.idleAction, 'idle', 0.18);
  }

  triggerHitFlash() {
    this._hitFlashTimer = 0.16;
    for (const s of this._flashSaved) {
      s.mat.emissive.setHex(0xaa1f1b);
      s.mat.emissiveIntensity = 0.85;
    }
  }

  updateAnimation(dt, speedRatio, turnRate = 0) {
    if (this._hitFlashTimer > 0) {
      this._hitFlashTimer -= dt;
      if (this._hitFlashTimer <= 0) {
        for (const s of this._flashSaved) {
          s.mat.emissive.copy(s.emissive);
          s.mat.emissiveIntensity = s.intensity;
        }
      }
    }

    if (!this.mixer) return;

    if (this._isDead) {
      this.mixer.update(dt);
      return;
    }

    if (this._attackTimer > 0) {
      this._attackTimer -= dt;
      this.mixer.update(dt);
      return;
    }

    if (this._hitReactTimer > 0) {
      this._hitReactTimer -= dt;
      this.mixer.update(dt);
      return;
    }

    if (speedRatio <= 0.08) {
      this._crossfadeTo(this.idleAction, 'idle', 0.22);
    } else if (speedRatio < 0.62) {
      this._crossfadeTo(this.walkAction, 'walk', 0.18);
      if (this.activeAction) {
        this.activeAction.timeScale = 0.8 + speedRatio * 0.9;
      }
    } else {
      this._crossfadeTo(this.runAction, 'run', 0.16);
      if (this.activeAction) {
        this.activeAction.timeScale = 0.72 + speedRatio * 0.45;
      }
    }

    if (this.model) {
      const targetBank = speedRatio > 0.1 ? -turnRate * 0.1 : 0;
      this.model.rotation.z += (targetBank - this.model.rotation.z) * (1 - Math.exp(-10 * dt));
    }

    this.mixer.update(dt);
  }

  dispose() {
    if (this.mixer) {
      this.mixer.stopAllAction();
      this.mixer = null;
    }
    if (this.model) {
      this.model.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
      });
      this.root.remove(this.model);
      this.model = null;
    }
  }
}
