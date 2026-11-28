import * as THREE from 'three';
import { getRegionWeights, REGION_LIST } from '../regions/RegionConfig.js';
import { createSeededRng } from '../world/Noise.js';

export class AtmosphereController {
  constructor(scene, lighting) {
    this.scene = scene;
    this.lighting = lighting;

    this._fogCol = new THREE.Color();
    this._topCol = new THREE.Color();
    this._horCol = new THREE.Color();
    this._sunCol = new THREE.Color();
    this._hemiSky = new THREE.Color();
    this._hemiGnd = new THREE.Color();
    this._partCol = new THREE.Color();
    this._tmp = new THREE.Color();

    this._targetFogDens = 0.0072;
    this._targetSunInt = 2.35;
    this._targetHemiInt = 0.72;
    this._weightTimer = 1.0;

    // Ciclo Dia / Entardecer / Noite / Amanhecer (0..1; 0.25 amanhecer, 0.50 meio-dia, 0.75 entardecer, 0.00 meia-noite)
    this.timeOfDay = 0.34;
    this.cycleDurationSeconds = 720; // 12 minutos reais por ciclo completo
    this.paused = false;
    this._nightSkyTop = new THREE.Color(0x090d1a);
    this._nightSkyHor = new THREE.Color(0x161f33);
    this._nightFog = new THREE.Color(0x111724);
    this._moonColor = new THREE.Color(0x88a8e6);
    this._sunsetHorizon = new THREE.Color(0xc46438);
    this._sunsetSun = new THREE.Color(0xff9454);

    this._buildParticles();
  }

  setTimeOfDay(t) {
    this.timeOfDay = ((t % 1) + 1) % 1;
    this._weightTimer = 1.0;
  }

  getPhaseName() {
    if (this.timeOfDay >= 0.22 && this.timeOfDay < 0.32) return 'Amanhecer';
    if (this.timeOfDay >= 0.32 && this.timeOfDay < 0.68) return 'Dia';
    if (this.timeOfDay >= 0.68 && this.timeOfDay < 0.80) return 'Entardecer';
    return 'Noite';
  }

