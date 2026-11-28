import {
  EQUIPMENT_SLOTS,
  EQUIPMENT_SLOT_ORDER,
  WEAPON_TYPES,
  ITEM_RARITIES,
  isItemAllowedInSlot,
  canEquipItem,
  computeEquipmentDerivedStats,
  computeSetBonuses
} from './EquipmentSchema.js';
import { ITEM_CATALOG, createItemInstance } from './ItemCatalog.js';

export const DEFAULT_INVENTORY_CAPACITY = 40;

/**
 * Sistema modular de Inventário (grade de 40 espaços, pilhas de consumíveis/materiais,
 * ordenação, filtros) e 10 slots de Equipamento integrados ao combate, HUD e SaveManager.
 *
 * O personagem inicia em roupas comuns (nenhum equipamento de desenvolvimento pré-equipado).
 */
export class InventorySystem {
  constructor(bus, progressionSystem = null, combatSystem = null) {
    this.bus = bus;
    this.progression = progressionSystem;
    this.combat = combatSystem;

    this.capacity = DEFAULT_INVENTORY_CAPACITY;
    this.items = []; // Array de instâncias de itens
    this.equipped = {};
    for (const slot of EQUIPMENT_SLOT_ORDER) {
      this.equipped[slot] = null;
    }

    this.equipmentStats = {};
    this._initializedFromSave = false;
  }

  init() {
    if (!this._initializedFromSave && this.items.length === 0 && Object.values(this.equipped).every((v) => !v)) {
      this._grantStarterPouch();
    }
    this._recomputeEquipmentStats();
    this._emitInventoryChanged();
    this._emitEquipmentChanged();
  }

  /**
   * Fornece itens iniciais DENTRO do inventário (mochila) mantendo o herói em roupas comuns,
   * permitindo testar equipar/desequipar armas, armaduras e poções imediatamente.
   */
  _grantStarterPouch() {
    const starter = [
      { id: 'con_potion_hp', qty: 3 },
      { id: 'con_potion_mana', qty: 2 },
      { id: 'wpn_sword_iron', qty: 1, rarity: 'common' },
      { id: 'shd_heater', qty: 1, rarity: 'common' },
      { id: 'arm_ranger_hood', qty: 1, rarity: 'magic' },
      { id: 'arm_ranger_chest', qty: 1, rarity: 'magic' },
      { id: 'arm_ranger_gloves', qty: 1, rarity: 'common' },
      { id: 'arm_ranger_boots', qty: 1, rarity: 'common' },
      { id: 'acc_ring_1', qty: 1, rarity: 'common' },
      { id: 'acc_amulet_1', qty: 1, rarity: 'common' }
    ];
    for (const entry of starter) {
      const inst = createItemInstance(entry.id, { quantity: entry.qty, rarity: entry.rarity });
      if (inst) this.items.push(inst);
    }
  }

  getEquippedMap() {
    return { ...this.equipped };
  }

  getEquipmentDerivedStats() {
    return { ...this.equipmentStats };
  }

  getActiveSetBonuses() {
    return computeSetBonuses(this.equipped);
  }

  getConsumables() {
    return this.items.filter((it) => it.category === 'consumable' && (it.quantity || 1) > 0);
  }

  getItemByInstanceId(instanceId) {
    return this.items.find((it) => it.instanceId === instanceId) || null;
  }

  isFullFor(templateOrItem) {
    if (!templateOrItem) return true;
    const maxStack = templateOrItem.maxStack || 1;
    if (maxStack > 1) {
      const existing = this.items.find(
        (it) => it.templateId === (templateOrItem.templateId || templateOrItem.id) && (it.quantity || 1) < maxStack
      );
      if (existing) return false;
    }
    return this.items.length >= this.capacity;
  }

  addItem(itemInstance) {
    if (!itemInstance || !itemInstance.templateId) {
      return { ok: false, reason: 'invalid_item' };
    }
    // Evita duplicação de instanceId
    if (this._hasInstanceId(itemInstance.instanceId)) {
      return { ok: false, reason: 'duplicate_instance' };
    }

    const maxStack = itemInstance.maxStack || 1;
    let remaining = Math.max(1, Math.floor(itemInstance.quantity || 1));

    if (maxStack > 1) {
      for (const existing of this.items) {
        if (existing.templateId !== itemInstance.templateId) continue;
        const space = maxStack - (existing.quantity || 1);
        if (space <= 0) continue;
        const add = Math.min(space, remaining);
        existing.quantity = (existing.quantity || 1) + add;
        remaining -= add;
        if (remaining <= 0) break;
      }
      if (remaining <= 0) {
        this._emitInventoryChanged();
        return { ok: true, stacked: true };
      }
    }

    if (this.items.length >= this.capacity) {
      this.bus.emit('inventory:full', { item: itemInstance });
      return { ok: false, reason: 'inventory_full' };
    }

    const toPush = { ...itemInstance, quantity: remaining };
    this.items.push(toPush);
    this._emitInventoryChanged();
    return { ok: true, item: toPush };
  }

