import { getTheme } from './themes.js';
import {
  CORPORATE_DURATION,
  CORPORATE_CHAPTERS,
  getDefaultCorporateConfig,
  buildCorporateCues,
} from './profiles/corporate.js';

export const SHOW_DURATION = CORPORATE_DURATION;
export const CHAPTERS = CORPORATE_CHAPTERS;
export const DEFAULT_SHOW_CONFIG = getDefaultCorporateConfig('tech');

/**
 * Pure Corporate Annual Review 60-second deterministic ShowTimeline.
 */
export class ShowTimeline {
  /**
   * @param {object} engine FireworksEngine instance
   * @param {object|null} [sfx=null] ShowAudio instance
   * @param {object} [initialConfig={}] Initial corporate show config overrides
   */
  constructor(engine, sfx = null, initialConfig = {}) {
    this.engine = engine;
    this.sfx = sfx;
    this.logoImage = null;
    this.duration = CORPORATE_DURATION;
    this.chapters = CORPORATE_CHAPTERS;

    const base = getDefaultCorporateConfig(initialConfig?.industry || 'tech');
    this.config = {
      ...base,
      ...(initialConfig && typeof initialConfig === 'object' ? initialConfig : {}),
    };

    this.time = 0;
    this.playing = false;
    this._cachedShapes = {};
    this._cues = [];
    this._nextCueIdx = 0;

    this._applyThemeToEngine();
    this._rebuildCues();
  }

  _getThemeSpec() {
    if (this.config.theme === 'custom') {
      return {
        id: 'custom',
        primaryHex: this.config.primaryHex,
        secondaryHex: this.config.secondaryHex,
        accentHex: this.config.accentHex,
      };
    }
    return this.config.theme || 'corp_tech';
  }

  _applyThemeToEngine() {
    if (this.engine && typeof this.engine.setTheme === 'function') {
      this.engine.setTheme(this._getThemeSpec());
    }
  }

  _getActiveTheme() {
    return this.engine?.activeTheme ?? getTheme(this._getThemeSpec());
  }

  _getShape(key, loader) {
    if (Object.prototype.hasOwnProperty.call(this._cachedShapes, key)) {
      return this._cachedShapes[key];
    }
    const shape = typeof loader === 'function' ? loader() : null;
    this._cachedShapes[key] = shape;
    return shape;
  }

  _rebuildCues() {
    const cues = [];
    const add = (time, fn) => {
      if (!Number.isFinite(time) || typeof fn !== 'function') return;
      cues.push({ time: Math.max(0, time), fn });
    };
    buildCorporateCues(this, add, () => this._getActiveTheme());
    cues.sort((a, b) => a.time - b.time);
    this._cues = cues;
    this._nextCueIdx = 0;
  }

  _advanceFrame(dt) {
    this.time = Math.min(this.duration, this.time + dt);
    while (
      this._nextCueIdx < this._cues.length &&
      this._cues[this._nextCueIdx].time <= this.time + 1e-6
    ) {
      const cue = this._cues[this._nextCueIdx++];
      cue.fn(this.engine);
    }
    if (this.engine && typeof this.engine.step === 'function') {
      this.engine.step(dt);
    }
  }

  getConfig() {
    return {
      ...this.config,
      metrics: Array.isArray(this.config.metrics)
        ? this.config.metrics.map((m) => ({ ...m }))
        : [],
      milestones: Array.isArray(this.config.milestones)
        ? this.config.milestones.map((m) => ({ ...m }))
        : [],
    };
  }

  getDuration() {
    return this.duration;
  }

  getChapters() {
    return this.chapters.map((ch) => ({ ...ch }));
  }

  getCurrentChapter() {
    for (let i = 0; i < this.chapters.length; i++) {
      const ch = this.chapters[i];
      if (this.time >= ch.start && this.time < ch.end) {
        return { ...ch };
      }
    }
    const last = this.chapters[this.chapters.length - 1];
    return last ? { ...last } : null;
  }

  getMode() {
    return 'corporate';
  }

  updateConfig(partialConfig = {}, { reseek = true } = {}) {
    const prevTime = this.time;
    const nextPartial = partialConfig && typeof partialConfig === 'object' ? partialConfig : {};
    this.config = {
      ...this.config,
      ...nextPartial,
    };
    this._cachedShapes = {};
    this._applyThemeToEngine();
    this._rebuildCues();

    if (reseek) {
      this.reset();
      if (prevTime > 0) {
        this.seekTo(prevTime);
      }
    }
  }

  setLogoImage(img, { reseek = true } = {}) {
    const prevTime = this.time;
    this.logoImage = img || null;
    this._cachedShapes = {};
    this._rebuildCues();

    if (reseek) {
      this.reset();
      if (prevTime > 0) {
        this.seekTo(prevTime);
      }
    }
  }

  reset() {
    this.time = 0;
    this._nextCueIdx = 0;
    if (this.engine && typeof this.engine.reset === 'function') {
      this.engine.reset();
    }
  }

  get isPlaying() {
    return this.playing;
  }

  set isPlaying(val) {
    this.playing = Boolean(val);
  }

  play() {
    if (this.time >= this.duration - 1e-4) {
      this.reset();
    }
    this.playing = true;
    this.sfx?.play?.(this.time);
    this.sfx?.syncToTimeline?.(this.time, true);
  }

  pause() {
    this.playing = false;
    this.sfx?.pause?.();
    this.sfx?.syncToTimeline?.(this.time, false);
  }

  update(dt) {
    const safeDt = Number.isFinite(dt) ? Math.min(Math.max(dt, 0), 0.1) : 0;
    if (safeDt <= 0) return;

    if (this.time >= this.duration) {
      return;
    }

    // Step in <= 1/60s deterministic increments so cues fire at exact moments
    let remaining = safeDt;
    const maxStep = 1 / 60;
    while (remaining > 1e-6) {
      const sub = remaining > maxStep ? maxStep : remaining;
      this._advanceFrame(sub);
      remaining -= sub;
    }

    if (this.sfx && this.playing) {
      this.sfx.syncToTimeline?.(this.time, true);
    }
  }

  seekTo(targetTime) {
    const clamped = Math.max(
      0,
      Math.min(this.duration, Number.isFinite(targetTime) ? targetTime : 0)
    );

    // Always reset cleanly and only simulate the active window before targetTime
    // so jumping to 50s never freezes the UI by sampling 16 already-expired formations.
    this.reset();

    // Long-hold headers (Act 4 at 24.3s holds ~14.5s, Act 5 at 40.4s holds ~8.8s)
    // need a wider lookback only when landing inside their act; otherwise 6.5s suffices.
    let lookback = 6.5;
    if (clamped >= 24.0 && clamped <= 40.2) {
      lookback = Math.max(lookback, clamped - 24.0 + 0.5);
    } else if (clamped >= 40.0 && clamped <= 50.2) {
      lookback = Math.max(lookback, clamped - 40.0 + 0.5);
    }
    const simStart = Math.max(0, clamped - lookback);

    if (simStart > 0) {
      this.time = simStart;
      while (
        this._nextCueIdx < this._cues.length &&
        this._cues[this._nextCueIdx].time < simStart - 1e-5
      ) {
        this._nextCueIdx++;
      }
    }

    const fixedDt = 1 / 30;
    while (this.time + fixedDt < clamped) {
      this._advanceFrame(fixedDt);
    }
    const rem = clamped - this.time;
    if (rem > 1e-5) {
      this._advanceFrame(rem);
    }

    this.sfx?.seek?.(this.time);
  }
}