  _buildParticles() {
    const count = 240;
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 3);
    const rng = createSeededRng(5512);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rng() - 0.5) * 44;
      positions[i * 3 + 1] = 0.8 + rng() * 6.5;
      positions[i * 3 + 2] = (rng() - 0.5) * 44;
      seeds[i * 3] = 0.4 + rng() * 0.9; // speed
      seeds[i * 3 + 1] = rng() * Math.PI * 2; // phase
      seeds[i * 3 + 2] = 0.7 + rng() * 0.7; // amplitude
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));

    this._particleUniforms = {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0xffd578) },
      uOpacity: { value: 0.72 }
    };

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: this._particleUniforms,
      vertexShader: `
        attribute vec3 aSeed;
        uniform float uTime;
        varying float vAlpha;

        void main() {
          vec3 p = position;
          float spd = aSeed.x;
          float ph = aSeed.y;
          float amp = aSeed.z;
          p.x += sin(uTime * spd + ph) * 1.1 * amp;
          p.y += sin(uTime * 0.8 + ph) * 0.55;
          p.z += cos(uTime * spd + ph) * 1.1 * amp;
          vAlpha = 0.55 + 0.45 * sin(uTime * 1.6 + ph);

          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp(24.0 / -mvPosition.z, 2.0, 7.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying float vAlpha;

        void main() {
          vec2 d = gl_PointCoord - vec2(0.5);
          float r = dot(d, d);
          if (r > 0.25) discard;
          float soft = 1.0 - smoothstep(0.02, 0.25, r);
          gl_FragColor = vec4(uColor, uOpacity * vAlpha * soft);
        }
      `
    });

    this.particles = new THREE.Points(geo, mat);
    this.particles.frustumCulled = false;
    this.scene.add(this.particles);
  }

  update(dt, elapsed, playerPos) {
    // Avança ciclo dia/noite suavemente (ignora saltos artificiais de dt > 1 no boot)
    if (!this.paused && dt < 1.0) {
      this.timeOfDay = (this.timeOfDay + dt / this.cycleDurationSeconds) % 1;
    }

    this._weightTimer += dt;
    if (this._weightTimer >= 0.12 || dt > 1.0) {
      this._weightTimer = 0;
      const weights = getRegionWeights(playerPos.x, playerPos.z);

      this._fogCol.setRGB(0, 0, 0);
      this._topCol.setRGB(0, 0, 0);
      this._horCol.setRGB(0, 0, 0);
      this._sunCol.setRGB(0, 0, 0);
      this._hemiSky.setRGB(0, 0, 0);
      this._hemiGnd.setRGB(0, 0, 0);
      this._partCol.setRGB(0, 0, 0);

      let fogDens = 0;
      let sunInt = 0;
      let hemiInt = 0;

      for (const r of REGION_LIST) {
        const w = weights[r.id];
        if (w < 0.001) continue;
        this._fogCol.add(this._tmp.setHex(r.fogColor).multiplyScalar(w));
        this._topCol.add(this._tmp.setHex(r.skyTop).multiplyScalar(w));
        this._horCol.add(this._tmp.setHex(r.skyHorizon).multiplyScalar(w));
        this._sunCol.add(this._tmp.setHex(r.sunColor).multiplyScalar(w));
        this._hemiSky.add(this._tmp.setHex(r.hemiSky).multiplyScalar(w));
        this._hemiGnd.add(this._tmp.setHex(r.hemiGround).multiplyScalar(w));
        this._partCol.add(this._tmp.setHex(r.particleColor).multiplyScalar(w));
        fogDens += r.fogDensity * w;
        sunInt += r.sunIntensity * w;
        hemiInt += r.hemiIntensity * w;
      }

      // Aplica modulação do ciclo Dia/Noite com override sombrio permanente no Santuário Proibido
      const sancWeight = weights.sanctuary || 0;
      const sunAngle = (this.timeOfDay - 0.25) * Math.PI * 2;
      const rawSunElev = Math.sin(sunAngle);
      const smoothDay = Math.max(0, Math.min(1, (rawSunElev + 0.18) / 0.46));
      const dayFactor = smoothDay * (1 - sancWeight * 0.78); // Santuário permanece em crepúsculo perpétuo
      const nightFactor = 1 - dayFactor;
      const sunsetFactor = Math.max(0, 1 - Math.abs(rawSunElev - 0.04) / 0.24) * (1 - sancWeight * 0.85);

      // Mistura cores do céu, neblina e sol para entardecer/amanhecer e noite legível
      this._horCol.lerp(this._sunsetHorizon, sunsetFactor * 0.55);
      this._sunCol.lerp(this._sunsetSun, sunsetFactor * 0.48);

      this._topCol.lerp(this._nightSkyTop, nightFactor * 0.72);
      this._horCol.lerp(this._nightSkyHor, nightFactor * 0.72);
      this._fogCol.lerp(this._nightFog, nightFactor * 0.68);
      this._sunCol.lerp(this._moonColor, nightFactor * 0.78);

      // Intensidades garantem boa visibilidade noturna sem perder atmosfera sombria
      this._targetFogDens = fogDens * (1 + nightFactor * 0.18);
      this._targetSunInt = Math.max(0.68, sunInt * (0.34 + 0.66 * dayFactor));
      this._targetHemiInt = Math.max(0.44, hemiInt * (0.62 + 0.38 * dayFactor));

      // Move direção do sol (ou lua à noite) dinamicamente no arco leste-oeste
      if (this.lighting?.sunOffset) {
        const horizAngle = dayFactor > 0.15 ? sunAngle : sunAngle + Math.PI;
        const elev = Math.max(0.32, Math.abs(rawSunElev) * 0.85 + 0.28);
        this.lighting.sunOffset.set(
          Math.cos(horizAngle) * 56,
          elev * 68,
          30 + Math.sin(horizAngle * 0.5) * 16
        );
      }
    }

    const smooth = 1 - Math.exp(-3.5 * dt);
    this.scene.fog.color.lerp(this._fogCol, smooth);
    this.scene.background.copy(this.scene.fog.color);
    this.scene.fog.density += (this._targetFogDens - this.scene.fog.density) * smooth;

    this.lighting.skyUniforms.uTopColor.value.lerp(this._topCol, smooth);
    this.lighting.skyUniforms.uHorizonColor.value.lerp(this._horCol, smooth);
    this.lighting.sunLight.color.lerp(this._sunCol, smooth);
    this.lighting.sunLight.intensity += (this._targetSunInt - this.lighting.sunLight.intensity) * smooth;
    this.lighting.hemiLight.color.lerp(this._hemiSky, smooth);
    this.lighting.hemiLight.groundColor.lerp(this._hemiGnd, smooth);
    this.lighting.hemiLight.intensity += (this._targetHemiInt - this.lighting.hemiLight.intensity) * smooth;

    this._particleUniforms.uColor.value.lerp(this._partCol, smooth);
    this._particleUniforms.uTime.value = elapsed;
    this.particles.position.set(playerPos.x, playerPos.y, playerPos.z);
  }
}
