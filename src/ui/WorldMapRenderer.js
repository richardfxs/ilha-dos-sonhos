import { WORLD_SIZE, WORLD_HALF, WATER_LEVEL, REGION_LIST, WORLD_POIS, getRegionWeights } from '../regions/RegionConfig.js';
import { getTerrainHeight, RIVER_SPINE } from '../world/TerrainHeight.js';
import { ROAD_SEGMENTS, BRIDGES } from '../world/RoadNetwork.js';

/**
 * Renderizador Cartográfico Dark-Fantasy de Ilha dos Sonhos (2400×2400m).
 * Gera um atlas de alta resolução (960×960) diretamente a partir da geometria real
 * do terreno (relevo sombreado NW, curvas de nível, rios, estradas, pontes, muralhas
 * de Eldoria e hierarquia visual dos 25 POIs) para alimentar o minimapa local com zoom
 * e o Mapa do Mundo expansível (tecla M).
 */

const ATLAS_SIZE = 960;

const CARTOGRAPHIC_PALETTE = {
  eldoria: [112, 118, 82],
  forest: [58, 79, 62],
  swamp: [66, 79, 69],
  mountains: [108, 108, 114],
  wastes: [108, 82, 68],
  sanctuary: [78, 60, 92]
};

export class WorldMapRenderer {
  constructor() {
    this.atlasCanvas = document.createElement('canvas');
    this.atlasCanvas.width = ATLAS_SIZE;
    this.atlasCanvas.height = ATLAS_SIZE;
    this.atlasCtx = this.atlasCanvas.getContext('2d');
    this.baked = false;
  }

  worldToAtlas(x, z) {
    return {
      u: ((x + WORLD_HALF) / WORLD_SIZE) * ATLAS_SIZE,
      v: ((z + WORLD_HALF) / WORLD_SIZE) * ATLAS_SIZE
    };
  }

  atlasToWorld(u, v) {
    return {
      x: (u / ATLAS_SIZE) * WORLD_SIZE - WORLD_HALF,
      z: (v / ATLAS_SIZE) * WORLD_SIZE - WORLD_HALF
    };
  }

