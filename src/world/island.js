import * as THREE from 'three';
import { loadParkAsset } from '../assets/asset-library.js';
import { buildCruisingFleetSpecs } from '../systems/maritime.js';

const WORLD_SPAN_X = 300;
const WORLD_SPAN_Z = 280;
export const WATER_LEVEL = 0.25;

function smoothstep(edge0, edge1, x) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Exact archipelago terrain & biome evaluator for all 6 islands:
 *   - main (Ilha Central — preserved!)
 *   - islet (Ilhota Jardim — preserved!)
 *   - adventure (Ilha da Aventura, NW)
 *   - aquatic (Baía Aquática, SW)
 *   - volcanic (Ilha Vulcânica, NE)
 *   - harbor (Porto das Maravilhas, SE)
 */
export function sampleTerrain(x, z) {
  const n1 = Math.sin(x * 0.14 + z * 0.11) * 0.045 + Math.cos(x * 0.23 - z * 0.19) * 0.025;
  const n2 = Math.sin(x * 0.37 - z * 0.29) * 0.015;
  const coastNoise = n1 + n2;

  // 1. Existing Main Island (preserved exact shape)
  let mainD = Math.hypot((x + 4.0) / 26.5, (z + 0.5) / 22.0) + coastNoise;
  mainD += Math.exp(-(((x - 12.5) / 7.2) ** 2 + ((z - 16.5) / 6.5) ** 2)) * 0.36;
  mainD += Math.exp(-(((x + 28.0) / 7.5) ** 2 + ((z - 4.5) / 6.8) ** 2)) * 0.24;
  mainD += Math.exp(-(((x - 21.8) / 3.4) ** 2)) * 0.34;

  // 2. Existing Eastern Garden Islet (preserved exact shape)
  const isletD = Math.hypot((x - 33.5) / 10.8, (z - 0.0) / 12.6) + coastNoise * 0.9;

  // 3. EXPANDED — ILHA DA AVENTURA (NW: center -49, -35)
  let advD = Math.hypot((x + 49.0) / 24.5, (z + 35.0) / 20.5) + coastNoise * 0.92;
  advD += Math.exp(-(((x + 36.0) / 6.2) ** 2 + ((z + 44.0) / 5.5) ** 2)) * 0.22;

  // 4. EXPANDED — BAÍA AQUÁTICA (SW: center -45, +35) with carved turquoise crescent lagoon
  let aquaD = Math.hypot((x + 45.0) / 24.5, (z - 35.0) / 20.5) + coastNoise * 0.88;
  aquaD += Math.exp(-(((x + 56.0) / 8.0) ** 2 + ((z - 43.0) / 6.5) ** 2)) * 0.36;

  // 5. EXPANDED — ILHA VULCÂNICA (NE: center +43, -41)
  let volcD = Math.hypot((x - 43.0) / 23.5, (z + 41.0) / 20.0) + coastNoise * 1.05;

  // 6. EXPANDED — PORTO DAS MARAVILHAS (SE: center +41, +35) with carved marina harbor cove
  let harbD = Math.hypot((x - 41.0) / 24.5, (z - 35.0) / 20.5) + coastNoise * 0.82;
  harbD += Math.exp(-(((x - 29.0) / 7.2) ** 2 + ((z - 43.0) / 6.5) ** 2)) * 0.32;

  // 7. NEW GRAND ISLAND — ILHA DAS ÁGUAS CRISTALINAS (West Resort: center -102, +2)
  let crysD = Math.hypot((x + 102.0) / 27.5, (z - 2.0) / 24.0) + coastNoise * 0.88;
  // Carved crystal crescent lagoon bay on SW shore
  crysD += Math.exp(-(((x + 116.0) / 8.5) ** 2 + ((z - 16.0) / 7.5) ** 2)) * 0.34;

  // 8. NEW GRAND ISLAND — ILHA DA FLORESTA ENCANTADA (North Sanctuary: center -2, -90)
  let enchD = Math.hypot((x + 2.0) / 29.0, (z + 90.0) / 23.5) + coastNoise * 1.0;
  enchD += Math.exp(-(((x - 16.0) / 7.5) ** 2 + ((z + 75.0) / 6.2) ** 2)) * 0.24;

  // 9. EXPANDED GRAND ISLAND — ILHA DAS LUZES (South Festival Capital: center -2, +92, LARGE!)
  let lightD = Math.hypot((x + 2.0) / 36.5, (z - 92.0) / 29.5) + coastNoise * 0.78;
  // Gentle northern harbor cove for the Grand Passenger Pier (around x=-2, z=64)
  lightD += Math.exp(-(((x + 2.0) / 8.5) ** 2 + ((z - 63.5) / 6.0) ** 2)) * 0.24;

  // 10. NEW ISOLATED ISLAND — ILHA DO HORIZONTE (Far East Ocean Paradise: center +108, -2)
  let horD = Math.hypot((x - 108.0) / 25.5, (z + 2.0) / 23.0) + coastNoise * 0.92;
  // Carved western deep-water berth cove for the Grand Tourist Ship pier
  horD += Math.exp(-(((x - 86.0) / 6.5) ** 2 + ((z + 2.0) / 6.5) ** 2)) * 0.36;

  // Pick closest island & regionId across ALL 10 islands
  const candidates = [
    { id: 'main', d: mainD },
    { id: 'islet', d: isletD },
    { id: 'adventure', d: advD },
    { id: 'aquatic', d: aquaD },
    { id: 'volcanic', d: volcD },
    { id: 'harbor', d: harbD },
    { id: 'crystal', d: crysD },
    { id: 'enchanted', d: enchD },
    { id: 'lights', d: lightD },
    { id: 'horizon', d: horD },
  ];
  let best = candidates[0];
  for (let i = 1; i < candidates.length; i++) {
    if (candidates[i].d < best.d) best = candidates[i];
  }
  const d = best.d;
  const regionId = best.id;

  // Base elevation profile
  let h;
  if (d < 0.78) {
    h = 1.0;
  } else if (d < 0.96) {
    const q = smoothstep(0.78, 0.96, d);
    h = THREE.MathUtils.lerp(1.0, 0.36, q);
  } else if (d < 1.15) {
    const q = smoothstep(0.96, 1.15, d);
    h = THREE.MathUtils.lerp(0.36, -1.55, q);
  } else {
    const q = smoothstep(1.15, 1.55, d);
    h = THREE.MathUtils.lerp(-1.55, -2.6, q);
  }

  if (d < 0.78) {
    h += Math.sin(x * 0.18) * Math.cos(z * 0.16) * 0.04;
  }

  // Main Island Northern Volcanic Plateau (preserved!)
  let plateauFactor = 0;
  if (regionId === 'main') {
    const pDist = Math.hypot((x + 2.0) / 13.5, (z + 16.2) / 5.8) + coastNoise * 0.7;
    const inRampX = 1.0 - smoothstep(1.8, 3.6, Math.abs(x - 0.0));
    const rampSlope = smoothstep(-7.0, -12.8, z);
    plateauFactor = (1.0 - smoothstep(0.78, 1.02, pDist)) * smoothstep(0.84, 0.68, mainD);
    if (inRampX > 0.01 && z > -13.5 && z < -6.5) {
      plateauFactor = Math.max(plateauFactor, inRampX * rampSlope);
    }
    h += plateauFactor * 1.62;
  }

  // Adventure Island northern jungle ridge elevation
  let advRidge = 0;
  if (regionId === 'adventure') {
    const rDist = Math.hypot((x + 54.0) / 10.5, (z + 44.0) / 5.2);
    advRidge = (1.0 - smoothstep(0.55, 1.05, rDist)) * smoothstep(0.82, 0.62, advD);
    h += advRidge * 1.35;
  }

  // Volcanic Island slight rugged elevation in NE behind the volcano
  let volcRidge = 0;
  if (regionId === 'volcanic') {
    const vDist = Math.hypot((x - 50.0) / 9.5, (z + 48.0) / 7.5);
    volcRidge = (1.0 - smoothstep(0.5, 1.05, vDist)) * smoothstep(0.85, 0.6, volcD);
    h += volcRidge * 0.9;
  }

  // Enchanted Forest northern mystical hillside terrace
  if (regionId === 'enchanted') {
    const eDist = Math.hypot((x + 2.0) / 15.0, (z + 101.0) / 6.5);
    const enchHill = (1.0 - smoothstep(0.55, 1.05, eDist)) * smoothstep(0.84, 0.62, enchD);
    h += enchHill * 1.15;
  }

  // Horizon Island scenic lighthouse bluff on NE edge
  if (regionId === 'horizon') {
    const hDist = Math.hypot((x - 118.0) / 8.5, (z + 11.0) / 7.5);
    const horBluff = (1.0 - smoothstep(0.5, 1.05, hDist)) * smoothstep(0.84, 0.6, horD);
    h += horBluff * 1.1;
  }

  // Scenic sea stacks
  const stack1 = Math.hypot((x - 19.5) / 3.6, (z + 18.5) / 3.2);
  const stack2 = Math.hypot((x + 31.5) / 3.8, (z - 16.5) / 3.5);
  const stackLift = Math.max(
    (1.0 - smoothstep(0.35, 1.05, stack1)) * 2.4,
    (1.0 - smoothstep(0.35, 1.05, stack2)) * 2.1,
  );
  if (stackLift > 0.01) h = Math.max(h, -1.4 + stackLift);

  const isFlat = (plateauFactor < 0.08 || plateauFactor > 0.92) && advRidge < 0.25 && volcRidge < 0.3;
  const isBuildable = d < 0.76 && isFlat && stackLift < 0.1;

  return { height: h, regionId, coastDist: d, isBuildable };
}

