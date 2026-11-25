import * as THREE from 'three';
import { getTerrainHeight } from '../world/island.js';
import { getBridgeDeckHeight } from '../world/bridges.js';

function makeRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const MAX_AGENTS = 128; // Supports up to 104 visitors + 24 uniformed staff across all 10 islands!

const VISITOR_CATEGORIES = [
  { id: 'family',     label: 'Família',    spendMult: 1.05, rideBias: 0.45, restBias: 0.35, photoBias: 0.25 },
  { id: 'couple',     label: 'Casal',      spendMult: 1.12, rideBias: 0.4,  restBias: 0.3,  photoBias: 0.4 },
  { id: 'tourist',    label: 'Turista',    spendMult: 1.15, rideBias: 0.45, restBias: 0.25, photoBias: 0.55 },
  { id: 'adventurer', label: 'Aventureiro',spendMult: 1.08, rideBias: 0.72, restBias: 0.15, photoBias: 0.2 },
  { id: 'vip',        label: 'VIP',        spendMult: 1.38, rideBias: 0.55, restBias: 0.3,  photoBias: 0.35 },
  { id: 'friends',    label: 'Amigos',     spendMult: 1.04, rideBias: 0.62, restBias: 0.2,  photoBias: 0.3 },
];

export function createCrowdSystem(scene, pathSystem, isRegionUnlocked = () => true) {
  const rand = makeRandom(884211);
  const agents = [];
  const rideQueues = [];
  const solidObstacles = []; // [{ x, z, radius }] — buildings & attractions only!
  const restSpots = [];      // [{ x, z, regionId, entryNode }] — benches, gazebos, tables
  const shopSpots = [];      // [{ x, z, regionId, entryNode }] — restaurants & kiosks

  const shirtPalette = ['#e8526e', '#2ea3db', '#f5ab38', '#906dd1', '#38b07b', '#f27844', '#ebd849', '#eb79b8', '#48c9c2'];
  const pantsPalette = ['#2d4968', '#23364d', '#495064', '#2e5d6e', '#6d5746'];
  const hairPalette = ['#35241f', '#5e3a25', '#1f2026', '#8d5330', '#cca052', '#4a2e22'];
  const skinPalette = ['#f8d4b2', '#ecba90', '#d89b70', '#ba7a58', '#f2c79f'];

  // Articulated instanced character parts
  const torsoGeo = new THREE.BoxGeometry(0.28, 0.34, 0.18);
  const headGeo = new THREE.SphereGeometry(0.135, 10, 8);
  const hairGeo = new THREE.SphereGeometry(0.145, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const armGeo = new THREE.CylinderGeometry(0.044, 0.038, 0.32, 7);
  armGeo.translate(0, -0.16, 0);
  const legGeo = new THREE.CylinderGeometry(0.052, 0.044, 0.34, 7);
  legGeo.translate(0, -0.17, 0);
  const hatGeo = new THREE.CylinderGeometry(0.11, 0.17, 0.08, 10);
  const packGeo = new THREE.BoxGeometry(0.2, 0.24, 0.11);

  const mkInst = (geo, count, roughness = 0.72) => {
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness }), count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };

  const parts = {
    torso: mkInst(torsoGeo, MAX_AGENTS, 0.68),
    head: mkInst(headGeo, MAX_AGENTS, 0.76),
    hair: mkInst(hairGeo, MAX_AGENTS, 0.88),
    arms: mkInst(armGeo, MAX_AGENTS * 2, 0.72),
    legs: mkInst(legGeo, MAX_AGENTS * 2, 0.78),
    hats: mkInst(hatGeo, MAX_AGENTS, 0.65),
    packs: mkInst(packGeo, MAX_AGENTS, 0.7),
  };

  const zeroMatrix = new THREE.Matrix4().makeScale(0.0001, 0.0001, 0.0001);
  for (let i = 0; i < MAX_AGENTS; i++) {
    for (const k of ['torso', 'head', 'hair', 'hats', 'packs']) parts[k].setMatrixAt(i, zeroMatrix);
    parts.arms.setMatrixAt(i * 2, zeroMatrix);
    parts.arms.setMatrixAt(i * 2 + 1, zeroMatrix);
    parts.legs.setMatrixAt(i * 2, zeroMatrix);
    parts.legs.setMatrixAt(i * 2 + 1, zeroMatrix);
  }

  // ---- COLLIDERS & LIVING SPOTS REGISTRATION ----
  function registerSolidObstacle(x, z, radius) {
    if (radius < 1.15) return; // Small props (flowers, lamps, bins) never block passages!
    solidObstacles.push({ x, z, radius: Math.max(0.9, radius * 0.82) });
  }

  function registerRestSpot(x, z, regionId) {
    restSpots.push({ x, z, regionId, entryNode: nearestNode(x, z, false) });
  }

  function registerShopSpot(x, z, regionId) {
    shopSpots.push({ x, z, regionId, entryNode: nearestNode(x, z, false) });
  }

  function isNodeAllowed(idx) {
    const reg = pathSystem.nodeRegions?.[idx];
    if (!reg || !isRegionUnlocked(reg)) return false;
    if (pathSystem.nodeIsBridge?.[idx]) {
      for (const edge of pathSystem.links[idx]) {
        const nReg = pathSystem.nodeRegions?.[edge.to];
        if (nReg && !isRegionUnlocked(nReg)) return false;
      }
    }
    return true;
  }

  function getAllowedNodeIndices() {
    const out = [];
    for (let i = 0; i < pathSystem.nodes.length; i++) {
      if (isNodeAllowed(i)) out.push(i);
    }
    return out;
  }

  function nearestNode(x, z, requireAllowed = true) {
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < pathSystem.nodes.length; i++) {
      if (requireAllowed && !isNodeAllowed(i)) continue;
      const p = pathSystem.nodes[i];
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
    if (best < 0 && requireAllowed) return nearestNode(x, z, false);
    return Math.max(0, best);
  }

  function shortestPath(start, goal) {
    const n = pathSystem.nodes.length;
    const dist = new Array(n).fill(Infinity);
    const prev = new Array(n).fill(-1);
    const visited = new Uint8Array(n);
    dist[start] = 0;
    for (let step = 0; step < n; step++) {
      let cur = -1;
      let best = Infinity;
      for (let i = 0; i < n; i++) {
        if (!visited[i] && dist[i] < best) { best = dist[i]; cur = i; }
      }
      if (cur < 0 || cur === goal) break;
      visited[cur] = 1;
      for (const edge of pathSystem.links[cur]) {
        if (!isNodeAllowed(edge.to)) continue;
        if (dist[edge.to] > best + edge.dist) {
          dist[edge.to] = best + edge.dist;
          prev[edge.to] = cur;
        }
      }
    }
    const route = [];
    for (let at = goal; at !== -1; at = prev[at]) {
      route.push(at);
      if (at === start) break;
    }
    return route[route.length - 1] === start ? route.reverse() : [start];
  }

  function sampleWalkHeight(x, z) {
    const bh = getBridgeDeckHeight(x, z);
    if (bh !== null) return bh;
    return getTerrainHeight(x, z) + 0.06;
  }

  function pushOutOfObstacles(x, z) {
    let ox = x;
    let oz = z;
    for (let i = 0; i < solidObstacles.length; i++) {
      const ob = solidObstacles[i];
      const dx = ox - ob.x;
      const dz = oz - ob.z;
      const minD = ob.radius + 0.38;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD) {
        const d = Math.sqrt(dSq) || 0.01;
        ox = ob.x + (dx / d) * minD;
        oz = ob.z + (dz / d) * minD;
      }
    }
    return { x: ox, z: oz };
  }

  function planRoute(agent, targetNode, finalPoint = null, mode = 'walk') {
    const start = nearestNode(agent.pos.x, agent.pos.z);
    const ids = shortestPath(start, targetNode);
    const pts = ids.slice(1).map((id) => pathSystem.nodes[id].clone());
    if (finalPoint) {
      const safe = pushOutOfObstacles(finalPoint.x, finalPoint.z);
      pts.push(new THREE.Vector3(safe.x, sampleWalkHeight(safe.x, safe.z), safe.z));
    }
    if (!pts.length) pts.push(pathSystem.nodes[targetNode].clone());
    agent.route = pts;
    agent.waypoint = 0;
    agent.mode = mode;
  }

  function applyColors(agent) {
    const i = agent.index;
    const cShirt = new THREE.Color(agent.shirt);
    const cSkin = new THREE.Color(agent.skin);
    const cHair = new THREE.Color(agent.hair);
    const cPants = new THREE.Color(agent.pants);
    const cHat = new THREE.Color(agent.hatColor);
    const cPack = new THREE.Color(agent.packColor);

    parts.torso.setColorAt(i, cShirt);
    parts.head.setColorAt(i, cSkin);
    parts.hair.setColorAt(i, cHair);
    parts.arms.setColorAt(i * 2, cShirt);
    parts.arms.setColorAt(i * 2 + 1, cShirt);
    parts.legs.setColorAt(i * 2, cPants);
    parts.legs.setColorAt(i * 2 + 1, cPants);
    parts.hats.setColorAt(i, cHat);
    parts.packs.setColorAt(i, cPack);

    for (const m of Object.values(parts)) {
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  let nextGroupId = 1;
  function spawnAgent({ isStaff = false, staffRole = null, x = null, z = null, staffUid = null, leader = null, category = null } = {}) {
    const allowed = getAllowedNodeIndices();
    if (!allowed.length) return null;
    let reuseIdx = agents.findIndex((a) => a.retired);
    if (reuseIdx < 0 && agents.length >= MAX_AGENTS) return null;
    const index = reuseIdx >= 0 ? reuseIdx : agents.length;
    const spawnNode = pathSystem.nodes[allowed[Math.floor(rand() * allowed.length)]];
    const rawX = x ?? spawnNode.x + (rand() - 0.5) * 0.7;
    const rawZ = z ?? spawnNode.z + (rand() - 0.5) * 0.7;
    const safe = pushOutOfObstacles(rawX, rawZ);
    const cat = category || VISITOR_CATEGORIES[index % VISITOR_CATEGORIES.length];
    const isChild = !isStaff && leader && cat.id === 'family' && rand() < 0.55;

    const agent = {
      index,
      uid: staffUid || `ag_${index}_${Date.now()}`,
      retired: false,
      isStaff,
      staffRole,
      category: cat,
      isChild,
      groupId: leader ? leader.groupId : nextGroupId++,
      leader: leader || null,
      pos: new THREE.Vector3(safe.x, sampleWalkHeight(safe.x, safe.z), safe.z),
      heading: rand() * Math.PI * 2,
      speed: isStaff ? 1.55 : (leader ? leader.speed : 1.05 + rand() * 0.45),
      scale: isStaff ? 0.98 : (isChild ? 0.68 : 0.85 + rand() * 0.14),
      phase: rand() * Math.PI * 2,
      cycle: rand() * Math.PI * 2,
      shirt: isStaff ? staffRole.uniform : (cat.id === 'vip' ? '#ffd15b' : shirtPalette[index % shirtPalette.length]),
      pants: isStaff ? '#1e2c3a' : pantsPalette[index % pantsPalette.length],
      hair: hairPalette[index % hairPalette.length],
      skin: skinPalette[index % skinPalette.length],
      hasHat: isStaff || cat.id === 'tourist' || cat.id === 'vip' || index % 4 === 0,
      hatColor: isStaff ? staffRole.hatColor : (cat.id === 'vip' ? '#242933' : shirtPalette[(index + 4) % shirtPalette.length]),
      hasPack: isStaff || cat.id === 'adventurer' || cat.id === 'tourist' || index % 5 === 1,
      packColor: isStaff ? '#ffd15b' : '#d68f45',
      route: [],
      waypoint: 0,
      mode: 'idle', // 'idle' | 'walk' | 'toQueue' | 'queue' | 'riding' | 'toRest' | 'resting' | 'toShop' | 'shopping' | 'photo'
      timer: rand() * 1.5,
      mood: 'neutral',
      moodTimer: 0,
      ride: null,
      visible: true,
      // Visitor individual needs (0 = satisfied, 100 = urgent)
      needs: {
        hunger: 15 + rand() * 35,
        thirst: 15 + rand() * 35,
        energy: 65 + rand() * 35, // 100 = rested, 0 = tired
        fun: 55 + rand() * 35,
      },
    };

    if (reuseIdx >= 0) agents[reuseIdx] = agent;
    else agents.push(agent);
    applyColors(agent);
    startWander(agent);
    return agent;
  }

  function spawnVisitor(x = null, z = null) {
    const first = spawnAgent({ isStaff: false, x, z });
    // Naturally form social pairs/families/friends (~30% of spawns) without exceeding cap
    if (first && (first.category.id === 'family' || first.category.id === 'couple' || first.category.id === 'friends') && rand() < 0.3) {
      spawnAgent({
        isStaff: false,
        x: first.pos.x + 0.55,
        z: first.pos.z + 0.45,
        leader: first,
        category: first.category,
      });
    }
    return first;
  }

  function retireAgent(agent) {
    if (!agent) return;
    agent.retired = true;
    agent.visible = false;
    const i = agent.index;
    for (const k of ['torso', 'head', 'hair', 'hats', 'packs']) parts[k].setMatrixAt(i, zeroMatrix);
    parts.arms.setMatrixAt(i * 2, zeroMatrix);
    parts.arms.setMatrixAt(i * 2 + 1, zeroMatrix);
    parts.legs.setMatrixAt(i * 2, zeroMatrix);
    parts.legs.setMatrixAt(i * 2 + 1, zeroMatrix);
    for (const m of Object.values(parts)) m.instanceMatrix.needsUpdate = true;
  }

  function registerRideQueue(x, z, radius, capacity = 6, regionId = 'islet', entityRef = null) {
    const entryNode = nearestNode(x, z, false);
    const nodePos = pathSystem.nodes[entryNode];
    const dir = new THREE.Vector2(nodePos.x - x, nodePos.z - z);
    if (dir.lengthSq() < 0.01) dir.set(0, 1);
    else dir.normalize();

    const qOrigin = new THREE.Vector2(x + dir.x * (radius + 0.75), z + dir.y * (radius + 0.75));
    const qExit = new THREE.Vector2(x + dir.x * (radius + 1.15) - dir.y * 1.1, z + dir.y * (radius + 1.15) + dir.x * 1.1);
    const ride = {
      x,
      z,
      radius,
      regionId,
      entityRef,
      capacity,
      duration: 6.5 + rand() * 2.5,
      waiting: [],
      activeRiders: 0,
      entryNode,
      qOrigin,
      qDir: dir,
      qExit,
    };
    rideQueues.push(ride);
    return ride;
  }

  function queueSlot(ride, idx) {
    const row = Math.floor(idx / 2);
    const col = idx % 2;
    const sideX = -ride.qDir.y;
    const sideZ = ride.qDir.x;
    return {
      x: ride.qOrigin.x + ride.qDir.x * row * 0.62 + sideX * (col - 0.5) * 0.54,
      z: ride.qOrigin.y + ride.qDir.y * row * 0.62 + sideZ * (col - 0.5) * 0.54,
    };
  }

  function joinQueue(agent, ride) {
    if (!isRegionUnlocked(ride.regionId)) return false;
    if (ride.entityRef && ride.entityRef.status === 'broken') return false;
    if (ride.waiting.length >= 8) return false;
    const start = nearestNode(agent.pos.x, agent.pos.z, true);
    const path = shortestPath(start, ride.entryNode);
    if (path.length <= 1 && start !== ride.entryNode) return false;
    ride.waiting.push(agent);
    agent.ride = ride;
    const slot = queueSlot(ride, ride.waiting.length - 1);
    planRoute(agent, ride.entryNode, slot, 'toQueue');
    return true;
  }

  function startWander(agent) {
    const allowed = getAllowedNodeIndices();
    if (!allowed.length) return;
    const from = nearestNode(agent.pos.x, agent.pos.z, true);
    const fromReg = pathSystem.nodeRegions?.[from];
    const sameIsland = allowed.filter((idx) => pathSystem.nodeRegions?.[idx] === fromReg && idx !== from);
    const pool = sameIsland.length && rand() < 0.78 ? sameIsland : allowed;
    const to = pool[Math.floor(rand() * pool.length)];
    planRoute(agent, to, null, 'walk');
  }

  function decideNextActivity(agent) {
    if (agent.isStaff) {
      startWander(agent);
      return;
    }
    // Social companion follows leader if leader is walking/resting nearby
    if (agent.leader && !agent.leader.retired && agent.leader.visible && agent.leader.mode !== 'riding') {
      const distL = agent.pos.distanceTo(agent.leader.pos);
      if (distL > 2.2 && distL < 22) {
        const targetNode = nearestNode(agent.leader.pos.x, agent.leader.pos.z, true);
        planRoute(agent, targetNode, { x: agent.leader.pos.x + 0.5, z: agent.leader.pos.z + 0.5 }, 'walk');
        return;
      }
    }

    const curNode = nearestNode(agent.pos.x, agent.pos.z, true);
    const curReg = pathSystem.nodeRegions?.[curNode];

    // 1. Hungry or thirsty -> visit a restaurant / kiosk on the same unlocked island!
    if (agent.needs.hunger > 68 || agent.needs.thirst > 68) {
      const localShops = shopSpots.filter((s) => isRegionUnlocked(s.regionId) && s.regionId === curReg);
      if (localShops.length) {
        const shop = localShops[Math.floor(rand() * localShops.length)];
        planRoute(agent, shop.entryNode, { x: shop.x, z: shop.z }, 'toShop');
        return;
      }
    }

    // 2. Tired -> sit and rest at a bench, gazebo, or patio table!
    if (agent.needs.energy < 38) {
      const localRest = restSpots.filter((r) => isRegionUnlocked(r.regionId) && r.regionId === curReg);
      if (localRest.length) {
        const spot = localRest[Math.floor(rand() * localRest.length)];
        planRoute(agent, spot.entryNode, { x: spot.x, z: spot.z }, 'toRest');
        return;
      }
    }

    // 3. Take a souvenir photo (tourists / couples / families)
    if (rand() < agent.category.photoBias * 0.35) {
      agent.mode = 'photo';
      agent.timer = 2.4 + rand() * 1.6;
      return;
    }

    // 4. Ride an attraction (respecting category preference & operational status)
    const unlockedRides = rideQueues.filter((r) => isRegionUnlocked(r.regionId) && r.entityRef?.status !== 'broken');
    const localRides = unlockedRides.filter((r) => r.regionId === curReg);
    const ridePool = localRides.length ? localRides : unlockedRides;
    if (ridePool.length && rand() < agent.category.rideBias) {
      const ride = ridePool[Math.floor(rand() * ridePool.length)];
      if (joinQueue(agent, ride)) return;
    }

    startWander(agent);
  }

  function moveStep(agent, target, dt) {
    const dx = target.x - agent.pos.x;
    const dz = target.z - agent.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.12) return true;
    const step = Math.min(dist, agent.speed * dt);
    const vx = dx / dist;
    const vz = dz / dist;
    const nextX = agent.pos.x + vx * step;
    const nextZ = agent.pos.z + vz * step;

    // Apply solid obstacle avoidance so NPCs NEVER walk through buildings or attractions!
    const safe = pushOutOfObstacles(nextX, nextZ);
    agent.pos.x = safe.x;
    agent.pos.z = safe.z;
    agent.pos.y = sampleWalkHeight(agent.pos.x, agent.pos.z);

    const desired = Math.atan2(vx, vz);
    const delta = Math.atan2(Math.sin(desired - agent.heading), Math.cos(desired - agent.heading));
    agent.heading += delta * Math.min(1, dt * 8.0);
    return dist <= step + 0.12;
  }

  const mMat = new THREE.Matrix4();
  const mPos = new THREE.Vector3();
  const mQuat = new THREE.Quaternion();
  const mLocalQ = new THREE.Quaternion();
  const mWorldQ = new THREE.Quaternion();
  const mScale = new THREE.Vector3();
  const mEuler = new THREE.Euler();
  const upVec = new THREE.Vector3(0, 1, 0);

  function setPart(mesh, idx, agent, lx, ly, lz, localQ, sx = 1, sy = 1, sz = 1) {
    const s = agent.visible ? agent.scale : 0.0001;
    mPos.set(lx * s, ly * s, lz * s).applyQuaternion(mQuat).add(agent.pos);
    mWorldQ.copy(mQuat).multiply(localQ);
    mScale.set(s * sx, s * sy, s * sz);
    mMat.compose(mPos, mWorldQ, mScale);
    mesh.setMatrixAt(idx, mMat);
  }

  let sepFrameCounter = 0;

  function update(dt, time) {
    // 1. Simulate AI state machines & visitor needs
    for (const a of agents) {
      if (a.retired) continue;
      if (a.moodTimer > 0) {
        a.moodTimer -= dt;
        if (a.moodTimer <= 0) a.mood = 'neutral';
      }

      if (!a.isStaff) {
        a.needs.hunger = Math.min(100, a.needs.hunger + dt * 0.45);
        a.needs.thirst = Math.min(100, a.needs.thirst + dt * 0.55);
        a.needs.energy = Math.max(5, a.needs.energy - dt * (a.mode === 'resting' ? -6.5 : 0.35));
        a.needs.fun = Math.max(10, a.needs.fun - dt * 0.22);
      }

      if (a.mode === 'riding') {
        a.timer -= dt;
        if (a.timer <= 0) {
          a.ride.activeRiders = Math.max(0, a.ride.activeRiders - 1);
          a.visible = true;
          const safeExit = pushOutOfObstacles(a.ride.qExit.x, a.ride.qExit.y);
          a.pos.set(safeExit.x, sampleWalkHeight(safeExit.x, safeExit.z), safeExit.z);
          a.mood = 'happy';
          a.moodTimer = 3.6;
          a.needs.fun = Math.min(100, a.needs.fun + 45);
          a.needs.energy = Math.max(10, a.needs.energy - 8);
          a.ride = null;
          startWander(a);
        }
        continue;
      }

      if (a.mode === 'toQueue') {
        if (a.ride?.entityRef?.status === 'broken') {
          const i = a.ride.waiting.indexOf(a);
          if (i >= 0) a.ride.waiting.splice(i, 1);
          a.ride = null;
          startWander(a);
          continue;
        }
        while (a.waypoint < a.route.length && moveStep(a, a.route[a.waypoint], dt)) a.waypoint++;
        if (a.waypoint >= a.route.length) {
          a.mode = 'queue';
          a.timer = 0.6 + rand() * 1.0;
        }
      } else if (a.mode === 'queue') {
        if (!a.ride || a.ride.entityRef?.status === 'broken') {
          if (a.ride) {
            const i = a.ride.waiting.indexOf(a);
            if (i >= 0) a.ride.waiting.splice(i, 1);
          }
          a.ride = null;
          startWander(a);
          continue;
        }
        const idx = a.ride.waiting.indexOf(a);
        if (idx < 0) { startWander(a); continue; }
        const slot = queueSlot(a.ride, idx);
        moveStep(a, slot, dt);
        if (idx === 0) a.timer -= dt;
      } else if (a.mode === 'toRest') {
        while (a.waypoint < a.route.length && moveStep(a, a.route[a.waypoint], dt)) a.waypoint++;
        if (a.waypoint >= a.route.length) {
          a.mode = 'resting';
          a.timer = 4.2 + rand() * 2.5;
        }
      } else if (a.mode === 'resting') {
        a.timer -= dt;
        if (a.timer <= 0) {
          a.needs.energy = Math.min(100, a.needs.energy + 48);
          a.mood = 'happy';
          a.moodTimer = 2.0;
          startWander(a);
        }
      } else if (a.mode === 'toShop') {
        while (a.waypoint < a.route.length && moveStep(a, a.route[a.waypoint], dt)) a.waypoint++;
        if (a.waypoint >= a.route.length) {
          a.mode = 'shopping';
          a.timer = 3.0 + rand() * 1.8;
        }
      } else if (a.mode === 'shopping') {
        a.timer -= dt;
        if (a.timer <= 0) {
          a.needs.hunger = Math.max(0, a.needs.hunger - 58);
          a.needs.thirst = Math.max(0, a.needs.thirst - 62);
          a.mood = 'happy';
          a.moodTimer = 2.5;
          startWander(a);
        }
      } else if (a.mode === 'photo') {
        a.timer -= dt;
        if (a.timer <= 0) {
          a.needs.fun = Math.min(100, a.needs.fun + 16);
          startWander(a);
        }
      } else if (a.mode === 'walk') {
        while (a.waypoint < a.route.length && moveStep(a, a.route[a.waypoint], dt)) a.waypoint++;
        if (a.waypoint >= a.route.length) {
          a.mode = 'idle';
          a.timer = a.isStaff ? 0.6 + rand() * 1.1 : 1.0 + rand() * 2.0;
        }
      } else if (a.mode === 'idle') {
        a.timer -= dt;
        if (a.timer <= 0) decideNextActivity(a);
      }
    }

    // 2. Lightweight personal-space separation every 3 frames so visitors don't stack
    sepFrameCounter = (sepFrameCounter + 1) % 3;
    if (sepFrameCounter === 0) {
      const minDist = 0.42;
      const minSq = minDist * minDist;
      for (let i = 0; i < agents.length; i++) {
        const a = agents[i];
        if (a.retired || !a.visible || a.mode === 'queue') continue;
        for (let j = i + 1; j < agents.length; j++) {
          const b = agents[j];
          if (b.retired || !b.visible || b.mode === 'queue') continue;
          const dx = b.pos.x - a.pos.x;
          const dz = b.pos.z - a.pos.z;
          const dSq = dx * dx + dz * dz;
          if (dSq > 0.0001 && dSq < minSq) {
            const d = Math.sqrt(dSq);
            const push = (minDist - d) * 0.25;
            const nx = dx / d;
            const nz = dz / d;
            a.pos.x -= nx * push;
            a.pos.z -= nz * push;
            b.pos.x += nx * push;
            b.pos.z += nz * push;
          }
        }
      }
    }

    // 3. Board queued riders (only on unlocked & operational rides!)
    for (const ride of rideQueues) {
      if (!isRegionUnlocked(ride.regionId)) continue;
      if (ride.entityRef && ride.entityRef.status === 'broken') continue;
      const front = ride.waiting[0];
      if (front && front.mode === 'queue' && front.timer <= 0 && ride.activeRiders < ride.capacity) {
        ride.waiting.shift();
        ride.activeRiders++;
        front.mode = 'riding';
        front.visible = false;
        front.timer = ride.duration;
      }
    }

    // 4. Update articulated instanced matrices (walk, rest/sit, photo, celebrate!)
    for (const a of agents) {
      if (a.retired) continue;
      const i = a.index;
      const walking = a.mode === 'walk' || a.mode === 'toQueue' || a.mode === 'toRest' || a.mode === 'toShop';
      const resting = a.mode === 'resting';
      const takingPhoto = a.mode === 'photo';
      const happy = a.mood === 'happy' && a.moodTimer > 0;
      const cycle = a.cycle + (walking ? time * a.speed * 6.2 : time * 1.1);
      const stride = walking ? Math.sin(cycle) * 0.55 : 0;
      const sitOffset = resting ? -0.14 : 0;
      const bob = (walking ? Math.abs(Math.sin(cycle)) * 0.04 : 0) + (happy ? Math.abs(Math.sin(time * 9 + a.phase)) * 0.14 : 0) + sitOffset;

      mQuat.setFromAxisAngle(upVec, a.heading);
      mLocalQ.setFromEuler(mEuler.set(walking ? stride * 0.08 : 0, 0, 0));

      setPart(parts.torso, i, a, 0, 0.52 + bob, 0, mLocalQ);
      setPart(parts.head, i, a, 0, 0.84 + bob, 0, mLocalQ);
      setPart(parts.hair, i, a, 0, 0.89 + bob, 0, mLocalQ);
      setPart(parts.hats, i, a, 0, 0.99 + bob, 0, mLocalQ, a.hasHat ? 1 : 0.0001, a.hasHat ? 1 : 0.0001, a.hasHat ? 1 : 0.0001);
      setPart(parts.packs, i, a, 0, 0.53 + bob, -0.13, mLocalQ, a.hasPack ? 1 : 0.0001, a.hasPack ? 1 : 0.0001, a.hasPack ? 1 : 0.0001);

      for (let side = 0; side < 2; side++) {
        const sgn = side === 0 ? -1 : 1;
        const armSwing = takingPhoto
          ? -1.25
          : happy
            ? -2.4
            : (walking ? -stride * 0.85 : Math.sin(time * 1.8 + a.phase) * 0.06);
        mLocalQ.setFromEuler(mEuler.set(armSwing, 0, happy ? sgn * 0.45 : sgn * 0.12));
        setPart(parts.arms, i * 2 + side, a, sgn * 0.19, 0.66 + bob, 0, mLocalQ);

        const legSwing = resting ? -1.2 : (side === 0 ? stride : -stride);
        mLocalQ.setFromEuler(mEuler.set(legSwing, 0, 0));
        setPart(parts.legs, i * 2 + side, a, sgn * 0.08, 0.36 + bob, resting ? 0.08 : 0, mLocalQ);
      }
    }

    for (const m of Object.values(parts)) m.instanceMatrix.needsUpdate = true;
  }

  function resetCrowd() {
    for (const a of agents) {
      if (!a.retired) retireAgent(a);
    }
    for (const ride of rideQueues) {
      ride.waiting.length = 0;
      ride.activeRiders = 0;
    }
  }

  function getVisitorCountByRegion() {
    const counts = {};
    for (const a of agents) {
      if (a.retired || a.isStaff) continue;
      const nIdx = nearestNode(a.pos.x, a.pos.z, false);
      const reg = pathSystem.nodeRegions?.[nIdx] || 'islet';
      counts[reg] = (counts[reg] || 0) + 1;
    }
    return counts;
  }

  function getAverageNeeds() {
    let n = 0;
    let hunger = 0;
    let energy = 0;
    let fun = 0;
    for (const a of agents) {
      if (a.retired || a.isStaff) continue;
      n++;
      hunger += a.needs.hunger;
      energy += a.needs.energy;
      fun += a.needs.fun;
    }
    if (!n) return { hunger: 25, energy: 80, fun: 80 };
    return { hunger: Math.round(hunger / n), energy: Math.round(energy / n), fun: Math.round(fun / n) };
  }

  function getRandomVisitorPosition() {
    const active = agents.filter((a) => !a.retired && !a.isStaff && a.visible);
    if (!active.length) return null;
    return active[0].pos;
  }

  return {
    agents,
    rideQueues,
    spawnVisitor,
    spawnStaff: (staffRole, x, z, uid) => spawnAgent({ isStaff: true, staffRole, x, z, staffUid: uid }),
    retireAgent,
    resetCrowd,
    registerRideQueue,
    registerSolidObstacle,
    registerRestSpot,
    registerShopSpot,
    pushOutOfObstacles,
    getVisitorCount: () => agents.filter((a) => !a.retired && !a.isStaff).length,
    getVisitorCountByRegion,
    getAverageNeeds,
    getRandomVisitorPosition,
    getStaffCount: () => agents.filter((a) => !a.retired && a.isStaff).length,
    getHappyCount: () => agents.filter((a) => !a.retired && !a.isStaff && a.mood === 'happy').length,
    getWaitingCount: () => rideQueues.reduce((sum, r) => sum + r.waiting.length, 0),
    update,
  };
}
