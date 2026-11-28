import * as THREE from 'three';
import { getWalkableHeight } from '../world/TerrainHeight.js';
import { createSoftParticleMaterial, disposeVFXGroup } from '../vfx/VFXShaders.js';
import { ACTIVE_SKILLS, SKILL_SLOT_KEYS } from './ActiveSkillRegistry.js';

const STORAGE_KEY = 'ilha_dos_sonhos_skill_slots_v1';

/**
 * Gerencia desbloqueio de habilidades pela Árvore de Talentos, atribuição aos
 * 4 slots (Q/W/E/R), cooldowns, ativação por teclado e projéteis/efeitos em combate.
 */
export class SkillSystem {
  constructor(scene, bus, combatSystem, talentSystem, playerController, vfxSystem, { savedSlots = null } = {}) {
    this.scene = scene;
    this.bus = bus;
    this.combat = combatSystem;
    this.talents = talentSystem;
    this.player = playerController;
    this.vfx = vfxSystem;

    this.slots = [null, null, null, null];
    this.cooldowns = new Map();
    this.projectiles = [];

    this._raycaster = new THREE.Raycaster();
    this._pointerVec = new THREE.Vector2();

    this._loadPersistedSlots(savedSlots);
    this._bindEvents();
  }

  init() {
    this._sanitizeLockedSlots();
    this._emitChanged();
  }

  _bindEvents() {
    this.bus.on('talents:changed', () => {
      this._sanitizeLockedSlots();
      this._emitChanged();
    });

    this.bus.on('input:skillSlot', ({ slotIndex, pointerNDC }) => {
      this.activateSlot(slotIndex, pointerNDC);
    });
  }

  /**
   * Restaura slots salvos (fornecidos pelo SaveManager após a restauração dos talentos).
   * Apenas habilidades desbloqueadas por talentos alocados, sem duplicatas, são mantidas.
   */
  _loadPersistedSlots(savedSlots) {
    this.slots = [null, null, null, null];
    if (!Array.isArray(savedSlots)) return;
    const seen = new Set();
    for (let i = 0; i < SKILL_SLOT_KEYS.length; i++) {
      const id = savedSlots[i];
      if (typeof id === 'string' && this.isSkillUnlocked(id) && !seen.has(id)) {
        this.slots[i] = id;
        seen.add(id);
      }
    }
  }

  _saveSlots() {
    // Persistência centralizada no SaveManager (autosave via 'skills:changed').
  }

  _getUnlockedSkillIdSet() {
    const unlocked = new Set();
    if (!this.talents?.allocatedIds || !this.talents?.nodeMap) return unlocked;
    for (const nodeId of this.talents.allocatedIds) {
      const node = this.talents.nodeMap.get(nodeId);
      const skillId = node?.unlocksSkill;
      if (skillId && ACTIVE_SKILLS[skillId]) {
        unlocked.add(skillId);
      }
    }
    return unlocked;
  }

  isSkillUnlocked(skillId) {
    return Boolean(skillId && ACTIVE_SKILLS[skillId] && this._getUnlockedSkillIdSet().has(skillId));
  }

  getUnlockedSkills() {
    return [...this._getUnlockedSkillIdSet()].map((id) => ACTIVE_SKILLS[id]);
  }

  _sanitizeLockedSlots() {
    const seen = new Set();
    let changed = false;
    for (let i = 0; i < this.slots.length; i++) {
      const id = this.slots[i];
      if (id && (!this.isSkillUnlocked(id) || seen.has(id))) {
        this.slots[i] = null;
        changed = true;
      } else if (id) {
        seen.add(id);
      }
    }
    if (changed) this._saveSlots();
  }

  assignSkillToSlot(skillId, slotIndex) {
    if (slotIndex < 0 || slotIndex >= SKILL_SLOT_KEYS.length) return { ok: false, reason: 'invalid_slot' };
    if (!ACTIVE_SKILLS[skillId]) return { ok: false, reason: 'unknown_skill' };
    if (!this.isSkillUnlocked(skillId)) return { ok: false, reason: 'locked_skill' };

    // Move se já estiver em outro slot para evitar duplicidade acidental
    const prevIdx = this.slots.indexOf(skillId);
    if (prevIdx !== -1 && prevIdx !== slotIndex) {
      this.slots[prevIdx] = null;
    }

    this.slots[slotIndex] = skillId;
    this._saveSlots();
    this._emitChanged();
    return { ok: true };
  }

