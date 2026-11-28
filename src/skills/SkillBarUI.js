import { ACTIVE_SKILLS, SKILL_SLOT_KEYS } from './ActiveSkillRegistry.js';
import { resolveAssetUrl } from '../core/assetUrl.js';

/**
 * Barra HUD de 4 slots (Q, W, E, R) + modal de atribuição de habilidades em pt-BR.
 * Permite equipar, substituir e remover habilidades desbloqueadas e bloqueia skills não liberadas.
 */
export class SkillBarUI {
  constructor(bus, skillSystem, talentSystem) {
    this.bus = bus;
    this.skills = skillSystem;
    this.talents = talentSystem;
    this.isModalOpen = false;
    this.selectedSlot = 0;

    this.slotEls = [];
    this._mount();
    this._bindEvents();
    this.refresh();
  }

  _mount() {
    const root = document.getElementById('game-root') || document.body;

    // Barra inferior central Q / W / E / R + botão Habilidades
    this.bar = document.createElement('div');
    this.bar.id = 'skill-bar';
    this.bar.className = 'skill-bar';

    for (let i = 0; i < SKILL_SLOT_KEYS.length; i++) {
      const key = SKILL_SLOT_KEYS[i];
      const slotBtn = document.createElement('button');
      slotBtn.type = 'button';
      slotBtn.className = 'sb-slot is-empty';
      slotBtn.dataset.slotIndex = String(i);
      slotBtn.title = `Slot ${key} (clique para atribuir)`;
      slotBtn.innerHTML = `
        <span class="sb-key">${key}</span>
        <img class="sb-icon hidden" src="" alt="" draggable="false" />
        <span class="sb-empty-dot">+</span>
        <span class="sb-label">Vazio</span>
        <div class="sb-cd-mask hidden"><span class="sb-cd-text"></span></div>
      `;
      this.bar.appendChild(slotBtn);
      this.slotEls.push({
        btn: slotBtn,
        icon: slotBtn.querySelector('.sb-icon'),
        dot: slotBtn.querySelector('.sb-empty-dot'),
        label: slotBtn.querySelector('.sb-label'),
        cdMask: slotBtn.querySelector('.sb-cd-mask'),
        cdText: slotBtn.querySelector('.sb-cd-text')
      });
    }

    this.assignBtn = document.createElement('button');
    this.assignBtn.id = 'btn-skills-modal';
    this.assignBtn.type = 'button';
    this.assignBtn.className = 'sb-assign-btn';
    this.assignBtn.title = 'Gerenciar habilidades nos slots Q/W/E/R';
    this.assignBtn.textContent = 'Habilidades';
    this.bar.appendChild(this.assignBtn);

    root.appendChild(this.bar);

    // Painel de atribuição em pt-BR
    this.modal = document.createElement('div');
    this.modal.id = 'skill-assign-modal';
    this.modal.className = 'skill-assign-modal hidden';
    this.modal.innerHTML = `
      <div class="sam-card">
        <div class="sam-header">
          <div>
            <h3>Habilidades Ativas (Q · W · E · R)</h3>
            <div class="sam-sub">Escolha em qual slot equipar as habilidades desbloqueadas na Árvore de Talentos.</div>
          </div>
          <button id="sam-close" class="btn-mini" title="Fechar (ESC)">✕</button>
        </div>
        <div id="sam-slots-row" class="sam-slots-row"></div>
        <div id="sam-skill-list" class="sam-skill-list"></div>
      </div>
    `;
    root.appendChild(this.modal);

    this.slotsRow = this.modal.querySelector('#sam-slots-row');
    this.skillListEl = this.modal.querySelector('#sam-skill-list');
  }

