import assert from 'node:assert/strict';
import { createCloudSaveService } from '../src/systems/cloudSaveService.js';

class MemoryStorage {
  values = new Map();
  getItem(key) { return this.values.get(key) ?? null; }
  setItem(key, value) { this.values.set(key, String(value)); }
}

function createSaveManager() {
  const slots = new Map();
  let nextId = 1;
  let activeSlotId = null;
  return {
    slots,
    createNewSlot(name) {
      const slot = {
        id: `local_${nextId++}`,
        name,
        data: { version: 3, money: 2200, unlockedRegions: ['islet'], employees: [] },
      };
      slots.set(slot.id, slot);
      activeSlotId = slot.id;
      return slot;
    },
    getSlotById(id) { return slots.get(id) || null; },
    saveToSlot(id, data) {
      const slot = slots.get(id);
      if (slot) slot.data = structuredClone(data);
    },
    setActiveSlot(id) { if (slots.has(id)) activeSlotId = id; },
    getActiveSlotId() { return activeSlotId; },
    listSlots() { return [...slots.values()]; },
  };
}

function createFakeBackend() {
  const saves = new Map();
  const activeByPlayer = new Map();
  const requestLog = [];
  let nextId = 1;

  function response(body, status = 200) {
    return new Response(JSON.stringify(body), { status });
  }

  function createWallet(playerId) {
    return {
      async fetchWithSession(path, options = {}) {
        requestLog.push({ playerId, path, options });
        const method = options.method || 'GET';
        if (path === '/v1/saves' && method === 'GET') {
          return response({ ok: true, saves: [...saves.values()].filter((save) => save.owner === playerId).map(({ owner, ...save }) => structuredClone(save)) });
        }
        if (path === '/v1/saves/active' && method === 'GET') {
          const id = activeByPlayer.get(playerId);
          const save = id ? saves.get(id) : null;
          return response({ ok: true, activeSave: save ? structuredClone(save) : null });
        }
        if (path === '/v1/saves' && method === 'POST') {
          const body = JSON.parse(options.body);
          if (body.data !== undefined && body.importConsent !== true) {
            return response({ ok: false, code: 'EXPLICIT_IMPORT_CONSENT_REQUIRED' }, 400);
          }
          const id = `save_test_${nextId++}`;
          const save = {
            id,
            name: body.name,
            version: 1,
            data: body.data || { version: 3, money: 2200, unlockedRegions: ['islet'], employees: [] },
          };
          saves.set(id, { ...save, owner: playerId });
          activeByPlayer.set(playerId, id);
          return response({ ok: true, save });
        }
        const activateMatch = path.match(/^\/v1\/saves\/(.+)\/activate$/);
        if (activateMatch && method === 'POST') {
          const id = decodeURIComponent(activateMatch[1]);
          const save = saves.get(id);
          if (!save || save.owner !== playerId) return response({ ok: false, code: 'CLOUD_SAVE_NOT_FOUND' }, 404);
          activeByPlayer.set(playerId, id);
          return response({ ok: true, save: structuredClone(save) });
        }
        const itemMatch = path.match(/^\/v1\/saves\/(.+)$/);
        if (itemMatch && method === 'GET') {
          const save = saves.get(decodeURIComponent(itemMatch[1]));
          if (!save || save.owner !== playerId) return response({ ok: false, code: 'CLOUD_SAVE_NOT_FOUND' }, 404);
          const { owner, ...publicSave } = save;
          return response({ ok: true, save: structuredClone(publicSave) });
        }
        if (itemMatch && method === 'DELETE') {
          const id = decodeURIComponent(itemMatch[1]);
          const save = saves.get(id);
          if (!save || save.owner !== playerId) return response({ ok: false, code: 'CLOUD_SAVE_NOT_FOUND' }, 404);
          saves.delete(id);
          if (activeByPlayer.get(playerId) === id) {
            const next = [...saves.values()].filter((item) => item.owner === playerId).sort((a, b) => b.updatedAt - a.updatedAt)[0];
            if (next) activeByPlayer.set(playerId, next.id); else activeByPlayer.delete(playerId);
          }
          return response({ ok: true, deleted: true, id });
        }
        const updateMatch = path.match(/^\/v1\/saves\/(.+)$/);
        if (updateMatch && method === 'PUT') {
          const save = saves.get(decodeURIComponent(updateMatch[1]));
          if (!save || save.owner !== playerId) return response({ ok: false, code: 'CLOUD_SAVE_NOT_FOUND' }, 404);
          const body = JSON.parse(options.body);
          if (body.expectedVersion !== save.version) {
            return response({ ok: false, code: 'SAVE_VERSION_CONFLICT', currentVersion: save.version }, 409);
          }
          save.data = structuredClone(body.data);
          save.version += 1;
          return response({ ok: true, version: save.version });
        }
        return response({ ok: false, code: 'NOT_FOUND' }, 404);
      },
    };
  }

  return { saves, activeByPlayer, requestLog, createWallet };
}

function createTimerQueue() {
  const callbacks = new Map();
  let nextId = 1;
  return {
    callbacks,
    setTimeoutFn(callback) {
      const id = nextId++;
      callbacks.set(id, callback);
      return id;
    },
    clearTimeoutFn(id) { callbacks.delete(id); },
  };
}

const backend = createFakeBackend();
const storage = new MemoryStorage();
const timers = createTimerQueue();
const local = createSaveManager();
const preserved = local.createNewSlot('Save local antigo');
preserved.data.money = 8472;

const cloud = createCloudSaveService({
  walletService: backend.createWallet('player-a'),
  storage,
  setTimeoutFn: timers.setTimeoutFn,
  clearTimeoutFn: timers.clearTimeoutFn,
});

