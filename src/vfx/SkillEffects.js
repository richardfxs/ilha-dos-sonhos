import * as THREE from 'three';
import {
  createNoiseScrollMaterial,
  createSoftParticleMaterial,
  createLightningMaterial
} from './VFXShaders.js';

function buildParticlePoints(count, tex, blending = THREE.AdditiveBlending) {
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const alphas = new Float32Array(count);
  const rotations = new Float32Array(count);
  const colors = new Float32Array(count * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
  geo.setAttribute('aRotation', new THREE.BufferAttribute(rotations, 1));
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  const mat = createSoftParticleMaterial({ texture: tex, blending });
  const points = new THREE.Points(geo, mat);
  return { points, geo, positions, sizes, alphas, rotations, colors };
}

/**
 * 1. FOGO — Coluna de chamas turbulentas fBM + brasas e fumaça ascendentes + marca térmica.
 */
export function createFireCataclysm(origin, { getTexture } = {}) {
  const group = new THREE.Group();
  group.position.copy(origin);
  const duration = 1.65;
  let elapsed = 0;

  const flameMat = createNoiseScrollMaterial({
    colorA: 0xe63b0c,
    colorB: 0xffd266,
    opacity: 0.92,
    speedU: 0.45,
    speedV: -1.8,
    noiseScale: 3.6,
    fresnelPower: 1.15,
    texture: getTexture('flame_02')
  });
  const flameMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 1.15, 2.5, 28, 1, true), flameMat);
  flameMesh.position.y = 1.15;
  group.add(flameMesh);

  const scorchMat = new THREE.MeshBasicMaterial({
    map: getTexture('scorch_01'),
    color: 0x241008,
    transparent: true,
    opacity: 0.65,
    depthWrite: false
  });
  const scorch = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), scorchMat);
  scorch.rotation.x = -Math.PI * 0.5;
  scorch.position.y = 0.03;
  group.add(scorch);

  const embers = buildParticlePoints(44, getTexture('spark_05'));
  const seeds = [];
  const c1 = new THREE.Color(0xff5a1f);
  const c2 = new THREE.Color(0xffdc78);
  for (let i = 0; i < 44; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 0.7 + Math.random() * 1.8;
    seeds.push({ vx: Math.cos(a) * sp * 0.55, vy: 1.4 + Math.random() * 2.2, vz: Math.sin(a) * sp * 0.55 });
    embers.sizes[i] = 14 + Math.random() * 20;
    embers.rotations[i] = Math.random() * Math.PI * 2;
    const col = c1.clone().lerp(c2, Math.random());
    embers.colors[i * 3] = col.r;
    embers.colors[i * 3 + 1] = col.g;
    embers.colors[i * 3 + 2] = col.b;
  }
  group.add(embers.points);

  const light = new THREE.PointLight(0xff6b22, 4.2, 8.5, 1.7);
  light.position.y = 1.1;
  group.add(light);

  return {
    group,
    update(dt) {
      elapsed += dt;
      const t = Math.min(1, elapsed / duration);
      const fade = 1 - THREE.MathUtils.smoothstep(t, 0.45, 1.0);
      flameMat.uniforms.uTime.value = elapsed;
      flameMat.uniforms.uOpacity.value = 0.9 * fade;
      flameMat.uniforms.uDissolve.value = THREE.MathUtils.smoothstep(t, 0.35, 1.0) * 0.9;
      flameMesh.scale.set(0.8 + t * 0.45, 0.7 + Math.sin(t * Math.PI) * 0.55, 0.8 + t * 0.45);
      scorchMat.opacity = 0.7 * (1 - THREE.MathUtils.smoothstep(t, 0.65, 1.0));
      light.intensity = 4.2 * Math.sin(Math.min(1, t * 1.4) * Math.PI) * fade;

      for (let i = 0; i < 44; i++) {
        const s = seeds[i];
        embers.positions[i * 3] = s.vx * elapsed;
        embers.positions[i * 3 + 1] = 0.1 + s.vy * elapsed;
        embers.positions[i * 3 + 2] = s.vz * elapsed;
        embers.alphas[i] = fade * (0.7 + 0.3 * Math.sin(elapsed * 8 + i));
      }
      embers.geo.attributes.position.needsUpdate = true;
      embers.geo.attributes.aAlpha.needsUpdate = true;
      return elapsed < duration;
    }
  };
}

/**
 * 2. GELO — Aglomerado de estilhaços cristalinos emergindo + névoa gélida + runa congelada.
 */
