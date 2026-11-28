import * as THREE from 'three';
import { createSeededRng } from '../world/Noise.js';

function makeCanvas(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return { canvas, ctx: canvas.getContext('2d'), size };
}

function finalizeTexture(canvas, { repeat = 1, srgb = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 8;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Garante tiling perfeito em todas as 4 bordas e 4 cantos
function drawWrapped(ctx, size, pad, drawAt) {
  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      if (ox === 0 && oy === 0) {
        drawAt(0, 0);
      } else {
        drawAt(ox * size, oy * size, pad);
      }
    }
  }
}

function paintWrappedCircle(ctx, size, x, y, r, color, alpha) {
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  const offsetsX = [0];
  const offsetsY = [0];
  if (x < r) offsetsX.push(size);
  else if (x > size - r) offsetsX.push(-size);
  if (y < r) offsetsY.push(size);
  else if (y > size - r) offsetsY.push(-size);

  for (const ox of offsetsX) {
    for (const oy of offsetsY) {
      ctx.beginPath();
      ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function paintSpeckledBase(ctx, size, baseHex, palette, rng, count = 4200, minR = 1.0, maxR = 5.5) {
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < count; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = minR + rng() * (maxR - minR);
    const col = palette[Math.floor(rng() * palette.length)];
    const alpha = 0.08 + rng() * 0.22;
    paintWrappedCircle(ctx, size, x, y, r, col, alpha);
  }
  ctx.globalAlpha = 1;
}

function paintGrassTexture(rng) {
  const { canvas, ctx, size } = makeCanvas(512);
  paintSpeckledBase(ctx, size, '#3b4b2a', ['#2c3a1f', '#4b5c34', '#556337', '#353e22'], rng, 4600);

  // Lâminas direcionais de grama e trevos sutis
  const bladeColors = ['#4f6336', '#5e703c', '#2b391e', '#657340'];
  for (let i = 0; i < 2600; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = 4 + rng() * 8;
    const ang = -Math.PI * 0.5 + (rng() - 0.5) * 0.9;
    const col = bladeColors[Math.floor(rng() * bladeColors.length)];
    ctx.strokeStyle = col;
    ctx.lineWidth = 1 + rng() * 1.1;
    ctx.globalAlpha = 0.28 + rng() * 0.35;

    const dx = Math.cos(ang) * len;
    const dy = Math.sin(ang) * len;
    drawWrapped(ctx, size, 12, (ox, oy, pad) => {
      if (pad && (x + ox < -pad || x + ox > size + pad || y + oy < -pad || y + oy > size + pad)) return;
      ctx.beginPath();
      ctx.moveTo(x + ox, y + oy);
      ctx.lineTo(x + ox + dx, y + oy + dy);
      ctx.stroke();
    });
  }

  // Pequenas flores silvestres / trevos claros
  for (let i = 0; i < 120; i++) {
    const x = rng() * size;
    const y = rng() * size;
    paintWrappedCircle(ctx, size, x, y, 1.4 + rng() * 1.4, rng() < 0.7 ? '#7f8c4f' : '#c9be87', 0.35);
  }
  ctx.globalAlpha = 1;
  return finalizeTexture(canvas, { srgb: true });
}

function paintForestFloorTexture(rng) {
  const { canvas, ctx, size } = makeCanvas(512);
  // Terra florestal escura com húmus e manchas de musgo aveludado
  paintSpeckledBase(ctx, size, '#29231b', ['#1d1812', '#352b20', '#23301f', '#2b3d24'], rng, 4800, 1.5, 7.5);

  // Tapetes de musgo profundo
  for (let i = 0; i < 240; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 8 + rng() * 20;
    paintWrappedCircle(ctx, size, x, y, r, rng() < 0.5 ? '#263c22' : '#314a28', 0.2 + rng() * 0.2);
  }

  // Galhos finos e raízes superficiais
  for (let i = 0; i < 220; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const ang = rng() * Math.PI * 2;
    const len = 10 + rng() * 22;
    ctx.strokeStyle = rng() < 0.5 ? '#3a2b1d' : '#1b140e';
    ctx.lineWidth = 1.2 + rng() * 1.8;
    ctx.globalAlpha = 0.32 + rng() * 0.25;
    const dx = Math.cos(ang) * len;
    const dy = Math.sin(ang) * len;
    drawWrapped(ctx, size, 26, (ox, oy, pad) => {
      if (pad && (x + ox < -pad || x + ox > size + pad || y + oy < -pad || y + oy > size + pad)) return;
      ctx.beginPath();
      ctx.moveTo(x + ox, y + oy);
      ctx.quadraticCurveTo(x + ox + dx * 0.5 + 3, y + oy + dy * 0.5 - 3, x + ox + dx, y + oy + dy);
      ctx.stroke();
    });
  }

  // Folhas caídas (ocre, ferrugem, marrom seco, musgo claro)
  const leafPalette = ['#6b4226', '#82542b', '#523620', '#485226', '#946633'];
  for (let i = 0; i < 1400; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const ang = rng() * Math.PI * 2;
    const rx = 2.0 + rng() * 2.8;
    const ry = 1.0 + rng() * 1.4;
    ctx.fillStyle = leafPalette[Math.floor(rng() * leafPalette.length)];
    ctx.globalAlpha = 0.38 + rng() * 0.42;
    drawWrapped(ctx, size, 8, (ox, oy, pad) => {
      if (pad && (x + ox < -pad || x + ox > size + pad || y + oy < -pad || y + oy > size + pad)) return;
      ctx.save();
      ctx.translate(x + ox, y + oy);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  // Pequenas pedras florestais
  for (let i = 0; i < 140; i++) {
    paintWrappedCircle(ctx, size, rng() * size, rng() * size, 1.5 + rng() * 2.5, '#595b54', 0.45);
  }
  ctx.globalAlpha = 1;
  return finalizeTexture(canvas, { srgb: true });
}

function paintSwampMudTexture(rng) {
  const { canvas, ctx, size } = makeCanvas(512);
  paintSpeckledBase(ctx, size, '#242218', ['#181610', '#312d1f', '#20291b', '#14130d'], rng, 5000, 2.0, 9.0);

  // Veios de lodo úmido e algas esverdeadas
  for (let i = 0; i < 190; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 10 + rng() * 24;
    paintWrappedCircle(ctx, size, x, y, r, rng() < 0.55 ? '#1b2618' : '#2f2b1c', 0.22 + rng() * 0.22);
  }

  // Marcas de ondulação/umidade e raízes enterradas
  for (let i = 0; i < 140; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = 14 + rng() * 26;
    const ang = rng() * Math.PI * 2;
    ctx.strokeStyle = i % 3 === 0 ? '#3a4229' : '#15130d';
    ctx.lineWidth = 1.4 + rng() * 2.2;
    ctx.globalAlpha = 0.28 + rng() * 0.2;
    drawWrapped(ctx, size, 30, (ox, oy, pad) => {
      if (pad && (x + ox < -pad || x + ox > size + pad || y + oy < -pad || y + oy > size + pad)) return;
      ctx.beginPath();
      ctx.moveTo(x + ox, y + oy);
      ctx.lineTo(x + ox + Math.cos(ang) * len, y + oy + Math.sin(ang) * len);
      ctx.stroke();
    });
  }
  ctx.globalAlpha = 1;
  return finalizeTexture(canvas, { srgb: true });
}

function paintGravelTexture(rng) {
  const { canvas, ctx, size } = makeCanvas(512);
  paintSpeckledBase(ctx, size, '#4c5056', ['#373a40', '#60656d', '#42454b', '#6d7076'], rng, 5200, 1.0, 5.5);

  // Cascalho angular e fragmentos de ardósia
  const stoneCols = ['#5f646d', '#3a3d43', '#737880', '#4d5157', '#58554f'];
  for (let i = 0; i < 1500; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const w = 2.5 + rng() * 5.5;
    const h = 2.0 + rng() * 4.5;
    const ang = rng() * Math.PI * 2;
    ctx.fillStyle = stoneCols[Math.floor(rng() * stoneCols.length)];
    ctx.globalAlpha = 0.4 + rng() * 0.4;
    drawWrapped(ctx, size, 8, (ox, oy, pad) => {
      if (pad && (x + ox < -pad || x + ox > size + pad || y + oy < -pad || y + oy > size + pad)) return;
      ctx.save();
      ctx.translate(x + ox, y + oy);
      ctx.rotate(ang);
      ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
      ctx.restore();
    });
  }

  // Pequenos líquens de montanha
  for (let i = 0; i < 140; i++) {
    paintWrappedCircle(ctx, size, rng() * size, rng() * size, 1.5 + rng() * 3.0, '#5a634b', 0.28);
  }
  ctx.globalAlpha = 1;
  return finalizeTexture(canvas, { srgb: true });
}

function paintWastesAshTexture(rng) {
  const { canvas, ctx, size } = makeCanvas(512);
  paintSpeckledBase(ctx, size, '#3b2e28', ['#261e1a', '#523f35', '#47332a', '#2d2624'], rng, 4800, 1.5, 6.5);

  // Bancos de cinza pálida e fuligem escura
  for (let i = 0; i < 160; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 8 + rng() * 20;
    paintWrappedCircle(ctx, size, x, y, r, i % 2 === 0 ? '#5c524c' : '#1b1716', 0.16 + rng() * 0.14);
  }

  // Rede de rachaduras de solo seco/calcinado
  ctx.strokeStyle = '#17110f';
  for (let i = 0; i < 95; i++) {
    const sx = rng() * size;
    const sy = rng() * size;
    const segs = 3 + Math.floor(rng() * 4);
    let ang = rng() * Math.PI * 2;
    const pts = [[0, 0]];
    let cx = 0;
    let cy = 0;
    for (let s = 0; s < segs; s++) {
      ang += (rng() - 0.5) * 1.1;
      cx += Math.cos(ang) * (10 + rng() * 16);
      cy += Math.sin(ang) * (10 + rng() * 16);
      pts.push([cx, cy]);
    }
    ctx.lineWidth = 1.2 + rng() * 1.5;
    ctx.globalAlpha = 0.55 + rng() * 0.3;
    drawWrapped(ctx, size, 80, (ox, oy, pad) => {
      if (pad && (sx + ox < -pad || sx + ox > size + pad || sy + oy < -pad || sy + oy > size + pad)) return;
      ctx.beginPath();
      ctx.moveTo(sx + ox, sy + oy);
      for (let p = 1; p < pts.length; p++) {
        ctx.lineTo(sx + ox + pts[p][0], sy + oy + pts[p][1]);
      }
      ctx.stroke();
    });
  }

  // Pedras escuras queimadas
  for (let i = 0; i < 260; i++) {
    paintWrappedCircle(ctx, size, rng() * size, rng() * size, 1.4 + rng() * 2.8, '#1e1918', 0.55);
  }
  ctx.globalAlpha = 1;
  return finalizeTexture(canvas, { srgb: true });
}

function paintSanctuaryBasaltTexture(rng) {
  const { canvas, ctx, size } = makeCanvas(512);
  paintSpeckledBase(ctx, size, '#231e2c', ['#17131e', '#31293d', '#1c1824', '#3d304d'], rng, 3800);

  // Placas antigas de basalto com juntas irregulares
  const cols = 4;
  const rows = 4;
  const cw = size / cols;
  const ch = size / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + off + 3;
      const y = r * ch + 3;
      const w = cw - 6;
      const h = ch - 6;
      const tone = 34 + Math.floor(rng() * 18);
      ctx.fillStyle = `rgba(${tone + 4}, ${tone}, ${tone + 14}, 0.58)`;
      ctx.fillRect(x, y, w, h);

      ctx.strokeStyle = 'rgba(10, 8, 15, 0.72)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x, y, w, h);

      // Ranhuras e borda cinzelada sutil
      ctx.strokeStyle = 'rgba(130, 102, 168, 0.14)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
    }
  }

  // Rachaduras e traços rúnicos desgastados
  ctx.strokeStyle = 'rgba(12, 9, 16, 0.65)';
  for (let i = 0; i < 42; i++) {
    const sx = rng() * size;
    const sy = rng() * size;
    const ang = rng() * Math.PI * 2;
    const len = 14 + rng() * 28;
    ctx.lineWidth = 1.2 + rng() * 1.4;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(ang) * len * 0.5, sy + Math.sin(ang) * len * 0.5 + 4);
    ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return finalizeTexture(canvas, { srgb: true });
}

function paintCatacombStoneTexture(rng) {
  const { canvas, ctx, size } = makeCanvas(512);
  ctx.fillStyle = '#202124';
  ctx.fillRect(0, 0, size, size);

  // Blocos irregulares de pedra trabalhada para catacumbas e masmorras
  const rowH = [72, 60, 84, 58, 76, 80, 82];
  let y = 0;
  let rIdx = 0;
  while (y < size) {
    const h = Math.min(rowH[rIdx % rowH.length], size - y);
    let x = (rIdx % 2) * -36;
    while (x < size) {
      const w = 68 + Math.floor(rng() * 54);
      const tone = 56 + Math.floor(rng() * 28);
      ctx.fillStyle = `rgb(${tone}, ${tone - 1}, ${tone - 3})`;
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 2, w - 4, h - 4, 4);
      ctx.fill();

      // Sujeira e umidade nas bordas
      ctx.strokeStyle = 'rgba(14, 14, 16, 0.78)';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Bisel superior iluminado
      ctx.fillStyle = 'rgba(185, 180, 170, 0.1)';
      ctx.fillRect(x + 5, y + 4, w - 10, 4);

      // Musgo nas juntas (ocasional)
      if (rng() < 0.35) {
        ctx.fillStyle = 'rgba(46, 70, 38, 0.42)';
        ctx.beginPath();
        ctx.arc(x + rng() * w, y + (rng() < 0.5 ? 2 : h - 2), 4 + rng() * 7, 0, Math.PI * 2);
        ctx.fill();
      }
      x += w;
    }
    y += h;
    rIdx++;
  }

  // Sujeira, poeira e rachaduras sobre as lajes
  paintSpeckledBase(ctx, size, 'rgba(0,0,0,0)', ['#141416', '#2b2d26', '#45433d'], rng, 1800, 1, 4);
  for (let i = 0; i < 45; i++) {
    const sx = rng() * size;
    const sy = rng() * size;
    ctx.strokeStyle = 'rgba(12, 12, 14, 0.65)';
    ctx.lineWidth = 1.2 + rng() * 1.4;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + (rng() - 0.5) * 34, sy + (rng() - 0.5) * 34);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return finalizeTexture(canvas, { srgb: true });
}

function createCobbleTexture(rng) {
  const { canvas, ctx, size } = makeCanvas(512);
  ctx.fillStyle = '#2b2824';
  ctx.fillRect(0, 0, size, size);
  const cols = 8;
  const rows = 8;
  const cw = size / cols;
  const ch = size / rows;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + offset + 3 + (rng() - 0.5) * 4;
      const y = r * ch + 3 + (rng() - 0.5) * 4;
      const w = cw - 7;
      const h = ch - 7;
      const tone = 82 + Math.floor(rng() * 34);
      ctx.fillStyle = `rgb(${tone}, ${tone - 3}, ${tone - 8})`;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 7);
      ctx.fill();

      ctx.strokeStyle = 'rgba(20, 18, 16, 0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = 'rgba(210, 200, 185, 0.12)';
      ctx.fillRect(x + 4, y + 3, w - 8, 5);
    }
  }
  return finalizeTexture(canvas, { srgb: true });
}

