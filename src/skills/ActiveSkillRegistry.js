/**
 * Registro modular de Habilidades Ativas desbloqueáveis via Árvore de Talentos.
 * Estruturado para escalar para dezenas de habilidades futuras sem alterar o núcleo.
 */

export const SKILL_SLOT_KEYS = ['Q', 'W', 'E', 'R'];

export const ACTIVE_SKILLS = {
  corte_carmesim: {
    id: 'corte_carmesim',
    name: 'Golpe Carmesim',
    description: 'Desfere um corte amplo em cone à frente que dilacera todos os inimigos atingidos.',
    category: 'Ataque Corpo a Corpo',
    damageType: 'Físico / Sangue',
    icon: '/assets/icons/talents/talent-crimson-cleave.png',
    resourceCost: { type: 'mana', amount: 0 },
    cooldown: 4.5,
    range: 3.4,
    unlockNodeId: 'crimson_cleave',
    vfxId: 'blood_rend',
    animClip: 'sword_heavy_combo',
    behavior: {
      type: 'melee_cleave',
      damageMultiplier: 1.85,
      coneCos: 0.25
    }
  },
  lanca_glacial: {
    id: 'lanca_glacial',
    name: 'Estilhaço Glacial',
    description: 'Lança um projétil cristalino que explode em gelo ao atingir, causando dano e lentidão.',
    category: 'Magia à Distância',
    damageType: 'Gelo',
    icon: '/assets/icons/talents/talent-glacial-shards.png',
    resourceCost: { type: 'mana', amount: 15 },
    cooldown: 3.2,
    range: 16.0,
    unlockNodeId: 'glacial_shards',
    vfxId: 'frost_shatter',
    animClip: 'spell_simple_shoot',
    behavior: {
      type: 'projectile',
      speed: 19.5,
      hitRadius: 1.15,
      flatDamage: 12,
      magicScale: 1.55,
      slowPct: 0.4,
      slowDuration: 3.0
    }
  },
  consagracao_radiante: {
    id: 'consagracao_radiante',
    name: 'Consagração Radiante',
    description: 'Invoca feixes sagrados na área alvo, ferindo inimigos próximos e restaurando parte da vida.',
    category: 'Área / Sagrado',
    damageType: 'Sagrado',
    icon: '/assets/icons/talents/talent-radiant-grace.png',
    resourceCost: { type: 'mana', amount: 22 },
    cooldown: 7.0,
    range: 10.5,
    unlockNodeId: 'radiant_grace',
    vfxId: 'holy_consecration',
    animClip: 'spell_simple_enter',
    behavior: {
      type: 'aoe_ground',
      radius: 3.6,
      flatDamage: 14,
      magicScale: 1.75,
      selfHeal: 18
    }
  }
};

export const ACTIVE_SKILL_LIST = Object.values(ACTIVE_SKILLS);
