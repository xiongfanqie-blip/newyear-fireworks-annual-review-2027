/**
 * Curated Cinema Firework Color Theme Engine
 *
 * All HDR RGB triplets are calibrated for UnrealBloomPass (threshold ~ 1.12)
 * so colors glow richly without washing out to flat white.
 */

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function round3(v) {
  return Math.round(v * 1000) / 1000;
}

function parseHexToUnitRgb(hex) {
  if (typeof hex !== 'string') return [1.0, 0.72, 0.28];
  let clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
  }
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return [1.0, 0.72, 0.28];
  }
  const n = parseInt(clean, 16);
  return [
    ((n >> 16) & 255) / 255,
    ((n >> 8) & 255) / 255,
    (n & 255) / 255,
  ];
}

function rgbToHsl(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) * 0.5;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h / 6, s, l];
}

function hslToRgb(h, s, l) {
  const hue = ((h % 1) + 1) % 1;
  if (s <= 1e-5) return [l, l, l];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t) => {
    let u = t;
    if (u < 0) u += 1;
    if (u > 1) u -= 1;
    if (u < 1 / 6) return p + (q - p) * 6 * u;
    if (u < 1 / 2) return q;
    if (u < 2 / 3) return p + (q - p) * (2 / 3 - u) * 6;
    return p;
  };
  return [hue2rgb(hue + 1 / 3), hue2rgb(hue), hue2rgb(hue - 1 / 3)];
}

function rgbToHex(r, g, b) {
  const toByte = (v) => clamp(Math.round(v * 255), 0, 255).toString(16).padStart(2, '0');
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`;
}

function shiftHexHue(hex, deltaHue, satBoost = 1.0, lightBias = 0.0) {
  const [r, g, b] = parseHexToUnitRgb(hex);
  const [h, s, l] = rgbToHsl(r, g, b);
  const nextS = clamp(Math.max(s, 0.55) * satBoost, 0.15, 1.0);
  const nextL = clamp(l + lightBias, 0.36, 0.72);
  const [nr, ng, nb] = hslToRgb(h + deltaHue, nextS, nextL);
  return rgbToHex(nr, ng, nb);
}

function mixHdr(a, b, t) {
  return [
    round3(lerp(a[0], b[0], t)),
    round3(lerp(a[1], b[1], t)),
    round3(lerp(a[2], b[2], t)),
  ];
}

function scaleHdr(c, factor) {
  return [
    round3(c[0] * factor),
    round3(c[1] * factor),
    round3(c[2] * factor),
  ];
}

function clampSmoke(c, gain = 0.42) {
  return [
    round3(clamp(c[0] * gain, 0.12, 1.0)),
    round3(clamp(c[1] * gain, 0.12, 1.0)),
    round3(clamp(c[2] * gain, 0.12, 1.0)),
  ];
}

/**
 * Converts a `#rrggbb` hex color into a saturated HDR `[r, g, b]` array
 * while preserving chromatic vividness (never washing out to white).
 *
 * @param {string} hex
 * @param {number} [gain=2.0]
 * @returns {[number, number, number]}
 */
export function hexToHdrRgb(hex, gain = 2.0) {
  const [r, g, b] = parseHexToUnitRgb(hex);
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);

  if (maxC < 1e-4) {
    return [round3(0.45 * gain), round3(0.45 * gain), round3(0.55 * gain)];
  }

  const sat = (maxC - minC) / maxC;
  if (sat < 0.06) {
    // Near-achromatic ivory/silver pick: preserve clean cool/neutral shimmer without over-blowing
    const v = 0.92 * gain;
    return [round3(v * 0.98), round3(v), round3(v * 1.06)];
  }

  // Normalize to dominant channel and apply chromatic power shaping so secondary channels
  // stay below bloom-desaturation levels while primary hue punches vividly.
  const rn = r / maxC;
  const gn = g / maxC;
  const bn = b / maxC;
  const chromaExp = 1.0 + 0.58 * clamp(sat, 0, 1);
  const intensity = gain * (0.86 + 0.14 * maxC);

  return [
    round3(clamp(Math.pow(rn, chromaExp) * intensity, 0.14, 3.1)),
    round3(clamp(Math.pow(gn, chromaExp) * intensity, 0.14, 3.1)),
    round3(clamp(Math.pow(bn, chromaExp) * intensity, 0.14, 3.1)),
  ];
}

