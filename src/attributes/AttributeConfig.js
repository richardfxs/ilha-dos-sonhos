import { PLAYER_COMBAT_CONFIG } from '../combat/CombatConfig.js';

/**
 * Definições configuráveis dos 5 atributos do personagem e fórmulas
 * centralizadas de atributos derivados. Valores base preservam o
 * equilíbrio inicial atual no nível 1.
 */
export const ATTRIBUTE_DEFINITIONS = [
  {
    id: 'forca',
    name: 'Força',
    shortDesc: 'Aumenta o dano dos ataques físicos.',
    baseValue: 5
  },
  {
    id: 'destreza',
    name: 'Destreza',
    shortDesc: 'Aumenta a chance crítica e a velocidade de ataque.',
    baseValue: 5
  },
  {
    id: 'vitalidade',
    name: 'Vitalidade',
    shortDesc: 'Aumenta a vida máxima e a defesa física.',
    baseValue: 5
  },
  {
    id: 'inteligencia',
    name: 'Inteligência',
    shortDesc: 'Aumenta o dano mágico e a mana máxima.',
    baseValue: 5
  },
  {
    id: 'sabedoria',
    name: 'Sabedoria',
    shortDesc: 'Aumenta a resistência mágica e a eficiência futura de habilidades.',
    baseValue: 5
  }
];

export const ATTRIBUTE_MAP = Object.fromEntries(ATTRIBUTE_DEFINITIONS.map((d) => [d.id, d]));

export const ATTRIBUTE_FORMULAS = {
  baseMaxHp: PLAYER_COMBAT_CONFIG.maxHp,
  hpPerVitalidade: 12,
  physicalDefensePerVitalidade: 1,

  basePhysicalDamage: PLAYER_COMBAT_CONFIG.damage,
  physicalDamagePerForca: 2,

  baseCritChance: 0.05,
  critChancePerDestreza: 0.012,
  maxCritChance: 0.6,
  critMultiplier: 1.5,

  baseAttackSpeed: PLAYER_COMBAT_CONFIG.attackSpeed,
  attackSpeedPerDestreza: 0.02,
  maxAttackSpeed: 2.0,

  baseMagicPower: 10,
  magicPowerPerInteligencia: 2.5,
  baseMaxMana: 50,
  manaPerInteligencia: 10,

  baseMagicResist: 4,
  magicResistPerSabedoria: 1.5,
  baseSkillEfficiencyPct: 100,
  skillEfficiencyPerSabedoria: 2
};

export function createInitialAttributes() {
  const attrs = {};
  for (const def of ATTRIBUTE_DEFINITIONS) {
    attrs[def.id] = def.baseValue;
  }
  return attrs;
}

/**
 * Calcula atributos derivados a partir dos pontos base, acima do valor inicial,
 * somando eventuais bônus externos futuros (equipamentos, conjuntos, bênçãos).
 */
export function computeDerivedStats(attributes, externalBonuses = null) {
  const f = ATTRIBUTE_FORMULAS;
  const bonus = externalBonuses || {};

  const getDelta = (id) => {
    const base = ATTRIBUTE_MAP[id]?.baseValue ?? 5;
    const total = Math.max(base, (attributes[id] ?? base) + (bonus[id] ?? 0));
    return total - base;
  };

  const dForca = getDelta('forca');
  const dDestreza = getDelta('destreza');
  const dVitalidade = getDelta('vitalidade');
  const dInteligencia = getDelta('inteligencia');
  const dSabedoria = getDelta('sabedoria');

  const maxHp = Math.round(f.baseMaxHp + dVitalidade * f.hpPerVitalidade + (bonus.maxHp ?? 0));
  const physicalDefense = Math.round(dVitalidade * f.physicalDefensePerVitalidade + (bonus.physicalDefense ?? 0));
  const physicalDamage = Math.round(f.basePhysicalDamage + dForca * f.physicalDamagePerForca + (bonus.physicalDamage ?? 0));

  const critChance = Math.min(
    f.maxCritChance,
    f.baseCritChance + dDestreza * f.critChancePerDestreza + (bonus.critChance ?? 0)
  );
  const attackSpeed = Number(
    Math.min(
      f.maxAttackSpeed,
      f.baseAttackSpeed + dDestreza * f.attackSpeedPerDestreza + (bonus.attackSpeed ?? 0)
    ).toFixed(3)
  );

  const magicPower = Math.round(f.baseMagicPower + dInteligencia * f.magicPowerPerInteligencia + (bonus.magicPower ?? 0));
  const maxMana = Math.round(f.baseMaxMana + dInteligencia * f.manaPerInteligencia + (bonus.maxMana ?? 0));
  const magicResist = Number((f.baseMagicResist + dSabedoria * f.magicResistPerSabedoria + (bonus.magicResist ?? 0)).toFixed(1));
  const skillEfficiencyPct = Math.round(
    f.baseSkillEfficiencyPct + dSabedoria * f.skillEfficiencyPerSabedoria + (bonus.skillEfficiencyPct ?? 0)
  );

  return {
    maxHp,
    physicalDefense,
    physicalDamage,
    critChance,
    critMultiplier: f.critMultiplier,
    attackSpeed,
    magicPower,
    maxMana,
    magicResist,
    skillEfficiencyPct
  };
}
