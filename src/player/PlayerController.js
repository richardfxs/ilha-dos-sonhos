import * as THREE from 'three';
import { getWalkableHeight } from '../world/TerrainHeight.js';
import { getDominantRegion, REGIONS } from '../regions/RegionConfig.js';
import { PlayerMesh } from './PlayerMesh.js';

export class PlayerController {
  constructor(scene, camera, navGrid, bus, pickTargets, npcSystem = null) {
    this.scene = scene;
    this.camera = camera;
    this.navGrid = navGrid;
    this.bus = bus;
    this.npcSystem = npcSystem;

    if (Array.isArray(pickTargets)) {
      this.terrainChunks = null;
      this.pickTargets = pickTargets;
    } else {
      this.terrainChunks = pickTargets.terrainChunks || [];
      this.bridgePickMeshes = pickTargets.bridgePickMeshes || [];
      this.pickTargets = [];
    }
    this._localTargets = [];

    this.playerMesh = new PlayerMesh();
    this.scene.add(this.playerMesh.root);

    this.position = new THREE.Vector3(0, getWalkableHeight(0, 24), 24);
    this.playerMesh.root.position.copy(this.position);

    this.path = [];
    this.baseMoveSpeed = 7.4;
    this.moveSpeed = this.baseMoveSpeed;
    this.accel = 28.0;
    this.vx = 0;
    this.vz = 0;
    this.heading = Math.PI;
    this.currentRegionId = 'eldoria';
    this._lastGoalCellKey = -1;
    this.pendingInteractNpc = null;
    this.dialogueOpen = false;
    this.combatSystem = null;

    this.raycaster = new THREE.Raycaster();
    this.pointerVec = new THREE.Vector2();

    this.bus.on('input:moveClick', (ev) => this._handleClickMove(ev));
    this.bus.on('player:teleportRegion', (regionId) => this.teleportToRegion(regionId));
    this.bus.on('player:teleportWorld', ({ x, z }) => this.teleportTo(x, z));
    this.bus.on('dialogue:opened', () => { this.dialogueOpen = true; });
    this.bus.on('dialogue:closed', () => { this.dialogueOpen = false; });
    this.bus.on('talents:changed', ({ derivedStats }) => {
      this.moveSpeed = this.baseMoveSpeed * (1 + (derivedStats?.moveSpeedPct || 0));
    });
  }

  _collectPickTargets() {
    if (!this.terrainChunks) return this.pickTargets;
    this._localTargets.length = 0;
    const px = this.position.x;
    const pz = this.position.z;
    const maxDistSq = 95 * 95;

    for (let i = 0; i < this.terrainChunks.length; i++) {
      const c = this.terrainChunks[i];
      if (!c.mesh.visible) continue;
      const dx = c.centerX - px;
      const dz = c.centerZ - pz;
      if (dx * dx + dz * dz <= maxDistSq) {
        this._localTargets.push(c.mesh);
      }
    }
    for (let i = 0; i < this.bridgePickMeshes.length; i++) {
      this._localTargets.push(this.bridgePickMeshes[i]);
    }
    return this._localTargets;
  }

  setCombatSystem(combatSystem) {
    this.combatSystem = combatSystem;
  }

  moveToWorldPoint(tx, tz) {
    const approach = this.navGrid.findPath(this.position.x, this.position.z, tx, tz);
    if (approach.length > 0) {
      this.path = approach;
    }
  }

