import { TALENT_FRAME_ASSETS } from './TalentAssetManifest.js';
import { resolveAssetUrl } from '../core/assetUrl.js';
import { BUILD_ARCHETYPES, TALENT_NODE_TYPES, TALENT_UNLOCK_STATES } from './TalentSchema.js';
import { ACTIVE_SKILLS } from '../skills/ActiveSkillRegistry.js';

const CATEGORY_LABELS = {
  origem: 'Origem',
  forca: 'Força & Fúria',
  destreza: 'Destreza & Tempestade',
  vitalidade: 'Vitalidade & Sangue',
  inteligencia: 'Inteligência & Arcano',
  sabedoria: 'Sabedoria & Vazio'
};

/**
 * Interface interativa da Árvore de Talentos estilo Path of Exile em pt-BR.
 * Suporta pan (arrastar), zoom (scroll + botões), pré-requisitos visíveis por
 * conexões SVG e alocação real de pontos com ícones hand-painted exclusivos.
 */
export class TalentTreeUI {
  constructor(bus, talentSystem) {
    this.bus = bus;
    this.talents = talentSystem;
    this.isOpen = false;

    this.panX = 0;
    this.panY = 45;
    this.zoom = 0.72;
    this._dragging = false;
    this._dragMoved = false;
    this._lastPtr = { x: 0, y: 0 };

    this.nodeElements = new Map();
    this.edgeElements = new Map();

    this._mount();
    this._bindEvents();
    this.refresh();
  }

  _mount() {
    const gameRoot = document.getElementById('game-root') || document.body;
    const controlsRow = document.querySelector('#hud-bottom-left .camera-controls');

    this.toggleBtn = document.createElement('button');
    this.toggleBtn.id = 'btn-talents';
    this.toggleBtn.className = 'btn-action btn-talents';
    this.toggleBtn.title = 'Abrir ou fechar Árvore de Talentos (T)';
    this.toggleBtn.innerHTML = 'Árvore de Talentos <span id="tt-btn-badge" class="tt-btn-badge hidden">0</span>';
    this.badgeEl = this.toggleBtn.querySelector('#tt-btn-badge');

    if (controlsRow) {
      const creditsBtn = document.getElementById('btn-credits');
      if (creditsBtn) controlsRow.insertBefore(this.toggleBtn, creditsBtn);
      else controlsRow.appendChild(this.toggleBtn);
    } else {
      gameRoot.appendChild(this.toggleBtn);
    }

    this.overlay = document.createElement('div');
    this.overlay.id = 'talent-tree-overlay';
    this.overlay.className = 'talent-tree-overlay hidden';
    this.overlay.innerHTML = `
      <div class="tt-window">
        <div class="tt-header">
          <div>
            <h2>Árvore de Talentos</h2>
            <div class="tt-subtitle">Arraste para navegar · Scroll para aproximar · Clique num talento disponível para ativar</div>
          </div>
          <div class="tt-header-right">
            <div class="tt-points-pill">Pontos disponíveis: <strong id="tt-points-val">0</strong></div>
            <div class="tt-zoom-tools">
              <button id="tt-zoom-out" class="btn-mini" title="Afastar">−</button>
              <button id="tt-center" class="btn-mini" title="Centralizar">⌖</button>
              <button id="tt-zoom-in" class="btn-mini" title="Aproximar">+</button>
            </div>
            <button id="tt-close" class="btn-mini" title="Fechar (ESC ou T)">✕</button>
          </div>
        </div>
        <div id="tt-viewport" class="tt-viewport">
          <div id="tt-canvas" class="tt-canvas">
            <svg id="tt-edges" class="tt-edges" viewBox="-1080 -880 2160 1760"></svg>
            <div id="tt-nodes" class="tt-nodes"></div>
          </div>
          <div id="tt-toast" class="tt-toast hidden"></div>
        </div>
        <div id="tt-footer" class="tt-footer"></div>
      </div>
      <div id="tt-tooltip" class="tt-tooltip hidden"></div>
    `;
    gameRoot.appendChild(this.overlay);

    this.pointsVal = this.overlay.querySelector('#tt-points-val');
    this.viewport = this.overlay.querySelector('#tt-viewport');
    this.canvas = this.overlay.querySelector('#tt-canvas');
    this.edgesSvg = this.overlay.querySelector('#tt-edges');
    this.nodesLayer = this.overlay.querySelector('#tt-nodes');
    this.footerEl = this.overlay.querySelector('#tt-footer');
    this.toastEl = this.overlay.querySelector('#tt-toast');
    this.tooltip = this.overlay.querySelector('#tt-tooltip');

    this._buildGraphDOM();
    this._applyTransform();
  }