export function getTerrainHeight(x, z) {
  return sampleTerrain(x, z).height;
}

function createTerrainDetailTextures(anisotropy) {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  cCtx.fillStyle = '#f2f2f2';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  let seed = 42197;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 360; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 4 + rand() * 14;
    const bright = rand() > 0.45;
    cCtx.fillStyle = bright ? 'rgba(255,255,248,0.11)' : 'rgba(130,125,110,0.11)';
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    bCtx.fillStyle = bright ? 'rgba(205,205,205,0.18)' : 'rgba(65,65,65,0.18)';
    bCtx.beginPath();
    bCtx.arc(x, y, r * 0.8, 0, Math.PI * 2);
    bCtx.fill();
  }

  for (let i = 0; i < 1200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 2 + rand() * 5;
    const ang = rand() * Math.PI * 2;
    const light = rand() > 0.5;
    cCtx.strokeStyle = light ? 'rgba(255,255,255,0.15)' : 'rgba(95,90,75,0.14)';
    cCtx.lineWidth = 1;
    cCtx.beginPath();
    cCtx.moveTo(x, y);
    cCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    cCtx.stroke();

    bCtx.strokeStyle = light ? 'rgba(235,235,235,0.26)' : 'rgba(40,40,40,0.24)';
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(34, 30);
  map.anisotropy = anisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(34, 30);
  bumpMap.anisotropy = anisotropy;

  return { map, bumpMap };
}

