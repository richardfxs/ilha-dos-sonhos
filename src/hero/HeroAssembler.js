import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export const HERO_BASE_BODY = {
  id: 'Male_Superhero',
  file: '/assets/models/hero/Base Characters/Godot - UE/Superhero_Male_FullBody.gltf',
  fallbackFiles: ['/assets/models/hero/Superhero_Male_FullBody.gltf', '/assets/models/hero/Male_Superhero.glb']
};

export const HERO_OUTFIT_CATALOG = {
  male_ranger_full: '/assets/models/hero/outfits/Exports/glTF (Godot-Unreal)/Outfits/Male_Ranger.gltf',
  male_ranger_modular: [
    '/assets/models/hero/outfits/Exports/glTF (Godot-Unreal)/Modular Parts/Male_Ranger_Head_Hood.gltf',
    '/assets/models/hero/outfits/Exports/glTF (Godot-Unreal)/Modular Parts/Male_Ranger_Body.gltf',
    '/assets/models/hero/outfits/Exports/glTF (Godot-Unreal)/Modular Parts/Male_Ranger_Acc_Pauldron.gltf',
    '/assets/models/hero/outfits/Exports/glTF (Godot-Unreal)/Modular Parts/Male_Ranger_Arms.gltf',
    '/assets/models/hero/outfits/Exports/glTF (Godot-Unreal)/Modular Parts/Male_Ranger_Legs.gltf',
    '/assets/models/hero/outfits/Exports/glTF (Godot-Unreal)/Modular Parts/Male_Ranger_Feet_Boots.gltf'
  ],
  male_peasant_full: '/assets/models/hero/outfits/Exports/glTF (Godot-Unreal)/Outfits/Male_Peasant.gltf',
  female_ranger_full: '/assets/models/hero/outfits/Exports/glTF (Godot-Unreal)/Outfits/Female_Ranger.gltf',
  female_peasant_full: '/assets/models/hero/outfits/Exports/glTF (Godot-Unreal)/Outfits/Female_Peasant.gltf',
  textures: {
    ranger_default: '/assets/models/hero/outfits/Textures/Ranger/T_Ranger_BaseColor.png',
    ranger_dark: '/assets/models/hero/outfits/Textures/Ranger/T_Ranger_3_BaseColor.png',
    peasant_default: '/assets/models/hero/outfits/Textures/Peasant/T_Peasant_BaseColor.png',
    peasant_alt: '/assets/models/hero/outfits/Textures/Peasant/T_Peasant_2_BaseColor.png'
  }
};

export const HERO_DEFAULT_LOADOUT = {
  body: HERO_BASE_BODY,
  outfitFiles: [HERO_OUTFIT_CATALOG.male_ranger_full],
  hairFiles: [
    '/assets/models/hero/Hair_SimpleParted.gltf',
    '/assets/models/hero/Hair_Beard.gltf',
    '/assets/models/hero/Eyebrows_Regular.gltf'
  ],
  hoodVisible: true,
  weapon: {
    file: '/assets/models/equipment/weapons/Claymore.glb',
    bone: 'hand_r',
    targetSize: 1.15,
    centerPivot: false,
    offset: [0, 0.04, 0],
    rotation: [Math.PI * 0.5, 0, 0]
  },
  shield: {
    file: '/assets/models/equipment/shields/Shield_Heater.glb',
    bone: 'lowerarm_l',
    targetSize: 0.48,
    centerPivot: true,
    offset: [-0.04, 0.11, 0.01],
    rotation: [0, -Math.PI * 0.5, 0]
  }
};

/**
 * Loadout inicial do protagonista: roupas comuns (Male_Peasant), sem armadura
 * de desenvolvimento, sem espada e sem escudo pré-equipados.
 */
export const HERO_STARTER_LOADOUT = {
  body: HERO_BASE_BODY,
  outfitFiles: [HERO_OUTFIT_CATALOG.male_peasant_full],
  hairFiles: [
    '/assets/models/hero/Hair_SimpleParted.gltf',
    '/assets/models/hero/Hair_Beard.gltf',
    '/assets/models/hero/Eyebrows_Regular.gltf'
  ],
  hoodVisible: false,
  weapon: null,
  shield: null
};

