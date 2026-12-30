// Generates warm, nostalgic 35mm film-style illustrated photographs on HTML5 Canvas.
// Cached in memory so both 3D museum textures and 2D modal frames share zero-404 crisp assets.

export interface ArtworkMeta {
  key: string;
  aspectRatio: number; // width / height
}

const ARTWORK_CACHE = new Map<string, string>();

function addFilmGrain(ctx: CanvasRenderingContext2D, w: number, h: number, intensity = 14) {
  const imageData = ctx.getImageData(0, 0, w, h);
  const d = imageData.data;
  let seed = (w * 37 + h * 17) | 0;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296 - 0.5;
  };
  for (let i = 0; i < d.length; i += 4) {
    const n = rand() * intensity;
    d[i] = Math.min(255, Math.max(0, d[i] + n));
    d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + n * 0.95));
    d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + n * 0.85));
  }
  ctx.putImageData(imageData, 0, 0);
}

function addSoftVignette(ctx: CanvasRenderingContext2D, w: number, h: number, strength = 0.28) {
  const g = ctx.createRadialGradient(w * 0.5, h * 0.48, Math.min(w, h) * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(28,18,16,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function drawBokeh(ctx: CanvasRenderingContext2D, count: number, w: number, h: number, color: string, seedStart: number, minR = 12, maxR = 46) {
  let s = seedStart;
  const r = () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < count; i++) {
    const x = r() * w;
    const y = r() * h;
    const rad = minR + r() * (maxR - minR);
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCoupleSilhouette(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  scale: number,
  color: string,
  pose: 'together' | 'walking' | 'lift' | 'holding-hands' = 'together'
) {
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;

  if (pose === 'lift') {
    // Person standing holding partner up by the sea (echoes the iconic featured frame)
    ctx.beginPath();
    ctx.arc(-8, -116, 13, 0, Math.PI * 2);
    ctx.fill();
    // torso & legs
    ctx.beginPath();
    ctx.roundRect(-24, -100, 32, 54, 12);
    ctx.fill();
    ctx.fillRect(-20, -48, 11, 50);
    ctx.fillRect(-3, -48, 11, 50);
    // Partner leaning joyfully
    ctx.save();
    ctx.translate(22, -74);
    ctx.rotate(-0.32);
    ctx.beginPath();
    ctx.arc(0, -42, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-18, -28);
    ctx.quadraticCurveTo(18, -26, 28, 30);
    ctx.lineTo(-26, 28);
    ctx.closePath();
    ctx.fill();
    // flowing hair
    ctx.beginPath();
    ctx.ellipse(-9, -36, 11, 18, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.restore();
    return;
  }

  // Left figure
  ctx.beginPath();
  ctx.arc(-18, -112, 12.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-34, -96);
  ctx.quadraticCurveTo(-18, -102, -2, -96);
  ctx.lineTo(1, -38);
  ctx.lineTo(-37, -38);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-31, -40, 11, 44);
  ctx.fillRect(-15, -40, 11, 44);

  // Right figure
  const rx = pose === 'holding-hands' ? 24 : 14;
  ctx.beginPath();
  ctx.arc(rx, -104, 11.5, 0, Math.PI * 2);
  ctx.fill();
  // soft hair
  ctx.beginPath();
  ctx.ellipse(rx + 6, -98, 9, 16, -0.2, 0, Math.PI * 2);
  ctx.fill();
  // coat / dress
  ctx.beginPath();
  ctx.moveTo(rx - 14, -90);
  ctx.quadraticCurveTo(rx, -95, rx + 14, -90);
  ctx.lineTo(rx + 24, -14);
  ctx.lineTo(rx - 20, -14);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(rx - 10, -16, 8, 22);
  ctx.fillRect(rx + 4, -16, 8, 22);

  if (pose === 'holding-hands' || pose === 'walking') {
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-3, -76);
    ctx.quadraticCurveTo(6, -54, rx - 11, -70);
    ctx.stroke();
  }
  ctx.restore();
}

export function getArtworkDataUrl(key: string, aspectRatio = 4 / 3): string {
  const cacheKey = `${key}_${aspectRatio.toFixed(2)}`;
  const cached = ARTWORK_CACHE.get(cacheKey);
  if (cached) return cached;

  if (typeof document === 'undefined') return '';

  const base = 640;
  const w = aspectRatio >= 1 ? Math.round(base * aspectRatio) : base;
  const h = aspectRatio >= 1 ? base : Math.round(base / aspectRatio);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  switch (key) {
    case 'coastal-tide': {
      // Soft overcast blue-sage sky meeting turquoise foamy ocean & pale sand
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.56);
      sky.addColorStop(0, '#BDD4E0');
      sky.addColorStop(0.55, '#DCE6E8');
      sky.addColorStop(1, '#F1ECE2');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h * 0.56);
      // Soft clouds
      drawBokeh(ctx, 10, w, h * 0.38, 'rgba(255,253,248,0.45)', 12, 48, 120);
      // Ocean
      const sea = ctx.createLinearGradient(0, h * 0.54, 0, h * 0.78);
      sea.addColorStop(0, '#78A3B0');
      sea.addColorStop(0.5, '#96BDC4');
      sea.addColorStop(1, '#D5E1DE');
      ctx.fillStyle = sea;
      ctx.fillRect(0, h * 0.54, w, h * 0.25);
      // Foam line
      ctx.strokeStyle = 'rgba(255,253,250,0.82)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.74);
      for (let x = 0; x <= w; x += 28) {
        ctx.lineTo(x, h * 0.74 + Math.sin(x * 0.025) * 6);
      }
      ctx.stroke();
      // Wet sand
      const sand = ctx.createLinearGradient(0, h * 0.73, 0, h);
      sand.addColorStop(0, '#D7C4AD');
      sand.addColorStop(0.4, '#DFCEBA');
      sand.addColorStop(1, '#C5AE96');
      ctx.fillStyle = sand;
      ctx.fillRect(0, h * 0.73, w, h * 0.27);
      // Couple silhouette lifted by the tide
      drawCoupleSilhouette(ctx, w * 0.48, h * 0.87, Math.min(w, h) / 360, 'rgba(54,48,46,0.92)', 'lift');
      break;
    }

    case 'city-walk-golden': {
      // European autumn street at sunset (like the Venice/Paris walk frame)
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.6);
      sky.addColorStop(0, '#C7D3DF');
      sky.addColorStop(0.6, '#EBD5C8');
      sky.addColorStop(1, '#F6DFC2');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
      // Distant buildings
      ctx.fillStyle = '#D9B9A6';
      ctx.fillRect(0, h * 0.14, w * 0.3, h * 0.66);
      ctx.fillStyle = '#C9A493';
      ctx.fillRect(w * 0.72, h * 0.1, w * 0.28, h * 0.7);
      // Arched bridge / colonnade
      ctx.fillStyle = '#B89587';
      ctx.fillRect(w * 0.22, h * 0.48, w * 0.56, h * 0.14);
      ctx.fillStyle = '#E8D5C5';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(w * (0.31 + i * 0.125), h * 0.58, w * 0.04, Math.PI, 0);
        ctx.fill();
      }
      // Pavement
      const pav = ctx.createLinearGradient(0, h * 0.62, 0, h);
      pav.addColorStop(0, '#B5A196');
      pav.addColorStop(1, '#846D63');
      ctx.fillStyle = pav;
      ctx.fillRect(0, h * 0.62, w, h * 0.38);
      // Couple walking hand in hand
      drawCoupleSilhouette(ctx, w * 0.56, h * 0.9, Math.min(w, h) / 300, '#3C2F30', 'holding-hands');
      // Soft sunlight flare
      drawBokeh(ctx, 5, w * 0.45, h * 0.45, 'rgba(255,232,190,0.45)', 99, 60, 150);
      break;
    }

    case 'cherry-blossom': {
      // Soft spring blossom canopy & sunlit petal path
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#B8D4EE');
      bg.addColorStop(0.55, '#F4E3E9');
      bg.addColorStop(1, '#DEC4CE');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      // Dark curving branches
      ctx.strokeStyle = '#5E4746';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.25);
      ctx.quadraticCurveTo(w * 0.36, h * 0.18, w * 0.72, h * 0.34);
      ctx.stroke();
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(w, h * 0.15);
      ctx.quadraticCurveTo(w * 0.64, h * 0.24, w * 0.42, h * 0.08);
      ctx.stroke();
      // Blossom clouds
      drawBokeh(ctx, 42, w, h * 0.55, 'rgba(252,216,228,0.88)', 21, 24, 62);
      drawBokeh(ctx, 26, w, h * 0.48, 'rgba(255,244,248,0.82)', 44, 14, 38);
      // Path vanishing
      ctx.fillStyle = '#E8D5CD';
      ctx.beginPath();
      ctx.moveTo(w * 0.42, h * 0.62);
      ctx.lineTo(w * 0.58, h * 0.62);
      ctx.lineTo(w * 0.92, h);
      ctx.lineTo(w * 0.08, h);
      ctx.closePath();
      ctx.fill();
      // Falling petals
      ctx.fillStyle = 'rgba(255,232,240,0.9)';
      for (let i = 0; i < 36; i++) {
        const x = ((i * 97) % w);
        const y = ((i * 73) % h);
        ctx.beginPath();
        ctx.ellipse(x, y, 5, 3, (i * 0.7) % Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      drawCoupleSilhouette(ctx, w * 0.5, h * 0.87, Math.min(w, h) / 420, '#6B525A', 'walking');
      break;
    }

    case 'candlelit-dinner': {
      // Warm evening dinner table with golden candles & soft wine glasses
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#2B1F1B');
      bg.addColorStop(0.55, '#4A3126');
      bg.addColorStop(1, '#2E1F19');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      drawBokeh(ctx, 22, w, h * 0.58, 'rgba(255,198,112,0.42)', 77, 16, 48);
      // Tablecloth
      ctx.fillStyle = '#E8D8C8';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.82, w * 0.56, h * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      // Warm plates
      ctx.fillStyle = '#FAF5EF';
      ctx.beginPath();
      ctx.ellipse(w * 0.28, h * 0.78, w * 0.14, h * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(w * 0.72, h * 0.78, w * 0.14, h * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
      // Candle & glow
      const glow = ctx.createRadialGradient(w * 0.5, h * 0.52, 6, w * 0.5, h * 0.52, w * 0.34);
      glow.addColorStop(0, 'rgba(255,232,165,0.92)');
      glow.addColorStop(0.3, 'rgba(245,168,85,0.35)');
      glow.addColorStop(1, 'rgba(245,168,85,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#F7EFE4';
      ctx.fillRect(w * 0.485, h * 0.55, w * 0.03, h * 0.18);
      ctx.fillStyle = '#FFE89E';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.52, 7, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'sunday-coffee': {
      // Top-down cream linen table with two latte cups, croissant & sunlight shadow
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#EFE6D8');
      bg.addColorStop(1, '#DFD0BC');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      // Diagonal warm sunlight patch
      ctx.fillStyle = 'rgba(255,249,232,0.55)';
      ctx.beginPath();
      ctx.moveTo(w * 0.1, 0);
      ctx.lineTo(w * 0.78, 0);
      ctx.lineTo(w * 0.96, h * 0.65);
      ctx.lineTo(w * 0.25, h * 0.85);
      ctx.closePath();
      ctx.fill();
      // Left cup & saucer
      const drawCup = (cx: number, cy: number, r: number) => {
        ctx.fillStyle = 'rgba(92,68,52,0.16)';
        ctx.beginPath();
        ctx.arc(cx + 8, cy + 12, r * 1.32, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FCF9F3';
        ctx.beginPath();
        ctx.arc(cx, cy, r * 1.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#B8845B';
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2);
        ctx.fill();
        // Latte art heart
        ctx.fillStyle = '#F6ECE0';
        ctx.beginPath();
        ctx.arc(cx - r * 0.16, cy - r * 0.08, r * 0.2, 0, Math.PI * 2);
        ctx.arc(cx + r * 0.16, cy - r * 0.08, r * 0.2, 0, Math.PI * 2);
        ctx.moveTo(cx - r * 0.34, cy - r * 0.02);
        ctx.lineTo(cx, cy + r * 0.36);
        ctx.lineTo(cx + r * 0.34, cy - r * 0.02);
        ctx.fill();
      };
      drawCup(w * 0.33, h * 0.44, Math.min(w, h) * 0.13);
      drawCup(w * 0.67, h * 0.58, Math.min(w, h) * 0.12);
      // Flower stem
      ctx.strokeStyle = '#6B8263';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(w * 0.72, h * 0.16);
      ctx.quadraticCurveTo(w * 0.6, h * 0.28, w * 0.46, h * 0.22);
      ctx.stroke();
      ctx.fillStyle = '#E8B7C2';
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(w * 0.46 + Math.cos(a) * 14, h * 0.22 + Math.sin(a) * 14, 11, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#F2D27C';
      ctx.beginPath();
      ctx.arc(w * 0.46, h * 0.22, 8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'mountain-sunset': {
      // Layered pastel violet/rose/apricot alpine peaks
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.68);
      sky.addColorStop(0, '#5E7299');
      sky.addColorStop(0.45, '#C495A6');
      sky.addColorStop(0.78, '#F2C0A2');
      sky.addColorStop(1, '#FCE3C2');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
      // Glowing sun
      const sun = ctx.createRadialGradient(w * 0.52, h * 0.5, 4, w * 0.52, h * 0.5, w * 0.26);
      sun.addColorStop(0, '#FFF8DF');
      sun.addColorStop(0.25, 'rgba(255,214,158,0.75)');
      sun.addColorStop(1, 'rgba(255,214,158,0)');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, w, h);
      const ridge = (yBase: number, amp: number, color: string, seed: number) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 24) {
          const y = yBase - Math.abs(Math.sin(x * 0.008 + seed)) * amp - Math.sin(x * 0.02 + seed * 2) * (amp * 0.25);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();
      };
      ridge(h * 0.68, h * 0.18, '#A9889B', 1.2);
      ridge(h * 0.78, h * 0.16, '#755D76', 2.8);
      ridge(h * 0.89, h * 0.14, '#413447', 4.4);
      break;
    }

    case 'starry-rooftop': {
      // Deep velvet midnight sky with soft glowing moon & city lights
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#0E172F');
      sky.addColorStop(0.55, '#1E2D52');
      sky.addColorStop(1, '#373C63');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
      // Stars
      for (let i = 0; i < 110; i++) {
        const x = ((i * 193) % w);
        const y = ((i * 127) % (h * 0.72));
        const r = i % 9 === 0 ? 2.6 : 1.1;
        ctx.fillStyle = `rgba(255,248,220,${0.4 + (i % 5) * 0.14})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Crescent moon
      ctx.fillStyle = '#FFF3C4';
      ctx.beginPath();
      ctx.arc(w * 0.74, h * 0.22, Math.min(w, h) * 0.075, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#14203E';
      ctx.beginPath();
      ctx.arc(w * 0.77, h * 0.20, Math.min(w, h) * 0.068, 0, Math.PI * 2);
      ctx.fill();
      // City skyline glow
      drawBokeh(ctx, 28, w, h * 0.9, 'rgba(255,214,142,0.45)', 55, 8, 22);
      ctx.fillStyle = '#141B2E';
      ctx.fillRect(0, h * 0.79, w, h * 0.21);
      // Couple sitting together gazing up
      drawCoupleSilhouette(ctx, w * 0.42, h * 0.92, Math.min(w, h) / 390, '#0D111E', 'together');
      break;
    }

    case 'picnic-meadow': {
      // Sunlit green meadow, checked linen blanket & summer daisies
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.45);
      sky.addColorStop(0, '#9DC7EA');
      sky.addColorStop(1, '#E2F0E9');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h * 0.45);
      const grass = ctx.createLinearGradient(0, h * 0.4, 0, h);
      grass.addColorStop(0, '#99B886');
      grass.addColorStop(1, '#6C8E5C');
      ctx.fillStyle = grass;
      ctx.fillRect(0, h * 0.4, w, h * 0.6);
      // Picnic blanket perspective
      ctx.fillStyle = '#FAF3E7';
      ctx.beginPath();
      ctx.moveTo(w * 0.26, h * 0.62);
      ctx.lineTo(w * 0.74, h * 0.62);
      ctx.lineTo(w * 0.92, h * 0.94);
      ctx.lineTo(w * 0.08, h * 0.94);
      ctx.closePath();
      ctx.fill();
      // Stripes
      ctx.strokeStyle = 'rgba(208,118,132,0.45)';
      ctx.lineWidth = 14;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(w * (0.28 + i * 0.08), h * 0.62);
        ctx.lineTo(w * (0.14 + i * 0.14), h * 0.94);
        ctx.stroke();
      }
      // Sunlit daisies
      drawBokeh(ctx, 26, w, h * 0.75, 'rgba(255,253,238,0.65)', 31, 6, 14);
      // Straw hat
      ctx.fillStyle = '#E6CFA0';
      ctx.beginPath();
      ctx.ellipse(w * 0.62, h * 0.76, w * 0.09, h * 0.04, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#C9A874';
      ctx.beginPath();
      ctx.ellipse(w * 0.62, h * 0.74, w * 0.045, h * 0.028, 0.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'greenhouse-light': {
      // Sunlit glass conservatory arches with lush botanical silhouettes
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#DCECE4');
      bg.addColorStop(0.6, '#F0F5EC');
      bg.addColorStop(1, '#B8CCB8');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      // Glasshouse mullions
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 6;
      for (let i = 1; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo((w * i) / 5, 0);
        ctx.lineTo((w * i) / 5, h);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.44, w * 0.46, Math.PI, 0);
      ctx.stroke();
      // Botanical leaves
      const drawLeafCluster = (x: number, y: number, col: string) => {
        ctx.fillStyle = col;
        for (let i = 0; i < 7; i++) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(-1.2 + i * 0.4);
          ctx.beginPath();
          ctx.ellipse(0, -48, 22, 54, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      };
      drawLeafCluster(w * 0.16, h * 0.88, '#53775A');
      drawLeafCluster(w * 0.84, h * 0.84, '#44684B');
      drawLeafCluster(w * 0.5, h * 0.94, '#6A8E6B');
      drawBokeh(ctx, 12, w, h * 0.55, 'rgba(255,250,218,0.5)', 88, 28, 72);
      break;
    }

    case 'rainy-window': {
      // Cozy evening window with warm amber reflections and soft rain droplets
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#3C4D63');
      bg.addColorStop(0.55, '#6B7D92');
      bg.addColorStop(1, '#3D4859');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      drawBokeh(ctx, 24, w, h, 'rgba(255,212,148,0.5)', 41, 14, 48);
      drawBokeh(ctx, 14, w, h, 'rgba(248,162,158,0.38)', 64, 10, 34);
      // Rain streaks
      ctx.strokeStyle = 'rgba(232,242,255,0.42)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 48; i++) {
        const x = (i * 83) % w;
        const y = (i * 59) % h;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 6, y + 36);
        ctx.stroke();
      }
      // Window frame
      ctx.strokeStyle = '#2B2F3B';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(w * 0.5, 0);
      ctx.lineTo(w * 0.5, h);
      ctx.moveTo(0, h * 0.52);
      ctx.lineTo(w, h * 0.52);
      ctx.stroke();
      break;
    }

    case 'birthday-candles': {
      // Soft cream cake glowing with warm celebratory candles
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.44, 18, w * 0.5, h * 0.5, w * 0.72);
      bg.addColorStop(0, '#5E4438');
      bg.addColorStop(1, '#261A16');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      drawBokeh(ctx, 16, w, h * 0.65, 'rgba(255,204,132,0.38)', 19, 14, 42);
      // Cake stand
      ctx.fillStyle = '#EAE0D6';
      ctx.fillRect(w * 0.44, h * 0.80, w * 0.12, h * 0.12);
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.79, w * 0.28, h * 0.055, 0, 0, Math.PI * 2);
      ctx.fill();
      // Cake body
      ctx.fillStyle = '#F7ECE6';
      ctx.beginPath();
      ctx.roundRect(w * 0.28, h * 0.58, w * 0.44, h * 0.21, 14);
      ctx.fill();
      ctx.fillStyle = '#EAB8C4';
      ctx.beginPath();
      ctx.roundRect(w * 0.28, h * 0.58, w * 0.44, h * 0.06, 12);
      ctx.fill();
      // Candles
      const xs = [0.38, 0.44, 0.5, 0.56, 0.62];
      xs.forEach((px, i) => {
        ctx.fillStyle = i % 2 === 0 ? '#F2D6B3' : '#E8B8C8';
        ctx.fillRect(w * px - 5, h * 0.43, 10, h * 0.15);
        const fg = ctx.createRadialGradient(w * px, h * 0.39, 1, w * px, h * 0.39, 28);
        fg.addColorStop(0, '#FFF8D0');
        fg.addColorStop(0.4, 'rgba(255,180,72,0.6)');
        fg.addColorStop(1, 'rgba(255,180,72,0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(w * px, h * 0.39, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFE484';
        ctx.beginPath();
        ctx.ellipse(w * px, h * 0.4, 5, 11, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    }

    case 'vinyl-evening': {
      // Warm analog turntable corner with wood grain and soft lamp light
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#6E4C3B');
      bg.addColorStop(1, '#3D2920');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      // Warm pool of lamplight
      const lamp = ctx.createRadialGradient(w * 0.25, h * 0.2, 12, w * 0.45, h * 0.45, w * 0.72);
      lamp.addColorStop(0, 'rgba(255,214,158,0.52)');
      lamp.addColorStop(1, 'rgba(255,214,158,0)');
      ctx.fillStyle = lamp;
      ctx.fillRect(0, 0, w, h);
      // Plinth
      ctx.fillStyle = '#C9A782';
      ctx.beginPath();
      ctx.roundRect(w * 0.16, h * 0.24, w * 0.68, h * 0.56, 16);
      ctx.fill();
      // Vinyl disc
      const r = Math.min(w, h) * 0.24;
      const cx = w * 0.46;
      const cy = h * 0.52;
      ctx.fillStyle = '#18181A';
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      // Grooves
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1.5;
      for (let g = 0.42; g < 0.94; g += 0.08) {
        ctx.beginPath();
        ctx.arc(cx, cy, r * g, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Label
      ctx.fillStyle = '#D98C9B';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FAF5F0';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.06, 0, Math.PI * 2);
      ctx.fill();
      // Tonearm
      ctx.strokeStyle = '#DEDAD6';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(w * 0.74, h * 0.32);
      ctx.lineTo(w * 0.61, h * 0.56);
      ctx.stroke();
      break;
    }

    case 'lavender-road': {
      // Soft golden hour lavender rows vanishing to a sunlit hill
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.46);
      sky.addColorStop(0, '#E9C4B8');
      sky.addColorStop(0.6, '#F4DAC5');
      sky.addColorStop(1, '#F8EBD4');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h * 0.46);
      const field = ctx.createLinearGradient(0, h * 0.44, 0, h);
      field.addColorStop(0, '#A38BB5');
      field.addColorStop(1, '#5F4C75');
      ctx.fillStyle = field;
      ctx.fillRect(0, h * 0.44, w, h * 0.56);
      // Perspective rows
      for (let i = -5; i <= 5; i++) {
        ctx.strokeStyle = i % 2 === 0 ? '#7E6894' : '#B8A2C9';
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.moveTo(w * 0.5 + i * 8, h * 0.45);
        ctx.lineTo(w * 0.5 + i * 115, h);
        ctx.stroke();
      }
      drawBokeh(ctx, 18, w * 0.5, h * 0.46, 'rgba(255,234,190,0.45)', 33, 24, 70);
      break;
    }

    case 'bookshop-nook': {
      // Cozy sunlit reading nook with wooden shelves & stacked books
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#5A3E31');
      bg.addColorStop(1, '#3B2820');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      // Warm shelves
      const colors = ['#C98E7E', '#8A9E86', '#D9B982', '#95A2B8', '#E2CFC0', '#A4645B'];
      for (let row = 0; row < 4; row++) {
        const y = h * (0.12 + row * 0.22);
        ctx.fillStyle = '#2B1C16';
        ctx.fillRect(0, y + h * 0.17, w, 12);
        let x = 24;
        let idx = row * 5;
        while (x < w - 24) {
          const bw = 22 + ((idx * 17) % 24);
          const bh = h * (0.11 + ((idx * 11) % 6) * 0.01);
          ctx.fillStyle = colors[idx % colors.length];
          ctx.fillRect(x, y + h * 0.17 - bh, bw, bh);
          x += bw + 5;
          idx++;
        }
      }
      drawBokeh(ctx, 10, w, h, 'rgba(255,222,165,0.28)', 14, 48, 120);
      break;
    }

    case 'harbor-fireworks': {
      // Romantic dusk harbor reflecting pastel gold & rose fireworks
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
      sky.addColorStop(0, '#1B2240');
      sky.addColorStop(0.65, '#3E3960');
      sky.addColorStop(1, '#8C6B7C');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h * 0.62);
      const water = ctx.createLinearGradient(0, h * 0.62, 0, h);
      water.addColorStop(0, '#5B4D6E');
      water.addColorStop(1, '#191F36');
      ctx.fillStyle = water;
      ctx.fillRect(0, h * 0.62, w, h * 0.38);
      // Firework bursts
      const burst = (bx: number, by: number, rad: number, col: string) => {
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2;
          ctx.strokeStyle = col;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(bx + Math.cos(a) * rad * 0.25, by + Math.sin(a) * rad * 0.25);
          ctx.lineTo(bx + Math.cos(a) * rad, by + Math.sin(a) * rad);
          ctx.stroke();
        }
        drawBokeh(ctx, 3, bx, by, col, Math.round(bx), rad * 0.2, rad * 0.8);
      };
      burst(w * 0.35, h * 0.28, Math.min(w, h) * 0.14, 'rgba(255,214,158,0.85)');
      burst(w * 0.68, h * 0.22, Math.min(w, h) * 0.11, 'rgba(248,184,202,0.85)');
      drawBokeh(ctx, 18, w, h * 0.9, 'rgba(255,212,158,0.28)', 72, 10, 32);
      break;
    }

    case 'kitchen-baking': {
      // Sunlit pastry morning: dusted flour, bowls, warm terracotta mood
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#E8DAC8');
      bg.addColorStop(1, '#CBB196');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      // Flour dust cloud
      drawBokeh(ctx, 22, w * 0.5, h * 0.55, 'rgba(255,252,246,0.68)', 27, 22, 66);
      // Ceramic mixing bowl
      ctx.fillStyle = '#E8B8A2';
      ctx.beginPath();
      ctx.arc(w * 0.44, h * 0.52, Math.min(w, h) * 0.19, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FAF3E7';
      ctx.beginPath();
      ctx.arc(w * 0.44, h * 0.52, Math.min(w, h) * 0.15, 0, Math.PI * 2);
      ctx.fill();
      // Baking sheet with cookies
      ctx.fillStyle = '#6F6863';
      ctx.beginPath();
      ctx.roundRect(w * 0.58, h * 0.22, w * 0.34, h * 0.52, 10);
      ctx.fill();
      ctx.fillStyle = '#D19A66';
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 2; c++) {
          ctx.beginPath();
          ctx.arc(w * (0.68 + c * 0.14), h * (0.37 + r * 0.22), Math.min(w, h) * 0.05, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'train-window': {
      // Soft window looking out over rolling misty hills & golden track horizon
      ctx.fillStyle = '#4B3A33';
      ctx.fillRect(0, 0, w, h);
      const pad = Math.min(w, h) * 0.09;
      const sky = ctx.createLinearGradient(pad, pad, pad, h * 0.62);
      sky.addColorStop(0, '#96B5CC');
      sky.addColorStop(0.65, '#E4D4CE');
      sky.addColorStop(1, '#F6DFC2');
      ctx.fillStyle = sky;
      ctx.fillRect(pad, pad, w - pad * 2, h - pad * 2);
      // Hills
      ctx.fillStyle = '#9BA89E';
      ctx.beginPath();
      ctx.moveTo(pad, h - pad);
      ctx.quadraticCurveTo(w * 0.38, h * 0.46, w - pad, h * 0.64);
      ctx.lineTo(w - pad, h - pad);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#6E8272';
      ctx.beginPath();
      ctx.moveTo(pad, h - pad);
      ctx.quadraticCurveTo(w * 0.6, h * 0.56, w - pad, h * 0.72);
      ctx.lineTo(w - pad, h - pad);
      ctx.closePath();
      ctx.fill();
      // Window reflection
      ctx.fillStyle = 'rgba(255,250,240,0.16)';
      ctx.beginPath();
      ctx.moveTo(pad + 40, pad);
      ctx.lineTo(pad + 140, pad);
      ctx.lineTo(pad, h * 0.65);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'bouquet-table':
    default: {
      // Romantic wildflower bouquet in glass vase by a cream wall
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#F7ECEC');
      bg.addColorStop(0.72, '#EEE0DE');
      bg.addColorStop(1, '#D6C2B5');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      drawBokeh(ctx, 10, w * 0.35, h * 0.3, 'rgba(255,250,240,0.6)', 5, 42, 95);
      // Glass vase
      ctx.fillStyle = 'rgba(210,224,230,0.65)';
      ctx.beginPath();
      ctx.moveTo(w * 0.42, h * 0.52);
      ctx.quadraticCurveTo(w * 0.34, h * 0.76, w * 0.42, h * 0.85);
      ctx.lineTo(w * 0.58, h * 0.85);
      ctx.quadraticCurveTo(w * 0.66, h * 0.76, w * 0.58, h * 0.52);
      ctx.closePath();
      ctx.fill();
      // Stems
      ctx.strokeStyle = '#6B8562';
      ctx.lineWidth = 4;
      [-0.08, -0.04, 0, 0.04, 0.08].forEach((dx) => {
        ctx.beginPath();
        ctx.moveTo(w * (0.5 + dx * 0.4), h * 0.82);
        ctx.lineTo(w * (0.5 + dx * 2.2), h * 0.32);
        ctx.stroke();
      });
      // Soft blooms
      const blooms = [
        [0.42, 0.32, '#E6A8BA', 32],
        [0.54, 0.28, '#F5CAD6', 36],
        [0.62, 0.38, '#E6C28E', 26],
        [0.36, 0.42, '#FAF2EC', 28],
        [0.49, 0.42, '#D98EA4', 30],
      ] as const;
      blooms.forEach(([bx, by, col, r]) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(w * bx, h * by, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,248,225,0.6)';
        ctx.beginPath();
        ctx.arc(w * bx - r * 0.2, h * by - r * 0.2, r * 0.38, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    }
  }

  addFilmGrain(ctx, w, h, 10);
  addSoftVignette(ctx, w, h, 0.22);

  const url = canvas.toDataURL('image/jpeg', 0.88);
  ARTWORK_CACHE.set(cacheKey, url);
  return url;
}

export const ARTWORK_CATALOG: ArtworkMeta[] = [
  { key: 'coastal-tide', aspectRatio: 4 / 3 },
  { key: 'city-walk-golden', aspectRatio: 4 / 5 },
  { key: 'cherry-blossom', aspectRatio: 4 / 3 },
  { key: 'candlelit-dinner', aspectRatio: 4 / 3 },
  { key: 'sunday-coffee', aspectRatio: 1 },
  { key: 'mountain-sunset', aspectRatio: 16 / 10 },
  { key: 'starry-rooftop', aspectRatio: 4 / 3 },
  { key: 'picnic-meadow', aspectRatio: 4 / 3 },
  { key: 'greenhouse-light', aspectRatio: 4 / 5 },
  { key: 'rainy-window', aspectRatio: 4 / 5 },
  { key: 'birthday-candles', aspectRatio: 1 },
  { key: 'vinyl-evening', aspectRatio: 1 },
  { key: 'lavender-road', aspectRatio: 16 / 10 },
  { key: 'bookshop-nook', aspectRatio: 4 / 5 },
  { key: 'harbor-fireworks', aspectRatio: 16 / 10 },
  { key: 'kitchen-baking', aspectRatio: 1 },
  { key: 'train-window', aspectRatio: 4 / 3 },
  { key: 'bouquet-table', aspectRatio: 4 / 5 },
];