  _bindEvents() {
    for (const el of [this.bar, this.modal]) {
      for (const evt of ['pointerdown', 'mousedown', 'wheel']) {
        el.addEventListener(evt, (e) => e.stopPropagation());
      }
    }

    this.bar.addEventListener('click', (e) => {
      e.stopPropagation();
      const slotBtn = e.target.closest('.sb-slot');
      if (slotBtn) {
        this.openModal(Number(slotBtn.dataset.slotIndex));
        return;
      }
      if (e.target === this.assignBtn) {
        this.toggleModal();
      }
    });

    this.modal.querySelector('#sam-close').addEventListener('click', () => this.closeModal());
    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal) this.closeModal();
    });
    this.bus.on('ui:modalOpening', ({ source } = {}) => {
      if (source !== 'skills' && this.isModalOpen) this.closeModal();
    });

    this.slotsRow.addEventListener('click', (e) => {
      const clearBtn = e.target.closest('[data-clear-slot]');
      if (clearBtn) {
        this.skills.clearSlot(Number(clearBtn.dataset.clearSlot));
        return;
      }
      const tab = e.target.closest('[data-select-slot]');
      if (tab) {
        this.selectedSlot = Number(tab.dataset.selectSlot);
        this.renderModal();
      }
    });

    this.skillListEl.addEventListener('click', (e) => {
      const equipBtn = e.target.closest('[data-equip-skill]');
      if (!equipBtn || equipBtn.disabled) return;
      const skillId = equipBtn.dataset.equipSkill;
      const res = this.skills.assignSkillToSlot(skillId, this.selectedSlot);
      if (res.ok) {
        this.renderModal();
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isModalOpen) {
        this.closeModal();
      }
    });

    this.bus.on('skills:changed', () => this.refresh());
    this.bus.on('talents:changed', () => this.refresh());
  }

  toggleModal() {
    if (this.isModalOpen) this.closeModal();
    else this.openModal(this.selectedSlot);
  }

  openModal(slotIndex = 0) {
    this.bus.emit('ui:modalOpening', { source: 'skills' });
    this.selectedSlot = Math.max(0, Math.min(3, slotIndex));
    this.isModalOpen = true;
    this.modal.classList.remove('hidden');
    this.renderModal();
  }

  closeModal() {
    this.isModalOpen = false;
    this.modal.classList.add('hidden');
  }

  renderModal() {
    if (!this.isModalOpen) return;

    // Slots Q W E R no topo do painel
    this.slotsRow.innerHTML = '';
    for (let i = 0; i < SKILL_SLOT_KEYS.length; i++) {
      const key = SKILL_SLOT_KEYS[i];
      const skillId = this.skills.slots[i];
      const skill = skillId ? ACTIVE_SKILLS[skillId] : null;
      const card = document.createElement('div');
      card.className = `sam-slot-tab ${i === this.selectedSlot ? 'active' : ''}`;
      card.dataset.selectSlot = String(i);
      card.innerHTML = `
        <div class="sam-slot-top">
          <span class="sam-slot-key">Slot ${key}</span>
          ${skill ? `<button type="button" class="sam-clear-btn" data-clear-slot="${i}" title="Remover habilidade">Remover</button>` : ''}
        </div>
        <div class="sam-slot-val">${skill ? skill.name : 'Vazio'}</div>
      `;
      this.slotsRow.appendChild(card);
    }

    // Exibe exclusivamente habilidades desbloqueadas via Árvore de Talentos
    this.skillListEl.innerHTML = '';
    const unlockedSkills = this.skills.getUnlockedSkills ? this.skills.getUnlockedSkills() : [];
    if (unlockedSkills.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'sam-empty-state';
      empty.innerHTML = `
        <div class="sam-empty-title">Nenhuma habilidade ativa desbloqueada ainda.</div>
        <div class="sam-empty-desc">Novas habilidades ativas são obtidas exclusivamente ao alocar talentos correspondentes na Árvore de Talentos (tecla T).</div>
      `;
      this.skillListEl.appendChild(empty);
      return;
    }

    for (const skill of unlockedSkills) {
      const equippedIdx = this.skills.slots.indexOf(skill.id);
      const equippedKey = equippedIdx !== -1 ? SKILL_SLOT_KEYS[equippedIdx] : null;
      const targetKey = SKILL_SLOT_KEYS[this.selectedSlot];

      const row = document.createElement('div');
      row.className = 'sam-skill-row unlocked';
      row.innerHTML = `
        <img class="sam-skill-icon" src="${resolveAssetUrl(skill.icon)}" alt="${skill.name}" />
        <div class="sam-skill-info">
          <div class="sam-skill-title-line">
            <span class="sam-skill-name">${skill.name}</span>
            <span class="sam-skill-meta">${skill.category} · ${skill.cooldown}s · Alcance ${skill.range}m</span>
          </div>
          <div class="sam-skill-desc">${skill.description}</div>
          <div class="sam-skill-req ok">
            ${equippedKey ? `Equipada no slot ${equippedKey}` : 'Desbloqueada — pronta para equipar'}
          </div>
        </div>
        <button type="button" class="btn-action sam-equip-btn" data-equip-skill="${skill.id}">
          ${equippedKey === targetKey ? `No slot ${targetKey}` : `Equipar em ${targetKey}`}
        </button>
      `;
      this.skillListEl.appendChild(row);
    }
  }

  refresh() {
    for (let i = 0; i < SKILL_SLOT_KEYS.length; i++) {
      const key = SKILL_SLOT_KEYS[i];
      const skillId = this.skills.slots[i];
      const skill = skillId ? ACTIVE_SKILLS[skillId] : null;
      const el = this.slotEls[i];

      if (skill) {
        el.btn.classList.remove('is-empty');
        el.icon.src = resolveAssetUrl(skill.icon);
        el.icon.alt = skill.name;
        el.icon.classList.remove('hidden');
        el.dot.classList.add('hidden');
        el.label.textContent = skill.name;
        el.btn.title = `${key}: ${skill.name} (${skill.cooldown}s)\n${skill.description}\nClique para alterar`;
      } else {
        el.btn.classList.add('is-empty');
        el.icon.classList.add('hidden');
        el.dot.classList.remove('hidden');
        el.label.textContent = 'Vazio';
        el.btn.title = `Slot ${key} vazio — clique para atribuir habilidade`;
        el.cdMask.classList.add('hidden');
      }
    }
    this.renderModal();
  }

  update() {
    for (let i = 0; i < SKILL_SLOT_KEYS.length; i++) {
      const skillId = this.skills.slots[i];
      const el = this.slotEls[i];
      if (!skillId) {
        el.cdMask.classList.add('hidden');
        continue;
      }
      const rem = this.skills.getCooldownRemaining(skillId);
      if (rem > 0.05) {
        el.cdMask.classList.remove('hidden');
        el.cdText.textContent = rem >= 1 ? `${rem.toFixed(1)}s` : `${rem.toFixed(1)}`;
      } else {
        el.cdMask.classList.add('hidden');
      }
    }
  }
}
