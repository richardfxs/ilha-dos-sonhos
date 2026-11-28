import { PROGRESSION_CONFIG, getXpForNextLevel } from '../progression/ProgressionConfig.js';
import { SKILL_SLOT_KEYS } from '../skills/ActiveSkillRegistry.js';

/**
 * Persistência versionada da progressão do personagem (nível, XP, pontos de talento,
 * talentos alocados e habilidades equipadas em Q/W/E/R).
 *
 * Estrutura modular preparada para seções futuras (inventário, equipamentos,
 * missões e aparência) sem implementá-las agora.
 */

export const SAVE_STORAGE_KEY = 'ilha_dos_sonhos_save';
export const SAVE_SCHEMA_VERSION = 2;
export const LEGACY_SKILL_SLOTS_KEY = 'ilha_dos_sonhos_skill_slots_v1';
const CORRUPT_BACKUP_KEY = 'ilha_dos_sonhos_save_corrupt_backup';
const AUTOSAVE_DEBOUNCE_MS = 750;

// Seções reservadas para sistemas futuros; preservadas intactas entre salvamentos.
const FUTURE_SECTIONS = ['quests', 'appearance'];

// Migrações sequenciais: MIGRATIONS[n] converte um save da versão n para n + 1.
const MIGRATIONS = {
  1: (data) => ({
    ...data,
    version: 2,
    inventory: data.inventory ?? null,
    equipment: data.equipment ?? null
  })
};

function getStorage() {
  try {
    return globalThis.window?.localStorage ?? null;
  } catch {
    return null;
  }
}

function isNonNegInt(v) {
  return Number.isInteger(v) && v >= 0;
}

/** Calcula nível e XP restante a partir do XP total, seguindo a curva existente. */
function levelFromTotalXp(totalXp) {
  let level = PROGRESSION_CONFIG.startingLevel;
  let remaining = Math.max(0, Math.floor(totalXp));
  while (level < PROGRESSION_CONFIG.maxLevel) {
    const need = getXpForNextLevel(level);
    if (need <= 0 || remaining < need) break;
    remaining -= need;
    level++;
  }
  return { level, currentXp: level >= PROGRESSION_CONFIG.maxLevel ? 0 : remaining };
}

/** XP total mínimo para alcançar um nível (soma da curva). */
function minTotalXpForLevel(level) {
  let sum = 0;
  for (let l = PROGRESSION_CONFIG.startingLevel; l < level; l++) sum += getXpForNextLevel(l);
  return sum;
}

export class SaveManager {
  constructor(bus, { progression, talents, inventory = null }) {
    this.bus = bus;
    this.progression = progression;
    this.talents = talents;
    this.inventory = inventory;
    this.skills = null;

    this._autosaveEnabled = false;
    this._writeBlocked = false;
    this._saveTimer = null;
    this._extraSections = {};
    this.lastLoadReport = null;
  }

  // ---------------------------------------------------------------------------
  // Carregamento
  // ---------------------------------------------------------------------------

  _readRaw() {
    const storage = getStorage();
    if (!storage) return { status: 'no_storage', data: null };
    let raw = null;
    try {
      raw = storage.getItem(SAVE_STORAGE_KEY);
    } catch {
      return { status: 'no_storage', data: null };
    }
    if (!raw) return { status: 'empty', data: null };
    try {
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('formato inválido');
      return { status: 'ok', data };
    } catch {
      try { storage.setItem(CORRUPT_BACKUP_KEY, raw); } catch { /* ignora */ }
      return { status: 'corrupt', data: null };
    }
  }

  _migrate(data) {
    let version = Number.isInteger(data.version) ? data.version : 0;
    let out = data;
    if (version === 0) {
      // Saves sem versão: trata como v1 se possuir a seção esperada.
      out = { ...data, version: 1 };
      version = 1;
    }
    while (version < SAVE_SCHEMA_VERSION) {
      const step = MIGRATIONS[version];
      if (!step) break;
      out = step(out);
      version = out.version;
    }
    return out;
  }