function buildHeightmapTexture() {
  const size = 384;
  const data = new Uint8Array(size * size * 4);
  for (let py = 0; py < size; py++) {
    const v = py / (size - 1);
    const z = (v - 0.5) * WORLD_SPAN_Z;
    for (let px = 0; px < size; px++) {
      const u = px / (size - 1);
      const x = (u - 0.5) * WORLD_SPAN_X;
      const { height } = sampleTerrain(x, z);
      const encoded = Math.round(THREE.MathUtils.clamp((height + 2.6) / 5.6, 0, 1) * 255);
      const idx = (py * size + px) * 4;
      data[idx] = encoded;
      data[idx + 1] = encoded;
      data[idx + 2] = encoded;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createTropicalWorld(scene, renderer) {
  const worldGroup = new THREE.Group();
  worldGroup.name = 'TropicalArchipelago';
  scene.add(worldGroup);

  const aniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());

  // 1. Wide Sky Dome (expanded for 10-island archipelago)
  const skyGeo = new THREE.SphereGeometry(480, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color('#258cd2') },
      uMidColor: { value: new THREE.Color('#6cd0ea') },
      uHorizonColor: { value: new THREE.Color('#daf6f7') },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, max(h, 0.0)));
        col = mix(col, uTopColor, smoothstep(0.22, 0.78, max(h, 0.0)));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  // 2. Horizon Clouds orbiting outside the 6-island archipelago
  const cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92, transparent: true, opacity: 0.82 });
  const cloudGeo = new THREE.SphereGeometry(1, 8, 6);
  const clouds = [];
  const cloudConfigs = [
    [-125, 24, -105, 2.4], [-25, 28, -135, 2.7], [85, 25, -120, 2.3],
    [138, 26, -35, 2.2], [-135, 23, 25, 2.1], [118, 27, 92, 2.4], [-90, 25, 118, 2.3],
  ];
  for (const [cx, cy, cz, cs] of cloudConfigs) {
    const c = new THREE.Group();
    c.position.set(cx, cy, cz);
    c.scale.setScalar(cs);
    const puffs = [[0, 0, 0, 3.2, 1.4, 2.2], [-2.4, -0.3, 0.4, 2.2, 1.1, 1.8], [2.5, -0.2, -0.3, 2.4, 1.2, 1.9], [0.6, 0.7, 0.2, 2.0, 1.1, 1.6]];
    for (const [px, py, pz, sx, sy, sz] of puffs) {
      const m = new THREE.Mesh(cloudGeo, cloudMat);
      m.position.set(px, py, pz);
      m.scale.set(sx, sy, sz);
      c.add(m);
    }
    cloudGroup.add(c);
    clouds.push({ group: c, radius: Math.hypot(cx, cz), angle: Math.atan2(cz, cx), speed: 0.0032 + (Math.abs(cz) % 5) * 0.0005 });
  }
  scene.add(cloudGroup);

  // 3. Expanded 10-Island Subdivided Terrain Mesh with Regional Biomes!
  const segX = 300;
  const segZ = 260;
  const geo = new THREE.PlaneGeometry(WORLD_SPAN_X, WORLD_SPAN_Z, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const cGrassDeep = new THREE.Color('#42a349');
  const cGrassBright = new THREE.Color('#74cc58');
  const cGrassWarm = new THREE.Color('#9cd964');
  const cJungleDeep = new THREE.Color('#277d42');
  const cJungleBright = new THREE.Color('#4aa64d');
  const cEnchantDeep = new THREE.Color('#1f6e4a');
  const cEnchantGlow = new THREE.Color('#43b874');
  const cCrystalSand = new THREE.Color('#fbf1d6');
  const cCrystalGrass = new THREE.Color('#58c996');
  const cLightsGrass = new THREE.Color('#5fb878');
  const cHorizonSand = new THREE.Color('#f7d598');
  const cVolcGrass = new THREE.Color('#7a8744');
  const cVolcAsh = new THREE.Color('#5a514c');
  const cVolcSand = new THREE.Color('#7a685b');
  const cSandDry = new THREE.Color('#f5dca3');
  const cSandWet = new THREE.Color('#c89c62');
  const cCliff = new THREE.Color('#a37050');
  const cCliffDark = new THREE.Color('#5a4035');
  const cSeabed = new THREE.Color('#216c78');
  const tmpColor = new THREE.Color();

  const heights = new Float32Array(pos.count);
  const regions = new Array(pos.count);
  const regionIdxAttr = new Float32Array(pos.count);
  const REGION_SHADER_IDX = {
    main: 0, islet: 1, adventure: 2, aquatic: 3, volcanic: 4, harbor: 5,
    crystal: 6, enchanted: 7, lights: 8, horizon: 9,
  };
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const info = sampleTerrain(x, z);
    heights[i] = info.height;
    regions[i] = info.regionId;
    regionIdxAttr[i] = REGION_SHADER_IDX[info.regionId] ?? 0;
    pos.setY(i, info.height);
  }
  geo.computeVertexNormals();
  geo.setAttribute('aRegionIdx', new THREE.BufferAttribute(regionIdxAttr, 1));
  const normals = geo.attributes.normal;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = heights[i];
    const z = pos.getZ(i);
    const reg = regions[i];
    const slope = 1.0 - normals.getY(i);

    const patch = 0.5 + 0.5 * Math.sin(x * 0.2 + Math.cos(z * 0.18) * 1.5);
    const detail = 0.5 + 0.5 * Math.cos(x * 0.58 - z * 0.49);

    if (y < WATER_LEVEL - 0.18) {
      const depthT = smoothstep(-1.35, WATER_LEVEL - 0.18, y);
      tmpColor.copy(cSeabed).lerp(reg === 'volcanic' ? cVolcSand : cSandWet, depthT);
    } else if (y < 0.72) {
      const sandT = smoothstep(WATER_LEVEL - 0.12, 0.72, y);
      if (reg === 'volcanic') tmpColor.copy(cVolcAsh).lerp(cVolcSand, sandT);
      else if (reg === 'crystal') tmpColor.copy(cSandWet).lerp(cCrystalSand, sandT);
      else if (reg === 'horizon') tmpColor.copy(cSandWet).lerp(cHorizonSand, sandT);
      else tmpColor.copy(cSandWet).lerp(cSandDry, sandT);
      tmpColor.multiplyScalar(0.95 + detail * 0.08);
    } else if (y < 0.94) {
      const blend = smoothstep(0.72, 0.94, y);
      if (reg === 'volcanic') tmpColor.copy(cVolcSand).lerp(cVolcGrass, blend);
      else if (reg === 'adventure') tmpColor.copy(cSandDry).lerp(cJungleBright, blend);
      else if (reg === 'enchanted') tmpColor.copy(cSandDry).lerp(cEnchantGlow, blend);
      else if (reg === 'crystal') tmpColor.copy(cCrystalSand).lerp(cCrystalGrass, blend);
      else if (reg === 'lights') tmpColor.copy(cSandDry).lerp(cLightsGrass, blend);
      else tmpColor.copy(cSandDry).lerp(cGrassBright, blend);
    } else {
      if (reg === 'adventure') {
        tmpColor.copy(cJungleDeep).lerp(cJungleBright, patch * 0.85);
      } else if (reg === 'enchanted') {
        tmpColor.copy(cEnchantDeep).lerp(cEnchantGlow, patch * 0.88);
      } else if (reg === 'crystal') {
        tmpColor.copy(cCrystalGrass).lerp(cGrassBright, patch * 0.7);
      } else if (reg === 'lights') {
        tmpColor.copy(cLightsGrass).lerp(cGrassWarm, patch * 0.55);
      } else if (reg === 'volcanic') {
        tmpColor.copy(cVolcAsh).lerp(cVolcGrass, patch * 0.72);
      } else {
        tmpColor.copy(cGrassDeep).lerp(cGrassBright, patch * 0.85);
        tmpColor.lerp(cGrassWarm, detail * 0.26);
      }
    }

    if (slope > 0.12 && y > -0.8) {
      const cliffBlend = smoothstep(0.12, 0.32, slope);
      const strata = 0.5 + 0.5 * Math.sin(y * 10.5 + x * 0.28);
      const rockCol = reg === 'volcanic'
        ? new THREE.Color('#3b3332').lerp(cCliffDark, strata)
        : cCliffDark.clone().lerp(cCliff, strata * 0.88);
      tmpColor.lerp(rockCol, cliffBlend);
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const detailTex = createTerrainDetailTextures(aniso);
  // Per-island unlock illumination weights (10 islands!)
  const regionUnlockWeights = [0, 1, 0, 0, 0, 0, 0, 0, 0, 0];
  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: detailTex.map,
    bumpMap: detailTex.bumpMap,
    bumpScale: 0.14,
    roughness: 0.9,
    metalness: 0.02,
  });
  terrainMat.onBeforeCompile = (shader) => {
    shader.uniforms.uRegionUnlock = { value: regionUnlockWeights };
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      attribute float aRegionIdx;
      varying float vRegionIdx;`
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vRegionIdx = aRegionIdx;`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
      uniform float uRegionUnlock[10];
      varying float vRegionIdx;`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      int rIdx = int(clamp(floor(vRegionIdx + 0.5), 0.0, 9.0));
      float unlocked = 1.0;
      if (rIdx == 0) unlocked = uRegionUnlock[0];
      else if (rIdx == 1) unlocked = uRegionUnlock[1];
      else if (rIdx == 2) unlocked = uRegionUnlock[2];
      else if (rIdx == 3) unlocked = uRegionUnlock[3];
      else if (rIdx == 4) unlocked = uRegionUnlock[4];
      else if (rIdx == 5) unlocked = uRegionUnlock[5];
      else if (rIdx == 6) unlocked = uRegionUnlock[6];
      else if (rIdx == 7) unlocked = uRegionUnlock[7];
      else if (rIdx == 8) unlocked = uRegionUnlock[8];
      else if (rIdx == 9) unlocked = uRegionUnlock[9];
      vec3 lockedTint = diffuseColor.rgb * vec3(0.30, 0.36, 0.46);
      diffuseColor.rgb = mix(lockedTint, diffuseColor.rgb, unlocked);`
    );
    terrainMat.userData.shader = shader;
  };
  terrainMat.customProgramCacheKey = () => 'archipelago-terrain-unlock-v2-10islands';
  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.name = 'ArchipelagoTerrain';
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  worldGroup.add(terrainMesh);

  // 4. Expanded Archipelago Ocean Shader (optimized 112x112 grid: -67% vertex load with identical per-pixel wave detail!)
  const heightTex = buildHeightmapTexture();
  const oceanGeo = new THREE.PlaneGeometry(620, 620, 112, 112);
  oceanGeo.rotateX(-Math.PI / 2);

  const waterMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.14,
    metalness: 0.18,
    transparent: true,
    opacity: 0.94,
  });

  waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uOceanTime = { value: 0 };
    shader.uniforms.uHeightMap = { value: heightTex };
    shader.uniforms.uWorldSpan = { value: new THREE.Vector2(WORLD_SPAN_X, WORLD_SPAN_Z) };
    shader.uniforms.uWaterLevel = { value: WATER_LEVEL };
    shader.uniforms.uDayFactor = { value: 1.0 };
    shader.uniforms.uSunDir = { value: new THREE.Vector3(-0.38, 0.78, 0.48).normalize() };

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      uniform float uOceanTime;
      varying vec3 vOceanWorld;
      float oceanWave(vec2 p, float t) {
        float w1 = sin(p.x * 0.15 + p.y * 0.08 + t * 0.9) * 0.10;
        float w2 = sin(p.y * 0.21 - p.x * 0.12 + t * 0.72) * 0.065;
        float w3 = cos(p.x * 0.39 - p.y * 0.33 - t * 1.25) * 0.03;
        return w1 + w2 + w3;
      }`
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vec4 wp0 = modelMatrix * vec4(transformed, 1.0);
      transformed.y += oceanWave(wp0.xz, uOceanTime);
      vOceanWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
      uniform float uOceanTime;
      uniform sampler2D uHeightMap;
      uniform vec2 uWorldSpan;
      uniform float uWaterLevel;
      uniform float uDayFactor;
      uniform vec3 uSunDir;
      varying vec3 vOceanWorld;`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      vec2 hmUv = vOceanWorld.xz / uWorldSpan + 0.5;
      float inBounds = step(0.0, hmUv.x) * step(hmUv.x, 1.0) * step(0.0, hmUv.y) * step(hmUv.y, 1.0);
      float encodedH = texture2D(uHeightMap, clamp(hmUv, 0.002, 0.998)).r;
      float terrainH = mix(-2.6, encodedH * 5.6 - 2.6, inBounds);
      float depth = max(uWaterLevel - terrainH, 0.0);

      vec3 aquaShallow = mix(vec3(0.05, 0.21, 0.34), vec3(0.28, 0.92, 0.88), uDayFactor);
      vec3 turquoiseMid = mix(vec3(0.018, 0.11, 0.23), vec3(0.04, 0.56, 0.72), uDayFactor);
      vec3 deepOcean = mix(vec3(0.006, 0.035, 0.11), vec3(0.015, 0.20, 0.42), uDayFactor);

      float tMid = smoothstep(0.08, 1.05, depth);
      float tDeep = smoothstep(0.95, 2.35, depth);
      vec3 waterCol = mix(aquaShallow, turquoiseMid, tMid);
      waterCol = mix(waterCol, deepOcean, tDeep);

      vec2 p = vOceanWorld.xz;
      float t = uOceanTime;
      float dx = 0.020 * cos(p.x * 0.15 + p.y * 0.08 + t * 0.9) - 0.011 * cos(p.y * 0.21 - p.x * 0.12 + t * 0.72);
      float dz = 0.010 * cos(p.x * 0.15 + p.y * 0.08 + t * 0.9) + 0.017 * cos(p.y * 0.21 - p.x * 0.12 + t * 0.72);
      float microA = sin(p.x * 1.7 + p.y * 0.85 + t * 2.2) * cos(p.y * 1.65 - p.x * 0.65 - t * 1.8) * 0.02;
      vec3 nrm = normalize(vec3(-(dx + microA), 1.0, -(dz - microA)));

      float c1 = sin(p.x * 1.55 + p.y * 1.3 + t * 1.9);
      float c2 = cos(p.x * 1.35 - p.y * 1.75 - t * 1.6);
      float caustics = pow(max(0.0, 1.0 - abs(c1 + c2) * 0.65), 3.0);
      float shallowMask = (1.0 - smoothstep(0.12, 1.15, depth)) * smoothstep(0.02, 0.16, depth);
      waterCol += vec3(0.32, 0.55, 0.52) * caustics * shallowMask * 0.55 * uDayFactor;

      vec3 viewDir = normalize(cameraPosition - vOceanWorld);
      vec3 sunDir = normalize(uSunDir);
      float fresnel = pow(1.0 - max(dot(nrm, viewDir), 0.0), 3.0);
      float sunGlint = pow(max(dot(reflect(-sunDir, nrm), viewDir), 0.0), 80.0);
      vec3 skyRefl = mix(vec3(0.08, 0.16, 0.30), vec3(0.24, 0.54, 0.64), uDayFactor);
      vec3 glintCol = mix(vec3(0.68, 0.80, 1.0), vec3(1.0, 0.97, 0.84), uDayFactor);
      waterCol += skyRefl * fresnel * 0.85;
      waterCol += glintCol * sunGlint * (0.45 + 0.65 * uDayFactor);

      float foamNoise = sin(p.x * 0.9 + p.y * 0.75 + t * 1.4) * 0.055 + cos(p.x * 2.2 - p.y * 1.8 - t * 2.0) * 0.03;
      float edgeFoam = (1.0 - smoothstep(0.015, 0.22 + foamNoise, depth)) * step(-0.16, uWaterLevel - terrainH);
      float surfWave = sin(depth * 13.0 - t * 2.3 + foamNoise * 12.0);
      float breakFoam = smoothstep(0.72, 0.96, surfWave) * (1.0 - smoothstep(0.18, 0.85, depth)) * smoothstep(0.06, 0.16, depth);
      float totalFoam = clamp(edgeFoam * 0.85 + breakFoam * 0.45, 0.0, 1.0);

      vec3 foamCol = mix(vec3(0.45, 0.58, 0.72), vec3(0.95, 0.995, 1.0), uDayFactor);
      waterCol = mix(waterCol, foamCol, totalFoam);
      diffuseColor.rgb *= waterCol;
      diffuseColor.a = mix(0.46, 0.96, smoothstep(0.0, 0.72, depth));
      diffuseColor.a = max(diffuseColor.a, totalFoam * 0.88);
      `
    );

    waterMat.userData.shader = shader;
  };
  waterMat.customProgramCacheKey = () => 'tropical-archipelago-ocean-v4-6islands';

  const oceanMesh = new THREE.Mesh(oceanGeo, waterMat);
  oceanMesh.position.y = WATER_LEVEL;
  oceanMesh.receiveShadow = true;
  scene.add(oceanMesh);

  // 5. Shoreline Rocks across ALL 6 Islands (Instanced)
  const rockGeo = new THREE.IcosahedronGeometry(1, 1);
  const rPos = rockGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const vx = rPos.getX(i), vy = rPos.getY(i), vz = rPos.getZ(i);
    const k = 1.0 + 0.18 * Math.sin(vx * 5.2 + vz * 3.7) * Math.cos(vy * 4.1);
    rPos.setXYZ(i, vx * k, vy * k * 0.68, vz * k);
  }
  rockGeo.computeVertexNormals();

  const islandRings = [
    [-4, 0, 26.2, 21.8, 56],
    [33.5, 0, 10.6, 12.2, 24],
    [-49, -35, 24.0, 20.0, 44],
    [-45, 35, 24.0, 20.0, 42],
    [43, -41, 23.0, 19.5, 48],
    [41, 35, 24.0, 20.0, 42],
    [-102, 2, 27.0, 23.5, 48],
    [-2, -90, 28.5, 23.0, 48],
    [-2, 92, 35.8, 28.8, 56],
    [108, -2, 25.0, 22.5, 44],
  ];
  const shoreRockPositions = [];
  for (const [cx, cz, rx, rz, count] of islandRings) {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const jitter = 0.88 + ((i * 37) % 100) / 100 * 0.24;
      const x = cx + Math.cos(angle) * rx * jitter;
      const z = cz + Math.sin(angle) * rz * jitter;
      const h = getTerrainHeight(x, z);
      if (h > -0.75 && h < 0.65) {
        shoreRockPositions.push({ x, y: h - 0.08, z, s: 0.35 + ((i * 53) % 100) / 100 * 0.78, rot: angle });
      }
    }
  }
  const rockMat = new THREE.MeshStandardMaterial({ color: '#8a725c', roughness: 0.94 });
  const shoreRocks = new THREE.InstancedMesh(rockGeo, rockMat, shoreRockPositions.length);
  const dummy = new THREE.Object3D();
  shoreRockPositions.forEach((r, idx) => {
    dummy.position.set(r.x, r.y, r.z);
    dummy.rotation.set(0, r.rot, 0);
    dummy.scale.set(r.s * 1.15, r.s * 0.72, r.s);
    dummy.updateMatrix();
    shoreRocks.setMatrixAt(idx, dummy.matrix);
  });
  shoreRocks.castShadow = true;
  shoreRocks.receiveShadow = true;
  worldGroup.add(shoreRocks);

  // 6. Animated Maritime Cruising Fleet with Obstacle-Free Smart Sea Routes!
  const cruisingBoats = [];
  const fleetSpecs = buildCruisingFleetSpecs(WATER_LEVEL + 0.05);
  const boatPosTmp = new THREE.Vector3();
  const boatTanTmp = new THREE.Vector3();

  loadParkAsset('environment/cruising-boat.glb').then((template) => {
    for (const sp of fleetSpecs) {
      const boat = template.clone(true);
      boat.scale.setScalar(sp.scale);
      boat.userData.boatId = sp.id;
      boat.traverse((n) => { n.userData.boatId = sp.id; });
      worldGroup.add(boat);
      cruisingBoats.push({
        id: sp.id,
        name: sp.name,
        regionHint: sp.regionHint,
        mesh: boat,
        curve: sp.curve,
        speed: sp.speed,
        t: sp.phase,
        heading: 0,
        bobPhase: Math.random() * Math.PI * 2,
      });
    }
  }).catch((err) => console.warn('Cruising boat GLB load warning:', err));

  return {
    worldGroup,
    terrainMesh,
    terrainMat,
    regionUnlockWeights,
    skyMat,
    waterMat,
    getCruisingBoats: () => cruisingBoats,
    update(time, dt) {
      if (waterMat.userData.shader) {
        waterMat.userData.shader.uniforms.uOceanTime.value = time;
      }
      for (const c of clouds) {
        c.angle += c.speed * dt;
        c.group.position.x = Math.cos(c.angle) * c.radius;
        c.group.position.z = Math.sin(c.angle) * c.radius;
      }
      for (const b of cruisingBoats) {
        b.t = (b.t + dt * b.speed) % 1;
        b.curve.getPointAt(b.t, boatPosTmp);
        b.curve.getTangentAt(b.t, boatTanTmp);
        const desiredHeading = Math.atan2(boatTanTmp.x, boatTanTmp.z);
        const diff = Math.atan2(Math.sin(desiredHeading - b.heading), Math.cos(desiredHeading - b.heading));
        b.heading += diff * Math.min(1, dt * 4.5);

        b.mesh.position.set(
          boatPosTmp.x,
          WATER_LEVEL + 0.05 + Math.sin(time * 2.0 + b.bobPhase) * 0.05,
          boatPosTmp.z,
        );
        b.mesh.rotation.y = b.heading;
        b.mesh.rotation.z = Math.sin(time * 1.7 + b.bobPhase) * 0.05;
        b.mesh.rotation.x = Math.cos(time * 1.4 + b.bobPhase) * 0.03;
      }
    },
  };
}