const created = await cloud.createNewGame('Partida da conta', local);
assert.equal(created.name, 'Partida da conta');
assert.equal(local.getSlotById(preserved.id).data.money, 8472, 'new game must preserve existing local saves');
assert.notEqual(local.getActiveSlotId(), preserved.id);
assert.equal(backend.activeByPlayer.size, 1);
const createdCloudSaveId = backend.activeByPlayer.get('player-a');

const otherPlayerCloud = createCloudSaveService({
  walletService: backend.createWallet('player-b'),
  storage: new MemoryStorage(),
});
const otherPlayerLocal = createSaveManager();
const emptyResult = await otherPlayerCloud.continueActive(otherPlayerLocal);
assert.equal(emptyResult.ok, true);
assert.equal(emptyResult.slot, null, 'another player must not see the first player save');

const ownerSaveId = [...backend.saves.keys()][0];
const unauthorized = await backend.createWallet('player-b').fetchWithSession(
  `/v1/saves/${ownerSaveId}`,
  { method: 'PUT', body: JSON.stringify({ expectedVersion: 1, data: { version: 3 } }) },
);
assert.equal(unauthorized.status, 404, 'save updates must be owner-scoped');

const localMirrorManager = createSaveManager();
const mirrorResult = await otherPlayerCloud.continueActive(localMirrorManager);
assert.equal(mirrorResult.slot, null);
const ownerMirror = createCloudSaveService({
  walletService: backend.createWallet('player-a'),
  storage: new MemoryStorage(),
});
const ownerManager = createSaveManager();
const continued = await ownerMirror.continueActive(ownerManager);
assert.equal(continued.ok, true);
assert.equal(continued.slot.data.money, 2200);

const staleRefsStorage = new MemoryStorage();
staleRefsStorage.setItem('ilha-dos-sonhos-cloud-save-refs-v1', JSON.stringify({
  local_slot_that_was_cleared: { cloudSaveId: createdCloudSaveId, version: 1, dirty: true, conflict: false },
}));
const recoveryService = createCloudSaveService({
  walletService: backend.createWallet('player-a'),
  storage: staleRefsStorage,
});
const recoveredLocalManager = createSaveManager();
const recoveredMirror = await recoveryService.continueActive(recoveredLocalManager);
assert.equal(recoveredMirror.ok, true, 'a missing local mirror must recover from the cloud instead of blocking Continue');
assert.equal(recoveredMirror.slot.data.money, 2200, 'recovery must restore the authoritative cloud progress');

const importTarget = ownerManager.createNewSlot('Save para importar');
importTarget.data.money = 9500;
const callsBeforeRejectedImport = backend.requestLog.length;
await assert.rejects(
  ownerMirror.importLocalSlot(importTarget, ownerManager, false),
  { code: 'EXPLICIT_IMPORT_CONSENT_REQUIRED' },
);
assert.equal(backend.requestLog.length, callsBeforeRejectedImport, 'import without consent must not call the backend');
const imported = await ownerMirror.importLocalSlot(importTarget, ownerManager, true);
assert.equal(imported.cloudSave.data.money, 9500);
assert.equal(ownerManager.getSlotById(importTarget.id).data.money, 9500, 'local save must remain unchanged after import');
const cloudList = await ownerMirror.listCloudSaves();
assert.equal(cloudList.length, 2, 'all account saves must be listed');
const selected = await ownerMirror.loadCloudSave(createdCloudSaveId, ownerManager);
assert.equal(selected.data.money, 2200, 'selecting a cloud save loads its saved progress');
const deleted = await ownerMirror.deleteCloudSave(imported.cloudSave.id, ownerManager);
assert.equal(deleted.deleted, true, 'cloud save deletion must be explicit and confirmed by backend');
assert.equal((await ownerMirror.listCloudSaves()).length, 1, 'deleted cloud save must disappear from account list');

const writerAStorage = new MemoryStorage();
const writerBStorage = new MemoryStorage();
const writerA = createCloudSaveService({
  walletService: backend.createWallet('player-a'),
  storage: writerAStorage,
  setTimeoutFn: timers.setTimeoutFn,
  clearTimeoutFn: timers.clearTimeoutFn,
});
const writerB = createCloudSaveService({
  walletService: backend.createWallet('player-a'),
  storage: writerBStorage,
  setTimeoutFn: timers.setTimeoutFn,
  clearTimeoutFn: timers.clearTimeoutFn,
});
const writerAManager = createSaveManager();
const writerBManager = createSaveManager();
const writerASlot = (await writerA.continueActive(writerAManager)).slot;
const writerBSlot = (await writerB.continueActive(writerBManager)).slot;
writerBSlot.data.money = 3600;
writerB.scheduleSave(writerBSlot.id, writerBSlot.data);
assert.deepEqual(await writerB.flush(), [{ ok: true }]);

writerASlot.data.money = 4100;
writerA.scheduleSave(writerASlot.id, writerASlot.data);
const conflict = await writerA.flush();
assert.equal(conflict[0].code, 'SAVE_VERSION_CONFLICT');
assert.equal(writerA.getState().status, 'conflict');
const latest = await ownerMirror.continueActive(ownerManager);
assert.equal(latest.slot.data.money, 3600, 'a stale writer must not overwrite the concurrent server save');

assert(backend.requestLog.every(({ path }) => path.startsWith('/v1/saves')), 'cloud save operations must not call wallet endpoints');
console.log('Cloud save service tests passed: create, continue, explicit import, owner isolation, optimistic conflict, wallet separation.');
