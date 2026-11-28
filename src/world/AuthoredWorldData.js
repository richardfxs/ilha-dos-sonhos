/**
 * Mundo Autorado Completo de Ilha dos Sonhos (2,4 km × 2,4 km — 6 Regiões).
 *
 * Constrói cidades muradas, vilarejos, fazendas, mosteiros, igrejas, fortalezas,
 * masmorras modulares completas (criptas, catacumbas, minas, labirintos, templos),
 * cemitérios góticos, acampamentos, ruínas e descobertas ao longo de todas as rotas,
 * acompanhados de escultura de terreno e pintura PBR de materiais.
 *
 * - 100% separado do save de personagem ('ilha_dos_sonhos_save').
 * - Transmitido sob demanda em células de 80×80m pelo WorldEditor.
 * - Todo objeto, relevo e pintura aqui pode ser editado livremente no Editor de Mundo (F9).
 * - Preserva integralmente a Vila de Eldoria aprovada, NPCs, combate, progresso e mapas.
 */

import { getBaseTerrainHeight } from './TerrainHeight.js';
import { TERRAIN_EDIT_STEP } from './TerrainEditLayer.js';
import { editorAssetRegistry } from '../editor/EditorAssetCatalog.js';
import { createEmptyWorldData, normalizePlacementRecord } from '../editor/WorldDataSchema.js';
import { buildEldoriaAndForestRegions } from './regions/AuthoredEldoriaAndForest.js';
import { buildSwampAndMountainsRegions } from './regions/AuthoredSwampAndMountains.js';
import { buildWastesAndSanctuaryRegions } from './regions/AuthoredWastesAndSanctuary.js';

export const BASE_WORLD_VERSION = 3;