function createRockTexture(rng) {
  const { canvas, ctx, size } = makeCanvas(512);
  paintSpeckledBase(ctx, size, '#4c4d52', ['#35363a', '#5f6168', '#2a2b2e', '#6f6c66'], rng, 4800);
  // Veios estratificados horizontais
  for (let i = 0; i < 75; i++) {
    const y = rng() * size;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(24,25,28,0.32)' : 'rgba(138,140,146,0.18)';
    ctx.lineWidth = 2 + rng() * 5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(size * 0.3, y + (rng() - 0.5) * 24, size * 0.7, y + (rng() - 0.5) * 24, size, y);
    ctx.stroke();
  }
  // Fissuras verticais de fratura
  for (let i = 0; i < 40; i++) {
    const x = rng() * size;
    ctx.strokeStyle = 'rgba(18,19,22,0.35)';
    ctx.lineWidth = 1 + rng() * 2.2;
    ctx.beginPath();
    ctx.moveTo(x, rng() * size * 0.4);
    ctx.lineTo(x + (rng() - 0.5) * 20, size * (0.5 + rng() * 0.5));
    ctx.stroke();
  }
  return finalizeTexture(canvas, { srgb: true });
}

function createBarkTexture(rng) {
  const { canvas, ctx, size } = makeCanvas(256);
  paintSpeckledBase(ctx, size, '#3b2b1f', ['#261a12', '#4c3828', '#2e2219', '#564130'], rng, 2000, 1, 4);
  for (let i = 0; i < 160; i++) {
    const x = rng() * size;
    const w = 1.2 + rng() * 3.0;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(20, 13, 8, 0.45)' : 'rgba(96, 73, 52, 0.24)';
    ctx.fillRect(x, 0, w, size);
  }
  return finalizeTexture(canvas, { repeat: 1, srgb: true });
}

function createWaterNormalTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const dx = Math.cos(u * 3 + Math.sin(v * 2)) * 0.4 + Math.cos(u * 7 - v * 4) * 0.25;
      const dy = Math.sin(v * 4 + Math.cos(u * 2)) * 0.4 + Math.sin(v * 6 + u * 5) * 0.25;
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.floor((dx * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.floor((dy * 0.5 + 0.5) * 255);
      img.data[idx + 2] = 235;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finalizeTexture(canvas, { srgb: false });
}

function createDetailBumpTexture(rng, kind) {
  const { canvas, ctx, size } = makeCanvas(256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  if (kind === 'wood') {
    for (let i = 0; i < 180; i++) {
      const y = rng() * size;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.14)';
      ctx.fillRect(0, y, size, 1 + rng() * 2.2);
    }
  } else {
    paintSpeckledBase(ctx, size, '#808080', ['#5e5e5e', '#a4a4a4', '#4a4a4a', '#b6b6b6'], rng, 2800, 1, 4.2);
    for (let i = 0; i < 40; i++) {
      ctx.strokeStyle = 'rgba(30,30,30,0.35)';
      ctx.lineWidth = 1 + rng() * 1.5;
      ctx.beginPath();
      const sx = rng() * size;
      const sy = rng() * size;
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (rng() - 0.5) * 28, sy + (rng() - 0.5) * 28);
      ctx.stroke();
    }
  }
  return finalizeTexture(canvas, { repeat: 2, srgb: false });
}

