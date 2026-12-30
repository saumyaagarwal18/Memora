import * as THREE from 'three';
import { ThemeConfig, MemoryExhibit, PlaqueStyleId } from '../types/museum';

function applyTextureDefaults(
  tex: THREE.CanvasTexture,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

export function createFloorTexture(theme: ThemeConfig, maxAniso: number, repeatX = 4, repeatY = 4): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = theme.floorColor;
  ctx.fillRect(0, 0, size, size);

  if (theme.floorMaterial === 'wood') {
    const plankCount = 8;
    const plankH = size / plankCount;
    for (let i = 0; i < plankCount; i++) {
      const shade = ((i * 19) % 16) - 8;
      ctx.fillStyle = shadeColor(theme.floorColor, shade);
      ctx.fillRect(0, i * plankH, size, plankH - 1);
      // Subtle wood grain fibers
      ctx.strokeStyle = shadeColor(theme.floorColor, shade - 14);
      ctx.globalAlpha = 0.25;
      ctx.lineWidth = 1.5;
      for (let g = 0; g < 6; g++) {
        const y = i * plankH + 6 + g * (plankH / 6);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(size * 0.3, y + Math.sin(i + g) * 4, size * 0.7, y - Math.cos(i + g) * 4, size, y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // Plank seam
      ctx.fillStyle = shadeColor(theme.floorColor, -26);
      ctx.fillRect(0, (i + 1) * plankH - 1.5, size, 1.5);
      // Staggered vertical end joint
      const vx = ((i * 173 + 90) % (size - 40)) + 20;
      ctx.fillRect(vx, i * plankH, 1.5, plankH);
    }
  } else if (theme.floorMaterial === 'marble') {
    // Classic veined marble slabs
    const step = size / 2;
    ctx.strokeStyle = shadeColor(theme.floorColor, -18);
    ctx.lineWidth = 2;
    for (let r = 0; r < 2; r++) {
      for (let col = 0; col < 2; col++) {
        ctx.fillStyle = (r + col) % 2 === 0 ? theme.floorColor : shadeColor(theme.floorColor, -5);
        ctx.fillRect(col * step, r * step, step, step);
        ctx.strokeRect(col * step, r * step, step, step);
      }
    }
    ctx.strokeStyle = shadeColor(theme.floorColor, -24);
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 3;
    for (let v = 0; v < 9; v++) {
      ctx.beginPath();
      const startY = (v * 63) % size;
      ctx.moveTo(0, startY);
      ctx.bezierCurveTo(size * 0.3, startY + 28 * Math.sin(v), size * 0.65, startY - 34 * Math.cos(v), size, (startY + 45) % size);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (theme.floorMaterial === 'tile') {
    const step = size / 4;
    for (let r = 0; r < 4; r++) {
      for (let col = 0; col < 4; col++) {
        ctx.fillStyle = (r + col) % 2 === 0 ? theme.floorColor : theme.floorAccentColor;
        ctx.fillRect(col * step, r * step, step, step);
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 2;
        ctx.strokeRect(col * step, r * step, step, step);
      }
    }
  } else if (theme.floorMaterial === 'carpet') {
    for (let i = 0; i < 4500; i++) {
      const x = (i * 197) % size;
      const y = (i * 313) % size;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(x, y, 2, 2);
    }
  } else {
    // Architectural stone
    const step = size / 2;
    for (let r = 0; r < 2; r++) {
      for (let col = 0; col < 2; col++) {
        ctx.fillStyle = shadeColor(theme.floorColor, ((r * 3 + col) % 3) * 4 - 4);
        ctx.fillRect(col * step, r * step, step, step);
        ctx.strokeStyle = shadeColor(theme.floorColor, -14);
        ctx.lineWidth = 2;
        ctx.strokeRect(col * step, r * step, step, step);
      }
    }
    for (let i = 0; i < 2000; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect((i * 131) % size, (i * 227) % size, 3, 2);
    }
  }

  return applyTextureDefaults(new THREE.CanvasTexture(c), maxAniso, repeatX, repeatY);
}

export function createWallTexture(theme: ThemeConfig, maxAniso: number, repeatX = 2, repeatY = 1): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = theme.wallColor;
  ctx.fillRect(0, 0, w, h);

  // Subtle plaster grain on all walls
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.025)';
    ctx.fillRect((i * 179) % w, (i * 263) % h, 2, 2);
  }

  if (theme.wallMaterial === 'wainscoting') {
    // Classic Parisian / pastel raised rectangular wall panels like the reference video
    ctx.fillStyle = theme.wallSecondaryColor;
    ctx.fillRect(0, h * 0.66, w, h * 0.34);

    // Chair rail moulding line
    ctx.fillStyle = theme.trimColor;
    ctx.fillRect(0, h * 0.645, w, 12);
    ctx.fillStyle = 'rgba(0,0,0,0.07)';
    ctx.fillRect(0, h * 0.645 + 12, w, 3);

    // Upper raised panel border (trim outline)
    const drawPanel = (px: number, py: number, pw: number, ph: number) => {
      ctx.strokeStyle = theme.trimColor;
      ctx.lineWidth = 6;
      ctx.strokeRect(px, py, pw, ph);
      ctx.strokeStyle = 'rgba(10,6,8,0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 5, py + 5, pw - 10, ph - 10);
      ctx.strokeStyle = 'rgba(255,220,165,0.22)';
      ctx.strokeRect(px - 3, py - 3, pw + 6, ph + 6);
    };
    drawPanel(28, 36, w * 0.41, h * 0.56);
    drawPanel(w * 0.5 + 24, 36, w * 0.41, h * 0.56);

    // Lower wainscoting panels
    drawPanel(28, h * 0.70, w * 0.41, h * 0.22);
    drawPanel(w * 0.5 + 24, h * 0.70, w * 0.41, h * 0.22);
  } else if (theme.wallMaterial === 'wood') {
    for (let x = 0; x < w; x += 48) {
      ctx.fillStyle = shadeColor(theme.wallColor, (x / 48) % 2 === 0 ? 4 : -5);
      ctx.fillRect(x, 0, 46, h);
      ctx.fillStyle = shadeColor(theme.wallColor, -18);
      ctx.fillRect(x + 46, 0, 2, h);
    }
    ctx.fillStyle = theme.trimColor;
    ctx.fillRect(0, h * 0.68, w, 10);
  } else if (theme.wallMaterial === 'wallpaper') {
    ctx.strokeStyle = shadeColor(theme.wallSecondaryColor, -10);
    ctx.globalAlpha = 0.26;
    ctx.lineWidth = 2;
    for (let x = 0; x < w; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (theme.wallMaterial === 'paper') {
    // Subtle kraft dots & torn deckle accents
    ctx.fillStyle = 'rgba(130, 102, 74, 0.08)';
    for (let y = 16; y < h; y += 28) {
      for (let x = 16; x < w; x += 28) {
        ctx.beginPath();
        ctx.arc(x, y, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (theme.wallMaterial === 'concrete') {
    ctx.strokeStyle = 'rgba(0,0,0,0.06)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, w / 2, h / 2);
    ctx.strokeRect(w / 2, 0, w / 2, h / 2);
    ctx.strokeRect(0, h / 2, w / 2, h / 2);
    ctx.strokeRect(w / 2, h / 2, w / 2, h / 2);
  }

  return applyTextureDefaults(new THREE.CanvasTexture(c), maxAniso, repeatX, repeatY);
}

export function createCeilingTexture(theme: ThemeConfig, maxAniso: number, repeatX = 2, repeatY = 6): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = theme.ceilingColor;
  ctx.fillRect(0, 0, size, size);

  if (theme.ceilingStyle === 'starry') {
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, '#0D1326');
    grad.addColorStop(1, '#1A2242');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 140; i++) {
      const x = (i * 157 + 23) % size;
      const y = (i * 211 + 41) % size;
      const r = i % 11 === 0 ? 2.4 : i % 4 === 0 ? 1.5 : 0.9;
      ctx.fillStyle = `rgba(255,244,210,${0.4 + (i % 6) * 0.1})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme.ceilingStyle === 'skylight') {
    const glassGrad = ctx.createLinearGradient(0, 0, size, size);
    glassGrad.addColorStop(0, shadeColor(theme.ceilingColor, 28));
    glassGrad.addColorStop(0.5, '#6C8496');
    glassGrad.addColorStop(1, '#9E8568');
    ctx.fillStyle = glassGrad;
    ctx.fillRect(36, 36, size - 72, size - 72);
    ctx.strokeStyle = theme.trimColor;
    ctx.lineWidth = 22;
    ctx.strokeRect(18, 18, size - 36, size - 36);
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(size / 2, 18);
    ctx.lineTo(size / 2, size - 18);
    ctx.moveTo(18, size / 2);
    ctx.lineTo(size - 18, size / 2);
    ctx.stroke();
  } else if (theme.ceilingStyle === 'coffered') {
    ctx.strokeStyle = theme.trimColor;
    ctx.lineWidth = 24;
    ctx.strokeRect(18, 18, size - 36, size - 36);
    ctx.strokeStyle = 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 4;
    ctx.strokeRect(36, 36, size - 72, size - 72);
  } else if (theme.ceilingStyle === 'beams') {
    ctx.fillStyle = shadeColor(theme.ceilingColor, -24);
    ctx.fillRect(0, 0, size, 32);
    ctx.fillRect(0, size / 2 - 16, size, 32);
  }

  return applyTextureDefaults(new THREE.CanvasTexture(c), maxAniso, repeatX, repeatY);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.48);
  g.addColorStop(0, 'rgba(20, 14, 12, 0.36)');
  g.addColorStop(0.55, 'rgba(20, 14, 12, 0.14)');
  g.addColorStop(1, 'rgba(20, 14, 12, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

export function createFloorStepDiscTexture(accentHex: string, label: string): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  ctx.beginPath();
  ctx.arc(128, 128, 114, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(32, 22, 28, 0.56)';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = accentHex;
  ctx.stroke();

  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.arc(128, 128, 96, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.setLineDash([]);

  // Subtle upward chevrons pointing into the gallery
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(96, 134);
  ctx.lineTo(128, 100);
  ctx.lineTo(160, 134);
  ctx.stroke();

  ctx.fillStyle = accentHex;
  ctx.font = '600 22px "DM Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label.toUpperCase(), 128, 180);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createArchSignTexture(title: string, subtitle: string, theme: ThemeConfig): THREE.CanvasTexture {
  const w = 1024;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = theme.paperColor;
  ctx.beginPath();
  ctx.roundRect(12, 12, w - 24, h - 24, 28);
  ctx.fill();
  ctx.strokeStyle = theme.accentColor;
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.fillStyle = theme.inkColor;
  ctx.textAlign = 'center';
  ctx.font = '600 72px "Caveat", cursive';
  ctx.fillText(title, w / 2, subtitle ? 126 : 152);

  if (subtitle) {
    ctx.fillStyle = theme.mutedTextColor;
    ctx.font = '500 24px "DM Sans", sans-serif';
    ctx.fillText(subtitle.toUpperCase(), w / 2, 188);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPlaqueTexture(
  exhibit: MemoryExhibit,
  plaqueStyle: PlaqueStyleId,
  theme: ThemeConfig
): THREE.CanvasTexture {
  const w = 640;
  const h = 220;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Warm, elegant gallery-ivory palette by default (replaces the heavy black box)
  let bg = '#FAF6EF';
  let innerBorder = '#D6C29F';
  let outerBorder = '#E8DEC9';
  let titleCol = '#2C221E';
  let dateCol = '#8C7456';
  let bodyCol = '#4F433E';
  let dividerCol = '#DFD1B8';

  if (plaqueStyle === 'brass') {
    // Soft champagne-ivory with antique gold trim
    bg = '#F8F2E6';
    innerBorder = '#C8A35A';
    outerBorder = '#E5D3B3';
    titleCol = '#3A2B1D';
    dateCol = '#9A7638';
    bodyCol = '#544637';
    dividerCol = '#D9C08C';
  } else if (plaqueStyle === 'minimal-white') {
    bg = '#FFFFFF';
    innerBorder = '#E0DCD5';
    outerBorder = '#F0ECE6';
    titleCol = '#1F1E1C';
    dateCol = '#7A756D';
    bodyCol = '#4F4C47';
    dividerCol = '#E6E2DC';
  } else if (plaqueStyle === 'chalk') {
    // Soft slate-ivory instead of harsh navy/black
    bg = '#F4F5F8';
    innerBorder = '#B8A88A';
    outerBorder = '#DCE0EA';
    titleCol = '#262C40';
    dateCol = '#6E748A';
    bodyCol = '#444A5E';
    dividerCol = '#CFD4E2';
  } else if (plaqueStyle === 'pastel-note') {
    bg = '#FDF5F2';
    innerBorder = '#DFB6C1';
    outerBorder = '#F0DCE2';
    titleCol = theme.accentColor || '#7A4252';
    dateCol = '#9C6B78';
    bodyCol = '#523B40';
    dividerCol = '#E6C8D1';
  }

  // Background fill with subtle rounded corners
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(4, 4, w - 8, h - 8, 10);
  ctx.fill();

  // Outer soft border
  ctx.strokeStyle = outerBorder;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(6, 6, w - 12, h - 12, 9);
  ctx.stroke();

  // Inner fine museum-gold frame
  ctx.strokeStyle = innerBorder;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(14, 14, w - 28, h - 28, 5);
  ctx.stroke();

  // Small decorative corner dots
  const corners = [
    [22, 22],
    [w - 22, 22],
    [22, h - 22],
    [w - 22, h - 22],
  ];
  ctx.fillStyle = innerBorder;
  corners.forEach(([cx, cy]) => {
    ctx.beginPath();
    ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  });

  // Title
  ctx.textAlign = 'left';
  ctx.fillStyle = titleCol;
  ctx.font = '600 42px "Caveat", cursive';
  ctx.fillText(truncate(exhibit.title || 'Untitled Memory', 34), 38, 66);

  // Date & Location line (only shown when present)
  const metaParts = [exhibit.date, exhibit.location].filter(Boolean);
  if (metaParts.length > 0) {
    ctx.fillStyle = dateCol;
    ctx.font = '600 16px "DM Sans", sans-serif';
    ctx.fillText(truncate(metaParts.join('  •  ').toUpperCase(), 52), 38, 96);
  }

  // Thin elegant divider line
  ctx.strokeStyle = dividerCol;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(38, 110);
  ctx.lineTo(w - 38, 110);
  ctx.stroke();

  // Caption / story
  ctx.fillStyle = bodyCol;
  ctx.font = '400 21px "DM Sans", sans-serif';
  wrapText(ctx, exhibit.caption || exhibit.story || '', 38, 140, w - 76, 26, 2);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
export function createFeaturedStoryPanelTexture(
  title: string,
  date: string,
  body: string,
  theme: ThemeConfig
): THREE.CanvasTexture {
  const w = 1024;
  const h = 768;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = theme.paperColor;
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, 18);
  ctx.fill();

  // Subtle decorative border
  ctx.strokeStyle = theme.paperBorderColor;
  ctx.lineWidth = 10;
  ctx.strokeRect(24, 24, w - 48, h - 48);
  ctx.strokeStyle = theme.accentColor;
  ctx.globalAlpha = 0.4;
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 42, w - 84, h - 84);
  ctx.globalAlpha = 1;

  // Title
  ctx.fillStyle = theme.accentColor;
  ctx.textAlign = 'center';
  ctx.font = '600 76px "Caveat", cursive';
  ctx.fillText(title, w / 2, 178);

  if (date) {
    ctx.fillStyle = theme.mutedTextColor;
    ctx.font = '500 22px "DM Sans", sans-serif';
    ctx.fillText(date.toUpperCase(), w / 2, 228);
  }

  // Ornamental divider
  ctx.strokeStyle = theme.paperBorderColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 120, 266);
  ctx.lineTo(w / 2 + 120, 266);
  ctx.stroke();

  // Body prose
  ctx.fillStyle = theme.inkColor;
  ctx.font = '400 38px "Caveat", cursive';
  wrapTextCentered(ctx, body, w / 2, 344, w - 160, 48, 7);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createScrapbookHeadingTexture(title: string, subtitle: string, theme: ThemeConfig): THREE.CanvasTexture {
  const w = 1024;
  const h = 220;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  ctx.textAlign = 'center';
  ctx.fillStyle = theme.accentColor;
  ctx.font = '600 80px "Caveat", cursive';
  ctx.fillText(title, w / 2, 110);

  ctx.fillStyle = theme.mutedTextColor;
  ctx.font = '500 24px "DM Sans", sans-serif';
  ctx.fillText(subtitle, w / 2, 162);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function truncate(text: string, max: number): string {
  return text.length > max ? text.slice(0, max - 1) + '…' : text;
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
) {
  const words = text.split(' ');
  let line = '';
  let lineCount = 0;
  for (let i = 0; i < words.length; i++) {
    const testLine = line + words[i] + ' ';
    if (ctx.measureText(testLine).width > maxWidth && i > 0) {
      ctx.fillText(line.trim(), x, y + lineCount * lineHeight);
      line = words[i] + ' ';
      lineCount++;
      if (lineCount >= maxLines - 1) {
        const rest = words.slice(i).join(' ');
        ctx.fillText(truncate(rest, 42), x, y + lineCount * lineHeight);
        return;
      }
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line.trim(), x, y + lineCount * lineHeight);
}

function wrapTextCentered(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
) {
  const paragraphs = text.split('\n');
  let row = 0;
  for (const para of paragraphs) {
    const words = para.split(' ');
    let line = '';
    for (let i = 0; i < words.length; i++) {
      const test = line + words[i] + ' ';
      if (ctx.measureText(test).width > maxWidth && i > 0) {
        ctx.fillText(line.trim(), cx, y + row * lineHeight);
        line = words[i] + ' ';
        row++;
        if (row >= maxLines) return;
      } else {
        line = test;
      }
    }
    if (line.trim() && row < maxLines) {
      ctx.fillText(line.trim(), cx, y + row * lineHeight);
      row++;
    }
  }
}

export function shadeColor(hex: string, percent: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = Math.min(255, Math.max(0, (num >> 16) + percent));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0x00ff) + percent));
  const b = Math.min(255, Math.max(0, (num & 0x0000ff) + percent));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}