const HERO_ANIMATION_LIBRARIES = [
  '/assets/models/hero/animations/UAL1_Standard.glb',
  '/assets/models/hero/animations/UAL2_Standard.glb'
];

const HERO_CLIP_KEYS = [
  'Idle_Shield_Loop',
  'Sword_Idle',
  'Idle_Loop',
  'Walk_Loop',
  'Jog_Fwd_Loop',
  'Sprint_Loop',
  'Sword_Regular_A',
  'Sword_Regular_B',
  'Sword_Regular_Combo',
  'Sword_Heavy_Combo',
  'Sword_Attack',
  'Sword_Block',
  'Spell_Simple_Enter',
  'Spell_Simple_Shoot',
  'Hit_Chest',
  'Hit_Knockback',
  'Death01'
];

const sharedLoader = new GLTFLoader();
const gltfAssetCache = new Map();
let cachedAnimPromise = null;

/**
 * Carrega e reutiliza GLBs/GLTFs em cache por URL para eliminar travamentos
 * (stuttering) ao equipar ou trocar itens em tempo real.
 */
export function loadCachedGltf(url, loader = sharedLoader) {
  const key = encodeURI(url);
  if (!gltfAssetCache.has(key)) {
    const promise = loader.loadAsync(key).catch((err) => {
      gltfAssetCache.delete(key);
      throw err;
    });
    gltfAssetCache.set(key, promise);
  }
  return gltfAssetCache.get(key);
}

export function configureShadowAndSkin(root) {
  root.traverse((o) => {
    if (o.isMesh || o.isSkinnedMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      o.frustumCulled = false;
    }
  });
}

export function collectBoneMap(root) {
  const bones = new Map();
  root.traverse((o) => {
    if (o.isBone && o.name && !bones.has(o.name)) {
      bones.set(o.name, o);
    }
    if (o.isSkinnedMesh && o.skeleton?.bones) {
      for (const b of o.skeleton.bones) {
        if (b?.name && !bones.has(b.name)) {
          bones.set(b.name, b);
        }
      }
    }
  });
  return bones;
}

export function inspectSkeletonFit(bodyRoot, target) {
  const bodyBones = collectBoneMap(bodyRoot);
  const targetBones = new Map();
  let targetType = 'skinnedMesh';

  const isAnimInput = Array.isArray(target) || (!target?.isObject3D && Array.isArray(target?.animations));
  if (isAnimInput) {
    targetType = 'animations';
    const clips = Array.isArray(target) ? target : target.animations;
    for (const clip of clips) {
      for (const track of clip.tracks || []) {
        const boneName = track.name.split('.')[0];
        if (boneName && !targetBones.has(boneName)) {
          targetBones.set(boneName, null);
        }
      }
    }
  } else if (target) {
    for (const [name, bone] of collectBoneMap(target).entries()) {
      targetBones.set(name, bone);
    }
  }

  const matched = [];
  const missing = [];
  let hierarchyMatched = 0;
  let maxTransDelta = 0;

  for (const [name, tBone] of targetBones.entries()) {
    const bBone = bodyBones.get(name);
    if (!bBone) {
      missing.push(name);
      continue;
    }
    matched.push(name);
    if (tBone && targetType === 'skinnedMesh') {
      const bParent = bBone.parent?.isBone ? bBone.parent.name : null;
      const tParent = tBone.parent?.isBone ? tBone.parent.name : null;
      if (bParent === tParent) hierarchyMatched++;
      const dx = Math.abs(bBone.position.x - tBone.position.x);
      const dy = Math.abs(bBone.position.y - tBone.position.y);
      const dz = Math.abs(bBone.position.z - tBone.position.z);
      maxTransDelta = Math.max(maxTransDelta, dx, dy, dz);
    }
  }

  const total = Math.max(1, targetBones.size);
  const compatibilityRatio = matched.length / total;
  const hierarchyRatio = targetType === 'skinnedMesh' ? hierarchyMatched / total : compatibilityRatio;

  return {
    type: targetType,
    bodyBonesCount: bodyBones.size,
    targetBonesCount: targetBones.size,
    matchedCount: matched.length,
    hierarchyMatchedCount: hierarchyMatched,
    hierarchyRatio,
    maxTransDelta: Number(maxTransDelta.toFixed(4)),
    missingBones: missing,
    compatibilityRatio,
    compatible: targetBones.size > 0 && compatibilityRatio >= 0.85 && hierarchyRatio >= 0.85
  };
}