  _handleClickMove({ x, y, continuous }) {
    if (this.combatSystem && !this.combatSystem.canPlayerAct()) {
      return;
    }

    this.pointerVec.set(x, y);
    this.raycaster.setFromCamera(this.pointerVec, this.camera);

    // Clique simples em inimigo inicia aproximação e ataque corpo a corpo
    if (!continuous && this.combatSystem) {
      const hitEnemy = this.combatSystem.pickEnemy(this.raycaster.ray);
      if (hitEnemy) {
        this.pendingInteractNpc = null;
        if (this.dialogueOpen) this.bus.emit('dialogue:requestClose');
        this.combatSystem.commandAttack(hitEnemy);
        return;
      }
    }

    // Clique simples em NPC inicia interação (ou caminha até ele antes de abrir o diálogo)
    if (!continuous && this.npcSystem) {
      const hitNpc = this.npcSystem.pickNPC(this.raycaster.ray);
      if (hitNpc) {
        this.combatSystem?.clearTarget();
        const d = Math.hypot(hitNpc.x - this.position.x, hitNpc.z - this.position.z);
        if (d <= hitNpc.interactionRadius + 0.6) {
          this.path = [];
          this.pendingInteractNpc = null;
          this.heading = Math.atan2(hitNpc.x - this.position.x, hitNpc.z - this.position.z);
          this.npcSystem.interactWith(hitNpc.id);
          return;
        }
        this.pendingInteractNpc = hitNpc;
        const approach = this.navGrid.findPath(this.position.x, this.position.z, hitNpc.x, hitNpc.z);
        if (approach.length > 0) this.path = approach;
        return;
      }
    }

    if (this.dialogueOpen && !continuous) {
      this.bus.emit('dialogue:requestClose');
    }

    const targets = this._collectPickTargets();
    if (!targets.length) return;

    const hits = this.raycaster.intersectObjects(targets, false);
    if (!hits.length) return;

    this.pendingInteractNpc = null;
    if (!continuous) {
      this.combatSystem?.clearTarget();
    }
    const pt = hits[0].point;
    const cell = this.navGrid.worldToGrid(pt.x, pt.z);
    const cellKey = cell.gz * this.navGrid.cols + cell.gx;
    if (continuous && cellKey === this._lastGoalCellKey && this.path.length > 0) {
      return;
    }
    this._lastGoalCellKey = cellKey;

    const path = this.navGrid.findPath(this.position.x, this.position.z, pt.x, pt.z);
    if (path.length > 0) {
      this.path = path;
      // Preserva ponto exato do clique no destino final se estiver desobstruído
      const goalCell = this.navGrid.worldToGrid(pt.x, pt.z);
      if (this.navGrid.isWalkableCell(goalCell.gx, goalCell.gz)) {
        const res = this.navGrid.resolveCollision(pt.x, pt.z, 0.45, pt.x, pt.z);
        if (!res.collided) {
          this.path[this.path.length - 1] = { x: pt.x, z: pt.z };
        }
      }
    }
  }

  teleportTo(x, z) {
    const cell = this.navGrid.worldToGrid(x, z);
    const safe = this.navGrid.findNearestWalkableCell(cell.gx, cell.gz, 24);
    const wx = safe ? this.navGrid.gridToWorld(safe.gx, safe.gz).x : x;
    const wz = safe ? this.navGrid.gridToWorld(safe.gx, safe.gz).z : z;
    this.position.set(wx, getWalkableHeight(wx, wz), wz);
    this.playerMesh.root.position.copy(this.position);
    this.path = [];
    this.vx = 0;
    this.vz = 0;
    this._lastGoalCellKey = -1;
    this.pendingInteractNpc = null;
    if (this.dialogueOpen) this.bus.emit('dialogue:requestClose');
    this._checkRegionChange();
  }

  teleportToRegion(regionId) {
    const reg = REGIONS[regionId];
    if (!reg) return;
    this.teleportTo(reg.spawn.x, reg.spawn.z);
  }

  _checkRegionChange() {
    const dom = getDominantRegion(this.position.x, this.position.z);
    if (dom.id !== this.currentRegionId) {
      this.currentRegionId = dom.id;
      this.bus.emit('region:changed', dom);
    }
  }