export function createFrostShatter(origin, { getTexture } = {}) {
  const group = new THREE.Group();
  group.position.copy(origin);
  const duration = 1.55;
  let elapsed = 0;

  const spireMat = new THREE.MeshStandardMaterial({
    color: 0x9ae6ff,
    emissive: 0x2679a8,
    emissiveIntensity: 0.65,
    roughness: 0.18,
    metalness: 0.1,
    transparent: true,
    opacity: 0.88
  });

  const spires = [];
  for (let i = 0; i < 7; i++) {
    const ang = (i / 7) * Math.PI * 2 + 0.3;
    const h = i === 0 ? 1.55 : 0.75 + (i % 3) * 0.28;
    const geo = new THREE.ConeGeometry(0.14 + (i === 0 ? 0.08 : 0), h, 5);
    const mesh = new THREE.Mesh(geo, spireMat);
    const dist = i === 0 ? 0 : 0.42 + (i % 2) * 0.25;
    mesh.position.set(Math.cos(ang) * dist, h * 0.42, Math.sin(ang) * dist);
    if (i > 0) {
      mesh.rotation.z = -Math.cos(ang) * 0.36;
      mesh.rotation.x = Math.sin(ang) * 0.36;
    }
    group.add(mesh);
    spires.push(mesh);
  }

  const mist = buildParticlePoints(34, getTexture('smoke_01'), THREE.NormalBlending);
  const mistSeeds = [];
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2;
    const r = 0.4 + Math.random() * 1.1;
    mistSeeds.push({ vx: Math.cos(a) * r, vy: 0.18 + Math.random() * 0.55, vz: Math.sin(a) * r });
    mist.sizes[i] = 28 + Math.random() * 24;
    mist.rotations[i] = Math.random() * Math.PI * 2;
    mist.colors[i * 3] = 0.72;
    mist.colors[i * 3 + 1] = 0.92;
    mist.colors[i * 3 + 2] = 1.0;
  }
  group.add(mist.points);

  return {
    group,
    update(dt) {
      elapsed += dt;
      const t = Math.min(1, elapsed / duration);
      const pop = THREE.MathUtils.smoothstep(t, 0.0, 0.18);
      const fade = 1 - THREE.MathUtils.smoothstep(t, 0.58, 1.0);
      spireMat.opacity = 0.88 * fade;
      for (const sp of spires) sp.scale.set(1, pop, 1);

      for (let i = 0; i < 34; i++) {
        const s = mistSeeds[i];
        mist.positions[i * 3] = s.vx * (0.4 + t * 1.1);
        mist.positions[i * 3 + 1] = s.vy * (0.3 + t);
        mist.positions[i * 3 + 2] = s.vz * (0.4 + t * 1.1);
        mist.alphas[i] = 0.42 * pop * fade;
        mist.rotations[i] += dt * 0.5;
      }
      mist.geo.attributes.position.needsUpdate = true;
      mist.geo.attributes.aAlpha.needsUpdate = true;
      mist.geo.attributes.aRotation.needsUpdate = true;
      return elapsed < duration;
    }
  };
}

/**
 * 3. RAIO — Arcos elétricos ramificados do céu ao solo + impacto energético.
 */