/**
 * Mantém apenas cabeça e pescoço do corpo base (Y >= neckCutY && |X| <= 0.20)
 * para evitar clipping sob roupas (Male_Peasant) e armaduras (Male_Ranger),
 * já que cada traje fornece Body, Legs, Arms (braços/mãos) e Feet completos.
 */
export function keepHeadOnlyForArmoredBody(bodyRoot, neckCutY = 1.49) {
  let originalTris = 0;
  let keptTris = 0;

  bodyRoot.traverse((o) => {
    if (!o.isSkinnedMesh || !o.geometry) return;
    const name = (o.name || '').toLowerCase();
    if (!name.includes('sphere') && !name.includes('superhero') && !name.includes('body')) {
      return;
    }

    const geo = o.geometry.clone();
    const pos = geo.attributes.position;
    const idx = geo.index;
    if (!pos || !idx) return;

    const arr = idx.array;
    const triCount = Math.floor(arr.length / 3);
    originalTris += triCount;

    const isHeadVert = (vi) => pos.getY(vi) >= neckCutY && Math.abs(pos.getX(vi)) <= 0.20;
    const filtered = [];
    for (let t = 0; t < triCount; t++) {
      const i0 = arr[t * 3];
      const i1 = arr[t * 3 + 1];
      const i2 = arr[t * 3 + 2];
      if (isHeadVert(i0) && isHeadVert(i1) && isHeadVert(i2)) {
        filtered.push(i0, i1, i2);
      }
    }

    keptTris += Math.floor(filtered.length / 3);
    geo.setIndex(filtered);
    geo.computeBoundingSphere();
    o.geometry = geo;

    // Suaviza brilho especular da pele do rosto para evitar superexposição sob luz direta
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m) continue;
      if ('roughness' in m) m.roughness = Math.max(m.roughness ?? 0.65, 0.8);
      if ('metalness' in m) m.metalness = Math.min(m.metalness ?? 0, 0.04);
      if ('emissiveIntensity' in m) m.emissiveIntensity = 0;
    }
  });

  bodyRoot.userData.headTrimStats = { neckCutY, originalTris, keptTris };
  return bodyRoot.userData.headTrimStats;
}

/**
 * Captura as matrizes inversas de repouso (T-pose em origem 0,0,0, sem parente)
 * uma única vez na criação do herói. Evita corrupção de boneInverses ao equipar
 * armaduras durante animações ou fora da origem do mundo.
 */
export function captureRestBoneInverses(bodyRoot) {
  bodyRoot.position.set(0, 0, 0);
  bodyRoot.quaternion.identity();
  bodyRoot.scale.set(1, 1, 1);
  bodyRoot.updateMatrixWorld(true);

  const inverses = new Map();
  const boneMap = collectBoneMap(bodyRoot);
  for (const [name, bone] of boneMap.entries()) {
    inverses.set(name, bone.matrixWorld.clone().invert());
  }
  bodyRoot.userData.restBoneInverses = inverses;
  bodyRoot.userData.bodyBones = boneMap;
  return inverses;
}

/**
 * Vincula peça SkinnedMesh ao esqueleto do corpo usando sempre as matrizes inversas
 * de T-pose capturadas em captureRestBoneInverses() — nunca recalcula inversas sobre
 * o personagem animado ou deslocado no mundo (o que causava explosão/estiramento de malha).
 */
