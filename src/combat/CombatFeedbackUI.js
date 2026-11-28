import * as THREE from 'three';

/**
 * Feedback visual e HUD mínimo do combate em pt-BR (barras de vida sobre inimigos,
 * números de dano flutuantes, flash de impacto e barra de vida/alvo no HUD).
 * Totalmente desacoplado da lógica em CombatSystem via EventBus.
 */
export class CombatFeedbackUI {
  constructor(bus, camera, combatSystem, playerController) {
    this.bus = bus;
    this.camera = camera;
    this.combat = combatSystem;
    this.player = playerController;

    this._proj = new THREE.Vector3();
    this._bars = new Map();
    this._floats = [];
    this._enemyFlashes = new Map();

    this._mountHUD();
    this._bindEvents();
  }

  _mountHUD() {
    const root = document.getElementById('game-root') || document.body;

    // Camada para barras de vida e números flutuantes no espaço 3D->2D
    this.worldLayer = document.createElement('div');
    this.worldLayer.id = 'combat-world-layer';
    this.worldLayer.className = 'combat-world-layer';
    root.appendChild(this.worldLayer);

    // Painel discreto abaixo da telemetria superior esquerda
    this.hudBox = document.createElement('div');
    this.hudBox.id = 'combat-hud';
    this.hudBox.className = 'hud-panel combat-hud';
    this.hudBox.innerHTML = `
      <div class="chud-row">
        <span class="chud-label">Vida</span>
        <span id="chud-hp-text" class="chud-val">120 / 120</span>
      </div>
      <div class="chud-track"><div id="chud-hp-fill" class="chud-fill chud-fill-hp"></div></div>
      <div id="chud-target-wrap" class="chud-target hidden">
        <div class="chud-row">
          <span id="chud-target-name" class="chud-label">Alvo</span>
          <span id="chud-target-text" class="chud-val">--</span>
        </div>
        <div class="chud-track"><div id="chud-target-fill" class="chud-fill chud-fill-enemy"></div></div>
      </div>
    `;
    root.appendChild(this.hudBox);

    this.hpText = this.hudBox.querySelector('#chud-hp-text');
    this.hpFill = this.hudBox.querySelector('#chud-hp-fill');
    this.targetWrap = this.hudBox.querySelector('#chud-target-wrap');
    this.targetName = this.hudBox.querySelector('#chud-target-name');
    this.targetText = this.hudBox.querySelector('#chud-target-text');
    this.targetFill = this.hudBox.querySelector('#chud-target-fill');

    this.deathBanner = document.createElement('div');
    this.deathBanner.id = 'combat-death-banner';
    this.deathBanner.className = 'combat-death-banner hidden';
    this.deathBanner.textContent = 'Você caiu em combate — Retornando a Eldoria...';
    root.appendChild(this.deathBanner);
  }

