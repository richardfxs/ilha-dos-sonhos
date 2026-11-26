import * as THREE from 'three';
import {
  ADMIN_MISSIONS,
  CENTRAL_LINER_CONFIG,
  getProgressionTier,
  ISLAND_BY_ID,
  ISLANDS,
  OVERVIEW_CAMERA,
  SHIP_VOYAGE_CONFIG,
  STAFF_ROLE_BY_ID,
  STAFF_ROLES,
  WORLD_LAYOUT,
} from './data/parkData.js';
import { applyModelVisualState, loadParkAsset } from './assets/asset-library.js';
import { createTropicalWorld, getTerrainHeight, sampleTerrain } from './world/island.js';
import { buildReconstructedBridges } from './world/bridges.js';
import { createPathSystem } from './world/paths.js';
import { populateVegetation } from './world/vegetation.js';
import { createAnimationManager } from './systems/animations.js';
import { createCrowdSystem } from './systems/visitors.js';
import { createDayNightSystem } from './systems/dayNight.js';
import { createEventManager } from './systems/events.js';
import { createNotificationCenter } from './systems/notifications.js';
import { createTutorialController } from './systems/tutorial.js';
import {
  createSaveManager,
  getTutorialRewardTxId,
  recoverTutorialRewardIfNeeded,
} from './systems/saveManager.js';
import { createAudioManager } from './systems/audio.js';
import { createIntroMenuController } from './systems/introMenu.js';
import { createInGameMenuController } from './systems/inGameMenu.js';
import { createThiefSystem } from './systems/thief.js';
import { createShipVoyageSystem } from './systems/shipVoyage.js';
import { createCentralLinerSystem } from './systems/centralLiner.js';
import {
  computeIslandReputations,
  createFestivalSystem,
  generateContextualReviews,
} from './systems/reputationAndFestivals.js';
import { bindAppLifecycle, isAndroidBrowser, isCapacitorAndroid, openExternalDownload } from './platform/platform.js';
import { checkForOfficialUpdate } from './platform/updater.js';
import { showDiscreetUpdatePopup } from './platform/updatePopup.js';
import { createWalletService } from './monetization/wallet.js';
import { createStoreModalController } from './monetization/storeModal.js';
import { createBoatRewardedAdSystem } from './monetization/boatRewardedAds.js';
import { createGoogleIdentityService } from './monetization/googleIdentity.js';
import { createCloudSaveService } from './systems/cloudSaveService.js';
import './style.css';

const saveManager = createSaveManager();
let currentSettings = saveManager.loadSettings();
const audio = createAudioManager(currentSettings);
let activeSlotId = null;
const gameRootEl = document.querySelector('#game');

// 1. RENDERER & SCENE
const canvas = document.querySelector('#scene');
const isMobile = isCapacitorAndroid()
  || isAndroidBrowser()
  || matchMedia('(max-width: 680px)').matches
  || matchMedia('(max-height: 500px) and (pointer: coarse)').matches;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.35 : 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#64c8e4');
scene.fog = new THREE.Fog('#8bd9ea', 185, 450);

