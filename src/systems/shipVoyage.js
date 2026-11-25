import * as THREE from 'three';
import { ISLAND_BY_ID, ISLANDS, SHIP_VOYAGE_CONFIG } from '../data/parkData.js';
import { loadParkAsset, applyModelVisualState } from '../assets/asset-library.js';
import { WATER_LEVEL } from '../world/island.js';
import { findSeaRoute } from './maritime.js';

/**
 * Verified deep-water berths & nearby dry disembark points for every eligible island.
 * NOTE: 'islet' (Ilhota Jardim) is intentionally excluded — it NEVER receives ship stops!
 */
export const ISLAND_SHIP_BERTHS = {
  aquatic:   { berth: [-68.0, 56.0],  heading: 0.6,           disembark: [-48.0, 41.5] },
  adventure: { berth: [-76.0, -52.0], heading: 2.3,           disembark: [-53.0, -40.5] },
  harbor:    { berth: [68.0, 44.0],   heading: -0.8,          disembark: [45.0, 43.0] },
  volcanic:  { berth: [70.0, -56.0],  heading: -2.2,          disembark: [45.0, -41.5] },
  main:      { berth: [16.0, 26.0],   heading: -0.5,          disembark: [11.4, 12.8] },
  crystal:   { berth: [-102.0, 34.0], heading: 0.0,           disembark: [-103.5, 14.5] },
  enchanted: { berth: [-36.0, -90.0], heading: Math.PI * 0.5, disembark: [-11.5, -83.5] },
  lights:    { berth: [36.0, 92.0],   heading: -Math.PI * 0.5,disembark: [13.5, 92.5] },
  horizon:   { berth: [79.0, -2.0],   heading: Math.PI * 0.5, disembark: [94.5, -2.0] },
};

const STATE_LABELS = {
  inactive: 'Aguardando desbloqueio de ilhas elegíveis',
  docked_waiting: 'Atracado (aguardando mais destinos)',
  docked: 'Atracado para desembarque',
  boarding: 'Embarcando passageiros',
  sailing: 'Navegando pelo arquipélago',
};

/**
 * Builds the live eligible stop list from the official ISLANDS registry & unlock state.
 * STRICT RULE: Never includes 'islet' (Ilhota Jardim) and never includes locked islands!
 */
export function getEligibleShipStops(unlockedRegions) {
  const hasFn = unlockedRegions instanceof Set
    ? (id) => unlockedRegions.has(id)
    : (id) => Array.isArray(unlockedRegions) && unlockedRegions.includes(id);

  return ISLANDS
    .filter((isl) => isl.id !== 'islet' && hasFn(isl.id) && Boolean(ISLAND_SHIP_BERTHS[isl.id]))
    .map((isl) => isl.id);
}

/**
 * Picks the next eligible stop in round-robin order, safely handling dynamically unlocked islands.
 */
export function pickNextEligibleStop(eligibleStops, currentPortId) {
  if (!eligibleStops || eligibleStops.length < 2) return null;
  const idx = eligibleStops.indexOf(currentPortId);
  if (idx < 0) return eligibleStops[0];
  return eligibleStops[(idx + 1) % eligibleStops.length];
}

