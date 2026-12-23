import * as THREE from 'three';
import { createBayEnvironment } from './environment.js';
import { FireworksEngine } from './fireworksEngine.js';
import { ShowTimeline, SHOW_DURATION, CHAPTERS, DEFAULT_SHOW_CONFIG } from './timeline.js';
import { FIREWORK_THEMES } from './themes.js';
import { createShowAudio } from './sfx.js';
import { MemoryGallery } from './memoryGallery.js';
import { BackgroundMediaController, BG_PRESETS } from './bgMedia.js';
import { SkyLanternsField } from './skyLanterns.js';
import { evaluateDroneCamera } from './droneCamera.js';
import {
  CORPORATE_DURATION,
  CORPORATE_CHAPTERS,
  CORPORATE_INDUSTRY_PRESETS,
  getCorporatePreset,
  getDefaultCorporateConfig,
  generateCorporateMilestoneCards,
} from './profiles/corporate.js';

const params = new URLSearchParams(window.location.search);
const isCapture = params.get('capture') === '1';
const isAutostart = isCapture || params.get('autostart') === '1';

const CHAPTER_SHORT_LABELS = {
  opening: '① 开场 0s',
  logo: '② Logo 6s',
  metrics: '③ 年度数据 12s',
  milestones: '④ 大事记 24s',
  team: '⑤ 团队荣誉 40s',
  future: '⑥ 展望2027 50s',
};

function parseHexParam(val, fallback) {
  if (!val) return fallback;
  const clean = String(val).trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(clean) || /^[0-9a-fA-F]{3}$/.test(clean)) {
    return `#${clean}`;
  }
  return fallback;
}

function parseBoolParam(val, fallback) {
  if (val == null) return fallback;
  const clean = String(val).trim().toLowerCase();
  if (clean === '1' || clean === 'true') return true;
  if (clean === '0' || clean === 'false') return false;
  return fallback;
}

function parseMetricValueInput(rawVal, prevMetric = {}) {
  const trimmed = String(rawVal ?? '').trim();
  if (!trimmed) {
    return {
      ...prevMetric,
      valueText: '',
    };
  }
  const match = trimmed.match(/^([^\d.\-]*?)(\d[\d,]*(?:\.\d+)?)(.*)$/);
  if (match) {
    const prefix = match[1] ?? '';
    const numClean = match[2].replace(/,/g, '');
    const targetNum = Number(numClean);
    const dotIdx = numClean.indexOf('.');
    const decimals = dotIdx >= 0 ? Math.min(4, numClean.length - dotIdx - 1) : 0;
    const suffix = match[3] ?? '';
    if (Number.isFinite(targetNum)) {
      return {
        ...prevMetric,
        targetNum,
        decimals,
        prefix,
        suffix,
        valueText: trimmed,
      };
    }
  }
  return {
    ...prevMetric,
    valueText: trimmed,
  };
}

function formatMetricDisplay(metric) {
  if (typeof metric?.valueText === 'string' && metric.valueText.trim()) {
    return metric.valueText.trim();
  }
  const rawNum = Number(metric?.targetNum);
  if (!Number.isFinite(rawNum)) return '';
  const dec = Math.max(0, Math.min(4, Number(metric?.decimals ?? 0) | 0));
  const numStr = dec > 0 ? rawNum.toFixed(dec) : Math.round(rawNum).toLocaleString('en-US');
  return `${metric?.prefix ?? ''}${numStr}${metric?.suffix ?? ''}`;
}

function normalizeMetricItem(raw, fallback = {}) {
  const base = {
    label: String(raw?.label ?? fallback?.label ?? '').trim(),
    sub: String(raw?.sub ?? fallback?.sub ?? '').trim(),
    targetNum: Number.isFinite(Number(raw?.targetNum)) ? Number(raw.targetNum) : (fallback?.targetNum ?? 0),
    decimals: Number.isFinite(Number(raw?.decimals)) ? Number(raw.decimals) : (fallback?.decimals ?? 0),
    prefix: raw?.prefix ?? fallback?.prefix ?? '',
    suffix: raw?.suffix ?? fallback?.suffix ?? '',
    valueText: typeof raw?.valueText === 'string' ? raw.valueText : '',
  };
  if (base.valueText.trim()) {
    return {
      ...parseMetricValueInput(base.valueText, base),
      label: base.label,
      sub: base.sub,
    };
  }
  base.valueText = formatMetricDisplay(base);
  return base;
}

function normalizeMilestonesList(rawList, preset) {
  const source = Array.isArray(rawList) && rawList.length > 0
    ? rawList
    : (preset?.milestones ?? []);
  return source.map((m) => ({
    month: String(m?.month ?? '').trim(),
    title: String(m?.title ?? '').trim(),
    desc: String(m?.desc ?? '').trim(),
    accent: m?.accent || preset?.accentHex || '#38bdf8',
    customImageUrl: typeof m?.customImageUrl === 'string' && m.customImageUrl.trim()
      ? m.customImageUrl.trim()
      : null,
    mediaType: m?.mediaType === 'video' ? 'video' : 'image',
  }));
}

function cloneMetrics(list) {
  return (Array.isArray(list) ? list : []).map((m) => ({ ...m }));
}

function cloneMilestones(list) {
  return (Array.isArray(list) ? list : []).map((m) => ({
    ...m,
    mediaType: m?.mediaType === 'video' ? 'video' : 'image',
  }));
}

function buildCorporateConfigFromPreset(industryId = 'tech') {
  const preset = getCorporatePreset(industryId);
  const base = getDefaultCorporateConfig(preset.id);
  return {
    ...base,
    mode: 'corporate',
    industry: preset.id,
    showLogo: base.showLogo !== false,
    customLogoDataUrl: null,
    milestonesTitle: base.milestonesTitle ?? '2026 · 年度大事记',
    milestonesSub: base.milestonesSub ?? base.companyName ?? preset.companyName,
    metrics: (base.metrics || preset.metrics).slice(0, 8).map((m) => normalizeMetricItem(m, m)),
    milestones: normalizeMilestonesList(base.milestones || preset.milestones, preset),
    showLanterns: false,
  };
}

function parseInitialConfig(searchParams) {
  const rawIndustry = (searchParams.get('industry') || 'tech').trim().toLowerCase();
  const industry = CORPORATE_INDUSTRY_PRESETS[rawIndustry] ? rawIndustry : 'tech';
  const cfg = buildCorporateConfigFromPreset(industry);

  if (searchParams.has('company')) {
    cfg.companyName = searchParams.get('company').trim().slice(0, 20);
    cfg.milestonesSub = cfg.companyName;
  }
  if (searchParams.has('opening')) {
    cfg.openingTitle = searchParams.get('opening').trim().slice(0, 20);
  }
  if (searchParams.has('team')) {
    cfg.teamTitle = searchParams.get('team').trim().slice(0, 18);
  }
  if (searchParams.has('future')) {
    cfg.futureTitle = searchParams.get('future').trim().slice(0, 18);
  }
  if (searchParams.has('slogan')) {
    cfg.slogan = searchParams.get('slogan').trim().slice(0, 22);
  }

  const hasAnyCustomColor =
    searchParams.has('primary') || searchParams.has('secondary') || searchParams.has('accent');
  if (searchParams.has('primary')) {
    cfg.primaryHex = parseHexParam(searchParams.get('primary'), cfg.primaryHex);
  }
  if (searchParams.has('secondary')) {
    cfg.secondaryHex = parseHexParam(searchParams.get('secondary'), cfg.secondaryHex);
  }
  if (searchParams.has('accent')) {
    cfg.accentHex = parseHexParam(searchParams.get('accent'), cfg.accentHex);
  }
  if (searchParams.has('theme')) {
    const t = searchParams.get('theme').trim();
    if (t === 'custom' || FIREWORK_THEMES[t]) {
      cfg.theme = t;
    }
  } else if (hasAnyCustomColor) {
    cfg.theme = 'custom';
  }
  if (searchParams.has('lanterns')) {
    cfg.showLanterns = parseBoolParam(searchParams.get('lanterns'), false);
  }
  return cfg;
}

const initialConfig = parseInitialConfig(params);

// Core DOM elements
const container = document.getElementById('canvas-container');
const startOverlay = document.getElementById('start-overlay');
const btnStartShow = document.getElementById('btn-start-show');
const btnPlay = document.getElementById('btn-play');
const btnReplay = document.getElementById('btn-replay');
const btnFreeze = document.getElementById('btn-freeze');
const btnMute = document.getElementById('btn-mute');
const btnDronePreview = document.getElementById('btn-drone-preview');
const dronePhasePill = document.getElementById('drone-phase-pill');
const btnCustomize = document.getElementById('btn-customize');
const slider = document.getElementById('timeline-slider');
const timeLabel = document.getElementById('time-label');
const hudChaptersContainer = document.querySelector('.hud-chapters');
let chapterButtons = Array.from(document.querySelectorAll('.chapter-btn[data-time]'));

// Customizer drawer elements
const drawer = document.getElementById('customizer-drawer');
const btnCloseCustomizer = document.getElementById('btn-close-customizer');
const btnExportJson = document.getElementById('btn-export-json');
const btnImportJson = document.getElementById('btn-import-json');
const inputImportJson = document.getElementById('input-import-json');
const industryChips = Array.from(document.querySelectorAll('.industry-chip[data-industry]'));

