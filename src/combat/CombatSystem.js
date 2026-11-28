import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { getWalkableHeight } from '../world/TerrainHeight.js';
import { PLAYER_COMBAT_CONFIG, ENEMY_ARCHETYPES, INITIAL_ENCOUNTERS } from './CombatConfig.js';
import { REGIONAL_SPAWN_ZONES } from '../monsters/RegionalSpawns.js';

const ZONE_STREAM_RADIUS = 135;
const ENEMY_HIBERNATE_RADIUS = 185;

/**
 * Núcleo modular do sistema de combate (jogador, IA básica de inimigos,
 * detecção por clique, alcance, cooldown, perseguição, retorno e morte/respawn).
 * Mantido desacoplado de DOM/HUD via EventBus.
 */
export class CombatSystem {
  constructor(scene, bus, navGrid, characterLoader, playerController) {
    this.scene = scene;
    this.bus = bus;
    this.navGrid = navGrid;
    this.characterLoader = characterLoader;
    this.player = playerController;

    this.group = new THREE.Group();
    this.group.name = 'CombatEnemies';
    this.scene.add(this.group);

    this.playerState = {
      hp: PLAYER_COMBAT_CONFIG.maxHp,
      maxHp: PLAYER_COMBAT_CONFIG.maxHp,
      alive: true,
      attackCooldown: 0,
      respawnTimer: 0,
      targetEnemyId: null,
      pendingStrike: null, // { enemyId, timer }
      attackCount: 0
    };

    this.enemies = [];
    this.enemyMap = new Map();
    this._rayClosest = new THREE.Vector3();
    this._segA = new THREE.Vector3();
    this._segB = new THREE.Vector3();
    this._repathTimer = 0;
    this._regenAccum = 0;
    this._regenEmitTimer = 0;
    this.talentSystem = null;
    this.vfxSystem = null;
    this._gltfLoader = new GLTFLoader();
    this._gltfPromiseCache = new Map();
    this._spawnedZones = new Set();
    this._enemyProjectiles = [];
    this._projGeo = new THREE.SphereGeometry(0.22, 8, 8);

    this.bus.on('dialogue:opened', () => this.clearTarget());
    this.bus.on('talents:changed', ({ derivedStats }) => this._applyDerivedStats(derivedStats));
  }

  setTalentSystem(talentSystem, vfxSystem = null) {
    this.talentSystem = talentSystem;
    this.vfxSystem = vfxSystem;
    if (talentSystem) {
      this._applyDerivedStats(talentSystem.getDerivedStats());
    }
  }

  _applyDerivedStats(derivedStats) {
    if (!derivedStats) return;
    const prevMax = this.playerState.maxHp;
    const newMax = derivedStats.maxHp ?? PLAYER_COMBAT_CONFIG.maxHp;
    this.playerState.maxHp = newMax;
    if (this.playerState.alive) {
      if (newMax > prevMax) {
        this.playerState.hp = Math.min(newMax, this.playerState.hp + (newMax - prevMax));
      } else {
        this.playerState.hp = Math.min(newMax, this.playerState.hp);
      }
    }
    this._emitPlayerStats();
  }

  _getPlayerCombatValues() {
    const d = this.talentSystem?.getDerivedStats();
    return {
      attackRange: PLAYER_COMBAT_CONFIG.attackRange + (d?.attackRangeBonus ?? 0),
      attackSpeed: d?.attackSpeed ?? PLAYER_COMBAT_CONFIG.attackSpeed,
      physicalDamage: d?.physicalDamage ?? PLAYER_COMBAT_CONFIG.damage,
      critChance: d?.critChance ?? 0.05,
      critMultiplier: d?.critMultiplier ?? 1.5,
      physicalDefense: d?.physicalDefense ?? 0,
      damageReductionPct: d?.damageReductionPct ?? 0,
      hpRegenPerSec: d?.hpRegenPerSec ?? 0,
      lifeOnHit: d?.lifeOnHit ?? 0,
      lifeOnKill: d?.lifeOnKill ?? 0,
      critFireBurstDamage: d?.critFireBurstDamage ?? 0,
      critLightningDamage: d?.critLightningDamage ?? 0,
      onHitSlowPct: d?.onHitSlowPct ?? 0,
      onHitSlowDuration: d?.onHitSlowDuration ?? 0,
      thornsDamage: d?.thornsDamage ?? 0,
      elementalDamagePct: d?.elementalDamagePct ?? 0,
      evasionChance: d?.evasionChance ?? 0,
      poisonDps: d?.poisonDps ?? 0,
      poisonDuration: d?.poisonDuration ?? 0,
      heavyAttackBonusPct: d?.heavyAttackBonusPct ?? 0,
      backstabBurstPct: d?.backstabBurstPct ?? 0
    };
  }

  init() {
    this._emitPlayerStats();
  }

  _emitPlayerStats() {
    this.bus.emit('combat:playerStats', {
      hp: this.playerState.hp,
      maxHp: this.playerState.maxHp,
      alive: this.playerState.alive
    });
  }

  canPlayerAct() {
    return this.playerState.alive && !this.player?.dialogueOpen;
  }