  _bindEvents() {
    this.bus.on('combat:playerStats', ({ hp, maxHp }) => {
      const pct = Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100));
      this.hpText.textContent = `${Math.ceil(hp)} / ${maxHp}`;
      this.hpFill.style.width = `${pct.toFixed(1)}%`;
    });

    this.bus.on('combat:targetChanged', (enemy) => {
      this._refreshTargetHUD(enemy);
    });

    this.bus.on('combat:enemyDamaged', ({ enemy, amount, isCrit }) => {
      this._triggerEnemyFlash(enemy);
      this._spawnDamageNumber(
        enemy.x,
        enemy.y + enemy.archetype.pickHeight + 0.15,
        enemy.z,
        isCrit ? `-${amount}!` : `-${amount}`,
        'enemy'
      );
      if (this.combat.playerState.targetEnemyId === enemy.id) {
        this._refreshTargetHUD(enemy);
      }
    });

    this.bus.on('combat:playerDamaged', ({ amount }) => {
      const p = this.player.position;
      this._spawnDamageNumber(p.x, p.y + 1.95, p.z, `-${amount}`, 'player');
    });

    this.bus.on('combat:enemyDied', () => {
      this._refreshTargetHUD(null);
    });

    this.bus.on('combat:playerDied', () => {
      this.deathBanner.classList.remove('hidden');
      this._refreshTargetHUD(null);
    });

    this.bus.on('combat:playerRespawned', () => {
      this.deathBanner.classList.add('hidden');
    });
  }

  _refreshTargetHUD(enemy) {
    if (!enemy || !enemy.alive) {
      this.targetWrap.classList.add('hidden');
      return;
    }
    const pct = Math.max(0, Math.min(100, (enemy.hp / Math.max(1, enemy.maxHp)) * 100));
    this.targetWrap.classList.remove('hidden');
    this.targetName.textContent = enemy.name;
    this.targetText.textContent = `${Math.ceil(enemy.hp)} / ${enemy.maxHp}`;
    this.targetFill.style.width = `${pct.toFixed(1)}%`;
  }

  _triggerEnemyFlash(enemy) {
    if (!enemy?.instance?.root) return;
    if (!this._enemyFlashes.has(enemy.id)) {
      const saved = [];
      enemy.instance.root.traverse((o) => {
        if (!o.isMesh && !o.isSkinnedMesh) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (m && 'emissive' in m) {
            saved.push({
              mat: m,
              emissive: m.emissive.clone(),
              intensity: m.emissiveIntensity ?? 1
            });
          }
        }
      });
      this._enemyFlashes.set(enemy.id, { timer: 0, saved });
    }

    const entry = this._enemyFlashes.get(enemy.id);
    entry.timer = 0.16;
    for (const s of entry.saved) {
      s.mat.emissive.setHex(0xc83228);
      s.mat.emissiveIntensity = 0.85;
    }
  }

  _spawnDamageNumber(wx, wy, wz, text, kind) {
    const el = document.createElement('div');
    el.className = `dmg-float dmg-${kind}`;
    el.textContent = text;
    this.worldLayer.appendChild(el);
    this._floats.push({ el, wx, wy, wz, age: 0, life: 0.95 });
  }

  _getEnemyBar(enemy) {
    if (this._bars.has(enemy.id)) return this._bars.get(enemy.id);
    const wrap = document.createElement('div');
    wrap.className = 'enemy-hp-bar hidden';
    wrap.innerHTML = `
      <div class="enemy-hp-name">${enemy.name}</div>
      <div class="enemy-hp-track"><div class="enemy-hp-fill"></div></div>
    `;
    this.worldLayer.appendChild(wrap);
    const bar = { wrap, fill: wrap.querySelector('.enemy-hp-fill') };
    this._bars.set(enemy.id, bar);
    return bar;
  }

  update(dt) {
    const w = window.innerWidth;
    const h = window.innerHeight;

    // Atualiza flash de dano dos inimigos
    for (const entry of this._enemyFlashes.values()) {
      if (entry.timer <= 0) continue;
      entry.timer -= dt;
      if (entry.timer <= 0) {
        for (const s of entry.saved) {
          s.mat.emissive.copy(s.emissive);
          s.mat.emissiveIntensity = s.intensity;
        }
      }
    }

    // Barras de vida acima dos inimigos visíveis/engajados
    const px = this.player.position.x;
    const pz = this.player.position.z;
    const targetId = this.combat.playerState.targetEnemyId;

    for (const enemy of this.combat.enemies) {
      const bar = this._getEnemyBar(enemy);
      const d = Math.hypot(enemy.x - px, enemy.z - pz);
      const show = enemy.alive && (enemy.hp < enemy.maxHp || enemy.id === targetId || d <= 18);
      if (!show) {
        bar.wrap.classList.add('hidden');
        continue;
      }

      this._proj.set(enemy.x, enemy.y + enemy.archetype.pickHeight + 0.3, enemy.z).project(this.camera);
      if (this._proj.z > 1 || this._proj.z < -1) {
        bar.wrap.classList.add('hidden');
        continue;
      }

      const sx = (this._proj.x * 0.5 + 0.5) * w;
      const sy = (-this._proj.y * 0.5 + 0.5) * h;
      bar.wrap.classList.remove('hidden');
      bar.wrap.style.left = `${sx.toFixed(1)}px`;
      bar.wrap.style.top = `${sy.toFixed(1)}px`;
      bar.fill.style.width = `${Math.max(0, (enemy.hp / Math.max(1, enemy.maxHp)) * 100).toFixed(1)}%`;
    }

    // Números de dano flutuantes
    for (let i = this._floats.length - 1; i >= 0; i--) {
      const f = this._floats[i];
      f.age += dt;
      if (f.age >= f.life) {
        f.el.remove();
        this._floats.splice(i, 1);
        continue;
      }
      const progress = f.age / f.life;
      this._proj.set(f.wx, f.wy + progress * 0.95, f.wz).project(this.camera);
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
