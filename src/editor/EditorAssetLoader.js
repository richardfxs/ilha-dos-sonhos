import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { editorAssetRegistry } from './EditorAssetCatalog.js';

/**
 * Carregador unificado de modelos 3D, gerador de miniaturas e prévia 3D ao vivo
 * para o Editor de Mundo.
 *
 * - Reutiliza o AssetManager existente para os 40 modelos vinish.dev / Shuriken Studio.
 * - Reutiliza cache de GLTFLoader para todos os modelos GLB/glTF do projeto e futuros imports.
 * - Reutiliza o único WebGLRenderer do jogo (sem abrir contextos WebGL adicionais).
 */
export class EditorAssetLoader {
  constructor(renderer, assetManager) {
    this.renderer = renderer;
    this.assetManager = assetManager;
    this.gltfLoader = new GLTFLoader();

    this.rawCache = new Map();       // url -> Promise<GLTF>
    this.templateCache = new Map();  // assetId -> THREE.Group (normalizado: X/Z centralizado, minY = 0)
    this._templatePromises = new Map(); // assetId -> Promise<THREE.Group> (evita carregamentos duplicados concorrentes)
    this.thumbnailCache = new Map(); // assetId -> dataURL

    this._thumbQueue = [];
    this._thumbPending = new Map();
    this._thumbSize = 96;
    this._thumbRT = null;
    this._thumbCanvas = null;
    this._thumbCtx = null;
    this._thumbImgData = null;
    this._thumbPixels = null;

    this._clearCol = new THREE.Color();

    // Cena de estúdio para miniaturas e prévia 3D
    this.studioScene = new THREE.Scene();
    this.studioScene.background = null;
    const hemi = new THREE.HemisphereLight(0xfff4e0, 0x2e2a35, 1.45);
    const key = new THREE.DirectionalLight(0xffe7c2, 2.0);
    key.position.set(3.2, 4.5, 3.6);
    const rim = new THREE.DirectionalLight(0x88b4e8, 1.15);
    rim.position.set(-3.0, 2.2, -2.8);
    this.studioScene.add(hemi, key, rim);

    this.studioCamera = new THREE.PerspectiveCamera(34, 1, 0.05, 120);

    // Prévia interativa (renderizada em WebGLRenderTarget e copiada para o canvas 2D da UI)
    this._previewW = 240;
    this._previewH = 160;
    this._previewRT = null;
    this._previewPixels = null;
    this._previewImgData = null;
    this._previewTargetCanvas = null;
    this._previewTargetCtx = null;
    this._previewModel = null;
    this._previewAssetId = null;
    this._previewYaw = 0.55;
    this._previewPitch = 0.28;
    this._previewDirty = false;
  }

  _loadRawGltf(url) {
    if (this.rawCache.has(url)) return this.rawCache.get(url);
    const p = this.gltfLoader.loadAsync(url).catch((err) => {
      this.rawCache.delete(url);
      throw err;
    });
    this.rawCache.set(url, p);
    return p;
  }

  /**
   * Retorna um template normalizado (pivô X/Z centralizado, minY = 0, escala padrão aplicada)
   * reutilizando o AssetManager quando o asset faz parte do ASSET_CATALOG original.
   */
  async loadTemplate(assetId) {
    if (this.templateCache.has(assetId)) {
      return this.templateCache.get(assetId);
    }
    if (this._templatePromises.has(assetId)) {
      return this._templatePromises.get(assetId);
    }

    const promise = this._buildTemplateAsync(assetId).finally(() => {
      this._templatePromises.delete(assetId);
    });
    this._templatePromises.set(assetId, promise);
    return promise;
  }

