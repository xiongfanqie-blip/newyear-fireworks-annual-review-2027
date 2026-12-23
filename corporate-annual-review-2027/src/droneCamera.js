const LOOP_DURATION = 32.0;
const CORPORATE_DURATION = 60.0;

const NEUTRAL_STATE = Object.freeze({
  zoom: 1.0,
  panX: 0,
  panY: 0,
  roll: 0,
  camOffsetX: 0,
  camOffsetY: 0,
  camOffsetZ: 0,
  yaw: 0,
  pitch: 0,
  flyPhase: 0,
  phaseLabel: '',
});

function getPhaseLabel(t) {
  if (t < 4.85) return '🎥 航拍平稳推进 · 盛唐光影序幕';
  if (t < 7.75) return '🎥 零点宏大拉远 · 盛唐金阁全景';
  if (t < 11.95) return '🎥 高空缓镜横移 · 瑞羊与繁花';
  if (t < 19.95) return '🎥 梦境缓镜穿行 · 万灯与回忆画廊';
  return '🎥 史诗广角拉远 · 锦冠垂柳终章';
}

function getCorporatePhaseLabel(t) {
  if (t < 6.0) return '🎥 航拍平稳推进 · 2026 序幕';
  if (t < 12.0) return '🎥 全景拉远定格 · 品牌 Logo 汇聚';
  if (t < 24.0) return '🎥 节奏微推镜 · 年度核心数据';
  if (t < 40.0) return '🎥 平稳横移穿行 · 企业大事记巨幕';
  if (t < 50.0) return '🎥 缓镜上仰致敬 · 团队与荣誉';
  return '🎥 史诗广角拉远 · 展望 2027 终章';
}

// C1-continuous keyframes across the 32.0s show (t = 0 and t = 32 are identical for seamless looping)
// Stately IMAX aerial dolly/crane motion: horizon stays practically level (|roll| <= 0.006 rad)
const KEYFRAMES = [
  // 0.0s - 4.85s: Opening Glide (gentle forward dolly push, centered framing)
  { t: 0.0,   zoom: 1.01, panX:  0.000, panY:  0.000, roll:  0.000, camOffsetX:  0.00, camOffsetY: 0.00, camOffsetZ:  0.0, yaw:  0.000, pitch: 0.000 },
  { t: 2.40,  zoom: 1.05, panX: -0.004, panY: -0.002, roll:  0.002, camOffsetX: -0.20, camOffsetY: 0.09, camOffsetZ: -1.3, yaw: -0.004, pitch: 0.003 },
  { t: 4.85,  zoom: 1.09, panX:  0.000, panY:  0.000, roll:  0.000, camOffsetX:  0.00, camOffsetY: 0.16, camOffsetZ: -2.6, yaw:  0.000, pitch: 0.005 },

  // 4.85s - 7.75s: 2027 Zero-Hour Epic Pullback (completely level & centered for 2027 新年快乐 + Tang Palace)
  { t: 6.35,  zoom: 1.01, panX:  0.000, panY:  0.000, roll:  0.000, camOffsetX:  0.00, camOffsetY: 0.00, camOffsetZ:  0.1, yaw:  0.000, pitch: 0.000 },
  { t: 7.75,  zoom: 1.01, panX:  0.000, panY:  0.000, roll:  0.000, camOffsetX:  0.00, camOffsetY: 0.00, camOffsetZ:  0.2, yaw:  0.000, pitch: 0.000 },

  // 7.75s - 11.95s: Bouquet & Lambs (gentle slow panoramic sweep)
  { t: 9.85,  zoom: 1.05, panX: -0.014, panY: -0.004, roll: -0.004, camOffsetX: -0.60, camOffsetY: 0.20, camOffsetZ: -0.3, yaw: -0.010, pitch: 0.004 },
  { t: 11.95, zoom: 1.02, panX:  0.012, panY: -0.003, roll:  0.004, camOffsetX:  0.52, camOffsetY: 0.26, camOffsetZ: -0.5, yaw:  0.009, pitch: 0.005 },

  // 11.95s - 19.95s: Act 5 Starlight Cinema Corridor (steady, dreamy slow dolly-in past 3D sky lanterns)
  { t: 13.95, zoom: 1.07, panX: -0.015, panY: -0.008, roll: -0.005, camOffsetX: -0.65, camOffsetY: 0.38, camOffsetZ: -2.0, yaw: -0.012, pitch: 0.007 },
  { t: 15.95, zoom: 1.11, panX:  0.000, panY: -0.008, roll:  0.000, camOffsetX:  0.00, camOffsetY: 0.45, camOffsetZ: -3.4, yaw:  0.000, pitch: 0.008 },
  { t: 17.95, zoom: 1.08, panX:  0.015, panY: -0.008, roll:  0.005, camOffsetX:  0.65, camOffsetY: 0.40, camOffsetZ: -2.3, yaw:  0.012, pitch: 0.007 },
  { t: 19.95, zoom: 1.04, panX:  0.000, panY: -0.004, roll:  0.000, camOffsetX:  0.00, camOffsetY: 0.26, camOffsetZ: -1.4, yaw:  0.000, pitch: 0.004 },

  // 19.95s - 32.0s: Hero Willow & Grand Finale Pullback (slow majestic wide pullback)
  { t: 24.80, zoom: 1.02, panX:  0.000, panY: -0.001, roll:  0.000, camOffsetX:  0.00, camOffsetY: 0.10, camOffsetZ: -0.5, yaw:  0.000, pitch: 0.002 },
  { t: 29.20, zoom: 1.01, panX:  0.000, panY:  0.000, roll:  0.000, camOffsetX:  0.00, camOffsetY: 0.00, camOffsetZ: -0.1, yaw:  0.000, pitch: 0.000 },
  { t: 32.00, zoom: 1.01, panX:  0.000, panY:  0.000, roll:  0.000, camOffsetX:  0.00, camOffsetY: 0.00, camOffsetZ:  0.0, yaw:  0.000, pitch: 0.000 },
];

