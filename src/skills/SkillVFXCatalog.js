import * as THREE from 'three';

/**
 * Catálogo de ícones de habilidades (Game-Icons.net — Lorc, CC BY 3.0),
 * sprites de partículas (Kenney Particle Pack, CC0 1.0) e animações
 * UAL 1 + UAL 2 (Quaternius, CC0 1.0) validadas em esqueleto 65/65 ossos.
 */

export const SKILL_ICON_LICENSE = {
  source: 'https://game-icons.net',
  author: 'Lorc',
  license: 'CC BY 3.0',
  attributionRequired: true
};

export const VFX_TEXTURE_LICENSE = {
  source: 'https://kenney.nl/assets/particle-pack',
  author: 'Kenney Vleugels (Kenney.nl)',
  license: 'CC0 1.0',
  attributionRequired: false
};

export const VFX_SPRITES = {
  fire_01: { file: '/assets/vfx/fire_01.png', category: 'fire', blending: 'additive' },
  fire_02: { file: '/assets/vfx/fire_02.png', category: 'fire', blending: 'additive' },
  flame_01: { file: '/assets/vfx/flame_01.png', category: 'fire', blending: 'additive' },
  flame_02: { file: '/assets/vfx/flame_02.png', category: 'fire', blending: 'additive' },
  flame_04: { file: '/assets/vfx/flame_04.png', category: 'fire', blending: 'additive' },
  smoke_01: { file: '/assets/vfx/smoke_01.png', category: 'smoke', blending: 'normal' },
  smoke_04: { file: '/assets/vfx/smoke_04.png', category: 'smoke', blending: 'normal' },
  smoke_07: { file: '/assets/vfx/smoke_07.png', category: 'smoke', blending: 'normal' },
  spark_01: { file: '/assets/vfx/spark_01.png', category: 'spark', blending: 'additive' },
  spark_03: { file: '/assets/vfx/spark_03.png', category: 'spark', blending: 'additive' },
  spark_05: { file: '/assets/vfx/spark_05.png', category: 'spark', blending: 'additive' },
  spark_06: { file: '/assets/vfx/spark_06.png', category: 'spark', blending: 'additive' },
  star_07: { file: '/assets/vfx/star_07.png', category: 'star', blending: 'additive' },
  star_08: { file: '/assets/vfx/star_08.png', category: 'star', blending: 'additive' },
  magic_02: { file: '/assets/vfx/magic_02.png', category: 'magic', blending: 'additive' },
  magic_03: { file: '/assets/vfx/magic_03.png', category: 'magic', blending: 'additive' },
  magic_05: { file: '/assets/vfx/magic_05.png', category: 'magic', blending: 'additive' },
  circle_02: { file: '/assets/vfx/circle_02.png', category: 'ring', blending: 'additive' },
  circle_05: { file: '/assets/vfx/circle_05.png', category: 'ring', blending: 'additive' },
  light_02: { file: '/assets/vfx/light_02.png', category: 'light', blending: 'additive' },
  scorch_01: { file: '/assets/vfx/scorch_01.png', category: 'impact', blending: 'normal' },
  slash_01: { file: '/assets/vfx/slash_01.png', category: 'slash', blending: 'additive' },
  slash_03: { file: '/assets/vfx/slash_03.png', category: 'slash', blending: 'additive' },
  twirl_01: { file: '/assets/vfx/twirl_01.png', category: 'swirl', blending: 'additive' }
};

export class VFXTextureCache {
  constructor() {
    this.loader = new THREE.TextureLoader();
    this.textures = new Map();
  }

  get(spriteKey) {
    const def = VFX_SPRITES[spriteKey];
    if (!def) return null;
    if (this.textures.has(spriteKey)) return this.textures.get(spriteKey);
    const tex = this.loader.load(def.file);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    this.textures.set(spriteKey, tex);
    return tex;
  }

  getBlending(spriteKey) {
    const def = VFX_SPRITES[spriteKey];
    return def?.blending === 'normal' ? THREE.NormalBlending : THREE.AdditiveBlending;
  }

  preloadAll() {
    for (const key of Object.keys(VFX_SPRITES)) {
      this.get(key);
    }
    return this.textures.size;
  }

  dispose() {
    for (const tex of this.textures.values()) {
      tex.dispose();
    }
    this.textures.clear();
  }
}