export function createLightningStrike(origin, { getTexture } = {}) {
  const group = new THREE.Group();
  group.position.copy(origin);
  const duration = 0.95;
  let elapsed = 0;

  const boltMat = createLightningMaterial({ colorCore: 0xffffff, colorGlow: 0x56aaff, opacity: 1.0 });

  const makeBranch = (start, end, jitter, radius) => {
    const pts = [];
    const segs = 9;
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const p = new THREE.Vector3().lerpVectors(start, end, f);
      if (i > 0 && i < segs) {
        p.x += (Math.random() - 0.5) * jitter;
        p.z += (Math.random() - 0.5) * jitter;
      }
      pts.push(p);
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    return new THREE.Mesh(new THREE.TubeGeometry(curve, 18, radius, 6, false), boltMat);
  };

  group.add(makeBranch(new THREE.Vector3(0.25, 6.2, -0.15), new THREE.Vector3(0, 0.05, 0), 0.72, 0.055));
  group.add(makeBranch(new THREE.Vector3(0.15, 3.8, 0), new THREE.Vector3(-0.95, 1.3, 0.65), 0.42, 0.028));
  group.add(makeBranch(new THREE.Vector3(-0.08, 2.9, 0.1), new THREE.Vector3(0.9, 0.9, -0.55), 0.38, 0.024));

  const sparks = buildParticlePoints(32, getTexture('spark_06'));
  const seeds = [];
  for (let i = 0; i < 32; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 1.6 + Math.random() * 2.4;
    seeds.push({ vx: Math.cos(a) * sp, vy: 0.6 + Math.random() * 1.8, vz: Math.sin(a) * sp });
    sparks.sizes[i] = 16 + Math.random() * 16;
    sparks.rotations[i] = a;
    sparks.colors[i * 3] = 0.62;
    sparks.colors[i * 3 + 1] = 0.88;
    sparks.colors[i * 3 + 2] = 1.0;
  }
  group.add(sparks.points);

  const flashLight = new THREE.PointLight(0x88c8ff, 5.5, 10, 1.6);
  flashLight.position.y = 1.2;
  group.add(flashLight);

  return {
    group,
    update(dt) {
      elapsed += dt;
      const t = Math.min(1, elapsed / duration);
      const fade = 1 - THREE.MathUtils.smoothstep(t, 0.25, 1.0);
      boltMat.uniforms.uTime.value = elapsed;
      boltMat.uniforms.uOpacity.value = fade;
      flashLight.intensity = 5.5 * Math.pow(Math.max(0, 1 - t * 1.6), 2);

      for (let i = 0; i < 32; i++) {
        const s = seeds[i];
        sparks.positions[i * 3] = s.vx * elapsed;
        sparks.positions[i * 3 + 1] = Math.max(0.05, s.vy * elapsed - 1.8 * elapsed * elapsed);
        sparks.positions[i * 3 + 2] = s.vz * elapsed;
        sparks.alphas[i] = fade;
      }
      sparks.geo.attributes.position.needsUpdate = true;
      sparks.geo.attributes.aAlpha.needsUpdate = true;
      return elapsed < duration;
    }
  };
}

/**
 * 4. SOMBRA — Tentáculos ondulantes do vazio + névoa espectral.
 */
export function createShadowTendrils(origin, { getTexture } = {}) {
  const group = new THREE.Group();
  group.position.copy(origin);
  const duration = 1.7;
  let elapsed = 0;

  const voidMat = createNoiseScrollMaterial({
    colorA: 0x160926,
    colorB: 0x9b4eff,
    opacity: 0.9,
    speedU: 0.3,
    speedV: -0.95,
    noiseScale: 4.0,
    fresnelPower: 1.5,
    blending: THREE.NormalBlending
  });

  const tendrils = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 0.65, 0.0, Math.sin(a) * 0.65),
      new THREE.Vector3(Math.cos(a + 0.35) * 0.95, 0.85, Math.sin(a + 0.35) * 0.95),
      new THREE.Vector3(Math.cos(a - 0.25) * 0.45, 1.75, Math.sin(a - 0.25) * 0.45),
      new THREE.Vector3(Math.cos(a + 0.15) * 0.15, 2.3, Math.sin(a + 0.15) * 0.15)
    ]);
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 22, 0.085, 8, false), voidMat);
    group.add(mesh);
    tendrils.push(mesh);
  }

  const mist = buildParticlePoints(30, getTexture('smoke_07'), THREE.NormalBlending);
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2;
    const r = 0.25 + Math.random() * 1.1;
    mist.positions[i * 3] = Math.cos(a) * r;
    mist.positions[i * 3 + 1] = 0.15 + Math.random() * 1.4;
    mist.positions[i * 3 + 2] = Math.sin(a) * r;
    mist.sizes[i] = 28 + Math.random() * 20;
    mist.rotations[i] = Math.random() * Math.PI * 2;
    mist.colors[i * 3] = 0.32;
    mist.colors[i * 3 + 1] = 0.14;
    mist.colors[i * 3 + 2] = 0.55;
  }
  group.add(mist.points);

  return {
    group,
    update(dt) {
      elapsed += dt;
      const t = Math.min(1, elapsed / duration);
      const grow = THREE.MathUtils.smoothstep(t, 0.0, 0.28);
      const fade = 1 - THREE.MathUtils.smoothstep(t, 0.58, 1.0);
      voidMat.uniforms.uTime.value = elapsed;
      voidMat.uniforms.uOpacity.value = 0.9 * fade;
      voidMat.uniforms.uDissolve.value = THREE.MathUtils.smoothstep(t, 0.5, 1.0) * 0.9;
      for (let i = 0; i < tendrils.length; i++) {
        tendrils[i].scale.setScalar(0.5 + grow * 0.55);
        tendrils[i].rotation.y = Math.sin(elapsed * 2.2 + i) * 0.22;
      }
      for (let i = 0; i < 30; i++) {
        mist.alphas[i] = 0.5 * grow * fade;
        mist.rotations[i] -= dt * 0.7;
      }
      mist.geo.attributes.aAlpha.needsUpdate = true;
      mist.geo.attributes.aRotation.needsUpdate = true;
      return elapsed < duration;
    }
  };
}

