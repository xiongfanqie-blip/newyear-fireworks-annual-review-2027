import * as THREE from 'three';
import { buildSkyLadderData } from './shapes.js';
import { FIREWORK_THEMES, getTheme } from './themes.js';

/**
 * Seeded deterministic PRNG (Mulberry32).
 * Resetting engine.reset() restores the exact initial state so scrubbing and
 * frame-by-frame headless capture match real-time playback 1:1.
 */
function createMulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function hash01(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function setAttrUploadRange(attr, floatCount) {
  attr.needsUpdate = true;
  if (typeof attr.clearUpdateRanges === 'function') {
    attr.clearUpdateRanges();
    if (floatCount > 0) attr.addUpdateRange(0, floatCount);
  } else if (attr.updateRange) {
    attr.updateRange.offset = 0;
    attr.updateRange.count = floatCount;
  }
}

function makeQuadGeometry(yMin, yMax) {
  const geom = new THREE.InstancedBufferGeometry();
  const positions = new Float32Array([
    -1, yMin, 0,
     1, yMin, 0,
     1, yMax, 0,
    -1, yMax, 0,
  ]);
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setIndex([0, 1, 2, 0, 2, 3]);
  return geom;
}

/** Curated saturated HDR palettes tuned for bloomThreshold ~ 1.12 */
export const PYRO_PALETTES = {
  goldChampagne: [2.45, 1.88, 0.72],
  goldAmber: [2.55, 1.58, 0.44],
  silverWhite: [1.95, 2.02, 2.28],
  lavenderBlue: [1.18, 1.34, 2.38],
  magenta: [2.18, 0.36, 1.18],
  violet: [1.42, 0.56, 2.35],
  coralPink: [2.28, 0.68, 0.96],
  crimsonRose: [2.22, 0.34, 0.68],
  skyCyan: [0.46, 1.72, 2.36],
  mintEmerald: [0.54, 2.12, 1.24],
  warmOrange: [2.35, 1.05, 0.38],
};

const RAINBOW_CARPET_COLORS = [
  [2.12, 0.38, 1.22], // Magenta
  [2.26, 0.72, 0.96], // Coral pink
  [2.32, 1.68, 0.48], // Warm gold
  [0.54, 2.06, 1.24], // Mint emerald
  [0.48, 1.68, 2.28], // Sky cyan
  [1.38, 0.64, 2.28], // Violet lavender
];

const USER_SHELL_TYPES = ['chrysanthemum', 'peony', 'heroWillow', 'strobe', 'crossette'];

const SMOKE_VERT = /* glsl */ `
  uniform float uAspect;
  attribute vec4 aPosSize;
  attribute vec4 aColorAlpha;
  attribute float aSeed;

  varying vec2 vCorner;
  varying float vSx;
  varying float vSy;
  varying vec4 vColorAlpha;
  varying float vSeed;

  void main() {
    vCorner = position.xy;
    vColorAlpha = aColorAlpha;
    vSeed = aSeed;

    float c = cos(aPosSize.w);
    float s = sin(aPosSize.w);
    vec2 rot = vec2(
      position.x * c - position.y * s,
      position.x * s + position.y * c
    );

    float sx = aPosSize.x + (rot.x * aPosSize.z) / uAspect;
    float sy = aPosSize.y + rot.y * aPosSize.z;
    vSx = sx;
    vSy = sy;

    gl_Position = vec4(sx * 2.0 - 1.0, 1.0 - sy * 2.0, 0.0, 1.0);
  }
`;

const SMOKE_FRAG = /* glsl */ `
  uniform float uAspect;
  uniform float uTime;
  uniform int uLightCount;
  uniform vec4 uLightPosRadius[16];
  uniform vec3 uLightColor[16];

  varying vec2 vCorner;
  varying float vSx;
  varying float vSy;
  varying vec4 vColorAlpha;
  varying float vSeed;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm4(vec2 p) {
    mat2 m = mat2(1.72, 1.27, -1.27, 1.72);
    return 0.53 * noise2(p)
         + 0.26 * noise2(m * p)
         + 0.136 * noise2(m * m * p)
         + 0.074 * noise2(m * m * m * p);
  }

  void main() {
    float waterMask = 1.0 - smoothstep(0.745, 0.752, vSy);
    if (waterMask <= 0.001) discard;

    // Lightweight 4-octave additive wispy FBM smoke veil (zero opaque blobs or edges)
    float r = length(vCorner);
    if (r >= 1.0) discard;

    vec2 drift = vec2(-uTime * 0.045, uTime * 0.025);
    float n = fbm4(vCorner * 4.2 + vec2(vSeed * 19.3, vSeed * 27.1) + drift);
    float wisp = smoothstep(0.0, 0.92, 1.0 - r + (n - 0.55) * 0.85)
               * (0.14 + n * n * 2.15)
               * (1.0 - smoothstep(0.58, 1.0, r));

    // Subtle dynamic re-illumination from nearby active bursts
    vec3 incident = vec3(0.0);
    for (int i = 0; i < 16; i++) {
      if (i >= uLightCount) break;
      vec4 lp = uLightPosRadius[i];
      if (lp.w <= 0.001) continue;
      vec2 d = vec2((vSx - lp.x) * uAspect, vSy - lp.y) / max(lp.z * 1.15, 0.14);
      float atten = lp.w / (1.0 + 2.4 * dot(d, d));
      incident += uLightColor[i] * atten;
    }

    vec3 col = vColorAlpha.rgb + incident * 0.18;
    float energy = wisp * vColorAlpha.a * waterMask;
    if (energy <= 0.0004) discard;

    gl_FragColor = vec4(col * energy, 1.0);
  }
`;

const STREAK_VERT = /* glsl */ `
  uniform float uAspect;
  uniform float uPxH;
  attribute vec4 aEndpoints;
  attribute vec4 aColorHead;
  attribute vec4 aColorTail;
  attribute vec4 aParams;

  varying vec2 vLocal;
  varying float vSy;
  varying vec3 vColor;
  varying float vIntensity;
  varying float vAlpha;
  varying float vHotCore;
  varying float vFlicker;
  varying float vHalfPx;
  varying float vQuadPx;

  void main() {
    vLocal = position.xy;

    vec2 p0 = vec2(aEndpoints.x * uAspect, aEndpoints.y);
    vec2 p1 = vec2(aEndpoints.z * uAspect, aEndpoints.w);
    vec2 dir = p1 - p0;
    float len = length(dir);
    vec2 fwd = len > 0.00001 ? dir / len : vec2(0.0, 1.0);
    vec2 right = vec2(-fwd.y, fwd.x);

    // Ultra-fine razor-sharp optical silk filament width in pixels
    float resK = max(1.0, uPxH / 1080.0);
    float halfPx = clamp(aColorTail.w * uPxH * 0.34, 0.42 * resK, 1.38 * resK);
    float quadPx = max(halfPx * 1.85, 1.55 * resK);
    vHalfPx = halfPx;
    vQuadPx = quadPx;
    float halfW = quadPx / uPxH;
    float taper = mix(aParams.x, 1.0, position.y);
    float capShift = mix(-0.35, 0.75, position.y) * halfW;

    vec2 posIso = mix(p0, p1, position.y) + fwd * capShift + right * (position.x * halfW * taper);
    float sx = posIso.x / uAspect;
    float sy = posIso.y;
    vSy = sy;

    vColor = mix(aColorTail.rgb, aColorHead.rgb, position.y);
    vIntensity = aColorHead.w;
    vAlpha = aParams.y;
    vHotCore = aParams.z;
    vFlicker = aParams.w;

    gl_Position = vec4(sx * 2.0 - 1.0, 1.0 - sy * 2.0, 0.0, 1.0);
  }
`;

const STREAK_FRAG = /* glsl */ `
  varying vec2 vLocal;
  varying float vSy;
  varying vec3 vColor;
  varying float vIntensity;
  varying float vAlpha;
  varying float vHotCore;
  varying float vFlicker;
  varying float vHalfPx;
  varying float vQuadPx;

  void main() {
    float waterMask = 1.0 - smoothstep(0.745, 0.752, vSy);
    if (waterMask <= 0.001) discard;

    float dPx = abs(vLocal.x) * vQuadPx;   // distance from trail centerline in pixels
    float v = vLocal.y;                    // 0 = tail, 1 = head

    // Crisp needle core with tiny silky glow skirt (NO dark notch at v=0)
    float dNorm = dPx / max(vHalfPx, 0.45);
    float d2 = dNorm * dNorm;
    float filament = exp(-2.45 * d2) + 0.075 * exp(-0.52 * d2);

    float thin = clamp(1.05 / max(vHalfPx, 0.45), 0.9, 1.45);
    float lenProfile = 0.86 + 0.14 * v;
    float head = smoothstep(0.75, 1.0, v);

    vec3 hot = mix(vColor, vec3(1.0, 0.95, 0.86) * max(max(vColor.r, vColor.g), vColor.b), 0.18 * head);
    vec3 col = hot * filament * (0.88 + 0.42 * head + 0.28 * vHotCore) * vIntensity * 1.22;

    float energy = lenProfile * vAlpha * vFlicker * waterMask * thin;
    if (energy <= 0.001) discard;

    gl_FragColor = vec4(col * energy, 1.0);
  }
`;

const SPARK_VERT = /* glsl */ `
  uniform float uAspect;
  uniform float uPxH;
  uniform float uTime;
  attribute vec4 aPosSize;
  attribute vec2 aVel;
  attribute vec4 aColor;

  varying vec2 vCorner;
  varying float vSy;
  varying vec4 vColor;
  varying float vRadPx;
  varying float vQuadPx;
  varying float vSeed;
  varying float vMode;

  void main() {
    vCorner = position.xy;
    vColor = aColor;
    vSeed = fract(sin(dot(aPosSize.xy, vec2(12.9898, 78.233))) * 43758.5453);

    // 4 optical modes encoded in aPosSize.w:
    //   < -2.5        : crisp non-dreamy formation pinpoint (text & lambs)
    //   [-2.5, -1.5)  : 8-point optical diffraction star-glint
    //   [-1.5, -0.5)  : soft expanding ignition / star aura glow
    //   >= -0.5       : crisp pinpoint star with sheer colored halo skirt
    float resK = max(1.0, uPxH / 1080.0);
    float elong = aPosSize.w;
    vMode = elong;

    float radPx;
    float quadPx;
    float driftX = 0.0;
    float driftY = 0.0;
    if (elong < -2.5) {
      radPx = clamp(aPosSize.z * uPxH * 0.22, 0.58 * resK, 2.35 * resK);
      quadPx = max(radPx * 2.25, 2.6 * resK);
      float phase = vSeed * 6.2831853;
      driftX = sin(uTime * 1.15 + phase) * 0.0012 / uAspect;
      driftY = cos(uTime * 0.92 + phase * 1.43) * 0.0012;
    } else {
      radPx = clamp(aPosSize.z * uPxH * 0.32, 0.65 * resK, 2.35 * resK);
      if (elong < -1.5) {
        quadPx = clamp(aPosSize.z * uPxH, 10.0 * resK, 140.0 * resK);
      } else if (elong < -0.5) {
        quadPx = clamp(aPosSize.z * uPxH, 12.0 * resK, 220.0 * resK);
      } else {
        quadPx = max(radPx * 3.8, 7.0 * resK);
      }
    }
    vRadPx = radPx;
    vQuadPx = quadPx;
    float radius = quadPx / uPxH;
    vec2 offsetIso;

    float vLen = length(aVel);
    if (elong > 0.01 && vLen > 0.0001) {
      vec2 fwd = aVel / vLen;
      vec2 right = vec2(-fwd.y, fwd.x);
      offsetIso = right * (position.x * radius) + fwd * (position.y * radius * (1.0 + elong));
    } else {
      offsetIso = position.xy * radius;
    }

    float sx = aPosSize.x + driftX + offsetIso.x / uAspect;
    float sy = aPosSize.y + driftY + offsetIso.y;
    vSy = sy;

    gl_Position = vec4(sx * 2.0 - 1.0, 1.0 - sy * 2.0, 0.0, 1.0);
  }
`;

const SPARK_FRAG = /* glsl */ `
  uniform float uPxH;
  varying vec2 vCorner;
  varying float vSy;
  varying vec4 vColor;
  varying float vRadPx;
  varying float vQuadPx;
  varying float vSeed;
  varying float vMode;

  void main() {
    float waterMask = 1.0 - smoothstep(0.745, 0.752, vSy);
    if (waterMask <= 0.001) discard;

    float alpha = vColor.a * waterMask;
    if (alpha <= 0.001) discard;

    float resK = max(1.0, uPxH / 1080.0);

    if (vMode < -2.5) {
      vec2 p = vCorner * 0.5;
      float r = length(p);
      if (r > 0.5 || alpha <= 0.004) discard;
      float crispDot = smoothstep(0.42, 0.12, r);
      float pinpoint = exp(-r * r * 95.0) * 1.15;
      // Gate 4-point faceted diamond cross-spikes cleanly onto hero glints (~15%) while keeping fine sand silky
      float spark = smoothstep(1.15 * resK, 2.1 * resK, vRadPx) * clamp(vColor.a, 0.0, 1.0);
      float crossStar = (exp(-abs(p.x) * 44.0) * exp(-abs(p.y) * 9.0)
                       + exp(-abs(p.y) * 44.0) * exp(-abs(p.x) * 9.0)) * spark;
      float intensity = crispDot * 0.62 + pinpoint * 0.58 + crossStar * 0.45;
      vec3 col = mix(vColor.rgb, vec3(1.0, 0.97, 0.92) * max(max(vColor.r, vColor.g), vColor.b), 0.28 * min(pinpoint, 1.0));
      float energy = intensity * alpha;
      if (energy <= 0.002) discard;
      gl_FragColor = vec4(col * energy, 1.0);
      return;
    }

    float r2 = dot(vCorner, vCorner);
    if (r2 > 1.0) discard;

    float r = sqrt(r2);

    if (vMode < -1.5) {
      vec2 ap = abs(vCorner);
      float starRay = (exp(-r * 11.0)
        + 0.58 * exp(-min(ap.x, ap.y) * 120.0 - r * 3.0)
        + 0.22 * exp(-abs(ap.x - ap.y) * 90.0 - r * 5.5)) * (1.0 - r);
      gl_FragColor = vec4(vColor.rgb * starRay * alpha, 1.0);
      return;
    }

    if (vMode < -0.5) {
      float aura = exp(-4.8 * r2) * (1.0 - r2);
      gl_FragColor = vec4(vColor.rgb * aura * alpha, 1.0);
      return;
    }

    float dNorm = (r * vQuadPx) / max(vRadPx, 0.65 * resK);
    float pin = exp(-2.8 * dNorm * dNorm);
    float tightCore = exp(-2.4 * dNorm * dNorm) * (1.0 - r2);
    float haloSkirt = 0.11 * exp(-4.8 * r2) * (1.0 - r2);

    float peak = max(max(vColor.r, vColor.g), vColor.b);
    vec3 hot = mix(vColor.rgb, vec3(1.0, 0.96, 0.88) * max(peak, 1.0), 0.16);
    vec3 pearlCore = mix(vColor.rgb, vec3(1.0, 0.98, 0.94) * max(peak, 1.0), 0.26);

    // Subtle 4-point optical diffraction glint only on bright hot stars
    vec2 ap = abs(vCorner);
    float glintOn = step(0.7501, vColor.a) * step(1.5001 * resK, vRadPx) * step(0.84, vSeed) * step(1.30, peak);
    float starDiffr = glintOn * (
      exp(-r * 11.0)
      + 0.42 * exp(-min(ap.x, ap.y) * 64.0 - r * 3.5)
    ) * (1.0 - r);

    vec3 col = pearlCore * (pin * 0.70 + tightCore * 0.50)
             + vColor.rgb * (tightCore * 0.26 + haloSkirt)
             + hot * starDiffr * 0.46;

    gl_FragColor = vec4(col * alpha, 1.0);
  }
`;

export class FireworksEngine {
  constructor(options = {}) {
    this.aspect = options.aspect ?? 16 / 9;
    this.maxStreaks = options.maxStreaks ?? 90000;
    this.maxSparks = options.maxSparks ?? 110000;
    this.maxSmoke = options.maxSmoke ?? 1400;
    this.maxStars = options.maxStars ?? 11000;

    this.time = 0;
    this.rand = createMulberry32(0x20270101);
    this.audioCallbacks = { onLaunch: null, onBoom: null };
    this.activeTheme = getTheme(options.theme ?? FIREWORK_THEMES.classic);

    // Internal Three.js scene & camera
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    // 1. Volumetric backlit smoke layer
    this._initSmokeLayer();
    // 2. Instanced tapered velocity-ribbon streaks layer
    this._initStreakLayer();
    // 3. Instanced micro-sparks & twinkling star cores layer
    this._initSparkLayer();

    // CPU particle pools (SoA typed arrays + swap-remove for zero GC)
    this._initCpuPools();

    // Scheduled micro-actions (staggered fans, rainbow carpet waves, shell splits)
    this.scheduledActions = [];
    // Active light clusters for cloud & mountain rim illumination
    this.lightEvents = [];
    // Cached Sky Ladder geometry data & state
    this.ladderData = null;
    this.ladderState = null;

    this.reset();
  }

  _initSmokeLayer() {
    const geom = makeQuadGeometry(-1, 1);
    this.smokePosSize = new Float32Array(this.maxSmoke * 4);
    this.smokeColorAlpha = new Float32Array(this.maxSmoke * 4);
    this.smokeSeed = new Float32Array(this.maxSmoke);

    this.smokeAttrPosSize = new THREE.InstancedBufferAttribute(this.smokePosSize, 4);
    this.smokeAttrColorAlpha = new THREE.InstancedBufferAttribute(this.smokeColorAlpha, 4);
    this.smokeAttrSeed = new THREE.InstancedBufferAttribute(this.smokeSeed, 1);

    this.smokeAttrPosSize.setUsage(THREE.DynamicDrawUsage);
    this.smokeAttrColorAlpha.setUsage(THREE.DynamicDrawUsage);
    this.smokeAttrSeed.setUsage(THREE.DynamicDrawUsage);

    geom.setAttribute('aPosSize', this.smokeAttrPosSize);
    geom.setAttribute('aColorAlpha', this.smokeAttrColorAlpha);
    geom.setAttribute('aSeed', this.smokeAttrSeed);
    geom.instanceCount = 0;

    this.smokeMat = new THREE.ShaderMaterial({
      uniforms: {
        uAspect: { value: this.aspect },
        uTime: { value: 0 },
        uLightCount: { value: 0 },
        uLightPosRadius: { value: Array.from({ length: 16 }, () => new THREE.Vector4(0, 0, 0, 0)) },
        uLightColor: { value: Array.from({ length: 16 }, () => new THREE.Color(0, 0, 0)) },
      },
      vertexShader: SMOKE_VERT,
      fragmentShader: SMOKE_FRAG,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });

    this.smokeMesh = new THREE.Mesh(geom, this.smokeMat);
    this.smokeMesh.frustumCulled = false;
    this.smokeMesh.renderOrder = 1;
    this.scene.add(this.smokeMesh);
    this.smokeGeom = geom;
  }

  _initStreakLayer() {
    const geom = makeQuadGeometry(0, 1);
    this.streakEndpoints = new Float32Array(this.maxStreaks * 4);
    this.streakColorHead = new Float32Array(this.maxStreaks * 4);
    this.streakColorTail = new Float32Array(this.maxStreaks * 4);
    this.streakParams = new Float32Array(this.maxStreaks * 4);

    this.streakAttrEndpoints = new THREE.InstancedBufferAttribute(this.streakEndpoints, 4);
    this.streakAttrColorHead = new THREE.InstancedBufferAttribute(this.streakColorHead, 4);
    this.streakAttrColorTail = new THREE.InstancedBufferAttribute(this.streakColorTail, 4);
    this.streakAttrParams = new THREE.InstancedBufferAttribute(this.streakParams, 4);

    this.streakAttrEndpoints.setUsage(THREE.DynamicDrawUsage);
    this.streakAttrColorHead.setUsage(THREE.DynamicDrawUsage);
    this.streakAttrColorTail.setUsage(THREE.DynamicDrawUsage);
    this.streakAttrParams.setUsage(THREE.DynamicDrawUsage);

    geom.setAttribute('aEndpoints', this.streakAttrEndpoints);
    geom.setAttribute('aColorHead', this.streakAttrColorHead);
    geom.setAttribute('aColorTail', this.streakAttrColorTail);
    geom.setAttribute('aParams', this.streakAttrParams);
    geom.instanceCount = 0;

    this.streakMat = new THREE.ShaderMaterial({
      uniforms: {
        uAspect: { value: this.aspect },
        uPxH: { value: 1080 },
      },
      vertexShader: STREAK_VERT,
      fragmentShader: STREAK_FRAG,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });

    this.streakMesh = new THREE.Mesh(geom, this.streakMat);
    this.streakMesh.frustumCulled = false;
    this.streakMesh.renderOrder = 2;
    this.scene.add(this.streakMesh);
    this.streakGeom = geom;
  }

  _initSparkLayer() {
    const geom = makeQuadGeometry(-1, 1);
    this.sparkPosSize = new Float32Array(this.maxSparks * 4);
    this.sparkVel = new Float32Array(this.maxSparks * 2);
    this.sparkColor = new Float32Array(this.maxSparks * 4);

    this.sparkAttrPosSize = new THREE.InstancedBufferAttribute(this.sparkPosSize, 4);
    this.sparkAttrVel = new THREE.InstancedBufferAttribute(this.sparkVel, 2);
    this.sparkAttrColor = new THREE.InstancedBufferAttribute(this.sparkColor, 4);

    this.sparkAttrPosSize.setUsage(THREE.DynamicDrawUsage);
    this.sparkAttrVel.setUsage(THREE.DynamicDrawUsage);
    this.sparkAttrColor.setUsage(THREE.DynamicDrawUsage);

    geom.setAttribute('aPosSize', this.sparkAttrPosSize);
    geom.setAttribute('aVel', this.sparkAttrVel);
    geom.setAttribute('aColor', this.sparkAttrColor);
    geom.instanceCount = 0;

    this.sparkMat = new THREE.ShaderMaterial({
      uniforms: {
        uAspect: { value: this.aspect },
        uPxH: { value: 1080 },
        uTime: { value: 0 },
      },
      vertexShader: SPARK_VERT,
      fragmentShader: SPARK_FRAG,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });

    this.sparkMesh = new THREE.Mesh(geom, this.sparkMat);
    this.sparkMesh.frustumCulled = false;
    this.sparkMesh.renderOrder = 3;
    this.scene.add(this.sparkMesh);
    this.sparkGeom = geom;
  }

  _initCpuPools() {
    // --- Smoke CPU pool ---
    const SM = this.maxSmoke;
    this.smCount = 0;
    this.smSx = new Float32Array(SM);
    this.smSy = new Float32Array(SM);
    this.smVx = new Float32Array(SM);
    this.smVy = new Float32Array(SM);
    this.smRadius = new Float32Array(SM);
    this.smGrow = new Float32Array(SM);
    this.smR = new Float32Array(SM);
    this.smG = new Float32Array(SM);
    this.smB = new Float32Array(SM);
    this.smAlpha = new Float32Array(SM);
    this.smAge = new Float32Array(SM);
    this.smLife = new Float32Array(SM);
    this.smRot = new Float32Array(SM);
    this.smRotSpd = new Float32Array(SM);
    this.smSeed = new Float32Array(SM);

    // --- Wake Streaks CPU pool ---
    const W = this.maxStreaks;
    this.wkCount = 0;
    this.wkSx0 = new Float32Array(W);
    this.wkSy0 = new Float32Array(W);
    this.wkSx1 = new Float32Array(W);
    this.wkSy1 = new Float32Array(W);
    this.wkR0 = new Float32Array(W);
    this.wkG0 = new Float32Array(W);
    this.wkB0 = new Float32Array(W);
    this.wkR1 = new Float32Array(W);
    this.wkG1 = new Float32Array(W);
    this.wkB1 = new Float32Array(W);
    this.wkWidth = new Float32Array(W);
    this.wkIntensity = new Float32Array(W);
    this.wkAge = new Float32Array(W);
    this.wkLife = new Float32Array(W);
    this.wkHotCore = new Float32Array(W);
    this.wkSettleVy = new Float32Array(W);
    this.wkFlickerFreq = new Float32Array(W);
    this.wkFlickerPhase = new Float32Array(W);

    // --- Live Stars CPU pool (shells, comets, fans, crossettes) ---
    const ST = this.maxStars;
    this.stCount = 0;
    this.stSx = new Float32Array(ST);
    this.stSy = new Float32Array(ST);
    this.stPrevSx = new Float32Array(ST);
    this.stPrevSy = new Float32Array(ST);
    this.stAnchorSx = new Float32Array(ST);
    this.stAnchorSy = new Float32Array(ST);
    this.stVx = new Float32Array(ST);
    this.stVy = new Float32Array(ST);
    this.stDrag = new Float32Array(ST);
    this.stGravity = new Float32Array(ST);
    this.stWindX = new Float32Array(ST);
    this.stAge = new Float32Array(ST);
    this.stLife = new Float32Array(ST);
    this.stR0 = new Float32Array(ST);
    this.stG0 = new Float32Array(ST);
    this.stB0 = new Float32Array(ST);
    this.stR1 = new Float32Array(ST);
    this.stG1 = new Float32Array(ST);
    this.stB1 = new Float32Array(ST);
    this.stR2 = new Float32Array(ST);
    this.stG2 = new Float32Array(ST);
    this.stB2 = new Float32Array(ST);
    this.stSize = new Float32Array(ST);
    this.stTrailWidth = new Float32Array(ST);
    this.stTrailLife = new Float32Array(ST);
    this.stTrailInterval = new Float32Array(ST);
    this.stTrailTimer = new Float32Array(ST);
    this.stSparkRate = new Float32Array(ST);
    this.stSparkTimer = new Float32Array(ST);
    this.stStrobeFreq = new Float32Array(ST);
    this.stStrobePhase = new Float32Array(ST);
    this.stStrobeAmp = new Float32Array(ST);
    this.stSplitAt = new Float32Array(ST);
    this.stCurl = new Float32Array(ST);
    this.stCurlFreq = new Float32Array(ST);
    this.stTargetSy = new Float32Array(ST);
    this.stKind = new Uint8Array(ST); // 0=star, 1=comet, 2=willow, 3=crossette, 4=strobe
    this.stGlitterTip = new Uint8Array(ST);
    this.stGlitterTimer = new Float32Array(ST);
    this.stGravBend = new Float32Array(ST);
    this.stApexPause = new Float32Array(ST);
    this.stSmokeTimer = new Float32Array(ST);
    this.stCallbacks = new Array(ST).fill(null);

    // --- Micro-Sparks & Shape Formation Sparks CPU pool ---
    const SP = this.maxSparks;
    this.spCount = 0;
    this.spSx = new Float32Array(SP);
    this.spSy = new Float32Array(SP);
    this.spVx = new Float32Array(SP);
    this.spVy = new Float32Array(SP);
    this.spDrag = new Float32Array(SP);
    this.spGravity = new Float32Array(SP);
    this.spAge = new Float32Array(SP);
    this.spLife = new Float32Array(SP);
    this.spDelay = new Float32Array(SP);
    this.spHoldEnd = new Float32Array(SP);
    this.spR = new Float32Array(SP);
    this.spG = new Float32Array(SP);
    this.spB = new Float32Array(SP);
    this.spSize = new Float32Array(SP);
    this.spElong = new Float32Array(SP);
    this.spFlickerFreq = new Float32Array(SP);
    this.spFlickerPhase = new Float32Array(SP);
    this.spFlickerAmp = new Float32Array(SP);
    this.spAlpha = new Float32Array(SP);
    this.spMode = new Uint8Array(SP); // 0=free ballistic, 1=formation hold->dissolve
    this.spDissolved = new Uint8Array(SP);
    this.spWakeStride = new Uint8Array(SP);
    this.spBaseSx = new Float32Array(SP);
    this.spBaseSy = new Float32Array(SP);
    this.spAnimId = new Uint16Array(SP);
    this.spSwirlAmp = new Float32Array(SP);
    this.spSwirlPhase = new Float32Array(SP);
    this.formationAnims = [];
  }

  setAspect(aspect) {
    if (!Number.isFinite(aspect) || aspect <= 0.1) return;
    this.aspect = aspect;
    this.smokeMat.uniforms.uAspect.value = aspect;
    this.streakMat.uniforms.uAspect.value = aspect;
    this.sparkMat.uniforms.uAspect.value = aspect;
  }

  resize(width, height) {
    if (width > 0 && height > 0) {
      this.setAspect(width / height);
    }
  }

  setAudioCallbacks({ onLaunch = null, onBoom = null } = {}) {
    this.audioCallbacks.onLaunch = onLaunch;
    this.audioCallbacks.onBoom = onBoom;
  }

  setTheme(theme) {
    this.activeTheme = getTheme(theme);
  }

  reset() {
    this.time = 0;
    this.rand = createMulberry32(0x20270101);
    this.smCount = 0;
    this.wkCount = 0;
    this.stCount = 0;
    this.spCount = 0;
    this.scheduledActions.length = 0;
    this.lightEvents.length = 0;
    this.formationAnims.length = 0;
    this.ladderState = null;

    this.smokeGeom.instanceCount = 0;
    this.streakGeom.instanceCount = 0;
    this.sparkGeom.instanceCount = 0;
  }

  /**
   * Schedule a deterministic relative-time callback inside the engine.
   */
  _schedule(delaySec, fn) {
    this.scheduledActions.push({
      triggerAt: this.time + Math.max(0, delaySec),
      fn,
    });
  }

  _addLightEvent(sx, sy, radius, intensity, color, duration, holdRatio = 0.2) {
    this.lightEvents.push({
      sx,
      sy,
      radius,
      intensity,
      color: [color[0], color[1], color[2]],
      age: 0,
      duration: Math.max(0.1, duration),
      holdRatio,
    });
  }

  _emitSmoke(sx, sy, vx, vy, radius, growRate, color, alpha, life) {
    if (this.smCount >= this.maxSmoke) {
      // Overwrite oldest slot cleanly
      const idx = Math.floor(this.rand() * this.maxSmoke);
      this._writeSmokeSlot(idx, sx, sy, vx, vy, radius, growRate, color, alpha, life);
      return;
    }
    const idx = this.smCount++;
    this._writeSmokeSlot(idx, sx, sy, vx, vy, radius, growRate, color, alpha, life);
  }

  _writeSmokeSlot(idx, sx, sy, vx, vy, radius, growRate, color, alpha, life) {
    this.smSx[idx] = sx;
    this.smSy[idx] = sy;
    this.smVx[idx] = vx;
    this.smVy[idx] = vy;
    this.smRadius[idx] = radius;
    this.smGrow[idx] = growRate;
    this.smR[idx] = color[0];
    this.smG[idx] = color[1];
    this.smB[idx] = color[2];
    this.smAlpha[idx] = alpha;
    this.smAge[idx] = 0;
    this.smLife[idx] = life;
    this.smRot[idx] = this.rand() * Math.PI * 2;
    this.smRotSpd[idx] = (this.rand() - 0.5) * 0.22;
    this.smSeed[idx] = this.rand() * 100;
  }

  _emitWake(sx0, sy0, sx1, sy1, c0, c1, width, intensity, life, hotCore = 0.22, settleVy = 0.008, flickerFreq = 0) {
    let idx;
    if (this.wkCount < this.maxStreaks - 4500) {
      idx = this.wkCount++;
    } else {
      // Ring-overwrite a random older wake slot so live stars/ladder always keep budget
      idx = Math.floor(this.rand() * this.wkCount);
    }
    this.wkSx0[idx] = sx0;
    this.wkSy0[idx] = sy0;
    this.wkSx1[idx] = sx1;
    this.wkSy1[idx] = sy1;
    this.wkR0[idx] = c0[0];
    this.wkG0[idx] = c0[1];
    this.wkB0[idx] = c0[2];
    this.wkR1[idx] = c1[0];
    this.wkG1[idx] = c1[1];
    this.wkB1[idx] = c1[2];
    this.wkWidth[idx] = width;
    this.wkIntensity[idx] = intensity;
    this.wkAge[idx] = 0;
    this.wkLife[idx] = life;
    this.wkHotCore[idx] = hotCore;
    this.wkSettleVy[idx] = settleVy;
    this.wkFlickerFreq[idx] = flickerFreq;
    this.wkFlickerPhase[idx] = this.rand() * Math.PI * 2;
  }

  _emitSpark(sx, sy, vx, vy, drag, gravity, life, color, size, {
    elong = 0.35,
    alpha = 0.9,
    flickerFreq = 16,
    flickerAmp = 0.32,
  } = {}) {
    let idx;
    if (this.spCount < this.maxSparks - 4000) {
      idx = this.spCount++;
    } else {
      idx = Math.floor(this.rand() * this.spCount);
      // Avoid overwriting active formation sparks if possible
      if (this.spMode[idx] === 1) {
        idx = Math.floor(this.rand() * this.spCount);
        if (this.spMode[idx] === 1) return;
      }
    }
    this.spSx[idx] = sx;
    this.spSy[idx] = sy;
    this.spVx[idx] = vx;
    this.spVy[idx] = vy;
    this.spDrag[idx] = drag;
    this.spGravity[idx] = gravity;
    this.spAge[idx] = 0;
    this.spLife[idx] = life;
    this.spDelay[idx] = 0;
    this.spHoldEnd[idx] = 0;
    this.spR[idx] = color[0];
    this.spG[idx] = color[1];
    this.spB[idx] = color[2];
    this.spSize[idx] = size;
    this.spElong[idx] = elong;
    this.spFlickerFreq[idx] = flickerFreq;
    this.spFlickerPhase[idx] = this.rand() * Math.PI * 2;
    this.spFlickerAmp[idx] = flickerAmp;
    this.spAlpha[idx] = alpha;
    this.spMode[idx] = 0;
    this.spDissolved[idx] = 0;
    this.spWakeStride[idx] = 0;
    this.spBaseSx[idx] = sx;
    this.spBaseSy[idx] = sy;
    this.spAnimId[idx] = 0;
    this.spSwirlAmp[idx] = 0;
    this.spSwirlPhase[idx] = 0;
  }

  _emitFormationSpark(
    sx,
    sy,
    delay,
    holdDuration,
    dissolveDuration,
    color,
    size,
    wakeEligible = false,
    {
      sharpMode = false,
      flickerFreq = null,
      flickerAmp = null,
      animId = 0,
      swirlAmp = 0,
      swirlPhase = 0,
    } = {}
  ) {
    let idx;
    if (this.spCount < this.maxSparks - 1500) {
      idx = this.spCount++;
    } else {
      idx = Math.floor(this.rand() * this.spCount);
    }
    this.spSx[idx] = sx;
    this.spSy[idx] = sy;
    this.spVx[idx] = (this.rand() - 0.5) * (sharpMode ? 0.022 : 0.032);
    this.spVy[idx] = (sharpMode ? 0.015 : 0.012) + this.rand() * (sharpMode ? 0.028 : 0.035);
    this.spDrag[idx] = (sharpMode ? 1.55 : 1.45) + this.rand() * 0.55;
    this.spGravity[idx] = (sharpMode ? 0.078 : 0.085) + this.rand() * 0.04;
    this.spAge[idx] = 0;
    this.spDelay[idx] = delay;
    this.spHoldEnd[idx] = delay + holdDuration;
    this.spLife[idx] = delay + holdDuration + dissolveDuration;
    this.spR[idx] = color[0];
    this.spG[idx] = color[1];
    this.spB[idx] = color[2];
    this.spSize[idx] = size;
    this.spElong[idx] = sharpMode ? 0.08 : 0.12;
    this.spFlickerFreq[idx] = flickerFreq ?? (sharpMode ? 18 + this.rand() * 12 : 14 + this.rand() * 14);
    this.spFlickerPhase[idx] = this.rand() * Math.PI * 2;
    this.spFlickerAmp[idx] = flickerAmp ?? (sharpMode ? 0.20 : 0.36);
    this.spAlpha[idx] = sharpMode ? 0.96 : 0.92;
    this.spMode[idx] = 1;
    this.spDissolved[idx] = 0;
    this.spWakeStride[idx] = wakeEligible ? 1 : 0;
    this.spBaseSx[idx] = sx;
    this.spBaseSy[idx] = sy;
    this.spAnimId[idx] = animId;
    this.spSwirlAmp[idx] = swirlAmp;
    this.spSwirlPhase[idx] = swirlPhase;
  }

  _emitStar(opts) {
    if (this.stCount >= this.maxStars) return -1;
    const idx = this.stCount++;
    const c0 = opts.c0;
    const c1 = opts.c1 ?? c0;
    const c2 = opts.c2 ?? c1;

    this.stSx[idx] = opts.sx;
    this.stSy[idx] = opts.sy;
    this.stPrevSx[idx] = opts.sx;
    this.stPrevSy[idx] = opts.sy;
    this.stAnchorSx[idx] = opts.sx;
    this.stAnchorSy[idx] = opts.sy;
    this.stVx[idx] = opts.vx;
    this.stVy[idx] = opts.vy;
    this.stDrag[idx] = opts.drag ?? 2.3;
    this.stGravity[idx] = opts.gravity ?? 0.10;
    this.stWindX[idx] = opts.windX ?? 0;
    this.stAge[idx] = 0;
    this.stLife[idx] = opts.life ?? 2.0;

    this.stR0[idx] = c0[0];
    this.stG0[idx] = c0[1];
    this.stB0[idx] = c0[2];
    this.stR1[idx] = c1[0];
    this.stG1[idx] = c1[1];
    this.stB1[idx] = c1[2];
    this.stR2[idx] = c2[0];
    this.stG2[idx] = c2[1];
    this.stB2[idx] = c2[2];

    this.stSize[idx] = opts.size ?? 0.0042;
    this.stTrailWidth[idx] = opts.trailWidth ?? 0.0017;
    this.stTrailLife[idx] = opts.trailLife ?? 0.55;
    this.stTrailInterval[idx] = opts.trailInterval ?? 0.036;
    this.stTrailTimer[idx] = 0;
    this.stSparkRate[idx] = opts.sparkRate ?? 14;
    this.stSparkTimer[idx] = this.rand() * 0.05;
    this.stStrobeFreq[idx] = opts.strobeFreq ?? 0;
    this.stStrobePhase[idx] = this.rand() * Math.PI * 2;
    this.stStrobeAmp[idx] = opts.strobeAmp ?? 0;
    this.stSplitAt[idx] = opts.splitAt ?? 0;
    this.stCurl[idx] = opts.curl ?? 0;
    this.stCurlFreq[idx] = opts.curlFreq ?? 6.5;
    this.stTargetSy[idx] = opts.targetSy ?? -1;
    this.stKind[idx] = opts.kind ?? 0;
    this.stGlitterTip[idx] = opts.glitterTip ? 1 : 0;
    this.stGlitterTimer[idx] = this.rand() * 0.08;
    this.stGravBend[idx] = opts.gravBend ?? 0;
    this.stApexPause[idx] = opts.apexPause ?? 0;
    this.stSmokeTimer[idx] = 0.04;
    this.stCallbacks[idx] = opts.onArrive ?? null;
    return idx;
  }

  // =========================================================================
  // PUBLIC PYROTECHNIC ARCHETYPES
  // =========================================================================

  /**
   * Curved ballistic launch comet from shoreline with mortar flash,
   * decelerating ascent arc, optional brief apex pause, and sparkling wake.
   */
  spawnComet({
    sx0,
    sy0 = 0.748,
    targetSx,
    targetSy = 0.34,
    flightDuration = 1.25,
    apexPause = 0,
    color = PYRO_PALETTES.goldChampagne,
    trailDensity = 1.0,
    sizeScale = 1.0,
    curl = 0.045,
    onArrive = null,
  }) {
    const T = Math.max(0.25, flightDuration);
    const pause = Math.max(0, apexPause);
    const drag = 1.22;
    const dxIso = (targetSx - sx0) * this.aspect;
    const dy = targetSy - sy0;

    // Solve exact decelerating arc so vertical velocity reaches ~0 at targetSy (breathless apex)
    let gravity;
    let vx;
    let vy;
    const expPos = Math.exp(drag * T);
    const denom = expPos - 1 - drag * T;
    if (dy < -0.02 && denom > 0.02) {
      gravity = (-dy * drag * drag) / denom;
      vy = -(gravity / drag) * (expPos - 1);
    } else {
      gravity = 0.16;
      const intFactor = (1 - Math.exp(-drag * T)) / drag;
      const gravDisp = 0.5 * gravity * T * T * 0.78;
      vy = (dy - gravDisp) / Math.max(0.15, intFactor);
    }
    vx = (dxIso * drag) / Math.max(0.15, 1 - Math.exp(-drag * T));

    this._emitStar({
      sx: sx0,
      sy: sy0,
      vx,
      vy,
      drag,
      gravity,
      life: T + pause,
      apexPause: pause,
      c0: [2.6, 2.15, 1.35],
      c1: color,
      c2: [1.55, 0.98, 0.42],
      size: 0.0046 * sizeScale,
      trailWidth: 0.0017 * sizeScale,
      trailLife: 0.72 * clamp(trailDensity, 0.6, 1.6),
      trailInterval: 0.016,
      sparkRate: 44 * trailDensity,
      curl: curl * (this.rand() > 0.5 ? 1 : -1),
      curlFreq: 5.2 + this.rand() * 2.8,
      targetSy,
      kind: 1,
      onArrive,
    });

    // Bright warm-gold shoreline mortar muzzle flash + 2 quick soft launch puffs + upward golden sparks
    for (let k = 0; k < 2; k++) {
      this._emitSmoke(
        sx0 + (this.rand() - 0.5) * 0.010,
        sy0 - 0.006 - k * 0.006,
        0.014 + this.rand() * 0.008,
        -0.016 - this.rand() * 0.010,
        0.032 + k * 0.010 + this.rand() * 0.004,
        0.025,
        [1.0, 0.78, 0.48],
        0.075,
        0.55 + this.rand() * 0.20
      );
    }
    for (let k = 0; k < 20; k++) {
      const spread = (this.rand() - 0.5) * 0.42;
      const spd = 0.11 + this.rand() * 0.16;
      this._emitSpark(
        sx0 + (this.rand() - 0.5) * 0.005,
        sy0 - 0.003,
        Math.sin(spread) * spd,
        -Math.cos(spread) * spd,
        3.4,
        0.22,
        0.18 + this.rand() * 0.22,
        [2.52, 1.88, 0.76],
        0.0024,
        { elong: 0.52, alpha: 0.94, flickerFreq: 20, flickerAmp: 0.32 }
      );
    }
    this._addLightEvent(sx0, sy0 - 0.012, 0.24, 0.95, [2.5, 1.92, 0.86], 0.48, 0.15);
  }

  /**
   * Realistic mortar-launched aerial shell: visible curved ascent from shoreline,
   * brief breathless hang at apex, then explosive ignition flash + silk burst!
   */
  spawnLaunchedShell(shellOpts) {
    const {
      sx,
      sy,
      originSx = clamp(sx + (this.rand() - 0.5) * 0.06, 0.08, 0.92),
      flightDuration = 1.25,
      cometColor = null,
      apexPause = undefined,
      onBoom = null,
      ...rest
    } = shellOpts;
    const th = this.activeTheme ?? FIREWORK_THEMES.classic;
    const isHeavyWillow = rest.type === 'heroWillow' || rest.type === 'brocade' || rest.type === 'kamuro';
    const pause = apexPause ?? (isHeavyWillow ? 0.16 : 0.10);
    this.spawnComet({
      sx0: originSx,
      sy0: 0.748,
      targetSx: sx,
      targetSy: sy,
      flightDuration,
      apexPause: pause,
      color: cometColor ?? th.accent ?? PYRO_PALETTES.goldChampagne,
      trailDensity: 1.15,
      sizeScale: 1.0,
      curl: 0.036,
      onArrive: (bx, by) => {
        onBoom?.(bx, by);
        this.spawnAerialShell({ ...rest, sx: bx, sy: by });
      },
    });
  }

  /**
   * 3D-projected spherical or weeping aerial shell with dual-layer pistil cores,
   * layered willow canopies, and diamond-glitter strobe tips.
   * Supports: 'peony', 'chrysanthemum', 'heroWillow', 'brocade', 'kamuro',
   *           'strobe', 'crossette', 'waterfall', 'horsetail'
   */
  spawnAerialShell({
    sx,
    sy,
    type = 'chrysanthemum',
    palette = null,
    radius = 0.21,
    count = null,
    willowDroop = 1.0,
    dualLayer = undefined,
    pistilColor = null,
    pistilRatio = null,
    coreColor = null,
    tipColor = null,
    duration = null,
  }) {
    const theme = this.activeTheme ?? FIREWORK_THEMES.classic;
    const pal = palette ?? theme.primary ?? PYRO_PALETTES.magenta;
    const isHeroWillow = type === 'heroWillow';
    const isBrocade = type === 'brocade' || type === 'kamuro';
    const isWillow = isHeroWillow || isBrocade;
    const isHorsetail = type === 'horsetail';
    const isWaterfall = type === 'waterfall' || isHorsetail;
    const isStrobe = type === 'strobe';
    const isCrossette = type === 'crossette';
    const isPeony = type === 'peony';

    const starCount = count ?? (
      isWillow ? 255 :
      isCrossette ? 46 :
      isWaterfall ? 145 :
      isStrobe ? 155 :
      isPeony ? 160 : 205
    );

    const drag = isWillow ? 1.95 : isWaterfall ? 1.78 : isCrossette ? 1.75 : isPeony ? 2.65 : 2.30;
    const gravity = isWillow
      ? (isHeroWillow ? 0.172 : 0.162) * willowDroop
      : isWaterfall
        ? 0.215 * willowDroop
        : isPeony
          ? 0.088
          : 0.105;
    const life = duration ?? (isWillow ? 3.55 : isWaterfall ? 2.65 : isCrossette ? 1.75 : isStrobe ? 2.15 : 1.95);

    // Blazing warm white-gold ignition -> vivid saturated color -> gentle copper-gold or silver-lavender cooling
    const c0 = coreColor ?? [2.6, 2.15, 1.35];
    const c1 = isWillow ? (palette ?? [2.15, 1.68, 0.95]) : pal;
    const defaultFloralTip = [
      lerp(pal[0] * 0.84, 1.68, 0.34),
      lerp(pal[1] * 0.84, 1.38, 0.34),
      lerp(pal[2] * 0.84, 1.56, 0.34),
    ];
    const c2 = tipColor ?? (isWillow ? (theme.willowTip ?? [1.35, 1.28, 2.05]) : defaultFloralTip);
    const altWillowTip = theme.willowAltTip ?? [1.85, 1.18, 0.65];

    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const baseSpeed = radius * drag * 1.16;

    for (let i = 0; i < starCount; i++) {
      const u = (i + 0.5) / starCount;
      const cosPhi = clamp(1 - 2 * u + (this.rand() - 0.5) * 0.08, -0.999, 0.999);
      const sinPhi = Math.sqrt(1 - cosPhi * cosPhi);
      const theta = goldenAngle * i + (this.rand() - 0.5) * 0.25;

      let dirX = sinPhi * Math.cos(theta);
      let dirY = cosPhi;
      const dirZ = sinPhi * Math.sin(theta);

      if (isWaterfall && dirY > 0.25) {
        dirY *= 0.45;
      }

      // Layered organic shell speeds for lush volumetric willow/brocade/horsetail canopies
      let speedJitter;
      if (isWillow || isHorsetail) {
        const layerRoll = this.rand();
        if (layerRoll < 0.20) {
          speedJitter = lerp(0.42, 0.65, this.rand());
        } else if (layerRoll < 0.54) {
          speedJitter = lerp(0.65, 0.87, this.rand());
        } else {
          speedJitter = lerp(0.87, 1.08, this.rand());
        }
      } else {
        speedJitter = 0.86 + this.rand() * 0.28;
      }

      // Depth-modulated brightness so foreground stars pop while back hemisphere adds rich volume
      const depthGain = 0.78 + 0.28 * (dirZ * 0.5 + 0.5);

      const starC0 = [c0[0] * depthGain, c0[1] * depthGain, c0[2] * depthGain];
      const starC1 = [c1[0] * depthGain, c1[1] * depthGain, c1[2] * depthGain];
      const altTipColor = isWillow && (i % 2 === 1) && !tipColor
        ? altWillowTip
        : isWillow && (i % 3 === 0)
          ? altWillowTip
          : c2;
      const starC2 = [altTipColor[0] * depthGain, altTipColor[1] * depthGain, altTipColor[2] * depthGain];

      const hasGlitter = isWillow || isHorsetail;
      const sFreq = isStrobe
        ? 18 + this.rand() * 14
        : hasGlitter
          ? 18 + this.rand() * 12
          : 0;
      const sAmp = isStrobe ? 0.68 : hasGlitter ? 0.44 : 0;

      const trailWidth = isHeroWillow
        ? (0.00155 + this.rand() * 0.00045)
        : isWillow
          ? (0.0014 + this.rand() * 0.0005)
          : isPeony
            ? (0.0013 + this.rand() * 0.0003)
            : (0.0014 + this.rand() * 0.0004);
      const trailLife = isHeroWillow
        ? (2.22 + this.rand() * 0.23)
        : isWillow
          ? (2.05 + this.rand() * 0.28)
          : isWaterfall
            ? 1.72
            : isPeony
              ? (0.85 + this.rand() * 0.22)
              : (1.10 + this.rand() * 0.25);
      const sparkRate = isHeroWillow
        ? (13 + this.rand() * 2)
        : isWillow
          ? (11 + this.rand() * 3)
          : isCrossette
            ? 24
            : isPeony
              ? (5 + this.rand() * 1.5)
              : (6.5 + this.rand() * 1.5);

      this._emitStar({
        sx,
        sy,
        vx: dirX * baseSpeed * speedJitter,
        vy: dirY * baseSpeed * speedJitter - (isWaterfall ? 0.06 : 0),
        drag,
        gravity,
        windX: 0.008 + (this.rand() - 0.5) * 0.006,
        life: life * (0.88 + this.rand() * 0.24),
        c0: starC0,
        c1: starC1,
        c2: starC2,
        size: (isWillow ? 0.0036 : isCrossette ? 0.0052 : 0.0040) * (0.85 + 0.3 * this.rand()),
        trailWidth,
        trailLife,
        trailInterval: isWillow ? 0.013 : 0.014,
        sparkRate,
        strobeFreq: sFreq,
        strobeAmp: sAmp,
        splitAt: isCrossette ? 0.44 + this.rand() * 0.22 : 0,
        kind: isWillow ? 2 : isCrossette ? 3 : isStrobe ? 4 : 0,
        glitterTip: hasGlitter,
        gravBend: isHeroWillow ? 0.92 : isWillow ? 0.54 : 0,
      });
    }

    // Dual-layer pistil core (花中花双层礼花弹) — default enabled on large peonies/chrysanthemums
    const isLargeFloral = (isPeony || type === 'chrysanthemum') && radius >= 0.14;
    const enablePistil = dualLayer === true || Boolean(pistilColor) || (dualLayer === undefined && isLargeFloral && pistilRatio !== 0);
    if (enablePistil) {
      const innerCol = pistilColor ?? this._pickContrastingPistilColor(pal, tipColor, theme);
      const ratio = clamp(pistilRatio ?? 0.32, 0.20, 0.54);
      const innerCount = Math.max(64, Math.floor(starCount * 0.38));
      const innerDrag = drag + 0.32;
      const innerSpeed = radius * ratio * innerDrag * 1.24;
      for (let i = 0; i < innerCount; i++) {
        const u = (i + 0.5) / innerCount;
        const cosPhi = clamp(1 - 2 * u + (this.rand() - 0.5) * 0.08, -0.999, 0.999);
        const sinPhi = Math.sqrt(1 - cosPhi * cosPhi);
        const theta = goldenAngle * i + this.rand() * 0.45;
        const dirZ = sinPhi * Math.sin(theta);
        const depthGain = 0.82 + 0.24 * (dirZ * 0.5 + 0.5);
        const pCol = [innerCol[0] * depthGain, innerCol[1] * depthGain, innerCol[2] * depthGain];
        this._emitStar({
          sx,
          sy,
          vx: sinPhi * Math.cos(theta) * innerSpeed * (0.88 + 0.24 * this.rand()),
          vy: cosPhi * innerSpeed * (0.88 + 0.24 * this.rand()),
          drag: innerDrag,
          gravity: gravity * 0.90,
          life: life * 0.78,
          c0: [2.6, 2.15, 1.35],
          c1: pCol,
          c2: pCol,
          size: 0.0036,
          trailWidth: 0.00135,
          trailLife: 0.58,
          trailInterval: 0.016,
          sparkRate: 4.0,
          strobeFreq: 16 + this.rand() * 10,
          strobeAmp: 0.36,
          kind: 0,
        });
      }
    }

    // Dreamy crystal burst ignition flash (8-point star-glint + soft ignition aura + pearl-white core)
    this._emitSpark(sx, sy, 0, 0, 0, 0, 0.24, [2.6, 2.45, 2.25], radius * 0.28, {
      elong: -2.0,
      alpha: 1.55,
      flickerFreq: 0,
      flickerAmp: 0,
    });
    const auraColor = [
      lerp(2.2, c1[0], 0.35),
      lerp(1.75, c1[1], 0.35),
      lerp(1.05, c1[2], 0.35),
    ];
    this._emitSpark(sx, sy, 0, 0, 0, 0, 0.34, auraColor, radius * 0.48, {
      elong: -1.0,
      alpha: 0.38,
      flickerFreq: 0,
      flickerAmp: 0,
    });
    this._emitSpark(sx, sy, 0, 0, 0, 0, 0.16, [2.6, 2.55, 2.45], radius * 0.14, {
      elong: -1.0,
      alpha: 1.15,
      flickerFreq: 0,
      flickerAmp: 0,
    });

    // Central warm copper-gold ignition flash + 28-36 short radial case sparks
    const flashCount = isWillow ? 36 : 28 + Math.floor(this.rand() * 7);
    for (let i = 0; i < flashCount; i++) {
      const ang = (i / flashCount) * Math.PI * 2 + (this.rand() - 0.5) * 0.24;
      const spd = (0.06 + this.rand() * 0.18) * (radius / 0.2);
      const isWarmCase = i % 2 === 0;
      this._emitSpark(
        sx,
        sy,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd,
        4.4,
        0.045,
        0.12 + this.rand() * 0.20,
        isWarmCase ? [2.45, 1.38, 0.40] : [2.58, 2.08, 1.28],
        0.0028,
        { elong: 0.52, alpha: 0.94, flickerAmp: 0.24 }
      );
    }

    // Airy additive shell smoke (brief warm ignition core + translucent drifting mist halo)
    const smokeColor = [
      clamp(c1[0] * 0.52, 0.16, 1.0),
      clamp(c1[1] * 0.52, 0.16, 1.0),
      clamp(c1[2] * 0.52, 0.16, 1.0),
    ];
    for (let k = 0; k < 8; k++) {
      this._emitSmoke(
        sx + (this.rand() - 0.5) * radius * 0.18,
        sy + (this.rand() - 0.5) * radius * 0.18,
        0.012 + (this.rand() - 0.5) * 0.010,
        -0.008 - this.rand() * 0.008,
        radius * (0.09 + this.rand() * 0.09),
        0.055,
        [1.0, 0.78, 0.48],
        0.065,
        0.55 + this.rand() * 0.25
      );
    }
    const cloudCount = isWillow ? 22 : 18;
    for (let k = 0; k < cloudCount; k++) {
      const ang = this.rand() * Math.PI * 2;
      const dist = radius * (0.14 + this.rand() * 0.52);
      this._emitSmoke(
        sx + (Math.cos(ang) * dist) / this.aspect,
        sy + Math.sin(ang) * dist,
        0.014 + this.rand() * 0.010,
        -0.005 + (this.rand() - 0.5) * 0.008,
        radius * (0.16 + this.rand() * 0.24),
        0.032,
        k % 4 === 0 ? [clamp(c2[0] * 0.58, 0.16, 1.0), clamp(c2[1] * 0.58, 0.16, 1.0), clamp(c2[2] * 0.58, 0.16, 1.0)] : smokeColor,
        isWillow ? 0.024 : 0.020,
        life * 1.35
      );
    }

    const lightCol = isWillow ? c2 : c1;
    this._addLightEvent(
      sx,
      sy,
      radius * (isWillow ? 2.25 : 1.85),
      isWillow ? 1.55 : 1.15,
      lightCol,
      life * 0.95,
      isWillow ? 0.35 : 0.18
    );

    // Delayed fairy-dust secondary mini-bursts on peony / chrysanthemum crowns
    if (type === 'chrysanthemum' || type === 'peony') {
      const bloomDelay = 0.78 + this.rand() * 0.22;
      const bloomCount = 10 + Math.floor(this.rand() * 5);
      const angOffset = this.rand() * Math.PI * 2;
      const gravDriftY = 0.36 * gravity * bloomDelay * bloomDelay;
      const bloomTipCol = [c2[0], c2[1], c2[2]];

      this._schedule(bloomDelay, () => {
        for (let p = 0; p < bloomCount; p++) {
          const theta = angOffset + (p / bloomCount) * Math.PI * 2 + (this.rand() - 0.5) * 0.22;
          const radialDist = radius * (0.64 + this.rand() * 0.16);
          const px = sx + (Math.cos(theta) * radialDist) / this.aspect;
          const py = sy + Math.sin(theta) * radialDist + gravDriftY;
          if (py > 0.735) continue;

          // Subtle soft aura around the secondary fairy-dust pop
          this._emitSpark(px, py, 0, 0, 0, 0, 0.28, bloomTipCol, 0.028, {
            elong: -1.0,
            alpha: 0.14,
            flickerFreq: 0,
            flickerAmp: 0,
          });

          // 10 tiny twinkling pastel stardust micro-embers
          for (let k = 0; k < 10; k++) {
            const ang = (k / 10) * Math.PI * 2 + (this.rand() - 0.5) * 0.45;
            const spd = 0.014 + this.rand() * 0.032;
            this._emitSpark(
              px,
              py,
              Math.cos(ang) * spd,
              Math.sin(ang) * spd,
              2.6,
              0.045,
              0.55 + this.rand() * 0.40,
              bloomTipCol,
              0.0018,
              {
                elong: 0.05,
                alpha: 0.88,
                flickerFreq: 18 + this.rand() * 10,
                flickerAmp: 0.78,
              }
            );
          }
        }
      });
    }
  }

  _pickContrastingPistilColor(outerPal, tipColor, theme) {
    if (tipColor) {
      const distTip = Math.hypot(
        tipColor[0] - outerPal[0],
        tipColor[1] - outerPal[1],
        tipColor[2] - outerPal[2]
      );
      if (distTip > 0.55) return tipColor;
    }
    const candidates = [
      theme.accent,
      theme.primary,
      theme.secondary,
      theme.coolAccent,
      theme.warmAccent,
      PYRO_PALETTES.goldChampagne,
      PYRO_PALETTES.skyCyan,
      PYRO_PALETTES.coralPink,
    ].filter(Boolean);

    let best = candidates[0] ?? PYRO_PALETTES.goldChampagne;
    let bestDist = -1;
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      const d = Math.hypot(c[0] - outerPal[0], c[1] - outerPal[1], c[2] - outerPal[2]);
      if (d > bestDist) {
        bestDist = d;
        best = c;
      }
    }
    return best;
  }

  /**
   * Symmetrical V-fan or sweeping shoreline Roman-candle comet salvos (ref_04, ref_06).
   */
  spawnRomanFan({
    centerSx,
    sy0 = 0.748,
    fanSpreadDeg = 60,
    count = 9,
    minAngle = null,
    maxAngle = null,
    speed = 0.84,
    color = PYRO_PALETTES.violet,
    cometColor = PYRO_PALETTES.goldChampagne,
    staggerSec = 0,
    duration = 1.35,
    trailLife = 0.78,
  }) {
    const aMin = minAngle ?? -fanSpreadDeg * 0.5;
    const aMax = maxAngle ?? fanSpreadDeg * 0.5;

    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const deg = lerp(aMin, aMax, t);
      const rad = (deg * Math.PI) / 180;
      const fireDelay = staggerSec > 0 ? i * staggerSec : 0;
      const rayColor = i % 2 === 0 ? color : cometColor;

      const launchOne = () => {
        const raySpeed = speed * (0.93 + this.rand() * 0.14);
        this._emitStar({
          sx: centerSx + (this.rand() - 0.5) * 0.004,
          sy: sy0,
          vx: Math.sin(rad) * raySpeed,
          vy: -Math.cos(rad) * raySpeed,
          drag: 1.32,
          gravity: 0.185,
          life: duration * (0.92 + this.rand() * 0.16),
          c0: [2.48, 2.24, 1.75],
          c1: rayColor,
          c2: [rayColor[0] * 0.78, rayColor[1] * 0.78, rayColor[2] * 0.85],
          size: 0.0052,
          trailWidth: 0.0020,
          trailLife,
          trailInterval: 0.024,
          sparkRate: 36,
          kind: 1,
        });
        this._addLightEvent(centerSx, sy0 - 0.04, 0.24, 0.65, rayColor, 0.75);
      };

      if (fireDelay > 0.001) {
        this._schedule(fireDelay, launchOne);
      } else {
        launchOne();
      }
    }
  }

  _emitPearlSubBurst(sx, sy, color, count = 12) {
    const pearlCol = [
      clamp(color[0] * 0.65 + 1.15, 0.8, 2.8),
      clamp(color[1] * 0.65 + 1.15, 0.8, 2.8),
      clamp(color[2] * 0.65 + 1.25, 0.8, 2.85),
    ];
    for (let k = 0; k < count; k++) {
      const ang = (k / count) * Math.PI * 2 + (this.rand() - 0.5) * 0.35;
      const spd = 0.032 + this.rand() * 0.058;
      this._emitSpark(
        sx,
        sy,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd,
        2.6,
        0.09,
        0.38 + this.rand() * 0.36,
        k % 2 === 0 ? pearlCol : color,
        0.0029 + this.rand() * 0.0014,
        {
          elong: 0.22,
          alpha: 0.94,
          flickerFreq: 20 + this.rand() * 10,
          flickerAmp: 0.72,
        }
      );
    }
  }

  /**
   * Shoreline lush peacock V-fountains with curved arcing trails, soft base smoke,
   * and apex twinkling pearl sub-bursts (ref_10_bouquet.png).
   */
  spawnPeacockFan({
    sx,
    sy0 = 0.748,
    spreadDeg = 76,
    rayCount = 15,
    speed = 0.44,
    color = PYRO_PALETTES.coralPink,
    duration = 1.15,
  }) {
    const accentCol = this.activeTheme?.accent ?? [2.38, 2.15, 1.75];
    for (let i = 0; i < rayCount; i++) {
      const u = rayCount === 1 ? 0.5 : i / (rayCount - 1);
      const deg = lerp(-spreadDeg * 0.5, spreadDeg * 0.5, u) + (this.rand() - 0.5) * 3.5;
      const rad = (deg * Math.PI) / 180;
      const s = speed * (0.82 + this.rand() * 0.36);
      const c = i % 3 === 0 ? accentCol : color;
      const rayLife = duration * (0.85 + this.rand() * 0.25);
      const hasPearl = i % 3 === 1;

      this._emitStar({
        sx,
        sy: sy0,
        vx: Math.sin(rad) * s,
        vy: -Math.cos(rad) * s,
        drag: 1.92,
        gravity: 0.155,
        life: rayLife,
        c0: [c[0] * 0.78, c[1] * 0.78, c[2] * 0.78],
        c1: [c[0] * 0.72, c[1] * 0.72, c[2] * 0.76],
        c2: [c[0] * 0.52, c[1] * 0.52, c[2] * 0.58],
        size: 0.0032,
        trailWidth: 0.0013,
        trailLife: 0.68,
        trailInterval: 0.022,
        sparkRate: 22,
        curl: (u - 0.5) * 0.036,
        curlFreq: 4.5 + this.rand() * 2.5,
        kind: 0,
        onArrive: hasPearl ? (bx, by) => this._emitPearlSubBurst(bx, by, c, 10) : null,
      });
    }

    this._emitSmoke(
      sx,
      sy0 - 0.028,
      0.016 + (this.rand() - 0.5) * 0.008,
      -0.014,
      0.056,
      0.028,
      [clamp(color[0] * 0.50, 0.14, 1.0), clamp(color[1] * 0.50, 0.14, 1.0), clamp(color[2] * 0.50, 0.14, 1.0)],
      0.032,
      2.6
    );
    this._addLightEvent(sx, sy0 - 0.04, 0.24, 0.90, color, 1.0);
  }

  /**
   * Lush billowing rainbow harbor garden of curved arching pastel/golden plumes,
   * soft illuminated base smoke, and twinkling pearl apex bursts (ref_06 & ref_08).
   */
  spawnRainbowBayCarpet({ duration = 1.8, intensity = 1.0, waveCount = 3 } = {}) {
    const waves = Math.max(1, waveCount);
    const bayPalette = (this.activeTheme?.bayColors?.length ? this.activeTheme.bayColors : RAINBOW_CARPET_COLORS);
    const goldAccent = this.activeTheme?.accent ?? PYRO_PALETTES.goldChampagne;

    for (let w = 0; w < waves; w++) {
      const waveDelay = (w / waves) * duration * 0.78;
      this._schedule(waveDelay, () => {
        const mines = Math.round(14 * intensity);
        for (let m = 0; m < mines; m++) {
          const sx = lerp(0.06, 0.94, (m + 0.35 + this.rand() * 0.3) / mines);
          const color = bayPalette[(m + w * 2) % bayPalette.length];
          const plumeHeight = 0.14 + this.rand() * 0.18;
          const starsInMine = Math.round(13 * clamp(intensity, 0.7, 1.25));
          const spreadRad = (36 + this.rand() * 20) * (Math.PI / 180);
          const tilt = (this.rand() - 0.5) * 0.42;

          for (let s = 0; s < starsInMine; s++) {
            const ang = tilt + (this.rand() - 0.5) * 2 * spreadRad;
            const spd = (plumeHeight * 2.58) * (0.56 + this.rand() * 0.64);
            const drag = 2.65 + this.rand() * 0.55;
            const grav = 0.30 + this.rand() * 0.14;
            const isGoldLeader = s % 5 === 0;
            const starCol = isGoldLeader ? goldAccent : color;
            const starLife = 1.15 + this.rand() * 0.55;
            const spawnPearl = isGoldLeader && (s % 10 === 0);

            this._emitStar({
              sx,
              sy: 0.748,
              vx: Math.sin(ang) * spd,
              vy: -Math.cos(ang) * spd,
              drag,
              gravity: grav,
              life: starLife,
              c0: [starCol[0] * 0.72, starCol[1] * 0.72, starCol[2] * 0.72],
              c1: [starCol[0] * 0.66, starCol[1] * 0.66, starCol[2] * 0.70],
              c2: [starCol[0] * 0.45, starCol[1] * 0.45, starCol[2] * 0.52],
              size: isGoldLeader ? 0.0032 : 0.0028,
              trailWidth: isGoldLeader ? 0.0015 : 0.0013,
              trailLife: 0.86,
              trailInterval: 0.023,
              sparkRate: isGoldLeader ? 22 : 15,
              curl: (this.rand() - 0.5) * 0.052,
              curlFreq: 4.2 + this.rand() * 2.8,
              kind: isGoldLeader ? 1 : 0,
              onArrive: spawnPearl ? (bx, by) => this._emitPearlSubBurst(bx, by, color, 11) : null,
            });
          }

          // Soft pastel illuminated smoke puffs right at launch plumes
          this._emitSmoke(
            sx,
            0.685 - this.rand() * 0.055,
            0.016 + (this.rand() - 0.5) * 0.008,
            -0.016,
            0.072 + this.rand() * 0.034,
            0.028,
            [clamp(color[0] * 0.52, 0.14, 1.0), clamp(color[1] * 0.52, 0.14, 1.0), clamp(color[2] * 0.52, 0.14, 1.0)],
            0.030,
            2.8
          );
          if (m % 3 === 0) {
            this._addLightEvent(sx, 0.63, 0.26, 0.78 * intensity, color, 1.15);
          }
        }
      });
    }
  }

  /**
   * Ignites 2D shape points (`3`, `2`, `1`, `2027`, `新年快乐`, `3 Chibi Lambs`)
   * with optional radial starburst corona (`ref_04`) and weeping willow dissolve (`ref_07`/`ref_09`).
   */
  spawnShapeFormation(points, {
    appearTime = 0.12,
    holdDuration = 1.05,
    dissolveDuration = 0.9,
    burstFlash = true,
    radialCorona = false,
    coronaCount = 104,
    coronaRadius = 0.23,
    coronaColor = PYRO_PALETTES.goldChampagne,
    sharpMode = false,
    bounce = null,
    motion = null,
  } = {}) {
    if (!points || points.length === 0) return;

    let sumX = 0;
    let sumY = 0;
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      sumX += p.sx;
      sumY += p.sy;
      const c = p.color ?? PYRO_PALETTES.goldChampagne;
      sumR += c[0];
      sumG += c[1];
      sumB += c[2];
    }
    const cx = sumX / points.length;
    const cy = sumY / points.length;
    const avgCol = [sumR / points.length, sumG / points.length, sumB / points.length];

    if (burstFlash) {
      this._emitSmoke(
        cx,
        cy,
        0.016,
        -0.008,
        0.13,
        0.024,
        [avgCol[0] * 0.4, avgCol[1] * 0.4, avgCol[2] * 0.4],
        0.026,
        Math.max(2.4, holdDuration + dissolveDuration)
      );
      this._addLightEvent(cx, cy, 0.36, 1.25, avgCol, holdDuration + dissolveDuration * 0.8, 0.5);
    }

    if (radialCorona) {
      const drag = 2.55;
      const startRing = 0.105;
      const travelSpan = Math.max(0.08, coronaRadius - startRing);
      const baseSpeed = travelSpan * drag;
      for (let i = 0; i < coronaCount; i++) {
        const ang = (i / coronaCount) * Math.PI * 2 + (this.rand() - 0.5) * 0.07;
        const r0 = startRing + (this.rand() - 0.5) * 0.048;
        const spd = baseSpeed * (0.76 + this.rand() * 0.56);
        this._emitStar({
          sx: cx + (Math.cos(ang) * r0) / this.aspect,
          sy: cy + Math.sin(ang) * r0,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          drag,
          gravity: 0.045,
          life: holdDuration + 0.35,
          c0: [1.85, 1.38, 0.55],
          c1: [coronaColor[0] * 0.65, coronaColor[1] * 0.65, coronaColor[2] * 0.65],
          c2: [1.15, 0.68, 0.18],
          size: 0.0024,
          trailWidth: 0.00105,
          trailLife: 0.58,
          trailInterval: 0.032,
          sparkRate: 6,
          kind: 0,
        });
      }
    }

    let animId = 0;
    if (bounce) {
      this.formationAnims.push({
        cx: bounce.cx ?? cx,
        cy: bounce.cy ?? cy,
        startTime: this.time,
        ampY: bounce.ampY ?? 0.04,
        freq: bounce.freq ?? 1.7,
        tiltAmp: bounce.tiltAmp ?? 0.14,
        phase: bounce.phase ?? 0,
        dir: bounce.dir ?? 1,
        burstPop: bounce.burstPop !== false,
      });
      animId = this.formationAnims.length;
    }

    const densityScale = sharpMode
      ? (points.length > 1400 ? 0.92 : points.length > 700 ? 1.02 : 1.12)
      : (points.length > 900 ? 1.05 : points.length > 450 ? 1.15 : 1.25);
    const baseSize = sharpMode ? 0.0030 : 0.0035;
    const wakeMod = sharpMode ? 3 : 4;
    const isLambAnim = Boolean(bounce || motion);
    const swirlBase = isLambAnim ? 0.020 : 0.072;
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const baseDelay = p.delay ?? p.strokeDelay ?? 0;
      const delay = baseDelay + this.rand() * (sharpMode ? appearTime * 0.75 : appearTime);
      const c = p.color ?? PYRO_PALETTES.goldChampagne;
      const scaledColor = [c[0] * densityScale, c[1] * densityScale, c[2] * densityScale];
      const size = baseSize * (p.sizeScale ?? 1.0);
      const wakeEligible = (i % wakeMod) === 0;
      const swirlAmp = swirlBase * (0.55 + this.rand() * 0.95);
      const swirlPhase = this.rand() * Math.PI * 2;
      this._emitFormationSpark(
        p.sx,
        p.sy,
        delay,
        holdDuration,
        dissolveDuration * (0.85 + this.rand() * 0.3),
        scaledColor,
        size,
        wakeEligible,
        { sharpMode, animId, swirlAmp, swirlPhase }
      );
    }
  }

  /**
   * Triggers Cai Guo-Qiang Golden Sky Ladder (天梯) choreography.
   */
  triggerSkyLadder({
    startTime = 12.0,
    climbEnd = 15.8,
    holdEnd = 17.6,
    fadeEnd = 19.8,
  } = {}) {
    if (!this.ladderData) {
      this.ladderData = this._normalizeLadderData(buildSkyLadderData());
    }
    this.ladderState = {
      startTime,
      climbEnd,
      holdEnd,
      fadeEnd,
      prevUFront: -0.01,
      baseBurstFired: false,
      sparkAcc: 0,
      smokeAcc: 0,
    };
  }

  _normalizeLadderData(raw) {
    const leftRail = [];
    const rightRail = [];
    const rungs = [];

    if (raw && Array.isArray(raw.railNodes)) {
      for (let i = 0; i < raw.railNodes.length; i++) {
        const n = raw.railNodes[i];
        if (n.left && n.right) {
          const u = n.u ?? i / Math.max(1, raw.railNodes.length - 1);
          leftRail.push({ sx: n.left.sx, sy: n.left.sy, u });
          rightRail.push({ sx: n.right.sx, sy: n.right.sy, u });
        } else if (n.sx !== undefined && n.sy !== undefined) {
          const u = n.u ?? 0;
          const side = n.side ?? (n.rail ?? 'left');
          if (side === 'right' || side === 1) {
            rightRail.push({ sx: n.sx, sy: n.sy, u });
          } else {
            leftRail.push({ sx: n.sx, sy: n.sy, u });
          }
        }
      }
      leftRail.sort((a, b) => a.u - b.u);
      rightRail.sort((a, b) => a.u - b.u);
    }

    // Fallback rail sampling via sampleSpine(u) if railNodes had only one rail or empty
    if ((leftRail.length < 2 || rightRail.length < 2) && raw && typeof raw.sampleSpine === 'function') {
      leftRail.length = 0;
      rightRail.length = 0;
      const steps = 64;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const s = raw.sampleSpine(u);
        if (s && s.left && s.right) {
          leftRail.push({ sx: s.left.sx, sy: s.left.sy, u });
          rightRail.push({ sx: s.right.sx, sy: s.right.sy, u });
        } else if (s && s.sx !== undefined) {
          const halfW = lerp(0.014, 0.008, u);
          leftRail.push({ sx: s.sx - halfW, sy: s.sy, u });
          rightRail.push({ sx: s.sx + halfW, sy: s.sy, u });
        }
      }
    }

    if (raw && Array.isArray(raw.rungs)) {
      for (let i = 0; i < raw.rungs.length; i++) {
        const r = raw.rungs[i];
        const u = r.u ?? i / Math.max(1, raw.rungs.length - 1);
        if (Array.isArray(r) && r.length >= 2) {
          const first = r[0];
          const last = r[r.length - 1];
          rungs.push({ u: first.u ?? u, sx0: first.sx, sy0: first.sy, sx1: last.sx, sy1: last.sy });
        } else if (r.sx0 !== undefined && r.sy0 !== undefined && r.sx1 !== undefined && r.sy1 !== undefined) {
          rungs.push({ u, sx0: r.sx0, sy0: r.sy0, sx1: r.sx1, sy1: r.sy1 });
        } else if (r.left && r.right) {
          rungs.push({ u, sx0: r.left.sx, sy0: r.left.sy, sx1: r.right.sx, sy1: r.right.sy });
        } else if (r.a && r.b) {
          rungs.push({ u, sx0: r.a.sx, sy0: r.a.sy, sx1: r.b.sx, sy1: r.b.sy });
        } else if (r.p0 && r.p1) {
          rungs.push({ u, sx0: r.p0.sx, sy0: r.p0.sy, sx1: r.p1.sx, sy1: r.p1.sy });
        } else if (Array.isArray(r.points) && r.points.length >= 2) {
          const first = r.points[0];
          const last = r.points[r.points.length - 1];
          rungs.push({ u, sx0: first.sx, sy0: first.sy, sx1: last.sx, sy1: last.sy });
        }
      }
      rungs.sort((a, b) => a.u - b.u);
    }

    return { leftRail, rightRail, rungs, sampleSpine: raw?.sampleSpine ?? null };
  }

  /**
   * Interactive click on night sky: launches a shoreline mortar shell that bursts into a rich aerial shell.
   */
  launchUserFirework(sx, sy) {
    const targetSx = clamp(sx, 0.08, 0.92);
    const targetSy = clamp(sy, 0.12, 0.62);
    const sx0 = clamp(targetSx + (this.rand() - 0.5) * 0.08, 0.08, 0.92);
    const theme = this.activeTheme ?? FIREWORK_THEMES.classic;
    const paletteList = theme.shellPalettes?.length
      ? theme.shellPalettes
      : Object.values(PYRO_PALETTES);
    const palA = paletteList[Math.floor(this.rand() * paletteList.length)];
    const palB = paletteList[Math.floor(this.rand() * paletteList.length)];
    const type = USER_SHELL_TYPES[Math.floor(this.rand() * USER_SHELL_TYPES.length)];

    this.audioCallbacks.onLaunch?.(sx0 * 2 - 1);

    this.spawnLaunchedShell({
      sx: targetSx,
      sy: targetSy,
      originSx: sx0,
      flightDuration: 0.72 + (0.748 - targetSy) * 0.95,
      cometColor: theme.accent ?? palA,
      type,
      palette: palA,
      tipColor: palB,
      pistilColor: palB,
      radius: 0.17 + this.rand() * 0.09,
      dualLayer: this.rand() > 0.35,
      onBoom: (bx) => {
        this.audioCallbacks.onBoom?.(1.0, bx * 2 - 1);
      },
    });
  }

  // =========================================================================
  // SIMULATION STEPPING & SKY LADDER UPDATE
  // =========================================================================

  step(dt) {
    if (dt <= 0) return;
    // Substep large frames cleanly for deterministic physics stability
    const maxSub = 1 / 45;
    let rem = dt;
    while (rem > 1e-6) {
      const sub = rem > maxSub ? maxSub : rem;
      this._stepSingle(sub);
      rem -= sub;
    }
  }

  _stepSingle(dt) {
    this.time += dt;

    // 1. Run scheduled micro-actions deterministically
    if (this.scheduledActions.length > 0) {
      for (let i = this.scheduledActions.length - 1; i >= 0; i--) {
        if (this.scheduledActions[i].triggerAt <= this.time + 1e-6) {
          const item = this.scheduledActions[i];
          this.scheduledActions.splice(i, 1);
          item.fn();
        }
      }
    }

    // 2. Step light events
    for (let i = this.lightEvents.length - 1; i >= 0; i--) {
      const le = this.lightEvents[i];
      le.age += dt;
      if (le.age >= le.duration) {
        this.lightEvents.splice(i, 1);
      }
    }

    // 3. Step smoke puffs
    for (let i = this.smCount - 1; i >= 0; i--) {
      const age = this.smAge[i] + dt;
      if (age >= this.smLife[i]) {
        this._removeSmoke(i);
        continue;
      }
      this.smAge[i] = age;
      this.smSx[i] += (this.smVx[i] / this.aspect) * dt;
      this.smSy[i] += this.smVy[i] * dt;
      this.smRadius[i] += this.smGrow[i] * dt;
      this.smRot[i] += this.smRotSpd[i] * dt;
    }

    // 4. Step decaying wake streaks
    for (let i = this.wkCount - 1; i >= 0; i--) {
      const age = this.wkAge[i] + dt;
      if (age >= this.wkLife[i]) {
        this._removeWake(i);
        continue;
      }
      this.wkAge[i] = age;
      const settle = this.wkSettleVy[i] * dt;
      if (settle !== 0) {
        this.wkSy0[i] += settle;
        this.wkSy1[i] += settle;
      }
    }

    // 5. Step live stars (shells, comets, fans, crossettes)
    for (let i = this.stCount - 1; i >= 0; i--) {
      const age = this.stAge[i] + dt;
      const life = this.stLife[i];
      if (age >= life || this.stSy[i] > 0.768) {
        const cb = this.stCallbacks[i];
        const bx = this.stSx[i];
        const by = this.stSy[i];
        this._removeStar(i);
        if (cb) cb(bx, by);
        continue;
      }
      this.stAge[i] = age;
      this.stPrevSx[i] = this.stSx[i];
      this.stPrevSy[i] = this.stSy[i];

      const tNorm = clamp(age / life, 0, 1);
      const isComet = this.stKind[i] === 1;
      const apexPause = this.stApexPause[i];
      const ascentEnd = isComet && apexPause > 0 ? Math.max(0.1, life - apexPause) : life;
      const inApexPause = isComet && apexPause > 0 && age >= ascentEnd;

      const prevVx = this.stVx[i];
      const prevVy = this.stVy[i];
      let vx = prevVx;
      let vy = prevVy;

      if (inApexPause) {
        // Brief breathless hang at apex before detonation
        const hangDamp = Math.exp(-7.5 * dt);
        vx *= hangDamp;
        vy = vy * hangDamp + 0.012 * dt;
      } else {
        // Two-phase pyrotechnic drag (snappy initial radial deceleration for age < 0.24s, then low drag for graceful weeping droop)
        const stageMul = isComet ? 1.0 : lerp(2.15, 0.58, smoothstep(0.16, 0.25, age));
        const damp = Math.exp(-this.stDrag[i] * stageMul * dt);
        const gravBend = this.stGravBend[i];
        const gravScale = gravBend > 0 ? (0.68 + gravBend * smoothstep(0.24, 0.88, tNorm)) : 1.0;
        vx = prevVx * damp + this.stWindX[i] * dt;
        vy = prevVy * damp + this.stGravity[i] * gravScale * dt;

        const curl = this.stCurl[i];
        if (curl !== 0) {
          vx += Math.sin(age * this.stCurlFreq[i] + i) * curl * dt * 2.5;
        }
      }

      this.stVx[i] = vx;
      this.stVy[i] = vy;

      const stepVx = isComet ? (prevVx + vx) * 0.5 : vx;
      const stepVy = isComet ? (prevVy + vy) * 0.5 : vy;
      const nx = this.stSx[i] + (stepVx / this.aspect) * dt;
      const ny = this.stSy[i] + stepVy * dt;
      this.stSx[i] = nx;
      this.stSy[i] = ny;

      const col = this._sampleStarColor(i, tNorm);

      // Sheer wispy smoke trail along comet ascent
      if (isComet && !inApexPause && age < ascentEnd * 0.90) {
        this.stSmokeTimer[i] -= dt;
        if (this.stSmokeTimer[i] <= 0) {
          this.stSmokeTimer[i] = 0.055 + this.rand() * 0.025;
          this._emitSmoke(
            nx + (this.rand() - 0.5) * 0.004,
            ny + (this.rand() - 0.5) * 0.004,
            0.014 + (this.rand() - 0.5) * 0.006,
            -0.006,
            0.010 + this.rand() * 0.006,
            0.014,
            [0.85, 0.75, 0.62],
            0.028,
            0.55 + this.rand() * 0.30
          );
        }
      }

      // Crossette split check
      const splitAt = this.stSplitAt[i];
      if (splitAt > 0 && age >= splitAt) {
        this.stSplitAt[i] = 0;
        const splitColor = col;
        for (let k = 0; k < 4; k++) {
          const ang = (k * Math.PI) * 0.5 + this.rand() * 0.5;
          const spd = 0.14 + this.rand() * 0.05;
          this._emitStar({
            sx: nx,
            sy: ny,
            vx: vx * 0.35 + Math.cos(ang) * spd,
            vy: vy * 0.35 + Math.sin(ang) * spd,
            drag: 2.35,
            gravity: 0.11,
            life: 0.85 + this.rand() * 0.35,
            c0: [2.45, 2.25, 1.85],
            c1: splitColor,
            c2: splitColor,
            size: 0.0040,
            trailWidth: 0.0014,
            trailLife: 0.42,
            trailInterval: 0.032,
            sparkRate: 14,
          });
        }
        this._removeStar(i);
        continue;
      }

      // Deposit connected wake ribbon segment
      if (!inApexPause) {
        this.stTrailTimer[i] += dt;
        if (this.stTrailTimer[i] >= this.stTrailInterval[i]) {
          this.stTrailTimer[i] = 0;
          const fadeOut = 1 - smoothstep(0.65, 1.0, tNorm);
          const ax = this.stAnchorSx[i];
          const ay = this.stAnchorSy[i];
          const settle = this.stKind[i] === 2 ? 0.011 : 0.006;
          this._emitWake(
            ax,
            ay,
            nx,
            ny,
            col,
            col,
            this.stTrailWidth[i] * (0.65 + 0.35 * fadeOut),
            0.78 * fadeOut,
            this.stTrailLife[i],
            isComet ? 0.32 : 0.14,
            settle,
            this.stStrobeFreq[i] * 0.4
          );
          this.stAnchorSx[i] = nx;
          this.stAnchorSy[i] = ny;
        }
      }

      // Shed micro-embers / lift sparks along star wake
      const sRate = this.stSparkRate[i];
      if (sRate > 0 && !inApexPause) {
        const apexTaper = isComet ? (1 - smoothstep(ascentEnd - 0.14, ascentEnd, age)) : 1.0;
        this.stSparkTimer[i] += dt * sRate * apexTaper;
        while (this.stSparkTimer[i] >= 1) {
          this.stSparkTimer[i] -= 1;
          if (isComet) {
            // Falling golden lift sparks trailing under the climbing comet
            this._emitSpark(
              nx + (this.rand() - 0.5) * 0.004,
              ny + (this.rand() - 0.5) * 0.004,
              vx * 0.15 + (this.rand() - 0.5) * 0.036,
              vy * 0.12 + 0.02 + this.rand() * 0.035,
              2.2,
              0.14,
              0.30 + this.rand() * 0.35,
              col,
              0.0018 + this.rand() * 0.0010,
              { elong: 0.32, alpha: 0.85, flickerFreq: 20, flickerAmp: 0.42 }
            );
          } else {
            // Tiny 0.0014..0.0024 twinkling gold/colored micro-embers along drooping silk path
            const isGoldDust = this.rand() < 0.45;
            const emberCol = isGoldDust ? [2.35, 1.72, 0.72] : col;
            this._emitSpark(
              nx + (this.rand() - 0.5) * 0.005,
              ny + (this.rand() - 0.5) * 0.005,
              vx * 0.10 + 0.014 + (this.rand() - 0.5) * 0.018,
              vy * 0.10 + (this.rand() - 0.5) * 0.016,
              2.6,
              0.055,
              0.52 + this.rand() * 0.62,
              emberCol,
              0.0014 + this.rand() * 0.0010,
              {
                elong: 0.15,
                alpha: 0.86,
                flickerFreq: 18 + this.rand() * 14,
                flickerAmp: 0.60,
              }
            );
          }
        }
      }

      // Secondary diamond-glitter crackle sparks popping along drooping willow/horsetail ends
      if (this.stGlitterTip[i] === 1 && tNorm > 0.45) {
        this.stGlitterTimer[i] += dt * 7.5;
        while (this.stGlitterTimer[i] >= 1) {
          this.stGlitterTimer[i] -= 1;
          if (this.rand() < 0.55) {
            const gCol = [
              clamp(col[0] * 0.55 + 1.35, 1.2, 2.85),
              clamp(col[1] * 0.55 + 1.30, 1.2, 2.75),
              clamp(col[2] * 0.55 + 1.25, 1.2, 2.75),
            ];
            this._emitSpark(
              nx + (this.rand() - 0.5) * 0.008,
              ny + (this.rand() - 0.5) * 0.008,
              vx * 0.08 + (this.rand() - 0.5) * 0.032,
              vy * 0.08 + (this.rand() - 0.5) * 0.032,
              2.8,
              0.085,
              0.24 + this.rand() * 0.28,
              gCol,
              0.0022 + this.rand() * 0.0012,
              {
                elong: 0.10,
                alpha: 0.96,
                flickerFreq: 18 + this.rand() * 12,
                flickerAmp: 0.85,
              }
            );
          }
        }
      }
    }

    // 6. Step micro-sparks & shape formation sparks
    for (let i = this.spCount - 1; i >= 0; i--) {
      const age = this.spAge[i] + dt;
      const life = this.spLife[i];
      if (age >= life || this.spSy[i] > 0.768) {
        this._removeSpark(i);
        continue;
      }
      this.spAge[i] = age;

      if (this.spMode[i] === 1) {
        // Formation particle: wait until delay, optionally hop/bounce while holding, then dissolve
        if (age < this.spDelay[i]) continue;
        if (age < this.spHoldEnd[i]) {
          const animId = this.spAnimId[i];
          if (animId > 0 && animId <= this.formationAnims.length) {
            const anim = this.formationAnims[animId - 1];
            const localT = Math.max(0, this.time - anim.startTime);
            // Elastic burst pop-out entrance (0..0.24s) like ref s_7.9 -> s_8.2
            const pop = anim.burstPop && localT < 0.24
              ? 0.28 + 0.80 * smoothstep(0, 0.22, localT) - 0.08 * smoothstep(0.16, 0.24, localT)
              : 1.0;
            const sinWave = Math.sin(localT * Math.PI * anim.freq + anim.phase);
            const hop = Math.abs(sinWave);
            const hopCurve = Math.pow(hop, 0.78);
            const hopY = -hopCurve * anim.ampY;
            const rot = sinWave * anim.tiltAmp * anim.dir;
            const cosR = Math.cos(rot);
            const sinR = Math.sin(rot);
            const scaleX = pop * (1.04 - 0.06 * hopCurve);
            const scaleY = pop * (0.95 + 0.09 * hopCurve);

            // Aspect-corrected local coordinates around formation center
            let lx = (this.spBaseSx[i] - anim.cx) * this.aspect;
            let ly = this.spBaseSy[i] - anim.cy;

            // Joyful front-paw wave & rear-leg bounce when jumping (ref s_8.5 -> s_8.8!)
            if (lx * anim.dir > 0.025 && ly > 0.025) {
              ly -= 0.026 * hopCurve;
              lx += 0.012 * hopCurve * anim.dir;
            } else if (lx * anim.dir < -0.025 && ly > 0.025) {
              ly += 0.010 * hopCurve;
            }

            const sxScaled = lx * scaleX;
            const syScaled = ly * scaleY;
            const rx = sxScaled * cosR - syScaled * sinR;
            const ry = sxScaled * sinR + syScaled * cosR;
            const nx = anim.cx + rx / this.aspect;
            const ny = anim.cy + ry + hopY;
            this.spSx[i] = nx;
            this.spSy[i] = ny;

            // Stream delicate trailing stardust sparks off the leaping lamb's tail/body
            if (
              this.spWakeStride[i] === 1 &&
              hopCurve > 0.30 &&
              localT > 0.22 &&
              hash01(i * 1.9 + Math.floor(this.time * 24)) > 0.965
            ) {
              this._emitSpark(
                nx,
                ny,
                -0.032 * anim.dir + (this.rand() - 0.5) * 0.018,
                0.022 + this.rand() * 0.025,
                2.2,
                0.08,
                0.28 + this.rand() * 0.22,
                [this.spR[i] * 0.9, this.spG[i] * 0.9, this.spB[i] * 0.9],
                0.0022,
                { elong: 0.25, alpha: 0.72, flickerFreq: 18, flickerAmp: 0.45 }
              );
            }
          }
        } else {
          if (this.spDissolved[i] === 0) {
            this.spDissolved[i] = 1;
          }
          const prevSx = this.spSx[i];
          const prevSy = this.spSy[i];
          const damp = Math.exp(-this.spDrag[i] * dt);
          const vx = this.spVx[i] * damp + (hash01(i + age * 4) - 0.5) * 0.015 * dt;
          const vy = this.spVy[i] * damp + this.spGravity[i] * dt;
          this.spVx[i] = vx;
          this.spVy[i] = vy;
          const nx = prevSx + (vx / this.aspect) * dt;
          const ny = prevSy + vy * dt;
          this.spSx[i] = nx;
          this.spSy[i] = ny;

          if (this.spWakeStride[i] === 1 && hash01(i * 3.1 + Math.floor(age * 24)) > 0.55) {
            const c = [this.spR[i], this.spG[i], this.spB[i]];
            this._emitWake(prevSx, prevSy, nx, ny, c, c, 0.0011, 0.65, 0.32, 0.12, 0.01, 0);
          }
        }
      } else {
        const damp = Math.exp(-this.spDrag[i] * dt);
        const vx = this.spVx[i] * damp + 0.008 * dt;
        const vy = this.spVy[i] * damp + this.spGravity[i] * dt;
        this.spVx[i] = vx;
        this.spVy[i] = vy;
        this.spSx[i] += (vx / this.aspect) * dt;
        this.spSy[i] += vy * dt;
      }
    }

    // 7. Step Sky Ladder spark/smoke emission
    if (this.ladderState && this.ladderData) {
      this._stepSkyLadder(dt);
    }
  }

  _stepSkyLadder(dt) {
    const ls = this.ladderState;
    if (this.time < ls.startTime) return;
    if (this.time > ls.fadeEnd + 0.15) {
      this.ladderState = null;
      return;
    }

    const { leftRail, rightRail, rungs } = this.ladderData;
    if (leftRail.length === 0) return;

    const theme = this.activeTheme ?? FIREWORK_THEMES.classic;
    const ladderCore = theme.ladderCore ?? [2.65, 1.68, 0.44];
    const ladderSpark = theme.ladderSpark ?? [2.45, 1.48, 0.38];
    const ladderHot = theme.ladderHot ?? [2.85, 2.35, 1.32];
    const ladderSmoke = theme.ladderSmoke ?? [0.95, 0.54, 0.20];

    if (!ls.baseBurstFired) {
      ls.baseBurstFired = true;
      const base = leftRail[0];
      const baseR = rightRail[0] ?? base;
      const bx = (base.sx + baseR.sx) * 0.5;
      const by = (base.sy + baseR.sy) * 0.5;
      this.spawnRomanFan({
        centerSx: bx,
        sy0: by,
        fanSpreadDeg: 38,
        count: 6,
        speed: 0.36,
        color: ladderSpark,
        cometColor: ladderHot,
        duration: 0.65,
        trailLife: 0.45,
      });
      this._emitSmoke(bx + 0.012, by - 0.02, 0.015, -0.014, 0.036, 0.024, ladderSmoke, 0.032, 2.4);
    }

    const uFront = clamp((this.time - ls.startTime) / Math.max(0.1, ls.climbEnd - ls.startTime), 0, 1);
    const dissolveT = this.time > ls.holdEnd
      ? clamp((this.time - ls.holdEnd) / Math.max(0.1, ls.fadeEnd - ls.holdEnd), 0, 1)
      : 0;

    // Pop sparks as new rungs ignite
    for (let i = 0; i < rungs.length; i++) {
      const r = rungs[i];
      if (r.u > ls.prevUFront && r.u <= uFront) {
        const sparksPerRung = 20;
        for (let k = 0; k < sparksPerRung; k++) {
          const t = k / (sparksPerRung - 1);
          const sx = lerp(r.sx0, r.sx1, t) + (this.rand() - 0.5) * 0.003;
          const sy = lerp(r.sy0, r.sy1, t) + (this.rand() - 0.5) * 0.003;
          this._emitSpark(
            sx,
            sy,
            -0.018 + (this.rand() - 0.5) * 0.045,
            0.035 + this.rand() * 0.09,
            0.9,
            0.135,
            0.55 + this.rand() * 0.75,
            ladderHot,
            0.0034,
            { elong: 0.65, alpha: 0.92, flickerFreq: 20, flickerAmp: 0.35 }
          );
        }
      }
    }
    ls.prevUFront = uFront;

    // Continuous cascading themed micro-streaks & embers showering outward-left and downward
    const activeDensity = (1 - dissolveT * 0.88) * (0.35 + 0.65 * uFront);
    ls.sparkAcc += dt * 2350 * activeDensity;
    while (ls.sparkAcc >= 1) {
      ls.sparkAcc -= 1;
      const biasHead = this.rand() < 0.28 && uFront < 0.99;
      const uSample = biasHead
        ? clamp(uFront - this.rand() * 0.07, 0, uFront)
        : this.rand() * uFront;

      if (dissolveT > 0 && hash01(uSample * 97.3 + 11.1) < dissolveT * 0.95) continue;

      const pt = this._sampleLadderCenter(uSample);
      const sideJitter = (this.rand() - 0.5) * 0.024;
      const isHot = this.rand() < 0.38;
      const col = isHot ? ladderHot : ladderSpark;
      const vx = -0.045 + this.rand() * 0.048; // showering outward-left and down
      const vy = 0.045 + this.rand() * 0.165;

      this._emitSpark(
        pt.sx + sideJitter,
        pt.sy + (this.rand() - 0.5) * 0.009,
        vx,
        vy,
        0.92,
        0.155,
        0.48 + this.rand() * 0.78,
        col,
        0.0025 + this.rand() * 0.0014,
        { elong: 0.85, alpha: 0.90, flickerFreq: 20, flickerAmp: 0.36 }
      );

      // Add fine glowing falling streak filaments on ~42% of ladder sparks
      if (this.rand() < 0.42) {
        this._emitWake(
          pt.sx + sideJitter,
          pt.sy,
          pt.sx + sideJitter + (vx * 0.085) / this.aspect,
          pt.sy + vy * 0.085,
          ladderCore,
          ladderHot,
          0.00105,
          0.78,
          0.22 + this.rand() * 0.24,
          0.28,
          vy * 0.42,
          16
        );
      }
    }

    // Localized warm smoke hugging right side of the ladder spine
    ls.smokeAcc += dt * 18 * activeDensity;
    while (ls.smokeAcc >= 1) {
      ls.smokeAcc -= 1;
      const uSample = this.rand() * uFront;
      const pt = this._sampleLadderCenter(uSample);
      this._emitSmoke(
        pt.sx + 0.012,
        pt.sy,
        0.015 + this.rand() * 0.007,
        -0.010 - this.rand() * 0.006,
        0.024 + this.rand() * 0.016,
        0.014,
        ladderSmoke,
        0.022 * (1 - dissolveT * 0.8),
        2.2
      );
    }
  }

  _sampleLadderCenter(u) {
    const { leftRail, rightRail } = this.ladderData;
    if (leftRail.length === 0) return { sx: 0.49, sy: 0.45 };
    if (leftRail.length === 1) return { sx: leftRail[0].sx, sy: leftRail[0].sy };
    const idx = clamp(Math.floor(u * (leftRail.length - 1)), 0, leftRail.length - 2);
    const localT = clamp(u * (leftRail.length - 1) - idx, 0, 1);
    const l0 = leftRail[idx];
    const l1 = leftRail[idx + 1];
    const r0 = rightRail[idx] ?? l0;
    const r1 = rightRail[idx + 1] ?? l1;
    return {
      sx: lerp((l0.sx + r0.sx) * 0.5, (l1.sx + r1.sx) * 0.5, localT),
      sy: lerp((l0.sy + r0.sy) * 0.5, (l1.sy + r1.sy) * 0.5, localT),
    };
  }

  _sampleStarColor(idx, tNorm) {
    const age = this.stAge[idx];
    const life = this.stLife[idx];
    const ignStart = 0.04;
    const ignEnd = clamp(0.08 + life * 0.025, 0.09, 0.14);
    let r, g, b;
    if (age < ignEnd) {
      const k = smoothstep(ignStart, ignEnd, age);
      r = lerp(this.stR0[idx], this.stR1[idx], k);
      g = lerp(this.stG0[idx], this.stG1[idx], k);
      b = lerp(this.stB0[idx], this.stB1[idx], k);
    } else {
      const k = smoothstep(0.28, 0.96, tNorm);
      r = lerp(this.stR1[idx], this.stR2[idx], k);
      g = lerp(this.stG1[idx], this.stG2[idx], k);
      b = lerp(this.stB1[idx], this.stB2[idx], k);
    }
    return [r, g, b];
  }

  // --- O(1) swap-remove helpers ---
  _removeSmoke(i) {
    const last = --this.smCount;
    if (i === last) return;
    this.smSx[i] = this.smSx[last];
    this.smSy[i] = this.smSy[last];
    this.smVx[i] = this.smVx[last];
    this.smVy[i] = this.smVy[last];
    this.smRadius[i] = this.smRadius[last];
    this.smGrow[i] = this.smGrow[last];
    this.smR[i] = this.smR[last];
    this.smG[i] = this.smG[last];
    this.smB[i] = this.smB[last];
    this.smAlpha[i] = this.smAlpha[last];
    this.smAge[i] = this.smAge[last];
    this.smLife[i] = this.smLife[last];
    this.smRot[i] = this.smRot[last];
    this.smRotSpd[i] = this.smRotSpd[last];
    this.smSeed[i] = this.smSeed[last];
  }

  _removeWake(i) {
    const last = --this.wkCount;
    if (i === last) return;
    this.wkSx0[i] = this.wkSx0[last];
    this.wkSy0[i] = this.wkSy0[last];
    this.wkSx1[i] = this.wkSx1[last];
    this.wkSy1[i] = this.wkSy1[last];
    this.wkR0[i] = this.wkR0[last];
    this.wkG0[i] = this.wkG0[last];
    this.wkB0[i] = this.wkB0[last];
    this.wkR1[i] = this.wkR1[last];
    this.wkG1[i] = this.wkG1[last];
    this.wkB1[i] = this.wkB1[last];
    this.wkWidth[i] = this.wkWidth[last];
    this.wkIntensity[i] = this.wkIntensity[last];
    this.wkAge[i] = this.wkAge[last];
    this.wkLife[i] = this.wkLife[last];
    this.wkHotCore[i] = this.wkHotCore[last];
    this.wkSettleVy[i] = this.wkSettleVy[last];
    this.wkFlickerFreq[i] = this.wkFlickerFreq[last];
    this.wkFlickerPhase[i] = this.wkFlickerPhase[last];
  }

  _removeStar(i) {
    const last = --this.stCount;
    if (i === last) {
      this.stCallbacks[last] = null;
      return;
    }
    this.stSx[i] = this.stSx[last];
    this.stSy[i] = this.stSy[last];
    this.stPrevSx[i] = this.stPrevSx[last];
    this.stPrevSy[i] = this.stPrevSy[last];
    this.stAnchorSx[i] = this.stAnchorSx[last];
    this.stAnchorSy[i] = this.stAnchorSy[last];
    this.stVx[i] = this.stVx[last];
    this.stVy[i] = this.stVy[last];
    this.stDrag[i] = this.stDrag[last];
    this.stGravity[i] = this.stGravity[last];
    this.stWindX[i] = this.stWindX[last];
    this.stAge[i] = this.stAge[last];
    this.stLife[i] = this.stLife[last];
    this.stR0[i] = this.stR0[last];
    this.stG0[i] = this.stG0[last];
    this.stB0[i] = this.stB0[last];
    this.stR1[i] = this.stR1[last];
    this.stG1[i] = this.stG1[last];
    this.stB1[i] = this.stB1[last];
    this.stR2[i] = this.stR2[last];
    this.stG2[i] = this.stG2[last];
    this.stB2[i] = this.stB2[last];
    this.stSize[i] = this.stSize[last];
    this.stTrailWidth[i] = this.stTrailWidth[last];
    this.stTrailLife[i] = this.stTrailLife[last];
    this.stTrailInterval[i] = this.stTrailInterval[last];
    this.stTrailTimer[i] = this.stTrailTimer[last];
    this.stSparkRate[i] = this.stSparkRate[last];
    this.stSparkTimer[i] = this.stSparkTimer[last];
    this.stStrobeFreq[i] = this.stStrobeFreq[last];
    this.stStrobePhase[i] = this.stStrobePhase[last];
    this.stStrobeAmp[i] = this.stStrobeAmp[last];
    this.stSplitAt[i] = this.stSplitAt[last];
    this.stCurl[i] = this.stCurl[last];
    this.stCurlFreq[i] = this.stCurlFreq[last];
    this.stTargetSy[i] = this.stTargetSy[last];
    this.stKind[i] = this.stKind[last];
    this.stGlitterTip[i] = this.stGlitterTip[last];
    this.stGlitterTimer[i] = this.stGlitterTimer[last];
    this.stGravBend[i] = this.stGravBend[last];
    this.stApexPause[i] = this.stApexPause[last];
    this.stSmokeTimer[i] = this.stSmokeTimer[last];
    this.stCallbacks[i] = this.stCallbacks[last];
    this.stCallbacks[last] = null;
  }

  _removeSpark(i) {
    const last = --this.spCount;
    if (i === last) return;
    this.spSx[i] = this.spSx[last];
    this.spSy[i] = this.spSy[last];
    this.spVx[i] = this.spVx[last];
    this.spVy[i] = this.spVy[last];
    this.spDrag[i] = this.spDrag[last];
    this.spGravity[i] = this.spGravity[last];
    this.spAge[i] = this.spAge[last];
    this.spLife[i] = this.spLife[last];
    this.spDelay[i] = this.spDelay[last];
    this.spHoldEnd[i] = this.spHoldEnd[last];
    this.spR[i] = this.spR[last];
    this.spG[i] = this.spG[last];
    this.spB[i] = this.spB[last];
    this.spSize[i] = this.spSize[last];
    this.spElong[i] = this.spElong[last];
    this.spFlickerFreq[i] = this.spFlickerFreq[last];
    this.spFlickerPhase[i] = this.spFlickerPhase[last];
    this.spFlickerAmp[i] = this.spFlickerAmp[last];
    this.spAlpha[i] = this.spAlpha[last];
    this.spMode[i] = this.spMode[last];
    this.spDissolved[i] = this.spDissolved[last];
    this.spWakeStride[i] = this.spWakeStride[last];
    this.spBaseSx[i] = this.spBaseSx[last];
    this.spBaseSy[i] = this.spBaseSy[last];
    this.spAnimId[i] = this.spAnimId[last];
    this.spSwirlAmp[i] = this.spSwirlAmp[last];
    this.spSwirlPhase[i] = this.spSwirlPhase[last];
  }

  // =========================================================================
  // GPU BUFFER PACKING & RENDERING
  // =========================================================================

  _syncGpuBuffers() {
    // 1. Pack Smoke
    const smOut = this.smCount;
    for (let i = 0; i < smOut; i++) {
      const t = this.smAge[i] / this.smLife[i];
      const env = smoothstep(0.0, 0.12, t) * (1 - smoothstep(0.28, 1.0, t));
      const glowEnv = 0.35 + 0.65 * (1 - smoothstep(0.0, 0.65, t));
      const i4 = i * 4;
      this.smokePosSize[i4] = this.smSx[i];
      this.smokePosSize[i4 + 1] = this.smSy[i];
      this.smokePosSize[i4 + 2] = this.smRadius[i];
      this.smokePosSize[i4 + 3] = this.smRot[i];

      this.smokeColorAlpha[i4] = this.smR[i] * glowEnv;
      this.smokeColorAlpha[i4 + 1] = this.smG[i] * glowEnv;
      this.smokeColorAlpha[i4 + 2] = this.smB[i] * glowEnv;
      this.smokeColorAlpha[i4 + 3] = this.smAlpha[i] * env;
      this.smokeSeed[i] = this.smSeed[i];
    }
    this.smokeGeom.instanceCount = smOut;
    if (smOut > 0) {
      setAttrUploadRange(this.smokeAttrPosSize, smOut * 4);
      setAttrUploadRange(this.smokeAttrColorAlpha, smOut * 4);
      setAttrUploadRange(this.smokeAttrSeed, smOut);
    }

    // 2. Pack Streaks (wake ribbons + live star heads + live Sky Ladder structure)
    let strIdx = 0;
    const maxStr = this.maxStreaks;

    for (let i = 0; i < this.wkCount && strIdx < maxStr; i++) {
      const t = this.wkAge[i] / this.wkLife[i];
      const fade = Math.pow(1 - t, 1.55);
      const freq = this.wkFlickerFreq[i];
      const flk = freq > 0
        ? 0.72 + 0.28 * Math.sin(this.time * freq + this.wkFlickerPhase[i])
        : 1.0;

      const i4 = strIdx * 4;
      this.streakEndpoints[i4] = this.wkSx0[i];
      this.streakEndpoints[i4 + 1] = this.wkSy0[i];
      this.streakEndpoints[i4 + 2] = this.wkSx1[i];
      this.streakEndpoints[i4 + 3] = this.wkSy1[i];

      this.streakColorHead[i4] = this.wkR1[i];
      this.streakColorHead[i4 + 1] = this.wkG1[i];
      this.streakColorHead[i4 + 2] = this.wkB1[i];
      this.streakColorHead[i4 + 3] = this.wkIntensity[i];

      this.streakColorTail[i4] = this.wkR0[i];
      this.streakColorTail[i4 + 1] = this.wkG0[i];
      this.streakColorTail[i4 + 2] = this.wkB0[i];
      this.streakColorTail[i4 + 3] = this.wkWidth[i];

      this.streakParams[i4] = 0.42;
      this.streakParams[i4 + 1] = fade;
      this.streakParams[i4 + 2] = this.wkHotCore[i] * fade;
      this.streakParams[i4 + 3] = flk;
      strIdx++;
    }

    // Live moving star head ribbons (connects anchor -> current position)
    for (let i = 0; i < this.stCount && strIdx < maxStr; i++) {
      const tNorm = clamp(this.stAge[i] / this.stLife[i], 0, 1);
      const fade = 1 - smoothstep(0.68, 1.0, tNorm);
      const col = this._sampleStarColor(i, tNorm);
      const freq = this.stStrobeFreq[i];
      const amp = this.stGlitterTip[i] === 1
        ? this.stStrobeAmp[i] * (0.18 + 0.82 * smoothstep(0.35, 0.72, tNorm))
        : this.stStrobeAmp[i];
      const flk = freq > 0 ? (1 - amp * 0.5) + amp * 0.5 * Math.sin(this.time * freq + this.stStrobePhase[i]) : 1.0;

      const i4 = strIdx * 4;
      this.streakEndpoints[i4] = this.stAnchorSx[i];
      this.streakEndpoints[i4 + 1] = this.stAnchorSy[i];
      this.streakEndpoints[i4 + 2] = this.stSx[i];
      this.streakEndpoints[i4 + 3] = this.stSy[i];

      this.streakColorHead[i4] = col[0];
      this.streakColorHead[i4 + 1] = col[1];
      this.streakColorHead[i4 + 2] = col[2];
      this.streakColorHead[i4 + 3] = 0.95;

      this.streakColorTail[i4] = col[0] * 0.85;
      this.streakColorTail[i4 + 1] = col[1] * 0.85;
      this.streakColorTail[i4 + 2] = col[2] * 0.85;
      this.streakColorTail[i4 + 3] = this.stTrailWidth[i] * 1.04;

      this.streakParams[i4] = 0.35;
      this.streakParams[i4 + 1] = fade;
      this.streakParams[i4 + 2] = 0.42 * fade;
      this.streakParams[i4 + 3] = flk;
      strIdx++;
    }

    // 3. Pack Sparks (micro-sparks + live star core points)
    let spOut = 0;
    const maxSp = this.maxSparks;

    for (let i = 0; i < this.spCount && spOut < maxSp; i++) {
      const age = this.spAge[i];
      const isFormation = this.spMode[i] === 1;
      if (isFormation && age < this.spDelay[i]) continue;

      let env = 1.0;
      let packSx = this.spSx[i];
      let packSy = this.spSy[i];
      let packSize = this.spSize[i];
      let brightBoost = 1.0;
      let flk = 1.0;

      if (isFormation) {
        const ign = smoothstep(this.spDelay[i], this.spDelay[i] + 0.06, age);
        const dis = 1 - smoothstep(this.spHoldEnd[i], this.spLife[i], age);
        env = ign * dis;
        if (env <= 0.005) continue;

        const twinkle = 0.68 + 0.32 * Math.sin(this.time * this.spFlickerFreq[i] + this.spFlickerPhase[i]);
        const localAge = age - this.spDelay[i];
        const assembleDur = 0.44;
        if (localAge < assembleDur && this.spDissolved[i] === 0) {
          const u = clamp(localAge / assembleDur, 0, 1);
          const ease = 1 - Math.pow(1 - u, 3);
          const rem = 1 - ease;
          const ang = this.spSwirlPhase[i] + rem * 2.8;
          const rad = this.spSwirlAmp[i] * rem;
          packSx = this.spSx[i] + (Math.cos(ang) * rad) / this.aspect;
          packSy = this.spSy[i] + Math.sin(ang) * rad * 0.85;
          const flash = Math.sin(u * Math.PI);
          brightBoost = 1.0 + 0.55 * flash;
          packSize = this.spSize[i] * (1.0 + 0.25 * flash);
          flk = twinkle;
        } else if (this.spDissolved[i] === 0 && hash01(this.spSwirlPhase[i] * 17.3) < 0.18) {
          const s = 0.5 + 0.5 * Math.sin(this.time * this.spFlickerFreq[i] + this.spFlickerPhase[i]);
          flk = twinkle * (0.94 + 0.24 * (s * s * s));
        } else {
          flk = twinkle;
        }
      } else {
        const t = age / this.spLife[i];
        env = smoothstep(0.0, 0.06, t) * Math.pow(1 - t, 1.35);
        if (env <= 0.005) continue;

        const amp = this.spFlickerAmp[i];
        if (this.spFlickerFreq[i] > 12 && amp > 0.01) {
          const s = 0.5 + 0.5 * Math.sin(this.time * this.spFlickerFreq[i] + this.spFlickerPhase[i]);
          flk = 0.18 + 1.55 * (s * s * s * s);
        } else {
          flk = (1 - amp * 0.5) + amp * 0.5 * Math.sin(this.time * this.spFlickerFreq[i] + this.spFlickerPhase[i]);
        }
      }

      const i4 = spOut * 4;
      const i2 = spOut * 2;
      this.sparkPosSize[i4] = packSx;
      this.sparkPosSize[i4 + 1] = packSy;
      this.sparkPosSize[i4 + 2] = packSize;
      this.sparkPosSize[i4 + 3] = isFormation ? -3.0 : this.spElong[i];

      this.sparkVel[i2] = this.spVx[i];
      this.sparkVel[i2 + 1] = this.spVy[i];

      const fScale = (isFormation ? 0.64 : 1.0) * brightBoost;
      this.sparkColor[i4] = this.spR[i] * fScale;
      this.sparkColor[i4 + 1] = this.spG[i] * fScale;
      this.sparkColor[i4 + 2] = this.spB[i] * fScale;
      this.sparkColor[i4 + 3] = this.spAlpha[i] * env * flk;
      spOut++;
    }

    // Add glowing core sparks for every live moving star head
    for (let i = 0; i < this.stCount && spOut < maxSp; i++) {
      const age = this.stAge[i];
      const life = this.stLife[i];
      const tNorm = clamp(age / life, 0, 1);
      const isComet = this.stKind[i] === 1;
      const apexPause = this.stApexPause[i];
      let fade = 1 - smoothstep(0.68, 1.0, tNorm);
      if (isComet && apexPause > 0) {
        const ascentEnd = Math.max(0.1, life - apexPause);
        const approachDim = 1 - 0.35 * smoothstep(ascentEnd - 0.14, ascentEnd, age);
        const pauseDim = age >= ascentEnd ? (1 - 0.72 * smoothstep(ascentEnd, life, age)) : 1.0;
        fade = Math.min(fade, approachDim * pauseDim);
      }
      const col = this._sampleStarColor(i, tNorm);
      const freq = this.stStrobeFreq[i];
      const amp = this.stGlitterTip[i] === 1
        ? this.stStrobeAmp[i] * (0.22 + 0.78 * smoothstep(0.35, 0.72, tNorm))
        : this.stStrobeAmp[i];
      const flk = freq > 0 ? (1 - amp * 0.5) + amp * 0.5 * Math.sin(this.time * freq + this.stStrobePhase[i]) : 1.0;

      const i4 = spOut * 4;
      const i2 = spOut * 2;
      this.sparkPosSize[i4] = this.stSx[i];
      this.sparkPosSize[i4 + 1] = this.stSy[i];
      this.sparkPosSize[i4 + 2] = this.stSize[i];
      this.sparkPosSize[i4 + 3] = this.stKind[i] === 1 ? 0.55 : 0.28;

      this.sparkVel[i2] = this.stVx[i];
      this.sparkVel[i2 + 1] = this.stVy[i];

      this.sparkColor[i4] = col[0] * 1.12;
      this.sparkColor[i4 + 1] = col[1] * 1.12;
      this.sparkColor[i4 + 2] = col[2] * 1.12;
      this.sparkColor[i4 + 3] = fade * flk;
      spOut++;

      if (isComet && fade > 0.05 && spOut < maxSp) {
        const g4 = spOut * 4;
        const g2 = spOut * 2;
        this.sparkPosSize[g4] = this.stSx[i];
        this.sparkPosSize[g4 + 1] = this.stSy[i];
        this.sparkPosSize[g4 + 2] = 0.024;
        this.sparkPosSize[g4 + 3] = -2.0;

        this.sparkVel[g2] = 0;
        this.sparkVel[g2 + 1] = 0;

        this.sparkColor[g4] = 2.55;
        this.sparkColor[g4 + 1] = 2.08;
        this.sparkColor[g4 + 2] = 1.18;
        this.sparkColor[g4 + 3] = fade * 0.55;
        spOut++;
      } else if ((i % 10 === 0) && fade > 0.25 && spOut < maxSp) {
        const g4 = spOut * 4;
        const g2 = spOut * 2;
        this.sparkPosSize[g4] = this.stSx[i];
        this.sparkPosSize[g4 + 1] = this.stSy[i];
        this.sparkPosSize[g4 + 2] = 0.018;
        this.sparkPosSize[g4 + 3] = -2.0;

        this.sparkVel[g2] = 0;
        this.sparkVel[g2 + 1] = 0;

        this.sparkColor[g4] = 2.2;
        this.sparkColor[g4 + 1] = 2.15;
        this.sparkColor[g4 + 2] = 2.1;
        this.sparkColor[g4 + 3] = fade * flk * 0.42;
        spOut++;
      }
    }

    // 4. Overlay live Sky Ladder rails, rungs, and climbing flare head into Streaks & Sparks
    if (this.ladderState && this.ladderData && this.time >= this.ladderState.startTime) {
      const res = this._packSkyLadder(strIdx, maxStr, spOut, maxSp);
      strIdx = res.strIdx;
      spOut = res.spOut;
    }

    this.streakGeom.instanceCount = strIdx;
    if (strIdx > 0) {
      setAttrUploadRange(this.streakAttrEndpoints, strIdx * 4);
      setAttrUploadRange(this.streakAttrColorHead, strIdx * 4);
      setAttrUploadRange(this.streakAttrColorTail, strIdx * 4);
      setAttrUploadRange(this.streakAttrParams, strIdx * 4);
    }

    this.sparkGeom.instanceCount = spOut;
    if (spOut > 0) {
      setAttrUploadRange(this.sparkAttrPosSize, spOut * 4);
      setAttrUploadRange(this.sparkAttrVel, spOut * 2);
      setAttrUploadRange(this.sparkAttrColor, spOut * 4);
    }
  }

  _packSkyLadder(strIdx, maxStr, spOut, maxSp) {
    const ls = this.ladderState;
    const { leftRail, rightRail, rungs } = this.ladderData;
    const theme = this.activeTheme ?? FIREWORK_THEMES.classic;
    const lCore = theme.ladderCore ?? [2.65, 1.68, 0.44];
    const lHot = theme.ladderHot ?? [2.85, 2.35, 1.32];
    const uFront = clamp((this.time - ls.startTime) / Math.max(0.1, ls.climbEnd - ls.startTime), 0, 1);
    const dissolveT = this.time > ls.holdEnd
      ? clamp((this.time - ls.holdEnd) / Math.max(0.1, ls.fadeEnd - ls.holdEnd), 0, 1)
      : 0;

    const pushRail = (rail, sideSign) => {
      for (let i = 0; i < rail.length - 1 && strIdx < maxStr; i++) {
        const a = rail[i];
        const b = rail[i + 1];
        if (a.u > uFront) break;
        if (dissolveT > 0 && hash01(i * 19.7 + 3.1) < dissolveT * 1.05) continue;

        const segEnd = b.u <= uFront ? b : {
          sx: lerp(a.sx, b.sx, clamp((uFront - a.u) / Math.max(1e-4, b.u - a.u), 0, 1)),
          sy: lerp(a.sy, b.sy, clamp((uFront - a.u) / Math.max(1e-4, b.u - a.u), 0, 1)),
          u: uFront,
        };

        const nearHead = 1 - smoothstep(0.0, 0.08, Math.abs(uFront - a.u));
        const flicker = 0.72 + 0.28 * Math.sin(this.time * 34 + i * 2.7 + sideSign);
        const fade = (1 - dissolveT * 0.72) * flicker;
        // Organic pyrotechnic flame jitter so rails read as burning fire-ropes instead of straight CAD lines
        const jA = Math.sin(this.time * 21 + i * 3.1 + sideSign) * 0.0011;
        const jB = Math.sin(this.time * 21 + (i + 1) * 3.1 + sideSign) * 0.0011;

        const i4 = strIdx * 4;
        this.streakEndpoints[i4] = a.sx + jA;
        this.streakEndpoints[i4 + 1] = a.sy + jA * 0.6;
        this.streakEndpoints[i4 + 2] = segEnd.sx + jB;
        this.streakEndpoints[i4 + 3] = segEnd.sy + jB * 0.6;

        this.streakColorHead[i4] = lerp(lCore[0], lHot[0], nearHead * 0.75);
        this.streakColorHead[i4 + 1] = lerp(lCore[1], lHot[1], nearHead * 0.75);
        this.streakColorHead[i4 + 2] = lerp(lCore[2], lHot[2], nearHead * 0.75);
        this.streakColorHead[i4 + 3] = 1.15;

        this.streakColorTail[i4] = lCore[0] * 0.96;
        this.streakColorTail[i4 + 1] = lCore[1] * 0.96;
        this.streakColorTail[i4 + 2] = lCore[2] * 0.96;
        this.streakColorTail[i4 + 3] = 0.0020 + nearHead * 0.0009;

        this.streakParams[i4] = 0.90;
        this.streakParams[i4 + 1] = fade;
        this.streakParams[i4 + 2] = 0.52 + nearHead * 0.48;
        this.streakParams[i4 + 3] = 1.0;
        strIdx++;
      }
    };

    pushRail(leftRail, -1);
    pushRail(rightRail, 1);

    for (let i = 0; i < rungs.length && strIdx < maxStr; i++) {
      const r = rungs[i];
      if (r.u > uFront) break;
      if (dissolveT > 0 && hash01(i * 31.3 + 7.7) < dissolveT * 1.05) continue;

      const ignPop = 1 - smoothstep(0.0, 0.06, uFront - r.u);
      const flicker = 0.72 + 0.28 * Math.sin(this.time * 28 + i * 3.7);
      const fade = (1 - dissolveT * 0.72) * flicker;
      const rJit0 = Math.sin(this.time * 24 + i * 4.3) * 0.0011;
      const rJit1 = Math.cos(this.time * 24 + i * 5.1) * 0.0011;

      const i4 = strIdx * 4;
      this.streakEndpoints[i4] = r.sx0 + rJit0;
      this.streakEndpoints[i4 + 1] = r.sy0 - rJit0 * 0.5;
      this.streakEndpoints[i4 + 2] = r.sx1 + rJit1;
      this.streakEndpoints[i4 + 3] = r.sy1 + rJit1 * 0.5;

      const rColR = lerp(lCore[0], lHot[0], 0.2 + ignPop * 0.7);
      const rColG = lerp(lCore[1], lHot[1], 0.2 + ignPop * 0.7);
      const rColB = lerp(lCore[2], lHot[2], 0.2 + ignPop * 0.7);

      this.streakColorHead[i4] = rColR;
      this.streakColorHead[i4 + 1] = rColG;
      this.streakColorHead[i4 + 2] = rColB;
      this.streakColorHead[i4 + 3] = 1.15;

      this.streakColorTail[i4] = rColR;
      this.streakColorTail[i4 + 1] = rColG;
      this.streakColorTail[i4 + 2] = rColB;
      this.streakColorTail[i4 + 3] = 0.0019 + ignPop * 0.0008;

      this.streakParams[i4] = 0.94;
      this.streakParams[i4 + 1] = fade;
      this.streakParams[i4 + 2] = 0.6 + ignPop * 0.4;
      this.streakParams[i4 + 3] = 1.0;
      strIdx++;

      // Hot burning flare knots along rail-rung joints and mid-rung
      if (spOut + 3 <= maxSp) {
        const knotPts = [
          [r.sx0 + rJit0, r.sy0, 0.0062],
          [r.sx1 + rJit1, r.sy1, 0.0062],
          [(r.sx0 + r.sx1) * 0.5, (r.sy0 + r.sy1) * 0.5, 0.0044],
        ];
        for (let end = 0; end < 3; end++) {
          const j4 = spOut * 4;
          const j2 = spOut * 2;
          this.sparkPosSize[j4] = knotPts[end][0];
          this.sparkPosSize[j4 + 1] = knotPts[end][1];
          this.sparkPosSize[j4 + 2] = knotPts[end][2] + ignPop * 0.0026;
          this.sparkPosSize[j4 + 3] = 0.0;
          this.sparkVel[j2] = 0;
          this.sparkVel[j2 + 1] = 0;
          this.sparkColor[j4] = lHot[0];
          this.sparkColor[j4 + 1] = lHot[1];
          this.sparkColor[j4 + 2] = lHot[2];
          this.sparkColor[j4 + 3] = fade * 0.95;
          spOut++;
        }
      }
    }

    // Blazing climbing ignition torch head while climbing
    if (uFront < 0.995 && dissolveT === 0 && spOut < maxSp) {
      const head = this._sampleLadderCenter(uFront);
      const j4 = spOut * 4;
      const j2 = spOut * 2;
      this.sparkPosSize[j4] = head.sx;
      this.sparkPosSize[j4 + 1] = head.sy;
      this.sparkPosSize[j4 + 2] = 0.015;
      this.sparkPosSize[j4 + 3] = 0.0;
      this.sparkVel[j2] = 0;
      this.sparkVel[j2 + 1] = 0;
      this.sparkColor[j4] = lHot[0];
      this.sparkColor[j4 + 1] = lHot[1];
      this.sparkColor[j4 + 2] = lHot[2];
      this.sparkColor[j4 + 3] = 0.92;
      spOut++;
    }

    return { strIdx, spOut };
  }

  /**
   * Fast deterministic seek helper when scrubbing without an external ShowTimeline.
   */
  seekTo(targetTime, stepperFn = null) {
    const clamped = Math.max(0, targetTime);
    if (clamped < this.time - 1e-4) {
      this.reset();
    }
    const fixedDt = 1 / 30;
    while (this.time + fixedDt < clamped) {
      if (stepperFn) stepperFn(fixedDt);
      else this.step(fixedDt);
    }
    const rem = clamped - this.time;
    if (rem > 1e-5) {
      if (stepperFn) stepperFn(rem);
      else this.step(rem);
    }
  }

  /**
   * Renders smoke + streaks + sparks onto skyTarget (preserving environment backdrop)
   * or clears and renders directly to screen if skyTarget is null.
   */
  renderToTarget(renderer, skyTarget = null, options = {}) {
    this._syncGpuBuffers();

    const prevTarget = renderer.getRenderTarget();
    const prevClearColor = new THREE.Color();
    renderer.getClearColor(prevClearColor);
    const prevClearAlpha = renderer.getClearAlpha();
    const prevAutoClear = renderer.autoClear;

    // Feed real drawing-buffer height so star cores & filaments are pixel-anchored at any resolution (270p..8K)
    let pxH = skyTarget ? skyTarget.height : 0;
    if (!pxH) {
      const sz = renderer.getDrawingBufferSize(new THREE.Vector2());
      pxH = sz.y || 1080;
    }
    this.streakMat.uniforms.uPxH.value = pxH;
    this.sparkMat.uniforms.uPxH.value = pxH;
    this.sparkMat.uniforms.uTime.value = this.time;

    // Feed live time and up to 16 active burst lights to volumetric smoke shader
    const activeLights = this.getActiveBurstLights();
    const smLightCount = Math.min(16, activeLights.length);
    this.smokeMat.uniforms.uTime.value = this.time;
    this.smokeMat.uniforms.uLightCount.value = smLightCount;
    const smPosRad = this.smokeMat.uniforms.uLightPosRadius.value;
    const smCol = this.smokeMat.uniforms.uLightColor.value;
    for (let i = 0; i < smLightCount; i++) {
      const l = activeLights[i];
      smPosRad[i].set(l.sx, l.sy, l.radius, l.intensity);
      smCol[i].setRGB(l.color[0], l.color[1], l.color[2]);
    }

    const shouldClear = options.clear ?? (skyTarget === null);
    renderer.autoClear = false;
    renderer.setRenderTarget(skyTarget);
    if (shouldClear) {
      renderer.setClearColor(0x000000, 0);
      renderer.clear(true, true, false);
    }
    renderer.render(this.scene, this.camera);

    renderer.setRenderTarget(prevTarget);
    renderer.setClearColor(prevClearColor, prevClearAlpha);
    renderer.autoClear = prevAutoClear;
  }

  /**
   * Returns top 16 active light clusters for environment cloud & mountain illumination.
   */
  getActiveBurstLights() {
    const lights = [];

    for (let i = 0; i < this.lightEvents.length; i++) {
      const le = this.lightEvents[i];
      const t = le.age / le.duration;
      const env = t < le.holdRatio
        ? smoothstep(0, le.holdRatio * 0.35, t)
        : 1 - smoothstep(le.holdRatio, 1.0, t);
      const intensity = le.intensity * env;
      if (intensity <= 0.02) continue;
      lights.push({
        sx: le.sx,
        sy: le.sy,
        radius: le.radius,
        intensity,
        color: le.color,
      });
    }

    // Dynamic Sky Ladder illumination pillars (base, mid, climbing head)
    if (this.ladderState && this.ladderData && this.time >= this.ladderState.startTime) {
      const ls = this.ladderState;
      const uFront = clamp((this.time - ls.startTime) / Math.max(0.1, ls.climbEnd - ls.startTime), 0, 1);
      const dissolveT = this.time > ls.holdEnd
        ? clamp((this.time - ls.holdEnd) / Math.max(0.1, ls.fadeEnd - ls.holdEnd), 0, 1)
        : 0;
      const ladderStrength = 1 - dissolveT;
      if (ladderStrength > 0.02) {
        const samples = [0.15 * uFront, 0.55 * uFront, uFront];
        const ladderLightCol = this.activeTheme?.ladderSpark ?? [2.45, 1.38, 0.34];
        for (let k = 0; k < samples.length; k++) {
          const pt = this._sampleLadderCenter(samples[k]);
          lights.push({
            sx: pt.sx,
            sy: pt.sy,
            radius: 0.14,
            intensity: (k === 2 ? 0.85 : 0.48) * ladderStrength,
            color: ladderLightCol,
          });
        }
      }
    }

    lights.sort((a, b) => (b.intensity * b.radius) - (a.intensity * a.radius));
    return lights.length > 16 ? lights.slice(0, 16) : lights;
  }

  dispose() {
    this.smokeGeom.dispose();
    this.smokeMat.dispose();
    this.streakGeom.dispose();
    this.streakMat.dispose();
    this.sparkGeom.dispose();
    this.sparkMat.dispose();
  }
}
