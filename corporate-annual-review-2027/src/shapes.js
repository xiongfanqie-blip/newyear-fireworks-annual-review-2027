/**
 * Shape Typography, 2027 Chibi Lambs & Sky Ladder Geometry
 *
 * Screen-top-down normalized coordinates (sx, sy):
 *   - sx in [0..1] left to right (0.5 is horizontal center)
 *   - sy in [0..1] top to bottom (0.0 is top edge, 0.750 is shoreline waterline)
 *   - 16:9 aspect ratio is used for geometric rotations and aspect-uniform normals.
 *
 * All randomness uses deterministic mulberry32(seed) — never Math.random().
 */

const ASPECT_16_9 = 16 / 9;

/**
 * Deterministic 32-bit PRNG (Mulberry32).
 * @param {number} seed
 * @returns {() => number}
 */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Create an offscreen 2D canvas compatible with DOM browsers and workers.
 * @param {number} width
 * @param {number} height
 * @returns {HTMLCanvasElement|OffscreenCanvas}
 */
function createOffscreenCanvas(width, height) {
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(width, height);
  }
  throw new Error('Offscreen 2D canvas is unavailable in this environment.');
}

/**
 * Deterministic Fisher-Yates shuffle in-place.
 * @template T
 * @param {T[]} arr
 * @param {() => number} rng
 * @returns {T[]}
 */