// 2. PROCEDURAL TROPICAL SKY PMREM + LIGHTING
function buildTropicalEnvMap() {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(20, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: `varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec3 vPos;
        void main() {
          vec3 d = normalize(vPos);
          vec3 sky = mix(vec3(0.84, 0.95, 0.97), vec3(0.15, 0.52, 0.86), smoothstep(0.0, 0.68, max(d.y, 0.0)));
          vec3 ground = mix(vec3(0.76, 0.92, 0.94), vec3(0.14, 0.42, 0.34), smoothstep(0.0, 0.58, max(-d.y, 0.0)));
          vec3 col = d.y >= 0.0 ? sky : ground;
          float horizonGlow = exp(-abs(d.y) * 9.0) * 0.14;
          col += vec3(1.0, 0.93, 0.78) * horizonGlow;
          float sunDot = max(dot(d, normalize(vec3(-0.38, 0.78, 0.48))), 0.0);
          float sunDisc = pow(sunDot, 56.0) + pow(sunDot, 10.0) * 0.18;
          col += vec3(1.38, 1.30, 1.04) * sunDisc;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  envScene.add(dome);
  const rt = pmrem.fromScene(envScene, 0.04);
  dome.geometry.dispose();
  dome.material.dispose();
  pmrem.dispose();
  return rt.texture;
}
scene.environment = buildTropicalEnvMap();
scene.environmentIntensity = 0.72;

const hemiLight = new THREE.HemisphereLight(0xd9f7ff, 0x5c7d4e, 1.75);
scene.add(hemiLight);

const sun = new THREE.DirectionalLight(0xfff0c9, 2.85);
sun.position.set(-48, 76, 52);
sun.castShadow = true;
sun.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
sun.shadow.camera.near = 10;
sun.shadow.camera.far = 320;
sun.shadow.camera.left = -78;
sun.shadow.camera.right = 78;
sun.shadow.camera.top = 78;
sun.shadow.camera.bottom = -78;
sun.shadow.bias = -0.00035;
sun.shadow.normalBias = 0.032;
scene.add(sun);
scene.add(sun.target);

const oceanFill = new THREE.DirectionalLight(0x6ad8e8, 0.52);
oceanFill.position.set(34, 16, -28);
scene.add(oceanFill);

function showBootErrorFallback(err) {
  if (typeof document === 'undefined' || document.getElementById('bootErrorOverlay')) return;
  const msg = String(err?.message || err || 'Erro inesperado ao inicializar o jogo.');
  const box = document.createElement('div');
  box.id = 'bootErrorOverlay';
  box.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(4,16,30,0.96);color:#f4faff;font-family:system-ui,sans-serif;text-align:center;';
  box.innerHTML = `<div style="max-width:420px;padding:24px;border-radius:18px;border:1px solid rgba(255,255,255,0.2);background:rgba(10,30,52,0.95);"><h2 style="margin:0 0 8px;font-size:18px;">Não foi possível iniciar o jogo</h2><p style="margin:0 0 14px;font-size:13px;opacity:0.86;">${msg}</p><button type="button" id="bootReloadBtn" style="border:0;border-radius:10px;padding:10px 18px;background:#2bd8cc;color:#05202e;font-weight:800;cursor:pointer;">Tentar novamente</button></div>`;
  document.body.appendChild(box);
  box.querySelector('#bootReloadBtn')?.addEventListener('click', () => window.location.reload());
}

let adaptiveDprFactor = 1.0;

function applyGraphicsSettings(settings, { preserveAdaptive = false } = {}) {
  try {
    if (!preserveAdaptive) adaptiveDprFactor = 1.0;
    currentSettings = { ...currentSettings, ...(settings && typeof settings === 'object' ? settings : {}) };
    const q = ['low', 'medium', 'high', 'ultra'].includes(currentSettings.quality)
      ? currentSettings.quality
      : 'medium';
    currentSettings.quality = q;

    const maxTexSize = renderer.capabilities?.maxTextureSize || 2048;
    const presets = {
      low: { maxDpr: 1.0, shadows: false, shadowSize: 1024, shadowSpan: 60, fogNear: 120, fogFar: 295, camFar: 480, oceanFill: 0.42, envInt: 0.66, exposure: 1.09 },
      medium: { maxDpr: 1.35, shadows: true, shadowSize: 1024, shadowSpan: 62, fogNear: 150, fogFar: 365, camFar: 580, oceanFill: 0.54, envInt: 0.78, exposure: 1.12 },
      high: { maxDpr: isMobile ? 1.65 : 1.85, shadows: true, shadowSize: Math.min(2048, maxTexSize), shadowSpan: 72, fogNear: 185, fogFar: 450, camFar: 700, oceanFill: 0.64, envInt: 0.90, exposure: 1.15 },
      ultra: { maxDpr: Math.min(devicePixelRatio || 1, 2.0), shadows: true, shadowSize: Math.min(isMobile ? 2048 : 4096, maxTexSize), shadowSpan: 84, fogNear: 220, fogFar: 540, camFar: 840, oceanFill: 0.72, envInt: 1.02, exposure: 1.18 },
    };
    const cfg = presets[q];
    const parsedScale = Number(currentSettings.resolutionScale);
    const resScale = Number.isFinite(parsedScale) && parsedScale >= 0.5 && parsedScale <= 1.25 ? parsedScale : 1.0;
    currentSettings.resolutionScale = resScale;
    const effectiveDpr = Math.max(0.65, Math.min(devicePixelRatio || 1, cfg.maxDpr) * resScale * adaptiveDprFactor);

    renderer.setPixelRatio(effectiveDpr);
    renderer.setSize(innerWidth, innerHeight);
    renderer.toneMappingExposure = cfg.exposure;
    scene.environmentIntensity = cfg.envInt;

    renderer.shadowMap.enabled = cfg.shadows;
    sun.castShadow = cfg.shadows;
    if (cfg.shadows) {
      if (sun.shadow.camera.right !== cfg.shadowSpan) {
        sun.shadow.camera.left = -cfg.shadowSpan;
        sun.shadow.camera.right = cfg.shadowSpan;
        sun.shadow.camera.top = cfg.shadowSpan;
        sun.shadow.camera.bottom = -cfg.shadowSpan;
        sun.shadow.camera.updateProjectionMatrix();
      }
      if (sun.shadow.mapSize.width !== cfg.shadowSize || sun.shadow.mapSize.height !== cfg.shadowSize) {
        if (sun.shadow.map) {
          sun.shadow.map.dispose();
          sun.shadow.map = null;
        }
        sun.shadow.mapSize.set(cfg.shadowSize, cfg.shadowSize);
        sun.shadow.needsUpdate = true;
      }
    }

    oceanFill.intensity = cfg.oceanFill;
    if (scene.fog) {
      scene.fog.near = cfg.fogNear;
      scene.fog.far = cfg.fogFar;
    }
    camera.far = cfg.camFar;
    camera.updateProjectionMatrix();
  } catch (err) {
    console.warn('Falha ao aplicar configurações gráficas; recuperando padrão seguro:', err);
    currentSettings.quality = 'medium';
    currentSettings.resolutionScale = 0.85;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.25));
    renderer.setSize(innerWidth, innerHeight);
    renderer.shadowMap.enabled = false;
    sun.castShadow = false;
  }
}

// Shared Contact AO Decal
function createContactAOMaterial() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
  g.addColorStop(0, 'rgba(8, 22, 18, 0.42)');
  g.addColorStop(0.55, 'rgba(8, 22, 18, 0.22)');
  g.addColorStop(1, 'rgba(8, 22, 18, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  return new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
}
const contactAOGeo = new THREE.CircleGeometry(1, 20);
contactAOGeo.rotateX(-Math.PI / 2);
const contactAOMat = createContactAOMaterial();

// 3. CAMERA (STARTS ON SMALLEST ISLAND: ILHOTA JARDIM + OPTIONAL CINEMATIC FOLLOW!)
const starterIsland = ISLANDS[0];
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.4, 680);
applyGraphicsSettings(currentSettings);
const camState = {
  target: new THREE.Vector3(...starterIsland.target),
  desiredTarget: new THREE.Vector3(...starterIsland.target),
  angle: starterIsland.angle,
  desiredAngle: starterIsland.angle,
  pitch: 0.74,
  desiredPitch: 0.74,
  distance: starterIsland.distance,
  desiredDistance: starterIsland.distance,
  followMode: null, // null | 'ship' | 'liner' | 'visitor'
};

function updateCamera(dt = 0.016) {
  if (camState.followMode === 'ship') {
    const pos = shipVoyage?.getPosition();
    if (pos) {
      camState.desiredTarget.set(pos.x, pos.y + 1.5, pos.z);
      camState.desiredDistance = 36;
    } else {
      camState.followMode = null;
    }
  } else if (camState.followMode === 'liner') {
    const pos = centralLiner?.getPosition();
    if (pos) {
      camState.desiredTarget.set(pos.x, pos.y + 1.5, pos.z);
      camState.desiredDistance = 36;
    } else {
      camState.followMode = null;
    }
  } else if (camState.followMode === 'visitor') {
    const pos = crowd?.getRandomVisitorPosition();
    if (pos) {
      camState.desiredTarget.set(pos.x, pos.y + 1.0, pos.z);
      camState.desiredDistance = 20;
    } else {
      camState.followMode = null;
    }
  }

  // Clamp desired camera state safely within archipelago bounds & above ground
  camState.desiredTarget.x = THREE.MathUtils.clamp(camState.desiredTarget.x, -136, 136);
  camState.desiredTarget.z = THREE.MathUtils.clamp(camState.desiredTarget.z, -122, 122);
  camState.desiredDistance = THREE.MathUtils.clamp(camState.desiredDistance, 18, 220);
  camState.desiredPitch = THREE.MathUtils.clamp(camState.desiredPitch, 0.5, 1.02);

  // Frame-rate-independent exponential smoothing (zero overshoot, zero tremor!)
  const ease = 1 - Math.exp(-7.5 * Math.min(dt, 0.05));
  camState.target.lerp(camState.desiredTarget, ease);
  camState.angle += (camState.desiredAngle - camState.angle) * ease;
  camState.pitch += (camState.desiredPitch - camState.pitch) * ease;
  camState.distance += (camState.desiredDistance - camState.distance) * ease;

  const d = camState.distance;
  const groundAtTarget = Math.max(0.8, getTerrainHeight(camState.target.x, camState.target.z) + 0.5);
  const camY = Math.max(groundAtTarget + 6.5, camState.target.y + d * camState.pitch);
  camera.position.set(
    camState.target.x + Math.cos(camState.angle) * d,
    camY,
    camState.target.z + Math.sin(camState.angle) * d,
  );
  camera.lookAt(camState.target);
}
updateCamera(1);

// 4. WORLD, BRIDGES, PATHS, ANIMATIONS, DAY/NIGHT, NOTIFICATIONS & STATE
const world = createTropicalWorld(scene, renderer);
const reconstructedBridges = buildReconstructedBridges(scene);
const pathSystem = createPathSystem(scene, renderer);
const animManager = createAnimationManager();
const dayNight = createDayNightSystem(scene, sun, hemiLight, world);
const notices = createNotificationCenter(document.querySelector('#parkNotices'));

const overlayLayer = document.querySelector('#worldOverlay');

const manageableEntities = []; // All interactive attractions, shops & services across all 6 islands
const regionModels = new Map(); // regionId -> Array<THREE.Object3D>
const occupiedSpots = [];

// Smooth unlock visual transition weights per region (0 = locked twilight, 1 = unlocked sunlit)
const regionVisualProgress = Object.fromEntries(ISLANDS.map((i) => [i.id, i.unlockedByDefault ? 1 : 0]));

// 5. ADMINISTRATIVE GAME STATE
const gameState = {
  money: 2200,
  incomeRemainder: 0,
  unlockedRegions: new Set(ISLANDS.filter((i) => i.unlockedByDefault).map((i) => i.id)),
  employees: [], // [{ uid, roleId, islandId, productivity, agent }]
  missions: ADMIN_MISSIONS.map((m) => ({ ...m, claimed: false })),
  ledger: [], // [{ time, label, amount, txId? }]
  claimedTransactions: new Set(),
  appliedServerTxIds: new Set(),
  serverConfirmedCredits: 0,
  tutorial: {
    step: 0,
    completed: false,
    skipped: false,
    rewardClaimed: false,
    rewardTxId: null,
  },
  eventsResolved: 0,
  boatEventsHandled: 0,
  thievesCaught: 0,
  securityScore: 84,
  horizonDiscovered: false,
  shipPort: 'harbor',
  shipVoyages: 0,
  passengersTransported: 0,
  voyageRevenue: 0,
  reputationAvg: 82,
  islandReputation: {},
  tempSatBoost: 0,
  tempSatPenalty: 0,
  progressionTier: getProgressionTier(1),
  grossPerMin: 0,
  expensesPerMin: 0,
  netPerMin: 0,
  staffSalariesPerMin: 0,
  maintUpkeepPerMin: 0,
  satisfaction: 88,
  islandFinance: {},
};

function isRegionUnlocked(regionId) {
  return regionId === 'bridge' || gameState.unlockedRegions.has(regionId);
}

const crowd = createCrowdSystem(scene, pathSystem, isRegionUnlocked);

function logTransaction(label, amount, txId = null) {
  const rounded = Math.round(amount);
  if (rounded === 0) return;
  gameState.ledger.unshift({
    time: dayNight.formatClock(),
    label,
    amount: rounded,
    ...(txId ? { txId } : {}),
  });
  if (gameState.ledger.length > 40) gameState.ledger.pop();
}

function getStaffCounts() {
  const counts = { maintenance: 0, cleaning: 0, attendant: 0, operator: 0, guest_service: 0 };
  for (const emp of gameState.employees) {
    counts[emp.roleId] = (counts[emp.roleId] || 0) + 1;
  }
  return counts;
}

const eventManager = createEventManager(scene, overlayLayer, {
  getUnlockedRegions: () => gameState.unlockedRegions,
  getManageableEntities: () => manageableEntities,
  getStaffCounts,
  getCruisingBoats: () => world.getCruisingBoats(),
  onSelectEntity: (entity) => openEntityModal(entity),
  onSelectBoat: (boat) => openBoatModal(boat),
  onEntityEventSpawned: (entity) => {
    const ev = entity.activeEvent;
    if (!ev) return;
    const type = ev.severity === 'urgent' ? 'urgent' : ev.severity === 'warning' ? 'warning' : ev.severity === 'positive' ? 'positive' : 'info';
    notices.push({
      title: `${ev.title}: ${entity.name}`,
      subtitle: 'Clique para abrir os detalhes e agir.',
      type,
      dedupeKey: `ev_${entity.uid}_${ev.type}`,
      cooldownMs: 12000,
      onClick: () => {
        camState.desiredTarget.set(entity.x, entity.y, entity.z);
        camState.desiredDistance = 26;
        openEntityModal(entity);
      },
    });
  },
  onBoatEventSpawned: (boat) => {
    notices.push({
      title: `${boat.vesselName || 'Embarcação especial'} chegou ao arquipélago!`,
      subtitle: `${boat.template.title} — clique para responder.`,
      type: 'info',
      dedupeKey: 'boat_arrived',
      cooldownMs: 20000,
      onClick: () => openBoatModal(boat),
    });
  },
});

// Safe-mode Monetization Preparation: Recoverable Wallet, Coin Store & Voluntary Boat Ads
const walletService = createWalletService({
  onApplyConfirmedCredit: ({ serverTxId, coinsDelta, label }) => {
    gameState.money = Math.max(0, gameState.money + coinsDelta);
    gameState.serverConfirmedCredits = Math.max(0, gameState.serverConfirmedCredits + coinsDelta);
    logTransaction(label, coinsDelta, serverTxId);
    recalculateEconomy();
    renderActiveTab();
    saveState();
  },
});

const googleIdentityService = createGoogleIdentityService();
const cloudSaveService = createCloudSaveService({
  walletService,
  onError: ({ code }) => showToast(`A sincronização na nuvem falhou (${code}). O save local permanece intacto.`),
});

const storeModal = createStoreModalController({
  modalEl: document.querySelector('#storeModal'),
  bodyEl: document.querySelector('#storeModalBody'),
  closeBtnEl: document.querySelector('#closeStoreModal'),
  walletService,
  getLocalBalance: () => gameState.money,
  getServerConfirmedCredits: () => gameState.serverConfirmedCredits,
  getActiveSlotId: () => activeSlotId,
  getActiveSlotName: () => saveManager.getSlotById(activeSlotId)?.name || 'Partida',
  getAppliedServerTxIds: () => gameState.appliedServerTxIds,
  onNotify: (msg) => showToast(msg),
});

document.querySelector('#openStoreBtn')?.addEventListener('click', (e) => {
  e.stopPropagation();
  closeAllModals();
  storeModal.open();
});

const boatRewardedAds = createBoatRewardedAdSystem({
  overlayLayer,
  modalEl: document.querySelector('#adOfferModal'),
  bodyEl: document.querySelector('#adOfferModalBody'),
  closeBtnEl: document.querySelector('#closeAdOfferModal'),
  getCruisingBoats: () => world.getCruisingBoats(),
  getActiveMaritimeEventBoatId: () => eventManager.getActiveBoat()?.id || null,
  getUnlockedIslandCount: () => gameState.unlockedRegions.size,
  getSatisfaction: () => gameState.satisfaction,
  onNotify: (msg) => showToast(msg),
});

const thiefSystem = createThiefSystem(scene, pathSystem, overlayLayer, {
  getUnlockedRegions: () => gameState.unlockedRegions,
  isTutorialEarly: () => !gameState.tutorial.completed && !gameState.tutorial.skipped && (gameState.tutorial.step || 0) < 3,
  onCapture: ({ islandId, reward, securityGain, satBoost }) => {
    gameState.money += reward;
    gameState.thievesCaught++;
    gameState.securityScore = Math.min(100, gameState.securityScore + securityGain);
    gameState.tempSatBoost = Math.min(14, gameState.tempSatBoost + satBoost);
    const islName = ISLAND_BY_ID[islandId]?.name || 'o parque';
    logTransaction(`Captura de ladrão (${islName})`, reward);
    audio.playConfirm();
    recalculateEconomy();
    renderActiveTab();
    saveState();
    showToast('Você pegou um ladrão!');
    notices.push({
      title: 'Você pegou um ladrão!',
      subtitle: `Recompensa de +R$ ${reward.toLocaleString('pt-BR')} e segurança reforçada em ${islName}.`,
      type: 'positive',
      dedupeKey: 'thief_caught',
      cooldownMs: 8000,
    });
  },
  onEscape: ({ islandId, securityLoss, satPenalty }) => {
    gameState.securityScore = Math.max(50, gameState.securityScore - securityLoss);
    gameState.tempSatPenalty = Math.min(10, gameState.tempSatPenalty + satPenalty);
    const islName = ISLAND_BY_ID[islandId]?.name || 'o parque';
    recalculateEconomy();
    renderActiveTab();
    saveState();
    notices.push({
      title: `Um ladrão escapou de ${islName}`,
      subtitle: 'A percepção de segurança dos visitantes caiu um pouco.',
      type: 'info',
      dedupeKey: 'thief_escaped',
      cooldownMs: 12000,
    });
  },
});

const shipVoyage = createShipVoyageSystem(scene, {
  getUnlockedRegions: () => gameState.unlockedRegions,
  getReputationScore: (islandId) => gameState.islandReputation?.[islandId]?.score || gameState.reputationAvg || 82,
  onVoyageArrive: ({ portId, disembark, passengers, revenue, net }) => {
    gameState.shipPort = portId;
    gameState.shipVoyages++;
    gameState.passengersTransported += passengers;
    gameState.voyageRevenue += revenue;
    gameState.money = Math.max(0, gameState.money + net);
    const destName = ISLAND_BY_ID[portId]?.name || portId;
    logTransaction(`Estrela dos Sonhos → ${destName} (${passengers} pass.)`, net);
    // Disembark real visitors cleanly at the destination island shore!
    const batch = Math.min(4, Math.max(1, Math.round(passengers / 9)));
    for (let i = 0; i < batch; i++) {
      crowd.spawnVisitor(disembark[0] + (Math.random() - 0.5) * 3, disembark[1] + (Math.random() - 0.5) * 3);
    }
    recalculateEconomy();
    renderActiveTab();
    saveState();
  },
});

const centralLiner = createCentralLinerSystem(scene, {
  isRegionUnlocked,
  getReputation: (id) => gameState.islandReputation?.[id]?.score || gameState.reputationAvg || 82,
  onArrival: ({ destId, pierEntry, passengers, net }) => {
    if (!isRegionUnlocked(destId)) return;
    gameState.money = Math.max(0, gameState.money + net);
    const destName = ISLAND_BY_ID[destId]?.name || destId;
    logTransaction(`Navio Brisa das Luzes → ${destName} (${passengers} pass.)`, net);
    // Disembark real visitors cleanly at the destination pier without overflowing cap
    const spawnBatch = Math.min(4, Math.max(1, Math.round(passengers / 8)));
    for (let i = 0; i < spawnBatch; i++) {
      crowd.spawnVisitor(pierEntry[0] + (Math.random() - 0.5) * 2.4, pierEntry[1] + (Math.random() - 0.5) * 2.4);
    }
    recalculateEconomy();
    renderActiveTab();
    saveState();
  },
});

const festivalSystem = createFestivalSystem(scene, {
  getUnlockedRegions: () => gameState.unlockedRegions,
  getNightFactor: () => dayNight.getNightFactor(),
  onFestivalTriggered: (fest) => {
    gameState.money += fest.revenueBonus;
    gameState.tempSatBoost = Math.min(16, gameState.tempSatBoost + fest.satBoost);
    logTransaction(`${fest.title} (${fest.islandName})`, fest.revenueBonus);
    recalculateEconomy();
    renderActiveTab();
    saveState();
    notices.push({
      title: `${fest.title} em ${fest.islandName}!`,
      subtitle: `${fest.desc} (+R$ ${fest.revenueBonus.toLocaleString('pt-BR')})`,
      type: 'positive',
      dedupeKey: `fest_${fest.id}`,
      cooldownMs: 30000,
      onClick: () => focusRegion(fest.islandId),
    });
  },
});

const tutorial = createTutorialController(document.querySelector('#tutorialCard'), {
  getState: () => gameState.tutorial,
  onStateChange: () => {
    saveState();
    if (adminPanel.classList.contains('open')) renderActiveTab();
  },
  onFocusStarter: () => focusRegion(starterIsland.id),
  onGrantReward: (amount) => {
    const txId = getTutorialRewardTxId(activeSlotId);
    if (gameState.claimedTransactions.has(txId) || gameState.ledger.some((item) => item.txId === txId)) {
      gameState.tutorial.rewardClaimed = true;
      gameState.tutorial.rewardTxId = txId;
      saveState();
      return;
    }
    gameState.money += amount;
    gameState.tutorial.rewardClaimed = true;
    gameState.tutorial.rewardTxId = txId;
    gameState.claimedTransactions.add(txId);
    logTransaction('Recompensa do tutorial', amount, txId);
    audio.playConfirm();
    recalculateEconomy();
    renderActiveTab();
    saveState();
    notices.push({
      title: 'Tutorial concluído! +R$ 6.000 recebidos!',
      subtitle: 'Recompensa adicionada ao caixa para contratar equipe e expandir o arquipélago.',
      type: 'positive',
      dedupeKey: 'tut_reward',
      cooldownMs: 60000,
    });
  },
});

// 6. LOCKED ISLAND FLOATING PINS IN 3D WORLD
const islandLockPins = new Map();
function ensureIslandLockPins() {
  for (const isl of ISLANDS) {
    const unlocked = isRegionUnlocked(isl.id);
    let pin = islandLockPins.get(isl.id);
    if (unlocked) {
      if (pin) {
        pin.remove();
        islandLockPins.delete(isl.id);
      }
      continue;
    }
    if (!pin) {
      pin = document.createElement('button');
      pin.type = 'button';
      pin.className = 'island-lock-pin';
      pin.innerHTML = `<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg><span>${isl.name}</span><strong>R$ ${isl.unlockCost.toLocaleString('pt-BR')}</strong>`;
      pin._lastX = -9999;
      pin._lastY = -9999;
      let pinHitAt = 0;
      const openPin = (e) => {
        e.stopPropagation();
        e.preventDefault();
        const now = performance.now();
        if (now - pinHitAt < 250) return;
        pinHitAt = now;
        focusRegion(isl.id);
        openIslandModal(isl);
      };
      pin.addEventListener('pointerdown', openPin);
      pin.addEventListener('pointerup', (e) => e.stopPropagation());
      pin.addEventListener('click', openPin);
      overlayLayer.appendChild(pin);
      islandLockPins.set(isl.id, pin);
    }
  }
}

const pinProj = new THREE.Vector3();
function updateIslandLockPins() {
  const w = canvas.clientWidth || innerWidth;
  const h = canvas.clientHeight || innerHeight;
  for (const isl of ISLANDS) {
    const pin = islandLockPins.get(isl.id);
    if (!pin) continue;
    pinProj.set(isl.center[0], 7.5, isl.center[1]).project(camera);
    if (pinProj.z > 1 || pinProj.z < -1) {
      if (pin.style.display !== 'none') pin.style.display = 'none';
      continue;
    }
    const sx = Math.round((pinProj.x * 0.5 + 0.5) * w);
    const sy = Math.round((-pinProj.y * 0.5 + 0.5) * h);
    if (sx < -60 || sx > w + 60 || sy < -40 || sy > h + 40) {
      if (pin.style.display !== 'none') pin.style.display = 'none';
      continue;
    }
    if (pin.style.display !== 'flex') pin.style.display = 'flex';
    if (Math.abs(sx - pin._lastX) >= 1 || Math.abs(sy - pin._lastY) >= 1) {
      pin._lastX = sx;
      pin._lastY = sy;
      pin.style.left = `${sx}px`;
      pin.style.top = `${sy}px`;
    }
  }
}

// 7. LOAD COMPLETE PRE-BUILT ARCHIPELAGO (NO PLAYER BUILDING!)
let vegetationSystem = null;

async function buildArchipelago() {
  const spawnPromises = WORLD_LAYOUT.map(async (entry) => {
    const y = entry.yOverride !== undefined ? entry.yOverride : getTerrainHeight(entry.x, entry.z);
    occupiedSpots.push({ x: entry.x, z: entry.z, radius: entry.radius || 2.0 });

    const root = await loadParkAsset(entry.model);
    root.position.set(entry.x, y, entry.z);
    root.rotation.y = entry.rotation || 0;
    if (entry.scale) root.scale.setScalar(entry.scale);
    scene.add(root);

    if (entry.yOverride === undefined && (entry.radius || 0) >= 0.8) {
      const ao = new THREE.Mesh(contactAOGeo, contactAOMat);
      ao.position.set(entry.x, y + 0.045, entry.z);
      ao.scale.setScalar((entry.radius || 1.2) * 1.1 * (entry.scale || 1));
      scene.add(ao);
    }

    const rId = entry.regionId || 'main';
    if (!regionModels.has(rId)) regionModels.set(rId, []);
    regionModels.get(rId).push(root);

    const animEntry = entry.animation ? animManager.register(root, entry.animation, rId) : null;

    // Register smart solid colliders & living spaces for intelligent visitor navigation!
    if (entry.regionId !== 'bridge') {
      const isRestProp = /bench|gazebo|patio-table|beach-umbrella|photo-spot/.test(entry.model);
      if (isRestProp) {
        crowd.registerRestSpot(entry.x, entry.z, entry.regionId);
      } else if (entry.manageable || (entry.radius || 0) >= 1.8) {
        crowd.registerSolidObstacle(entry.x, entry.z, (entry.radius || 2.0) * (entry.scale || 1));
      }
    }

    if (entry.manageable) {
      root.userData.entityUid = entry.uid;
      root.traverse((n) => { n.userData.entityUid = entry.uid; });

      const entityObj = {
        uid: entry.uid,
        name: entry.name,
        kind: entry.kind,
        regionId: entry.regionId,
        x: entry.x,
        y,
        z: entry.z,
        balloonHeight: entry.balloonHeight || 5.0,
        capacity: entry.capacity || 8,
        baseIncome: entry.baseIncome || 0,
        baseUpkeep: entry.baseUpkeep || 0,
        satisfactionBonus: entry.satisfactionBonus || 0,
        status: 'operational',
        activeEvent: null,
        currentIncome: 0,
        currentExpenses: 0,
        currentVisitors: 0,
        satisfactionScore: 90,
        modelRoot: root,
        animEntry,
        queueRef: null,
      };

      if (entry.kind === 'ride') {
        entityObj.queueRef = crowd.registerRideQueue(entry.x, entry.z, entry.radius || 3.0, entry.capacity || 8, entry.regionId, entityObj);
      } else if (entry.kind === 'shop') {
        crowd.registerShopSpot(entry.x, entry.z, entry.regionId);
      }

      manageableEntities.push(entityObj);
    }
  });

  await Promise.all(spawnPromises);

  // Build vegetation once for the entire archipelago (reused in menu & gameplay!)
  vegetationSystem = await populateVegetation(scene, pathSystem, occupiedSpots);

  // Showcase all 6 islands warmly during the cinematic intro & main menu
  world.regionUnlockWeights.fill(1);
  dayNight.setHour(17.55);
  for (const models of regionModels.values()) {
    for (const m of models) applyModelVisualState(m, 1, 0.28);
  }

  introMenu.startIntro();
}

function syncRegionVisualsImmediate() {
  const nf = dayNight.getNightFactor();
  lastSyncedNight = nf;
  for (const isl of ISLANDS) {
    const val = isRegionUnlocked(isl.id) ? 1 : 0;
    regionVisualProgress[isl.id] = val;
    lastSyncedRegionWeight[isl.id] = val;
    world.regionUnlockWeights[isl.shaderIndex] = val;
    const models = regionModels.get(isl.id) || [];
    for (const m of models) applyModelVisualState(m, val, nf);
  }
}

// 8. MULTI-SLOT SAVE / LOAD & SESSION LIFECYCLE
function saveState() {
  if (!activeSlotId) return;
  const data = {
    version: 3,
    money: gameState.money,
    unlockedRegions: Array.from(gameState.unlockedRegions),
    employees: gameState.employees.map(({ uid, roleId, islandId }) => ({ uid, roleId, islandId })),
    claimedMissions: gameState.missions.filter((m) => m.claimed).map((m) => m.id),
    claimedTransactions: Array.from(gameState.claimedTransactions),
    appliedServerTxIds: Array.from(gameState.appliedServerTxIds),
    serverConfirmedCredits: gameState.serverConfirmedCredits,
    ledger: gameState.ledger.slice(0, 40),
    tutorial: { ...gameState.tutorial },
    eventsResolved: gameState.eventsResolved,
    boatEventsHandled: gameState.boatEventsHandled,
    thievesCaught: gameState.thievesCaught,
    securityScore: gameState.securityScore,
    horizonDiscovered: gameState.horizonDiscovered,
    shipPort: gameState.shipPort,
    shipVoyages: gameState.shipVoyages,
    passengersTransported: gameState.passengersTransported,
    voyageRevenue: gameState.voyageRevenue,
    hour: dayNight.getHour(),
    dayCount: dayNight.getDayCount(),
  };
  saveManager.saveToSlot(activeSlotId, data);
  if (walletService.getSnapshot().hasActiveSession) {
    try {
      const result = cloudSaveService.scheduleSave(activeSlotId, data);
      if (!result.ok && result.code !== 'CLOUD_SAVE_NOT_LINKED') {
        showToast('O progresso foi salvo neste dispositivo, mas não está vinculado à nuvem.');
      }
    } catch (error) {
      showToast(error.message || 'O progresso local foi salvo, mas a sincronização não pôde ser preparada.');
    }
  }
}

function startSlotSession(slot) {
  if (!slot || !slot.data) return;
  activeSlotId = slot.id;
  // Re-apply persisted global graphics preferences when switching/loading saves
  applyGraphicsSettings(saveManager.loadSettings());

  // Cleanly reset any prior session state without reloading 3D models or duplicating agents/events/thieves
  closeAllModals();
  setPanelOpen(false);
  camState.followMode = null;
  crowd.resetCrowd();
  eventManager.resetEvents();
  thiefSystem.reset();
  festivalSystem.reset();
  centralLiner.reset();
  tutorial.clearHighlight();

  // Safe, idempotent recovery for existing saves affected by the legacy tutorial reward bug
  const recovery = recoverTutorialRewardIfNeeded(slot.data, slot.id);

  const data = slot.data;
  gameState.money = typeof data.money === 'number' ? data.money : 2200;
  gameState.incomeRemainder = 0;
  gameState.unlockedRegions = new Set(['islet', ...(Array.isArray(data.unlockedRegions) ? data.unlockedRegions : [])]);
  gameState.employees = [];
  gameState.ledger = Array.isArray(data.ledger) ? data.ledger.map((item) => ({ ...item })) : [];
  gameState.claimedTransactions = new Set(Array.isArray(data.claimedTransactions) ? data.claimedTransactions : []);
  gameState.appliedServerTxIds = new Set(Array.isArray(data.appliedServerTxIds) ? data.appliedServerTxIds : []);
  gameState.serverConfirmedCredits = Math.max(0, Math.floor(Number(data.serverConfirmedCredits) || 0));
  boatRewardedAds.reset();

  // Safe checkout return URL handling: NEVER grants coins from URL params — ONLY reconciles with server!
  if (typeof window !== 'undefined' && window.location?.search) {
    const params = new URLSearchParams(window.location.search);
    const checkoutReturn = params.get('checkout');
    if (checkoutReturn) {
      params.delete('checkout');
      const cleanUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}${window.location.hash || ''}`;
      try { window.history.replaceState({}, '', cleanUrl); } catch {}
      walletService.handleCheckoutReturnParam(checkoutReturn, gameState.appliedServerTxIds, activeSlotId).then(() => {
        storeModal.open();
      });
    }
  }
  gameState.eventsResolved = Number(data.eventsResolved) || 0;
  gameState.boatEventsHandled = Number(data.boatEventsHandled) || 0;
  gameState.thievesCaught = Number(data.thievesCaught) || 0;
  gameState.securityScore = typeof data.securityScore === 'number' ? data.securityScore : 84;
  gameState.horizonDiscovered = Boolean(data.horizonDiscovered) || gameState.unlockedRegions.has('horizon');
  gameState.shipPort = data.shipPort === 'horizon' ? 'horizon' : 'harbor';
  gameState.shipVoyages = Number(data.shipVoyages) || 0;
  gameState.passengersTransported = Number(data.passengersTransported) || 0;
  gameState.voyageRevenue = Number(data.voyageRevenue) || 0;
  gameState.tempSatBoost = 0;
  gameState.tempSatPenalty = 0;
  shipVoyage.reset(gameState.shipPort);

  const claimedSet = new Set(Array.isArray(data.claimedMissions) ? data.claimedMissions : []);
  gameState.missions = ADMIN_MISSIONS.map((m) => ({ ...m, claimed: claimedSet.has(m.id) }));

  gameState.tutorial = {
    step: Number(data.tutorial?.step) || 0,
    completed: Boolean(data.tutorial?.completed),
    skipped: Boolean(data.tutorial?.skipped),
    rewardClaimed: Boolean(data.tutorial?.rewardClaimed),
    rewardTxId: data.tutorial?.rewardTxId || null,
  };

  dayNight.setHour(typeof data.hour === 'number' ? data.hour : 9.25);
  dayNight.setDayCount(typeof data.dayCount === 'number' ? data.dayCount : 1);
  dayNight.setSpeed(1);
  document.querySelector('#clockSpeed').textContent = '1x';
  lastObservedDay = dayNight.getDayCount();

  // Restore saved employees cleanly without duplication
  if (Array.isArray(data.employees)) {
    const seen = new Set();
    for (const e of data.employees) {
      if (seen.has(e.uid)) continue;
      seen.add(e.uid);
      const role = STAFF_ROLE_BY_ID[e.roleId];
      if (!role) continue;
      const isl = ISLAND_BY_ID[e.islandId] && isRegionUnlocked(e.islandId) ? ISLAND_BY_ID[e.islandId] : starterIsland;
      const agent = crowd.spawnStaff(role, isl.center[0], isl.center[1], e.uid);
      if (agent) {
        gameState.employees.push({ uid: e.uid, roleId: e.roleId, islandId: isl.id, productivity: 92, agent });
      }
    }
  }

  // Spawn visitors ONLY on unlocked islands
  const unlockedList = Array.from(gameState.unlockedRegions);
  const targetStartGuests = 14 + (unlockedList.length - 1) * 7;
  for (let i = 0; i < targetStartGuests; i++) {
    const isl = ISLAND_BY_ID[unlockedList[i % unlockedList.length]] || starterIsland;
    crowd.spawnVisitor(isl.center[0] + (Math.random() - 0.5) * 6, isl.center[1] + (Math.random() - 0.5) * 6);
  }

  // Smooth camera transition from menu view straight into the active island
  const focusIsl = ISLAND_BY_ID[unlockedList[unlockedList.length - 1]] || starterIsland;
  camState.target.set(4, 2.5, 2);
  camState.distance = 84;
  camState.desiredTarget.set(...focusIsl.target);
  camState.desiredDistance = focusIsl.distance;
  camState.desiredAngle = focusIsl.angle;

  syncRegionVisualsImmediate();
  ensureIslandLockPins();
  renderRegionBar();
  recalculateEconomy();
  renderActiveTab();

  if (recovery.recovered) {
    saveState();
    notices.push({
      title: 'Recompensa do tutorial recuperada: +R$ 6.000!',
      subtitle: 'O valor pendente da conclusão do tutorial foi creditado nesta partida.',
      type: 'positive',
      dedupeKey: `tut_recover_${slot.id}`,
      cooldownMs: 60000,
    });
  }

  gameRootEl.classList.remove('in-menu');
  tutorial.render();
}

