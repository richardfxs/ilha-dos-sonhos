import * as THREE from 'three';

export class LightPool {
  constructor(scene, maxLights = 4) {
    this.scene = scene;
    this.maxLights = maxLights;
    this.emitters = [];
    this.pool = [];

    // Slots pré-alocados para evitar alocação por frame
    this._activeSlots = new Array(maxLights).fill(null);
    this._bestDist = new Float32Array(maxLights);
    this._bestIdx = new Int32Array(maxLights);
    this._lastRankX = Infinity;
    this._lastRankZ = Infinity;
    this._rankTimer = 0.15;

    for (let i = 0; i < maxLights; i++) {
      const l = new THREE.PointLight(0xff8a30, 0, 14, 1.7);
      l.castShadow = false;
      l.visible = false;
      this.scene.add(l);
      this.pool.push({ light: l, seed: i * 1.73 });
    }
  }

  addEmitter(x, y, z, color = 0xff8028, intensity = 14, distance = 14, flicker = true) {
    this.emitters.push({ x, y, z, color, intensity, distance, flicker });
  }

  _rerank(playerPos) {
    const k = this.maxLights;
    const maxDistSq = 44 * 44;
    for (let i = 0; i < k; i++) {
      this._bestDist[i] = maxDistSq;
      this._bestIdx[i] = -1;
    }

    const emitters = this.emitters;
    for (let idx = 0; idx < emitters.length; idx++) {
      const e = emitters[idx];
      const dx = e.x - playerPos.x;
      const dz = e.z - playerPos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq >= this._bestDist[k - 1]) continue;

      let pos = k - 1;
      while (pos > 0 && dSq < this._bestDist[pos - 1]) {
        this._bestDist[pos] = this._bestDist[pos - 1];
        this._bestIdx[pos] = this._bestIdx[pos - 1];
        pos--;
      }
      this._bestDist[pos] = dSq;
      this._bestIdx[pos] = idx;
    }

    for (let i = 0; i < k; i++) {
      const ei = this._bestIdx[i];
      if (ei >= 0) {
        const dist = Math.sqrt(this._bestDist[i]);
        const fade = 1 - Math.max(0, (dist - 30) / 14);
        this._activeSlots[i] = { emitter: emitters[ei], fade: Math.max(0, fade) };
      } else {
        this._activeSlots[i] = null;
      }
    }
  }

  update(elapsed, playerPos, dt = 0.016) {
    if (!this.emitters.length) return;

    this._rankTimer += dt;
    const movedSq =
      (playerPos.x - this._lastRankX) * (playerPos.x - this._lastRankX) +
      (playerPos.z - this._lastRankZ) * (playerPos.z - this._lastRankZ);

    if (this._rankTimer >= 0.1 || movedSq > 4.0) {
      this._rankTimer = 0;
      this._lastRankX = playerPos.x;
      this._lastRankZ = playerPos.z;
      this._rerank(playerPos);
    }

    for (let i = 0; i < this.pool.length; i++) {
      const slot = this.pool[i];
      const active = this._activeSlots[i];
      if (active) {
        const e = active.emitter;
        const flicker = e.flicker
          ? 0.88 + Math.sin(elapsed * 7.2 + slot.seed) * 0.08 + Math.cos(elapsed * 13.4 + slot.seed) * 0.05
          : 1.0;

        slot.light.visible = true;
        slot.light.position.set(e.x, e.y, e.z);
        slot.light.color.setHex(e.color);
        slot.light.distance = e.distance;
        slot.light.intensity = e.intensity * flicker * active.fade;
      } else {
        slot.light.visible = false;
      }
    }
  }
}