  /**
   * Instancia os encontros iniciais em células válidas da malha de navegação.
   */
  spawnEncounters(encounters = INITIAL_ENCOUNTERS) {
    const flankAngles = [0, 1.25, -1.25, 2.4, -2.4];
    for (let idx = 0; idx < encounters.length; idx++) {
      const def = encounters[idx];
      const arch = ENEMY_ARCHETYPES[def.archetype];
      if (!arch) continue;

      const cell = this.navGrid.worldToGrid(def.x, def.z);
      const safe = this.navGrid.findNearestWalkableCell(cell.gx, cell.gz, 10);
      let wx = safe ? this.navGrid.gridToWorld(safe.gx, safe.gz).x : def.x;
      let wz = safe ? this.navGrid.gridToWorld(safe.gx, safe.gz).z : def.z;

      // Garante espaçamento mínimo caso células próximas coincidam
      for (const prev of this.enemies) {
        const dx = wx - prev.spawnX;
        const dz = wz - prev.spawnZ;
        const d = Math.hypot(dx, dz);
        if (d < 2.2) {
          const ang = idx * 1.3;
          const tryX = wx + Math.cos(ang) * 2.4;
          const tryZ = wz + Math.sin(ang) * 2.4;
          const altCell = this.navGrid.worldToGrid(tryX, tryZ);
          const altSafe = this.navGrid.findNearestWalkableCell(altCell.gx, altCell.gz, 6);
          if (altSafe) {
            const p = this.navGrid.gridToWorld(altSafe.gx, altSafe.gz);
            wx = p.x;
            wz = p.z;
          }
        }
      }
      const wy = getWalkableHeight(wx, wz);

      if (arch.modelType === 'directGltf' && arch.modelRef) {
        this._spawnDirectGltfEnemy(def, arch, wx, wy, wz, flankAngles[idx % flankAngles.length]);
        continue;
      }

      const instance = this.characterLoader.instantiateCharacter(arch.visual.file, {
        roleKey: `enemy_${arch.id}`,
        targetHeight: arch.visual.targetHeight,
        hideNodes: arch.visual.hideNodes || [],
        palette: arch.visual.palette || null,
        attachments: arch.visual.attachments || []
      });

      // Clona materiais do inimigo para flash de dano isolado por instância
      instance.root.traverse((o) => {
        if (o.isMesh || o.isSkinnedMesh) {
          o.material = Array.isArray(o.material)
            ? o.material.map((m) => m.clone())
            : o.material.clone();
        }
      });

      // Anel hostil discreto no solo para identificação clara no mundo
      const marker = new THREE.Mesh(
        new THREE.RingGeometry(0.56, 0.72, 24),
        new THREE.MeshBasicMaterial({
          color: 0xb82b24,
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      marker.rotation.x = -Math.PI * 0.5;
      marker.position.y = 0.04;
      instance.root.add(marker);

      instance.root.position.set(wx, wy, wz);
      this.group.add(instance.root);

      const actions = instance.actions || {};
      const idleAction = actions.idle_sword || actions.idle || actions.idle_neutral || Object.values(actions)[0] || null;
      const walkAction = actions.walk || actions.run || idleAction;
      const runAction = actions.run || walkAction;
      const attackAction = actions.sword_slash || actions.punch_right || idleAction;
      const hitAction = actions.hitrecieve || actions.hitrecieve_2 || null;
      const deathAction = actions.death || null;

      if (idleAction) idleAction.reset().play();

      const enemy = {
        id: def.id,
        archetype: arch,
        name: arch.name,
        flankAngle: flankAngles[idx % flankAngles.length],
        spawnX: wx,
        spawnZ: wz,
        x: wx,
        y: wy,
        z: wz,
        rotY: Math.PI,
        hp: arch.maxHp,
        maxHp: arch.maxHp,
        state: 'idle', // 'idle' | 'pursue' | 'attack' | 'return' | 'dead'
        alive: true,
        attackCooldown: 0,
        pendingStrikeTimer: -1,
        respawnTimer: 0,
        deathCount: 0,
        slowTimer: 0,
        slowFactor: 1,
        poisonTimer: 0,
        poisonDps: 0,
        poisonAccum: 0,
        instance,
        marker,
        actions: { idleAction, walkAction, runAction, attackAction, hitAction, deathAction },
        activeAnim: idleAction,
        activeAnimName: 'idle',
        oneShotTimer: 0
      };

      this.enemies.push(enemy);
      this.enemyMap.set(enemy.id, enemy);
    }
  }

  _loadGltfCached(url) {
    const encoded = encodeURI(url);
    if (!this._gltfPromiseCache.has(encoded)) {
      this._gltfPromiseCache.set(encoded, this._gltfLoader.loadAsync(encoded));
    }
    return this._gltfPromiseCache.get(encoded);
  }

  /**
   * Carrega assincronamente monstros GLB/GLTF externos (ex: KayKit Skeletons CC0)
   * com cache de modelo e tint opcional por arquétipo regional.
   */
  _spawnDirectGltfEnemy(def, arch, wx, wy, wz, flankAngle) {
    this._loadGltfCached(arch.modelRef).then((gltf) => {
      if (this.enemyMap.has(def.id)) return;
      const root = SkeletonUtils.clone(gltf.scene);
      const tintColor = arch.tintHex ? new THREE.Color(arch.tintHex) : null;
      root.traverse((o) => {
        if (o.isMesh || o.isSkinnedMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          o.frustumCulled = false;
          o.material = Array.isArray(o.material)
            ? o.material.map((m) => {
                const cm = m.clone();
                if (tintColor && cm.color) cm.color.multiply(tintColor);
                return cm;
              })
            : (() => {
                const cm = o.material.clone();
                if (tintColor && cm.color) cm.color.multiply(tintColor);
                return cm;
              })();
        }
      });

      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      box.getSize(size);
      const scale = (arch.targetHeight || 1.88) / Math.max(size.y || 1, 0.1);
      root.scale.setScalar(scale);

      const ringColor = arch.rarity === 'boss' ? 0xff4b38 : arch.rarity === 'elite' ? 0xd98a2b : 0xb82b24;
      const ringRadius = arch.rarity === 'boss' ? 0.88 : 0.56;
      const marker = new THREE.Mesh(
        new THREE.RingGeometry(ringRadius, ringRadius + 0.18, 24),
        new THREE.MeshBasicMaterial({
          color: ringColor,
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      marker.rotation.x = -Math.PI * 0.5;
      marker.position.y = 0.04 / scale;
      root.add(marker);

      root.position.set(wx, wy, wz);
      this.group.add(root);

      const mixer = new THREE.AnimationMixer(root);
      const actions = {};
      for (const clip of gltf.animations || []) {
        actions[clip.name.toLowerCase()] = mixer.clipAction(clip);
      }
      const findAct = (key) => {
        if (!key) return null;
        const low = key.toLowerCase();
        if (actions[low]) return actions[low];
        const partial = Object.keys(actions).find((k) => k.includes(low));
        return partial ? actions[partial] : null;
      };
      const animCfg = arch.animations || {};
      const idleAction = findAct(animCfg.idle) || findAct('idle') || Object.values(actions)[0] || null;
      const walkAction = findAct(animCfg.walk) || findAct('walk') || idleAction;
      const runAction = findAct(animCfg.run) || findAct('run') || walkAction;
      const attackAction = findAct(animCfg.attack) || findAct('attack') || idleAction;
      const hitAction = findAct(animCfg.hit) || findAct('hit') || null;
      const deathAction = findAct(animCfg.death) || findAct('death') || null;
      if (idleAction) idleAction.reset().play();

      const enemy = {
        id: def.id,
        archetype: arch,
        name: arch.rarity === 'elite' ? `${arch.name} [Elite]` : arch.name,
        flankAngle,
        spawnX: wx,
        spawnZ: wz,
        x: wx,
        y: wy,
        z: wz,
        rotY: Math.PI,
        hp: arch.maxHp,
        maxHp: arch.maxHp,
        state: 'idle',
        alive: true,
        attackCooldown: 0,
        pendingStrikeTimer: -1,
        respawnTimer: 0,
        deathCount: 0,
        slowTimer: 0,
        slowFactor: 1,
        poisonTimer: 0,
        poisonDps: 0,
        poisonAccum: 0,
        instance: { root, mixer, actions },
        marker,
        actions: { idleAction, walkAction, runAction, attackAction, hitAction, deathAction },
        activeAnim: idleAction,
        activeAnimName: 'idle',
        oneShotTimer: 0
      };
      this.enemies.push(enemy);
      this.enemyMap.set(enemy.id, enemy);
    }).catch((err) => {
      console.warn(`[CombatSystem] Falha ao carregar monstro ${arch.id}:`, err);
    });
  }

  _crossfadeEnemy(enemy, targetAction, key, fadeSec = 0.16, { loopOnce = false, speed = 1 } = {}) {
    if (!targetAction) return;
    if (enemy.activeAnimName === key && !loopOnce) return;
    if (enemy.activeAnim && enemy.activeAnim !== targetAction) {
      enemy.activeAnim.fadeOut(fadeSec);
    }
    targetAction.reset();
    targetAction.setLoop(loopOnce ? THREE.LoopOnce : THREE.LoopRepeat, loopOnce ? 1 : Infinity);
    targetAction.clampWhenFinished = loopOnce;
    targetAction.setEffectiveTimeScale(speed).setEffectiveWeight(1).fadeIn(fadeSec).play();
    enemy.activeAnim = targetAction;
    enemy.activeAnimName = key;
  }

  /**
   * Detecção de clique esquerdo em inimigo vivo (raio-cápsula).
   */
  pickEnemy(ray) {
    let best = null;
    let bestDist = Infinity;

    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      this._segA.set(enemy.x, enemy.y + 0.35, enemy.z);
      this._segB.set(enemy.x, enemy.y + enemy.archetype.pickHeight, enemy.z);
      const distSq = ray.distanceSqToSegment(this._segA, this._segB, null, this._rayClosest);
      const r = enemy.archetype.pickRadius;
      if (distSq <= r * r) {
        const camDist = ray.origin.distanceTo(this._rayClosest);
        if (camDist < bestDist) {
          bestDist = camDist;
          best = enemy;
        }
      }
    }
    return best;
  }

  getTargetEnemy() {
    if (!this.playerState.targetEnemyId) return null;
    const e = this.enemyMap.get(this.playerState.targetEnemyId);
    return e && e.alive ? e : null;
  }

  clearTarget() {
    if (this.playerState.targetEnemyId !== null) {
      this.playerState.targetEnemyId = null;
      this.bus.emit('combat:targetChanged', null);
    }
  }

  commandAttack(enemy) {
    if (!this.canPlayerAct() || !enemy || !enemy.alive) return false;
    this.playerState.targetEnemyId = enemy.id;
    this.bus.emit('combat:targetChanged', enemy);

    const { attackRange } = this._getPlayerCombatValues();
    const dist = Math.hypot(enemy.x - this.player.position.x, enemy.z - this.player.position.z);
    if (dist > attackRange) {
      this.player.moveToWorldPoint(enemy.x, enemy.z);
      this._repathTimer = 0.25;
    } else {
      this._tryStartPlayerStrike(enemy);
    }
    return true;
  }

  _tryStartPlayerStrike(enemy) {
    if (!this.canPlayerAct() || !enemy || !enemy.alive) return;
    if (this.playerState.attackCooldown > 0 || this.playerState.pendingStrike) return;

    const { attackSpeed } = this._getPlayerCombatValues();
    this.player.path = [];
    this.player.heading = Math.atan2(enemy.x - this.player.position.x, enemy.z - this.player.position.z);
    this.playerState.attackCooldown = PLAYER_COMBAT_CONFIG.attackCooldown / attackSpeed;
    this.playerState.pendingStrike = {
      enemyId: enemy.id,
      timer: PLAYER_COMBAT_CONFIG.attackHitDelay / attackSpeed
    };

    this.player.playerMesh.playAttack(attackSpeed);
    this.bus.emit('combat:playerAttack', { enemy });
  }

  _handleEnemyDeath(enemy, stats = null) {
    if (!enemy || !enemy.alive) return;
    enemy.alive = false;
    enemy.state = 'dead';
    enemy.pendingStrikeTimer = -1;
    enemy.poisonTimer = 0;
    enemy.poisonDps = 0;
    enemy.poisonAccum = 0;
    enemy.slowTimer = 0;
    enemy.slowFactor = 1;
    enemy.deathCount++;
    enemy.respawnTimer = enemy.archetype.respawnTime;
    enemy.marker.visible = false;
    this._crossfadeEnemy(enemy, enemy.actions.deathAction, 'death', 0.14, { loopOnce: true, speed: 1 });
    if (stats?.lifeOnKill > 0 && this.playerState.alive) {
      this.playerState.hp = Math.min(this.playerState.maxHp, this.playerState.hp + stats.lifeOnKill);
      this._emitPlayerStats();
      this.vfxSystem?.play('blood_rend', { x: enemy.x, y: enemy.y, z: enemy.z });
    }
    if (this.playerState.targetEnemyId === enemy.id) {
      this.clearTarget();
    }
    this.bus.emit('combat:enemyDied', {
      enemy,
      deathId: `${enemy.id}#${enemy.deathCount}`
    });
  }

  _applyDamageToEnemy(enemy, amount, isCrit = false) {
    if (!enemy || !enemy.alive) return;
    const stats = this._getPlayerCombatValues();

    let totalDmg = amount;
    if (stats.backstabBurstPct > 0 && this.player?.position) {
      const px = this.player.position.x;
      const pz = this.player.position.z;
      const behindDot = Math.sin(enemy.rotY) * (px - enemy.x) + Math.cos(enemy.rotY) * (pz - enemy.z);
      if (behindDot < 0 || enemy.hp >= enemy.maxHp * 0.8) {
        totalDmg = Math.round(totalDmg * (1 + stats.backstabBurstPct));
      }
    }
    if (stats.elementalDamagePct > 0) {
      totalDmg += Math.round(amount * stats.elementalDamagePct * 0.35);
    }
    const elemMult = 1 + (stats.elementalDamagePct ?? 0);
    if (isCrit && stats.critFireBurstDamage > 0) {
      totalDmg += Math.round(stats.critFireBurstDamage * elemMult);
      this.vfxSystem?.play('fire_cataclysm', { x: enemy.x, y: enemy.y, z: enemy.z });
    }
    if (isCrit && stats.critLightningDamage > 0) {
      totalDmg += Math.round(stats.critLightningDamage * elemMult);
      this.vfxSystem?.play('lightning_strike', { x: enemy.x, y: enemy.y, z: enemy.z });
    }
    if (stats.onHitSlowPct > 0 && stats.onHitSlowDuration > 0) {
      enemy.slowFactor = Math.max(0.35, 1 - stats.onHitSlowPct);
      enemy.slowTimer = stats.onHitSlowDuration;
    }
    if (stats.poisonDps > 0 && stats.poisonDuration > 0) {
      enemy.poisonDps = Math.max(enemy.poisonDps || 0, stats.poisonDps);
      enemy.poisonTimer = Math.max(enemy.poisonTimer || 0, stats.poisonDuration);
    }
    if (stats.lifeOnHit > 0 && this.playerState.alive) {
      const prevHp = this.playerState.hp;
      this.playerState.hp = Math.min(this.playerState.maxHp, prevHp + stats.lifeOnHit);
      if (this.playerState.hp !== prevHp) this._emitPlayerStats();
    }

    enemy.hp = Math.max(0, enemy.hp - totalDmg);
    this.bus.emit('combat:enemyDamaged', { enemy, amount: totalDmg, isCrit });

    if (enemy.hp <= 0) {
      this._handleEnemyDeath(enemy, stats);
      return;
    }

    // Inimigo revida imediatamente se estava ocioso/retornando
    if (enemy.state === 'idle' || enemy.state === 'return') {
      enemy.state = 'pursue';
    }
    if (enemy.actions.hitAction && enemy.oneShotTimer <= 0) {
      this._crossfadeEnemy(enemy, enemy.actions.hitAction, 'hit', 0.08, { loopOnce: true, speed: 1.15 });
      enemy.oneShotTimer = 0.28;
    }
  }

  _applyDamageToPlayer(amount, attacker) {
    if (!this.playerState.alive) return;
    const stats = this._getPlayerCombatValues();
    if (stats.evasionChance > 0 && Math.random() < stats.evasionChance) {
      this.bus.emit('combat:playerEvaded', { attacker });
      return;
    }

    const { physicalDefense, damageReductionPct, thornsDamage } = stats;
    const afterDef = Math.max(1, amount - physicalDefense);
    const mitigated = Math.max(1, Math.round(afterDef * (1 - damageReductionPct)));
    this.playerState.hp = Math.max(0, this.playerState.hp - mitigated);
    this.player.playerMesh.triggerHitFlash();
    this._emitPlayerStats();
    this.bus.emit('combat:playerDamaged', {
      amount: mitigated,
      hp: this.playerState.hp,
      maxHp: this.playerState.maxHp,
      attacker
    });

    if (thornsDamage > 0 && attacker && attacker.alive && this.playerState.hp > 0) {
      attacker.hp = Math.max(0, attacker.hp - thornsDamage);
      this.bus.emit('combat:enemyDamaged', { enemy: attacker, amount: thornsDamage, isCrit: false });
      if (attacker.hp <= 0) {
        this._handleEnemyDeath(attacker, stats);
      }
    }

    if (this.playerState.hp <= 0) {
      this.playerState.alive = false;
      this.playerState.pendingStrike = null;
      this.playerState.respawnTimer = PLAYER_COMBAT_CONFIG.respawnDelay;
      this.clearTarget();
      this.player.path = [];
      this.player.vx = 0;
      this.player.vz = 0;
      this.player.playerMesh.playDeath();
      this.bus.emit('combat:playerDied', { respawnDelay: PLAYER_COMBAT_CONFIG.respawnDelay });
    } else {
      this.player.playerMesh.playHitReaction();
    }
  }

  _respawnPlayer() {
    this.playerState.hp = this.playerState.maxHp;
    this.playerState.alive = true;
    this.playerState.attackCooldown = 0;
    this.playerState.pendingStrike = null;
    this.player.teleportToRegion('eldoria');
    this.player.playerMesh.playRespawn();
    this._emitPlayerStats();
    this.bus.emit('combat:playerRespawned', {
      hp: this.playerState.hp,
      maxHp: this.playerState.maxHp
    });
  }

  resolvePlayerSeparation(px, pz, playerRadius = 0.45) {
    let rx = px;
    let rz = pz;
    let collided = false;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const minD = e.archetype.collisionRadius + playerRadius;
      const dx = rx - e.x;
      const dz = rz - e.z;
      const d = Math.hypot(dx, dz);
      if (d < minD) {
        collided = true;
        if (d > 0.0001) {
          rx = e.x + (dx / d) * minD;
          rz = e.z + (dz / d) * minD;
        } else {
          rx += minD;
        }
      }
    }
    return { x: rx, z: rz, collided };
  }

  _updatePlayerCombat(dt) {
    if (!this.playerState.alive) {
      this.playerState.respawnTimer -= dt;
      if (this.playerState.respawnTimer <= 0) {
        this._respawnPlayer();
      }
      return;
    }

    const stats = this._getPlayerCombatValues();
    if (stats.hpRegenPerSec > 0 && this.playerState.hp < this.playerState.maxHp) {
      this._regenAccum += stats.hpRegenPerSec * dt;
      this._regenEmitTimer += dt;
      if (this._regenAccum >= 1) {
        const heal = Math.floor(this._regenAccum);
        this._regenAccum -= heal;
        this.playerState.hp = Math.min(this.playerState.maxHp, this.playerState.hp + heal);
        if (this._regenEmitTimer >= 0.25 || this.playerState.hp === this.playerState.maxHp) {
          this._regenEmitTimer = 0;
          this._emitPlayerStats();
        }
      }
    }

    if (this.playerState.attackCooldown > 0) {
      this.playerState.attackCooldown = Math.max(0, this.playerState.attackCooldown - dt);
    }

    if (this.playerState.pendingStrike) {
      this.playerState.pendingStrike.timer -= dt;
      if (this.playerState.pendingStrike.timer <= 0) {
        const enemy = this.enemyMap.get(this.playerState.pendingStrike.enemyId);
        this.playerState.pendingStrike = null;
        if (enemy && enemy.alive) {
          const d = Math.hypot(enemy.x - this.player.position.x, enemy.z - this.player.position.z);
          if (d <= stats.attackRange + 0.65) {
            this.playerState.attackCount = (this.playerState.attackCount || 0) + 1;
            const isCrit = Math.random() < stats.critChance;
            let dmg = isCrit ? Math.round(stats.physicalDamage * stats.critMultiplier) : stats.physicalDamage;
            if (stats.heavyAttackBonusPct > 0 && this.playerState.attackCount % 3 === 0) {
              dmg = Math.round(dmg * (1 + stats.heavyAttackBonusPct));
            }
            this._applyDamageToEnemy(enemy, dmg, isCrit);
          }
        }
      }
    }

    const target = this.getTargetEnemy();
    if (!target) return;
    if (!this.canPlayerAct()) return;

    const dist = Math.hypot(target.x - this.player.position.x, target.z - this.player.position.z);
    if (dist <= stats.attackRange) {
      this.player.path = [];
      this._tryStartPlayerStrike(target);
    } else {
      this._repathTimer -= dt;
      if (this._repathTimer <= 0 || this.player.path.length === 0) {
        this._repathTimer = 0.28;
        this.player.moveToWorldPoint(target.x, target.z);
      }
    }
  }

  applySkillDamageToEnemy(enemy, amount, { isCrit = false, slowPct = 0, slowDuration = 0 } = {}) {
    if (!enemy || !enemy.alive) return;
    if (slowPct > 0 && slowDuration > 0) {
      enemy.slowFactor = Math.max(0.35, 1 - slowPct);
      enemy.slowTimer = Math.max(enemy.slowTimer || 0, slowDuration);
    }
    this._applyDamageToEnemy(enemy, amount, isCrit);
  }

  healPlayer(amount) {
    if (!this.playerState.alive || amount <= 0) return;
    const prev = this.playerState.hp;
    this.playerState.hp = Math.min(this.playerState.maxHp, prev + Math.round(amount));
    if (this.playerState.hp !== prev) {
      this._emitPlayerStats();
    }
  }

  _moveEnemyToward(enemy, tx, tz, speed, dt) {
    const dx = tx - enemy.x;
    const dz = tz - enemy.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.05) return dist;

    const step = Math.min(dist, speed * dt);
    const nx = enemy.x + (dx / dist) * step;
    const nz = enemy.z + (dz / dist) * step;
    const resolved = this.navGrid.resolveCollision(nx, nz, enemy.archetype.collisionRadius, enemy.x, enemy.z);
    enemy.x = resolved.x;
    enemy.z = resolved.z;
    enemy.y = getWalkableHeight(enemy.x, enemy.z);

    const targetRot = Math.atan2(dx, dz);
    let diff = targetRot - enemy.rotY;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    enemy.rotY += diff * (1 - Math.exp(-10 * dt));
    return dist;
  }

  _updateEnemy(enemy, dt, px, pz) {
    if (enemy.instance.mixer) {
      enemy.instance.mixer.update(dt);
    }

    if (!enemy.alive) {
      enemy.respawnTimer -= dt;
      if (enemy.respawnTimer <= 0) {
        enemy.alive = true;
        enemy.hp = enemy.maxHp;
        enemy.state = 'idle';
        enemy.x = enemy.spawnX;
        enemy.z = enemy.spawnZ;
        enemy.y = getWalkableHeight(enemy.x, enemy.z);
        enemy.attackCooldown = 0;
        enemy.pendingStrikeTimer = -1;
        enemy.oneShotTimer = 0;
        enemy.slowTimer = 0;
        enemy.slowFactor = 1;
        enemy.poisonTimer = 0;
        enemy.poisonDps = 0;
        enemy.poisonAccum = 0;
        enemy.marker.visible = true;
        enemy.instance.root.position.set(enemy.x, enemy.y, enemy.z);
        this._crossfadeEnemy(enemy, enemy.actions.idleAction, 'idle', 0.15);
      }
      return;
    }

    if (enemy.attackCooldown > 0) enemy.attackCooldown = Math.max(0, enemy.attackCooldown - dt);
    if (enemy.oneShotTimer > 0) enemy.oneShotTimer = Math.max(0, enemy.oneShotTimer - dt);
    if (enemy.slowTimer > 0) {
      enemy.slowTimer = Math.max(0, enemy.slowTimer - dt);
      if (enemy.slowTimer <= 0) enemy.slowFactor = 1;
    }
    if (enemy.poisonTimer > 0 && enemy.poisonDps > 0) {
      enemy.poisonTimer = Math.max(0, enemy.poisonTimer - dt);
      enemy.poisonAccum = (enemy.poisonAccum || 0) + enemy.poisonDps * dt;
      if (enemy.poisonAccum >= 1) {
        const tickDmg = Math.floor(enemy.poisonAccum);
        enemy.poisonAccum -= tickDmg;
        enemy.hp = Math.max(0, enemy.hp - tickDmg);
        this.bus.emit('combat:enemyDamaged', { enemy, amount: tickDmg, isCrit: false });
        if (enemy.hp <= 0) {
          this._handleEnemyDeath(enemy, this._getPlayerCombatValues());
          return;
        }
      }
      if (enemy.poisonTimer <= 0) {
        enemy.poisonDps = 0;
        enemy.poisonAccum = 0;
      }
    }

    if (enemy.pendingStrikeTimer > 0) {
      enemy.pendingStrikeTimer -= dt;
      if (enemy.pendingStrikeTimer <= 0) {
        enemy.pendingStrikeTimer = -1;
        const dPlayer = Math.hypot(px - enemy.x, pz - enemy.z);
        if (this.playerState.alive) {
          if (enemy.archetype.isRanged) {
            this._fireEnemyProjectile(enemy, px, pz);
          } else if (dPlayer <= enemy.archetype.attackRange + 0.65) {
            this._applyDamageToPlayer(enemy.archetype.damage, enemy);
          }
        }
      }
    }

    // Suporte / Cura de aliados próximos (ex: Druida Corrompido)
    if (enemy.archetype.canHealAllies) {
      enemy.healTimer = (enemy.healTimer || 0) - dt;
      if (enemy.healTimer <= 0 && enemy.state !== 'idle') {
        if (this._trySupportHeal(enemy)) {
          enemy.healTimer = enemy.archetype.healCooldown || 7.5;
        }
      }
    }

    // Onda de choque periódica de Chefes Regionais
    if (enemy.archetype.bossShockwave && enemy.state === 'attack') {
      enemy.shockwaveTimer = (enemy.shockwaveTimer ?? 4.0) - dt;
      if (enemy.shockwaveTimer <= 0) {
        enemy.shockwaveTimer = enemy.archetype.shockwaveCooldown || 8.0;
        const rad = enemy.archetype.shockwaveRadius || 5.5;
        this.vfxSystem?.play(enemy.archetype.shockwaveVfx || 'fire_cataclysm', { x: enemy.x, y: enemy.y, z: enemy.z });
        const dNow = Math.hypot(px - enemy.x, pz - enemy.z);
        if (dNow <= rad && this.playerState.alive) {
          this._applyDamageToPlayer(Math.round(enemy.archetype.damage * 1.25), enemy);
        }
      }
    }

    const dToPlayer = Math.hypot(px - enemy.x, pz - enemy.z);
    const dToSpawn = Math.hypot(enemy.spawnX - enemy.x, enemy.spawnZ - enemy.z);
    const arch = enemy.archetype;

    if (!this.playerState.alive) {
      if (dToSpawn > 0.4) enemy.state = 'return';
      else enemy.state = 'idle';
    } else if (enemy.state === 'idle') {
      if (dToPlayer <= arch.detectionRange) {
        enemy.state = 'pursue';
      }
    } else if (enemy.state === 'pursue' || enemy.state === 'attack') {
      if (dToSpawn > arch.leashRange || dToPlayer > arch.leashRange) {
        enemy.state = 'return';
        enemy.pendingStrikeTimer = -1;
      } else if (dToPlayer <= arch.attackRange) {
        enemy.state = 'attack';
      } else {
        enemy.state = 'pursue';
      }
    } else if (enemy.state === 'return') {
      if (dToSpawn <= 0.45) {
        enemy.state = 'idle';
        enemy.hp = enemy.maxHp;
      } else if (dToPlayer <= arch.detectionRange * 0.75 && dToSpawn < arch.leashRange * 0.8) {
        enemy.state = 'pursue';
      }
    }

    if (enemy.state === 'pursue') {
      let tx = px;
      let tz = pz;
      if (dToPlayer < 4.2 && enemy.flankAngle) {
        const baseAng = Math.atan2(enemy.z - pz, enemy.x - px);
        const targetAng = baseAng + enemy.flankAngle * 0.45;
        const ringR = arch.attackRange * 0.85;
        tx = px + Math.cos(targetAng) * ringR;
        tz = pz + Math.sin(targetAng) * ringR;
      }
      this._moveEnemyToward(enemy, tx, tz, arch.moveSpeed * (enemy.slowFactor || 1), dt);
      if (enemy.oneShotTimer <= 0) {
        this._crossfadeEnemy(enemy, enemy.actions.runAction, 'run', 0.16, { speed: 1.05 });
      }
    } else if (enemy.state === 'attack') {
      const targetRot = Math.atan2(px - enemy.x, pz - enemy.z);
      let diff = targetRot - enemy.rotY;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      enemy.rotY += diff * (1 - Math.exp(-12 * dt));

      // Inimigos à distância recuam ligeiramente se o jogador fechar demais (mantêm postura tática)
      if (arch.isRanged && arch.minRange && dToPlayer < arch.minRange && dToSpawn < arch.leashRange * 0.85) {
        const awayX = enemy.x - (px - enemy.x);
        const awayZ = enemy.z - (pz - enemy.z);
        this._moveEnemyToward(enemy, awayX, awayZ, arch.moveSpeed * 0.72 * (enemy.slowFactor || 1), dt);
      }

      if (enemy.attackCooldown <= 0 && enemy.pendingStrikeTimer <= 0) {
        enemy.attackCooldown = arch.attackCooldown;
        enemy.pendingStrikeTimer = arch.attackHitDelay;
        enemy.oneShotTimer = 0.62;
        this._crossfadeEnemy(enemy, enemy.actions.attackAction, 'attack', 0.1, { loopOnce: true, speed: 1.15 });
      } else if (enemy.oneShotTimer <= 0) {
        this._crossfadeEnemy(enemy, enemy.actions.idleAction, 'idle', 0.16);
      }
    } else if (enemy.state === 'return') {
      this._moveEnemyToward(enemy, enemy.spawnX, enemy.spawnZ, arch.moveSpeed * 0.9, dt);
      if (enemy.oneShotTimer <= 0) {
        this._crossfadeEnemy(enemy, enemy.actions.walkAction, 'walk', 0.16);
      }
    } else {
      if (enemy.oneShotTimer <= 0) {
        this._crossfadeEnemy(enemy, enemy.actions.idleAction, 'idle', 0.2);
      }
    }

    enemy.instance.root.position.set(enemy.x, enemy.y, enemy.z);
    enemy.instance.root.rotation.y = enemy.rotY;
  }

  _separateEnemies(dt) {
    const n = this.enemies.length;
    if (n < 2) return;
    const blend = Math.min(1, dt * 8);
    for (let i = 0; i < n; i++) {
      const a = this.enemies[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < n; j++) {
        const b = this.enemies[j];
        if (!b.alive) continue;
        const minSep = a.archetype.collisionRadius + b.archetype.collisionRadius + 0.35;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);
        if (dist >= minSep) continue;

        const ux = dist > 0.001 ? dx / dist : Math.cos(i + j);
        const uz = dist > 0.001 ? dz / dist : Math.sin(i + j);
        const push = (minSep - dist) * 0.5 * blend;

        const resA = this.navGrid.resolveCollision(a.x - ux * push, a.z - uz * push, a.archetype.collisionRadius, a.x, a.z);
        a.x = resA.x;
        a.z = resA.z;
        a.y = getWalkableHeight(a.x, a.z);
        a.instance.root.position.set(a.x, a.y, a.z);

        const resB = this.navGrid.resolveCollision(b.x + ux * push, b.z + uz * push, b.archetype.collisionRadius, b.x, b.z);
        b.x = resB.x;
        b.z = resB.z;
        b.y = getWalkableHeight(b.x, b.z);
        b.instance.root.position.set(b.x, b.y, b.z);
      }
    }
  }

  _fireEnemyProjectile(enemy, px, pz) {
    const arch = enemy.archetype;
    const dx = px - enemy.x;
    const dz = pz - enemy.z;
    const dist = Math.hypot(dx, dz) || 1;
    const speed = arch.projectileSpeed || 14.0;
    const color = arch.projectileColor || 0xb978ff;

    const mat = new THREE.MeshBasicMaterial({ color });
    const mesh = new THREE.Mesh(this._projGeo, mat);
    const startY = enemy.y + 1.35;
    mesh.position.set(enemy.x, startY, enemy.z);
    this.group.add(mesh);

    this._enemyProjectiles.push({
      mesh,
      x: enemy.x,
      y: startY,
      z: enemy.z,
      vx: (dx / dist) * speed,
      vz: (dz / dist) * speed,
      life: 2.2,
      damage: arch.damage,
      attacker: enemy
    });
  }

  _updateEnemyProjectiles(dt, px, pz) {
    for (let i = this._enemyProjectiles.length - 1; i >= 0; i--) {
      const p = this._enemyProjectiles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.y = getWalkableHeight(p.x, p.z) + 1.15;
      p.mesh.position.set(p.x, p.y, p.z);

      const hitDist = Math.hypot(px - p.x, pz - p.z);
      if (hitDist < 0.95 && this.playerState.alive) {
        this._applyDamageToPlayer(p.damage, p.attacker);
        p.life = 0;
      }

      if (p.life <= 0) {
        this.group.remove(p.mesh);
        p.mesh.material.dispose();
        this._enemyProjectiles.splice(i, 1);
      }
    }
  }

  _trySupportHeal(healer) {
    let target = null;
    let lowestRatio = 0.85;
    for (const other of this.enemies) {
      if (!other.alive || other === healer) continue;
      const d = Math.hypot(other.x - healer.x, other.z - healer.z);
      if (d > 14) continue;
      const ratio = other.hp / other.maxHp;
      if (ratio < lowestRatio) {
        lowestRatio = ratio;
        target = other;
      }
    }
    if (!target) return false;
    target.hp = Math.min(target.maxHp, target.hp + (healer.archetype.healAmount || 25));
    this.vfxSystem?.play('holy_consecration', { x: target.x, y: target.y, z: target.z });
    return true;
  }

  _updateRegionalSpawns(px, pz) {
    for (let i = 0; i < REGIONAL_SPAWN_ZONES.length; i++) {
      const zone = REGIONAL_SPAWN_ZONES[i];
      if (this._spawnedZones.has(zone.id)) continue;
      const d = Math.hypot(px - zone.x, pz - zone.z);
      if (d <= ZONE_STREAM_RADIUS) {
        this._spawnedZones.add(zone.id);
        const defs = zone.spawns.map((s) => ({
          id: s.id,
          archetype: s.archetype,
          x: zone.x + s.dx,
          z: zone.z + s.dz,
          zoneId: zone.id,
          region: zone.region
        }));
        this.spawnEncounters(defs);
        break; // Carrega no máximo 1 nova zona por frame
      }
    }
  }

  update(dt) {
    const px = this.player.position.x;
    const pz = this.player.position.z;

    this._updateRegionalSpawns(px, pz);
    this._updatePlayerCombat(dt);
    this._updateEnemyProjectiles(dt, px, pz);

    const hibSq = ENEMY_HIBERNATE_RADIUS * ENEMY_HIBERNATE_RADIUS;
    for (const enemy of this.enemies) {
      const dx = enemy.x - px;
      const dz = enemy.z - pz;
      const active = dx * dx + dz * dz <= hibSq;
      if (enemy.instance?.root) enemy.instance.root.visible = active;
      if (!active) continue;
      this._updateEnemy(enemy, dt, px, pz);
    }
    this._separateEnemies(dt);
  }
}
