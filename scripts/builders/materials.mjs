import * as THREE from 'three';

export function createMaterialLibrary() {
  const mat = (name, props) => {
    const m = new THREE.MeshStandardMaterial(props);
    m.name = name;
    return m;
  };

  return {
    // Architectural stone & stucco
    cream: mat('cream', { color: '#f6e7c8', roughness: 0.82, metalness: 0.02 }),
    warmWhite: mat('warmWhite', { color: '#fff8ea', roughness: 0.72, metalness: 0.02 }),
    sandStone: mat('sandStone', { color: '#d8b784', roughness: 0.9, metalness: 0.02 }),
    stoneGray: mat('stoneGray', { color: '#8f9aa0', roughness: 0.88, metalness: 0.05 }),
    cliffRock: mat('cliffRock', { color: '#8d684f', roughness: 0.94 }),
    cliffDark: mat('cliffDark', { color: '#5c463b', roughness: 0.96 }),

    // Tropical terracotta & painted ride enamels (glossy commercial finish)
    coral: mat('coral', { color: '#e86a52', roughness: 0.48, metalness: 0.08 }),
    terracotta: mat('terracotta', { color: '#c85a40', roughness: 0.78 }),
    crimson: mat('crimson', { color: '#db405d', roughness: 0.42, metalness: 0.12 }),
    sunsetOrange: mat('sunsetOrange', { color: '#f58a3b', roughness: 0.44, metalness: 0.1 }),
    mango: mat('mango', { color: '#f9be42', roughness: 0.38, metalness: 0.14 }),
    banana: mat('banana', { color: '#fce078', roughness: 0.54 }),
    flamingo: mat('flamingo', { color: '#f071a0', roughness: 0.46, metalness: 0.08 }),
    orchid: mat('orchid', { color: '#8f69d4', roughness: 0.46, metalness: 0.1 }),

    // Ocean & lagoon ceramics
    teal: mat('teal', { color: '#198b90', roughness: 0.36, metalness: 0.14 }),
    turquoise: mat('turquoise', { color: '#42d2ca', roughness: 0.28, metalness: 0.14 }),
    skyBlue: mat('skyBlue', { color: '#39a3de', roughness: 0.38, metalness: 0.12 }),
    navy: mat('navy', { color: '#1a405c', roughness: 0.42, metalness: 0.2 }),

    // Woods
    darkWood: mat('darkWood', { color: '#5c3926', roughness: 0.86 }),
    wood: mat('wood', { color: '#9c6239', roughness: 0.78 }),
    lightWood: mat('lightWood', { color: '#d49a5a', roughness: 0.72 }),
    bamboo: mat('bamboo', { color: '#cbb464', roughness: 0.74 }),

    // Metals & glass (high PBR responsiveness with PMREM sky reflections!)
    gold: mat('gold', { color: '#f4c048', roughness: 0.22, metalness: 0.78 }),
    brass: mat('brass', { color: '#cc9538', roughness: 0.28, metalness: 0.72 }),
    chrome: mat('chrome', { color: '#dce8ee', roughness: 0.16, metalness: 0.88 }),
    steel: mat('steel', { color: '#37586c', roughness: 0.28, metalness: 0.76 }),
    steelLight: mat('steelLight', { color: '#b4cad6', roughness: 0.24, metalness: 0.78 }),
    iron: mat('iron', { color: '#283b45', roughness: 0.36, metalness: 0.72 }),
    glass: mat('glass', { color: '#8eeaf2', roughness: 0.1, metalness: 0.24, transparent: true, opacity: 0.76, side: THREE.DoubleSide }),
    water: mat('water', { color: '#42d6df', roughness: 0.12, metalness: 0.18, transparent: true, opacity: 0.86 }),
    waterFoam: mat('waterFoam', { color: '#eafcfc', roughness: 0.32, transparent: true, opacity: 0.92 }),

    // Foliage
    leafDark: mat('leafDark', { color: '#246f3b', roughness: 0.78, side: THREE.DoubleSide }),
    leaf: mat('leaf', { color: '#3b9648', roughness: 0.74, side: THREE.DoubleSide }),
    leafLight: mat('leafLight', { color: '#79c458', roughness: 0.72, side: THREE.DoubleSide }),
    leafLime: mat('leafLime', { color: '#a8d862', roughness: 0.72, side: THREE.DoubleSide }),
    palmBark: mat('palmBark', { color: '#a67950', roughness: 0.92 }),
    crownShaft: mat('crownShaft', { color: '#4f9c4e', roughness: 0.64 }),

    // Emissive lights
    glowWarm: mat('glowWarm', { color: '#fff5ce', emissive: '#ffbd42', emissiveIntensity: 1.65, roughness: 0.2 }),
    glowCyan: mat('glowCyan', { color: '#d8ffff', emissive: '#3be3eb', emissiveIntensity: 1.45, roughness: 0.2 }),
    glowCoral: mat('glowCoral', { color: '#ffdbd1', emissive: '#ff6a47', emissiveIntensity: 1.35, roughness: 0.22 }),
  };
}
