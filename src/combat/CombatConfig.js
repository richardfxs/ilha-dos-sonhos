import { MONSTER_CATALOG } from '../monsters/MonsterCatalog.js';

/**
 * Configurações modulares de combate (jogador e catálogo completo de arquétipos regionais).
 * Os antigos 5 Saqueadores temporários de teste ao norte de Eldoria foram removidos;
 * os inimigos agora habitam zonas regionais naturais em src/monsters/RegionalSpawns.js.
 */

export const PLAYER_COMBAT_CONFIG = {
  maxHp: 120,
  damage: 22,
  attackRange: 2.35,
  attackCooldown: 0.95,
  attackSpeed: 1.05,
  attackHitDelay: 0.24,
  respawnDelay: 3.5
};

export const ENEMY_ARCHETYPES = { ...MONSTER_CATALOG };

// Sem spawns temporários de teste na estrada norte de Eldoria;
// todas as populações vivem em REGIONAL_SPAWN_ZONES (streaming por proximidade).
export const INITIAL_ENCOUNTERS = [];
