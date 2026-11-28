import * as THREE from 'three';

/**
 * Interface de progressão (nível e barra de XP no HUD existente, +XP flutuante
 * e notificação de level-up em pt-BR), integrada ao VFXSystem para o efeito
 * cinematográfico de subida de nível centrado no jogador.
 */
export class ProgressionFeedbackUI {
  constructor(scene, bus, camera, playerController, progressionSystem, vfxSystem = null) {
    this.scene = scene;
    this.bus = bus;
    this.camera = camera;
    this.player = playerController;
    this.progression = progressionSystem;
    this.vfx = vfxSystem;

    this._proj = new THREE.Vector3();
    this._xpFloats = [];
    this._bannerTimer = 0;

    this._mountHUD();
    this._bindEvents();
    this._renderState(this.progression.getState());
  }

  _mountHUD() {
    const combatHud = document.getElementById('combat-hud');
    const worldLayer = document.getElementById('combat-world-layer');
    const root = document.getElementById('game-root') || document.body;

    this.worldLayer = worldLayer || root;

    if (combatHud) {
      const targetWrap = combatHud.querySelector('#chud-target-wrap');
      const xpWrap = document.createElement('div');
      xpWrap.className = 'chud-xp-wrap';
      xpWrap.innerHTML = `
        <div class="chud-row">
          <span id="chud-level-label" class="chud-label">Nível 1</span>
          <span id="chud-xp-text" class="chud-val">0 / 100 XP</span>
        </div>
        <div class="chud-track"><div id="chud-xp-fill" class="chud-fill chud-fill-xp"></div></div>
      `;
      if (targetWrap) combatHud.insertBefore(xpWrap, targetWrap);
      else combatHud.appendChild(xpWrap);

      this.levelLabel = xpWrap.querySelector('#chud-level-label');
      this.xpText = xpWrap.querySelector('#chud-xp-text');
      this.xpFill = xpWrap.querySelector('#chud-xp-fill');
    }

    this.levelBanner = document.createElement('div');
    this.levelBanner.id = 'levelup-banner';
    this.levelBanner.className = 'levelup-banner hidden';
    this.levelBanner.innerHTML = `
      <div id="levelup-title" class="levelup-title">Subiu de Nível!</div>
      <div id="levelup-sub" class="levelup-sub"></div>
    `;
    root.appendChild(this.levelBanner);
    this.bannerTitle = this.levelBanner.querySelector('#levelup-title');
    this.bannerSub = this.levelBanner.querySelector('#levelup-sub');
  }

  _bindEvents() {
    this.bus.on('progression:changed', (state) => this._renderState(state));

    this.bus.on('progression:xpGained', ({ amount, worldPos }) => {
      const p = worldPos || {
        x: this.player.position.x,
        y: this.player.position.y + 2.05,
        z: this.player.position.z
      };
      this._spawnXpFloat(p.x, p.y, p.z, `+${amount} XP`);
    });

    this.bus.on('progression:levelUp', ({ level, pointsGained }) => {
      this.bannerTitle.textContent = `Subiu de Nível! — Nível ${level}`;
      this.bannerSub.textContent = `+${pointsGained} pontos de talento disponíveis`;
      this.levelBanner.classList.remove('hidden');
      this._bannerTimer = 3.4;

      if (this.vfx) {
        this.vfx.play('level_up', this.player.position, {
          followTarget: this.player.position
        });
      }
    });
  }

  _renderState(state) {
    if (!this.xpFill) return;
    this.levelLabel.textContent = `Nível ${state.level}`;
    if (state.xpToNextLevel <= 0) {
      this.xpText.textContent = 'Nível Máximo';
      this.xpFill.style.width = '100%';
      return;
    }
    const pct = Math.max(0, Math.min(100, (state.currentXp / state.xpToNextLevel) * 100));
    this.xpText.textContent = `${state.currentXp} / ${state.xpToNextLevel} XP`;
    this.xpFill.style.width = `${pct.toFixed(1)}%`;
  }

  _spawnXpFloat(wx, wy, wz, text) {
    const el = document.createElement('div');
    el.className = 'dmg-float dmg-xp';
    el.textContent = text;
    this.worldLayer.appendChild(el);
    this._xpFloats.push({ el, wx, wy, wz, age: 0, life: 1.25 });
  }

  update(dt) {
    if (this._bannerTimer > 0) {
      this._bannerTimer -= dt;
      if (this._bannerTimer <= 0) {
        this.levelBanner.classList.add('hidden');
      }
    }

    const w = window.innerWidth;
    const h = window.innerHeight;
    for (let i = this._xpFloats.length - 1; i >= 0; i--) {
      const f = this._xpFloats[i];
      f.age += dt;
      if (f.age >= f.life) {
        f.el.remove();
        this._xpFloats.splice(i, 1);
        continue;
      }
      const progress = f.age / f.life;
      this._proj.set(f.wx, f.wy + progress * 1.15, f.wz).project(this.camera);
      if (this._proj.z > 1) {
        f.el.style.display = 'none';
        continue;
      }
      f.el.style.display = 'block';
      f.el.style.left = `${((this._proj.x * 0.5 + 0.5) * w).toFixed(1)}px`;
      f.el.style.top = `${((-this._proj.y * 0.5 + 0.5) * h).toFixed(1)}px`;
      f.el.style.opacity = `${Math.max(0, 1 - Math.pow(progress, 1.8)).toFixed(2)}`;
    }
  }
}
