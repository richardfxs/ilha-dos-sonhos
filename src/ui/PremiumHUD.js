import { ITEM_RARITIES } from '../items/EquipmentSchema.js';

/**
 * HUD Premium Dark-Fantasy estilo Action RPG (Diablo / Path of Exile) em pt-BR.
 * Unifica Orbe de Vida, Orbe de Mana/Recurso, Barra de XP + Nível, Slots Q/W/E/R,
 * 3 Atalhos de Poções (1/2/3), Indicadores de Status, Atalhos (I / P / T / J),
 * Painel de Objetivos e Notificações de Saque sem obstruir o mundo 3D.
 */
import { resolveAssetUrl } from '../core/assetUrl.js';

export class PremiumHUD {
  constructor(bus, { combat, progression, talents, inventory, skillBarUI, inventoryUI, talentTreeUI, thumbnailRenderer = null }) {
    this.bus = bus;
    this.combat = combat;
    this.progression = progression;
    this.talents = talents;
    this.inventory = inventory;
    this.skillBarUI = skillBarUI;
    this.inventoryUI = inventoryUI;
    this.talentTreeUI = talentTreeUI;
    this.thumbnailRenderer = thumbnailRenderer;

    this.currentMana = 50;
    this.maxMana = 50;
    this.questsOpen = false;

    this._mount();
    this._bindEvents();
    this._syncAll();
  }

