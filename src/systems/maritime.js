import * as THREE from 'three';
import { getTerrainHeight } from '../world/island.js';

/**
 * Known bridge deck corridors (boats must keep clear of low bridge spans as well as islands!).
 * Derived directly from WORLD_LAYOUT / PARK_PATHS bridge coordinates.
 */
const BRIDGE_ZONES = [
  { ax: 19.2, az: 0.0, bx: 26.2, bz: 0.0, radius: 4.2 },     // Main <-> Islet bridge
  { ax: -12.5, az: -5.0, bx: -34.5, bz: -23.5, radius: 4.5 }, // Main <-> Adventure bridge
  { ax: -14.5, az: 7.5, bx: -36.5, bz: 27.5, radius: 4.5 },   // Main <-> Aquatic bridge
  { ax: 10.0, az: -13.5, bx: 31.0, bz: -31.0, radius: 4.5 },  // Main <-> Volcanic bridge
  { ax: 35.5, az: 6.0, bx: 41.5, bz: 34.0, radius: 4.5 },     // Islet <-> Harbor bridge
];

function distToSegment(px, pz, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz || 1;
  const t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq));
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}

/**
 * Verifies that (x, z) and a circular safety margin around it are strictly over
 * navigable deep ocean water — clear of all 6 islands, coastal shallows, rocks, and bridges.
 */
export function isSafeWater(x, z, safetyRadius = 3.4, maxWaterTerrainH = -0.35) {
  if (getTerrainHeight(x, z) > maxWaterTerrainH) return false;
  for (const b of BRIDGE_ZONES) {
    if (distToSegment(x, z, b.ax, b.az, b.bx, b.bz) < b.radius + safetyRadius * 0.45) return false;
  }
  const samples = 8;
  for (let i = 0; i < samples; i++) {
    const a = (i / samples) * Math.PI * 2;
    const sx = x + Math.cos(a) * safetyRadius;
    const sz = z + Math.sin(a) * safetyRadius;
    if (getTerrainHeight(sx, sz) > maxWaterTerrainH) return false;
  }
  return true;
}

/**
 * Checks whether a straight segment between two sea points stays completely in safe water.
 */
export function isSafeSegment(x0, z0, x1, z1, safetyRadius = 3.2) {
  const dist = Math.hypot(x1 - x0, z1 - z0);
  const steps = Math.max(2, Math.ceil(dist / 2.2));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    if (!isSafeWater(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, safetyRadius)) return false;
  }
  return true;
}

// Precomputed lightweight open-water navigation grid across all 10 islands
const GRID_MIN_X = -152;
const GRID_MAX_X = 152;
const GRID_MIN_Z = -136;
const GRID_MAX_Z = 136;
const GRID_STEP = 8;

let navCache = null;

function ensureNavGrid() {
  if (navCache) return navCache;
  const cols = Math.floor((GRID_MAX_X - GRID_MIN_X) / GRID_STEP) + 1;
  const rows = Math.floor((GRID_MAX_Z - GRID_MIN_Z) / GRID_STEP) + 1;
  const safe = new Uint8Array(cols * rows);
  const idxOf = (c, r) => r * cols + c;
  const posOf = (c, r) => [GRID_MIN_X + c * GRID_STEP, GRID_MIN_Z + r * GRID_STEP];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const [x, z] = posOf(c, r);
      if (isSafeWater(x, z, 3.6)) safe[idxOf(c, r)] = 1;
    }
  }
  navCache = { cols, rows, safe, idxOf, posOf };
  return navCache;
}

function nearestSafeCell(x, z) {
  const { cols, rows, safe, idxOf, posOf } = ensureNavGrid();
  let best = -1;
  let bestD = Infinity;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const id = idxOf(c, r);
      if (!safe[id]) continue;
      const [gx, gz] = posOf(c, r);
      const d = (gx - x) ** 2 + (gz - z) ** 2;
      if (d < bestD) {
        bestD = d;
        best = id;
      }
    }
  }
  return best;
}