const inputCompany = document.getElementById('input-company');
const toggleShowLogo = document.getElementById('toggle-show-logo');
const btnUploadLogo = document.getElementById('btn-upload-logo');
const btnClearLogo = document.getElementById('btn-clear-logo');
const inputCorpLogo = document.getElementById('input-corp-logo');
const corpLogoStatus = document.getElementById('corp-logo-status');

const inputOpeningTitle = document.getElementById('input-opening-title');
const inputOpeningSub = document.getElementById('input-opening-sub');
const inputMilestonesTitle = document.getElementById('input-milestones-title');
const inputMilestonesSub = document.getElementById('input-milestones-sub');
const inputTeamTitle = document.getElementById('input-team-title');
const inputTeamSub = document.getElementById('input-team-sub');
const inputFutureTitle = document.getElementById('input-future-title');
const inputSlogan = document.getElementById('input-slogan');

const btnAddMetric = document.getElementById('btn-add-metric');
const corpMetricsList = document.getElementById('corp-metrics-list');

const btnAddMilestone = document.getElementById('btn-add-milestone');
const memoryModeChips = Array.from(document.querySelectorAll('.memory-mode-chip[data-mode]'));
const corpMilestonesList = document.getElementById('corp-milestones-list');

const themeChips = Array.from(document.querySelectorAll('.theme-chip[data-theme]'));
const customColorsRow = document.getElementById('custom-colors-row');
const inputColorPrimary = document.getElementById('input-color-primary');
const inputColorSecondary = document.getElementById('input-color-secondary');
const inputColorAccent = document.getElementById('input-color-accent');
const dotCustomPrimary = document.getElementById('dot-custom-primary');
const dotCustomSecondary = document.getElementById('dot-custom-secondary');
const dotCustomAccent = document.getElementById('dot-custom-accent');

const btnUploadBg = document.getElementById('btn-upload-bg');
const btnClearBg = document.getElementById('btn-clear-bg');
const inputBgMedia = document.getElementById('input-bg-media');
const bgMediaStatus = document.getElementById('bg-media-status');
const bgPresetChips = Array.from(document.querySelectorAll('.bg-preset-chip[data-bg-preset]'));
const bgModeChips = Array.from(document.querySelectorAll('.bg-mode-chip[data-bg-mode]'));
const inputBgDim = document.getElementById('input-bg-dim');
const bgDimLabel = document.getElementById('bg-dim-label');
const toggleLanterns = document.getElementById('toggle-lanterns');
const toggleDroneCam = document.getElementById('toggle-drone-cam');
const btnLaunchLantern = document.getElementById('btn-launch-lantern');

const btnApplyCustom = document.getElementById('btn-apply-custom');
const btnCopyLink = document.getElementById('btn-copy-link');
const btnResetCustom = document.getElementById('btn-reset-custom');
const copyToast = document.getElementById('copy-toast');

let width = Math.max(1, window.innerWidth);
let height = Math.max(1, window.innerHeight);

function resolveDpr() {
  const forced = parseFloat(params.get('dpr'));
  if (Number.isFinite(forced) && forced > 0) return Math.min(forced, 4);
  const native = window.devicePixelRatio || 1;
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  return Math.min(coarse ? native : Math.max(native, 1.5), 2);
}
let dpr = resolveDpr();

const renderer = new THREE.WebGLRenderer({
  antialias: false,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
});
renderer.autoClear = false;
renderer.setPixelRatio(dpr);
renderer.setSize(width, height, false);
container.appendChild(renderer.domElement);

const env = createBayEnvironment(renderer, width, height, dpr);
const sfx = createShowAudio({ src: '/bgm.mp3', headless: isCapture });
const engine = new FireworksEngine({ aspect: width / height });
const timeline = new ShowTimeline(engine, sfx, initialConfig);
const bgMedia = new BackgroundMediaController();
const lanterns = new SkyLanternsField({ aspect: width / height, count: 110 });

const initialLanternsEnabled = parseBoolParam(params.get('lanterns'), false);
lanterns.setEnabled(initialLanternsEnabled);
if (toggleLanterns) {
  toggleLanterns.checked = initialLanternsEnabled;
}

let droneEnabled = params.get('drone') !== '0';
let dronePreviewActive = false;
if (toggleDroneCam) {
  toggleDroneCam.checked = droneEnabled;
}

const memoryGallery = new MemoryGallery({
  hostEl: document.body,
  onLightboxOpen: ({ item }) => {
    if (item?.type === 'video') sfx.setVolume(0.14);
  },
  onLightboxClose: () => {
    sfx.setVolume(0.85);
  },
});
memoryGallery.setProfileMode('corporate');

if (isCapture && params.get('showGallery') !== '1') {
  memoryGallery.setUiHidden(true);
}

engine.setAudioCallbacks({
  onLaunch: (pan) => sfx.playProceduralLaunch(pan),
  onBoom: (intensity, pan) => sfx.playProceduralBoom(intensity, pan),
});

let hasStarted = isAutostart;
let isFrozen = false;
let ambientTime = 0;
let isScrubbing = false;
let toastTimer = null;
let milestoneSyncTimer = null;

// Draft editing state synced with timeline.config
let currentCustomLogoDataUrl = initialConfig.customLogoDataUrl || null;
let draftMetrics = cloneMetrics(initialConfig.metrics);
let draftMilestones = cloneMilestones(initialConfig.milestones);
let latestGeneratedPreviews = [];
const milestoneVideoObjectUrls = new Set();

function pruneUnusedMilestoneObjectUrls() {
  const activeUrls = new Set(
    draftMilestones.map((item) => item?.customImageUrl).filter(Boolean)
  );
  for (const url of milestoneVideoObjectUrls) {
    if (!activeUrls.has(url)) {
      URL.revokeObjectURL(url);
      milestoneVideoObjectUrls.delete(url);
    }
  }
}

function getShowDuration() {
  return typeof timeline.getDuration === 'function'
    ? timeline.getDuration()
    : (timeline.duration || CORPORATE_DURATION || SHOW_DURATION);
}

function getShowChapters() {
  const ch = typeof timeline.getChapters === 'function'
    ? timeline.getChapters()
    : (CHAPTERS || CORPORATE_CHAPTERS);
  return Array.isArray(ch) && ch.length > 0 ? ch : CORPORATE_CHAPTERS;
}

function evalDroneCam(t) {
  return evaluateDroneCamera(t, droneEnabled, 'corporate');
}

function loadCorporateMilestonesToGallery(milestonesList, cfg) {
  const preset = getCorporatePreset(cfg?.industry || 'tech');
  const list = normalizeMilestonesList(milestonesList, preset);
  const customPreset = {
    ...preset,
    companyName: cfg?.companyName ?? '',
    primaryHex: cfg?.primaryHex || preset.primaryHex,
    secondaryHex: cfg?.secondaryHex || preset.secondaryHex,
    accentHex: cfg?.accentHex || preset.accentHex,
    milestones: list,
  };
  const cards = generateCorporateMilestoneCards(customPreset, cfg?.companyName ?? '');
  latestGeneratedPreviews = cards.map((c) => c.url);

  for (let i = 0; i < cards.length; i++) {
    const m = list[i];
    if (m?.customImageUrl) {
      cards[i].url = m.customImageUrl;
    }
    cards[i].type = m?.mediaType === 'video' && m?.customImageUrl ? 'video' : 'image';
    cards[i].isCustomPhoto = Boolean(m?.customImageUrl);
    cards[i].dateLabel = m?.month ?? cards[i].dateLabel;
    cards[i].milestoneTitle = m?.title ?? cards[i].milestoneTitle;
    cards[i].milestoneDesc = m?.desc ?? cards[i].milestoneDesc;
    cards[i].caption = [m?.month, m?.title].filter(Boolean).join(' · ') || '企业里程碑';
    cards[i].name = [m?.month, m?.title].filter(Boolean).join(' ') || `milestone_${i + 1}`;
  }

  memoryGallery.loadCorporateItems(cards, { replaceAll: true });
  memoryGallery.update(timeline.time, 0, isFrozen, evalDroneCam(timeline.time));
  return cards;
}

function renderChapterButtons() {
  const chapters = getShowChapters();
  const duration = getShowDuration();
  if (slider) {
    slider.max = String(duration);
  }
  if (!hudChaptersContainer) return;
  hudChaptersContainer.innerHTML = '';
  const nextBtns = [];
  for (const ch of chapters) {
    const btn = document.createElement('button');
    btn.className = 'chapter-btn';
    btn.type = 'button';
    btn.dataset.time = String(ch.start);
    btn.dataset.chapterId = ch.id;
    btn.textContent = CHAPTER_SHORT_LABELS[ch.id] || ch.label;
    btn.addEventListener('click', () => {
      btn.blur();
      if (!timeline.playing) timeline.play();
      jumpToTime(ch.start);
    });
    hudChaptersContainer.appendChild(btn);
    nextBtns.push(btn);
  }
  chapterButtons = nextBtns;
}

if (!isAutostart) {
  timeline.pause();
} else if (startOverlay) {
  startOverlay.classList.add('is-hidden');
}

