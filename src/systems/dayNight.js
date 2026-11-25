import * as THREE from 'three';
import { ISLANDS } from '../data/parkData.js';

const KEYFRAMES = [
  { h: 0.0, top: '#050c1d', mid: '#0b1c38', hor: '#12294a', fog: '#0e223d', sunCol: '#8eb4e6', sunInt: 0.55, hemiSky: '#3b5882', hemiGnd: '#182433', hemiInt: 0.65, envInt: 0.22, night: 1.0 },
  { h: 5.0, top: '#0c1a38', mid: '#253860', hor: '#52496d', fog: '#3a3b5c', sunCol: '#ff9d6c', sunInt: 0.85, hemiSky: '#6e7da8', hemiGnd: '#2b3040', hemiInt: 0.85, envInt: 0.35, night: 0.72 },
  { h: 6.5, top: '#2b6cb0', mid: '#78b0d8', hor: '#ffc896', fog: '#f2c7a4', sunCol: '#ffbe7d', sunInt: 1.85, hemiSky: '#ffd9b8', hemiGnd: '#5c6648', hemiInt: 1.35, envInt: 0.56, night: 0.25 },
  { h: 9.0, top: '#258cd2', mid: '#6cd0ea', hor: '#daf6f7', fog: '#8bd9ea', sunCol: '#fff0c9', sunInt: 2.85, hemiSky: '#d9f7ff', hemiGnd: '#5c7d4e', hemiInt: 1.75, envInt: 0.72, night: 0.0 },
  { h: 12.5, top: '#1c82cc', mid: '#65d0ed', hor: '#e2f9fa', fog: '#94deee', sunCol: '#fff8e0', sunInt: 3.1, hemiSky: '#e8fbff', hemiGnd: '#628554', hemiInt: 1.9, envInt: 0.78, night: 0.0 },
  { h: 16.0, top: '#2886c9', mid: '#72c5e0', hor: '#f5e8c8', fog: '#b5dae2', sunCol: '#ffe2a8', sunInt: 2.65, hemiSky: '#ffeccc', hemiGnd: '#5d7348', hemiInt: 1.65, envInt: 0.68, night: 0.05 },
  { h: 18.2, top: '#2a3d72', mid: '#9e5d7a', hor: '#ff9a62', fog: '#d9886c', sunCol: '#ff8a4c', sunInt: 1.65, hemiSky: '#ffb899', hemiGnd: '#473d3d', hemiInt: 1.15, envInt: 0.45, night: 0.48 },
  { h: 20.0, top: '#09142b', mid: '#142648', hor: '#243459', fog: '#162847', sunCol: '#8eb4e6', sunInt: 0.6, hemiSky: '#435f8a', hemiGnd: '#1b2636', hemiInt: 0.7, envInt: 0.25, night: 0.94 },
  { h: 24.0, top: '#050c1d', mid: '#0b1c38', hor: '#12294a', fog: '#0e223d', sunCol: '#8eb4e6', sunInt: 0.55, hemiSky: '#3b5882', hemiGnd: '#182433', hemiInt: 0.65, envInt: 0.22, night: 1.0 },
];

