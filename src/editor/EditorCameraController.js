import * as THREE from 'three';
import { getTerrainHeight } from '../world/TerrainHeight.js';
import { WORLD_HALF } from '../regions/RegionConfig.js';

/**
 * Controlador de câmera dedicado ao Editor de Mundo 3D.
 *
 * - Suporta modo Órbita (perspectiva livre) e modo Topo (planta arquitetônica).
 * - Zoom (roda do mouse), Pan (botão do meio / Shift+Dir / teclas WASD ou setas apenas no editor),
 *   Órbita (botão direito ou Alt+Esq).
 * - Salva e restaura fielmente a câmera do jogo ao entrar/sair do editor.
 */
export class EditorCameraController {
  constructor(camera, domElement) {
    this.camera = camera;
    this.dom = domElement;
    this.active = false;
    this.mode = 'orbit'; // 'orbit' | 'topdown'

    this.target = new THREE.Vector3(0, 6, 15);
    this.yaw = 0.68;
    this.pitch = 0.62; // radianos (acima do horizonte)
    this.distance = 36;
    this._savedOrbitPitch = 0.62;

    this.minDist = 4;
    this.maxDist = 260;

    this._draggingMode = null; // 'orbit' | 'pan' | null
    this._lastX = 0;
    this._lastY = 0;
    this._keys = new Set();

    // Estado da câmera do jogo salvo antes de entrar no editor
    this._savedGameCam = null;

    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    this._onWheel = this._onWheel.bind(this);
    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
  }

  activate(initialFocusPoint) {
    if (this.active) return;
    this.active = true;

    this._savedGameCam = {
      pos: this.camera.position.clone(),
      quat: this.camera.quaternion.clone(),
      near: this.camera.near,
      far: this.camera.far,
      fov: this.camera.fov
    };

    // Aumenta o alcance da câmera no editor para visão panorâmica do mundo
    this.camera.far = 900;
    this.camera.updateProjectionMatrix();

    if (initialFocusPoint) {
      this.target.set(
        initialFocusPoint.x,
        initialFocusPoint.y ?? getTerrainHeight(initialFocusPoint.x, initialFocusPoint.z),
        initialFocusPoint.z
      );
    }

    this._bindEvents();
    this._applyToCamera();
  }

  deactivate() {
    if (!this.active) return;
    this.active = false;
    this._draggingMode = null;
    this._keys.clear();
    this._unbindEvents();

    if (this._savedGameCam) {
      this.camera.position.copy(this._savedGameCam.pos);
      this.camera.quaternion.copy(this._savedGameCam.quat);
      this.camera.near = this._savedGameCam.near;
      this.camera.far = this._savedGameCam.far;
      this.camera.fov = this._savedGameCam.fov;
      this.camera.updateProjectionMatrix();
      this._savedGameCam = null;
    }
  }

  setMode(mode) {
    if (mode !== 'orbit' && mode !== 'topdown') return;
    if (this.mode === mode) return;
    if (mode === 'topdown') {
      this._savedOrbitPitch = this.pitch;
      this.pitch = 1.54; // ~88.2 graus (quase perfeitamente de cima)
      this.distance = Math.max(this.distance, 42);
    } else {
      this.pitch = THREE.MathUtils.clamp(this._savedOrbitPitch || 0.62, 0.14, 1.42);
    }
    this.mode = mode;
    this._applyToCamera();
  }

  toggleMode() {
    this.setMode(this.mode === 'orbit' ? 'topdown' : 'orbit');
    return this.mode;
  }

  focusOn(point, distance = null) {
    if (!point) return;
    this.target.set(point.x, point.y, point.z);
    if (distance !== null) {
      this.distance = THREE.MathUtils.clamp(distance, this.minDist, this.maxDist);
    }
    this._applyToCamera();
  }

  _bindEvents() {
    this.dom.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    this.dom.addEventListener('wheel', this._onWheel, { passive: false });
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
  }

  _unbindEvents() {
    this.dom.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    this.dom.removeEventListener('wheel', this._onWheel);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
  }