// C1-continuous keyframes across the 60.0s corporate show (t = 0 and t = 60 are identical)
// Executive IMAX dolly/crane motion matching the 6 corporate acts (|roll| <= 0.005 rad)
const CORPORATE_KEYFRAMES = [
  // Act 1 (0.0s - 6.0s): Opening Curtain — steady forward dolly push, centered framing
  { t: 0.0,   zoom: 1.01, panX:  0.000, panY:  0.000, roll:  0.000, camOffsetX:  0.00, camOffsetY: 0.00, camOffsetZ:  0.0, yaw:  0.000, pitch: 0.000 },
  { t: 3.0,   zoom: 1.05, panX: -0.004, panY: -0.002, roll:  0.002, camOffsetX: -0.18, camOffsetY: 0.08, camOffsetZ: -1.1, yaw: -0.003, pitch: 0.003 },
  { t: 6.0,   zoom: 1.03, panX:  0.000, panY:  0.000, roll:  0.000, camOffsetX:  0.00, camOffsetY: 0.12, camOffsetZ: -0.8, yaw:  0.000, pitch: 0.002 },

  // Act 2 (6.0s - 12.0s): Logo Assembly — level wide framing for clean logo symmetry
  { t: 9.0,   zoom: 1.01, panX:  0.000, panY:  0.000, roll:  0.000, camOffsetX:  0.00, camOffsetY: 0.04, camOffsetZ:  0.2, yaw:  0.000, pitch: 0.000 },
  { t: 12.0,  zoom: 1.02, panX:  0.000, panY:  0.000, roll:  0.000, camOffsetX:  0.00, camOffsetY: 0.06, camOffsetZ: -0.2, yaw:  0.000, pitch: 0.001 },

  // Act 3 (12.0s - 24.0s): Annual KPI Data — subtle rhythmic micro-push on each 3s KPI beat
  { t: 15.0,  zoom: 1.05, panX: -0.008, panY: -0.002, roll: -0.003, camOffsetX: -0.36, camOffsetY: 0.14, camOffsetZ: -1.3, yaw: -0.006, pitch: 0.003 },
  { t: 18.0,  zoom: 1.03, panX:  0.008, panY: -0.002, roll:  0.003, camOffsetX:  0.36, camOffsetY: 0.16, camOffsetZ: -0.9, yaw:  0.006, pitch: 0.003 },
  { t: 21.0,  zoom: 1.06, panX: -0.006, panY: -0.003, roll: -0.002, camOffsetX: -0.28, camOffsetY: 0.18, camOffsetZ: -1.5, yaw: -0.005, pitch: 0.004 },
  { t: 24.0,  zoom: 1.03, panX:  0.000, panY: -0.002, roll:  0.000, camOffsetX:  0.00, camOffsetY: 0.18, camOffsetZ: -0.9, yaw:  0.000, pitch: 0.003 },

  // Act 4 (24.0s - 40.0s): Milestones Sky Cinema — smooth panoramic tracking glide
  { t: 28.0,  zoom: 1.06, panX: -0.014, panY: -0.005, roll: -0.004, camOffsetX: -0.62, camOffsetY: 0.30, camOffsetZ: -1.8, yaw: -0.010, pitch: 0.005 },
  { t: 32.0,  zoom: 1.09, panX:  0.000, panY: -0.006, roll:  0.000, camOffsetX:  0.00, camOffsetY: 0.36, camOffsetZ: -2.6, yaw:  0.000, pitch: 0.006 },
  { t: 36.0,  zoom: 1.07, panX:  0.014, panY: -0.005, roll:  0.004, camOffsetX:  0.62, camOffsetY: 0.32, camOffsetZ: -2.0, yaw:  0.010, pitch: 0.005 },
  { t: 40.0,  zoom: 1.03, panX:  0.000, panY: -0.003, roll:  0.000, camOffsetX:  0.00, camOffsetY: 0.24, camOffsetZ: -1.1, yaw:  0.000, pitch: 0.004 },

  // Act 5 (40.0s - 50.0s): Team & Honors — gentle upward crane lift & serene pan
  { t: 45.0,  zoom: 1.05, panX: -0.006, panY: -0.006, roll: -0.002, camOffsetX: -0.26, camOffsetY: 0.42, camOffsetZ: -1.5, yaw: -0.005, pitch: 0.009 },
  { t: 50.0,  zoom: 1.02, panX:  0.000, panY: -0.003, roll:  0.000, camOffsetX:  0.00, camOffsetY: 0.24, camOffsetZ: -0.7, yaw:  0.000, pitch: 0.005 },

  // Act 6 (50.0s - 60.0s): Vision 2027 & Finale — epic wide IMAX pullback returning to origin
  { t: 55.0,  zoom: 1.01, panX:  0.000, panY: -0.001, roll:  0.000, camOffsetX:  0.00, camOffsetY: 0.08, camOffsetZ:  0.1, yaw:  0.000, pitch: 0.001 },
  { t: 60.0,  zoom: 1.01, panX:  0.000, panY:  0.000, roll:  0.000, camOffsetX:  0.00, camOffsetY: 0.00, camOffsetZ:  0.0, yaw:  0.000, pitch: 0.000 },
];

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// Cosine ease-in-out has zero derivative at both endpoints, ensuring C1-continuity across keyframes
function easeCosine(u) {
  const c = clamp(u, 0, 1);
  return 0.5 - 0.5 * Math.cos(Math.PI * c);
}

