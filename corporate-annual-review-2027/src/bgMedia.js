import * as THREE from 'three';

const VALID_MODES = new Set(['default', 'sky', 'fullscreen']);

export const BG_PRESETS = [
  { id: 'cbd_skyline', label: 'CBD 总部夜景', url: '/backgrounds/cbd_skyline.jpg', shoreY: 0.765, dim: 0.10 },
  { id: 'tech_campus', label: '科技园湖景', url: '/backgrounds/tech_campus.jpg', shoreY: 0.765, dim: 0.10 },
  { id: 'industry_park', label: '智造基地夜景', url: '/backgrounds/industry_park.jpg', shoreY: 0.765, dim: 0.10 },
  { id: 'palace_lake', label: '盛唐金阁', url: '/backgrounds/palace_lake.jpg', shoreY: 0.790, dim: 0.08 },
  { id: 'default', label: '经典海湾', url: null, shoreY: 0.750, dim: 0.0 },
];

const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i;
const VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v|ogv|ogg)$/i;

function detectMediaType(file) {
  if (!file) return null;
  const mime = (file.type || '').toLowerCase();
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';

  const name = file.name || '';
  if (IMAGE_EXT_RE.test(name)) return 'image';
  if (VIDEO_EXT_RE.test(name)) return 'video';
  return null;
}

