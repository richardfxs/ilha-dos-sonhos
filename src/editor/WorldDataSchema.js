/**
 * Formato de dados não-destrutivo do Editor de Mundo de Ilha dos Sonhos.
 *
 * - Usa chave dedicada no localStorage ('ilha_dos_sonhos_world_editor_v1'),
 *   totalmente isolada do save de progresso do jogador ('ilha_dos_sonhos_save').
 * - Salva objetos como dados estruturados (nunca hardcoded em JS).
 * - Reserva camadas futuras (terreno, materiais, estradas, rios, pontes,
 *   vegetação, assentamentos, POIs, spawns de monstros e NPCs).
 */

export const WORLD_DATA_SCHEMA_ID = 'ilha-dos-sonhos-world-data';
export const WORLD_DATA_VERSION = 2;
export const WORLD_EDITOR_STORAGE_KEY = 'ilha_dos_sonhos_world_editor_v1';

export function createEmptyWorldData() {
  return {
    schema: WORLD_DATA_SCHEMA_ID,
    version: WORLD_DATA_VERSION,
    savedAt: new Date().toISOString(),
    metadata: {
      worldName: 'Ilha dos Sonhos',
      author: '',
      notes: '',
      baseWorldVersion: 0
    },
    placements: [],
    // Camadas de terreno, materiais e expansão futura
    layers: {
      terrainEdits: [],
      terrainMaterials: [],
      roads: [],
      rivers: [],
      bridges: [],
      vegetationBrushes: [],
      settlements: [],
      pois: [],
      monsterSpawns: [],
      npcSpawns: []
    }
  };
}

export function generatePlacementId() {
  const rand = Math.random().toString(36).slice(2, 8);
  return `plc_${Date.now().toString(36)}_${rand}`;
}

export function normalizeVec3(arr, fallback = [0, 0, 0]) {
  if (!Array.isArray(arr) || arr.length < 3) return [...fallback];
  return [
    Number.isFinite(Number(arr[0])) ? Number(arr[0]) : fallback[0],
    Number.isFinite(Number(arr[1])) ? Number(arr[1]) : fallback[1],
    Number.isFinite(Number(arr[2])) ? Number(arr[2]) : fallback[2]
  ];
}

export function normalizePlacementRecord(raw) {
  if (!raw || typeof raw !== 'object' || !raw.assetId) return null;
  const col = raw.collision && typeof raw.collision === 'object' ? raw.collision : {};
  const mat = raw.materialOverrides && typeof raw.materialOverrides === 'object' ? raw.materialOverrides : {};
  const meta = raw.metadata && typeof raw.metadata === 'object' ? raw.metadata : {};

  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id : generatePlacementId(),
    assetId: String(raw.assetId),
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name : String(raw.assetId),
    category: typeof raw.category === 'string' ? raw.category : 'misc',
    source: 'authored',
    position: normalizeVec3(raw.position, [0, 0, 0]),
    rotation: normalizeVec3(raw.rotation, [0, 0, 0]),
    scale: normalizeVec3(raw.scale, [1, 1, 1]),
    visible: raw.visible !== false,
    materialOverrides: {
      tintHex: typeof mat.tintHex === 'string' && mat.tintHex ? mat.tintHex : null,
      roughness: mat.roughness !== null && mat.roughness !== undefined && Number.isFinite(Number(mat.roughness))
        ? Number(mat.roughness)
        : null,
      metalness: mat.metalness !== null && mat.metalness !== undefined && Number.isFinite(Number(mat.metalness))
        ? Number(mat.metalness)
        : null,
      tintMode: typeof mat.tintMode === 'string' && mat.tintMode ? mat.tintMode : null
    },
    collision: {
      enabled: Boolean(col.enabled),
      shape: col.shape === 'circle' || col.shape === 'none' ? col.shape : 'box',
      radius: Number.isFinite(Number(col.radius)) ? Math.max(0.1, Number(col.radius)) : 1.5,
      halfW: Number.isFinite(Number(col.halfW)) ? Math.max(0.1, Number(col.halfW)) : 1.5,
      halfD: Number.isFinite(Number(col.halfD)) ? Math.max(0.1, Number(col.halfD)) : 1.5
    },
    metadata: {
      region: typeof meta.region === 'string' ? meta.region : '',
      tags: Array.isArray(meta.tags) ? meta.tags.map(String) : [],
      notes: typeof meta.notes === 'string' ? meta.notes : '',
      license: typeof meta.license === 'string' ? meta.license : '',
      attribution: typeof meta.attribution === 'string' ? meta.attribution : ''
    }
  };
}

export function validateWorldData(raw) {
  const base = createEmptyWorldData();
  if (!raw || typeof raw !== 'object') return base;

  const placements = [];
  if (Array.isArray(raw.placements)) {
    const seen = new Set();
    for (const item of raw.placements) {
      const norm = normalizePlacementRecord(item);
      if (!norm) continue;
      if (seen.has(norm.id)) norm.id = generatePlacementId();
      seen.add(norm.id);
      placements.push(norm);
    }
  }

  return {
    schema: WORLD_DATA_SCHEMA_ID,
    version: WORLD_DATA_VERSION,
    savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : new Date().toISOString(),
    metadata: {
      ...base.metadata,
      ...(raw.metadata && typeof raw.metadata === 'object' ? raw.metadata : {})
    },
    placements,
    layers: {
      ...base.layers,
      ...(raw.layers && typeof raw.layers === 'object' ? raw.layers : {})
    }
  };
}

export function saveWorldDataToStorage(worldData) {
  const payload = validateWorldData({
    ...worldData,
    savedAt: new Date().toISOString()
  });
  localStorage.setItem(WORLD_EDITOR_STORAGE_KEY, JSON.stringify(payload));
  return payload;
}

export function loadWorldDataFromStorage() {
  const rawStr = localStorage.getItem(WORLD_EDITOR_STORAGE_KEY);
  if (!rawStr) return null;
  try {
    const parsed = JSON.parse(rawStr);
    return validateWorldData(parsed);
  } catch (err) {
    console.warn('[WorldEditor] Falha ao ler dados salvos do editor:', err);
    return null;
  }
}
