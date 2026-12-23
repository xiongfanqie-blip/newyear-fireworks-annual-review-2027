import * as THREE from 'three';

const MAX_LIGHTS = 16;

const FULLSCREEN_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Renders night sky, stars, dynamic backlit volumetric clouds, twin-massif mountain silhouette,
// harbor city skyline, and golden waterfront streetlamp necklace into HDR skyTarget.
// Coordinate convention:
//   sx in [0..1] left-to-right
//   sy = 1.0 - vUv.y in [0..1] TOP-TO-BOTTOM (sy = 0.0 zenith, sy = 0.750 shoreline, sy = 1.0 bottom)
const BACKDROP_FRAG = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform float uTime;
  uniform float uAspect;
  uniform vec2 uResolution;
  uniform int uLightCount;
  uniform vec4 uLightPosRadius[${MAX_LIGHTS}];
  uniform vec3 uLightColor[${MAX_LIGHTS}];
  uniform sampler2D uBgTex;
  uniform int uBgMode;
  uniform float uBgDim;
  uniform float uBgAspect;
  uniform float uBgShoreY;
  uniform float uBgDecodeGamma;

  vec2 coverUv(vec2 uv, float targetAspect, float mediaAspect) {
    vec2 scale = vec2(1.0);
    if (mediaAspect > targetAspect) {
      scale.x = targetAspect / max(mediaAspect, 0.01);
    } else {
      scale.y = mediaAspect / max(targetAspect, 0.01);
    }
    return clamp((uv - 0.5) * scale + 0.5, vec2(0.001), vec2(0.999));
  }

  float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
  }

  float hash21(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  vec2 hash22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * noise2(p);
      p = rot * p * 2.04 + vec2(17.1, 31.7);
      a *= 0.5;
    }
    return v;
  }

  float fbm2(vec2 p) {
    float v = 0.55 * noise2(p);
    v += 0.30 * noise2(p * 2.13 + vec2(9.2, 5.7));
    v += 0.15 * noise2(p * 4.31 + vec2(21.4, 13.1));
    return v;
  }

  // Exact piecewise twin-massif contour matching reference silhouettes
  float baseMountainProfile(float sx) {
    const int N = 13;
    float xs[13];
    float ys[13];
    xs[0]  = 0.00; ys[0]  = 0.683;
    xs[1]  = 0.10; ys[1]  = 0.668;
    xs[2]  = 0.20; ys[2]  = 0.621;
    xs[3]  = 0.25; ys[3]  = 0.593;
    xs[4]  = 0.35; ys[4]  = 0.692;
    xs[5]  = 0.40; ys[5]  = 0.718;
    xs[6]  = 0.50; ys[6]  = 0.701;
    xs[7]  = 0.65; ys[7]  = 0.689;
    xs[8]  = 0.75; ys[8]  = 0.631;
    xs[9]  = 0.80; ys[9]  = 0.617;
    xs[10] = 0.85; ys[10] = 0.717;
    xs[11] = 0.95; ys[11] = 0.636;
    xs[12] = 1.00; ys[12] = 0.670;

    float x = clamp(sx, 0.0, 1.0);
    for (int i = 0; i < N - 1; i++) {
      if (x <= xs[i + 1]) {
        float t = clamp((x - xs[i]) / max(xs[i + 1] - xs[i], 1e-5), 0.0, 1.0);
        t = t * t * (3.0 - 2.0 * t);
        return mix(ys[i], ys[i + 1], t);
      }
    }
    return ys[N - 1];
  }

  float ridgedNoise(vec2 p) {
    return 1.0 - abs(noise2(p) * 2.0 - 1.0);
  }

  float ridgedFbm(vec2 p) {
    float sum = 0.0;
    float amp = 0.54;
    float freq = 1.0;
    for (int i = 0; i < 4; i++) {
      float r = ridgedNoise(p * freq);
      sum += r * r * amp;
      freq *= 2.18;
      amp *= 0.48;
    }
    return sum;
  }

  float mountainRidgeSy(float sx) {
    float base = baseMountainProfile(sx);
    // Craggy ridged multifractal rocky detail, stronger on the twin massifs (sx ~ 0.25, 0.80, 0.95)
    float massifWeight = smoothstep(0.08, 0.01, abs(sx - 0.24)) * 0.55 + 0.45;
    massifWeight = max(massifWeight, smoothstep(0.10, 0.01, abs(sx - 0.78)) * 0.55 + 0.45);
    massifWeight = max(massifWeight, smoothstep(0.07, 0.01, abs(sx - 0.95)) * 0.55 + 0.45);
    float crag = (ridgedFbm(vec2(sx * 11.5 + 2.3, 1.7)) - 0.46) * -0.042
               + (ridgedNoise(vec2(sx * 46.0 + 7.9, 4.2)) - 0.50) * -0.011;
    // Keep central saddle gently lower and calmer
    float valleyCalm = 1.0 - 0.55 * exp(-pow((sx - 0.48) / 0.16, 2.0));
    return min(0.742, base + crag * valleyCalm * massifWeight);
  }

  float farMountainRidgeSy(float sx) {
    float base = baseMountainProfile(sx - 0.025);
    float crag = (ridgedFbm(vec2(sx * 9.5 + 11.7, 8.3)) - 0.46) * -0.036;
    return min(0.740, base - 0.008 + crag);
  }

  float starLayer(vec2 p, float scale, float density, float time) {
    vec2 gv = p * scale;
    vec2 id = floor(gv);
    vec2 f = fract(gv);
    float rnd = hash21(id);
    if (rnd > density) return 0.0;

    vec2 jitter = hash22(id + 13.7);
    vec2 starPos = 0.16 + 0.68 * jitter;
    float d = length(f - starPos);

    float size = mix(0.016, 0.038, hash21(id + 5.1));
    float core = smoothstep(size, size * 0.15, d);
    float twinkle = 0.58 + 0.42 * sin(time * (1.2 + rnd * 2.6) + rnd * 62.8);
    float mag = pow(hash21(id + 29.3), 2.2);
    return core * twinkle * (0.25 + 0.95 * mag);
  }

  void main() {
    float sx = vUv.x;
    float sy = 1.0 - vUv.y;

    // Below shoreline belongs to water in renderComposite unless fullscreen custom background is active
    if (uBgMode != 2 && sy > 0.750) {
      gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }

    // 1. Night Sky Gradient (linear HDR calibrated for ACES + sRGB)
    vec3 skyZenith = vec3(0.0003, 0.0005, 0.0020); // #03040a
    vec3 skyMid    = vec3(0.0014, 0.0020, 0.0085); // #070914
    vec3 skyHorizon = vec3(0.0055, 0.0052, 0.0200); // #0e0f20 twilight indigo

    float midFactor = smoothstep(0.02, 0.55, sy);
    float horFactor = smoothstep(0.42, 0.745, sy);
    float valleyGlow = exp(-pow((sx - 0.47) / 0.28, 2.0));

    vec3 skyCol = mix(skyZenith, skyMid, midFactor);
    skyCol = mix(skyCol, skyHorizon, horFactor * (0.45 + 0.55 * valleyGlow));
    // Subtle warm-magenta dusk hint right in the central mountain valley
    skyCol += vec3(0.006, 0.002, 0.006) * smoothstep(0.56, 0.745, sy) * exp(-pow((sx - 0.46) / 0.19, 2.0));

    // 2. Crisp Twinkling Stars (upper sky sy < 0.58)
    vec2 starCoord = vec2(sx * uAspect, sy);
    float starMask = smoothstep(0.58, 0.14, sy);
    float stars = starLayer(starCoord, 48.0, 0.11, uTime) * 1.15
                + starLayer(starCoord + vec2(4.3, 1.7), 96.0, 0.14, uTime * 0.85) * 0.65;
    vec3 starTint = mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.90, 0.74), hash21(floor(starCoord * 48.0)));

    // 3. Dynamic Backlit Volumetric Night Clouds (sy in [0.10..0.73])
    float cloudBand = smoothstep(0.08, 0.26, sy) * smoothstep(0.74, 0.56, sy);
    vec2 cloudUv = vec2(sx * uAspect * 1.65 + uTime * 0.0035, sy * 4.4 - sx * 0.22);
    float n1 = fbm(cloudUv);
    float n2 = fbm(cloudUv * 2.15 + vec2(4.7, -2.3) + n1 * 0.45);
    float nDetail = fbm2(cloudUv * 4.6 + vec2(-3.1, 6.4));

    float cloudDensity = smoothstep(0.42, 0.76, n1 * 0.65 + n2 * 0.35) * cloudBand;
    float wispEdge = smoothstep(0.36, 0.66, n2) * smoothstep(0.78, 0.45, n1);
    float darkSilhouette = smoothstep(0.48, 0.78, nDetail * 0.5 + n2 * 0.5) * cloudBand;

    // Unlit night cloud is very dark #04050c
    vec3 cloudBase = vec3(0.0008, 0.0010, 0.0038);
    vec3 cloudLit = vec3(0.0);
    vec3 skyScatter = vec3(0.0);

    for (int i = 0; i < ${MAX_LIGHTS}; i++) {
      if (i >= uLightCount) break;
      vec4 lp = uLightPosRadius[i];
      if (lp.w <= 0.001) continue;
      vec3 rawLc = uLightColor[i];
      // Boost chromatic saturation so lit clouds keep rich violet/magenta/indigo/amber hue instead of muddy gray
      float lumaLc = dot(rawLc, vec3(0.2126, 0.7152, 0.0722));
      vec3 lc = max(mix(vec3(lumaLc), rawLc, 1.65), vec3(0.0));

      vec2 diff = vec2((sx - lp.x) * uAspect, sy - lp.y);
      float dist = length(diff);
      float rad = max(lp.z, 0.08);

      // Smooth wide atmospheric falloff + tighter bright core scattering
      float atten = exp(-pow(dist / (rad * 1.05), 1.55)) * lp.w;
      float wideGlow = exp(-pow(dist / (rad * 2.05), 1.40)) * lp.w * 0.24;

      // Directional rim bias toward burst center creates dramatic backlit cloud undersides
      vec2 toLight = diff / max(dist, 0.001);
      float facing = clamp(0.65 + 0.35 * (n2 - n1) * 3.0 + 0.15 * toLight.y, 0.15, 1.35);

      float scatter = (cloudDensity * 0.85 + wispEdge * 0.75) * facing;
      cloudLit += lc * (atten * scatter * 0.036 + wideGlow * cloudDensity * 0.016);
      skyScatter += lc * wideGlow * 0.007;
    }

    // Soft-compress cloud & sky scatter with cool midnight-indigo bias (prevents muddy yellow-brown clouds behind gold bursts)
    cloudLit = (cloudLit / (1.0 + cloudLit * 3.8)) * vec3(0.68, 0.58, 0.92);
    skyScatter = (skyScatter / (1.0 + skyScatter * 4.8)) * vec3(0.56, 0.50, 0.78);

    // Blend dark silhouettes and backlit glowing cloud wisps (or custom sky/fullscreen background media)
    vec3 col;
    if (uBgMode == 1) {
      float shoreLimit = clamp(uBgShoreY, 0.55, 0.92);
      float zoomY = 0.85; // crops ~15% off the top empty sky, making architecture ~18% taller & higher
      float spanY = shoreLimit * zoomY;
      float topY = shoreLimit - spanY;
      float imgSy = topY + (sy / 0.750) * spanY;
      float imgSx = 0.5 + (sx - 0.5) * zoomY;
      vec2 rawUv = vec2(clamp(imgSx, 0.001, 0.999), clamp(1.0 - imgSy, 0.001, 0.999));
      vec2 bgUv = coverUv(rawUv, uAspect, uBgAspect);
      vec3 bgSrgb = texture2D(uBgTex, bgUv).rgb;
      // Convert non-SRGB-decoded media (e.g. VideoTexture) to linear HDR space; SRGBColorSpace images are hardware-decoded via SRGB8_ALPHA8.
      vec3 bgLin = (uBgDecodeGamma > 0.5) ? pow(max(bgSrgb, vec3(0.0)), vec3(2.2)) : bgSrgb;
      float vig = 1.0 - 0.16 * pow(length((vec2(sx, sy / 0.750) - 0.5) * vec2(1.1, 1.0)), 1.8);
      col = bgLin * (1.0 - uBgDim) * clamp(vig, 0.72, 1.0);
      // Subtle atmospheric firework burst light scatter in the upper night sky above the architecture
      float skyMask = smoothstep(0.73, 0.32, sy);
      col += skyScatter * (0.45 + 0.55 * skyMask) + cloudLit * 0.25 * skyMask;
      gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
      return;
    } else if (uBgMode == 2) {
      vec2 bgUv = coverUv(vUv, uAspect, uBgAspect);
      vec3 bgRgb = texture2D(uBgTex, bgUv).rgb;
      vec3 bgLin = (uBgDecodeGamma > 0.5) ? pow(max(bgRgb, vec3(0.0)), vec3(2.2)) : bgRgb;
      float vig = 1.0 - 0.32 * pow(length((vUv - 0.5) * vec2(1.15, 1.0)), 1.75);
      col = bgLin * (1.0 - uBgDim) * clamp(vig, 0.55, 1.0) + skyScatter * 0.65;
      gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
      return;
    } else {
      // Add stars behind clouds (attenuated by cloud opacity)
      col = skyCol + skyScatter + starTint * stars * starMask * (1.0 - clamp(cloudDensity * 1.1, 0.0, 0.88));
      vec3 cloudFinal = (cloudBase + cloudLit) * mix(1.0, 0.36, darkSilhouette * 0.72);
      float cloudAlpha = clamp(cloudDensity * 0.82 + wispEdge * 0.38, 0.0, 0.92);
      col = mix(col, col * (1.0 - cloudAlpha * 0.65) + cloudFinal, cloudBand);
    }

    // 4. Twin-Massif Mountain Silhouette (sy <= 0.750)
    float mFarSy = farMountainRidgeSy(sx);
    float mNearSy = mountainRidgeSy(sx);

    float pxStep = 1.0 / max(uResolution.y, 720.0);
    float inFarMtn = smoothstep(mFarSy - pxStep * 1.5, mFarSy + pxStep * 1.5, sy);
    float inNearMtn = smoothstep(mNearSy - pxStep * 1.2, mNearSy + pxStep * 1.2, sy);

    // Far hazy mountain layer
    if (inFarMtn > 0.001) {
      vec3 farMtnCol = vec3(0.0022, 0.0028, 0.0095);
      // Subtle atmospheric scatter from nearby firework bursts
      farMtnCol += skyScatter * 0.25;
      col = mix(col, farMtnCol, inFarMtn * 0.85);
    }

    // Foreground dark mountain massif (#05060d base) + subtle rim-scattering
    if (inNearMtn > 0.001) {
      vec3 nearMtnCol = vec3(0.0010, 0.0013, 0.0046);
      float rimDist = max(sy - mNearSy, 0.0);
      float rimFactor = exp(-rimDist / 0.014);
      nearMtnCol += skyScatter * (0.08 + 0.24 * rimFactor);
      col = mix(col, nearMtnCol, inNearMtn);
    }

    // 5. Harbor City Skyline & Crisp Shoreline Lights (rooted at sy = 0.750)
    float shoreY = 0.750;
    float distFromShore = shoreY - sy; // >= 0

    // Building cluster density envelope matching Hong Kong / bay flanks
    float leftCluster  = exp(-pow((sx - 0.335) / 0.075, 2.0));
    float rightCluster = exp(-pow((sx - 0.705) / 0.095, 2.0));
    float outerLeft    = exp(-pow((sx - 0.11) / 0.11, 2.0)) * 0.65;
    float outerRight   = exp(-pow((sx - 0.91) / 0.09, 2.0)) * 0.62;
    float flankEnv = clamp(max(max(leftCluster, rightCluster), max(outerLeft, outerRight)), 0.18, 1.0);

    // Central valley keeps buildings low and sparse
    float valleySuppress = 1.0 - 0.62 * exp(-pow((sx - 0.495) / 0.125, 2.0));
    float maxClusterH = mix(0.018, 0.066, flankEnv) * valleySuppress;

    // Two overlapping quantized building layers for rich skyline silhouette
    for (int layer = 0; layer < 2; layer++) {
      float cols = (layer == 0) ? 260.0 : 185.0;
      float seedOffset = (layer == 0) ? 1.0 : 47.3;
      float bIdx = floor(sx * cols);
      float bx = fract(sx * cols);
      float rndH = hash11(bIdx * 1.37 + seedOffset);
      float rndP = hash11(bIdx * 3.91 + seedOffset + 9.2);

      // Leave occasional narrow gaps between towers
      float bPresent = step(0.14, rndP);
      float bWidth = mix(0.68, 0.94, hash11(bIdx * 5.13 + seedOffset));
      float inCol = step(0.5 - bWidth * 0.5, bx) * step(bx, 0.5 + bWidth * 0.5) * bPresent;

      // Occasional landmark skyscraper spire in main clusters
      float spireBoost = (rndH > 0.93 && flankEnv > 0.65) ? 0.014 : 0.0;
      float bHeight = (0.008 + pow(rndH, 1.45) * maxClusterH + spireBoost) * ((layer == 0) ? 1.0 : 0.78);

      if (inCol > 0.5 && distFromShore >= 0.0 && distFromShore <= bHeight) {
        // Dark building silhouette occluding mountain foot
        vec3 bldgDark = (layer == 0) ? vec3(0.0018, 0.0022, 0.0062) : vec3(0.0011, 0.0014, 0.0042);
        col = bldgDark;

        // Tiny crisp lit window grid inside building
        float winCols = floor(mix(2.0, 5.0, hash11(bIdx * 7.7 + seedOffset)));
        float winRows = floor(bHeight * 520.0);
        float wx = fract(((bx - (0.5 - bWidth * 0.5)) / bWidth) * winCols);
        float wy = fract((distFromShore / max(bHeight, 0.001)) * max(winRows, 1.0));

        vec2 winId = vec2(bIdx * 11.0 + floor(((bx - (0.5 - bWidth * 0.5)) / bWidth) * winCols),
                          floor((distFromShore / max(bHeight, 0.001)) * max(winRows, 1.0)) + seedOffset * 10.0);
        float winRand = hash21(winId);
        float floorRand = hash11(winId.y * 2.13 + bIdx);

        // Window aperture shape
        float inWin = step(0.24, wx) * step(wx, 0.76) * step(0.26, wy) * step(wy, 0.74);
        // Realistic sparse office/residential window lighting
        float litThresh = mix(0.74, 0.52, flankEnv);
        float isLit = step(litThresh, winRand * 0.75 + floorRand * 0.25);

        if (inWin > 0.5 && isLit > 0.5 && distFromShore < bHeight - 0.0018) {
          float huePick = hash21(winId + 71.3);
          vec3 winCol;
          if (huePick < 0.45) {
            winCol = vec3(1.0, 0.76, 0.40);      // #ffd180 warm gold
          } else if (huePick < 0.78) {
            winCol = vec3(1.0, 0.54, 0.16);      // #ff9d3b amber
          } else if (huePick < 0.94) {
            winCol = vec3(1.0, 0.94, 0.82);      // #fff3db warm white
          } else {
            winCol = vec3(0.62, 0.82, 1.0);      // cool accent office light
          }
          float hdrLum = mix(1.35, 2.20, hash21(winId + 19.4)) * ((layer == 0) ? 0.82 : 1.0);
          col = winCol * hdrLum;
        }
      }
    }

    // Discrete twinkling golden harbor waterfront lights along sy in [0.745..0.750] (no solid laser bar)
    if (sy >= 0.7445 && sy <= 0.750) {
      float lampFreq = 260.0;
      float lampId = floor(sx * lampFreq);
      float lx = fract(sx * lampFreq);
      float lampRnd = hash11(lampId * 4.73 + 12.1);
      float lampOn = step(0.42, lampRnd);

      // Dark harbor embankment base at water's edge
      if (sy >= 0.7475) {
        col = mix(col, vec3(0.0015, 0.0018, 0.004), 0.82);
      }

      // Crisp discrete harbor streetlamp beads with natural dark gaps
      float lampY = 0.7478 + (hash11(lampId * 13.7) - 0.5) * 0.0014;
      vec2 lampDist = vec2((lx - 0.5) * 1.45, (sy - lampY) * 440.0);
      float bead = exp(-dot(lampDist, lampDist) * 5.2) * lampOn;

      vec3 lampColor = mix(vec3(1.0, 0.56, 0.16), vec3(1.0, 0.86, 0.52), hash11(lampId * 7.31));
      float lampHdr = mix(0.55, 1.55, pow(hash11(lampId * 9.17), 1.4));
      float subtleHaze = exp(-pow((sy - 0.7482) / 0.0014, 2.0)) * 0.018 * flankEnv * lampOn;
      col += lampColor * (bead * lampHdr * 0.72 + subtleHaze);
    }

    gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  }