  async _buildTemplateAsync(assetId) {
    const entry = editorAssetRegistry.getById(assetId);
    if (!entry) throw new Error(`Asset não encontrado no catálogo do editor: ${assetId}`);

    let wrapper = null;

    // 1. Reutiliza pipeline do AssetManager + ModelOptimizer para os 40 modelos originais (incluindo peças de kits)
    if (entry.catalogKey && this.assetManager) {
      const pieceName = entry.piece || null;
      const tKey = `${entry.catalogKey}::${pieceName || 'full'}::std`;
      if (!this.assetManager.templateCache.has(tKey)) {
        await this.assetManager.loadRaw(entry.catalogKey);
      }
      const existingTpl = this.assetManager._buildTemplate(entry.catalogKey, { piece: pieceName });
      wrapper = existingTpl.clone(true);
      wrapper.userData.footprint = existingTpl.userData.footprint
        ? { ...existingTpl.userData.footprint }
        : this._computeFootprint(wrapper);
    } else {
      // 2. Carrega qualquer GLB/glTF (KayKit, Quaternius, futuros pacotes importados)
      const gltf = await this._loadRawGltf(entry.url);
      const clone = entry.isRigged
        ? SkeletonUtils.clone(gltf.scene)
        : gltf.scene.clone(true);

      // Remove luzes embutidas de GLB/glTF
      const lights = [];
      clone.traverse((o) => {
        if (o.isLight) lights.push(o);
        if (o.isMesh || o.isSkinnedMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          if (o.isSkinnedMesh) o.frustumCulled = false;
        }
      });
      for (const l of lights) l.parent?.remove(l);

      wrapper = new THREE.Group();
      wrapper.name = entry.id;
      const scale = entry.defaultScale || 1.0;
      clone.scale.setScalar(scale);
      clone.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(clone);
      if (!box.isEmpty()) {
        const center = new THREE.Vector3();
        const size = new THREE.Vector3();
        box.getCenter(center);
        box.getSize(size);
        clone.position.x -= center.x;
        clone.position.z -= center.z;
        clone.position.y -= box.min.y;
        wrapper.userData.footprint = {
          halfW: Math.max(0.35, size.x * 0.5),
          halfD: Math.max(0.35, size.z * 0.5),
          height: Math.max(0.5, size.y)
        };
      } else {
        wrapper.userData.footprint = { halfW: 0.75, halfD: 0.75, height: 1.5 };
      }

      wrapper.add(clone);
    }

    if (!wrapper.userData.footprint.height) {
      const b = new THREE.Box3().setFromObject(wrapper);
      wrapper.userData.footprint.height = b.isEmpty() ? 2.0 : Math.max(0.5, b.max.y - b.min.y);
    }

    this.templateCache.set(assetId, wrapper);
    return wrapper;
  }

  _computeFootprint(obj) {
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    if (box.isEmpty()) return { halfW: 1.0, halfD: 1.0, height: 2.0 };
    const size = new THREE.Vector3();
    box.getSize(size);
    return {
      halfW: Math.max(0.35, size.x * 0.5),
      halfD: Math.max(0.35, size.z * 0.5),
      height: Math.max(0.5, size.y)
    };
  }

  /**
   * Cria uma instância clonada pronta para colocação no mundo, preservando recursos
   * de geometria e materiais compartilhados sempre que possível.
   */
  async createInstance(assetId) {
    const entry = editorAssetRegistry.getById(assetId);
    const tpl = await this.loadTemplate(assetId);
    const inst = entry?.isRigged ? SkeletonUtils.clone(tpl) : tpl.clone(true);
    inst.userData.footprint = { ...tpl.userData.footprint };
    inst.traverse((o) => {
      if (o.isSkinnedMesh) o.frustumCulled = false;
    });
    return inst;
  }

  // =========================================================================
  // MINIATURAS 3D SOB DEMANDA (Lazy Queue)
  // =========================================================================
  getThumbnail(assetId) {
    return this.thumbnailCache.get(assetId) || null;
  }

  requestThumbnail(assetId, onReady) {
    if (this.thumbnailCache.has(assetId)) {
      onReady?.(assetId, this.thumbnailCache.get(assetId));
      return;
    }
    if (this._thumbPending.has(assetId)) {
      if (onReady) this._thumbPending.get(assetId).push(onReady);
      return;
    }
    this._thumbPending.set(assetId, onReady ? [onReady] : []);
    this._thumbQueue.push(assetId);
  }

