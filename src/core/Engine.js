import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

export const QUALITY_PRESETS = {
  high: {
    pixelRatio: Math.min(window.devicePixelRatio || 1, 1.5),
    shadowSize: 2048,
    bloom: true,
    vegDensity: 1.0,
    drawDistance: 175
  },
  medium: {
    pixelRatio: Math.min(window.devicePixelRatio || 1, 1.25),
    shadowSize: 1024,
    bloom: true,
    vegDensity: 0.72,
    drawDistance: 145
  },
  low: {
    pixelRatio: 1.0,
    shadowSize: 1024,
    bloom: false,
    vegDensity: 0.45,
    drawDistance: 115
  }
};

export class Engine {
  constructor(canvas, bus) {
    this.canvas = canvas;
    this.bus = bus;
    this.qualityKey = 'high';
    this.quality = QUALITY_PRESETS.high;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(this.quality.pixelRatio);
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.info.autoReset = false;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c0d12);
    this.scene.fog = new THREE.FogExp2(0x161922, 0.0085);

    this.camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.4, 340);

    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.32,
      0.45,
      0.88
    );
    this.outputPass = new OutputPass();

    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);

    this.updatables = [];
    this._lastTime = performance.now();
    this._running = false;
    this._fpsFrames = 0;
    this._fpsAccum = 0;
    this.currentFPS = 60;

    window.addEventListener('resize', () => this.resize());
  }

  register(fn) {
    this.updatables.push(fn);
  }

  setQuality(key) {
    if (!QUALITY_PRESETS[key]) return;
    this.qualityKey = key;
    this.quality = QUALITY_PRESETS[key];
    this.renderer.setPixelRatio(this.quality.pixelRatio);
    this.bloomPass.enabled = this.quality.bloom;
    this.resize();
    this.bus.emit('quality:changed', { key, preset: this.quality });
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloomPass.resolution.set(w, h);
  }

  start() {
    if (this._running) return;
    this._running = true;
    this._lastTime = performance.now();
    const tick = (now) => {
      if (!this._running) return;
      requestAnimationFrame(tick);
      const dt = Math.min((now - this._lastTime) / 1000, 0.08);
      this._lastTime = now;
      const elapsed = now * 0.001;

      for (let i = 0; i < this.updatables.length; i++) {
        this.updatables[i](dt, elapsed);
      }

      this.renderer.info.reset();
      if (this.quality.bloom) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      this._fpsFrames++;
      this._fpsAccum += dt;
      if (this._fpsAccum >= 0.5) {
        this.currentFPS = Math.round(this._fpsFrames / this._fpsAccum);
        this._fpsFrames = 0;
        this._fpsAccum = 0;
        this.bus.emit('engine:stats', {
          fps: this.currentFPS,
          calls: this.renderer.info.render.calls,
          triangles: this.renderer.info.render.triangles
        });
      }
    };
    requestAnimationFrame(tick);
  }
}
