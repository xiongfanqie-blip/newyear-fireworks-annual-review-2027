import * as THREE from 'three';

const RADIAL_SEGMENTS = 20;
const VERTICAL_RINGS = 14;
const MAX_WISH_LANTERNS = 24;

// Mulberry32 deterministic PRNG so ambient lantern placement is repeatable & jitter-free
function createRng(seed = 20270101) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function fract(x) {
  return x - Math.floor(x);
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Smooth piecewise Catmull-Rom evaluation for authentic Kongming silhouette
// Height ~ 1.35 (y in [-0.66 .. +0.69]), max radius ~ 0.48, open bottom rim r = 0.28
const PROFILE_POINTS = [
  { v: 0.0, y: -0.64, r: 0.28 },
  { v: 0.15, y: -0.44, r: 0.345 },
  { v: 0.33, y: -0.2, r: 0.425 },
  { v: 0.52, y: 0.05, r: 0.475 },
  { v: 0.67, y: 0.26, r: 0.482 },
  { v: 0.8, y: 0.43, r: 0.448 },
  { v: 0.9, y: 0.57, r: 0.34 },
  { v: 0.96, y: 0.66, r: 0.18 },
  { v: 1.0, y: 0.69, r: 0.0 },
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function evalLanternProfile(vNorm) {
  const v = clamp(vNorm, 0, 1);
  const pts = PROFILE_POINTS;
  const n = pts.length;

  let idx = 0;
  for (let i = 0; i < n - 1; i++) {
    if (v <= pts[i + 1].v || i === n - 2) {
      idx = i;
      break;
    }
  }

  const p0 = pts[Math.max(0, idx - 1)];
  const p1 = pts[idx];
  const p2 = pts[Math.min(n - 1, idx + 1)];
  const p3 = pts[Math.min(n - 1, idx + 2)];

  const span = Math.max(1e-5, p2.v - p1.v);
  const t = clamp((v - p1.v) / span, 0, 1);

  const y = catmullRom(p0.y, p1.y, p2.y, p3.y, t);
  const r = Math.max(0, catmullRom(p0.r, p1.r, p2.r, p3.r, t));
  return { y, r };
}

/**
 * Builds a 3D Kongming sky lantern BufferGeometry:
 * - 20 radial segments x 14 vertical rings
 * - Height ~1.35, max radius ~0.48, open circular bottom rim r=0.28
 * - Subtle 8-panel paper pillowing between bamboo ribs
 * - Seamless smooth vertex normals & UVs (u: azimuth 0..1, v: bottom->top 0..1)
 */
function createKongmingLanternGeometry() {
  const cols = RADIAL_SEGMENTS + 1;
  const rows = VERTICAL_RINGS + 1;
  const vertCount = cols * rows;

  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices = [];

  const evalPos = (u, v) => {
    const base = evalLanternProfile(v);
    const phi = u * Math.PI * 2;
    // Gentle paper panel pillowing between the 8 vertical bamboo ribs
    const ribCos = Math.abs(Math.cos(u * Math.PI * 8));
    const panelBulge = 1.0 + 0.007 * (1.0 - Math.pow(ribCos, 1.5)) * Math.sin(v * Math.PI);
    const r = v >= 0.9999 ? 0.0 : base.r * panelBulge;
    return {
      x: r * Math.cos(phi),
      y: base.y,
      z: r * Math.sin(phi),
    };
  };

  const epsU = 0.0015;
  const epsV = 0.0015;
  const tu = new THREE.Vector3();
  const tv = new THREE.Vector3();
  const norm = new THREE.Vector3();

  for (let iv = 0; iv < rows; iv++) {
    const v = iv / VERTICAL_RINGS;
    for (let iu = 0; iu < cols; iu++) {
      const u = iu / RADIAL_SEGMENTS;
      const idx = iv * cols + iu;

      const p = evalPos(u, v);
      positions[idx * 3] = p.x;
      positions[idx * 3 + 1] = p.y;
      positions[idx * 3 + 2] = p.z;

      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;

      if (iv === rows - 1) {
        // Exact apex normal at top crown
        norm.set(0, 1, 0);
      } else {
        const uPrev = u - epsU;
        const uNext = u + epsU;
        const vPrev = Math.max(0, v - epsV);
        const vNext = Math.min(1, v + epsV);

        const pu0 = evalPos(uPrev, v);
        const pu1 = evalPos(uNext, v);
        const pv0 = evalPos(u, vPrev);
        const pv1 = evalPos(u, vNext);

        tu.set(pu1.x - pu0.x, pu1.y - pu0.y, pu1.z - pu0.z);
        tv.set(pv1.x - pv0.x, pv1.y - pv0.y, pv1.z - pv0.z);

        // Cross (tv, tu) points radially outward for right-handed XZ azimuth
        norm.crossVectors(tv, tu);
        if (norm.lengthSq() < 1e-10) {
          norm.set(Math.cos(u * Math.PI * 2), 0.1, Math.sin(u * Math.PI * 2));
        }
        norm.normalize();
      }

      normals[idx * 3] = norm.x;
      normals[idx * 3 + 1] = norm.y;
      normals[idx * 3 + 2] = norm.z;
    }
  }

  for (let iv = 0; iv < VERTICAL_RINGS; iv++) {
    for (let iu = 0; iu < RADIAL_SEGMENTS; iu++) {
      const a = iv * cols + iu;
      const b = iv * cols + (iu + 1);
      const c = (iv + 1) * cols + (iu + 1);
      const d = (iv + 1) * cols + iu;
      indices.push(a, d, c);
      indices.push(a, c, b);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();

  return geometry;
}

const LANTERN_VERT = /* glsl */ `
  attribute float aSeed;
  attribute float aGlow;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying float vSeed;
  varying float vGlow;
  varying float vScreenY;

  void main() {
    vUv = uv;
    vSeed = aSeed;
    vGlow = aGlow;

    vec4 worldInstPos = instanceMatrix * vec4(position, 1.0);
    vec4 mvPos = modelViewMatrix * worldInstPos;
    vec4 clip = projectionMatrix * mvPos;

    mat3 normalMat = mat3(modelViewMatrix) * mat3(instanceMatrix);
    vNormal = normalize(normalMat * normal);
    vViewDir = normalize(-mvPos.xyz);

    // Top-down screen Y in [0..1] matching environment.js convention (sy = 0.750 shoreline)
    vScreenY = 0.5 - 0.5 * (clip.y / max(clip.w, 1e-5));

    gl_Position = clip;
  }
`;

const LANTERN_FRAG = /* glsl */ `
  precision highp float;

  uniform float uTime;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying float vSeed;
  varying float vGlow;
  varying float vScreenY;

  float hash21(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  // Seamless azimuth-wrapped value noise so mulberry paper fibers have zero UV seam at u = 0 / 1
  float seamlessNoise(vec2 uv, float freqU, float freqV) {
    vec2 p = vec2(uv.x * freqU, uv.y * freqV);
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);

    float ix0 = mod(i.x, freqU);
    float ix1 = mod(i.x + 1.0, freqU);

    float a = hash21(vec2(ix0, i.y));
    float b = hash21(vec2(ix1, i.y));
    float c = hash21(vec2(ix0, i.y + 1.0));
    float d = hash21(vec2(ix1, i.y + 1.0));

    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  void main() {
    // Shoreline clip: lanterns cleanly rise from behind shoreline (sy = 0.750)
    // and never paint directly onto the bay water (water reflects them automatically).
    float waterMask = 1.0 - smoothstep(0.744, 0.752, vScreenY);
    if (waterMask <= 0.002 || vGlow <= 0.002) discard;

    // Living candle flame flicker
    float flick = 0.88
      + 0.12 * sin(uTime * (6.5 + fract(vSeed * 7.3) * 5.0) + vSeed * 41.0)
      + 0.05 * sin(uTime * 15.7 + vSeed * 19.0);

    // Subtle candle flame breathing shifts the vertical SSS gradient slightly
    float flameBreath = 0.025 * sin(uTime * 8.3 + vSeed * 27.0);
    float h = clamp(vUv.y + flameBreath * (1.0 - vUv.y), 0.0, 1.0);

    // Internal inverse-square flame illumination (4-stop HDR physical SSS gradient)
    // Rich warm vermilion-amber body with a crisp tiny hot golden-white candle glow at the bottom opening (< 0.18)
    vec3 colCore  = vec3(2.95, 2.05, 0.85);   // Crisp hot golden-white flame glow (vUv.y < 0.18)
    vec3 colMid   = vec3(1.55, 0.42, 0.06);   // Deep warm amber-vermilion mid body
    vec3 colUpper = vec3(0.55, 0.12, 0.025);  // Rich vermilion-crimson upper shell
    vec3 colCrown = vec3(0.22, 0.045, 0.015); // Deep warm umber-red crown

    vec3 sssColor = mix(colCore, colMid, smoothstep(0.04, 0.20, h));
    sssColor = mix(sssColor, colUpper, smoothstep(0.24, 0.64, h));
    sssColor = mix(sssColor, colCrown, smoothstep(0.70, 0.96, h));

    // Gentle inverse-square flame falloff modulation + per-lantern handmade paper tint warmth
    float invSq = 1.0 / (1.0 + 0.45 * h * h);
    float tintShift = fract(vSeed * 13.7);
    vec3 warmthTint = mix(vec3(1.04, 0.96, 0.90), vec3(0.96, 1.02, 1.06), tintShift);
    sssColor *= mix(0.90, 1.08, invSq) * warmthTint;

    // 8 vertical bamboo / wire rib shadows
    float rib = smoothstep(0.86, 0.98, abs(cos(vUv.x * 3.14159265 * 8.0)));
    float ribShade = 1.0 - 0.22 * rib;

    // Subtle horizontal fold creases like real folded rice-paper Kongming lanterns
    float creaseA = exp(-pow((vUv.y - 0.35) / 0.011, 2.0));
    float creaseB = exp(-pow((vUv.y - 0.70) / 0.011, 2.0));
    float creaseShade = 1.0 - 0.065 * (creaseA + creaseB);

    // Fine procedural mulberry / xuan paper fiber grain (+/- 8% variation)
    vec2 grainUv = vUv + vec2(fract(vSeed * 3.17), fract(vSeed * 5.93) * 0.25);
    float fiberCoarse = seamlessNoise(grainUv, 28.0, 22.0);
    float fiberFine = seamlessNoise(grainUv * 1.0 + vec2(0.13, 0.37), 72.0, 56.0);
    float fiberStreak = seamlessNoise(grainUv + vec2(0.51, 0.17), 96.0, 18.0);
    float paperGrain = 0.92 + 0.16 * (fiberCoarse * 0.45 + fiberFine * 0.35 + fiberStreak * 0.20);

    // Bottom bamboo hoop rim & glowing open-bottom interior cavity
    float rimMask = smoothstep(0.04, 0.0, vUv.y);
    float rimShade = 1.0 - 0.35 * rimMask;

    // Fresnel grazing rim: thick backlit paper darkens smoothly toward silhouette edges
    float ndv = abs(dot(normalize(vNormal), normalize(vViewDir)));
    float fresnel = 0.58 + 0.42 * pow(clamp(ndv, 0.0001, 1.0), 0.65);

    vec3 finalHdr = sssColor * flick * ribShade * creaseShade * paperGrain * rimShade * fresnel;

    // Open-bottom interior cavity: when viewing inside the hollow lantern from below,
    // the inner lower wall receives direct unobstructed candle illumination!
    if (!gl_FrontFacing) {
      float cavityBoost = mix(1.05, 1.38, smoothstep(0.24, 0.02, vUv.y));
      // Keep thin dark bamboo hoop at the very bottom lip
      float innerRim = 1.0 - 0.42 * smoothstep(0.028, 0.0, vUv.y);
      finalHdr = sssColor * flick * mix(1.0, ribShade, 0.65) * paperGrain * innerRim * cavityBoost;
    }

    // Smooth fade without muddying hue
    float fade = clamp(vGlow, 0.0, 1.0) * waterMask;
    finalHdr *= mix(0.45, 1.0, fade);
    float alpha = clamp(0.96 * fade, 0.0, 1.0);

    gl_FragColor = vec4(finalHdr, alpha);
  }
`;

export class SkyLanternsField {
  constructor({ aspect = 16 / 9, count = 68 } = {}) {
    this.aspect = Math.max(0.2, Number.isFinite(aspect) ? aspect : 16 / 9);
    this.ambientCount = Math.max(1, Math.floor(count));
    this.maxWishCount = MAX_WISH_LANTERNS;
    this.maxInstances = this.ambientCount + this.maxWishCount;

    this.enabled = true;
    this.elapsedTime = 0;
    this.activeCount = 0;

    // 3D Camera matching specification: PerspectiveCamera(44, aspect, 0.5, 120) at (0,0,12) -> (0,1.2,0)
    this.camera = new THREE.PerspectiveCamera(44, this.aspect, 0.5, 120);
    this.camera.position.set(0, 0, 12);
    this.camera.lookAt(0, 1.2, 0);
    this.camera.updateMatrixWorld(true);

    // Neutral reference camera so world-space lantern placement stays fixed for true 3D parallax
    this._refCamera = new THREE.PerspectiveCamera(44, this.aspect, 0.5, 120);
    this._refCamera.position.set(0, 0, 12);
    this._refCamera.lookAt(0, 1.2, 0);
    this._refCamera.updateMatrixWorld(true);

    this.scene = new THREE.Scene();

    this.geometry = createKongmingLanternGeometry();
    this.material = new THREE.ShaderMaterial({
      vertexShader: LANTERN_VERT,
      fragmentShader: LANTERN_FRAG,
      uniforms: {
        uTime: { value: 0 },
      },
      // skyTarget has depthBuffer: false, so we sort back-to-front on CPU and disable depthTest/depthWrite
      depthTest: false,
      depthWrite: false,
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      toneMapped: false,
    });

    this.instancedMesh = new THREE.InstancedMesh(this.geometry, this.material, this.maxInstances);
    this.instancedMesh.frustumCulled = false;
    this.instancedMesh.count = 0;

    this.seedAttr = new THREE.InstancedBufferAttribute(new Float32Array(this.maxInstances), 1);
    this.glowAttr = new THREE.InstancedBufferAttribute(new Float32Array(this.maxInstances), 1);
    this.seedAttr.setUsage(THREE.DynamicDrawUsage);
    this.glowAttr.setUsage(THREE.DynamicDrawUsage);

    this.geometry.setAttribute('aSeed', this.seedAttr);
    this.geometry.setAttribute('aGlow', this.glowAttr);

    this.scene.add(this.instancedMesh);

    // Scratch objects for zero-GC updates
    this._ndcVec = new THREE.Vector3();
    this._dirVec = new THREE.Vector3();
    this._worldPos = new THREE.Vector3();
    this._euler = new THREE.Euler(0, 0, 0, 'YXZ');
    this._quat = new THREE.Quaternion();
    this._scaleVec = new THREE.Vector3();
    this._mat4 = new THREE.Matrix4();

    // Render queue for back-to-front sorting
    this._renderList = Array.from({ length: this.maxInstances }, () => ({
      x: 0,
      y: 0,
      z: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      scale: 1,
      seed: 0,
      glow: 0,
    }));

    this._ambientLanterns = [];
    this._wishLanterns = Array.from({ length: this.maxWishCount }, (_, i) => ({
      active: false,
      age: 0,
      launchOrder: 0,
      sxStart: 0.5,
      syStart: 0.75,
      z: -5.2,
      scale: 1.0,
      sySpeed: 0.052,
      driftX: 0,
      swayAmp: 0.012,
      swayFreq: 0.55,
      spinPhase: 0,
      spinSpeed: 0.12,
      seed: 0.37 + i * 0.173,
    }));
    this._wishCursor = 0;
    this._wishLaunchCounter = 0;
    this._rng = createRng(20270217);

    this._initAmbientLanterns();
    this.update(0, 0);
  }

  _initAmbientLanterns() {
    this._ambientLanterns.length = 0;
    const rng = createRng(20278888);

    // 34 / 24 / 10 split when count = 68, scaled proportionally otherwise
    const farCount = Math.round(this.ambientCount * (34 / 68));
    const midCount = Math.round(this.ambientCount * (24 / 68));
    const heroCount = Math.max(0, this.ambientCount - farCount - midCount);

    // 1. Far star-river layer (z in [-26 .. -14]) — delicate distant sky embers
    for (let i = 0; i < farCount; i++) {
      const u = (i + rng()) / Math.max(1, farCount);
      let sxBase = clamp(0.03 + 0.94 * fract(u * 1.6180339 + rng() * 0.25), 0.02, 0.98);
      // Keep center text window (|sx - 0.5| < 0.22) very sparse — only occasional tiny lanterns
      if (Math.abs(sxBase - 0.5) < 0.22 && rng() < 0.72) {
        sxBase = sxBase < 0.5 ? 0.04 + rng() * 0.22 : 0.74 + rng() * 0.22;
      }
      const inCenter = Math.abs(sxBase - 0.5) < 0.22;
      const z = -26 + rng() * 12; // [-26 .. -14]
      this._ambientLanterns.push({
        layer: 'far',
        sxBase,
        syStart: 0.742,
        syEnd: -0.05,
        z,
        scale: inCenter ? 0.16 + rng() * 0.08 : 0.18 + rng() * 0.12,
        phase0: rng(),
        cycleRate: 0.0085 + rng() * 0.0065,
        driftX: (rng() - 0.5) * 0.04,
        swayAmp: 0.004 + rng() * 0.006,
        swayFreq: 0.32 + rng() * 0.35,
        spinPhase: rng() * Math.PI * 2,
        spinSpeed: (rng() - 0.5) * 0.22,
        tiltAmp: 0.035 + rng() * 0.035,
        seed: rng() * 100,
        baseGlow: inCenter ? 0.55 + rng() * 0.18 : 0.72 + rng() * 0.24,
      });
    }

    // 2. Midground layer (z in [-14 .. -8.5]) — kept outside dead center text window
    for (let i = 0; i < midCount; i++) {
      const isLeft = i % 2 === 0;
      const sxBase = isLeft
        ? 0.03 + rng() * 0.23
        : 0.74 + rng() * 0.23;
      const z = -14 + rng() * 5.5; // [-14 .. -8.5]
      this._ambientLanterns.push({
        layer: 'mid',
        sxBase: clamp(sxBase, 0.03, 0.97),
        syStart: 0.745,
        syEnd: -0.08,
        z,
        scale: 0.27 + rng() * 0.12,
        phase0: rng(),
        cycleRate: 0.013 + rng() * 0.008,
        driftX: (isLeft ? 1 : -1) * (0.006 + rng() * 0.018),
        swayAmp: 0.006 + rng() * 0.008,
        swayFreq: 0.4 + rng() * 0.4,
        spinPhase: rng() * Math.PI * 2,
        spinSpeed: (rng() - 0.5) * 0.26,
        tiltAmp: 0.04 + rng() * 0.035,
        seed: 100 + rng() * 100,
        baseGlow: 0.86 + rng() * 0.14,
      });
    }

    // 3. Hero foreground flanks (z in [-8.5 .. -5.5]) — architectural proportion along left & right flanks
    for (let i = 0; i < heroCount; i++) {
      const isLeft = i % 2 === 0;
      const laneT = (Math.floor(i / 2) + rng() * 0.75) / Math.max(1, Math.ceil(heroCount / 2));
      const sxBase = isLeft
        ? 0.035 + laneT * 0.185
        : 0.965 - laneT * 0.185;
      const z = -8.5 + rng() * 3.0; // [-8.5 .. -5.5]
      this._ambientLanterns.push({
        layer: 'hero',
        sxBase: clamp(sxBase, 0.025, 0.975),
        syStart: 0.745,
        syEnd: -0.09,
        z,
        scale: 0.38 + rng() * 0.2, // [0.38 .. 0.58]
        phase0: rng(),
        cycleRate: 0.015 + rng() * 0.009,
        driftX: (isLeft ? -1 : 1) * (0.004 + rng() * 0.012),
        swayAmp: 0.008 + rng() * 0.009,
        swayFreq: 0.45 + rng() * 0.35,
        spinPhase: rng() * Math.PI * 2,
        spinSpeed: (rng() - 0.5) * 0.2,
        tiltAmp: 0.04 + rng() * 0.035,
        seed: 200 + rng() * 100,
        baseGlow: 0.94 + rng() * 0.06,
      });
    }
  }

  _screenToWorldAtZ(sx, sy, targetZ, outVec) {
    const ndcX = sx * 2 - 1;
    const ndcY = 1 - sy * 2;
    this._ndcVec.set(ndcX, ndcY, 0.5).unproject(this._refCamera);
    this._dirVec.copy(this._ndcVec).sub(this._refCamera.position).normalize();
    const t = (targetZ - this._refCamera.position.z) / this._dirVec.z;
    outVec.copy(this._refCamera.position).addScaledVector(this._dirVec, t);
    return outVec;
  }

  setDroneCamera(cam) {
    if (!cam) {
      this.camera.position.set(0, 0, 12);
      this.camera.lookAt(0, 1.2, 0);
      this.camera.updateMatrixWorld(true);
      return;
    }
    const offX = cam.camOffsetX ?? 0;
    const offY = cam.camOffsetY ?? 0;
    const offZ = cam.camOffsetZ ?? 0;
    const yaw = cam.yaw ?? 0;
    const pitch = cam.pitch ?? 0;
    const roll = cam.roll ?? 0;

    this.camera.position.set(offX, offY, 12 + offZ);
    this.camera.lookAt(offX * 0.35 + yaw * 8.0, 1.2 + offY * 0.4 + pitch * 6.0, 0);
    this.camera.rotation.z += roll * 0.65;
    this.camera.updateMatrixWorld(true);
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
  }

  isEnabled() {
    return this.enabled;
  }

  setAspect(aspect) {
    const next = Math.max(0.2, Number.isFinite(aspect) ? aspect : 16 / 9);
    if (Math.abs(next - this.aspect) < 1e-5) return;
    this.aspect = next;
    this.camera.aspect = next;
    this.camera.updateProjectionMatrix();
    this._refCamera.aspect = next;
    this._refCamera.updateProjectionMatrix();
  }

  resize(width, height) {
    if (width > 0 && height > 0) {
      this.setAspect(width / height);
    }
  }

  reset() {
    this.elapsedTime = 0;
    for (let i = 0; i < this._wishLanterns.length; i++) {
      this._wishLanterns[i].active = false;
      this._wishLanterns[i].age = 0;
    }
    this._wishCursor = 0;
    this._wishLaunchCounter = 0;
    this.update(0, 0);
  }

  launchWishLantern(sx = 0.5) {
    const safeSx = clamp(Number.isFinite(sx) ? sx : 0.5, 0.04, 0.96);

    // Prefer an inactive slot; otherwise recycle the oldest active wish lantern
    let slot = null;
    for (let i = 0; i < this._wishLanterns.length; i++) {
      const idx = (this._wishCursor + i) % this._wishLanterns.length;
      if (!this._wishLanterns[idx].active) {
        slot = this._wishLanterns[idx];
        this._wishCursor = (idx + 1) % this._wishLanterns.length;
        break;
      }
    }
    if (!slot) {
      let oldest = this._wishLanterns[0];
      for (let i = 1; i < this._wishLanterns.length; i++) {
        if (this._wishLanterns[i].launchOrder < oldest.launchOrder) {
          oldest = this._wishLanterns[i];
        }
      }
      slot = oldest;
    }

    const r = this._rng;
    this._wishLaunchCounter += 1;
    slot.active = true;
    slot.age = 0;
    slot.launchOrder = this._wishLaunchCounter;
    slot.sxStart = safeSx;
    slot.syStart = 0.742 + (r() - 0.5) * 0.004;
    slot.z = -5.8 - r() * 2.4; // [-8.2 .. -5.8]
    slot.scale = 0.4 + r() * 0.16;
    slot.sySpeed = 0.044 + r() * 0.014;
    slot.driftX = (r() - 0.5) * 0.018 + (0.5 - safeSx) * 0.01;
    slot.swayAmp = 0.01 + r() * 0.008;
    slot.swayFreq = 0.5 + r() * 0.35;
    slot.spinPhase = r() * Math.PI * 2;
    slot.spinSpeed = (r() < 0.5 ? -1 : 1) * (0.1 + r() * 0.14);
    slot.seed = 300 + r() * 200;
  }

  update(time, dt = 0) {
    const safeTime = Number.isFinite(time) ? time : this.elapsedTime;
    const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    this.elapsedTime = safeTime;
    this.material.uniforms.uTime.value = safeTime;

    let count = 0;

    // 1. Evaluate deterministic ambient lanterns across 3 depth layers
    for (let i = 0; i < this._ambientLanterns.length; i++) {
      const l = this._ambientLanterns[i];
      const progress = fract(l.phase0 + safeTime * l.cycleRate);
      const sy = l.syStart + (l.syEnd - l.syStart) * progress;

      const swayPhase = safeTime * l.swayFreq + l.seed * 1.37;
      const sx = l.sxBase + l.driftX * progress + Math.sin(swayPhase) * l.swayAmp;

      // Fade in cleanly above the waterline (0.745 -> 0.69) so no half-cut lantern sticks to the lake edge
      const fadeIn = smoothstep(0.745, 0.69, sy);
      const fadeOut = smoothstep(-0.075, 0.085, sy);
      // Keep the upper center text/hero willow window (|sx - 0.5| < 0.22 && sy < 0.48) subtle even for far lanterns
      const inCenterWindow = Math.abs(sx - 0.5) < 0.22 && sy < 0.48;
      const centerSoften = inCenterWindow ? 0.55 : 1.0;
      const glow = l.baseGlow * fadeIn * fadeOut * centerSoften;

      if (glow <= 0.002) continue;

      this._screenToWorldAtZ(sx, sy, l.z, this._worldPos);

      const item = this._renderList[count++];
      item.x = this._worldPos.x;
      item.y = this._worldPos.y;
      item.z = l.z;
      item.rx = Math.sin(swayPhase * 0.7 + 1.1) * l.tiltAmp * 0.6;
      item.ry = l.spinPhase + safeTime * l.spinSpeed;
      item.rz = -Math.cos(swayPhase) * l.tiltAmp;
      item.scale = l.scale;
      item.seed = l.seed;
      item.glow = glow;
    }

    // 2. Advance and evaluate interactive wish lanterns
    for (let i = 0; i < this._wishLanterns.length; i++) {
      const w = this._wishLanterns[i];
      if (!w.active) continue;

      w.age += safeDt;
      const sy = w.syStart - w.sySpeed * w.age;
      if (sy < -0.11) {
        w.active = false;
        continue;
      }

      const swayPhase = w.age * w.swayFreq * Math.PI * 0.45 + w.seed;
      const sx = w.sxStart + w.driftX * w.age + Math.sin(swayPhase) * w.swayAmp;

      const fadeIn = smoothstep(0, 0.55, w.age) * smoothstep(0.745, 0.69, sy);
      const fadeOut = smoothstep(-0.1, 0.07, sy);
      const glow = clamp(fadeIn * fadeOut, 0, 1);

      if (glow <= 0.002) continue;

      this._screenToWorldAtZ(sx, sy, w.z, this._worldPos);

      const item = this._renderList[count++];
      item.x = this._worldPos.x;
      item.y = this._worldPos.y;
      item.z = w.z;
      item.rx = Math.sin(swayPhase * 0.8 + 0.7) * 0.045;
      item.ry = w.spinPhase + w.age * w.spinSpeed;
      item.rz = -Math.cos(swayPhase) * 0.065;
      item.scale = w.scale;
      item.seed = w.seed;
      item.glow = glow;
    }

    // In-place insertion sort back-to-front (ascending z, farthest first) — zero-GC for ~130 items
    // Required because skyTarget has depthBuffer: false
    for (let i = 1; i < count; i++) {
      const key = this._renderList[i];
      const kz = key.z;
      let j = i - 1;
      while (j >= 0 && this._renderList[j].z > kz) {
        this._renderList[j + 1] = this._renderList[j];
        j--;
      }
      this._renderList[j + 1] = key;
    }

    // Pack GPU instance matrices and per-instance shader attributes
    const seeds = this.seedAttr.array;
    const glows = this.glowAttr.array;

    for (let i = 0; i < count; i++) {
      const item = this._renderList[i];
      this._euler.set(item.rx, item.ry, item.rz, 'YXZ');
      this._quat.setFromEuler(this._euler);
      this._scaleVec.set(item.scale, item.scale, item.scale);
      this._worldPos.set(item.x, item.y, item.z);
      this._mat4.compose(this._worldPos, this._quat, this._scaleVec);

      this.instancedMesh.setMatrixAt(i, this._mat4);
      seeds[i] = item.seed;
      glows[i] = item.glow;
    }

    this.activeCount = count;
    this.instancedMesh.count = count;
    this.instancedMesh.instanceMatrix.needsUpdate = true;
    this.seedAttr.needsUpdate = true;
    this.glowAttr.needsUpdate = true;
  }

  renderToTarget(renderer, skyTarget) {
    if (!this.enabled || !renderer || !skyTarget || this.activeCount <= 0) return;

    const prevTarget = renderer.getRenderTarget();
    const prevAutoClear = renderer.autoClear;

    renderer.setRenderTarget(skyTarget);
    renderer.autoClear = false;
    renderer.render(this.scene, this.camera);

    renderer.autoClear = prevAutoClear;
    renderer.setRenderTarget(prevTarget);
  }

  dispose() {
    this.scene.remove(this.instancedMesh);
    if (typeof this.instancedMesh.dispose === 'function') {
      this.instancedMesh.dispose();
    }
    this.geometry.dispose();
    this.material.dispose();
    this._ambientLanterns.length = 0;
    this._wishLanterns.length = 0;
    this._renderList.length = 0;
  }
}
