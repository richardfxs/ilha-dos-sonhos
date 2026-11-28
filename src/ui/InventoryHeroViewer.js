import * as THREE from 'three';
import { HERO_STARTER_LOADOUT, buildPlayableHero } from '../hero/HeroAssembler.js';

/**
 * Visualizador 3D ao vivo do protagonista integrado diretamente ao painel de
 * Inventário/Equipamento. Reutiliza o único WebGLRenderer do jogo, o cache de
 * assets do HeroAssembler e o mesmo estado de equipamentos do jogador real.
 *
 * Pausa totalmente e libera o WebGLRenderTarget quando o inventário é fechado.
 */
export class InventoryHeroViewer {
  constructor(renderer, bus, inventorySystem) {
    this.renderer = renderer;
    this.bus = bus;
    this.inventory = inventorySystem;

    this.width = 230;
    this.height = 350;
    this.active = false;
    this.canvas = null;
    this.ctx2d = null;
    this.imgData = null;
    this.pixels = null;
    this.rt = null;

    this.hero = null;
    this._loadingPromise = null;
    this._yaw = 0.22;
    this._dragging = false;
    this._lastX = 0;
    this._renderAccum = 0;
    this._clearCol = new THREE.Color();

    this.scene = new THREE.Scene();
    this.scene.background = null; // Fundo transparente sobre gradiente radial quente de estúdio

    // Iluminação de estúdio dark-fantasy equilibrada da cabeça aos pés (sem estourar o rosto)
    const hemi = new THREE.HemisphereLight(0xd9d2c8, 0x4f4238, 1.25);
    const key = new THREE.DirectionalLight(0xffe7c8, 1.45);
    key.position.set(2.4, 2.8, 3.2);
    const rim = new THREE.DirectionalLight(0x9ab4d8, 1.0);
    rim.position.set(-2.4, 2.0, -2.2);
    const lowFill = new THREE.DirectionalLight(0xd8c2a6, 0.58);
    lowFill.position.set(0.2, 0.65, 2.6);
    this.scene.add(hemi, key, rim, lowFill);

    // Pedestal de pedra quente com aro dourado sob os pés do herói
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.64, 0.74, 0.08, 32),
      new THREE.MeshStandardMaterial({ color: 0x463c37, roughness: 0.85, metalness: 0.16 })
    );
    pedestal.position.y = -0.04;
    this.scene.add(pedestal);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.57, 0.63, 32),
      new THREE.MeshBasicMaterial({ color: 0xcfa45a, side: THREE.DoubleSide, transparent: true, opacity: 0.68 })
    );
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.y = 0.004;
    this.scene.add(ring);

    // Enquadramento completo da cabeça às botas com folga superior e inferior
    this.camera = new THREE.PerspectiveCamera(28, this.width / this.height, 0.1, 16);
    this.camera.position.set(0, 1.02, 4.35);
    this.camera.lookAt(0, 0.92, 0);

    if (this.bus) {
      this.bus.on('equipment:changed', ({ equipped }) => {
        if (this.hero) {
          this.hero.applyEquipment(equipped || this.inventory?.getEquippedMap() || {});
        }
      });
    }
  }

  attachCanvas(canvasEl) {
    this.canvas = canvasEl;
    if (!canvasEl) return;
    canvasEl.width = this.width;
    canvasEl.height = this.height;
    this.ctx2d = canvasEl.getContext('2d');
    this.imgData = this.ctx2d.createImageData(this.width, this.height);
    this.pixels = new Uint8Array(this.width * this.height * 4);

    canvasEl.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this._dragging = true;
      this._lastX = e.clientX;
    });
    window.addEventListener('pointermove', (e) => {
      if (!this._dragging || !this.active) return;
      const dx = e.clientX - this._lastX;
      this._lastX = e.clientX;
      this._yaw += dx * 0.012;
      if (this.hero?.root) this.hero.root.rotation.y = this._yaw;
    });
    window.addEventListener('pointerup', () => {
      this._dragging = false;
    });
  }

  async _ensureHeroLoaded() {
    if (this.hero) return this.hero;
    if (!this._loadingPromise) {
      this._loadingPromise = buildPlayableHero(HERO_STARTER_LOADOUT).then(async (hero) => {
        hero.root.position.set(0, 0, 0);
        hero.root.rotation.y = this._yaw;
        this.scene.add(hero.root);
        const idle = hero.actions.idle_loop || hero.actions.idle_shield_loop || Object.values(hero.actions)[0];
        if (idle) idle.reset().play();
        this.hero = hero;
        await hero.applyEquipment(this.inventory?.getEquippedMap() || {});
        return hero;
      });
    }
    return this._loadingPromise;
  }

  async resume() {
    this.active = true;
    this._renderAccum = 1;
    if (!this.rt) {
      this.rt = new THREE.WebGLRenderTarget(this.width, this.height, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat
      });
    }
    const hero = await this._ensureHeroLoaded();
    if (hero && this.active) {
      await hero.applyEquipment(this.inventory?.getEquippedMap() || {});
      this._renderOnce();
    }
  }

  pause() {
    this.active = false;
    this._dragging = false;
    if (this.rt) {
      this.rt.dispose();
      this.rt = null;
    }
  }

  _renderOnce() {
    if (!this.renderer || !this.rt || !this.ctx2d || !this.hero) return;

    const prevTarget = this.renderer.getRenderTarget();
    const prevAutoClear = this.renderer.autoClear;
    const prevShadow = this.renderer.shadowMap.enabled;
    this.renderer.getClearColor(this._clearCol);
    const prevAlpha = this.renderer.getClearAlpha();

    this.renderer.autoClear = true;
    this.renderer.shadowMap.enabled = false;
    this.renderer.setRenderTarget(this.rt);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.clear(true, true, true);
    this.renderer.render(this.scene, this.camera);
    this.renderer.readRenderTargetPixels(this.rt, 0, 0, this.width, this.height, this.pixels);

    this.renderer.setRenderTarget(prevTarget);
    this.renderer.setClearColor(this._clearCol, prevAlpha);
    this.renderer.autoClear = prevAutoClear;
    this.renderer.shadowMap.enabled = prevShadow;

    const rowBytes = this.width * 4;
    const dst = this.imgData.data;
    for (let y = 0; y < this.height; y++) {
      const srcOff = (this.height - 1 - y) * rowBytes;
      dst.set(this.pixels.subarray(srcOff, srcOff + rowBytes), y * rowBytes);
    }
    this.ctx2d.putImageData(this.imgData, 0, 0);
  }

  update(dt) {
    if (!this.active || !this.hero) return;
    this.hero.mixer?.update(dt);
    this._renderAccum += dt;
    if (this._renderAccum >= 0.033) {
      this._renderAccum = 0;
      this._renderOnce();
    }
  }
}
