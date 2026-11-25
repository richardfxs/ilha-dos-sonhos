import * as THREE from 'three';
import { getTerrainHeight, sampleTerrain } from './island.js';
import { getBridgeDeckHeight } from './bridges.js';

const PARK_PATHS = [
  // Existing Main Island & Eastern Islet (100% preserved + Southern Pier approach!)
  { id: 'boulevard-ns', width: 2.35, style: 'stone', points: [[0, 17.6], [0, 14.5], [0, 9.0], [0, 4.0], [0, -1.5], [0, -6.5], [0, -10.5], [0, -14.5]] },
  { id: 'avenue-we', width: 2.15, style: 'stone', points: [[-20.0, 2.0], [-14.0, 1.5], [-7.5, 1.0], [0, 1.0], [8.0, 0.8], [15.5, 0.3], [19.2, 0.0]] },
  { id: 'islet-entry', width: 1.95, style: 'stone', points: [[19.2, 0.0], [22.5, 0.0], [25.8, 0.0], [31.0, 0.0], [35.5, 0.5]] },
  { id: 'islet-loop', width: 1.6, style: 'sand', points: [[31.0, 0.0], [31.5, -5.5], [36.5, -5.0], [37.5, 1.0], [35.5, 6.0], [30.5, 5.5], [31.0, 0.0]] },
  { id: 'harbor-walk', width: 1.9, style: 'stone', points: [[0, 9.0], [5.2, 9.8], [9.5, 11.4], [11.6, 12.8]] },
  { id: 'volcano-ring', width: 1.75, style: 'stone', points: [[-10.5, -14.5], [-5.5, -15.0], [0, -14.5], [5.8, -14.8], [10.0, -13.5]] },
  { id: 'beach-walk', width: 1.65, style: 'sand', points: [[-14.0, 1.5], [-14.5, 7.5], [-10.0, 10.5], [-4.5, 10.0], [0, 9.0]] },
  { id: 'north-bypass', width: 1.55, style: 'sand', points: [[-14.0, 1.5], [-12.5, -5.0], [-7.0, -6.8], [0, -6.5], [8.0, -6.2], [12.5, -2.5], [15.5, 0.3]] },

  // NEW 1: ILHA DA AVENTURA (NW) + Suspension Bridge link
  { id: 'link-adventure', width: 1.85, style: 'sand', points: [[-12.5, -5.0], [-19.5, -10.5], [-26.5, -16.5], [-34.5, -23.5], [-42.5, -29.5], [-48.5, -33.5]] },
  { id: 'adventure-loop', width: 1.6, style: 'sand', points: [[-48.5, -33.5], [-58.0, -31.0], [-61.0, -37.5], [-53.0, -40.5], [-44.0, -38.5], [-48.5, -33.5]] },

  // NEW 2: BAÍA AQUÁTICA (SW) + Boardwalk Bridge link
  { id: 'link-aquatic', width: 1.9, style: 'stone', points: [[-14.5, 7.5], [-21.0, 13.0], [-28.5, 20.5], [-36.5, 27.5], [-43.5, 33.0]] },
  { id: 'aquatic-loop', width: 1.65, style: 'sand', points: [[-43.5, 33.0], [-52.0, 29.0], [-56.0, 35.0], [-48.0, 41.5], [-37.0, 39.5], [-43.5, 33.0]] },

  // NEW 3: ILHA VULCÂNICA (NE) + Canyon Bridge link
  { id: 'link-volcanic', width: 1.85, style: 'stone', points: [[10.0, -13.5], [16.5, -18.5], [23.5, -24.5], [31.0, -31.0], [38.5, -36.5]] },
  { id: 'volcanic-loop', width: 1.6, style: 'stone', points: [[38.5, -36.5], [46.5, -32.5], [53.5, -37.0], [45.0, -41.5], [34.0, -42.0], [38.5, -36.5]] },

  // NEW 4: PORTO DAS MARAVILHAS (SE) + Harbor Bridge from Ilhota Jardim
  { id: 'link-harbor', width: 2.0, style: 'stone', points: [[35.5, 6.0], [37.0, 12.0], [38.5, 18.5], [40.0, 26.5], [41.5, 34.0]] },
  { id: 'harbor-loop', width: 1.85, style: 'stone', points: [[41.5, 34.0], [50.5, 30.5], [53.0, 38.0], [45.0, 43.0], [34.5, 39.0], [41.5, 34.0]] },

  // 7. ILHA DAS ÁGUAS CRISTALINAS (West Grand Resort)
  { id: 'crystal-main', width: 2.0, style: 'sand', points: [[-102.0, 3.0], [-102.0, -3.5], [-95.5, -5.0], [-93.5, 4.5], [-98.5, 10.5], [-108.5, 10.0], [-110.5, 0.5], [-102.0, 3.0]] },
  { id: 'crystal-beach', width: 1.75, style: 'sand', points: [[-98.5, 10.5], [-103.5, 14.5], [-112.0, 11.5]] },

  // 8. ILHA DA FLORESTA ENCANTADA (North Grand Sanctuary)
  { id: 'enchanted-main', width: 1.95, style: 'sand', points: [[-2.0, -83.0], [-2.0, -90.5], [-10.5, -90.0], [-11.5, -83.5], [-2.0, -83.0], [7.5, -84.0], [8.5, -91.0], [-2.0, -90.5]] },

  // 9. ILHA DAS LUZES (AMPLIADA — Grande Ilha Festiva + Píer Norte!)
  { id: 'lights-pier-walk', width: 2.3, style: 'stone', points: [[-2.0, 68.5], [-2.0, 76.0], [-2.0, 84.0], [-2.0, 92.0], [-2.0, 102.0]] },
  { id: 'lights-promenade', width: 2.2, style: 'stone', points: [[-2.0, 92.0], [-15.5, 92.0], [-21.0, 84.5], [-13.0, 77.5], [-2.0, 76.0], [10.0, 77.5], [18.5, 85.0], [13.5, 92.5], [-2.0, 92.0]] },
  { id: 'lights-south-loop', width: 1.95, style: 'sand', points: [[-15.5, 92.0], [-16.5, 103.5], [-2.0, 106.5], [13.5, 103.5], [13.5, 92.5]] },

  // 10. ILHA DO HORIZONTE (Isolated Ocean Paradise — reached by Grand Tourist Ship!)
  { id: 'horizon-harbor-walk', width: 2.1, style: 'stone', points: [[92.5, -2.0], [99.0, -2.0], [105.5, -1.5], [113.0, -2.0], [115.0, -7.5]] },
  { id: 'horizon-loop', width: 1.85, style: 'sand', points: [[105.5, -1.5], [103.5, -6.5], [112.5, -8.5], [115.5, 4.5], [103.5, 6.5], [99.0, -2.0]] },
];