  _mount() {
    const root = document.getElementById('game-root') || document.body;

    // Dock inferior central ARPG
    this.dock = document.createElement('div');
    this.dock.id = 'arpg-hud-dock';
    this.dock.className = 'arpg-hud-dock';
    this.dock.innerHTML = `
      <!-- Orbe de Vida -->
      <div class="arpg-orb-wrap arpg-orb-hp-wrap" title="Vida do Herói">
        <div class="arpg-orb arpg-orb-hp">
          <div id="arpg-hp-fill" class="arpg-orb-liquid arpg-liquid-hp" style="height:100%"></div>
          <div class="arpg-orb-gloss"></div>
          <div class="arpg-orb-text">
            <span id="arpg-hp-val">120</span>
            <small id="arpg-hp-max">/ 120</small>
          </div>
        </div>
        <span class="arpg-orb-label">VIDA</span>
      </div>

      <!-- Console Central Ornado -->
      <div class="arpg-center-console">
        <div class="arpg-top-strip">
          <div class="arpg-level-badge" title="Nível do Personagem">
            <span>NV</span>
            <strong id="arpg-level-val">1</strong>
          </div>
          <div class="arpg-xp-bar-wrap" title="Experiência atual">
            <div class="arpg-xp-track">
              <div id="arpg-xp-fill" class="arpg-xp-fill" style="width:0%"></div>
            </div>
            <span id="arpg-xp-text" class="arpg-xp-text">0 / 100 XP</span>
          </div>
          <div id="arpg-status-pills" class="arpg-status-pills"></div>
        </div>

        <div class="arpg-action-row">
          <!-- 3 Slots rápidos de poções (1 / 2 / 3) -->
          <div id="arpg-potions" class="arpg-potions">
            ${[0, 1, 2].map((idx) => `
              <button type="button" class="arpg-pot-slot is-empty" data-pot-slot="${idx}" title="Consumível rápido (${idx + 1})">
                <span class="arpg-pot-key">${idx + 1}</span>
                <img class="arpg-pot-icon hidden" src="" alt="" draggable="false" />
                <span class="arpg-pot-qty hidden">0</span>
              </button>
            `).join('')}
          </div>

          <div class="arpg-divider"></div>

          <!-- Container que recebe a barra Q/W/E/R existente -->
          <div id="arpg-skill-host" class="arpg-skill-host"></div>

          <div class="arpg-divider"></div>

          <!-- Atalhos de Menu ARPG -->
          <div class="arpg-menu-shortcuts">
            <button type="button" id="arpg-btn-inv" class="arpg-menu-btn" title="Inventário (I)">
              <img src="${resolveAssetUrl('/assets/icons/items/hud_backpack.svg')}" alt="" width="19" height="19" />
              <span>Inv</span>
              <em>I</em>
            </button>
            <button type="button" id="arpg-btn-char" class="arpg-menu-btn" title="Personagem &amp; Equipamento (P)">
              <img src="${resolveAssetUrl('/assets/icons/items/hud_chest.svg')}" alt="" width="19" height="19" />
              <span>Equip</span>
              <em>P</em>
            </button>
            <button type="button" id="arpg-btn-talents" class="arpg-menu-btn" title="Árvore de Talentos (T)">
              <img src="${resolveAssetUrl('/assets/icons/items/hud_talents.svg')}" alt="" width="19" height="19" />
              <span>Talentos</span>
              <em>T</em>
              <span id="arpg-talent-badge" class="arpg-badge hidden">0</span>
            </button>
            <button type="button" id="arpg-btn-quests" class="arpg-menu-btn" title="Objetivos &amp; Crônicas (J)">
              <img src="${resolveAssetUrl('/assets/icons/items/hud_quests.svg')}" alt="" width="19" height="19" />
              <span>Missões</span>
              <em>J</em>
            </button>
          </div>
        </div>
      </div>

      <!-- Orbe de Mana / Recurso -->
      <div class="arpg-orb-wrap arpg-orb-mana-wrap" title="Mana / Recurso Arcano">
        <div class="arpg-orb arpg-orb-mana">
          <div id="arpg-mana-fill" class="arpg-orb-liquid arpg-liquid-mana" style="height:100%"></div>
          <div class="arpg-orb-gloss"></div>
          <div class="arpg-orb-text">
            <span id="arpg-mana-val">50</span>
            <small id="arpg-mana-max">/ 50</small>
          </div>
        </div>
        <span class="arpg-orb-label">MANA</span>
      </div>
    `;
    root.appendChild(this.dock);

    // Move a barra Q/W/E/R existente para dentro do console central sem duplicar DOM
    const skillBarEl = document.getElementById('skill-bar');
    const skillHost = this.dock.querySelector('#arpg-skill-host');
    if (skillBarEl && skillHost) {
      skillBarEl.classList.add('in-arpg-dock');
      skillHost.appendChild(skillBarEl);
    }

    // Painel discreto de Objetivos / Missões (J)
    this.questPanel = document.createElement('div');
    this.questPanel.id = 'arpg-quest-panel';
    this.questPanel.className = 'hud-panel arpg-quest-panel hidden';
    this.questPanel.innerHTML = `
      <div class="aqp-header">
        <span>Crônicas &amp; Objetivos</span>
        <button id="aqp-close" class="btn-mini" title="Fechar (J)">✕</button>
      </div>
      <div class="aqp-list">
        <div class="aqp-item">
          <div class="aqp-title">◈ Patrulha do Portão Norte</div>
          <div class="aqp-desc">Enfrente os Saqueadores das Sombras e os Esqueletos ao norte de Eldoria para conquistar XP e saques.</div>
        </div>
        <div class="aqp-item">
          <div class="aqp-title">◈ Forjar seu Caminho</div>
          <div class="aqp-desc">Abra a Árvore de Talentos (T) para investir pontos e desbloquear habilidades ativas para Q/W/E/R.</div>
        </div>
        <div class="aqp-item">
          <div class="aqp-title">◈ Equipar-se para a Jornada</div>
          <div class="aqp-desc">Abra o Inventário (I) para equipar armas e armaduras e visualizar o equipamento no herói.</div>
        </div>
      </div>
    `;
    root.appendChild(this.questPanel);

    // Stack de notificações de saque / avisos
    this.toastStack = document.createElement('div');
    this.toastStack.id = 'arpg-loot-toasts';
    this.toastStack.className = 'arpg-loot-toasts';
    root.appendChild(this.toastStack);

    // Marca body para reposicionar o alvo antigo no topo central e ocultar barras redundantes
    document.body.classList.add('has-premium-hud');

    this.hpFill = this.dock.querySelector('#arpg-hp-fill');
    this.hpVal = this.dock.querySelector('#arpg-hp-val');
    this.hpMax = this.dock.querySelector('#arpg-hp-max');
    this.manaFill = this.dock.querySelector('#arpg-mana-fill');
    this.manaVal = this.dock.querySelector('#arpg-mana-val');
    this.manaMax = this.dock.querySelector('#arpg-mana-max');
    this.levelVal = this.dock.querySelector('#arpg-level-val');
    this.xpFill = this.dock.querySelector('#arpg-xp-fill');
    this.xpText = this.dock.querySelector('#arpg-xp-text');
    this.statusPills = this.dock.querySelector('#arpg-status-pills');
    this.talentBadge = this.dock.querySelector('#arpg-talent-badge');
    this.potSlotEls = [...this.dock.querySelectorAll('.arpg-pot-slot')];
  }