  _buildGraphDOM() {
    const svgNS = 'http://www.w3.org/2000/svg';

    for (const edge of this.talents.edges) {
      const a = this.talents.nodeMap.get(edge.a);
      const b = this.talents.nodeMap.get(edge.b);
      if (!a || !b) continue;

      const line = document.createElementNS(svgNS, 'line');
      line.setAttribute('x1', String(a.position.x));
      line.setAttribute('y1', String(a.position.y));
      line.setAttribute('x2', String(b.position.x));
      line.setAttribute('y2', String(b.position.y));
      line.classList.add('tt-edge');
      this.edgesSvg.appendChild(line);
      this.edgeElements.set(edge.key, { line, edge });
    }

    for (const node of this.talents.nodes) {
      const typeCfg = TALENT_NODE_TYPES[node.nodeType] || TALENT_NODE_TYPES.minor;
      const basePx = Math.round(52 * typeCfg.size);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `tt-node tt-type-${node.nodeType}`;
      btn.style.width = `${basePx}px`;
      btn.style.height = `${basePx}px`;
      btn.style.left = `${node.position.x}px`;
      btn.style.top = `${node.position.y}px`;
      btn.dataset.talentId = node.id;

      const frameAsset = node.nodeType === 'keystone'
        ? TALENT_FRAME_ASSETS.keystone
        : node.nodeType === 'notable'
          ? TALENT_FRAME_ASSETS.notable
          : null;

      btn.innerHTML = `
        <img class="tt-node-icon" src="${resolveAssetUrl(node.icon)}" alt="${node.name}" draggable="false" />
        ${frameAsset ? `<img class="tt-node-frame" src="${resolveAssetUrl(frameAsset)}" alt="" draggable="false" />` : '<span class="tt-node-ring"></span>'}
        ${node.unlocksSkill ? '<span class="tt-node-skill-dot" title="Libera Habilidade Ativa">✦</span>' : ''}
      `;

      this.nodesLayer.appendChild(btn);
      this.nodeElements.set(node.id, { btn, node });
    }
  }

