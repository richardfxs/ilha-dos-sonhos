// Função matemática determinística de relevo 3D para a Ilha dos Sonhos (2400×2400m)
// Escala de relevo realista e caminhável, rio contínuo abaixo do nível d'água,
// riacho da floresta coerente, estradas secas no pântano, cabeceiras de pontes niveladas
// e integração direta com a camada de escultura do Editor de Mundo (TerrainEditLayer).

import { getRegionWeights, WATER_LEVEL, WORLD_HALF, WORLD_POIS } from '../regions/RegionConfig.js';
export { WATER_LEVEL };
import { BRIDGES, getBridgeDeckHeight, getRoadFactor } from './RoadNetwork.js';
import { sampleTerrainHeightDelta } from './TerrainEditLayer.js';

function hash2(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function valueNoise(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm(x, z, octaves = 4) {
  let value = 0;
  let amp = 0.5;
  let freq = 1.0;
  for (let i = 0; i < octaves; i++) {
    value += amp * (valueNoise(x * freq, z * freq) * 2 - 1);
    freq *= 2.03;
    amp *= 0.5;
  }
  return value;
}

export function ridgeNoise(x, z, octaves = 3) {
  let value = 0;
  let amp = 0.55;
  let freq = 1.0;
  for (let i = 0; i < octaves; i++) {
    const n = 1.0 - Math.abs(valueNoise(x * freq, z * freq) * 2 - 1);
    value += amp * n * n;
    freq *= 2.1;
    amp *= 0.48;
  }
  return value;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Espinha do rio principal: desce pelo desfiladeiro oeste das Montanhas de Ferro,
// cruza sob a Ponte do Passo Norte (92,-180), passa por Eldoria e deságua no delta do Pântano.
export const RIVER_SPINE = [
  [265, -790],
  [210, -660],
  [162, -520],
  [112, -350],
  [88, -235],
  [92, -180],
  [76, -85],
  [73, -46],
  [68, -14],
  [62.5, 19],
  [54, 44],
  [44, 65],
  [58, 92],
  [94, 118],
  [185, 195],
  [275, 360],
  [340, 540],
  [490, 680],
  [760, 820]
];

// Riacho da Floresta dos Sussurros (nasce na Cachoeira da Clareira Oculta em -585,-340)
export const FOREST_STREAM_LEVEL = 5.35;
export const FOREST_STREAM_SPINE = [
  [-585, -340],
  [-595, -285],
  [-555, -205],
  [-528, -135],
  [-515, -72],
  [-535, 10],
  [-560, 95],
  [-615, 175]
];

function distanceToPolyline(x, z, spine) {
  let minD = Infinity;
  for (let i = 0; i < spine.length - 1; i++) {
    const ax = spine[i][0];
    const az = spine[i][1];
    const bx = spine[i + 1][0];
    const bz = spine[i + 1][1];
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    const t = Math.max(0, Math.min(1, ((x - ax) * abx + (z - az) * abz) / lenSq));
    const cx = ax + abx * t;
    const cz = az + abz * t;
    const d = Math.hypot(x - cx, z - cz);
    if (d < minD) minD = d;
  }
  return minD;
}

export function distanceToRiver(x, z) {
  if (x < 15 || x > 790 || z < -820 || z > 850) return 999;
  return distanceToPolyline(x, z, RIVER_SPINE);
}

export function distanceToForestStream(x, z) {
  if (x < -645 || x > -485 || z < -375 || z > 205) return 999;
  return distanceToPolyline(x, z, FOREST_STREAM_SPINE);
}

/**
 * Relevo procedural base da ilha (sem os deltas manuais do Editor de Mundo).
 */
export function getBaseTerrainHeight(x, z) {
  const w = getRegionWeights(x, z);

  // 1. Perfis de elevação naturais, variados e navegáveis por região
  // Vale de Eldoria: colinas pastorais suaves com vales abertos (4.8–7.8m)
  const eldoriaH =
    5.65 +
    fbm(x * 0.0072 + 1.2, z * 0.0072 - 0.8, 3) * 1.95 +
    fbm(x * 0.018 - 0.4, z * 0.018 + 0.9, 2) * 0.45;

  // Floresta dos Sussurros: colinas florestais onduladas com cristas e clareiras (5.8–11.2m)
  const forestH =
    7.0 +
    fbm(x * 0.0062 + 5, z * 0.0062 - 3, 3) * 2.8 +
    ridgeNoise(x * 0.0044 - 2.1, z * 0.0044 + 1.4, 2) * 2.1;

  // Pântano das Sombras: ilhotas lamacentas e várzeas baixas ao redor de WATER_LEVEL (1.65m)
  const swampH =
    1.85 +
    fbm(x * 0.0105 - 4, z * 0.0105 + 8, 3) * 1.55;

  // Montanhas de Ferro: vales alpinos, escarpas e cordilheiras nevadas (8.6–22.5m)
  const distMtnCenter = Math.hypot(x - 380, z + 680);
  const mtnCore = 1 - smoothstep(155, 560, distMtnCenter);
  const mountainsH =
    8.6 +
    ridgeNoise(x * 0.005 + 2, z * 0.005 - 2, 3) * 7.8 +
    mtnCore * (4.4 + ridgeNoise(x * 0.0034 - 1, z * 0.0034 + 3, 2) * 4.0);

  // Terras Devastadas: colinas áridas, ravinas de guerra e crateras suaves (5.0–9.8m)
  const wastesH =
    6.25 +
    fbm(x * 0.007 + 11, z * 0.007 + 4, 3) * 2.55 +
    ridgeNoise(x * 0.0048, z * 0.0048, 2) * 1.65;

  // Santuário Proibido: planalto antigo elevado em terraços orgânicos suaves (8.6–13.8m)
  const distSancCenter = Math.hypot(x + 760, z + 760);
  const sancCore = 1 - smoothstep(140, 450, distSancCenter);
  const sanctuaryH =
    8.6 +
    sancCore * 4.1 +
    fbm(x * 0.0072 - 7, z * 0.0072 - 9, 3) * 1.45;

  let h =
    eldoriaH * w.eldoria +
    forestH * w.forest +
    swampH * w.swamp +
    mountainsH * w.mountains +
    wastesH * w.wastes +
    sanctuaryH * w.sanctuary;

  // 2. Planície preservada da Vila de Eldoria
  const dVillage = Math.hypot((x - 0) * 0.92, (z - 15) * 0.85);
  const villageFlat = 1 - smoothstep(34, 66, dVillage);
  h = h * (1 - villageFlat) + 5.8 * villageFlat;

  // 3. Nivelamento suave dos POIs e assentamentos regionais
  let poiInfluence = 0;
  for (let i = 0; i < WORLD_POIS.length; i++) {
    const poi = WORLD_POIS[i];
    const dx = x - poi.x;
    const dz = z - poi.z;
    const outerR = poi.radius * 1.9;
    if (dx * dx + dz * dz < outerR * outerR) {
      const dist = Math.hypot(dx, dz);
      const flat = 1 - smoothstep(poi.radius * 0.7, outerR, dist);
      if (flat > 0.001) {
        const target = poi.targetY !== null ? poi.targetY : Math.max(WATER_LEVEL + 1.4, h);
        h = h * (1 - flat) + target * flat;
        if (flat > poiInfluence) poiInfluence = flat;
      }
    }
  }

  // 4. Bacias rasas de água no interior do Pântano (evita alagar POIs e estradas principais!)
  const roadInfo = w.swamp > 0.25 ? getRoadFactor(x, z) : null;
  if (w.swamp > 0.35 && poiInfluence < 0.45) {
    const roadKeepDry = roadInfo ? Math.min(1, roadInfo.road * 1.6) : 0;
    const basin = smoothstep(0.14, 0.54, fbm(x * 0.017 + 3, z * 0.017 - 7, 3));
    const carveFactor = (w.swamp - 0.35) * (1 - poiInfluence * 0.85) * (1 - roadKeepDry);
    h -= carveFactor * basin * 1.6;
  }

  // Garante que estradas no Pântano funcionem como aterros lamacentos caminháveis acima d'água
  if (roadInfo && roadInfo.road > 0.12 && w.swamp > 0.25) {
    const causewayMin = WATER_LEVEL + 0.42;
    if (h < causewayMin) {
      const lift = smoothstep(0.12, 0.55, roadInfo.road);
      h = h * (1 - lift) + causewayMin * lift;
    }
  }

  // 5. Riacho da Floresta dos Sussurros + Lago da Cachoeira Oculta (-585, -340)
  const fStreamD = distanceToForestStream(x, z);
  if (fStreamD < 14) {
    const streamCarve = 1 - smoothstep(2.4, 11.5, fStreamD);
    const streamBed = FOREST_STREAM_LEVEL - 0.82;
    h = h * (1 - streamCarve) + streamBed * streamCarve;
  }
  const fPondD = Math.hypot(x + 585, z + 340);
  if (fPondD < 20) {
    const pondCarve = 1 - smoothstep(9.0, 19.5, fPondD);
    const pondBed = FOREST_STREAM_LEVEL - 1.05;
    h = h * (1 - pondCarve) + pondBed * pondCarve;
  }

  // 6. Escavação contínua do canal do rio principal (sempre abaixo de WATER_LEVEL = 1.65)
  const rDist = distanceToRiver(x, z);
  if (rDist < 24) {
    const riverWidth = z > 140 ? 11.5 : z < -120 ? 7.8 : 8.5;
    const riverCarve = 1 - smoothstep(riverWidth * 0.46, riverWidth * 1.48, rDist);
    const riverBed = 0.35;
    h = h * (1 - riverCarve) + riverBed * riverCarve;
  }

  // 7. Nivelamento das cabeceiras das pontes (sem entupir o centro do canal)
  for (let i = 0; i < BRIDGES.length; i++) {
    const b = BRIDGES[i];
    const d1 = Math.hypot(x - b.x1, z - b.z1);
    const d2 = Math.hypot(x - b.x2, z - b.z2);
    const minEnd = Math.min(d1, d2);
    if (minEnd < 8.5) {
      // Evita levantar o centro do canal sob a ponte
      const centerDist = Math.hypot(x - b.x, z - b.z);
      if (centerDist > b.length * 0.28) {
        const blend = 1 - smoothstep(1.8, 8.5, minEnd);
        h = h * (1 - blend) + (b.deckY - 0.14) * blend;
      }
    }
  }

  // 8. Colinas naturais suaves nos limites externos da ilha (2400×2400m)
  const edgeDist = Math.max(Math.abs(x), Math.abs(z));
  if (edgeDist > WORLD_HALF - 95) {
    const rim = smoothstep(WORLD_HALF - 95, WORLD_HALF - 8, edgeDist);
    h += rim * 8.5;
  }

  return h;
}

export function getTerrainHeight(x, z) {
  return getBaseTerrainHeight(x, z) + sampleTerrainHeightDelta(x, z);
}

// Altura efetiva caminhável considerando tabuleiros das pontes
export function getWalkableHeight(x, z) {
  const bridgeY = getBridgeDeckHeight(x, z);
  const terrainY = getTerrainHeight(x, z);
  if (bridgeY !== null) {
    return Math.max(terrainY, bridgeY);
  }
  return terrainY;
}

export function getTerrainNormal(x, z, eps = 0.8) {
  const hL = getTerrainHeight(x - eps, z);
  const hR = getTerrainHeight(x + eps, z);
  const hD = getTerrainHeight(x, z - eps);
  const hU = getTerrainHeight(x, z + eps);
  const nx = hL - hR;
  const ny = 2 * eps;
  const nz = hD - hU;
  const invLen = 1 / Math.hypot(nx, ny, nz);
  return { x: nx * invLen, y: ny * invLen, z: nz * invLen };
}

export function getTerrainSlope(x, z) {
  const n = getTerrainNormal(x, z, 0.85);
  return 1 - n.y;
}

export function isUnderWater(x, z) {
  if (getBridgeDeckHeight(x, z) !== null) return false;
  if (getTerrainHeight(x, z) < WATER_LEVEL - 0.05) return true;
  if (distanceToForestStream(x, z) < 3.4 && getTerrainHeight(x, z) < FOREST_STREAM_LEVEL - 0.18) {
    return true;
  }
  if (Math.hypot(x + 585, z + 340) < 13.5 && getTerrainHeight(x, z) < FOREST_STREAM_LEVEL - 0.18) {
    return true;
  }
  return false;
}