/**
 * 5. SAGRADO — Feixes celestiais suaves + selo consagrado + partículas serenas.
 */
export function createHolyConsecration(origin, { getTexture } = {}) {
  const group = new THREE.Group();
  group.position.copy(origin);
  const duration = 1.85;
  let elapsed = 0;

  const sigilMat = new THREE.MeshBasicMaterial({
    map: getTexture('magic_03'),
    color: 0xffe49c,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const sigil = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 3.1), sigilMat);
  sigil.rotation.x = -Math.PI * 0.5;
  sigil.position.y = 0.04;
  group.add(sigil);

  const shaftMat = createNoiseScrollMaterial({
    colorA: 0xe6b956,
    colorB: 0xfff8df,
    opacity: 0.72,
    speedU: 0.08,
    speedV: -0.9,
    noiseScale: 2.2,
    fresnelPower: 0.95,
    radialFade: 1.0,
    texture: getTexture('light_02')
  });
  for (let i = 0; i < 2; i++) {
    const shaft = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 4.4), shaftMat);
    shaft.position.y = 2.1;
    shaft.rotation.y = i * Math.PI * 0.5;
    group.add(shaft);
  }

  const motes = buildParticlePoints(36, getTexture('star_08'));
  const seeds = [];
  for (let i = 0; i < 36; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 0.35 + Math.random() * 1.15;
    seeds.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, vy: 0.65 + Math.random() * 0.9 });
    motes.sizes[i] = 14 + Math.random() * 14;
    motes.colors[i * 3] = 1.0;
    motes.colors[i * 3 + 1] = 0.93;
    motes.colors[i * 3 + 2] = 0.72;
  }
  group.add(motes.points);

  return {
    group,
    update(dt) {
      elapsed += dt;
      const t = Math.min(1, elapsed / duration);
      const enter = THREE.MathUtils.smoothstep(t, 0.0, 0.22);
      const fade = 1 - THREE.MathUtils.smoothstep(t, 0.55, 1.0);
      sigil.rotation.z = elapsed * 0.4;
      sigilMat.opacity = 0.85 * enter * fade;
      shaftMat.uniforms.uTime.value = elapsed;
      shaftMat.uniforms.uOpacity.value = 0.72 * enter * fade;
      shaftMat.uniforms.uDissolve.value = THREE.MathUtils.smoothstep(t, 0.55, 1.0) * 0.85;

      for (let i = 0; i < 36; i++) {
        const s = seeds[i];
        motes.positions[i * 3] = s.x;
        motes.positions[i * 3 + 1] = 0.1 + s.vy * elapsed;
        motes.positions[i * 3 + 2] = s.z;
        motes.alphas[i] = 0.8 * enter * fade;
      }
      motes.geo.attributes.position.needsUpdate = true;
      motes.geo.attributes.aAlpha.needsUpdate = true;
      return elapsed < duration;
    }
  };
}

/**
 * 6. SANGUE — Vórtice carmesim orgânico e arcos fluidos com gotas sob gravidade.
 */