function returnToMainMenu() {
  saveState();
  closeAllModals();
  setPanelOpen(false);
  camState.followMode = null;
  eventManager.resetEvents();
  thiefSystem.reset();
  festivalSystem.reset();
  centralLiner.reset();
  tutorial.clearHighlight();
  gameRootEl.classList.add('in-menu');
  // Restore golden-hour showcase lighting for the living menu background
  world.regionUnlockWeights.fill(1);
  dayNight.setHour(17.55);
  for (const models of regionModels.values()) {
    for (const m of models) applyModelVisualState(m, 1, 0.28);
  }
  introMenu.returnToMenu();
}

const introMenu = createIntroMenuController({
  rootEl: document.querySelector('#menuLayer'),
  camera,
  saveManager,
  audio,
  googleIdentityService,
  walletService,
  cloudSaveService,
  isNativeAndroid: isCapacitorAndroid(),
  onSessionReady: async (session) => {
    if (session) {
      const accepted = walletService.acceptAuthenticatedSession(session);
      if (!accepted.ok) return accepted;
    }
    let result;
    try {
      result = await cloudSaveService.continueActive(saveManager);
    } catch (error) {
      if (!walletService.getSnapshot().hasActiveSession) {
        return { ok: false, code: error.code || 'AUTH_REQUIRED', message: 'A sessão expirou. Conecte-se novamente.' };
      }
      return {
        ok: true,
        slot: null,
        code: error.code || 'CLOUD_SAVE_LOAD_FAILED',
        message: 'Conta autenticada, mas a nuvem está indisponível. Tente novamente antes de continuar.',
      };
    }
    if (!result.ok) {
      return {
        ok: true,
        code: result.code,
        slot: null,
        message: result.code === 'SAVE_VERSION_CONFLICT'
          ? 'Há alterações locais e na nuvem. O save local foi preservado; importe-o como uma cópia após escolher explicitamente.'
          : 'Não foi possível carregar o progresso da nuvem. Tente novamente antes de continuar.',
      };
    }
    return {
      ok: true,
      slot: result.slot,
      message: result.slot
        ? 'Conta conectada. O progresso ativo foi recuperado da nuvem.'
        : 'Conta conectada. Não há partida ativa; seus saves locais continuam preservados.',
    };
  },
  onLogout: async () => {
    const syncResults = await cloudSaveService.flush();
    const revoked = await walletService.revokeSession();
    return {
      ...revoked,
      ok: revoked.ok && syncResults.every((result) => result?.ok !== false),
    };
  },
  onApplySettings: applyGraphicsSettings,
  onStartSlot: startSlotSession,
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') void cloudSaveService.flush();
});