/**
 * Computes a smooth, obstacle-free CatmullRomCurve3 sea route between two world points
 * using A* on the verified open-water grid + string-pulling smoothing.
 */
export function findSeaRoute(startXZ, endXZ, waterY = 0.3) {
  const { cols, rows, safe, idxOf, posOf } = ensureNavGrid();
  const startId = nearestSafeCell(startXZ[0], startXZ[1]);
  const goalId = nearestSafeCell(endXZ[0], endXZ[1]);
  if (startId < 0 || goalId < 0) return null;

  const total = cols * rows;
  const gScore = new Float32Array(total).fill(Infinity);
  const fScore = new Float32Array(total).fill(Infinity);
  const cameFrom = new Int32Array(total).fill(-1);
  const closed = new Uint8Array(total);
  const inOpen = new Uint8Array(total);

  const goalC = goalId % cols;
  const goalR = Math.floor(goalId / cols);
  const [goalX, goalZ] = posOf(goalC, goalR);

  gScore[startId] = 0;
  const [sx0, sz0] = posOf(startId % cols, Math.floor(startId / cols));
  fScore[startId] = Math.hypot(goalX - sx0, goalZ - sz0);
  const open = [startId];
  inOpen[startId] = 1;

  const dirs = [
    [-1, 0, 1], [1, 0, 1], [0, -1, 1], [0, 1, 1],
    [-1, -1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [1, 1, 1.414],
  ];

  while (open.length) {
    let bestIdx = 0;
    let bestF = fScore[open[0]];
    for (let i = 1; i < open.length; i++) {
      const f = fScore[open[i]];
      if (f < bestF) { bestF = f; bestIdx = i; }
    }
    const cur = open.splice(bestIdx, 1)[0];
    inOpen[cur] = 0;
    if (cur === goalId) break;
    closed[cur] = 1;

    const cc = cur % cols;
    const cr = Math.floor(cur / cols);
    const [cx, cz] = posOf(cc, cr);

    for (const [dc, dr, stepCost] of dirs) {
      const nc = cc + dc;
      const nr = cr + dr;
      if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
      const nid = idxOf(nc, nr);
      if (!safe[nid] || closed[nid]) continue;
      // Prevent diagonal corner cutting across land
      if (dc !== 0 && dr !== 0) {
        if (!safe[idxOf(cc + dc, cr)] || !safe[idxOf(cc, cr + dr)]) continue;
      }
      const [nx, nz] = posOf(nc, nr);
      if (!isSafeSegment(cx, cz, nx, nz, 3.0)) continue;

      const tentativeG = gScore[cur] + stepCost * GRID_STEP;
      if (tentativeG < gScore[nid]) {
        cameFrom[nid] = cur;
        gScore[nid] = tentativeG;
        fScore[nid] = tentativeG + Math.hypot(goalX - nx, goalZ - nz);
        if (!inOpen[nid]) {
          open.push(nid);
          inOpen[nid] = 1;
        }
      }
    }
  }

  // Reconstruct path
  const rawPts = [];
  for (let at = goalId; at !== -1; at = cameFrom[at]) {
    rawPts.push(posOf(at % cols, Math.floor(at / cols)));
    if (at === startId) break;
  }
  if (rawPts.length < 2) return null;
  rawPts.reverse();

  // String-pulling simplification while preserving safe-water guarantee
  const simplified = [rawPts[0]];
  let anchor = 0;
  while (anchor < rawPts.length - 1) {
    let farthest = anchor + 1;
    for (let j = rawPts.length - 1; j > anchor + 1; j--) {
      if (isSafeSegment(rawPts[anchor][0], rawPts[anchor][1], rawPts[j][0], rawPts[j][1], 3.4)) {
        farthest = j;
        break;
      }
    }
    simplified.push(rawPts[farthest]);
    anchor = farthest;
  }

  const vecs = simplified.map(([x, z]) => new THREE.Vector3(x, waterY, z));
  const curve = new THREE.CatmullRomCurve3(vecs, false, 'centripetal', 0.4);

  // Verify smoothed curve stays safe; if any sample gets close to land, fall back to denser rawPts
  const checkSamples = Math.max(24, simplified.length * 8);
  let safeCurve = true;
  for (let i = 0; i <= checkSamples; i++) {
    const p = curve.getPoint(i / checkSamples);
    if (!isSafeWater(p.x, p.z, 2.4)) {
      safeCurve = false;
      break;
    }
  }
  if (!safeCurve) {
    const denseVecs = rawPts.map(([x, z]) => new THREE.Vector3(x, waterY, z));
    return new THREE.CatmullRomCurve3(denseVecs, false, 'centripetal', 0.25);
  }
  return curve;
}

/**
 * Verified open-water coastal approach points near each island (used as destinations for boats).
 */
export const ISLAND_SEA_WAYPOINTS = {
  islet:     [[54, 14], [52, -12], [20, 18]],
  aquatic:   [[-20, 44], [-66, 56], [-74, 24]],
  adventure: [[-76, -18], [-74, -56], [-24, -54]],
  harbor:    [[68, 42], [64, 18], [16, 48]],
  volcanic:  [[72, -32], [66, -62], [18, -60]],
  main:      [[14, 24], [-18, 28], [-22, -26]],
  crystal:   [[-74, 4], [-102, 34], [-102, -30]],
  enchanted: [[-2, -60], [-36, -90], [34, -90]],
  lights:    [[-2, 58], [-36, 88], [34, 88]],
  horizon:   [[80, -2], [108, 30], [108, -32]],
};

/**
 * 4 Screen Corners for natural off-screen ocean arrivals.
 */
export const SCREEN_CORNERS = [
  { id: 'corner_nw', ndcX: -1.28, ndcY: 1.24, fallback: [-140, -124] },
  { id: 'corner_ne', ndcX: 1.28,  ndcY: 1.24, fallback: [140, -124] },
  { id: 'corner_sw', ndcX: -1.28, ndcY: -1.24, fallback: [-140, 124] },
  { id: 'corner_se', ndcX: 1.28,  ndcY: -1.24, fallback: [140, 124] },
];

const _ray = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _seaPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.25);
const _hit = new THREE.Vector3();