  clearSlot(slotIndex) {
    if (slotIndex < 0 || slotIndex >= SKILL_SLOT_KEYS.length) return false;
    if (this.slots[slotIndex] === null) return false;
    this.slots[slotIndex] = null;
    this._saveSlots();
    this._emitChanged();
    return true;
  }

  getCooldownRemaining(skillId) {
    return Math.max(0, this.cooldowns.get(skillId) || 0);
  }

  _canCastNow() {
    if (!this.combat?.canPlayerAct()) return false;
    const talentOpen = !document.getElementById('talent-tree-overlay')?.classList.contains('hidden');
    const skillModalOpen = !document.getElementById('skill-assign-modal')?.classList.contains('hidden');
    const invOpen = !document.getElementById('inventory-overlay')?.classList.contains('hidden');
    const creditsOpen = !document.getElementById('credits-modal')?.classList.contains('hidden');
    return !talentOpen && !skillModalOpen && !invOpen && !creditsOpen;
  }

  _resolveAimPoint(pointerNDC, maxRange) {
    const target = this.combat?.getTargetEnemy();
    if (target) {
      return new THREE.Vector3(target.x, target.y, target.z);
    }

    if (pointerNDC && this.player?.camera) {
      this._pointerVec.set(pointerNDC.x, pointerNDC.y);
      this._raycaster.setFromCamera(this._pointerVec, this.player.camera);
      const targets = this.player._collectPickTargets ? this.player._collectPickTargets() : [];
      if (targets.length > 0) {
        const hits = this._raycaster.intersectObjects(targets, false);
        if (hits.length > 0) {
          const pt = hits[0].point.clone();
          const px = this.player.position.x;
          const pz = this.player.position.z;
          const dx = pt.x - px;
          const dz = pt.z - pz;
          const dist = Math.hypot(dx, dz);
          if (dist > maxRange && dist > 0.001) {
            pt.x = px + (dx / dist) * maxRange;
            pt.z = pz + (dz / dist) * maxRange;
            pt.y = getWalkableHeight(pt.x, pt.z);
          }
          return pt;
        }
      }
    }

    const h = this.player.heading;
    const tx = this.player.position.x + Math.sin(h) * Math.min(maxRange, 6.0);
    const tz = this.player.position.z + Math.cos(h) * Math.min(maxRange, 6.0);
    return new THREE.Vector3(tx, getWalkableHeight(tx, tz), tz);
  }

  activateSlot(slotIndex, pointerNDC = null) {
    if (!this._canCastNow()) return false;
    const skillId = this.slots[slotIndex];
    if (!skillId || !this.isSkillUnlocked(skillId)) return false;

    const skill = ACTIVE_SKILLS[skillId];
    if (!skill) return false;
    if (this.getCooldownRemaining(skillId) > 0) return false;

    const pPos = this.player.position;
    const aimPoint = this._resolveAimPoint(pointerNDC, skill.range);
    const dx = aimPoint.x - pPos.x;
    const dz = aimPoint.z - pPos.z;
    if (Math.hypot(dx, dz) > 0.05) {
      this.player.heading = Math.atan2(dx, dz);
    }

    const stats = this.talents ? this.talents.getDerivedStats() : { physicalDamage: 22, magicPower: 10, critChance: 0.05, critMultiplier: 1.5 };
    const effectiveCd = Math.max(0.4, skill.cooldown * (1 - (stats.cooldownReductionPct ?? 0)));
    this.cooldowns.set(skillId, effectiveCd);
    this.player.playerMesh?.playSkill(skill.animClip, 1.15);

    const b = skill.behavior;

    if (b.type === 'melee_cleave') {
      this._executeMeleeCleave(skill, stats);
    } else if (b.type === 'projectile') {
      this._spawnProjectile(skill, aimPoint, stats);
    } else if (b.type === 'aoe_ground') {
      this._executeAoeGround(skill, aimPoint, stats);
    }

    this.bus.emit('skills:activated', { slotIndex, skill });
    return true;
  }