const inGameMenu = createInGameMenuController({
  modalEl: document.querySelector('#inGameMenuModal'),
  titleEl: document.querySelector('#inGameMenuTitle'),
  bodyEl: document.querySelector('#inGameMenuBody'),
  openBtn: document.querySelector('#inGameMenuBtn'),
  closeBtn: document.querySelector('#closeInGameMenu'),
  saveManager,
  audio,
  onApplySettings: applyGraphicsSettings,
  onSaveGame: saveState,
  onReturnToMainMenu: returnToMainMenu,
  onShowToast: showToast,
});

// 9. REAL ECONOMY & PROGRESSIVE SIMULATION CALCULATION
function recalculateEconomy() {
  const tier = getProgressionTier(gameState.unlockedRegions.size);
  gameState.progressionTier = tier;

  const staff = getStaffCounts();
  const period = dayNight.getPeriodInfo();
  const timeDemand = period.demand; // Day/Night visitor & revenue curve!

  // Staff multipliers connected directly to real revenue & expenses
  const rideBoost = 1 + (staff.operator || 0) * 0.10;
  const shopBoost = 1 + (staff.attendant || 0) * 0.12;

  const unlockedEntities = manageableEntities.filter((e) => isRegionUnlocked(e.regionId));
  let totalEventSatPenalty = 0;
  let totalSatBonus = (staff.cleaning || 0) * 4 + (staff.guest_service || 0) * 3.5 + gameState.tempSatBoost;

  for (const e of unlockedEntities) {
    totalSatBonus += e.satisfactionBonus || 0;
    if (e.activeEvent) totalEventSatPenalty += e.activeEvent.satDelta;
  }

  const happyGuests = crowd.getHappyCount();
  const waitingGuests = crowd.getWaitingCount();
  const queuePenalty = Math.max(0, waitingGuests - (8 + (staff.operator || 0) * 4)) * 0.9;
  const securityEffect = (gameState.securityScore - 80) * 0.25;

  gameState.satisfaction = Math.round(
    THREE.MathUtils.clamp(
      tier.baseSatisfaction + totalSatBonus * 0.65 + totalEventSatPenalty + happyGuests * 0.35 + securityEffect - queuePenalty - gameState.tempSatPenalty,
      35,
      99,
    ),
  );
  // Satisfaction directly affects guest spending (0.70x at low sat up to 1.24x at 99%!)
  const satSpendMult = THREE.MathUtils.lerp(0.70, 1.24, (gameState.satisfaction - 35) / 64);

  let gross = 0;
  let maintUpkeep = 0;
  const islandFinance = {};
  for (const isl of ISLANDS) {
    islandFinance[isl.id] = { revenue: 0, expenses: 0, count: 0 };
  }

  // Compute per-island reputation & apply reputation spend multiplier
  const repData = computeIslandReputations({
    unlockedRegions: gameState.unlockedRegions,
    entities: manageableEntities,
    satisfaction: gameState.satisfaction,
    securityScore: gameState.securityScore,
    staffCount: gameState.employees.length,
    waitingGuests,
    festivalBoost: festivalSystem.getActiveBoost(),
  });
  gameState.islandReputation = repData.byIsland;
  gameState.reputationAvg = repData.average;

  for (const e of unlockedEntities) {
    const ev = e.activeEvent;
    const incMult = ev ? ev.incomeMult : 1.0;
    const upkMult = ev ? ev.upkeepMult : 1.0;
    const roleMult = e.kind === 'ride' ? rideBoost : e.kind === 'shop' ? shopBoost : 1.0;
    const repMult = repData.byIsland[e.regionId]?.spendMult || 1.0;

    const rev = Math.round(e.baseIncome * incMult * roleMult * timeDemand * satSpendMult * repMult);
    const exp = Math.round(e.baseUpkeep * upkMult * tier.upkeepMult);

    e.currentIncome = rev;
    e.currentExpenses = exp;
    e.currentVisitors = e.status === 'broken'
      ? 0
      : Math.max(1, Math.round(e.capacity * timeDemand * (e.activeEvent?.severity === 'urgent' ? 0.4 : 0.85)));
    e.satisfactionScore = Math.round(THREE.MathUtils.clamp(gameState.satisfaction + (ev ? ev.satDelta : 4), 25, 99));

    gross += rev;
    maintUpkeep += exp;
    islandFinance[e.regionId].revenue += rev;
    islandFinance[e.regionId].expenses += exp;
    islandFinance[e.regionId].count++;
  }

  let staffSalaries = 0;
  for (const emp of gameState.employees) {
    const role = STAFF_ROLE_BY_ID[emp.roleId];
    if (!role) continue;
    const scaledSalary = Math.round(role.salary * tier.salaryMult);
    staffSalaries += scaledSalary;
    emp.productivity = Math.round(THREE.MathUtils.clamp(84 + gameState.satisfaction * 0.16, 65, 100));
    if (islandFinance[emp.islandId]) {
      islandFinance[emp.islandId].expenses += scaledSalary;
    }
  }

  // Add Estrela dos Sonhos & Central Passenger Liner upkeep when their routes are active
  const shipActive = shipVoyage.getStatus().eligibleStops.length >= 1;
  const shipUpkeep = shipActive ? SHIP_VOYAGE_CONFIG.shipUpkeepPerMin : 0;
  if (shipUpkeep > 0) {
    const homePort = shipVoyage.getCurrentPort() || SHIP_VOYAGE_CONFIG.originPortId;
    if (islandFinance[homePort]) islandFinance[homePort].expenses += shipUpkeep;
  }
  const linerUpkeep = isRegionUnlocked(CENTRAL_LINER_CONFIG.originId) ? CENTRAL_LINER_CONFIG.upkeepPerMin : 0;
  if (linerUpkeep > 0 && islandFinance[CENTRAL_LINER_CONFIG.originId]) {
    islandFinance[CENTRAL_LINER_CONFIG.originId].expenses += linerUpkeep;
  }

  gameState.grossPerMin = gross;
  gameState.maintUpkeepPerMin = maintUpkeep + shipUpkeep + linerUpkeep;
  gameState.staffSalariesPerMin = staffSalaries;
  gameState.expensesPerMin = maintUpkeep + shipUpkeep + linerUpkeep + staffSalaries;
  gameState.netPerMin = gross - gameState.expensesPerMin;
  gameState.islandFinance = islandFinance;

  // Update top HUD
  document.querySelector('#money').textContent = Math.floor(gameState.money).toLocaleString('pt-BR');
  const profitEl = document.querySelector('#profitRate');
  profitEl.textContent = Math.round(gameState.netPerMin).toLocaleString('pt-BR');
  profitEl.parentElement.classList.toggle('neg', gameState.netPerMin < 0);
  document.querySelector('#visitorCount').textContent = String(crowd.getVisitorCount());
  document.querySelector('#satisfaction').textContent = String(gameState.satisfaction);
  document.querySelector('#islandsCount').textContent = `${gameState.unlockedRegions.size} / ${ISLANDS.length}`;

  // Update badges
  const activeAlerts = eventManager.getActiveEventCount();
  const alertsBadge = document.querySelector('#alertsBadge');
  alertsBadge.textContent = String(activeAlerts);
  alertsBadge.hidden = activeAlerts === 0;

  const readyMissions = gameState.missions.filter((m) => !m.claimed && getMissionMetric(m.metric) >= m.target).length;
  const missionBadge = document.querySelector('#missionBadge');
  missionBadge.textContent = String(readyMissions);
  missionBadge.hidden = readyMissions === 0;
}

// 10. ISLAND UNLOCKING & CAMERA NAVIGATION
function focusRegion(regionId) {
  camState.followMode = null;
  if (regionId === 'overview') {
    camState.desiredTarget.set(...OVERVIEW_CAMERA.target);
    camState.desiredDistance = OVERVIEW_CAMERA.distance;
    camState.desiredAngle = OVERVIEW_CAMERA.angle;
  } else {
    const isl = ISLAND_BY_ID[regionId];
    if (!isl) return;
    camState.desiredTarget.set(...isl.target);
    camState.desiredDistance = isl.distance;
    camState.desiredAngle = isl.angle;
  }
  document.querySelectorAll('.region-chip').forEach((c) => c.classList.toggle('active', c.dataset.region === regionId));
}

function unlockIsland(islandId) {
  const isl = ISLAND_BY_ID[islandId];
  if (!isl || isRegionUnlocked(islandId)) return false;
  if (gameState.money < isl.unlockCost) {
    showToast(`Saldo insuficiente! Precisa de R$ ${isl.unlockCost.toLocaleString('pt-BR')}.`);
    return false;
  }
  gameState.money -= isl.unlockCost;
  gameState.unlockedRegions.add(islandId);
  logTransaction(`Desbloqueio: ${isl.name}`, -isl.unlockCost);

  // Spawn new visitors arriving on the newly unlocked island!
  for (let i = 0; i < 8; i++) {
    crowd.spawnVisitor(isl.center[0] + (Math.random() - 0.5) * 6, isl.center[1] + (Math.random() - 0.5) * 6);
  }

  ensureIslandLockPins();
  renderRegionBar();
  recalculateEconomy();
  renderActiveTab();
  saveState();
  focusRegion(islandId);
  notices.push({
    title: `Você desbloqueou ${isl.name}!`,
    subtitle: 'Atrações ativadas e novos visitantes já estão chegando.',
    type: 'positive',
    dedupeKey: `unlock_${islandId}`,
    cooldownMs: 60000,
    onClick: () => focusRegion(islandId),
  });
  return true;
}

// 11. MODALS (ATTRACTION DETAIL, BOAT EVENT, ISLAND UNLOCK)
const entityModal = document.querySelector('#entityModal');
const boatModal = document.querySelector('#boatModal');
const islandModal = document.querySelector('#islandModal');
const toastEl = document.querySelector('#toast');

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(showToast.t);
  showToast.t = setTimeout(() => toastEl.classList.remove('show'), 2300);
}

function closeAllModals() {
  for (const m of [entityModal, boatModal, islandModal]) {
    m.classList.remove('open');
    m.setAttribute('aria-hidden', 'true');
  }
  storeModal.close();
  boatRewardedAds.closeOfferModal();
}