`;

// Bright-pass extraction with high threshold (1.12) + soft knee so dark sky & clouds never wash out
const BRIGHT_PASS_FRAG = /* glsl */ `
  precision highp float;

  varying vec2 vUv;
  uniform sampler2D uSkyTex;
  uniform float uThreshold;
  uniform float uKnee;

  void main() {
    float sy = 1.0 - vUv.y;
    if (sy > 0.754) {
      gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }

    vec3 c = texture2D(uSkyTex, vUv).rgb;
    float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
    float maxC = max(c.r, max(c.g, c.b));
    // Preserve saturated HDR sparks while keeping threshold locked around 1.12
    float lum = max(luma, maxC * 0.76);

    float soft = clamp(lum - uThreshold + uKnee, 0.0, 2.0 * uKnee);
    soft = (soft * soft) / (4.0 * uKnee + 1e-5);
    float contrib = max(soft, max(lum - uThreshold, 0.0)) / max(lum, 1e-5);

    gl_FragColor = vec4(c * contrib, 1.0);
  }
`;

// 9-tap separable Gaussian blur shader
const BLUR_FRAG = /* glsl */ `
  precision highp float;

  varying vec2 vUv;
  uniform sampler2D uTex;
  uniform vec2 uDirection; // texelSize * axis

  void main() {
    vec2 off1 = uDirection * 1.3846153846;
    vec2 off2 = uDirection * 3.2307692308;

    vec3 sum = texture2D(uTex, vUv).rgb * 0.2270270270;
    sum += texture2D(uTex, clamp(vUv + off1, 0.001, 0.999)).rgb * 0.3162162162;
    sum += texture2D(uTex, clamp(vUv - off1, 0.001, 0.999)).rgb * 0.3162162162;
    sum += texture2D(uTex, clamp(vUv + off2, 0.001, 0.999)).rgb * 0.0702702703;
    sum += texture2D(uTex, clamp(vUv - off2, 0.001, 0.999)).rgb * 0.0702702703;

    gl_FragColor = vec4(sum, 1.0);
  }
