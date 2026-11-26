const CLOUD_SAVE_REFS_KEY = 'ilha-dos-sonhos-cloud-save-refs-v1';
const SAVE_DEBOUNCE_MS = 850;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export function createCloudSaveService({
  walletService,
  storage = globalThis.localStorage,
  onStateChange = null,
  onError = null,
  setTimeoutFn = globalThis.setTimeout,
  clearTimeoutFn = globalThis.clearTimeout,
} = {}) {
  const pending = new Map();
  const timers = new Map();
  const inFlight = new Map();
  let state = { status: 'idle', message: '' };
  let refs = {};

  try {
    const stored = JSON.parse(storage?.getItem?.(CLOUD_SAVE_REFS_KEY) || '{}');
    if (stored && typeof stored === 'object' && !Array.isArray(stored)) refs = stored;
  } catch {
    refs = {};
  }

  function setState(status, message, code = null) {
    state = { status, message, code };
    onStateChange?.({ ...state });
  }

  function persistRefs() {
    try {
      storage?.setItem?.(CLOUD_SAVE_REFS_KEY, JSON.stringify(refs));
    } catch {
      throw Object.assign(new Error('Não foi possível registrar a referência local do save na nuvem.'), {
        code: 'LOCAL_CLOUD_STATE_WRITE_FAILED',
      });
    }
  }

  async function request(path, options = {}) {
    let response;
    try {
      response = await walletService.fetchWithSession(path, {
        ...options,
        headers: {
          ...(options.headers || {}),
          ...(options.body ? { 'content-type': 'application/json' } : {}),
        },
      });
    } catch (error) {
      const code = error?.code || 'CLOUD_SAVE_NETWORK_ERROR';
      throw Object.assign(new Error('Não foi possível conectar à nuvem de saves.'), { code });
    }

    let data = {};
    try {
      data = await response.json();
    } catch {
      data = {};
    }
    if (!response.ok || !data?.ok) {
      throw Object.assign(new Error(data?.message || 'O servidor não aceitou a operação de save.'), {
        code: data?.code || `HTTP_${response.status}`,
        currentVersion: data?.currentVersion,
      });
    }
    return data;
  }

  function saveRef(localSlotId) {
    const ref = refs[localSlotId];
    return ref && typeof ref.cloudSaveId === 'string' ? ref : null;
  }

  function registerLocalSlot(localSlotId, cloudSaveId, version, dirty = false) {
    refs[localSlotId] = {
      cloudSaveId,
      version: Math.max(1, Number(version) || 1),
      dirty,
      conflict: false,
    };
    persistRefs();
  }

  async function createCloudSave(name, data, importConsent = false) {
    const body = { name };
    if (data !== undefined) {
      body.data = clone(data);
      body.importConsent = importConsent;
    }
    const result = await request('/v1/saves', {
      method: 'POST',
      body: JSON.stringify(body),
    });
    return result.save;
  }

  async function createNewGame(name, saveManager) {
    const cloudSave = await createCloudSave(name);
    const localSlot = saveManager.createNewSlot(cloudSave.name);
    if (!localSlot) {
      throw Object.assign(new Error('A nuvem criou uma partida, mas o espelho local não pôde ser criado.'), {
        code: 'LOCAL_SAVE_CREATE_FAILED',
      });
    }
    saveManager.saveToSlot(localSlot.id, cloudSave.data);
    saveManager.setActiveSlot(localSlot.id);
    registerLocalSlot(localSlot.id, cloudSave.id, cloudSave.version);
    setState('synced', 'Nova partida criada na nuvem sem alterar saves anteriores.');
    return saveManager.getSlotById(localSlot.id);
  }

  async function importLocalSlot(localSlot, saveManager, consent) {
    if (!consent) {
      throw Object.assign(new Error('Confirme explicitamente a cópia do save local para a nuvem.'), {
        code: 'EXPLICIT_IMPORT_CONSENT_REQUIRED',
      });
    }
    if (!localSlot?.id || !localSlot?.data) {
      throw Object.assign(new Error('O save local selecionado não está disponível.'), { code: 'LOCAL_SAVE_NOT_FOUND' });
    }
    const cloudSave = await createCloudSave(localSlot.name, localSlot.data, true);
    saveManager.setActiveSlot(localSlot.id);
    registerLocalSlot(localSlot.id, cloudSave.id, cloudSave.version);
    setState('synced', 'Uma cópia do save local foi criada na nuvem; o original local foi preservado.');
    return { localSlot, cloudSave };
  }

  async function flushLocalSlot(localSlotId) {
    if (inFlight.has(localSlotId)) return inFlight.get(localSlotId);
    const task = (async () => {
      while (pending.has(localSlotId)) {
        const snapshot = pending.get(localSlotId);
        pending.delete(localSlotId);
        const ref = saveRef(localSlotId);
        if (!ref) return { ok: false, code: 'CLOUD_SAVE_NOT_LINKED' };
        try {
          const result = await request(`/v1/saves/${encodeURIComponent(ref.cloudSaveId)}`, {
            method: 'PUT',
            body: JSON.stringify({ expectedVersion: ref.version, data: snapshot }),
          });
          ref.version = result.version;
          ref.dirty = pending.has(localSlotId);
          ref.conflict = false;
          persistRefs();
        } catch (error) {
          ref.dirty = true;
          ref.conflict = error.code === 'SAVE_VERSION_CONFLICT';
          persistRefs();
          setState(ref.conflict ? 'conflict' : 'error', ref.conflict
            ? 'A nuvem recebeu outra alteração simultânea. O save local foi preservado; não houve sobrescrita.'
            : 'A sincronização falhou. O save local permanece disponível para nova tentativa.', error.code);
          onError?.({ code: error.code, localSlotId });
          return { ok: false, code: error.code };
        }
      }
      setState('synced', 'Progresso sincronizado com a nuvem.');
      return { ok: true };
    })();
    inFlight.set(localSlotId, task);
    try {
      return await task;
    } finally {
      inFlight.delete(localSlotId);
    }
  }

  function scheduleSave(localSlotId, data) {
    const ref = saveRef(localSlotId);
    if (!ref) return { ok: false, code: 'CLOUD_SAVE_NOT_LINKED' };
    pending.set(localSlotId, clone(data));
    ref.dirty = true;
    persistRefs();
    if (timers.has(localSlotId)) clearTimeoutFn(timers.get(localSlotId));
    timers.set(localSlotId, setTimeoutFn(() => {
      timers.delete(localSlotId);
      void flushLocalSlot(localSlotId);
    }, SAVE_DEBOUNCE_MS));
    setState('pending', 'Salvando progresso na nuvem...');
    return { ok: true };
  }

  async function listCloudSaves() {
    const result = await request('/v1/saves', { method: 'GET' });
    return Array.isArray(result.saves) ? result.saves : [];
  }

  async function loadCloudSave(cloudSaveId, saveManager) {
    const flushed = await flush();
    if (flushed.some((result) => result?.ok === false)) throw Object.assign(new Error('Sincronize o progresso atual antes de trocar de partida.'), { code: 'CLOUD_SAVE_FLUSH_FAILED' });
    await request(`/v1/saves/${encodeURIComponent(cloudSaveId)}/activate`, { method: 'POST' });
    const result = await request(`/v1/saves/${encodeURIComponent(cloudSaveId)}`, { method: 'GET' });
    const cloudSave = result.save;
    if (!cloudSave) throw Object.assign(new Error('Partida não encontrada na nuvem.'), { code: 'CLOUD_SAVE_NOT_FOUND' });
    let localEntry = Object.entries(refs).find(([, ref]) => ref?.cloudSaveId === cloudSave.id);
    let localSlot = localEntry ? saveManager.getSlotById(localEntry[0]) : null;
    if (!localSlot) {
      localSlot = saveManager.createNewSlot(cloudSave.name);
      if (!localSlot) throw Object.assign(new Error('Não foi possível criar o espelho local desta partida.'), { code: 'LOCAL_SAVE_CREATE_FAILED' });
    }
    saveManager.saveToSlot(localSlot.id, cloudSave.data);
    saveManager.setActiveSlot(localSlot.id);
    registerLocalSlot(localSlot.id, cloudSave.id, cloudSave.version);
    setState('synced', 'Partida carregada da nuvem neste dispositivo.');
    return saveManager.getSlotById(localSlot.id);
  }

  async function deleteCloudSave(cloudSaveId, saveManager) {
    const entryBeforeDelete = Object.entries(refs).find(([, ref]) => ref?.cloudSaveId === cloudSaveId);
    if (entryBeforeDelete) {
      const flushed = await flushLocalSlot(entryBeforeDelete[0]);
      if (!flushed.ok) throw Object.assign(new Error('Não foi possível sincronizar esta partida antes da exclusão.'), { code: flushed.code || 'CLOUD_SAVE_FLUSH_FAILED' });
    }
    const result = await request(`/v1/saves/${encodeURIComponent(cloudSaveId)}`, { method: 'DELETE' });
    const entry = Object.entries(refs).find(([, ref]) => ref?.cloudSaveId === cloudSaveId);
    if (entry) {
      const [localSlotId] = entry;
      delete refs[localSlotId];
      persistRefs();
      saveManager?.deleteSlot?.(localSlotId);
    }
    setState('synced', result.deleted ? 'Partida excluída da nuvem.' : 'Partida atualizada.');
    return result;
  }

  async function getActiveSave() {
    const result = await request('/v1/saves/active', { method: 'GET' });
    return result.activeSave || null;
  }

  async function continueActive(saveManager) {
    let cloudSave = await getActiveSave();
    if (!cloudSave) {
      setState('empty', 'Esta conta ainda não tem uma partida na nuvem.');
      return { ok: true, slot: null };
    }

    const localRefEntry = Object.entries(refs).find(([, ref]) => ref?.cloudSaveId === cloudSave.id);
    if (localRefEntry) {
      const [localSlotId, ref] = localRefEntry;
      let localSlot = saveManager.getSlotById(localSlotId);
      if (!localSlot) {
        // The browser's local save store may have been cleared while the account reference survived.
        // Rebuild the local mirror from the authenticated cloud copy instead of blocking Continue.
        localSlot = saveManager.createNewSlot(cloudSave.name);
        if (!localSlot) return { ok: false, code: 'LOCAL_SAVE_CREATE_FAILED' };
        saveManager.saveToSlot(localSlot.id, cloudSave.data);
        saveManager.setActiveSlot(localSlot.id);
        registerLocalSlot(localSlot.id, cloudSave.id, cloudSave.version);
        setState('synced', 'Partida recuperada da nuvem neste dispositivo.');
        return { ok: true, slot: saveManager.getSlotById(localSlot.id) };
      }
      if (ref.dirty || pending.has(localSlotId)) {
        if (!localSlot || cloudSave.version !== ref.version) {
          ref.conflict = true;
          persistRefs();
          setState('conflict', 'A versão local e a da nuvem divergem. Escolha importar uma cópia local em Configurações.', 'SAVE_VERSION_CONFLICT');
          return { ok: false, code: 'SAVE_VERSION_CONFLICT' };
        }
        pending.set(localSlotId, clone(localSlot.data));
        const synced = await flushLocalSlot(localSlotId);
        if (!synced.ok) return synced;
        cloudSave = await getActiveSave();
        if (!cloudSave || cloudSave.id !== ref.cloudSaveId) {
          setState('conflict', 'A partida ativa mudou em outro dispositivo. O save local foi preservado.', 'ACTIVE_SAVE_CHANGED');
          return { ok: false, code: 'ACTIVE_SAVE_CHANGED' };
        }
      }

      if (!localSlot) {
        return { ok: false, code: 'LOCAL_SAVE_MISSING' };
      }
      if (!ref.dirty) {
        saveManager.saveToSlot(localSlotId, cloudSave.data);
        saveManager.setActiveSlot(localSlotId);
        ref.version = cloudSave.version;
        persistRefs();
      }
      return { ok: true, slot: saveManager.getSlotById(localSlotId) };
    }

    const localSlot = saveManager.createNewSlot(cloudSave.name);
    if (!localSlot) return { ok: false, code: 'LOCAL_SAVE_CREATE_FAILED' };
    saveManager.saveToSlot(localSlot.id, cloudSave.data);
    saveManager.setActiveSlot(localSlot.id);
    registerLocalSlot(localSlot.id, cloudSave.id, cloudSave.version);
    return { ok: true, slot: saveManager.getSlotById(localSlot.id) };
  }

  function flush() {
    const tasks = [];
    const flushedIds = new Set();
    for (const [localSlotId, timer] of timers) {
      clearTimeoutFn(timer);
      timers.delete(localSlotId);
      flushedIds.add(localSlotId);
      tasks.push(flushLocalSlot(localSlotId));
    }
    for (const [localSlotId, task] of inFlight) {
      if (!flushedIds.has(localSlotId)) tasks.push(task);
    }
    return Promise.all(tasks);
  }

  return {
    createNewGame,
    importLocalSlot,
    listCloudSaves,
    loadCloudSave,
    deleteCloudSave,
    continueActive,
    scheduleSave,
    flush,
    getState: () => ({ ...state }),
  };
}