const PARK_PLAZAS = [
  { x: 0, z: 1.0, radius: 4.6, style: 'plaza' },
  { x: 0, z: 11.2, radius: 3.15, style: 'plaza' },
  { x: 31.0, z: 0.0, radius: 3.05, style: 'plaza' },
  { x: -48.5, z: -33.5, radius: 3.4, style: 'plaza' }, // Ilha da Aventura Hub
  { x: -43.5, z: 33.0, radius: 3.6, style: 'plaza' },  // Baía Aquática Hub
  { x: 38.5, z: -36.5, radius: 3.4, style: 'plaza' },  // Ilha Vulcânica Hub
  { x: 41.5, z: 34.0, radius: 4.1, style: 'plaza' },   // Porto das Maravilhas Commercial Plaza
  { x: -102.0, z: 3.0, radius: 4.5, style: 'plaza' },  // Ilha das Águas Cristalinas Plaza
  { x: -2.0, z: -86.5, radius: 4.4, style: 'plaza' },  // Ilha da Floresta Encantada Clearing
  { x: -2.0, z: 92.0, radius: 7.2, style: 'plaza' },   // Ilha das Luzes Grand Illuminated Central Plaza
  { x: -2.0, z: 76.0, radius: 3.8, style: 'plaza' },   // Ilha das Luzes Pier Welcome Plaza
  { x: 105.5, z: -1.5, radius: 4.5, style: 'plaza' },  // Ilha do Horizonte Central Plaza
];

