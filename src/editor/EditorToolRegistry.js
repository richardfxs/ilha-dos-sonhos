/**
 * Registro modular de ferramentas do Editor de Mundo.
 *
 * Permite plugar futuras ferramentas (esculpir terreno, pintar materiais, estradas,
 * rios, pontes, vegetação, assentamentos, POIs, spawns de monstros e NPCs)
 * sem redesenhar o núcleo do editor.
 */

export const FUTURE_TOOL_DEFINITIONS = [
  { id: 'terrain_sculpt', label: 'Esculpir Terreno', group: 'terrain', planned: false, description: 'Elevar, rebaixar, suavizar e nivelar o relevo da ilha.' },
  { id: 'terrain_paint', label: 'Pintar Materiais', group: 'terrain', planned: false, description: 'Pintar grama, terra, pedra, paralelepípedo, lama, musgo, cinzas e neve.' },
  { id: 'road_draw', label: 'Traçar Estradas', group: 'splines', planned: true, description: 'Desenhar estradas e trilhas contínuas sobre o terreno.' },
  { id: 'river_draw', label: 'Traçar Rios', group: 'splines', planned: true, description: 'Modelar leitos e fluxos de água contínuos.' },
  { id: 'bridge_connect', label: 'Conectar Pontes', group: 'splines', planned: true, description: 'Alinhar pontes entre margens e estradas.' },
  { id: 'vegetation_paint', label: 'Pincel de Vegetação', group: 'environment', planned: true, description: 'Pintar árvores, arbustos e gramíneas com variação.' },
  { id: 'settlement_compose', label: 'Compor Assentamento', group: 'world', planned: true, description: 'Agrupar casas, praças e muralhas como vilarejos.' },
  { id: 'poi_place', label: 'Marcar POI', group: 'world', planned: true, description: 'Definir marcos e pontos de interesse do mundo.' },
  { id: 'monster_spawn', label: 'Spawn de Monstros', group: 'entities', planned: true, description: 'Configurar zonas e grupos de monstros regionais.' },
  { id: 'npc_spawn', label: 'Posicionar NPCs', group: 'entities', planned: true, description: 'Posicionar NPCs com rotas de patrulha e diálogos.' }
];

export class EditorToolRegistry {
  constructor() {
    this._tools = new Map();
    for (const def of FUTURE_TOOL_DEFINITIONS) {
      this._tools.set(def.id, { ...def });
    }
  }

  register(toolDef) {
    if (!toolDef?.id) throw new Error('Ferramenta de editor inválida: id obrigatório.');
    this._tools.set(toolDef.id, { planned: false, ...toolDef });
  }

  get(id) {
    return this._tools.get(id) || null;
  }

  getActiveTools() {
    return Array.from(this._tools.values()).filter((t) => !t.planned);
  }

  getPlannedTools() {
    return Array.from(this._tools.values()).filter((t) => t.planned);
  }
}
