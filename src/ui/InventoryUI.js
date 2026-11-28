import {
  EQUIPMENT_SLOTS,
  EQUIPMENT_SLOT_ORDER,
  WEAPON_TYPES,
  ITEM_RARITIES,
  STAT_LABELS_PT,
  formatStatValue,
  canEquipItem,
  compareEquipment
} from '../items/EquipmentSchema.js';
import { FALLBACK_ITEM_ICON, getItemIcon } from '../items/ItemIconManifest.js';
import { resolveAssetUrl } from '../core/assetUrl.js';

const RESOLVED_FALLBACK_ICON = resolveAssetUrl(FALLBACK_ITEM_ICON);

const FILTER_TABS = [
  { id: 'all', label: 'Todos' },
  { id: 'weapon', label: 'Armas' },
  { id: 'armor', label: 'Armaduras' },
  { id: 'accessory', label: 'Acessórios' },
  { id: 'consumable', label: 'Consumíveis' },
  { id: 'material', label: 'Materiais' }
];

/**
 * Interface dark-fantasy de Inventário (grade de 40 slots, filtros, ordenação,
 * tooltips com comparação lado a lado) e Equipamento (10 slots sincronizados com
 * o protagonista 3D e o HeroPreviewStage) em pt-BR.
 */
export class InventoryUI {
  constructor(bus, inventorySystem, talentSystem, progressionSystem, heroViewer = null, thumbnailRenderer = null) {
    this.bus = bus;
    this.inventory = inventorySystem;
    this.talents = talentSystem;
    this.progression = progressionSystem;
    this.heroViewer = heroViewer;
    this.thumbnailRenderer = thumbnailRenderer;

    this.isOpen = false;
    this.activeFilter = 'all';

    this._mount();
    this._bindEvents();
  }

  _mount() {
    const root = document.getElementById('game-root') || document.body;

    this.overlay = document.createElement('div');
    this.overlay.id = 'inventory-overlay';
    this.overlay.className = 'inv-overlay hidden';
    this.overlay.innerHTML = `
      <div class="inv-window">
        <div class="inv-header">
          <div>
            <h2>Personagem &amp; Inventário</h2>
            <div class="inv-subtitle">Clique num item para equipar ou usar · Clique num slot equipado para remover</div>
          </div>
          <div class="inv-header-actions">
            <button type="button" id="inv-close" class="btn-mini" title="Fechar (ESC ou I)">✕</button>
          </div>
        </div>

        <div class="inv-body inv-body-3col">
          <!-- Coluna Esquerda: 10 Slots de Equipamento + Atributos -->
          <div class="inv-equip-col">
            <div class="inv-section-title">Equipamento (10 Slots)</div>
            <div id="inv-paperdoll" class="inv-paperdoll"></div>
            <div id="inv-sets" class="inv-sets"></div>
            <div class="inv-section-title">Atributos Totais</div>
            <div id="inv-stats-box" class="inv-stats-box"></div>
          </div>

          <!-- Coluna Central: Protagonista 3D ao Vivo (Sincronizado) -->
          <div class="inv-hero-col">
            <div class="inv-section-title">Herói</div>
            <div class="inv-hero-stage">
              <canvas id="inv-hero-canvas" class="inv-hero-canvas" width="230" height="350"></canvas>
              <div class="inv-hero-hint">Arraste para girar</div>
            </div>
          </div>

          <!-- Coluna Direita: Grade 40 Slots + Filtros + Ordenação -->
          <div class="inv-bag-col">
            <div class="inv-bag-toolbar">
              <div id="inv-filters" class="inv-filters">
                ${FILTER_TABS.map((t) => `<button type="button" class="inv-filter-btn ${t.id === 'all' ? 'active' : ''}" data-filter="${t.id}">${t.label}</button>`).join('')}
              </div>
              <div class="inv-sort-bar">
                <span id="inv-capacity" class="inv-capacity">0 / 40</span>
                <button type="button" class="btn-mini" data-sort="rarity" title="Ordenar por raridade">Raridade</button>
                <button type="button" class="btn-mini" data-sort="category" title="Ordenar por tipo">Tipo</button>
                <button type="button" class="btn-mini" data-sort="name" title="Ordenar por nome">A-Z</button>
              </div>
            </div>
            <div id="inv-grid" class="inv-grid"></div>
          </div>
        </div>
        <div id="inv-toast" class="inv-toast hidden"></div>
      </div>
      <div id="inv-tooltip" class="inv-tooltip hidden"></div>
    `;
    root.appendChild(this.overlay);

    this.paperdollEl = this.overlay.querySelector('#inv-paperdoll');
    this.setsEl = this.overlay.querySelector('#inv-sets');
    this.statsBoxEl = this.overlay.querySelector('#inv-stats-box');
    this.gridEl = this.overlay.querySelector('#inv-grid');
    this.capacityEl = this.overlay.querySelector('#inv-capacity');
    this.toastEl = this.overlay.querySelector('#inv-toast');
    this.tooltipEl = this.overlay.querySelector('#inv-tooltip');
    this.heroCanvas = this.overlay.querySelector('#inv-hero-canvas');
    if (this.heroViewer && this.heroCanvas) {
      this.heroViewer.attachCanvas(this.heroCanvas);
    }
  }

