const STYLE_ELEMENT_ID = 'memory-gallery-scoped-styles';

const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i;
const VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v|ogv|ogg)$/i;

const DEFAULT_AI_MEMORIES = [
  { url: '/ai-memories/mem_01.jpg', caption: '2026 · 冬日初雪', dateLabel: '2026 · 记忆胶片 #01' },
  { url: '/ai-memories/mem_02.jpg', caption: '2026 · 极光星愿', dateLabel: '2026 · 记忆胶片 #02' },
  { url: '/ai-memories/mem_03.jpg', caption: '2026 · 温暖灯火', dateLabel: '2026 · 记忆胶片 #03' },
  { url: '/ai-memories/mem_04.jpg', caption: '2026 · 繁花似锦', dateLabel: '2026 · 记忆胶片 #04' },
  { url: '/ai-memories/mem_05.jpg', caption: '2026 · 暮色星河', dateLabel: '2026 · 记忆胶片 #05' },
  { url: '/ai-memories/mem_06.jpg', caption: '2026 · 山海相逢', dateLabel: '2026 · 记忆胶片 #06' },
  { url: '/ai-memories/mem_07.jpg', caption: '2026 · 浪漫约定', dateLabel: '2026 · 记忆胶片 #07' },
  { url: '/ai-memories/mem_08.jpg', caption: '2026 · 岁岁安澜', dateLabel: '2026 · 记忆胶片 #08' },
  { url: '/ai-memories/mem_09.jpg', caption: '2026 · 光影同行', dateLabel: '2026 · 记忆胶片 #09' },
  { url: '/ai-memories/mem_10.jpg', caption: '2026 · 烟火人间', dateLabel: '2026 · 记忆胶片 #10' },
  { url: '/ai-memories/mem_11.jpg', caption: '2026 · 心之所向', dateLabel: '2026 · 记忆胶片 #11' },
  { url: '/ai-memories/mem_12.jpg', caption: '2026 · 星湖拾梦', dateLabel: '2026 · 记忆胶片 #12' },
  { url: '/ai-memories/mem_13.jpg', caption: '2026 · 温柔以待', dateLabel: '2026 · 记忆胶片 #13' },
  { url: '/ai-memories/mem_14.jpg', caption: '2026 · 长夜有光', dateLabel: '2026 · 记忆胶片 #14' },
  { url: '/ai-memories/mem_15.jpg', caption: '2026 · 万事顺遂', dateLabel: '2026 · 记忆胶片 #15' },
  { url: '/ai-memories/mem_16.jpg', caption: '2027 · 共赴新程', dateLabel: '2027 · 新程启幕 #16' },
];

const DEMO_CARDS = [
  {
    caption: '2026 · 春日樱花',
    dateLabel: '2026 春 · 樱吹雪',
    palette: ['#1a102b', '#411e47', '#f5a3b8'],
    motif: 'sakura',
  },
  {
    caption: '2026 · 夏夜海风',
    dateLabel: '2026 夏 · 蓝调星海',
    palette: ['#071329', '#0d3154', '#7ce8ff'],
    motif: 'ocean',
  },
  {
    caption: '2026 · 秋日银杏',
    dateLabel: '2026 秋 · 金色暮光',
    palette: ['#1d110e', '#4d2817', '#ffbe55'],
    motif: 'ginkgo',
  },
  {
    caption: '2026 · 初雪约定',
    dateLabel: '2026 冬 · 星夜初雪',
    palette: ['#091229', '#1c2f59', '#f7d688'],
    motif: 'snow',
  },
  {
    caption: '2027 · 烟火共赴',
    dateLabel: '跨年序曲 · 岁岁相逢',
    palette: ['#0a0b1d', '#241b42', '#ffd36e'],
    motif: 'firework',
  },
];

