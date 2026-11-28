import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { getWalkableHeight } from '../world/TerrainHeight.js';
import {
  HERO_BASE_BODY,
  HERO_OUTFIT_CATALOG,
  HERO_DEFAULT_LOADOUT,
  HERO_STARTER_LOADOUT,
  configureShadowAndSkin,
  collectBoneMap,
  inspectSkeletonFit,
  keepHeadOnlyForArmoredBody,
  rebindPartToBodySkeleton,
  attachNormalizedProp,
  applyEquipmentToHeroRig,
  retargetClipPreserveProportions,
  loadHeroAnimationClips
} from './HeroAssembler.js';

export { HERO_OUTFIT_CATALOG };

export const OPTION_A_BODIES = [
  {
    ...HERO_BASE_BODY,
    recommended: true,
    silhouette: 'Ombros largos, tórax atlético e proporções heroicas de Action RPG',
    suitability: 'Melhor encaixe para armaduras pesadas e médias de fantasia sombria'
  },
  {
    id: 'Male_Regular',
    file: '/assets/models/hero/Base Characters/Godot - UE/Regular_Male_FullBody.gltf',
    fallbackFiles: ['/assets/models/hero/Male_Regular.glb', '/assets/models/hero/Regular_Male_FullBody.gltf', '/assets/models/hero/Male_Regular.gltf'],
    recommended: false,
    silhouette: 'Proporção humana esguia e realista, alinhada a Torin/Aldric',
    suitability: 'Ótimo para arqueiro, ladino ou cavaleiro leve (ausente no pacote Standard gratuito)'
  },
  {
    id: 'Female_Superhero',
    file: '/assets/models/hero/Base Characters/Godot - UE/Superhero_Female_FullBody.gltf',
    fallbackFiles: ['/assets/models/hero/Female_Superhero.glb', '/assets/models/hero/Superhero_Female_FullBody.gltf'],
    recommended: false,
    silhouette: 'Atlética e imponente, boa leitura em câmera isométrica',
    suitability: 'Ideal caso opte por protagonista feminina guerreira/paladina'
  },
  {
    id: 'Female_Regular',
    file: '/assets/models/hero/Base Characters/Godot - UE/Regular_Female_FullBody.gltf',
    fallbackFiles: ['/assets/models/hero/Female_Regular.glb'],
    recommended: false,
    silhouette: 'Proporção humana equilibrada e clássica',
    suitability: 'Versátil para feiticeira, batedora ou guerreira leve'
  },
  {
    id: 'Male_Teen',
    file: '/assets/models/hero/Base Characters/Godot - UE/Teen_Male_FullBody.gltf',
    fallbackFiles: ['/assets/models/hero/Male_Teen.glb'],
    recommended: false,
    silhouette: 'Mais baixo e jovem, menos imponente em armaduras pesadas',
    suitability: 'Inadequado para cavaleiro veterano dark fantasy'
  },
  {
    id: 'Female_Teen',
    file: '/assets/models/hero/Base Characters/Godot - UE/Teen_Female_FullBody.gltf',
    fallbackFiles: ['/assets/models/hero/Female_Teen.glb'],
    recommended: false,
    silhouette: 'Estatura reduzida e traços juvenis',
    suitability: 'Pouca presença visual para protagonista principal'
  }
];

const POSE_CLIP_CANDIDATES = {
  idle: ['Idle_Shield_Loop', 'Sword_Idle', 'Idle_Loop'],
  walk: ['Walk_Loop', 'Jog_Fwd_Loop', 'Walk_Formal_Loop'],
  combat: ['Sword_Regular_Combo', 'Sword_Heavy_Combo', 'Sword_Attack'],
  block: ['Idle_Shield_Loop', 'Sword_Block']
};

/**
 * Palco comparativo para inspeção visual de armaduras e variações de capuz/textura
 * reutilizando as funções compartilhadas de HeroAssembler.js.
 */
