import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

/**
 * Captura retratos reais de rosto/busto diretamente do modelo 3D de cada NPC
 * usando o renderer existente em um WebGLRenderTarget (com cache por ID).
 */
export class PortraitRenderer {
  constructor(renderer) {
    this.renderer = renderer;
    this.width = 192;
    this.height = 224;
    this.cache = new Map();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x161216);

    const hemi = new THREE.HemisphereLight(0x6d6378, 0x261d17, 1.3);
    const keyLight = new THREE.DirectionalLight(0xffd2a1, 2.5);
    keyLight.position.set(1.6, 2.2, 2.4);
    const rimLight = new THREE.DirectionalLight(0x88a8dc, 1.35);
    rimLight.position.set(-1.8, 1.8, -1.5);
    this.scene.add(hemi, keyLight, rimLight);

    this.camera = new THREE.PerspectiveCamera(26, this.width / this.height, 0.05, 12);
    this._clearCol = new THREE.Color();
  }

  capturePortrait(npcId, sourceObject3D) {
    if (this.cache.has(npcId)) {
      return this.cache.get(npcId);
    }
    if (!this.renderer || !sourceObject3D) return null;

    const clone = SkeletonUtils.clone(sourceObject3D);
    clone.position.set(0, 0, 0);
    clone.rotation.set(0, 0, 0);
    clone.scale.set(1, 1, 1);
    clone.traverse((o) => {
      if (o.isMesh || o.isSkinnedMesh) {
        o.frustumCulled = false;
      }
    });
    this.scene.add(clone);
    clone.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const h = Math.max(size.y, 1.2);
    const targetY = box.min.y + h * 0.83;
    const dist = h * 0.68;

    this.camera.position.set(center.x + dist * 0.24, targetY + 0.03, center.z + dist);
    this.camera.lookAt(center.x, targetY, center.z);
    this.camera.updateProjectionMatrix();

    const rt = new THREE.WebGLRenderTarget(this.width, this.height, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat
    });

    const prevTarget = this.renderer.getRenderTarget();
    const prevAutoClear = this.renderer.autoClear;
    const prevShadow = this.renderer.shadowMap.enabled;
    this.renderer.getClearColor(this._clearCol);
    const prevAlpha = this.renderer.getClearAlpha();

    this.renderer.autoClear = true;
    this.renderer.shadowMap.enabled = false;
    this.renderer.setRenderTarget(rt);
    this.renderer.setClearColor(0x161216, 1);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);

    const pixels = new Uint8Array(this.width * this.height * 4);
    this.renderer.readRenderTargetPixels(rt, 0, 0, this.width, this.height, pixels);

    this.renderer.setRenderTarget(prevTarget);
    this.renderer.setClearColor(this._clearCol, prevAlpha);
    this.renderer.autoClear = prevAutoClear;
    this.renderer.shadowMap.enabled = prevShadow;

    // Desfaz inversão vertical do buffer WebGL em um canvas 2D
    const canvas = document.createElement('canvas');
    canvas.width = this.width;
    canvas.height = this.height;
    const ctx = canvas.getContext('2d');
    const imgData = ctx.createImageData(this.width, this.height);
    const rowBytes = this.width * 4;
    for (let y = 0; y < this.height; y++) {
      const srcOff = (this.height - 1 - y) * rowBytes;
      const dstOff = y * rowBytes;
      imgData.data.set(pixels.subarray(srcOff, srcOff + rowBytes), dstOff);
    }
    ctx.putImageData(imgData, 0, 0);

    const dataUrl = canvas.toDataURL('image/png');
    this.cache.set(npcId, dataUrl);

    this.scene.remove(clone);
    rt.dispose();

    return dataUrl;
  }

  dispose() {
    this.cache.clear();
  }
}
