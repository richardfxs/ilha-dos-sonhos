// Rede de estradas principais, rodovias inter-regionais, trilhas de terra e pontes
// Preserva integralmente todas as ruas, praças e pontes originais de Eldoria ([-120..120]).

export const ROAD_SEGMENTS = [
  // =========================================================================
  // 1. ELDORIA ORIGINAL & ARREDORES IMEDIATOS (100% PRESERVADO)
  // =========================================================================
  // Avenida Central Norte-Sul de Eldoria (Portão Norte -> Praça -> Portão Sul)
  {
    name: 'via_central_eldoria',
    width: 3.1,
    cobble: true,
    points: [
      [0, -24],
      [0, -10],
      [0, 6],
      [0, 22],
      [0, 38],
      [0, 50]
    ]
  },
  // Avenida Transversal Leste-Oeste dentro de Eldoria
  {
    name: 'via_transversal_eldoria',
    width: 2.6,
    cobble: true,
    points: [
      [-37, 15],
      [-20, 15],
      [0, 15],
      [18, 15],
      [33, 15]
    ]
  },
  // Travessa Norte Interna (acesso à Igreja de Pedra e Celeiro)
  {
    name: 'travessa_norte_eldoria',
    width: 2.1,
    cobble: true,
    points: [
      [-22, -4],
      [0, -4],
      [20, -4]
    ]
  },
  // Travessa Sul Interna (Estábulo, Forja e Poço)
  {
    name: 'travessa_sul_eldoria',
    width: 2.0,
    cobble: true,
    points: [
      [-22, 34],
      [0, 34],
      [18, 34]
    ]
  },

  // =========================================================================
  // 2. ESTRADAS ORIGINAIS DE SAÍDA DE ELDORIA (PRESERVADAS) + EXTENSÕES 2.4 KM
  // =========================================================================
  // Estrada Oeste -> Posto da Encruzilhada -> Floresta dos Sussurros -> Vilarejo dos Lenhadores -> Santuário da Clareira
  {
    name: 'estrada_floresta',
    width: 2.9,
    cobble: false,
    points: [
      [-37, 15],
      [-55, 13],
      [-76, 6],
      [-98, -10],
      [-118, -32],
      [-165, -10],
      [-215, 25],
      [-310, -15],
      [-400, -55],
      [-480, -90],
      [-585, -165],
      [-690, -250]
    ]
  },
  // Ramal Floresta Sul -> Círculo de Pedras dos Sussurros
  {
    name: 'trilha_circulo_pedras',
    width: 2.4,
    cobble: false,
    points: [
      [-480, -90],
      [-570, -10],
      [-665, 55],
      [-760, 120]
    ]
  },
  // Estrada Leste -> Ponte do Rio -> Pântano das Sombras -> Vila Palafita -> Templo Afundado
  {
    name: 'estrada_pantano',
    width: 2.8,
    cobble: false,
    points: [
      [33, 15],
      [52, 16],
      [66, 20],
      [82, 26],
      [104, 34],
      [195, 72],
      [325, 122],
      [460, 170],
      [590, 255],
      [720, 340]
    ]
  },
  // Ramal Pântano Norte -> Posto Avançado do Charco
  {
    name: 'trilha_charco_norte',
    width: 2.3,
    cobble: false,
    points: [
      [460, 170],
      [535, 60],
      [610, -60]
    ]
  },
  // Estrada Norte -> Ponte do Passo Norte -> Torre de Vigia -> Montanhas de Ferro -> Pedraferro -> Fortaleza de Khaz-Iron
  {
    name: 'estrada_montanhas',
    width: 2.8,
    cobble: false,
    points: [
      [0, -24],
      [2, -46],
      [14, -68],
      [32, -88],
      [54, -106],
      [66, -148],
      [78.5, -175.5],
      [105.5, -184.5],
      [122, -215],
      [165, -320],
      [215, -405],
      [260, -490],
      [385, -610],
      [520, -740]
    ]
  },
  // Ramal Montanhas Oeste -> Ponte da Montanha Alta -> Torre do Cume Gelado
  {
    name: 'trilha_cume_gelado',
    width: 2.3,
    cobble: false,
    points: [
      [260, -490],
      [240, -585],
      [223, -654],
      [197, -666],
      [180, -760],
      [160, -860]
    ]
  },
  // Estrada Sul -> Fazendas do Sul -> Terras Devastadas -> Aldeia Queimada de Cinzavale -> Castelo de Morvath
  {
    name: 'estrada_devastadas',
    width: 2.9,
    cobble: false,
    points: [
      [0, 50],
      [-6, 72],
      [-18, 96],
      [-32, 118],
      [-72, 168],
      [-115, 215],
      [-118, 325],
      [-120, 440],
      [-185, 650],
      [-260, 890]
    ]
  },
  // Ramal Devastadas Oeste -> Campo de Batalha da Muralha Quebrada -> Castelo de Morvath
  {
    name: 'estrada_campo_batalha',
    width: 2.6,
    cobble: false,
    points: [
      [-120, 440],
      [-240, 530],
      [-360, 620],
      [-325, 760],
      [-260, 890]
    ]
  },
  // Ramal Devastadas Leste -> Cemitério dos Esquecidos -> Ponte do Pântano Sul
  {
    name: 'estrada_cemiterio',
    width: 2.5,
    cobble: false,
    points: [
      [-120, 440],
      [0, 555],
      [120, 670],
      [340, 540],
      [530, 440],
      [720, 340]
    ]
  },
  // Estrada Noroeste (conectada à Estrada da Floresta e ao Portão Norte) -> Santuário Proibido -> Peregrinos -> Anfiteatro -> Templo Monumental
  {
    name: 'trilha_santuario',
    width: 2.6,
    cobble: true,
    points: [
      [-76, 6],
      [-66, -20],
      [-60, -44],
      [-74, -64],
      [-92, -88],
      [-104, -104],
      [-230, -230],
      [-395, -395],
      [-560, -560],
      [-650, -650],
      [-740, -740],
      [-880, -890]
    ]
  },
  // Ramal de ligação Portão Norte -> Estrada do Santuário
  {
    name: 'ligacao_norte_santuario',
    width: 2.2,
    cobble: false,
    points: [
      [2, -46],
      [-30, -45],
      [-60, -44]
    ]
  },
  // Conexão Inter-Regional Floresta <-> Santuário Proibido
  {
    name: 'trilha_floresta_santuario',
    width: 2.3,
    cobble: false,
    points: [
      [-690, -250],
      [-640, -410],
      [-560, -560]
    ]
  },
  // Conexão Inter-Regional Floresta <-> Terras Devastadas (Estrada da Fronteira Oeste)
  {
    name: 'estrada_fronteira_oeste',
    width: 2.4,
    cobble: false,
    points: [
      [-215, 25],
      [-270, 210],
      [-320, 410],
      [-360, 620]
    ]
  },
  // Conexão Inter-Regional Montanhas <-> Pântano (Passo Leste)
  {
    name: 'passo_montanhas_pantano',
    width: 2.3,
    cobble: false,
    points: [
      [260, -490],
      [440, -280],
      [610, -60]
    ]
  },
  // Trilha das Fazendas de Eldoria (preservada)
  {
    name: 'trilha_fazendas',
    width: 2.0,
    cobble: false,
    points: [
      [-37, 15],
      [-52, 26],
      [-60, 40],
      [-46, 56],
      [-18, 60]
    ]
  },
  // Trilha do Rio Sul (Portão Sul -> Ponte Sul -> Estrada do Pântano)
  {
    name: 'trilha_ponte_sul',
    width: 2.3,
    cobble: false,
    points: [
      [0, 50],
      [14, 52],
      [35.5, 58.8],
      [54.5, 64.2],
      [76, 68],
      [94, 52],
      [104, 34]
    ]
  },
  // Trilha da Ponte da Floresta (liga Vilarejo dos Lenhadores à Cabana do Eremita sobre o Riacho)
  {
    name: 'trilha_riacho_floresta',
    width: 2.1,
    cobble: false,
    points: [
      [-480, -90],
      [-506, -75],
      [-526, -68],
      [-555, -20],
      [-580, 65]
    ]
  },

  // =========================================================================
  // 3. NOVAS ROTAS, ATALHOS, ESTRADAS DE CIDADES E TRILHAS DE MASMORRAS
  // =========================================================================
  // Vale de Eldoria Leste: Ponte Ribeiraverde -> Vila de Ribeiraverde -> Cripta das Colinas -> Torre Norte
  {
    name: 'estrada_ribeiraverde',
    width: 2.5,
    cobble: false,
    points: [
      [54, -106],
      [62, -83],
      [90, -87],
      [140, -92],
      [195, -95],
      [190, -150],
      [185, -205],
      [122, -215]
    ]
  },
  // Vale de Eldoria Leste Sul: Ribeiraverde -> Moinho Leste -> Capela Arruinada
  {
    name: 'trilha_moinho_ribeiraverde',
    width: 2.0,
    cobble: false,
    points: [
      [195, -95],
      [145, -70],
      [96, -55],
      [112, -10],
      [124, 38]
    ]
  },
  // Estrada da Abadia de São Valério (liga Encruzilhada Oeste -> Abadia -> Estrada do Santuário)
  {
    name: 'estrada_abadia_valerio',
    width: 2.3,
    cobble: true,
    points: [
      [-215, 25],
      [-235, -80],
      [-255, -185],
      [-230, -230]
    ]
  },
  // Trilha da Colina Dourada (atalho rural Eldoria -> Fazendas Sul)
  {
    name: 'trilha_colina_dourada',
    width: 1.9,
    cobble: false,
    points: [
      [-215, 25],
      [-185, 130],
      [-115, 215]
    ]
  },
  // Floresta Sul: Madeiravale -> Silvaguarda -> Ponte Sul do Riacho -> Cabana do Eremita -> Círculo de Pedras -> Caçadores Oeste
  {
    name: 'estrada_silvaguarda',
    width: 2.4,
    cobble: false,
    points: [
      [-480, -90],
      [-460, 45],
      [-440, 190],
      [-320, 410]
    ]
  },
  {
    name: 'trilha_silvaguarda_oeste',
    width: 2.1,
    cobble: false,
    points: [
      [-440, 190],
      [-495, 130],
      [-540, 71.5],
      [-564, 64.5],
      [-580, 65],
      [-670, 92],
      [-760, 120],
      [-840, 82],
      [-920, 45]
    ]
  },
  // Floresta Profunda: Clareira Antiga -> Cachoeira Oculta & Catacumbas das Raízes -> Torre da Mata
  {
    name: 'trilha_catacumbas_floresta',
    width: 2.1,
    cobble: false,
    points: [
      [-585, -340],
      [-690, -250],
      [-795, -230],
      [-895, -210],
      [-820, -110],
      [-920, 45]
    ]
  },
  // Pântano Delta & Forte do Charco Negro & Cripta das Névoas
  {
    name: 'estrada_delta_pantano',
    width: 2.3,
    cobble: false,
    points: [
      [120, 670],
      [205, 510],
      [260, 365.5],
      [290, 354.5],
      [325, 325],
      [395, 250],
      [460, 170]
    ]
  },
  {
    name: 'estrada_forte_charco',
    width: 2.3,
    cobble: false,
    points: [
      [610, -60],
      [735, 10],
      [855, 85],
      [785, 215],
      [720, 340],
      [795, 400],
      [865, 455]
    ]
  },
  {
    name: 'trilha_refugio_delta',
    width: 2.0,
    cobble: false,
    points: [
      [325, 325],
      [405, 370],
      [480, 410],
      [530, 440]
    ]
  },
  // Montanhas de Ferro: Mina Ferro-Negro, Gelovale, Mosteiro do Pico Nevado e Rodovia Alta Norte
  {
    name: 'estrada_mina_ferro_negro',
    width: 2.4,
    cobble: false,
    points: [
      [260, -490],
      [415, -455],
      [555, -490],
      [685, -530],
      [610, -640],
      [520, -740],
      [635, -785],
      [745, -830]
    ]
  },
  {
    name: 'trilha_mosteiro_nevado',
    width: 2.2,
    cobble: true,
    points: [
      [160, -860],
      [138, -910],
      [115, -960]
    ]
  },
  {
    name: 'trilha_caverna_penhasco',
    width: 2.0,
    cobble: false,
    points: [
      [520, -740],
      [360, -820],
      [255, -920],
      [160, -860]
    ]
  },
  // Rodovia Alta do Desfiladeiro: Montanhas (Pedraferro) -> Ponte do Desfiladeiro -> Mosteiro Profano -> Cidadela dos Antigos
  {
    name: 'rodovia_desfiladeiro_norte',
    width: 2.4,
    cobble: false,
    points: [
      [260, -490],
      [177, -515.5],
      [147, -524.5],
      [20, -610],
      [-150, -695],
      [-310, -760],
      [-420, -825],
      [-520, -880]
    ]
  },
  // Terras Devastadas: Cidade de Pedracinza, Bastilha dos Sobreviventes, Fosso das Catacumbas de Cinza
  {
    name: 'estrada_pedracinza',
    width: 2.6,
    cobble: true,
    points: [
      [-360, 620],
      [-460, 695],
      [-560, 770],
      [-410, 835],
      [-260, 890]
    ]
  },
  {
    name: 'trilha_igreja_oeste_devastadas',
    width: 2.0,
    cobble: false,
    points: [
      [-440, 190],
      [-450, 325],
      [-455, 455],
      [-410, 540],
      [-360, 620]
    ]
  },
  {
    name: 'estrada_catacumbas_cinza',
    width: 2.3,
    cobble: false,
    points: [
      [120, 670],
      [65, 735],
      [15, 790],
      [95, 855],
      [175, 920]
    ]
  },
  {
    name: 'trilha_bastilha_sobreviventes',
    width: 2.1,
    cobble: false,
    points: [
      [-115, 215],
      [-55, 295],
      [-120, 325]
    ]
  },
  // Santuário Proibido: Cidadela dos Antigos -> Templo Monumental -> Labirinto das Sombras -> Altar Esquecido
  {
    name: 'avenida_cidadela_antigos',
    width: 2.6,
    cobble: true,
    points: [
      [-560, -560],
      [-540, -720],
      [-520, -880],
      [-700, -885],
      [-880, -890]
    ]
  },
  {
    name: 'trilha_labirinto_sombras',
    width: 2.3,
    cobble: true,
    points: [
      [-880, -890],
      [-920, -640],
      [-990, -510],
      [-895, -210]
    ]
  }
];

