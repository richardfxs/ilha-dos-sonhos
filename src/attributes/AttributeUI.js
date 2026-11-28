import { ATTRIBUTE_DEFINITIONS } from './AttributeConfig.js';

/**
 * Painel compacto de Atributos em pt-BR conectado ao AttributeSystem e ProgressionSystem.
 * Preserva o HUD existente e evita qualquer sobreposição com o painel de combate.
 */
export class AttributeUI {
  constructor(bus, attributeSystem, progressionSystem) {
    this.bus = bus;
    this.attributeSystem = attributeSystem;
    this.progression = progressionSystem;
    this.isOpen = false;
    this._feedbackTimer = null;

    this._mount();
    this._bindEvents();
    this.refresh();
  }

  _mount() {
    const gameRoot = document.getElementById('game-root') || document.body;
    const controlsRow = document.querySelector('#hud-bottom-left .camera-controls');

    this.toggleBtn = document.createElement('button');
    this.toggleBtn.id = 'btn-attributes';
    this.toggleBtn.className = 'btn-action btn-attributes';
    this.toggleBtn.title = 'Abrir ou fechar painel de atributos';
    this.toggleBtn.innerHTML = 'Atributos <span id="attr-btn-badge" class="attr-btn-badge hidden">0</span>';
    this.badgeEl = this.toggleBtn.querySelector('#attr-btn-badge');

    if (controlsRow) {
      const creditsBtn = document.getElementById('btn-credits');
      if (creditsBtn) controlsRow.insertBefore(this.toggleBtn, creditsBtn);
      else controlsRow.appendChild(this.toggleBtn);
    } else {
      gameRoot.appendChild(this.toggleBtn);
    }

    this.panel = document.createElement('div');
    this.panel.id = 'attributes-panel';
    this.panel.className = 'attributes-panel hidden';
    this.panel.innerHTML = `
      <div class="attr-header">
        <div>
          <h3>Atributos do Herói</h3>
          <div id="attr-points-line" class="attr-points-line">Pontos disponíveis: <strong id="attr-points-val">0</strong></div>
        </div>
        <button id="btn-close-attributes" class="btn-mini" title="Fechar (ESC)">✕</button>
      </div>
      <div id="attr-feedback" class="attr-feedback"></div>
      <div id="attr-list" class="attr-list"></div>
      <div id="attr-derived" class="attr-derived"></div>
    `;
    gameRoot.appendChild(this.panel);

    this.pointsVal = this.panel.querySelector('#attr-points-val');
    this.feedbackEl = this.panel.querySelector('#attr-feedback');
    this.listEl = this.panel.querySelector('#attr-list');
    this.derivedEl = this.panel.querySelector('#attr-derived');

    this.rowEls = new Map();
    for (const def of ATTRIBUTE_DEFINITIONS) {
      const row = document.createElement('div');
      row.className = 'attr-row';
      row.innerHTML = `
        <div class="attr-info">
          <div class="attr-name-line">
            <span class="attr-name">${def.name}</span>
            <span class="attr-value" data-attr-val="${def.id}">${def.baseValue}</span>
          </div>
          <div class="attr-desc">${def.shortDesc}</div>
        </div>
        <button class="attr-plus-btn" data-attr-add="${def.id}" title="Adicionar +1 ponto em ${def.name}">+</button>
      `;
      this.listEl.appendChild(row);
      this.rowEls.set(def.id, {
        valEl: row.querySelector(`[data-attr-val="${def.id}"]`),
        btnEl: row.querySelector(`[data-attr-add="${def.id}"]`),
        def
      });
    }
  }

  _bindEvents() {
    for (const el of [this.toggleBtn, this.panel]) {
      for (const evt of ['pointerdown', 'mousedown', 'wheel']) {
        el.addEventListener(evt, (e) => e.stopPropagation());
      }
    }

    this.toggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggle();
    });

    this.panel.querySelector('#btn-close-attributes').addEventListener('click', (e) => {
      e.stopPropagation();
      this.close();
    });

    this.listEl.addEventListener('click', (e) => {
      e.stopPropagation();
      const btn = e.target.closest('[data-attr-add]');
      if (!btn || btn.disabled) return;
      const attrId = btn.dataset.attrAdd;
      const res = this.attributeSystem.spendPoint(attrId);
      if (res.ok) {
        this._showSpendFeedback(attrId, res.newValue);
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isOpen) {
        this.close();
      }
    });

    this.bus.on('progression:changed', () => this.refresh());
    this.bus.on('attributes:changed', () => this.refresh());
  }

  _showSpendFeedback(attrId, newValue) {
    const entry = this.rowEls.get(attrId);
    if (!entry) return;
    entry.valEl.classList.remove('attr-pulse');
    void entry.valEl.offsetWidth;
    entry.valEl.classList.add('attr-pulse');

    this.feedbackEl.textContent = `+1 em ${entry.def.name} (Total: ${newValue})`;
    if (this._feedbackTimer) clearTimeout(this._feedbackTimer);
    this._feedbackTimer = setTimeout(() => {
      this.feedbackEl.textContent = '';
    }, 2000);
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  open() {
    this.isOpen = true;
    this.panel.classList.remove('hidden');
    this.toggleBtn.classList.add('active');
    this.refresh();
  }

  close() {
    this.isOpen = false;
    this.panel.classList.add('hidden');
    this.toggleBtn.classList.remove('active');
  }

  refresh() {
    const state = this.attributeSystem.getState();
    const pts = state.availablePoints;

    this.pointsVal.textContent = String(pts);
    this.pointsVal.classList.toggle('has-points', pts > 0);

    if (pts > 0) {
      this.badgeEl.textContent = String(pts);
      this.badgeEl.classList.remove('hidden');
    } else {
      this.badgeEl.classList.add('hidden');
    }

    for (const [id, entry] of this.rowEls.entries()) {
      entry.valEl.textContent = String(state.attributes[id] ?? entry.def.baseValue);
      entry.btnEl.disabled = pts < 1;
    }

    const d = state.derivedStats;
    this.derivedEl.innerHTML = `
      <div class="attr-derived-title">Resumo de Combate &amp; Habilidades</div>
      <div class="attr-derived-grid">
        <span>Dano Físico: <b>${d.physicalDamage}</b></span>
        <span>Crítico: <b>${Math.round(d.critChance * 100)}%</b></span>
        <span>Vel. Ataque: <b>${d.attackSpeed.toFixed(2)}x</b></span>
        <span>Vida Máx.: <b>${d.maxHp}</b></span>
        <span>Defesa Física: <b>${d.physicalDefense}</b></span>
        <span>Poder Mágico: <b>${d.magicPower}</b></span>
        <span>Mana Máx.: <b>${d.maxMana}</b></span>
        <span>Resist. Mágica: <b>${d.magicResist}</b></span>
        <span>Efic. Habilidades: <b>${d.skillEfficiencyPct}%</b></span>
      </div>
    `;
  }
}