function buildTextPalette({
  edge,
  fill,
  sparkle,
  wish,
  recipient,
  greetEdge = null,
  greetFill = null,
  wishSignatureFill = null,
}) {
  return {
    goldCore: edge,
    goldRim: fill,
    greetEdge: greetEdge ?? mixHdr(edge, sparkle, 0.35),
    greetFill: greetFill ?? mixHdr(fill, edge, 0.35),
    sparkle,
    wish: wish ?? edge,
    recipient: recipient ?? sparkle,
    wishSignature: recipient ?? sparkle,
    wishSignatureFill: wishSignatureFill ?? scaleHdr(recipient ?? fill, 0.82),
    edge,
    fill,
    primary: edge,
    secondary: fill,
    accent: sparkle,
  };
}

function buildSheepPalette(center, left, right) {
  return {
    centerMain: center.contour,
    centerWool: center.wool,
    centerBlush: center.blush,
    centerSparkle: center.sparkle,
    leftMain: left.contour,
    leftWool: left.wool,
    leftBlush: left.blush,
    leftSparkle: left.sparkle,
    rightMain: right.contour,
    rightWool: right.wool,
    rightBlush: right.blush,
    rightSparkle: right.sparkle,
    center,
    left,
    right,
    contour: center.contour,
    sparkle: center.sparkle,
    wool: center.wool,
    blush: center.blush,
  };
}

/**
 * 5 Curated Cinema Firework Color Presets
 */