export function buildBaseAuthoredWorldData() {
  const data = createEmptyWorldData();
  data.metadata.worldName = 'Ilha dos Sonhos';
  data.metadata.author = 'Construção Mundial Completa (6 Regiões — Cidades, Fortalezas & Masmorras)';
  data.metadata.notes = 'Mundo aberto artesanal com cidades, vilas, mosteiros, castelos, masmorras modulares, relevo esculpido e descobertas em todas as estradas.';
  data.metadata.baseWorldVersion = BASE_WORLD_VERSION;

  const placements = [];
  const heightCellMap = new Map();   // "gx,gz" -> deltaY
  const materialCellMap = new Map(); // "gx,gz" -> [gx, gz, alpha, w0..w7]
  let seq = 0;

  const sampleLocalDelta = (x, z) => {
    if (heightCellMap.size === 0) return 0;
    const fx = x / TERRAIN_EDIT_STEP;
    const fz = z / TERRAIN_EDIT_STEP;
    const gx0 = Math.floor(fx);
    const gz0 = Math.floor(fz);
    const tx = fx - gx0;
    const tz = fz - gz0;
    const d00 = heightCellMap.get(`${gx0},${gz0}`) || 0;
    const d10 = heightCellMap.get(`${gx0 + 1},${gz0}`) || 0;
    const d01 = heightCellMap.get(`${gx0},${gz0 + 1}`) || 0;
    const d11 = heightCellMap.get(`${gx0 + 1},${gz0 + 1}`) || 0;
    if (d00 === 0 && d10 === 0 && d01 === 0 && d11 === 0) return 0;
    const dx0 = d00 + (d10 - d00) * tx;
    const dx1 = d01 + (d11 - d01) * tx;
    return dx0 + (dx1 - dx0) * tz;
  };

  const getAuthoredTerrainY = (x, z) => getBaseTerrainHeight(x, z) + sampleLocalDelta(x, z);

  /**
   * Esculpe elevação suave (colina, promontório, escarpa ou cratera negativa).
   */
  const sculptMound = (cx, cz, radius, deltaY) => {
    const gxMin = Math.floor((cx - radius) / TERRAIN_EDIT_STEP);
    const gxMax = Math.ceil((cx + radius) / TERRAIN_EDIT_STEP);
    const gzMin = Math.floor((cz - radius) / TERRAIN_EDIT_STEP);
    const gzMax = Math.ceil((cz + radius) / TERRAIN_EDIT_STEP);
    for (let gz = gzMin; gz <= gzMax; gz++) {
      for (let gx = gxMin; gx <= gxMax; gx++) {
        const wx = gx * TERRAIN_EDIT_STEP;
        const wz = gz * TERRAIN_EDIT_STEP;
        const d = Math.hypot(wx - cx, wz - cz);
        if (d >= radius) continue;
        const t = 1 - d / radius;
        const w = t * t * (3 - 2 * t);
        const key = `${gx},${gz}`;
        const next = Math.max(-14, Math.min(18, (heightCellMap.get(key) || 0) + w * deltaY));
        if (Math.abs(next) >= 0.02) heightCellMap.set(key, next);
      }
    }
  };

  /**
   * Esculpe platô arquitetônico plano no centro com transição suave nas bordas.
   */
  const sculptPlateau = (cx, cz, innerR, outerR, deltaY) => {
    const gxMin = Math.floor((cx - outerR) / TERRAIN_EDIT_STEP);
    const gxMax = Math.ceil((cx + outerR) / TERRAIN_EDIT_STEP);
    const gzMin = Math.floor((cz - outerR) / TERRAIN_EDIT_STEP);
    const gzMax = Math.ceil((cz + outerR) / TERRAIN_EDIT_STEP);
    for (let gz = gzMin; gz <= gzMax; gz++) {
      for (let gx = gxMin; gx <= gxMax; gx++) {
        const wx = gx * TERRAIN_EDIT_STEP;
        const wz = gz * TERRAIN_EDIT_STEP;
        const d = Math.hypot(wx - cx, wz - cz);
        if (d >= outerR) continue;
        let w = 1.0;
        if (d > innerR) {
          const t = 1 - (d - innerR) / Math.max(1, outerR - innerR);
          w = t * t * (3 - 2 * t);
        }
        const key = `${gx},${gz}`;
        const next = Math.max(-14, Math.min(18, (heightCellMap.get(key) || 0) + w * deltaY));
        if (Math.abs(next) >= 0.02) heightCellMap.set(key, next);
      }
    }
  };

  /**
   * Pinta um disco suave de material PBR na camada de terreno (0:Grama, 1:Terra, 2:Pedra,
   * 3:Paralelepípedo, 4:Lama, 5:Musgo, 6:Cinzas, 7:Neve).
   */
  const paintDisc = (cx, cz, radius, channel, maxAlpha = 0.82) => {
    const gxMin = Math.floor((cx - radius) / TERRAIN_EDIT_STEP);
    const gxMax = Math.ceil((cx + radius) / TERRAIN_EDIT_STEP);
    const gzMin = Math.floor((cz - radius) / TERRAIN_EDIT_STEP);
    const gzMax = Math.ceil((cz + radius) / TERRAIN_EDIT_STEP);
    for (let gz = gzMin; gz <= gzMax; gz++) {
      for (let gx = gxMin; gx <= gxMax; gx++) {
        const wx = gx * TERRAIN_EDIT_STEP;
        const wz = gz * TERRAIN_EDIT_STEP;
        const d = Math.hypot(wx - cx, wz - cz);
        if (d >= radius) continue;
        const t = 1 - d / radius;
        const a = t * t * (3 - 2 * t) * maxAlpha;
        if (a < 0.08) continue;
        const key = `${gx},${gz}`;
        const prev = materialCellMap.get(key);
        if (!prev || a > prev[2]) {
          const row = [gx, gz, Number(a.toFixed(2)), 0, 0, 0, 0, 0, 0, 0, 0];
          row[3 + channel] = 1;
          materialCellMap.set(key, row);
        }
      }
    }
  };

  /**
   * Pinta um corredor/praça retangular de material PBR (ruas de cidade, pátios de castelo).
   */
  const paintRect = (cx, cz, halfW, halfD, channel, maxAlpha = 0.78) => {
    const pad = 4;
    const gxMin = Math.floor((cx - halfW - pad) / TERRAIN_EDIT_STEP);
    const gxMax = Math.ceil((cx + halfW + pad) / TERRAIN_EDIT_STEP);
    const gzMin = Math.floor((cz - halfD - pad) / TERRAIN_EDIT_STEP);
    const gzMax = Math.ceil((cz + halfD + pad) / TERRAIN_EDIT_STEP);
    for (let gz = gzMin; gz <= gzMax; gz++) {
      for (let gx = gxMin; gx <= gxMax; gx++) {
        const wx = gx * TERRAIN_EDIT_STEP;
        const wz = gz * TERRAIN_EDIT_STEP;
        const dx = Math.max(0, Math.abs(wx - cx) - halfW);
        const dz = Math.max(0, Math.abs(wz - cz) - halfD);
        const d = Math.hypot(dx, dz);
        if (d >= pad) continue;
        const t = 1 - d / pad;
        const a = t * t * (3 - 2 * t) * maxAlpha;
        if (a < 0.08) continue;
        const key = `${gx},${gz}`;
        const prev = materialCellMap.get(key);
        if (!prev || a > prev[2]) {
          const row = [gx, gz, Number(a.toFixed(2)), 0, 0, 0, 0, 0, 0, 0, 0];
          row[3 + channel] = 1;
          materialCellMap.set(key, row);
        }
      }
    }
  };

  /**
   * Registra um objeto 3D real do catálogo do editor com ID determinístico, altura
   * ajustada ao relevo (incluindo esculturas de terreno), colisão coerente e metadados.
   */
  const add = (region, site, assetId, x, z, opts = {}) => {
    const entry = editorAssetRegistry.getById(assetId);
    if (!entry) return;
    seq++;
    const sinkY = opts.sinkY ?? 0.08;
    const y = opts.y !== undefined ? opts.y : getAuthoredTerrainY(x, z) - sinkY;
    const s = opts.scale ?? 1.0;
    const scaleArr = Array.isArray(s) ? s : [s, s, s];
    const colDef = entry.defaultCollision || { enabled: true, shape: 'box' };
    const colEnabled = opts.collision !== undefined ? Boolean(opts.collision) : colDef.enabled;
    const colShape = !colEnabled ? 'none' : opts.collisionShape || colDef.shape || 'box';

    const rec = normalizePlacementRecord({
      id: `world_${region}_${site}_${seq}`,
      assetId: entry.id,
      name: opts.name || entry.name,
      category: entry.category,
      source: 'authored',
      position: [Number(x.toFixed(2)), Number(y.toFixed(2)), Number(z.toFixed(2))],
      rotation: [
        Number((opts.rotX || 0).toFixed(3)),
        Number((opts.rotY || 0).toFixed(3)),
        Number((opts.rotZ || 0).toFixed(3))
      ],
      scale: scaleArr.map((v) => Number(v.toFixed(3))),
      visible: true,
      materialOverrides: {
        tintMode: opts.tintMode || null,
        tintHex: opts.tintHex || null,
        roughness: null,
        metalness: null
      },
      collision: {
        enabled: colEnabled,
        shape: colShape,
        radius: opts.collisionRadius || colDef.radius || 1.6,
        halfW: opts.halfW || 1.5,
        halfD: opts.halfD || 1.5
      },
      metadata: {
        region,
        tags: [site, ...(entry.tags || [])],
        notes: opts.notes || '',
        license: entry.license || '',
        attribution: entry.attribution || ''
      }
    });
    if (rec) placements.push(rec);
  };

  /**
   * Constrói um complexo modular completo de masmorra exterior (cripta, catacumba,
   * mina fortificada ou santuário labiríntico) com pátio de entrada, corredores murados,
   * salas laterais, pilares, pisos de pedra/grade, armadilhas, sarcófagos e câmara do tesouro.
   */
  const buildDungeonComplex = (region, site, cx, cz, cfg = {}) => {
    const tint = cfg.tintHex || '#7d7a82';
    const theme = cfg.theme || 'crypt'; // 'crypt' | 'mine' | 'sanctuary' | 'swamp' | 'forest'
    const scale = cfg.scale || 1.45;
    const step = 4.0 * scale; // passo modular coerente (~5.8m)
    const floorAsset = theme === 'mine'
      ? 'dungeon:floor_dirt_large_rocky'
      : theme === 'swamp'
        ? 'dungeon:floor_tile_large_rocks'
        : 'dungeon:floor_tile_large';
    const wallAsset = theme === 'mine'
      ? 'dungeon:wall_scaffold'
      : theme === 'forest' || theme === 'swamp'
        ? 'dungeon:wall_cracked'
        : 'dungeon:wall';
    const doorAsset = theme === 'mine' ? 'dungeon:wall_doorway_scaffold' : 'dungeon:wall_doorway';

    // Piso do complexo (salão central + alas laterais + entrada)
    for (const [gx, gz] of [
      [0, 2], [0, 1], [0, 0], [0, -1], [0, -2],
      [-1, 0], [1, 0], [-2, 0], [2, 0],
      [-1, -1], [1, -1], [-1, -2], [1, -2]
    ]) {
      const useGrate = (gx === 0 && gz === 0) || (gx === -2 && gz === 0);
      add(region, site, useGrate ? 'dungeon:floor_tile_big_grate' : floorAsset, cx + gx * step, cz + gz * step, {
        scale: scale * 1.04,
        collision: false,
        sinkY: 0.04,
        tintHex: tint
      });
    }

    // Escadaria monumental e portal principal ao sul (+Z)
    add(region, site, 'dungeon:stairs_walled', cx, cz + step * 2.55, { rotY: 0, scale: scale * 1.05, collision: false, tintHex: tint });
    add(region, site, doorAsset, cx, cz + step * 1.75, {
      rotY: 0,
      scale: scale * 1.15,
      tintHex: tint,
      name: cfg.entranceName || 'Entrada da Masmorra'
    });

    // Corredor de entrada ladeado por muros arqueados e tochas
    add(region, site, 'dungeon:wall_arched', cx - step * 0.72, cz + step * 1.1, { rotY: Math.PI / 2, scale, tintHex: tint });
    add(region, site, 'dungeon:wall_arched', cx + step * 0.72, cz + step * 1.1, { rotY: Math.PI / 2, scale, tintHex: tint });
    add(region, site, 'dungeon:torch_lit', cx - step * 0.55, cz + step * 1.9, { scale: 1.35, collision: false });
    add(region, site, 'dungeon:torch_lit', cx + step * 0.55, cz + step * 1.9, { scale: 1.35, collision: false });

    // Muralhas perimetrais da grande nave e alas leste/oeste
    add(region, site, 'dungeon:wall_corner', cx - step * 2.45, cz + step * 0.65, { rotY: 0, scale, tintHex: tint });
    add(region, site, 'dungeon:wall_corner', cx + step * 2.45, cz + step * 0.65, { rotY: -Math.PI / 2, scale, tintHex: tint });
    add(region, site, wallAsset, cx - step * 1.6, cz + step * 0.65, { rotY: 0, scale, tintHex: tint });
    add(region, site, wallAsset, cx + step * 1.6, cz + step * 0.65, { rotY: 0, scale, tintHex: tint });

    // Paredes laterais externas oeste e leste
    add(region, site, 'dungeon:wall_archedwindow_gated', cx - step * 2.45, cz - step * 0.15, { rotY: Math.PI / 2, scale, tintHex: tint });
    add(region, site, 'dungeon:wall_archedwindow_gated', cx + step * 2.45, cz - step * 0.15, { rotY: Math.PI / 2, scale, tintHex: tint });
    add(region, site, 'dungeon:wall_broken', cx - step * 1.65, cz - step * 1.15, { rotY: Math.PI / 2, scale, tintHex: tint });
    add(region, site, 'dungeon:wall_broken', cx + step * 1.65, cz - step * 1.15, { rotY: Math.PI / 2, scale, tintHex: tint });

    // Câmara norte do santuário / altar / cofre
    add(region, site, 'dungeon:wall_corner', cx - step * 1.65, cz - step * 2.45, { rotY: Math.PI / 2, scale, tintHex: tint });
    add(region, site, 'dungeon:wall_corner', cx + step * 1.65, cz - step * 2.45, { rotY: Math.PI, scale, tintHex: tint });
    add(region, site, wallAsset, cx - step * 0.8, cz - step * 2.45, { rotY: 0, scale, tintHex: tint });
    add(region, site, wallAsset, cx + step * 0.8, cz - step * 2.45, { rotY: 0, scale, tintHex: tint });
    add(region, site, 'dungeon:wall_gated', cx, cz - step * 2.45, { rotY: 0, scale: scale * 1.05, tintHex: tint, name: 'Câmara Selada Profunda' });

    // Divisórias internas em arco criando 3 salões interligados
    add(region, site, 'dungeon:wall_Tsplit', cx - step * 0.9, cz - step * 0.7, { rotY: 0, scale, tintHex: tint });
    add(region, site, 'dungeon:wall_Tsplit', cx + step * 0.9, cz - step * 0.7, { rotY: Math.PI, scale, tintHex: tint });

    // Colunata interna monumental
    for (const [px, pz] of [[-0.85, 0.2], [0.85, 0.2], [-0.85, -1.55], [0.85, -1.55]]) {
      add(region, site, 'dungeon:pillar_decorated', cx + px * step, cz + pz * step, { scale: scale * 1.08, tintHex: tint });
    }

    // Decoração temática das salas (ala oeste, ala leste e câmara do fundo)
    if (theme === 'mine') {
      add(region, site, 'dungeon:wall_open_scaffold', cx - step * 1.85, cz - step * 0.15, { rotY: 0.2, scale, tintHex: tint });
      add(region, site, 'medieval:resource_stone', cx + step * 1.75, cz - step * 0.1, { rotY: 0.6, scale: 1.25 });
      add(region, site, 'dungeon:crates_stacked', cx - step * 1.5, cz + step * 0.1, { rotY: 0.4, scale: 1.15 });
      add(region, site, 'dungeon:barrel_small_stack', cx + step * 1.4, cz + step * 0.1, { rotY: 1.1, scale: 1.1 });
      add(region, site, 'dungeon:chest', cx, cz - step * 1.85, { rotY: 0, scale: 1.2 });
      add(region, site, 'dungeon:rubble_large', cx - step * 1.1, cz - step * 2.0, { rotY: 0.8, scale: 1.35, tintHex: tint });
    } else {
      add(region, site, 'halloween:coffin_decorated', cx - step * 1.85, cz - step * 0.05, { rotY: Math.PI / 2, scale: 1.15 });
      add(region, site, 'halloween:coffin', cx + step * 1.85, cz - step * 0.05, { rotY: -Math.PI / 2, scale: 1.15 });
      add(region, site, 'dungeon:floor_tile_big_spikes', cx, cz - step * 0.85, { scale: scale * 0.9, collision: false, tintHex: tint });
      add(region, site, 'dungeon:table_long_tablecloth', cx, cz - step * 1.6, { rotY: 0, scale: 1.15, tintHex: tint });
      add(region, site, 'dungeon:chest_gold', cx + step * 0.9, cz - step * 1.95, { rotY: -0.4, scale: 1.15 });
      add(region, site, 'dungeon:shelves', cx - step * 1.15, cz - step * 1.95, { rotY: 0.3, scale: 1.15 });
      add(region, site, 'halloween:skull_candle', cx - 1.2, cz - step * 1.55, { scale: 1.3, collision: false });
      add(region, site, 'dungeon:banner_triple_red', cx - step * 0.65, cz - step * 2.2, { rotY: 0, scale: 1.2, collision: false });
      add(region, site, 'dungeon:banner_triple_red', cx + step * 0.65, cz - step * 2.2, { rotY: 0, scale: 1.2, collision: false });
    }
    add(region, site, 'dungeon:rubble_large', cx + step * 1.95, cz + step * 1.25, { rotY: 1.2, scale: 1.35, tintHex: tint });
    add(region, site, 'dungeon:rubble_half', cx - step * 1.85, cz + step * 1.35, { rotY: 0.5, scale: 1.25, tintHex: tint });
  };

  /**
   * Constrói um cemitério gótico real com portão arqueado, cercas de ferro, cripta,
   * túmulos 3D variados, lanternas góticas e árvores mortas (KayKit Halloween Bits CC0).
   */
  const buildGothicCemetery = (region, site, cx, cz, halfW = 16, halfD = 14, opts = {}) => {
    const gateZ = cz + halfD;
    add(region, site, 'halloween:arch_gate', cx, gateZ, { rotY: 0, scale: 1.55, name: opts.gateName || 'Portão do Cemitério' });
    add(region, site, 'halloween:post_lantern', cx - 3.6, gateZ + 1.2, { rotY: 0.2 });
    add(region, site, 'halloween:post_lantern', cx + 3.6, gateZ + 1.2, { rotY: -0.2 });

    // Cercas góticas de ferro no perímetro frontal e laterais
    for (const sx of [-1, 1]) {
      for (let i = 1; i <= 3; i++) {
        const fx = cx + sx * (3.8 + i * 3.8);
        if (Math.abs(fx - cx) <= halfW) {
          add(region, site, i === 2 ? 'halloween:fence_broken' : 'halloween:fence', fx, gateZ, { rotY: 0 });
        }
      }
      for (let j = -2; j <= 2; j++) {
        add(region, site, (j + 2) % 3 === 1 ? 'halloween:fence_broken' : 'halloween:fence', cx + sx * halfW, cz + j * 4.6, { rotY: Math.PI / 2 });
      }
      add(region, site, 'halloween:fence_pillar', cx + sx * halfW, gateZ, { rotY: 0 });
      add(region, site, 'halloween:fence_pillar', cx + sx * halfW, cz - halfD, { rotY: 0 });
    }

    // Cripta principal e santuário de velas
    if (opts.includeCrypt !== false) {
      add(region, site, 'halloween:crypt', cx + halfW * 0.55, cz - halfD * 0.55, { rotY: -0.35, scale: 1.65, name: opts.cryptName || 'Mausoléu Antigo' });
    }
    add(region, site, 'halloween:shrine_candles', cx - halfW * 0.52, cz - halfD * 0.45, { rotY: 0.45, scale: 1.4 });

    // Fileiras orgânicas de túmulos e lápides 3D reais
    const graveTypes = ['halloween:grave_A', 'halloween:grave_B', 'halloween:gravestone', 'halloween:gravemarker_A', 'halloween:grave_A_destroyed', 'halloween:gravemarker_B'];
    let idx = 0;
    for (let row = -1; row <= 2; row++) {
      for (let col = -2; col <= 2; col++) {
        if (col === 0) continue; // mantém corredor central caminhável
        const gx = cx + col * 4.4 + Math.sin(row * 5 + col * 3) * 0.65;
        const gz = cz + row * 4.2 + Math.cos(row * 4 - col * 2) * 0.45;
        if (Math.abs(gx - cx) > halfW - 2.4 || Math.abs(gz - cz) > halfD - 2.4) continue;
        add(region, site, graveTypes[idx % graveTypes.length], gx, gz, {
          rotY: (idx % 3 - 1) * 0.14,
          scale: 1.15 + (idx % 2) * 0.12
        });
        idx++;
      }
    }

    // Árvores mortas nos cantos
    add(region, site, 'halloween:tree_dead_large_decorated', cx - halfW + 2.5, cz - halfD + 3.0, { rotY: 0.6 });
    add(region, site, 'halloween:tree_dead_large', cx + halfW - 2.5, cz + halfD - 3.5, { rotY: -0.9 });
  };

  /**
   * Constrói muralha fortificada com 4 torres de canto, portão principal e panos de muralha.
   */
  const buildFortressWalls = (region, site, cx, cz, halfW, halfD, opts = {}) => {
    const tintMode = opts.tintMode || 'weathered';
    const gateSide = opts.gateSide || 'south'; // 'south' (+Z) | 'north' (-Z)
    const gateZ = gateSide === 'south' ? cz + halfD : cz - halfD;
    const gateRot = gateSide === 'south' ? 0 : Math.PI;

    add(region, site, 'shuriken:s_castle_gatehouse', cx, gateZ, {
      rotY: gateRot,
      tintMode,
      name: opts.gateName || 'Portão da Fortaleza'
    });
    add(region, site, 'shuriken:s_banner_pole', cx - 6.8, gateZ + (gateSide === 'south' ? 3.5 : -3.5), { rotY: 0, tintMode });
    add(region, site, 'shuriken:s_banner_pole', cx + 6.8, gateZ + (gateSide === 'south' ? 3.5 : -3.5), { rotY: 0, tintMode });

    // 4 torres de canto
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        add(region, site, 'shuriken:s_wall_tower', cx + sx * halfW, cz + sz * halfD, {
          rotY: sx * sz * 0.25,
          tintMode
        });
      }
    }

    // Panos de muralha horizontais (frente com abertura para o portão + fundo)
    const stepX = 11.5;
    for (let ox = -halfW + stepX; ox <= halfW - stepX; ox += stepX) {
      if (Math.abs(ox) >= 7.5) {
        add(region, site, opts.ruined ? 'dungeon:wall_broken' : 'shuriken:s_wall_straight', cx + ox, gateZ, {
          rotY: 0,
          tintMode,
          scale: opts.ruined ? 1.75 : 1.0,
          tintHex: opts.ruined ? '#736563' : null
        });
      }
      const backZ = gateSide === 'south' ? cz - halfD : cz + halfD;
      add(region, site, 'shuriken:s_wall_straight', cx + ox, backZ, { rotY: 0, tintMode });
    }

    // Panos de muralha laterais (oeste e leste)
    const stepZ = 11.5;
    for (let oz = -halfD + stepZ; oz <= halfD - stepZ; oz += stepZ) {
      add(region, site, 'shuriken:s_wall_straight', cx - halfW, cz + oz, { rotY: Math.PI / 2, tintMode });
      add(region, site, 'shuriken:s_wall_straight', cx + halfW, cz + oz, { rotY: Math.PI / 2, tintMode });
    }
  };

  const ctx = {
    add,
    paintDisc,
    paintRect,
    sculptMound,
    sculptPlateau,
    getAuthoredTerrainY,
    buildDungeonComplex,
    buildGothicCemetery,
    buildFortressWalls
  };

  // Constrói todas as 6 regiões + descobertas de estrada e locais secretos
  buildEldoriaAndForestRegions(ctx);
  buildSwampAndMountainsRegions(ctx);
  buildWastesAndSanctuaryRegions(ctx);

  data.placements = placements;
  data.layers.terrainEdits = Array.from(heightCellMap.entries()).map(([k, delta]) => {
    const [gx, gz] = k.split(',').map(Number);
    return [gx, gz, Number(delta.toFixed(3))];
  });
  data.layers.terrainMaterials = Array.from(materialCellMap.values());
  return data;
}