  _bindEvents() {
    for (const el of [this.dock, this.questPanel]) {
      for (const evt of ['pointerdown', 'mousedown', 'wheel']) {
        el.addEventListener(evt, (e) => e.stopPropagation());
      }
    }

    this.dock.querySelector('#arpg-btn-inv').addEventListener('click', () => this.inventoryUI?.toggle('inventory'));
    this.dock.querySelector('#arpg-btn-char').addEventListener('click', () => this.inventoryUI?.toggle('equipment'));
    this.dock.querySelector('#arpg-btn-talents').addEventListener('click', () => this.talentTreeUI?.toggle());
    this.dock.querySelector('#arpg-btn-quests').addEventListener('click', () => this.toggleQuests());
    this.questPanel.querySelector('#aqp-close').addEventListener('click', () => this.toggleQuests(false));

    this.dock.querySelector('#arpg-potions').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pot-slot]');
      if (!btn) return;
      const idx = Number(btn.dataset.potSlot);
      const res = this.inventory?.useConsumableByQuickSlot(idx);
      if (res && !res.ok && res.reason === 'no_effect_needed') {
        this.pushToast('Vida/Mana já está cheia.', '#cfc8bc');
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.repeat || e.target?.tagName === 'INPUT' || e.target?.tagName === 'TEXTAREA') return;
      const dlgOpen = !document.getElementById('npc-dialogue')?.classList.contains('hidden');
      if (dlgOpen) return;