function openEntityModal(entity) {
  closeAllModals();
  const isl = ISLAND_BY_ID[entity.regionId];
  document.querySelector('#emIsland').textContent = (isl?.name || entity.regionId).toUpperCase();
  document.querySelector('#emName').textContent = entity.name;

  const statusMap = {
    operational: { text: 'Funcionando', cls: 'ok' },
    broken: { text: 'Quebrada', cls: 'broken' },
    maintenance: { text: 'Em Manutenção', cls: 'maint' },
  };
  const st = statusMap[entity.status] || statusMap.operational;
  const net = entity.currentIncome - entity.currentExpenses;
  const ev = entity.activeEvent;

  const body = document.querySelector('#emBody');
  body.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;">
      <span style="font-size:11px;color:#a6c4d8;font-weight:800;">Estado operacional</span>
      <span class="pill-status ${st.cls}">${st.text}</span>
    </div>
    ${ev ? `
      <div class="alert-box sev-${ev.severity}">
        <b>${ev.title}</b>
        <p>${ev.desc}</p>
      </div>
    ` : `
      <div class="alert-box sev-positive">
        <b>Operação Normal</b>
        <p>Nenhum problema identificado. Esta atração está operando normalmente e contribuindo para a receita da ilha.</p>
      </div>
    `}
    <div class="stat-grid-2">
      <div class="stat-tile"><small>RECEITA / MIN</small><b class="pos">+R$ ${entity.currentIncome.toLocaleString('pt-BR')}</b></div>
      <div class="stat-tile"><small>DESPESAS / MIN</small><b class="neg">-R$ ${entity.currentExpenses.toLocaleString('pt-BR')}</b></div>
      <div class="stat-tile"><small>LUCRO / PREJUÍZO</small><b class="${net >= 0 ? 'pos' : 'neg'}">${net >= 0 ? '+' : ''}R$ ${net.toLocaleString('pt-BR')}/min</b></div>
      <div class="stat-tile"><small>VISITANTES / SATISFAÇÃO</small><b>${entity.currentVisitors} • ${entity.satisfactionScore}%</b></div>
    </div>
    <div class="modal-actions">
      ${ev ? `<button class="btn-primary" id="emActionBtn">${ev.actionLabel}${ev.fixCost > 0 ? ` (R$ ${ev.fixCost.toLocaleString('pt-BR')})` : ev.reward > 0 ? ` (+R$ ${ev.reward.toLocaleString('pt-BR')})` : ''}</button>` : ''}
      <button class="btn-secondary" id="emFocusBtn">Centralizar</button>
    </div>
  `;

  body.querySelector('#emFocusBtn')?.addEventListener('click', () => {
    camState.desiredTarget.set(entity.x, entity.y, entity.z);
    camState.desiredDistance = 24;
  });

  body.querySelector('#emActionBtn')?.addEventListener('click', () => {
    if (!entity.activeEvent) return;
    const eData = entity.activeEvent;
    if (eData.fixCost > 0 && gameState.money < eData.fixCost) {
      showToast(`Saldo insuficiente! Precisa de R$ ${eData.fixCost.toLocaleString('pt-BR')}.`);
      return;
    }
    if (eData.fixCost > 0) {
      gameState.money -= eData.fixCost;
      logTransaction(`${eData.actionLabel}: ${entity.name}`, -eData.fixCost);
    }
    if (eData.reward > 0) {
      gameState.money += eData.reward;
      logTransaction(`Bônus: ${entity.name}`, eData.reward);
    }
    eventManager.clearEntityEvent(entity);
    gameState.eventsResolved++;
    recalculateEconomy();
    renderActiveTab();
    saveState();
    closeAllModals();
    notices.push({
      title: `A equipe resolveu: ${entity.name}`,
      subtitle: `${eData.title} concluído e operação normalizada.`,
      type: 'positive',
      dedupeKey: `fix_${entity.uid}`,
      cooldownMs: 8000,
    });
  });

  entityModal.classList.add('open');
  entityModal.setAttribute('aria-hidden', 'false');
}

function openBoatModal(boat) {
  closeAllModals();
  const tpl = boat.template;
  document.querySelector('#bmBadge').textContent = tpl.badge;
  document.querySelector('#bmTitle').textContent = tpl.title;
  const body = document.querySelector('#bmBody');
  body.innerHTML = `
    <div class="alert-box sev-info">
      <b>Embarcação Especial no Arquipélago</b>
      <p>${tpl.desc}</p>
    </div>
    <div class="modal-actions">
      <button class="btn-primary" id="bmAccept">${tpl.primaryLabel}</button>
      <button class="btn-secondary" id="bmDecline">${tpl.secondaryLabel}</button>
    </div>
  `;
  body.querySelector('#bmAccept').addEventListener('click', () => {
    if (tpl.costCheck && gameState.money < tpl.costCheck) {
      showToast(`Saldo insuficiente! Precisa de R$ ${tpl.costCheck.toLocaleString('pt-BR')}.`);
      return;
    }
    gameState.money += tpl.moneyDelta;
    logTransaction(`Barco Especial: ${tpl.title}`, tpl.moneyDelta);
    if (tpl.visitorsDelta > 0) {
      const unlockedArr = Array.from(gameState.unlockedRegions);
      const isl = ISLAND_BY_ID[unlockedArr[0]] || starterIsland;
      for (let i = 0; i < tpl.visitorsDelta; i++) {
        crowd.spawnVisitor(isl.center[0] + (Math.random() - 0.5) * 4, isl.center[1] + (Math.random() - 0.5) * 4);
      }
    }
    if (tpl.satDelta) gameState.tempSatBoost = Math.min(14, gameState.tempSatBoost + tpl.satDelta);
    gameState.boatEventsHandled++;
    eventManager.despawnSpecialBoat();
    recalculateEconomy();
    renderActiveTab();
    saveState();
    closeAllModals();
    showToast(`Evento marítimo concluído: ${tpl.title}!`);
  });
  body.querySelector('#bmDecline').addEventListener('click', () => {
    eventManager.despawnSpecialBoat();
    closeAllModals();
    showToast('Embarcação seguiu viagem pelo arquipélago.');
  });

  boatModal.classList.add('open');
  boatModal.setAttribute('aria-hidden', 'false');
}

function openCentralLinerModal() {
  closeAllModals();
  const st = centralLiner.getStatus();
  document.querySelector('#bmBadge').textContent = 'TRANSPORTE REGULAR • TERMINAL CENTRAL';
  document.querySelector('#bmTitle').textContent = CENTRAL_LINER_CONFIG.shipName;
  const body = document.querySelector('#bmBody');
  body.innerHTML = `
    <div class="alert-box sev-info">
      <b>${st.stateLabel}</b>
      <p>${st.lightsUnlocked
        ? 'Rota regular ativa entre o Píer Sul da Ilha Central e o Píer Norte da Ilha das Luzes. O navio embarca visitantes, navega pelo oceano, atraca no destino e retorna automaticamente.'
        : 'O navio está atracado no Píer da Ilha Central. Desbloqueie a Ilha das Luzes (9ª ilha) para iniciar as viagens regulares de passageiros!'}</p>
    </div>
    <div class="stat-grid-2">
      <div class="stat-tile"><small>PASSAGEIROS A BORDO</small><b>${st.passengersOnBoard} / ${st.capacity}</b></div>
      <div class="stat-tile"><small>PRÓXIMA ETAPA</small><b>${st.lightsUnlocked ? `~${st.timeRemaining}s` : 'Aguardando destino'}</b></div>
      <div class="stat-tile"><small>VIAGENS REALIZADAS</small><b>${st.totalTrips} travessias</b></div>
      <div class="stat-tile"><small>TARIFA / MANUTENÇÃO</small><b>+R$ ${CENTRAL_LINER_CONFIG.farePerPassenger}/pass. • -R$ ${CENTRAL_LINER_CONFIG.upkeepPerMin}/m</b></div>
    </div>
    <div class="modal-actions">
      <button class="btn-primary" id="linerFollowBtn">ACOMPANHAR NAVIO</button>
      <button class="btn-secondary" id="linerCloseBtn">Fechar</button>
    </div>
  `;
  body.querySelector('#linerFollowBtn').addEventListener('click', () => {
    camState.followMode = 'liner';
    closeAllModals();
  });
  body.querySelector('#linerCloseBtn').addEventListener('click', closeAllModals);

  boatModal.classList.add('open');
  boatModal.setAttribute('aria-hidden', 'false');
}

function openPortModal() {
  closeAllModals();
  const st = shipVoyage.getStatus();
  const curName = st.currentPort ? (ISLAND_BY_ID[st.currentPort]?.name || st.currentPort) : 'Nenhuma ilha elegível';
  const nextName = st.nextStop ? (ISLAND_BY_ID[st.nextStop]?.name || st.nextStop) : 'Aguardando 2ª ilha elegível';
  const routeNames = st.eligibleStops.map((id) => ISLAND_BY_ID[id]?.name || id).join(' → ');

  document.querySelector('#bmBadge').textContent = 'TRANSPORTE AUTOMÁTICO DO ARQUIPÉLAGO';
  document.querySelector('#bmTitle').textContent = st.shipName;
  const body = document.querySelector('#bmBody');
  body.innerHTML = `
    <div class="alert-box sev-info">
      <b>${st.stateLabel}</b>
      <p>${st.eligibleStops.length >= 2
        ? `Rota automática ativa (${st.eligibleStops.length} ilhas — exceto Ilhota Jardim): <strong>${routeNames}</strong>.`
        : 'O Estrela dos Sonhos opera automaticamente entre todas as ilhas desbloqueadas (exceto a Ilhota Jardim). Desbloqueie pelo menos 2 ilhas elegíveis para iniciar o circuito contínuo.'}</p>
    </div>
    <div class="stat-grid-2">
      <div class="stat-tile"><small>PARADA ATUAL / PRÓXIMA</small><b>${curName} → ${nextName}</b></div>
      <div class="stat-tile"><small>PASSAGEIROS A BORDO</small><b>${st.passengersOnBoard} / ${st.capacity}</b></div>
      <div class="stat-tile"><small>PRÓXIMA ETAPA</small><b>${st.eligibleStops.length >= 2 ? `~${st.etaSec}s` : 'Em espera'}</b></div>
      <div class="stat-tile"><small>VIAGENS / TOTAL PASS.</small><b>${gameState.shipVoyages} • ${gameState.passengersTransported} pass.</b></div>
    </div>
    <div class="modal-actions">
      ${st.eligibleStops.length >= 1 ? '<button class="btn-primary" id="portFollowBtn">ACOMPANHAR NAVIO</button>' : ''}
      <button class="btn-secondary" id="portCloseBtn">Fechar</button>
    </div>
  `;

  body.querySelector('#portFollowBtn')?.addEventListener('click', () => {
    camState.followMode = 'ship';
    closeAllModals();
  });
  body.querySelector('#portCloseBtn')?.addEventListener('click', closeAllModals);

  boatModal.classList.add('open');
  boatModal.setAttribute('aria-hidden', 'false');
}

function openIslandModal(isl) {
  closeAllModals();
  const entitiesInIsland = manageableEntities.filter((e) => e.regionId === isl.id);
  const potentialRev = entitiesInIsland.reduce((s, e) => s + e.baseIncome, 0);
  document.querySelector('#imSubtitle').textContent = isl.subtitle.toUpperCase();
  document.querySelector('#imTitle').textContent = isl.name;
  const body = document.querySelector('#imBody');
  body.innerHTML = `
    <div class="alert-box sev-warning">
      <b>Região Bloqueada • ${isl.areaLabel}</b>
      <p>${isl.desc}</p>
    </div>
    <div class="stat-grid-2">
      <div class="stat-tile"><small>ATRAÇÕES & SERVIÇOS</small><b>${entitiesInIsland.length} unidades</b></div>
      <div class="stat-tile"><small>POTENCIAL DE RECEITA</small><b class="pos">+R$ ${potentialRev.toLocaleString('pt-BR')}/min</b></div>
    </div>
    <div class="modal-actions">
      <button class="btn-primary" id="imUnlockBtn">DESBLOQUEAR POR R$ ${isl.unlockCost.toLocaleString('pt-BR')}</button>
      <button class="btn-secondary" id="imCancelBtn">Fechar</button>
    </div>
  `;
  body.querySelector('#imUnlockBtn').addEventListener('click', () => {
    if (unlockIsland(isl.id)) closeAllModals();
  });
  body.querySelector('#imCancelBtn').addEventListener('click', closeAllModals);

  islandModal.classList.add('open');
  islandModal.setAttribute('aria-hidden', 'false');
}

document.querySelector('#closeEntityModal').addEventListener('click', closeAllModals);
document.querySelector('#closeBoatModal').addEventListener('click', closeAllModals);
document.querySelector('#closeIslandModal').addEventListener('click', closeAllModals);

// 12. TOP REGION BAR & ADMINISTRATIVE BOTTOM PANEL TABS
const regionBarEl = document.querySelector('#regionBar');
function renderRegionBar() {
  regionBarEl.innerHTML = '';
  const allButtons = [OVERVIEW_CAMERA, ...ISLANDS];
  allButtons.forEach((reg) => {
    const isOv = reg.id === 'overview';
    const unlocked = isOv || isRegionUnlocked(reg.id);
    const btn = document.createElement('button');
    btn.className = `region-chip${reg.id === starterIsland.id ? ' active' : ''}${unlocked ? '' : ' locked'}`;
    btn.dataset.region = reg.id;
    const dotCol = isOv ? '#82f0e8' : unlocked ? '#6be4b0' : '#ffbd45';
    btn.innerHTML = `<i class="chip-dot" style="background:${dotCol}"></i>${reg.name}${unlocked ? '' : ` • R$ ${(reg.unlockCost / 1000).toFixed(1)}k`}`;
    btn.addEventListener('click', () => {
      focusRegion(reg.id);
      if (!unlocked) openIslandModal(reg);
    });
    regionBarEl.appendChild(btn);
  });
}

const adminPanel = document.querySelector('#adminPanel');
const panelKickerEl = document.querySelector('#panelKicker');
const panelTitleEl = document.querySelector('#panelTitle');
const panelSubtitleEl = document.querySelector('#panelSubtitle');
let activeTab = 'overview';

const TAB_META = {
  overview: { kicker: 'PAINEL CENTRAL', title: 'Visão Geral', subtitle: 'Resumo operacional, alertas ativos e expansão do arquipélago' },
  attractions: { kicker: 'OPERAÇÃO', title: 'Atrações & Serviços', subtitle: 'Estado, visitantes, receitas e despesas das ilhas desbloqueadas' },
  staff: { kicker: 'RECURSOS HUMANOS', title: 'Equipe do Parque', subtitle: 'Contrate e gerencie funcionários com impacto real na operação' },
  finances: { kicker: 'TESOURARIA', title: 'Finanças & Gestão', subtitle: 'Receitas por ilha, despesas, histórico financeiro e expansão' },
  missions: { kicker: 'OBJETIVOS', title: 'Missões Administrativas', subtitle: 'Metas de gestão e recompensas para acelerar o crescimento' },
};

function getMissionMetric(metric) {
  if (metric === 'staffCount') return gameState.employees.length;
  if (metric === 'eventsResolved') return gameState.eventsResolved;
  if (metric === 'unlockedCount') return gameState.unlockedRegions.size;
  if (metric === 'boatEventsHandled') return gameState.boatEventsHandled;
  if (metric === 'netProfit') return Math.round(gameState.netPerMin);
  if (metric === 'satisfaction') return gameState.satisfaction;
  if (metric === 'thievesCaught') return gameState.thievesCaught;
  if (metric === 'shipVoyages') return gameState.shipVoyages;
  if (metric === 'reputation') return gameState.reputationAvg;
  return 0;
}

function renderActiveTab() {
  if (activeTab === 'overview') renderOverviewTab();
  else if (activeTab === 'attractions') renderAttractionsTab();
  else if (activeTab === 'staff') renderStaffTab();
  else if (activeTab === 'finances') renderFinancesTab();
  else if (activeTab === 'missions') renderMissionsTab();
}

function renderOverviewTab() {
  const el = document.querySelector('#overviewTab');
  const activeAlerts = manageableEntities.filter((e) => isRegionUnlocked(e.regionId) && e.activeEvent);
  const boat = eventManager.getActiveBoat();
  const nextLocked = ISLANDS.find((i) => !isRegionUnlocked(i.id));

  const tier = gameState.progressionTier || getProgressionTier(gameState.unlockedRegions.size);
  const satOk = gameState.satisfaction >= tier.satisfactionTarget;
  const reviews = generateContextualReviews({
    satisfaction: gameState.satisfaction,
    securityScore: gameState.securityScore,
    waitingGuests: crowd.getWaitingCount(),
    brokenCount: manageableEntities.filter((e) => isRegionUnlocked(e.regionId) && e.status === 'broken').length,
    dirtyCount: manageableEntities.filter((e) => isRegionUnlocked(e.regionId) && e.activeEvent?.type === 'dirty').length,
    nightFactor: dayNight.getNightFactor(),
    avgNeeds: crowd.getAverageNeeds(),
    shipVoyages: gameState.shipVoyages,
    unlockedCount: gameState.unlockedRegions.size,
  });

  el.innerHTML = `
    <div class="stat-grid-2">
      <div class="stat-tile"><small>CAIXA DISPONÍVEL</small><b>R$ ${Math.floor(gameState.money).toLocaleString('pt-BR')}</b></div>
      <div class="stat-tile"><small>LUCRO LÍQUIDO</small><b class="${gameState.netPerMin >= 0 ? 'pos' : 'neg'}">R$ ${Math.round(gameState.netPerMin).toLocaleString('pt-BR')}/min</b></div>
      <div class="stat-tile"><small>SATISFAÇÃO (META ${tier.satisfactionTarget}%)</small><b class="${satOk ? 'pos' : 'neg'}">${gameState.satisfaction}% • ${crowd.getVisitorCount()} visit.</b></div>
      <div class="stat-tile"><small>REPUTAÇÃO • SEGURANÇA</small><b>${gameState.reputationAvg}% • Seg. ${gameState.securityScore}%</b></div>
    </div>

    <div class="modal-actions" style="margin:8px 0 4px;">
      <button class="btn-secondary" id="ovPortBtn" style="flex:1">🚢 Estrela dos Sonhos</button>
      ${isRegionUnlocked('main') ? '<button class="btn-secondary" id="ovLinerBtn" style="flex:1">⛴️ Navio Central</button>' : ''}
      <button class="btn-secondary" id="ovFollowVisitorBtn" style="flex:1">${camState.followMode === 'visitor' ? '📷 Voltar Câmera' : '📷 Visitante'}</button>
    </div>

    <span class="section-label">AVALIAÇÕES DOS VISITANTES</span>
    <div class="list-stack" style="margin-bottom:8px;">
      ${reviews.map((r) => `<div class="row-card"><div class="row-main"><small class="${r.tone === 'neg' ? 'neg' : r.tone === 'pos' ? 'pos' : ''}">${r.text}</small></div></div>`).join('')}
    </div>

    <span class="section-label">EVENTOS QUE PRECISAM DE ATENÇÃO (${activeAlerts.length + (boat ? 1 : 0)})</span>
    <div class="list-stack" id="ovAlerts">
      ${!activeAlerts.length && !boat ? '<div class="row-card"><div class="row-main"><b>Tudo funcionando perfeitamente!</b><small>Nenhum evento pendente nas ilhas desbloqueadas.</small></div><span class="pill-status ok">OK</span></div>' : ''}
    </div>

    <span class="section-label">PRÓXIMA EXPANSÃO DO ARQUIPÉLAGO (${gameState.unlockedRegions.size} / ${ISLANDS.length} ILHAS)</span>
    <div class="list-stack" id="ovNextIsland">
      ${nextLocked ? `
        <div class="row-card">
          <div class="row-main">
            <b>${nextLocked.order}ª Ilha: ${nextLocked.name}</b>
            <small>${nextLocked.desc}</small>
          </div>
          <div class="row-right">
            <button class="mini-btn unlock" id="ovUnlockNext">R$ ${nextLocked.unlockCost.toLocaleString('pt-BR')}</button>
          </div>
        </div>
      ` : '<div class="row-card"><div class="row-main"><b>Arquipélago 100% Desbloqueado!</b><small>Você administra todas as 6 ilhas de Ilha dos Sonhos.</small></div><span class="pill-status ok">COMPLETO</span></div>'}
      ${!gameState.tutorial.completed && gameState.tutorial.skipped ? `
        <div class="row-card">
          <div class="row-main">
            <b>Guia Inicial Pendente</b>
            <small>Conclua o tutorial para aprender os sistemas${gameState.tutorial.rewardClaimed ? '.' : ' e receber R$ 6.000.'}</small>
          </div>
          <div class="row-right">
            <button class="mini-btn hire" id="ovResumeTutorial">RETOMAR</button>
          </div>
        </div>
      ` : ''}
    </div>
  `;

  const alertsWrap = el.querySelector('#ovAlerts');
  if (boat) {
    const bCard = document.createElement('button');
    bCard.className = 'row-card clickable warning';
    bCard.innerHTML = `<div class="row-main"><b>Barco Especial: ${boat.template.title}</b><small>Navegando pelo arquipélago agora — clique para responder.</small></div><span class="pill-status maint">BARCO</span>`;
    bCard.addEventListener('click', () => openBoatModal(boat));
    alertsWrap.appendChild(bCard);
  }
  for (const ent of activeAlerts) {
    const c = document.createElement('button');
    c.className = `row-card clickable ${ent.activeEvent.severity === 'urgent' ? 'urgent' : 'warning'}`;
    c.innerHTML = `<div class="row-main"><b>${ent.name} — ${ent.activeEvent.title}</b><small>${ISLAND_BY_ID[ent.regionId]?.name}</small></div><span class="pill-status ${ent.status === 'broken' ? 'broken' : 'maint'}">VER</span>`;
    c.addEventListener('click', () => {
      camState.desiredTarget.set(ent.x, ent.y, ent.z);
      camState.desiredDistance = 26;
      openEntityModal(ent);
    });
    alertsWrap.appendChild(c);
  }
  el.querySelector('#ovPortBtn')?.addEventListener('click', () => openPortModal());
  el.querySelector('#ovLinerBtn')?.addEventListener('click', () => openCentralLinerModal());
  el.querySelector('#ovFollowVisitorBtn')?.addEventListener('click', () => {
    camState.followMode = camState.followMode === 'visitor' ? null : 'visitor';
    renderOverviewTab();
  });
  el.querySelector('#ovUnlockNext')?.addEventListener('click', () => {
    if (nextLocked) unlockIsland(nextLocked.id);
  });
  el.querySelector('#ovResumeTutorial')?.addEventListener('click', () => {
    setPanelOpen(false);
    tutorial.resume();
  });
}

function renderAttractionsTab() {
  const el = document.querySelector('#attractionsTab');
  const list = manageableEntities.filter((e) => isRegionUnlocked(e.regionId));
  el.innerHTML = '<div class="list-stack" id="attrList"></div>';
  const wrap = el.querySelector('#attrList');

  for (const e of list) {
    const net = e.currentIncome - e.currentExpenses;
    const islName = ISLAND_BY_ID[e.regionId]?.name || e.regionId;
    const stText = e.status === 'broken' ? 'Quebrada' : e.status === 'maintenance' ? 'Manutenção' : 'Funcionando';
    const stCls = e.status === 'broken' ? 'broken' : e.status === 'maintenance' ? 'maint' : 'ok';

    const card = document.createElement('button');
    card.className = `row-card clickable${e.activeEvent?.severity === 'urgent' ? ' urgent' : e.activeEvent?.severity === 'warning' ? ' warning' : ''}`;
    card.innerHTML = `
      <div class="row-main">
        <b>${e.name}</b>
        <small>${islName} • ${e.currentVisitors} visitantes • Sat. ${e.satisfactionScore}%</small>
        <small>Receita: <span class="pos">+R$ ${e.currentIncome}</span> • Despesas: <span class="neg">-R$ ${e.currentExpenses}</span></small>
      </div>
      <div class="row-right">
        <span class="pill-status ${stCls}">${stText}</span>
        <strong class="${net >= 0 ? 'pos' : 'neg'}">${net >= 0 ? '+' : ''}R$ ${net}/min</strong>
      </div>
    `;
    card.addEventListener('click', () => {
      camState.desiredTarget.set(e.x, e.y, e.z);
      camState.desiredDistance = 25;
      openEntityModal(e);
    });
    wrap.appendChild(card);
  }
}

function renderStaffTab() {
  const el = document.querySelector('#staffTab');
  const counts = getStaffCounts();
  el.innerHTML = `
    <span class="section-label">CONTRATAR FUNCIONÁRIOS (5 FUNÇÕES)</span>
    <div class="list-stack" id="hireList"></div>
    <span class="section-label">EQUIPE ATIVA (${gameState.employees.length} • SALÁRIOS: -R$ ${gameState.staffSalariesPerMin.toLocaleString('pt-BR')}/MIN)</span>
    <div class="list-stack" id="rosterList"></div>
  `;

  const hireWrap = el.querySelector('#hireList');
  for (const role of STAFF_ROLES) {
    const row = document.createElement('div');
    row.className = 'row-card';
    row.innerHTML = `
      <span class="staff-avatar" style="background:${role.uniform}">
        <svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5"/><path d="M5 20v-1.5a7 7 0 0 1 14 0V20z"/></svg>
      </span>
      <div class="row-main">
        <b>${role.name} (${counts[role.id] || 0})</b>
        <small>${role.effect}</small>
        <small>Salário: -R$ ${role.salary}/min</small>
      </div>
      <div class="row-right">
        <button class="mini-btn hire">CONTRATAR<br/>R$ ${role.hireCost}</button>
      </div>
    `;
    row.querySelector('button').addEventListener('click', () => {
      if (gameState.money < role.hireCost) {
        showToast('Saldo insuficiente para contratar!');
        return;
      }
      gameState.money -= role.hireCost;
      const unlockedArr = Array.from(gameState.unlockedRegions);
      const assignedId = unlockedArr[gameState.employees.length % unlockedArr.length] || starterIsland.id;
      const isl = ISLAND_BY_ID[assignedId] || starterIsland;
      const uid = `emp_${Date.now()}_${Math.floor(Math.random() * 999)}`;
      const agent = crowd.spawnStaff(role, isl.center[0], isl.center[1], uid);
      gameState.employees.push({ uid, roleId: role.id, islandId: isl.id, productivity: 92, agent });
      if (role.id === 'guest_service') {
        for (let k = 0; k < 4; k++) crowd.spawnVisitor(isl.center[0], isl.center[1]);
      }
      logTransaction(`Contratação: ${role.name}`, -role.hireCost);
      recalculateEconomy();
      renderStaffTab();
      saveState();
      showToast(`${role.name} contratado para ${isl.name}!`);
    });
    hireWrap.appendChild(row);
  }

  const rosterWrap = el.querySelector('#rosterList');
  if (!gameState.employees.length) {
    rosterWrap.innerHTML = '<div class="row-card"><div class="row-main"><b>Nenhum funcionário contratado</b><small>Contrate equipe acima para reduzir quebras, filas e sujeira.</small></div></div>';
    return;
  }
  for (const emp of gameState.employees) {
    const role = STAFF_ROLE_BY_ID[emp.roleId];
    const isl = ISLAND_BY_ID[emp.islandId];
    const row = document.createElement('div');
    row.className = 'row-card';
    row.innerHTML = `
      <div class="row-main">
        <b>${role?.name || emp.roleId}</b>
        <small>Local: ${isl?.name || emp.islandId} • Estado: Ativo • Produtividade: ${emp.productivity}%</small>
      </div>
      <div class="row-right">
        <strong class="neg">-R$ ${role?.salary || 0}/min</strong>
        <button class="mini-btn fire">DEMITIR</button>
      </div>
    `;
    row.querySelector('button').addEventListener('click', () => {
      crowd.retireAgent(emp.agent);
      gameState.employees = gameState.employees.filter((x) => x.uid !== emp.uid);
      logTransaction(`Demissão: ${role?.shortName || emp.roleId}`, 0);
      recalculateEconomy();
      renderStaffTab();
      saveState();
      showToast(`${role?.name || 'Funcionário'} demitido.`);
    });
    rosterWrap.appendChild(row);
  }
}

function renderFinancesTab() {
  const el = document.querySelector('#financesTab');
  el.innerHTML = `
    <div class="stat-grid-2">
      <div class="stat-tile"><small>SALDO ATUAL</small><b>R$ ${Math.floor(gameState.money).toLocaleString('pt-BR')}</b></div>
      <div class="stat-tile"><small>LUCRO LÍQUIDO</small><b class="${gameState.netPerMin >= 0 ? 'pos' : 'neg'}">R$ ${Math.round(gameState.netPerMin).toLocaleString('pt-BR')}/min</b></div>
      <div class="stat-tile"><small>RECEITA TOTAL</small><b class="pos">+R$ ${Math.round(gameState.grossPerMin).toLocaleString('pt-BR')}/min</b></div>
      <div class="stat-tile"><small>DESPESAS (MANUT. + SALÁRIOS)</small><b class="neg">-R$ ${Math.round(gameState.expensesPerMin).toLocaleString('pt-BR')}/min</b></div>
    </div>

    <span class="section-label">DESEMPENHO & EXPANSÃO POR ILHA (ORDEM DE PROGRESSÃO)</span>
    <div class="list-stack" id="finIslands"></div>

    <span class="section-label">HISTÓRICO DE MOVIMENTAÇÕES FINANCEIRAS</span>
    <div class="ledger-list" id="finLedger"></div>

    <div class="modal-actions" style="margin-top:12px;">
      <button class="btn-secondary" id="saveBtn" style="flex:1">SALVAR</button>
      <button class="btn-secondary" id="menuReturnBtn" style="flex:1">MENU PRINCIPAL</button>
    </div>
  `;

  const islWrap = el.querySelector('#finIslands');
  const visitorsByRegion = crowd.getVisitorCountByRegion();
  for (const isl of ISLANDS) {
    const unlocked = isRegionUnlocked(isl.id);
    const fin = gameState.islandFinance[isl.id] || { revenue: 0, expenses: 0 };
    const net = fin.revenue - fin.expenses;
    const rep = gameState.islandReputation?.[isl.id];
    const vis = visitorsByRegion[isl.id] || 0;
    const row = document.createElement('div');
    row.className = 'row-card';
    row.innerHTML = `
      <div class="row-main">
        <b>${isl.order}. ${isl.name}</b>
        <small>${unlocked ? `Visit: ${vis} • Rep: ${rep?.score || 80}% • +R$ ${fin.revenue} / -R$ ${fin.expenses}` : `${isl.areaLabel} • ${isl.subtitle}`}</small>
      </div>
      <div class="row-right" style="flex-direction:row;align-items:center;gap:6px;">
        <button class="mini-btn" data-go="${isl.id}">IR</button>
        ${unlocked
          ? `<strong class="${net >= 0 ? 'pos' : 'neg'}">${net >= 0 ? '+' : ''}R$ ${net}/m</strong>`
          : `<button class="mini-btn unlock" data-buy="${isl.id}">R$ ${isl.unlockCost.toLocaleString('pt-BR')}</button>`
        }
      </div>
    `;
    row.querySelector('[data-go]').addEventListener('click', () => focusRegion(isl.id));
    row.querySelector('[data-buy]')?.addEventListener('click', () => unlockIsland(isl.id));
    islWrap.appendChild(row);
  }

  const ledgerWrap = el.querySelector('#finLedger');
  if (!gameState.ledger.length) {
    ledgerWrap.innerHTML = '<div class="ledger-row"><span>Nenhuma movimentação registrada ainda.</span></div>';
  } else {
    for (const item of gameState.ledger.slice(0, 14)) {
      const row = document.createElement('div');
      row.className = 'ledger-row';
      row.innerHTML = `<span><b>${item.time}</b> • ${item.label}</span><strong class="${item.amount >= 0 ? 'pos' : 'neg'}">${item.amount >= 0 ? '+' : ''}R$ ${item.amount.toLocaleString('pt-BR')}</strong>`;
      ledgerWrap.appendChild(row);
    }
  }

  el.querySelector('#saveBtn').addEventListener('click', () => { saveState(); audio.playConfirm(); showToast('Progresso salvo com sucesso!'); });
  el.querySelector('#menuReturnBtn').addEventListener('click', () => returnToMainMenu());
}

function renderMissionsTab() {
  const el = document.querySelector('#missionsTab');
  el.innerHTML = '<div class="list-stack" id="missList"></div>';
  const wrap = el.querySelector('#missList');

  for (const m of gameState.missions) {
    const val = getMissionMetric(m.metric);
    const pct = Math.min(100, Math.round((val / m.target) * 100));
    const ready = val >= m.target && !m.claimed;
    const card = document.createElement('div');
    card.className = `mission-item${m.claimed ? ' done' : ''}`;
    card.innerHTML = `
      <div class="mission-top">
        <b>${m.title}</b>
        <span class="mission-reward">+R$ ${m.reward.toLocaleString('pt-BR')}</span>
      </div>
      <p>${m.desc}</p>
      <div class="mission-bar"><i style="width:${pct}%"></i></div>
      <div class="mission-foot">
        <span>${Math.min(val, m.target).toLocaleString('pt-BR')} / ${m.target.toLocaleString('pt-BR')}</span>
        ${m.claimed ? '<span class="pos">CONCLUÍDA</span>' : ready ? '<button class="mini-btn unlock">RESGATAR</button>' : `<span>${pct}%</span>`}
      </div>
    `;
    card.querySelector('button')?.addEventListener('click', () => {
      m.claimed = true;
      gameState.money += m.reward;
      logTransaction(`Missão: ${m.title}`, m.reward);
      recalculateEconomy();
      renderMissionsTab();
      saveState();
      showToast(`Recompensa coletada: +R$ ${m.reward.toLocaleString('pt-BR')}!`);
    });
    wrap.appendChild(card);
  }
}

function setPanelOpen(open) {
  adminPanel.classList.toggle('open', open);
  adminPanel.setAttribute('aria-hidden', String(!open));
}

function switchTab(tab, toggle = true) {
  const wasOpen = adminPanel.classList.contains('open');
  const same = activeTab === tab;
  activeTab = tab;

  document.querySelectorAll('.nav-item').forEach((btn) => {
    const active = btn.dataset.tab === tab;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  const meta = TAB_META[tab];
  if (meta) {
    panelKickerEl.textContent = meta.kicker;
    panelTitleEl.textContent = meta.title;
    panelSubtitleEl.textContent = meta.subtitle;
  }

  for (const id of ['overview', 'attractions', 'staff', 'finances', 'missions']) {
    document.querySelector(`#${id}Tab`).hidden = id !== tab;
  }

  recalculateEconomy();
  renderActiveTab();
  setPanelOpen(toggle && same ? !wasOpen : true);
}

