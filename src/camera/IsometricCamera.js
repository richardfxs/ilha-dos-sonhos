import * as THREE from 'three';
import { clamp } from '../world/Noise.js';

export class IsometricCamera {
  constructor(camera, bus) {
    this.camera = camera;
    this.bus = bus;

    this.azimuth = Math.PI * 0.25; // 45 graus isométrico clássico
    this.pitchDeg = 44;
    this.distance = 22;

    this.targetAzimuth = this.azimuth;
    this.targetPitchDeg = this.pitchDeg;
    this.targetDistance = this.distance;

    this.followTarget = new THREE.Vector3(0, 6, 24);
    this.lookAtPoint = new THREE.Vector3(0, 6, 24);
    this.previewOverride = null;

    this.bus.on('camera:orbit', ({ dx, dy }) => {
      this.targetAzimuth -= dx * 0.0065;
      this.targetPitchDeg = clamp(this.targetPitchDeg + dy * 0.22, 24, 68);
      this.bus.emit('camera:uiSync', {
        pitch: Math.round(this.targetPitchDeg),
        distance: Math.round(this.targetDistance)
      });
    });

    this.bus.on('camera:zoom', (delta) => {
      this.targetDistance = clamp(this.targetDistance + delta, 11, 42);
      this.bus.emit('camera:uiSync', {
        pitch: Math.round(this.targetPitchDeg),
        distance: Math.round(this.targetDistance)
      });
    });

    this.bus.on('camera:setPitch', (deg) => {
      this.targetPitchDeg = clamp(deg, 24, 68);
    });

    this.bus.on('camera:setDistance', (dist) => {
      this.targetDistance = clamp(dist, 11, 42);
    });

    this.bus.on('camera:reset', () => {
      this.targetAzimuth = Math.PI * 0.25;
      this.targetPitchDeg = 44;
      this.targetDistance = 22;
      this.bus.emit('camera:uiSync', { pitch: 44, distance: 22 });
    });
  }

  setPreviewOverride(position, lookAt) {
    this.previewOverride = {
      position: position.clone(),
      lookAt: lookAt.clone()
    };
    this.camera.position.copy(this.previewOverride.position);
    this.camera.lookAt(this.previewOverride.lookAt);
  }

  clearPreviewOverride() {
    this.previewOverride = null;
    this._applyTransform();
  }

  snapTo(pos) {
    this.followTarget.copy(pos);
    this.lookAtPoint.copy(pos);
    this._applyTransform();
  }

  update(dt, playerPos) {
    if (this.previewOverride) {
      this.camera.position.copy(this.previewOverride.position);
      this.camera.lookAt(this.previewOverride.lookAt);
      return;
    }
    const smooth = 1 - Math.exp(-9 * dt);
    this.azimuth += (this.targetAzimuth - this.azimuth) * smooth;
    this.pitchDeg += (this.targetPitchDeg - this.pitchDeg) * smooth;
    this.distance += (this.targetDistance - this.distance) * smooth;

    this.followTarget.lerp(playerPos, 1 - Math.exp(-8 * dt));
    this.lookAtPoint.set(this.followTarget.x, this.followTarget.y + 1.25, this.followTarget.z);
    this._applyTransform();
  }

  _applyTransform() {
    const pitch = THREE.MathUtils.degToRad(this.pitchDeg);
    const horiz = Math.cos(pitch) * this.distance;
    const vert = Math.sin(pitch) * this.distance;

    const cx = this.lookAtPoint.x + Math.sin(this.azimuth) * horiz;
    const cy = this.lookAtPoint.y + vert;
    const cz = this.lookAtPoint.z + Math.cos(this.azimuth) * horiz;

    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(this.lookAtPoint);
  }
}