if (isCapture) {
  timeline.pause();
}

function formatSec(sec) {
  const s = Math.max(0, Math.floor(sec + 0.0001));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function syncHud() {
  if (isCapture) return;
  const t = timeline.time;
  const duration = getShowDuration();
  if (!isScrubbing && slider) {
    slider.value = t.toFixed(2);
  }
  if (timeLabel) {
    timeLabel.textContent = `${formatSec(t)} / ${formatSec(duration)}`;
  }
  if (btnPlay) {
    btnPlay.textContent = timeline.playing ? '暂停' : '播放';
    btnPlay.classList.toggle('active', timeline.playing && !isFrozen);
  }
  if (btnFreeze) {
    btnFreeze.classList.toggle('active', isFrozen);
    btnFreeze.textContent = isFrozen ? 'P 解除定格' : 'P 定格鉴赏';
  }
  if (btnMute) {
    btnMute.textContent = sfx.muted ? '音乐: 关' : '音乐: 开';
    btnMute.classList.toggle('active', !sfx.muted);
  }

  const curChapter = timeline.getCurrentChapter();
  for (const btn of chapterButtons) {
    btn.classList.toggle('active', Boolean(curChapter && btn.dataset.chapterId === curChapter.id));
  }
}

function showCopyToast(text = '已更新配置！') {
  if (!copyToast) return;
  copyToast.textContent = text;
  copyToast.classList.add('visible');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    copyToast.classList.remove('visible');
  }, 2500);
}

function renderCorporateMetricsList() {
  if (!corpMetricsList) return;
  if (draftMetrics.length === 0) {
    const fallback = getCorporatePreset(timeline.getConfig()?.industry || 'tech').metrics[0];
    draftMetrics = [normalizeMetricItem(fallback, fallback)];
  }
  corpMetricsList.innerHTML = '';

  draftMetrics.forEach((metric, idx) => {
    const card = document.createElement('div');
    card.className = 'corp-metric-card';
    card.dataset.metricIndex = String(idx);

    const topRow = document.createElement('div');
    topRow.className = 'corp-metric-top';

    const labelInput = document.createElement('input');
    labelInput.type = 'text';
    labelInput.className = 'drawer-input corp-metric-label';
    labelInput.maxLength = 16;
    labelInput.placeholder = `指标 ${idx + 1} 名称`;
    labelInput.value = metric.label ?? '';
    labelInput.setAttribute('aria-label', `核心数据 ${idx + 1} 名称`);
    labelInput.addEventListener('input', () => {
      draftMetrics[idx].label = labelInput.value;
    });

    const valInput = document.createElement('input');
    valInput.type = 'text';
    valInput.className = 'drawer-input corp-metric-value';
    valInput.maxLength = 18;
    valInput.placeholder = '核心数值 (如 12.8 亿)';
    valInput.value = formatMetricDisplay(metric);
    valInput.setAttribute('aria-label', `核心数据 ${idx + 1} 数值`);
    valInput.addEventListener('input', () => {
      const parsed = parseMetricValueInput(valInput.value, draftMetrics[idx]);
      draftMetrics[idx] = {
        ...parsed,
        label: labelInput.value,
        sub: subInput.value,
      };
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'corp-item-del';
    delBtn.title = '删除此指标';
    delBtn.textContent = '×';
    delBtn.addEventListener('click', () => {
      if (draftMetrics.length <= 1) {
        showCopyToast('至少保留 1 项核心指标');
        return;
      }
      draftMetrics.splice(idx, 1);
      renderCorporateMetricsList();
    });

    const subInput = document.createElement('input');
    subInput.type = 'text';
    subInput.className = 'drawer-input corp-metric-sub';
    subInput.maxLength = 32;
    subInput.placeholder = '副说明 (如 同比 +36% · 创历史新高)';
    subInput.value = metric.sub ?? '';
    subInput.setAttribute('aria-label', `核心数据 ${idx + 1} 副说明`);
    subInput.addEventListener('input', () => {
      draftMetrics[idx].sub = subInput.value;
    });

    topRow.appendChild(labelInput);
    topRow.appendChild(valInput);
    topRow.appendChild(delBtn);
    card.appendChild(topRow);
    card.appendChild(subInput);
    corpMetricsList.appendChild(card);
  });
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('文件读取失败'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片解码失败'));
    img.src = src;
  });
}

async function resizeImageFileToDataUrl(file, maxWidth = 1280, quality = 0.86) {
  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);
  const srcW = Math.max(1, img.naturalWidth || img.width || 960);
  const srcH = Math.max(1, img.naturalHeight || img.height || 540);
  const targetW = Math.min(maxWidth, srcW);
  const targetH = Math.max(1, Math.round(srcH * (targetW / srcW)));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#080d1a';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);
  return canvas.toDataURL('image/jpeg', quality);
}

function commitMilestonesToGalleryAndConfig() {
  const cfg = timeline.getConfig();
  const nextMilestones = cloneMilestones(draftMilestones);
  timeline.updateConfig({ milestones: nextMilestones }, { reseek: false });
  loadCorporateMilestonesToGallery(nextMilestones, timeline.getConfig());
  // Refresh non-custom thumbnails so edited text reflects on preview thumbnails immediately
  if (corpMilestonesList) {
    const cardEls = corpMilestonesList.querySelectorAll('.corp-milestone-card');
    cardEls.forEach((cardEl, i) => {
      const m = draftMilestones[i];
      if (!m) return;
      const imgEl = cardEl.querySelector('.corp-ms-thumb img');
      if (!imgEl) return;
      const previewSrc = m.customImageUrl || latestGeneratedPreviews[i] || '';
      if (previewSrc && imgEl.src !== previewSrc) {
        imgEl.src = previewSrc;
      }
    });
  }
  syncBrowserUrl(cfg);
}

function scheduleMilestoneSync() {
  if (milestoneSyncTimer) clearTimeout(milestoneSyncTimer);
  milestoneSyncTimer = setTimeout(() => {
    milestoneSyncTimer = null;
    commitMilestonesToGalleryAndConfig();
  }, 220);
}

function isVideoMilestoneFile(file) {
  if (!file) return false;
  return (file.type || '').toLowerCase().startsWith('video/')
    || /\.(mp4|webm|mov|m4v|ogv|ogg)$/i.test(file.name || '');
}

