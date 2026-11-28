import * as THREE from 'three';
import { getWalkableHeight } from '../world/TerrainHeight.js';

export const NPC_DEFINITIONS = [
  {
    id: 'eldoria_blacksmith',
    name: 'Torin, Mestre Ferreiro',
    role: 'blacksmith',
    file: 'npc-blacksmith.glb',
    targetHeight: 1.78,
    palette: {
      LightBlue: 0x3b2c22,
      Brown: 0x2a1d15,
      Brown2: 0x4b382a,
      Beige: 0x706558,
      Red: 0x5c241b
    },
    attachments: [
      {
        file: 'equip-hammer.glb',
        bones: ['Hand.R', 'MiddleHand.R'],
        targetSize: 0.62,
        offset: [0.02, -0.02, 0.06],
        rotation: [Math.PI * 0.5, 0, 0]
      }
    ],
    x: -13.8,
    z: -9.8,
    rotY: Math.PI,
    workAnim: 'sword_slash',
    workTimeScale: 0.78,
    workFacing: Math.PI,
    patrolWaypoints: [
      [-13.8, -9.8],
      [-13.8, -6.2]
    ],
    pauseDuration: 4.5,
    interactionRadius: 3.1,
    dialogueKey: 'blacksmith_forge'
  },
  {
    id: 'eldoria_innkeeper',
    name: 'Lyra da Estalagem',
    role: 'innkeeper',
    file: 'npc-innkeeper.glb',
    targetHeight: 1.68,
    hideNodes: ['Sword'],
    palette: {
      Black: 0x261d1c,
      LightBrown: 0x6b4731,
      DarkBrown: 0x3d241b,
      White: 0xa89b86,
      Gold: 0x9c7b40
    },
    x: -18.8,
    z: 19.2,
    rotY: Math.PI,
    workAnim: 'interact',
    workTimeScale: 0.85,
    patrolWaypoints: [
      [-18.8, 19.2],
      [-22.2, 19.0],
      [-19.5, 25.0]
    ],
    pauseDuration: 3.8,
    interactionRadius: 3.1,
    dialogueKey: 'innkeeper_rumors'
  },
  {
    id: 'eldoria_merchant',
    name: 'Corvin, Mercador',
    role: 'merchant',
    file: 'npc-merchant.glb',
    targetHeight: 1.74,
    palette: {
      Green: 0x35472d,
      LightGreen: 0x57633e,
      Brown: 0x4d3423,
      Brown2: 0x332218,
      Gold: 0xae8843
    },
    x: 10.2,
    z: 22.5,
    rotY: Math.PI * 0.5,
    workAnim: 'interact',
    workTimeScale: 0.85,
    workFacing: Math.PI * 0.5,
    patrolWaypoints: [
      [10.2, 22.5],
      [10.2, 28.5]
    ],
    pauseDuration: 4.2,
    interactionRadius: 3.1,
    dialogueKey: 'merchant_trade'
  },
  {
    id: 'eldoria_priest',
    name: 'Aldric, Sacerdote',
    role: 'priest',
    file: 'npc-priest.glb',
    targetHeight: 1.78,
    palette: {
      Blue: 0x2c2438,
      Metal: 0x85754e,
      Metal_Dark: 0x3b3540,
      Beige: 0x8a7d6b,
      Gold: 0xb08b47
    },
    x: 13.5,
    z: 1.2,
    rotY: 0,
    workAnim: 'idle_neutral',
    workFacing: 0,
    patrolWaypoints: [
      [13.5, 1.2],
      [9.5, 1.8],
      [17.5, 1.8]
    ],
    pauseDuration: 4.6,
    interactionRadius: 3.2,
    dialogueKey: 'priest_blessing'
  },
  {
    id: 'eldoria_guard_north',
    name: 'Sentinela do Norte',
    role: 'guard',
    file: 'npc-merchant.glb',
    targetHeight: 1.82,
    hideNodes: ['Backpack'],
    palette: {
      Green: 0x3b414c,
      LightGreen: 0x6b1f1c,
      Grey: 0x525866,
      Gold: 0xb89048,
      Brown: 0x2c2018,
      Brown2: 0x1e1612
    },
    attachments: [
      {
        file: 'equip-spear.glb',
        bones: ['Hand.R', 'MiddleHand.R'],
        targetSize: 1.88,
        offset: [0.02, 0.0, 0.1],
        rotation: [Math.PI * 0.5, 0, 0]
      },
      {
        file: 'equip-shield.glb',
        bones: ['LowerArm.L', 'Hand.L'],
        targetSize: 0.66,
        centerPivot: true,
        offset: [0.09, 0.14, 0.04],
        rotation: [0, Math.PI * 0.5, 0]
      }
    ],
    x: 2.6,
    z: -21.0,
    rotY: 0,
    patrolWaypoints: [
      [2.6, -21.0],
      [2.6, -5.5],
      [-2.6, -5.5],
      [-2.6, -21.0]
    ],
    pauseDuration: 2.4,
    interactionRadius: 3.1,
    dialogueKey: 'guard_mountains'
  },
  {
    id: 'eldoria_guard_east',
    name: 'Sentinela da Ponte',
    role: 'guard',
    file: 'npc-guard-east.glb',
    targetHeight: 1.74,
    palette: {
      Swat: 0x3b414c,
      Black: 0x23262d,
      Grey: 0x5d6473,
      Brown: 0x5e1e1b
    },
    attachments: [
      {
        file: 'equip-spear.glb',
        bones: ['Hand.R', 'MiddleHand.R'],
        targetSize: 1.82,
        offset: [0.02, 0.0, 0.1],
        rotation: [Math.PI * 0.5, 0, 0]
      },
      {
        file: 'equip-shield.glb',
        bones: ['LowerArm.L', 'Hand.L'],
        targetSize: 0.64,
        centerPivot: true,
        offset: [0.09, 0.14, 0.04],
        rotation: [0, Math.PI * 0.5, 0]
      }
    ],
    x: 29.0,
    z: 13.0,
    rotY: -Math.PI / 2,
    patrolWaypoints: [
      [29.0, 13.0],
      [14.5, 13.0],
      [14.5, 17.0],
      [29.0, 17.0]
    ],
    pauseDuration: 2.4,
    interactionRadius: 3.1,
    dialogueKey: 'guard_swamp'
  },
  {
    id: 'eldoria_scout',
    name: 'Batedora Kaelen',
    role: 'scout',
    file: 'npc-scout.glb',
    targetHeight: 1.7,
    palette: {
      Green: 0x2a3b28,
      LightGreen: 0x42573c,
      Brown: 0x4a3122,
      Brown_02: 0x362418
    },
    x: 5.5,
    z: 19.5,
    rotY: -0.7,
    patrolWaypoints: [
      [5.5, 19.5],
      [5.5, 9.8],
      [-4.2, 9.8],
      [-19.5, 14.8],
      [-4.2, 19.5]
    ],
    pauseDuration: 2.2,
    interactionRadius: 3.1,
    dialogueKey: 'scout_regions'
  },
  // Moradores conversando na Praça Central
  {
    id: 'villager_bram',
    name: 'Bram, Artesão',
    role: 'villager',
    file: 'npc-blacksmith.glb',
    targetHeight: 1.74,
    palette: {
      LightBlue: 0x4d5446,
      Brown: 0x3a2a1e,
      Brown2: 0x5c4738,
      Beige: 0x857b6c,
      Red: 0x62362a
    },
    x: -3.2,
    z: 9.2,
    rotY: 1.25,
    conversationPartner: 'villager_elena',
    interactionRadius: 3.0,
    dialogueKey: 'villager_gossip_a'
  },
  {
    id: 'villager_elena',
    name: 'Elena, Tecelã',
    role: 'villager',
    file: 'npc-innkeeper.glb',
    targetHeight: 1.66,
    hideNodes: ['Sword'],
    palette: {
      Black: 0x2f2b27,
      LightBrown: 0x5c5038,
      DarkBrown: 0x3b3024,
      White: 0x9d9484,
      Gold: 0x8c7040
    },
    x: -1.9,
    z: 9.6,
    rotY: -1.89,
    conversationPartner: 'villager_bram',
    interactionRadius: 3.0,
    dialogueKey: 'villager_gossip_b'
  },
  // Cidadãos circulando pelas ruas e praça
  {
    id: 'villager_henrik',
    name: 'Henrik, Viajante',
    role: 'villager',
    file: 'npc-merchant.glb',
    targetHeight: 1.75,
    palette: {
      Green: 0x383c47,
      LightGreen: 0x545966,
      Brown: 0x423024,
      Brown2: 0x2b2019,
      Gold: 0x8f7443
    },
    x: 0.0,
    z: 32.0,
    rotY: 0,
    patrolWaypoints: [
      [0.0, 32.0],
      [16.5, 33.5],
      [16.5, 15.0],
      [7.8, 10.6],
      [0.0, 26.5]
    ],
    pauseDuration: 3.0,
    interactionRadius: 3.0,
    dialogueKey: 'villager_stroll'
  },
  {
    id: 'villager_clara',
    name: 'Clara de Eldoria',
    role: 'villager',
    file: 'npc-scout.glb',
    targetHeight: 1.67,
    palette: {
      Green: 0x5e342c,
      LightGreen: 0x7d4c3e,
      Brown: 0x3f2d22,
      Brown_02: 0x2b1f18
    },
    x: -16.5,
    z: 34.0,
    rotY: 0,
    patrolWaypoints: [
      [-16.5, 34.0],
      [-4.5, 34.0],
      [-4.5, 22.0],
      [-15.5, 15.0]
    ],
    pauseDuration: 3.2,
    interactionRadius: 3.0,
    dialogueKey: 'villager_stroll'
  },
  // ==================== ENCONTROS REGIONAIS COM MISSÕES SECUNDÁRIAS ====================
  {
    id: 'regional_bram_merchant',
    name: 'Bram, Mercador Ferido',
    role: 'merchant',
    file: 'npc-merchant.glb',
    targetHeight: 1.74,
    palette: { Green: 0x4f3e2c, LightGreen: 0x6b563c, Brown: 0x3b281c, Brown2: 0x261a12, Gold: 0x9e7d3d },
    x: -11.5,
    z: 86.0,
    rotY: 0.35,
    workAnim: 'idle_neutral',
    interactionRadius: 3.6,
    dialogueKey: 'regional_bram_merchant'
  },
  {
    id: 'regional_selene_hermit',
    name: 'Selene, Eremita da Floresta',
    role: 'scout',
    file: 'npc-scout.glb',
    targetHeight: 1.7,
    palette: { Green: 0x243d2a, LightGreen: 0x3b593c, Brown: 0x30231a, Brown_02: 0x1e1712 },
    x: -476.0,
    z: -86.0,
    rotY: 0.8,
    workAnim: 'idle_neutral',
    interactionRadius: 3.4,
    dialogueKey: 'regional_selene_hermit'
  },
  {
    id: 'regional_mateus_scholar',
    name: 'Irmão Mateus, Pesquisador',
    role: 'priest',
    file: 'npc-priest.glb',
    targetHeight: 1.78,
    palette: { Blue: 0x2b3b36, Metal: 0x707d68, Metal_Dark: 0x2b332d, Beige: 0x7b7d6c, Gold: 0x998c50 },
    x: 456.0,
    z: 174.0,
    rotY: -0.6,
    workAnim: 'idle_neutral',
    interactionRadius: 3.4,
    dialogueKey: 'regional_mateus_scholar'
  },
  {
    id: 'regional_doran_miner',
    name: 'Doran, Minerador de Pedraferro',
    role: 'blacksmith',
    file: 'npc-blacksmith.glb',
    targetHeight: 1.8,
    palette: { LightBlue: 0x474f5c, Brown: 0x332820, Brown2: 0x4a3d33, Beige: 0x787670, Red: 0x6b2f24 },
    x: 256.0,
    z: -486.0,
    rotY: 0.5,
    workAnim: 'idle_neutral',
    interactionRadius: 3.4,
    dialogueKey: 'regional_doran_miner'
  },
  {
    id: 'regional_vaelen_veteran',
    name: 'Vaelen, Veterano das Cinzas',
    role: 'guard',
    file: 'npc-guard-east.glb',
    targetHeight: 1.84,
    palette: { Grey: 0x453d3b, DarkGrey: 0x242020, Brown: 0x36261e, Gold: 0x997942 },
    x: -116.0,
    z: 436.0,
    rotY: 0.2,
    workAnim: 'idle_neutral',
    interactionRadius: 3.4,
    dialogueKey: 'regional_vaelen_veteran'
  }
];

