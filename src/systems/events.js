import * as THREE from 'three';
import {
  ATTRACTION_EVENT_TEMPLATES,
  BOAT_EVENT_TEMPLATES,
  getProgressionTier,
  ISLAND_BY_ID,
} from '../data/parkData.js';
import { loadParkAsset } from '../assets/asset-library.js';
import { WATER_LEVEL } from '../world/island.js';
import { buildSpecialBoatRoute, SCREEN_CORNERS } from './maritime.js';

/**
 * Pure helper exported for automated testing: picks an eligible boat randomly
 * while avoiding the immediately preceding boat whenever other choices exist.
 */
export function selectNextEventBoat(candidates, lastBoatId) {
  if (!Array.isArray(candidates) || !candidates.length) return null;
  const filtered = candidates.length > 1 && lastBoatId
    ? candidates.filter((c) => c.id !== lastBoatId)
    : candidates;
  const pool = filtered.length ? filtered : candidates;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function createEventManager(scene, overlayLayer, callbacks) {
  const {
    getUnlockedRegions,
    getManageableEntities,
    getStaffCounts,
    getCruisingBoats = () => [],
    onSelectEntity,
    onSelectBoat,
    onEntityEventSpawned,
    onBoatEventSpawned,
  } = callbacks;

  let attractionTimer = 15;
  let boatTimer = 26;
  let activeBoat = null;
  let specialBoatTemplate = null;
  let lastEventBoatId = null;
  let lastCornerId = null;
  let lastCameraRef = null;

  // Shared golden beacon attached to whichever vessel carries the active maritime event
  function createBeaconGroup() {
    const grp = new THREE.Group();
    grp.name = 'SpecialBoatBeaconGroup';
    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.45, 0),
      new THREE.MeshStandardMaterial({ color: '#ffe066', emissive: '#ffae2b', emissiveIntensity: 1.8, roughness: 0.2 }),
    );
    beacon.position.set(0, 3.3, 0.18);
    beacon.name = 'SpecialBoatBeacon';
    grp.add(beacon);

    const pennant = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.42, 0.9),
      new THREE.MeshStandardMaterial({ color: '#42d8d2', emissive: '#1e8a8a', emissiveIntensity: 0.6 }),
    );
    pennant.position.set(0, 2.75, -0.3);
    grp.add(pennant);
    return grp;
  }

  // Preload distinct special event boat model for off-screen corner arrivals
  loadParkAsset('environment/cruising-boat.glb').then((model) => {
    model.scale.setScalar(1.22);
    model.add(createBeaconGroup());
    model.userData.isSpecialBoat = true;
    specialBoatTemplate = model;
  }).catch((err) => console.warn('Special boat load warning:', err));

  const entityBalloons = new Map();

  function iconSvg(icon) {
    if (icon === 'wrench') return '<svg viewBox="0 0 24 24"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>';
    if (icon === 'alert') return '<svg viewBox="0 0 24 24"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';
    if (icon === 'clean') return '<svg viewBox="0 0 24 24"><path d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-4"/></svg>';
    if (icon === 'queue') return '<svg viewBox="0 0 24 24"><circle cx="9" cy="7" r="3"/><path d="M3 21v-2a4 4 0 0 1 8 0v2"/><circle cx="17" cy="9" r="2.5"/><path d="M15 21v-1.5a3.5 3.5 0 0 1 6 0V21"/></svg>';
    if (icon === 'cost') return '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M14.5 9.5c-.5-.6-1.3-.9-2.2-.9-1.3 0-2.1.6-2.1 1.5s.7 1.2 2.2 1.6 2.3.7 2.3 1.7-.8 1.6-2.2 1.6c-1 0-1.9-.4-2.5-1.1M12.3 7v10"/></svg>';
    if (icon === 'star') return '<svg viewBox="0 0 24 24"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';
    if (icon === 'boat') return '<svg viewBox="0 0 24 24"><path d="M2 20c2-1 4-1 6 0s4 1 6 0 4-1 6 0"/><path d="M4 16l2-6h12l2 6"/><path d="M12 10V3l5 4-5 1"/></svg>';
    return '<svg viewBox="0 0 24 24"><path d="m12 2 2.5 6.3L21 11l-6.5 2.7L12 20l-2.5-6.3L3 11l6.5-2.7z"/></svg>';
  }

  function bindBalloonInteraction(el, handler) {
    let handledAt = 0;
    const trigger = (e) => {
      e.stopPropagation();
      e.preventDefault();
      const now = performance.now();
      if (now - handledAt < 250) return;
      handledAt = now;
      handler();
    };
    el.addEventListener('pointerdown', trigger);
    el.addEventListener('pointerup', (e) => { e.stopPropagation(); });
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      const now = performance.now();
      if (now - handledAt < 350) return;
      handledAt = now;
      handler();
    });
  }

  function ensureEntityBalloon(entity) {
    let el = entityBalloons.get(entity.uid);
    if (!entity.activeEvent) {
      if (el) {
        el.remove();
        entityBalloons.delete(entity.uid);
      }
      return;
    }
    if (!el) {
      el = document.createElement('button');
      el.type = 'button';
      el.className = `world-balloon sev-${entity.activeEvent.severity}`;
      el.setAttribute('aria-label', `${entity.name}: ${entity.activeEvent.title}`);
      el.title = `${entity.name}: ${entity.activeEvent.title}`;
      el.innerHTML = `<span class="wb-badge"><span class="wb-icon">${iconSvg(entity.activeEvent.icon)}</span><span class="wb-tip"></span></span>`;
      el._lastX = -9999;
      el._lastY = -9999;
      bindBalloonInteraction(el, () => onSelectEntity(entity));
      overlayLayer.appendChild(el);
      entityBalloons.set(entity.uid, el);
    } else {
      el.className = `world-balloon sev-${entity.activeEvent.severity}`;
      el.title = `${entity.name}: ${entity.activeEvent.title}`;
    }
  }

  function spawnAttractionEvent() {
    const unlocked = getUnlockedRegions();
    const tier = getProgressionTier(unlocked.size);
    const entities = getManageableEntities().filter((e) => unlocked.has(e.regionId));
    if (!entities.length) return;

    const activeCount = entities.filter((e) => e.activeEvent).length;
    if (activeCount >= tier.maxConcurrentEvents) return;

    const candidates = entities.filter((e) => !e.activeEvent);
    if (!candidates.length) return;

    const entity = candidates[Math.floor(Math.random() * candidates.length)];
    const staff = getStaffCounts();

    const validTemplates = ATTRACTION_EVENT_TEMPLATES.filter((t) => !t.ridesOnly || entity.kind === 'ride');
    const weighted = validTemplates.map((t) => {
      let w = 1.0;
      if (t.type === 'broken') w = Math.max(0.22, 1.0 - (staff.maintenance || 0) * 0.18);
      if (t.type === 'dirty') w = Math.max(0.18, 1.0 - (staff.cleaning || 0) * 0.25);
      if (t.type === 'long_queue') w = Math.max(0.2, 1.0 - (staff.operator || 0) * 0.22);
      if (t.severity === 'positive' || t.severity === 'info') w = 0.75 + (staff.guest_service || 0) * 0.12;
      return { t, w };
    });

    const totalW = weighted.reduce((s, x) => s + x.w, 0);
    let r = Math.random() * totalW;
    let chosen = weighted[0].t;
    for (const item of weighted) {
      r -= item.w;
      if (r <= 0) { chosen = item.t; break; }
    }

    const maintDiscount = Math.max(0.45, 1.0 - (staff.maintenance || 0) * 0.15);
    const baseScale = Math.max(240, entity.baseIncome || 320);
    const fixCost = chosen.fixCostFactor > 0
      ? Math.round((baseScale * chosen.fixCostFactor * tier.repairCostMult * maintDiscount) / 10) * 10
      : 0;
    const reward = chosen.rewardFactor ? Math.round((baseScale * chosen.rewardFactor) / 10) * 10 : 0;

    entity.activeEvent = {
      ...chosen,
      fixCost,
      reward,
      createdAt: Date.now(),
    };
    entity.status = chosen.statusOnActive;
    if (entity.status === 'broken' && entity.animEntry) {
      entity.animEntry.paused = true;
    }

    ensureEntityBalloon(entity);
    onEntityEventSpawned?.(entity);
  }

  function clearEntityEvent(entity) {
    entity.activeEvent = null;
    entity.status = 'operational';
    if (entity.animEntry) entity.animEntry.paused = false;
    ensureEntityBalloon(entity);
  }

  function createBoatBalloon(title) {
    const balloonEl = document.createElement('button');
    balloonEl.type = 'button';
    balloonEl.className = 'world-balloon sev-boat';
    balloonEl.setAttribute('aria-label', `Evento Marítimo: ${title}`);
    balloonEl.title = `Evento Marítimo: ${title}`;
    balloonEl.innerHTML = `<span class="wb-badge"><span class="wb-icon">${iconSvg('boat')}</span><span class="wb-tip"></span></span>`;
    balloonEl._lastX = -9999;
    balloonEl._lastY = -9999;
    bindBalloonInteraction(balloonEl, () => {
      if (activeBoat) onSelectBoat(activeBoat);
    });
    overlayLayer.appendChild(balloonEl);
    return balloonEl;
  }

  function spawnSpecialBoat() {
    if (activeBoat) return;
    const unlocked = getUnlockedRegions();
    const fleet = getCruisingBoats();
    const template = BOAT_EVENT_TEMPLATES[Math.floor(Math.random() * BOAT_EVENT_TEMPLATES.length)];

    // Build pool of eligible vessels: cruising fleet boats + incoming off-screen special vessel
    const candidates = [];
    for (const fb of fleet) {
      candidates.push({ id: fb.id, kind: 'fleet', vessel: fb });
    }
    if (specialBoatTemplate) {
      // Pick a varied corner different from the last arrival corner
      const corners = SCREEN_CORNERS.filter((c) => c.id !== lastCornerId);
      const chosenCorner = corners[Math.floor(Math.random() * corners.length)] || SCREEN_CORNERS[0];
      candidates.push({ id: `incoming_${chosenCorner.id}`, kind: 'incoming', corner: chosenCorner });
      // Add a second incoming weight so off-screen corner arrivals occur ~40% of the time while fleet boats rotate too
      const altCorners = corners.filter((c) => c.id !== chosenCorner.id);
      const chosenCorner2 = altCorners[Math.floor(Math.random() * altCorners.length)] || chosenCorner;
      candidates.push({ id: `incoming_${chosenCorner2.id}`, kind: 'incoming', corner: chosenCorner2 });
    }

    const picked = selectNextEventBoat(candidates, lastEventBoatId);
    if (!picked) return;

    lastEventBoatId = picked.id;

    if (picked.kind === 'incoming' && specialBoatTemplate) {
      lastCornerId = picked.corner.id;
      const curve = buildSpecialBoatRoute(picked.corner, unlocked, lastCameraRef, WATER_LEVEL + 0.08);
      if (!curve) return;

      const mesh = specialBoatTemplate.clone(true);
      const startPt = curve.getPoint(0);
      mesh.position.set(startPt.x, WATER_LEVEL + 0.08, startPt.z);
      mesh.userData.isSpecialBoat = true;
      mesh.traverse((n) => { n.userData.isSpecialBoat = true; });
      scene.add(mesh);

      const balloonEl = createBoatBalloon(template.title);
      activeBoat = {
        id: picked.id,
        kind: 'incoming',
        vesselName: 'Embarcação Especial',
        cornerId: picked.corner.id,
        mesh,
        curve,
        template,
        progress: 0,
        duration: 54,
        heading: 0,
        balloonEl,
      };
      onBoatEventSpawned?.(activeBoat);
    } else if (picked.kind === 'fleet' && picked.vessel) {
      const vessel = picked.vessel;
      const attachedBeacon = createBeaconGroup();
      vessel.mesh.add(attachedBeacon);
      vessel.mesh.userData.isSpecialBoat = true;

      const balloonEl = createBoatBalloon(`${vessel.name} — ${template.title}`);
      activeBoat = {
        id: picked.id,
        kind: 'fleet',
        vesselName: vessel.name,
        mesh: vessel.mesh,
        attachedBeacon,
        template,
        elapsed: 0,
        duration: 46,
        balloonEl,
      };
      onBoatEventSpawned?.(activeBoat);
    }
  }

  function despawnSpecialBoat() {
    if (!activeBoat) return;
    if (activeBoat.kind === 'incoming') {
      scene.remove(activeBoat.mesh);
    } else if (activeBoat.kind === 'fleet') {
      if (activeBoat.attachedBeacon) {
        activeBoat.mesh.remove(activeBoat.attachedBeacon);
      }
      activeBoat.mesh.userData.isSpecialBoat = false;
    }
    activeBoat.balloonEl.remove();
    activeBoat = null;
    boatTimer = 42 + Math.random() * 24;
  }

  const projVec = new THREE.Vector3();
  const anchorVec = new THREE.Vector3();
  const boatPosTmp = new THREE.Vector3();
  const boatTanTmp = new THREE.Vector3();

  function projectToScreen(x, y, z, camera, width, height) {
    anchorVec.set(x, y, z);
    projVec.copy(anchorVec).project(camera);
    if (projVec.z > 1 || projVec.z < -1) return null;
    const sx = Math.round((projVec.x * 0.5 + 0.5) * width);
    const sy = Math.round((-projVec.y * 0.5 + 0.5) * height);
    if (sx < -48 || sx > width + 48 || sy < -48 || sy > height + 48) return null;
    return { sx, sy };
  }

  function applyBalloonPosition(el, sx, sy) {
    if (el.style.display !== 'flex') el.style.display = 'flex';
    if (Math.abs(sx - el._lastX) >= 1 || Math.abs(sy - el._lastY) >= 1) {
      el._lastX = sx;
      el._lastY = sy;
      el.style.left = `${sx}px`;
      el.style.top = `${sy}px`;
    }
  }

  function update(dt, time, camera, width, height) {
    lastCameraRef = camera;
    const unlocked = getUnlockedRegions();
    const tier = getProgressionTier(unlocked.size);

    // 1. Attraction event scheduler (only unlocked islands, scaled by progression tier!)
    attractionTimer -= dt;
    if (attractionTimer <= 0) {
      spawnAttractionEvent();
      attractionTimer = tier.eventIntervalMin + Math.random() * tier.eventIntervalSpan;
    }

    // 2. Special Boat scheduler & obstacle-free smooth movement
    if (!activeBoat) {
      boatTimer -= dt;
      if (boatTimer <= 0) spawnSpecialBoat();
    } else if (activeBoat.kind === 'incoming') {
      activeBoat.progress += dt / activeBoat.duration;
      if (activeBoat.progress >= 1) {
        despawnSpecialBoat();
      } else {
        activeBoat.curve.getPointAt(activeBoat.progress, boatPosTmp);
        activeBoat.curve.getTangentAt(activeBoat.progress, boatTanTmp);
        const desiredHeading = Math.atan2(boatTanTmp.x, boatTanTmp.z);
        if (activeBoat.progress < 0.01) {
          activeBoat.heading = desiredHeading;
        } else {
          const diff = Math.atan2(Math.sin(desiredHeading - activeBoat.heading), Math.cos(desiredHeading - activeBoat.heading));
          activeBoat.heading += diff * Math.min(1, dt * 4.5);
        }
        activeBoat.mesh.position.set(
          boatPosTmp.x,
          WATER_LEVEL + 0.08 + Math.sin(time * 2.0) * 0.04,
          boatPosTmp.z,
        );
        activeBoat.mesh.rotation.y = activeBoat.heading;
        activeBoat.mesh.rotation.z = Math.sin(time * 1.6) * 0.045;

        const beacon = activeBoat.mesh.getObjectByName('SpecialBoatBeacon');
        if (beacon) beacon.rotation.y = time * 2.2;
      }
    } else if (activeBoat.kind === 'fleet') {
      activeBoat.elapsed += dt;
      if (activeBoat.elapsed >= activeBoat.duration) {
        despawnSpecialBoat();
      } else {
        const beacon = activeBoat.mesh.getObjectByName('SpecialBoatBeacon');
        if (beacon) beacon.rotation.y = time * 2.2;
      }
    }

    // 3. Collect all visible markers & separate overlapping ones gently in screen space
    const placed = [];

    for (const entity of getManageableEntities()) {
      const el = entityBalloons.get(entity.uid);
      if (!el) continue;
      if (!entity.activeEvent || !unlocked.has(entity.regionId)) {
        el.remove();
        entityBalloons.delete(entity.uid);
        continue;
      }
      const pt = projectToScreen(entity.x, entity.y + entity.balloonHeight, entity.z, camera, width, height);
      if (!pt) {
        if (el.style.display !== 'none') el.style.display = 'none';
        continue;
      }
      placed.push({ el, sx: pt.sx, sy: pt.sy });
    }

    if (activeBoat) {
      const bx = activeBoat.mesh.position.x;
      const bz = activeBoat.mesh.position.z;
      const pt = projectToScreen(bx, WATER_LEVEL + 4.35, bz, camera, width, height);
      if (!pt) {
        if (activeBoat.balloonEl.style.display !== 'none') activeBoat.balloonEl.style.display = 'none';
      } else {
        placed.push({ el: activeBoat.balloonEl, sx: pt.sx, sy: pt.sy });
      }
    }

    // Anti-overlap pass (keeps nearby markers cleanly separated by at least 38px)
    const minSep = 38;
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const dx = placed[j].sx - placed[i].sx;
        const dy = placed[j].sy - placed[i].sy;
        const d = Math.hypot(dx, dy);
        if (d < minSep) {
          const push = Math.ceil((minSep - d) * 0.52);
          const nx = d > 0.1 ? dx / d : 1;
          const ny = d > 0.1 ? dy / d : -0.4;
          placed[i].sx = Math.round(placed[i].sx - nx * push);
          placed[i].sy = Math.round(placed[i].sy - ny * push);
          placed[j].sx = Math.round(placed[j].sx + nx * push);
          placed[j].sy = Math.round(placed[j].sy + ny * push);
        }
      }
    }

    for (const p of placed) {
      applyBalloonPosition(p.el, p.sx, p.sy);
    }
  }

  function resetEvents() {
    for (const entity of getManageableEntities()) {
      clearEntityEvent(entity);
    }
    despawnSpecialBoat();
    attractionTimer = 15;
    boatTimer = 26;
    lastEventBoatId = null;
    lastCornerId = null;
  }

  return {
    update,
    clearEntityEvent,
    despawnSpecialBoat,
    resetEvents,
    getActiveBoat: () => activeBoat,
    getActiveEventCount: () => {
      const unlocked = getUnlockedRegions();
      return getManageableEntities().filter((e) => unlocked.has(e.regionId) && e.activeEvent).length + (activeBoat ? 1 : 0);
    },
    getIslandName: (id) => ISLAND_BY_ID[id]?.name || id,
  };
}