`;

// Downsample pass (4-tap box filter) for smooth pyramid transitions
const DOWNSAMPLE_FRAG = /* glsl */ `
  precision highp float;

  varying vec2 vUv;
  uniform sampler2D uTex;
  uniform vec2 uTexelSize;

  void main() {
    vec2 d = uTexelSize * 0.5;
    vec3 sum = texture2D(uTex, clamp(vUv + vec2(-d.x, -d.y), 0.001, 0.999)).rgb;
    sum += texture2D(uTex, clamp(vUv + vec2( d.x, -d.y), 0.001, 0.999)).rgb;
    sum += texture2D(uTex, clamp(vUv + vec2(-d.x,  d.y), 0.001, 0.999)).rgb;
    sum += texture2D(uTex, clamp(vUv + vec2( d.x,  d.y), 0.001, 0.999)).rgb;
    gl_FragColor = vec4(sum * 0.25, 1.0);
  }
`;

// Composite + Bay Water Reflection Shader
const COMPOSITE_FRAG = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform sampler2D uSkyTex;
  uniform sampler2D uBloom0;
  uniform sampler2D uBloom1;
  uniform sampler2D uBloom2;
  uniform sampler2D uBloom3;
  uniform float uTime;
  uniform float uAspect;
  uniform int uBgMode;
  uniform vec4 uCamTransform; // x = zoom, y = panX, z = panY, w = roll

  float hash21(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  // True 2D perspective-projected choppy ocean wave heightfield (zero 1D horizontal scanlines!)
  float oceanHeight(vec2 p, float t) {
    // Domain warp for organic short-crested harbor swells
    vec2 w1 = vec2(
      noise2(p * vec2(0.85, 1.4) + vec2(t * 0.22, -t * 0.35)),
      noise2(p * vec2(0.95, 1.6) + vec2(-t * 0.18, t * 0.28) + 17.3)
    );
    vec2 q = p + (w1 - 0.5) * 1.35;

    float h = 0.0;
    // Large patchy bay swells (short-crested in X so waves break into organic pools, never full-width bars)
    h += (noise2(q * vec2(1.35, 3.2) + vec2(t * 0.35, -t * 0.75)) - 0.5) * 0.52;
    // Medium wind chop
    h += (noise2(q * vec2(2.85, 7.6) + vec2(-t * 0.52, t * 0.95) + 9.1) - 0.5) * 0.30;
    // Fine sparkling capillary wavelets
    h += (noise2(p * vec2(6.4, 17.5) + vec2(t * 0.75, -t * 1.45) + 31.7) - 0.5) * 0.14;
    h += (noise2(p * vec2(12.8, 34.0) + vec2(-t * 0.95, t * 1.80) + 53.2) - 0.5) * 0.06;
    return h;
  }

  vec3 evalBayWaves(float sx, float waterDepth, float t) {
    // Perspective plane projection: z goes from near camera (1.2) to distant shoreline (11.5)
    float z = 1.15 / (waterDepth + 0.095);
    vec2 wp = vec2((sx - 0.5) * z * uAspect * 2.2, z * 1.65);

    float epsX = 0.055;
    float epsZ = 0.045;
    float hC = oceanHeight(wp, t);
    float hX = oceanHeight(wp + vec2(epsX, 0.0), t);
    float hZ = oceanHeight(wp + vec2(0.0, epsZ), t);

    float slopeX = clamp((hX - hC) / epsX * 0.42, -1.35, 1.35);
    float slopeY = clamp((hZ - hC) / epsZ * 0.58, -1.45, 1.45);
    float facet = clamp(0.5 + hC * 1.15, 0.0, 1.0);
    return vec3(slopeX, slopeY, facet);
  }

  vec3 sampleBloom(vec2 uv) {
    vec2 cUv = clamp(uv, vec2(0.001, 0.253), vec2(0.999, 0.999));
    vec3 b0 = texture2D(uBloom0, cUv).rgb;
    vec3 b1 = texture2D(uBloom1, cUv).rgb;
    vec3 b2 = texture2D(uBloom2, cUv).rgb;
    vec3 b3 = texture2D(uBloom3, cUv).rgb;
    return b0 * 0.42 + b1 * 0.36 + b2 * 0.22 + b3 * 0.14;
  }

  vec3 sampleSkyBloomHeavy(float sx, float sy) {
    vec2 uv = vec2(clamp(sx, 0.001, 0.999), clamp(1.0 - sy, 0.252, 0.999));
    vec3 sky = texture2D(uSkyTex, uv).rgb;
    vec3 bloom = sampleBloom(uv);
    // Bias strongly toward bloom + soft energy so choppy water never reflects sharp upside-down stickers
    return sky * 0.36 + bloom * 1.15;
  }

  // Hue-preserving pre-compression + Hybrid Linear-Shoulder Tone Mapper (learned from light.js)
  // Linear below 0.68 keeps jewel-vivid midtones; above 0.68 blends 39% hue-preserving roll-off + 61% smooth shoulder
  vec3 compressLight(vec3 c) {
    float peak = max(max(c.r, c.g), c.b);
    return c / (1.0 + 0.49 * peak);
  }

  vec3 acesFilm(vec3 col) {
    float peak = max(col.r, max(col.g, col.b));
    float outPeak = min(peak, 0.68) + 0.31 * (1.0 - exp(-max(peak - 0.68, 0.0) / 0.31));
    vec3 direct = col * outPeak / max(0.0001, peak);
    vec3 soft = min(col, vec3(0.68)) + 0.31 * (1.0 - exp(-max(col - 0.68, vec3(0.0)) / 0.31));
    return clamp(mix(direct, soft, 0.56), 0.0, 1.0);
  }

  void main() {
    vec2 centered = vUv - 0.5;
    float cR = cos(uCamTransform.w);
    float sR = sin(uCamTransform.w);
    // Aspect-correct rotation so rotating never shears circles
    vec2 aspectPt = vec2(centered.x * uAspect, centered.y);
    vec2 rotPt = vec2(aspectPt.x * cR - aspectPt.y * sR, aspectPt.x * sR + aspectPt.y * cR);
    vec2 camUv = vec2(rotPt.x / uAspect, rotPt.y) / max(uCamTransform.x, 1.0) + 0.5 + vec2(uCamTransform.y, -uCamTransform.z);
    camUv = clamp(camUv, vec2(0.001), vec2(0.999));

    float sx = camUv.x;
    float sy = 1.0 - camUv.y;

    vec3 hdrColor;

    if (uBgMode == 2 || sy <= 0.750) {
      // Sky, clouds, mountains, city lights, and HDR fireworks (or fullscreen custom background)
      // Density-Adaptive Optical Bloom (learned from light.js):
      // Isolated sparks get a luminous silky halo; dense shells suppress local bloom so gaps between filaments stay deep dark!
      vec3 center = texture2D(uSkyTex, camUv).rgb;
      vec3 nearField = texture2D(uBloom0, camUv).rgb;
      vec3 midField = texture2D(uBloom1, camUv).rgb;
      vec3 farField = texture2D(uBloom2, camUv).rgb;
      vec3 wideField = texture2D(uBloom3, camUv).rgb;
      vec3 localEnergy = max(midField, nearField * 0.75);
      float density = max(localEnergy.r, max(localEnergy.g, localEnergy.b));
      vec3 halo = nearField * 0.34 + midField * 0.28 + farField * 0.24 + wideField * 0.22;
      hdrColor = compressLight(center * 1.22 / (1.0 + 0.38 * density))
               + halo * 0.56 / (1.0 + 1.65 * density);
    } else {
      // Bay water surface (sy in (0.750..1.0]) — choppy horizontal specular sea ripples
      float waterDepth = clamp((sy - 0.750) / 0.250, 0.0, 1.0);
      vec3 wave = evalBayWaves(sx, waterDepth, uTime);
      float slopeX = wave.x;
      float slopeY = wave.y;
      float facetBreak = wave.z;

      // Base mirrored reflection Y with wide wave-slope angle dispersion (no sharp inverted stickers)
      float baseReflSy = 0.750 - (sy - 0.750) * 2.45 + slopeY * (0.045 + 0.095 * waterDepth);
      float baseReflSx = sx + slopeX * (0.014 + 0.022 * waterDepth);

      // 7 multi-jittered reflection taps spread vertically across [-0.14 .. +0.14] and horizontally ±0.035
      float dispY = 0.11 + 0.03 * waterDepth;
      float dispX = 0.022 + 0.013 * waterDepth;
      float phaseShift = (facetBreak - 0.5) * 0.045;

      vec3 skyRefl = vec3(0.0);
      skyRefl += sampleSkyBloomHeavy(baseReflSx, baseReflSy + phaseShift) * 0.22;
      skyRefl += sampleSkyBloomHeavy(baseReflSx - dispX * 0.65, baseReflSy - dispY * 0.42 + slopeY * 0.04) * 0.16;
      skyRefl += sampleSkyBloomHeavy(baseReflSx + dispX * 0.65, baseReflSy + dispY * 0.42 - slopeY * 0.04) * 0.16;
      skyRefl += sampleSkyBloomHeavy(baseReflSx - dispX * 1.00, baseReflSy - dispY * 0.92) * 0.13;
      skyRefl += sampleSkyBloomHeavy(baseReflSx + dispX * 1.00, baseReflSy + dispY * 0.92) * 0.13;
      skyRefl += sampleSkyBloomHeavy(baseReflSx + dispX * 0.40, baseReflSy - dispY * 1.25) * 0.10;
      skyRefl += sampleSkyBloomHeavy(baseReflSx - dispX * 0.40, baseReflSy + dispY * 1.25) * 0.10;

      // Organic choppy ocean specular mask (patchy wave facets + crisp dark ocean troughs, zero scanlines!)
      float crestMask = pow(smoothstep(-0.22, 0.68, slopeY * 0.85 + (facetBreak - 0.46) * 0.65), 1.45);
      float fresnel = mix(0.45, 0.96, pow(1.0 - waterDepth, 0.95));
      vec3 baseWater = vec3(0.0003, 0.0005, 0.0018);

      vec3 waterCol = baseWater + skyRefl * crestMask * fresnel * 1.35;

      // Realistic broken vertical golden city-light shimmer columns dancing down across the harbor waves (ref_01 & ref_30)
      float cityColEnv = exp(-pow(waterDepth / 0.62, 1.35));
      if (cityColEnv > 0.005) {
        float jitterSx = clamp(
          sx + slopeX * (0.005 + 0.011 * waterDepth),
          0.001,
          0.999
        );
        vec3 shoreLamp = texture2D(uSkyTex, vec2(jitterSx, 1.0 - 0.7478)).rgb;
        vec3 lowerCity = texture2D(uSkyTex, vec2(jitterSx, 1.0 - 0.7400)).rgb * 0.55
                       + texture2D(uSkyTex, vec2(jitterSx, 1.0 - 0.7250)).rgb * 0.45;
        vec3 citySource = shoreLamp * 0.58 + lowerCity * 0.42;

        float glint = smoothstep(-0.12, 0.55, slopeY * 0.92 + (facetBreak - 0.5) * 0.55);
        float cityBoost = (uBgMode == 1) ? 1.45 : 1.0;
        waterCol += citySource * cityColEnv * glint * 0.46 * cityBoost;
      }

      // Subtle dark shoreline contact transition
      float shoreSeam = exp(-pow((sy - 0.750) / 0.0022, 2.0));
      waterCol *= (1.0 - 0.35 * shoreSeam);

      hdrColor = waterCol;
    }

    // ACES Filmic Tone Mapping + sRGB Gamma Output (zero grain, zero CA)
    vec3 mapped = acesFilm(hdrColor);
    vec3 srgb = pow(max(mapped, vec3(0.0)), vec3(1.0 / 2.2));
    gl_FragColor = vec4(srgb, 1.0);
  }
`;