      const k = e.key.toLowerCase();
      if (e.key === 'Escape' && this.questsOpen) {
        this.toggleQuests(false);
      } else if (k === 'i') {
        this.inventoryUI?.toggle('inventory');
      } else if (k === 'p') {
        this.inventoryUI?.toggle('equipment');
      } else if (k === 'j') {
        this.toggleQuests();
      } else if (k === '1' || k === '2' || k === '3') {
        const res = this.inventory?.useConsumableByQuickSlot(Number(k) - 1);
        if (res && !res.ok && res.reason === 'no_effect_needed') {
          this.pushToast('Vida/Mana já está cheia.', '#cfc8bc');
        }
      }
    });

    this.bus.on('combat:playerStats', ({ hp, maxHp }) => this._renderHp(hp, maxHp));
    this.bus.on('progression:changed', (state) => this._renderProgression(state));
    this.bus.on('talents:changed', (state) => this._renderDerived(state));
    this.bus.on('inventory:changed', () => this._renderPotions());
    this.bus.on('player:restoreMana', ({ amount }) => {
      this.currentMana = Math.min(this.maxMana, this.currentMana + amount);
      this._renderMana();
    });
    this.bus.on('loot:generated', ({ collected, overflow }) => {
      for (const it of collected || []) {
        const col = ITEM_RARITIES[it.rarity]?.color || '#e5d4b0';
        const qtyTxt = (it.quantity || 1) > 1 ? ` x${it.quantity}` : '';
        this.pushToast(`Saque obtido: ${it.name}${qtyTxt}`, col);
      }
      if (overflow?.length > 0) {
        this.pushToast('Inventário cheio! Alguns itens não puderam ser coletados.', '#e06c65');
      }
    });
    this.bus.on('inventory:full', () => {
      this.pushToast('Inventário cheio! Libere espaço na mochila.', '#e06c65');
    });
  }

  toggleQuests(force = null) {
    this.questsOpen = force !== null ? Boolean(force) : !this.questsOpen;
    this.questPanel.classList.toggle('hidden', !this.questsOpen);
  }

  pushToast(message, accentColor = '#e6c57a') {
    const el = document.createElement('div');
    el.className = 'arpg-loot-toast';
    el.style.borderLeftColor = accentColor;
    el.style.color = accentColor;
    el.textContent = message;
    this.toastStack.appendChild(el);
    setTimeout(() => {
      el.classList.add('fade');
      setTimeout(() => el.remove(), 350);
    }, 3200);
  }

  _syncAll() {
    if (this.combat?.playerState) {
      this._renderHp(this.combat.playerState.hp, this.combat.playerState.maxHp);
    }
    if (this.progression) this._renderProgression(this.progression.getState());
    if (this.talents) this._renderDerived(this.talents.getState());
    this._renderPotions();
  }

  _renderHp(hp, maxHp) {
    const safeMax = Math.max(1, maxHp);
    const pct = Math.max(0, Math.min(100, (hp / safeMax) * 100));
    this.hpFill.style.height = `${pct.toFixed(1)}%`;
    this.hpVal.textContent = String(Math.ceil(hp));
    this.hpMax.textContent = `/ ${safeMax}`;
  }

  _renderMana() {
    const safeMax = Math.max(1, this.maxMana);
    const pct = Math.max(0, Math.min(100, (this.currentMana / safeMax) * 100));
    this.manaFill.style.height = `${pct.toFixed(1)}%`;
    this.manaVal.textContent = String(Math.ceil(this.currentMana));
    this.manaMax.textContent = `/ ${safeMax}`;
  }

  _renderProgression(state) {
    this.levelVal.textContent = String(state.level);
    if (state.xpToNextLevel <= 0) {
      this.xpFill.style.width = '100%';
      this.xpText.textContent = 'Nível Máximo';
    } else {
      const pct = Math.max(0, Math.min(100, (state.currentXp / state.xpToNextLevel) * 100));
      this.xpFill.style.width = `${pct.toFixed(1)}%`;
      this.xpText.textContent = `${state.currentXp} / ${state.xpToNextLevel} XP`;
    }
    const pts = state.availableTalentPoints || 0;
    if (pts > 0) {
      this.talentBadge.textContent = String(pts);
      this.talentBadge.classList.remove('hidden');
    } else {
      this.talentBadge.classList.add('hidden');
    }
  }

  _renderDerived(state) {
    const d = state?.derivedStats;
    if (!d) return;
    const prevMax = this.maxMana;
    this.maxMana = Math.max(1, d.maxMana || 50);
    if (this.maxMana > prevMax) this.currentMana += (this.maxMana - prevMax);
    this.currentMana = Math.min(this.maxMana, this.currentMana);
    this._renderMana();

    this.statusPills.innerHTML = `
      <span title="Dano Físico">⚔ ${d.physicalDamage}</span>
      <span title="Defesa Física">🛡 ${d.physicalDefense}</span>
      <span title="Chance Crítica">✦ ${Math.round(d.critChance * 100)}%</span>
      ${d.evasionChance > 0 ? `<span title="Esquiva">◈ ${Math.round(d.evasionChance * 100)}%</span>` : ''}
    `;
  }

  _renderPotions() {
    const consumables = this.inventory?.getConsumables?.() || [];
    for (let i = 0; i < this.potSlotEls.length; i++) {
      const el = this.potSlotEls[i];
      const item = consumables[i] || null;
      const icon = el.querySelector('.arpg-pot-icon');
      const qty = el.querySelector('.arpg-pot-qty');
      if (item) {
        const tplId = item.templateId || item.id;
        el.classList.remove('is-empty');
        const thumb = this.thumbnailRenderer?.getThumbnail(tplId);
        icon.src = thumb || resolveAssetUrl(item.icon) || '';
        if (!thumb && this.thumbnailRenderer?.has3DModel(item)) {
          this.thumbnailRenderer.requestThumbnail(item, (_id, dataUrl) => {
            icon.src = dataUrl;
          });
        }
        icon.classList.remove('hidden');
        qty.textContent = String(item.quantity || 1);
        qty.classList.remove('hidden');
        el.title = `[${i + 1}] ${item.name} (x${item.quantity || 1})\n${item.description}`;
      } else {
        el.classList.add('is-empty');
        icon.classList.add('hidden');
        qty.classList.add('hidden');
        el.title = `Slot de consumível ${i + 1} (vazio)`;
      }
    }
  }
}