  _bindEvents() {
    for (const el of [this.toggleBtn, this.overlay]) {
      for (const evt of ['pointerdown', 'mousedown', 'wheel']) {
        el.addEventListener(evt, (e) => e.stopPropagation());
      }
    }

    this.toggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggle();
    });

    this.overlay.querySelector('#tt-close').addEventListener('click', () => this.close());
    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) this.close();
    });
    this.bus.on('ui:modalOpening', ({ source } = {}) => {
      if (source !== 'talents' && this.isOpen) this.close();
    });
    this.overlay.querySelector('#tt-zoom-in').addEventListener('click', () => this._zoomBy(0.16));
    this.overlay.querySelector('#tt-zoom-out').addEventListener('click', () => this._zoomBy(-0.16));
    this.overlay.querySelector('#tt-center').addEventListener('click', () => {
      this.panX = 0;
      this.panY = 45;
      this.zoom = 0.72;
      this._applyTransform();
    });

    this.viewport.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.tt-node')) return;
      this._dragging = true;
      this._dragMoved = false;
      this._lastPtr = { x: e.clientX, y: e.clientY };
      this.viewport.classList.add('dragging');
    });

    window.addEventListener('pointermove', (e) => {
      if (this._dragging) {
        const dx = e.clientX - this._lastPtr.x;
        const dy = e.clientY - this._lastPtr.y;
        if (Math.hypot(dx, dy) > 2) this._dragMoved = true;
        this.panX = Math.max(-980, Math.min(980, this.panX + dx));
        this.panY = Math.max(-800, Math.min(800, this.panY + dy));
        this._lastPtr = { x: e.clientX, y: e.clientY };
        this._applyTransform();
      }
      if (this.isOpen && !this.tooltip.classList.contains('hidden')) {
        this._positionTooltip(e.clientX, e.clientY);
      }
    });

    window.addEventListener('pointerup', () => {
      this._dragging = false;
      this.viewport.classList.remove('dragging');
    });

    this.viewport.addEventListener('wheel', (e) => {
      e.preventDefault();
      this._zoomBy(e.deltaY < 0 ? 0.1 : -0.1);
    }, { passive: false });

    this.nodesLayer.addEventListener('click', (e) => {
      if (this._dragMoved) return;
      const btn = e.target.closest('.tt-node');
      if (!btn) return;
      const id = btn.dataset.talentId;
      const res = this.talents.allocateNode(id);
      if (res.ok) {
        const node = this.talents.nodeMap.get(id);
        this._showToast(`Talento ativado: ${node.name}`);
        this._showTooltip(node, e.clientX, e.clientY);
      } else if (res.reason === 'not_enough_points') {
        this._showToast(`Pontos insuficientes (requer ${res.cost})`);
      } else if (res.reason === 'specialization_not_met') {
        this._showToast(`Especialização: requer ${res.required} talentos em ${res.archetypeLabel} (${res.current}/${res.required})`);
      } else if (res.reason === 'prereq_not_met' && !this.talents.isAllocated(id)) {
        this._showToast('Desbloqueie um talento conectado primeiro');
      }
    });

    this.nodesLayer.addEventListener('pointerover', (e) => {
      const btn = e.target.closest('.tt-node');
      if (!btn) return;
      const node = this.talents.nodeMap.get(btn.dataset.talentId);
      if (node) this._showTooltip(node, e.clientX, e.clientY);
    });

    this.nodesLayer.addEventListener('pointerout', (e) => {
      if (e.target.closest('.tt-node')) {
        this.tooltip.classList.add('hidden');
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isOpen) {
        this.close();
      } else if ((e.key === 't' || e.key === 'T') && !e.repeat) {
        const dlgOpen = !document.getElementById('npc-dialogue')?.classList.contains('hidden');
        if (!dlgOpen) this.toggle();
      }
    });

    this.bus.on('progression:changed', () => this.refresh());
    this.bus.on('talents:changed', () => this.refresh());
  }

  _zoomBy(delta) {
    this.zoom = Math.max(0.35, Math.min(1.65, Number((this.zoom + delta).toFixed(2))));
    this._applyTransform();
  }

  _applyTransform() {
    this.canvas.style.transform = `translate(calc(-50% + ${this.panX}px), calc(-50% + ${this.panY}px)) scale(${this.zoom})`;
  }

  _showToast(msg) {
    this.toastEl.textContent = msg;
    this.toastEl.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      this.toastEl.classList.add('hidden');
    }, 1800);
  }

  _showTooltip(node, cx, cy) {
    const state = this.talents.getNodeState(node.id);
    const typeLabel = TALENT_NODE_TYPES[node.nodeType]?.label || 'Talento';
    const catLabel = CATEGORY_LABELS[node.category] || node.category;
    const archetypeLabel = node.archetype === 'hibrido' && Array.isArray(node.archetypeTags)
      ? `Híbrido (${node.archetypeTags.map((t) => BUILD_ARCHETYPES[t]?.label || t).join(' / ')})`
      : (BUILD_ARCHETYPES[node.archetype]?.label || 'Híbrido');
    const skillObj = node.unlocksSkill ? ACTIVE_SKILLS[node.unlocksSkill] : null;
    const missingReqs = this.talents.getMissingRequirements(node.id);
    const connected = this.talents.isNodeConnectedToAllocated(node.id);

    let statusText = 'Bloqueado (requer conexão anterior)';
    let statusClass = 'status-locked';
    if (state === TALENT_UNLOCK_STATES.unlocked) {
      statusText = 'Ativo';
      statusClass = 'status-unlocked';
    } else if (missingReqs.length > 0) {
      const req = missingReqs[0];
      statusText = `Especialização: requer ${req.required} talentos em ${req.archetypeLabel} (atual: ${req.current}/${req.required})`;
      statusClass = 'status-locked';
    } else if (!connected) {
      statusText = 'Requer conexão com talento anterior';
      statusClass = 'status-locked';
    } else if (state === TALENT_UNLOCK_STATES.available) {
      const canAfford = this.talents.getAvailablePoints() >= (node.cost ?? 1);
      statusText = canAfford
        ? `Disponível — clique para ativar (${node.cost} pt${node.cost > 1 ? 's' : ''})`
        : `Requer ${node.cost} ponto${node.cost > 1 ? 's' : ''} de talento`;
      statusClass = canAfford ? 'status-available' : 'status-locked';
    }

    this.tooltip.innerHTML = `
      <div class="ttt-head">
        <span class="ttt-name">${node.name}</span>
        <span class="ttt-type">${typeLabel}</span>
      </div>
      <div class="ttt-cat">${archetypeLabel} · ${catLabel}</div>
      <div class="ttt-desc">${node.description}</div>
      <div class="ttt-effect">${node.effectSummary}</div>
      ${skillObj ? `<div class="ttt-skill-unlock">Habilidade Ativa: <b>${skillObj.name}</b></div>` : ''}
      <div class="ttt-status ${statusClass}">${statusText}</div>
    `;
    this.tooltip.classList.remove('hidden');
    this._positionTooltip(cx, cy);
  }

  _positionTooltip(cx, cy) {
    const pad = 14;
    const w = this.tooltip.offsetWidth || 260;
    const h = this.tooltip.offsetHeight || 140;
    const left = Math.min(window.innerWidth - w - pad, cx + 16);
    const top = Math.min(window.innerHeight - h - pad, cy + 16);
    this.tooltip.style.left = `${Math.max(pad, left)}px`;
    this.tooltip.style.top = `${Math.max(pad, top)}px`;
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  open() {
    this.bus.emit('ui:modalOpening', { source: 'talents' });
    this.isOpen = true;
    this.overlay.classList.remove('hidden');
    this.toggleBtn.classList.add('active');
    this.refresh();
  }

  close() {
    this.isOpen = false;
    this.overlay.classList.add('hidden');
    this.tooltip.classList.add('hidden');
    this.toggleBtn.classList.remove('active');
  }

  refresh() {
    const state = this.talents.getState();
    const pts = state.availablePoints;

    this.pointsVal.textContent = String(pts);
    this.pointsVal.classList.toggle('has-points', pts > 0);

    if (pts > 0) {
      this.badgeEl.textContent = String(pts);
      this.badgeEl.classList.remove('hidden');
    } else {
      this.badgeEl.classList.add('hidden');
    }

    for (const [id, { btn }] of this.nodeElements.entries()) {
      const unlockState = this.talents.getNodeState(id);
      btn.classList.remove('is-locked', 'is-available', 'is-unlocked');
      btn.classList.add(`is-${unlockState}`);
    }

    for (const { line, edge } of this.edgeElements.values()) {
      const connState = this.talents.getConnectionState(edge);
      line.classList.remove('edge-inactive', 'edge-reachable', 'edge-active');
      line.classList.add(`edge-${connState}`);
    }

    const d = state.derivedStats;
    const a = state.archetypeCounts || { guerreiro: 0, arqueiro: 0, mago: 0, assassino: 0 };
    this.footerEl.innerHTML = `
      <span>Alocados: <b>${state.allocatedCount}/${state.totalNodes}</b></span>
      <span>Arquétipos: <b>G ${a.guerreiro}</b> · <b>A ${a.arqueiro}</b> · <b>M ${a.mago}</b> · <b>As ${a.assassino}</b></span>
      <span>Dano Físico: <b>${d.physicalDamage}</b></span>
      <span>Poder Mágico: <b>${d.magicPower}</b></span>
      <span>Crítico: <b>${Math.round(d.critChance * 100)}%</b> (${Math.round(d.critMultiplier * 100)}%)</span>
      <span>Vel. Ataque: <b>${d.attackSpeed.toFixed(2)}x</b></span>
      <span>Vida Máx.: <b>${d.maxHp}</b></span>
      <span>Mana Máx.: <b>${d.maxMana}</b></span>
      ${d.evasionChance > 0 ? `<span>Esquiva: <b>${Math.round(d.evasionChance * 100)}%</b></span>` : ''}
      ${d.cooldownReductionPct > 0 ? `<span>Recarga: <b>-${Math.round(d.cooldownReductionPct * 100)}%</b></span>` : ''}
    `;
  }
}
