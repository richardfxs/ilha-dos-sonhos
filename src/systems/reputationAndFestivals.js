import * as THREE from 'three';
import { FESTIVAL_TEMPLATES, ISLAND_BY_ID, ISLANDS } from '../data/parkData.js';

/**
 * Pure, deterministic per-island reputation evaluator connected to real park metrics.
 */
export function computeIslandReputations({
  unlockedRegions,
  entities,
  satisfaction,
  securityScore,
  staffCount,
  waitingGuests,
  festivalBoost = 0,
}) {
  const byIsland = {};
  let total = 0;
  let count = 0;

  for (const isl of ISLANDS) {
    if (!unlockedRegions.has(isl.id)) {
      byIsland[isl.id] = { score: 0, label: 'Bloqueada', spendMult: 1.0 };
      continue;
    }
    const islEntities = entities.filter((e) => e.regionId === isl.id);
    const broken = islEntities.filter((e) => e.status === 'broken').length;
    const dirty = islEntities.filter((e) => e.activeEvent?.type === 'dirty').length;
    const maint = islEntities.filter((e) => e.status === 'maintenance').length;
    const hasFood = islEntities.some((e) => e.kind === 'shop');

    let score = satisfaction * 0.62 + securityScore * 0.28 + Math.min(10, staffCount * 1.4) + (hasFood ? 4 : 0) + festivalBoost;
    score -= broken * 11 + dirty * 8 + maint * 4 + Math.max(0, waitingGuests - 10) * 0.6;
    score = Math.round(THREE.MathUtils.clamp(score, 35, 99));

    const label = score >= 88 ? 'Excelente' : score >= 76 ? 'Muito Boa' : score >= 64 ? 'Regular' : 'Em Queda';
    const spendMult = THREE.MathUtils.lerp(0.88, 1.12, (score - 35) / 64);

    byIsland[isl.id] = { score, label, spendMult };
    total += score;
    count++;
  }

  return {
    byIsland,
    average: count > 0 ? Math.round(total / count) : 80,
  };
}

/**
 * Generates contextual visitor reviews reflecting real current conditions in the park.
 */
export function generateContextualReviews({
  satisfaction,
  securityScore,
  waitingGuests,
  brokenCount,
  dirtyCount,
  nightFactor,
  avgNeeds,
  shipVoyages,
  unlockedCount,
}) {
  const reviews = [];

  if (brokenCount > 0) {
    reviews.push({ tone: 'neg', text: '“Uma atração que eu queria visitar estava quebrada.”' });
  }
  if (dirtyCount > 0) {
    reviews.push({ tone: 'neg', text: '“Algumas áreas precisam de mais atenção da limpeza.”' });
  }
  if (waitingGuests > 9) {
    reviews.push({ tone: 'warn', text: '“A fila estava um pouco demorada nas atrações principais.”' });
  }
  if (avgNeeds && avgNeeds.energy < 48) {
    reviews.push({ tone: 'warn', text: '“Caminhamos muito! Os bancos e mirantes ajudam a descansar.”' });
  }
  if (avgNeeds && avgNeeds.hunger > 62) {
    reviews.push({ tone: 'warn', text: '“Os restaurantes e quiosques estão bem procurados agora.”' });
  }
  if (nightFactor > 0.5) {
    reviews.push({ tone: 'pos', text: '“O parque fica mágico com todas essas luzes à noite!”' });
  }
  if (shipVoyages > 0) {
    reviews.push({ tone: 'pos', text: '“A viagem no Navio Estrela dos Sonhos foi inesquecível!”' });
  }
  if (satisfaction >= 86) {
    reviews.push({ tone: 'pos', text: '“Adorei as atrações desta ilha! Voltarei com minha família.”' });
  }
  if (securityScore >= 86) {
    reviews.push({ tone: 'pos', text: '“Ambiente muito seguro, organizado e acolhedor.”' });
  }
  if (unlockedCount >= 4) {
    reviews.push({ tone: 'pos', text: '“Que arquipélago incrível! Cada ilha tem sua própria beleza.”' });
  }

  if (!reviews.length) {
    reviews.push({ tone: 'pos', text: '“Passeio agradável pelas ilhas! A área de alimentação é ótima.”' });
  }
  return reviews.slice(0, 4);
}