function makePaverTextures(baseHex, groutHex, highlightHex, anisotropy) {
  const size = 256;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const ctx = colCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  ctx.fillStyle = groutHex;
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#383838';
  bCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const rh = size / rows;
  const base = new THREE.Color(baseHex);
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * 32;
    for (let x = -64; x < size + 64; x += 64) {
      const shade = 0.86 + (((r * 19 + x * 13) & 31) / 31) * 0.24;
      const c = base.clone().multiplyScalar(shade);
      ctx.fillStyle = `#${c.getHexString()}`;
      ctx.fillRect(x + off + 3, r * rh + 3, 58, rh - 6);
      ctx.strokeStyle = highlightHex;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + off + 4, r * rh + 4, 56, rh - 8);

      bCtx.fillStyle = '#d4d4d4';
      bCtx.fillRect(x + off + 3, r * rh + 3, 58, rh - 6);
    }
  }
  // Subtle natural speckles & weathering
  for (let i = 0; i < 420; i++) {
    const px = ((i * 73) % size);
    const py = ((i * 131) % size);
    ctx.fillStyle = i % 2 ? 'rgba(255,248,228,0.14)' : 'rgba(84,65,45,0.14)';
    ctx.fillRect(px, py, 2, 2);
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = anisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = anisotropy;

  return { map, bumpMap };
}

/**
 * Generates a rich decorative tropical sunburst/compass mosaic texture for park plazas!
 */