export const FIREWORK_THEMES = {
  classic: {
    id: 'classic',
    name: '经典跨年',
    previewColors: ['#ffd166', '#ff3ea5', '#7d6bff'],
    primary: [2.05, 0.08, 0.82],     // Pure neon ruby-magenta (near-zero green prevents white bleach!)
    secondary: [0.85, 0.12, 2.15],   // Pure electric royal violet
    accent: [2.15, 1.12, 0.10],      // Rich molten gold (near-zero blue prevents cream bleach!)
    warmAccent: [2.12, 0.28, 0.52],  // Vivid coral crimson-rose
    coolAccent: [0.08, 1.38, 2.15],  // Pure electric sky-cyan
    silverSpark: [1.55, 1.68, 2.05], // Cool diamond silver-blue
    bayColors: [
      [2.02, 0.08, 0.86], // Vivid Magenta
      [2.10, 0.30, 0.54], // Vivid Coral Pink
      [2.12, 1.08, 0.10], // Rich Molten Gold
      [0.08, 1.88, 0.72], // Pure Mint Emerald
      [0.08, 1.32, 2.12], // Pure Sky Cyan
      [0.88, 0.14, 2.12], // Pure Electric Violet
    ],
    willowCore: [2.15, 1.18, 0.22],
    willowTip: [0.42, 0.68, 2.15],
    willowAltTip: [1.45, 0.35, 2.05],
    sheepPalette: buildSheepPalette(
      {
        contour: [2.35, 1.48, 0.42],
        sparkle: [2.65, 2.15, 1.15],
        wool: [0.72, 0.42, 0.12],
        blush: [2.25, 0.68, 1.18],
      },
      {
        contour: [2.15, 0.88, 1.65],
        sparkle: [2.45, 1.85, 2.25],
        wool: [0.62, 0.24, 0.48],
        blush: [2.45, 1.12, 1.85],
      },
      {
        contour: [1.85, 0.98, 2.35],
        sparkle: [2.45, 1.95, 2.45],
        wool: [0.54, 0.28, 0.68],
        blush: [2.35, 1.02, 1.68],
      }
    ),
    textPalette: buildTextPalette({
      edge: [2.35, 1.42, 0.34],
      fill: [1.98, 1.06, 0.22],
      sparkle: [2.65, 2.15, 1.15],
      greetEdge: [2.38, 1.88, 0.96],
      greetFill: [1.88, 1.28, 0.48],
      wish: [2.38, 1.58, 0.46],
      recipient: [2.35, 1.88, 1.42],
      wishSignatureFill: [1.95, 1.38, 0.96],
    }),
    ladderCore: [2.35, 1.18, 0.22],
    ladderSpark: [2.18, 1.05, 0.20],
    ladderHot: [2.68, 1.92, 0.72],
    ladderSmoke: [0.85, 0.42, 0.14],
    shellPalettes: [
      [2.45, 1.88, 0.72],
      [2.18, 0.36, 1.18],
      [1.42, 0.56, 2.35],
      [0.46, 1.72, 2.36],
      [0.54, 2.12, 1.24],
      [2.28, 0.68, 0.96],
      [1.18, 1.34, 2.38],
    ],
  },

  imperial: {
    id: 'imperial',
    name: '盛世鎏金',
    previewColors: ['#ffd166', '#ff4d4d', '#ff9f1c'],
    primary: [2.48, 0.42, 0.38],     // Palace vermilion red
    secondary: [2.55, 1.42, 0.28],   // Molten amber
    accent: [2.55, 1.98, 0.68],      // Imperial gold
    warmAccent: [2.42, 0.88, 0.32],  // Crimson-orange flame
    coolAccent: [2.28, 2.18, 1.85],  // Ivory silver
    silverSpark: [2.35, 2.22, 1.78],
    bayColors: [
      [2.52, 1.95, 0.62], // Imperial gold
      [2.48, 0.42, 0.38], // Vermilion red
      [2.55, 1.38, 0.28], // Molten amber
      [2.32, 0.58, 0.48], // Palace crimson
      [2.35, 2.15, 1.55], // Ivory gold
      [2.45, 1.02, 0.26], // Burnished bronze
    ],
    willowCore: [2.58, 2.12, 0.92],
    willowTip: [2.45, 0.68, 0.36],
    willowAltTip: [2.38, 2.18, 1.55],
    sheepPalette: buildSheepPalette(
      {
        contour: [2.55, 2.02, 0.72],
        sparkle: [2.75, 2.48, 1.82],
        wool: [0.72, 0.50, 0.16],
        blush: [2.48, 0.52, 0.48],
      },
      {
        contour: [2.48, 0.64, 0.46],
        sparkle: [2.65, 2.28, 1.65],
        wool: [0.68, 0.22, 0.18],
        blush: [2.55, 1.68, 0.72],
      },
      {
        contour: [2.55, 1.48, 0.42],
        sparkle: [2.72, 2.38, 1.75],
        wool: [0.70, 0.40, 0.14],
        blush: [2.48, 0.58, 0.44],
      }
    ),
    textPalette: buildTextPalette({
      edge: [2.55, 2.02, 0.72],
      fill: [2.45, 1.24, 0.32],
      sparkle: [2.85, 2.52, 1.78],
      wish: [2.55, 1.98, 0.72],
      recipient: [2.48, 0.68, 0.45],
    }),
    ladderCore: [2.68, 1.78, 0.42],
    ladderSpark: [2.52, 1.42, 0.32],
    ladderHot: [2.88, 2.42, 1.38],
    ladderSmoke: [0.96, 0.48, 0.18],
    shellPalettes: [
      [2.55, 1.98, 0.68],
      [2.48, 0.42, 0.38],
      [2.55, 1.42, 0.28],
      [2.32, 0.58, 0.48],
      [2.35, 2.18, 1.68],
      [2.45, 1.02, 0.26],
    ],
  },

  sakura: {
    id: 'sakura',
    name: '樱花浪漫',
    previewColors: ['#ff85c0', '#ff4d94', '#fff0db'],
    primary: [2.36, 0.62, 1.28],     // Rose magenta
    secondary: [1.72, 0.92, 2.38],   // Soft lilac-violet
    accent: [2.48, 2.16, 1.72],      // Pearl champagne
    warmAccent: [2.42, 0.96, 1.56],  // Sakura blush pink
    coolAccent: [2.05, 1.42, 2.42],  // Lavender mist
    silverSpark: [2.46, 2.24, 2.18],
    bayColors: [
      [2.42, 0.96, 1.56], // Sakura blush
      [2.36, 0.56, 1.24], // Rose magenta
      [2.48, 2.12, 1.68], // Pearl champagne
      [1.76, 0.92, 2.38], // Lilac violet
      [2.42, 1.32, 1.82], // Petal pink
      [2.12, 1.18, 2.35], // Orchid rose
    ],
    willowCore: [2.48, 2.14, 1.76],
    willowTip: [2.38, 0.72, 1.42],
    willowAltTip: [1.78, 0.96, 2.38],
    sheepPalette: buildSheepPalette(
      {
        contour: [2.45, 1.15, 1.72],
        sparkle: [2.72, 2.42, 2.28],
        wool: [0.68, 0.34, 0.48],
        blush: [2.48, 0.58, 1.18],
      },
      {
        contour: [2.48, 2.08, 1.62],
        sparkle: [2.76, 2.48, 2.18],
        wool: [0.72, 0.56, 0.42],
        blush: [2.42, 0.78, 1.36],
      },
      {
        contour: [1.82, 0.98, 2.38],
        sparkle: [2.68, 2.36, 2.48],
        wool: [0.54, 0.30, 0.72],
        blush: [2.45, 0.88, 1.45],
      }
    ),
    textPalette: buildTextPalette({
      edge: [2.45, 1.18, 1.72],
      fill: [2.32, 0.68, 1.28],
      sparkle: [2.78, 2.46, 2.18],
      wish: [2.45, 1.38, 1.78],
      recipient: [2.48, 2.08, 1.62],
    }),
    ladderCore: [2.52, 1.42, 1.28],
    ladderSpark: [2.45, 1.12, 0.98],
    ladderHot: [2.82, 2.36, 2.05],
    ladderSmoke: [0.92, 0.44, 0.58],
    shellPalettes: [
      [2.42, 0.96, 1.56],
      [2.36, 0.56, 1.24],
      [2.48, 2.12, 1.68],
      [1.76, 0.92, 2.38],
      [2.42, 1.32, 1.82],
      [2.12, 1.18, 2.35],
    ],
  },

  aurora: {
    id: 'aurora',
    name: '极光幻蓝',
    previewColors: ['#4df3ff', '#5a8cff', '#4dffc3'],
    primary: [0.44, 2.12, 2.45],     // Glacial aurora cyan
    secondary: [0.58, 1.02, 2.48],   // Sapphire indigo
    accent: [2.12, 2.28, 1.65],      // Ice gold
    warmAccent: [0.46, 2.28, 1.48],  // Northern-lights emerald
    coolAccent: [1.48, 0.82, 2.45],  // Ultraviolet
    silverSpark: [2.05, 2.36, 2.48],
    bayColors: [
      [0.44, 2.12, 2.45], // Aurora cyan
      [0.58, 1.02, 2.48], // Sapphire indigo
      [0.46, 2.28, 1.48], // Borealis emerald
      [1.48, 0.82, 2.45], // Ultraviolet
      [1.88, 2.26, 2.45], // Glacier silver
      [0.62, 1.68, 2.45], // Ice azure
    ],
    willowCore: [2.08, 2.35, 2.45],
    willowTip: [0.44, 2.08, 2.45],
    willowAltTip: [0.52, 2.26, 1.52],
    sheepPalette: buildSheepPalette(
      {
        contour: [0.62, 2.18, 2.46],
        sparkle: [2.35, 2.58, 2.68],
        wool: [0.18, 0.58, 0.74],
        blush: [1.65, 0.92, 2.45],
      },
      {
        contour: [0.54, 2.26, 1.56],
        sparkle: [2.25, 2.62, 2.38],
        wool: [0.18, 0.64, 0.44],
        blush: [0.82, 1.85, 2.48],
      },
      {
        contour: [0.82, 1.18, 2.48],
        sparkle: [2.28, 2.42, 2.68],
        wool: [0.24, 0.34, 0.74],
        blush: [1.56, 0.88, 2.42],
      }
    ),
    textPalette: buildTextPalette({
      edge: [0.64, 2.22, 2.48],
      fill: [0.48, 1.48, 2.35],
      sparkle: [2.38, 2.58, 2.52],
      wish: [0.62, 2.26, 2.22],
      recipient: [1.56, 1.02, 2.45],
    }),
    ladderCore: [1.95, 2.18, 1.38],
    ladderSpark: [0.62, 2.12, 2.28],
    ladderHot: [2.42, 2.58, 2.22],
    ladderSmoke: [0.24, 0.68, 0.88],
    shellPalettes: [
      [0.44, 2.12, 2.45],
      [0.58, 1.02, 2.48],
      [0.46, 2.28, 1.48],
      [1.48, 0.82, 2.45],
      [2.12, 2.28, 1.65],
      [0.62, 1.68, 2.45],
    ],
  },

  cyber: {
    id: 'cyber',
    name: '赛博霓虹',
    previewColors: ['#ff2ea6', '#00f0ff', '#9b5cff'],
    primary: [2.42, 0.34, 1.42],     // Electric hot magenta
    secondary: [0.32, 2.18, 2.48],   // Laser cyan
    accent: [2.48, 2.08, 0.56],      // Plasma gold
    warmAccent: [2.42, 0.58, 1.78],  // Neon pink-violet
    coolAccent: [1.28, 0.54, 2.48],  // Neon violet
    silverSpark: [2.15, 2.42, 2.52],
    bayColors: [
      [2.42, 0.34, 1.42], // Hot magenta
      [0.32, 2.18, 2.48], // Laser cyan
      [1.28, 0.54, 2.48], // Neon violet
      [2.48, 2.08, 0.56], // Plasma gold
      [0.44, 2.28, 1.56], // Cyber acid mint
      [2.38, 0.62, 2.18], // Hyper orchid
    ],
    willowCore: [2.48, 2.08, 0.68],
    willowTip: [0.32, 2.18, 2.48],
    willowAltTip: [2.42, 0.36, 1.42],
    sheepPalette: buildSheepPalette(
      {
        contour: [0.38, 2.22, 2.48],
        sparkle: [2.52, 2.48, 2.28],
        wool: [0.16, 0.58, 0.74],
        blush: [2.45, 0.38, 1.45],
      },
      {
        contour: [2.42, 0.38, 1.45],
        sparkle: [2.62, 2.18, 2.38],
        wool: [0.66, 0.16, 0.42],
        blush: [0.42, 2.18, 2.45],
      },
      {
        contour: [1.38, 0.58, 2.48],
        sparkle: [2.48, 2.22, 2.58],
        wool: [0.38, 0.20, 0.74],
        blush: [2.45, 0.48, 1.52],
      }
    ),
    textPalette: buildTextPalette({
      edge: [0.38, 2.22, 2.48],
      fill: [2.42, 0.38, 1.42],
      sparkle: [2.58, 2.32, 1.08],
      wish: [2.42, 0.64, 1.72],
      recipient: [0.38, 2.22, 2.48],
    }),
    ladderCore: [2.52, 1.95, 0.52],
    ladderSpark: [2.42, 0.44, 1.45],
    ladderHot: [0.58, 2.32, 2.55],
    ladderSmoke: [0.68, 0.26, 0.82],
    shellPalettes: [
      [2.42, 0.34, 1.42],
      [0.32, 2.18, 2.48],
      [1.28, 0.54, 2.48],
      [2.48, 2.08, 0.56],
      [0.44, 2.28, 1.56],
      [2.38, 0.62, 2.18],
    ],
  },

  corp_tech: {
    id: 'corp_tech',
    name: '科技蓝金',
    previewColors: ['#38bdf8', '#2563eb', '#f5c451'],
    primary: [0.14, 0.96, 2.25],     // Electric tech azure
    secondary: [0.06, 1.65, 2.18],   // Bright cyan-blue
    accent: [2.15, 1.42, 0.30],      // Champagne gold
    warmAccent: [1.95, 1.18, 0.42],  // Warm amber-gold accent
    coolAccent: [0.22, 1.85, 2.22],  // Cool plasma cyan
    silverSpark: [1.65, 1.82, 2.15], // Cool titanium silver
    bayColors: [
      [0.14, 0.96, 2.25], // Electric tech azure
      [0.06, 1.65, 2.18], // Bright cyan-blue
      [2.15, 1.42, 0.30], // Champagne gold
      [0.22, 1.85, 2.22], // Plasma cyan
      [1.95, 1.18, 0.42], // Warm gold
      [1.65, 1.82, 2.15], // Titanium silver
    ],
    willowCore: [2.15, 1.48, 0.42],
    willowTip: [0.06, 1.65, 2.18],
    willowAltTip: [0.14, 0.96, 2.25],
    sheepPalette: buildSheepPalette(
      {
        contour: [0.22, 1.72, 2.25],
        sparkle: [2.25, 1.98, 1.42],
        wool: [0.12, 0.48, 0.72],
        blush: [2.15, 1.42, 0.30],
      },
      {
        contour: [2.15, 1.42, 0.30],
        sparkle: [2.35, 2.12, 1.55],
        wool: [0.64, 0.42, 0.14],
        blush: [0.22, 1.85, 2.22],
      },
      {
        contour: [0.14, 0.96, 2.25],
        sparkle: [1.85, 2.08, 2.32],
        wool: [0.12, 0.34, 0.74],
        blush: [1.95, 1.18, 0.42],
      }
    ),
    textPalette: buildTextPalette({
      edge: [2.15, 1.42, 0.30],
      fill: [0.22, 1.48, 2.22],
      sparkle: [2.28, 2.14, 1.68],
      wish: [2.15, 1.52, 0.44],
      recipient: [0.22, 1.85, 2.22],
    }),
    ladderCore: [2.15, 1.46, 0.36],
    ladderSpark: [0.22, 1.68, 2.22],
    ladderHot: [2.35, 2.12, 1.58],
    ladderSmoke: [0.24, 0.56, 0.86],
    shellPalettes: [
      [0.14, 0.96, 2.25],
      [0.06, 1.65, 2.18],
      [2.15, 1.42, 0.30],
      [1.95, 1.18, 0.42],
      [0.22, 1.85, 2.22],
      [1.65, 1.82, 2.15],
    ],
  },

  corp_industry: {
    id: 'corp_industry',
    name: '中国红金',
    previewColors: ['#ef4444', '#f59e0b', '#fde047'],
    primary: [2.22, 0.16, 0.22],     // Crimson corporate red
    secondary: [2.18, 0.88, 0.12],   // Warm amber gold
    accent: [2.25, 1.48, 0.20],      // Imperial gold
    warmAccent: [2.15, 0.35, 0.18],  // Scarlet vermilion
    coolAccent: [2.05, 1.25, 0.38],  // Warm champagne bronze
    silverSpark: [1.95, 1.82, 1.48], // Warm ivory silver
    bayColors: [
      [2.22, 0.16, 0.22], // Crimson red
      [2.25, 1.48, 0.20], // Imperial gold
      [2.18, 0.88, 0.12], // Warm amber gold
      [2.15, 0.35, 0.18], // Scarlet vermilion
      [2.05, 1.25, 0.38], // Champagne bronze
      [1.95, 1.82, 1.48], // Ivory silver
    ],
    willowCore: [2.25, 1.48, 0.24],
    willowTip: [2.22, 0.16, 0.22],
    willowAltTip: [2.18, 0.88, 0.12],
    sheepPalette: buildSheepPalette(
      {
        contour: [2.25, 1.48, 0.20],
        sparkle: [2.38, 2.14, 1.48],
        wool: [0.72, 0.44, 0.12],
        blush: [2.22, 0.16, 0.22],
      },
      {
        contour: [2.22, 0.16, 0.22],
        sparkle: [2.32, 1.92, 1.38],
        wool: [0.68, 0.16, 0.16],
        blush: [2.25, 1.48, 0.20],
      },
      {
        contour: [2.18, 0.88, 0.12],
        sparkle: [2.35, 2.04, 1.42],
        wool: [0.70, 0.36, 0.12],
        blush: [2.15, 0.35, 0.18],
      }
    ),
    textPalette: buildTextPalette({
      edge: [2.25, 1.48, 0.20],
      fill: [2.18, 0.88, 0.12],
      sparkle: [2.38, 2.12, 1.52],
      wish: [2.25, 1.48, 0.24],
      recipient: [2.22, 0.28, 0.24],
    }),
    ladderCore: [2.25, 1.42, 0.22],
    ladderSpark: [2.22, 0.28, 0.20],
    ladderHot: [2.45, 2.12, 1.45],
    ladderSmoke: [0.88, 0.34, 0.14],
    shellPalettes: [
      [2.22, 0.16, 0.22],
      [2.18, 0.88, 0.12],
      [2.25, 1.48, 0.20],
      [2.15, 0.35, 0.18],
      [2.05, 1.25, 0.38],
      [1.95, 1.82, 1.48],
    ],
  },

  corp_finance: {
    id: 'corp_finance',
    name: '黑金香槟',
    previewColors: ['#e8c574', '#d4af37', '#cbd5e1'],
    primary: [2.15, 1.56, 0.52],     // Champagne gold
    secondary: [1.62, 1.78, 2.08],   // Platinum silver
    accent: [2.22, 1.32, 0.28],      // Warm bullion gold
    warmAccent: [2.02, 0.96, 0.24],  // Sovereign amber
    coolAccent: [1.38, 1.62, 2.05],  // Cool steel platinum
    silverSpark: [1.85, 1.90, 2.05], // Diamond platinum
    bayColors: [
      [2.15, 1.56, 0.52], // Champagne gold
      [1.62, 1.78, 2.08], // Platinum silver
      [2.22, 1.32, 0.28], // Bullion gold
      [2.02, 0.96, 0.24], // Sovereign amber
      [1.38, 1.62, 2.05], // Steel platinum
      [1.85, 1.90, 2.05], // Diamond platinum
    ],
    willowCore: [2.22, 1.46, 0.42],
    willowTip: [1.62, 1.78, 2.08],
    willowAltTip: [2.02, 0.96, 0.24],
    sheepPalette: buildSheepPalette(
      {
        contour: [2.15, 1.56, 0.52],
        sparkle: [2.35, 2.18, 1.82],
        wool: [0.68, 0.50, 0.20],
        blush: [2.02, 0.96, 0.24],
      },
      {
        contour: [1.62, 1.78, 2.08],
        sparkle: [2.12, 2.20, 2.34],
        wool: [0.46, 0.52, 0.64],
        blush: [2.15, 1.56, 0.52],
      },
      {
        contour: [2.22, 1.32, 0.28],
        sparkle: [2.38, 2.12, 1.68],
        wool: [0.70, 0.44, 0.14],
        blush: [1.38, 1.62, 2.05],
      }
    ),
    textPalette: buildTextPalette({
      edge: [2.15, 1.56, 0.52],
      fill: [2.02, 1.18, 0.34],
      sparkle: [2.32, 2.24, 2.08],
      wish: [2.22, 1.42, 0.38],
      recipient: [1.62, 1.78, 2.08],
    }),
    ladderCore: [2.22, 1.44, 0.38],
    ladderSpark: [2.02, 1.24, 0.42],
    ladderHot: [2.42, 2.22, 1.86],
    ladderSmoke: [0.72, 0.58, 0.36],
    shellPalettes: [
      [2.15, 1.56, 0.52],
      [1.62, 1.78, 2.08],
      [2.22, 1.32, 0.28],
      [2.02, 0.96, 0.24],
      [1.38, 1.62, 2.05],
      [1.85, 1.90, 2.05],
    ],
  },

  corp_eco: {
    id: 'corp_eco',
    name: '墨绿流金',
    previewColors: ['#10b981', '#06b6d4', '#fbbf24'],
    primary: [0.10, 1.92, 0.88],     // Emerald jade
    secondary: [0.08, 1.52, 1.88],   // Deep eco teal
    accent: [2.15, 1.44, 0.28],      // Warm solar gold
    warmAccent: [1.88, 1.62, 0.32],  // Harvest amber-gold
    coolAccent: [0.18, 1.98, 1.42],  // Mint-jade aurora
    silverSpark: [1.62, 1.96, 1.82], // Seafoam silver
    bayColors: [
      [0.10, 1.92, 0.88], // Emerald jade
      [0.08, 1.52, 1.88], // Deep eco teal
      [2.15, 1.44, 0.28], // Warm solar gold
      [0.18, 1.98, 1.42], // Mint-jade
      [1.88, 1.62, 0.32], // Harvest gold
      [1.62, 1.96, 1.82], // Seafoam silver
    ],
    willowCore: [2.15, 1.48, 0.34],
    willowTip: [0.10, 1.92, 0.88],
    willowAltTip: [0.08, 1.52, 1.88],
    sheepPalette: buildSheepPalette(
      {
        contour: [0.14, 1.94, 0.96],
        sparkle: [2.12, 2.26, 1.92],
        wool: [0.12, 0.58, 0.36],
        blush: [2.15, 1.44, 0.28],
      },
      {
        contour: [2.15, 1.44, 0.28],
        sparkle: [2.32, 2.14, 1.52],
        wool: [0.64, 0.44, 0.14],
        blush: [0.18, 1.98, 1.42],
      },
      {
        contour: [0.08, 1.52, 1.88],
        sparkle: [1.82, 2.18, 2.12],
        wool: [0.10, 0.46, 0.62],
        blush: [1.88, 1.62, 0.32],
      }
    ),
    textPalette: buildTextPalette({
      edge: [2.15, 1.44, 0.28],
      fill: [0.14, 1.88, 0.96],
      sparkle: [2.18, 2.24, 1.88],
      wish: [1.88, 1.62, 0.32],
      recipient: [0.18, 1.98, 1.42],
    }),
    ladderCore: [2.15, 1.46, 0.32],
    ladderSpark: [0.14, 1.88, 0.98],
    ladderHot: [2.28, 2.22, 1.76],
    ladderSmoke: [0.18, 0.64, 0.48],
    shellPalettes: [
      [0.10, 1.92, 0.88],
      [0.08, 1.52, 1.88],
      [2.15, 1.44, 0.28],
      [1.88, 1.62, 0.32],
      [0.18, 1.98, 1.42],
      [1.62, 1.96, 1.82],
    ],
  },
};

