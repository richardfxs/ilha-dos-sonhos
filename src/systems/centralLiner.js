import * as THREE from 'three';
import { CENTRAL_LINER_CONFIG } from '../data/parkData.js';
import { loadParkAsset, applyModelVisualState } from '../assets/asset-library.js';
import { WATER_LEVEL } from '../world/island.js';
import { findSeaRoute } from './maritime.js';

const STATE_LABELS = {
  docked_central: 'Atracado na Ilha Central',
  boarding_central: 'Embarcando na Ilha Central',
  sailing_to_lights: 'Navegando até a Ilha das Luzes',
  docked_lights: 'Atracado na Ilha das Luzes (Desembarque)',
  boarding_lights: 'Embarcando na Ilha das Luzes',
  sailing_to_central: 'Retornando à Ilha Central',
};

/**
 * Pure route builder exported for automated collision testing & runtime navigation.
 * Connects Ilha Central Southern Berth <-> Ilha das Luzes Northern Berth cleanly over deep water.
 */
export function buildCentralLinerRoutes(waterY = WATER_LEVEL + 0.08) {
  const toLights = findSeaRoute(CENTRAL_LINER_CONFIG.centralBerth, CENTRAL_LINER_CONFIG.lightsBerth, waterY);
  const toCentral = findSeaRoute(CENTRAL_LINER_CONFIG.lightsBerth, CENTRAL_LINER_CONFIG.centralBerth, waterY);
  return { toLights, toCentral };
}