function lerp(a, b, w) {
  return a + (b - a) * w;
}

/**
 * Evaluates a smooth, deterministic, C1-continuous drone camera flight path
 * (32s for couple mode, 60s for corporate mode).
 * @param {number} time Current timeline elapsed time in seconds.
 * @param {boolean} [enabled=true] Whether drone camera flight is enabled.
 * @param {string} [mode='couple'] Show mode ('couple' or 'corporate').
 * @returns {{
 *   zoom: number,
 *   panX: number,
 *   panY: number,
 *   roll: number,
 *   camOffsetX: number,
 *   camOffsetY: number,
 *   camOffsetZ: number,
 *   yaw: number,
 *   pitch: number,
 *   flyPhase: number,
 *   phaseLabel: string
 * }}
 */
export function evaluateDroneCamera(time, enabled = true, mode = 'couple') {
  if (!enabled) {
    return { ...NEUTRAL_STATE };
  }

  const isCorporate = mode === 'corporate';
  const loopDuration = isCorporate ? CORPORATE_DURATION : LOOP_DURATION;
  const keyframes = isCorporate ? CORPORATE_KEYFRAMES : KEYFRAMES;

  const safeTime = Number.isFinite(time) ? time : 0;
  const t = ((safeTime % loopDuration) + loopDuration) % loopDuration;

  let k0 = keyframes[0];
  let k1 = keyframes[keyframes.length - 1];

  for (let i = 0; i < keyframes.length - 1; i++) {
    if (t >= keyframes[i].t && t <= keyframes[i + 1].t) {
      k0 = keyframes[i];
      k1 = keyframes[i + 1];
      break;
    }
  }

  const span = Math.max(1e-6, k1.t - k0.t);
  const w = easeCosine((t - k0.t) / span);

  const rawZoom = lerp(k0.zoom, k1.zoom, w);
  const panX = lerp(k0.panX, k1.panX, w);
  const panY = lerp(k0.panY, k1.panY, w);
  const roll = lerp(k0.roll, k1.roll, w);
  const camOffsetX = lerp(k0.camOffsetX, k1.camOffsetX, w);
  const camOffsetY = lerp(k0.camOffsetY, k1.camOffsetY, w);
  const camOffsetZ = lerp(k0.camOffsetZ, k1.camOffsetZ, w);
  const yaw = lerp(k0.yaw, k1.yaw, w);
  const pitch = lerp(k0.pitch, k1.pitch, w);

  // Critical edge-safety guarantee so GPU composite never exposes black corner borders
  const minSafeZoom =
    1.0 + Math.abs(panX) * 2.15 + Math.abs(panY) * 2.15 + Math.abs(roll) * 1.45;
  const zoom = Math.max(rawZoom, minSafeZoom);

  return {
    zoom,
    panX,
    panY,
    roll,
    camOffsetX,
    camOffsetY,
    camOffsetZ,
    yaw,
    pitch,
    flyPhase: t / loopDuration,
    phaseLabel: isCorporate ? getCorporatePhaseLabel(t) : getPhaseLabel(t),
  };
}