  _executeMeleeCleave(skill, stats) {
    const pPos = this.player.position;
    const dirX = Math.sin(this.player.heading);
    const dirZ = Math.cos(this.player.heading);
    const b = skill.behavior;

    const vfxOrigin = new THREE.Vector3(
      pPos.x + dirX * 1.1,
      pPos.y,
      pPos.z + dirZ * 1.1
    );
    this.vfx?.play(skill.vfxId, vfxOrigin);

    const cleaveScale = 1 + (stats.heavyAttackBonusPct ?? 0) + (stats.areaDamagePct ?? 0) * 0.6;
    const critChance = (stats.critChance ?? 0.05) + (stats.spellCritChanceBonus ?? 0) * 0.5;
    for (const enemy of this.combat.enemies) {
      if (!enemy.alive) continue;
      const ex = enemy.x - pPos.x;
      const ez = enemy.z - pPos.z;
      const dist = Math.hypot(ex, ez);
      if (dist > skill.range + (enemy.archetype?.collisionRadius || 0.5)) continue;
      const dot = dist > 0.001 ? (ex / dist) * dirX + (ez / dist) * dirZ : 1;
      if (dot < (b.coneCos ?? 0.2)) continue;

      const isCrit = Math.random() < critChance;
      const base = (stats.physicalDamage ?? 22) * (b.damageMultiplier ?? 1.8) * cleaveScale;
      const dmg = Math.round(isCrit ? base * (stats.critMultiplier ?? 1.5) : base);
      this.combat.applySkillDamageToEnemy(enemy, dmg, { isCrit });
    }
  }

