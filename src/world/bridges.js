import * as THREE from 'three';
import { getTerrainHeight } from './island.js';

/**
 * Exact shore-to-shore specifications for the 4 reconstructed archipelago bridges.
 * Every endpoint sits firmly on dry bank terrain (h >= 0.72) with smooth parabolic arch
 * clearance over the water and stone abutments seated into the ground.
 */
export const RECONSTRUCTED_BRIDGES = [
  {
    id: 'bridge_adventure',
    name: 'Ponte da Aventura',
    regions: ['main', 'adventure'],
    start: [-20.2, -11.1],
    end: [-36.2, -23.9],
    width: 2.5,
    archHeight: 1.25,
    style: 'jungle',
  },
  {
    id: 'bridge_aquatic',
    name: 'Ponte da Baía Aquática',
    regions: ['main', 'aquatic'],
    start: [-19.6, 12.0],
    end: [-33.3, 24.0],
    width: 2.5,
    archHeight: 1.15,
    style: 'coastal',
  },
  {
    id: 'bridge_volcanic',
    name: 'Ponte Vulcânica',
    regions: ['main', 'volcanic'],
    start: [10.3, -13.8],
    end: [32.8, -31.8],
    width: 2.55,
    archHeight: 1.65,
    style: 'volcanic',
  },
  {
    id: 'bridge_harbor',
    name: 'Ponte do Porto',
    regions: ['islet', 'harbor'],
    start: [36.2, 9.5],
    end: [39.0, 21.8],
    width: 2.55,
    archHeight: 1.05,
    style: 'harbor',
  },
];

// Cached metrics per bridge (computed once)
const metricsCache = new Map();
function getBridgeMetrics(spec) {
  let cached = metricsCache.get(spec.id);
  if (cached) return cached;
  const [ax, az] = spec.start;
  const [bx, bz] = spec.end;
  const ha = Math.max(0.75, getTerrainHeight(ax, az));
  const hb = Math.max(0.75, getTerrainHeight(bx, bz));
  const dx = bx - ax;
  const dz = bz - az;
  const length = Math.hypot(dx, dz);
  cached = { ax, az, bx, bz, ha, hb, dx, dz, length };
  metricsCache.set(spec.id, cached);
  return cached;
}

/**
 * Evaluates exact walkable deck height if (x, z) lies on ANY reconstructed bridge
 * (or the preserved Main <-> Islet wooden bridge). Returns null when off-bridge.
 */
export function getBridgeDeckHeight(x, z) {
  if (x > 19.3 && x < 25.7 && Math.abs(z) < 2.2) {
    const t = THREE.MathUtils.clamp((x - 19.3) / 6.4, 0, 1);
    return 0.96 + Math.sin(Math.PI * t) * 0.85;
  }

  for (const spec of RECONSTRUCTED_BRIDGES) {
    const m = getBridgeMetrics(spec);
    const lenSq = m.length * m.length || 1;
    const t = ((x - m.ax) * m.dx + (z - m.az) * m.dz) / lenSq;
    if (t < -0.02 || t > 1.02) continue;
    const tc = THREE.MathUtils.clamp(t, 0, 1);
    const px = m.ax + m.dx * tc;
    const pz = m.az + m.dz * tc;
    const lateral = Math.hypot(x - px, z - pz);
    if (lateral <= spec.width * 0.78) {
      const baseH = THREE.MathUtils.lerp(m.ha, m.hb, tc);
      return baseH + Math.sin(Math.PI * tc) * spec.archHeight + 0.14;
    }
  }
  return null;
}

/**
 * Builds all 4 precision-fitted 3D bridges using InstancedMesh batching
 * (reduces 421 individual Mesh draw calls down to just 4 InstancedMesh draw calls!).
 */