  bakeAtlas() {
    const ctx = this.atlasCtx;
    const S = ATLAS_SIZE;
    const img = ctx.createImageData(S, S);
    const data = img.data;

    // 1. Amostra grade de alturas para relevo sombreado (hillshade) + curvas de nível reais
    // Passo de 2px interpolado (480×480 = 230k amostras -> ~90ms no boot, visualmente nítido!)
    const G = S / 2;
    const heights = new Float32Array(G * G);
    const cellM = WORLD_SIZE / G;

    for (let gy = 0; gy < G; gy++) {
      const wz = ((gy + 0.5) / G) * WORLD_SIZE - WORLD_HALF;
      const row = gy * G;
      for (let gx = 0; gx < G; gx++) {
        const wx = ((gx + 0.5) / G) * WORLD_SIZE - WORLD_HALF;
        heights[row + gx] = getTerrainHeight(wx, wz);
      }
    }

    // 2. Pinta relevo cartográfico (pergaminho escuro + iluminação direcional NW + neve + contorno)
    const lx = -0.62;
    const ly = 0.58;
    const lz = -0.52;

    for (let py = 0; py < S; py++) {
      const gy = Math.min(G - 1, py >> 1);
      const gyU = Math.max(0, gy - 1);
      const gyD = Math.min(G - 1, gy + 1);
      const wz = ((py + 0.5) / S) * WORLD_SIZE - WORLD_HALF;

      for (let px = 0; px < S; px++) {
        const gx = Math.min(G - 1, px >> 1);
        const gxL = Math.max(0, gx - 1);
        const gxR = Math.min(G - 1, gx + 1);
        const wx = ((px + 0.5) / S) * WORLD_SIZE - WORLD_HALF;

        const h = heights[gy * G + gx];
        const idx = (py * S + px) * 4;

        // Vinheta sutil de pergaminho envelhecido nas bordas
        const edgeN = Math.max(Math.abs(wx), Math.abs(wz)) / WORLD_HALF;
        const vignette = 1 - Math.max(0, edgeN - 0.84) * 2.6;

        if (h < WATER_LEVEL - 0.04) {
          // Água gravada em estilo mapa náutico antigo
          const depth = Math.min(1, (WATER_LEVEL - h) * 0.55);
          const ripple = ((px + py) % 7 === 0) ? 6 : 0;
          data[idx] = Math.max(0, (34 - depth * 12 + ripple) * vignette);
          data[idx + 1] = Math.max(0, (54 - depth * 14 + ripple) * vignette);
          data[idx + 2] = Math.max(0, (66 - depth * 12 + ripple) * vignette);
          data[idx + 3] = 255;
          continue;
        }

        // Normal de relevo para hillshading 3D
        const hL = heights[gy * G + gxL];
        const hR = heights[gy * G + gxR];
        const hU = heights[gyU * G + gx];
        const hD = heights[gyD * G + gx];
        const nx = (hL - hR) / (2 * cellM);
        const nz = (hU - hD) / (2 * cellM);
        const inv = 1 / Math.hypot(nx, 0.55, nz);
        const shade = Math.max(0.58, Math.min(1.38, 0.78 + (nx * lx + 0.55 * ly + nz * lz) * inv * 0.65));

        const weights = getRegionWeights(wx, wz);
        let r = 0;
        let g = 0;
        let b = 0;
        for (const reg of REGION_LIST) {
          const w = weights[reg.id] || 0;
          const pal = CARTOGRAPHIC_PALETTE[reg.id] || [90, 90, 80];
          r += pal[0] * w;
          g += pal[1] * w;
          b += pal[2] * w;
        }

        // Neve nos picos das Montanhas de Ferro
        if (weights.mountains > 0.25 && h > 23.0) {
          const snow = Math.min(1, (h - 23.0) / 7.5) * weights.mountains;
          r = r * (1 - snow) + 196 * snow;
          g = g * (1 - snow) + 202 * snow;
          b = b * (1 - snow) + 212 * snow;
        }

        // Curvas de nível topográficas gravadas a cada 4.5 metros de altitude
        const band = Math.floor(h / 4.5);
        const isContour =
          band !== Math.floor(hR / 4.5) ||
          band !== Math.floor(hD / 4.5);

        // Textura fina de grão de pergaminho
        const grain = ((Math.sin(px * 12.9898 + py * 78.233) * 43758.5453) % 1) * 7 - 3.5;

        r = r * shade + grain;
        g = g * shade + grain;
        b = b * shade + grain;

        if (isContour) {
          r *= 0.78;
          g *= 0.76;
          b *= 0.74;
        }

        // Contorno de margem d'água (tinta escura cartográfica)
        if (h < WATER_LEVEL + 0.35) {
          r *= 0.68;
          g *= 0.68;
          b *= 0.72;
        }

        data[idx] = Math.min(255, Math.max(0, r * vignette));
        data[idx + 1] = Math.min(255, Math.max(0, g * vignette));
        data[idx + 2] = Math.min(255, Math.max(0, b * vignette));
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(img, 0, 0);

    // 3. Traçado vetorial nítido do Rio Principal
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(26, 48, 62, 0.85)';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    RIVER_SPINE.forEach(([rx, rz], i) => {
      const p = this.worldToAtlas(rx, rz);
      if (i === 0) ctx.moveTo(p.u, p.v);
      else ctx.lineTo(p.u, p.v);
    });
    ctx.stroke();

    ctx.strokeStyle = 'rgba(72, 114, 134, 0.55)';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();

    // 4. Estradas reais (contorno escuro + miolo ocre/pedra)
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const seg of ROAD_SEGMENTS) {
      if (seg.points.length < 2) continue;
      ctx.beginPath();
      seg.points.forEach(([rx, rz], i) => {
        const p = this.worldToAtlas(rx, rz);
        if (i === 0) ctx.moveTo(p.u, p.v);
        else ctx.lineTo(p.u, p.v);
      });
      ctx.strokeStyle = 'rgba(24, 18, 14, 0.72)';
      ctx.lineWidth = seg.cobble ? 4.4 : 3.2;
      ctx.stroke();

      ctx.strokeStyle = seg.cobble ? 'rgba(196, 176, 142, 0.88)' : 'rgba(166, 136, 98, 0.78)';
      ctx.lineWidth = seg.cobble ? 2.2 : 1.6;
      ctx.stroke();
    }
    ctx.restore();

