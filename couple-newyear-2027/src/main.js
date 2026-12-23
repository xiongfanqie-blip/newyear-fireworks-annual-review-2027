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
  CORPORATE_INDUSTRY_PRESETS,
  getCorporatePreset,
  getDefaultCorporateConfig,
  generateCorporateMilestoneCards,
} from './profiles/corporate.js';

const params = new URLSearchParams(window.location.search);
const isCapture = params.get('capture') === '1';
const isAutostart = isCapture || params.get('autostart') === '1';

function parseHexParam(val, fallback) {
  if (!val) return fallback;
  const clean = val.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(clean) || /^[0-9a-fA-F]{3}$/.test(clean)) {
    return `#${clean}`;
  }
  return fallback;
}

function parseInitialConfig(searchParams) {
  const mode = searchParams.get('mode') === 'corporate' ? 'corporate' : 'couple';
  if (mode === 'corporate') {
    const rawIndustry = (searchParams.get('industry') || 'tech').trim().toLowerCase();
    const industry = CORPORATE_INDUSTRY_PRESETS[rawIndustry] ? rawIndustry : 'tech';
    const cfg = getDefaultCorporateConfig(industry);

    if (searchParams.has('company')) {
      cfg.companyName = searchParams.get('company').trim().slice(0, 18);
    }
    if (searchParams.has('opening')) {
      cfg.openingTitle = searchParams.get('opening').trim().slice(0, 18);
    }
    if (searchParams.has('team')) {
      cfg.teamTitle = searchParams.get('team').trim().slice(0, 16);
    }
    if (searchParams.has('future')) {
      cfg.futureTitle = searchParams.get('future').trim().slice(0, 16);
    }
    if (searchParams.has('slogan')) {
      cfg.slogan = searchParams.get('slogan').trim().slice(0, 20);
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
    return cfg;
  }

  const cfg = { ...DEFAULT_SHOW_CONFIG, mode: 'couple' };
  if (searchParams.has('year')) {
    cfg.year = searchParams.get('year').trim().slice(0, 10);
  }
  if (searchParams.has('greeting')) {
    cfg.greeting = searchParams.get('greeting').trim().slice(0, 10);
  }
  if (searchParams.has('wishL')) {
    cfg.wishLeft = searchParams.get('wishL').trim().slice(0, 16);
  }
  if (searchParams.has('wishLSub')) {
    cfg.wishLeftSub = searchParams.get('wishLSub').trim().slice(0, 14);
  }
  if (searchParams.has('wishR')) {
    cfg.wishRight = searchParams.get('wishR').trim().slice(0, 16);
  } else if (searchParams.has('wish')) {
    cfg.wishRight = searchParams.get('wish').trim().slice(0, 16);
  }
  if (searchParams.has('wishRSub')) {
    cfg.wishRightSub = searchParams.get('wishRSub').trim().slice(0, 14);
  } else if (searchParams.has('recipient')) {
    cfg.wishRightSub = searchParams.get('recipient').trim().slice(0, 14);
  }
  if (searchParams.has('sheep')) {
    const s = searchParams.get('sheep').trim().toLowerCase();
    cfg.showSheep = !(s === '0' || s === 'false');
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
  return cfg;
}

const initialConfig = parseInitialConfig(params);

const container = document.getElementById('canvas-container');
const startOverlay = document.getElementById('start-overlay');
const startKicker = document.querySelector('#start-overlay .start-kicker');
const btnStartShow = document.getElementById('btn-start-show');
const btnStartShowLabel = document.querySelector('#btn-start-show span:last-child');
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
const modeSwitchButtons = Array.from(document.querySelectorAll('.mode-switch-btn[data-profile-mode]'));

// Customizer drawer elements
const drawer = document.getElementById('customizer-drawer');
const drawerTitle = document.querySelector('#customizer-drawer .drawer-title');
const btnCloseCustomizer = document.getElementById('btn-close-customizer');
const coupleTextSection = document.getElementById('couple-text-section');
const corporateConfigSection = document.getElementById('corporate-config-section');
const industryChips = Array.from(document.querySelectorAll('.industry-chip[data-industry]'));
const inputCorpCompany = document.getElementById('input-corp-company');
const inputCorpOpening = document.getElementById('input-corp-opening');
const inputCorpTeam = document.getElementById('input-corp-team');
const inputCorpFuture = document.getElementById('input-corp-future');
const inputCorpSlogan = document.getElementById('input-corp-slogan');
const btnUploadLogo = document.getElementById('btn-upload-logo');
const btnClearLogo = document.getElementById('btn-clear-logo');
const inputCorpLogo = document.getElementById('input-corp-logo');
const corpLogoStatus = document.getElementById('corp-logo-status');
const corpMetricsList = document.getElementById('corp-metrics-list');
const inputYear = document.getElementById('input-year');
const inputGreeting = document.getElementById('input-greeting');
const inputWishLeft = document.getElementById('input-wish-left');
const inputWishLeftSub = document.getElementById('input-wish-left-sub');
const inputWishRight = document.getElementById('input-wish-right');
const inputWishRightSub = document.getElementById('input-wish-right-sub');
const toggleSheep = document.getElementById('toggle-sheep');
const themeChips = Array.from(document.querySelectorAll('.theme-chip[data-theme]'));
const customColorsRow = document.getElementById('custom-colors-row');
const inputColorPrimary = document.getElementById('input-color-primary');
const inputColorSecondary = document.getElementById('input-color-secondary');
const inputColorAccent = document.getElementById('input-color-accent');
const dotCustomPrimary = document.getElementById('dot-custom-primary');
const dotCustomSecondary = document.getElementById('dot-custom-secondary');
const dotCustomAccent = document.getElementById('dot-custom-accent');
const btnApplyCustom = document.getElementById('btn-apply-custom');
const btnCopyLink = document.getElementById('btn-copy-link');
const btnResetCustom = document.getElementById('btn-reset-custom');
const copyToast = document.getElementById('copy-toast');

// Memory Gallery & Custom Background Media controls
const btnUploadMemories = document.getElementById('btn-upload-memories');
const btnDemoMemories = document.getElementById('btn-demo-memories');
const btnClearMemories = document.getElementById('btn-clear-memories');
const inputMemories = document.getElementById('input-memories');
const memoryModeChips = Array.from(document.querySelectorAll('.memory-mode-chip[data-mode]'));
const memoryThumbList = document.getElementById('memory-thumb-list');

const btnUploadBg = document.getElementById('btn-upload-bg');
const btnClearBg = document.getElementById('btn-clear-bg');
const inputBgMedia = document.getElementById('input-bg-media');
const bgPresetChips = Array.from(document.querySelectorAll('.bg-preset-chip[data-bg-preset]'));
const bgModeChips = Array.from(document.querySelectorAll('.bg-mode-chip[data-bg-mode]'));
const inputBgDim = document.getElementById('input-bg-dim');
const bgDimLabel = document.getElementById('bg-dim-label');
const toggleLanterns = document.getElementById('toggle-lanterns');
const toggleDroneCam = document.getElementById('toggle-drone-cam');
const btnLaunchLantern = document.getElementById('btn-launch-lantern');

let width = Math.max(1, window.innerWidth);
let height = Math.max(1, window.innerHeight);
// Resolution policy: desktop supersamples (>=1.5x) for film-grade crispness, phones use native dpr (max 2),
// offline capture can force up to 4x via ?dpr= (1920x1080 x4 = 8K 7680x4320).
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
const initialMode = initialConfig.mode === 'corporate' ? 'corporate' : 'couple';
const lanternsParam = (params.get('lanterns') || '').trim().toLowerCase();
const initialLanternsEnabled =
  lanternsParam === '0' || lanternsParam === 'false'
    ? false
    : lanternsParam === '1' || lanternsParam === 'true'
      ? true
      : initialMode !== 'corporate';
lanterns.setEnabled(initialLanternsEnabled);
if (toggleLanterns) {
  toggleLanterns.checked = initialLanternsEnabled;
}

let droneEnabled = params.get('drone') !== '0';
let dronePreviewActive = false;
if (toggleDroneCam) {
  toggleDroneCam.checked = droneEnabled;
}

function renderMemoryThumbList(items) {
  if (!memoryThumbList) return;
  memoryThumbList.innerHTML = '';
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const row = document.createElement('div');
    row.className = 'memory-thumb-item';

    const preview = document.createElement('div');
    preview.className = 'memory-thumb-preview';
    preview.title = '点击放大预览';
    if (item.type === 'video') {
      const vid = document.createElement('video');
      vid.src = item.url;
      vid.muted = true;
      vid.playsInline = true;
      vid.preload = 'metadata';
      preview.appendChild(vid);
    } else {
      const img = document.createElement('img');
      img.src = item.url;
      img.alt = item.caption || '回忆缩略图';
      preview.appendChild(img);
    }
    preview.addEventListener('click', () => {
      memoryGallery.openLightbox(i);
    });

    const capInput = document.createElement('input');
    capInput.type = 'text';
    capInput.className = 'memory-thumb-caption';
    capInput.maxLength = 48;
    capInput.value = item.caption || '';
    capInput.placeholder = '输入回忆寄语...';
    capInput.addEventListener('input', () => {
      memoryGallery.updateCaption(item.id, capInput.value);
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'memory-thumb-del';
    delBtn.title = '删除此回忆';
    delBtn.textContent = '×';
    delBtn.addEventListener('click', () => {
      memoryGallery.removeItem(item.id);
    });

    row.appendChild(preview);
    row.appendChild(capInput);
    row.appendChild(delBtn);
    memoryThumbList.appendChild(row);
  }
}

const memoryGallery = new MemoryGallery({
  hostEl: document.body,
  onLightboxOpen: ({ item }) => {
    if (item?.type === 'video') sfx.setVolume(0.14);
  },
  onLightboxClose: () => {
    sfx.setVolume(0.85);
  },
  onMediaCountChange: renderMemoryThumbList,
});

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
let currentLogoObjectUrl = null;

function getShowDuration() {
  return typeof timeline.getDuration === 'function'
    ? timeline.getDuration()
    : (timeline.duration || SHOW_DURATION);
}

function getShowChapters() {
  return typeof timeline.getChapters === 'function'
    ? timeline.getChapters()
    : CHAPTERS;
}

function getProfileMode() {
  return typeof timeline.getMode === 'function'
    ? timeline.getMode()
    : (timeline.mode || timeline.getConfig()?.mode || 'couple');
}

function evalDroneCam(t) {
  return evaluateDroneCamera(t, droneEnabled, getProfileMode());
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
    btn.textContent = ch.label;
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
  if (!isScrubbing && slider) {
    slider.value = t.toFixed(2);
  }
  if (timeLabel) {
    timeLabel.textContent = `${formatSec(t)} / ${formatSec(getShowDuration())}`;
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

function renderCorporateMetricsList(cfg) {
  if (!corpMetricsList) return;
  const preset = getCorporatePreset(cfg?.industry || 'tech');
  const rawMetrics = Array.isArray(cfg?.metrics) && cfg.metrics.length > 0
    ? cfg.metrics
    : preset.metrics;
  const metrics = [0, 1, 2, 3].map(
    (i) => rawMetrics[i] ?? preset.metrics[i] ?? preset.metrics[0]
  );

  corpMetricsList.innerHTML = '';
  metrics.forEach((metric, idx) => {
    const row = document.createElement('div');
    row.className = 'corp-metric-row';
    row.dataset.metricIndex = String(idx);

    const labelInput = document.createElement('input');
    labelInput.type = 'text';
    labelInput.className = 'drawer-input corp-metric-label';
    labelInput.maxLength = 12;
    labelInput.placeholder = `指标 ${idx + 1} 名称`;
    labelInput.value = metric?.label ?? '';
    labelInput.setAttribute('aria-label', `核心数据 ${idx + 1} 名称`);

    const valInput = document.createElement('input');
    valInput.type = 'text';
    valInput.className = 'drawer-input corp-metric-value';
    valInput.maxLength = 14;
    valInput.placeholder = '数值 (如 12.8 亿)';
    valInput.value = formatMetricDisplay(metric);
    valInput.setAttribute('aria-label', `核心数据 ${idx + 1} 数值`);

    row.appendChild(labelInput);
    row.appendChild(valInput);
    corpMetricsList.appendChild(row);
  });
}

function syncDrawerFromConfig() {
  if (isCapture) return;
  const cfg = timeline.getConfig();
  const mode = getProfileMode();
  const defaultTheme = mode === 'corporate' ? 'corp_tech' : 'classic';

  if (inputYear) inputYear.value = cfg.year ?? '';
  if (inputGreeting) inputGreeting.value = cfg.greeting ?? '';
  if (inputWishLeft) inputWishLeft.value = cfg.wishLeft ?? '';
  if (inputWishLeftSub) inputWishLeftSub.value = cfg.wishLeftSub ?? '';
  if (inputWishRight) inputWishRight.value = cfg.wishRight ?? '';
  if (inputWishRightSub) inputWishRightSub.value = cfg.wishRightSub ?? '';
  if (toggleSheep) toggleSheep.checked = cfg.showSheep !== false;

  const corpPreset = getCorporatePreset(cfg.industry || 'tech');
  for (const chip of industryChips) {
    chip.classList.toggle('active', chip.dataset.industry === (cfg.industry || 'tech'));
  }
  if (inputCorpCompany) inputCorpCompany.value = cfg.companyName ?? corpPreset.companyName ?? '';
  if (inputCorpOpening) inputCorpOpening.value = cfg.openingTitle ?? corpPreset.openingTitle ?? '';
  if (inputCorpTeam) inputCorpTeam.value = cfg.teamTitle ?? corpPreset.teamTitle ?? '';
  if (inputCorpFuture) inputCorpFuture.value = cfg.futureTitle ?? corpPreset.futureTitle ?? '';
  if (inputCorpSlogan) inputCorpSlogan.value = cfg.slogan ?? corpPreset.slogan ?? '';
  renderCorporateMetricsList(cfg);

  const fallbackPrimary = mode === 'corporate' ? corpPreset.primaryHex : DEFAULT_SHOW_CONFIG.primaryHex;
  const fallbackSecondary = mode === 'corporate' ? corpPreset.secondaryHex : DEFAULT_SHOW_CONFIG.secondaryHex;
  const fallbackAccent = mode === 'corporate' ? corpPreset.accentHex : DEFAULT_SHOW_CONFIG.accentHex;

  if (inputColorPrimary) inputColorPrimary.value = cfg.primaryHex || fallbackPrimary;
  if (inputColorSecondary) inputColorSecondary.value = cfg.secondaryHex || fallbackSecondary;
  if (inputColorAccent) inputColorAccent.value = cfg.accentHex || fallbackAccent;

  if (dotCustomPrimary) dotCustomPrimary.style.background = cfg.primaryHex || fallbackPrimary;
  if (dotCustomSecondary) dotCustomSecondary.style.background = cfg.secondaryHex || fallbackSecondary;
  if (dotCustomAccent) dotCustomAccent.style.background = cfg.accentHex || fallbackAccent;

  for (const chip of themeChips) {
    const themeId = chip.dataset.theme;
    const themeDef = FIREWORK_THEMES[themeId];
    if (themeDef && Array.isArray(themeDef.previewColors)) {
      const dots = chip.querySelectorAll('.theme-dots i');
      themeDef.previewColors.forEach((hex, idx) => {
        if (dots[idx]) dots[idx].style.background = hex;
      });
    }
    chip.classList.toggle('active', themeId === (cfg.theme || defaultTheme));
  }

  if (customColorsRow) {
    customColorsRow.classList.toggle('is-active', cfg.theme === 'custom');
  }
}

function readDrawerConfig() {
  const cur = timeline.getConfig();
  const mode = getProfileMode();
  const activeChip = themeChips.find((c) => c.classList.contains('active'));

  if (mode === 'corporate') {
    const industry = cur.industry || 'tech';
    const preset = getCorporatePreset(industry);
    const baseMetrics = Array.isArray(cur.metrics) && cur.metrics.length > 0
      ? cur.metrics
      : preset.metrics;
    const metricRows = corpMetricsList
      ? Array.from(corpMetricsList.querySelectorAll('.corp-metric-row'))
      : [];
    const nextMetrics = [0, 1, 2, 3].map((idx) => {
      const prev = baseMetrics[idx] ?? preset.metrics[idx] ?? preset.metrics[0];
      const row = metricRows[idx];
      if (!row) return { ...prev };
      const labelEl = row.querySelector('.corp-metric-label');
      const valEl = row.querySelector('.corp-metric-value');
      const parsed = parseMetricValueInput(valEl ? valEl.value : '', prev);
      return {
        ...parsed,
        label: (labelEl?.value ?? prev.label ?? '').trim(),
      };
    });

    return {
      mode: 'corporate',
      industry,
      logoKind: cur.logoKind || preset.logoKind || industry,
      companyName: (inputCorpCompany?.value ?? '').trim(),
      openingTitle: (inputCorpOpening?.value ?? '').trim(),
      openingSub: cur.openingSub ?? preset.openingSub,
      teamTitle: (inputCorpTeam?.value ?? '').trim(),
      teamSub: cur.teamSub ?? preset.teamSub,
      futureTitle: (inputCorpFuture?.value ?? '').trim(),
      slogan: (inputCorpSlogan?.value ?? '').trim(),
      metrics: nextMetrics,
      showLanterns: lanterns.enabled,
      theme: activeChip?.dataset.theme || cur.theme || preset.theme || 'corp_tech',
      primaryHex: inputColorPrimary?.value || cur.primaryHex || preset.primaryHex,
      secondaryHex: inputColorSecondary?.value || cur.secondaryHex || preset.secondaryHex,
      accentHex: inputColorAccent?.value || cur.accentHex || preset.accentHex,
    };
  }

  return {
    mode: 'couple',
    year: (inputYear?.value ?? '').trim(),
    greeting: (inputGreeting?.value ?? '').trim(),
    wishLeft: (inputWishLeft?.value ?? '').trim(),
    wishLeftSub: (inputWishLeftSub?.value ?? '').trim(),
    wishRight: (inputWishRight?.value ?? '').trim(),
    wishRightSub: (inputWishRightSub?.value ?? '').trim(),
    showSheep: toggleSheep ? toggleSheep.checked : true,
    theme: activeChip?.dataset.theme || cur.theme || 'classic',
    primaryHex: inputColorPrimary?.value || cur.primaryHex || DEFAULT_SHOW_CONFIG.primaryHex,
    secondaryHex: inputColorSecondary?.value || cur.secondaryHex || DEFAULT_SHOW_CONFIG.secondaryHex,
    accentHex: inputColorAccent?.value || cur.accentHex || DEFAULT_SHOW_CONFIG.accentHex,
  };
}

function buildShareUrl(cfg) {
  const url = new URL(window.location.href);
  const nextParams = new URLSearchParams();
  for (const keepKey of ['autostart', 'nobrand']) {
    if (params.has(keepKey)) nextParams.set(keepKey, params.get(keepKey));
  }

  const mode = cfg?.mode === 'corporate' || getProfileMode() === 'corporate' ? 'corporate' : 'couple';
  if (mode === 'corporate') {
    nextParams.set('mode', 'corporate');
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
  } else {
    if (cfg.year !== DEFAULT_SHOW_CONFIG.year) nextParams.set('year', cfg.year);
    if (cfg.greeting !== DEFAULT_SHOW_CONFIG.greeting) nextParams.set('greeting', cfg.greeting);
    if (cfg.wishLeft !== DEFAULT_SHOW_CONFIG.wishLeft) nextParams.set('wishL', cfg.wishLeft);
    if (cfg.wishLeftSub !== DEFAULT_SHOW_CONFIG.wishLeftSub) nextParams.set('wishLSub', cfg.wishLeftSub);
    if (cfg.wishRight !== DEFAULT_SHOW_CONFIG.wishRight) nextParams.set('wishR', cfg.wishRight);
    if (cfg.wishRightSub !== DEFAULT_SHOW_CONFIG.wishRightSub) nextParams.set('wishRSub', cfg.wishRightSub);
    if (cfg.showSheep === false) nextParams.set('sheep', '0');

    if (cfg.theme && cfg.theme !== DEFAULT_SHOW_CONFIG.theme) {
      nextParams.set('theme', cfg.theme);
    }
    if (cfg.theme === 'custom') {
      nextParams.set('primary', cfg.primaryHex);
      nextParams.set('secondary', cfg.secondaryHex);
      nextParams.set('accent', cfg.accentHex);
    }
    if (!lanterns.enabled) {
      nextParams.set('lanterns', '0');
    }
  }

  url.search = nextParams.toString();
  return url.toString();
}

function applyModeUiAndGallery(mode, cfg = timeline.getConfig(), { reloadGallery = true } = {}) {
  const resolvedMode = mode === 'corporate' ? 'corporate' : 'couple';
  const isCorp = resolvedMode === 'corporate';

  document.body.classList.toggle('profile-corporate', isCorp);

  for (const btn of modeSwitchButtons) {
    btn.classList.toggle('active', btn.dataset.profileMode === resolvedMode);
  }

  if (coupleTextSection) coupleTextSection.hidden = isCorp;
  if (corporateConfigSection) corporateConfigSection.hidden = !isCorp;

  if (startKicker) {
    startKicker.textContent = isCorp ? '2026 企业年度盛典' : '12月31日 23:59:55';
  }
  if (btnStartShowLabel) {
    btnStartShowLabel.textContent = isCorp
      ? '点击开启企业年度回顾'
      : '12月31日 23:59:55 · 点击开启跨年烟花秀';
  }
  if (drawerTitle) {
    drawerTitle.textContent = isCorp ? '🏢 企业年度盛典定制' : '✨ 专属跨年烟花定制';
  }
  if (btnDemoMemories) {
    btnDemoMemories.textContent = isCorp ? '✨ 重载大事记卡片' : '✨ 重载 AI 回忆图';
  }

  document.title = isCorp
    ? `${cfg?.companyName || '企业'} · 2026 年度回顾烟花秀`
    : '2027 跨年烟花秀 · ai熊番茄';

  memoryGallery.setProfileMode(resolvedMode);
  if (reloadGallery) {
    if (isCorp) {
      const preset = getCorporatePreset(cfg?.industry || 'tech');
      const cards = generateCorporateMilestoneCards(preset, cfg?.companyName || preset.companyName);
      memoryGallery.loadCorporateItems(cards);
    } else {
      memoryGallery.loadAiMemories();
    }
  }

  renderChapterButtons();
  syncDrawerFromConfig();
  syncHud();
}

function switchProfileMode(nextMode, { industry = null, autoPlay = true } = {}) {
  const resolvedMode = nextMode === 'corporate' ? 'corporate' : 'couple';
  if (typeof timeline.setMode === 'function') {
    timeline.setMode(resolvedMode, industry ? { industry } : {}, { reseek: false });
  } else {
    const fallbackCfg = resolvedMode === 'corporate'
      ? getDefaultCorporateConfig(industry || 'tech')
      : { ...DEFAULT_SHOW_CONFIG, mode: 'couple' };
    timeline.updateConfig(fallbackCfg, { reseek: false });
  }

  const defaultLanterns = resolvedMode !== 'corporate';
  lanterns.setEnabled(defaultLanterns);
  if (toggleLanterns) toggleLanterns.checked = defaultLanterns;

  applyModeUiAndGallery(resolvedMode, timeline.getConfig(), { reloadGallery: true });
  syncBrowserUrl(timeline.getConfig());

  if (autoPlay && hasStarted) {
    replayShow();
  } else {
    timeline.reset();
    const droneCam = evalDroneCam(timeline.time);
    memoryGallery.update(timeline.time, 0, isFrozen, droneCam);
    lanterns.update(timeline.time, 1 / 60);
    renderFrame(timeline.time);
  }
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

function showCopyToast(text = '已复制专属分享链接！') {
  if (!copyToast) return;
  copyToast.textContent = text;
  copyToast.classList.add('visible');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    copyToast.classList.remove('visible');
  }, 2400);
}

async function copyShareLink() {
  const cfg = readDrawerConfig();
  timeline.updateConfig(cfg, { reseek: true });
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

  showCopyToast(copied ? '已复制专属分享链接！' : '链接已更新至地址栏');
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

// Event bindings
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

for (const btn of modeSwitchButtons) {
  btn.addEventListener('click', () => {
    btn.blur();
    const nextMode = btn.dataset.profileMode;
    if (!nextMode || nextMode === getProfileMode()) return;
    switchProfileMode(nextMode);
    showCopyToast(nextMode === 'corporate' ? '🏢 已切换至企业年度回顾模式' : '💑 已切换至情侣跨年烟花模式');
  });
}

for (const chip of industryChips) {
  chip.addEventListener('click', () => {
    const industryId = chip.dataset.industry;
    if (!industryId) return;
    const presetCfg = getDefaultCorporateConfig(industryId);
    if (getProfileMode() !== 'corporate') {
      switchProfileMode('corporate', { industry: industryId });
    } else {
      timeline.updateConfig(presetCfg, { reseek: false });
      timeline.reset();
      const cards = generateCorporateMilestoneCards(getCorporatePreset(industryId), presetCfg.companyName);
      memoryGallery.loadCorporateItems(cards);
      applyModeUiAndGallery('corporate', timeline.getConfig(), { reloadGallery: false });
      syncBrowserUrl(timeline.getConfig());
      if (hasStarted) {
        replayShow();
      } else {
        memoryGallery.update(0, 0, isFrozen, evalDroneCam(0));
        lanterns.update(0, 1 / 60);
        renderFrame(0);
      }
    }
    showCopyToast(`已切换至「${getCorporatePreset(industryId).name}」预设`);
  });
}

if (btnUploadLogo && inputCorpLogo) {
  btnUploadLogo.addEventListener('click', () => inputCorpLogo.click());
  inputCorpLogo.addEventListener('change', () => {
    const file = inputCorpLogo.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      if (currentLogoObjectUrl) URL.revokeObjectURL(currentLogoObjectUrl);
      currentLogoObjectUrl = objectUrl;
      if (typeof timeline.setLogoImage === 'function') {
        timeline.setLogoImage(img, { reseek: true });
      }
      if (corpLogoStatus) {
        corpLogoStatus.textContent = `当前：${file.name}`;
      }
      renderFrame(timeline.time);
      showCopyToast('✨ 企业 Logo 已粒子化加载！');
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      showCopyToast('Logo 图片读取失败，请更换 PNG/SVG');
    };
    img.src = objectUrl;
    inputCorpLogo.value = '';
  });
}

if (btnClearLogo) {
  btnClearLogo.addEventListener('click', () => {
    if (currentLogoObjectUrl) {
      URL.revokeObjectURL(currentLogoObjectUrl);
      currentLogoObjectUrl = null;
    }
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

for (const chip of themeChips) {
  chip.addEventListener('click', () => {
    const themeId = chip.dataset.theme;
    if (!themeId) return;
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
    const nextCfg = {
      ...readDrawerConfig(),
      theme: 'custom',
      primaryHex: inputColorPrimary?.value || DEFAULT_SHOW_CONFIG.primaryHex,
      secondaryHex: inputColorSecondary?.value || DEFAULT_SHOW_CONFIG.secondaryHex,
      accentHex: inputColorAccent?.value || DEFAULT_SHOW_CONFIG.accentHex,
    };
    timeline.updateConfig(nextCfg, { reseek: true });
    syncDrawerFromConfig();
    syncBrowserUrl(nextCfg);
    renderFrame(timeline.time);
  });
}

if (btnApplyCustom) {
  btnApplyCustom.addEventListener('click', () => {
    const nextCfg = readDrawerConfig();
    const mode = getProfileMode();
    const duration = getShowDuration();
    const previewLaterThreshold = mode === 'corporate' ? 6.0 : 4.5;
    const previewingLaterAct = hasStarted && timeline.time >= previewLaterThreshold;
    if (mode === 'corporate') {
      const cards = generateCorporateMilestoneCards(getCorporatePreset(nextCfg.industry), nextCfg.companyName);
      memoryGallery.loadCorporateItems(cards);
    }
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
  });
}

if (btnCopyLink) {
  btnCopyLink.addEventListener('click', () => {
    copyShareLink();
  });
}

if (btnResetCustom) {
  btnResetCustom.addEventListener('click', () => {
    if (getProfileMode() === 'corporate') {
      const curIndustry = timeline.getConfig().industry || 'tech';
      const resetCfg = getDefaultCorporateConfig(curIndustry);
      if (currentLogoObjectUrl) {
        URL.revokeObjectURL(currentLogoObjectUrl);
        currentLogoObjectUrl = null;
      }
      if (typeof timeline.setLogoImage === 'function') {
        timeline.setLogoImage(null, { reseek: false });
      }
      if (corpLogoStatus) {
        corpLogoStatus.textContent = '当前：行业几何徽标';
      }
      timeline.updateConfig(resetCfg, { reseek: true });
      const cards = generateCorporateMilestoneCards(getCorporatePreset(curIndustry), resetCfg.companyName);
      memoryGallery.loadCorporateItems(cards);
      syncDrawerFromConfig();
      syncBrowserUrl(resetCfg);
      renderFrame(timeline.time);
      showCopyToast('已恢复当前行业默认配置');
    } else {
      const resetCfg = { ...DEFAULT_SHOW_CONFIG, mode: 'couple' };
      timeline.updateConfig(resetCfg, { reseek: true });
      syncDrawerFromConfig();
      syncBrowserUrl(resetCfg);
      renderFrame(timeline.time);
      showCopyToast('已恢复默认跨年配置');
    }
  });
}

// Memory Gallery drawer bindings
if (btnUploadMemories && inputMemories) {
  btnUploadMemories.addEventListener('click', () => inputMemories.click());
  inputMemories.addEventListener('change', () => {
    if (inputMemories.files && inputMemories.files.length > 0) {
      memoryGallery.addFiles(inputMemories.files);
      if (memoryGallery.mode === 'hidden') {
        memoryGallery.setMode('drift');
        for (const c of memoryModeChips) {
          c.classList.toggle('active', c.dataset.mode === 'drift');
        }
      }
      memoryGallery.update(timeline.time, 0, isFrozen, evalDroneCam(timeline.time));
    }
    inputMemories.value = '';
  });
}

if (btnDemoMemories) {
  btnDemoMemories.addEventListener('click', () => {
    if (getProfileMode() === 'corporate') {
      const cfg = timeline.getConfig();
      const cards = generateCorporateMilestoneCards(getCorporatePreset(cfg.industry), cfg.companyName);
      memoryGallery.loadCorporateItems(cards);
    } else {
      memoryGallery.loadAiMemories();
    }
    if (memoryGallery.mode === 'hidden') {
      memoryGallery.setMode('drift');
      for (const c of memoryModeChips) {
        c.classList.toggle('active', c.dataset.mode === 'drift');
      }
    }
    memoryGallery.update(timeline.time, 0, isFrozen, evalDroneCam(timeline.time));
  });
}

if (btnClearMemories) {
  btnClearMemories.addEventListener('click', () => {
    memoryGallery.clearAll();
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

// Custom Background Media & 3D Sky Lanterns drawer bindings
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
  } else if (preset.id === 'default') {
    bgMedia.clear();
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
      await bgMedia.loadFile(file);
      syncBgPresetChips(null);
      syncBgDimUi();
      syncBgModeChips();
      renderFrame(timeline.time);
    } catch (err) {
      console.error(err);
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
    renderFrame(timeline.time);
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
    showCopyToast('🏮 已放飞一盏许愿孔明灯！');
  });
}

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
    showCopyToast('🏮 已放飞一盏许愿孔明灯！');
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

applyModeUiAndGallery(getProfileMode(), timeline.getConfig(), { reloadGallery: true });

// Deterministic capture & scripting hooks
window.__setProfileMode = (mode, industry) => {
  switchProfileMode(mode, { industry, autoPlay: false });
  return timeline.getConfig();
};

window.__updateConfig = (cfg) => {
  timeline.updateConfig(
    cfg || (getProfileMode() === 'corporate' ? getDefaultCorporateConfig() : DEFAULT_SHOW_CONFIG),
    { reseek: true }
  );
  syncDrawerFromConfig();
  return timeline.getConfig();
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

applyBgPreset(params.get('bg') || 'palace_lake')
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
