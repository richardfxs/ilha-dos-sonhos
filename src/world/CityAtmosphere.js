import * as THREE from 'three';
import { getTerrainHeight } from './TerrainHeight.js';
import { createSeededRng } from './Noise.js';

/**
 * Efeitos leves em shader GPU para a vida urbana de Eldoria:
 * fumaça subindo das chaminés da forja/taverna e faíscas na oficina do ferreiro.
 */
export class CityAtmosphere {
  constructor(parentGroup) {
    this.parentGroup = parentGroup;
    this.uniforms = {
      uTime: { value: 0 }
    };

    this._buildChimneySmoke();
    this._buildForgeSparks();
  }

  _buildChimneySmoke() {
    const chimneys = [
      { x: -14.0, z: -14.5, h: 6.4, spread: 0.45 }, // Oficina da forja
      { x: -13.5, z: -2.5, h: 5.2, spread: 0.38 },  // Ferraria
      { x: -12.5, z: 25.5, h: 10.6, spread: 0.5 },  // Estalagem
      { x: -30.2, z: 26.0, h: 8.6, spread: 0.45 }   // Taverna
    ];

    const perChimney = 24;
    const count = chimneys.length * perChimney;
    const positions = new Float32Array(count * 3);
    const params = new Float32Array(count * 3); // phase, speed, spread
    const rng = createSeededRng(3319);

    let ptr = 0;
    for (const c of chimneys) {
      const baseY = getTerrainHeight(c.x, c.z) + c.h;
      for (let i = 0; i < perChimney; i++) {
        positions[ptr * 3] = c.x + (rng() - 0.5) * 0.25;
        positions[ptr * 3 + 1] = baseY;
        positions[ptr * 3 + 2] = c.z + (rng() - 0.5) * 0.25;
        params[ptr * 3] = rng();
        params[ptr * 3 + 1] = 0.16 + rng() * 0.08;
        params[ptr * 3 + 2] = c.spread * (0.7 + rng() * 0.6);
        ptr++;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aParam', new THREE.BufferAttribute(params, 3));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: this.uniforms,
      vertexShader: `
        attribute vec3 aParam;
        uniform float uTime;
        varying float vLife;

        void main() {
          float life = fract(aParam.x + uTime * aParam.y);
          vLife = life;
          vec3 p = position;
          p.y += life * 6.2;
          p.x += sin(uTime * 0.8 + aParam.x * 12.0) * 0.35 * life + life * aParam.z;
          p.z += cos(uTime * 0.7 + aParam.x * 9.0) * 0.3 * life - life * 0.4;

          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp((28.0 + life * 48.0) / -mv.z, 3.0, 26.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying float vLife;
        void main() {
          vec2 d = gl_PointCoord - vec2(0.5);
          float r = dot(d, d);
          if (r > 0.25) discard;
          float soft = 1.0 - smoothstep(0.03, 0.25, r);
          float fade = sin(vLife * 3.14159) * 0.28;
          gl_FragColor = vec4(0.58, 0.56, 0.54, soft * fade);
        }
      `
    });

    this.smokePoints = new THREE.Points(geo, mat);
    this.smokePoints.name = 'Eldoria_ChimneySmoke';
    this.parentGroup.add(this.smokePoints);
  }

  _buildForgeSparks() {
    const fx = -14.0;
    const fz = -12.0;
    const fy = getTerrainHeight(fx, fz) + 1.0;
    const count = 26;
    const positions = new Float32Array(count * 3);
    const params = new Float32Array(count * 3);
    const rng = createSeededRng(7781);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = fx + (rng() - 0.5) * 1.4;
      positions[i * 3 + 1] = fy;
      positions[i * 3 + 2] = fz + (rng() - 0.5) * 1.4;
      params[i * 3] = rng();
      params[i * 3 + 1] = 0.55 + rng() * 0.45;
      params[i * 3 + 2] = rng() * 6.28;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aParam', new THREE.BufferAttribute(params, 3));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: this.uniforms,
      vertexShader: `
        attribute vec3 aParam;
        uniform float uTime;
        varying float vLife;

        void main() {
          float life = fract(aParam.x + uTime * aParam.y);
          vLife = life;
          vec3 p = position;
          p.y += life * 2.6;
          p.x += sin(uTime * 3.2 + aParam.z) * 0.28 * life;
          p.z += cos(uTime * 2.8 + aParam.z) * 0.28 * life;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp(22.0 / -mv.z, 2.0, 6.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying float vLife;
        void main() {
          vec2 d = gl_PointCoord - vec2(0.5);
          if (dot(d, d) > 0.25) discard;
          float a = (1.0 - vLife) * 0.9;
          gl_FragColor = vec4(1.0, 0.52, 0.14, a);
        }
      `
    });

    this.sparkPoints = new THREE.Points(geo, mat);
    this.sparkPoints.name = 'Eldoria_ForgeSparks';
    this.parentGroup.add(this.sparkPoints);
  }

  update(elapsed) {
    this.uniforms.uTime.value = elapsed;
  }

  dispose() {
    this.smokePoints.geometry.dispose();
    this.smokePoints.material.dispose();
    this.sparkPoints.geometry.dispose();
    this.sparkPoints.material.dispose();
  }
}