export function createShipVoyageSystem(scene, callbacks) {
  const {
    getUnlockedRegions,
    getReputationScore = () => 82,
    onVoyageArrive,
  } = callbacks;

  const routeCache = new Map();
  let shipRoot = null;
  let wakeNode = null;

  let state = 'inactive'; // 'inactive' | 'docked_waiting' | 'docked' | 'boarding' | 'sailing'
  let currentPort = null;
  let targetPort = null;
  let activeCurve = null;
  let voyageDuration = 22;
  let progress = 0;
  let timer = 10;
  let passengersOnBoard = 0;
  let heading = 0;
  let lastAppliedNight = -1;

  const capacity = 36;
  const dockDuration = 12;
  const boardingDuration = 7;

  const posTmp = new THREE.Vector3();
  const tanTmp = new THREE.Vector3();

  loadParkAsset('regions/tourist-ship.glb').then((model) => {
    shipRoot = model;
    shipRoot.scale.setScalar(1.26);
    shipRoot.userData.isTouristShip = true;
    shipRoot.traverse((n) => { n.userData.isTouristShip = true; });
    wakeNode = shipRoot.getObjectByName('Anim_ShipWake');
    if (wakeNode) wakeNode.visible = false;
    shipRoot.visible = false;
    scene.add(shipRoot);
    syncInitialPort();
  }).catch((err) => console.warn('Tourist ship GLB load warning:', err));

  function getCachedRoute(fromId, toId) {
    const key = `${fromId}->${toId}`;
    if (routeCache.has(key)) return routeCache.get(key);
    const fromSpec = ISLAND_SHIP_BERTHS[fromId];
    const toSpec = ISLAND_SHIP_BERTHS[toId];
    if (!fromSpec || !toSpec) return null;
    const curve = findSeaRoute(fromSpec.berth, toSpec.berth, WATER_LEVEL + 0.08);
    if (curve) routeCache.set(key, curve);
    return curve;
  }

  function placeAtBerth(portId) {
    if (!shipRoot || !portId || !ISLAND_SHIP_BERTHS[portId]) return;
    const spec = ISLAND_SHIP_BERTHS[portId];
    heading = spec.heading;
    shipRoot.position.set(spec.berth[0], WATER_LEVEL + 0.07, spec.berth[1]);
    shipRoot.rotation.set(0, heading, 0);
  }

  function syncInitialPort() {
    const eligible = getEligibleShipStops(getUnlockedRegions());
    if (!eligible.length) {
      state = 'inactive';
      currentPort = null;
      targetPort = null;
      if (shipRoot) shipRoot.visible = false;
      return;
    }
    if (!currentPort || !eligible.includes(currentPort)) {
      currentPort = eligible[0];
    }
    state = eligible.length >= 2 ? 'docked' : 'docked_waiting';
    timer = dockDuration;
    progress = 0;
    passengersOnBoard = 0;
    if (shipRoot) {
      shipRoot.visible = true;
      placeAtBerth(currentPort);
    }
  }

  function computeBoardingPassengers(destId) {
    const rep = Math.max(40, Math.min(100, Number(getReputationScore(destId)) || 80));
    const fill = 0.5 + (rep / 100) * 0.45;
    return Math.min(capacity, Math.max(10, Math.round(capacity * fill)));
  }

  function update(dt, time, nightFactor = 0) {
    const eligible = getEligibleShipStops(getUnlockedRegions());

    // 0 eligible unlocked islands (only Ilhota Jardim unlocked) -> stay inactive
    if (!eligible.length) {
      state = 'inactive';
      if (shipRoot) shipRoot.visible = false;
      return;
    }

    if (shipRoot) {
      shipRoot.visible = true;
      if (Math.abs(nightFactor - lastAppliedNight) > 0.015) {
        lastAppliedNight = nightFactor;
        applyModelVisualState(shipRoot, 1, nightFactor);
      }
    }

    // Activate automatically the moment the first eligible island is unlocked
    if (state === 'inactive') {
      currentPort = eligible[0];
      state = eligible.length >= 2 ? 'docked' : 'docked_waiting';
      timer = dockDuration;
      placeAtBerth(currentPort);
      return;
    }

    // Gentle idle bobbing while docked
    if (state !== 'sailing' && shipRoot) {
      shipRoot.position.y = WATER_LEVEL + 0.07 + Math.sin(time * 1.4) * 0.05;
      shipRoot.rotation.z = Math.sin(time * 1.1) * 0.025;
    }

    if (state === 'docked_waiting') {
      if (!eligible.includes(currentPort)) {
        currentPort = eligible[0];
        placeAtBerth(currentPort);
      }
      if (eligible.length >= 2) {
        state = 'docked';
        timer = 4; // Depart shortly after 2nd eligible island unlocks!
      }
      return;
    }

    if (state === 'docked') {
      if (eligible.length < 2) {
        state = 'docked_waiting';
        return;
      }
      timer -= dt;
      if (timer <= 0) {
        const nextStop = pickNextEligibleStop(eligible, currentPort);
        if (!nextStop) {
          state = 'docked_waiting';
          return;
        }
        targetPort = nextStop;
        passengersOnBoard = computeBoardingPassengers(targetPort);
        state = 'boarding';
        timer = boardingDuration;
      }
      return;
    }

    if (state === 'boarding') {
      timer -= dt;
      if (timer <= 0) {
        // Re-check target eligibility right before departure (safe against resets)
        const nextEligible = getEligibleShipStops(getUnlockedRegions());
        if (!nextEligible.includes(targetPort)) {
          targetPort = pickNextEligibleStop(nextEligible, currentPort);
        }
        if (!targetPort || nextEligible.length < 2) {
          state = 'docked_waiting';
          passengersOnBoard = 0;
          return;
        }
        activeCurve = getCachedRoute(currentPort, targetPort);
        if (!activeCurve) {
          state = 'docked';
          timer = dockDuration;
          return;
        }
        const routeLen = activeCurve.getLength();
        voyageDuration = Math.max(16, Math.min(34, routeLen / 4.4));
        progress = 0;
        state = 'sailing';
        if (wakeNode) wakeNode.visible = true;
      }
      return;
    }

    if (state === 'sailing') {
      // Never interrupt a voyage mid-ocean! Finish cleanly, then update schedule at arrival.
      progress += dt / voyageDuration;
      if (progress >= 1) {
        progress = 0;
        currentPort = targetPort;
        targetPort = null;
        activeCurve = null;
        if (wakeNode) wakeNode.visible = false;
        placeAtBerth(currentPort);

        const arrivedPassengers = passengersOnBoard;
        passengersOnBoard = 0;
        const gross = arrivedPassengers * SHIP_VOYAGE_CONFIG.farePerPassenger;
        const cost = SHIP_VOYAGE_CONFIG.tripOperatingCost;
        const disembark = ISLAND_SHIP_BERTHS[currentPort]?.disembark || ISLAND_BY_ID[currentPort]?.center || [0, 0];

        const postEligible = getEligibleShipStops(getUnlockedRegions());
        state = postEligible.length >= 2 ? 'docked' : 'docked_waiting';
        timer = dockDuration;

        onVoyageArrive?.({
          portId: currentPort,
          disembark,
          passengers: arrivedPassengers,
          revenue: gross,
          cost,
          net: gross - cost,
        });
        return;
      }

      if (activeCurve && shipRoot) {
        const eased = progress < 0.08
          ? (progress / 0.08) * (progress / 0.08) * 0.08
          : progress > 0.92
            ? 1 - ((1 - progress) / 0.08) * ((1 - progress) / 0.08) * 0.08
            : progress;
        const u = THREE.MathUtils.clamp(eased, 0, 1);
        activeCurve.getPointAt(u, posTmp);
        activeCurve.getTangentAt(u, tanTmp);
        const desired = Math.atan2(tanTmp.x, tanTmp.z);
        const diff = Math.atan2(Math.sin(desired - heading), Math.cos(desired - heading));
        heading += diff * Math.min(1, dt * 3.8);

        shipRoot.position.set(posTmp.x, WATER_LEVEL + 0.08 + Math.sin(time * 2.1) * 0.06, posTmp.z);
        shipRoot.rotation.y = heading;
        shipRoot.rotation.z = Math.sin(time * 1.6) * 0.04;
        shipRoot.rotation.x = Math.cos(time * 1.3) * 0.02;

        if (wakeNode) {
          const pulse = 0.88 + Math.sin(time * 6.0) * 0.14;
          wakeNode.scale.set(pulse, 1, 0.9 + Math.cos(time * 5.0) * 0.12);
        }
      }
    }
  }

  function reset(preferredPort = null) {
    progress = 0;
    targetPort = null;
    activeCurve = null;
    passengersOnBoard = 0;
    if (wakeNode) wakeNode.visible = false;
    currentPort = preferredPort && preferredPort !== 'islet' && ISLAND_SHIP_BERTHS[preferredPort] ? preferredPort : null;
    syncInitialPort();
  }

  return {
    update,
    reset,
    isSailing: () => state === 'sailing',
    getCurrentPort: () => currentPort,
    getTargetPort: () => targetPort,
    getProgress: () => (state === 'sailing' ? progress : 0),
    getShipRoot: () => shipRoot,
    getPosition: () => (shipRoot && shipRoot.visible ? shipRoot.position : null),
    getStatus: () => {
      const eligible = getEligibleShipStops(getUnlockedRegions());
      const nextStop = targetPort || pickNextEligibleStop(eligible, currentPort);
      return {
        shipName: SHIP_VOYAGE_CONFIG.shipName,
        state,
        stateLabel: STATE_LABELS[state] || state,
        currentPort,
        nextStop,
        eligibleStops: eligible,
        passengersOnBoard,
        capacity,
        etaSec: state === 'sailing' ? Math.ceil((1 - progress) * voyageDuration) : Math.max(0, Math.ceil(timer)),
      };
    },
  };
}