export const SKILL_CATALOG = {
  fireball: {
    id: 'fireball',
    name: 'Esfera de Brasas',
    element: 'fire',
    icon: '/assets/icons/skills/fire-spell.svg',
    iconSource: 'lorc/fireball.svg',
    vfxType: 'projectile_aoe',
    vfxSprites: ['fire_01', 'flame_02', 'spark_05'],
    vfxColors: [0xff6a1a, 0xffd066],
    animClip: 'Spell_Simple_Shoot',
    animSource: 'UAL1_Standard.glb',
    status: 'tested'
  },
  frost_bolt: {
    id: 'frost_bolt',
    name: 'Raio Glacial',
    element: 'ice',
    icon: '/assets/icons/skills/ice-spell.svg',
    iconSource: 'lorc/ice-bolt.svg',
    vfxType: 'projectile',
    vfxSprites: ['star_07', 'magic_02', 'spark_01'],
    vfxColors: [0x6fd8ff, 0xdcf7ff],
    animClip: 'Spell_Simple_Shoot',
    animSource: 'UAL1_Standard.glb',
    status: 'tested'
  },
  lightning_arc: {
    id: 'lightning_arc',
    name: 'Tempestade Voltaica',
    element: 'lightning',
    icon: '/assets/icons/skills/lightning-spell.svg',
    iconSource: 'lorc/lightning-trio.svg',
    vfxType: 'chain_lightning',
    vfxSprites: ['spark_05', 'spark_06', 'light_02'],
    vfxColors: [0x82b8ff, 0xffffff],
    animClip: 'Spell_Simple_Shoot',
    animSource: 'UAL1_Standard.glb',
    status: 'tested'
  },
  shadow_grasp: {
    id: 'shadow_grasp',
    name: 'Garra das Sombras',
    element: 'shadow',
    icon: '/assets/icons/skills/shadow-spell.svg',
    iconSource: 'lorc/evil-hand.svg',
    vfxType: 'aoe_ground',
    vfxSprites: ['smoke_04', 'magic_05', 'scorch_01'],
    vfxColors: [0x8c3dff, 0x201030],
    animClip: 'Spell_Simple_Idle_Loop',
    animSource: 'UAL1_Standard.glb',
    status: 'tested'
  },
  heroic_slash: {
    id: 'heroic_slash',
    name: 'Golpe Dilacerante',
    element: 'physical',
    icon: '/assets/icons/skills/sword-slash.svg',
    iconSource: 'lorc/broadsword.svg',
    vfxType: 'melee_arc',
    vfxSprites: ['slash_01', 'slash_03', 'spark_03'],
    vfxColors: [0xdfe7f2, 0xe2be78],
    animClip: 'Sword_Regular_Combo',
    animSource: 'UAL2_Standard.glb',
    status: 'tested'
  },
  aegis_guard: {
    id: 'aegis_guard',
    name: 'Postura da Égide',
    element: 'physical',
    icon: '/assets/icons/skills/shield-guard.svg',
    iconSource: 'lorc/checked-shield.svg',
    vfxType: 'aura_ring',
    vfxSprites: ['circle_02', 'circle_05', 'light_02'],
    vfxColors: [0xd9b466, 0x8294ad],
    animClip: 'Sword_Block',
    animSource: 'UAL2_Standard.glb',
    status: 'tested'
  },
  arcane_nova: {
    id: 'arcane_nova',
    name: 'Vórtice Arcano',
    element: 'arcane',
    icon: '/assets/icons/skills/arcane-swirl.svg',
    iconSource: 'lorc/magic-swirl.svg',
    vfxType: 'explosion_ring',
    vfxSprites: ['twirl_01', 'magic_03', 'circle_05'],
    vfxColors: [0xba6cff, 0x5c24a8],
    animClip: 'Spell_Simple_Shoot',
    animSource: 'UAL1_Standard.glb',
    status: 'tested'
  },
  radiant_blessing: {
    id: 'radiant_blessing',
    name: 'Luz do Templo',
    element: 'holy',
    icon: '/assets/icons/skills/holy-light.svg',
    iconSource: 'lorc/angel-wings.svg',
    vfxType: 'pillar_light',
    vfxSprites: ['light_02', 'star_08', 'circle_02'],
    vfxColors: [0xffe49c, 0xffffff],
    animClip: 'Spell_Simple_Enter',
    animSource: 'UAL1_Standard.glb',
    status: 'tested'
  },
  rending_strike: {
    id: 'rending_strike',
    name: 'Talho Sangrento',
    element: 'physical',
    icon: '/assets/icons/skills/bleed-strike.svg',
    iconSource: 'lorc/blade-bite.svg',
    vfxType: 'impact_burst',
    vfxSprites: ['slash_03', 'scorch_01', 'spark_01'],
    vfxColors: [0xb82420, 0x4f0e0d],
    animClip: 'Sword_Heavy_Combo',
    animSource: 'UAL2_Standard.glb',
    status: 'tested'
  },
  ash_meteor: {
    id: 'ash_meteor',
    name: 'Impacto das Cinzas',
    element: 'fire',
    icon: '/assets/icons/skills/meteor-aoe.svg',
    iconSource: 'lorc/meteor-impact.svg',
    vfxType: 'meteor_aoe',
    vfxSprites: ['fire_02', 'flame_04', 'smoke_07', 'scorch_01'],
    vfxColors: [0xff5414, 0x42261e],
    animClip: 'OverhandThrow',
    animSource: 'UAL2_Standard.glb',
    status: 'tested'
  },
  frost_lance: {
    id: 'frost_lance',
    name: 'Lança de Geada',
    element: 'ice',
    icon: '/assets/icons/skills/frost-lance.svg',
    iconSource: 'lorc/ice-spear.svg',
    vfxType: 'piercing_lance',
    vfxSprites: ['star_07', 'spark_03', 'magic_02'],
    vfxColors: [0x78dcff, 0xe8fbff],
    animClip: 'Sword_Dash',
    animSource: 'UAL2_Standard.glb',
    status: 'tested'
  },
  doom_mark: {
    id: 'doom_mark',
    name: 'Selo da Ruína',
    element: 'shadow',
    icon: '/assets/icons/skills/curse-mark.svg',
    iconSource: 'lorc/cursed-star.svg',
    vfxType: 'debuff_sigil',
    vfxSprites: ['magic_05', 'smoke_01', 'circle_05'],
    vfxColors: [0xa64dff, 0x1e1329],
    animClip: 'Consume',
    animSource: 'UAL2_Standard.glb',
    status: 'tested'
  },
  iron_bulwark: {
    id: 'iron_bulwark',
    name: 'Bastião de Ferro',
    element: 'physical',
    icon: '/assets/icons/skills/iron-stance.svg',
    iconSource: 'lorc/breastplate.svg',
    vfxType: 'aura_shield',
    vfxSprites: ['circle_02', 'light_02', 'spark_01'],
    vfxColors: [0x8c96a6, 0xd8c394],
    animClip: 'Idle_Shield_Loop',
    animSource: 'UAL2_Standard.glb',
    status: 'tested'
  },
  war_cry: {
    id: 'war_cry',
    name: 'Grito de Guerra',
    element: 'physical',
    icon: '/assets/icons/skills/battle-cry.svg',
    iconSource: 'lorc/awareness.svg',
    vfxType: 'shockwave_ring',
    vfxSprites: ['circle_05', 'flame_01', 'spark_06'],
    vfxColors: [0xffa947, 0xfff0c4],
    animClip: 'Melee_Hook',
    animSource: 'UAL2_Standard.glb',
    status: 'tested'
  },
  miasma_cloud: {
    id: 'miasma_cloud',
    name: 'Nuvem do Pântano',
    element: 'poison',
    icon: '/assets/icons/skills/venom-cloud.svg',
    iconSource: 'lorc/poison-gas.svg',
    vfxType: 'aoe_cloud',
    vfxSprites: ['smoke_01', 'smoke_04', 'smoke_07'],
    vfxColors: [0x6be066, 0x1c361a],
    animClip: 'Spell_Simple_Idle_Loop',
    animSource: 'UAL1_Standard.glb',
    status: 'tested'
  },
  storm_ward: {
    id: 'storm_ward',
    name: 'Égide Voltaica',
    element: 'lightning',
    icon: '/assets/icons/skills/ward-barrier.svg',
    iconSource: 'lorc/bolt-shield.svg',
    vfxType: 'aura_shield',
    vfxSprites: ['spark_06', 'circle_02', 'magic_02'],
    vfxColors: [0x6bb2ff, 0xeaf5ff],
    animClip: 'Shield_Dash',
    animSource: 'UAL2_Standard.glb',
    status: 'tested'
  }
};

export const VFX_EXTERNAL_SOURCES = {
  ual1Library: {
    name: 'Quaternius Universal Animation Library 1 (Unreal-Godot rig 65 ossos)',
    file: '/assets/models/hero/animations/UAL1_Standard.glb',
    legacyRigifyFile: '/assets/models/hero/animations/AnimationLibrary_Godot_Standard.gltf',
    clipsCount: 43,
    boneCompatibility: '65/65 (100%)',
    license: 'CC0 1.0',
    status: 'downloaded_and_tested'
  },
  ual2Library: {
    name: 'Quaternius Universal Animation Library 2 (Unreal-Godot rig 65 ossos)',
    file: '/assets/models/hero/animations/UAL2_Standard.glb',
    clipsCount: 43,
    boneCompatibility: '65/65 (100%)',
    license: 'CC0 1.0',
    status: 'downloaded_and_tested'
  },
  kenneyParticles: {
    name: 'Kenney Particle Pack (sprites PNG transparentes fogo/gelo/raio/magia/impacto)',
    url: 'https://kenney.nl/assets/particle-pack',
    targetDir: '/assets/vfx/',
    spritesCount: 24,
    license: 'CC0 1.0',
    status: 'downloaded_and_tested'
  }
};