// Pré-calcula AABB (bounding box) por estrada para consulta rápida em 2400x2400m
const ROAD_BOUNDS = ROAD_SEGMENTS.map((seg) => {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const [px, pz] of seg.points) {
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (pz < minZ) minZ = pz;
    if (pz > maxZ) maxZ = pz;
  }
  const pad = seg.width + 6;
  return { minX: minX - pad, maxX: maxX + pad, minZ: minZ - pad, maxZ: maxZ + pad };
});

// Praças pavimentadas (origem de Eldoria preservada)
export const PLAZAS = [
  { x: 0, z: 15, rx: 11.5, rz: 10.5 },
  { x: 0, z: -22, rx: 4.5, rz: 4.0 },
  { x: 0, z: 48, rx: 4.5, rz: 4.0 }
];

// Pontes reais com extremidades exatas (x1,z1 -> x2,z2) conectadas às estradas e margens do rio
export const BRIDGES = [
  {
    id: 'ponte_leste',
    type: 'stone',
    x1: 52.5,
    z1: 16.5,
    x2: 72.5,
    z2: 21.5,
    x: 62.5,
    z: 19.0,
    rotationY: -0.245,
    length: 20.6,
    width: 4.6,
    halfWidth: 2.3,
    deckY: 3.3,
    archHeight: 0.55
  },
  {
    id: 'ponte_sul',
    type: 'wood',
    x1: 35.5,
    z1: 58.8,
    x2: 54.5,
    z2: 64.2,
    x: 45.0,
    z: 61.5,
    rotationY: -0.277,
    length: 19.8,
    width: 4.0,
    halfWidth: 2.0,
    deckY: 3.15,
    archHeight: 0.42
  },
  {
    id: 'ponte_passo_norte',
    type: 'stone',
    x1: 78.5,
    z1: -175.5,
    x2: 105.5,
    z2: -184.5,
    x: 92.0,
    z: -180.0,
    rotationY: -0.32,
    length: 28.5,
    width: 4.4,
    halfWidth: 2.2,
    deckY: 3.65,
    archHeight: 0.55
  },
  {
    id: 'ponte_pantano_sul',
    type: 'wood',
    x1: 329.0,
    z1: 546.0,
    x2: 351.0,
    z2: 534.0,
    x: 340.0,
    z: 540.0,
    rotationY: 0.5,
    length: 25.1,
    width: 4.4,
    halfWidth: 2.2,
    deckY: 2.95,
    archHeight: 0.45
  },
  {
    id: 'ponte_montanha_alta',
    type: 'stone',
    x1: 223.0,
    z1: -654.0,
    x2: 197.0,
    z2: -666.0,
    x: 210.0,
    z: -660.0,
    rotationY: -2.0,
    length: 28.6,
    width: 4.2,
    halfWidth: 2.1,
    deckY: 11.4,
    archHeight: 0.72
  },
  {
    id: 'ponte_riacho_floresta',
    type: 'wood',
    x1: -506.0,
    z1: -75.0,
    x2: -526.0,
    z2: -68.0,
    x: -516.0,
    z: -71.5,
    rotationY: -1.23,
    length: 21.2,
    width: 3.6,
    halfWidth: 1.8,
    deckY: 6.1,
    archHeight: 0.36
  },
  {
    id: 'ponte_ribeiraverde',
    type: 'stone',
    x1: 62.0,
    z1: -83.0,
    x2: 90.0,
    z2: -87.0,
    x: 76.0,
    z: -85.0,
    rotationY: -0.142,
    length: 28.3,
    width: 4.4,
    halfWidth: 2.2,
    deckY: 3.55,
    archHeight: 0.52
  },
  {
    id: 'ponte_delta_pantano',
    type: 'wood',
    x1: 260.0,
    z1: 365.5,
    x2: 290.0,
    z2: 354.5,
    x: 275.0,
    z: 360.0,
    rotationY: 0.351,
    length: 31.9,
    width: 4.2,
    halfWidth: 2.1,
    deckY: 2.95,
    archHeight: 0.48
  },
  {
    id: 'ponte_riacho_sul',
    type: 'wood',
    x1: -540.0,
    z1: 71.5,
    x2: -564.0,
    z2: 64.5,
    x: -552.0,
    z: 68.0,
    rotationY: -1.287,
    length: 25.0,
    width: 3.8,
    halfWidth: 1.9,
    deckY: 6.15,
    archHeight: 0.38
  },
  {
    id: 'ponte_desfiladeiro',
    type: 'stone',
    x1: 177.0,
    z1: -515.5,
    x2: 147.0,
    z2: -524.5,
    x: 162.0,
    z: -520.0,
    rotationY: -1.279,
    length: 31.3,
    width: 4.4,
    halfWidth: 2.2,
    deckY: 10.6,
    archHeight: 0.72
  }
];