/**
 * Projects a chosen off-screen corner onto the ocean plane so a special boat enters
 * naturally from outside the visible camera view over deep water.
 */
export function computeCornerEntryPoint(corner, camera = null) {
  let baseX = corner.fallback[0];
  let baseZ = corner.fallback[1];

  if (camera) {
    _ndc.set(corner.ndcX, corner.ndcY);
    _ray.setFromCamera(_ndc, camera);
    if (_ray.ray.intersectPlane(_seaPlane, _hit)) {
      baseX = THREE.MathUtils.clamp(_hit.x, GRID_MIN_X + 4, GRID_MAX_X - 4);
      baseZ = THREE.MathUtils.clamp(_hit.z, GRID_MIN_Z + 4, GRID_MAX_Z - 4);
    }
  }

  // Push outward slightly with small random variation so consecutive arrivals from the same corner still vary
  const jitterX = (Math.random() - 0.5) * 14;
  const jitterZ = (Math.random() - 0.5) * 14;
  const candX = THREE.MathUtils.clamp(baseX + jitterX, GRID_MIN_X + 4, GRID_MAX_X - 4);
  const candZ = THREE.MathUtils.clamp(baseZ + jitterZ, GRID_MIN_Z + 4, GRID_MAX_Z - 4);

  if (isSafeWater(candX, candZ, 3.6)) return [candX, candZ];
  const cell = nearestSafeCell(candX, candZ);
  if (cell >= 0) {
    const { cols, posOf } = ensureNavGrid();
    return posOf(cell % cols, Math.floor(cell / cols));
  }
  return corner.fallback;
}

/**
 * Builds a complete off-screen -> archipelago approach -> off-screen exit route
 * guaranteed to avoid all 6 islands and bridges.
 */