function createTarget(w, h) {
  return new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    depthBuffer: false,
    stencilBuffer: false,
  });
}

function makePassMaterial(fragmentShader, uniforms) {
  return new THREE.ShaderMaterial({
    vertexShader: FULLSCREEN_VERT,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
}

function extractLightColor(light, outColor) {
  const c = light?.color;
  if (c && typeof c.r === 'number' && typeof c.g === 'number' && typeof c.b === 'number') {
    outColor.setRGB(c.r, c.g, c.b);
  } else if (Array.isArray(c) && c.length >= 3) {
    outColor.setRGB(c[0], c[1], c[2]);
  } else if (typeof c === 'number' || typeof c === 'string') {
    outColor.set(c);
  } else if (typeof light?.r === 'number' && typeof light?.g === 'number' && typeof light?.b === 'number') {
    outColor.setRGB(light.r, light.g, light.b);
  } else {
    outColor.setRGB(1.0, 0.78, 0.45);
  }
}

export function createBayEnvironment(
  renderer,
  width,
  height,
  dpr = Math.min(window.devicePixelRatio || 1, 2)
) {
  let curWidth = Math.max(1, width);
  let curHeight = Math.max(1, height);
  let curDpr = Math.max(0.5, dpr);

  let pw = Math.max(1, Math.floor(curWidth * curDpr));
  let ph = Math.max(1, Math.floor(curHeight * curDpr));

  const skyTarget = createTarget(pw, ph);
  const brightTarget = createTarget(Math.floor(pw / 2), Math.floor(ph / 2));
  const bloomH0 = createTarget(Math.floor(pw / 2), Math.floor(ph / 2));
  const bloomV0 = createTarget(Math.floor(pw / 2), Math.floor(ph / 2));
  const bloomH1 = createTarget(Math.floor(pw / 4), Math.floor(ph / 4));
  const bloomV1 = createTarget(Math.floor(pw / 4), Math.floor(ph / 4));
  const bloomH2 = createTarget(Math.floor(pw / 8), Math.floor(ph / 8));
  const bloomV2 = createTarget(Math.floor(pw / 8), Math.floor(ph / 8));
  const bloomH3 = createTarget(Math.max(1, Math.floor(pw / 16)), Math.max(1, Math.floor(ph / 16)));
  const bloomV3 = createTarget(Math.max(1, Math.floor(pw / 16)), Math.max(1, Math.floor(ph / 16)));

  const quadGeo = new THREE.PlaneGeometry(2, 2);
  const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadScene = new THREE.Scene();

  const lightPosRadius = Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector4(0, 0, 0, 0));
  const lightColors = Array.from({ length: MAX_LIGHTS }, () => new THREE.Color(0, 0, 0));
  const tmpColor = new THREE.Color();

  const fallbackBgTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, THREE.RGBAFormat);
  fallbackBgTex.needsUpdate = true;

  const backdropMat = makePassMaterial(BACKDROP_FRAG, {
    uTime: { value: 0 },
    uAspect: { value: pw / ph },
    uResolution: { value: new THREE.Vector2(pw, ph) },
    uLightCount: { value: 0 },
    uLightPosRadius: { value: lightPosRadius },
    uLightColor: { value: lightColors },
    uBgTex: { value: fallbackBgTex },
    uBgMode: { value: 0 },
    uBgDim: { value: 0.45 },
    uBgAspect: { value: 16 / 9 },
    uBgShoreY: { value: 0.750 },
    uBgDecodeGamma: { value: 0.0 },
  });

  const brightPassMat = makePassMaterial(BRIGHT_PASS_FRAG, {
    uSkyTex: { value: skyTarget.texture },
    uThreshold: { value: 0.95 },
    uKnee: { value: 0.28 },
  });

  const blurMat = makePassMaterial(BLUR_FRAG, {
    uTex: { value: null },
    uDirection: { value: new THREE.Vector2(0, 0) },
  });

  const downsampleMat = makePassMaterial(DOWNSAMPLE_FRAG, {
    uTex: { value: null },
    uTexelSize: { value: new THREE.Vector2(0, 0) },
  });

  const compositeMat = makePassMaterial(COMPOSITE_FRAG, {
    uSkyTex: { value: skyTarget.texture },
    uBloom0: { value: bloomV0.texture },
    uBloom1: { value: bloomV1.texture },
    uBloom2: { value: bloomV2.texture },
    uBloom3: { value: bloomV3.texture },
    uTime: { value: 0 },
    uAspect: { value: pw / ph },
    uBgMode: { value: 0 },
    uCamTransform: { value: new THREE.Vector4(1, 0, 0, 0) },
  });

  const quadMesh = new THREE.Mesh(quadGeo, backdropMat);
  quadMesh.frustumCulled = false;
  quadScene.add(quadMesh);

  function runPass(material, target) {
    quadMesh.material = material;
    renderer.setRenderTarget(target);
    renderer.render(quadScene, quadCamera);
  }

  function renderBackdrop(time, burstLights = [], bgState = null) {
    backdropMat.uniforms.uTime.value = time;

    const modeInt = bgState && bgState.enabled ? (bgState.modeInt ?? 1) : 0;
    backdropMat.uniforms.uBgMode.value = modeInt;
    backdropMat.uniforms.uBgTex.value = modeInt > 0 && bgState.texture ? bgState.texture : fallbackBgTex;
    backdropMat.uniforms.uBgDim.value = bgState?.dim ?? 0.45;
    backdropMat.uniforms.uBgAspect.value = bgState?.mediaAspect ?? 16 / 9;
    backdropMat.uniforms.uBgShoreY.value = bgState?.shoreY ?? 0.750;
    const isNeedsGamma = bgState?.needsGammaDecode
      ?? (Boolean(bgState?.texture?.isVideoTexture) || (bgState?.texture && bgState.texture.colorSpace !== THREE.SRGBColorSpace));
    backdropMat.uniforms.uBgDecodeGamma.value = isNeedsGamma ? 1.0 : 0.0;

    const count = Math.min(Array.isArray(burstLights) ? burstLights.length : 0, MAX_LIGHTS);
    backdropMat.uniforms.uLightCount.value = count;

    for (let i = 0; i < MAX_LIGHTS; i++) {
      if (i < count) {
        const l = burstLights[i];
        const sx = l?.sx ?? l?.x ?? l?.pos?.[0] ?? 0.5;
        const sy = l?.sy ?? l?.y ?? l?.pos?.[1] ?? 0.4;
        const radius = l?.radius ?? 0.32;
        const intensity = l?.intensity ?? 1.0;
        lightPosRadius[i].set(sx, sy, radius, intensity);
        extractLightColor(l, tmpColor);
        lightColors[i].copy(tmpColor);
      } else {
        lightPosRadius[i].set(0, 0, 0, 0);
        lightColors[i].setRGB(0, 0, 0);
      }
    }

    const prevAutoClear = renderer.autoClear;
    renderer.autoClear = true;
    runPass(backdropMat, skyTarget);
    renderer.setRenderTarget(null);
    renderer.autoClear = prevAutoClear;
  }

  function renderComposite(time, bgState = null, droneCam = null) {
    const prevAutoClear = renderer.autoClear;
    renderer.autoClear = true;
    compositeMat.uniforms.uBgMode.value = bgState && bgState.enabled ? (bgState.modeInt ?? 1) : 0;
    const camZoom = Number.isFinite(droneCam?.zoom) ? droneCam.zoom : 1;
    const camPanX = Number.isFinite(droneCam?.panX) ? droneCam.panX : 0;
    const camPanY = Number.isFinite(droneCam?.panY) ? droneCam.panY : 0;
    const camRoll = Number.isFinite(droneCam?.roll) ? droneCam.roll : 0;
    compositeMat.uniforms.uCamTransform.value.set(camZoom, camPanX, camPanY, camRoll);

    // 1. High-threshold bright pass (1.12) into half-res brightTarget
    brightPassMat.uniforms.uSkyTex.value = skyTarget.texture;
    runPass(brightPassMat, brightTarget);

    // 2. Level 0 separable Gaussian (Half res)
    const tx0 = 1.0 / bloomH0.width;
    const ty0 = 1.0 / bloomH0.height;
    blurMat.uniforms.uTex.value = brightTarget.texture;
    blurMat.uniforms.uDirection.value.set(tx0, 0);
    runPass(blurMat, bloomH0);

    blurMat.uniforms.uTex.value = bloomH0.texture;
    blurMat.uniforms.uDirection.value.set(0, ty0);
    runPass(blurMat, bloomV0);

    // 3. Downsample & Level 1 separable Gaussian (Quarter res)
    downsampleMat.uniforms.uTex.value = bloomV0.texture;
    downsampleMat.uniforms.uTexelSize.value.set(tx0, ty0);
    runPass(downsampleMat, bloomV1);

    const tx1 = 1.0 / bloomH1.width;
    const ty1 = 1.0 / bloomH1.height;
    blurMat.uniforms.uTex.value = bloomV1.texture;
    blurMat.uniforms.uDirection.value.set(tx1, 0);
    runPass(blurMat, bloomH1);

    blurMat.uniforms.uTex.value = bloomH1.texture;
    blurMat.uniforms.uDirection.value.set(0, ty1);
    runPass(blurMat, bloomV1);

    // 4. Downsample & Level 2 separable Gaussian (Eighth res)
    downsampleMat.uniforms.uTex.value = bloomV1.texture;
    downsampleMat.uniforms.uTexelSize.value.set(tx1, ty1);
    runPass(downsampleMat, bloomV2);

    const tx2 = 1.0 / bloomH2.width;
    const ty2 = 1.0 / bloomH2.height;
    blurMat.uniforms.uTex.value = bloomV2.texture;
    blurMat.uniforms.uDirection.value.set(tx2 * 1.25, 0);
    runPass(blurMat, bloomH2);

    blurMat.uniforms.uTex.value = bloomH2.texture;
    blurMat.uniforms.uDirection.value.set(0, ty2 * 1.25);
    runPass(blurMat, bloomV2);

    // 5. Downsample & Level 3 ultra-wide separable Gaussian (Sixteenth res)
    downsampleMat.uniforms.uTex.value = bloomV2.texture;
    downsampleMat.uniforms.uTexelSize.value.set(tx2, ty2);
    runPass(downsampleMat, bloomV3);

    const tx3 = 1.0 / bloomH3.width;
    const ty3 = 1.0 / bloomH3.height;
    blurMat.uniforms.uTex.value = bloomV3.texture;
    blurMat.uniforms.uDirection.value.set(tx3 * 1.45, 0);
    runPass(blurMat, bloomH3);

    blurMat.uniforms.uTex.value = bloomH3.texture;
    blurMat.uniforms.uDirection.value.set(0, ty3 * 1.45);
    runPass(blurMat, bloomV3);

    // 6. Final composite + bay water reflection + ACES tone mapping to screen
    compositeMat.uniforms.uTime.value = time;
    compositeMat.uniforms.uSkyTex.value = skyTarget.texture;
    runPass(compositeMat, null);

    renderer.autoClear = prevAutoClear;
  }

  function resize(newWidth, newHeight, newDpr = Math.min(window.devicePixelRatio || 1, 2)) {
    curWidth = Math.max(1, newWidth);
    curHeight = Math.max(1, newHeight);
    curDpr = Math.max(0.5, newDpr);

    pw = Math.max(1, Math.floor(curWidth * curDpr));
    ph = Math.max(1, Math.floor(curHeight * curDpr));

    const w2 = Math.max(1, Math.floor(pw / 2));
    const h2 = Math.max(1, Math.floor(ph / 2));
    const w4 = Math.max(1, Math.floor(pw / 4));
    const h4 = Math.max(1, Math.floor(ph / 4));
    const w8 = Math.max(1, Math.floor(pw / 8));
    const h8 = Math.max(1, Math.floor(ph / 8));
    const w16 = Math.max(1, Math.floor(pw / 16));
    const h16 = Math.max(1, Math.floor(ph / 16));

    skyTarget.setSize(pw, ph);
    brightTarget.setSize(w2, h2);
    bloomH0.setSize(w2, h2);
    bloomV0.setSize(w2, h2);
    bloomH1.setSize(w4, h4);
    bloomV1.setSize(w4, h4);
    bloomH2.setSize(w8, h8);
    bloomV2.setSize(w8, h8);
    bloomH3.setSize(w16, h16);
    bloomV3.setSize(w16, h16);

    const aspect = pw / ph;
    backdropMat.uniforms.uAspect.value = aspect;
    backdropMat.uniforms.uResolution.value.set(pw, ph);
    compositeMat.uniforms.uAspect.value = aspect;
  }

  function dispose() {
    quadGeo.dispose();
    fallbackBgTex.dispose();
    backdropMat.dispose();
    brightPassMat.dispose();
    blurMat.dispose();
    downsampleMat.dispose();
    compositeMat.dispose();

    skyTarget.dispose();
    brightTarget.dispose();
    bloomH0.dispose();
    bloomV0.dispose();
    bloomH1.dispose();
    bloomV1.dispose();
    bloomH2.dispose();
    bloomV2.dispose();
    bloomH3.dispose();
    bloomV3.dispose();
  }

  return {
    skyTarget,
    renderBackdrop,
    renderComposite,
    resize,
    dispose,
  };
}