  _spawnProjectile(skill, aimPoint, stats) {
    const pPos = this.player.position;
    const dx = aimPoint.x - pPos.x;
    const dz = aimPoint.z - pPos.z;
    const len = Math.max(0.001, Math.hypot(dx, dz));
    const vx = (dx / len) * skill.behavior.speed;
    const vz = (dz / len) * skill.behavior.speed;

    const group = new THREE.Group();
    group.name = `SkillProj_${skill.id}`;
    group.position.set(pPos.x + (dx / len) * 0.7, pPos.y + 1.18, pPos.z + (dz / len) * 0.7);

    const shardMat = new THREE.MeshStandardMaterial({
      color: 0xa4ecff,
      emissive: 0x3ba8e6,
      emissiveIntensity: 0.9,
      roughness: 0.15,
      transparent: true,
      opacity: 0.92
    });
    const shard = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.72, 6), shardMat);
    shard.rotation.x = Math.PI * 0.5;
    group.rotation.y = Math.atan2(vx, vz);
    group.add(shard);

    // Partículas de rastro suave usando sprite 512x512 radial
    const trailCount = 16;
    const posArr = new Float32Array(trailCount * 3);
    const sizes = new Float32Array(trailCount);
    const alphas = new Float32Array(trailCount);
    const rots = new Float32Array(trailCount);
    const cols = new Float32Array(trailCount * 3);
    for (let i = 0; i < trailCount; i++) {
      posArr[i * 3 + 2] = -i * 0.14;
      sizes[i] = 18 - i * 0.7;
      alphas[i] = Math.max(0.1, 0.8 - i * 0.045);
      cols[i * 3] = 0.62;
      cols[i * 3 + 1] = 0.9;
      cols[i * 3 + 2] = 1.0;
    }
    const tGeo = new THREE.BufferGeometry();
    tGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    tGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    tGeo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    tGeo.setAttribute('aRotation', new THREE.BufferAttribute(rots, 1));
    tGeo.setAttribute('aColor', new THREE.BufferAttribute(cols, 3));
    const tMat = createSoftParticleMaterial({ texture: this.vfx?.getTexture('star_07') });
    group.add(new THREE.Points(tGeo, tMat));

    const light = new THREE.PointLight(0x7be0ff, 2.2, 6, 1.8);
    group.add(light);
    this.scene.add(group);

    this.projectiles.push({
      skill,
      stats,
      group,
      vx,
      vz,
      traveled: 0,
      maxDist: skill.range,
      hitEnemyIds: new Set(),
      piercesLeft: stats.projectilePierceCount ?? 0
    });
  }

  _executeAoeGround(skill, aimPoint, stats) {
    const b = skill.behavior;
    const hitPos = new THREE.Vector3(aimPoint.x, getWalkableHeight(aimPoint.x, aimPoint.z), aimPoint.z);
    this.vfx?.play(skill.vfxId, hitPos);

    if (b.selfHeal > 0) {
      this.combat.healPlayer(b.selfHeal);
    }

    const effScale = (stats.skillEfficiencyPct ?? 100) / 100;
    const areaElemMult = 1 + (stats.elementalDamagePct ?? 0) + (stats.areaDamagePct ?? 0);
    const critChance = (stats.critChance ?? 0.05) + (stats.spellCritChanceBonus ?? 0);
    for (const enemy of this.combat.enemies) {
      if (!enemy.alive) continue;
      const dist = Math.hypot(enemy.x - hitPos.x, enemy.z - hitPos.z);
      if (dist > b.radius + (enemy.archetype?.collisionRadius || 0.5)) continue;

      const isCrit = Math.random() < critChance;
      const base = ((b.flatDamage ?? 14) + (stats.magicPower ?? 10) * (b.magicScale ?? 1.6)) * effScale * areaElemMult;
      const dmg = Math.round(isCrit ? base * (stats.critMultiplier ?? 1.5) : base);
      this.combat.applySkillDamageToEnemy(enemy, dmg, { isCrit });
    }
  }

  update(dt) {
    for (const [id, cd] of this.cooldowns.entries()) {
      if (cd <= 0) continue;
      const next = Math.max(0, cd - dt);
      if (next <= 0) this.cooldowns.delete(id);
      else this.cooldowns.set(id, next);
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const stepX = p.vx * dt;
      const stepZ = p.vz * dt;
      p.group.position.x += stepX;
      p.group.position.z += stepZ;
      p.group.position.y = getWalkableHeight(p.group.position.x, p.group.position.z) + 1.18;
      p.traveled += Math.hypot(stepX, stepZ);

      let hitEnemy = null;
      for (const enemy of this.combat.enemies) {
        if (!enemy.alive || p.hitEnemyIds.has(enemy.id)) continue;
        const d = Math.hypot(enemy.x - p.group.position.x, enemy.z - p.group.position.z);
        if (d <= (p.skill.behavior.hitRadius || 1.1) + (enemy.archetype?.collisionRadius || 0.5)) {
          hitEnemy = enemy;
          break;
        }
      }

      let shouldRemove = p.traveled >= p.maxDist;
      if (hitEnemy) {
        p.hitEnemyIds.add(hitEnemy.id);
        const impactPos = new THREE.Vector3(hitEnemy.x, hitEnemy.y, hitEnemy.z);
        this.vfx?.play(p.skill.vfxId, impactPos);

        const b = p.skill.behavior;
        const effScale = (p.stats.skillEfficiencyPct ?? 100) / 100;
        const projMult = 1 + (p.stats.elementalDamagePct ?? 0) + (p.stats.projectileDamagePct ?? 0);
        const critChance = (p.stats.critChance ?? 0.05) + (p.stats.spellCritChanceBonus ?? 0);
        const isCrit = Math.random() < critChance;
        const base = ((b.flatDamage ?? 12) + (p.stats.magicPower ?? 10) * (b.magicScale ?? 1.5)) * effScale * projMult;
        const dmg = Math.round(isCrit ? base * (p.stats.critMultiplier ?? 1.5) : base);
        this.combat.applySkillDamageToEnemy(hitEnemy, dmg, {
          isCrit,
          slowPct: b.slowPct,
          slowDuration: b.slowDuration
        });

        if (p.piercesLeft > 0) {
          p.piercesLeft -= 1;
        } else {
          shouldRemove = true;
        }
      } else if (shouldRemove) {
        const endPos = new THREE.Vector3(p.group.position.x, getWalkableHeight(p.group.position.x, p.group.position.z), p.group.position.z);
        this.vfx?.play(p.skill.vfxId, endPos);
      }

      if (shouldRemove) {
        this.scene.remove(p.group);
        disposeVFXGroup(p.group);
        this.projectiles.splice(i, 1);
      }
    }
  }

  getState() {
    const unlockedIds = [...this._getUnlockedSkillIdSet()];
    return {
      slots: [...this.slots],
      unlockedSkillIds: unlockedIds,
      skills: this.getUnlockedSkills().map((s) => ({
        ...s,
        unlocked: true,
        cooldownRemaining: this.getCooldownRemaining(s.id)
      }))
    };
  }

  _emitChanged() {
    this.bus.emit('skills:changed', this.getState());
  }
}
