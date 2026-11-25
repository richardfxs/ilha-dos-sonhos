import * as THREE from 'three';
import { getProgressionTier, THIEF_CONFIG } from '../data/parkData.js';
import { getTerrainHeight } from '../world/island.js';

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

/**
 * Builds an articulated 3D Thief character matching visitors.js proportions (~0.98m tall)
 * with a recognizable dark outfit, eye mask band, beanie cap, loot sack, and a generous
 * invisible hitbox so clicking the moving runner is smooth and reliable.
 */
function buildThiefRig() {
  const root = new THREE.Group();
  root.userData.isThief = true;

  const darkCoatMat = new THREE.MeshStandardMaterial({ color: '#242933', roughness: 0.72 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#cfd6df', roughness: 0.78 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: '#171b22', roughness: 0.82 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#e6b892', roughness: 0.76 });
  const maskMat = new THREE.MeshStandardMaterial({ color: '#14171d', roughness: 0.65 });
  const beanieMat = new THREE.MeshStandardMaterial({ color: '#2b3240', roughness: 0.85 });
  const sackMat = new THREE.MeshStandardMaterial({ color: '#c49a5c', roughness: 0.9 });

  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.52;
  root.add(bodyPivot);

  // Torso with subtle horizontal stripe accent
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.35, 0.19), darkCoatMat);
  torso.castShadow = true;
  bodyPivot.add(torso);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.295, 0.065, 0.195), stripeMat);
  stripe.position.y = 0.03;
  bodyPivot.add(stripe);

  // Head + eye mask + dark beanie
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), skinMat);
  head.position.y = 0.32;
  head.castShadow = true;
  bodyPivot.add(head);

  const mask = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.12), maskMat);
  mask.position.set(0, 0.33, 0.085);
  bodyPivot.add(mask);

  const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.148, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), beanieMat);
  beanie.position.y = 0.355;
  beanie.castShadow = true;
  bodyPivot.add(beanie);

  // Small loot sack on back
  const sack = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), sackMat);
  sack.position.set(0, 0.04, -0.17);
  sack.scale.set(0.95, 1.15, 0.85);
  sack.castShadow = true;
  bodyPivot.add(sack);

  // Articulated arms
  const armGeo = new THREE.CylinderGeometry(0.044, 0.038, 0.33, 8);
  armGeo.translate(0, -0.16, 0);
  const leftArm = new THREE.Mesh(armGeo, darkCoatMat);
  leftArm.position.set(-0.195, 0.14, 0);
  leftArm.castShadow = true;
  bodyPivot.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, darkCoatMat);
  rightArm.position.set(0.195, 0.14, 0);
  rightArm.castShadow = true;
  bodyPivot.add(rightArm);

  // Articulated legs
  const legGeo = new THREE.CylinderGeometry(0.052, 0.044, 0.35, 8);
  legGeo.translate(0, -0.175, 0);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.082, 0.36, 0);
  leftLeg.castShadow = true;
  root.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0.082, 0.36, 0);
  rightLeg.castShadow = true;
  root.add(rightLeg);

  // Generous invisible hitbox for smooth clicking while running
  const hitbox = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 8, 8),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  );
  hitbox.position.y = 0.72;
  hitbox.userData.isThief = true;
  root.add(hitbox);

  root.traverse((node) => { node.userData.isThief = true; });
  root.scale.setScalar(1.06);

  return { root, bodyPivot, leftArm, rightArm, leftLeg, rightLeg, sack };
}