document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});
document.querySelector('#closePanel').addEventListener('click', () => setPanelOpen(false));

// Clock Speed Toggle
document.querySelector('#clockPill').addEventListener('click', () => {
  const sp = dayNight.cycleSpeed();
  document.querySelector('#clockSpeed').textContent = sp === 0 ? 'PAUSA' : `${sp}x`;
  showToast(sp === 0 ? 'Tempo pausado' : `Velocidade do tempo: ${sp}x`);
});

// 13. CAMERA CONTROLS (MOUSE + MULTI-TOUCH PINCH/ROTATE) & 3D OBJECT CLICK SELECTION
let dragMode = null;
let lastX = 0;
let lastY = 0;
let movedDist = 0;
const activePointers = new Map();
let pinchLastDist = 0;
let pinchLastAngle = 0;
const raycaster = new THREE.Raycaster();
const ndcPointer = new THREE.Vector2();

canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  if (!introMenu.isPlaying()) return;
  activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (activePointers.size === 2) {
    const pts = Array.from(activePointers.values());
    pinchLastDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    pinchLastAngle = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
    dragMode = 'pinch';
    movedDist = 20; // Cancel single-tap click when pinching
    return;
  }
  dragMode = e.button === 2 || e.shiftKey ? 'orbit' : 'pan';
  lastX = e.clientX;
  lastY = e.clientY;
  movedDist = 0;
});