export function createBloodRend(origin, { getTexture } = {}) {
  const group = new THREE.Group();
  group.position.copy(origin);
  const duration = 1.25;
  let elapsed = 0;

  const bloodMat = createNoiseScrollMaterial({
    colorA: 0x5c070b,
    colorB: 0xd9252b,
    opacity: 0.92,
    speedU: 1.6,
    speedV: -0.4,
    noiseScale: 4.2,
    fresnelPower: 1.1,
    blending: THREE.NormalBlending,
    texture: getTexture('slash_03')
  });
  const arcGeo = new THREE.TorusGeometry(1.15, 0.18, 12, 36, Math.PI * 1.45);
  const arc = new THREE.Mesh(arcGeo, bloodMat);
  arc.rotation.x = Math.PI * 0.44;
  arc.position.y = 1.05;
  group.add(arc);

  const drops = buildParticlePoints(38, getTexture('scorch_01'), THREE.NormalBlending);
  const seeds = [];
  for (let i = 0; i < 38; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 1.2 + Math.random() * 2.1;
    seeds.push({ vx: Math.cos(a) * sp, vy: 1.5 + Math.random() * 1.6, vz: Math.sin(a) * sp });
    drops.sizes[i] = 14 + Math.random() * 16;
    drops.colors[i * 3] = 0.72;
    drops.colors[i * 3 + 1] = 0.08;
    drops.colors[i * 3 + 2] = 0.1;
  }
  group.add(drops.points);

  return {
    group,
    update(dt) {
      elapsed += dt;
      const t = Math.min(1, elapsed / duration);
      const fade = 1 - THREE.MathUtils.smoothstep(t, 0.45, 1.0);
      bloodMat.uniforms.uTime.value = elapsed;
      bloodMat.uniforms.uOpacity.value = 0.92 * fade;
      bloodMat.uniforms.uDissolve.value = THREE.MathUtils.smoothstep(t, 0.4, 1.0) * 0.9;
      arc.rotation.z = elapsed * 4.5;
      arc.scale.setScalar(0.75 + t * 0.55);

      for (let i = 0; i < 38; i++) {
        const s = seeds[i];
        drops.positions[i * 3] = s.vx * elapsed;
        drops.positions[i * 3 + 1] = Math.max(0.04, 0.9 + s.vy * elapsed - 3.6 * elapsed * elapsed);
        drops.positions[i * 3 + 2] = s.vz * elapsed;
        drops.alphas[i] = 0.85 * fade;
      }
      drops.geo.attributes.position.needsUpdate = true;
      drops.geo.attributes.aAlpha.needsUpdate = true;
      return elapsed < duration;
    }
  };
}

/**
 * 7. ARCANO — Anéis rúnicos contrarrotativos em planos orbitais + vórtice astral.
 */
export function createArcaneResonance(origin, { getTexture } = {}) {
  const group = new THREE.Group();
  group.position.copy(origin);
  const duration = 1.8;
  let elapsed = 0;

  const ringMatA = new THREE.MeshBasicMaterial({
    map: getTexture('magic_02'),
    color: 0xb774ff,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const ringMatB = new THREE.MeshBasicMaterial({
    map: getTexture('twirl_01'),
    color: 0x76b2ff,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  const ringA = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), ringMatA);
  ringA.rotation.x = -Math.PI * 0.5;
  ringA.position.y = 0.08;

  const ringB = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), ringMatB);
  ringB.position.y = 1.15;
  ringB.rotation.set(0.45, 0, 0.35);

  group.add(ringA, ringB);

  const sparks = buildParticlePoints(42, getTexture('spark_03'));
  const seeds = [];
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 4;
    seeds.push({ a, r: 0.55 + Math.random() * 0.8, y: 0.25 + Math.random() * 1.6 });
    sparks.sizes[i] = 14 + Math.random() * 14;
    sparks.colors[i * 3] = 0.72;
    sparks.colors[i * 3 + 1] = 0.55;
    sparks.colors[i * 3 + 2] = 1.0;
  }
  group.add(sparks.points);

  return {
    group,
    update(dt) {
      elapsed += dt;
      const t = Math.min(1, elapsed / duration);
      const enter = THREE.MathUtils.smoothstep(t, 0.0, 0.2);
      const fade = 1 - THREE.MathUtils.smoothstep(t, 0.55, 1.0);
      ringA.rotation.z = elapsed * 1.4;
      ringB.rotation.y = -elapsed * 2.1;
      ringB.rotation.z = elapsed * 1.2;
      ringMatA.opacity = 0.85 * enter * fade;
      ringMatB.opacity = 0.72 * enter * fade;

      for (let i = 0; i < 42; i++) {
        const s = seeds[i];
        const ang = s.a + elapsed * 2.6;
        sparks.positions[i * 3] = Math.cos(ang) * s.r;
        sparks.positions[i * 3 + 1] = s.y + Math.sin(elapsed * 3 + i) * 0.25;
        sparks.positions[i * 3 + 2] = Math.sin(ang) * s.r;
        sparks.alphas[i] = enter * fade;
      }
      sparks.geo.attributes.position.needsUpdate = true;
      sparks.geo.attributes.aAlpha.needsUpdate = true;
      return elapsed < duration;
    }
  };
}