  update(dt) {
    if (this.combatSystem && !this.combatSystem.playerState.alive) {
      this.path = [];
      this.vx = 0;
      this.vz = 0;
      this.playerMesh.updateAnimation(dt, 0, 0);
      return;
    }

    let desiredVx = 0;
    let desiredVz = 0;

    if (this.path.length > 0) {
      // Avança suavemente pontos intermediários (corner rounding)
      while (this.path.length > 1) {
        const dNext = Math.hypot(this.path[0].x - this.position.x, this.path[0].z - this.position.z);
        if (dNext < 0.95) this.path.shift();
        else break;
      }

      const target = this.path[0];
      const dx = target.x - this.position.x;
      const dz = target.z - this.position.z;
      const dist = Math.hypot(dx, dz);

      if (this.path.length === 1 && dist < 0.22) {
        this.path.shift();
        this._lastGoalCellKey = -1;
      } else if (dist > 0.001) {
        let targetSpeed = this.moveSpeed;
        if (this.path.length === 1 && dist < 2.2) {
          targetSpeed = Math.max(1.2, this.moveSpeed * (dist / 2.2));
        }
        desiredVx = (dx / dist) * targetSpeed;
        desiredVz = (dz / dist) * targetSpeed;
      }
    }

    // Aceleração e desaceleração contínuas
    const dvx = desiredVx - this.vx;
    const dvz = desiredVz - this.vz;
    const dvLen = Math.hypot(dvx, dvz);
    const maxStep = this.accel * dt;
    if (dvLen > maxStep) {
      this.vx += (dvx / dvLen) * maxStep;
      this.vz += (dvz / dvLen) * maxStep;
    } else {
      this.vx = desiredVx;
      this.vz = desiredVz;
    }

    const speed = Math.hypot(this.vx, this.vz);
    let turnRate = 0;

    if (speed > 0.04) {
      const prevX = this.position.x;
      const prevZ = this.position.z;
      const nextX = prevX + this.vx * dt;
      const nextZ = prevZ + this.vz * dt;

      const resolved = this.navGrid.resolveCollision(nextX, nextZ, 0.45, prevX, prevZ);
      let finalX = resolved.x;
      let finalZ = resolved.z;
      let didCollide = resolved.collided;

      // Separação dinâmica contra NPCs e inimigos vivos
      if (this.npcSystem) {
        const sep = this.npcSystem.resolvePlayerSeparation(finalX, finalZ, 0.45);
        if (sep.collided) {
          finalX = sep.x;
          finalZ = sep.z;
          didCollide = true;
        }
      }
      if (this.combatSystem) {
        const sepE = this.combatSystem.resolvePlayerSeparation(finalX, finalZ, 0.45);
        if (sepE.collided) {
          finalX = sepE.x;
          finalZ = sepE.z;
          didCollide = true;
        }
      }

      this.position.x = finalX;
      this.position.z = finalZ;

      if (didCollide && dt > 0.0001) {
        this.vx = (finalX - prevX) / dt;
        this.vz = (finalZ - prevZ) / dt;
      }

      const moveDx = this.position.x - prevX;
      const moveDz = this.position.z - prevZ;
      if (Math.hypot(moveDx, moveDz) > 0.001) {
        const targetHeading = Math.atan2(moveDx, moveDz);
        let diff = targetHeading - this.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const stepRot = diff * (1 - Math.exp(-12 * dt));
        this.heading += stepRot;
        turnRate = Math.max(-1, Math.min(1, diff * 0.65));
      }
    }

    const groundY = getWalkableHeight(this.position.x, this.position.z);
    this.position.y += (groundY - this.position.y) * (1 - Math.exp(-18 * dt));

    this.playerMesh.root.position.copy(this.position);
    this.playerMesh.root.rotation.y = this.heading;
    this.playerMesh.updateAnimation(dt, Math.min(1, speed / this.moveSpeed), turnRate);

    if (this.pendingInteractNpc) {
      const npc = this.pendingInteractNpc;
      const d = Math.hypot(npc.x - this.position.x, npc.z - this.position.z);
      if (d <= npc.interactionRadius) {
        this.path = [];
        this.pendingInteractNpc = null;
        this.heading = Math.atan2(npc.x - this.position.x, npc.z - this.position.z);
        this.npcSystem?.interactWith(npc.id);
      }
    }

    this._checkRegionChange();
  }
}