canvas.addEventListener('pointermove', (e) => {
  if (!introMenu.isPlaying() || !dragMode) return;
  if (activePointers.has(e.pointerId)) {
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }

  // 2-finger pinch-to-zoom & smooth twist-to-rotate for Android/touch screens!
  if (dragMode === 'pinch' && activePointers.size >= 2) {
    const pts = Array.from(activePointers.values());
    const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    const angle = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
    const distDelta = THREE.MathUtils.clamp(pinchLastDist - dist, -60, 60);
    const angleDelta = Math.atan2(Math.sin(angle - pinchLastAngle), Math.cos(angle - pinchLastAngle));
    pinchLastDist = dist;
    pinchLastAngle = angle;

    const zSpd = currentSettings.zoomSpeed || 1.0;
    const sens = currentSettings.cameraSensitivity || 1.0;
    camState.desiredDistance = THREE.MathUtils.clamp(camState.desiredDistance + distDelta * 0.22 * zSpd, 18, 220);
    camState.desiredAngle -= THREE.MathUtils.clamp(angleDelta, -0.15, 0.15) * 0.85 * sens;
    return;
  }

  // Clamp raw mouse/touch deltas so fast flicks or lag spikes NEVER cause runaway camera jumps!
  const dx = THREE.MathUtils.clamp(e.clientX - lastX, -42, 42);
  const dy = THREE.MathUtils.clamp(e.clientY - lastY, -42, 42);
  movedDist += Math.abs(dx) + Math.abs(dy);
  lastX = e.clientX;
  lastY = e.clientY;

  const sens = currentSettings.cameraSensitivity || 1.0;
  const panMult = currentSettings.panSpeed || 1.0;

  if (dragMode === 'orbit') {
    camState.desiredAngle -= dx * 0.0042 * sens;
    const vSign = currentSettings.invertVertical ? -1 : 1;
    camState.desiredPitch = THREE.MathUtils.clamp(camState.desiredPitch + dy * 0.0022 * sens * vSign, 0.5, 1.02);
  } else {
    const panScale = camState.distance * 0.00125 * panMult;
    const forwardX = -Math.cos(camState.angle);
    const forwardZ = -Math.sin(camState.angle);
    const rightX = -forwardZ;
    const rightZ = forwardX;
    camState.followMode = null;
    camState.desiredTarget.x = THREE.MathUtils.clamp(camState.desiredTarget.x - (rightX * dx - forwardX * dy) * panScale, -136, 136);
    camState.desiredTarget.z = THREE.MathUtils.clamp(camState.desiredTarget.z - (rightZ * dx - forwardZ * dy) * panScale, -122, 122);
  }
});

canvas.addEventListener('pointerup', (e) => {
  activePointers.delete(e.pointerId);
  if (activePointers.size === 1) {
    const rem = Array.from(activePointers.values())[0];
    lastX = rem.x;
    lastY = rem.y;
    dragMode = 'pan';
    return;
  }
  const wasClick = movedDist < 7 && dragMode !== 'pinch';
  dragMode = null;
  if (!wasClick) return;

  // Raycast 3D attractions, special boat, or locked islands!
  const rect = canvas.getBoundingClientRect();
  ndcPointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  ndcPointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(ndcPointer, camera);

  // 0. Thief NPC direct 3D click check
  const activeThief = thiefSystem.getActiveThief();
  if (activeThief && activeThief.state !== 'captured' && raycaster.intersectObject(activeThief.rig.root, true).length > 0) {
    thiefSystem.captureActiveThief();
    return;
  }

  // 0.5 Grand Tourist Ship direct 3D click check
  const shipRoot = shipVoyage.getShipRoot();
  if (shipRoot && shipRoot.visible && raycaster.intersectObject(shipRoot, true).length > 0) {
    openPortModal();
    return;
  }

  // 0.6 Central Passenger Liner direct 3D click check
  const linerRoot = centralLiner.getShipRoot();
  if (linerRoot && linerRoot.visible && raycaster.intersectObject(linerRoot, true).length > 0) {
    openCentralLinerModal();
    return;
  }

  // 1. Special boat check
  const activeBoat = eventManager.getActiveBoat();
  if (activeBoat && raycaster.intersectObject(activeBoat.mesh, true).length > 0) {
    openBoatModal(activeBoat);
    return;
  }

  // 2. Manageable attractions/shops check
  const interactMeshes = manageableEntities.map((ent) => ent.modelRoot);
  const entHits = raycaster.intersectObjects(interactMeshes, true);
  if (entHits.length > 0) {
    const uid = entHits[0].object.userData.entityUid;
    const found = manageableEntities.find((ent) => ent.uid === uid);
    if (found) {
      if (isRegionUnlocked(found.regionId)) {
        openEntityModal(found);
      } else {
        const isl = ISLAND_BY_ID[found.regionId];
        if (isl) openIslandModal(isl);
      }
      return;
    }
  }

  // 3. Clicking a locked island's terrain opens its unlock modal
  const terrHits = raycaster.intersectObject(world.terrainMesh, false);
  if (terrHits.length > 0) {
    const pt = terrHits[0].point;
    const info = sampleTerrain(pt.x, pt.z);
    if (info.height > 0.3 && !isRegionUnlocked(info.regionId)) {
      const isl = ISLAND_BY_ID[info.regionId];
      if (isl) {
        focusRegion(isl.id);
        openIslandModal(isl);
      }
    }
  }
});
canvas.addEventListener('pointercancel', (e) => {
  activePointers.delete(e.pointerId);
  if (activePointers.size === 0) dragMode = null;
});