export function createProceduralTextures() {
  const rng = createSeededRng(90210);

  const dirtCanvas = makeCanvas(512);
  paintSpeckledBase(dirtCanvas.ctx, 512, '#5a4937', ['#463829', '#6e5a44', '#4d4030', '#79664d'], rng, 4800);
  for (let i = 0; i < 240; i++) {
    paintWrappedCircle(dirtCanvas.ctx, 512, rng() * 512, rng() * 512, 1.2 + rng() * 2.2, '#7b6c58', 0.4);
  }
  dirtCanvas.ctx.globalAlpha = 1;
  const dirt = finalizeTexture(dirtCanvas.canvas, { srgb: true });

  return {
    grass: paintGrassTexture(rng),
    moss: paintForestFloorTexture(rng),
    mud: paintSwampMudTexture(rng),
    gravel: paintGravelTexture(rng),
    ash: paintWastesAshTexture(rng),
    dirt,
    basalt: paintSanctuaryBasaltTexture(rng),
    catacombStone: paintCatacombStoneTexture(rng),
    rock: createRockTexture(rng),
    cobble: createCobbleTexture(rng),
    bark: createBarkTexture(rng),
    waterNormal: createWaterNormalTexture(),
    stoneBump: createDetailBumpTexture(rng, 'stone'),
    woodBump: createDetailBumpTexture(rng, 'wood')
  };
}