export function createDayNightSystem(scene, sunLight, hemiLight, world) {
  let hour = 9.25; // Start at sunny 09:15 (Manhã)
  let dayCount = 1;
  let speedMult = 1; // 0 = paused, 1 = normal (24h in ~192s), 2 = fast
  let nightFactor = 0;

  // Starfield dome (visible smoothly at dusk & night)
  const starCount = 650;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(0.12 + Math.random() * 0.88);
    const r = 285;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: '#eef7ff', size: 1.9, transparent: true, opacity: 0, depthWrite: false });
  const starField = new THREE.Points(starGeo, starMat);
  scene.add(starField);

  // Glowing Moon sphere
  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(6.5, 16, 12),
    new THREE.MeshBasicMaterial({ color: '#eef4ff', transparent: true, opacity: 0 })
  );
  scene.add(moonMesh);

  // Warm & Themed Night Park PointLights (one per island hub, activated only when unlocked & at dusk/night!)
  const islandLights = new Map();
  for (const isl of ISLANDS) {
    if (!isl.nightLight) continue;
    const pl = new THREE.PointLight(isl.nightColor || '#ffbe66', 0, 56, 1.45);
    pl.position.set(...isl.nightLight);
    scene.add(pl);
    islandLights.set(isl.id, pl);
  }

  const cTop = new THREE.Color();
  const cMid = new THREE.Color();
  const cHor = new THREE.Color();
  const cFog = new THREE.Color();
  const cSun = new THREE.Color();
  const cHemiSky = new THREE.Color();
  const cHemiGnd = new THREE.Color();
  const tmpB = new THREE.Color();
  const sunDir = new THREE.Vector3();

  function getPeriodInfo(h = hour) {
    if (h >= 5.0 && h < 7.5) return { label: 'Amanhecer', demand: 0.78 };
    if (h >= 7.5 && h < 11.5) return { label: 'Manhã', demand: 1.0 };
    if (h >= 11.5 && h < 14.0) return { label: 'Meio-dia', demand: 1.25 };
    if (h >= 14.0 && h < 17.5) return { label: 'Tarde', demand: 1.15 };
    if (h >= 17.5 && h < 19.5) return { label: 'Pôr do Sol', demand: 1.05 };
    return { label: 'Noite', demand: 0.62 };
  }

  function formatClock() {
    const hh = Math.floor(hour) % 24;
    const mm = Math.floor((hour - Math.floor(hour)) * 60);
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }

  function update(dt, unlockedSet, camTarget = null, quality = 'high') {
    // Advance clock: 1 game hour every 8 real seconds at 1x speed (full 24h ≈ 3.2 min)
    if (speedMult > 0) {
      hour += (dt / 8.0) * speedMult;
      if (hour >= 24.0) {
        hour -= 24.0;
        dayCount++;
      }
    }

    // Interpolate keyframe lighting
    let k0 = KEYFRAMES[0];
    let k1 = KEYFRAMES[KEYFRAMES.length - 1];
    for (let i = 0; i < KEYFRAMES.length - 1; i++) {
      if (hour >= KEYFRAMES[i].h && hour <= KEYFRAMES[i + 1].h) {
        k0 = KEYFRAMES[i];
        k1 = KEYFRAMES[i + 1];
        break;
      }
    }
    const span = Math.max(0.001, k1.h - k0.h);
    const t = THREE.MathUtils.clamp((hour - k0.h) / span, 0, 1);

    cTop.set(k0.top).lerp(tmpB.set(k1.top), t);
    cMid.set(k0.mid).lerp(tmpB.set(k1.mid), t);
    cHor.set(k0.hor).lerp(tmpB.set(k1.hor), t);
    cFog.set(k0.fog).lerp(tmpB.set(k1.fog), t);
    cSun.set(k0.sunCol).lerp(tmpB.set(k1.sunCol), t);
    cHemiSky.set(k0.hemiSky).lerp(tmpB.set(k1.hemiSky), t);
    cHemiGnd.set(k0.hemiGnd).lerp(tmpB.set(k1.hemiGnd), t);

    nightFactor = THREE.MathUtils.lerp(k0.night, k1.night, t);
    const dayFactor = 1.0 - nightFactor;

    // Update sky dome & fog
    if (world.skyMat?.uniforms) {
      world.skyMat.uniforms.uTopColor.value.copy(cTop);
      world.skyMat.uniforms.uMidColor.value.copy(cMid);
      world.skyMat.uniforms.uHorizonColor.value.copy(cHor);
    }
    if (scene.fog) scene.fog.color.copy(cFog);
    if (scene.background) scene.background.copy(cMid);
    scene.environmentIntensity = THREE.MathUtils.lerp(k0.envInt, k1.envInt, t);

    // Sun / Moon arc position
    const sunAngle = ((hour - 6.0) / 12.0) * Math.PI; // 0 at 06:00, PI/2 at 12:00, PI at 18:00
    const isDayArc = hour >= 5.5 && hour <= 18.8;
    if (isDayArc) {
      sunLight.position.set(
        -Math.cos(sunAngle) * 76,
        Math.max(18, Math.sin(sunAngle) * 86),
        44
      );
    } else {
      // Gentle moonlight angle at night
      sunLight.position.set(42, 62, -38);
    }
    sunLight.color.copy(cSun);
    sunLight.intensity = THREE.MathUtils.lerp(k0.sunInt, k1.sunInt, t);

    hemiLight.color.copy(cHemiSky);
    hemiLight.groundColor.copy(cHemiGnd);
    hemiLight.intensity = THREE.MathUtils.lerp(k0.hemiInt, k1.hemiInt, t);

    // Stars & Moon fade in smoothly at night
    starMat.opacity = THREE.MathUtils.smoothstep(nightFactor, 0.35, 0.95) * 0.92;
    starField.visible = starMat.opacity > 0.02;

    const moonAlpha = THREE.MathUtils.smoothstep(nightFactor, 0.3, 0.85);
    moonMesh.visible = moonAlpha > 0.02;
    moonMesh.material.opacity = moonAlpha;
    moonMesh.position.set(110, 125, -135);

    // Warm & Themed Park Night Lights prioritized by camera proximity & graphics quality
    const parkLightPower = THREE.MathUtils.smoothstep(nightFactor, 0.25, 0.85) * 42;
    const maxActiveLights = quality === 'low' ? 2 : quality === 'medium' ? 4 : 6;

    if (parkLightPower <= 0.05) {
      for (const pl of islandLights.values()) pl.intensity = 0;
    } else {
      const unlockedLights = [];
      for (const [id, pl] of islandLights.entries()) {
        if (!unlockedSet.has(id)) {
          pl.intensity = 0;
          continue;
        }
        const distSq = camTarget
          ? (pl.position.x - camTarget.x) ** 2 + (pl.position.z - camTarget.z) ** 2
          : 0;
        unlockedLights.push({ pl, distSq });
      }
      unlockedLights.sort((a, b) => a.distSq - b.distSq);
      const fadeRate = Math.min(1, (dt || 0.016) * 5.0);
      for (let i = 0; i < unlockedLights.length; i++) {
        const targetInt = i < maxActiveLights ? parkLightPower : 0;
        unlockedLights[i].pl.intensity += (targetInt - unlockedLights[i].pl.intensity) * fadeRate;
      }
    }

    // Feed day/night state into Ocean Shader for golden sunset & moonlit water reflections
    if (world.waterMat?.userData?.shader) {
      const u = world.waterMat.userData.shader.uniforms;
      if (u.uDayFactor) u.uDayFactor.value = dayFactor;
      if (u.uSunDir) {
        sunDir.copy(sunLight.position).normalize();
        u.uSunDir.value.copy(sunDir);
      }
    }
  }

  return {
    update,
    getHour: () => hour,
    setHour: (h) => { hour = ((h % 24) + 24) % 24; },
    getDayCount: () => dayCount,
    setDayCount: (d) => { dayCount = Math.max(1, d); },
    getNightFactor: () => nightFactor,
    getSpeed: () => speedMult,
    setSpeed: (s) => { speedMult = [0, 1, 2].includes(s) ? s : 1; return speedMult; },
    cycleSpeed: () => { speedMult = speedMult === 1 ? 2 : speedMult === 2 ? 0 : 1; return speedMult; },
    getPeriodInfo,
    formatClock,
  };
}
