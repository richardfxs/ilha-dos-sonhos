import * as THREE from 'three';
import { createNoiseScrollMaterial, createSoftParticleMaterial } from './VFXShaders.js';

/**
 * Efeito cinematográfico de Level-Up em 4 fases (~2.45s), centralizado no jogador,
 * com brilho e opacidade refinados e delicados para preservar a leitura do jogo:
 *   1) Antecipação (sigilo rúnico suave no solo + convergência leve)
 *   2) Energia ascendente (espiral de partículas + véu orgânico translúcido)
 *   3) Pico (feixes verticais suaves + pulso rúnico + luz cálida branda)
 *   4) Dissipação suave (erosão ascendente e brasas luminosas)
 */
export function createLevelUpEffect(origin, { getTexture, followTarget = null } = {}) {
  const group = new THREE.Group();
  group.name = 'VFX_LevelUp';
  group.position.copy(origin);

  const duration = 2.45;
  let elapsed = 0;

  // 1. Sigilo rúnico delicado no solo
  const runeTex = getTexture('magic_02');
  const runeMat = new THREE.MeshBasicMaterial({
    map: runeTex,
    color: 0xffd782,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const runeDisc = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 2.35), runeMat);
  runeDisc.rotation.x = -Math.PI * 0.5;
  runeDisc.position.y = 0.05;
  group.add(runeDisc);

  // 2. Véu ascendente orgânico mais sutil ao redor do personagem
  const veilMat = createNoiseScrollMaterial({
    colorA: 0xc28a38,
    colorB: 0xffeeb5,
    opacity: 0,
    speedU: 0.32,
    speedV: -1.25,
    noiseScale: 3.4,
    fresnelPower: 1.5,
    verticalFade: 1.0
  });
  const veilGeo = new THREE.CylinderGeometry(0.56, 0.88, 2.35, 28, 1, true);
  const veilMesh = new THREE.Mesh(veilGeo, veilMat);
  veilMesh.position.y = 1.18;
  group.add(veilMesh);

  // 3. Feixes verticais mais delicados no momento de pico (2 planos cruzados)
  const beamMat = createNoiseScrollMaterial({
    colorA: 0xffcb6b,
    colorB: 0xfff8df,
    opacity: 0,
    speedU: 0.1,
    speedV: -1.6,
    noiseScale: 2.6,
    fresnelPower: 1.15,
    radialFade: 1.0,
    verticalFade: 1.0,
    texture: getTexture('light_02')
  });
  const beamGroup = new THREE.Group();
  for (let i = 0; i < 2; i++) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 3.45), beamMat);
    plane.position.y = 1.75;
    plane.rotation.y = (i * Math.PI) / 2;
    beamGroup.add(plane);
  }
  group.add(beamGroup);

  // 4. Partículas luminosas em espiral ascendente (densidade refinada)
  const count = 42;
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const alphas = new Float32Array(count);
  const rotations = new Float32Array(count);
  const colors = new Float32Array(count * 3);

  const seeds = [];
  const goldA = new THREE.Color(0xffcc6e);
  const goldB = new THREE.Color(0xfff4d6);

  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 6 + Math.random() * 0.5;
    const radius = 0.42 + Math.random() * 0.78;
    const speed = 1.05 + Math.random() * 1.25;
    const delay = (i / count) * 0.52;
    seeds.push({ angle, radius, speed, delay, rotSpeed: (Math.random() - 0.5) * 2.6 });

    sizes[i] = 11 + Math.random() * 13;
    rotations[i] = Math.random() * Math.PI * 2;
    const c = goldA.clone().lerp(goldB, Math.random());
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  pGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  pGeo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
  pGeo.setAttribute('aRotation', new THREE.BufferAttribute(rotations, 1));
  pGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

  const pMat = createSoftParticleMaterial({ texture: getTexture('star_08') });
  const particles = new THREE.Points(pGeo, pMat);
  group.add(particles);

  // 5. Luz cálida branda (elegante sem clarear demais o cenário)
  const light = new THREE.PointLight(0xffd98a, 0, 6.8, 1.9);
  light.position.y = 1.45;
  group.add(light);

  return {
    group,
    update(dt) {
      elapsed += dt;
      if (followTarget) {
        group.position.copy(followTarget);
      }

      const t = Math.min(1, elapsed / duration);
      veilMat.uniforms.uTime.value = elapsed;
      beamMat.uniforms.uTime.value = elapsed;

      const anticipate = THREE.MathUtils.smoothstep(t, 0.0, 0.16);
      const ascend = THREE.MathUtils.smoothstep(t, 0.14, 0.45);
      const peakPulse = Math.exp(-Math.pow((t - 0.48) / 0.12, 2));
      const fadeOut = 1.0 - THREE.MathUtils.smoothstep(t, 0.56, 1.0);

      runeDisc.rotation.z = elapsed * 0.72;
      const runeScale = 0.58 + anticipate * 0.4 + peakPulse * 0.28;
      runeDisc.scale.setScalar(runeScale);
      runeMat.opacity = (0.34 * anticipate + 0.24 * peakPulse) * fadeOut;

      veilMat.uniforms.uOpacity.value = (0.28 * ascend + 0.16 * peakPulse) * fadeOut;
      veilMat.uniforms.uDissolve.value = THREE.MathUtils.smoothstep(t, 0.55, 1.0) * 0.88;
      veilMesh.rotation.y = elapsed * 1.05;
      veilMesh.scale.set(1.0 + peakPulse * 0.18, 0.55 + ascend * 0.5, 1.0 + peakPulse * 0.18);

      beamMat.uniforms.uOpacity.value = (0.09 * ascend + 0.34 * peakPulse) * fadeOut;
      beamMat.uniforms.uDissolve.value = THREE.MathUtils.smoothstep(t, 0.52, 1.0) * 0.92;
      beamGroup.rotation.y = -elapsed * 0.38;

      light.intensity = (0.85 * ascend + 2.15 * peakPulse) * fadeOut;

      for (let i = 0; i < count; i++) {
        const s = seeds[i];
        const localT = Math.max(0, elapsed - s.delay);
        const norm = Math.min(1, localT / (duration - 0.35));
        const converge = norm < 0.2 ? 1.0 - norm * 1.6 : 0.68 + (norm - 0.2) * 0.85;
        const r = s.radius * converge;
        const theta = s.angle + localT * 2.1;
        const y = 0.1 + Math.pow(norm, 1.15) * s.speed * 1.95;

        positions[i * 3] = Math.cos(theta) * r;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = Math.sin(theta) * r;
        rotations[i] += s.rotSpeed * dt;

        const pIn = THREE.MathUtils.smoothstep(norm, 0.0, 0.18);
        const pOut = 1.0 - THREE.MathUtils.smoothstep(norm, 0.62, 1.0);
        alphas[i] = localT > 0 ? pIn * pOut * (0.52 + 0.18 * peakPulse) : 0;
      }
      pGeo.attributes.position.needsUpdate = true;
      pGeo.attributes.aAlpha.needsUpdate = true;
      pGeo.attributes.aRotation.needsUpdate = true;

      return elapsed < duration;
    }
  };
}