  _readLegacySkillSlots() {
    const storage = getStorage();
    try {
      const raw = storage?.getItem(LEGACY_SKILL_SLOTS_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  /**
   * Restaura progressão e talentos ANTES da inicialização do SkillSystem.
   * Retorna os slots salvos (ainda não validados) para o SkillSystem validar
   * contra os talentos já restaurados.
   */
  loadAndRestoreCharacter() {
    const report = { status: 'new_game', warnings: [], droppedTalents: [], migratedLegacySlots: false };
    const read = this._readRaw();
    let data = null;

    if (read.status === 'corrupt') {
      report.status = 'corrupt';
      report.warnings.push('Save corrompido: backup preservado e novo jogo iniciado.');
    } else if (read.status === 'ok') {
      data = read.data;
      if (Number.isInteger(data.version) && data.version > SAVE_SCHEMA_VERSION) {
        // Save de versão futura: não sobrescrever para não perder dados.
        this._writeBlocked = true;
        report.status = 'future_version';
        report.warnings.push(`Save v${data.version} é mais novo que o suportado (v${SAVE_SCHEMA_VERSION}); salvamento desativado.`);
        data = null;
      } else {
        data = this._migrate(data);
        report.status = 'loaded';
      }
    }

    // Preserva seções futuras/desconhecidas sem interpretá-las
    if (data) {
      for (const key of FUTURE_SECTIONS) {
        if (data[key] !== undefined) this._extraSections[key] = data[key];
      }
    }

    const character = data?.character && typeof data.character === 'object' ? data.character : {};
    this._restoreProgressionAndTalents(character, report);

    // Restaura inventário e equipamentos se presentes no save (v2+)
    if (this.inventory && data && (data.inventory || data.equipment)) {
      this.inventory.restoreState({
        items: Array.isArray(data.inventory?.items) ? data.inventory.items : [],
        equipped: data.equipment && typeof data.equipment === 'object' ? data.equipment : {}
      });
    }

    let slots = Array.isArray(character.skills?.slots) ? character.skills.slots : null;
    if (!slots && !data) {
      const legacy = this._readLegacySkillSlots();
      if (legacy) {
        slots = legacy;
        report.migratedLegacySlots = true;
      }
    }

    this.lastLoadReport = report;
    if (report.warnings.length) console.warn('[SaveManager]', report.warnings.join(' | '));
    return { skillSlots: slots, report };
  }

  _restoreProgressionAndTalents(character, report) {
    const p = character.progression && typeof character.progression === 'object' ? character.progression : {};
    const maxLevel = PROGRESSION_CONFIG.maxLevel;

    // --- Nível / XP (cada campo validado individualmente) ---
    let level = null;
    if (Number.isInteger(p.level) && p.level >= PROGRESSION_CONFIG.startingLevel && p.level <= maxLevel) {
      level = p.level;
    }
    const savedTotal = isNonNegInt(p.totalXp) ? p.totalXp : null;

    if (level === null && savedTotal !== null) {
      const derived = levelFromTotalXp(savedTotal);
      level = derived.level;
      report.warnings.push('Nível inválido reconstruído a partir do XP total.');
    }
    if (level === null) level = PROGRESSION_CONFIG.startingLevel;

    const xpToNext = getXpForNextLevel(level);
    let currentXp = isNonNegInt(p.currentXp) ? p.currentXp : 0;
    if (level >= maxLevel) currentXp = 0;
    else if (currentXp >= xpToNext) currentXp = Math.max(0, xpToNext - 1);

    const minTotal = minTotalXpForLevel(level) + currentXp;
    const totalXp = savedTotal !== null ? Math.max(savedTotal, minTotal) : minTotal;

    // --- Talentos: reaplicados respeitando conexões, requisitos e orçamento de pontos ---
    const earnedPoints = Math.max(0, (level - PROGRESSION_CONFIG.startingLevel) * PROGRESSION_CONFIG.talentPointsPerLevel);
    const savedIds = Array.isArray(character.talents?.allocatedIds)
      ? character.talents.allocatedIds.filter((id) => typeof id === 'string')
      : [];
    const restore = this.talents.restoreAllocations(savedIds, earnedPoints);
    if (restore.droppedIds.length) {
      report.droppedTalents = restore.droppedIds;
      report.warnings.push(`Talentos inválidos descartados: ${restore.droppedIds.join(', ')}`);
    }

    // Pontos disponíveis = ganhos pelo nível − gastos (impede duplicação ou valores negativos)
    const availableTalentPoints = Math.max(0, earnedPoints - restore.spent);
    if (isNonNegInt(p.availableTalentPoints) && p.availableTalentPoints !== availableTalentPoints) {
      report.warnings.push('Pontos de talento ajustados para o valor consistente com nível e talentos.');
    }

    this.progression.restoreState({ level, currentXp, totalXp, availableTalentPoints });
    this.talents.notifyRestored();
  }

  // ---------------------------------------------------------------------------
  // Salvamento automático
  // ---------------------------------------------------------------------------

  attachSkills(skillSystem) {
    this.skills = skillSystem;
  }

  attachInventory(inventorySystem) {
    this.inventory = inventorySystem;
  }

  attachQuests(questSystem) {
    this.quests = questSystem;
    if (this._extraSections?.quests) {
      this.quests.restore(this._extraSections.quests);
    }
  }

  enableAutoSave() {
    if (this._autosaveEnabled) return;
    this._autosaveEnabled = true;
    const schedule = () => this.scheduleSave();
    this.bus.on('progression:changed', schedule);
    this.bus.on('talents:changed', schedule);
    this.bus.on('skills:changed', schedule);
    this.bus.on('inventory:changed', schedule);
    this.bus.on('equipment:changed', schedule);
    this.bus.on('quests:changed', schedule);

    const flush = () => this.flush();
    globalThis.window?.addEventListener?.('beforeunload', flush);
    globalThis.window?.addEventListener?.('pagehide', flush);
    globalThis.document?.addEventListener?.('visibilitychange', () => {
      if (globalThis.document.visibilityState === 'hidden') flush();
    });

    // Persiste imediatamente dados migrados/validados
    this.scheduleSave();
  }

  scheduleSave() {
    if (!this._autosaveEnabled || this._writeBlocked) return;
    if (this._saveTimer) clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => {
      this._saveTimer = null;
      this.saveNow();
    }, AUTOSAVE_DEBOUNCE_MS);
  }

  flush() {
    if (this._saveTimer) {
      clearTimeout(this._saveTimer);
      this._saveTimer = null;
      this.saveNow();
    }
  }

  buildSnapshot() {
    const prog = this.progression.getState();
    const startIds = new Set(
      this.talents.nodes.filter((n) => n.nodeType === 'start').map((n) => n.id)
    );
    const allocatedIds = [...this.talents.allocatedIds].filter((id) => !startIds.has(id));
    const slots = this.skills
      ? SKILL_SLOT_KEYS.map((_, i) => this.skills.slots[i] ?? null)
      : [null, null, null, null];

    const invExport = this.inventory?.exportSaveState?.();

    return {
      version: SAVE_SCHEMA_VERSION,
      savedAt: new Date().toISOString(),
      character: {
        progression: {
          level: prog.level,
          currentXp: prog.currentXp,
          xpToNextLevel: prog.xpToNextLevel,
          totalXp: prog.totalXp,
          availableTalentPoints: prog.availableTalentPoints
        },
        talents: { allocatedIds },
        skills: { slots }
      },
      inventory: invExport ? { capacity: invExport.capacity, items: invExport.items } : null,
      equipment: invExport ? invExport.equipped : null,
      ...this._extraSections,
      ...(this.quests ? { quests: this.quests.serialize() } : {})
    };
  }

  saveNow() {
    if (this._writeBlocked) return false;
    const storage = getStorage();
    if (!storage) return false;
    try {
      storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(this.buildSnapshot()));
      // Chave legada substituída pelo save unificado
      storage.removeItem(LEGACY_SKILL_SLOTS_KEY);
      return true;
    } catch (err) {
      console.warn('[SaveManager] Falha ao salvar progresso:', err);
      return false;
    }
  }
}