export function createCentralLinerSystem(scene, callbacks) {
  const {
    isRegionUnlocked,
    getReputation = () => 82,
    onArrival,
  } = callbacks;

  const routes = buildCentralLinerRoutes(WATER_LEVEL + 0.08);
  let shipRoot = null;
  let wakeNode = null;

  let state = 'docked_central';
  let timer = CENTRAL_LINER_CONFIG.dockWaitSec;
  let progress = 0;
  let passengersOnBoard = 0;
  let totalTrips = 0;
  let totalPassengers = 0;
  let heading = CENTRAL_LINER_CONFIG.centralHeading;
  let lastAppliedNight = -1;

  const posTmp = new THREE.Vector3();
  const tanTmp = new THREE.Vector3();

  loadParkAsset('regions/passenger-liner.glb').then((model) => {
    shipRoot = model;
    shipRoot.scale.setScalar(1.22);
    shipRoot.userData.isCentralLiner = true;
    shipRoot.traverse((n) => { n.userData.isCentralLiner = true; });
    wakeNode = shipRoot.getObjectByName('Anim_ShipWake');
    if (wakeNode) wakeNode.visible = false;
    placeAtBerth('main');
    shipRoot.visible = Boolean(isRegionUnlocked(CENTRAL_LINER_CONFIG.originId));
    scene.add(shipRoot);
  }).catch((err) => console.warn('Passenger liner GLB load warning:', err));

  function placeAtBerth(regionId) {
    if (!shipRoot) return;
    const isCentral = regionId === 'main';
    const berth = isCentral ? CENTRAL_LINER_CONFIG.centralBerth : CENTRAL_LINER_CONFIG.lightsBerth;
    heading = isCentral ? CENTRAL_LINER_CONFIG.centralHeading : CENTRAL_LINER_CONFIG.lightsHeading;
    shipRoot.position.set(berth[0], WATER_LEVEL + 0.08, berth[1]);
    shipRoot.rotation.set(0, heading, 0);
  }

  function computeBoardingCount(destId) {
    const rep = Math.max(40, Math.min(100, Number(getReputation(destId)) || 80));
    const fillRatio = 0.55 + (rep / 100) * 0.42;
    return Math.min(CENTRAL_LINER_CONFIG.capacity, Math.max(10, Math.round(CENTRAL_LINER_CONFIG.capacity * fillRatio)));
  }

  function update(dt, time, nightFactor = 0) {
    const centralOpen = Boolean(isRegionUnlocked(CENTRAL_LINER_CONFIG.originId));
    const lightsOpen = Boolean(isRegionUnlocked(CENTRAL_LINER_CONFIG.destId));

    if (shipRoot) {
      shipRoot.visible = centralOpen;
      if (!centralOpen) return;
      if (Math.abs(nightFactor - lastAppliedNight) > 0.015) {
        lastAppliedNight = nightFactor;
        applyModelVisualState(shipRoot, 1, nightFactor);
      }
    }
    if (!centralOpen) return;

    // If Ilha das Luzes is still locked, remain permanently docked at Ilha Central's Southern Pier!
    if (!lightsOpen) {
      if (state !== 'docked_central') {
        state = 'docked_central';
        passengersOnBoard = 0;
        progress = 0;
        if (wakeNode) wakeNode.visible = false;
        placeAtBerth('main');
      }
      if (shipRoot) {
        shipRoot.position.y = WATER_LEVEL + 0.08 + Math.sin(time * 1.4) * 0.05;
        shipRoot.rotation.z = Math.sin(time * 1.1) * 0.025;
      }
      return;
    }

    // Full regular shuttle state machine (docked -> boarding -> sailing -> docked -> boarding -> returning)
    if (state === 'docked_central') {
      timer -= dt;
      if (shipRoot) {
        shipRoot.position.y = WATER_LEVEL + 0.08 + Math.sin(time * 1.4) * 0.05;
        shipRoot.rotation.z = Math.sin(time * 1.1) * 0.025;
      }
      if (timer <= 0) {
        state = 'boarding_central';
        timer = CENTRAL_LINER_CONFIG.boardingSec;
        passengersOnBoard = computeBoardingCount('lights');
      }
    } else if (state === 'boarding_central') {
      timer -= dt;
      if (shipRoot) {
        shipRoot.position.y = WATER_LEVEL + 0.08 + Math.sin(time * 1.6) * 0.04;
      }
      if (timer <= 0 && routes.toLights) {
        state = 'sailing_to_lights';
        progress = 0;
        if (wakeNode) wakeNode.visible = true;
      }
    } else if (state === 'sailing_to_lights') {
      progress += dt / CENTRAL_LINER_CONFIG.sailingSec;
      if (progress >= 1) {
        progress = 0;
        state = 'docked_lights';
        timer = CENTRAL_LINER_CONFIG.dockWaitSec;
        if (wakeNode) wakeNode.visible = false;
        placeAtBerth('lights');
        const arrived = passengersOnBoard;
        passengersOnBoard = 0;
        totalTrips++;
        totalPassengers += arrived;
        const gross = arrived * CENTRAL_LINER_CONFIG.farePerPassenger;
        const net = gross - CENTRAL_LINER_CONFIG.tripOperatingCost;
        onArrival?.({
          destId: 'lights',
          pierEntry: CENTRAL_LINER_CONFIG.lightsPierEntry,
          passengers: arrived,
          gross,
          cost: CENTRAL_LINER_CONFIG.tripOperatingCost,
          net,
        });
      } else {
        stepAlongCurve(routes.toLights, progress, dt, time);
      }
    } else if (state === 'docked_lights') {
      timer -= dt;
      if (shipRoot) {
        shipRoot.position.y = WATER_LEVEL + 0.08 + Math.sin(time * 1.4) * 0.05;
        shipRoot.rotation.z = Math.sin(time * 1.1) * 0.025;
      }
      if (timer <= 0) {
        state = 'boarding_lights';
        timer = CENTRAL_LINER_CONFIG.boardingSec;
        passengersOnBoard = computeBoardingCount('main');
      }
    } else if (state === 'boarding_lights') {
      timer -= dt;
      if (shipRoot) {
        shipRoot.position.y = WATER_LEVEL + 0.08 + Math.sin(time * 1.6) * 0.04;
      }
      if (timer <= 0 && routes.toCentral) {
        state = 'sailing_to_central';
        progress = 0;
        if (wakeNode) wakeNode.visible = true;
      }
    } else if (state === 'sailing_to_central') {
      progress += dt / CENTRAL_LINER_CONFIG.sailingSec;
      if (progress >= 1) {
        progress = 0;
        state = 'docked_central';
        timer = CENTRAL_LINER_CONFIG.dockWaitSec;
        if (wakeNode) wakeNode.visible = false;
        placeAtBerth('main');
        const arrived = passengersOnBoard;
        passengersOnBoard = 0;
        totalTrips++;
        totalPassengers += arrived;
        const gross = arrived * CENTRAL_LINER_CONFIG.farePerPassenger;
        const net = gross - CENTRAL_LINER_CONFIG.tripOperatingCost;
        onArrival?.({
          destId: 'main',
          pierEntry: CENTRAL_LINER_CONFIG.centralPierEntry,
          passengers: arrived,
          gross,
          cost: CENTRAL_LINER_CONFIG.tripOperatingCost,
          net,
        });
      } else {
        stepAlongCurve(routes.toCentral, progress, dt, time);
      }
    }
  }

  function stepAlongCurve(curve, p, dt, time) {
    if (!curve || !shipRoot) return;
    const eased = p < 0.1
      ? (p / 0.1) * (p / 0.1) * 0.1
      : p > 0.9
        ? 1 - ((1 - p) / 0.1) * ((1 - p) / 0.1) * 0.1
        : p;
    const u = THREE.MathUtils.clamp(eased, 0, 1);
    curve.getPointAt(u, posTmp);
    curve.getTangentAt(u, tanTmp);
    const desired = Math.atan2(tanTmp.x, tanTmp.z);
    const diff = Math.atan2(Math.sin(desired - heading), Math.cos(desired - heading));
    heading += diff * Math.min(1, dt * 3.8);

    shipRoot.position.set(posTmp.x, WATER_LEVEL + 0.09 + Math.sin(time * 2.1) * 0.06, posTmp.z);
    shipRoot.rotation.y = heading;
    shipRoot.rotation.z = Math.sin(time * 1.6) * 0.04;
    shipRoot.rotation.x = Math.cos(time * 1.3) * 0.02;

    if (wakeNode) {
      const pulse = 0.88 + Math.sin(time * 5.8) * 0.14;
      wakeNode.scale.set(pulse, 1, 0.9 + Math.cos(time * 4.8) * 0.12);
    }
  }

  function reset() {
    state = 'docked_central';
    timer = CENTRAL_LINER_CONFIG.dockWaitSec;
    progress = 0;
    passengersOnBoard = 0;
    totalTrips = 0;
    totalPassengers = 0;
    if (wakeNode) wakeNode.visible = false;
    placeAtBerth('main');
  }

  return {
    update,
    reset,
    getShipRoot: () => shipRoot,
    getPosition: () => (shipRoot ? shipRoot.position : null),
    getStatus: () => ({
      state,
      stateLabel: STATE_LABELS[state] || state,
      passengersOnBoard,
      capacity: CENTRAL_LINER_CONFIG.capacity,
      progress: state.startsWith('sailing') ? progress : 0,
      timeRemaining: state.startsWith('sailing')
        ? Math.ceil((1 - progress) * CENTRAL_LINER_CONFIG.sailingSec)
        : Math.max(0, Math.ceil(timer)),
      totalTrips,
      totalPassengers,
      lightsUnlocked: Boolean(isRegionUnlocked(CENTRAL_LINER_CONFIG.destId)),
      centralUnlocked: Boolean(isRegionUnlocked(CENTRAL_LINER_CONFIG.originId)),
    }),
  };
}