  /**
   * Processa no máximo 1 miniatura por chamada para manter 60 FPS no viewport.
   */
  processThumbnailQueue() {
    if (this._thumbQueue.length === 0 || this._thumbBusy) return;
    const assetId = this._thumbQueue.shift();
    if (this.thumbnailCache.has(assetId)) {
      const dataUrl = this.thumbnailCache.get(assetId);
      for (const cb of this._thumbPending.get(assetId) || []) cb(assetId, dataUrl);
      this._thumbPending.delete(assetId);
      return;
    }

    this._thumbBusy = true;
    this.loadTemplate(assetId)
      .then((tpl) => {
        const dataUrl = this._renderThumbnail(tpl);
        if (dataUrl) {
          this.thumbnailCache.set(assetId, dataUrl);
          for (const cb of this._thumbPending.get(assetId) || []) cb(assetId, dataUrl);
        }
      })
      .catch(() => {
        // Mantém placeholder na UI se algum modelo falhar
      })
      .finally(() => {
        this._thumbPending.delete(assetId);
        this._thumbBusy = false;
      });
  }

  _ensureThumbBuffers() {
    if (this._thumbRT) return;
    const s = this._thumbSize;
    this._thumbRT = new THREE.WebGLRenderTarget(s, s, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat
    });
    this._thumbCanvas = document.createElement('canvas');
    this._thumbCanvas.width = s;
    this._thumbCanvas.height = s;
    this._thumbCtx = this._thumbCanvas.getContext('2d');
    this._thumbImgData = this._thumbCtx.createImageData(s, s);
    this._thumbPixels = new Uint8Array(s * s * 4);
  }

  _renderThumbnail(template) {
    if (!this.renderer || !template) return null;
    this._ensureThumbBuffers();

    const holder = this._buildNormalizedPreviewHolder(template, 0.55, 0.25);
    if (!holder) return null;

    // Remove temporariamente modelo da prévia se estiver montado na mesma studioScene
    if (this._previewModel) this._previewModel.visible = false;
    this.studioScene.add(holder);

    const s = this._thumbSize;
    this.studioCamera.aspect = 1;
    this._frameCameraOnHolder(holder, 1.18);

    this._renderStudioToTarget(this._thumbRT, this._thumbPixels, s, s, 0x000000, 0);

    this.studioScene.remove(holder);
    if (this._previewModel) this._previewModel.visible = true;

    this._blitPixelsToCanvas(this._thumbPixels, this._thumbImgData, this._thumbCtx, s, s);
    return this._thumbCanvas.toDataURL('image/png');
  }

  // =========================================================================
  // PRÉVIA 3D INTERATIVA DO MODELO SELECIONADO
  // =========================================================================
  attachPreviewCanvas(canvas) {
    this._previewTargetCanvas = canvas;
    if (!canvas) return;
    this._previewW = canvas.width || 240;
    this._previewH = canvas.height || 160;
    this._previewTargetCtx = canvas.getContext('2d');
    if (this._previewRT) {
      this._previewRT.dispose();
      this._previewRT = null;
    }
    this._previewRT = new THREE.WebGLRenderTarget(this._previewW, this._previewH, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat
    });
    this._previewPixels = new Uint8Array(this._previewW * this._previewH * 4);
    this._previewImgData = this._previewTargetCtx.createImageData(this._previewW, this._previewH);
    this._previewDirty = true;
  }

  async setPreviewAsset(assetId) {
    this._previewAssetId = assetId;
    if (this._previewModel) {
      this.studioScene.remove(this._previewModel);
      this._previewModel = null;
    }
    if (!assetId) {
      if (this._previewTargetCtx) {
        this._previewTargetCtx.clearRect(0, 0, this._previewW, this._previewH);
      }
      return;
    }

    const tpl = await this.loadTemplate(assetId);
    if (this._previewAssetId !== assetId) return; // Troca concorrente

    const holder = this._buildNormalizedPreviewHolder(tpl, this._previewYaw, this._previewPitch);
    if (!holder) return;
    this._previewModel = holder;
    this.studioScene.add(holder);
    this._previewDirty = true;
  }

  rotatePreview(dyaw, dpitch = 0) {
    this._previewYaw += dyaw;
    this._previewPitch = THREE.MathUtils.clamp(this._previewPitch + dpitch, -0.5, 0.9);
    if (this._previewModel) {
      this._previewModel.rotation.set(this._previewPitch, this._previewYaw, 0);
      this._previewDirty = true;
    }
  }

  renderPreviewIfNeeded(dt = 0, autoSpin = true) {
    if (!this._previewModel || !this._previewTargetCtx || !this._previewRT) return;
    if (autoSpin) {
      this._previewYaw += dt * 0.55;
      this._previewModel.rotation.set(this._previewPitch, this._previewYaw, 0);
      this._previewDirty = true;
    }
    if (!this._previewDirty) return;
    this._previewDirty = false;

    this.studioCamera.aspect = this._previewW / this._previewH;
    this._frameCameraOnHolder(this._previewModel, 1.24);
    this._renderStudioToTarget(
      this._previewRT,
      this._previewPixels,
      this._previewW,
      this._previewH,
      0x141720,
      1
    );
    this._blitPixelsToCanvas(
      this._previewPixels,
      this._previewImgData,
      this._previewTargetCtx,
      this._previewW,
      this._previewH
    );
  }

  // =========================================================================
  // UTILITÁRIOS INTERNOS DE RENDERIZAÇÃO
  // =========================================================================
  _buildNormalizedPreviewHolder(template, yaw, pitch) {
    const model = SkeletonUtils.clone(template);
    model.traverse((o) => {
      if (o.isMesh || o.isSkinnedMesh) {
        o.frustumCulled = false;
      }
    });

    const holder = new THREE.Group();
    holder.add(model);
    holder.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(model);
    if (box.isEmpty()) return null;

    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.01);
    const normScale = 1.6 / maxDim;

    model.position.sub(center);
    holder.scale.setScalar(normScale);
    holder.rotation.set(pitch, yaw, 0);
    return holder;
  }

  _frameCameraOnHolder(holder, padding = 1.2) {
    holder.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(holder);
    const center = new THREE.Vector3();
    const sphere = new THREE.Sphere();
    box.getCenter(center);
    box.getBoundingSphere(sphere);

    const fovRad = THREE.MathUtils.degToRad(this.studioCamera.fov);
    const dist = Math.max(1.8, (sphere.radius / Math.sin(fovRad * 0.5)) * padding);
    this.studioCamera.position.set(center.x, center.y + sphere.radius * 0.14, center.z + dist);
    this.studioCamera.lookAt(center);
    this.studioCamera.updateProjectionMatrix();
  }

  _renderStudioToTarget(rt, pixelBuffer, w, h, clearHex, clearAlpha) {
    const prevTarget = this.renderer.getRenderTarget();
    const prevAutoClear = this.renderer.autoClear;
    const prevShadow = this.renderer.shadowMap.enabled;
    this.renderer.getClearColor(this._clearCol);
    const prevAlpha = this.renderer.getClearAlpha();

    this.renderer.autoClear = true;
    this.renderer.shadowMap.enabled = false;
    this.renderer.setRenderTarget(rt);
    this.renderer.setClearColor(clearHex, clearAlpha);
    this.renderer.clear(true, true, true);
    this.renderer.render(this.studioScene, this.studioCamera);
    this.renderer.readRenderTargetPixels(rt, 0, 0, w, h, pixelBuffer);

    this.renderer.setRenderTarget(prevTarget);
    this.renderer.setClearColor(this._clearCol, prevAlpha);
    this.renderer.autoClear = prevAutoClear;
    this.renderer.shadowMap.enabled = prevShadow;
  }

  _blitPixelsToCanvas(pixels, imgData, ctx, w, h) {
    const rowBytes = w * 4;
    const dst = imgData.data;
    for (let y = 0; y < h; y++) {
      const srcOff = (h - 1 - y) * rowBytes;
      dst.set(pixels.subarray(srcOff, srcOff + rowBytes), y * rowBytes);
    }
    ctx.putImageData(imgData, 0, 0);
  }
}
