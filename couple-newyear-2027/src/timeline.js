import {
  sampleCountdownDigit,
  sample2027Banner,
  sampleGreetingChars,
  sampleZodiacLambs,
  sampleLadderSideWish,
} from './shapes.js';
import { getTheme } from './themes.js';
import {
  CORPORATE_DURATION,
  CORPORATE_CHAPTERS,
  getDefaultCorporateConfig,
  buildCorporateCues,
} from './profiles/corporate.js';

export { CORPORATE_DURATION, CORPORATE_CHAPTERS };

export const SHOW_DURATION = 32.0;

export const CHAPTERS = [
  { id: 'countdown', label: '3·2·1 倒计时', start: 0.0, end: 4.85 },
  { id: 'greeting', label: '2027 新年快乐', start: 4.85, end: 7.75 },
  { id: 'lambs', label: '瑞羊迎春', start: 7.75, end: 9.80 },
  { id: 'bouquet', label: '繁花似锦', start: 9.80, end: 11.95 },
  { id: 'memories', label: '星河回忆', start: 11.95, end: 19.95 },
  { id: 'willow', label: '垂柳华章', start: 19.95, end: 26.55 },
  { id: 'finale', label: '盛世终章', start: 26.55, end: 32.00 },
];

export const DEFAULT_SHOW_CONFIG = {
  mode: 'couple',
  year: '2027',
  greeting: '新年快乐',
  wishLeft: '所求皆如愿',
  wishLeftSub: '所行皆坦途',
  wishRight: '岁岁常欢愉',
  wishRightSub: '致最特别的你',
  theme: 'classic',
  primaryHex: '#ff4fa3',
  secondaryHex: '#7d6bff',
  accentHex: '#ffd166',
  showSheep: true,
};

function normalizeConfigPatch(patch = {}) {
  const out = { ...patch };
  if ('wish' in out && !('wishRight' in out)) {
    out.wishRight = out.wish;
  }
  if ('recipient' in out && !('wishRightSub' in out)) {
    out.wishRightSub = out.recipient;
  }
  return out;
}

/**
 * 32.0-second frame-accurate pyrotechnic choreography with customizable text,
 * Starry AI Memory Gallery wishes, Zodiac Lamb toggle, and dynamic HDR color themes.
 */
export class ShowTimeline {
  constructor(engine, sfx = null, initialConfig = {}) {
    this.engine = engine;
    this.sfx = sfx;
    this.mode = initialConfig?.mode === 'corporate' ? 'corporate' : 'couple';
    this.logoImage = null;
    this.duration = this.mode === 'corporate' ? CORPORATE_DURATION : SHOW_DURATION;
    this.chapters = this.mode === 'corporate' ? CORPORATE_CHAPTERS : CHAPTERS;
    this.time = 0;
    this.playing = true;

    this.config = this._buildModeConfig(this.mode, initialConfig);
    this.activeTheme = this._resolveTheme(this.config);
    this.engine.setTheme(this.activeTheme);

    // Pre-cache sampled shape geometry so scrubbing and playback incur zero sampling hitch
    this._cachedShapes = {};

    this.cues = this._buildCues();
    this.nextCueIndex = 0;
  }

  _buildModeConfig(mode, patch = {}) {
    const normalized = normalizeConfigPatch(patch);
    if (mode === 'corporate') {
      return {
        ...getDefaultCorporateConfig(normalized.industry || 'tech'),
        ...normalized,
        mode: 'corporate',
      };
    }
    return {
      ...DEFAULT_SHOW_CONFIG,
      ...normalized,
      mode: 'couple',
    };
  }

  _resolveTheme(cfg) {
    if (cfg.theme === 'custom') {
      return getTheme({
        id: 'custom',
        primaryHex: cfg.primaryHex,
        secondaryHex: cfg.secondaryHex,
        accentHex: cfg.accentHex,
      });
    }
    return getTheme(cfg.theme || 'classic');
  }

  getMode() {
    return this.mode;
  }

  getDuration() {
    return this.duration;
  }

  getChapters() {
    return this.chapters;
  }

  getConfig() {
    return { ...this.config };
  }

  _rebuildAndReseek({ reseek = true, alwaysReset = false } = {}) {
    this._cachedShapes = {};
    this.cues = this._buildCues();

    if (!reseek && !alwaysReset) return;

    const prevTime = this.time;
    const wasPlaying = this.playing;
    this.reset();
    if (reseek) {
      const clamped = Math.max(0, Math.min(this.duration, prevTime));
      if (clamped > 1e-5) {
        this.seekTo(clamped);
      }
    }
    this.playing = wasPlaying;
  }

  setLogoImage(img, { reseek = true } = {}) {
    this.logoImage = img || null;
    this._rebuildAndReseek({ reseek, alwaysReset: false });
  }

  setMode(nextMode, patch = {}, { reseek = false } = {}) {
    const targetMode = nextMode === 'corporate' ? 'corporate' : 'couple';
    this.mode = targetMode;
    this.duration = targetMode === 'corporate' ? CORPORATE_DURATION : SHOW_DURATION;
    this.chapters = targetMode === 'corporate' ? CORPORATE_CHAPTERS : CHAPTERS;
    this.config = this._buildModeConfig(targetMode, patch);
    this.activeTheme = this._resolveTheme(this.config);
    this.engine.setTheme(this.activeTheme);
    this._rebuildAndReseek({ reseek, alwaysReset: true });
  }

  updateConfig(partialConfig = {}, { reseek = true } = {}) {
    const patch = normalizeConfigPatch(partialConfig);
    if ('mode' in patch) {
      const targetMode = patch.mode === 'corporate' ? 'corporate' : 'couple';
      if (targetMode !== this.mode) {
        this.mode = targetMode;
        this.duration = targetMode === 'corporate' ? CORPORATE_DURATION : SHOW_DURATION;
        this.chapters = targetMode === 'corporate' ? CORPORATE_CHAPTERS : CHAPTERS;
        this.config = this._buildModeConfig(targetMode, patch);
      } else {
        this.config = { ...this.config, ...patch, mode: this.mode };
      }
    } else {
      this.config = { ...this.config, ...patch };
    }

    this.activeTheme = this._resolveTheme(this.config);
    this.engine.setTheme(this.activeTheme);
    this._rebuildAndReseek({ reseek, alwaysReset: false });
  }