export function rebindPartToBodySkeleton(bodyRoot, partRoot, label = 'part', { recalculateInverses = false } = {}) {
  const fit = inspectSkeletonFit(bodyRoot, partRoot);
  const bodyBoneMap = bodyRoot.userData.bodyBones || collectBoneMap(bodyRoot);
  const restInverses = bodyRoot.userData.restBoneInverses || null;

  if (!fit.compatible || bodyBoneMap.size === 0) {
    return { label, attached: false, reason: 'incompatible_skeleton', fit };
  }

  const fallbackBone = bodyBoneMap.get('Head') || bodyBoneMap.get('pelvis') || bodyBoneMap.values().next().value;
  const attachedMeshes = [];

  partRoot.traverse((o) => {
    if (o.isSkinnedMesh && o.skeleton) {
      const mappedBones = [];
      const mappedInverses = [];
      for (let i = 0; i < o.skeleton.bones.length; i++) {
        const srcBone = o.skeleton.bones[i];
        const targetBone = bodyBoneMap.get(srcBone.name) || fallbackBone;
        mappedBones.push(targetBone);
        const restInv = restInverses?.get(srcBone.name);
        if (restInv) {
          mappedInverses.push(restInv.clone());
        } else {
          mappedInverses.push(o.skeleton.boneInverses[i].clone());
        }
      }
      o.skeleton.dispose();
      o.castShadow = true;
      o.receiveShadow = true;
      o.frustumCulled = false;

      const newSkeleton = new THREE.Skeleton(mappedBones, mappedInverses);
      o.bind(newSkeleton, new THREE.Matrix4());
      // Só recalcula inversas se explicitamente pedido E sem restInverses pré-capturadas (T-pose sem parente)
      if (recalculateInverses && !restInverses && !bodyRoot.parent) {
        bodyRoot.updateMatrixWorld(true);
        newSkeleton.calculateInverses();
      }
      attachedMeshes.push(o);
    }
  });

  for (const mesh of attachedMeshes) {
    bodyRoot.add(mesh);
  }

  return {
    label,
    attached: attachedMeshes.length > 0,
    meshesCount: attachedMeshes.length,
    meshNames: attachedMeshes.map((m) => m.name),
    meshes: attachedMeshes,
    fit
  };
}

export function attachNormalizedProp(bone, propScene, spec = {}) {
  if (!bone || !propScene) return null;
  configureShadowAndSkin(propScene);

  const boneScale = new THREE.Vector3(1, 1, 1);
  bone.updateMatrixWorld(true);
  bone.getWorldScale(boneScale);

  propScene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(propScene);
  if (box.isEmpty()) return null;

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  const metricScale = (spec.targetSize || 0.85) / maxDim;

  const wrapper = new THREE.Group();
  wrapper.name = spec.name || 'HeroProp';
  if (spec.centerPivot) {
    propScene.position.sub(center);
  }
  wrapper.add(propScene);

  wrapper.scale.set(
    metricScale / Math.max(boneScale.x, 0.05),
    metricScale / Math.max(boneScale.y, 0.05),
    metricScale / Math.max(boneScale.z, 0.05)
  );

  if (spec.offset) {
    wrapper.position.set(
      spec.offset[0] / Math.max(boneScale.x, 0.05),
      spec.offset[1] / Math.max(boneScale.y, 0.05),
      spec.offset[2] / Math.max(boneScale.z, 0.05)
    );
  }
  if (spec.rotation) {
    wrapper.rotation.set(spec.rotation[0], spec.rotation[1], spec.rotation[2]);
  }

  bone.add(wrapper);
  return wrapper;
}

export function retargetClipPreserveProportions(clip) {
  const cloned = clip.clone();
  cloned.tracks = cloned.tracks.filter((track) => {
    if (!track.name.endsWith('.position')) return true;
    const boneName = track.name.split('.')[0];
    return boneName === 'root' || boneName === 'pelvis';
  });
  return cloned;
}

export async function loadHeroAnimationClips(loader = sharedLoader) {
  if (!cachedAnimPromise) {
    cachedAnimPromise = (async () => {
      const map = new Map();
      for (const libUrl of HERO_ANIMATION_LIBRARIES) {
        try {
          const gltf = await loader.loadAsync(encodeURI(libUrl));
          for (const clip of gltf.animations || []) {
            map.set(clip.name, clip);
          }
        } catch {
          // mantém bibliotecas disponíveis
        }
      }
      return map;
    })();
  }
  return cachedAnimPromise;
}