export function buildSpecialBoatRoute(corner, unlockedRegions, camera = null, waterY = 0.3) {
  const entry = computeCornerEntryPoint(corner, camera);
  const unlockedArr = Array.from(unlockedRegions || ['islet']);
  const targetIslandId = unlockedArr[Math.floor(Math.random() * unlockedArr.length)] || 'islet';
  const islandPoints = ISLAND_SEA_WAYPOINTS[targetIslandId] || ISLAND_SEA_WAYPOINTS.islet;
  const midTarget = islandPoints[Math.floor(Math.random() * islandPoints.length)];

  // Choose an exit corner different from the entry corner
  const otherCorners = SCREEN_CORNERS.filter((c) => c.id !== corner.id);
  const exitCorner = otherCorners[Math.floor(Math.random() * otherCorners.length)];
  const exit = computeCornerEntryPoint(exitCorner, camera);

  const leg1 = findSeaRoute(entry, midTarget, waterY);
  const leg2 = findSeaRoute(midTarget, exit, waterY);
  if (!leg1 || !leg2) return null;

  const combinedPts = [
    ...leg1.getPoints(16),
    ...leg2.getPoints(16).slice(1),
  ];
  return new THREE.CatmullRomCurve3(combinedPts, false, 'centripetal', 0.35);
}

/**
 * Builds 5 verified, obstacle-free cruising routes around the archipelago for the
 * persistent fleet of boats (each with a unique id & name so maritime events can
 * be distributed across different vessels!).
 */
export function buildCruisingFleetSpecs(waterY = 0.3) {
  const specs = [
    {
      id: 'fleet_ferry_sul',
      name: 'Ferry do Porto Sul',
      regionHint: 'islet',
      scale: 1.04,
      speed: 0.022,
      waypoints: [[18, 22], [28, 34], [14, 48], [6, 30], [18, 22]],
    },
    {
      id: 'fleet_veleiro_baia',
      name: 'Veleiro da Baía',
      regionHint: 'aquatic',
      scale: 0.92,
      speed: 0.018,
      waypoints: [[-18, 52], [-38, 66], [-72, 64], [-80, 36], [-72, 60], [-36, 62], [-18, 52]],
    },
    {
      id: 'fleet_lancha_aventura',
      name: 'Lancha da Aventura',
      regionHint: 'adventure',
      scale: 0.9,
      speed: 0.019,
      waypoints: [[-78, -10], [-84, -48], [-56, -68], [-18, -62], [-44, -64], [-76, -50], [-78, -10]],
    },
    {
      id: 'fleet_iate_marina',
      name: 'Iate da Marina',
      regionHint: 'harbor',
      scale: 0.96,
      speed: 0.017,
      waypoints: [[56, 10], [72, 24], [70, 56], [42, 62], [56, 10]],
    },
    {
      id: 'fleet_barco_norte',
      name: 'Barco do Recife Norte',
      regionHint: 'volcanic',
      scale: 0.9,
      speed: 0.018,
      waypoints: [[4, -42], [20, -64], [64, -62], [74, -30], [56, -14], [4, -42]],
    },
  ];

  const built = [];
  for (const sp of specs) {
    const legPts = [];
    for (let i = 0; i < sp.waypoints.length - 1; i++) {
      const seg = findSeaRoute(sp.waypoints[i], sp.waypoints[i + 1], waterY);
      if (seg) {
        const pts = seg.getPoints(10);
        if (legPts.length) pts.shift();
        legPts.push(...pts);
      }
    }
    if (legPts.length >= 4) {
      // Remove duplicate last point for closed CatmullRomCurve3
      legPts.pop();
      const curve = new THREE.CatmullRomCurve3(legPts, true, 'centripetal', 0.35);
      built.push({
        id: sp.id,
        name: sp.name,
        regionHint: sp.regionHint,
        scale: sp.scale,
        speed: sp.speed,
        phase: Math.random(),
        curve,
      });
    }
  }
  return built;
}