// Safe WebGL context loss/restore handling (critical for Android GPU reclamation)
let appPausedInBackground = false;
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  appPausedInBackground = true;
  saveState();
});
canvas.addEventListener('webglcontextrestored', () => {
  appPausedInBackground = false;
  lastTime = 0;
  applyGraphicsSettings(currentSettings);
});

// Safe background/foreground lifecycle (auto-save + pause/resume audio on Android & Web tab switch)
bindAppLifecycle({
  onPause: () => {
    appPausedInBackground = true;
    saveState();
    audio.suspendForBackground();
  },
  onResume: () => {
    appPausedInBackground = false;
    lastTime = 0;
    audio.resumeFromBackground();
  },
});

canvas.addEventListener('wheel', (e) => {
  if (!introMenu.isPlaying()) return;
  e.preventDefault();
  const zSpd = currentSettings.zoomSpeed || 1.0;
  const clampedDelta = THREE.MathUtils.clamp(e.deltaY, -120, 120);
  camState.desiredDistance = THREE.MathUtils.clamp(camState.desiredDistance + clampedDelta * 0.032 * zSpd, 18, 220);
}, { passive: false });

document.querySelector('#zoomIn').addEventListener('click', () => { camState.desiredDistance = Math.max(18, camState.desiredDistance - 10); });
document.querySelector('#zoomOut').addEventListener('click', () => { camState.desiredDistance = Math.min(220, camState.desiredDistance + 10); });
document.querySelector('#rotateCamLeft').addEventListener('click', () => { camState.desiredAngle += Math.PI / 4; });
document.querySelector('#rotateCamRight').addEventListener('click', () => { camState.desiredAngle -= Math.PI / 4; });
document.querySelector('#homeView').addEventListener('click', () => focusRegion('overview'));

addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const anyModalOpen = [entityModal, boatModal, islandModal].some((m) => m.classList.contains('open'))
      || storeModal.isOpen()
      || document.querySelector('#adOfferModal')?.classList.contains('open');
    if (anyModalOpen) {
      closeAllModals();
    } else if (introMenu.isPlaying()) {
      if (inGameMenu.isOpen()) inGameMenu.close();
      else inGameMenu.open();
    }
  }
});

let cachedViewportW = innerWidth;
let cachedViewportH = innerHeight;

addEventListener('resize', () => {
  cachedViewportW = innerWidth;
  cachedViewportH = innerHeight;
  applyGraphicsSettings(currentSettings, { preserveAdaptive: true });
  camera.aspect = cachedViewportW / cachedViewportH;
  camera.updateProjectionMatrix();
});

// 14. MAIN SIMULATION & RENDER LOOP (zero per-frame DOM queries/reflows, dirty-checked HUD & adaptive DPR)
const ALL_ISLAND_IDS_SET = new Set(ISLANDS.map((i) => i.id));
const clockTimeEl = document.querySelector('#clockTime');
const clockPeriodEl = document.querySelector('#clockPeriod');
let lastClockTimeStr = '';
let lastClockPeriodStr = '';
let lastBridgeNight = -1;
let lockPinTimer = 0;

let lastTime = 0;
let econTimer = 0;
let visualSyncTimer = 0;
let ledgerTickTimer = 0;
let lastObservedDay = dayNight.getDayCount();
let lastSyncedNight = -1;
const lastSyncedRegionWeight = Object.fromEntries(ISLANDS.map((i) => [i.id, -1]));

// Non-intrusive adaptive resolution guard (only adjusts internal DPR on sustained low FPS, never overwrites user preset!)
let emaFrameMs = 16.6;
let lowFpsAccum = 0;
let highFpsAccum = 0;

function animate(now) {
  requestAnimationFrame(animate);
  if (appPausedInBackground) return;
  const time = now * 0.001;
  const rawDtMs = lastTime ? Math.min(now - lastTime, 80) : 16.6;
  const dt = Math.min(rawDtMs * 0.001, 0.05);
  lastTime = now;

  // ---- INTRO & MAIN MENU SHOWCASE MODE (lightweight, zero admin/NPC overhead!) ----
  if (!introMenu.isPlaying()) {
    introMenu.updateCamera(dt);
    camera.updateMatrixWorld();
    dayNight.setHour(17.55);
    dayNight.update(0, ALL_ISLAND_IDS_SET, camera.position, currentSettings.quality);
    world.update(time, dt);
    animManager.update(time, () => true, camera.position.x, camera.position.z);
    if (vegetationSystem) vegetationSystem.update(time, 55);
    renderer.render(scene, camera);
    return;
  }

  // ---- ADAPTIVE DYNAMIC RESOLUTION GUARD (smooth, preserves chosen quality tier) ----
  emaFrameMs = emaFrameMs * 0.92 + rawDtMs * 0.08;
  if (emaFrameMs > 36) {
    lowFpsAccum += dt;
    highFpsAccum = 0;
    if (lowFpsAccum >= 2.5 && adaptiveDprFactor > 0.78) {
      adaptiveDprFactor = Math.max(0.78, Number((adaptiveDprFactor - 0.11).toFixed(2)));
      lowFpsAccum = 0;
      applyGraphicsSettings(currentSettings, { preserveAdaptive: true });
    }
  } else if (emaFrameMs < 22 && adaptiveDprFactor < 1.0) {
    highFpsAccum += dt;
    lowFpsAccum = 0;
    if (highFpsAccum >= 4.0) {
      adaptiveDprFactor = Math.min(1.0, Number((adaptiveDprFactor + 0.11).toFixed(2)));
      highFpsAccum = 0;
      applyGraphicsSettings(currentSettings, { preserveAdaptive: true });
    }
  } else {
    lowFpsAccum = Math.max(0, lowFpsAccum - dt * 0.5);
    highFpsAccum = Math.max(0, highFpsAccum - dt * 0.5);
  }

  // ---- ACTIVE GAMEPLAY MODE ----
  updateCamera(dt);
  camera.updateMatrixWorld();
  dayNight.update(dt, gameState.unlockedRegions, camState.target, currentSettings.quality);

  // Dynamically focus shadow frustum around snapped camera target (sharp shadows, zero shimmer!)
  const snapX = Math.round(camState.target.x / 1.5) * 1.5;
  const snapZ = Math.round(camState.target.z / 1.5) * 1.5;
  sun.target.position.set(snapX, 0, snapZ);
  sun.position.x += snapX;
  sun.position.z += snapZ;
  sun.target.updateMatrixWorld();

  world.update(time, dt);
  animManager.update(time, isRegionUnlocked, camState.target.x, camState.target.z);
  crowd.update(dt, time);
  if (vegetationSystem) vegetationSystem.update(time, camState.distance);

  // Smooth island unlock illumination transition (0 -> 1 over ~1.4s) & dirty-checked night emissive glow
  const nf = dayNight.getNightFactor();
  visualSyncTimer += dt;
  const doModelSync = visualSyncTimer >= 0.14;
  if (doModelSync) visualSyncTimer = 0;
  const nightChanged = Math.abs(nf - lastSyncedNight) >= 0.01;

  for (const isl of ISLANDS) {
    const targetVal = isRegionUnlocked(isl.id) ? 1 : 0;
    const cur = regionVisualProgress[isl.id];
    const next = cur + (targetVal - cur) * Math.min(1, dt * 2.8);
    regionVisualProgress[isl.id] = Math.abs(targetVal - next) < 0.004 ? targetVal : next;
    world.regionUnlockWeights[isl.shaderIndex] = regionVisualProgress[isl.id];

    if (doModelSync && (nightChanged || Math.abs(regionVisualProgress[isl.id] - lastSyncedRegionWeight[isl.id]) >= 0.006)) {
      lastSyncedRegionWeight[isl.id] = regionVisualProgress[isl.id];
      const models = regionModels.get(isl.id) || [];
      for (const m of models) applyModelVisualState(m, regionVisualProgress[isl.id], nf);
    }
  }
  if (doModelSync && nightChanged) {
    lastSyncedNight = nf;
    const bridges = regionModels.get('bridge') || [];
    for (const m of bridges) applyModelVisualState(m, 1, nf);
  }

  // Update 3D-projected balloons, voluntary boat ad indicator, thief NPC, Grand Ships, dirty-checked bridges & throttled lock pins
  eventManager.update(dt, time, camera, cachedViewportW, cachedViewportH);
  boatRewardedAds.update(dt, camera, cachedViewportW, cachedViewportH);
  thiefSystem.update(dt, time, camera, cachedViewportW, cachedViewportH);
  shipVoyage.update(dt, time, nf);
  centralLiner.update(dt, time, nf);
  if (Math.abs(nf - lastBridgeNight) >= 0.008) {
    lastBridgeNight = nf;
    reconstructedBridges.updateNight(nf);
  }
  festivalSystem.update(dt);
  lockPinTimer += dt;
  if (lockPinTimer >= 0.065) {
    lockPinTimer = 0;
    updateIslandLockPins();
  }

  // Dirty-checked Clock HUD (zero unnecessary DOM writes per frame!)
  const nextClockStr = dayNight.formatClock();
  if (nextClockStr !== lastClockTimeStr && clockTimeEl) {
    lastClockTimeStr = nextClockStr;
    clockTimeEl.textContent = nextClockStr;
  }
  const pInfo = dayNight.getPeriodInfo();
  const curDay = dayNight.getDayCount();
  const nextPeriodStr = `${pInfo.label} • Dia ${curDay}`;
  if (nextPeriodStr !== lastClockPeriodStr && clockPeriodEl) {
    lastClockPeriodStr = nextPeriodStr;
    clockPeriodEl.textContent = nextPeriodStr;
  }

  if (curDay > lastObservedDay) {
    lastObservedDay = curDay;
    notices.push({
      title: `Relatório do Dia ${curDay - 1} • Reputação ${gameState.reputationAvg}%`,
      subtitle: `Lucro: R$ ${Math.round(gameState.netPerMin)}/min • Visitantes: ${crowd.getVisitorCount()} • Viagens de navio: ${gameState.shipVoyages}.`,
      type: gameState.netPerMin >= 0 ? 'positive' : 'warning',
      dedupeKey: `day_report_${curDay}`,
      cooldownMs: 60000,
      onClick: () => switchTab('finances', false),
    });
  }

  // Economy tick (every 1 second)
  econTimer += dt;
  ledgerTickTimer += dt;
  if (econTimer >= 1.0) {
    const elapsed = econTimer;
    econTimer = 0;
    recalculateEconomy();

    // Real-condition Park Notifications (with built-in anti-spam cooldowns)
    if (gameState.satisfaction >= 93) {
      notices.push({
        title: 'Os visitantes estão muito satisfeitos!',
        subtitle: `Satisfação em ${gameState.satisfaction}% aumentando o consumo no parque.`,
        type: 'positive',
        dedupeKey: 'sat_high',
        cooldownMs: 75000,
      });
    } else if (gameState.satisfaction <= 70) {
      notices.push({
        title: 'A satisfação dos visitantes está caindo.',
        subtitle: 'Resolva eventos pendentes ou contrate equipe de limpeza/atendimento.',
        type: 'warning',
        dedupeKey: 'sat_low',
        cooldownMs: 55000,
        onClick: () => switchTab('attractions', false),
      });
    }
    if (gameState.grossPerMin > 0 && gameState.expensesPerMin > gameState.grossPerMin * 0.65) {
      notices.push({
        title: 'Atenção: suas despesas estão aumentando.',
        subtitle: 'Verifique reparos ou salários na aba Finanças.',
        type: 'warning',
        dedupeKey: 'high_expenses',
        cooldownMs: 65000,
        onClick: () => switchTab('finances', false),
      });
    }

    gameState.incomeRemainder += (gameState.netPerMin * elapsed) / 60;
    const payout = Math.trunc(gameState.incomeRemainder);
    if (payout !== 0) {
      gameState.money = Math.max(0, gameState.money + payout);
      gameState.incomeRemainder -= payout;
    }
    if (gameState.tempSatBoost > 0) {
      gameState.tempSatBoost = Math.max(0, gameState.tempSatBoost - 0.05);
    }
    if (gameState.tempSatPenalty > 0) {
      gameState.tempSatPenalty = Math.max(0, gameState.tempSatPenalty - 0.04);
    }
    if (ledgerTickTimer >= 30) {
      ledgerTickTimer = 0;
      logTransaction(`Operação (${pInfo.label})`, Math.round(gameState.netPerMin * 0.5));
      saveState();
    }
    if (adminPanel.classList.contains('open')) {
      renderActiveTab();
    }
  }

  renderer.render(scene, camera);
}

buildArchipelago().then(() => {
  requestAnimationFrame(animate);
  // APK update checks belong exclusively to the native Android app; web builds update through the website deployment.
  if (isCapacitorAndroid()) {
    checkForOfficialUpdate().then((res) => {
      if (res.status === 'update_available') {
        showDiscreetUpdatePopup(res, {
          onBeforeWebReload: () => {
            try { persistActiveSlot?.('auto'); } catch {}
          },
        });
      }
    }).catch(() => {});
  }
}).catch((err) => {
  console.error('Erro fatal na inicialização de Ilha dos Sonhos:', err);
  showBootErrorFallback(err);
});
