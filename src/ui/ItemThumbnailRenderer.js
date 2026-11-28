import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { loadCachedGltf } from '../hero/HeroAssembler.js';

/**
 * Gera miniaturas 3D coloridas e com fundo transparente (PNG dataURL 96×96)
 * diretamente dos modelos reais (.glb/.gltf) de armas, escudos, armaduras,
 * anéis, amuletos, poções e pergaminhos usando o único WebGLRenderer do jogo.
 *
 * Cada templateId é renderizado no máximo uma vez por sessão e mantido em cache.
 */
export class ItemThumbnailRenderer {
  constructor(renderer) {
    this.renderer = renderer;
    this.size = 96;
    this.cache = new Map();
    this._pending = new Map();
    this._clearCol = new THREE.Color();

    this.scene = new THREE.Scene();
    this.scene.background = null;

    const hemi = new THREE.HemisphereLight(0xfff4e0, 0x3b2f2a, 1.35);
    const key = new THREE.DirectionalLight(0xffe9c8, 1.9);
    key.position.set(2.2, 2.8, 3.0);
    const rim = new THREE.DirectionalLight(0x98b8ea, 1.15);
    rim.position.set(-2.4, 1.6, -2.2);
    this.scene.add(hemi, key, rim);

    this.camera = new THREE.PerspectiveCamera(32, 1, 0.05, 30);
    this._canvas = null;
    this._ctx = null;
    this._imgData = null;
    this._pixels = null;
    this._rt = null;
  }

  getThumbnail(templateId) {
    return this.cache.get(templateId) || null;
  }

  has3DModel(item) {
    if (!item) return false;
    return Boolean(item.assetFile || (Array.isArray(item.visualParts) && item.visualParts.length > 0));
  }

  requestThumbnail(item, onReady) {
    if (!item || !this.renderer || !this.has3DModel(item)) return;
    const tplId = item.templateId || item.id;
    if (this.cache.has(tplId)) {
      onReady?.(tplId, this.cache.get(tplId));
      return;
    }
    if (this._pending.has(tplId)) {
      if (onReady) this._pending.get(tplId).push(onReady);
      return;
    }

    const callbacks = onReady ? [onReady] : [];
    this._pending.set(tplId, callbacks);
    const url = item.assetFile || item.visualParts[0];

    loadCachedGltf(url)
      .then((gltf) => {
        const dataUrl = this._renderGltf(item, gltf);
        if (dataUrl) {
          this.cache.set(tplId, dataUrl);
          for (const cb of this._pending.get(tplId) || []) cb(tplId, dataUrl);
        }
      })
      .catch(() => {
        // mantém ícone fallback se o GLTF falhar
      })
      .finally(() => {
        this._pending.delete(tplId);
      });
  }

  _ensureBuffers() {
    if (this._rt) return;
    const s = this.size;
    this._rt = new THREE.WebGLRenderTarget(s, s, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat
    });
    this._canvas = document.createElement('canvas');
    this._canvas.width = s;
    this._canvas.height = s;
    this._ctx = this._canvas.getContext('2d');
    this._imgData = this._ctx.createImageData(s, s);
    this._pixels = new Uint8Array(s * s * 4);
  }

  _renderGltf(item, gltf) {
    if (!this.renderer || !gltf?.scene) return null;
    this._ensureBuffers();

    const isSkinned = Boolean(Array.isArray(item.visualParts) && item.visualParts.length > 0);
    const model = isSkinned ? SkeletonUtils.clone(gltf.scene) : gltf.scene.clone(true);
    model.traverse((o) => {
      if (o.isMesh || o.isSkinnedMesh) {
        o.frustumCulled = false;
      }
    });

    const holder = new THREE.Group();
    holder.add(model);
    this.scene.add(holder);
    holder.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(model);
    if (box.isEmpty()) {
      this.scene.remove(holder);
      return null;
    }

    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.01);

    // Normaliza o objeto para ~1.5 unidades centrado na origem
    const normScale = 1.5 / maxDim;
    model.position.sub(center);
    holder.scale.setScalar(normScale);

    // Ângulo clássico de inventário ARPG conforme categoria
    if (item.category === 'weapon') {
      holder.rotation.set(0.18, 0.42, -0.52);
    } else if (item.category === 'shield') {
      holder.rotation.set(0.12, 0.45, 0.08);
    } else if (item.category === 'armor') {
      holder.rotation.set(0.12, 0.35, 0);
    } else if (item.category === 'accessory') {
      holder.rotation.set(0.45, 0.4, 0.15);
    } else {
      holder.rotation.set(0.2, 0.45, 0.08);
    }

    holder.updateMatrixWorld(true);
    const framedBox = new THREE.Box3().setFromObject(holder);
    const framedCenter = new THREE.Vector3();
    const sphere = new THREE.Sphere();
    framedBox.getCenter(framedCenter);
    framedBox.getBoundingSphere(sphere);

    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const dist = Math.max(1.8, (sphere.radius / Math.sin(fovRad * 0.5)) * 1.12);
    this.camera.position.set(framedCenter.x, framedCenter.y + sphere.radius * 0.06, framedCenter.z + dist);
    this.camera.lookAt(framedCenter);
    this.camera.updateProjectionMatrix();

    const prevTarget = this.renderer.getRenderTarget();
    const prevAutoClear = this.renderer.autoClear;
    const prevShadow = this.renderer.shadowMap.enabled;
    this.renderer.getClearColor(this._clearCol);
    const prevAlpha = this.renderer.getClearAlpha();

    this.renderer.autoClear = true;
    this.renderer.shadowMap.enabled = false;
    this.renderer.setRenderTarget(this._rt);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.clear(true, true, true);
    this.renderer.render(this.scene, this.camera);
    this.renderer.readRenderTargetPixels(this._rt, 0, 0, this.size, this.size, this._pixels);

    this.renderer.setRenderTarget(prevTarget);
    this.renderer.setClearColor(this._clearCol, prevAlpha);
    this.renderer.autoClear = prevAutoClear;
    this.renderer.shadowMap.enabled = prevShadow;

    const rowBytes = this.size * 4;
    const dst = this._imgData.data;
    for (let y = 0; y < this.size; y++) {
      const srcOff = (this.size - 1 - y) * rowBytes;
      dst.set(this._pixels.subarray(srcOff, srcOff + rowBytes), y * rowBytes);
    }
    this._ctx.putImageData(this._imgData, 0, 0);

    this.scene.remove(holder);
    return this._canvas.toDataURL('image/png');
  }

  dispose() {
    if (this._rt) {
      this._rt.dispose();
      this._rt = null;
    }
    this.cache.clear();
  }
}