const GALLERY_CSS = /* css */ `
.memory-stage {
  position: fixed;
  inset: 0;
  z-index: 15;
  pointer-events: none;
  overflow: hidden;
  perspective: 1200px;
  transition: opacity 0.35s ease, visibility 0.35s ease;
}

.memory-stage.is-hidden-mode,
.memory-stage.is-ui-hidden {
  opacity: 0 !important;
  visibility: hidden !important;
  pointer-events: none !important;
}

/* Soft Outdoor Old-Movie Sky Projector */
.memory-sky-projector {
  position: absolute;
  left: 50%;
  top: 48%;
  transform: translate(-50%, -50%);
  width: min(42vw, 530px);
  aspect-ratio: 16 / 10;
  z-index: 1;
  pointer-events: none;
  mix-blend-mode: screen;
  opacity: 0;
  will-change: opacity;
}

.memory-sky-projector::before {
  content: '';
  position: absolute;
  left: 2%;
  right: 2%;
  top: 12%;
  bottom: -36%;
  pointer-events: none;
  background: radial-gradient(
    ellipse 58% 92% at 50% 98%,
    rgba(255, 218, 140, 0.2) 0%,
    rgba(255, 200, 112, 0.09) 38%,
    rgba(255, 190, 100, 0.025) 70%,
    rgba(0, 0, 0, 0) 95%
  );
  clip-path: polygon(44% 100%, 56% 100%, 100% 0%, 0% 0%);
  filter: blur(11px);
}

.memory-sky-projector-screen {
  position: absolute;
  inset: 0;
  overflow: hidden;
  -webkit-mask-image: radial-gradient(ellipse 68% 64% at 50% 50%, rgba(0, 0, 0, 0.95) 35%, rgba(0, 0, 0, 0.45) 68%, transparent 96%);
  mask-image: radial-gradient(ellipse 68% 64% at 50% 50%, rgba(0, 0, 0, 0.95) 35%, rgba(0, 0, 0, 0.45) 68%, transparent 96%);
}

.memory-sky-projector-screen img,
.memory-sky-projector-screen video,
.memory-sky-projector-screen .memory-sky-proj-video {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0;
  transition: opacity 0.65s ease;
  filter: sepia(0.14) saturate(1.12) contrast(1.06) brightness(0.92);
  pointer-events: none;
}

.memory-sky-proj-meta {
  position: absolute;
  left: 50%;
  bottom: 14%;
  transform: translateX(-50%);
  width: min(86%, 540px);
  z-index: 3;
  display: none;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 5px;
  padding: 10px 18px 12px;
  border-radius: 12px;
  background: linear-gradient(180deg, rgba(6, 10, 22, 0.36) 0%, rgba(6, 10, 22, 0.78) 100%);
  border: 1px solid rgba(245, 201, 107, 0.3);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.45);
  pointer-events: none;
}

.memory-stage.is-corporate-mode .memory-sky-proj-meta.is-visible {
  display: flex;
}

.memory-sky-proj-header {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
  max-width: 100%;
}

.memory-sky-proj-date {
  display: inline-flex;
  align-items: center;
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(245, 201, 107, 0.18);
  border: 1px solid rgba(245, 201, 107, 0.64);
  color: #ffd984;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.06em;
  white-space: nowrap;
}

.memory-sky-proj-title {
  color: #ffffff;
  font-size: clamp(14px, 1.5vw, 19px);
  font-weight: 700;
  letter-spacing: 0.03em;
  line-height: 1.25;
  text-shadow: 0 2px 10px rgba(0, 0, 0, 0.75);
}

.memory-sky-proj-desc {
  width: 100%;
  color: rgba(235, 242, 255, 0.84);
  font-size: clamp(11px, 1.05vw, 13px);
  font-weight: 400;
  line-height: 1.35;
  letter-spacing: 0.02em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.7);
}

.memory-card {
  position: absolute;
  top: 0;
  left: 0;
  width: clamp(88px, 7.6vw, 118px);
  padding: 10px 4px 10px;
  border-radius: 7px;
  background: rgba(10, 12, 22, 0.86);
  border: 1px solid rgba(255, 212, 125, 0.44);
  box-shadow:
    0 10px 24px rgba(0, 0, 0, 0.58),
    0 0 14px rgba(245, 198, 102, 0.12),
    inset 0 1px 0 rgba(255, 240, 200, 0.14);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  pointer-events: auto;
  cursor: pointer;
  user-select: none;
  will-change: transform, opacity;
  transform-origin: center center;
  transition:
    border-color 0.25s ease,
    box-shadow 0.25s ease,
    background 0.25s ease;
}

.memory-card::before,
.memory-card::after {
  content: '';
  position: absolute;
  left: 5px;
  right: 5px;
  height: 5px;
  border-radius: 1.5px;
  background: repeating-linear-gradient(
    90deg,
    rgba(255, 212, 125, 0.5) 0px,
    rgba(255, 212, 125, 0.5) 5px,
    rgba(6, 8, 15, 0.76) 5px,
    rgba(6, 8, 15, 0.76) 9px
  );
  opacity: 0.78;
  pointer-events: none;
  transition: opacity 0.25s ease;
}

.memory-card::before {
  top: 3px;
}

.memory-card::after {
  bottom: 3px;
}

.memory-card.is-spotlight {
  background: rgba(14, 16, 28, 0.92);
  border-color: rgba(255, 224, 154, 0.78);
  box-shadow:
    0 22px 54px rgba(0, 0, 0, 0.74),
    0 0 36px rgba(255, 206, 110, 0.34),
    0 0 68px rgba(245, 185, 80, 0.16),
    inset 0 1px 0 rgba(255, 246, 220, 0.26);
}

.memory-card.is-spotlight::before,
.memory-card.is-spotlight::after {
  opacity: 1;
}

.memory-card:hover {
  z-index: 35;
  background: rgba(16, 19, 34, 0.94);
  border-color: rgba(255, 228, 160, 0.86);
  box-shadow:
    0 22px 52px rgba(0, 0, 0, 0.76),
    0 0 38px rgba(255, 210, 118, 0.38),
    inset 0 1px 0 rgba(255, 248, 225, 0.3);
}

.memory-card-media {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 10;
  border-radius: 5px;
  overflow: hidden;
  background: rgba(6, 8, 16, 0.94);
  border: 1px solid rgba(255, 225, 165, 0.14);
}

.memory-card-media img,
.memory-card-media video {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  pointer-events: none;
}

.memory-card-media::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.05) 0%, rgba(0, 0, 0, 0) 35%, rgba(0, 0, 0, 0.22) 100%);
  pointer-events: none;
}

.memory-video-badge {
  position: absolute;
  top: 6px;
  right: 6px;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(8, 10, 20, 0.72);
  border: 1px solid rgba(255, 215, 130, 0.45);
  color: rgba(255, 236, 190, 0.95);
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0.03em;
  backdrop-filter: blur(6px);
  pointer-events: none;
}

.memory-card-meta {
  padding: 3px 1px 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0;
}

.memory-card-caption {
  width: 100%;
  font-size: 9px;
  font-weight: 500;
  line-height: 1.2;
  letter-spacing: 0.02em;
  text-align: center;
  color: rgba(255, 246, 224, 0.9);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.memory-card-date {
  display: none;
}

/* Cinema Lightbox Modal */
.memory-lightbox {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 24px 56px;
  background: rgba(4, 6, 14, 0.88);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition: opacity 0.28s ease, visibility 0.28s ease;
}

.memory-lightbox.is-open {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
}

.memory-lb-topbar {
  position: fixed;
  top: 18px;
  left: 24px;
  right: 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  pointer-events: none;
  z-index: 4;
}

.memory-lb-counter-group {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 6px 14px;
  border-radius: 999px;
  background: rgba(14, 16, 28, 0.72);
  border: 1px solid rgba(255, 215, 130, 0.28);
  color: rgba(255, 245, 224, 0.9);
  font-size: 12px;
  letter-spacing: 0.05em;
  pointer-events: auto;
}

.memory-lb-date-tag {
  color: rgba(245, 201, 107, 0.85);
}

.memory-lb-close {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 1px solid rgba(255, 215, 130, 0.35);
  background: rgba(14, 16, 28, 0.76);
  color: rgba(255, 248, 232, 0.92);
  font-size: 22px;
  line-height: 1;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  pointer-events: auto;
  transition: transform 0.2s ease, background 0.2s ease, border-color 0.2s ease;
}

.memory-lb-close:hover {
  transform: scale(1.08);
  background: rgba(34, 30, 48, 0.92);
  border-color: rgba(255, 224, 150, 0.8);
}

.memory-lb-stage {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  max-width: 90vw;
  max-height: 86vh;
}

.memory-lb-media-wrap {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 8px;
  border-radius: 14px;
  background: rgba(12, 14, 24, 0.74);
  border: 1px solid rgba(255, 215, 130, 0.3);
  box-shadow:
    0 24px 64px rgba(0, 0, 0, 0.78),
    0 0 42px rgba(245, 201, 107, 0.16);
  animation: memoryLightboxZoomIn 0.26s cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes memoryLightboxZoomIn {
  from {
    opacity: 0;
    transform: scale(0.93);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

.memory-lb-media-wrap img,
.memory-lb-media-wrap video {
  display: block;
  max-width: 88vw;
  max-height: 78vh;
  width: auto;
  height: auto;
  object-fit: contain;
  border-radius: 9px;
  background: #04050b;
}

.memory-lb-nav {
  position: fixed;
  top: 50%;
  transform: translateY(-50%);
  width: 46px;
  height: 46px;
  border-radius: 50%;
  border: 1px solid rgba(255, 215, 130, 0.32);
  background: rgba(14, 16, 28, 0.72);
  color: rgba(255, 246, 224, 0.94);
  font-size: 26px;
  line-height: 1;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  z-index: 5;
  transition: transform 0.2s ease, background 0.2s ease, border-color 0.2s ease;
}

.memory-lb-nav:hover {
  transform: translateY(-50%) scale(1.08);
  background: rgba(34, 30, 50, 0.92);
  border-color: rgba(255, 224, 150, 0.8);
}

.memory-lb-nav.is-hidden {
  display: none;
}

.memory-lb-prev {
  left: 20px;
}

.memory-lb-next {
  right: 20px;
}

.memory-lb-caption-bar {
  margin-top: 14px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px;
  border-radius: 999px;
  background: rgba(14, 16, 28, 0.68);
  border: 1px solid rgba(255, 215, 130, 0.24);
  max-width: min(560px, 84vw);
}

.memory-lb-caption-input {
  min-width: 200px;
  width: clamp(200px, 38vw, 440px);
  background: transparent;
  border: none;
  outline: none;
  color: rgba(255, 250, 238, 0.96);
  font-family: inherit;
  font-size: 14px;
  font-weight: 500;
  text-align: center;
  letter-spacing: 0.03em;
}

.memory-lb-caption-input::placeholder {
  color: rgba(255, 255, 255, 0.4);
}

.memory-lb-caption-input:focus {
  color: #fff6de;
  border-bottom: 1px solid rgba(245, 201, 107, 0.6);
}

.memory-lb-edit-hint {
  font-size: 11px;
  color: rgba(245, 201, 107, 0.68);
  white-space: nowrap;
  pointer-events: none;
}

@media (max-width: 640px) {
  .memory-lightbox {
    padding: 20px 14px;
  }
  .memory-lb-nav {
    width: 38px;
    height: 38px;
    font-size: 22px;
  }
  .memory-lb-prev {
    left: 10px;
  }
  .memory-lb-next {
    right: 10px;
  }
}
`;

function injectScopedStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(STYLE_ELEMENT_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ELEMENT_ID;
  style.textContent = GALLERY_CSS;
  document.head.appendChild(style);
}

function detectItemType(file) {
  if (!file) return null;
  const mime = (file.type || '').toLowerCase();
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  const name = file.name || '';
  if (IMAGE_EXT_RE.test(name)) return 'image';
  if (VIDEO_EXT_RE.test(name)) return 'video';
  return null;
}

