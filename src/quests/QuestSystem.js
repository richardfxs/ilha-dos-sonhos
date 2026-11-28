import { QUEST_CATALOG, QUEST_LIST } from './QuestCatalog.js';

/**
 * Sistema modular de missões secundárias regionais com integração ao
 * CombatSystem, ProgressionSystem, DialogueUI e SaveManager.
 */
export class QuestSystem {
  constructor(bus, progression = null) {
    this.bus = bus;
    this.progression = progression;
    // estado por questId: { status: 'active' | 'ready' | 'completed', progress: number }
    this.states = new Map();

    this.bus.on('combat:enemyDied', ({ enemy }) => {
      if (!enemy?.archetype?.id) return;
      this._onEnemyKilled(enemy.archetype.id, enemy);
    });
  }

  getQuestForNpc(npcId) {
    return QUEST_LIST.find((q) => q.giverNpcId === npcId) || null;
  }

  getState(questId) {
    return this.states.get(questId) || { status: 'available', progress: 0 };
  }

  acceptQuest(questId) {
    const def = QUEST_CATALOG[questId];
    if (!def) return false;
    const cur = this.getState(questId);
    if (cur.status !== 'available') return false;
    this.states.set(questId, { status: 'active', progress: 0 });
    this.bus.emit('quests:changed', this.serialize());
    return true;
  }

  completeQuest(questId, worldPos = null) {
    const def = QUEST_CATALOG[questId];
    if (!def) return false;
    const cur = this.getState(questId);
    if (cur.status !== 'ready') return false;
    this.states.set(questId, { status: 'completed', progress: def.requiredCount });
    if (this.progression && def.xpReward > 0) {
      this.progression.grantXp(def.xpReward, `quest:${def.id}`, worldPos);
    }
    this.bus.emit('quests:completed', { quest: def });
    this.bus.emit('quests:changed', this.serialize());
    return true;
  }

  _onEnemyKilled(archetypeId) {
    let changed = false;
    for (const [questId, st] of this.states.entries()) {
      if (st.status !== 'active') continue;
      const def = QUEST_CATALOG[questId];
      if (!def || !def.targetArchetypes.includes(archetypeId)) continue;
      st.progress = Math.min(def.requiredCount, st.progress + 1);
      if (st.progress >= def.requiredCount) {
        st.status = 'ready';
      }
      changed = true;
    }
    if (changed) {
      this.bus.emit('quests:changed', this.serialize());
    }
  }

  serialize() {
    const entries = {};
    for (const [id, st] of this.states.entries()) {
      entries[id] = { status: st.status, progress: st.progress };
    }
    return { entries };
  }

  restore(saved) {
    this.states.clear();
    if (!saved || typeof saved !== 'object' || !saved.entries) return;
    for (const [id, st] of Object.entries(saved.entries)) {
      const def = QUEST_CATALOG[id];
      if (!def || !st) continue;
      const status = st.status === 'completed' || st.status === 'ready' || st.status === 'active' ? st.status : 'active';
      const progress = Math.max(0, Math.min(def.requiredCount, Math.floor(Number(st.progress) || 0)));
      this.states.set(id, { status, progress });
    }
    this.bus.emit('quests:changed', this.serialize());
  }
}