  _getShape(key, loader) {
    if (!this._cachedShapes[key]) {
      this._cachedShapes[key] = loader();
    }
    return this._cachedShapes[key];
  }

  _buildCues() {
    const cues = [];
    const add = (time, fn) => cues.push({ time, fn });
    const T = () => this.activeTheme;

    if (this.mode === 'corporate') {
      buildCorporateCues(this, add, T);
      cues.sort((a, b) => a.time - b.time);
      return cues;
    }

    // -----------------------------------------------------------------------
    // 0.00s – 1.65s: Opening quiet harbor + rising curved golden comets
    // -----------------------------------------------------------------------
    add(0.32, (eng) => {
      const th = T();
      eng.spawnComet({
        sx0: 0.50,
        sy0: 0.748,
        targetSx: 0.50,
        targetSy: 0.35,
        flightDuration: 1.28,
        color: th.accent,
        trailDensity: 1.15,
        sizeScale: 1.15,
      });
    });
    add(0.54, (eng) => {
      const th = T();
      eng.spawnComet({
        sx0: 0.44,
        sy0: 0.748,
        targetSx: 0.47,
        targetSy: 0.42,
        flightDuration: 1.05,
        color: th.warmAccent,
        trailDensity: 0.9,
      });
    });
    add(0.76, (eng) => {
      const th = T();
      eng.spawnComet({
        sx0: 0.56,
        sy0: 0.748,
        targetSx: 0.53,
        targetSy: 0.44,
        flightDuration: 0.92,
        color: th.accent,
        trailDensity: 0.9,
      });
    });

    // -----------------------------------------------------------------------
    // 1.65s – 2.70s: Countdown '3' + flank comets
    // -----------------------------------------------------------------------
    add(1.65, (eng) => {
      const th = T();
      const pts = this._getShape('d3', () => sampleCountdownDigit('3'));
      eng.spawnShapeFormation(pts, {
        appearTime: 0.08,
        holdDuration: 0.62,
        dissolveDuration: 0.42,
        burstFlash: true,
        radialCorona: true,
        coronaCount: 102,
        coronaRadius: 0.22,
        coronaColor: th.accent,
      });
      eng.spawnComet({
        sx0: 0.14,
        sy0: 0.748,
        targetSx: 0.14,
        targetSy: 0.36,
        flightDuration: 0.88,
        color: th.accent,
        trailDensity: 0.95,
      });
      eng.spawnComet({
        sx0: 0.86,
        sy0: 0.748,
        targetSx: 0.86,
        targetSy: 0.36,
        flightDuration: 0.88,
        color: th.accent,
        trailDensity: 0.95,
      });
    });

    // -----------------------------------------------------------------------
    // 2.75s – 3.75s: Countdown '2' + low shoreline accents
    // -----------------------------------------------------------------------
    add(2.75, (eng) => {
      const th = T();
      const pts = this._getShape('d2', () => sampleCountdownDigit('2'));
      eng.spawnShapeFormation(pts, {
        appearTime: 0.08,
        holdDuration: 0.62,
        dissolveDuration: 0.42,
        burstFlash: true,
        radialCorona: true,
        coronaCount: 104,
        coronaRadius: 0.22,
        coronaColor: th.accent,
      });
      eng.spawnComet({
        sx0: 0.22,
        sy0: 0.748,
        targetSx: 0.23,
        targetSy: 0.46,
        flightDuration: 0.78,
        color: th.warmAccent,
        trailDensity: 0.85,
      });
      eng.spawnComet({
        sx0: 0.78,
        sy0: 0.748,
        targetSx: 0.77,
        targetSy: 0.46,
        flightDuration: 0.78,
        color: th.warmAccent,
        trailDensity: 0.85,
      });
    });

    // -----------------------------------------------------------------------
    // 3.80s – 4.85s: Countdown '1' + symmetrical V-fan salvos (ref_04)
    // -----------------------------------------------------------------------
    add(3.80, (eng) => {
      const th = T();
      const pts = this._getShape('d1', () => sampleCountdownDigit('1'));
      eng.spawnShapeFormation(pts, {
        appearTime: 0.07,
        holdDuration: 0.68,
        dissolveDuration: 0.44,
        burstFlash: true,
        radialCorona: true,
        coronaCount: 112,
        coronaRadius: 0.23,
        coronaColor: th.accent,
      });

      // Symmetrical left & right tall sweeping V-fan Roman-candle salvos
      eng.spawnRomanFan({
        centerSx: 0.29,
        sy0: 0.748,
        minAngle: -54,
        maxAngle: -5,
        count: 11,
        speed: 1.06,
        color: th.primary,
        cometColor: th.accent,
        staggerSec: 0.010,
        duration: 1.38,
        trailLife: 0.94,
      });
      eng.spawnRomanFan({
        centerSx: 0.71,
        sy0: 0.748,
        minAngle: 5,
        maxAngle: 54,
        count: 11,
        speed: 1.06,
        color: th.primary,
        cometColor: th.accent,
        staggerSec: 0.010,
        duration: 1.38,
        trailLife: 0.94,
      });

      // Flank high comets + low bay comet accents
      eng.spawnComet({
        sx0: 0.14,
        sy0: 0.748,
        targetSx: 0.145,
        targetSy: 0.33,
        flightDuration: 0.92,
        color: th.accent,
        trailDensity: 1.0,
      });
      eng.spawnComet({
        sx0: 0.86,
        sy0: 0.748,
        targetSx: 0.855,
        targetSy: 0.33,
        flightDuration: 0.92,
        color: th.accent,
        trailDensity: 1.0,
      });
      for (const sx of [0.25, 0.45, 0.53, 0.79, 0.89]) {
        eng.spawnComet({
          sx0: sx,
          sy0: 0.748,
          targetSx: sx + (sx < 0.5 ? -0.02 : 0.02),
          targetSy: 0.58 + (sx === 0.45 ? -0.03 : 0.04),
          flightDuration: 0.68,
          color: th.warmAccent,
          trailDensity: 0.8,
          sizeScale: 0.85,
        });
      }
    });

    // -----------------------------------------------------------------------
    // 4.90s – 7.70s: Custom Year + Greeting Grand Salvo + Rainbow Bay Carpet
    // -----------------------------------------------------------------------
    // Mortar launches for the 5.00s left & right dual-layer chrysanthemums
    add(3.64, (eng) => {
      const th = T();
      eng.spawnLaunchedShell({
        originSx: 0.15,
        sx: 0.14,
        sy: 0.32,
        flightDuration: 1.24,
        apexPause: 0.12,
        cometColor: th.primary,
        type: 'chrysanthemum',
        palette: th.primary,
        coreColor: th.silverSpark,
        tipColor: th.primary,
        pistilColor: th.accent,
        radius: 0.23,
        count: 460,
        duration: 2.1,
      });
    });

    add(3.68, (eng) => {
      const th = T();
      eng.spawnLaunchedShell({
        originSx: 0.84,
        sx: 0.85,
        sy: 0.35,
        flightDuration: 1.20,
        apexPause: 0.12,
        cometColor: th.secondary,
        type: 'chrysanthemum',
        palette: th.secondary,
        coreColor: th.silverSpark,
        tipColor: th.secondary,
        pistilColor: th.coolAccent,
        radius: 0.23,
        count: 460,
        duration: 2.1,
      });
    });

    // Mortar launches for the 5.26s mid-flank supporting peonies & spheres
    add(4.14, (eng) => {
      const th = T();
      eng.spawnLaunchedShell({
        originSx: 0.74,
        sx: 0.76,
        sy: 0.47,
        flightDuration: 1.02,
        apexPause: 0.10,
        cometColor: th.bayColors[1] ?? th.warmAccent,
        type: 'peony',
        palette: th.bayColors[1] ?? th.warmAccent,
        radius: 0.12,
        count: 250,
        duration: 1.7,
      });
    });

    add(4.16, (eng) => {
      const th = T();
      eng.spawnLaunchedShell({
        originSx: 0.24,
        sx: 0.22,
        sy: 0.49,
        flightDuration: 1.00,
        apexPause: 0.10,
        cometColor: th.secondary,
        type: 'peony',
        palette: th.secondary,
        coreColor: th.silverSpark,
        tipColor: th.secondary,
        radius: 0.13,
        count: 260,
        duration: 1.7,
      });
    });

    add(4.23, (eng) => {
      const th = T();
      eng.spawnLaunchedShell({
        originSx: 0.82,
        sx: 0.84,
        sy: 0.52,
        flightDuration: 0.94,
        apexPause: 0.09,
        cometColor: th.silverSpark,
        type: 'chrysanthemum',
        palette: th.silverSpark,
        radius: 0.10,
        count: 210,
        duration: 1.6,
      });
    });

    add(4.25, (eng) => {
      const th = T();
      eng.spawnLaunchedShell({
        originSx: 0.10,
        sx: 0.08,
        sy: 0.54,
        flightDuration: 0.92,
        apexPause: 0.09,
        cometColor: th.warmAccent,
        type: 'peony',
        palette: th.warmAccent,
        radius: 0.11,
        count: 230,
        duration: 1.65,
      });
    });

    add(4.27, (eng) => {
      const th = T();
      eng.spawnLaunchedShell({
        originSx: 0.90,
        sx: 0.92,
        sy: 0.54,
        flightDuration: 0.90,
        apexPause: 0.09,
        cometColor: th.coolAccent,
        type: 'peony',
        palette: th.coolAccent,
        radius: 0.11,
        count: 240,
        duration: 1.65,
      });
    });

    add(4.92, (eng) => {
      const th = T();
      const yearText = String(this.config.year ?? '').trim();
      if (yearText) {
        const bannerPts = this._getShape('banner2027', () =>
          sample2027Banner(yearText, th.textPalette)
        );
        if (bannerPts && bannerPts.length > 0) {
          eng.spawnShapeFormation(bannerPts, {
            appearTime: 0.14,
            holdDuration: 1.68,
            dissolveDuration: 0.88,
            burstFlash: true,
            radialCorona: false,
          });
        }
      }

      // Wide sweeping center V-fan comet wings beneath greeting
      eng.spawnRomanFan({
        centerSx: 0.50,
        sy0: 0.748,
        minAngle: -76,
        maxAngle: -14,
        count: 11,
        speed: 1.04,
        color: th.accent,
        cometColor: th.silverSpark,
        staggerSec: 0.032,
        duration: 1.55,
        trailLife: 0.94,
      });
      eng.spawnRomanFan({
        centerSx: 0.50,
        sy0: 0.748,
        minAngle: 14,
        maxAngle: 76,
        count: 11,
        speed: 1.04,
        color: th.accent,
        cometColor: th.silverSpark,
        staggerSec: 0.032,
        duration: 1.55,
        trailLife: 0.94,
      });

      eng.spawnRainbowBayCarpet({ duration: 1.55, intensity: 1.12, waveCount: 3 });
    });

    add(4.98, (eng) => {
      const th = T();
      const greetText = String(this.config.greeting ?? '').trim();
      if (!greetText) return;
      const chars = this._getShape('greetings', () =>
        sampleGreetingChars(greetText, th.textPalette)
      );
      if (Array.isArray(chars) && chars.length > 0) {
        if (Array.isArray(chars[0])) {
          const count = chars.length;
          const stepSec = count <= 4 ? 0.20 : Math.min(0.20, 0.72 / Math.max(1, count - 1));
          chars.forEach((charPts, idx) => {
            if (!charPts || charPts.length === 0) return;
            const spawnChar = () => {
              eng.spawnShapeFormation(charPts, {
                appearTime: 0.10,
                holdDuration: Math.max(1.15, 1.72 - idx * stepSec * 0.7),
                dissolveDuration: 0.88,
                burstFlash: true,
                radialCorona: false,
                sharpMode: true,
              });
            };
            if (idx === 0) {
              spawnChar();
            } else {
              eng._schedule(idx * stepSec, spawnChar);
            }
          });
        } else {
          eng.spawnShapeFormation(chars, {
            appearTime: 0.12,
            holdDuration: 1.65,
            dissolveDuration: 0.88,
            burstFlash: true,
            radialCorona: false,
            sharpMode: true,
          });
        }
      }
    });

    add(5.85, (eng) => {
      eng.spawnRainbowBayCarpet({ duration: 1.3, intensity: 0.95, waveCount: 2 });
    });

    // -----------------------------------------------------------------------
    // 7.75s – 9.85s: 3 Animated Jumping Chibi Lambs (staggered like ref s_7.9 -> s_8.8!) + Rainbow Bay
    // -----------------------------------------------------------------------
    // Mortar launches for the 7.75s triple-crown fallback when sheep formation is toggled off
    add(6.35, (eng) => {
      if (this.config.showSheep !== false) return;
      const th = T();
      eng.spawnLaunchedShell({
        originSx: 0.50,
        sx: 0.49,
        sy: 0.30,
        flightDuration: 1.28,
        apexPause: 0.12,
        cometColor: th.accent,
        type: 'chrysanthemum',
        palette: th.accent,
        coreColor: th.silverSpark,
        tipColor: th.secondary,
        pistilColor: th.primary,
        dualLayer: true,
        radius: 0.22,
        count: 210,
        duration: 2.05,
      });
    });

    add(6.47, (eng) => {
      if (this.config.showSheep !== false) return;
      const th = T();
      eng.spawnLaunchedShell({
        originSx: 0.77,
        sx: 0.79,
        sy: 0.36,
        flightDuration: 1.17,
        apexPause: 0.11,
        cometColor: th.secondary,
        type: 'peony',
        palette: th.secondary,
        pistilColor: th.coolAccent,
        dualLayer: true,
        radius: 0.16,
        count: 150,
        duration: 1.85,
      });
    });

    add(6.49, (eng) => {
      if (this.config.showSheep !== false) return;
      const th = T();
      eng.spawnLaunchedShell({
        originSx: 0.23,
        sx: 0.21,
        sy: 0.37,
        flightDuration: 1.15,
        apexPause: 0.11,
        cometColor: th.primary,
        type: 'peony',
        palette: th.primary,
        pistilColor: th.accent,
        dualLayer: true,
        radius: 0.16,
        count: 150,
        duration: 1.85,
      });
    });

    // Mortar launches for the 7.92s flanking shells
    add(6.77, (eng) => {
      const th = T();
      eng.spawnLaunchedShell({
        originSx: 0.80,
        sx: 0.82,
        sy: 0.35,
        flightDuration: 1.05,
        apexPause: 0.10,
        cometColor: th.silverSpark,
        type: 'strobe',
        palette: th.silverSpark,
        radius: 0.065,
        count: 140,
        duration: 1.25,
      });
    });

    add(6.87, (eng) => {
      const th = T();
      eng.spawnLaunchedShell({
        originSx: 0.89,
        sx: 0.91,
        sy: 0.52,
        flightDuration: 0.96,
        apexPause: 0.09,
        cometColor: th.secondary,
        type: 'chrysanthemum',
        palette: th.secondary,
        radius: 0.12,
        count: 250,
        duration: 1.6,
      });
    });

    add(6.91, (eng) => {
      const th = T();
      eng.spawnLaunchedShell({
        originSx: 0.10,
        sx: 0.08,
        sy: 0.54,
        flightDuration: 0.92,
        apexPause: 0.09,
        cometColor: th.coolAccent,
        type: 'peony',
        palette: th.coolAccent,
        radius: 0.11,
        count: 240,
        duration: 1.55,
      });
    });

    add(7.75, (eng) => {
      const th = T();
      eng.spawnRainbowBayCarpet({ duration: 1.65, intensity: 1.15, waveCount: 3 });

      if (this.config.showSheep !== false) {
        const lambs = this._getShape('lambs', () => sampleZodiacLambs(th.sheepPalette));
        if (lambs.centerLamb) {
          eng.spawnShapeFormation(lambs.centerLamb, {
            appearTime: 0.08,
            holdDuration: 1.42,
            dissolveDuration: 0.85,
            burstFlash: true,
            sharpMode: true,
            bounce: { ampY: 0.044, freq: 1.65, tiltAmp: 0.14, phase: 0.0, dir: 1, burstPop: true },
          });
        }
      }
    });

    add(8.05, (eng) => {
      if (this.config.showSheep === false) return;
      const th = T();
      const lambs = this._getShape('lambs', () => sampleZodiacLambs(th.sheepPalette));
      if (lambs.leftLamb) {
        eng.spawnShapeFormation(lambs.leftLamb, {
          appearTime: 0.08,
          holdDuration: 1.25,
          dissolveDuration: 0.85,
          burstFlash: true,
          sharpMode: true,
          bounce: { ampY: 0.036, freq: 1.85, tiltAmp: 0.16, phase: 1.05, dir: 1, burstPop: true },
        });
      }
    });

    add(8.30, (eng) => {
      if (this.config.showSheep === false) return;
      const th = T();
      const lambs = this._getShape('lambs', () => sampleZodiacLambs(th.sheepPalette));
      if (lambs.rightLamb) {
        eng.spawnShapeFormation(lambs.rightLamb, {
          appearTime: 0.08,
          holdDuration: 1.15,
          dissolveDuration: 0.85,
          burstFlash: true,
          sharpMode: true,
          bounce: { ampY: 0.036, freq: 1.80, tiltAmp: 0.16, phase: 2.15, dir: -1, burstPop: true },
        });
      }
    });

    // -----------------------------------------------------------------------
    // 9.85s – 11.75s: Grand Multi-Color Aerial Bouquet + 7 Peacock Fans (ref_10)
    // -----------------------------------------------------------------------
    // Shoreline mortar launches for all 10 Act 4 bouquet shells (detonating at 9.95s)
    add(8.43, (eng) => {
      const th = T();
      // Giant top-center themed chrysanthemum with dual-layer pistil
      eng.spawnLaunchedShell({
        originSx: 0.50,
        sx: 0.49,
        sy: 0.25,
        flightDuration: 1.38,
        apexPause: 0.14,
        cometColor: th.accent,
        type: 'chrysanthemum',
        palette: th.accent,
        coreColor: th.silverSpark,
        tipColor: th.willowTip,
        pistilColor: th.primary,
        radius: 0.19,
        count: 245,
        duration: 1.85,
      });
    });

    add(8.46, (eng) => {
      const th = T();
      // Upper-right chrysanthemum
      eng.spawnLaunchedShell({
        originSx: 0.80,
        sx: 0.82,
        sy: 0.25,
        flightDuration: 1.36,
        apexPause: 0.13,
        cometColor: th.secondary,
        type: 'chrysanthemum',
        palette: th.secondary,
        pistilColor: th.warmAccent,
        radius: 0.18,
        count: 225,
        duration: 1.85,
      });
    });

    add(8.47, (eng) => {
      const th = T();
      // Upper-left chrysanthemum
      eng.spawnLaunchedShell({
        originSx: 0.18,
        sx: 0.16,
        sy: 0.26,
        flightDuration: 1.35,
        apexPause: 0.13,
        cometColor: th.primary,
        type: 'chrysanthemum',
        palette: th.primary,
        pistilColor: th.accent,
        radius: 0.18,
        count: 225,
        duration: 1.85,
      });
    });

    add(8.59, (eng) => {
      const th = T();
      // Mid-right chrysanthemum
      eng.spawnLaunchedShell({
        originSx: 0.65,
        sx: 0.66,
        sy: 0.33,
        flightDuration: 1.24,
        apexPause: 0.12,
        cometColor: th.warmAccent,
        type: 'chrysanthemum',
        palette: th.warmAccent,
        radius: 0.13,
        count: 260,
        duration: 1.7,
      });
    });

    add(8.68, (eng) => {
      const th = T();
      // Mid-left chrysanthemum
      eng.spawnLaunchedShell({
        originSx: 0.34,
        sx: 0.35,
        sy: 0.38,
        flightDuration: 1.16,
        apexPause: 0.11,
        cometColor: th.secondary,
        type: 'chrysanthemum',
        palette: th.secondary,
        radius: 0.12,
        count: 240,
        duration: 1.65,
      });
    });

    add(8.70, (eng) => {
      const th = T();
      // Far-right waterfall
      eng.spawnLaunchedShell({
        originSx: 0.90,
        sx: 0.92,
        sy: 0.40,
        flightDuration: 1.14,
        apexPause: 0.11,
        cometColor: th.bayColors[4] ?? th.coolAccent,
        type: 'waterfall',
        palette: th.bayColors[4] ?? th.coolAccent,
        coreColor: th.silverSpark,
        tipColor: th.bayColors[4] ?? th.coolAccent,
        radius: 0.14,
        count: 220,
        duration: 1.8,
      });
    });

    add(8.72, (eng) => {
      const th = T();
      // Far-left waterfall
      eng.spawnLaunchedShell({
        originSx: 0.08,
        sx: 0.05,
        sy: 0.42,
        flightDuration: 1.12,
        apexPause: 0.11,
        cometColor: th.coolAccent,
        type: 'waterfall',
        palette: th.coolAccent,
        coreColor: th.silverSpark,
        tipColor: th.coolAccent,
        radius: 0.15,
        count: 230,
        duration: 1.85,
      });
    });

    add(8.90, (eng) => {
      const th = T();
      // Far-right peony
      eng.spawnLaunchedShell({
        originSx: 0.89,
        sx: 0.92,
        sy: 0.50,
        flightDuration: 0.96,
        apexPause: 0.09,
        cometColor: th.bayColors[1] ?? th.warmAccent,
        type: 'peony',
        palette: th.bayColors[1] ?? th.warmAccent,
        radius: 0.10,
        count: 210,
        duration: 1.6,
      });
    });

    add(8.92, (eng) => {
      const th = T();
      // Mid-left peony
      eng.spawnLaunchedShell({
        originSx: 0.11,
        sx: 0.09,
        sy: 0.52,
        flightDuration: 0.94,
        apexPause: 0.09,
        cometColor: th.coolAccent,
        type: 'peony',
        palette: th.coolAccent,
        radius: 0.10,
        count: 210,
        duration: 1.6,
      });
    });

    add(9.01, (eng) => {
      const th = T();
      // Lower-left strobe
      eng.spawnLaunchedShell({
        originSx: 0.09,
        sx: 0.07,
        sy: 0.64,
        flightDuration: 0.86,
        apexPause: 0.08,
        cometColor: th.secondary,
        type: 'strobe',
        palette: th.secondary,
        radius: 0.09,
        count: 170,
        duration: 1.45,
      });
    });

    add(9.95, (eng) => {
      const th = T();

      // 7 symmetrical themed peacock V-fountains along shoreline
      const fanPositions = [0.14, 0.26, 0.38, 0.50, 0.62, 0.74, 0.86];
      const fanColors = [
        th.bayColors[1] ?? th.warmAccent,
        th.bayColors[0] ?? th.primary,
        th.bayColors[2] ?? th.accent,
        th.bayColors[5] ?? th.secondary,
        th.bayColors[1] ?? th.warmAccent,
        th.bayColors[2] ?? th.accent,
        th.bayColors[4] ?? th.coolAccent,
      ];
      fanPositions.forEach((fx, i) => {
        eng.spawnPeacockFan({
          sx: fx,
          sy0: 0.748,
          spreadDeg: 74,
          rayCount: 15,
          speed: 0.44,
          color: fanColors[i],
          duration: 1.25,
        });
      });

      // Pastel plumes behind the 7 peacock fans
      eng.spawnRainbowBayCarpet({ duration: 0.95, intensity: 0.95, waveCount: 2 });

      // Rising comet accents between aerial shells
      for (const cx of [0.24, 0.34, 0.52, 0.66, 0.76]) {
        eng.spawnComet({
          sx0: cx,
          sy0: 0.748,
          targetSx: cx + (cx < 0.5 ? 0.02 : -0.02),
          targetSy: 0.35 + (cx === 0.52 ? 0.11 : 0.02),
          flightDuration: 0.95,
          color: th.accent,
          trailDensity: 0.9,
        });
      }
    });

    // -----------------------------------------------------------------------
    // 11.95s – 19.95s: Starry AI Memory Cinema Filmstrip + Centered Upper-Sky Wishes
    // Upper sky (sy = 0.165 / 0.285) holds sequential centered wishes;
    // lower-mid band (sy = 0.46..0.68) carries the 3D Cinema Filmstrip Gallery.
    // -----------------------------------------------------------------------
    // Left soft pastel willow shell (launches 12.20s -> bursts softly at 13.20s on far left)
    add(12.20, (eng) => {
      const th = T();
      const pastelLeft = th.bayColors[0] ?? th.primary;
      eng.spawnLaunchedShell({
        originSx: 0.15,
        sx: 0.15,
        sy: 0.28,
        flightDuration: 0.90,
        apexPause: 0.10,
        cometColor: pastelLeft,
        type: 'heroWillow',
        palette: pastelLeft,
        coreColor: th.silverSpark,
        tipColor: pastelLeft,
        radius: 0.125,
        count: 185,
        willowDroop: 0.95,
        duration: 2.05,
      });
    });

    // Subtle distant flank rising comets (t = 12.40s)
    add(12.40, (eng) => {
      const th = T();
      eng.spawnComet({
        sx0: 0.15,
        sy0: 0.748,
        targetSx: 0.15,
        targetSy: 0.34,
        flightDuration: 1.05,
        color: th.warmAccent,
        trailDensity: 0.80,
        sizeScale: 0.82,
      });
      eng.spawnComet({
        sx0: 0.85,
        sy0: 0.748,
        targetSx: 0.85,
        targetSy: 0.34,
        flightDuration: 1.05,
        color: th.coolAccent,
        trailDensity: 0.80,
        sizeScale: 0.82,
      });
    });

    // First centered upper-sky diamond-crystal KaiTi wish (12.40s -> dissolves cleanly by 16.0s)
    add(12.40, (eng) => {
      const th = T();
      const leftMain = String(this.config.wishLeft ?? '').trim();
      const leftSub = String(this.config.wishLeftSub ?? '').trim();
      if (!leftMain && !leftSub) return;

      const leftPts = this._getShape('ladderWishLeft', () =>
        sampleLadderSideWish('left', leftMain, leftSub, th.textPalette)
      );
      if (leftPts && leftPts.length > 0) {
        eng.spawnShapeFormation(leftPts, {
          appearTime: 0.14,
          holdDuration: 2.85,
          dissolveDuration: 0.75,
          burstFlash: true,
          radialCorona: false,
          sharpMode: true,
        });
      }
    });

    // Subtle distant flank rising comets (t = 14.60s)
    add(14.60, (eng) => {
      const th = T();
      eng.spawnComet({
        sx0: 0.15,
        sy0: 0.748,
        targetSx: 0.15,
        targetSy: 0.36,
        flightDuration: 1.00,
        color: th.accent,
        trailDensity: 0.78,
        sizeScale: 0.80,
      });
      eng.spawnComet({
        sx0: 0.85,
        sy0: 0.748,
        targetSx: 0.85,
        targetSy: 0.36,
        flightDuration: 1.00,
        color: th.accent,
        trailDensity: 0.78,
        sizeScale: 0.80,
      });
    });

    // Right soft pastel peony shell (launches 15.40s -> bursts softly at 16.40s on far right)
    add(15.40, (eng) => {
      const th = T();
      const pastelRight = th.bayColors[4] ?? th.coolAccent;
      eng.spawnLaunchedShell({
        originSx: 0.85,
        sx: 0.85,
        sy: 0.28,
        flightDuration: 0.90,
        apexPause: 0.10,
        cometColor: pastelRight,
        type: 'peony',
        palette: pastelRight,
        dualLayer: true,
        coreColor: th.silverSpark,
        pistilColor: th.bayColors[1] ?? th.warmAccent,
        tipColor: pastelRight,
        radius: 0.125,
        count: 195,
        duration: 1.95,
      });
    });

    // Second centered upper-sky diamond-crystal KaiTi wish (16.05s -> dissolves cleanly by 19.7s)
    add(16.05, (eng) => {
      const th = T();
      const rightMain = String(this.config.wishRight ?? '').trim();
      const rightSub = String(this.config.wishRightSub ?? '').trim();
      if (!rightMain && !rightSub) return;

      const rightPts = this._getShape('ladderWishRight', () =>
        sampleLadderSideWish('right', rightMain, rightSub, th.textPalette)
      );
      if (rightPts && rightPts.length > 0) {
        eng.spawnShapeFormation(rightPts, {
          appearTime: 0.14,
          holdDuration: 2.80,
          dissolveDuration: 0.85,
          burstFlash: true,
          radialCorona: false,
          sharpMode: true,
        });
      }
    });

    // Subtle distant flank rising comets (t = 17.20s)
    add(17.20, (eng) => {
      const th = T();
      eng.spawnComet({
        sx0: 0.15,
        sy0: 0.748,
        targetSx: 0.15,
        targetSy: 0.38,
        flightDuration: 0.98,
        color: th.coolAccent,
        trailDensity: 0.78,
        sizeScale: 0.80,
      });
      eng.spawnComet({
        sx0: 0.85,
        sy0: 0.748,
        targetSx: 0.85,
        targetSy: 0.38,
        flightDuration: 0.98,
        color: th.warmAccent,
        trailDensity: 0.78,
        sizeScale: 0.80,
      });
    });

    // -----------------------------------------------------------------------
    // 20.00s – 26.55s: Distant Prelude & Giant Hero Weeping Willow (ref_25)
    // -----------------------------------------------------------------------
    // Mortar launches for the 20.15s distant prelude peonies
    add(19.17, (eng) => {
      const th = T();
      eng.spawnLaunchedShell({
        originSx: 0.31,
        sx: 0.32,
        sy: 0.55,
        flightDuration: 0.90,
        apexPause: 0.08,
        cometColor: th.accent,
        type: 'peony',
        palette: th.accent,
        radius: 0.065,
        count: 120,
        duration: 1.3,
      });
    });

    add(19.19, (eng) => {
      const th = T();
      eng.spawnLaunchedShell({
        originSx: 0.25,
        sx: 0.24,
        sy: 0.57,
        flightDuration: 0.88,
        apexPause: 0.08,
        cometColor: th.warmAccent,
        type: 'peony',
        palette: th.warmAccent,
        radius: 0.075,
        count: 140,
        duration: 1.35,
      });
    });

    // Single dramatic Hero Weeping Willow rising from center shoreline -> apex pause -> bursts at 23.80s
    add(22.19, (eng) => {
      const th = T();
      eng.spawnLaunchedShell({
        originSx: 0.51,
        sx: 0.50,
        sy: 0.31,
        flightDuration: 1.45,
        apexPause: 0.16,
        cometColor: th.accent,
        type: 'heroWillow',
        palette: th.willowTip,
        coreColor: th.willowCore,
        tipColor: th.willowTip,
        radius: 0.29,
        count: 780,
        willowDroop: 1.15,
        duration: 3.4,
      });
    });

    // Secondary inner shimmer strobe shell rising into center canopy -> bursts at 24.58s
    add(23.11, (eng) => {
      const th = T();
      eng.spawnLaunchedShell({
        originSx: 0.48,
        sx: 0.50,
        sy: 0.31,
        flightDuration: 1.35,
        apexPause: 0.12,
        cometColor: th.warmAccent,
        type: 'strobe',
        palette: th.warmAccent,
        coreColor: th.silverSpark,
        tipColor: th.secondary,
        radius: 0.165,
        count: 250,
        duration: 2.05,
      });
    });

    add(24.42, (eng) => {
      const th = T();
      // Flank rising mountain comets framing the Hero Willow
      eng.spawnComet({
        sx0: 0.20,
        sy0: 0.748,
        targetSx: 0.175,
        targetSy: 0.54,
        flightDuration: 0.85,
        color: th.accent,
        trailDensity: 1.0,
      });
      eng.spawnComet({
        sx0: 0.875,
        sy0: 0.748,
        targetSx: 0.88,
        targetSy: 0.56,
        flightDuration: 0.82,
        color: th.accent,
        trailDensity: 1.0,
      });
    });

    // -----------------------------------------------------------------------
    // 26.60s – 32.00s: Symphonic Multi-Willow Finale (ref_30_finale.png)
    // -----------------------------------------------------------------------
    // Mortar launches for the 26.70s opening finale peonies
    add(25.50, (eng) => {
      const th = T();
      eng.spawnLaunchedShell({
        originSx: 0.83,
        sx: 0.85,
        sy: 0.44,
        flightDuration: 1.10,
        apexPause: 0.10,
        cometColor: th.warmAccent,
        type: 'peony',
        palette: th.warmAccent,
        dualLayer: true,
        pistilColor: th.accent,
        tipColor: th.accent,
        radius: 0.135,
        count: 270,
        duration: 1.85,
      });
    });

    add(25.52, (eng) => {
      const th = T();
      eng.spawnLaunchedShell({
        originSx: 0.14,
        sx: 0.12,
        sy: 0.45,
        flightDuration: 1.08,
        apexPause: 0.10,
        cometColor: th.coolAccent,
        type: 'peony',
        palette: th.coolAccent,
        dualLayer: true,
        pistilColor: th.accent,
        tipColor: th.accent,
        radius: 0.135,
        count: 270,
        duration: 1.85,
      });
    });

    // Mortar launch for the 27.85s left chrysanthemum
    add(26.56, (eng) => {
      const th = T();
      eng.spawnLaunchedShell({
        originSx: 0.26,
        sx: 0.24,
        sy: 0.38,
        flightDuration: 1.18,
        apexPause: 0.11,
        cometColor: th.primary,
        type: 'chrysanthemum',
        palette: th.primary,
        pistilColor: th.accent,
        radius: 0.17,
        count: 340,
        duration: 2.0,
      });
    });

    // Mortar-launched finale crowns (visible curved ascent from shoreline -> apex hang -> silk explosion!)
    add(26.78, (eng) => {
      const th = T();
      eng.spawnLaunchedShell({
        originSx: 0.67,
        sx: 0.68,
        sy: 0.35,
        flightDuration: 1.25,
        apexPause: 0.12,
        type: 'heroWillow',
        coreColor: th.silverSpark,
        tipColor: th.willowTip,
        radius: 0.19,
        count: 235,
        duration: 2.6,
      });
    });

    add(26.96, (eng) => {
      const th = T();
      // Brilliant upper-left-center kamuro crown launched from shoreline
      eng.spawnLaunchedShell({
        originSx: 0.43,
        sx: 0.42,
        sy: 0.28,
        flightDuration: 1.35,
        apexPause: 0.14,
        type: 'kamuro',
        coreColor: th.willowCore,
        tipColor: th.accent,
        radius: 0.23,
        count: 265,
        willowDroop: 1.12,
        duration: 2.9,
      });
    });

    // Mortar launch for the 28.40s left-center horsetail waterfall
    add(27.15, (eng) => {
      const th = T();
      eng.spawnLaunchedShell({
        originSx: 0.37,
        sx: 0.35,
        sy: 0.42,
        flightDuration: 1.14,
        apexPause: 0.11,
        cometColor: th.accent,
        type: 'horsetail',
        coreColor: th.accent,
        tipColor: th.silverSpark,
        radius: 0.16,
        count: 230,
        willowDroop: 1.12,
        duration: 2.4,
      });
    });

    add(27.44, (eng) => {
      const th = T();
      eng.spawnLaunchedShell({
        originSx: 0.83,
        sx: 0.84,
        sy: 0.38,
        flightDuration: 1.20,
        apexPause: 0.11,
        type: 'chrysanthemum',
        palette: th.secondary,
        pistilColor: th.silverSpark,
        radius: 0.16,
        count: 195,
        duration: 2.0,
      });
    });

    // Grand curtain call (ref_30_finale.png) — launched visibly from shoreline!
    add(28.25, (eng) => {
      const th = T();
      // Giant center weeping willow waterfall launched from center harbor!
      eng.spawnLaunchedShell({
        originSx: 0.51,
        sx: 0.50,
        sy: 0.34,
        flightDuration: 1.40,
        apexPause: 0.15,
        type: 'heroWillow',
        coreColor: th.willowCore,
        tipColor: th.willowAltTip,
        radius: 0.28,
        count: 285,
        willowDroop: 1.22,
        duration: 3.1,
      });
    });

    add(28.29, (eng) => {
      const th = T();
      eng.spawnLaunchedShell({
        originSx: 0.18,
        sx: 0.17,
        sy: 0.40,
        flightDuration: 1.25,
        apexPause: 0.11,
        type: 'strobe',
        palette: th.primary,
        coreColor: th.silverSpark,
        tipColor: th.primary,
        radius: 0.165,
        count: 185,
        duration: 2.35,
      });
    });

    add(28.30, (eng) => {
      const th = T();
      eng.spawnLaunchedShell({
        originSx: 0.20,
        sx: 0.18,
        sy: 0.55,
        flightDuration: 1.20,
        apexPause: 0.10,
        type: 'heroWillow',
        coreColor: th.silverSpark,
        tipColor: th.secondary,
        radius: 0.15,
        count: 190,
        duration: 2.5,
      });
    });

    // Mortar launches for the 29.95s upper-right strobe & lower-right crown
    add(28.45, (eng) => {
      const th = T();
      eng.spawnLaunchedShell({
        originSx: 0.76,
        sx: 0.78,
        sy: 0.28,
        flightDuration: 1.36,
        apexPause: 0.14,
        cometColor: th.secondary,
        type: 'strobe',
        palette: th.secondary,
        coreColor: th.silverSpark,
        tipColor: th.secondary,
        radius: 0.165,
        count: 360,
        duration: 2.3,
      });
    });

    add(28.79, (eng) => {
      const th = T();
      eng.spawnLaunchedShell({
        originSx: 0.82,
        sx: 0.84,
        sy: 0.48,
        flightDuration: 1.06,
        apexPause: 0.10,
        cometColor: th.primary,
        type: 'heroWillow',
        coreColor: th.silverSpark,
        tipColor: th.primary,
        radius: 0.17,
        count: 350,
        duration: 2.6,
      });
    });

    cues.sort((a, b) => a.time - b.time);
    return cues;
  }