function stripExtension(filename) {
  const base = (filename || '').trim();
  if (!base) return '跨年回忆';
  const cleaned = base.replace(/\.[^/.]+$/, '').trim();
  return cleaned || base;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.min(1, Math.max(0, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function renderDemoPostcardDataUrl(spec, index) {
  const width = 640;
  const height = 480;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const [cTop, cMid, cAccent] = spec.palette;
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, cTop);
  skyGrad.addColorStop(0.62, cMid);
  skyGrad.addColorStop(1, '#070913');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // Soft radial atmospheric glow
  const glow = ctx.createRadialGradient(width * 0.52, height * 0.36, 12, width * 0.52, height * 0.36, 260);
  glow.addColorStop(0, `${cAccent}55`);
  glow.addColorStop(0.55, `${cAccent}1a`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Deterministic starfield
  let seed = (index + 1) * 9731;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 68; i++) {
    const sx = rand() * width;
    const sy = rand() * (height * 0.72);
    const sr = 0.6 + rand() * 1.6;
    const alpha = 0.25 + rand() * 0.7;
    ctx.fillStyle = `rgba(255, 248, 232, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Motif artwork
  ctx.save();
  if (spec.motif === 'sakura') {
    // Crescent moon + drifting glowing cherry blossom petals
    ctx.fillStyle = 'rgba(255, 235, 200, 0.9)';
    ctx.beginPath();
    ctx.arc(width * 0.74, height * 0.24, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = cTop;
    ctx.beginPath();
    ctx.arc(width * 0.765, height * 0.225, 24, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 26; i++) {
      const px = rand() * width;
      const py = rand() * height * 0.85;
      const pr = 4 + rand() * 7;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rand() * Math.PI);
      ctx.fillStyle = `rgba(255, 182, 208, ${(0.38 + rand() * 0.45).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, pr, pr * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (spec.motif === 'ocean') {
    // Luminous horizon + glowing ocean wave reflections
    const horizonY = height * 0.62;
    ctx.fillStyle = 'rgba(5, 14, 34, 0.72)';
    ctx.fillRect(0, horizonY, width, height - horizonY);
    for (let i = 0; i < 24; i++) {
      const y = horizonY + 8 + i * 7.2;
      const w = 60 + rand() * 220;
      const x = width * 0.5 - w * 0.5 + (rand() - 0.5) * 140;
      ctx.fillStyle = `rgba(130, 236, 255, ${(0.12 + rand() * 0.28).toFixed(2)})`;
      ctx.fillRect(x, y, w, 2);
    }
    ctx.fillStyle = 'rgba(255, 246, 210, 0.92)';
    ctx.beginPath();
    ctx.arc(width * 0.5, horizonY - 48, 26, 0, Math.PI * 2);
    ctx.fill();
  } else if (spec.motif === 'ginkgo') {
    // Golden ginkgo bokeh + warm festival lantern orbs
    for (let i = 0; i < 16; i++) {
      const lx = width * (0.15 + rand() * 0.7);
      const ly = height * (0.2 + rand() * 0.52);
      const lr = 10 + rand() * 24;
      const orb = ctx.createRadialGradient(lx, ly, 1, lx, ly, lr);
      orb.addColorStop(0, 'rgba(255, 224, 130, 0.82)');
      orb.addColorStop(1, 'rgba(255, 150, 50, 0)');
      ctx.fillStyle = orb;
      ctx.beginPath();
      ctx.arc(lx, ly, lr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (spec.motif === 'snow') {
    // Soft luminous snowflakes & warm twilight horizon
    for (let i = 0; i < 36; i++) {
      const fx = rand() * width;
      const fy = rand() * height * 0.84;
      const fr = 2 + rand() * 6;
      const flake = ctx.createRadialGradient(fx, fy, 0.5, fx, fy, fr);
      flake.addColorStop(0, 'rgba(255, 252, 245, 0.95)');
      flake.addColorStop(1, 'rgba(180, 218, 255, 0)');
      ctx.fillStyle = flake;
      ctx.beginPath();
      ctx.arc(fx, fy, fr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Golden celebratory starburst firework
    const cx = width * 0.5;
    const cy = height * 0.36;
    for (let i = 0; i < 38; i++) {
      const ang = (i / 38) * Math.PI * 2;
      const len = 48 + rand() * 72;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 220, 128, 0.78)' : 'rgba(255, 175, 110, 0.6)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Mountain horizon silhouette
  ctx.fillStyle = 'rgba(7, 9, 18, 0.88)';
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, height * 0.74);
  ctx.quadraticCurveTo(width * 0.22, height * 0.62, width * 0.45, height * 0.74);
  ctx.quadraticCurveTo(width * 0.72, height * 0.65, width, height * 0.72);
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  // Subtle golden postcard border & typography
  ctx.strokeStyle = 'rgba(255, 215, 130, 0.38)';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, width - 36, height - 36);

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255, 245, 220, 0.92)';
  ctx.font = '600 28px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.fillText(spec.caption, width * 0.5, height * 0.84);

  ctx.fillStyle = 'rgba(245, 201, 107, 0.8)';
  ctx.font = '400 15px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.fillText(spec.dateLabel, width * 0.5, height * 0.9);

  return canvas.toDataURL('image/png');
}

/**
 * Self-contained Floating Memory Photo & Video Gallery + Click-to-Enlarge Cinema Lightbox.
 */
export class MemoryGallery {
  /**
   * @param {{
   *   hostEl?: HTMLElement,
   *   onLightboxOpen?: (payload: { item: object, index: number }) => void,
   *   onLightboxClose?: () => void,
   *   onMediaCountChange?: (items: Array<object>) => void,
   * }} [options]
   */
  constructor(options = {}) {
    injectScopedStyles();

    this.hostEl = options.hostEl || document.body;
    this.onLightboxOpen = typeof options.onLightboxOpen === 'function' ? options.onLightboxOpen : null;
    this.onLightboxClose = typeof options.onLightboxClose === 'function' ? options.onLightboxClose : null;
    this.onMediaCountChange =
      typeof options.onMediaCountChange === 'function' ? options.onMediaCountChange : null;

    this.items = [];
    this.mode = 'drift';
    this.profileMode = 'corporate';
    this.uiHidden = false;
    this.isLightboxOpen = false;
    this.lightboxIndex = -1;

    this._nextSeq = 1;
    this._driftClock = 0;
    this._choreoOpacity = 0.88;
    this._projectorOpacity = 0.32;
    this._lastShowTime = 0;
    this._lastWasFrozen = false;
    this._hoveredId = null;
    this._droneCam = null;
    this._objectUrls = new Set();
    this._cardEls = new Map();
    this._projActiveLayer = 'a';
    this._projCurrentUrl = '';
    this._projCurrentVideoUrl = '';

    this._buildDom();
    this.stageEl.classList.add('is-corporate-mode');
    this._bindEvents();
  }

  _buildDom() {
    this.stageEl = document.createElement('div');
    this.stageEl.className = 'memory-stage mode-drift';
    this.stageEl.setAttribute('aria-label', '跨年回忆漂流墙');

    this._projectorEl = document.createElement('div');
    this._projectorEl.className = 'memory-sky-projector';
    this._projectorEl.setAttribute('aria-hidden', 'true');

    const projScreen = document.createElement('div');
    projScreen.className = 'memory-sky-projector-screen';

    this._projLayerA = document.createElement('img');
    this._projLayerA.className = 'proj-layer-a';
    this._projLayerA.alt = '';

    this._projLayerB = document.createElement('img');
    this._projLayerB.className = 'proj-layer-b';
    this._projLayerB.alt = '';

    this._projVideo = document.createElement('video');
    this._projVideo.className = 'memory-sky-proj-img memory-sky-proj-video';
    this._projVideo.muted = true;
    this._projVideo.defaultMuted = true;
    this._projVideo.loop = true;
    this._projVideo.playsInline = true;
    this._projVideo.autoplay = true;
    this._projVideo.preload = 'auto';
    this._projVideo.setAttribute('muted', '');
    this._projVideo.setAttribute('loop', '');
    this._projVideo.setAttribute('playsinline', '');
    this._projVideo.setAttribute('autoplay', '');
    this._projVideo.setAttribute('preload', 'auto');

    projScreen.appendChild(this._projLayerA);
    projScreen.appendChild(this._projLayerB);
    projScreen.appendChild(this._projVideo);
    this._projectorEl.appendChild(projScreen);

    this._projMetaEl = document.createElement('div');
    this._projMetaEl.className = 'memory-sky-proj-meta';

    const projHeader = document.createElement('div');
    projHeader.className = 'memory-sky-proj-header';

    this._projDateEl = document.createElement('span');
    this._projDateEl.className = 'memory-sky-proj-date';

    this._projTitleEl = document.createElement('div');
    this._projTitleEl.className = 'memory-sky-proj-title';

    projHeader.appendChild(this._projDateEl);
    projHeader.appendChild(this._projTitleEl);

    this._projDescEl = document.createElement('div');
    this._projDescEl.className = 'memory-sky-proj-desc';

    this._projMetaEl.appendChild(projHeader);
    this._projMetaEl.appendChild(this._projDescEl);
    this._projectorEl.appendChild(this._projMetaEl);

    this.stageEl.appendChild(this._projectorEl);

    this.lightboxEl = document.createElement('div');
    this.lightboxEl.className = 'memory-lightbox';
    this.lightboxEl.setAttribute('role', 'dialog');
    this.lightboxEl.setAttribute('aria-modal', 'true');
    this.lightboxEl.setAttribute('aria-hidden', 'true');
    this.lightboxEl.innerHTML = `
      <div class="memory-lb-topbar">
        <div class="memory-lb-counter-group">
          <span class="memory-lb-counter">0 / 0</span>
          <span class="memory-lb-date-tag"></span>
        </div>
        <button class="memory-lb-close" type="button" aria-label="关闭回忆预览">×</button>
      </div>
      <button class="memory-lb-nav memory-lb-prev" type="button" aria-label="上一张">‹</button>
      <div class="memory-lb-stage">
        <div class="memory-lb-media-wrap"></div>
        <div class="memory-lb-caption-bar">
          <input
            class="memory-lb-caption-input"
            type="text"
            maxlength="48"
            placeholder="输入这段回忆的寄语..."
            aria-label="编辑回忆寄语"
          />
          <span class="memory-lb-edit-hint">✎ 可编辑</span>
        </div>
      </div>
      <button class="memory-lb-nav memory-lb-next" type="button" aria-label="下一张">›</button>
    `;

    this._lbCounterEl = this.lightboxEl.querySelector('.memory-lb-counter');
    this._lbDateEl = this.lightboxEl.querySelector('.memory-lb-date-tag');
    this._lbCloseBtn = this.lightboxEl.querySelector('.memory-lb-close');
    this._lbPrevBtn = this.lightboxEl.querySelector('.memory-lb-prev');
    this._lbNextBtn = this.lightboxEl.querySelector('.memory-lb-next');
    this._lbMediaWrap = this.lightboxEl.querySelector('.memory-lb-media-wrap');
    this._lbCaptionInput = this.lightboxEl.querySelector('.memory-lb-caption-input');

    this.hostEl.appendChild(this.stageEl);
    this.hostEl.appendChild(this.lightboxEl);
  }

  _bindEvents() {
    this._onLbCloseClick = (e) => {
      e.stopPropagation();
      this.closeLightbox();
    };
    this._onLbPrevClick = (e) => {
      e.stopPropagation();
      this._stepLightbox(-1);
    };
    this._onLbNextClick = (e) => {
      e.stopPropagation();
      this._stepLightbox(1);
    };
    this._onLbBackdropClick = (e) => {
      e.stopPropagation();
      if (e.target === this.lightboxEl) {
        this.closeLightbox();
      }
    };
    this._onLbPointerDown = (e) => {
      e.stopPropagation();
    };
    this._onLbCaptionInput = () => {
      const item = this.items[this.lightboxIndex];
      if (!item) return;
      this.updateCaption(item.id, this._lbCaptionInput.value);
    };
    this._onKeyDown = (e) => {
      if (!this.isLightboxOpen) return;
      const inCaptionInput = document.activeElement === this._lbCaptionInput;

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.closeLightbox();
        return;
      }

      if (inCaptionInput) {
        if (e.key === 'Enter') {
          this._lbCaptionInput.blur();
        }
        e.stopPropagation();
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        this._stepLightbox(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        this._stepLightbox(1);
      } else if (e.key === ' ') {
        e.stopPropagation();
      }
    };

    this._onResize = () => {
      this._layoutCards(this._driftClock);
    };

    this._lbCloseBtn.addEventListener('click', this._onLbCloseClick);
    this._lbPrevBtn.addEventListener('click', this._onLbPrevClick);
    this._lbNextBtn.addEventListener('click', this._onLbNextClick);
    this.lightboxEl.addEventListener('click', this._onLbBackdropClick);
    this.lightboxEl.addEventListener('pointerdown', this._onLbPointerDown);
    this.lightboxEl.addEventListener('mousedown', this._onLbPointerDown);
    this._lbCaptionInput.addEventListener('input', this._onLbCaptionInput);
    window.addEventListener('keydown', this._onKeyDown, true);
    window.addEventListener('resize', this._onResize);
  }

  /**
   * Adds multiple local image/* and video/* files to the floating gallery.
   * @param {FileList | File[]} fileList
   */
  addFiles(fileList) {
    const files = Array.from(fileList || []);
    const added = [];

    for (const file of files) {
      const type = detectItemType(file);
      if (!type) continue;

      const url = URL.createObjectURL(file);
      this._objectUrls.add(url);

      const seq = this._nextSeq++;
      const item = {
        id: `mem-${seq}-${Math.random().toString(36).slice(2, 7)}`,
        type,
        url,
        name: file.name || `memory-${seq}`,
        caption: stripExtension(file.name),
        dateLabel: `2026 回忆 #${seq}`,
      };
      this.items.push(item);
      this._mountCard(item);
      added.push({ ...item });
    }

    if (added.length > 0) {
      this._layoutCards(this._driftClock);
      this._emitCountChange();
    }
    return added;
  }

  /**
   * Loads the 16 curated AI memory photos (/ai-memories/mem_01..mem_16.jpg) into the gallery.
   * Replaces any previous default AI or corporate demo entries without duplicating them.
   */
  loadAiMemories() {
    const kept = [];
    for (const item of this.items) {
      if (item.isDefaultAi || item.isCorporateDemo) {
        this._unmountCard(item.id);
        if (this._hoveredId === item.id) {
          this._hoveredId = null;
        }
      } else {
        kept.push(item);
      }
    }
    this.items = kept;

    const added = [];
    for (let i = 0; i < DEFAULT_AI_MEMORIES.length; i++) {
      const spec = DEFAULT_AI_MEMORIES[i];
      const seq = this._nextSeq++;
      const item = {
        id: `mem-ai-${seq}-${i + 1}`,
        type: 'image',
        url: spec.url,
        name: `mem_${String(i + 1).padStart(2, '0')}.jpg`,
        caption: spec.caption,
        dateLabel: spec.dateLabel,
        isDefaultAi: true,
      };
      this.items.push(item);
      this._mountCard(item);
      added.push({ ...item });
    }

    if (added.length > 0) {
      this._layoutCards(this._driftClock);
      this._emitCountChange();
    }
    return added;
  }

  /**
   * Loads corporate milestone / team honor slides into the gallery.
   * Clears previous default AI or corporate demo items (or all items when replaceAll is true).
   * @param {Array<object>} [cards]
   * @param {{ replaceAll?: boolean }} [options]
   */
  loadCorporateItems(cards = [], options = {}) {
    const replaceAll = Boolean(options && options.replaceAll);
    if (this.isLightboxOpen) {
      this.closeLightbox();
    }

    const kept = [];
    for (const item of this.items) {
      if (replaceAll || item.isDefaultAi || item.isCorporateDemo) {
        this._unmountCard(item.id);
        if (replaceAll) {
          this._revokeUrlIfOwned(item.url);
        }
        if (this._hoveredId === item.id) {
          this._hoveredId = null;
        }
      } else {
        kept.push(item);
      }
    }
    this.items = kept;

    const list = Array.isArray(cards) ? cards : [];
    const added = [];
    for (let i = 0; i < list.length; i++) {
      const spec = list[i];
      if (!spec || !spec.url) continue;
      const seq = this._nextSeq++;
      const item = {
        id: spec.id || `mem-corp-${seq}-${i + 1}`,
        type: spec.type === 'video' ? 'video' : 'image',
        url: spec.url,
        name: spec.name || `corp_${String(i + 1).padStart(2, '0')}.png`,
        caption: spec.caption ?? spec.milestoneTitle ?? '企业里程碑',
        dateLabel: spec.dateLabel ?? '',
        milestoneTitle: spec.milestoneTitle ?? spec.caption ?? '',
        milestoneDesc: spec.milestoneDesc ?? '',
        isCustomPhoto: Boolean(spec.isCustomPhoto),
        isCorporateDemo: spec.isCorporateDemo !== undefined ? Boolean(spec.isCorporateDemo) : true,
      };
      this.items.push(item);
      this._mountCard(item);
      added.push({ ...item });
    }

    if (this.items.length === 0) {
      this._syncSkyProjector(null, 0);
    } else {
      this._layoutCards(this._driftClock);
    }
    this._emitCountChange();
    return added;
  }

  /**
   * Removes all corporate demo milestone cards while preserving user-uploaded items.
   */
  clearCorporateItems() {
    let removedAny = false;
    const kept = [];
    for (const item of this.items) {
      if (item.isCorporateDemo) {
        removedAny = true;
        this._unmountCard(item.id);
        if (this._hoveredId === item.id) {
          this._hoveredId = null;
        }
      } else {
        kept.push(item);
      }
    }
    if (!removedAny) return false;

    this.items = kept;
    if (this.isLightboxOpen) {
      this.closeLightbox();
    }
    if (this.items.length === 0) {
      this._syncSkyProjector(null, 0);
    } else {
      this._layoutCards(this._driftClock);
    }
    this._emitCountChange();
    return true;
  }

  /**
   * Generates 5 Canvas-rendered starry New Year postcard images for instant preview.
   */
  addDemoMemories() {
    const added = [];
    for (let i = 0; i < DEMO_CARDS.length; i++) {
      const spec = DEMO_CARDS[i];
      const seq = this._nextSeq++;
      const item = {
        id: `mem-demo-${seq}-${i}`,
        type: 'image',
        url: renderDemoPostcardDataUrl(spec, i),
        name: `${spec.caption}.png`,
        caption: spec.caption,
        dateLabel: spec.dateLabel,
      };
      this.items.push(item);
      this._mountCard(item);
      added.push({ ...item });
    }

    if (added.length > 0) {
      this._layoutCards(this._driftClock);
      this._emitCountChange();
    }
    return added;
  }

  /**
   * Removes an item by ID.
   * @param {string} id
   */
  removeItem(id) {
    const idx = this.items.findIndex((it) => it.id === id);
    if (idx === -1) return false;

    const [removed] = this.items.splice(idx, 1);
    this._unmountCard(removed.id);
    this._revokeUrlIfOwned(removed.url);

    if (this._hoveredId === removed.id) {
      this._hoveredId = null;
    }

    if (this.isLightboxOpen) {
      if (this.items.length === 0) {
        this.closeLightbox();
      } else if (idx === this.lightboxIndex) {
        this.openLightbox(Math.min(idx, this.items.length - 1));
      } else if (idx < this.lightboxIndex) {
        this.lightboxIndex -= 1;
        this._updateLightboxChrome();
      } else {
        this._updateLightboxChrome();
      }
    }

    if (this.items.length === 0) {
      this._syncSkyProjector(null, 0);
    } else {
      this._layoutCards(this._driftClock);
    }
    this._emitCountChange();
    return true;
  }

  /**
   * Clears all memories and revokes their object URLs.
   */
  clearAll() {
    if (this.isLightboxOpen) {
      this.closeLightbox();
    }
    for (const item of this.items) {
      this._unmountCard(item.id);
      this._revokeUrlIfOwned(item.url);
    }
    this.items = [];
    this._hoveredId = null;
    this._syncSkyProjector(null, 0);
    this._emitCountChange();
  }

  /**
   * Updates an item's caption in state, card DOM, and active lightbox.
   * @param {string} id
   * @param {string} caption
   */
  updateCaption(id, caption) {
    const item = this.items.find((it) => it.id === id);
    if (!item) return false;

    const nextCaption = String(caption ?? '').slice(0, 48);
    item.caption = nextCaption;

    const entry = this._cardEls.get(id);
    if (entry) {
      entry.captionEl.textContent = nextCaption || '未命名回忆';
    }

    if (this.isLightboxOpen && this.items[this.lightboxIndex]?.id === id) {
      if (this._lbCaptionInput.value !== nextCaption) {
        this._lbCaptionInput.value = nextCaption;
      }
    }

    this._emitCountChange();
    return true;
  }

  /**
   * Returns a shallow copy of all gallery items.
   */
  getItems() {
    return this.items.map((item) => ({ ...item }));
  }

  /**
   * Sets display mode: 'drift' | 'ribbon' | 'hidden'.
   * @param {'drift' | 'ribbon' | 'hidden'} mode
   */
  setMode(mode) {
    if (mode !== 'drift' && mode !== 'ribbon' && mode !== 'hidden') {
      return this.mode;
    }
    this.mode = mode;

    this.stageEl.classList.remove('mode-drift', 'mode-ribbon', 'is-hidden-mode');
    if (mode === 'hidden') {
      this._hoveredId = null;
      this.stageEl.classList.add('is-hidden-mode');
      this._syncCardVideosPlayState(true);
      this._syncSkyProjector(null, 0);
    } else {
      this.stageEl.classList.add(`mode-${mode}`);
      if (mode === 'ribbon') {
        this._choreoOpacity = this._hoveredId !== null ? 0.98 : 0.94;
        this._projectorOpacity = this.profileMode === 'corporate' ? 0.58 * this._choreoOpacity : 0.28;
      } else {
        const { stageOpacity, projectorOpacity } = this._evaluateChoreoOpacity(this._lastShowTime);
        this._choreoOpacity = stageOpacity;
        this._projectorOpacity = projectorOpacity;
      }
      this._syncCardVideosPlayState(this._lastWasFrozen);
      this._layoutCards(this._driftClock);
    }

    return this.mode;
  }

  /**
   * Switches gallery profile between 'couple' (default) and 'corporate' modes.
   * @param {'couple' | 'corporate'} mode
   */
  setProfileMode(mode) {
    this.profileMode = mode === 'corporate' ? 'corporate' : 'couple';
    this.stageEl.classList.toggle('is-corporate-mode', this.profileMode === 'corporate');

    if (this.mode !== 'hidden' && !this.uiHidden && this.items.length > 0) {
      if (this.mode === 'ribbon') {
        this._choreoOpacity = this._hoveredId !== null ? 0.98 : 0.94;
        this._projectorOpacity = this.profileMode === 'corporate' ? 0.58 * this._choreoOpacity : 0.28;
      } else {
        const { stageOpacity, projectorOpacity } = this._evaluateChoreoOpacity(this._lastShowTime);
        this._choreoOpacity = stageOpacity;
        this._projectorOpacity = projectorOpacity;
      }
      this._layoutCards(this._driftClock);
    } else {
      this._syncSkyProjector(null, 0);
    }

    return this.profileMode;
  }

  /**
   * Hides or restores the floating gallery overlay (respects H key / ?capture=1).
   * @param {boolean} hidden
   */
  setUiHidden(hidden) {
    this.uiHidden = Boolean(hidden);
    this.stageEl.classList.toggle('is-ui-hidden', this.uiHidden);
    if (this.uiHidden) {
      this._hoveredId = null;
      this._syncSkyProjector(null, 0);
    }
  }

  _evaluateChoreoOpacity(showTime) {
    const st = Number.isFinite(showTime) ? showTime : 0;

    if (this.profileMode === 'corporate') {
      // Opening, Logo, KPI Metrics (0.0s - 23.6s) & 2027 Finale (> 50.2s): unobstructed sky
      if (st < 23.6 || st > 50.2) {
        return { stageOpacity: 0.0, projectorOpacity: 0.0 };
      }

      // Act 4 Milestones (23.6s - 40.4s) & Act 5 Team & Honors (39.8s - 50.2s)
      const fadeIn = smoothstep(23.6, 24.4, st);
      const fadeOut = 1.0 - smoothstep(49.2, 50.2, st);
      const choreo = fadeIn * fadeOut;

      const projEdge =
        st >= 24.0 && st <= 49.6
          ? 1.0
          : smoothstep(23.6, 24.0, st) * (1.0 - smoothstep(49.6, 50.2, st));

      return {
        stageOpacity: choreo,
        projectorOpacity: 0.58 * choreo * projEdge,
      };
    }

    // Opening (0.0s - 4.5s): gently visible (0.88), fading smoothly out 4.2s -> 4.75s before 2027
    if (st < 4.75) {
      const fadeOut = st <= 4.2 ? 1.0 : 1.0 - smoothstep(4.2, 4.75, st);
      return {
        stageOpacity: 0.88 * fadeOut,
        projectorOpacity: 0.36 * fadeOut,
      };
    }

    // 2027 Zero-Hour (4.75s - 7.75s) & Lambs (7.75s - 11.6s): hidden so centerpiece owns the sky
    if (st < 11.6) {
      return { stageOpacity: 0.0, projectorOpacity: 0.0 };
    }

    // Act 5 Starlight Cinema (11.6s - 19.9s): full hero showcase below unobstructed sky projection
    if (st <= 19.9) {
      const fadeIn = smoothstep(11.6, 12.3, st);
      const fadeOut = 1.0 - smoothstep(19.2, 19.9, st);
      const env = fadeIn * fadeOut;
      return {
        stageOpacity: env,
        projectorOpacity: 0.48 * env,
      };
    }

    // Willow & Grand Finale (19.9s - 32.0s): hidden so giant willow & finale stay 100% pure
    return { stageOpacity: 0.0, projectorOpacity: 0.0 };
  }

  /**
   * Advances 3D cinema filmstrip & outdoor sky projector choreography.
   * @param {number} showTime
   * @param {number} dt
   * @param {boolean} isFrozen
   * @param {{ zoom?: number, panX?: number, panY?: number, roll?: number, camOffsetX?: number, camOffsetY?: number, camOffsetZ?: number } | null} [droneCam]
   */
  update(showTime = 0, dt = 0, isFrozen = false, droneCam = null) {
    const safeDt = Number.isFinite(dt) ? Math.min(Math.max(dt, 0), 0.1) : 0;
    this._droneCam = droneCam || null;

    if (Boolean(isFrozen) !== this._lastWasFrozen) {
      this._lastWasFrozen = Boolean(isFrozen);
      this._syncCardVideosPlayState(this._lastWasFrozen || this.mode === 'hidden');
    }

    if (this.mode === 'hidden' || this.uiHidden || this.items.length === 0) {
      this._lastShowTime = showTime;
      this._syncSkyProjector(null, 0);
      return;
    }

    if (this.mode === 'ribbon') {
      this._choreoOpacity = this._hoveredId !== null ? 0.98 : 0.94;
      this._projectorOpacity = this.profileMode === 'corporate' ? 0.58 * this._choreoOpacity : 0.28;
    } else {
      const { stageOpacity, projectorOpacity } = this._evaluateChoreoOpacity(showTime);
      if (this.profileMode === 'corporate' && this._hoveredId !== null) {
        this._choreoOpacity = Math.max(stageOpacity, 0.94);
        this._projectorOpacity = Math.max(projectorOpacity, 0.58 * this._choreoOpacity);
      } else {
        this._choreoOpacity = stageOpacity;
        this._projectorOpacity = projectorOpacity;
      }
    }

    const timeDelta = Math.abs(showTime - this._lastShowTime);
    const jumped = timeDelta > 0.45 || safeDt === 0;
    if (jumped) {
      if ((timeDelta > 0.45 && timeDelta < 28) || (safeDt === 0 && showTime >= 0)) {
        this._driftClock = showTime;
      }
    } else if (!isFrozen) {
      // Gently slow while hovering so clicking a frame is effortless
      const hoverFactor = this._hoveredId !== null ? (this.mode === 'ribbon' ? 0.0 : 0.18) : 1.0;
      this._driftClock += safeDt * hoverFactor;
    }
    this._lastShowTime = showTime;

    this._layoutCards(this._driftClock);
  }

  /**
   * Opens the cinema lightbox for the specified item index.
   * @param {number} index
   */
  openLightbox(index) {
    if (this.items.length === 0) return;
    const clampedIndex = ((index % this.items.length) + this.items.length) % this.items.length;
    const item = this.items[clampedIndex];
    if (!item) return;

    this._teardownLightboxMedia();
    this.lightboxIndex = clampedIndex;
    this.isLightboxOpen = true;

    if (item.type === 'video') {
      const video = document.createElement('video');
      video.src = item.url;
      video.controls = true;
      video.autoplay = true;
      video.playsInline = true;
      video.muted = false;
      video.volume = 1;
      video.setAttribute('playsinline', '');
      this._lbMediaWrap.appendChild(video);
      video.play().catch(() => {
        // User gesture initiated click, fallback if browser policy blocks unmuted playback.
      });
    } else {
      const img = document.createElement('img');
      img.src = item.url;
      img.alt = item.caption || item.name || '跨年回忆照片';
      this._lbMediaWrap.appendChild(img);
    }

    this._updateLightboxChrome();
    this.lightboxEl.classList.add('is-open');
    this.lightboxEl.setAttribute('aria-hidden', 'false');

    if (this.onLightboxOpen) {
      this.onLightboxOpen({ item: { ...item }, index: clampedIndex });
    }
  }

  /**
   * Closes the cinema lightbox and pauses any playing lightbox video.
   */
  closeLightbox() {
    if (!this.isLightboxOpen) return;

    this._teardownLightboxMedia();
    this.isLightboxOpen = false;
    this.lightboxIndex = -1;
    this.lightboxEl.classList.remove('is-open');
    this.lightboxEl.setAttribute('aria-hidden', 'true');

    if (this.onLightboxClose) {
      this.onLightboxClose();
    }
  }

  /**
   * Cleans up DOM nodes, event listeners, and all blob object URLs.
   */
  dispose() {
    this.closeLightbox();

    this._lbCloseBtn.removeEventListener('click', this._onLbCloseClick);
    this._lbPrevBtn.removeEventListener('click', this._onLbPrevClick);
    this._lbNextBtn.removeEventListener('click', this._onLbNextClick);
    this.lightboxEl.removeEventListener('click', this._onLbBackdropClick);
    this.lightboxEl.removeEventListener('pointerdown', this._onLbPointerDown);
    this.lightboxEl.removeEventListener('mousedown', this._onLbPointerDown);
    this._lbCaptionInput.removeEventListener('input', this._onLbCaptionInput);
    window.removeEventListener('keydown', this._onKeyDown, true);
    window.removeEventListener('resize', this._onResize);

    for (const item of this.items) {
      this._unmountCard(item.id);
      this._revokeUrlIfOwned(item.url);
    }
    this.items = [];
    this._cardEls.clear();
    this._objectUrls.clear();

    if (this.stageEl && this.stageEl.parentNode) {
      this.stageEl.parentNode.removeChild(this.stageEl);
    }
    if (this.lightboxEl && this.lightboxEl.parentNode) {
      this.lightboxEl.parentNode.removeChild(this.lightboxEl);
    }
  }

  _stepLightbox(delta) {
    if (!this.isLightboxOpen || this.items.length <= 1) return;
    this.openLightbox(this.lightboxIndex + delta);
  }

  _updateLightboxChrome() {
    const total = this.items.length;
    const item = this.items[this.lightboxIndex];
    if (!item) return;

    this._lbCounterEl.textContent = `${this.lightboxIndex + 1} / ${total}`;
    this._lbDateEl.textContent = item.dateLabel || '';
    this._lbCaptionInput.value = item.caption || '';

    const hideNav = total <= 1;
    this._lbPrevBtn.classList.toggle('is-hidden', hideNav);
    this._lbNextBtn.classList.toggle('is-hidden', hideNav);
  }

  _teardownLightboxMedia() {
    const video = this._lbMediaWrap.querySelector('video');
    if (video) {
      try {
        video.pause();
        video.removeAttribute('src');
        video.load();
      } catch {
        // Ignore teardown issues on detached video.
      }
    }
    this._lbMediaWrap.innerHTML = '';
  }

  _mountCard(item) {
    const card = document.createElement('div');
    card.className = 'memory-card';
    card.dataset.memoryId = item.id;

    const mediaBox = document.createElement('div');
    mediaBox.className = 'memory-card-media';

    let videoEl = null;
    if (item.type === 'video') {
      videoEl = document.createElement('video');
      videoEl.src = item.url;
      videoEl.muted = true;
      videoEl.defaultMuted = true;
      videoEl.loop = true;
      videoEl.playsInline = true;
      videoEl.autoplay = true;
      videoEl.preload = 'metadata';
      videoEl.setAttribute('playsinline', '');
      videoEl.setAttribute('muted', '');
      mediaBox.appendChild(videoEl);

      const badge = document.createElement('span');
      badge.className = 'memory-video-badge';
      badge.textContent = '▶ 视频';
      mediaBox.appendChild(badge);

      if (!this._lastWasFrozen && this.mode !== 'hidden') {
        videoEl.play().catch(() => {});
      }
    } else {
      const img = document.createElement('img');
      img.src = item.url;
      img.alt = item.caption || item.name || '回忆照片';
      img.loading = 'eager';
      mediaBox.appendChild(img);
    }

    const meta = document.createElement('div');
    meta.className = 'memory-card-meta';

    const captionEl = document.createElement('div');
    captionEl.className = 'memory-card-caption';
    captionEl.textContent = item.caption || '跨年回忆';

    const dateEl = document.createElement('div');
    dateEl.className = 'memory-card-date';
    dateEl.textContent = item.dateLabel || '';

    meta.appendChild(captionEl);
    meta.appendChild(dateEl);
    card.appendChild(mediaBox);
    card.appendChild(meta);

    const stopCanvasFire = (e) => {
      e.stopPropagation();
    };
    const onCardClick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const idx = this.items.findIndex((it) => it.id === item.id);
      if (idx !== -1) {
        this.openLightbox(idx);
      }
    };
    const onMouseEnter = () => {
      this._hoveredId = item.id;
      this._layoutCards(this._driftClock);
    };
    const onMouseLeave = () => {
      if (this._hoveredId === item.id) {
        this._hoveredId = null;
        this._layoutCards(this._driftClock);
      }
    };

    card.addEventListener('pointerdown', stopCanvasFire);
    card.addEventListener('mousedown', stopCanvasFire);
    card.addEventListener('click', onCardClick);
    card.addEventListener('mouseenter', onMouseEnter);
    card.addEventListener('mouseleave', onMouseLeave);

    this.stageEl.appendChild(card);
    this._cardEls.set(item.id, {
      el: card,
      captionEl,
      videoEl,
      cleanup: () => {
        card.removeEventListener('pointerdown', stopCanvasFire);
        card.removeEventListener('mousedown', stopCanvasFire);
        card.removeEventListener('click', onCardClick);
        card.removeEventListener('mouseenter', onMouseEnter);
        card.removeEventListener('mouseleave', onMouseLeave);
      },
    });
  }

  _unmountCard(id) {
    const entry = this._cardEls.get(id);
    if (!entry) return;
    entry.cleanup();
    if (entry.videoEl) {
      try {
        entry.videoEl.pause();
        entry.videoEl.removeAttribute('src');
        entry.videoEl.load();
      } catch {
        // Ignore cleanup errors.
      }
    }
    if (entry.el.parentNode) {
      entry.el.parentNode.removeChild(entry.el);
    }
    this._cardEls.delete(id);
  }

  _syncCardVideosPlayState(shouldPause) {
    for (const entry of this._cardEls.values()) {
      if (!entry.videoEl) continue;
      if (shouldPause) {
        entry.videoEl.pause();
      } else {
        entry.videoEl.play().catch(() => {});
      }
    }
  }

  _layoutCards(clock) {
    if (this.items.length === 0 || this.mode === 'hidden') return;

    const vw = Math.max(320, window.innerWidth || 1280);
    const vh = Math.max(320, window.innerHeight || 720);
    const cardW = Math.min(118, Math.max(88, vw * 0.076));

    if (this.mode === 'ribbon') {
      this._layoutRibbon(clock, vw, vh, cardW);
    } else {
      this._layoutDrift(clock, vw, vh, cardW);
    }
  }

  _syncSkyProjector(spotlightItem, projectorOpacity) {
    if (!this._projectorEl) return;

    const clampedOpacity = Math.min(1, Math.max(0, Number.isFinite(projectorOpacity) ? projectorOpacity : 0));
    const isMediaType = Boolean(spotlightItem && (spotlightItem.type === 'image' || spotlightItem.type === 'video'));
    const canShow = Boolean(isMediaType && spotlightItem.url && clampedOpacity > 0.005);

    if (!canShow) {
      this._projectorEl.style.opacity = '0';
      this._projectorEl.style.visibility = 'hidden';
      if (this._projVideo) {
        this._projVideo.style.opacity = '0';
        if (!this._projVideo.paused) {
          this._projVideo.pause();
        }
      }
      if (this._projMetaEl) {
        this._projMetaEl.classList.remove('is-visible');
      }
      return;
    }

    this._projectorEl.style.visibility = 'visible';
    this._projectorEl.style.opacity = clampedOpacity.toFixed(3);

    if (spotlightItem.type === 'video') {
      this._projLayerA.style.opacity = '0';
      this._projLayerB.style.opacity = '0';

      if (this._projVideo) {
        if (this._projCurrentVideoUrl !== spotlightItem.url) {
          this._projVideo.src = spotlightItem.url;
          this._projCurrentVideoUrl = spotlightItem.url;
          this._projVideo.play().catch(() => {});
        }
        this._projVideo.style.opacity = '1';
        if (clampedOpacity <= 0.01) {
          if (!this._projVideo.paused) {
            this._projVideo.pause();
          }
        } else if (this._projVideo.paused) {
          this._projVideo.play().catch(() => {});
        }
      }
    } else {
      if (this._projVideo) {
        this._projVideo.style.opacity = '0';
        if (!this._projVideo.paused) {
          this._projVideo.pause();
        }
      }

      if (spotlightItem.url !== this._projCurrentUrl) {
        const useLayerB = this._projActiveLayer === 'a';
        const nextLayer = useLayerB ? this._projLayerB : this._projLayerA;
        const prevLayer = useLayerB ? this._projLayerA : this._projLayerB;

        this._projActiveLayer = useLayerB ? 'b' : 'a';
        this._projCurrentUrl = spotlightItem.url;

        nextLayer.src = spotlightItem.url;
        nextLayer.alt = spotlightItem.caption || spotlightItem.name || '星空老电影投影';
        nextLayer.style.opacity = '1';
        prevLayer.style.opacity = '0';
      } else {
        const activeLayer = this._projActiveLayer === 'b' ? this._projLayerB : this._projLayerA;
        activeLayer.style.opacity = '1';
      }
    }

    if (this._projMetaEl) {
      const titleText = String(spotlightItem.milestoneTitle || spotlightItem.caption || '').trim();
      const showMeta = Boolean(
        spotlightItem &&
        spotlightItem.isCustomPhoto === true &&
        (spotlightItem.milestoneTitle || spotlightItem.caption) &&
        titleText
      );
      this._projMetaEl.classList.toggle('is-visible', showMeta);
      if (showMeta) {
        const dateText = String(spotlightItem.dateLabel || '').trim();
        const descText = String(spotlightItem.milestoneDesc || '').trim();
        this._projDateEl.textContent = dateText;
        this._projDateEl.style.display = dateText ? 'inline-flex' : 'none';
        this._projTitleEl.textContent = titleText;
        this._projDescEl.textContent = descText;
        this._projDescEl.style.display = descText ? 'block' : 'none';
      }
    }
  }

  _layoutDrift(clock, vw, vh, cardW) {
    const total = this.items.length;
    const stageOpacity = Math.min(1, Math.max(0, this._choreoOpacity));

    // Subtle horizontal parallax from droneCam.panX only
    const dCam = this._droneCam;
    const panX = dCam && Number.isFinite(dCam.panX) ? dCam.panX : 0;
    const parallaxX = panX * -80;

    // Miniature 35mm film-reel rail tucked cleanly along the lower shoreline (above 75% lake horizon)
    const baseY = vh * 0.755;
    const xSpread = Math.max(vw * 0.42, cardW * 4.2);
    const spacing = 0.24;
    const span = Math.max(2.4, total * spacing);
    const phase = clock * 0.14;

    let bestAbsU = Infinity;
    let spotlightIdx = -1;
    const layoutRows = new Array(total);

    for (let i = 0; i < total; i++) {
      const rawU = (((i * spacing - phase) % span) + span) % span;
      const u = rawU > span * 0.5 ? rawU - span : rawU;
      const absU = Math.abs(u);
      layoutRows[i] = { u, absU };
      if (absU < bestAbsU) {
        bestAbsU = absU;
        spotlightIdx = i;
      }
    }

    for (let i = 0; i < total; i++) {
      const item = this.items[i];
      const entry = this._cardEls.get(item.id);
      if (!entry) continue;

      const { u, absU } = layoutRows[i];
      const isHovered = this._hoveredId === item.id;
      const isSpotlight = i === spotlightIdx && absU < 0.20 && stageOpacity > 0.01;

      entry.el.classList.toggle('is-spotlight', isSpotlight);

      if (stageOpacity <= 0.005 || absU > 1.15) {
        entry.el.style.opacity = '0';
        entry.el.style.visibility = 'hidden';
        entry.el.style.pointerEvents = 'none';
        entry.el.style.zIndex = '2';
        continue;
      }

      const xCenter = vw * 0.5 + u * xSpread + parallaxX;
      const x = xCenter - cardW * 0.5;

      // Gentle 3D curved cinema rail perspective
      const zDepth = 40 - absU * absU * 180;
      const scale = isHovered ? Math.max(1.18, 1.2 - absU * 0.12) : 1.14 - absU * 0.30;
      const rotY = isHovered ? 0 : -u * 24;
      const yOffset = -absU * absU * 10;

      const cardH = entry.el.offsetHeight || cardW * 0.85;
      const y = baseY - cardH * 0.5 + yOffset;

      const curveOpacity = Math.min(1, Math.max(0, 1.0 - Math.pow(absU / 1.08, 2.2)));
      const baseOpacity = isHovered ? Math.max(0.96, curveOpacity * 0.98) : curveOpacity * 0.98;
      const opacity = baseOpacity * stageOpacity;

      if (opacity <= 0.01) {
        entry.el.style.opacity = '0';
        entry.el.style.visibility = 'hidden';
        entry.el.style.pointerEvents = 'none';
      } else {
        entry.el.style.visibility = 'visible';
        entry.el.style.pointerEvents = 'auto';
        entry.el.style.opacity = opacity.toFixed(3);
      }

      entry.el.style.zIndex = isHovered
        ? '35'
        : isSpotlight
          ? '30'
          : String(Math.max(2, Math.round(28 - absU * 22)));

      entry.el.style.transform =
        `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${zDepth.toFixed(1)}px) ` +
        `rotateY(${rotY.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
    }

    const spotlightItem = spotlightIdx !== -1 && bestAbsU < 0.32 ? this.items[spotlightIdx] : null;
    this._syncSkyProjector(spotlightItem, this._projectorOpacity);
  }

  _layoutRibbon(clock, vw, vh, cardW) {
    const total = this.items.length;
    const stride = cardW + 20;
    const minLoopSpan = vw + stride * 1.4;
    const loopSpan = Math.max(minLoopSpan, total * stride);
    const ribbonSpeed = 44;

    // Position along lower shoreline rail (y ≈ 69.5%), safely below sky projection & above waterline
    const baseY = vh * 0.755;
    let bestCenterDist = Infinity;
    let spotlightItem = null;

    for (let i = 0; i < total; i++) {
      const item = this.items[i];
      const entry = this._cardEls.get(item.id);
      if (!entry) continue;

      const rawOffset = (i * stride - clock * ribbonSpeed) % loopSpan;
      const wrapped = rawOffset < 0 ? rawOffset + loopSpan : rawOffset;
      const x = wrapped - stride * 0.7;

      const centerNormX = (x + cardW * 0.5) / vw;
      const centerDist = Math.abs(centerNormX - 0.5);
      const isHovered = this._hoveredId === item.id;
      const isSpotlight = centerDist < 0.12;

      if (centerDist < bestCenterDist) {
        bestCenterDist = centerDist;
        spotlightItem = item;
      }

      entry.el.classList.toggle('is-spotlight', isSpotlight);

      const waveY = Math.sin(centerNormX * Math.PI) * -12;
      const cardH = entry.el.offsetHeight || cardW * 0.78;
      const y = baseY - cardH * 0.5 + waveY + (isHovered ? -10 : 0);

      const rotY = isHovered ? 0 : Math.max(-18, Math.min(18, (0.5 - centerNormX) * 24));
      const scale = isHovered ? 1.14 : 0.96 + (1 - Math.min(1, centerDist * 1.6)) * 0.1;

      const fadeIn = smoothstep(-0.07, 0.09, centerNormX);
      const fadeOut = 1 - smoothstep(0.91, 1.07, centerNormX);
      const edgeAlpha = fadeIn * fadeOut;

      const opacity = isHovered ? 0.98 : edgeAlpha * this._choreoOpacity;

      if (opacity <= 0.01) {
        entry.el.style.opacity = '0';
        entry.el.style.visibility = 'hidden';
        entry.el.style.pointerEvents = 'none';
      } else {
        entry.el.style.visibility = 'visible';
        entry.el.style.pointerEvents = 'auto';
        entry.el.style.opacity = opacity.toFixed(3);
      }

      entry.el.style.zIndex = isHovered ? '35' : isSpotlight ? '30' : '12';
      entry.el.style.transform =
        `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) ` +
        `rotateY(${rotY.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
    }

    this._syncSkyProjector(spotlightItem, this._projectorOpacity);
  }

  _revokeUrlIfOwned(url) {
    if (this._objectUrls.has(url)) {
      URL.revokeObjectURL(url);
      this._objectUrls.delete(url);
    }
  }

  _emitCountChange() {
    if (this.onMediaCountChange) {
      this.onMediaCountChange(this.getItems());
    }
  }
}