export class HeroPreviewStage {
  constructor(scene, isoCamera = null, camera = null) {
    this.scene = scene;
    this.isoCamera = isoCamera;
    this.camera = camera || isoCamera?.camera || null;
    this.loader = new GLTFLoader();
    this.texLoader = new THREE.TextureLoader();

    this.group = new THREE.Group();
    this.group.name = 'HeroPreviewStage';
    this.group.visible = false;
    this.scene.add(this.group);

    this.recommendedBody = OPTION_A_BODIES[0];
    this.mixers = [];
    this.heroSlots = [];
    this.loadedBodies = [];
    this.loadedTextures = [];
    this.comparisonCenter = new THREE.Vector3(0, 6, 32);
    this.slotCount = 1;
    this.lastFitReports = [];
    this.inventory = null;
    this.syncMode = false;
  }

  bindEquipmentState(inventorySystem, bus) {
    this.inventory = inventorySystem;
    if (bus) {
      bus.on('equipment:changed', ({ equipped }) => {
        if (this.group.visible && this.syncMode) {
          this.syncEquippedVisuals(equipped);
        }
      });
    }
  }

  async syncEquippedVisuals(equippedMap = null) {
    const eq = equippedMap || this.inventory?.getEquippedMap() || {};
    for (const slot of this.heroSlots) {
      await applyEquipmentToHeroRig(slot.root, eq, this.loader);
    }
  }

  async loadEquippedHeroPreview({ centerX = 0, centerZ = 32.0, animName = 'Idle_Loop' } = {}) {
    this.clear();
    this.syncMode = true;
    const baseY = getWalkableHeight(centerX, centerZ);
    this.comparisonCenter.set(centerX, baseY, centerZ);
    this._addPreviewLighting(centerX, baseY, centerZ);

    const clipMap = await loadHeroAnimationClips(this.loader);
    const clip = clipMap.get(animName) || clipMap.get('Idle_Shield_Loop') || null;
    this.slotCount = 1;

    const rep = await this._assembleHeroSlot({
      bodyDef: OPTION_A_BODIES[0],
      x: centerX,
      z: centerZ,
      outfitFiles: HERO_STARTER_LOADOUT.outfitFiles,
      hairFiles: HERO_STARTER_LOADOUT.hairFiles,
      weaponFile: null,
      shieldFile: null,
      hideHood: true,
      textureVariant: 'ranger_default',
      clip
    });

    // Marca roupas comuns como base_clothes para alternância limpa com armaduras
    for (const slot of this.heroSlots) {
      slot.root.traverse((o) => {
        if ((o.isMesh || o.isSkinnedMesh) && (o.name || '').toLowerCase().includes('peasant')) {
          o.userData.previewRole = 'base_clothes';
        }
      });
    }

    await this.syncEquippedVisuals();
    this.lastFitReports = [rep];
    this.group.visible = this.loadedBodies.length > 0;
    return [rep];
  }

  inspectSkeletonFit(bodyRoot, target) {
    return inspectSkeletonFit(bodyRoot, target);
  }

  keepHeadOnlyForArmoredBody(bodyRoot, neckCutY = 1.49) {
    return keepHeadOnlyForArmoredBody(bodyRoot, neckCutY);
  }

  rebindPartToBodySkeleton(bodyRoot, partRoot, label = 'part', opts = {}) {
    return rebindPartToBodySkeleton(bodyRoot, partRoot, label, opts);
  }

  async _loadFirstAvailable(bodyDef) {
    const candidates = [bodyDef.file, ...(bodyDef.fallbackFiles || [])];
    for (const url of candidates) {
      try {
        const gltf = await this.loader.loadAsync(encodeURI(url));
        return { gltf, url };
      } catch {
        // tenta próximo caminho candidato
      }
    }
    return null;
  }