async function loadFirstBodyGltf(bodyDef, loader = sharedLoader) {
  const candidates = [bodyDef.file, ...(bodyDef.fallbackFiles || [])];
  for (const url of candidates) {
    try {
      const gltf = await loader.loadAsync(encodeURI(url));
      return { gltf, url };
    } catch {
      // tenta próximo candidato
    }
  }
  throw new Error('Modelo base do herói não encontrado');
}

function setHoodVisibility(bodyRoot, hoodOn) {
  bodyRoot.traverse((o) => {
    if (o.userData?.previewRole === 'hood' || (o.name || '').includes('Head_Hood')) {
      o.visible = Boolean(hoodOn);
    } else if (o.userData?.previewRole === 'hair_top') {
      o.visible = !hoodOn;
    }
  });
}

const DYNAMIC_VISUAL_SLOTS = ['mainHand', 'offHand', 'helmet', 'chest', 'gloves', 'boots'];

function detachSlotObjects(objects) {
  for (const obj of objects || []) {
    if (obj.parent) obj.parent.remove(obj);
    // Não descarta geometrias compartilhadas com o cache GLTF (evita corrupção ou recriação pesada)
    if (obj.isSkinnedMesh && obj.skeleton) {
      obj.skeleton.dispose();
    }
  }
}

function getSlotVisualKey(slotId, item) {
  if (!item) return null;
  if (slotId === 'mainHand' || slotId === 'offHand') {
    return item.assetFile ? `prop::${item.id}::${item.assetFile}` : null;
  }
  if (Array.isArray(item.visualParts) && item.visualParts.length > 0) {
    return `skin::${item.id}::${item.visualParts.join('|')}`;
  }
  return null;
}

function getWeaponAttachSpec(item, slotId) {
  if (slotId === 'offHand') {
    return {
      name: 'HeroOffhandProp',
      bone: item.attachBone || 'lowerarm_l',
      targetSize: item.targetSize || 0.5,
      centerPivot: item.centerPivot !== false,
      offset: item.attachOffset || [-0.04, 0.11, 0.01],
      rotation: item.attachRotation || [0, -Math.PI * 0.5, 0]
    };
  }
  const wt = item.weaponType || item.subType || 'sword';
  if (wt === 'bow' || wt === 'crossbow') {
    return {
      name: 'HeroMainWeapon',
      bone: item.attachBone || 'hand_l',
      targetSize: item.targetSize || 1.05,
      centerPivot: true,
      offset: item.attachOffset || [0, 0.04, 0.02],
      rotation: item.attachRotation || [0, Math.PI * 0.5, 0]
    };
  }
  return {
    name: 'HeroMainWeapon',
    bone: item.attachBone || 'hand_r',
    targetSize: item.targetSize || 1.05,
    centerPivot: Boolean(item.centerPivot),
    offset: item.attachOffset || [0, 0.04, 0],
    rotation: item.attachRotation || [Math.PI * 0.5, 0, 0]
  };
}

/**
 * Atualiza APENAS os slots visuais que realmente mudaram usando GLTFs em cache e
 * matrizes inversas de repouso (T-pose) pré-capturadas. Elimina stuttering e
 * artefatos de malha explodida ao equipar/desequipar itens durante o jogo.
 */