function makePlazaMosaicTexture(anisotropy) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#e7d3aa';
  ctx.fillRect(0, 0, size, size);

  // Concentric stone rings
  const rings = [
    { r: 248, col: '#c7a476' },
    { r: 234, col: '#eddab4' },
    { r: 204, col: '#e46d55' },
    { r: 192, col: '#f4e5c3' },
    { r: 146, col: '#3ec7c1' },
    { r: 132, col: '#f2e2bf' },
    { r: 86, col: '#f2bd4e' },
    { r: 72, col: '#f6ebd0' },
  ];
  for (const ring of rings) {
    ctx.beginPath();
    ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
    ctx.fillStyle = ring.col;
    ctx.fill();
    ctx.strokeStyle = 'rgba(110,85,58,0.45)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // Radial paving grout lines + 12-point compass rays
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 72, cy + Math.sin(a) * 72);
    ctx.lineTo(cx + Math.cos(a) * 248, cy + Math.sin(a) * 248);
    ctx.strokeStyle = 'rgba(122,96,68,0.42)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  // 8-point decorative coral & gold compass star
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a - 0.14) * 58, cy + Math.sin(a - 0.14) * 58);
    ctx.lineTo(cx + Math.cos(a) * 130, cy + Math.sin(a) * 130);
    ctx.lineTo(cx + Math.cos(a + 0.14) * 58, cy + Math.sin(a + 0.14) * 58);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#e66c55' : '#f2be4c';
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createPathSystem(scene, renderer) {
  const pathGroup = new THREE.Group();
  pathGroup.name = 'ParkPaths';
  scene.add(pathGroup);

  const aniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const stoneTex = makePaverTextures('#e5d1aa', '#8f7556', 'rgba(255,248,230,0.34)', aniso);
  const sandTex = makePaverTextures('#efd9a7', '#b39468', 'rgba(255,246,220,0.24)', aniso);
  const mosaicTex = makePlazaMosaicTexture(aniso);

  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex.map,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.08,
    roughness: 0.84,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const sandMat = new THREE.MeshStandardMaterial({
    map: sandTex.map,
    bumpMap: sandTex.bumpMap,
    bumpScale: 0.06,
    roughness: 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const plazaMat = new THREE.MeshStandardMaterial({
    map: mosaicTex,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.05,
    roughness: 0.78,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const curbMat = new THREE.MeshStandardMaterial({ color: '#c4a67c', roughness: 0.88 });

  function buildRibbon(points, width, style) {
    const curve = new THREE.CatmullRomCurve3(
      points.map(([x, z]) => new THREE.Vector3(x, getTerrainHeight(x, z), z))
    );
    const steps = Math.max(52, points.length * 16);
    const half = width * 0.5;
    const positions = [];
    const uvs = [];
    const indices = [];
    const leftEdge = [];
    const rightEdge = [];

    let dist = 0;
    let prev = null;
    const sample = new THREE.Vector3();
    const tang = new THREE.Vector3();
    const side = new THREE.Vector3();

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      curve.getPointAt(t, sample);
      curve.getTangentAt(t, tang).normalize();
      side.set(tang.z, 0, -tang.x).normalize();

      const overBridge = getTerrainHeight(sample.x, sample.z) < 0.56;
      if (prev) dist += sample.distanceTo(prev);
      prev = sample.clone();

      const lx = sample.x - side.x * half;
      const lz = sample.z - side.z * half;
      const rx = sample.x + side.x * half;
      const rz = sample.z + side.z * half;

      const ly = overBridge ? 0.92 : getTerrainHeight(lx, lz) + 0.055;
      const ry = overBridge ? 0.92 : getTerrainHeight(rx, rz) + 0.055;

      positions.push(lx, ly, lz, rx, ry, rz);
      uvs.push(0, dist * 0.45, 1, dist * 0.45);
      if (!overBridge) {
        leftEdge.push(new THREE.Vector3(lx, ly + 0.025, lz));
        rightEdge.push(new THREE.Vector3(rx, ry + 0.025, rz));
      }
      if (i < steps && !overBridge) {
        const a = i * 2;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, style === 'stone' ? stoneMat : sandMat);
    mesh.receiveShadow = true;
    pathGroup.add(mesh);

    if (style === 'stone' && leftEdge.length > 4) {
      for (const edge of [leftEdge, rightEdge]) {
        let chunk = [edge[0]];
        const chunks = [];
        for (let i = 1; i < edge.length; i++) {
          if (edge[i].distanceTo(edge[i - 1]) > 2.5) {
            if (chunk.length > 2) chunks.push(chunk);
            chunk = [edge[i]];
          } else {
            chunk.push(edge[i]);
          }
        }
        if (chunk.length > 2) chunks.push(chunk);

        for (const c of chunks) {
          const curbGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c), Math.max(12, Math.floor(c.length * 0.6)), 0.068, 6, false);
          const curb = new THREE.Mesh(curbGeo, curbMat);
          curb.receiveShadow = true;
          pathGroup.add(curb);
        }
      }
    }
  }

  function addPlaza(x, z, radius, style = 'plaza') {
    const y = getTerrainHeight(x, z) + 0.07;
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius + 0.16, 0.09, 32),
      style === 'plaza' ? [curbMat, plazaMat, curbMat] : stoneMat
    );
    disc.position.set(x, y, z);
    disc.receiveShadow = true;
    pathGroup.add(disc);

    if (style === 'plaza') {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.04, 0.1, 6, 36), curbMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(x, y + 0.055, z);
      ring.receiveShadow = true;
      pathGroup.add(ring);
    }
  }

  for (const route of PARK_PATHS) {
    buildRibbon(route.points, route.width, route.style);
  }
  for (const plaza of PARK_PLAZAS) {
    addPlaza(plaza.x, plaza.z, plaza.radius, plaza.style);
  }

  const nodes = [];
  const nodeRegions = [];
  const nodeIsBridge = [];
  const links = [];
  function getOrAddNode(x, z) {
    let idx = nodes.findIndex((p) => Math.hypot(p.x - x, p.z - z) < 0.35);
    if (idx < 0) {
      const info = sampleTerrain(x, z);
      const bridgeY = getBridgeDeckHeight(x, z);
      const isBridge = bridgeY !== null || info.height < 0.65;
      const y = bridgeY !== null ? bridgeY : (isBridge ? 1.15 : info.height);
      idx = nodes.length;
      nodes.push(new THREE.Vector3(x, y, z));
      nodeRegions.push(info.regionId);
      nodeIsBridge.push(isBridge);
      links.push([]);
    }
    return idx;
  }

  for (const route of PARK_PATHS) {
    const ids = route.points.map(([x, z]) => getOrAddNode(x, z));
    for (let i = 0; i < ids.length - 1; i++) {
      const a = ids[i];
      const b = ids[i + 1];
      const d = nodes[a].distanceTo(nodes[b]);
      if (!links[a].some((e) => e.to === b)) {
        links[a].push({ to: b, dist: d });
        links[b].push({ to: a, dist: d });
      }
    }
  }

  function isNearPath(x, z, extraClearance = 0) {
    for (const p of PARK_PLAZAS) {
      if (Math.hypot(x - p.x, z - p.z) < p.radius + extraClearance) return true;
    }
    for (const route of PARK_PATHS) {
      const halfW = route.width * 0.5 + extraClearance;
      for (let i = 0; i < route.points.length - 1; i++) {
        const a = route.points[i];
        const b = route.points[i + 1];
        const dx = b[0] - a[0];
        const dz = b[1] - a[1];
        const lenSq = dx * dx + dz * dz || 1;
        const t = THREE.MathUtils.clamp(((x - a[0]) * dx + (z - a[1]) * dz) / lenSq, 0, 1);
        if (Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t)) < halfW) return true;
      }
    }
    return false;
  }

  return {
    pathGroup,
    nodes,
    nodeRegions,
    nodeIsBridge,
    links,
    isNearPath,
  };
}