    // 5. Pontes reais
    ctx.save();
    ctx.fillStyle = '#d4b483';
    ctx.strokeStyle = '#1f1610';
    ctx.lineWidth = 1.2;
    for (const b of BRIDGES) {
      const p = this.worldToAtlas(b.x, b.z);
      ctx.save();
      ctx.translate(p.u, p.v);
      ctx.rotate(-b.rotationY);
      ctx.fillRect(-5, -2.5, 10, 5);
      ctx.strokeRect(-5, -2.5, 10, 5);
      ctx.restore();
    }
    ctx.restore();

    // 6. Muralhas da Vila de Eldoria (coordenadas reais x ∈ [-37, 32], z ∈ [-24, 48])
    const e0 = this.worldToAtlas(-37, -24);
    const e1 = this.worldToAtlas(32, 48);
    ctx.save();
    ctx.fillStyle = 'rgba(218, 184, 118, 0.24)';
    ctx.strokeStyle = 'rgba(242, 206, 132, 0.92)';
    ctx.lineWidth = 2;
    ctx.fillRect(e0.u, e0.v, e1.u - e0.u, e1.v - e0.v);
    ctx.strokeRect(e0.u, e0.v, e1.u - e0.u, e1.v - e0.v);
    ctx.restore();

    // 7. Moldura dupla gravada da borda do mapa
    ctx.save();
    ctx.strokeStyle = 'rgba(194, 158, 96, 0.42)';
    ctx.lineWidth = 3;
    ctx.strokeRect(8, 8, S - 16, S - 16);
    ctx.strokeStyle = 'rgba(194, 158, 96, 0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(14, 14, S - 28, S - 28);
    ctx.restore();