/**
 * Synthesizes a complete cinema theme from 3 user-picked hex colors
 * (主色, 辅色, 鎏金高光).
 *
 * @param {{ primaryHex?: string, secondaryHex?: string, accentHex?: string }} opts
 */
export function buildCustomTheme({
  primaryHex = '#ff4fa3',
  secondaryHex = '#7d6bff',
  accentHex = '#ffd166',
} = {}) {
  const pHex = primaryHex || '#ff4fa3';
  const sHex = secondaryHex || '#7d6bff';
  const aHex = accentHex || '#ffd166';

  const primary = hexToHdrRgb(pHex, 2.28);
  const secondary = hexToHdrRgb(sHex, 2.28);
  const accent = hexToHdrRgb(aHex, 2.46);

  const warmAccent = hexToHdrRgb(shiftHexHue(pHex, 0.06, 1.05, 0.04), 2.24);
  const coolAccent = hexToHdrRgb(shiftHexHue(sHex, -0.08, 1.05, 0.04), 2.24);
  const silverSpark = mixHdr(accent, [2.15, 2.22, 2.38], 0.58);

  const bayColors = [
    primary,
    warmAccent,
    accent,
    coolAccent,
    secondary,
    mixHdr(primary, secondary, 0.45),
  ];

  const willowCore = mixHdr(accent, [2.48, 2.32, 1.85], 0.35);
  const willowTip = secondary;
  const willowAltTip = primary;

  const sheepPalette = buildSheepPalette(
    {
      contour: accent,
      sparkle: silverSpark,
      wool: scaleHdr(accent, 0.28),
      blush: primary,
    },
    {
      contour: primary,
      sparkle: mixHdr(primary, silverSpark, 0.45),
      wool: scaleHdr(primary, 0.28),
      blush: accent,
    },
    {
      contour: secondary,
      sparkle: mixHdr(secondary, silverSpark, 0.45),
      wool: scaleHdr(secondary, 0.28),
      blush: primary,
    }
  );

  const textPalette = buildTextPalette({
    edge: accent,
    fill: mixHdr(primary, accent, 0.35),
    sparkle: mixHdr(accent, [2.65, 2.55, 2.35], 0.45),
    wish: mixHdr(accent, primary, 0.25),
    recipient: mixHdr(secondary, accent, 0.3),
  });

  const ladderCore = mixHdr(accent, [2.58, 1.65, 0.44], 0.25);
  const ladderSpark = mixHdr(accent, primary, 0.18);
  const ladderHot = mixHdr(accent, [2.85, 2.45, 1.75], 0.45);
  const ladderSmoke = clampSmoke(mixHdr(accent, primary, 0.3), 0.36);

  const shellPalettes = [
    primary,
    secondary,
    accent,
    warmAccent,
    coolAccent,
    mixHdr(primary, secondary, 0.5),
    silverSpark,
  ];

  return {
    id: 'custom',
    name: '自定义主题',
    previewColors: [pHex, sHex, aHex],
    primary,
    secondary,
    accent,
    warmAccent,
    coolAccent,
    silverSpark,
    bayColors,
    willowCore,
    willowTip,
    willowAltTip,
    sheepPalette,
    textPalette,
    ladderCore,
    ladderSpark,
    ladderHot,
    ladderSmoke,
    shellPalettes,
  };
}