/**
 * Environmental Festival & Lightweight 3D Night Fireworks System.
 */
export function createFestivalSystem(scene, callbacks) {
  const {
    getUnlockedRegions,
    getNightFactor,
    onFestivalTriggered,
  } = callbacks;

  let timer = 95 + Math.random() * 55;
  let activeBoost = 0;
  let lastFestival = null;

  // Reusable lightweight fireworks burst pool (zero per-frame allocations!)
  const PARTICLE_COUNT = 72;
  const positions = new Float32Array(PARTICLE_COUNT * 3);
  const colors = new Float32Array(PARTICLE_COUNT * 3);
  const velocities = new Float32Array(PARTICLE_COUNT * 3);
  const fwGeo = new THREE.BufferGeometry();
  fwGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  fwGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const fwMat = new THREE.PointsMaterial({
    size: 1.15,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const fwPoints = new THREE.Points(fwGeo, fwMat);
  fwPoints.visible = false;
  scene.add(fwPoints);

  let fwLife = 0;
  let fwMaxLife = 2.6;
  const palette = [
    new THREE.Color('#ffd15b'),
    new THREE.Color('#52e0d8'),
    new THREE.Color('#ff79b0'),
    new THREE.Color('#9bf5a2'),
    new THREE.Color('#ff9d5c'),
  ];

  function launchFireworks(cx, cz) {
    const baseY = 14 + Math.random() * 5;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      positions[i * 3] = cx;
      positions[i * 3 + 1] = baseY;
      positions[i * 3 + 2] = cz;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const spd = 4.5 + Math.random() * 6.5;
      velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * spd;
      velocities[i * 3 + 1] = Math.cos(phi) * spd + 2.2;
      velocities[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * spd;
      const col = palette[i % palette.length];
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }
    fwGeo.attributes.position.needsUpdate = true;
    fwGeo.attributes.color.needsUpdate = true;
    fwLife = fwMaxLife;
    fwPoints.visible = true;
    fwMat.opacity = 1;
  }

  function triggerFestival() {
    const unlocked = Array.from(getUnlockedRegions());
    if (!unlocked.length) return;
    const isNight = (getNightFactor?.() || 0) > 0.45;
    const eligible = FESTIVAL_TEMPLATES.filter((f) => !f.nightOnly || isNight);
    const tpl = eligible[Math.floor(Math.random() * eligible.length)] || FESTIVAL_TEMPLATES[0];
    const islId = unlocked[Math.floor(Math.random() * unlocked.length)];
    const isl = ISLAND_BY_ID[islId] || ISLANDS[0];

    activeBoost = Math.min(10, activeBoost + tpl.repBoost);
    lastFestival = { ...tpl, islandId: isl.id, islandName: isl.name };

    if (tpl.fireworks) {
      launchFireworks(isl.center[0], isl.center[1]);
    }
    onFestivalTriggered?.(lastFestival);
  }

  function update(dt) {
    if (activeBoost > 0) activeBoost = Math.max(0, activeBoost - dt * 0.08);

    timer -= dt;
    if (timer <= 0) {
      triggerFestival();
      timer = 110 + Math.random() * 65;
    }

    if (fwLife > 0) {
      fwLife -= dt;
      if (fwLife <= 0) {
        fwPoints.visible = false;
        fwMat.opacity = 0;
      } else {
        for (let i = 0; i < PARTICLE_COUNT; i++) {
          positions[i * 3] += velocities[i * 3] * dt;
          positions[i * 3 + 1] += velocities[i * 3 + 1] * dt;
          positions[i * 3 + 2] += velocities[i * 3 + 2] * dt;
          velocities[i * 3 + 1] -= 4.8 * dt;
        }
        fwGeo.attributes.position.needsUpdate = true;
        fwMat.opacity = Math.max(0, fwLife / fwMaxLife);
      }
    }
  }

  function reset() {
    timer = 95 + Math.random() * 55;
    activeBoost = 0;
    lastFestival = null;
    fwLife = 0;
    fwPoints.visible = false;
  }

  return {
    update,
    reset,
    triggerFestival,
    getActiveBoost: () => activeBoost,
    getLastFestival: () => lastFestival,
  };
}