  _applyRangerTextureVariant(root, variantKey) {
    const texPath = HERO_OUTFIT_CATALOG.textures[variantKey];
    if (!texPath) return false;
    const tex = this.texLoader.load(encodeURI(texPath));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = false;
    this.loadedTextures.push(tex);

    let applied = 0;
    root.traverse((o) => {
      if (!o.isMesh && !o.isSkinnedMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (let i = 0; i < mats.length; i++) {
        const mat = mats[i];
        if (mat?.name && mat.name.includes('MI_Ranger')) {
          const clonedMat = mat.clone();
          clonedMat.map = tex;
          clonedMat.needsUpdate = true;
          if (Array.isArray(o.material)) o.material[i] = clonedMat;
          else o.material = clonedMat;
          applied++;
        }
      }
    });
    return applied > 0;
  }

  _addPreviewLighting(cx, baseY, cz) {
    const hemi = new THREE.HemisphereLight(0xdde6ff, 0x3b3026, 0.95);
    hemi.position.set(cx, baseY + 5, cz);
    this.group.add(hemi);

    const key = new THREE.PointLight(0xffe6c4, 3.2, 11, 1.5);
    key.position.set(cx + 1.4, baseY + 2.4, cz + 2.8);
    this.group.add(key);

    const rim = new THREE.PointLight(0x7faeff, 2.2, 10, 1.5);
    rim.position.set(cx - 1.5, baseY + 2.3, cz - 2.6);
    this.group.add(rim);
  }

  async _assembleHeroSlot({
    bodyDef,
    x,
    z,
    outfitFiles,
    hairFiles,
    weaponFile,
    shieldFile,
    hideHood = false,
    textureVariant = 'ranger_default',
    clip = null
  }) {
    const loaded = await this._loadFirstAvailable(bodyDef);
    const y = getWalkableHeight(x, z);

    if (!loaded) {
      return {
        id: bodyDef.id,
        status: 'not_present_in_downloaded_pack',
        expectedPaths: [bodyDef.file, ...(bodyDef.fallbackFiles || [])]
      };
    }

    const bodyRoot = SkeletonUtils.clone(loaded.gltf.scene);
    bodyRoot.position.set(x, y, z);
    configureShadowAndSkin(bodyRoot);

    const trimStats = keepHeadOnlyForArmoredBody(bodyRoot, 1.49);
    const partReports = [];

    for (const hairUrl of hairFiles) {
      try {
        const hg = await this.loader.loadAsync(encodeURI(hairUrl));
        const hScene = SkeletonUtils.clone(hg.scene);
        if (hairUrl.includes('Hair_SimpleParted')) {
          hScene.traverse((o) => {
            if (o.isMesh || o.isSkinnedMesh) {
              o.userData.previewRole = 'hair_top';
              o.visible = Boolean(hideHood);
            }
          });
        }
        partReports.push(rebindPartToBodySkeleton(bodyRoot, hScene, hairUrl));
      } catch {
        partReports.push({ label: hairUrl, attached: false, reason: 'file_not_found' });
      }
    }

    for (const armorUrl of outfitFiles) {
      try {
        const ag = await this.loader.loadAsync(encodeURI(armorUrl));
        const aScene = SkeletonUtils.clone(ag.scene);
        aScene.traverse((o) => {
          if ((o.name || '').includes('Head_Hood')) {
            o.userData.previewRole = 'hood';
            o.visible = !hideHood;
          }
        });
        partReports.push(rebindPartToBodySkeleton(bodyRoot, aScene, armorUrl, { recalculateInverses: true }));
      } catch {
        partReports.push({ label: armorUrl, attached: false, reason: 'file_not_found' });
      }
    }

    if (textureVariant && textureVariant !== 'ranger_default') {
      this._applyRangerTextureVariant(bodyRoot, textureVariant);
    }

    const bodyBones = collectBoneMap(bodyRoot);
    const rightHand = bodyBones.get('hand_r') || bodyBones.get('Hand.R');
    if (rightHand && weaponFile) {
      try {
        const wGltf = await this.loader.loadAsync(encodeURI(weaponFile));
        attachNormalizedProp(rightHand, wGltf.scene.clone(), {
          name: 'HeroPreviewWeapon',
          ...HERO_DEFAULT_LOADOUT.weapon
        });
      } catch {
        // arma opcional
      }
    }

    const leftForearm = bodyBones.get('lowerarm_l') || bodyBones.get('LowerArm.L') || bodyBones.get('hand_l');
    if (leftForearm && shieldFile) {
      try {
        const sGltf = await this.loader.loadAsync(encodeURI(shieldFile));
        attachNormalizedProp(leftForearm, sGltf.scene.clone(), {
          name: 'HeroPreviewShield',
          ...HERO_DEFAULT_LOADOUT.shield
        });
      } catch {
        // escudo opcional
      }
    }

    let mixer = null;
    let animFit = null;
    if (clip) {
      animFit = inspectSkeletonFit(bodyRoot, [clip]);
      if (animFit.compatible) {
        mixer = new THREE.AnimationMixer(bodyRoot);
        mixer.clipAction(retargetClipPreserveProportions(clip)).play();
        this.mixers.push(mixer);
      }
    }

    this.group.add(bodyRoot);
    this.heroSlots.push({ id: bodyDef.id, root: bodyRoot, mixer, defaultHoodVisible: !hideHood });
    this.loadedBodies.push(bodyDef.id);

    return {
      id: bodyDef.id,
      status: 'loaded_and_fitted',
      url: loaded.url,
      bonesCount: bodyBones.size,
      headTrimStats: trimStats,
      textureVariant,
      hoodVisible: !hideHood,
      animClip: clip?.name || null,
      animFit,
      parts: partReports
    };
  }

  async loadHeroComparison({
    centerX = 0,
    centerZ = 32.0,
    useModularParts = false,
    armorFiles = null,
    hairFiles = HERO_DEFAULT_LOADOUT.hairFiles,
    weaponFile = HERO_DEFAULT_LOADOUT.weapon.file,
    shieldFile = HERO_DEFAULT_LOADOUT.shield.file,
    animName = 'Idle_Shield_Loop',
    showVariantPair = true
  } = {}) {
    this.clear();
    const baseY = getWalkableHeight(centerX, centerZ);
    this.comparisonCenter.set(centerX, baseY, centerZ);
    this._addPreviewLighting(centerX, baseY, centerZ);

    const outfitFiles = armorFiles || (useModularParts ? HERO_OUTFIT_CATALOG.male_ranger_modular : [HERO_OUTFIT_CATALOG.male_ranger_full]);
    const clipMap = await loadHeroAnimationClips(this.loader);
    const clip = clipMap.get(animName) || clipMap.get('Idle_Loop') || null;

    const regularCheck = await this._loadFirstAvailable(OPTION_A_BODIES[1]);
    const hasRegular = Boolean(regularCheck);

    const report = [];
    if (hasRegular) {
      this.slotCount = 2;
      report.push(
        await this._assembleHeroSlot({
          bodyDef: OPTION_A_BODIES[0],
          x: centerX - 1.05,
          z: centerZ,
          outfitFiles,
          hairFiles,
          weaponFile,
          shieldFile,
          hideHood: false,
          textureVariant: 'ranger_default',
          clip
        })
      );
      report.push(
        await this._assembleHeroSlot({
          bodyDef: OPTION_A_BODIES[1],
          x: centerX + 1.05,
          z: centerZ,
          outfitFiles,
          hairFiles,
          weaponFile,
          shieldFile,
          hideHood: false,
          textureVariant: 'ranger_default',
          clip
        })
      );
    } else if (showVariantPair) {
      this.slotCount = 2;
      report.push(
        await this._assembleHeroSlot({
          bodyDef: OPTION_A_BODIES[0],
          x: centerX - 0.95,
          z: centerZ,
          outfitFiles,
          hairFiles,
          weaponFile,
          shieldFile,
          hideHood: false,
          textureVariant: 'ranger_default',
          clip
        })
      );
      report.push(
        await this._assembleHeroSlot({
          bodyDef: OPTION_A_BODIES[0],
          x: centerX + 0.95,
          z: centerZ,
          outfitFiles,
          hairFiles,
          weaponFile,
          shieldFile,
          hideHood: true,
          textureVariant: 'ranger_dark',
          clip
        })
      );
      report.push({
        id: 'Male_Regular',
        status: 'not_present_in_free_standard_pack',
        expectedPaths: [OPTION_A_BODIES[1].file, ...(OPTION_A_BODIES[1].fallbackFiles || [])]
      });
    } else {
      this.slotCount = 1;
      report.push(
        await this._assembleHeroSlot({
          bodyDef: OPTION_A_BODIES[0],
          x: centerX,
          z: centerZ,
          outfitFiles,
          hairFiles,
          weaponFile,
          shieldFile,
          hideHood: false,
          textureVariant: 'ranger_default',
          clip
        })
      );
    }

    this.lastFitReports = report;
    this.group.visible = this.loadedBodies.length > 0;
    return report;
  }

  async setAnimation(poseOrClip = 'idle') {
    const clipMap = await loadHeroAnimationClips(this.loader);
    const candidates = POSE_CLIP_CANDIDATES[poseOrClip] || [poseOrClip];
    let clip = null;
    for (const name of candidates) {
      if (clipMap.has(name)) {
        clip = clipMap.get(name);
        break;
      }
    }
    if (!clip) return { ok: false, reason: 'clip_not_found', requested: poseOrClip };

    const retargeted = retargetClipPreserveProportions(clip);
    for (const slot of this.heroSlots) {
      if (!slot.mixer) continue;
      slot.mixer.stopAllAction();
      slot.mixer.clipAction(retargeted).reset().play();
    }
    return { ok: true, clipName: clip.name };
  }

  setView(mode = 'isometric') {
    const { x: cx, y: cy, z: cz } = this.comparisonCenter;
    const distScale = this.slotCount > 1 ? 1.0 : 0.78;
    let pos;
    let lookAt;

    if (mode === 'front') {
      pos = new THREE.Vector3(cx, cy + 1.18, cz + 3.85 * distScale);
      lookAt = new THREE.Vector3(cx, cy + 1.0, cz);
    } else if (mode === 'back') {
      pos = new THREE.Vector3(cx, cy + 1.24, cz - 3.85 * distScale);
      lookAt = new THREE.Vector3(cx, cy + 1.0, cz);
    } else {
      pos = new THREE.Vector3(cx + 3.1 * distScale, cy + 3.2 * distScale, cz + 3.1 * distScale);
      lookAt = new THREE.Vector3(cx, cy + 0.95, cz);
    }

    if (this.isoCamera?.setPreviewOverride) {
      this.isoCamera.setPreviewOverride(pos, lookAt);
    } else if (this.camera) {
      this.camera.position.copy(pos);
      this.camera.lookAt(lookAt);
    }
    return { mode, position: pos.toArray(), lookAt: lookAt.toArray() };
  }

  resetCamera() {
    this.isoCamera?.clearPreviewOverride?.();
  }

  setHoodMode(mode = 'both') {
    for (const slot of this.heroSlots) {
      const showHood = mode === 'both' ? slot.defaultHoodVisible : mode === 'on';
      slot.root.traverse((o) => {
        if (o.userData?.previewRole === 'hood' || (o.name || '').includes('Head_Hood')) {
          o.visible = showHood;
        } else if (o.userData?.previewRole === 'hair_top') {
          o.visible = !showHood;
        }
      });
    }
    return { mode };
  }

  mountUI() {
    if (typeof document === 'undefined' || document.getElementById('hero-preview-toggle')) return;
    const gameRoot = document.getElementById('game-root') || document.body;

    const toggleBtn = document.createElement('button');
    toggleBtn.id = 'hero-preview-toggle';
    toggleBtn.className = 'hero-preview-toggle';
    toggleBtn.textContent = 'Prévia do Herói';

    const bar = document.createElement('div');
    bar.id = 'hero-preview-ui';
    bar.className = 'hero-preview-bar hidden';
    bar.innerHTML = `
      <div class="hpv-header">
        <span class="hpv-title">Prévia: Male_Superhero + Male_Ranger (Comparativo)</span>
        <span id="hpv-status" class="hpv-label"></span>
        <button id="hpv-close" class="btn-mini" title="Fechar prévia">✕</button>
      </div>
      <div class="hpv-controls">
        <div class="hpv-group" data-group="view">
          <span class="hpv-label">Ângulo:</span>
          <button class="hpv-btn active" data-view="front">Frente</button>
          <button class="hpv-btn" data-view="back">Costas</button>
          <button class="hpv-btn" data-view="isometric">Isométrica</button>
        </div>
        <div class="hpv-group" data-group="hood">
          <span class="hpv-label">Capuz:</span>
          <button class="hpv-btn active" data-hood="both">Comparar</button>
          <button class="hpv-btn" data-hood="on">On</button>
          <button class="hpv-btn" data-hood="off">Off</button>
        </div>
        <div class="hpv-group" data-group="pose">
          <span class="hpv-label">Pose:</span>
          <button class="hpv-btn active" data-pose="idle">Idle</button>
          <button class="hpv-btn" data-pose="walk">Caminhar</button>
          <button class="hpv-btn" data-pose="combat">Combate</button>
          <button class="hpv-btn" data-pose="block">Bloqueio</button>
        </div>
      </div>
    `;

    const blockCanvasEvents = (el) => {
      for (const evt of ['pointerdown', 'mousedown', 'click', 'wheel']) {
        el.addEventListener(evt, (e) => e.stopPropagation());
      }
    };
    blockCanvasEvents(toggleBtn);
    blockCanvasEvents(bar);

    const setActiveInGroup = (groupName, targetBtn) => {
      bar.querySelectorAll(`[data-group="${groupName}"] .hpv-btn`).forEach((b) => {
        b.classList.toggle('active', b === targetBtn);
      });
    };

    toggleBtn.addEventListener('click', async () => {
      toggleBtn.disabled = true;
      toggleBtn.textContent = 'Carregando prévia...';
      try {
        const rep = this.inventory
          ? await this.loadEquippedHeroPreview({ centerX: 0, centerZ: 32.0, animName: 'Idle_Loop' })
          : await this.loadHeroComparison({ centerX: 0, centerZ: 32.0, animName: 'Idle_Shield_Loop' });
        const loadedSlots = rep.filter((r) => r.status === 'loaded_and_fitted');
        const firstFit = loadedSlots.find((r) => r.animFit)?.animFit;
        const attachedParts = loadedSlots[0]?.parts?.filter((p) => p.attached).length || 0;
        const totalParts = loadedSlots[0]?.parts?.length || 0;
        const statusEl = bar.querySelector('#hpv-status');
        if (statusEl) {
          statusEl.textContent = firstFit
            ? `${loadedSlots.length} modelo(s) · Ossos ${firstFit.matchedCount}/${firstFit.targetBonesCount} · Sincronizado com Equipamento`
            : `${loadedSlots.length} modelo(s)`;
        }
        this.setView('front');
        setActiveInGroup('view', bar.querySelector('[data-view="front"]'));
        setActiveInGroup('pose', bar.querySelector('[data-pose="idle"]'));
        bar.classList.remove('hidden');
        toggleBtn.classList.add('hidden');
      } finally {
        toggleBtn.disabled = false;
        toggleBtn.textContent = 'Prévia do Herói';
      }
    });

    bar.querySelector('#hpv-close').addEventListener('click', () => {
      this.resetCamera();
      this.clear();
      bar.classList.add('hidden');
      toggleBtn.classList.remove('hidden');
    });

    bar.querySelectorAll('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setView(btn.dataset.view);
        setActiveInGroup('view', btn);
      });
    });

    bar.querySelectorAll('[data-hood]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setHoodMode(btn.dataset.hood);
        setActiveInGroup('hood', btn);
      });
    });

    bar.querySelectorAll('[data-pose]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await this.setAnimation(btn.dataset.pose);
        setActiveInGroup('pose', btn);
      });
    });

    gameRoot.appendChild(toggleBtn);
    gameRoot.appendChild(bar);
  }

  async loadComparisonLineup(centerX = 0, centerZ = 20) {
    this.clear();
    const baseY = getWalkableHeight(centerX, centerZ);
    this.comparisonCenter.set(centerX, baseY, centerZ);
    const results = [];

    for (let i = 0; i < OPTION_A_BODIES.length; i++) {
      const body = OPTION_A_BODIES[i];
      const loaded = await this._loadFirstAvailable(body);
      if (loaded) {
        const x = centerX + (i - 2.5) * 1.65;
        const y = getWalkableHeight(x, centerZ);
        const clone = SkeletonUtils.clone(loaded.gltf.scene);
        clone.position.set(x, y, centerZ);
        configureShadowAndSkin(clone);
        this.group.add(clone);
        this.loadedBodies.push(body.id);
        results.push({ id: body.id, status: 'loaded', url: loaded.url });
      } else {
        results.push({ id: body.id, status: 'not_present_in_downloaded_pack' });
      }
    }
    this.slotCount = Math.max(1, this.loadedBodies.length);
    this.group.visible = this.loadedBodies.length > 0;
    return results;
  }

  update(dt) {
    if (!this.group.visible) return;
    for (const m of this.mixers) m.update(dt);
  }

  clear() {
    for (const m of this.mixers) m.stopAllAction();
    this.mixers.length = 0;
    this.heroSlots.length = 0;
    this.loadedBodies.length = 0;
    this.lastFitReports = [];
    for (const tex of this.loadedTextures) tex.dispose();
    this.loadedTextures.length = 0;
    while (this.group.children.length > 0) {
      const c = this.group.children.pop();
      c.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
      });
    }
    this.group.visible = false;
  }
}