function lerpAngle(current, target, alpha) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

/**
 * Gerencia rotinas diárias, trabalho, conversas, patrulhas e interações por clique
 * ou proximidade dos NPCs de Eldoria sem criar bonecos primitivos.
 */
export class NPCSystem {
  constructor(scene, bus, navGrid, characterLoader = null) {
    this.scene = scene;
    this.bus = bus;
    this.navGrid = navGrid;
    this.characterLoader = characterLoader;

    this.group = new THREE.Group();
    this.group.name = 'WorldNPCs';
    this.scene.add(this.group);

    this.npcs = [];
    this.missingAssets = [];
    this._nearbyId = null;
    this._activeDialogueNpcId = null;
    this._checkTimer = 0;

    if (this.bus) {
      this.bus.on('dialogue:closed', () => {
        this._activeDialogueNpcId = null;
      });
    }
  }

  spawnAll() {
    if (!this.characterLoader) return;

    for (let idx = 0; idx < NPC_DEFINITIONS.length; idx++) {
      const def = NPC_DEFINITIONS[idx];
      const y = getWalkableHeight(def.x, def.z);
      const anchor = new THREE.Group();
      anchor.name = `NPC_${def.id}`;
      anchor.position.set(def.x, y, def.z);
      anchor.rotation.y = def.rotY;
      this.group.add(anchor);

      const char = this.characterLoader.instantiateCharacter(def.file, {
        roleKey: def.id,
        targetHeight: def.targetHeight,
        palette: def.palette,
        hideNodes: def.hideNodes || [],
        attachments: def.attachments || []
      });
      anchor.add(char.root);

      const idleAction =
        char.actions['humanarmature|idle'] ||
        char.actions.idle_neutral ||
        char.actions.idle ||
        Object.values(char.actions)[0] ||
        null;

      const walkAction =
        char.actions['humanarmature|walking'] ||
        char.actions.walk ||
        idleAction;

      const workAction = def.workAnim ? char.actions[def.workAnim.toLowerCase()] || idleAction : null;
      const greetAction = char.actions.wave || char.actions.interact || null;

      if (idleAction) {
        idleAction.reset().play();
        idleAction.time = (idx * 0.63) % Math.max(0.5, idleAction.getClip().duration || 1);
      }

      const isPatrol = Array.isArray(def.patrolWaypoints) && def.patrolWaypoints.length > 1;
      if (!isPatrol && this.navGrid) {
        this.navGrid.addCircleObstacle(def.x, def.z, 0.55);
      }

      this.npcs.push({
        ...def,
        y,
        anchor,
        modelLoaded: true,
        mixer: char.mixer,
        actions: char.actions,
        idleAction,
        walkAction,
        workAction,
        greetAction,
        activeAction: idleAction,
        activeState: 'idle',
        isPatrol,
        patrolIndex: 0,
        path: [],
        pauseTimer: isPatrol ? 1.2 + (idx % 4) * 0.8 : 0,
        gestureTimer: 2.0 + (idx % 3) * 1.3,
        greeted: false,
        radius: 0.45
      });
    }
  }

