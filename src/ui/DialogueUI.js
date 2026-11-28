import * as THREE from 'three';
import { NPC_DIALOGUES } from '../npc/NPCDialogues.js';

/**
 * Gerencia placa flutuante de identificação de NPCs próximos e a janela
 * de diálogo dark fantasy com retrato 3D real capturado do modelo do NPC.
 */
export class DialogueUI {
  constructor(bus, camera, npcSystem, portraitRenderer = null, questSystem = null) {
    this.bus = bus;
    this.camera = camera;
    this.npcSystem = npcSystem;
    this.portraitRenderer = portraitRenderer;
    this.questSystem = questSystem;

    this.nameplate = document.getElementById('npc-nameplate');
    this.nameplateTitle = document.getElementById('npc-nameplate-title');
    this.nameplateSub = document.getElementById('npc-nameplate-sub');

    this.panel = document.getElementById('npc-dialogue');
    this.portrait = document.getElementById('dlg-portrait');
    this.nameEl = document.getElementById('dlg-name');
    this.roleEl = document.getElementById('dlg-role');
    this.textEl = document.getElementById('dlg-text');
    this.topicsEl = document.getElementById('dlg-topics');
    this.closeBtn = document.getElementById('btn-close-dialogue');

    this.nearbyNpc = null;
    this.activeNpc = null;
    this._projVec = new THREE.Vector3();

    this._bindEvents();
  }

  _bindEvents() {
    this.closeBtn.addEventListener('click', () => this.close());
    this.bus.on('dialogue:requestClose', () => this.close());
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.activeNpc) {
        this.close();
      }
    });

    this.bus.on('npc:nearby', (info) => {
      this.nearbyNpc = info;
      if (!info) this.nameplate.classList.add('hidden');
    });

    this.bus.on('npc:interact', (npcInfo) => {
      this.open(npcInfo);
    });
  }

  open(npcInfo) {
    const dlg = NPC_DIALOGUES[npcInfo.dialogueKey] || {
      roleLabel: 'Habitante de Eldoria',
      portraitRole: npcInfo.role || 'villager',
      greeting: 'Que a chama de Eldoria o acompanhe em sua jornada.',
      topics: []
    };

    this.activeNpc = npcInfo;
    this.nameplate.classList.add('hidden');
    this.nameEl.textContent = npcInfo.name;
    this.roleEl.textContent = dlg.roleLabel;
    this.textEl.textContent = dlg.greeting;

    this.portrait.innerHTML = '';
    const liveNpc = this.npcSystem?.npcs?.find((n) => n.id === npcInfo.id);
    if (this.portraitRenderer && liveNpc?.anchor) {
      const dataUrl = this.portraitRenderer.capturePortrait(npcInfo.id, liveNpc.anchor);
      if (dataUrl) {
        const img = document.createElement('img');
        img.className = 'dlg-portrait-img';
        img.src = dataUrl;
        img.alt = npcInfo.name;
        this.portrait.appendChild(img);
      }
    }

    this.topicsEl.innerHTML = '';

    // Botão dinâmico de missão secundária quando o NPC possui missão associada
    if (this.questSystem) {
      const quest = this.questSystem.getQuestForNpc(npcInfo.id);
      if (quest) {
        const qState = this.questSystem.getState(quest.id);
        if (qState.status === 'available') {
          const qBtn = document.createElement('button');
          qBtn.className = 'dlg-topic-btn';
          qBtn.textContent = quest.offerLabel;
          qBtn.addEventListener('click', () => {
            this.questSystem.acceptQuest(quest.id);
            this.textEl.textContent = `${quest.offerResponse} (${quest.summary})`;
            qBtn.remove();
          });
          this.topicsEl.appendChild(qBtn);
        } else if (qState.status === 'active') {
          const qBtn = document.createElement('button');
          qBtn.className = 'dlg-topic-btn';
          qBtn.textContent = `${quest.progressLabel} (${qState.progress}/${quest.requiredCount})`;
          qBtn.addEventListener('click', () => {
            this.textEl.textContent = `${quest.progressResponse} Progresso: ${qState.progress}/${quest.requiredCount}.`;
          });
          this.topicsEl.appendChild(qBtn);
        } else if (qState.status === 'ready') {
          const qBtn = document.createElement('button');
          qBtn.className = 'dlg-topic-btn';
          qBtn.textContent = `${quest.turnInLabel} (+${quest.xpReward} XP)`;
          qBtn.addEventListener('click', () => {
            this.questSystem.completeQuest(quest.id, { x: npcInfo.x, y: npcInfo.y || 6, z: npcInfo.z });
            this.textEl.textContent = `${quest.turnInResponse} (+${quest.xpReward} XP recebidos!)`;
            qBtn.remove();
          });
          this.topicsEl.appendChild(qBtn);
        }
      }
    }

    for (const topic of dlg.topics) {
      const btn = document.createElement('button');
      btn.className = 'dlg-topic-btn';
      btn.textContent = topic.label;
      btn.addEventListener('click', () => {
        this.textEl.textContent = topic.response;
      });
      this.topicsEl.appendChild(btn);
    }

    const byeBtn = document.createElement('button');
    byeBtn.className = 'dlg-topic-btn';
    byeBtn.textContent = 'Despedir-se';
    byeBtn.addEventListener('click', () => this.close());
    this.topicsEl.appendChild(byeBtn);

    this.panel.classList.remove('hidden');
    this.bus.emit('dialogue:opened', npcInfo.id);
  }

  close() {
    if (!this.activeNpc) return;
    this.activeNpc = null;
    this.panel.classList.add('hidden');
    this.bus.emit('dialogue:closed');
  }

  update(playerPos = null) {
    if (this.activeNpc && playerPos) {
      const dist = Math.hypot(this.activeNpc.x - playerPos.x, this.activeNpc.z - playerPos.z);
      if (dist > 6.5) {
        this.close();
      }
    }

    if (this.activeNpc || !this.nearbyNpc) {
      this.nameplate.classList.add('hidden');
      return;
    }

    const liveNpc = this.npcSystem?.getNearbyNPC() || this.nearbyNpc;
    this._projVec.set(liveNpc.x, liveNpc.y + 2.15, liveNpc.z);
    this._projVec.project(this.camera);

    if (this._projVec.z > 1) {
      this.nameplate.classList.add('hidden');
      return;
    }

    const sx = (this._projVec.x * 0.5 + 0.5) * window.innerWidth;
    const sy = (-this._projVec.y * 0.5 + 0.5) * window.innerHeight;

    this.nameplateTitle.textContent = liveNpc.name;
    this.nameplate.style.left = `${sx.toFixed(1)}px`;
    this.nameplate.style.top = `${sy.toFixed(1)}px`;
    this.nameplate.classList.remove('hidden');
  }
}