  removeItem(instanceId, count = 1) {
    const idx = this.items.findIndex((it) => it.instanceId === instanceId);
    if (idx === -1) return false;
    const item = this.items[idx];
    const qty = item.quantity || 1;
    if (qty > count) {
      item.quantity = qty - count;
    } else {
      this.items.splice(idx, 1);
    }
    this._emitInventoryChanged();
    return true;
  }

  equipFromInventory(instanceId, preferredSlot = null) {
    const idx = this.items.findIndex((it) => it.instanceId === instanceId);
    if (idx === -1) return { ok: false, reason: 'not_found' };
    const item = this.items[idx];

    const charState = { level: this.progression?.level ?? 1 };
    const check = canEquipItem(item, charState);
    if (!check.ok) return { ok: false, reason: 'requirements_not_met', reasons: check.reasons };

    let slotId = preferredSlot || item.slot;
    if ((item.slot === 'ring1' || item.slot === 'ring2') && !preferredSlot) {
      slotId = !this.equipped.ring1 ? 'ring1' : (!this.equipped.ring2 ? 'ring2' : 'ring1');
    }
    if (!isItemAllowedInSlot(item, slotId)) {
      return { ok: false, reason: 'slot_mismatch' };
    }

    const isTwoHanded = slotId === 'mainHand' && WEAPON_TYPES[item.weaponType]?.twoHanded;
    const prevMain = this.equipped.mainHand;
    const prevOff = this.equipped.offHand;

    // Arma de duas mãos desocupa a mão secundária com segurança
    if (isTwoHanded && prevOff && prevMain && this.items.length >= this.capacity) {
      return { ok: false, reason: 'inventory_full' };
    }
    // Equipar na mão secundária enquanto usa arma de duas mãos desocupa mainHand
    const mainIsTwoHanded = slotId === 'offHand' && prevMain && WEAPON_TYPES[prevMain.weaponType]?.twoHanded;
    if (mainIsTwoHanded && prevOff && this.items.length >= this.capacity) {
      return { ok: false, reason: 'inventory_full' };
    }

    const prevInSlot = this.equipped[slotId];
    this.items.splice(idx, 1);
    this.equipped[slotId] = item;

    if (prevInSlot) {
      this.items.splice(idx, 0, prevInSlot);
    }
    if (isTwoHanded && prevOff) {
      this.equipped.offHand = null;
      this.items.push(prevOff);
    }
    if (mainIsTwoHanded && prevMain) {
      this.equipped.mainHand = null;
      this.items.push(prevMain);
    }

    this._recomputeEquipmentStats();
    this._emitInventoryChanged();
    this._emitEquipmentChanged(slotId);
    return { ok: true, slotId, item };
  }

  unequipSlot(slotId) {
    if (!EQUIPMENT_SLOTS[slotId]) return { ok: false, reason: 'invalid_slot' };
    const item = this.equipped[slotId];
    if (!item) return { ok: false, reason: 'empty_slot' };
    if (this.items.length >= this.capacity) {
      this.bus.emit('inventory:full', { item });
      return { ok: false, reason: 'inventory_full' };
    }

    this.equipped[slotId] = null;
    this.items.push(item);
    this._recomputeEquipmentStats();
    this._emitInventoryChanged();
    this._emitEquipmentChanged(slotId);
    return { ok: true, slotId, item };
  }

  useConsumable(instanceId) {
    const item = this.getItemByInstanceId(instanceId);
    if (!item || item.category !== 'consumable') return { ok: false, reason: 'not_consumable' };

    const stats = item.stats || {};
    let effectApplied = false;
    if (stats.healHp > 0 && this.combat) {
      const ps = this.combat.playerState;
      if (ps.alive && ps.hp < ps.maxHp) {
        this.combat.healPlayer(stats.healHp);
        effectApplied = true;
      }
    }
    if (stats.restoreMana > 0) {
      this.bus.emit('player:restoreMana', { amount: stats.restoreMana });
      effectApplied = true;
    }
    if (stats.cleanse > 0) {
      this.bus.emit('player:cleanse', {});
      effectApplied = true;
    }
    if (!effectApplied) {
      return { ok: false, reason: 'no_effect_needed' };
    }

    this.removeItem(instanceId, 1);
    this.bus.emit('inventory:consumableUsed', { item });
    return { ok: true, item };
  }

  useConsumableByQuickSlot(slotIndex) {
    const consumables = this.getConsumables();
    const target = consumables[slotIndex];
    if (!target) return { ok: false, reason: 'empty_quick_slot' };
    return this.useConsumable(target.instanceId);
  }