export async function applyEquipmentToHeroRig(bodyRoot, equippedMap = {}, loader = sharedLoader) {
  if (!bodyRoot) return { applied: false };

  if (!bodyRoot.userData.dynamicEquipment) {
    bodyRoot.userData.dynamicEquipment = new Map();
  }
  if (!bodyRoot.userData.mountedSlotKeys) {
    bodyRoot.userData.mountedSlotKeys = new Map();
  }
  const slotMap = bodyRoot.userData.dynamicEquipment;
  const mountedKeys = bodyRoot.userData.mountedSlotKeys;
  const bodyBones = bodyRoot.userData.bodyBones || collectBoneMap(bodyRoot);
  bodyRoot.userData.bodyBones = bodyBones;

  // Identifica apenas os slots visuais que mudaram (anéis/amuletos/cintos saem em <0.05ms)
  const changedSlots = [];
  for (const slotId of DYNAMIC_VISUAL_SLOTS) {
    const item = equippedMap?.[slotId] || null;
    const nextKey = getSlotVisualKey(slotId, item);
    if (mountedKeys.get(slotId) !== nextKey) {
      changedSlots.push({ slotId, item, nextKey });
    }
  }
  if (changedSlots.length === 0) {
    return { applied: false, unchanged: true };
  }

  const token = (bodyRoot.userData._equipToken || 0) + 1;
  bodyRoot.userData._equipToken = token;

  // Carrega (via cache instantâneo) apenas os assets dos slots alterados
  const loadedBySlot = new Map();
  for (const { slotId, item, nextKey } of changedSlots) {
    if (!nextKey || !item) continue;
    if (slotId === 'mainHand' || slotId === 'offHand') {
      try {
        const gltf = await loadCachedGltf(item.assetFile, loader);
        loadedBySlot.set(slotId, { mode: 'prop', item, gltf, nextKey });
      } catch {
        // asset indisponível
      }
    } else if (Array.isArray(item.visualParts) && item.visualParts.length > 0) {
      const partGltfs = [];
      for (const url of item.visualParts) {
        try {
          const gltf = await loadCachedGltf(url, loader);
          partGltfs.push({ url, gltf });
        } catch {
          // ignora peça ausente
        }
      }
      if (partGltfs.length > 0) {
        loadedBySlot.set(slotId, { mode: 'skinned', item, partGltfs, nextKey });
      }
    }
  }

  if (bodyRoot.userData._equipToken !== token) {
    return { applied: false, superseded: true };
  }

  // Atualiza somente os slots alterados (sem reconstruir os demais)
  for (const { slotId, nextKey } of changedSlots) {
    const prev = slotMap.get(slotId);
    if (prev) {
      detachSlotObjects(prev);
      slotMap.delete(slotId);
    }

    const payload = loadedBySlot.get(slotId);
    if (!payload) {
      mountedKeys.delete(slotId);
      continue;
    }

    if (payload.mode === 'prop') {
      const spec = getWeaponAttachSpec(payload.item, slotId);
      const bone = bodyBones.get(spec.bone) || bodyBones.get(slotId === 'offHand' ? 'lowerarm_l' : 'hand_r');
      const wrapper = attachNormalizedProp(bone, payload.gltf.scene.clone(), spec);
      if (wrapper) {
        slotMap.set(slotId, [wrapper]);
        mountedKeys.set(slotId, nextKey);
      }
    } else if (payload.mode === 'skinned') {
      const attachedMeshes = [];
      for (const { url, gltf } of payload.partGltfs) {
        const cloned = SkeletonUtils.clone(gltf.scene);
        const res = rebindPartToBodySkeleton(bodyRoot, cloned, url, { recalculateInverses: false });
        if (res.attached && res.meshes) {
          for (const m of res.meshes) {
            m.userData.dynamicSlot = slotId;
            if (slotId === 'helmet' || (m.name || '').includes('Head_Hood')) {
              m.userData.previewRole = 'hood';
            }
            attachedMeshes.push(m);
          }
        }
      }
      if (attachedMeshes.length > 0) {
        slotMap.set(slotId, attachedMeshes);
        mountedKeys.set(slotId, nextKey);
      }
    }
  }

  // Alterna cada parte da roupa camponesa individualmente conforme o slot equipado
  const hasChest = slotMap.has('chest');
  const hasGloves = slotMap.has('gloves');
  const hasBoots = slotMap.has('boots');
  const hasHelmet = slotMap.has('helmet');
  bodyRoot.traverse((o) => {
    const ps = o.userData?.peasantSlot;
    if (ps === 'chest') o.visible = !hasChest;
    else if (ps === 'gloves') o.visible = !hasGloves;
    else if (ps === 'boots') o.visible = !hasBoots;
    else if (o.userData?.previewRole === 'hair_top') o.visible = !hasHelmet;
  });

  return { applied: true, activeSlots: [...slotMap.keys()] };
}