function shuffleInPlace(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Extract ink pixels from a canvas and classify into edge vs interior fill.
 * @param {HTMLCanvasElement|OffscreenCanvas} canvas
 * @param {object} [opts]
 * @param {number} [opts.alphaThreshold=80]
 * @param {number} [opts.edgeRadius=2]
 * @param {number} [opts.neighborThreshold=65]
 */
function analyzeCanvasMask(canvas, opts = {}) {
  const {
    alphaThreshold = 80,
    edgeRadius = 2,
    neighborThreshold = 65,
  } = opts;

  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const data = ctx.getImageData(0, 0, w, h).data;

  const edges = [];
  const fills = [];
  let minX = w;
  let maxX = -1;
  let minY = h;
  let maxY = -1;

  for (let y = 0; y < h; y++) {
    const rowOffset = y * w;
    for (let x = 0; x < w; x++) {
      const a = data[(rowOffset + x) * 4 + 3];
      if (a < alphaThreshold) continue;

      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      let isEdge = false;
      for (let dy = -edgeRadius; dy <= edgeRadius && !isEdge; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) {
          isEdge = true;
          break;
        }
        const nRow = ny * w;
        for (let dx = -edgeRadius; dx <= edgeRadius; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= w || data[(nRow + nx) * 4 + 3] < neighborThreshold) {
            isEdge = true;
            break;
          }
        }
      }

      if (isEdge) {
        edges.push({ x, y });
      } else {
        fills.push({ x, y });
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    minX = 0;
    maxX = w - 1;
    minY = 0;
    maxY = h - 1;
  }

  return {
    width: w,
    height: h,
    minX,
    maxX,
    minY,
    maxY,
    edges,
    fills,
  };
}

/**
 * Sample an exact target number of well-distributed points from pixel candidates
 * using spatial-grid thinning followed by deterministic top-up.
 * @param {Array<{x:number,y:number}>} candidates
 * @param {number} targetCount
 * @param {() => number} rng
 * @param {number} [jitterPx=0.8]
 */
function sampleWellDistributed(candidates, targetCount, rng, jitterPx = 0.8) {
  if (candidates.length === 0 || targetCount <= 0) return [];

  const pool = candidates.slice();
  shuffleInPlace(pool, rng);

  const cellSize = Math.max(1.25, Math.sqrt(pool.length / targetCount) * 0.92);
  const occupied = new Set();
  const selected = [];
  const overflow = [];

  for (let i = 0; i < pool.length; i++) {
    const p = pool[i];
    const key = `${Math.floor(p.x / cellSize)},${Math.floor(p.y / cellSize)}`;
    if (!occupied.has(key)) {
      occupied.add(key);
      selected.push({
        x: p.x + (rng() - 0.5) * jitterPx,
        y: p.y + (rng() - 0.5) * jitterPx,
      });
      if (selected.length >= targetCount) break;
    } else {
      overflow.push(p);
    }
  }

  let ovIdx = 0;
  while (selected.length < targetCount && ovIdx < overflow.length) {
    const p = overflow[ovIdx++];
    selected.push({
      x: p.x + (rng() - 0.5) * jitterPx * 1.25,
      y: p.y + (rng() - 0.5) * jitterPx * 1.25,
    });
  }

  // If the rendered shape had fewer raw pixels than targetCount, resample with micro-jitter.
  let wrapIdx = 0;
  while (selected.length < targetCount) {
    const p = pool[wrapIdx % pool.length];
    wrapIdx++;
    selected.push({
      x: p.x + (rng() - 0.5) * (jitterPx * 1.8 + 0.9),
      y: p.y + (rng() - 0.5) * (jitterPx * 1.8 + 0.9),
    });
  }

  return selected;
}

const DISPLAY_SERIF_FONT = 'Georgia, "Times New Roman", serif';
const CALLIGRAPHY_SERIF_FONT = '"STKaiti", "KaiTi", "Songti SC", "SimSun", serif';
const SOLID_MASK_OPTS = {
  alphaThreshold: 80,
  edgeRadius: 2,
  neighborThreshold: 65,
};
const SNOW_LAKE_PEARL_WHITE = [1.92, 1.85, 1.76];
const SNOW_LAKE_CHAMPAGNE_GOLD = [1.98, 1.68, 1.16];
const SNOW_LAKE_SAKURA_ROSE = [1.96, 1.46, 1.66];
const CLASSIC_GOLD_CORE = [2.35, 1.42, 0.34];

function mixHdrTriple(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

/**
 * Clamp peak HDR channel of a palette RGB triple so solid gold typography stays noble and crisp.
 * @param {number[]|null|undefined} rgb
 * @param {number[]} fallback
 * @param {number} maxPeak
 * @returns {[number, number, number]}
 */
function toneDownHdrColor(rgb, fallback, maxPeak) {
  if (!Array.isArray(rgb) || rgb.length < 3) {
    return [fallback[0], fallback[1], fallback[2]];
  }
  const peak = Math.max(rgb[0], rgb[1], rgb[2], 0.001);
  if (peak <= maxPeak) {
    return [rgb[0], rgb[1], rgb[2]];
  }
  const s = maxPeak / peak;
  return [rgb[0] * s, rgb[1] * s, rgb[2] * s];
}

/**
 * Check whether a text palette overrides the default classic gold preset.
 * @param {object|null|undefined} palette
 * @returns {boolean}
 */
function isNonClassicPalette(palette) {
  const gc = palette?.goldCore;
  if (!Array.isArray(gc) || gc.length < 3) return false;
  return (
    Math.abs(gc[0] - CLASSIC_GOLD_CORE[0]) > 0.02 ||
    Math.abs(gc[1] - CLASSIC_GOLD_CORE[1]) > 0.02 ||
    Math.abs(gc[2] - CLASSIC_GOLD_CORE[2]) > 0.02
  );
}

/**
 * Fast jittered blue-noise grid sampling directly over canvas alpha pixels (zero Set overhead).
 * Returns exact `targetTotal` points along with tight ink bounds.
 * @param {HTMLCanvasElement|OffscreenCanvas} canvas
 * @param {number} targetTotal
 * @param {() => number} rng
 * @param {number} [alphaThreshold=80]
 */
function sampleCanvasBlueNoisePoints(canvas, targetTotal, rng, alphaThreshold = 80) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const imgData = ctx.getImageData(0, 0, w, h).data;

  let minX = w;
  let maxX = -1;
  let minY = h;
  let maxY = -1;
  let totalInk = 0;

  for (let y = 0; y < h; y++) {
    const rowOffset = y * w;
    for (let x = 0; x < w; x++) {
      if (imgData[(rowOffset + x) * 4 + 3] >= alphaThreshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        totalInk++;
      }
    }
  }

  if (totalInk === 0 || targetTotal <= 0) {
    return {
      points: [],
      minX: 0,
      maxX: w - 1,
      minY: 0,
      maxY: h - 1,
    };
  }

  const stride = Math.max(0.85, Math.sqrt(totalInk / targetTotal));
  const points = [];

  for (let fy = minY; fy <= maxY; fy += stride) {
    for (let fx = minX; fx <= maxX; fx += stride) {
      const jx = fx + (rng() - 0.5) * stride * 0.9;
      const jy = fy + (rng() - 0.5) * stride * 0.9;
      const px = Math.max(0, Math.min(w - 1, Math.round(jx)));
      const py = Math.max(0, Math.min(h - 1, Math.round(jy)));
      if (imgData[(py * w + px) * 4 + 3] >= alphaThreshold) {
        points.push({ x: jx, y: jy });
      }
    }
  }

  if (points.length > targetTotal) {
    shuffleInPlace(points, rng);
    points.length = targetTotal;
  } else if (points.length < targetTotal) {
    const inkIndices = [];
    for (let y = minY; y <= maxY; y++) {
      const rowOffset = y * w;
      for (let x = minX; x <= maxX; x++) {
        const idx = rowOffset + x;
        if (imgData[idx * 4 + 3] >= alphaThreshold) {
          inkIndices.push(idx);
        }
      }
    }
    const inkLen = inkIndices.length;
    while (points.length < targetTotal && inkLen > 0) {
      const flatIdx = inkIndices[Math.floor(rng() * inkLen)];
      const px = flatIdx % w;
      const py = (flatIdx / w) | 0;
      points.push({
        x: px + (rng() - 0.5) * 0.9,
        y: py + (rng() - 0.5) * 0.9,
      });
    }
  }

  return { points, minX, maxX, minY, maxY };
}

/**
 * Compute snow-lake-2027 luxury diamond-dust particle props:
 * - 54% pearlescent champagne-white, 30% warm champagne-gold, 16% sakura rose-diamond
 * - Power-law diamond-dust size distribution (85% fine velvet sand, 15% faceted glint stars)
 * - Blends 25% of custom non-classic palette.goldCore when provided
 * @param {() => number} rng
 * @param {object|null} [palette=null]
 */
function sampleSolidSparkStyle(rng, palette = null) {
  const u = rng();
  let color;
  if (u < 0.54) {
    color = [SNOW_LAKE_PEARL_WHITE[0], SNOW_LAKE_PEARL_WHITE[1], SNOW_LAKE_PEARL_WHITE[2]];
  } else if (u < 0.84) {
    color = [SNOW_LAKE_CHAMPAGNE_GOLD[0], SNOW_LAKE_CHAMPAGNE_GOLD[1], SNOW_LAKE_CHAMPAGNE_GOLD[2]];
  } else {
    color = [SNOW_LAKE_SAKURA_ROSE[0], SNOW_LAKE_SAKURA_ROSE[1], SNOW_LAKE_SAKURA_ROSE[2]];
  }

  if (isNonClassicPalette(palette)) {
    const customGold = toneDownHdrColor(palette.goldCore, color, 2.08);
    color = mixHdrTriple(color, customGold, 0.25);
  }

  const sizeScale = 0.44 + Math.pow(rng(), 2.8) * 1.42;
  return { color, sizeScale };
}

/**
 * 1. Sample bold classic serif countdown digit ("3", "2", "1") into ~9,500 ultra-fine
 *    pearlescent diamond-stardust points with a subtle 4% outer halo stardust aura.
 *
 * Mapped to screen center: sy in [0.13..0.53], clampedW up to 0.24.
 * @param {string|number} digitStr
 * @returns {Array<{sx:number, sy:number, role:'edge'|'fill', color:[number,number,number], sizeScale:number, delay:number, strokeDelay:number}>}
 */
export function sampleCountdownDigit(digitStr) {
  const str = String(digitStr ?? '3').trim() || '3';
  const seed = 104729 + str.charCodeAt(0) * 977;
  const rng = mulberry32(seed);

  const size = 480;
  const canvas = createOffscreenCanvas(size, size);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  ctx.font = `bold 320px ${DISPLAY_SERIF_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(str, size * 0.5, size * 0.52);

  const targetTotal = 9500;
  const { points: solidPts, minX, maxX, minY, maxY } = sampleCanvasBlueNoisePoints(
    canvas,
    targetTotal,
    rng,
    SOLID_MASK_OPTS.alphaThreshold
  );

  const inkW = Math.max(1, maxX - minX);
  const inkH = Math.max(1, maxY - minY);
  const syMin = 0.13;
  const syMax = 0.53;
  const targetH = syMax - syMin; // 0.40
  const naturalW = (targetH * (inkW / inkH)) / ASPECT_16_9;
  const clampedW = Math.min(0.24, Math.max(0.10, naturalW * 1.06));
  const sxStart = 0.5 - clampedW * 0.5;

  const points = [];
  for (const pt of solidPts) {
    const nx = (pt.x - minX) / inkW;
    const ny = (pt.y - minY) / inkH;
    const isHalo = rng() < 0.04;
    const scatterY = isHalo ? 0.0045 : 0.0008;
    const gx = (rng() + rng() - 1.0) * (scatterY / ASPECT_16_9);
    const gy = (rng() + rng() - 1.0) * scatterY;
    const sx = sxStart + nx * clampedW + gx;
    const sy = syMin + ny * targetH + gy;

    const style = sampleSolidSparkStyle(rng, null);
    const sizeScale = isHalo ? 0.45 : style.sizeScale;
    const delay = rng() * 0.08;

    points.push({
      sx,
      sy,
      role: 'fill',
      color: style.color,
      sizeScale,
      delay,
      strokeDelay: delay,
    });
  }

  return points;
}

/**
 * 2. Sample bold classic serif diamond-stardust display banner (default "2027", ~15,000 points;
 *    custom banners 10,000..16,000 points) mapped inside sx in [0.24..0.76], sy in [0.06..0.285].
 *
 * @param {string} [text='2027']
 * @param {object|null} [palette=null]
 * @returns {Array<{sx:number, sy:number, role:'edge'|'fill', color:[number,number,number], sizeScale:number, delay:number, strokeDelay:number}>}
 */
export function sample2027Banner(text = '2027', palette = null) {
  const str = text === null || text === undefined ? '2027' : String(text).trim();
  if (!str) return [];
  const isClassic = str === '2027';

  let seed = 20270101;
  if (!isClassic) {
    for (let i = 0; i < str.length; i++) {
      seed = (Math.imul(seed, 31) + str.charCodeAt(i)) >>> 0;
    }
  }
  const rng = mulberry32(seed);

  const w = 1400;
  const h = 420;
  const canvas = createOffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';

  if (isClassic) {
    ctx.font = `bold 255px ${DISPLAY_SERIF_FONT}`;
    const digits = ['2', '0', '2', '7'];
    const xCenters = [225, 540, 860, 1175];
    for (let i = 0; i < digits.length; i++) {
      ctx.fillText(digits[i], xCenters[i], h * 0.52);
    }
  } else {
    const hasCJK = /[\u4e00-\u9fff]/.test(str);
    const fontFamily = hasCJK ? CALLIGRAPHY_SERIF_FONT : DISPLAY_SERIF_FONT;
    const chars = Array.from(str);
    let fontSize = hasCJK ? 235 : 245;

    const measureTotalWidth = (fs) => {
      ctx.font = `bold ${fs}px ${fontFamily}`;
      const extraGap = fs * (hasCJK ? 0.16 : 0.10);
      let sum = 0;
      for (let i = 0; i < chars.length; i++) {
        sum += Math.max(fs * 0.28, ctx.measureText(chars[i]).width);
        if (i < chars.length - 1) sum += extraGap;
      }
      return { sum, extraGap };
    };

    const maxCanvasW = w * 0.88;
    let layout = measureTotalWidth(fontSize);
    if (layout.sum > maxCanvasW) {
      fontSize = Math.max(84, Math.floor(fontSize * (maxCanvasW / layout.sum)));
      layout = measureTotalWidth(fontSize);
    }

    ctx.font = `bold ${fontSize}px ${fontFamily}`;
    if (hasCJK) {
      ctx.lineWidth = 4;
    }
    let cursorX = w * 0.5 - layout.sum * 0.5;
    for (let i = 0; i < chars.length; i++) {
      const cw = Math.max(fontSize * 0.28, ctx.measureText(chars[i]).width);
      const cx = cursorX + cw * 0.5;
      if (hasCJK) {
        ctx.strokeText(chars[i], cx, h * 0.52);
      }
      ctx.fillText(chars[i], cx, h * 0.52);
      cursorX += cw + layout.extraGap;
    }
  }

  const charCount = Array.from(str).length;
  const targetTotal = isClassic
    ? 15000
    : Math.min(16000, Math.max(10000, 10500 + charCount * 850));

  const { points: solidPts, minX, maxX, minY, maxY } = sampleCanvasBlueNoisePoints(
    canvas,
    targetTotal,
    rng,
    SOLID_MASK_OPTS.alphaThreshold
  );

  const inkW = Math.max(1, maxX - minX);
  const inkH = Math.max(1, maxY - minY);

  let sxMin;
  let sxSpan;
  let syMin;
  let sySpan;

  if (isClassic) {
    sxMin = 0.24;
    sxSpan = 0.76 - 0.24; // 0.52
    syMin = 0.06;
    sySpan = 0.285 - 0.06; // 0.225
  } else {
    const maxSxSpan = 0.76 - 0.24; // 0.52
    const maxSySpan = 0.285 - 0.06; // 0.225
    const naturalW = (maxSySpan * (inkW / inkH)) / ASPECT_16_9;
    if (naturalW <= maxSxSpan) {
      sxSpan = Math.max(0.18, naturalW);
      sySpan = maxSySpan;
    } else {
      sxSpan = maxSxSpan;
      sySpan = Math.max(0.11, maxSySpan * (maxSxSpan / naturalW));
    }
    sxMin = 0.5 - sxSpan * 0.5;
    syMin = 0.06 + (maxSySpan - sySpan) * 0.5;
  }

  const points = [];
  for (const pt of solidPts) {
    const nx = (pt.x - minX) / inkW;
    const ny = (pt.y - minY) / inkH;
    const isHalo = rng() < 0.04;
    const scatterY = isHalo ? 0.0045 : 0.0008;
    const gx = (rng() + rng() - 1.0) * (scatterY / ASPECT_16_9);
    const gy = (rng() + rng() - 1.0) * scatterY;
    const sx = sxMin + nx * sxSpan + gx;
    const sy = syMin + ny * sySpan + gy;

    const style = sampleSolidSparkStyle(rng, palette);
    const sizeScale = isHalo ? 0.45 : style.sizeScale;
    const delay = nx * 0.06 + rng() * 0.05;

    points.push({
      sx,
      sy,
      role: 'fill',
      color: style.color,
      sizeScale,
      delay,
      strokeDelay: delay,
    });
  }

  return points;
}

/**
 * Render and sample a single calligraphic glyph as crisp high-density diamond-stardust KaiTi strokes
 * using a fast jittered blue-noise grid across all inked pixels (fillText + subtle lineWidth=4 strokeText).
 *
 * @param {object} cfg
 */
function sampleSingleGlyphSolid(cfg) {
  const {
    ch,
    seed,
    targetH,
    maxCharW,
    syCenter,
    sxCenter,
    palette = null,
    targetPoints = 3000,
    delayOffset = 0,
    delaySpan = 0.28,
    minWidthScale = 0.78,
    scatterY = 0.0005,
  } = cfg;

  const rng = mulberry32(seed);
  const size = 360;
  const canvas = createOffscreenCanvas(size, size);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  ctx.font = `bold 250px ${CALLIGRAPHY_SERIF_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  // Subtle 4px stroke keeps thin KaiTi hairlines sturdy and cleanly readable
  ctx.lineWidth = 4;

  ctx.strokeText(ch, size * 0.5, size * 0.52);
  ctx.fillText(ch, size * 0.5, size * 0.52);

  const isPunct = /^[，。！？、,.!?:;·\-—~]$/.test(ch);
  const effectiveTarget = isPunct
    ? Math.max(120, Math.min(320, Math.round(targetPoints * 0.12)))
    : targetPoints;

  const { points: gridPts, minX, maxX, minY, maxY } = sampleCanvasBlueNoisePoints(
    canvas,
    effectiveTarget,
    rng,
    SOLID_MASK_OPTS.alphaThreshold
  );

  const inkW = Math.max(1, maxX - minX);
  const inkH = Math.max(1, maxY - minY);
  const naturalW = (targetH * (inkW / inkH)) / ASPECT_16_9;
  const minW = isPunct ? 0.008 : Math.min(maxCharW * minWidthScale, naturalW);
  const charW = Math.min(maxCharW, Math.max(minW, naturalW));

  const sxStart = sxCenter - charW * 0.5;
  const syMin = syCenter - targetH * 0.5;

  const points = [];
  for (const pt of gridPts) {
    const nx = Math.max(0, Math.min(1, (pt.x - minX) / inkW));
    const ny = Math.max(0, Math.min(1, (pt.y - minY) / inkH));
    const gx = (rng() + rng() - 1.0) * (scatterY / ASPECT_16_9);
    const gy = (rng() + rng() - 1.0) * scatterY;
    const sx = sxStart + nx * charW + gx;
    const sy = syMin + ny * targetH + gy;

    const { color, sizeScale } = sampleSolidSparkStyle(rng, palette);
    const strokeDelay = delayOffset + Math.max(
      0,
      Math.min(delaySpan, (nx * 0.55 + ny * 0.45) * delaySpan)
    );

    points.push({
      sx,
      sy,
      role: 'fill',
      color,
      sizeScale,
      strokeDelay,
      delay: strokeDelay,
    });
  }

  return { points, charW };
}

/**
 * 3. Sample 1–10 greeting characters individually below the banner (syCenter = 0.365, targetH = 0.158)
 *    using crisp high-density diamond-stardust KaiTi calligraphy strokes (3,000/char for <=5 chars,
 *    2,000/char for 6–10 chars).
 *
 * @param {string} [text='新年快乐']
 * @param {object|null} [palette=null]
 * @returns {Array<Array<{sx:number, sy:number, role:'edge'|'fill', color:[number,number,number], sizeScale:number, strokeDelay:number, delay:number}>>}
 */
export function sampleGreetingChars(text = '新年快乐', palette = null) {
  const raw = text === null || text === undefined ? '新年快乐' : String(text);
  const cleaned = raw.replace(/\s+/g, '');
  if (!cleaned) return [];
  const chars = Array.from(cleaned).slice(0, 10);
  const count = chars.length;

  let sxCenters;
  let maxCharW;
  let targetH;
  if (count === 4) {
    sxCenters = [0.31, 0.436, 0.564, 0.69];
    maxCharW = 0.115;
    targetH = 0.158;
  } else {
    const step = count <= 1 ? 0 : Math.min(0.126, 0.74 / Math.max(1, count - 1));
    sxCenters = chars.map((_, i) => 0.5 + (i - (count - 1) * 0.5) * step);
    maxCharW = count <= 1 ? 0.115 : Math.min(0.115, step * 0.80);
    targetH = count <= 4 ? 0.158 : count === 5 ? 0.138 : Math.max(0.088, 0.158 * (step / 0.122));
  }

  const syCenter = 0.365;
  const coreTarget = count <= 5 ? 3000 : 2000;

  return chars.map((ch, idx) => {
    const { points } = sampleSingleGlyphSolid({
      ch,
      seed: 88002027 + idx * 4099 + ch.charCodeAt(0) * 131,
      targetH,
      maxCharW,
      syCenter,
      sxCenter: sxCenters[idx],
      palette,
      targetPoints: coreTarget,
      delayOffset: 0,
      delaySpan: 0.32,
      scatterY: 0.0005,
    });
    return points;
  });
}

const CORPORATE_SANS_FONT = '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif';
const CORPORATE_KPI_FONT = '"DIN Alternate", "Arial Black", "Microsoft YaHei", "PingFang SC", sans-serif';

function hashStringSeed(baseSeed, str) {
  let seed = baseSeed >>> 0;
  for (let i = 0; i < str.length; i++) {
    seed = (Math.imul(seed, 31) + str.charCodeAt(i)) >>> 0;
  }
  return seed;
}

function fitCanvasBoundsToScreen(inkW, inkH, maxSxSpan, maxSySpan, centerSy, centerSx = 0.5) {
  const safeW = Math.max(1, inkW);
  const safeH = Math.max(1, inkH);
  const naturalW = (maxSySpan * (safeW / safeH)) / ASPECT_16_9;

  let sxSpan;
  let sySpan;
  if (naturalW <= maxSxSpan) {
    sxSpan = Math.max(0.12, naturalW);
    sySpan = maxSySpan;
  } else {
    sxSpan = maxSxSpan;
    sySpan = Math.max(0.06, maxSySpan * (maxSxSpan / naturalW));
  }

  return {
    sxMin: centerSx - sxSpan * 0.5,
    sxSpan,
    syMin: centerSy - sySpan * 0.5,
    sySpan,
  };
}

function drawSpacedSansText(ctx, text, cx, cy, fontWeight, fontSize, fontFamily, maxWidth, trackRatio = 0.04) {
  const chars = Array.from(text);
  if (chars.length === 0) return { fontSize, height: 0 };

  let fs = fontSize;
  const measureLine = (size) => {
    ctx.font = `${fontWeight} ${size}px ${fontFamily}`;
    const gap = size * trackRatio;
    let total = 0;
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      const cw = ch === ' ' ? size * 0.34 : ctx.measureText(ch).width;
      total += cw;
      if (i < chars.length - 1) total += gap;
    }
    return { total, gap };
  };

  let layout = measureLine(fs);
  if (layout.total > maxWidth && layout.total > 0) {
    fs = Math.max(24, Math.floor(fs * (maxWidth / layout.total)));
    layout = measureLine(fs);
  }

  ctx.font = `${fontWeight} ${fs}px ${fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let cursorX = cx - layout.total * 0.5;
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const cw = ch === ' ' ? fs * 0.34 : ctx.measureText(ch).width;
    if (ch !== ' ') {
      ctx.fillText(ch, cursorX + cw * 0.5, cy);
    }
    cursorX += cw + layout.gap;
  }

  return { fontSize: fs, height: fs };
}

function rgbBytesToVividHdr(rByte, gByte, bByte, styleColor) {
  const r = rByte / 255;
  const g = gByte / 255;
  const b = bByte / 255;
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);

  // Dark silhouette upload: fall back to luxury diamond-stardust palette so logo never vanishes
  if (maxC < 0.08) {
    return styleColor;
  }

  const sat = (maxC - minC) / maxC;
  let hdr;
  if (sat < 0.12) {
    const lum = 1.65 + maxC * 0.35;
    hdr = [lum * 0.98, lum, lum * 1.04];
  } else {
    const exp = 1.0 + 0.35 * sat;
    const gain = 1.48 + 0.58 * maxC; // 1.48 .. 2.06 HDR range
    hdr = [
      Math.max(0.16, Math.pow(r / maxC, exp) * gain),
      Math.max(0.16, Math.pow(g / maxC, exp) * gain),
      Math.max(0.16, Math.pow(b / maxC, exp) * gain),
    ];
  }

  // Gently blend with champagne diamond sparkle for cohesive firework glow
  const champagne = [SNOW_LAKE_CHAMPAGNE_GOLD[0], SNOW_LAKE_CHAMPAGNE_GOLD[1], SNOW_LAKE_CHAMPAGNE_GOLD[2]];
  return mixHdrTriple(hdr, champagne, 0.22);
}

/**
 * Sample a crisp corporate headline and optional subtitle in high-density blue-noise diamond stardust.
 *
 * @param {string} title
 * @param {string} [subtitle='']
 * @param {object|null} [palette=null]
 * @param {object} [opts={}]
 * @returns {Array<{sx:number, sy:number, role:'fill', color:[number,number,number], sizeScale:number, delay:number, strokeDelay:number}>}
 */
export function sampleCorporateTitle(title, subtitle = '', palette = null, opts = {}) {
  const mainStr = String(title ?? '').trim();
  const subStr = String(subtitle ?? '').trim();
  if (!mainStr && !subStr) return [];

  const seed = hashStringSeed(20270801, `${mainStr}|${subStr}`);
  const rng = mulberry32(seed);

  const w = 1400;
  const h = 520;
  const canvas = createOffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#ffffff';

  let titleFontSize = 160;
  if (mainStr && subStr) {
    const fitted = drawSpacedSansText(
      ctx,
      mainStr,
      w * 0.5,
      h * 0.34,
      '700',
      160,
      CORPORATE_SANS_FONT,
      w * 0.88,
      0.10
    );
    titleFontSize = fitted.fontSize;
    drawSpacedSansText(
      ctx,
      subStr,
      w * 0.5,
      h * 0.74,
      '600',
      74,
      CORPORATE_SANS_FONT,
      w * 0.86,
      0.14
    );
  } else {
    const singleStr = mainStr || subStr;
    const fitted = drawSpacedSansText(
      ctx,
      singleStr,
      w * 0.5,
      h * 0.50,
      mainStr ? '700' : '600',
      mainStr ? 176 : 104,
      CORPORATE_SANS_FONT,
      w * 0.88,
      mainStr ? 0.10 : 0.14
    );
    titleFontSize = fitted.fontSize;
  }

  const targetTotal = Math.max(15000, opts.targetTotal ?? 18000);
  const { points: solidPts, minX, maxX, minY, maxY } = sampleCanvasBlueNoisePoints(
    canvas,
    targetTotal,
    rng,
    132
  );

  const inkW = Math.max(1, maxX - minX);
  const inkH = Math.max(1, maxY - minY);
  const centerSy = opts.centerSy ?? 0.24;
  const baseTitleH = opts.height ?? 0.14;
  const maxWidth = opts.maxWidth ?? 0.78;
  const maxSySpan =
    mainStr && subStr
      ? Math.min(0.28, baseTitleH * (inkH / Math.max(40, titleFontSize * 0.92)))
      : baseTitleH;

  const { sxMin, sxSpan, syMin, sySpan } = fitCanvasBoundsToScreen(
    inkW,
    inkH,
    maxWidth,
    maxSySpan,
    centerSy,
    0.5
  );

  const subLineCutoffY = mainStr && subStr ? h * 0.55 : h + 1;
  const points = [];
  for (const pt of solidPts) {
    const nx = (pt.x - minX) / inkW;
    const ny = (pt.y - minY) / inkH;
    const isSubLine = pt.y >= subLineCutoffY;
    const isHalo = !isSubLine && rng() < 0.015;
    const scatterY = isHalo ? 0.0026 : 0.00020;
    const gx = (rng() + rng() - 1.0) * (scatterY / ASPECT_16_9);
    const gy = (rng() + rng() - 1.0) * scatterY;
    const sx = sxMin + nx * sxSpan + gx;
    const sy = syMin + ny * sySpan + gy;

    const style = sampleSolidSparkStyle(rng, palette);
    const sizeScale = isHalo
      ? 0.40
      : isSubLine
        ? style.sizeScale * 0.62
        : style.sizeScale * 0.78;
    const delay = nx * 0.07 + rng() * 0.045;

    points.push({
      sx,
      sy,
      role: 'fill',
      color: style.color,
      sizeScale,
      delay,
      strokeDelay: delay,
    });
  }

  return points;
}

/**
 * Sample a 3-tier corporate KPI display (label / hero metric / sub-caption)
 * into ~13,500 diamond-stardust points mapped to sy in [0.13..0.46].
 *
 * @param {string} label
 * @param {string} valueText
 * @param {string} [subText='']
 * @param {object|null} [palette=null]
 * @param {object} [opts={}]
 * @returns {Array<{sx:number, sy:number, role:'fill', color:[number,number,number], sizeScale:number, delay:number, strokeDelay:number}>}
 */
export function sampleCorporateMetric(label, valueText, subText = '', palette = null, opts = {}) {
  const topStr = String(label ?? '').trim();
  const valStr = String(valueText ?? '').trim();
  const botStr = String(subText ?? '').trim();
  if (!topStr && !valStr && !botStr) return [];

  const seed = hashStringSeed(20270802, `${topStr}|${valStr}|${botStr}`);
  const rng = mulberry32(seed);

  const w = 1400;
  const h = 560;
  const canvas = createOffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (topStr) {
    drawSpacedSansText(ctx, topStr, w * 0.5, 86, '700', 68, CORPORATE_SANS_FONT, w * 0.86, 0.14);
  }

  let valBandMinY = 175;
  let valBandMaxY = 385;
  if (valStr) {
    let valFontSize = 186;
    ctx.font = `700 ${valFontSize}px ${CORPORATE_KPI_FONT}`;
    const measuredW = ctx.measureText(valStr).width;
    const maxValW = w * 0.86;
    if (measuredW > maxValW && measuredW > 0) {
      valFontSize = Math.max(72, Math.floor(valFontSize * (maxValW / measuredW)));
    }
    const valCy = topStr && botStr ? 280 : topStr ? 320 : botStr ? 235 : 280;
    ctx.font = `700 ${valFontSize}px ${CORPORATE_KPI_FONT}`;
    ctx.fillText(valStr, w * 0.5, valCy);
    valBandMinY = valCy - valFontSize * 0.56;
    valBandMaxY = valCy + valFontSize * 0.56;
  }

  if (botStr) {
    drawSpacedSansText(ctx, botStr, w * 0.5, 474, '600', 60, CORPORATE_SANS_FONT, w * 0.88, 0.13);
  }

  const targetTotal = Math.max(15000, opts.targetTotal ?? 18000);
  const { points: solidPts, minX, maxX, minY, maxY } = sampleCanvasBlueNoisePoints(
    canvas,
    targetTotal,
    rng,
    132
  );

  const inkW = Math.max(1, maxX - minX);
  const inkH = Math.max(1, maxY - minY);
  const syMinTarget = 0.12;
  const syMaxTarget = 0.47;
  const maxSySpan = syMaxTarget - syMinTarget; // 0.35
  const { sxMin, sxSpan, syMin, sySpan } = fitCanvasBoundsToScreen(
    inkW,
    inkH,
    0.70,
    maxSySpan,
    (syMinTarget + syMaxTarget) * 0.5,
    0.5
  );

  const accentGoldBase = toneDownHdrColor(
    palette?.goldCore ?? palette?.accent,
    [2.18, 1.56, 0.42],
    2.28
  );
  const champagneHighlight = mixHdrTriple(
    [SNOW_LAKE_CHAMPAGNE_GOLD[0], SNOW_LAKE_CHAMPAGNE_GOLD[1], SNOW_LAKE_CHAMPAGNE_GOLD[2]],
    accentGoldBase,
    0.48
  );

  const points = [];
  for (const pt of solidPts) {
    const nx = (pt.x - minX) / inkW;
    const ny = (pt.y - minY) / inkH;
    const inValueBand = Boolean(valStr) && pt.y >= valBandMinY && pt.y <= valBandMaxY;
    const isHalo = inValueBand && rng() < 0.015;
    const scatterY = isHalo ? 0.0026 : 0.00020;
    const gx = (rng() + rng() - 1.0) * (scatterY / ASPECT_16_9);
    const gy = (rng() + rng() - 1.0) * scatterY;
    const sx = sxMin + nx * sxSpan + gx;
    const sy = syMin + ny * sySpan + gy;

    const style = sampleSolidSparkStyle(rng, palette);
    const color = inValueBand
      ? mixHdrTriple(style.color, champagneHighlight, rng() < 0.65 ? 0.58 : 0.32)
      : style.color;
    const sizeScale = isHalo ? 0.40 : inValueBand ? style.sizeScale * 0.80 : style.sizeScale * 0.62;
    const delay = Math.abs(nx - 0.5) * 0.08 + ny * 0.05 + rng() * 0.04;

    points.push({
      sx,
      sy,
      role: 'fill',
      color,
      sizeScale,
      delay,
      strokeDelay: delay,
    });
  }

  return points;
}

function drawCorporateEmblem(ctx, kind, cx, cy) {
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (kind === 'industry') {
    // Precision 8-tooth industrial gear + upward soaring aerospace wing/arrow inside
    const teeth = 8;
    const rOuter = 148;
    const rRoot = 114;
    const rInner = 84;
    const toothHalfAngle = (Math.PI / teeth) * 0.38;
    const step = (Math.PI * 2) / teeth;

    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a = -Math.PI * 0.5 + i * step;
      const a1 = a - toothHalfAngle * 1.25;
      const a2 = a - toothHalfAngle * 0.85;
      const a3 = a + toothHalfAngle * 0.85;
      const a4 = a + toothHalfAngle * 1.25;
      if (i === 0) {
        ctx.moveTo(cx + Math.cos(a1) * rRoot, cy + Math.sin(a1) * rRoot);
      } else {
        ctx.lineTo(cx + Math.cos(a1) * rRoot, cy + Math.sin(a1) * rRoot);
      }
      ctx.lineTo(cx + Math.cos(a2) * rOuter, cy + Math.sin(a2) * rOuter);
      ctx.lineTo(cx + Math.cos(a3) * rOuter, cy + Math.sin(a3) * rOuter);
      ctx.lineTo(cx + Math.cos(a4) * rRoot, cy + Math.sin(a4) * rRoot);
    }
    ctx.closePath();
    ctx.lineWidth = 14;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, rInner, 0, Math.PI * 2);
    ctx.lineWidth = 11;
    ctx.stroke();

    // Bold upward wing/arrow emblem inside
    ctx.beginPath();
    ctx.moveTo(cx, cy - 66);
    ctx.lineTo(cx + 58, cy + 28);
    ctx.lineTo(cx + 22, cy + 16);
    ctx.lineTo(cx + 22, cy + 62);
    ctx.lineTo(cx, cy + 44);
    ctx.lineTo(cx - 22, cy + 62);
    ctx.lineTo(cx - 22, cy + 16);
    ctx.lineTo(cx - 58, cy + 28);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'finance') {
    // Faceted diamond crest with 3-peak architectural crown pillars
    const r = 152;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.56, cy - r * 0.72);
    ctx.lineTo(cx + r * 0.56, cy - r * 0.72);
    ctx.lineTo(cx + r * 0.96, cy - r * 0.14);
    ctx.lineTo(cx, cy + r * 0.94);
    ctx.lineTo(cx - r * 0.96, cy - r * 0.14);
    ctx.closePath();
    ctx.lineWidth = 13;
    ctx.stroke();

    // Inner facet horizon + chevron lines
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.92, cy - r * 0.14);
    ctx.lineTo(cx + r * 0.92, cy - r * 0.14);
    ctx.moveTo(cx - r * 0.52, cy - r * 0.70);
    ctx.lineTo(cx - r * 0.36, cy - r * 0.14);
    ctx.lineTo(cx, cy + r * 0.90);
    ctx.moveTo(cx + r * 0.52, cy - r * 0.70);
    ctx.lineTo(cx + r * 0.36, cy - r * 0.14);
    ctx.lineTo(cx, cy + r * 0.90);
    ctx.lineWidth = 6;
    ctx.stroke();

    // 3-peak architectural crown pillars in center
    const pillars = [
      { dx: -44, w: 22, h: 64 },
      { dx: 0, w: 26, h: 92 },
      { dx: 44, w: 22, h: 64 },
    ];
    const baseY = cy + 36;
    for (const p of pillars) {
      ctx.beginPath();
      ctx.moveTo(cx + p.dx - p.w * 0.5, baseY);
      ctx.lineTo(cx + p.dx - p.w * 0.5, baseY - p.h + 14);
      ctx.lineTo(cx + p.dx, baseY - p.h);
      ctx.lineTo(cx + p.dx + p.w * 0.5, baseY - p.h + 14);
      ctx.lineTo(cx + p.dx + p.w * 0.5, baseY);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillRect(cx - 64, baseY + 6, 128, 12);
  } else if (kind === 'eco') {
    // Stylized infinity leaf + solar-wave ring emblem
    ctx.beginPath();
    ctx.arc(cx, cy, 142, -0.18, Math.PI * 1.56);
    ctx.lineWidth = 13;
    ctx.stroke();

    // Solar orb accent at upper-right gap
    ctx.beginPath();
    ctx.arc(cx + 104, cy - 98, 18, 0, Math.PI * 2);
    ctx.fill();

    // Graceful infinity leaf silhouette
    ctx.beginPath();
    ctx.moveTo(cx - 92, cy + 28);
    ctx.bezierCurveTo(cx - 86, cy - 72, cx + 18, cy - 98, cx + 82, cy - 52);
    ctx.bezierCurveTo(cx + 76, cy + 48, cx - 26, cy + 88, cx - 92, cy + 28);
    ctx.closePath();
    ctx.lineWidth = 12;
    ctx.stroke();

    // Central leaf vein + lower solar wave
    ctx.beginPath();
    ctx.moveTo(cx - 88, cy + 32);
    ctx.quadraticCurveTo(cx - 4, cy - 4, cx + 76, cy - 46);
    ctx.lineWidth = 8;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx - 84, cy + 78);
    ctx.quadraticCurveTo(cx, cy + 42, cx + 86, cy + 68);
    ctx.lineWidth = 9;
    ctx.stroke();
  } else {
    // 'tech': Sleek hexagonal AI prism with glowing inner cube + tilted orbital ring
    const rOuter = 144;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI * 0.5 + (i * Math.PI) / 3;
      const px = cx + Math.cos(a) * rOuter;
      const py = cy + Math.sin(a) * rOuter;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.lineWidth = 13;
    ctx.stroke();

    // Inner isometric cube
    const rInner = 76;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI * 0.5 + (i * Math.PI) / 3;
      const px = cx + Math.cos(a) * rInner;
      const py = cy + Math.sin(a) * rInner;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.lineWidth = 9;
    ctx.stroke();

    for (let i = 0; i < 3; i++) {
      const a = -Math.PI * 0.5 + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * rInner, cy + Math.sin(a) * rInner);
      ctx.lineWidth = 8;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.fill();

    // Tilted orbital ring + 2 satellite nodes
    ctx.beginPath();
    ctx.ellipse(cx, cy, 198, 60, -0.34, 0, Math.PI * 2);
    ctx.lineWidth = 8;
    ctx.stroke();

    const cosT = Math.cos(-0.34);
    const sinT = Math.sin(-0.34);
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(cx + dir * 198 * cosT, cy + dir * 198 * sinT, 12, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * Sample an uploaded brand logo (preserving HDR hue) or a procedural geometric industry emblem,
 * paired with an optional bold wide-tracked company name underneath.
 *
 * @param {{ image?: HTMLImageElement|null, kind?: 'tech'|'industry'|'finance'|'eco', companyName?: string }} [logoSpec={}]
 * @param {object|null} [palette=null]
 * @returns {Array<{sx:number, sy:number, role:'fill', color:[number,number,number], sizeScale:number, delay:number, strokeDelay:number}>}
 */
export function sampleCorporateLogo(logoSpec = {}, palette = null) {
  const spec = logoSpec || {};
  const kind = spec.kind || 'tech';
  const companyName = String(spec.companyName ?? '').trim();
  const img = spec.image ?? null;
  const imgW = img?.naturalWidth || 0;
  const imgH = img?.naturalHeight || 0;
  const hasImage = imgW > 0 && imgH > 0;

  const seed = hashStringSeed(20270803, `${kind}|${companyName}|${hasImage ? `${imgW}x${imgH}` : 'proc'}`);
  const rng = mulberry32(seed);

  const w = 1200;
  const h = 620;
  const upperH = Math.round(h * 0.62); // 384px
  const canvas = createOffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.clearRect(0, 0, w, h);

  if (hasImage) {
    const boxW = w * 0.74;
    const boxH = upperH * 0.86;
    const scale = Math.min(boxW / imgW, boxH / imgH);
    const drawW = imgW * scale;
    const drawH = imgH * scale;
    const dx = (w - drawW) * 0.5;
    const dy = (upperH - drawH) * 0.5 + 10;

    // Subtle 3px radial dilation at cardinal offsets so thin PNG/SVG strokes stay dense
    const dilationOffsets = [
      [-2, 0],
      [2, 0],
      [0, -2],
      [0, 2],
    ];
    ctx.save();
    ctx.globalAlpha = 0.85;
    for (const [ox, oy] of dilationOffsets) {
      ctx.drawImage(img, dx + ox, dy + oy, drawW, drawH);
    }
    ctx.globalAlpha = 1.0;
    ctx.drawImage(img, dx, dy, drawW, drawH);
    ctx.restore();
  } else {
    drawCorporateEmblem(ctx, kind, w * 0.5, upperH * 0.52);
  }

  if (companyName) {
    ctx.fillStyle = '#ffffff';
    drawSpacedSansText(
      ctx,
      companyName,
      w * 0.5,
      h * 0.82,
      '700',
      94,
      CORPORATE_SANS_FONT,
      w * 0.88,
      0.20
    );
  }

  const targetTotal = 18000;
  const { points: solidPts, minX, maxX, minY, maxY } = sampleCanvasBlueNoisePoints(
    canvas,
    targetTotal,
    rng,
    132
  );

  const imgData = hasImage ? ctx.getImageData(0, 0, w, h).data : null;
  const inkW = Math.max(1, maxX - minX);
  const inkH = Math.max(1, maxY - minY);
  const syMinTarget = 0.11;
  const syMaxTarget = 0.48;
  const { sxMin, sxSpan, syMin, sySpan } = fitCanvasBoundsToScreen(
    inkW,
    inkH,
    0.62,
    syMaxTarget - syMinTarget,
    (syMinTarget + syMaxTarget) * 0.5,
    0.5
  );

  const points = [];
  for (const pt of solidPts) {
    const nx = (pt.x - minX) / inkW;
    const ny = (pt.y - minY) / inkH;
    const isNameText = pt.y >= upperH;
    const isHalo = !isNameText && rng() < 0.015;
    const scatterY = isHalo ? 0.0026 : 0.00020;
    const gx = (rng() + rng() - 1.0) * (scatterY / ASPECT_16_9);
    const gy = (rng() + rng() - 1.0) * scatterY;
    const sx = sxMin + nx * sxSpan + gx;
    const sy = syMin + ny * sySpan + gy;

    const style = sampleSolidSparkStyle(rng, palette);
    let color = style.color;
    if (hasImage && imgData && pt.y < upperH) {
      const px = Math.max(0, Math.min(w - 1, Math.round(pt.x)));
      const py = Math.max(0, Math.min(h - 1, Math.round(pt.y)));
      const idx = (py * w + px) * 4;
      color = rgbBytesToVividHdr(imgData[idx], imgData[idx + 1], imgData[idx + 2], style.color);
    }

    const sizeScale = isHalo
      ? 0.40
      : isNameText
        ? style.sizeScale * 0.72
        : style.sizeScale * 0.78;
    const delay = nx * 0.05 + ny * 0.06 + rng() * 0.04;

    points.push({
      sx,
      sy,
      role: 'fill',
      color,
      sizeScale,
      delay,
      strokeDelay: delay,
    });
  }

  return points;
}

/**
 * Sample a multi-character poetic line char-by-char with generous +26% inter-character spacing
 * and crisp high-density diamond-stardust KaiTi/Songti calligraphy strokes.
 */
function sampleSpacedCalligraphyLine(cfg) {
  const {
    text,
    seedBase,
    targetH,
    boundsMin,
    boundsMax,
    syCenter,
    palette = null,
    pointsPerChar,
    delayStart = 0,
    delaySpan = 1.0,
  } = cfg;

  const chars = Array.from(String(text).replace(/\s+/g, ''));
  const n = chars.length;
  if (n === 0) return [];

  const panelW = boundsMax - boundsMin;
  const gapRatio = 0.26;

  // Measure each character's natural aspect using the exact same solid KaiTi setup
  const probeSize = 360;
  const probeCanvas = createOffscreenCanvas(probeSize, probeSize);
  const probeCtx = probeCanvas.getContext('2d', { willReadFrequently: true });
  probeCtx.font = `bold 250px ${CALLIGRAPHY_SERIF_FONT}`;
  probeCtx.textAlign = 'center';
  probeCtx.textBaseline = 'middle';
  probeCtx.lineJoin = 'round';
  probeCtx.lineCap = 'round';
  probeCtx.fillStyle = '#ffffff';
  probeCtx.strokeStyle = '#ffffff';
  probeCtx.lineWidth = 4;

  const rawWidths = chars.map((ch) => {
    probeCtx.clearRect(0, 0, probeSize, probeSize);
    probeCtx.strokeText(ch, probeSize * 0.5, probeSize * 0.52);
    probeCtx.fillText(ch, probeSize * 0.5, probeSize * 0.52);
    const data = probeCtx.getImageData(0, 0, probeSize, probeSize).data;
    let minX = probeSize;
    let maxX = -1;
    let minY = probeSize;
    let maxY = -1;
    for (let y = 0; y < probeSize; y++) {
      const rowOffset = y * probeSize;
      for (let x = 0; x < probeSize; x++) {
        if (data[(rowOffset + x) * 4 + 3] >= SOLID_MASK_OPTS.alphaThreshold) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX || maxY < minY) {
      minX = 0;
      maxX = probeSize - 1;
      minY = 0;
      maxY = probeSize - 1;
    }
    const iw = Math.max(1, maxX - minX);
    const ih = Math.max(1, maxY - minY);
    const nat = (targetH * (iw / ih)) / ASPECT_16_9;
    const isPunct = /^[，。！？、,.!?:;·\-—~]$/.test(ch);
    const minW = isPunct ? 0.008 : (targetH / ASPECT_16_9) * 0.72;
    return Math.max(minW, Math.min((targetH / ASPECT_16_9) * 1.05, nat));
  });

  const avgRawW = rawWidths.reduce((a, b) => a + b, 0) / n;
  const rawGap = avgRawW * gapRatio;
  const rawTotalW = rawWidths.reduce((a, b) => a + b, 0) + Math.max(0, n - 1) * rawGap;

  const fitScale = rawTotalW > panelW ? (panelW * 0.96) / rawTotalW : 1.0;
  const actualH = targetH * fitScale;
  const widths = rawWidths.map((w) => w * fitScale);
  const gap = rawGap * fitScale;
  const totalW = widths.reduce((a, b) => a + b, 0) + Math.max(0, n - 1) * gap;

  let cursorX = (boundsMin + boundsMax) * 0.5 - totalW * 0.5;
  cursorX = Math.max(boundsMin, Math.min(boundsMax - totalW, cursorX));

  const perCharSpan = delaySpan / Math.max(1, n);
  const allPoints = [];

  for (let i = 0; i < n; i++) {
    const ch = chars[i];
    const cw = widths[i];
    const sxCenter = cursorX + cw * 0.5;
    cursorX += cw + gap;

    const { points } = sampleSingleGlyphSolid({
      ch,
      seed: seedBase + i * 4099 + ch.charCodeAt(0) * 131,
      targetH: actualH,
      maxCharW: cw * 1.04,
      syCenter,
      sxCenter,
      palette,
      targetPoints: pointsPerChar,
      delayOffset: delayStart + i * perCharSpan * 0.85,
      delaySpan: Math.max(0.08, perCharSpan * 1.15),
      scatterY: 0.0005,
    });
    for (const pt of points) allPoints.push(pt);
  }

  return allPoints;
}

/**
 * 3b. Sample a crisp high-density diamond-stardust, generously-spaced 1-to-2-line blessing
 *     majestically centered in the upper sky (`sxCenter = 0.50`, `maxLineW = 0.62`,
 *     `mainSy = 0.165`, `subSy = 0.285`) so it stays well above the lower-mid Cinema Filmstrip
 *     (`sy = 0.46..0.68`) with zero overlap. Returns `[]` when both lines are empty.
 *
 * @param {'left'|'right'} [side='right']
 * @param {string} [mainText='']
 * @param {string} [subText='']
 * @param {object|null} [palette=null]
 */
export function sampleLadderSideWish(side = 'right', mainText = '', subText = '', palette = null) {
  const isLeft = side === 'left';
  const line1 = String(mainText ?? '').trim();
  const line2 = String(subText ?? '').trim();
  if (!line1 && !line2) return [];

  const sxCenter = 0.50;
  const maxLineW = 0.62;
  const boundsMin = sxCenter - maxLineW * 0.5;
  const boundsMax = sxCenter + maxLineW * 0.5;

  let seed = isLeft ? 20270519 : 20270520;
  const combined = `${side}|${line1}|${line2}`;
  for (let i = 0; i < combined.length; i++) {
    seed = (Math.imul(seed, 33) + combined.charCodeAt(i)) >>> 0;
  }

  const subPalette = isNonClassicPalette(palette)
    ? { ...palette, goldCore: palette?.wishSignature || palette.goldCore }
    : null;

  const results = [];

  if (line1) {
    const pts1 = sampleSpacedCalligraphyLine({
      text: line1,
      seedBase: seed,
      targetH: 0.095,
      boundsMin,
      boundsMax,
      syCenter: line2 ? 0.165 : 0.215,
      palette,
      pointsPerChar: 1900,
      delayStart: 0,
      delaySpan: 0.18,
    });
    for (const pt of pts1) {
      const d = Math.min(0.32, pt.delay);
      pt.delay = d;
      pt.strokeDelay = d;
      results.push(pt);
    }
  }

  if (line2) {
    const subSpan = boundsMax - boundsMin;
    const subPad = subSpan * 0.08;
    const pts2 = sampleSpacedCalligraphyLine({
      text: line2,
      seedBase: (seed ^ 0x9e3779b9) >>> 0,
      targetH: 0.062,
      boundsMin: boundsMin + subPad,
      boundsMax: boundsMax - subPad,
      syCenter: line1 ? 0.285 : 0.220,
      palette: subPalette,
      pointsPerChar: 1400,
      delayStart: line1 ? 0.12 : 0,
      delaySpan: 0.16,
    });
    for (const pt of pts2) {
      const d = Math.min(0.32, pt.delay);
      pt.delay = d;
      pt.strokeDelay = d;
      results.push(pt);
    }
  }

  return results;
}

/**
 * Backward-compatible wrapper sampling a Sky Ladder wish on the right side.
 */
export function sampleLadderWish(wishText = '愿你岁岁常欢愉', recipientText = '', palette = null) {
  return sampleLadderSideWish('right', wishText, recipientText, palette);
}

/**
 * Draw a 1.28-turn curled ram horn onto `ctx` using a parametric tapered spiral
 * with a wide open dark center so the spiral silhouette reads unmistakably as ram horns.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} cfg
 */
function drawCurledHorn(ctx, cfg) {
  const {
    cx,
    cy,
    dir, // -1 for left horn, +1 for right horn
    rStart = 33,
    rEnd = 13,
    wStart = 11,
    wEnd = 2.6,
    turns = 1.28,
    mode = 'stroke',
  } = cfg;

  const steps = 48;
  const maxTheta = turns * Math.PI * 2;
  const outer = [];
  const inner = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const theta = t * maxTheta;
    // Sweep UP, OUT, DOWN, and curl INWARD while preserving a clean dark center
    const angle = dir < 0 ? theta : Math.PI - theta;
    const r = rStart * (1 - t) + rEnd * t;
    const halfW = (wStart * (1 - t) + wEnd * t) * 0.5;

    const px = cx + Math.cos(angle) * r;
    const py = cy - Math.sin(angle) * r;
    const nx = Math.cos(angle);
    const ny = -Math.sin(angle);

    outer.push({ x: px + nx * halfW, y: py + ny * halfW });
    inner.push({ x: px - nx * halfW, y: py - ny * halfW });
  }

  ctx.beginPath();
  ctx.moveTo(outer[0].x, outer[0].y);
  for (let i = 1; i < outer.length; i++) {
    ctx.lineTo(outer[i].x, outer[i].y);
  }
  const tipEnd = outer[outer.length - 1];
  const tipIn = inner[inner.length - 1];
  ctx.quadraticCurveTo(
    (tipEnd.x + tipIn.x) * 0.5 + dir * 1.5,
    (tipEnd.y + tipIn.y) * 0.5,
    tipIn.x,
    tipIn.y
  );
  for (let i = inner.length - 2; i >= 0; i--) {
    ctx.lineTo(inner[i].x, inner[i].y);
  }
  ctx.closePath();

  if (mode === 'fill') {
    ctx.fill();
    return;
  }

  ctx.stroke();

  // Subtle transverse ridge ticks along outer curve
  ctx.save();
  ctx.lineWidth = Math.max(1.8, ctx.lineWidth * 0.58);
  const ridgeTs = [0.22, 0.44, 0.66];
  for (const rt of ridgeTs) {
    const idx = Math.round(rt * steps);
    const a = outer[idx];
    const b = inner[idx];
    const mx = (a.x + b.x) * 0.5;
    const my = (a.y + b.y) * 0.5;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(mx + dir * 2.2, my - 1.5, b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draw a droopy leaf-shaped lamb ear extending outward-and-downward from attachment.
 */
function drawLeafEar(ctx, attachX, attachY, dir, length, halfW, mode) {
  ctx.save();
  ctx.translate(attachX, attachY);
  ctx.scale(dir, 1);
  ctx.rotate(0.28);

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(length * 0.45, -halfW, length, 0);
  ctx.quadraticCurveTo(length * 0.45, halfW, 0, 0);
  ctx.closePath();

  if (mode === 'fill') {
    ctx.fill();
  } else {
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draw a fluffy cloud-scalloped closed path around an ellipse.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} cy
 * @param {number} rx
 * @param {number} ry
 * @param {number} rot
 * @param {number} scallopCount
 * @param {number} bumpHeight
 */
function traceScallopedBody(ctx, cx, cy, rx, ry, rot, scallopCount, bumpHeight) {
  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);
  const toWorld = (lx, ly) => ({
    x: cx + lx * cosR - ly * sinR,
    y: cy + lx * sinR + ly * cosR,
  });

  const pts = [];
  for (let i = 0; i < scallopCount; i++) {
    const a = (i / scallopCount) * Math.PI * 2;
    pts.push(toWorld(Math.cos(a) * rx, Math.sin(a) * ry));
  }

  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 0; i < scallopCount; i++) {
    const p0 = pts[i];
    const p1 = pts[(i + 1) % scallopCount];
    const aMid = ((i + 0.5) / scallopCount) * Math.PI * 2;
    const normLocal = toWorld(
      Math.cos(aMid) * (rx + bumpHeight),
      Math.sin(aMid) * (ry + bumpHeight)
    );
    const mx = (p0.x + p1.x) * 0.5;
    const my = (p0.y + p1.y) * 0.5;
    const ctrlX = mx + (normLocal.x - mx) * 1.42;
    const ctrlY = my + (normLocal.y - my) * 1.42;
    ctx.quadraticCurveTo(ctrlX, ctrlY, p1.x, p1.y);
  }
  ctx.closePath();
}

/**
 * Draw a dainty tapered lamb leg with a subtle bend and little cloven hoof tip.
 */
function drawDaintyLambLeg(ctx, x0, y0, kx, ky, x1, y1, topHalfW, tipHalfW) {
  const samples = 12;
  const leftPts = [];
  const rightPts = [];
  let tipUx = 0;
  let tipUy = 1;

  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const omt = 1 - t;
    const px = omt * omt * x0 + 2 * omt * t * kx + t * t * x1;
    const py = omt * omt * y0 + 2 * omt * t * ky + t * t * y1;

    const tx = 2 * omt * (kx - x0) + 2 * t * (x1 - kx);
    const ty = 2 * omt * (ky - y0) + 2 * t * (y1 - ky);
    const len = Math.hypot(tx, ty) || 1;
    const ux = tx / len;
    const uy = ty / len;
    const nx = -uy;
    const ny = ux;
    if (i === samples) {
      tipUx = ux;
      tipUy = uy;
    }

    const hw = topHalfW * (1 - t) + tipHalfW * t;
    leftPts.push({ x: px + nx * hw, y: py + ny * hw });
    rightPts.push({ x: px - nx * hw, y: py - ny * hw });
  }

  const tipNx = -tipUy;
  const tipNy = tipUx;
  const lastL = leftPts[samples];
  const lastR = rightPts[samples];

  // Clear interior behind foreground leg
  ctx.beginPath();
  ctx.moveTo(leftPts[0].x, leftPts[0].y);
  for (let i = 1; i <= samples; i++) ctx.lineTo(leftPts[i].x, leftPts[i].y);
  ctx.quadraticCurveTo(
    x1 + tipUx * tipHalfW * 0.9,
    y1 + tipUy * tipHalfW * 0.9,
    lastR.x,
    lastR.y
  );
  for (let i = samples - 1; i >= 0; i--) ctx.lineTo(rightPts[i].x, rightPts[i].y);
  ctx.closePath();

  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000000';
  ctx.fill();
  ctx.restore();

  // Stroke tapered leg outline + cloven hoof notch at tip
  ctx.beginPath();
  ctx.moveTo(leftPts[0].x, leftPts[0].y);
  for (let i = 1; i <= samples; i++) ctx.lineTo(leftPts[i].x, leftPts[i].y);
  // Left hoof lobe -> tiny cleft notch -> right hoof lobe
  ctx.quadraticCurveTo(
    (lastL.x + x1) * 0.5 + tipUx * 3.0,
    (lastL.y + y1) * 0.5 + tipUy * 3.0,
    x1 - tipUx * 0.6,
    y1 - tipUy * 0.6
  );
  ctx.quadraticCurveTo(
    (lastR.x + x1) * 0.5 + tipUx * 3.0,
    (lastR.y + y1) * 0.5 + tipUy * 3.0,
    lastR.x,
    lastR.y
  );
  for (let i = samples - 1; i >= 0; i--) ctx.lineTo(rightPts[i].x, rightPts[i].y);
  ctx.stroke();

  // Subtle hoof collar band right above the cloven tip
  const hx = x1 - tipUx * tipHalfW * 1.15;
  const hy = y1 - tipUy * tipHalfW * 1.15;
  ctx.save();
  ctx.lineWidth = Math.max(2.0, ctx.lineWidth * 0.68);
  ctx.beginPath();
  ctx.moveTo(hx + tipNx * tipHalfW * 0.95, hy + tipNy * tipHalfW * 0.95);
  ctx.quadraticCurveTo(
    hx + tipUx * 1.8,
    hy + tipUy * 1.8,
    hx - tipNx * tipHalfW * 0.95,
    hy - tipNy * tipHalfW * 0.95
  );
  ctx.stroke();
  ctx.restore();
}

/**
 * Custom vector Canvas2D drawing helper for the adorable 2027 chibi lamb (ref_08_sheep.png).
 * Supports drawing individual anatomical layers ('contour' | 'horn' | 'face' | 'wool' | 'blush' | 'all')
 * on a 420x420 canonical canvas so particle sampling can separate colors cleanly.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} [opts]
 * @param {'contour'|'horn'|'face'|'wool'|'blush'|'all'} [opts.layer='all']
 */
export function drawChibiLamb(ctx, opts = {}) {
  const layer = opts.layer || 'all';
  const drawAll = layer === 'all';

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';

  // Exact ref_08_sheep.png chibi proportions (420x420 canvas):
  // Big chubby cuddly head nestled directly into compact plump round cloud body + short chubby bounding legs!
  const bodyCx = 166;
  const bodyCy = 232;
  const bodyRx = 68;
  const bodyRy = 58;
  const bodyRot = -0.10;

  const headCx = 258;
  const headCy = 166;

  // Helper: draw a short, plump, rounded chibi paw/hoof leg (ref_08_sheep.png style — NOT spindly sticks!)
  const drawPlumpLeg = (x0, y0, x1, y1, halfW = 13.5) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;
    const tipW = halfW * 0.86;

    // Clear overlapping body contour inside the foreground leg
    ctx.beginPath();
    ctx.moveTo(x0 + nx * halfW, y0 + ny * halfW);
    ctx.lineTo(x1 + nx * tipW, y1 + ny * tipW);
    ctx.arc(x1, y1, tipW, Math.atan2(ny, nx), Math.atan2(-ny, -nx), false);
    ctx.lineTo(x0 - nx * halfW, y0 - ny * halfW);
    ctx.closePath();

    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000000';
    ctx.fill();
    ctx.restore();

    // Rounded capsule leg stroke
    ctx.beginPath();
    ctx.moveTo(x0 + nx * halfW, y0 + ny * halfW);
    ctx.lineTo(x1 + nx * tipW, y1 + ny * tipW);
    ctx.arc(x1, y1, tipW, Math.atan2(ny, nx), Math.atan2(-ny, -nx), false);
    ctx.lineTo(x0 - nx * halfW, y0 - ny * halfW);
    ctx.stroke();

    // Cute little rounded hoof-band crease near tip
    const hx = x1 - ux * (tipW * 0.65);
    const hy = y1 - uy * (tipW * 0.65);
    ctx.save();
    ctx.lineWidth = Math.max(2.2, ctx.lineWidth * 0.65);
    ctx.beginPath();
    ctx.moveTo(hx + nx * (tipW * 0.92), hy + ny * (tipW * 0.92));
    ctx.quadraticCurveTo(hx + ux * 2.5, hy + uy * 2.5, hx - nx * (tipW * 0.92), hy - ny * (tipW * 0.92));
    ctx.stroke();
    ctx.restore();
  };

  // --- WOOL LAYER (warm glowing plush wool interior fill inside body & hair cap, dark clean face!) ---
  if (drawAll || layer === 'wool') {
    ctx.save();
    ctx.fillStyle = drawAll ? 'rgba(255,205,105,0.48)' : '#ffffff';

    // Fill plump scalloped body & fluffy cloud hair cap with warm glowing stardust wool
    traceScallopedBody(ctx, bodyCx, bodyCy, bodyRx - 3, bodyRy - 3, bodyRot, 10, 12);
    ctx.fill();

    // Fluffy cloud topknot wool cap fill
    ctx.beginPath();
    ctx.ellipse(headCx, 128, 52, 30, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cute tail puff fill
    ctx.beginPath();
    ctx.arc(82, 204, 18, 0, Math.PI * 2);
    ctx.fill();

    // Keep face interior CLEAN & DARK so eyes, pink cheeks, and smile pop crisply!
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.ellipse(headCx, headCy + 14, 54, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  // --- CONTOUR LAYER (tail, 4 plump bounding chibi legs, compact cloud body, big round face, fluffy bangs, ear) ---
  if (drawAll || layer === 'contour') {
    ctx.save();
    ctx.lineWidth = 5.2;

    // 1. Rear kicking plump chibi legs (joyful bounding pose!)
    drawPlumpLeg(122, 274, 96, 312, 13.5);
    drawPlumpLeg(156, 286, 136, 326, 13.5);

    // 2. Fluffy cotton-puff tail perched up on left rear
    ctx.beginPath();
    ctx.arc(84, 214, 15, Math.PI * 0.45, Math.PI * 1.48);
    ctx.arc(76, 198, 13, Math.PI * 0.85, Math.PI * 1.88);
    ctx.arc(92, 194, 13, Math.PI * 1.18, Math.PI * 2.15);
    ctx.stroke();

    // 3. Compact plump cloud-scalloped body (10 soft big fluffy wool puffs)
    traceScallopedBody(ctx, bodyCx, bodyCy, bodyRx, bodyRy, bodyRot, 10, 15);
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000000';
    ctx.fill();
    ctx.restore();
    ctx.stroke();

    // 4. Front joyful bounding legs (front-left tucked bouncy, front-right reaching forward-down!)
    drawPlumpLeg(204, 286, 226, 322, 13.5);
    drawPlumpLeg(232, 264, 276, 314, 14.0);

    // 5. Clear body lines behind the big chubby head & puffy wool cap
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.ellipse(headCx, headCy + 12, 57, 45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(headCx, 132, 55, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 6. Cute horizontal floppy lamb ear poking out on right cheek (ref_08_sheep.png)
    drawLeafEar(ctx, 312, 152, 1, 34, 10.5, 'stroke');

    // 7. Big round chubby lower cheek & chin face contour
    ctx.beginPath();
    ctx.moveTo(202, 152);
    ctx.bezierCurveTo(198, 204, 224, 218, headCx, 218);
    ctx.bezierCurveTo(292, 218, 318, 204, 314, 152);
    ctx.stroke();

    // 8. Big puffy 5-bump fluffy wool topknot crown hugging the head
    ctx.beginPath();
    const crownBumps = 5;
    const crownRx = 54;
    const crownRy = 34;
    const crownBaseY = 150;
    for (let i = 0; i < crownBumps; i++) {
      const a0 = Math.PI + (i / crownBumps) * Math.PI;
      const a1 = Math.PI + ((i + 1) / crownBumps) * Math.PI;
      const aMid = (a0 + a1) * 0.5;
      const x0 = headCx + Math.cos(a0) * crownRx;
      const y0 = crownBaseY + Math.sin(a0) * crownRy;
      const x1 = headCx + Math.cos(a1) * crownRx;
      const y1 = crownBaseY + Math.sin(a1) * crownRy;
      const cxPeak = headCx + Math.cos(aMid) * (crownRx + 15);
      const cyPeak = crownBaseY + Math.sin(aMid) * (crownRy + 15);
      if (i === 0) ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cxPeak, cyPeak, x1, y1);
    }
    ctx.stroke();

    // 9. Puffy 3-bump wavy wool bangs across forehead (matches ref_08_sheep.png!)
    ctx.beginPath();
    ctx.moveTo(202, 152);
    ctx.quadraticCurveTo(220, 168, 239, 151);
    ctx.quadraticCurveTo(258, 169, 277, 151);
    ctx.quadraticCurveTo(296, 168, 314, 152);
    ctx.stroke();

    ctx.restore();
  }

  // --- HORN LAYER (snug spiral curled ram horns hugging the big fluffy wool topknot!) ---
  if (drawAll || layer === 'horn') {
    ctx.save();
    ctx.lineWidth = 4.6;

    const hornOptsL = { cx: 196, cy: 112, dir: -1, rStart: 27, rEnd: 9.5, wStart: 12, wEnd: 3.0, turns: 1.26 };
    const hornOptsR = { cx: 316, cy: 112, dir: 1, rStart: 27, rEnd: 9.5, wStart: 12, wEnd: 3.0, turns: 1.26 };

    if (drawAll) {
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = '#000000';
      drawCurledHorn(ctx, { ...hornOptsL, mode: 'fill' });
      drawCurledHorn(ctx, { ...hornOptsR, mode: 'fill' });
      ctx.restore();
    }

    drawCurledHorn(ctx, { ...hornOptsL, mode: 'stroke' });
    drawCurledHorn(ctx, { ...hornOptsR, mode: 'stroke' });
    ctx.restore();
  }

  // --- FACE LAYER (big cheerful ^ ^ crescent smile-eyes + joyful open D-smile mouth) ---
  if (drawAll || layer === 'face') {
    ctx.save();
    ctx.lineWidth = 4.4;

    // Big friendly curved ^ ^ smiling eyes
    ctx.beginPath();
    ctx.arc(234, 180, 12.5, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(282, 180, 12.5, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();

    // Adorable open smiling D-mouth (ref_08_sheep.png)
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(247, 192);
    ctx.quadraticCurveTo(258, 190, 269, 192);
    ctx.quadraticCurveTo(267, 207, 258, 207);
    ctx.quadraticCurveTo(249, 207, 247, 192);
    ctx.closePath();
    ctx.stroke();

    ctx.restore();
  }

  // --- BLUSH LAYER (warm rose-pink oval cheek blushes + pink inner ear highlight) ---
  if (drawAll || layer === 'blush') {
    ctx.save();
    ctx.fillStyle = drawAll ? '#ff69a5' : '#ffffff';

    ctx.beginPath();
    ctx.ellipse(222, 191, 8.8, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(294, 191, 8.8, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Inner rose-pink highlight inside the right floppy ear
    ctx.save();
    ctx.translate(312, 152);
    ctx.rotate(0.28);
    ctx.beginPath();
    ctx.ellipse(16, 0, 9.5, 4.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  ctx.restore();
}

/**
 * Keep inner plush wool stippling warm and softly glowing (~48% of contour luminance).
 * @param {[number,number,number]} woolColor
 * @param {[number,number,number]} mainColor
 * @returns {[number,number,number]}
 */
function capWoolBrightness(woolColor, mainColor) {
  const mainLuma = mainColor[0] * 0.299 + mainColor[1] * 0.587 + mainColor[2] * 0.114;
  const woolLuma = woolColor[0] * 0.299 + woolColor[1] * 0.587 + woolColor[2] * 0.114;
  const maxWoolLuma = mainLuma * 0.48;
  if (woolLuma > maxWoolLuma && woolLuma > 1e-4) {
    const k = maxWoolLuma / woolLuma;
    return [woolColor[0] * k, woolColor[1] * k, woolColor[2] * k];
  }
  return woolColor.slice();
}

/**
 * Sample one complete chibi lamb formation across its 5 anatomical layers.
 * @param {object} cfg
 */
function sampleSingleLamb(cfg) {
  const {
    centerSx,
    centerSy,
    width,
    height,
    rotation = 0,
    flipX = false,
    seed,
    counts,
    palette,
    isSide = false,
  } = cfg;

  const rng = mulberry32(seed);
  const size = 420;

  const layerNames = ['contour', 'horn', 'face', 'wool', 'blush'];
  const layerMasks = {};
  let minX = size;
  let maxX = -1;
  let minY = size;
  let maxY = -1;

  for (const lName of layerNames) {
    const c = createOffscreenCanvas(size, size);
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, size, size);
    drawChibiLamb(ctx, { layer: lName });

    const mask = analyzeCanvasMask(c, {
      alphaThreshold: 72,
      edgeRadius: 1,
      neighborThreshold: 55,
    });
    layerMasks[lName] = mask;

    if (lName === 'contour' || lName === 'horn') {
      if (mask.edges.length > 0 || mask.fills.length > 0) {
        if (mask.minX < minX) minX = mask.minX;
        if (mask.maxX > maxX) maxX = mask.maxX;
        if (mask.minY < minY) minY = mask.minY;
        if (mask.maxY > maxY) maxY = mask.maxY;
      }
    }
  }

  const inkW = Math.max(1, maxX - minX);
  const inkH = Math.max(1, maxY - minY);
  const cosR = Math.cos(rotation);
  const sinR = Math.sin(rotation);

  const mapPoint = (pt, jitter) => {
    let nx = (pt.x - minX) / inkW - 0.5;
    const ny = (pt.y - minY) / inkH - 0.5;
    if (flipX) nx = -nx;

    // Rotate in aspect-corrected 16:9 space so tilted lambs never shear
    const dxIso = nx * width * ASPECT_16_9;
    const dyIso = ny * height;
    const rxIso = dxIso * cosR - dyIso * sinR;
    const ryIso = dxIso * sinR + dyIso * cosR;

    const sx = centerSx + rxIso / ASPECT_16_9 + (rng() - 0.5) * jitter;
    const sy = centerSy + ryIso + (rng() - 0.5) * jitter * ASPECT_16_9;
    return { sx, sy };
  };

  const result = [];
  const woolColor = capWoolBrightness(palette.wool, palette.contour);

  const sampleLayer = (lName, targetCount, role) => {
    const mask = layerMasks[lName];
    let pool;
    if (lName === 'wool') {
      // Sparse delicate inner wool-curl arcs
      pool = mask.edges.concat(mask.fills);
    } else if (lName === 'blush') {
      pool = mask.edges.concat(mask.fills);
    } else {
      // Crisp bright outlines for contour, horns, and facial expression
      pool = mask.edges.length > 0 ? mask.edges : mask.fills;
    }

    const sampled = sampleWellDistributed(
      pool,
      targetCount,
      rng,
      lName === 'wool' ? 1.4 : 0.75
    );

    const jitter =
      lName === 'wool'
        ? 0.00085
        : lName === 'face'
          ? isSide ? 0.00032 : 0.00045
          : 0.00055;

    for (const pt of sampled) {
      const { sx, sy } = mapPoint(pt, jitter);
      let color;
      let sizeScale;

      if (lName === 'blush') {
        const v = 0.94 + rng() * 0.12;
        color = [palette.blush[0] * v, palette.blush[1] * v, palette.blush[2] * v];
        sizeScale = 0.65 + rng() * 0.20;
      } else if (lName === 'wool') {
        const v = 0.86 + rng() * 0.26;
        color = [woolColor[0] * v, woolColor[1] * v, woolColor[2] * v];
        sizeScale = 0.42 + rng() * 0.20;
      } else if (rng() < palette.sparkleChance) {
        color = palette.sparkle.slice();
        sizeScale = 0.68 + rng() * 0.16;
      } else {
        const v = 0.94 + rng() * 0.12;
        color = [palette.contour[0] * v, palette.contour[1] * v, palette.contour[2] * v];
        sizeScale =
          lName === 'face'
            ? 0.52 + rng() * 0.20
            : 0.54 + rng() * 0.24;
      }

      result.push({
        sx,
        sy,
        role,
        color,
        sizeScale,
        delay: rng() * 0.09,
      });
    }
  };

  sampleLayer('contour', counts.contour, 'contour');
  sampleLayer('horn', counts.horn, 'horn');
  sampleLayer('face', counts.face, 'face');
  sampleLayer('wool', counts.wool, 'wool');
  sampleLayer('blush', counts.blush, 'blush');

  return result;
}

/**
 * 4. Sample the 3 Zodiac Chibi Lamb formations for 2027 丁未羊年.
 *
 * @param {object|null} [palette=null] Optional theme color overrides:
 *   `{ centerMain, centerWool, centerBlush, centerSparkle, leftMain, leftWool, leftBlush, leftSparkle, rightMain, rightWool, rightBlush, rightSparkle }`
 * @returns {{
 *   centerLamb: Array<{sx:number, sy:number, role:string, color:[number,number,number], sizeScale:number, delay:number}>,
 *   leftLamb: Array<{sx:number, sy:number, role:string, color:[number,number,number], sizeScale:number, delay:number}>,
 *   rightLamb: Array<{sx:number, sy:number, role:string, color:[number,number,number], sizeScale:number, delay:number}>
 * }}
 */
export function sampleZodiacLambs(palette = null) {
  const centerMain = palette?.centerMain || [2.45, 1.95, 0.85];
  const centerWool = palette?.centerWool || [0.68, 0.48, 0.18];
  const centerBlush = palette?.centerBlush || [2.35, 0.85, 1.35];
  const centerSparkle = palette?.centerSparkle || [2.8, 2.65, 2.0];

  const leftMain = palette?.leftMain || [2.25, 1.05, 1.85];
  const leftWool = palette?.leftWool || [0.62, 0.28, 0.52];
  const leftBlush = palette?.leftBlush || [2.6, 1.35, 2.05];
  const leftSparkle = palette?.leftSparkle || [2.6, 2.1, 2.5];

  const rightMain = palette?.rightMain || [1.95, 1.15, 2.45];
  const rightWool = palette?.rightWool || [0.54, 0.32, 0.72];
  const rightBlush = palette?.rightBlush || [2.5, 1.2, 1.8];
  const rightSparkle = palette?.rightSparkle || [2.65, 2.2, 2.6];

  const centerLamb = sampleSingleLamb({
    centerSx: 0.48,
    centerSy: 0.305,
    width: 0.24,
    height: 0.36,
    rotation: 0,
    flipX: false,
    seed: 20270801,
    counts: {
      contour: 1450,
      horn: 480,
      face: 220,
      wool: 320,
      blush: 160,
    },
    palette: {
      contour: centerMain,
      sparkle: centerSparkle,
      sparkleChance: 0.12,
      wool: centerWool,
      blush: centerBlush,
    },
  });

  const leftLamb = sampleSingleLamb({
    centerSx: 0.19,
    centerSy: 0.365,
    width: 0.165,
    height: 0.245,
    rotation: -0.14,
    flipX: false,
    seed: 20270802,
    isSide: true,
    counts: {
      contour: 860,
      horn: 300,
      face: 140,
      wool: 190,
      blush: 100,
    },
    palette: {
      contour: leftMain,
      sparkle: leftSparkle,
      sparkleChance: 0.12,
      wool: leftWool,
      blush: leftBlush,
    },
  });

  const rightLamb = sampleSingleLamb({
    centerSx: 0.805,
    centerSy: 0.360,
    width: 0.165,
    height: 0.245,
    rotation: 0.14,
    flipX: true,
    seed: 20270803,
    isSide: true,
    counts: {
      contour: 860,
      horn: 300,
      face: 140,
      wool: 190,
      blush: 100,
    },
    palette: {
      contour: rightMain,
      sparkle: rightSparkle,
      sparkleChance: 0.12,
      wool: rightWool,
      blush: rightBlush,
    },
  });

  return {
    centerLamb,
    leftLamb,
    rightLamb,
  };
}

/**
 * 5. Build Sky Ladder cubic Bezier spine, rail nodes, and perspective rungs.
 *
 * Matches ref_16_ladder_peak.png:
 *   P0 = (0.528, 0.749) -> P1 = (0.492, 0.585) -> P2 = (0.456, 0.365) -> P3 = (0.430, 0.155)
 *
 * Note on normal (nx, ny):
 *   Computed in aspect-corrected 16:9 space so offsetting by
 *   `sx + side * halfWidth * nx`, `sy + side * halfWidth * ny`
 *   yields geometrically uniform pixel width regardless of curve slope.
 *
 * @returns {{
 *   sampleSpine: (u:number) => {sx:number, sy:number, nx:number, ny:number, halfWidth:number},
 *   railNodes: Array<{sx:number, sy:number, u:number, side:-1|1}>,
 *   rungs: Array<Array<{sx:number, sy:number, u:number, rungIndex:number}>>
 * }}
 */
export function buildSkyLadderData() {
  const P0 = { sx: 0.558, sy: 0.749 };
  const P1 = { sx: 0.500, sy: 0.655 };
  const P2 = { sx: 0.456, sy: 0.390 };
  const P3 = { sx: 0.430, sy: 0.152 };

  const sampleSpine = (uInput) => {
    const u = Math.max(0, Math.min(1, uInput));
    const v = 1 - u;
    const v2 = v * v;
    const u2 = u * u;

    // Cubic Bezier position P(u)
    const sx =
      v2 * v * P0.sx +
      3 * v2 * u * P1.sx +
      3 * v * u2 * P2.sx +
      u2 * u * P3.sx;
    const sy =
      v2 * v * P0.sy +
      3 * v2 * u * P1.sy +
      3 * v * u2 * P2.sy +
      u2 * u * P3.sy;

    // Derivative T(u) = dP/du
    const tx =
      3 * v2 * (P1.sx - P0.sx) +
      6 * v * u * (P2.sx - P1.sx) +
      3 * u2 * (P3.sx - P2.sx);
    const ty =
      3 * v2 * (P1.sy - P0.sy) +
      6 * v * u * (P2.sy - P1.sy) +
      3 * u2 * (P3.sy - P2.sy);

    // Normalize tangent in 16:9 isotropic space
    const txIso = tx * ASPECT_16_9;
    const tyIso = ty;
    const lenIso = Math.hypot(txIso, tyIso) || 1;
    const utx = txIso / lenIso;
    const uty = tyIso / lenIso;

    // Right-hand perpendicular normal in isotropic space
    const unxIso = -uty;
    const unyIso = utx;

    // Convert back to normalized screen offset coefficients per unit halfWidth (in sx scale)
    const nx = unxIso;
    const ny = unyIso * ASPECT_16_9;

    const halfWidth = 0.0115 * (1 - u) + 0.0052 * u;

    return { sx, sy, nx, ny, halfWidth };
  };

  // 260 nodes along left rail (-1) and 260 along right rail (+1)
  const railCountPerSide = 260;
  const railNodes = [];
  for (let i = 0; i < railCountPerSide; i++) {
    const u = i / (railCountPerSide - 1);
    const sp = sampleSpine(u);
    railNodes.push({
      sx: sp.sx - sp.halfWidth * sp.nx,
      sy: sp.sy - sp.halfWidth * sp.ny,
      u,
      side: -1,
    });
    railNodes.push({
      sx: sp.sx + sp.halfWidth * sp.nx,
      sy: sp.sy + sp.halfWidth * sp.ny,
      u,
      side: 1,
    });
  }

  // 27 rungs placed from u = 0.025 to 0.985 with slight perspective foreshortening
  const rungCount = 27;
  const pointsPerRung = 18;
  const rungs = [];
  for (let k = 0; k < rungCount; k++) {
    const t = k / (rungCount - 1);
    const uk = 0.025 + (0.985 - 0.025) * Math.pow(t, 0.90);
    const sp = sampleSpine(uk);
    const rungPoints = [];
    for (let j = 0; j < pointsPerRung; j++) {
      const frac = -1 + (2 * j) / (pointsPerRung - 1); // [-1 .. +1]
      const offset = frac * sp.halfWidth;
      rungPoints.push({
        sx: sp.sx + offset * sp.nx,
        sy: sp.sy + offset * sp.ny,
        u: uk,
        rungIndex: k,
      });
    }
    rungPoints.u = uk;
    rungPoints.rungIndex = k;
    rungs.push(rungPoints);
  }

  return {
    sampleSpine,
    railNodes,
    rungs,
  };
}