function renderCorporateMilestonesList() {
  if (!corpMilestonesList) return;
  if (draftMilestones.length === 0) {
    const preset = getCorporatePreset(timeline.getConfig()?.industry || 'tech');
    draftMilestones = normalizeMilestonesList(preset.milestones.slice(0, 1), preset);
  }
  corpMilestonesList.innerHTML = '';

  draftMilestones.forEach((m, idx) => {
    const card = document.createElement('div');
    card.className = 'corp-milestone-card';
    card.dataset.milestoneIndex = String(idx);

    const mediaCol = document.createElement('div');
    mediaCol.className = 'corp-ms-media-col';

    const thumbBox = document.createElement('div');
    thumbBox.className = 'corp-ms-thumb';
    thumbBox.title = '点击放大预览';
    if (m.mediaType === 'video' && m.customImageUrl) {
      const thumbVideo = document.createElement('video');
      thumbVideo.src = m.customImageUrl;
      thumbVideo.muted = true;
      thumbVideo.defaultMuted = true;
      thumbVideo.loop = true;
      thumbVideo.playsInline = true;
      thumbVideo.autoplay = true;
      thumbVideo.preload = 'metadata';
      thumbVideo.setAttribute('playsinline', '');
      thumbVideo.setAttribute('muted', '');
      thumbBox.appendChild(thumbVideo);
      thumbVideo.play().catch(() => {});

      const videoBadge = document.createElement('span');
      videoBadge.className = 'corp-ms-video-badge';
      videoBadge.textContent = '视频';
      thumbBox.appendChild(videoBadge);
    } else {
      const thumbImg = document.createElement('img');
      thumbImg.src = m.customImageUrl || latestGeneratedPreviews[idx] || '';
      thumbImg.alt = m.title || `大事记 ${idx + 1}`;
      thumbBox.appendChild(thumbImg);
    }
    thumbBox.addEventListener('click', () => {
      memoryGallery.openLightbox(idx);
    });

    const photoActions = document.createElement('div');
    photoActions.className = 'corp-ms-photo-actions';

    const uploadBtn = document.createElement('button');
    uploadBtn.type = 'button';
    uploadBtn.className = 'corp-ms-mini-btn';
    uploadBtn.textContent = '换图/视频';

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*,video/*';
    fileInput.hidden = true;

    const restoreBtn = document.createElement('button');
    restoreBtn.type = 'button';
    restoreBtn.className = 'corp-ms-mini-btn is-restore';
    restoreBtn.textContent = '恢复文字卡';
    restoreBtn.hidden = !m.customImageUrl;

    uploadBtn.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      try {
        const label = draftMilestones[idx]?.title || `第 ${idx + 1} 条`;
        if (isVideoMilestoneFile(file)) {
          const videoUrl = URL.createObjectURL(file);
          milestoneVideoObjectUrls.add(videoUrl);
          draftMilestones[idx].customImageUrl = videoUrl;
          draftMilestones[idx].mediaType = 'video';
          commitMilestonesToGalleryAndConfig();
          pruneUnusedMilestoneObjectUrls();
          renderCorporateMilestonesList();
          showCopyToast(`🎬 已替换「${label}」为视频！`);
        } else {
          const resizedUrl = await resizeImageFileToDataUrl(file, 1280, 0.86);
          draftMilestones[idx].customImageUrl = resizedUrl;
          draftMilestones[idx].mediaType = 'image';
          commitMilestonesToGalleryAndConfig();
          pruneUnusedMilestoneObjectUrls();
          renderCorporateMilestonesList();
          showCopyToast(`🖼️ 已更换「${label}」配图`);
        }
      } catch {
        showCopyToast('媒体读取失败，请更换图片或 MP4/WebM 视频');
      } finally {
        fileInput.value = '';
      }
    });

    restoreBtn.addEventListener('click', () => {
      draftMilestones[idx].customImageUrl = null;
      draftMilestones[idx].mediaType = 'image';
      commitMilestonesToGalleryAndConfig();
      pruneUnusedMilestoneObjectUrls();
      renderCorporateMilestonesList();
      showCopyToast('已恢复动态文字卡片');
    });

    photoActions.appendChild(uploadBtn);
    photoActions.appendChild(fileInput);
    photoActions.appendChild(restoreBtn);
    mediaCol.appendChild(thumbBox);
    mediaCol.appendChild(photoActions);

    const fieldsCol = document.createElement('div');
    fieldsCol.className = 'corp-ms-fields-col';

    const topRow = document.createElement('div');
    topRow.className = 'corp-ms-top-row';

    const monthInput = document.createElement('input');
    monthInput.type = 'text';
    monthInput.className = 'drawer-input corp-ms-month';
    monthInput.maxLength = 12;
    monthInput.placeholder = '月份';
    monthInput.value = m.month ?? '';
    monthInput.setAttribute('aria-label', `大事记 ${idx + 1} 月份`);
    monthInput.addEventListener('input', () => {
      draftMilestones[idx].month = monthInput.value;
      scheduleMilestoneSync();
    });

    const titleInput = document.createElement('input');
    titleInput.type = 'text';
    titleInput.className = 'drawer-input corp-ms-title';
    titleInput.maxLength = 28;
    titleInput.placeholder = '大事记标题';
    titleInput.value = m.title ?? '';
    titleInput.setAttribute('aria-label', `大事记 ${idx + 1} 标题`);
    titleInput.addEventListener('input', () => {
      draftMilestones[idx].title = titleInput.value;
      scheduleMilestoneSync();
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'corp-item-del';
    delBtn.title = '删除此大事记';
    delBtn.textContent = '×';
    delBtn.addEventListener('click', () => {
      if (draftMilestones.length <= 1) {
        showCopyToast('至少保留 1 条大事记');
        return;
      }
      draftMilestones.splice(idx, 1);
      commitMilestonesToGalleryAndConfig();
      pruneUnusedMilestoneObjectUrls();
      renderCorporateMilestonesList();
    });

    const descInput = document.createElement('input');
    descInput.type = 'text';
    descInput.className = 'drawer-input corp-ms-desc';
    descInput.maxLength = 54;
    descInput.placeholder = '一句话说明';
    descInput.value = m.desc ?? '';
    descInput.setAttribute('aria-label', `大事记 ${idx + 1} 说明`);
    descInput.addEventListener('input', () => {
      draftMilestones[idx].desc = descInput.value;
      scheduleMilestoneSync();
    });

    topRow.appendChild(monthInput);
    topRow.appendChild(titleInput);
    topRow.appendChild(delBtn);
    fieldsCol.appendChild(topRow);
    fieldsCol.appendChild(descInput);

    card.appendChild(mediaCol);
    card.appendChild(fieldsCol);
    corpMilestonesList.appendChild(card);
  });
}

function syncDrawerFromConfig() {
  if (isCapture) return;
  const cfg = timeline.getConfig();
  const preset = getCorporatePreset(cfg.industry || 'tech');

  for (const chip of industryChips) {
    chip.classList.toggle('active', chip.dataset.industry === (cfg.industry || 'tech'));
  }

  if (inputCompany) inputCompany.value = cfg.companyName ?? '';
  if (toggleShowLogo) toggleShowLogo.checked = cfg.showLogo !== false;
  if (corpLogoStatus) {
    corpLogoStatus.textContent = currentCustomLogoDataUrl
      ? '当前：已加载自定义 Logo'
      : '当前：行业几何徽标';
  }

  if (inputOpeningTitle) inputOpeningTitle.value = cfg.openingTitle ?? '';
  if (inputOpeningSub) inputOpeningSub.value = cfg.openingSub ?? '';
  if (inputMilestonesTitle) inputMilestonesTitle.value = cfg.milestonesTitle ?? '';
  if (inputMilestonesSub) inputMilestonesSub.value = cfg.milestonesSub ?? '';
  if (inputTeamTitle) inputTeamTitle.value = cfg.teamTitle ?? '';
  if (inputTeamSub) inputTeamSub.value = cfg.teamSub ?? '';
  if (inputFutureTitle) inputFutureTitle.value = cfg.futureTitle ?? '';
  if (inputSlogan) inputSlogan.value = cfg.slogan ?? '';

  draftMetrics = Array.isArray(cfg.metrics) && cfg.metrics.length > 0
    ? cfg.metrics.slice(0, 8).map((m, i) => normalizeMetricItem(m, preset.metrics[i] || preset.metrics[0]))
    : preset.metrics.map((m) => normalizeMetricItem(m, m));
  renderCorporateMetricsList();

  draftMilestones = normalizeMilestonesList(cfg.milestones, preset);
  pruneUnusedMilestoneObjectUrls();
  renderCorporateMilestonesList();

  const pHex = cfg.primaryHex || preset.primaryHex;
  const sHex = cfg.secondaryHex || preset.secondaryHex;
  const aHex = cfg.accentHex || preset.accentHex;
  if (inputColorPrimary) inputColorPrimary.value = pHex;
  if (inputColorSecondary) inputColorSecondary.value = sHex;
  if (inputColorAccent) inputColorAccent.value = aHex;
  if (dotCustomPrimary) dotCustomPrimary.style.background = pHex;
  if (dotCustomSecondary) dotCustomSecondary.style.background = sHex;
  if (dotCustomAccent) dotCustomAccent.style.background = aHex;

  const activeTheme = cfg.theme || preset.theme || 'corp_tech';
  for (const chip of themeChips) {
    const themeId = chip.dataset.theme;
    const themeDef = FIREWORK_THEMES[themeId];
    if (themeDef && Array.isArray(themeDef.previewColors)) {
      const dots = chip.querySelectorAll('.theme-dots i');
      themeDef.previewColors.forEach((hex, idx) => {
        if (dots[idx]) dots[idx].style.background = hex;
      });
    }
    chip.classList.toggle('active', themeId === activeTheme);
  }
  if (customColorsRow) {
    customColorsRow.classList.toggle('is-active', activeTheme === 'custom');
  }

  for (const chip of memoryModeChips) {
    chip.classList.toggle('active', chip.dataset.mode === memoryGallery.mode);
  }
  if (toggleLanterns) toggleLanterns.checked = Boolean(lanterns.enabled);
  if (toggleDroneCam) toggleDroneCam.checked = Boolean(droneEnabled);

  document.title = cfg.companyName
    ? `${cfg.companyName} · 2026 企业年度回顾`
    : '2026 企业年度回顾烟花盛典 · ai熊番茄';
}

function readDrawerConfig() {
  const cur = timeline.getConfig();
  const industry = cur.industry || 'tech';
  const preset = getCorporatePreset(industry);
  const activeChip = themeChips.find((c) => c.classList.contains('active'));

  const metrics = draftMetrics.slice(0, 8).map((m, idx) =>
    normalizeMetricItem(m, preset.metrics[idx] || preset.metrics[0])
  );
  const milestones = normalizeMilestonesList(draftMilestones, preset);

  return {
    ...cur,
    mode: 'corporate',
    industry,
    logoKind: cur.logoKind || preset.logoKind || industry,
    companyName: (inputCompany?.value ?? '').trim(),
    showLogo: toggleShowLogo ? toggleShowLogo.checked : true,
    customLogoDataUrl: currentCustomLogoDataUrl || null,
    openingTitle: (inputOpeningTitle?.value ?? '').trim(),
    openingSub: (inputOpeningSub?.value ?? '').trim(),
    milestonesTitle: (inputMilestonesTitle?.value ?? '').trim(),
    milestonesSub: (inputMilestonesSub?.value ?? '').trim(),
    teamTitle: (inputTeamTitle?.value ?? '').trim(),
    teamSub: (inputTeamSub?.value ?? '').trim(),
    futureTitle: (inputFutureTitle?.value ?? '').trim(),
    slogan: (inputSlogan?.value ?? '').trim(),
    metrics,
    milestones,
    showLanterns: Boolean(lanterns.enabled),
    theme: activeChip?.dataset.theme || cur.theme || preset.theme || 'corp_tech',
    primaryHex: inputColorPrimary?.value || cur.primaryHex || preset.primaryHex,
    secondaryHex: inputColorSecondary?.value || cur.secondaryHex || preset.secondaryHex,
    accentHex: inputColorAccent?.value || cur.accentHex || preset.accentHex,
  };
}

function buildShareUrl(cfg) {
  const url = new URL(window.location.href);
  const nextParams = new URLSearchParams();
  for (const keepKey of ['autostart', 'nobrand']) {
    if (params.has(keepKey)) nextParams.set(keepKey, params.get(keepKey));
  }

  const industry = cfg.industry || 'tech';
  const preset = getCorporatePreset(industry);
  if (industry !== 'tech') nextParams.set('industry', industry);
  if (cfg.companyName !== preset.companyName) nextParams.set('company', cfg.companyName);
  if (cfg.openingTitle !== preset.openingTitle) nextParams.set('opening', cfg.openingTitle);
  if (cfg.teamTitle !== preset.teamTitle) nextParams.set('team', cfg.teamTitle);
  if (cfg.futureTitle !== preset.futureTitle) nextParams.set('future', cfg.futureTitle);
  if (cfg.slogan !== preset.slogan) nextParams.set('slogan', cfg.slogan);
  if (cfg.theme && cfg.theme !== preset.theme) {
    nextParams.set('theme', cfg.theme);
  }
  if (cfg.theme === 'custom') {
    nextParams.set('primary', cfg.primaryHex);
    nextParams.set('secondary', cfg.secondaryHex);
    nextParams.set('accent', cfg.accentHex);
  }
  if (lanterns.enabled) {
    nextParams.set('lanterns', '1');
  }

  url.search = nextParams.toString();
  return url.toString();
}

function syncBrowserUrl(cfg) {
  if (isCapture) return;
  try {
    const shareUrl = buildShareUrl(cfg);
    window.history.replaceState(null, '', shareUrl);
  } catch {
    // Ignore history restrictions in sandboxed origins
  }
}

function setDrawerOpen(open) {
  if (!drawer) return;
  const next = Boolean(open);
  drawer.classList.toggle('open', next);
  drawer.setAttribute('aria-hidden', next ? 'false' : 'true');
  if (btnCustomize) btnCustomize.classList.toggle('active', next);
}

async function copyShareLink() {
  const cfg = readDrawerConfig();
  timeline.updateConfig(cfg, { reseek: true });
  loadCorporateMilestonesToGallery(cfg.milestones, cfg);
  syncDrawerFromConfig();
  syncBrowserUrl(cfg);
  const shareUrl = buildShareUrl(cfg);

  let copied = false;
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(shareUrl);
      copied = true;
    } catch {
      copied = false;
    }
  }
  if (!copied) {
    const ta = document.createElement('textarea');
    ta.value = shareUrl;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    }
    document.body.removeChild(ta);
  }

  showCopyToast(copied ? '🔗 已复制企业专属分享链接！' : '链接已更新至地址栏');
}

function buildExportConfigObject() {
  const cfg = readDrawerConfig();
  return {
    version: 1,
    mode: 'corporate',
    industry: cfg.industry,
    logoKind: cfg.logoKind,
    companyName: cfg.companyName,
    showLogo: cfg.showLogo !== false,
    customLogoDataUrl: currentCustomLogoDataUrl || cfg.customLogoDataUrl || null,
    openingTitle: cfg.openingTitle,
    openingSub: cfg.openingSub,
    milestonesTitle: cfg.milestonesTitle,
    milestonesSub: cfg.milestonesSub,
    teamTitle: cfg.teamTitle,
    teamSub: cfg.teamSub,
    futureTitle: cfg.futureTitle,
    slogan: cfg.slogan,
    metrics: cloneMetrics(cfg.metrics),
    milestones: cloneMilestones(cfg.milestones).map((m) => {
      if (typeof m.customImageUrl === 'string' && m.customImageUrl.startsWith('blob:')) {
        return {
          ...m,
          customImageUrl: '',
          mediaType: 'image',
          note: '本地视频 blob URL 不随 JSON 导出，导入后请重新上传视频',
        };
      }
      return m;
    }),
    theme: cfg.theme,
    primaryHex: cfg.primaryHex,
    secondaryHex: cfg.secondaryHex,
    accentHex: cfg.accentHex,
    lanterns: Boolean(lanterns.enabled),
    droneEnabled: Boolean(droneEnabled),
    galleryMode: memoryGallery.mode,
    bgPresetId: bgMedia.presetId || 'default',
    bgMode: bgMedia.mode || 'sky',
    bgDim: Number((bgMedia.dim ?? 0.08).toFixed(2)),
  };
}

function exportJsonConfig() {
  const payload = buildExportConfigObject();
  const safeName = (payload.companyName || 'corporate')
    .replace(/[\\/:*?"<>|]+/g, '_')
    .trim() || 'corporate';
  const filename = `${safeName}-annual-review-config.json`;
  const jsonText = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showCopyToast(`💾 已导出 ${filename}`);
}

async function applyImportedConfig(rawObj) {
  if (!rawObj || typeof rawObj !== 'object' || Array.isArray(rawObj)) {
    throw new Error('无效的 JSON 配置格式');
  }

  const rawIndustry = String(rawObj.industry || 'tech').trim().toLowerCase();
  const industry = CORPORATE_INDUSTRY_PRESETS[rawIndustry] ? rawIndustry : 'tech';
  const preset = getCorporatePreset(industry);
  const defaults = buildCorporateConfigFromPreset(industry);

  const pickStr = (key, fallback) =>
    typeof rawObj[key] === 'string' ? rawObj[key].trim() : fallback;

  const rawMetrics = Array.isArray(rawObj.metrics) && rawObj.metrics.length > 0
    ? rawObj.metrics.slice(0, 8)
    : defaults.metrics;
  const metrics = rawMetrics.map((m, idx) =>
    normalizeMetricItem(m, preset.metrics[idx] || preset.metrics[0])
  );

  const milestones = normalizeMilestonesList(rawObj.milestones, preset);

  const theme = (rawObj.theme === 'custom' || FIREWORK_THEMES[rawObj.theme])
    ? rawObj.theme
    : defaults.theme;
  const primaryHex = parseHexParam(rawObj.primaryHex, defaults.primaryHex);
  const secondaryHex = parseHexParam(rawObj.secondaryHex, defaults.secondaryHex);
  const accentHex = parseHexParam(rawObj.accentHex, defaults.accentHex);

  const nextLanterns = rawObj.lanterns !== undefined
    ? Boolean(rawObj.lanterns)
    : (rawObj.showLanterns !== undefined ? Boolean(rawObj.showLanterns) : false);
  const nextDrone = rawObj.droneEnabled !== undefined ? Boolean(rawObj.droneEnabled) : true;

  const logoDataUrl = typeof rawObj.customLogoDataUrl === 'string'
    && rawObj.customLogoDataUrl.startsWith('data:image/')
    ? rawObj.customLogoDataUrl
    : null;

  const nextCfg = {
    ...defaults,
    mode: 'corporate',
    industry,
    logoKind: typeof rawObj.logoKind === 'string' && rawObj.logoKind.trim()
      ? rawObj.logoKind.trim()
      : preset.logoKind,
    companyName: pickStr('companyName', defaults.companyName),
    showLogo: rawObj.showLogo !== undefined ? Boolean(rawObj.showLogo) : true,
    customLogoDataUrl: logoDataUrl,
    openingTitle: pickStr('openingTitle', defaults.openingTitle),
    openingSub: pickStr('openingSub', defaults.openingSub),
    milestonesTitle: pickStr('milestonesTitle', defaults.milestonesTitle),
    milestonesSub: pickStr('milestonesSub', defaults.milestonesSub),
    teamTitle: pickStr('teamTitle', defaults.teamTitle),
    teamSub: pickStr('teamSub', defaults.teamSub),
    futureTitle: pickStr('futureTitle', defaults.futureTitle),
    slogan: pickStr('slogan', defaults.slogan),
    metrics,
    milestones,
    showLanterns: nextLanterns,
    theme,
    primaryHex,
    secondaryHex,
    accentHex,
  };

  currentCustomLogoDataUrl = logoDataUrl;
  lanterns.setEnabled(nextLanterns);
  droneEnabled = nextDrone;
  if (!droneEnabled) dronePreviewActive = false;

  if (rawObj.galleryMode === 'drift' || rawObj.galleryMode === 'ribbon' || rawObj.galleryMode === 'hidden') {
    memoryGallery.setMode(rawObj.galleryMode);
  }

  if (logoDataUrl) {
    try {
      const img = await loadImageElement(logoDataUrl);
      if (typeof timeline.setLogoImage === 'function') {
        timeline.setLogoImage(img, { reseek: false });
      }
    } catch {
      currentCustomLogoDataUrl = null;
      nextCfg.customLogoDataUrl = null;
      if (typeof timeline.setLogoImage === 'function') {
        timeline.setLogoImage(null, { reseek: false });
      }
    }
  } else if (typeof timeline.setLogoImage === 'function') {
    timeline.setLogoImage(null, { reseek: false });
  }

  timeline.updateConfig(nextCfg, { reseek: true });
  loadCorporateMilestonesToGallery(nextCfg.milestones, nextCfg);

  if (typeof rawObj.bgPresetId === 'string' && findBgPreset(rawObj.bgPresetId)) {
    await applyBgPreset(rawObj.bgPresetId).catch(() => {});
  }
  if (rawObj.bgMode === 'sky' || rawObj.bgMode === 'fullscreen') {
    if (bgMedia.mediaType !== 'none') bgMedia.setMode(rawObj.bgMode);
    syncBgModeChips();
  }
  if (Number.isFinite(Number(rawObj.bgDim))) {
    bgMedia.setDim(Number(rawObj.bgDim));
    syncBgDimUi();
  }

  syncDrawerFromConfig();
  syncHud();
  syncBrowserUrl(nextCfg);
  renderFrame(timeline.time);
  showCopyToast('📂 已导入企业配置并生效！');
  return timeline.getConfig();
}

function syncDronePreviewUi(droneCam) {
  if (isCapture) return;
  const showPill = Boolean(dronePreviewActive && droneEnabled && droneCam && droneCam.phaseLabel);
  if (btnDronePreview) {
    btnDronePreview.classList.toggle('active', Boolean(dronePreviewActive && droneEnabled));
  }
  if (dronePhasePill) {
    dronePhasePill.classList.toggle('visible', showPill);
    dronePhasePill.setAttribute('aria-hidden', showPill ? 'false' : 'true');
    if (showPill) {
      const rollDeg = (droneCam.roll * 180) / Math.PI;
      const rollText = Math.abs(rollDeg) >= 0.05
        ? ` · ${rollDeg >= 0 ? '+' : ''}${rollDeg.toFixed(1)}°`
        : '';
      const nextText = `${droneCam.phaseLabel} · ${droneCam.zoom.toFixed(2)}×${rollText}`;
      if (dronePhasePill.textContent !== nextText) {
        dronePhasePill.textContent = nextText;
      }
    }
  }
}

function renderFrame(renderTime) {
  const bgState = bgMedia.getShaderState();
  const droneCam = evalDroneCam(renderTime);
  syncDronePreviewUi(droneCam);
  env.renderBackdrop(renderTime, engine.getActiveBurstLights(), bgState);
  lanterns.setDroneCamera(droneCam);
  lanterns.renderToTarget(renderer, env.skyTarget);
  engine.renderToTarget(renderer, env.skyTarget);
  env.renderComposite(renderTime, bgState, droneCam);
}

function startShow() {
  if (!hasStarted) {
    hasStarted = true;
    if (startOverlay) {
      startOverlay.classList.add('is-hidden');
    }
    isFrozen = false;
    timeline.reset();
    timeline.play();
    sfx.unlock();
    sfx.seek(0);
    sfx.play(0);
    syncHud();
  }
}

function togglePlay() {
  if (!hasStarted) {
    startShow();
    return;
  }
  if (isFrozen) {
    isFrozen = false;
  }
  if (timeline.playing) {
    timeline.pause();
  } else {
    sfx.unlock();
    timeline.play();
  }
  syncHud();
}

function replayShow() {
  hasStarted = true;
  if (startOverlay) {
    startOverlay.classList.add('is-hidden');
  }
  isFrozen = false;
  timeline.reset();
  timeline.play();
  sfx.unlock();
  sfx.seek(0);
  sfx.play(0);
  syncHud();
}

function toggleFreeze() {
  if (!hasStarted) {
    startShow();
    return;
  }
  isFrozen = !isFrozen;
  if (isFrozen) {
    sfx.pause();
  } else if (timeline.playing) {
    sfx.unlock();
    sfx.seek(timeline.time);
    sfx.play(timeline.time);
  }
  syncHud();
}

function toggleMute() {
  sfx.unlock();
  sfx.setMuted(!sfx.muted);
  syncHud();
}

function jumpToTime(targetSec) {
  if (!hasStarted) {
    hasStarted = true;
    if (startOverlay) {
      startOverlay.classList.add('is-hidden');
    }
  }
  isFrozen = false;
  timeline.seekTo(targetSec);
  sfx.unlock();
  sfx.seek(timeline.time);
  if (timeline.playing) {
    sfx.play(timeline.time);
  }
  syncHud();
}

// Playback & HUD event bindings
if (btnStartShow) {
  btnStartShow.addEventListener('click', (e) => {
    e.stopPropagation();
    startShow();
  });
}

if (startOverlay) {
  startOverlay.addEventListener('click', () => {
    startShow();
  });
}

if (btnPlay) {
  btnPlay.addEventListener('click', () => {
    btnPlay.blur();
    togglePlay();
  });
}

if (btnReplay) {
  btnReplay.addEventListener('click', () => {
    btnReplay.blur();
    replayShow();
  });
}

if (btnFreeze) {
  btnFreeze.addEventListener('click', () => {
    btnFreeze.blur();
    toggleFreeze();
  });
}

if (btnMute) {
  btnMute.addEventListener('click', () => {
    btnMute.blur();
    toggleMute();
  });
}

if (btnDronePreview) {
  btnDronePreview.addEventListener('click', () => {
    btnDronePreview.blur();
    if (dronePreviewActive) {
      dronePreviewActive = false;
      syncDronePreviewUi(evalDroneCam(hasStarted ? timeline.time : 0));
      return;
    }
    dronePreviewActive = true;
    droneEnabled = true;
    if (toggleDroneCam) toggleDroneCam.checked = true;
    setDrawerOpen(false);
    hasStarted = true;
    if (startOverlay) {
      startOverlay.classList.add('is-hidden');
    }
    isFrozen = false;
    timeline.play();
    jumpToTime(0);
    sfx.play(0);
    const droneCam = evalDroneCam(timeline.time);
    memoryGallery.update(timeline.time, 0, false, droneCam);
    renderFrame(timeline.time);
  });
}

if (btnCustomize) {
  btnCustomize.addEventListener('click', () => {
    btnCustomize.blur();
    const isOpen = drawer?.classList.contains('open');
    setDrawerOpen(!isOpen);
  });
}

if (btnCloseCustomizer) {
  btnCloseCustomizer.addEventListener('click', () => {
    setDrawerOpen(false);
  });
}

if (drawer) {
  drawer.addEventListener('pointerdown', (e) => e.stopPropagation());
  drawer.addEventListener('click', (e) => e.stopPropagation());
}

// 1. JSON Export / Import & Industry Presets
if (btnExportJson) {
  btnExportJson.addEventListener('click', () => {
    exportJsonConfig();
  });
}

if (btnImportJson && inputImportJson) {
  btnImportJson.addEventListener('click', () => inputImportJson.click());
  inputImportJson.addEventListener('change', async () => {
    const file = inputImportJson.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await applyImportedConfig(parsed);
    } catch (err) {
      console.error(err);
      showCopyToast('JSON 配置解析失败，请检查文件格式');
    } finally {
      inputImportJson.value = '';
    }
  });
}

for (const chip of industryChips) {
  chip.addEventListener('click', () => {
    const industryId = chip.dataset.industry;
    if (!industryId) return;
    const presetCfg = buildCorporateConfigFromPreset(industryId);
    presetCfg.showLanterns = lanterns.enabled;
    currentCustomLogoDataUrl = null;
    if (typeof timeline.setLogoImage === 'function') {
      timeline.setLogoImage(null, { reseek: false });
    }
    timeline.updateConfig(presetCfg, { reseek: false });
    timeline.reset();
    loadCorporateMilestonesToGallery(presetCfg.milestones, presetCfg);
    syncDrawerFromConfig();
    syncBrowserUrl(timeline.getConfig());
    applyBgPreset(getCorporatePreset(industryId).defaultBg || 'cbd_skyline').catch(() => {});
    if (hasStarted) {
      replayShow();
    } else {
      memoryGallery.update(0, 0, isFrozen, evalDroneCam(0));
      lanterns.update(0, 1 / 60);
      renderFrame(0);
    }
    showCopyToast(`已切换至「${getCorporatePreset(industryId).name}」行业模板`);
  });
}

// 2. Brand Logo Upload / Restore
if (btnUploadLogo && inputCorpLogo) {
  btnUploadLogo.addEventListener('click', () => inputCorpLogo.click());
  inputCorpLogo.addEventListener('change', async () => {
    const file = inputCorpLogo.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const img = await loadImageElement(dataUrl);
      currentCustomLogoDataUrl = dataUrl;
      timeline.updateConfig({ customLogoDataUrl: dataUrl }, { reseek: false });
      if (typeof timeline.setLogoImage === 'function') {
        timeline.setLogoImage(img, { reseek: true });
      }
      if (corpLogoStatus) {
        corpLogoStatus.textContent = `当前：${file.name}`;
      }
      renderFrame(timeline.time);
      showCopyToast('✨ 企业 Logo 已粒子化加载！');
    } catch {
      showCopyToast('Logo 图片读取失败，请更换 PNG/SVG');
    } finally {
      inputCorpLogo.value = '';
    }
  });
}

if (btnClearLogo) {
  btnClearLogo.addEventListener('click', () => {
    currentCustomLogoDataUrl = null;
    timeline.updateConfig({ customLogoDataUrl: null }, { reseek: false });
    if (typeof timeline.setLogoImage === 'function') {
      timeline.setLogoImage(null, { reseek: true });
    }
    if (corpLogoStatus) {
      corpLogoStatus.textContent = '当前：行业几何徽标';
    }
    renderFrame(timeline.time);
    showCopyToast('已恢复行业几何徽标');
  });
}

// 4. Add KPI Metric
if (btnAddMetric) {
  btnAddMetric.addEventListener('click', () => {
    if (draftMetrics.length >= 8) {
      showCopyToast('最多支持 8 组核心数据指标');
      return;
    }
    draftMetrics.push({
      label: `核心指标 ${draftMetrics.length + 1}`,
      targetNum: 100,
      decimals: 0,
      prefix: '',
      suffix: '%',
      valueText: '100%',
      sub: '同比稳步增长',
    });
    renderCorporateMetricsList();
    if (corpMetricsList) {
      corpMetricsList.lastElementChild?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  });
}

// 5. Add Milestone & Gallery Mode
if (btnAddMilestone) {
  btnAddMilestone.addEventListener('click', () => {
    const preset = getCorporatePreset(timeline.getConfig()?.industry || 'tech');
    draftMilestones.push({
      month: '2026.12',
      title: '全新高光里程碑',
      desc: '携手并进，共创卓越新篇章',
      accent: preset.accentHex || '#38bdf8',
      customImageUrl: null,
      mediaType: 'image',
    });
    commitMilestonesToGalleryAndConfig();
    renderCorporateMilestonesList();
    if (corpMilestonesList) {
      corpMilestonesList.scrollTop = corpMilestonesList.scrollHeight;
    }
    showCopyToast('已新增一条年度大事记');
  });
}

for (const chip of memoryModeChips) {
  chip.addEventListener('click', () => {
    const mode = chip.dataset.mode;
    if (!mode) return;
    memoryGallery.setMode(mode);
    for (const c of memoryModeChips) {
      c.classList.toggle('active', c.dataset.mode === mode);
    }
    memoryGallery.update(timeline.time, 0, isFrozen, evalDroneCam(timeline.time));
  });
}

// 6. Firework Theme & Custom Colors
for (const chip of themeChips) {
  chip.addEventListener('click', () => {
    const themeId = chip.dataset.theme;
    if (!themeId) return;
    for (const c of themeChips) {
      c.classList.toggle('active', c.dataset.theme === themeId);
    }
    const nextCfg = {
      ...readDrawerConfig(),
      theme: themeId,
    };
    timeline.updateConfig(nextCfg, { reseek: true });
    syncDrawerFromConfig();
    syncBrowserUrl(nextCfg);
    renderFrame(timeline.time);
  });
}

for (const colorInput of [inputColorPrimary, inputColorSecondary, inputColorAccent]) {
  if (!colorInput) continue;
  colorInput.addEventListener('input', () => {
    for (const c of themeChips) {
      c.classList.toggle('active', c.dataset.theme === 'custom');
    }
    const cur = timeline.getConfig();
    const nextCfg = {
      ...readDrawerConfig(),
      theme: 'custom',
      primaryHex: inputColorPrimary?.value || cur.primaryHex,
      secondaryHex: inputColorSecondary?.value || cur.secondaryHex,
      accentHex: inputColorAccent?.value || cur.accentHex,
    };
    timeline.updateConfig(nextCfg, { reseek: true });
    syncDrawerFromConfig();
    syncBrowserUrl(nextCfg);
    renderFrame(timeline.time);
  });
}

// 7. Background Media, Lanterns & Drone Camera
function findBgPreset(presetId) {
  if (!BG_PRESETS || !presetId) return null;
  if (Array.isArray(BG_PRESETS)) {
    return BG_PRESETS.find((p) => p && p.id === presetId) || null;
  }
  if (BG_PRESETS[presetId]) return BG_PRESETS[presetId];
  return Object.values(BG_PRESETS).find((p) => p && p.id === presetId) || null;
}

function syncBgPresetChips(activePresetId) {
  for (const c of bgPresetChips) {
    c.classList.toggle('active', Boolean(activePresetId) && c.dataset.bgPreset === activePresetId);
  }
}

function syncBgDimUi() {
  const pct = Math.max(0, Math.min(85, Math.round((bgMedia.dim ?? 0) * 100)));
  if (inputBgDim) inputBgDim.value = String(pct);
  if (bgDimLabel) bgDimLabel.textContent = `氛围压暗 ${pct}%`;
}

function syncBgModeChips() {
  const activeMode = bgMedia.mode === 'fullscreen' ? 'fullscreen' : 'sky';
  for (const c of bgModeChips) {
    c.classList.toggle('active', c.dataset.bgMode === activeMode);
  }
}

function setBgMediaStatus(text) {
  if (bgMediaStatus) {
    bgMediaStatus.textContent = text;
  }
}

async function applyBgPreset(presetId) {
  const preset = findBgPreset(presetId);
  if (!preset) return null;

  if (preset.url) {
    await bgMedia.loadUrl(preset.url, {
      mode: 'sky',
      dim: preset.dim,
      shoreY: preset.shoreY,
      presetId: preset.id,
    });
    setBgMediaStatus(`当前：${preset.label}（支持上传图片或 MP4/WebM 视频）`);
  } else if (preset.id === 'default') {
    bgMedia.clear();
    setBgMediaStatus('当前：经典海湾（支持上传图片或 MP4/WebM 视频）');
  }

  syncBgPresetChips(preset.id);
  syncBgDimUi();
  syncBgModeChips();
  renderFrame(timeline.time);
  return preset;
}

for (const chip of bgPresetChips) {
  chip.addEventListener('click', () => {
    const presetId = chip.dataset.bgPreset;
    if (!presetId) return;
    applyBgPreset(presetId).catch((err) => console.error(err));
  });
}

if (btnUploadBg && inputBgMedia) {
  btnUploadBg.addEventListener('click', () => inputBgMedia.click());
  inputBgMedia.addEventListener('change', async () => {
    const file = inputBgMedia.files?.[0];
    if (!file) return;
    try {
      const result = await bgMedia.loadFile(file);
      syncBgPresetChips(null);
      syncBgDimUi();
      syncBgModeChips();
      renderFrame(timeline.time);
      const isVideo = result?.mediaType === 'video' || bgMedia.mediaType === 'video';
      const statusText = isVideo
        ? `🎬 已加载自定义视频背景：${file.name}`
        : `🖼️ 已加载自定义图片背景：${file.name}`;
      setBgMediaStatus(statusText);
      showCopyToast(statusText);
    } catch (err) {
      console.error(err);
      showCopyToast('背景文件加载失败');
    } finally {
      inputBgMedia.value = '';
    }
  });
}

if (btnClearBg) {
  btnClearBg.addEventListener('click', () => {
    bgMedia.clear();
    syncBgPresetChips('default');
    syncBgDimUi();
    syncBgModeChips();
    setBgMediaStatus('当前：经典海湾（支持上传图片或 MP4/WebM 视频）');
    renderFrame(timeline.time);
    showCopyToast('已恢复默认海湾背景');
  });
}

for (const chip of bgModeChips) {
  chip.addEventListener('click', () => {
    const bgMode = chip.dataset.bgMode;
    if (!bgMode) return;
    if (bgMedia.mediaType !== 'none') {
      bgMedia.setMode(bgMode);
    }
    for (const c of bgModeChips) {
      c.classList.toggle('active', c.dataset.bgMode === bgMode);
    }
    renderFrame(timeline.time);
  });
}

if (inputBgDim) {
  inputBgDim.addEventListener('input', () => {
    const pct = Math.max(0, Math.min(85, Number(inputBgDim.value) || 0));
    bgMedia.setDim(pct / 100);
    if (bgDimLabel) {
      bgDimLabel.textContent = `氛围压暗 ${pct}%`;
    }
    renderFrame(timeline.time);
  });
}

if (toggleLanterns) {
  toggleLanterns.addEventListener('change', () => {
    lanterns.setEnabled(toggleLanterns.checked);
    timeline.updateConfig({ showLanterns: lanterns.enabled }, { reseek: false });
    syncBrowserUrl(timeline.getConfig());
    renderFrame(timeline.time);
  });
}

if (toggleDroneCam) {
  toggleDroneCam.addEventListener('change', () => {
    droneEnabled = toggleDroneCam.checked;
    if (!droneEnabled && dronePreviewActive) {
      dronePreviewActive = false;
    }
    memoryGallery.update(timeline.time, 0, isFrozen, evalDroneCam(timeline.time));
    renderFrame(timeline.time);
  });
}

if (btnLaunchLantern) {
  btnLaunchLantern.addEventListener('click', () => {
    if (!lanterns.enabled) {
      lanterns.setEnabled(true);
      if (toggleLanterns) toggleLanterns.checked = true;
    }
    const sx = 0.28 + Math.random() * 0.44;
    lanterns.launchWishLantern(sx);
    showCopyToast('🏮 已放飞一盏企业愿景灯！');
  });
}

// 8. Drawer Footer Actions
if (btnApplyCustom) {
  btnApplyCustom.addEventListener('click', () => {
    const nextCfg = readDrawerConfig();
    const duration = getShowDuration();
    const previewingLaterAct = hasStarted && timeline.time >= 6.0;

    loadCorporateMilestonesToGallery(nextCfg.milestones, nextCfg);

    if (previewingLaterAct) {
      const ch = timeline.getCurrentChapter();
      const previewSeek = ch ? Math.max(ch.start + 1.2, timeline.time) : timeline.time;
      timeline.updateConfig(nextCfg, { reseek: false });
      timeline.reset();
      timeline.seekTo(Math.min(duration - 0.1, previewSeek));
      syncBrowserUrl(nextCfg);
      syncDrawerFromConfig();
      syncHud();
      renderFrame(timeline.time);
    } else {
      timeline.updateConfig(nextCfg, { reseek: false });
      syncBrowserUrl(nextCfg);
      syncDrawerFromConfig();
      replayShow();
    }
    showCopyToast('✨ 已应用全部配置并刷新演出！');
  });
}

if (btnCopyLink) {
  btnCopyLink.addEventListener('click', () => {
    copyShareLink();
  });
}

if (btnResetCustom) {
  btnResetCustom.addEventListener('click', () => {
    const curIndustry = timeline.getConfig().industry || 'tech';
    const resetCfg = buildCorporateConfigFromPreset(curIndustry);
    resetCfg.showLanterns = lanterns.enabled;
    currentCustomLogoDataUrl = null;
    if (typeof timeline.setLogoImage === 'function') {
      timeline.setLogoImage(null, { reseek: false });
    }
    timeline.updateConfig(resetCfg, { reseek: true });
    loadCorporateMilestonesToGallery(resetCfg.milestones, resetCfg);
    syncDrawerFromConfig();
    syncBrowserUrl(resetCfg);
    renderFrame(timeline.time);
    showCopyToast('已恢复当前行业默认配置');
  });
}

// Timeline scrubber
if (slider) {
  slider.addEventListener('pointerdown', () => {
    isScrubbing = true;
  });
  slider.addEventListener('input', () => {
    const val = parseFloat(slider.value);
    if (Number.isFinite(val)) {
      if (!hasStarted) {
        hasStarted = true;
        if (startOverlay) startOverlay.classList.add('is-hidden');
      }
      isFrozen = false;
      timeline.seekTo(val);
      if (timeLabel) {
        timeLabel.textContent = `${formatSec(timeline.time)} / ${formatSec(getShowDuration())}`;
      }
    }
  });
  slider.addEventListener('change', () => {
    isScrubbing = false;
    const val = parseFloat(slider.value);
    if (Number.isFinite(val)) {
      jumpToTime(val);
    }
  });
  window.addEventListener('pointerup', () => {
    isScrubbing = false;
  });
}

// Interactive sky click to launch firework (or Shift+Click for Wish Lantern)
container.addEventListener('pointerdown', (e) => {
  if (isCapture) return;
  if (!hasStarted) return;
  if (e.button !== 0) return;

  const rect = container.getBoundingClientRect();
  const sx = (e.clientX - rect.left) / Math.max(1, rect.width);
  const sy = (e.clientY - rect.top) / Math.max(1, rect.height);
  if (sy >= 0.745) return;

  if (isFrozen) {
    isFrozen = false;
    if (timeline.playing) {
      sfx.seek(timeline.time);
      sfx.play(timeline.time);
    }
  }
  sfx.unlock();
  if (e.shiftKey) {
    if (!lanterns.enabled) {
      lanterns.setEnabled(true);
      if (toggleLanterns) toggleLanterns.checked = true;
    }
    lanterns.launchWishLantern(sx);
    showCopyToast('🏮 已放飞一盏企业愿景灯！');
  } else {
    engine.launchUserFirework(sx, sy);
  }
  syncHud();
});

function isTypingInFormField(target) {
  if (!target || !(target instanceof Element)) return false;
  const tag = target.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const type = (target.getAttribute('type') || 'text').toLowerCase();
    return type !== 'range' && type !== 'button' && type !== 'checkbox';
  }
  return Boolean(target.isContentEditable);
}

window.addEventListener('keydown', (e) => {
  if (isCapture) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;

  if (e.code === 'Escape' && drawer?.classList.contains('open')) {
    setDrawerOpen(false);
    return;
  }

  if (isTypingInFormField(e.target)) return;

  const code = e.code;
  if (code === 'Space') {
    e.preventDefault();
    togglePlay();
  } else if (code === 'KeyR') {
    e.preventDefault();
    replayShow();
  } else if (code === 'KeyP') {
    e.preventDefault();
    toggleFreeze();
  } else if (code === 'KeyM') {
    e.preventDefault();
    toggleMute();
  } else if (code === 'KeyH') {
    e.preventDefault();
    // Hides HUD/drawer/overlays ONLY (never hides .memory-stage!)
    document.body.classList.toggle('ui-hidden');
  }
});

window.addEventListener('resize', () => {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  dpr = resolveDpr();
  renderer.setPixelRatio(dpr);
  renderer.setSize(width, height, false);
  env.resize(width, height, dpr);
  engine.setAspect(width / height);
  lanterns.resize(width, height);
});

if (isAutostart && !isCapture) {
  timeline.play();
  sfx.play(0);
}

renderChapterButtons();
loadCorporateMilestonesToGallery(initialConfig.milestones, initialConfig);
syncDrawerFromConfig();
syncHud();

// Deterministic capture, automation & verification hooks
window.__getConfig = () => buildExportConfigObject();
window.__importConfig = (obj) => applyImportedConfig(obj);
window.__updateConfig = (cfg) => {
  timeline.updateConfig(cfg || buildCorporateConfigFromPreset('tech'), { reseek: true });
  const updated = timeline.getConfig();
  loadCorporateMilestonesToGallery(updated.milestones, updated);
  syncDrawerFromConfig();
  return updated;
};

window.__seekAndRender = function seekAndRender(targetTime) {
  const clamped = Math.max(0, Math.min(getShowDuration(), Number(targetTime) || 0));
  timeline.seekTo(clamped);
  const droneCam = evalDroneCam(timeline.time);
  memoryGallery.update(timeline.time, 0, false, droneCam);
  lanterns.update(timeline.time, 1 / 60);
  renderFrame(timeline.time);
  renderer.getContext().finish();
  return {
    time: timeline.time,
    lights: engine.getActiveBurstLights().length,
  };
};

window.__stepFilm = function stepFilm(targetTime) {
  const clamped = Math.max(0, Math.min(getShowDuration(), Number(targetTime) || 0));
  const prevTime = timeline.time;
  if (clamped < timeline.time - 1e-5) {
    timeline.seekTo(clamped);
  } else if (clamped > timeline.time + 1e-6) {
    timeline.update(clamped - timeline.time);
  }
  const stepDt = Math.max(0, Math.min(0.05, clamped - prevTime || 1 / 60));
  const droneCam = evalDroneCam(timeline.time);
  memoryGallery.update(timeline.time, stepDt, false, droneCam);
  lanterns.update(timeline.time, 1 / 60);
  renderFrame(timeline.time);
  renderer.getContext().finish();
  return {
    time: timeline.time,
    lights: engine.getActiveBurstLights().length,
  };
};

window.__setBgPreset = (id) => applyBgPreset(id);
window.__setLanterns = (on) => {
  const enabled = Boolean(on);
  lanterns.setEnabled(enabled);
  if (toggleLanterns) toggleLanterns.checked = enabled;
  lanterns.update(timeline.time, 1 / 60);
  renderFrame(timeline.time);
  return enabled;
};
window.__setDroneCamera = (on) => {
  droneEnabled = Boolean(on);
  if (!droneEnabled && dronePreviewActive) {
    dronePreviewActive = false;
  }
  if (toggleDroneCam) toggleDroneCam.checked = droneEnabled;
  const droneCam = evalDroneCam(timeline.time);
  memoryGallery.update(timeline.time, 0, isFrozen, droneCam);
  renderFrame(timeline.time);
  return droneEnabled;
};

// Render initial frame immediately, then load default 4K preset before marking ready
memoryGallery.update(timeline.time, 0, false, evalDroneCam(timeline.time));
lanterns.update(timeline.time, 1 / 60);
renderFrame(timeline.time);

applyBgPreset(params.get('bg') || getCorporatePreset(initialConfig.industry).defaultBg || 'cbd_skyline')
  .catch(() => {})
  .finally(() => {
    memoryGallery.update(timeline.time, 0, false, evalDroneCam(timeline.time));
    lanterns.update(timeline.time, 1 / 60);
    renderFrame(timeline.time);
    window.__ready = true;
  });

let lastNow = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const rawDt = (now - lastNow) * 0.001;
  lastNow = now;
  const dt = Math.min(0.05, Math.max(0, rawDt));

  if (isCapture) {
    return;
  }

  if (!hasStarted) {
    ambientTime += dt;
    const droneCam = evalDroneCam(0);
    memoryGallery.update(0, dt, false, droneCam);
    lanterns.update(ambientTime, dt);
    renderFrame(ambientTime);
    return;
  }

  if (!isFrozen && timeline.playing && !isScrubbing) {
    timeline.update(dt);
    if (timeline.time >= getShowDuration() - 1e-4) {
      timeline.reset();
      timeline.play();
      sfx.seek(0);
      sfx.play(0);
    }
    syncHud();
  }

  const droneCam = evalDroneCam(timeline.time);
  memoryGallery.update(timeline.time, dt, isFrozen, droneCam);
  lanterns.update(timeline.time, dt);
  renderFrame(timeline.time);
}

if (!isCapture) {
  requestAnimationFrame(animate);
}