    this.baked = true;
  }

  // Renderiza o minimapa local com zoom (janela ~340x340m centrada no jogador)
  renderLocalMinimap(ctx, width, height, playerX, playerZ, heading = 0) {
    if (!this.baked) return;
    const viewMeters = 340;
    const srcSize = (viewMeters / WORLD_SIZE) * ATLAS_SIZE;
    const p = this.worldToAtlas(playerX, playerZ);
    const sx = Math.max(0, Math.min(ATLAS_SIZE - srcSize, p.u - srcSize * 0.5));
    const sy = Math.max(0, Math.min(ATLAS_SIZE - srcSize, p.v - srcSize * 0.5));

    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(this.atlasCanvas, sx, sy, srcSize, srcSize, 0, 0, width, height);

    // Desenha POIs visíveis na janela local com ícones discretos
    const scaleX = width / srcSize;
    const scaleY = height / srcSize;
    for (const poi of WORLD_POIS) {
      const pp = this.worldToAtlas(poi.x, poi.z);
      const lx = (pp.u - sx) * scaleX;
      const ly = (pp.v - sy) * scaleY;
      if (lx < -8 || lx > width + 8 || ly < -8 || ly > height + 8) continue;
      this._drawPoiGlyph(ctx, lx, ly, poi.tier, 0.85);
    }

    // Seta direcional do jogador
    const px = (p.u - sx) * scaleX;
    const py = (p.v - sy) * scaleY;
    this._drawPlayerArrow(ctx, px, py, heading, 1.0);
  }

  // Renderiza o Mapa do Mundo completo interativo (com zoom, pan, rótulos regionais, POIs e bússola)
  renderFullWorldMap(ctx, width, height, view, playerX, playerZ, heading = 0, hoveredPoi = null) {
    if (!this.baked) return;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#0d0c0e';
    ctx.fillRect(0, 0, width, height);

    const drawSize = Math.min(width, height) * view.zoom;
    const ox = (width - drawSize) * 0.5 + view.panX;
    const oy = (height - drawSize) * 0.5 + view.panY;

    ctx.drawImage(this.atlasCanvas, 0, 0, ATLAS_SIZE, ATLAS_SIZE, ox, oy, drawSize, drawSize);

    const toScreen = (wx, wz) => ({
      x: ox + ((wx + WORLD_HALF) / WORLD_SIZE) * drawSize,
      y: oy + ((wz + WORLD_HALF) / WORLD_SIZE) * drawSize
    });

    // Rótulos cartográficos das 6 regiões
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fontSize = Math.max(11, Math.min(18, 12.5 * Math.sqrt(view.zoom)));
    ctx.font = `600 ${fontSize.toFixed(1)}px "Cinzel", Georgia, serif`;
    for (const reg of REGION_LIST) {
      const sp = toScreen(reg.center.x, reg.center.z - 22);
      ctx.fillStyle = 'rgba(12, 10, 10, 0.82)';
      ctx.fillText(reg.name.toUpperCase(), sp.x + 1.2, sp.y + 1.2);
      ctx.fillStyle = 'rgba(244, 224, 178, 0.9)';
      ctx.fillText(reg.name.toUpperCase(), sp.x, sp.y);
    }
    ctx.restore();

    // Hierarquia visual de POIs
    ctx.save();
    ctx.textAlign = 'center';
    for (const poi of WORLD_POIS) {
      const sp = toScreen(poi.x, poi.z);
      if (sp.x < -20 || sp.x > width + 20 || sp.y < -20 || sp.y > height + 20) continue;
      const isHovered = hoveredPoi && hoveredPoi.id === poi.id;
      this._drawPoiGlyph(ctx, sp.x, sp.y, poi.tier, isHovered ? 1.45 : 1.05);

      // Mostra rótulos para chefes, locais principais (major) ou quando em zoom / hover
      if (poi.tier === 'boss' || poi.tier === 'major' || isHovered || view.zoom >= 1.65) {
        ctx.font = isHovered
          ? '600 12px Georgia, serif'
          : poi.tier === 'boss'
          ? '600 11px Georgia, serif'
          : '500 10px Georgia, serif';
        ctx.fillStyle = 'rgba(10, 8, 8, 0.9)';
        ctx.fillText(poi.name, sp.x + 1, sp.y + 14);
        ctx.fillStyle = isHovered ? '#fff4d4' : poi.tier === 'boss' ? '#ffb399' : '#e5d4b0';
        ctx.fillText(poi.name, sp.x, sp.y + 13);
      }
    }
    ctx.restore();

    // Posição e orientação do jogador
    const pScr = toScreen(playerX, playerZ);
    this._drawPlayerArrow(ctx, pScr.x, pScr.y, heading, 1.35);

    // Rosa dos ventos discreta no canto superior esquerdo
    this._drawCompassRose(ctx, 48, 48);
  }

  _drawPoiGlyph(ctx, x, y, tier, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    if (tier === 'boss') {
      // Brasão carmesim-dourado para fortalezas/templos de chefes
      ctx.fillStyle = '#9e2620';
      ctx.strokeStyle = '#f2cc7c';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -6.5);
      ctx.lineTo(5.5, 0);
      ctx.lineTo(0, 6.5);
      ctx.lineTo(-5.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (tier === 'major') {
      // Emblema dourado para vilarejos, fortalezas e santuários
      ctx.fillStyle = '#d9b468';
      ctx.strokeStyle = '#1c1410';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Losango discreto gravado para acampamentos e ruínas menores
      ctx.fillStyle = 'rgba(214, 192, 146, 0.85)';
      ctx.strokeStyle = '#1c1410';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, -3.5);
      ctx.lineTo(3.5, 0);
      ctx.lineTo(0, 3.5);
      ctx.lineTo(-3.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawPlayerArrow(ctx, x, y, heading = 0, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    // heading = atan2(dx, dz): 0 aponta para +Z (sul no mapa), PI para -Z (norte)
    ctx.rotate(-heading + Math.PI);
    ctx.scale(scale, scale);

    ctx.fillStyle = '#ffe28a';
    ctx.strokeStyle = '#1b110d';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -7.5);
    ctx.lineTo(5.2, 5.5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-5.2, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  _drawCompassRose(ctx, cx, cy) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = 'rgba(218, 184, 118, 0.55)';
    ctx.fillStyle = 'rgba(18, 15, 14, 0.72)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Ponteira Norte
    ctx.fillStyle = '#e8c47a';
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(4, -2);
    ctx.lineTo(0, -5);
    ctx.lineTo(-4, -2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(235, 214, 168, 0.92)';
    ctx.font = '700 10px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', 0, -28);
    ctx.fillText('S', 0, 29);
    ctx.fillText('L', 29, 0);
    ctx.fillText('O', -29, 0);
    ctx.restore();
  }
}
