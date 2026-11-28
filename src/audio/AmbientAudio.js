/**
 * Paisagem sonora ambiente leve via Web Audio API (vento suave, murmúrio da
 * fonte central e eco metálico da forja), ativada sob demanda pelo botão de som.
 */
export class AmbientAudio {
  constructor(bus) {
    this.bus = bus;
    this.ctx = null;
    this.enabled = false;
    this.masterGain = null;
    this.fountainGain = null;
    this.forgeGain = null;
    this._anvilTimer = 3.2;

    this.btn = document.getElementById('btn-toggle-audio');
    if (this.btn) {
      this.btn.addEventListener('click', () => this.toggle());
    }

    if (this.bus) {
      this.bus.on('combat:playerAttack', () => this._playSwing());
      this.bus.on('combat:enemyDamaged', () => this._playHit(190));
      this.bus.on('combat:playerDamaged', () => this._playHit(130));
      this.bus.on('progression:levelUp', () => this._playLevelUp());
    }
  }

  _initContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.0;
    this.masterGain.connect(this.ctx.destination);

    // Ruído rosa suave em loop (2s) compartilhado para vento e água
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2) * 0.25;
    }

    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = buf;
    windSrc.loop = true;
    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 320;
    const windGain = this.ctx.createGain();
    windGain.gain.value = 0.22;
    windSrc.connect(windFilter).connect(windGain).connect(this.masterGain);
    windSrc.start();

    const fountainSrc = this.ctx.createBufferSource();
    fountainSrc.buffer = buf;
    fountainSrc.loop = true;
    const fountainFilter = this.ctx.createBiquadFilter();
    fountainFilter.type = 'bandpass';
    fountainFilter.frequency.value = 950;
    fountainFilter.Q.value = 1.2;
    this.fountainGain = this.ctx.createGain();
    this.fountainGain.gain.value = 0.08;
    fountainSrc.connect(fountainFilter).connect(this.fountainGain).connect(this.masterGain);
    fountainSrc.start();

    this.forgeGain = this.ctx.createGain();
    this.forgeGain.gain.value = 0.1;
    this.forgeGain.connect(this.masterGain);

    return true;
  }

  _playAnvilClink() {
    if (!this.ctx || !this.enabled || !this.forgeGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const env = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1180, now);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(1790, now);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.09, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);

    osc.connect(env);
    osc2.connect(env);
    env.connect(this.forgeGain);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.58);
    osc2.stop(now + 0.58);
  }

  _playSwing() {
    if (!this.ctx || !this.enabled || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.14);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.14, now + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(env).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  _playHit(pitch = 180) {
    if (!this.ctx || !this.enabled || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.12);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.16, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(env).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  _playLevelUp() {
    if (!this.ctx || !this.enabled || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const start = now + i * 0.075;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      env.gain.setValueAtTime(0.0001, start);
      env.gain.exponentialRampToValueAtTime(0.14, start + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);
      osc.connect(env).connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.45);
    });
  }

  toggle() {
    if (!this.ctx && !this._initContext()) return false;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    this.enabled = !this.enabled;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.enabled ? 0.45 : 0.0, this.ctx.currentTime, 0.25);
    }
    if (this.btn) {
      this.btn.textContent = this.enabled ? 'Som: On' : 'Som: Off';
    }
    return this.enabled;
  }

  update(dt, playerPos) {
    if (!this.enabled || !this.ctx || !playerPos) return;

    const dFountain = Math.hypot(playerPos.x - 0, playerPos.z - 15);
    const fVol = Math.max(0, 1 - dFountain / 28) * 0.16;
    if (this.fountainGain) {
      this.fountainGain.gain.setTargetAtTime(fVol, this.ctx.currentTime, 0.12);
    }

    const dForge = Math.hypot(playerPos.x + 13.8, playerPos.z + 9.8);
    const forgeVol = Math.max(0, 1 - dForge / 30) * 0.22;
    if (this.forgeGain) {
      this.forgeGain.gain.setTargetAtTime(forgeVol, this.ctx.currentTime, 0.12);
    }

    if (forgeVol > 0.02) {
      this._anvilTimer -= dt;
      if (this._anvilTimer <= 0) {
        this._anvilTimer = 1.65 + Math.random() * 1.1;
        this._playAnvilClink();
      }
    }
  }

  dispose() {
    if (this.ctx) {
      this.ctx.close();
      this.ctx = null;
    }
  }
}