function distToSegment(px, pz, ax, az, bx, bz) {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  if (lenSq < 1e-6) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
  const cx = ax + abx * t;
  const cz = az + abz * t;
  return Math.hypot(px - cx, pz - cz);
}

// Retorna { road: 0..1, cobble: 0..1, plaza: 0..1 } para o ponto (x, z)
export function getRoadFactor(x, z) {
  let road = 0;
  let cobble = 0;
  let plaza = 0;

  // Praças de Eldoria
  if (x > -20 && x < 20 && z > -35 && z < 60) {
    for (const p of PLAZAS) {
      const dx = (x - p.x) / p.rx;
      const dz = (z - p.z) / p.rz;
      const d = Math.hypot(dx, dz);
      if (d < 1.25) {
        const f = Math.max(0, Math.min(1, (1.25 - d) / 0.35));
        if (f > plaza) plaza = f;
        if (f > cobble) cobble = f;
        if (f > road) road = f;
      }
    }
  }

  for (let s = 0; s < ROAD_SEGMENTS.length; s++) {
    const b = ROAD_BOUNDS[s];
    if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) continue;
    const seg = ROAD_SEGMENTS[s];
    const pts = seg.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const d = distToSegment(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      const halfW = seg.width;
      if (d < halfW + 1.8) {
        const f = Math.max(0, Math.min(1, (halfW + 1.8 - d) / 1.9));
        if (f > road) road = f;
        if (seg.cobble && f > cobble) cobble = f;
      }
    }
  }

  return { road, cobble, plaza };
}

// Verifica se o ponto (x, z) está sobre alguma ponte e retorna a altura do tabuleiro
export function getBridgeDeckHeight(x, z) {
  for (const b of BRIDGES) {
    const abx = b.x2 - b.x1;
    const abz = b.z2 - b.z1;
    const lenSq = abx * abx + abz * abz;
    if (lenSq < 1e-4) continue;
    const len = Math.sqrt(lenSq);
    const t = ((x - b.x1) * abx + (z - b.z1) * abz) / lenSq;
    if (t < -0.04 || t > 1.04) continue;
    const cx = b.x1 + abx * Math.max(0, Math.min(1, t));
    const cz = b.z1 + abz * Math.max(0, Math.min(1, t));
    const perpDist = Math.hypot(x - cx, z - cz);
    if (perpDist <= b.halfWidth + 0.3) {
      const clampedT = Math.max(0, Math.min(1, t));
      const arch = Math.sin(clampedT * Math.PI) * (b.archHeight || 0.45);
      return b.deckY + arch;
    }
  }
  return null;
}