/**
 * Resolves either a preset ID or a custom `{ id: 'custom', primaryHex, secondaryHex, accentHex }`
 * spec into a complete firework theme object.
 *
 * @param {string|object} themeIdOrCustom
 * @returns {object}
 */
export function getTheme(themeIdOrCustom) {
  if (!themeIdOrCustom) return FIREWORK_THEMES.classic;

  if (typeof themeIdOrCustom === 'string') {
    if (themeIdOrCustom === 'custom') {
      return buildCustomTheme();
    }
    return FIREWORK_THEMES[themeIdOrCustom] ?? FIREWORK_THEMES.classic;
  }

  if (typeof themeIdOrCustom === 'object') {
    if (
      Array.isArray(themeIdOrCustom.bayColors) &&
      Array.isArray(themeIdOrCustom.shellPalettes) &&
      themeIdOrCustom.textPalette
    ) {
      return themeIdOrCustom;
    }
    const id = themeIdOrCustom.id ?? themeIdOrCustom.theme;
    if (id === 'custom') {
      return buildCustomTheme({
        primaryHex: themeIdOrCustom.primaryHex,
        secondaryHex: themeIdOrCustom.secondaryHex,
        accentHex: themeIdOrCustom.accentHex,
      });
    }
    if (typeof id === 'string' && FIREWORK_THEMES[id]) {
      return FIREWORK_THEMES[id];
    }
  }

  return FIREWORK_THEMES.classic;
}