  sortInventory(mode = 'rarity') {
    const catOrder = { weapon: 1, shield: 2, armor: 3, accessory: 4, consumable: 5, material: 6 };
    this.items.sort((a, b) => {
      if (mode === 'rarity') {
        const ra = ITEM_RARITIES[a.rarity]?.order || 0;
        const rb = ITEM_RARITIES[b.rarity]?.order || 0;
        if (rb !== ra) return rb - ra;
      } else if (mode === 'category') {
        const ca = catOrder[a.category] || 99;
        const cb = catOrder[b.category] || 99;
        if (ca !== cb) return ca - cb;
      } else if (mode === 'level') {
        if ((b.minLevel || 1) !== (a.minLevel || 1)) return (b.minLevel || 1) - (a.minLevel || 1);
      }
      return (a.name || '').localeCompare(b.name || '', 'pt-BR');
    });
    this._emitInventoryChanged();
  }

  _hasInstanceId(id) {
    if (!id) return false;
    if (this.items.some((it) => it.instanceId === id)) return true;
    return Object.values(this.equipped).some((it) => it?.instanceId === id);
  }

  _recomputeEquipmentStats() {
    this.equipmentStats = computeEquipmentDerivedStats(this.equipped);
  }

  /**
   * Restaura inventário e slots equipados validados pelo SaveManager, sem duplicar instanceIds.
   */
  restoreState({ items = [], equipped = {} } = {}) {
    this._initializedFromSave = true;
    const seenIds = new Set();
    const sanitizeItem = (raw) => {
      if (!raw || typeof raw !== 'object') return null;
      const tpl = ITEM_CATALOG[raw.templateId];
      if (!tpl) return null;
      const instanceId = typeof raw.instanceId === 'string' && raw.instanceId.length > 0
        ? raw.instanceId
        : null;
      if (!instanceId || seenIds.has(instanceId)) return null;
      seenIds.add(instanceId);

      const rarity = ITEM_RARITIES[raw.rarity] ? raw.rarity : tpl.rarity;
      const maxStack = tpl.maxStack || 1;
      const qty = Math.max(1, Math.min(maxStack, Math.floor(raw.quantity || 1)));
      const affixes = Array.isArray(raw.affixes)
        ? raw.affixes.filter((a) => a && typeof a.name === 'string' && a.stats && typeof a.stats === 'object')
        : [];

      return {
        ...tpl,
        templateId: tpl.id,
        instanceId,
        rarity,
        name: typeof raw.name === 'string' && raw.name.length > 0 ? raw.name : tpl.name,
        quantity: qty,
        itemLevel: Number.isInteger(raw.itemLevel) && raw.itemLevel > 0 ? raw.itemLevel : (tpl.minLevel || 1),
        stats: raw.stats && typeof raw.stats === 'object' ? { ...raw.stats } : { ...tpl.stats },
        affixes,
        seed: typeof raw.seed === 'number' ? raw.seed : null
      };
    };

    const nextEquipped = {};
    for (const slot of EQUIPMENT_SLOT_ORDER) {
      const candidate = sanitizeItem(equipped?.[slot]);
      nextEquipped[slot] = candidate && isItemAllowedInSlot(candidate, slot) ? candidate : null;
    }

    const nextItems = [];
    for (const raw of Array.isArray(items) ? items : []) {
      if (nextItems.length >= this.capacity) break;
      const clean = sanitizeItem(raw);
      if (clean) nextItems.push(clean);
    }

    this.equipped = nextEquipped;
    this.items = nextItems;
    this._recomputeEquipmentStats();
    this._emitInventoryChanged();
    this._emitEquipmentChanged(null);
  }

  exportSaveState() {
    const serialize = (it) => {
      if (!it) return null;
      return {
        instanceId: it.instanceId,
        templateId: it.templateId || it.id,
        name: it.name,
        rarity: it.rarity,
        quantity: it.quantity || 1,
        itemLevel: it.itemLevel || it.minLevel || 1,
        stats: { ...(it.stats || {}) },
        affixes: Array.isArray(it.affixes) ? it.affixes.map((a) => ({ name: a.name, stats: { ...a.stats } })) : [],
        seed: it.seed ?? null
      };
    };

    const equipped = {};
    for (const slot of EQUIPMENT_SLOT_ORDER) {
      equipped[slot] = serialize(this.equipped[slot]);
    }
    return {
      capacity: this.capacity,
      items: this.items.map(serialize),
      equipped
    };
  }

  getState() {
    return {
      capacity: this.capacity,
      usedSlots: this.items.length,
      items: [...this.items],
      equipped: this.getEquippedMap(),
      equipmentStats: this.getEquipmentDerivedStats(),
      setBonuses: this.getActiveSetBonuses()
    };
  }

  _emitInventoryChanged() {
    this.bus.emit('inventory:changed', this.getState());
  }

  _emitEquipmentChanged(changedSlot = null) {
    this.bus.emit('equipment:changed', {
      changedSlot,
      ...this.getState()
    });
  }
}