  _onPointerDown(e) {
    if (!this.active) return;
    // Botão do meio ou Shift+Botão Direito: pan
    if (e.button === 1 || (e.button === 2 && e.shiftKey)) {
      this._draggingMode = 'pan';
      this._lastX = e.clientX;
      this._lastY = e.clientY;
    } else if (e.button === 2 || (e.button === 0 && e.altKey)) {
      // Botão direito ou Alt+Botão Esquerdo: órbita (ou pan se em modo Topo)
      this._draggingMode = this.mode === 'topdown' ? 'pan' : 'orbit';
      this._lastX = e.clientX;
      this._lastY = e.clientY;
    }
  }

  _onPointerMove(e) {
    if (!this.active || !this._draggingMode) return;
    const dx = e.clientX - this._lastX;
    const dy = e.clientY - this._lastY;
    this._lastX = e.clientX;
    this._lastY = e.clientY;

    if (this._draggingMode === 'orbit') {
      this.yaw -= dx * 0.0065;
      this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.0055, 0.12, 1.48);
    } else if (this._draggingMode === 'pan') {
      const panSpeed = this.distance * 0.0018;
      const forwardX = -Math.sin(this.yaw);
      const forwardZ = -Math.cos(this.yaw);
      const rightX = Math.cos(this.yaw);
      const rightZ = -Math.sin(this.yaw);

      this.target.x += (-dx * rightX + dy * forwardX) * panSpeed;
      this.target.z += (-dx * rightZ + dy * forwardZ) * panSpeed;
      this._clampTarget();
    }
  }

  _onPointerUp() {
    this._draggingMode = null;
  }

  _onWheel(e) {
    if (!this.active) return;
    e.preventDefault();
    const factor = e.deltaY > 0 ? 1.12 : 0.89;
    this.distance = THREE.MathUtils.clamp(this.distance * factor, this.minDist, this.maxDist);
  }

  _onKeyDown(e) {
    if (!this.active) return;
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    this._keys.add(e.code);
  }

  _onKeyUp(e) {
    this._keys.delete(e.code);
  }

  _clampTarget() {
    const limit = WORLD_HALF - 15;
    this.target.x = THREE.MathUtils.clamp(this.target.x, -limit, limit);
    this.target.z = THREE.MathUtils.clamp(this.target.z, -limit, limit);
  }

  update(dt) {
    if (!this.active) return;

    // Pan suave com setas (ou Shift + WASD) estritamente dentro do modo editor
    let moveRight = 0;
    let moveFwd = 0;
    if (this._keys.has('ArrowRight')) moveRight += 1;
    if (this._keys.has('ArrowLeft')) moveRight -= 1;
    if (this._keys.has('ArrowUp')) moveFwd += 1;
    if (this._keys.has('ArrowDown')) moveFwd -= 1;

    if (moveRight !== 0 || moveFwd !== 0) {
      const speed = Math.max(12, this.distance * 0.85) * dt;
      const forwardX = -Math.sin(this.yaw);
      const forwardZ = -Math.cos(this.yaw);
      const rightX = Math.cos(this.yaw);
      const rightZ = -Math.sin(this.yaw);
      this.target.x += (moveRight * rightX + moveFwd * forwardX) * speed;
      this.target.z += (moveRight * rightZ + moveFwd * forwardZ) * speed;
      this._clampTarget();
      this.target.y = THREE.MathUtils.lerp(this.target.y, getTerrainHeight(this.target.x, this.target.z), Math.min(1, dt * 8));
    }

    this._applyToCamera();
  }

  _applyToCamera() {
    const horiz = Math.cos(this.pitch) * this.distance;
    const vert = Math.sin(this.pitch) * this.distance;
    this.camera.position.set(
      this.target.x + Math.sin(this.yaw) * horiz,
      this.target.y + vert,
      this.target.z + Math.cos(this.yaw) * horiz
    );
    this.camera.lookAt(this.target);
  }
}
