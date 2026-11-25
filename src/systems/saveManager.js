import { ISLAND_BY_ID, STAFF_ROLE_BY_ID } from '../data/parkData.js';
import { getPlatformDefaultQuality } from '../platform/platform.js';

const LEGACY_SAVE_KEY = 'ilha-dos-sonhos-admin-v1';
const MULTI_SAVE_KEY = 'ilha-dos-sonhos-saves-v2';
const SETTINGS_KEY = 'ilha-dos-sonhos-settings-v1';

export const TUTORIAL_REWARD_VALUE = 6000;

const DEFAULT_SETTINGS = {
  musicVolume: 0.5,
  sfxVolume: 0.7,
  musicEnabled: true,
  sfxEnabled: true,
  quality: 'high', // 'low' | 'medium' | 'high'
  resolutionScale: 1.0, // 0.7 | 0.85 | 1.0
  skipIntro: false,
  cameraSensitivity: 1.0, // 0.5 .. 1.8
  zoomSpeed: 1.0,         // 0.5 .. 1.8
  panSpeed: 1.0,          // 0.5 .. 1.8
  invertVertical: false,
};

function createDefaultSaveData() {
  return {
    version: 3,
    money: 2200,
    unlockedRegions: ['islet'],
    employees: [],
    claimedMissions: [],
    claimedTransactions: [],
    appliedServerTxIds: [],
    serverConfirmedCredits: 0,
    ledger: [],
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
    hour: 9.25,
    dayCount: 1,
  };
}

/**
 * Deterministic, idempotent transaction ID for a slot's tutorial reward.
 */
export function getTutorialRewardTxId(slotId) {
  return `tutorial_reward_${slotId || 'default'}`;
}

/**
 * Safely recovers the R$ 6.000 tutorial reward ONCE for existing saves affected by
 * the legacy global guard bug, without ever duplicating money or altering unaffected saves.
 * Returns { recovered: boolean, txId: string | null, amount: number }.
 */
export function recoverTutorialRewardIfNeeded(data, slotId) {
  if (!data || typeof data !== 'object') return { recovered: false, txId: null, amount: 0 };
  const tut = data.tutorial;
  if (!tut || !tut.completed || tut.skipped) return { recovered: false, txId: null, amount: 0 };

  const txId = getTutorialRewardTxId(slotId);
  if (!Array.isArray(data.claimedTransactions)) data.claimedTransactions = [];
  if (!Array.isArray(data.ledger)) data.ledger = [];

  const alreadyRecorded =
    data.claimedTransactions.includes(txId) ||
    Boolean(tut.rewardTxId) ||
    data.ledger.some((entry) => entry && (entry.txId === txId || /recompensa.*tutorial/i.test(String(entry.label || ''))));

  if (alreadyRecorded) {
    if (!data.claimedTransactions.includes(txId)) data.claimedTransactions.push(txId);
    if (!tut.rewardTxId) tut.rewardTxId = txId;
    tut.rewardClaimed = true;
    return { recovered: false, txId, amount: 0 };
  }

  // Estimate cumulative capital spent on unlocked islands + staff to verify whether
  // an older save (pre-ledger persistence) already received the R$ 6.000 before.
  const unlockedSpend = (Array.isArray(data.unlockedRegions) ? data.unlockedRegions : []).reduce((sum, id) => {
    const isl = ISLAND_BY_ID[id];
    return sum + (isl ? isl.unlockCost || 0 : 0);
  }, 0);
  const staffSpend = (Array.isArray(data.employees) ? data.employees : []).reduce((sum, e) => {
    const role = STAFF_ROLE_BY_ID[e.roleId];
    return sum + (role ? role.hireCost || 0 : 0);
  }, 0);
  const estimatedCapital = (Number(data.money) || 0) + unlockedSpend + staffSpend;

  // If rewardClaimed was false, OR it was falsely flagged true by the old global guard
  // while total capital is below 2200 + 6000 - 1200 (7000), recover the R$ 6.000 once!
  const needsRecovery = !tut.rewardClaimed || estimatedCapital < 7000;
  if (!needsRecovery) {
    tut.rewardClaimed = true;
    tut.rewardTxId = 'legacy_verified';
    data.claimedTransactions.push(txId);
    return { recovered: false, txId, amount: 0 };
  }

  data.money = (Number(data.money) || 0) + TUTORIAL_REWARD_VALUE;
  tut.rewardClaimed = true;
  tut.rewardTxId = txId;
  data.claimedTransactions.push(txId);
  data.ledger.unshift({
    time: '09:15',
    label: 'Recompensa do tutorial',
    amount: TUTORIAL_REWARD_VALUE,
    txId,
  });
  if (data.ledger.length > 40) data.ledger.length = 40;
  return { recovered: true, txId, amount: TUTORIAL_REWARD_VALUE };
}