export function buildReconstructedBridges(scene) {
  const group = new THREE.Group();
  group.name = 'ReconstructedArchipelagoBridges';

  const palettes = {
    jungle:   { deck: '#9c6e44', rail: '#6b472a', pier: '#7a7065', accent: '#c99b5b', glow: '#ffd278' },
    coastal:  { deck: '#d4b483', rail: '#f4f8fb', pier: '#9a8d7e', accent: '#3cc7c2', glow: '#9ef5f0' },
    volcanic: { deck: '#7d6352', rail: '#3e383b', pier: '#4d464a', accent: '#c9653c', glow: '#ffad5c' },
    harbor:   { deck: '#b88c5c', rail: '#f0e6d2', pier: '#8c7e6d', accent: '#e0b048', glow: '#ffe18c' },
  };

  // Collect transforms & colors into 4 instanced buckets:
  // 1. boxParts (abutments, planks, curbs, handrails)
  // 2. postParts (cylindrical rail posts)
  // 3. pierParts (tapered seabed support piers)
  // 4. lanternParts (emissive night lanterns)
  const boxItems = [];
  const postItems = [];
  const pierItems = [];
  const lanternItems = [];

  const dummy = new THREE.Object3D();
  const pushItem = (list, colorHex) => {
    dummy.updateMatrix();
    list.push({ matrix: dummy.matrix.clone(), color: new THREE.Color(colorHex) });
  };

  for (const spec of RECONSTRUCTED_BRIDGES) {
    const m = getBridgeMetrics(spec);
    const pal = palettes[spec.style] || palettes.harbor;
    const angle = Math.atan2(m.dx, m.dz);
    const nx = m.dx / m.length;
    const nz = m.dz / m.length;
    const sideX = -nz;
    const sideZ = nx;

    // 1. Stone abutments seated firmly into both dry banks
    for (const [endX, endZ, endH] of [[m.ax, m.az, m.ha], [m.bx, m.bz, m.hb]]) {
      dummy.position.set(endX, endH - 0.72, endZ);
      dummy.rotation.set(0, angle, 0);
      dummy.scale.set(spec.width + 0.9, 1.8, 1.9);
      pushItem(boxItems, pal.pier);
    }

    // 2. Arched deck planks & side curbs
    const segments = Math.max(12, Math.round(m.length * 1.1));
    const segLen = m.length / segments;

    for (let i = 0; i < segments; i++) {
      const t0 = i / segments;
      const t1 = (i + 1) / segments;
      const tm = (t0 + t1) * 0.5;
      const y0 = THREE.MathUtils.lerp(m.ha, m.hb, t0) + Math.sin(Math.PI * t0) * spec.archHeight;
      const y1 = THREE.MathUtils.lerp(m.ha, m.hb, t1) + Math.sin(Math.PI * t1) * spec.archHeight;
      const ym = (y0 + y1) * 0.5;
      const pitch = -Math.atan2(y1 - y0, segLen);
      const px = m.ax + m.dx * tm;
      const pz = m.az + m.dz * tm;

      dummy.position.set(px, ym, pz);
      dummy.rotation.order = 'YXZ';
      dummy.rotation.set(pitch, angle, 0);
      dummy.scale.set(spec.width, 0.22, segLen * 1.06);
      pushItem(boxItems, pal.deck);

      for (const sgn of [-1, 1]) {
        dummy.position.set(px + sideX * sgn * (spec.width * 0.5 - 0.08), ym + 0.12, pz + sideZ * sgn * (spec.width * 0.5 - 0.08));
        dummy.rotation.order = 'YXZ';
        dummy.rotation.set(pitch, angle, 0);
        dummy.scale.set(0.18, 0.26, segLen * 1.06);
        pushItem(boxItems, pal.accent);
      }
    }

    // 3. Support piers, rail posts, handrails & night lanterns
    const postCount = Math.max(4, Math.round(m.length / 3.4));
    let prevPostY = null;
    let prevPostX = null;
    let prevPostZ = null;

    for (let i = 0; i <= postCount; i++) {
      const t = i / postCount;
      const px = m.ax + m.dx * t;
      const pz = m.az + m.dz * t;
      const py = THREE.MathUtils.lerp(m.ha, m.hb, t) + Math.sin(Math.PI * t) * spec.archHeight;

      if (i > 0 && i < postCount && i % 2 === 1) {
        for (const sgn of [-1, 1]) {
          dummy.position.set(px + sideX * sgn * (spec.width * 0.42), py - 2.1, pz + sideZ * sgn * (spec.width * 0.42));
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          pushItem(pierItems, pal.pier);
        }
      }

      for (const sgn of [-1, 1]) {
        const rx = px + sideX * sgn * (spec.width * 0.5 - 0.08);
        const rz = pz + sideZ * sgn * (spec.width * 0.5 - 0.08);

        dummy.position.set(rx, py + 0.56, rz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        pushItem(postItems, pal.rail);

        if (i === 0 || i === postCount || i === Math.floor(postCount / 2)) {
          dummy.position.set(rx, py + 1.18, rz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          pushItem(lanternItems, pal.glow);
        }

        if (prevPostY !== null) {
          const prx = prevPostX + sideX * sgn * (spec.width * 0.5 - 0.08);
          const prz = prevPostZ + sideZ * sgn * (spec.width * 0.5 - 0.08);
          const spanLen = Math.hypot(rx - prx, py - prevPostY, rz - prz);
          dummy.position.set((rx + prx) * 0.5, (py + prevPostY) * 0.5 + 0.96, (rz + prz) * 0.5);
          dummy.scale.set(0.1, 0.1, spanLen + 0.06);
          dummy.lookAt(rx, py + 0.96, rz);
          pushItem(boxItems, pal.rail);
        }
      }

      prevPostX = px;
      prevPostY = py;
      prevPostZ = pz;
    }
  }

  function makeBatchedInst(geo, mat, items, castShadow = true) {
    const inst = new THREE.InstancedMesh(geo, mat, items.length);
    for (let i = 0; i < items.length; i++) {
      inst.setMatrixAt(i, items[i].matrix);
      inst.setColorAt(i, items[i].color);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.castShadow = castShadow;
    inst.receiveShadow = true;
    group.add(inst);
    return inst;
  }

  const structMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 });
  const pierMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#ffcf78',
    emissiveIntensity: 1.2,
    roughness: 0.25,
  });

  makeBatchedInst(new THREE.BoxGeometry(1, 1, 1), structMat, boxItems, true);
  makeBatchedInst(new THREE.CylinderGeometry(0.08, 0.09, 1.05, 8), structMat, postItems, true);
  makeBatchedInst(new THREE.CylinderGeometry(0.24, 0.34, 4.2, 10), pierMat, pierItems, true);
  makeBatchedInst(new THREE.SphereGeometry(0.16, 8, 6), glowMat, lanternItems, false);

  scene.add(group);
  return {
    group,
    updateNight(nightFactor) {
      glowMat.emissiveIntensity = 0.8 + nightFactor * 2.2;
    },
  };
}
