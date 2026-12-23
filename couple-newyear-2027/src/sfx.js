/**
 * Synchronized /bgm.mp3 audio controller + Web Audio procedural firework synth
 * for interactive sky-click launches & bursts.
 */
export class ShowAudio {
  constructor(options = {}) {
    this.src = options.src ?? '/bgm.mp3';
    this.muted = Boolean(options.muted ?? false);
    this.volume = options.volume ?? 0.85;
    this.headless = Boolean(options.headless ?? false);

    this.audio = null;
    this.ctx = null;
    this.noiseBuffer = null;
    this.masterGain = null;

    if (!this.headless && typeof Audio !== 'undefined') {
      this.audio = new Audio(this.src);
      this.audio.preload = 'auto';
      this.audio.crossOrigin = 'anonymous';
      this.audio.loop = false;
      this.audio.muted = this.muted;
      this.audio.volume = this.volume;
    }
  }

  _ensureContext() {
    if (this.headless || typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this._createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _createNoiseBuffer(ctx) {
    const length = Math.floor(ctx.sampleRate * 1.5);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  unlock() {
    this._ensureContext();
  }

  play(atTime = null) {
    if (this.headless || !this.audio) return;
    if (atTime !== null && Number.isFinite(atTime)) {
      try {
        if (Math.abs(this.audio.currentTime - atTime) > 0.08) {
          this.audio.currentTime = atTime;
        }
      } catch {
        // Ignore seek errors before metadata is loaded
      }
    }
    this.audio.play()?.catch(() => {
      // Gracefully ignore autoplay blocking in browser/headless environments
    });
  }

  pause() {
    if (!this.audio) return;
    try {
      this.audio.pause();
    } catch {
      // Ignore
    }
  }

  seek(timeSec) {
    if (!this.audio || !Number.isFinite(timeSec)) return;
    try {
      this.audio.currentTime = Math.max(0, timeSec);
    } catch {
      // Ignore before media metadata ready
    }
  }

  syncToTimeline(timeSec, isPlaying) {
    if (this.headless || !this.audio) return;
    if (!isPlaying) {
      if (!this.audio.paused) this.pause();
      return;
    }
    if (this.audio.paused && timeSec < 31.8) {
      this.play(timeSec);
      return;
    }
    if (Number.isFinite(this.audio.currentTime) && Math.abs(this.audio.currentTime - timeSec) > 0.16) {
      this.seek(timeSec);
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.audio) {
      this.audio.muted = this.muted;
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.audio) {
      this.audio.volume = this.volume;
    }
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  _connectPanned(node, pan) {
    const ctx = this.ctx;
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
      node.connect(panner);
      panner.connect(this.masterGain);
    } else {
      node.connect(this.masterGain);
    }
  }

  /**
   * Procedural mortar launch thump + ascending filtered whoosh for interactive clicks.
   */
  playProceduralLaunch(pan = 0) {
    if (this.muted || this.headless) return;
    const ctx = this._ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;

    // 1. Mortar tube thump
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.16);
    oscGain.gain.setValueAtTime(0.28, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(oscGain);
    this._connectPanned(oscGain, pan);
    osc.start(now);
    osc.stop(now + 0.2);

    // 2. Rising whistle/whoosh
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 3.2;
      filter.frequency.setValueAtTime(520, now);
      filter.frequency.exponentialRampToValueAtTime(1850, now + 0.45);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.14, now + 0.06);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

      src.connect(filter);
      filter.connect(nGain);
      this._connectPanned(nGain, pan);
      src.start(now);
      src.stop(now + 0.5);
    }
  }

  /**
   * Procedural aerial shell boom (sub-bass thump + crisp crackle burst).
   */
  playProceduralBoom(intensity = 1.0, pan = 0) {
    if (this.muted || this.headless) return;
    const ctx = this._ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const gainScale = Math.max(0.25, Math.min(1.5, intensity));

    // 1. Sub-bass chest punch
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(26, now + 0.32);
    oscGain.gain.setValueAtTime(0.42 * gainScale, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(oscGain);
    this._connectPanned(oscGain, pan);
    osc.start(now);
    osc.stop(now + 0.4);

    // 2. Lowpass boom tail + high-band crackle
    if (this.noiseBuffer) {
      const boomSrc = ctx.createBufferSource();
      boomSrc.buffer = this.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(750, now);
      lp.frequency.exponentialRampToValueAtTime(140, now + 0.75);

      const bGain = ctx.createGain();
      bGain.gain.setValueAtTime(0.36 * gainScale, now);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);

      boomSrc.connect(lp);
      lp.connect(bGain);
      this._connectPanned(bGain, pan);
      boomSrc.start(now);
      boomSrc.stop(now + 0.9);

      // Crackle sparkles
      const crackleSrc = ctx.createBufferSource();
      crackleSrc.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(2400, now);

      const cGain = ctx.createGain();
      cGain.gain.setValueAtTime(0.001, now + 0.04);
      cGain.gain.linearRampToValueAtTime(0.14 * gainScale, now + 0.09);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);

      crackleSrc.connect(hp);
      hp.connect(cGain);
      this._connectPanned(cGain, pan);
      crackleSrc.start(now);
      crackleSrc.stop(now + 0.65);
    }
  }

  dispose() {
    this.pause();
    if (this.audio) {
      this.audio.src = '';
      this.audio = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export function createShowAudio(options) {
  return new ShowAudio(options);
}