export function createSaveManager(storage = globalThis.localStorage) {
  function safeGet(key) {
    try { return storage?.getItem(key) ?? null; } catch { return null; }
  }
  function safeSet(key, val) {
    try { storage?.setItem(key, val); } catch (e) { console.warn('Storage write error:', e); }
  }

  // ---- SETTINGS ----
  function loadSettings() {
    const platDef = getPlatformDefaultQuality();
    const defaults = { ...DEFAULT_SETTINGS, quality: platDef.quality, resolutionScale: platDef.resolutionScale };
    try {
      const raw = safeGet(SETTINGS_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return {
        musicVolume: typeof parsed.musicVolume === 'number' ? Math.max(0, Math.min(1, parsed.musicVolume)) : defaults.musicVolume,
        sfxVolume: typeof parsed.sfxVolume === 'number' ? Math.max(0, Math.min(1, parsed.sfxVolume)) : defaults.sfxVolume,
        musicEnabled: typeof parsed.musicEnabled === 'boolean' ? parsed.musicEnabled : defaults.musicEnabled,
        sfxEnabled: typeof parsed.sfxEnabled === 'boolean' ? parsed.sfxEnabled : defaults.sfxEnabled,
        quality: ['low', 'medium', 'high'].includes(parsed.quality) ? parsed.quality : defaults.quality,
        resolutionScale: [0.7, 0.85, 1.0].includes(parsed.resolutionScale) ? parsed.resolutionScale : defaults.resolutionScale,
        skipIntro: Boolean(parsed.skipIntro),
        cameraSensitivity: typeof parsed.cameraSensitivity === 'number' ? Math.max(0.5, Math.min(1.8, parsed.cameraSensitivity)) : defaults.cameraSensitivity,
        zoomSpeed: typeof parsed.zoomSpeed === 'number' ? Math.max(0.5, Math.min(1.8, parsed.zoomSpeed)) : defaults.zoomSpeed,
        panSpeed: typeof parsed.panSpeed === 'number' ? Math.max(0.5, Math.min(1.8, parsed.panSpeed)) : defaults.panSpeed,
        invertVertical: Boolean(parsed.invertVertical),
      };
    } catch {
      return defaults;
    }
  }

  function saveSettings(settings) {
    safeSet(SETTINGS_KEY, JSON.stringify(settings));
  }

  // ---- MULTI-SLOT SAVES + LOSSLESS LEGACY MIGRATION ----
  function sanitizeData(raw) {
    const base = createDefaultSaveData();
    if (!raw || typeof raw !== 'object') return base;
    if (typeof raw.money === 'number' && Number.isFinite(raw.money)) base.money = raw.money;
    if (Array.isArray(raw.unlockedRegions) && raw.unlockedRegions.length > 0) {
      base.unlockedRegions = Array.from(new Set(['islet', ...raw.unlockedRegions]));
    }
    if (Array.isArray(raw.employees)) {
      const seen = new Set();
      base.employees = raw.employees.filter((e) => {
        if (!e || !e.uid || !e.roleId || seen.has(e.uid)) return false;
        seen.add(e.uid);
        return true;
      }).map(({ uid, roleId, islandId }) => ({ uid, roleId, islandId: islandId || 'islet' }));
    }
    if (Array.isArray(raw.claimedMissions)) {
      base.claimedMissions = Array.from(new Set(raw.claimedMissions.filter((id) => typeof id === 'string')));
    }
    if (Array.isArray(raw.claimedTransactions)) {
      base.claimedTransactions = Array.from(new Set(raw.claimedTransactions.filter((id) => typeof id === 'string')));
    }
    if (Array.isArray(raw.appliedServerTxIds)) {
      base.appliedServerTxIds = Array.from(new Set(raw.appliedServerTxIds.filter((id) => typeof id === 'string' && id.trim().length > 0)));
    }
    if (typeof raw.serverConfirmedCredits === 'number' && Number.isFinite(raw.serverConfirmedCredits)) {
      base.serverConfirmedCredits = Math.max(0, Math.floor(raw.serverConfirmedCredits));
    }
    if (Array.isArray(raw.ledger)) {
      base.ledger = raw.ledger
        .filter((item) => item && typeof item.label === 'string' && typeof item.amount === 'number' && Number.isFinite(item.amount))
        .slice(0, 40)
        .map((item) => ({
          time: typeof item.time === 'string' ? item.time : '09:15',
          label: item.label,
          amount: Math.round(item.amount),
          ...(item.txId ? { txId: String(item.txId) } : {}),
        }));
    }
    if (raw.tutorial && typeof raw.tutorial === 'object') {
      base.tutorial = {
        step: Number(raw.tutorial.step) || 0,
        completed: Boolean(raw.tutorial.completed),
        skipped: Boolean(raw.tutorial.skipped),
        rewardClaimed: Boolean(raw.tutorial.rewardClaimed),
        rewardTxId: typeof raw.tutorial.rewardTxId === 'string' ? raw.tutorial.rewardTxId : null,
      };
    }
    if (typeof raw.eventsResolved === 'number') base.eventsResolved = raw.eventsResolved;
    if (typeof raw.boatEventsHandled === 'number') base.boatEventsHandled = raw.boatEventsHandled;
    if (typeof raw.thievesCaught === 'number') base.thievesCaught = raw.thievesCaught;
    if (typeof raw.securityScore === 'number' && Number.isFinite(raw.securityScore)) {
      base.securityScore = Math.max(50, Math.min(100, Math.round(raw.securityScore)));
    }
    if (typeof raw.horizonDiscovered === 'boolean') base.horizonDiscovered = raw.horizonDiscovered;
    if (raw.shipPort === 'harbor' || raw.shipPort === 'horizon') base.shipPort = raw.shipPort;
    if (typeof raw.shipVoyages === 'number') base.shipVoyages = Math.max(0, Math.floor(raw.shipVoyages));
    if (typeof raw.passengersTransported === 'number') base.passengersTransported = Math.max(0, Math.floor(raw.passengersTransported));
    if (typeof raw.voyageRevenue === 'number') base.voyageRevenue = Math.max(0, Math.round(raw.voyageRevenue));
    if (typeof raw.hour === 'number' && Number.isFinite(raw.hour)) base.hour = ((raw.hour % 24) + 24) % 24;
    if (typeof raw.dayCount === 'number' && raw.dayCount >= 1) base.dayCount = Math.floor(raw.dayCount);
    return base;
  }

  function loadStore() {
    let store = null;
    try {
      const raw = safeGet(MULTI_SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.slots)) {
          store = {
            version: 3,
            activeSlotId: parsed.activeSlotId || null,
            migratedLegacy: Boolean(parsed.migratedLegacy),
            slots: parsed.slots.filter((s) => s && s.id && s.data).map((s) => ({
              id: String(s.id),
              name: String(s.name || 'Partida Salva'),
              createdAt: Number(s.createdAt) || Date.now(),
              updatedAt: Number(s.updatedAt) || Date.now(),
              data: sanitizeData(s.data),
            })),
          };
        }
      }
    } catch {
      store = null;
    }

    if (!store) {
      store = { version: 3, activeSlotId: null, migratedLegacy: false, slots: [] };
    }

    // Automatic lossless migration of pre-existing single save (ilha-dos-sonhos-admin-v1)
    if (!store.migratedLegacy) {
      const legacyRaw = safeGet(LEGACY_SAVE_KEY);
      if (legacyRaw) {
        try {
          const legacyData = JSON.parse(legacyRaw);
          const now = Date.now();
          const migratedSlot = {
            id: `slot_migrated_${now}`,
            name: 'Arquipélago Principal',
            createdAt: now,
            updatedAt: now,
            data: sanitizeData(legacyData),
          };
          store.slots.unshift(migratedSlot);
          store.activeSlotId = migratedSlot.id;
        } catch {
          // Ignore corrupt legacy JSON
        }
      }
      store.migratedLegacy = true;
      safeSet(MULTI_SAVE_KEY, JSON.stringify(store));
    }

    return store;
  }

  function persistStore(store) {
    safeSet(MULTI_SAVE_KEY, JSON.stringify(store));
  }

  function listSlots() {
    const store = loadStore();
    return [...store.slots].sort((a, b) => b.updatedAt - a.updatedAt);
  }

  function getLatestSlot() {
    const slots = listSlots();
    if (!slots.length) return null;
    const store = loadStore();
    const active = slots.find((s) => s.id === store.activeSlotId);
    return active || slots[0];
  }

  function getSlotById(slotId) {
    const store = loadStore();
    return store.slots.find((s) => s.id === slotId) || null;
  }

  function createNewSlot(customName) {
    const name = typeof customName === 'string' ? customName.trim() : '';
    if (!name) return null; // Never auto-generate a default name; player must provide one
    const store = loadStore();
    const now = Date.now();
    const slot = {
      id: `slot_${now}_${Math.floor(Math.random() * 1000)}`,
      name,
      createdAt: now,
      updatedAt: now,
      data: createDefaultSaveData(),
    };
    store.slots.unshift(slot);
    store.activeSlotId = slot.id;
    persistStore(store);
    return slot;
  }

  function saveToSlot(slotId, gameData) {
    if (!slotId) return;
    const store = loadStore();
    const clean = sanitizeData(gameData);
    const idx = store.slots.findIndex((s) => s.id === slotId);
    const now = Date.now();
    if (idx >= 0) {
      store.slots[idx].data = clean;
      store.slots[idx].updatedAt = now;
      store.activeSlotId = slotId;
      persistStore(store);
    }
  }

  function setActiveSlot(slotId) {
    const store = loadStore();
    if (store.slots.some((s) => s.id === slotId)) {
      store.activeSlotId = slotId;
      persistStore(store);
    }
  }

  function deleteSlot(slotId) {
    const store = loadStore();
    store.slots = store.slots.filter((s) => s.id !== slotId);
    if (store.activeSlotId === slotId) {
      store.activeSlotId = store.slots[0]?.id || null;
    }
    persistStore(store);
  }

  return {
    loadSettings,
    saveSettings,
    listSlots,
    getLatestSlot,
    getSlotById,
    createNewSlot,
    saveToSlot,
    setActiveSlot,
    deleteSlot,
  };
}