  reset() {
    this.time = 0;
    this.nextCueIndex = 0;
    this.engine.reset();
  }

  getCurrentChapter() {
    for (let i = this.chapters.length - 1; i >= 0; i--) {
      if (this.time >= this.chapters[i].start) return this.chapters[i];
    }
    return this.chapters[0];
  }

  /**
   * Advances timeline + engine deterministically by dt seconds.
   */
  update(dt) {
    if (dt <= 0) return;
    const target = Math.min(this.duration, this.time + dt);
    const stepDt = target - this.time;
    if (stepDt <= 0) return;

    // Step in small deterministic increments so cues fire at exact sub-frame moments
    let remaining = stepDt;
    const maxStep = 1 / 60;
    while (remaining > 1e-6) {
      const sub = remaining > maxStep ? maxStep : remaining;
      this.time += sub;
      while (
        this.nextCueIndex < this.cues.length &&
        this.cues[this.nextCueIndex].time <= this.time + 1e-5
      ) {
        const cue = this.cues[this.nextCueIndex++];
        cue.fn(this.engine);
      }
      this.engine.step(sub);
      remaining -= sub;
    }

    if (this.sfx && this.playing) {
      this.sfx.syncToTimeline(this.time, true);
    }
  }

  /**
   * Deterministic scrubbing / chapter jump in 1/30s fixed substeps.
   */
  seekTo(targetTime) {
    const clamped = Math.max(0, Math.min(this.duration, targetTime));
    if (clamped < this.time - 1e-4) {
      this.reset();
    }

    const fixedDt = 1 / 30;
    while (this.time + fixedDt < clamped) {
      this.time += fixedDt;
      while (
        this.nextCueIndex < this.cues.length &&
        this.cues[this.nextCueIndex].time <= this.time + 1e-5
      ) {
        const cue = this.cues[this.nextCueIndex++];
        cue.fn(this.engine);
      }
      this.engine.step(fixedDt);
    }

    const rem = clamped - this.time;
    if (rem > 1e-5) {
      this.time = clamped;
      while (
        this.nextCueIndex < this.cues.length &&
        this.cues[this.nextCueIndex].time <= this.time + 1e-5
      ) {
        const cue = this.cues[this.nextCueIndex++];
        cue.fn(this.engine);
      }
      this.engine.step(rem);
    }

    if (this.sfx) {
      this.sfx.seek(this.time);
    }
  }

  play() {
    this.playing = true;
    if (this.sfx) this.sfx.play(this.time);
  }

  pause() {
    this.playing = false;
    if (this.sfx) this.sfx.pause();
  }
}