export function createThiefSystem(scene, pathSystem, overlayLayer, callbacks) {
  const {
    getUnlockedRegions,
    isTutorialEarly = () => false,
    onCapture,
    onEscape,
  } = callbacks;

  let spawnTimer = randomBetween(THIEF_CONFIG.initialDelayMinSec, THIEF_CONFIG.initialDelayMaxSec);
  let active = null;

  function sampleWalkHeight(x, z) {
    if (x > 19.3 && x < 25.7 && Math.abs(z) < 2.2) {
      const t = THREE.MathUtils.clamp((x - 19.3) / 6.4, 0, 1);
      return 0.96 + Math.sin(Math.PI * t) * 0.85;
    }
    return getTerrainHeight(x, z) + 0.06;
  }

  function getIslandPathNodes(islandId) {
    const out = [];
    for (let i = 0; i < pathSystem.nodes.length; i++) {
      if (pathSystem.nodeRegions?.[i] === islandId && !pathSystem.nodeIsBridge?.[i]) {
        out.push(i);
      }
    }
    return out;
  }

  function shortestPathInIsland(startIdx, goalIdx, islandId) {
    const n = pathSystem.nodes.length;
    const dist = new Array(n).fill(Infinity);
    const prev = new Array(n).fill(-1);
    const visited = new Uint8Array(n);
    dist[startIdx] = 0;

    for (let step = 0; step < n; step++) {
      let cur = -1;
      let best = Infinity;
      for (let i = 0; i < n; i++) {
        if (!visited[i] && dist[i] < best) { best = dist[i]; cur = i; }
      }
      if (cur < 0 || cur === goalIdx) break;
      visited[cur] = 1;
      for (const edge of pathSystem.links[cur]) {
        if (pathSystem.nodeRegions?.[edge.to] !== islandId) continue;
        if (dist[edge.to] > best + edge.dist) {
          dist[edge.to] = best + edge.dist;
          prev[edge.to] = cur;
        }
      }
    }

    const route = [];
    for (let at = goalIdx; at !== -1; at = prev[at]) {
      route.push(at);
      if (at === startIdx) break;
    }
    return route[route.length - 1] === startIdx ? route.reverse() : [startIdx];
  }

  function pickNextWaypointRoute(thief) {
    const nodes = thief.islandNodes;
    if (!nodes.length) return;
    const candidates = nodes.filter((idx) => idx !== thief.currentNodeIdx);
    const goal = candidates.length
      ? candidates[Math.floor(Math.random() * candidates.length)]
      : nodes[0];
    const ids = shortestPathInIsland(thief.currentNodeIdx, goal, thief.islandId);
    thief.route = ids.slice(1).map((id) => ({ id, pt: pathSystem.nodes[id].clone() }));
    if (!thief.route.length) {
      thief.route = [{ id: goal, pt: pathSystem.nodes[goal].clone() }];
    }
    thief.waypoint = 0;
  }

  function createMarkerEl() {
    if (!overlayLayer || typeof document === 'undefined') return null;
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'world-balloon sev-thief';
    el.setAttribute('aria-label', 'Ladrão correndo no parque — clique para capturar');
    el.title = 'Ladrão no parque — clique para capturar!';
    el.innerHTML = `<span class="wb-badge"><span class="wb-icon"><svg viewBox="0 0 24 24"><path d="M4 11c2.5-2.5 13.5-2.5 16 0v3.5c-2.2 1.8-4.5 1.8-6.5.2L12 13.5l-1.5 1.2c-2 1.6-4.3 1.6-6.5-.2z"/><circle cx="8.5" cy="12.2" r="1.1"/><circle cx="15.5" cy="12.2" r="1.1"/></svg></span><span class="wb-tip"></span></span>`;
    el._lastX = -9999;
    el._lastY = -9999;

    let hitAt = 0;
    const onHit = (e) => {
      e.stopPropagation();
      e.preventDefault();
      const now = performance.now();
      if (now - hitAt < 250) return;
      hitAt = now;
      captureActiveThief();
    };
    el.addEventListener('pointerdown', onHit);
    el.addEventListener('pointerup', (e) => e.stopPropagation());
    el.addEventListener('click', onHit);
    overlayLayer.appendChild(el);
    return el;
  }

  function cleanupActive() {
    if (!active) return;
    if (active.rig?.root) scene.remove(active.rig.root);
    if (active.markerEl) active.markerEl.remove();
    active = null;
    spawnTimer = randomBetween(THIEF_CONFIG.minSpawnIntervalSec, THIEF_CONFIG.maxSpawnIntervalSec);
  }

  function spawnThief(forcedIslandId = null) {
    if (active) return null;
    const unlockedArr = Array.from(getUnlockedRegions());
    if (!unlockedArr.length) return null;

    // Pick a random unlocked island that has valid path nodes
    const shuffled = forcedIslandId && unlockedArr.includes(forcedIslandId)
      ? [forcedIslandId]
      : [...unlockedArr].sort(() => Math.random() - 0.5);

    let islandId = null;
    let islandNodes = [];
    for (const candidate of shuffled) {
      const nodes = getIslandPathNodes(candidate);
      if (nodes.length >= 2) {
        islandId = candidate;
        islandNodes = nodes;
        break;
      }
    }
    if (!islandId) return null;

    const startNodeIdx = islandNodes[Math.floor(Math.random() * islandNodes.length)];
    const startPt = pathSystem.nodes[startNodeIdx];
    const rig = buildThiefRig();
    const y = sampleWalkHeight(startPt.x, startPt.z);
    rig.root.position.set(startPt.x, y, startPt.z);
    scene.add(rig.root);

    const markerEl = createMarkerEl();

    active = {
      islandId,
      islandNodes,
      currentNodeIdx: startNodeIdx,
      rig,
      markerEl,
      pos: new THREE.Vector3(startPt.x, y, startPt.z),
      heading: Math.random() * Math.PI * 2,
      route: [],
      waypoint: 0,
      state: 'running', // 'running' | 'fleeing' | 'captured'
      roamTimer: THIEF_CONFIG.roamDurationSec,
      fleeTimer: THIEF_CONFIG.fleeDurationSec,
      captureAnimTimer: 0,
      handled: false,
      fleeTarget: null,
    };

    pickNextWaypointRoute(active);
    return active;
  }

  function captureActiveThief() {
    if (!active || active.handled || active.state === 'captured') return false;
    active.handled = true;
    active.state = 'captured';
    active.captureAnimTimer = 1.35;
    if (active.markerEl) {
      active.markerEl.remove();
      active.markerEl = null;
    }

    const tier = getProgressionTier(getUnlockedRegions().size);
    onCapture?.({
      islandId: active.islandId,
      reward: tier.thiefReward,
      securityGain: THIEF_CONFIG.captureSecurityGain,
      satBoost: THIEF_CONFIG.captureSatBoost,
    });
    return true;
  }

  function startFleeing(thief) {
    thief.state = 'fleeing';
    // Choose an outer edge point on the same island so he visibly runs off the playable park area
    let farthest = pathSystem.nodes[thief.islandNodes[0]];
    let bestD = -1;
    for (const idx of thief.islandNodes) {
      const p = pathSystem.nodes[idx];
      const d = (p.x - thief.pos.x) ** 2 + (p.z - thief.pos.z) ** 2;
      if (d > bestD) { bestD = d; farthest = p; }
    }
    const dirX = farthest.x - thief.pos.x;
    const dirZ = farthest.z - thief.pos.z;
    const len = Math.hypot(dirX, dirZ) || 1;
    thief.fleeTarget = new THREE.Vector3(
      farthest.x + (dirX / len) * 6.5,
      sampleWalkHeight(farthest.x, farthest.z),
      farthest.z + (dirZ / len) * 6.5,
    );
  }

  function moveToward(thief, target, speed, dt) {
    const dx = target.x - thief.pos.x;
    const dz = target.z - thief.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.14) return true;
    const step = Math.min(dist, speed * dt);
    const vx = dx / dist;
    const vz = dz / dist;
    thief.pos.x += vx * step;
    thief.pos.z += vz * step;
    thief.pos.y = sampleWalkHeight(thief.pos.x, thief.pos.z);
    const desired = Math.atan2(vx, vz);
    const delta = Math.atan2(Math.sin(desired - thief.heading), Math.cos(desired - thief.heading));
    thief.heading += delta * Math.min(1, dt * 11.0);
    return dist <= step + 0.14;
  }

  const projVec = new THREE.Vector3();
  function projectMarker(thief, camera, width, height) {
    const el = thief.markerEl;
    if (!el || !camera) return;
    projVec.set(thief.pos.x, thief.pos.y + 1.85, thief.pos.z).project(camera);
    if (projVec.z > 1 || projVec.z < -1) {
      if (el.style.display !== 'none') el.style.display = 'none';
      return;
    }
    const sx = Math.round((projVec.x * 0.5 + 0.5) * width);
    const sy = Math.round((-projVec.y * 0.5 + 0.5) * height);
    if (sx < -40 || sx > width + 40 || sy < -40 || sy > height + 40) {
      if (el.style.display !== 'none') el.style.display = 'none';
      return;
    }
    if (el.style.display !== 'flex') el.style.display = 'flex';
    if (Math.abs(sx - el._lastX) >= 1 || Math.abs(sy - el._lastY) >= 1) {
      el._lastX = sx;
      el._lastY = sy;
      el.style.left = `${sx}px`;
      el.style.top = `${sy}px`;
    }
  }

  function update(dt, time, camera, width, height) {
    if (!active) {
      if (isTutorialEarly()) return;
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnThief();
      }
      return;
    }

    const { rig } = active;

    if (active.state === 'captured') {
      active.captureAnimTimer -= dt;
      // Surrender reaction: hands raised high, stops running, gentle shrink-out at the very end
      rig.bodyPivot.rotation.x = -0.06;
      rig.leftArm.rotation.x = -2.65;
      rig.rightArm.rotation.x = -2.65;
      rig.leftArm.rotation.z = -0.32;
      rig.rightArm.rotation.z = 0.32;
      rig.leftLeg.rotation.x = 0;
      rig.rightLeg.rotation.x = 0;
      rig.bodyPivot.position.y = 0.52 + Math.abs(Math.sin(time * 8)) * 0.05;
      if (active.captureAnimTimer < 0.35) {
        const s = Math.max(0.01, (active.captureAnimTimer / 0.35) * 1.06);
        rig.root.scale.setScalar(s);
      }
      if (active.captureAnimTimer <= 0) {
        cleanupActive();
      }
      return;
    }

    if (active.state === 'running') {
      active.roamTimer -= dt;
      if (active.roamTimer <= 0) {
        startFleeing(active);
      } else {
        while (active.waypoint < active.route.length && moveToward(active, active.route[active.waypoint].pt, THIEF_CONFIG.runSpeed, dt)) {
          active.currentNodeIdx = active.route[active.waypoint].id;
          active.waypoint++;
        }
        if (active.waypoint >= active.route.length) {
          pickNextWaypointRoute(active);
        }
      }
    } else if (active.state === 'fleeing') {
      active.fleeTimer -= dt;
      const reached = active.fleeTarget ? moveToward(active, active.fleeTarget, THIEF_CONFIG.runSpeed * 1.18, dt) : true;
      if (reached || active.fleeTimer <= 0) {
        if (!active.handled) {
          active.handled = true;
          const tier = getProgressionTier(getUnlockedRegions().size);
          onEscape?.({
            islandId: active.islandId,
            securityLoss: THIEF_CONFIG.escapeSecurityLoss,
            satPenalty: tier.thiefEscapeSatPenalty,
          });
        }
        cleanupActive();
        return;
      }
    }

    // Distinct dynamic running animation (leaning forward, rapid stride & arms)
    const runCycle = time * THIEF_CONFIG.runSpeed * 5.6;
    const stride = Math.sin(runCycle) * 0.92;
    const bounce = Math.abs(Math.sin(runCycle)) * 0.085;

    rig.root.position.copy(active.pos);
    rig.root.rotation.y = active.heading;
    rig.bodyPivot.position.y = 0.52 + bounce;
    rig.bodyPivot.rotation.x = 0.22; // Distinct forward sprint lean
    rig.leftArm.rotation.x = -stride * 1.05;
    rig.rightArm.rotation.x = stride * 1.05;
    rig.leftArm.rotation.z = -0.14;
    rig.rightArm.rotation.z = 0.14;
    rig.leftLeg.rotation.x = stride;
    rig.rightLeg.rotation.x = -stride;

    projectMarker(active, camera, width, height);
  }

  function reset() {
    cleanupActive();
    spawnTimer = randomBetween(THIEF_CONFIG.initialDelayMinSec, THIEF_CONFIG.initialDelayMaxSec);
  }

  return {
    update,
    spawnThief,
    captureActiveThief,
    reset,
    getActiveThief: () => active,
  };
}