function createFallbackTexture() {
  const data = new Uint8Array([0, 0, 0, 255]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function configureMediaTexture(tex) {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Manages custom user background images and videos as GPU textures for the
 * environment backdrop shader, preserving aspect ratio and twilight dimming.
 */
export class BackgroundMediaController {
  constructor() {
    this.mode = 'default';
    this.dim = 0.45;
    this.shoreY = 0.750;
    this.presetId = 'default';
    this.mediaType = 'none';
    this.texture = null;
    this.mediaAspect = 16 / 9;

    this._fallbackTexture = createFallbackTexture();
    this._objectUrl = null;
    this._videoEl = null;
    this._loadToken = 0;
  }

  /**
   * Loads an image or video File into a GPU texture.
   * @param {File} file
   * @returns {Promise<{ mediaType: 'image' | 'video', name: string, aspect: number }>}
   */
  async loadFile(file) {
    const detected = detectMediaType(file);
    if (!detected) {
      throw new Error('Unsupported background media file type. Please choose an image or video.');
    }

    const token = ++this._loadToken;
    const objectUrl = URL.createObjectURL(file);

    try {
      if (detected === 'image') {
        const img = await this._loadImageElement(objectUrl);
        if (token !== this._loadToken) {
          URL.revokeObjectURL(objectUrl);
          throw new Error('Background media load superseded by a newer file.');
        }

        const prevMode = this.mode;
        this._cleanupActiveMedia();

        this._objectUrl = objectUrl;
        this.mediaType = 'image';
        this.shoreY = 0.750;
        this.presetId = 'custom';
        this.mediaAspect = Math.max(1, img.naturalWidth) / Math.max(1, img.naturalHeight);
        this.texture = configureMediaTexture(new THREE.Texture(img));
        if (prevMode === 'default') {
          this.mode = 'sky';
        }
      } else {
        const video = await this._loadVideoElement(objectUrl);
        if (token !== this._loadToken) {
          this._destroyVideoElement(video);
          URL.revokeObjectURL(objectUrl);
          throw new Error('Background media load superseded by a newer file.');
        }

        const prevMode = this.mode;
        this._cleanupActiveMedia();

        this._objectUrl = objectUrl;
        this._videoEl = video;
        this.mediaType = 'video';
        this.shoreY = 0.750;
        this.presetId = 'custom';
        this.mediaAspect = Math.max(1, video.videoWidth || 16) / Math.max(1, video.videoHeight || 9);
        this.texture = configureMediaTexture(new THREE.VideoTexture(video));
        if (prevMode === 'default') {
          this.mode = 'sky';
        }
      }

      return {
        mediaType: this.mediaType,
        name: file.name || '',
        aspect: this.mediaAspect,
      };
    } catch (err) {
      if (token === this._loadToken) {
        URL.revokeObjectURL(objectUrl);
      }
      throw err;
    }
  }

  /**
   * Loads an image from a static URL (e.g. a 4K preset backdrop) into a GPU texture.
   * @param {string} url
   * @param {{ mode?: 'default' | 'sky' | 'fullscreen', dim?: number, shoreY?: number, presetId?: string }} [options]
   * @returns {Promise<{ mediaType: 'image', url: string, aspect: number, presetId: string }>}
   */
  async loadUrl(url, { mode = 'sky', dim = 0.08, shoreY = 0.785, presetId = 'custom' } = {}) {
    if (!url) {
      throw new Error('Background media URL is required.');
    }

    const token = ++this._loadToken;
    const img = await this._loadImageElement(url);
    if (token !== this._loadToken) {
      throw new Error('Background media load superseded by a newer request.');
    }

    this._cleanupActiveMedia();

    this.mediaType = 'image';
    this.mode = VALID_MODES.has(mode) ? mode : 'sky';
    this.setDim(dim);
    const numShoreY = Number(shoreY);
    this.shoreY = Number.isFinite(numShoreY) ? Math.min(0.95, Math.max(0.5, numShoreY)) : 0.785;
    this.presetId = presetId || 'custom';
    this.mediaAspect = Math.max(1, img.naturalWidth) / Math.max(1, img.naturalHeight);
    this.texture = configureMediaTexture(new THREE.Texture(img));

    return {
      mediaType: 'image',
      url,
      aspect: this.mediaAspect,
      presetId: this.presetId,
    };
  }

  _loadImageElement(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Failed to decode background image.'));
      img.src = url;
    });
  }

  _loadVideoElement(url) {
    return new Promise((resolve, reject) => {
      const video = document.createElement('video');
      video.loop = true;
      video.muted = true;
      video.defaultMuted = true;
      video.playsInline = true;
      video.autoplay = true;
      video.preload = 'auto';
      video.setAttribute('playsinline', '');
      video.setAttribute('webkit-playsinline', '');
      video.setAttribute('muted', '');

      let settled = false;
      const onReady = () => {
        if (settled) return;
        settled = true;
        cleanupListeners();
        video.play().catch(() => {
          // Autoplay can still start once user interacts; VideoTexture updates automatically.
        });
        resolve(video);
      };

      const onError = () => {
        if (settled) return;
        settled = true;
        cleanupListeners();
        this._destroyVideoElement(video);
        reject(new Error('Failed to load background video.'));
      };

      const cleanupListeners = () => {
        video.removeEventListener('loadeddata', onReady);
        video.removeEventListener('canplay', onReady);
        video.removeEventListener('error', onError);
      };

      video.addEventListener('loadeddata', onReady);
      video.addEventListener('canplay', onReady);
      video.addEventListener('error', onError);
      video.src = url;
      video.load();
    });
  }

  _destroyVideoElement(video) {
    if (!video) return;
    try {
      video.pause();
      video.removeAttribute('src');
      video.load();
    } catch {
      // Ignore cleanup errors on detached video elements.
    }
  }

  _cleanupActiveMedia() {
    if (this.texture) {
      this.texture.dispose();
      this.texture = null;
    }
    if (this._videoEl) {
      this._destroyVideoElement(this._videoEl);
      this._videoEl = null;
    }
    if (this._objectUrl) {
      URL.revokeObjectURL(this._objectUrl);
      this._objectUrl = null;
    }
    this.mediaType = 'none';
  }

  /**
   * Sets background blend mode: 'default' | 'sky' | 'fullscreen'.
   * @param {'default' | 'sky' | 'fullscreen'} mode
   */
  setMode(mode) {
    if (VALID_MODES.has(mode)) {
      this.mode = mode;
    }
    return this.mode;
  }

  /**
   * Sets twilight darkening factor clamped to [0.0, 0.88].
   * @param {number} dim
   */
  setDim(dim) {
    const num = Number(dim);
    if (!Number.isFinite(num)) return this.dim;
    this.dim = Math.min(0.88, Math.max(0.0, num));
    return this.dim;
  }

  /**
   * Clears active custom background media and resets mode to 'default'.
   */
  clear() {
    this._loadToken += 1;
    this._cleanupActiveMedia();
    this.mediaAspect = 16 / 9;
    this.mode = 'default';
    this.shoreY = 0.750;
    this.presetId = 'default';
  }

  /**
   * Returns uniform-safe state for environment.js GLSL shader.
   * Always supplies a valid 1x1 black DataTexture fallback when disabled.
   */
  getShaderState() {
    const hasMedia = this.mediaType !== 'none' && this.texture !== null;
    const enabled = hasMedia && this.mode !== 'default';

    let modeInt = 0;
    if (enabled) {
      modeInt = this.mode === 'fullscreen' ? 2 : 1;
    }

    return {
      enabled,
      modeInt,
      texture: enabled ? this.texture : this._fallbackTexture,
      dim: this.dim,
      mediaAspect: this.mediaAspect,
      shoreY: this.shoreY,
      needsGammaDecode: this.mediaType === 'video',
    };
  }

  /**
   * Disposes all GPU textures, video elements, and object URLs.
   */
  dispose() {
    this.clear();
    if (this._fallbackTexture) {
      this._fallbackTexture.dispose();
      this._fallbackTexture = null;
    }
  }
}