  initPatrols() {
    if (!this.navGrid) return;
    for (const npc of this.npcs) {
      if (!npc.isPatrol) continue;
      npc.patrolIndex = 1 % npc.patrolWaypoints.length;
      const [tx, tz] = npc.patrolWaypoints[npc.patrolIndex];
      npc.path = this.navGrid.findPath(npc.x, npc.z, tx, tz);
    }
  }

  _switchAnim(npc, action, state, fade = 0.22) {
    if (!action || npc.activeState === state) return;
    if (npc.activeAction) npc.activeAction.fadeOut(fade);
    action.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).fadeIn(fade).play();
    npc.activeAction = action;
    npc.activeState = state;
  }

  pickNPC(ray) {
    if (!this.group.visible) return null;
    const center = new THREE.Vector3();
    let best = null;
    let bestDistSq = Infinity;
    const rSq = 0.85 * 0.85;

    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];
      if (!npc.modelLoaded) continue;
      center.set(npc.x, npc.y + 1.0, npc.z);
      const dSq = ray.distanceSqToPoint(center);
      if (dSq <= rSq) {
        const camDistSq = ray.origin.distanceToSquared(center);
        if (camDistSq < bestDistSq) {
          bestDistSq = camDistSq;
          best = npc;
        }
      }
    }
    return best;
  }

  getNearbyNPC() {
    if (!this._nearbyId) return null;
    return this.npcs.find((n) => n.id === this._nearbyId) || null;
  }

  resolvePlayerSeparation(px, pz, playerRadius = 0.45) {
    let x = px;
    let z = pz;
    let collided = false;
    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];
      if (!npc.modelLoaded) continue;
      const minD = npc.radius + playerRadius;
      const dx = x - npc.x;
      const dz = z - npc.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD) {
        collided = true;
        const d = Math.sqrt(dSq) || 0.001;
        const push = minD - d;
        x += (dx / d) * push;
        z += (dz / d) * push;
      }
    }
    return { x, z, collided };
  }

  interactWith(npcId) {
    const npc = this.npcs.find((n) => n.id === npcId);
    if (!npc) return null;
    this._activeDialogueNpcId = npc.id;
    this.bus.emit('npc:interact', {
      id: npc.id,
      name: npc.name,
      role: npc.role,
      dialogueKey: npc.dialogueKey,
      x: npc.x,
      y: npc.y,
      z: npc.z
    });
    return npc;
  }

  interactNearest() {
    if (!this._nearbyId) return null;
    return this.interactWith(this._nearbyId);
  }

  update(dt, _elapsed, playerPos = null) {
    if (!this.group.visible) return;

    const rotSmooth = 1 - Math.exp(-8 * dt);
    const walkSpeed = 1.75;

    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];
      if (!npc.modelLoaded) continue;

      const distToPlayer = playerPos
        ? Math.hypot(playerPos.x - npc.x, playerPos.z - npc.z)
        : Infinity;

      // Culling individual por distância para suportar NPCs em todas as 6 regiões sem custo ocioso
      const withinStream = distToPlayer <= 165;
      npc.anchor.visible = withinStream;
      if (!withinStream) continue;

      const playerNear = distToPlayer <= npc.interactionRadius;
      const inDialogue = this._activeDialogueNpcId === npc.id;

      if ((inDialogue || (playerNear && npc.isPatrol)) && playerPos) {
        const faceAng = Math.atan2(playerPos.x - npc.x, playerPos.z - npc.z);
        npc.rotY = lerpAngle(npc.rotY, faceAng, rotSmooth);
        npc.anchor.rotation.y = npc.rotY;
        if (!npc.greeted && npc.greetAction && !inDialogue) {
          npc.greeted = true;
          this._switchAnim(npc, npc.greetAction, 'greet', 0.18);
          npc.greetAction.setLoop(THREE.LoopOnce, 1);
          npc.greetAction.clampWhenFinished = false;
        } else if (npc.activeState !== 'greet' || !npc.activeAction?.isRunning() || inDialogue) {
          this._switchAnim(npc, npc.idleAction, 'idle', 0.24);
        }
      } else {
        npc.greeted = false;

        if (npc.isPatrol) {
          if (npc.pauseTimer > 0) {
            npc.pauseTimer -= dt;
            if (npc.workFacing !== undefined) {
              npc.rotY = lerpAngle(npc.rotY, npc.workFacing, rotSmooth * 0.7);
              npc.anchor.rotation.y = npc.rotY;
            }
            if (npc.workAction && npc.patrolIndex === 0) {
              this._switchAnim(npc, npc.workAction, 'work', 0.25);
              if (npc.activeAction && npc.workTimeScale) {
                npc.activeAction.timeScale = npc.workTimeScale;
              }
            } else {
              this._switchAnim(npc, npc.idleAction, 'idle', 0.24);
            }
          } else if (npc.path.length > 0) {
            const target = npc.path[0];
            const dx = target.x - npc.x;
            const dz = target.z - npc.z;
            const dist = Math.hypot(dx, dz);

            if (dist < 0.35) {
              npc.path.shift();
              if (npc.path.length === 0) {
                npc.pauseTimer = (npc.pauseDuration || 2.8) + (i % 3) * 0.6;
                npc.patrolIndex = (npc.patrolIndex + 1) % npc.patrolWaypoints.length;
                const [nx, nz] = npc.patrolWaypoints[npc.patrolIndex];
                npc.path = this.navGrid.findPath(npc.x, npc.z, nx, nz);
              }
            } else {
              const step = Math.min(dist, walkSpeed * dt);
              let nextX = npc.x + (dx / dist) * step;
              let nextZ = npc.z + (dz / dist) * step;

              if (this.navGrid) {
                const res = this.navGrid.resolveCollision(nextX, nextZ, npc.radius, npc.x, npc.z);
                nextX = res.x;
                nextZ = res.z;
              }

              for (let j = 0; j < this.npcs.length; j++) {
                if (i === j) continue;
                const other = this.npcs[j];
                const minD = 1.15;
                const sdx = nextX - other.x;
                const sdz = nextZ - other.z;
                const sdSq = sdx * sdx + sdz * sdz;
                if (sdSq < minD * minD && sdSq > 1e-5) {
                  const sd = Math.sqrt(sdSq);
                  const push = (minD - sd) * 0.5;
                  nextX += (sdx / sd) * push;
                  nextZ += (sdz / sd) * push;
                }
              }

              npc.x = nextX;
              npc.z = nextZ;
              npc.y = getWalkableHeight(npc.x, npc.z);
              npc.anchor.position.set(npc.x, npc.y, npc.z);

              const moveAng = Math.atan2(dx, dz);
              npc.rotY = lerpAngle(npc.rotY, moveAng, rotSmooth);
              npc.anchor.rotation.y = npc.rotY;

              this._switchAnim(npc, npc.walkAction, 'walk', 0.2);
              if (npc.activeAction) {
                npc.activeAction.timeScale = 1.0;
              }
            }
          } else {
            this._switchAnim(npc, npc.idleAction, 'idle', 0.24);
          }
        } else {
          // Moradores em conversa na praça: gestos alternados naturais
          if (playerNear && playerPos) {
            const faceAng = Math.atan2(playerPos.x - npc.x, playerPos.z - npc.z);
            npc.rotY = lerpAngle(npc.rotY, faceAng, rotSmooth);
            npc.anchor.rotation.y = npc.rotY;
            this._switchAnim(npc, npc.idleAction, 'idle', 0.24);
          } else {
            npc.rotY = lerpAngle(npc.rotY, NPC_DEFINITIONS[i].rotY, rotSmooth * 0.5);
            npc.anchor.rotation.y = npc.rotY;
            npc.gestureTimer -= dt;
            if (npc.gestureTimer <= 0) {
              npc.gestureTimer = 4.2 + (i % 3) * 1.4;
              const talkAnim = npc.actions.interact || npc.actions.wave;
              if (talkAnim) {
                this._switchAnim(npc, talkAnim, 'talk', 0.2);
                talkAnim.setLoop(THREE.LoopOnce, 1);
                talkAnim.clampWhenFinished = false;
              }
            } else if (npc.activeState !== 'talk' || !npc.activeAction?.isRunning()) {
              this._switchAnim(npc, npc.idleAction, 'idle', 0.25);
            }
          }
        }
      }

      if (npc.mixer) npc.mixer.update(dt);
    }

    if (!playerPos) return;
    this._checkTimer += dt;
    if (this._checkTimer < 0.12) return;
    this._checkTimer = 0;

    let nearest = null;
    let nearestDist = Infinity;
    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];
      if (!npc.modelLoaded) continue;
      const d = Math.hypot(npc.x - playerPos.x, npc.z - playerPos.z);
      if (d <= npc.interactionRadius && d < nearestDist) {
        nearestDist = d;
        nearest = npc;
      }
    }

    const nextId = nearest ? nearest.id : null;
    if (nextId !== this._nearbyId) {
      this._nearbyId = nextId;
      this.bus.emit(
        'npc:nearby',
        nearest
          ? {
              id: nearest.id,
              name: nearest.name,
              role: nearest.role,
              dialogueKey: nearest.dialogueKey,
              x: nearest.x,
              y: nearest.y,
              z: nearest.z
            }
          : null
      );
    }
  }

  dispose() {
    for (const npc of this.npcs) {
      if (npc.mixer) npc.mixer.stopAllAction();
      npc.anchor.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
      });
    }
    this.npcs.length = 0;
  }
}