  _bindEvents() {
    for (const evt of ['pointerdown', 'mousedown', 'wheel']) {
      this.overlay.addEventListener(evt, (e) => e.stopPropagation());
    }

    this.overlay.querySelector('#inv-close').addEventListener('click', () => this.close());
    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) this.close();
    });
    this.bus.on('ui:modalOpening', ({ source } = {}) => {
      if (source !== 'inventory' && this.isOpen) this.close();
    });

    this.overlay.querySelector('#inv-filters').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-filter]');
      if (!btn) return;
      this.activeFilter = btn.dataset.filter;
      this.overlay.querySelectorAll('.inv-filter-btn').forEach((b) => b.classList.toggle('active', b === btn));
      this.render();
    });

    this.overlay.querySelectorAll('[data-sort]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.inventory.sortInventory(btn.dataset.sort);
      });
    });

    this.paperdollEl.addEventListener('click', (e) => {
      const slotEl = e.target.closest('[data-equip-slot]');
      if (!slotEl) return;
      const slotId = slotEl.dataset.equipSlot;
      const res = this.inventory.unequipSlot(slotId);
      if (res.ok) {
        this._showToast(`Desequipado: ${res.item.name}`);
        this.tooltipEl.classList.add('hidden');
      } else if (res.reason === 'inventory_full') {
        this._showToast('Inventário cheio para desequipar este item.');
      }
    });

    this.gridEl.addEventListener('click', (e) => {
      const cell = e.target.closest('[data-instance-id]');
      if (!cell) return;
      const id = cell.dataset.instanceId;
      const item = this.inventory.getItemByInstanceId(id);
      if (!item) return;

      if (item.category === 'consumable') {
        const res = this.inventory.useConsumable(id);
        if (res.ok) this._showToast(`Usado: ${item.name}`);
        else this._showToast('Não é necessário usar este consumível agora.');
        return;
      }

      if (item.slot) {
        const res = this.inventory.equipFromInventory(id);
        if (res.ok) {
          this._showToast(`Equipado: ${item.name}`);
          this.tooltipEl.classList.add('hidden');
        } else if (res.reason === 'requirements_not_met') {
          this._showToast(res.reasons.join(' · '));
        } else if (res.reason === 'inventory_full') {
          this._showToast('Inventário cheio para trocar equipamento de duas mãos.');
        }
      }
    });

    const onHover = (e) => {
      const equipSlotEl = e.target.closest('[data-equip-slot]');
      if (equipSlotEl) {
        const item = this.inventory.equipped[equipSlotEl.dataset.equipSlot];
        if (item) this._showTooltip(item, null, e.clientX, e.clientY, true);
        return;
      }
      const cell = e.target.closest('[data-instance-id]');
      if (cell) {
        const item = this.inventory.getItemByInstanceId(cell.dataset.instanceId);
        if (item) {
          const equippedCompare = item.slot ? this.inventory.equipped[item.slot] : null;
          this._showTooltip(item, equippedCompare, e.clientX, e.clientY, false);
        }
      }
    };

    this.overlay.addEventListener('pointerover', onHover);
    this.overlay.addEventListener('pointermove', (e) => {
      if (this.isOpen && !this.tooltipEl.classList.contains('hidden')) {
        this._positionTooltip(e.clientX, e.clientY);
      }
    });
    this.overlay.addEventListener('pointerout', (e) => {
      if (e.target.closest('[data-equip-slot]') || e.target.closest('[data-instance-id]')) {
        this.tooltipEl.classList.add('hidden');
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isOpen) this.close();
    });

    this.bus.on('inventory:changed', () => this.render());
    this.bus.on('equipment:changed', () => this.render());
    this.bus.on('talents:changed', () => this.render());
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  open() {
    this.bus.emit('ui:modalOpening', { source: 'inventory' });
    this.isOpen = true;
    this.overlay.classList.remove('hidden');
    this.render();
    this.heroViewer?.resume();
  }

  close() {
    this.isOpen = false;
    this.overlay.classList.add('hidden');
    this.tooltipEl.classList.add('hidden');
    this.heroViewer?.pause();
  }

  _showToast(msg) {
    this.toastEl.textContent = msg;
    this.toastEl.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => this.toastEl.classList.add('hidden'), 2000);
  }

  _resolveItemArtwork(item) {
    const tplId = item.templateId || item.id;
    const thumb = this.thumbnailRenderer?.getThumbnail(tplId);
    if (thumb) return thumb;
    if (this.thumbnailRenderer?.has3DModel(item)) {
      this.thumbnailRenderer.requestThumbnail(item, (id, dataUrl) => {
        if (!this.overlay) return;
        this.overlay.querySelectorAll(`img[data-tpl-icon="${id}"]`).forEach((img) => {
          img.src = dataUrl;
          img.classList.add('is-3d-art');
        });
      });
    }
    return resolveAssetUrl(item.icon || getItemIcon(tplId));
  }

  render() {
    if (!this.isOpen) return;

    // 1. Paperdoll (10 slots)
    this.paperdollEl.innerHTML = '';
    for (const slotId of EQUIPMENT_SLOT_ORDER) {
      const def = EQUIPMENT_SLOTS[slotId];
      const item = this.inventory.equipped[slotId];
      const rar = item ? (ITEM_RARITIES[item.rarity] || ITEM_RARITIES.common) : null;
      const div = document.createElement('button');
      div.type = 'button';
      div.className = `inv-eq-slot ${item ? 'filled' : 'empty'}`;
      div.dataset.equipSlot = slotId;
      if (rar) {
        div.style.borderColor = rar.color;
        div.style.background = rar.bg;
      }
      if (item) {
        const tplId = item.templateId || item.id;
        const iconSrc = this._resolveItemArtwork(item);
        const isArt = iconSrc.startsWith('data:') || iconSrc.endsWith('.png');
        div.innerHTML = `<img class="inv-item-icon ${isArt ? 'is-3d-art' : ''}" data-tpl-icon="${tplId}" src="${iconSrc}" width="34" height="34" alt="${item.name}" draggable="false" onerror="this.onerror=null;this.src='${RESOLVED_FALLBACK_ICON}'" /><span class="inv-eq-label">${def.label}</span>`;
      } else {
        div.innerHTML = `<span class="inv-eq-empty-name">${def.label}</span>`;
      }
      this.paperdollEl.appendChild(div);
    }

    // 2. Bônus de Conjuntos Ativos
    const sets = this.inventory.getActiveSetBonuses();
    this.setsEl.innerHTML = sets.length
      ? sets.map((s) => `<div class="inv-set-pill">✦ ${s.name} (${s.pieces} peças)</div>`).join('')
      : '';

    // 3. Atributos Totais (Talentos + Equipamentos)
    const d = this.talents?.getDerivedStats?.() || {};
    this.statsBoxEl.innerHTML = `
      <div><span>Dano Físico</span><b>${d.physicalDamage ?? 22}</b></div>
      <div><span>Poder Mágico</span><b>${d.magicPower ?? 10}</b></div>
      <div><span>Vida Máxima</span><b>${d.maxHp ?? 120}</b></div>
      <div><span>Mana Máxima</span><b>${d.maxMana ?? 50}</b></div>
      <div><span>Defesa Física</span><b>${d.physicalDefense ?? 0}</b></div>
      <div><span>Resist. Mágica</span><b>${d.magicResist ?? 4}</b></div>
      <div><span>Crítico</span><b>${Math.round((d.critChance ?? 0.05) * 100)}% (${Math.round((d.critMultiplier ?? 1.5) * 100)}%)</b></div>
      <div><span>Vel. Ataque</span><b>${(d.attackSpeed ?? 1.05).toFixed(2)}x</b></div>
      <div><span>Esquiva</span><b>${Math.round((d.evasionChance ?? 0) * 100)}%</b></div>
      <div><span>Red. Recarga</span><b>${Math.round((d.cooldownReductionPct ?? 0) * 100)}%</b></div>
    `;

    // 4. Grade de 40 slots do Inventário
    const filtered = this.inventory.items.filter((it) => {
      if (this.activeFilter === 'all') return true;
      if (this.activeFilter === 'weapon') return it.category === 'weapon' || it.category === 'shield';
      return it.category === this.activeFilter;
    });

    this.capacityEl.textContent = `${this.inventory.items.length} / ${this.inventory.capacity}`;
    this.gridEl.innerHTML = '';

    for (let i = 0; i < this.inventory.capacity; i++) {
      const item = filtered[i] || null;
      const cell = document.createElement('button');
      cell.type = 'button';
      if (item) {
        const rar = ITEM_RARITIES[item.rarity] || ITEM_RARITIES.common;
        cell.className = 'inv-cell filled';
        cell.dataset.instanceId = item.instanceId;
        cell.style.borderColor = rar.color;
        cell.style.background = rar.bg;
        const tplId = item.templateId || item.id;
        const iconSrc = this._resolveItemArtwork(item);
        const isArt = iconSrc.startsWith('data:') || iconSrc.endsWith('.png');
        cell.innerHTML = `
          <img class="inv-item-icon ${isArt ? 'is-3d-art' : ''}" data-tpl-icon="${tplId}" src="${iconSrc}" width="40" height="40" alt="${item.name}" draggable="false" onerror="this.onerror=null;this.src='${RESOLVED_FALLBACK_ICON}'" />
          ${(item.quantity || 1) > 1 ? `<span class="inv-cell-qty">x${item.quantity}</span>` : ''}
        `;
      } else {
        cell.className = 'inv-cell empty';
        cell.disabled = true;
      }
      this.gridEl.appendChild(cell);
    }
  }

  _showTooltip(item, equippedCompare, cx, cy, isEquipped) {
    const rar = ITEM_RARITIES[item.rarity] || ITEM_RARITIES.common;
    const slotLabel = item.slot ? (EQUIPMENT_SLOTS[item.slot]?.label || item.slot) : (item.category === 'consumable' ? 'Consumível' : 'Material');
    const weaponLabel = item.weaponType && WEAPON_TYPES[item.weaponType] ? ` · ${WEAPON_TYPES[item.weaponType].label}` : '';
    const check = item.slot ? canEquipItem(item, { level: this.progression?.level ?? 1 }) : { ok: true, reasons: [] };

    const statLines = Object.entries(item.stats || {})
      .filter(([, v]) => typeof v === 'number' && v !== 0)
      .map(([k, v]) => `<div>${STAT_LABELS_PT[k] || k}: <b>${formatStatValue(k, v)}</b></div>`)
      .join('');

    const affixLines = (item.affixes || [])
      .map((af) => {
        const parts = Object.entries(af.stats || {})
          .map(([k, v]) => `${STAT_LABELS_PT[k] || k} ${formatStatValue(k, v)}`)
          .join(', ');
        return `<div class="inv-tt-affix">✦ ${af.name}: ${parts}</div>`;
      })
      .join('');

    let compareHtml = '';
    if (!isEquipped && equippedCompare && item.slot) {
      const deltas = compareEquipment(item, equippedCompare);
      const rows = Object.entries(deltas).map(([k, v]) => {
        const cls = v > 0 ? 'pos' : 'neg';
        return `<div class="inv-cmp-row ${cls}">${STAT_LABELS_PT[k] || k}: <b>${formatStatValue(k, v)}</b></div>`;
      }).join('');
      if (rows) {
        compareHtml = `<div class="inv-tt-compare"><div class="inv-tt-cmp-title">Comparação vs. ${equippedCompare.name}:</div>${rows}</div>`;
      }
    }

    const hint = isEquipped
      ? 'Clique para desequipar'
      : item.category === 'consumable'
        ? 'Clique para usar'
        : item.slot
          ? (check.ok ? 'Clique para equipar' : check.reasons.join(' · '))
          : 'Material de forja / alquimia';

    this.tooltipEl.innerHTML = `
      <div class="inv-tt-name" style="color:${rar.color}">${item.name}</div>
      <div class="inv-tt-meta">${rar.label} · ${slotLabel}${weaponLabel}${item.minLevel > 1 ? ` · Nv. ${item.minLevel}` : ''}</div>
      ${item.description ? `<div class="inv-tt-desc">${item.description}</div>` : ''}
      ${statLines ? `<div class="inv-tt-stats">${statLines}</div>` : ''}
      ${affixLines ? `<div class="inv-tt-affixes">${affixLines}</div>` : ''}
      ${compareHtml}
      <div class="inv-tt-hint ${check.ok ? '' : 'err'}">${hint}</div>
    `;
    this.tooltipEl.classList.remove('hidden');
    this._positionTooltip(cx, cy);
  }

  _positionTooltip(cx, cy) {
    const pad = 14;
    const w = this.tooltipEl.offsetWidth || 280;
    const h = this.tooltipEl.offsetHeight || 160;
    const left = Math.min(window.innerWidth - w - pad, cx + 16);
    const top = Math.min(window.innerHeight - h - pad, cy + 16);
    this.tooltipEl.style.left = `${Math.max(pad, left)}px`;
    this.tooltipEl.style.top = `${Math.max(pad, top)}px`;
  }
}