/**
 * Monta o protagonista jogável aprovado (Male_Superhero + roupas comuns iniciais
 * + barba + animações UAL1/UAL2 retargetadas), pronto para equipamentos dinâmicos.
 */
export async function buildPlayableHero(loadout = HERO_STARTER_LOADOUT, loader = sharedLoader) {
  const [{ gltf: bodyGltf }, clipMap] = await Promise.all([
    loadFirstBodyGltf(loadout.body || HERO_BASE_BODY, loader),
    loadHeroAnimationClips(loader)
  ]);

  const bodyRoot = SkeletonUtils.clone(bodyGltf.scene);
  bodyRoot.position.set(0, 0, 0);
  configureShadowAndSkin(bodyRoot);
  keepHeadOnlyForArmoredBody(bodyRoot, 1.49);
  captureRestBoneInverses(bodyRoot);

  const hoodVisible = Boolean(loadout.hoodVisible);

  for (const hairUrl of loadout.hairFiles || []) {
    const hg = await loadCachedGltf(hairUrl, loader);
    const hScene = SkeletonUtils.clone(hg.scene);
    if (hairUrl.includes('Hair_SimpleParted')) {
      hScene.traverse((o) => {
        if (o.isMesh || o.isSkinnedMesh) {
          o.userData.previewRole = 'hair_top';
          o.visible = !hoodVisible;
        }
      });
    }
    rebindPartToBodySkeleton(bodyRoot, hScene, hairUrl);
  }

  for (const armorUrl of loadout.outfitFiles || []) {
    const ag = await loadCachedGltf(armorUrl, loader);
    const aScene = SkeletonUtils.clone(ag.scene);
    const isBaseClothes = armorUrl.includes('Peasant');
    aScene.traverse((o) => {
      if (isBaseClothes && (o.isMesh || o.isSkinnedMesh)) {
        const nm = (o.name || '').toLowerCase();
        if (nm.includes('arms')) o.userData.peasantSlot = 'gloves';
        else if (nm.includes('feet')) o.userData.peasantSlot = 'boots';
        else o.userData.peasantSlot = 'chest';
      }
      if ((o.name || '').includes('Head_Hood')) {
        o.userData.previewRole = 'hood';
        o.visible = hoodVisible;
      }
    });
    rebindPartToBodySkeleton(bodyRoot, aScene, armorUrl, { recalculateInverses: false });
  }

  const bodyBones = bodyRoot.userData.bodyBones || collectBoneMap(bodyRoot);

  if (loadout.weapon) {
    const wGltf = await loadCachedGltf(loadout.weapon.file, loader);
    const handBone = bodyBones.get(loadout.weapon.bone) || bodyBones.get('hand_r');
    attachNormalizedProp(handBone, wGltf.scene.clone(), {
      name: 'HeroMainWeapon',
      ...loadout.weapon
    });
  }

  if (loadout.shield) {
    const sGltf = await loadCachedGltf(loadout.shield.file, loader);
    const shieldBone = bodyBones.get(loadout.shield.bone) || bodyBones.get('lowerarm_l');
    attachNormalizedProp(shieldBone, sGltf.scene.clone(), {
      name: 'HeroOffhandShield',
      ...loadout.shield
    });
  }

  const mixer = new THREE.AnimationMixer(bodyRoot);
  const actions = {};
  for (const clipName of HERO_CLIP_KEYS) {
    const rawClip = clipMap.get(clipName);
    if (!rawClip) continue;
    const retargeted = retargetClipPreserveProportions(rawClip);
    actions[clipName.toLowerCase()] = mixer.clipAction(retargeted);
  }

  return {
    root: bodyRoot,
    mixer,
    actions,
    bones: bodyBones,
    isUALRig: true,
    setHoodVisible: (on) => setHoodVisibility(bodyRoot, on),
    applyEquipment: (equippedMap) => applyEquipmentToHeroRig(bodyRoot, equippedMap, loader)
  };
}
