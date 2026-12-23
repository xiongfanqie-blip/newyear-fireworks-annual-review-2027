import {
  sampleCorporateTitle,
  sampleCorporateMetric,
  sampleCorporateLogo,
} from '../shapes.js';
import { getTheme } from '../themes.js';

export const CORPORATE_DURATION = 60.0;

export const CORPORATE_CHAPTERS = [
  { id: 'opening', label: '① 开场序幕', start: 0.0, end: 6.0 },
  { id: 'logo', label: '② Logo 汇聚', start: 6.0, end: 12.0 },
  { id: 'metrics', label: '③ 年度数据', start: 12.0, end: 24.0 },
  { id: 'milestones', label: '④ 大事记长廊', start: 24.0, end: 40.0 },
  { id: 'team', label: '⑤ 团队与荣誉', start: 40.0, end: 50.0 },
  { id: 'future', label: '⑥ 展望 2027', start: 50.0, end: 60.0 },
];

export const CORPORATE_INDUSTRY_PRESETS = {
  tech: {
    id: 'tech',
    name: '科技互联网',
    theme: 'corp_tech',
    defaultBg: 'cbd_skyline',
    logoKind: 'tech',
    companyName: '某某科技',
    openingTitle: '2026 · 我们一起走过',
    openingSub: '年度盛典 · 智启未来',
    primaryHex: '#38bdf8',
    secondaryHex: '#2563eb',
    accentHex: '#f5c451',
    cardBg: ['#061126', '#0c1f42', '#08152c'],
    metrics: [
      { label: '年度总营收', targetNum: 12.8, decimals: 1, prefix: '', suffix: ' 亿', sub: '同比 +36% · 创历史新高' },
      { label: '服务全球客户', targetNum: 3200, decimals: 0, prefix: '', suffix: '+', sub: '覆盖 28 个国家与地区' },
      { label: '核心研发专利', targetNum: 186, decimals: 0, prefix: '', suffix: ' 项', sub: '研发投入占比 19.5%' },
      { label: '凝聚奋斗伙伴', targetNum: 480, decimals: 0, prefix: '+', suffix: ' 人', sub: '团队规模突破 2,400 人' },
    ],
    milestones: [
      { month: '2026.01', title: '某某科技大模型 3.0 正式发布', desc: '推理吞吐提升 3.4 倍，全面赋能千行百业', accent: '#38bdf8', customImageUrl: '/corp-photos/corp_03_rd_lab.jpg' },
      { month: '2026.03', title: '全球研发中心启用', desc: '深圳、上海、新加坡三地联动研发', accent: '#60a5fa', customImageUrl: '/corp-photos/corp_01_hq.jpg' },
      { month: '2026.05', title: '企业云服务突破 2000 家', desc: '核心集群全年保持 99.995% 高可用', accent: '#38bdf8', customImageUrl: '/corp-photos/corp_04_datacenter.jpg' },
      { month: '2026.06', title: 'AI 开发者生态大会', desc: '携手 12 万名开发者共建开放生态', accent: '#f5c451', customImageUrl: '/corp-photos/corp_05_summit.jpg' },
      { month: '2026.08', title: '完成 D 轮战略融资', desc: '估值跃升百亿独角兽行列，加速出海', accent: '#60a5fa', customImageUrl: '/corp-photos/corp_05_summit.jpg' },
      { month: '2026.09', title: '亚太总部正式落成', desc: '全场景智慧办公园区投入运营', accent: '#38bdf8', customImageUrl: '/corp-photos/corp_01_hq.jpg' },
      { month: '2026.11', title: '双十一算力峰值护航', desc: '毫秒级弹性调度零故障通过大考', accent: '#f5c451', customImageUrl: '/corp-photos/corp_04_datacenter.jpg' },
      { month: '2026.12', title: '年度营收突破 12.8 亿', desc: '连续 5 年保持 35% 以上复合增长', accent: '#fbbf24', customImageUrl: '/corp-photos/corp_08_gala.jpg' },
      { month: '团队荣誉', title: '国家高新技术标杆奖', desc: '核心自研引擎获年度科技进步一等奖', accent: '#f5c451', customImageUrl: '/corp-photos/corp_06_award.jpg' },
      { month: '致敬伙伴', title: '某某科技 · 年度奋斗者', desc: '感恩 2,400 余位同行者日夜坚守', accent: '#38bdf8', customImageUrl: '/corp-photos/corp_07_team.jpg' },
    ],
    teamTitle: '感谢每一位奋斗者',
    teamSub: '致敬并肩同行的 2026',
    futureTitle: '2027 · 再启新程',
    slogan: '同心聚力 · 智领未来',
  },

  industry: {
    id: 'industry',
    name: '制造实业',
    theme: 'corp_industry',
    defaultBg: 'industry_park',
    logoKind: 'industry',
    companyName: '某某实业',
    openingTitle: '2026 · 我们一起走过',
    openingSub: '匠心智造 · 笃行致远',
    primaryHex: '#f59e0b',
    secondaryHex: '#3b82f6',
    accentHex: '#ffd166',
    cardBg: ['#12151e', '#1e2433', '#11151d'],
    metrics: [
      { label: '年度产值规模', targetNum: 46.5, decimals: 1, prefix: '¥', suffix: ' 亿', sub: '同比增长 +28.4% · 稳健攀升' },
      { label: '精密交付良品率', targetNum: 99.6, decimals: 1, prefix: '', suffix: '%', sub: '零重大质量事故 · 标杆交付' },
      { label: '智能产线升级', targetNum: 24, decimals: 0, prefix: '', suffix: ' 条', sub: '灯塔工厂自动化率达 92%' },
      { label: '全球交付中心', targetNum: 18, decimals: 0, prefix: '', suffix: ' 座', sub: '产品远销 42 个工业市场' },
    ],
    milestones: [
      { month: '2026.02', title: '三号超级灯塔工厂投产', desc: '全流程数字孪生智造体系正式上线', accent: '#f59e0b', customImageUrl: '/corp-photos/corp_01_hq.jpg' },
      { month: '2026.04', title: '纳米级精密加工新突破', desc: '核心零部件公差控制迈入微米时代', accent: '#38bdf8', customImageUrl: '/corp-photos/corp_03_rd_lab.jpg' },
      { month: '2026.05', title: '德国汉诺威工业展首秀', desc: '自主装备矩阵赢得欧洲头部车企大单', accent: '#fbbf24', customImageUrl: '/corp-photos/corp_05_summit.jpg' },
      { month: '2026.07', title: '供应链绿色零碳认证', desc: '单位产值能耗较去年下降 21%', accent: '#34d399', customImageUrl: '/corp-photos/corp_01_hq.jpg' },
      { month: '2026.08', title: '第 1000 万件核心部件下线', desc: '交付速度与可靠性双双刷新纪录', accent: '#f59e0b', customImageUrl: '/corp-photos/corp_04_datacenter.jpg' },
      { month: '2026.10', title: '墨西哥北美基地试运行', desc: '本地化制造半径缩短至 48 小时', accent: '#60a5fa', customImageUrl: '/corp-photos/corp_01_hq.jpg' },
      { month: '2026.11', title: '精密检测实验室获 CNAS', desc: '构建国家级工业计量验证高地', accent: '#fbbf24', customImageUrl: '/corp-photos/corp_03_rd_lab.jpg' },
      { month: '2026.12', title: '年度产值跨越 46.5 亿', desc: '全球市场占有率稳居行业前三', accent: '#f59e0b', customImageUrl: '/corp-photos/corp_08_gala.jpg' },
      { month: '团队荣誉', title: '国家级专精特新小巨人', desc: '荣获中国智能制造标杆企业称号', accent: '#ffd166', customImageUrl: '/corp-photos/corp_06_award.jpg' },
      { month: '致敬匠心', title: '大国工匠 · 某某实业脊梁', desc: '致敬扎根一线的每一位制造工匠', accent: '#f59e0b', customImageUrl: '/corp-photos/corp_07_team.jpg' },
    ],
    teamTitle: '感谢每一位奋斗者',
    teamSub: '致敬并肩同行的 2026',
    futureTitle: '2027 · 再启新程',
    slogan: '精工致远 · 实业兴邦',
  },

  finance: {
    id: 'finance',
    name: '金融地产',
    theme: 'corp_finance',
    defaultBg: 'cbd_skyline',
    logoKind: 'finance',
    companyName: '某某资本',
    openingTitle: '2026 · 我们一起走过',
    openingSub: '稳健致远 · 共创价值',
    primaryHex: '#f5c451',
    secondaryHex: '#e11d48',
    accentHex: '#fde68a',
    cardBg: ['#180c14', '#261420', '#12090f'],
    metrics: [
      { label: '管理资产规模', targetNum: 1850, decimals: 0, prefix: '¥', suffix: ' 亿', sub: '较年初净增 +320 亿元' },
      { label: '累计服务高净值客户', targetNum: 4.8, decimals: 1, prefix: '', suffix: ' 万', sub: '客户满意度高达 98.7%' },
      { label: '标杆产业赋能项目', targetNum: 76, decimals: 0, prefix: '', suffix: ' 个', sub: '聚焦硬科技与城市更新' },
      { label: '稳健分红回报', targetNum: 12.4, decimals: 1, prefix: '', suffix: ' 亿', sub: '连续 9 年跑赢行业基准' },
    ],
    milestones: [
      { month: '2026.01', title: '某某资本科创母基金设立', desc: '首期规模 50 亿元聚焦新质生产力', accent: '#f5c451', customImageUrl: '/corp-photos/corp_05_summit.jpg' },
      { month: '2026.03', title: '滨江国际金融中心封顶', desc: '打造绿色低碳超甲级商务地标', accent: '#fb7185', customImageUrl: '/corp-photos/corp_01_hq.jpg' },
      { month: '2026.05', title: '跨境财富管理中心启幕', desc: '打通沪港新三地全球资产配置通道', accent: '#f5c451', customImageUrl: '/corp-photos/corp_01_hq.jpg' },
      { month: '2026.06', title: '助力 6 家被投企业上市', desc: '深耕硬科技赛道迎来收获之年', accent: '#fde68a', customImageUrl: '/corp-photos/corp_05_summit.jpg' },
      { month: '2026.08', title: '智慧风控系统 4.0 上线', desc: 'AI 实时资产穿透与动态合规护航', accent: '#f43f5e', customImageUrl: '/corp-photos/corp_04_datacenter.jpg' },
      { month: '2026.10', title: '城市更新示范区开业', desc: '百年历史街区焕新商业文化活力', accent: '#f5c451', customImageUrl: '/corp-photos/corp_03_rd_lab.jpg' },
      { month: '2026.11', title: '发行首单绿色 ESG 债券', desc: '认购倍数达 4.2 倍，获 AAA 评级', accent: '#34d399', customImageUrl: '/corp-photos/corp_05_summit.jpg' },
      { month: '2026.12', title: '在管资产突破 1850 亿', desc: '穿越周期，交出稳健增长答卷', accent: '#fbbf24', customImageUrl: '/corp-photos/corp_08_gala.jpg' },
      { month: '团队荣誉', title: '年度最佳财富管理机构', desc: '连续五年蝉联金鼎奖核心榜单', accent: '#f5c451', customImageUrl: '/corp-photos/corp_06_award.jpg' },
      { month: '致敬信任', title: '笃信同行 · 鼎力相托', desc: '感恩客户托付，致敬专业投研团队', accent: '#fb7185', customImageUrl: '/corp-photos/corp_07_team.jpg' },
    ],
    teamTitle: '感谢每一位奋斗者',
    teamSub: '致敬并肩同行的 2026',
    futureTitle: '2027 · 再启新程',
    slogan: '基业长青 · 共赢未来',
  },

  eco: {
    id: 'eco',
    name: '新能源文旅',
    theme: 'corp_eco',
    defaultBg: 'tech_campus',
    logoKind: 'eco',
    companyName: '某某新能源',
    openingTitle: '2026 · 我们一起走过',
    openingSub: '向绿而行 · 筑梦山海',
    primaryHex: '#34d399',
    secondaryHex: '#0ea5e9',
    accentHex: '#fde047',
    cardBg: ['#061a17', '#0c2c27', '#071b18'],
    metrics: [
      { label: '清洁能源装机容量', targetNum: 6.4, decimals: 1, prefix: '', suffix: ' GW', sub: '同比跃升 +44% · 跨越突破' },
      { label: '年度绿电减排量', targetNum: 580, decimals: 0, prefix: '', suffix: ' 万吨', sub: '相当于植树 3.2 亿棵' },
      { label: '零碳生态文旅基地', targetNum: 16, decimals: 0, prefix: '', suffix: ' 座', sub: '年接待绿色旅行者 920 万人次' },
      { label: '储能电站并网运行', targetNum: 42, decimals: 0, prefix: '', suffix: ' 座', sub: '源网荷储一体化全面落地' },
    ],
    milestones: [
      { month: '2026.02', title: '海上风电一期全容量并网', desc: '点亮沿海百万户家庭绿色低碳生活', accent: '#34d399', customImageUrl: '/corp-photos/corp_01_hq.jpg' },
      { month: '2026.04', title: '某某新能源零碳景区开园', desc: '光储直柔微电网与山野美学共生', accent: '#2dd4bf', customImageUrl: '/corp-photos/corp_01_hq.jpg' },
      { month: '2026.05', title: '固态储能电芯量产下线', desc: '循环寿命突破 12,000 次行业新高', accent: '#38bdf8', customImageUrl: '/corp-photos/corp_03_rd_lab.jpg' },
      { month: '2026.07', title: '千里绿电风景廊道贯通', desc: '布局 180 座超充驿站护航自驾游', accent: '#34d399', customImageUrl: '/corp-photos/corp_04_datacenter.jpg' },
      { month: '2026.09', title: '西北沙戈荒光伏基地投运', desc: '治沙发电双赢，新增万亩生态绿洲', accent: '#fde047', customImageUrl: '/corp-photos/corp_04_datacenter.jpg' },
      { month: '2026.10', title: '国庆文旅接待破 200 万', desc: '沉浸式生态夜游入选国家级示范', accent: '#2dd4bf', customImageUrl: '/corp-photos/corp_05_summit.jpg' },
      { month: '2026.11', title: '入选联合国气候先锋案例', desc: '向世界分享中国绿能文旅融合方案', accent: '#38bdf8', customImageUrl: '/corp-photos/corp_05_summit.jpg' },
      { month: '2026.12', title: '累计减排跨越 580 万吨', desc: '以清风旭日兑现绿色可持续发展承诺', accent: '#34d399', customImageUrl: '/corp-photos/corp_08_gala.jpg' },
      { month: '团队荣誉', title: '国家绿色低碳领军企业', desc: '获评年度零碳园区创新示范金奖', accent: '#fde047', customImageUrl: '/corp-photos/corp_06_award.jpg' },
      { month: '致敬守护', title: '追光逐风 · 山海同行', desc: '致敬戈壁海疆一线坚守的奋斗者', accent: '#34d399', customImageUrl: '/corp-photos/corp_07_team.jpg' },
    ],
    teamTitle: '感谢每一位奋斗者',
    teamSub: '致敬并肩同行的 2026',
    futureTitle: '2027 · 再启新程',
    slogan: '绿动山河 · 零碳同行',
  },
};

export function getCorporatePreset(industryId = 'tech') {
  return CORPORATE_INDUSTRY_PRESETS[industryId] ?? CORPORATE_INDUSTRY_PRESETS.tech;
}

export function formatMetricFullValue(metric) {
  if (!metric) return '';
  const customText = typeof metric.valueText === 'string' ? metric.valueText.trim() : '';
  if (customText) return customText;
  const rawNum = Number(metric.targetNum);
  if (!Number.isFinite(rawNum)) return '';
  const dec = Math.max(0, Math.min(4, Number(metric.decimals ?? 0) | 0));
  const numStr = dec > 0
    ? rawNum.toFixed(dec)
    : Math.round(rawNum).toLocaleString('en-US');
  const prefix = metric.prefix ?? '';
  const suffix = metric.suffix ?? '';
  return `${prefix}${numStr}${suffix}`;
}

export function parseMetricValueString(valueText) {
  const str = String(valueText ?? '');
  const match = str.match(/(\d[\d,]*(?:\.\d+)?)/);
  if (!match) return null;
  const numToken = match[1];
  const num = Number(numToken.replace(/,/g, ''));
  if (!Number.isFinite(num)) return null;
  const dotIdx = numToken.indexOf('.');
  return {
    prefix: str.slice(0, match.index),
    num,
    decimals: dotIdx >= 0 ? numToken.length - dotIdx - 1 : 0,
    hasComma: numToken.includes(','),
    suffix: str.slice(match.index + numToken.length),
  };
}

function formatParsedMetricRatio(parsed, ratio = 1) {
  const val = parsed.num * ratio;
  const dec = Math.max(0, Math.min(4, parsed.decimals | 0));
  let numStr;
  if (dec > 0) {
    const fixed = val.toFixed(dec);
    if (parsed.hasComma) {
      const [intPart, fracPart] = fixed.split('.');
      numStr = `${Number(intPart).toLocaleString('en-US')}.${fracPart}`;
    } else {
      numStr = fixed;
    }
  } else {
    const rounded = Math.round(val);
    numStr = parsed.hasComma ? rounded.toLocaleString('en-US') : String(rounded);
  }
  return `${parsed.prefix}${numStr}${parsed.suffix}`;
}

export function getDefaultCorporateConfig(industryId = 'tech') {
  const p = getCorporatePreset(industryId);
  const previewColors = getTheme(p.theme)?.previewColors;
  return {
    industry: p.id,
    theme: p.theme,
    companyName: p.companyName,
    showLogo: true,
    logoKind: p.logoKind,
    openingTitle: p.openingTitle,
    openingSub: p.openingSub,
    milestonesTitle: '2026 · 年度大事记',
    milestonesSub: p.companyName,
    teamTitle: p.teamTitle,
    teamSub: p.teamSub,
    futureTitle: p.futureTitle,
    slogan: p.slogan,
    metrics: p.metrics.map((m) => ({
      label: m.label,
      valueText: formatMetricFullValue(m),
      sub: m.sub,
    })),
    milestones: p.milestones.map((m) => ({
      month: m.month,
      title: m.title,
      desc: m.desc,
      mediaType: m.mediaType === 'video' ? 'video' : 'image',
      customImageUrl: m.customImageUrl || '',
    })),
    showLanterns: false,
    droneEnabled: true,
    primaryHex: previewColors?.[0] || p.primaryHex || '#38bdf8',
    secondaryHex: previewColors?.[1] || p.secondaryHex || '#2563eb',
    accentHex: previewColors?.[2] || p.accentHex || '#f5c451',
  };
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapTextLines(ctx, text, maxWidth, maxLines = 2) {
  const chars = Array.from(String(text || '').trim());
  if (chars.length === 0) return [];
  const lines = [];
  let current = '';
  for (let i = 0; i < chars.length; i++) {
    const test = current + chars[i];
    if (ctx.measureText(test).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = chars[i];
      if (lines.length >= maxLines) break;
    } else {
      current = test;
    }
  }
  if (lines.length < maxLines && current) {
    lines.push(current);
  } else if (lines.length === maxLines && current && lines[maxLines - 1]) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] = last.slice(0, Math.max(1, last.length - 1)) + '…';
  }
  return lines;
}

function hexToRgba(hex, alpha) {
  const clean = String(hex || '#38bdf8').replace(/^#/, '');
  const full = clean.length === 3
    ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
    : clean.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  if (!Number.isFinite(n)) return `rgba(56, 189, 248, ${alpha})`;
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Generates 16:9 (960x540) executive dark-glass milestone slide cards or preserves custom photo URLs.
 */
export function generateCorporateMilestoneCards(milestonesOrPreset, presetOrCompanyName = '', maybeCompanyName = '') {
  let list;
  let presetArg;
  let companyArg;

  if (Array.isArray(milestonesOrPreset)) {
    list = milestonesOrPreset;
    presetArg = typeof presetOrCompanyName === 'object' && presetOrCompanyName !== null
      ? presetOrCompanyName
      : getCorporatePreset(typeof presetOrCompanyName === 'string' ? presetOrCompanyName : 'tech');
    companyArg = maybeCompanyName;
  } else {
    presetArg = typeof milestonesOrPreset === 'string'
      ? getCorporatePreset(milestonesOrPreset)
      : (milestonesOrPreset && milestonesOrPreset.milestones
        ? milestonesOrPreset
        : getCorporatePreset(milestonesOrPreset?.id || milestonesOrPreset?.industry || 'tech'));
    list = Array.isArray(presetArg.milestones) ? presetArg.milestones : [];
    companyArg = typeof presetOrCompanyName === 'string' ? presetOrCompanyName : '';
  }

  const basePreset = getCorporatePreset(presetArg?.id || presetArg?.industry || 'tech');
  const p = { ...basePreset, ...(presetArg && typeof presetArg === 'object' ? presetArg : {}) };
  const displayCompany = String(companyArg || p.companyName || '').trim();
  const bgStops = Array.isArray(p.cardBg) && p.cardBg.length >= 3
    ? p.cardBg
    : ['#071226', '#102446', '#09152b'];

  const hasDom = typeof document !== 'undefined' && typeof document.createElement === 'function';

  return list.map((m, idx) => {
    const monthStr = String(m?.month ?? '').trim();
    const titleStr = String(m?.title ?? '').trim();
    const descStr = String(m?.desc ?? '').trim();
    const mediaType = m?.mediaType === 'video' ? 'video' : 'image';
    const customUrl = typeof m?.customImageUrl === 'string' ? m.customImageUrl.trim() : '';
    const isVideo = mediaType === 'video' && Boolean(customUrl);
    const isCustomPhoto = Boolean(customUrl);
    const accent = m?.accent || p.accentHex || '#38bdf8';
    let url = customUrl;

    if (!isCustomPhoto && !isVideo && hasDom) {
      const W = 960;
      const H = 540;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');

      // 1. Deep industry theme gradient backdrop
      const bgGrad = ctx.createLinearGradient(0, 0, W, H);
      bgGrad.addColorStop(0, bgStops[0]);
      bgGrad.addColorStop(0.55, bgStops[1]);
      bgGrad.addColorStop(1, bgStops[2]);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // 2. Soft luminous bokeh glows
      const glowA = ctx.createRadialGradient(W * 0.82, H * 0.18, 12, W * 0.82, H * 0.18, 340);
      glowA.addColorStop(0, hexToRgba(accent, 0.28));
      glowA.addColorStop(0.5, hexToRgba(accent, 0.09));
      glowA.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glowA;
      ctx.fillRect(0, 0, W, H);

      const glowB = ctx.createRadialGradient(W * 0.16, H * 0.84, 10, W * 0.16, H * 0.84, 290);
      glowB.addColorStop(0, hexToRgba(p.primaryHex || accent, 0.20));
      glowB.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glowB;
      ctx.fillRect(0, 0, W, H);

      // 3. Subtle architectural grid lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.038)';
      ctx.lineWidth = 1;
      for (let gx = 60; gx < W; gx += 60) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, H);
        ctx.stroke();
      }
      for (let gy = 60; gy < H; gy += 60) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(W, gy);
        ctx.stroke();
      }

      // Decorative subtle bokeh dots
      const bokehSeeds = [
        [810, 125, 42, 0.12],
        [755, 190, 22, 0.16],
        [860, 240, 16, 0.14],
        [140, 420, 34, 0.10],
        [215, 455, 14, 0.14],
      ];
      for (const [bx, by, br, ba] of bokehSeeds) {
        ctx.fillStyle = hexToRgba(accent, ba);
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Dark-glass executive inner panel
      const padX = 48;
      const padY = 44;
      const cardW = W - padX * 2;
      const cardH = H - padY * 2;

      drawRoundedRectPath(ctx, padX, padY, cardW, cardH, 22);
      const glassGrad = ctx.createLinearGradient(padX, padY, padX, padY + cardH);
      glassGrad.addColorStop(0, 'rgba(255, 255, 255, 0.075)');
      glassGrad.addColorStop(1, 'rgba(10, 14, 24, 0.42)');
      ctx.fillStyle = glassGrad;
      ctx.fill();

      ctx.strokeStyle = hexToRgba(accent, 0.42);
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Top highlight accent strip
      const topBarGrad = ctx.createLinearGradient(padX + 28, padY, padX + cardW - 28, padY);
      topBarGrad.addColorStop(0, 'rgba(255,255,255,0)');
      topBarGrad.addColorStop(0.25, accent);
      topBarGrad.addColorStop(0.75, hexToRgba(p.secondaryHex || accent, 0.85));
      topBarGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = topBarGrad;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(padX + 28, padY + 1.5);
      ctx.lineTo(padX + cardW - 28, padY + 1.5);
      ctx.stroke();

      const innerX = padX + 52;
      const innerRight = padX + cardW - 52;
      const contentW = innerRight - innerX;

      // 5. Bold Month Badge Pill
      const badgeText = monthStr || String(idx + 1).padStart(2, '0');
      ctx.font = '700 22px "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif';
      const badgeTextW = ctx.measureText(badgeText).width;
      const pillW = badgeTextW + 56;
      const pillH = 44;
      const pillY = padY + 42;

      drawRoundedRectPath(ctx, innerX, pillY, pillW, pillH, 22);
      ctx.fillStyle = hexToRgba(accent, 0.16);
      ctx.fill();
      ctx.strokeStyle = hexToRgba(accent, 0.72);
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Glowing dot inside badge
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(innerX + 22, pillY + pillH * 0.5, 5.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(badgeText, innerX + 38, pillY + pillH * 0.5 + 1);

      // Top-right slide counter
      const counterStr = `${String(idx + 1).padStart(2, '0')} / ${String(list.length).padStart(2, '0')}`;
      ctx.font = '600 20px "Segoe UI", "PingFang SC", monospace';
      ctx.fillStyle = 'rgba(226, 232, 240, 0.58)';
      ctx.textAlign = 'right';
      ctx.fillText(counterStr, innerRight, pillY + pillH * 0.5 + 1);

      // 6. Large Headline
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = '800 50px "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif';
      let titleLines = wrapTextLines(ctx, titleStr, contentW, 2);
      if (titleLines.length > 1) {
        ctx.font = '800 44px "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif';
        titleLines = wrapTextLines(ctx, titleStr, contentW, 2);
      }

      const titleStartY = pillY + 76;
      const lineStep = titleLines.length > 1 ? 58 : 62;
      ctx.fillStyle = '#ffffff';
      for (let li = 0; li < titleLines.length; li++) {
        ctx.fillText(titleLines[li], innerX, titleStartY + li * lineStep);
      }

      // 7. Accent divider rule
      const divY = titleStartY + Math.max(1, titleLines.length) * lineStep + 18;
      const divGrad = ctx.createLinearGradient(innerX, divY, innerX + 180, divY);
      divGrad.addColorStop(0, accent);
      divGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = divGrad;
      ctx.fillRect(innerX, divY, 180, 4);

      // 8. Short Description
      ctx.font = '400 27px "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif';
      ctx.fillStyle = 'rgba(226, 232, 240, 0.88)';
      const descLines = wrapTextLines(ctx, descStr, contentW, 2);
      const descStartY = divY + 26;
      for (let di = 0; di < descLines.length; di++) {
        ctx.fillText(descLines[di], innerX, descStartY + di * 38);
      }

      // 9. Bottom Company Watermark & Annual Review Tag
      const footerY = padY + cardH - 36;
      ctx.textBaseline = 'bottom';
      ctx.font = '600 19px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = hexToRgba(accent, 0.90);
      ctx.textAlign = 'left';
      ctx.fillText(displayCompany || '年度盛典回顾', innerX, footerY);

      ctx.font = '500 16px "Segoe UI", "PingFang SC", sans-serif';
      ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
      ctx.textAlign = 'right';
      ctx.fillText('2026 ANNUAL REVIEW · MILESTONE', innerRight, footerY);

      url = canvas.toDataURL('image/jpeg', 0.88);
    }

    return {
      id: `corp-ms-${idx + 1}`,
      type: isVideo ? 'video' : 'image',
      url,
      name: `${monthStr || '里程碑'}.${isVideo ? 'mp4' : 'png'}`,
      caption: [monthStr, titleStr].filter(Boolean).join(' · ') || '企业大事记',
      dateLabel: monthStr,
      milestoneTitle: titleStr,
      milestoneDesc: descStr,
      isCustomPhoto,
      isCorporateDemo: true,
    };
  });
}

function formatMetricValue(metric, ratio = 1) {
  const customText = typeof metric?.valueText === 'string' ? metric.valueText.trim() : '';
  if (ratio >= 1 && customText) {
    return customText;
  }
  const rawNum = Number(metric?.targetNum);
  if (!Number.isFinite(rawNum)) {
    return customText || '0';
  }
  const val = rawNum * ratio;
  const dec = Math.max(0, Math.min(4, Number(metric?.decimals ?? 0) | 0));
  const numStr = dec > 0
    ? val.toFixed(dec)
    : Math.round(val).toLocaleString('en-US');
  const prefix = metric?.prefix ?? '';
  const suffix = metric?.suffix ?? '';
  return `${prefix}${numStr}${suffix}`;
}

/**
 * Choreographs the complete 60.0-second Corporate Annual Review show
 * using verified FireworksEngine methods.
 *
 * @param {object} timeline ShowTimeline instance
 * @param {(time: number, fn: (eng: object) => void) => void} add
 * @param {() => object} T Active theme getter
 */
export function buildCorporateCues(timeline, add, T) {
  const cfg = timeline?.config ?? {};
  const fallbackPreset = getCorporatePreset(cfg.industry || 'tech');
  const companyName = String(cfg.companyName ?? fallbackPreset.companyName ?? '').trim();
  const logoKind = cfg.logoKind || fallbackPreset.logoKind || 'tech';

  const getShape = (key, loader) =>
    typeof timeline?._getShape === 'function' ? timeline._getShape(key, loader) : loader();
  const textPal = () => {
    const th = T();
    return th?.text ?? th?.textPalette ?? null;
  };

  // =========================================================================
  // Act 1 (0.0s – 6.0s): Opening Curtain
  // =========================================================================
  add(0.30, (eng) => {
    const th = T();
    eng.spawnComet({
      sx0: 0.16,
      sy0: 0.748,
      targetSx: 0.18,
      targetSy: 0.36,
      flightDuration: 0.95,
      color: th.accent,
      trailDensity: 1.05,
      sizeScale: 1.05,
    });
    eng.spawnComet({
      sx0: 0.84,
      sy0: 0.748,
      targetSx: 0.82,
      targetSy: 0.36,
      flightDuration: 0.95,
      color: th.accent,
      trailDensity: 1.05,
      sizeScale: 1.05,
    });
  });

  add(0.65, (eng) => {
    const th = T();
    eng.spawnComet({
      sx0: 0.30,
      sy0: 0.748,
      targetSx: 0.32,
      targetSy: 0.42,
      flightDuration: 0.85,
      color: th.warmAccent ?? th.primary,
      trailDensity: 0.95,
    });
    eng.spawnComet({
      sx0: 0.70,
      sy0: 0.748,
      targetSx: 0.68,
      targetSy: 0.42,
      flightDuration: 0.85,
      color: th.coolAccent ?? th.secondary,
      trailDensity: 0.95,
    });
  });

  // Mortar launches timed to detonate cleanly at 1.80s
  add(0.75, (eng) => {
    const th = T();
    eng.spawnLaunchedShell({
      originSx: 0.14,
      sx: 0.15,
      sy: 0.30,
      flightDuration: 0.95,
      apexPause: 0.10,
      cometColor: th.accent,
      type: 'chrysanthemum',
      palette: th.primary,
      coreColor: th.silverSpark,
      pistilColor: th.accent,
      radius: 0.18,
      count: 320,
      duration: 2.0,
    });
    eng.spawnLaunchedShell({
      originSx: 0.86,
      sx: 0.85,
      sy: 0.30,
      flightDuration: 0.95,
      apexPause: 0.10,
      cometColor: th.accent,
      type: 'chrysanthemum',
      palette: th.secondary,
      coreColor: th.silverSpark,
      pistilColor: th.accent,
      radius: 0.18,
      count: 320,
      duration: 2.0,
    });
  });

  add(1.05, (eng) => {
    const th = T();
    eng.spawnComet({
      sx0: 0.50,
      sy0: 0.748,
      targetSx: 0.50,
      targetSy: 0.30,
      flightDuration: 0.78,
      color: th.accent,
      trailDensity: 1.1,
      sizeScale: 1.1,
    });
  });

  add(1.20, (eng) => {
    const th = T();
    const openingTitle = String(cfg.openingTitle ?? fallbackPreset.openingTitle ?? '').trim();
    const openingSub = String(cfg.openingSub ?? fallbackPreset.openingSub ?? '').trim();
    if (openingTitle || openingSub) {
      const pts = getShape(`corpOpening_${openingTitle}_${openingSub}`, () =>
        sampleCorporateTitle(openingTitle, openingSub, textPal(), {
          centerSy: 0.28,
          height: 0.115,
          targetTotal: 12000,
        })
      );
      if (pts && pts.length > 0) {
        eng.spawnShapeFormation(pts, {
          appearTime: 0.16,
          holdDuration: 4.1,
          dissolveDuration: 0.65,
          burstFlash: true,
          radialCorona: false,
          sharpMode: true,
        });
      }
    }
    eng.spawnRomanFan({
      centerSx: 0.26,
      sy0: 0.748,
      minAngle: -48,
      maxAngle: -8,
      count: 8,
      speed: 0.92,
      color: th.primary,
      cometColor: th.accent,
      staggerSec: 0.018,
      duration: 1.25,
      trailLife: 0.86,
    });
    eng.spawnRomanFan({
      centerSx: 0.74,
      sy0: 0.748,
      minAngle: 8,
      maxAngle: 48,
      count: 8,
      speed: 0.92,
      color: th.secondary,
      cometColor: th.accent,
      staggerSec: 0.018,
      duration: 1.25,
      trailLife: 0.86,
    });
  });

  add(1.80, (eng) => {
    const th = T();
    eng.spawnPeacockFan({
      sx: 0.22,
      sy0: 0.748,
      spreadDeg: 68,
      rayCount: 13,
      speed: 0.44,
      color: th.primary,
      duration: 1.15,
    });
    eng.spawnPeacockFan({
      sx: 0.78,
      sy0: 0.748,
      spreadDeg: 68,
      rayCount: 13,
      speed: 0.44,
      color: th.secondary,
      duration: 1.15,
    });
  });

  // Mortar launches timed to detonate at 3.80s
  add(2.75, (eng) => {
    const th = T();
    eng.spawnLaunchedShell({
      originSx: 0.12,
      sx: 0.14,
      sy: 0.34,
      flightDuration: 0.95,
      apexPause: 0.10,
      cometColor: th.primary,
      type: 'peony',
      palette: th.primary,
      dualLayer: true,
      pistilColor: th.accent,
      radius: 0.165,
      count: 280,
      duration: 1.9,
    });
    eng.spawnLaunchedShell({
      originSx: 0.88,
      sx: 0.86,
      sy: 0.34,
      flightDuration: 0.95,
      apexPause: 0.10,
      cometColor: th.secondary,
      type: 'peony',
      palette: th.secondary,
      dualLayer: true,
      pistilColor: th.accent,
      radius: 0.165,
      count: 280,
      duration: 1.9,
    });
  });

  add(3.80, (eng) => {
    const th = T();
    eng.spawnComet({
      sx0: 0.24,
      sy0: 0.748,
      targetSx: 0.22,
      targetSy: 0.46,
      flightDuration: 0.82,
      color: th.accent,
      trailDensity: 0.95,
    });
    eng.spawnComet({
      sx0: 0.76,
      sy0: 0.748,
      targetSx: 0.78,
      targetSy: 0.46,
      flightDuration: 0.82,
      color: th.accent,
      trailDensity: 0.95,
    });
  });

  // =========================================================================
  // Act 2 (6.0s – 12.0s): Brand Logo Assembly
  // =========================================================================
  add(5.45, (eng) => {
    const th = T();
    eng.spawnLaunchedShell({
      originSx: 0.15,
      sx: 0.15,
      sy: 0.30,
      flightDuration: 0.95,
      apexPause: 0.10,
      cometColor: th.primary,
      type: 'chrysanthemum',
      palette: th.primary,
      pistilColor: th.accent,
      radius: 0.17,
      count: 290,
      duration: 1.95,
    });
    eng.spawnLaunchedShell({
      originSx: 0.85,
      sx: 0.85,
      sy: 0.30,
      flightDuration: 0.95,
      apexPause: 0.10,
      cometColor: th.secondary,
      type: 'chrysanthemum',
      palette: th.secondary,
      pistilColor: th.accent,
      radius: 0.17,
      count: 290,
      duration: 1.95,
    });
  });

  add(6.10, (eng) => {
    if (cfg.showLogo === false) return;
    if (!timeline?.logoImage && !logoKind && !companyName) return;
    const th = T();
    const logoKey = `corpLogo_${logoKind}_${companyName}_${timeline?.logoImage ? 'img' : 'gen'}`;
    const logoPts = getShape(logoKey, () =>
      sampleCorporateLogo(
        { image: timeline?.logoImage ?? null, kind: logoKind, companyName },
        textPal()
      )
    );
    if (logoPts && logoPts.length > 0) {
      eng.spawnShapeFormation(logoPts, {
        appearTime: 0.24,
        holdDuration: 5.2,
        dissolveDuration: 0.55,
        burstFlash: true,
        radialCorona: true,
        coronaCount: 112,
        coronaRadius: 0.26,
        coronaColor: th.accent,
        sharpMode: true,
      });
    }
  });

  add(6.50, (eng) => {
    eng.spawnRainbowBayCarpet({ duration: 1.4, intensity: 0.92, waveCount: 2 });
  });

  // Brand-color salute shells bursting at 8.20s and 10.00s
  add(7.15, (eng) => {
    const th = T();
    eng.spawnLaunchedShell({
      originSx: 0.18,
      sx: 0.17,
      sy: 0.34,
      flightDuration: 0.95,
      apexPause: 0.10,
      cometColor: th.accent,
      type: 'strobe',
      palette: th.primary,
      coreColor: th.silverSpark,
      radius: 0.15,
      count: 260,
      duration: 1.9,
    });
    eng.spawnLaunchedShell({
      originSx: 0.82,
      sx: 0.83,
      sy: 0.34,
      flightDuration: 0.95,
      apexPause: 0.10,
      cometColor: th.accent,
      type: 'strobe',
      palette: th.secondary,
      coreColor: th.silverSpark,
      radius: 0.15,
      count: 260,
      duration: 1.9,
    });
  });

  add(8.95, (eng) => {
    const th = T();
    eng.spawnLaunchedShell({
      originSx: 0.14,
      sx: 0.14,
      sy: 0.36,
      flightDuration: 0.95,
      apexPause: 0.10,
      cometColor: th.secondary,
      type: 'peony',
      palette: th.warmAccent ?? th.primary,
      dualLayer: true,
      pistilColor: th.accent,
      radius: 0.16,
      count: 270,
      duration: 1.85,
    });
    eng.spawnLaunchedShell({
      originSx: 0.86,
      sx: 0.86,
      sy: 0.36,
      flightDuration: 0.95,
      apexPause: 0.10,
      cometColor: th.primary,
      type: 'peony',
      palette: th.coolAccent ?? th.secondary,
      dualLayer: true,
      pistilColor: th.accent,
      radius: 0.16,
      count: 270,
      duration: 1.85,
    });
  });

  // =========================================================================
  // Act 3 (12.0s – 24.0s): Annual KPI Data (1..8 dynamic metrics across 12.0s)
  // =========================================================================
  const sourceMetrics = Array.isArray(cfg.metrics) ? cfg.metrics : fallbackPreset.metrics;
  const metrics = sourceMetrics
    .filter((m) => {
      const lbl = String(m?.label ?? '').trim();
      const val = String(m?.valueText ?? formatMetricFullValue(m) ?? '').trim();
      return Boolean(lbl || val);
    })
    .slice(0, 8);

  if (metrics.length > 0) {
    const slotDur = 12.0 / metrics.length;
    metrics.forEach((metric, idx) => {
      const t0 = 12.0 + idx * slotDur;
      const label = String(metric?.label ?? '').trim();
      const finalValText = String(metric?.valueText ?? formatMetricFullValue(metric) ?? '').trim();
      const sub = String(metric?.sub ?? '').trim();
      const parsed = parseMetricValueString(finalValText);
      const useRolling = Boolean(parsed && slotDur >= 1.8);
      const lockTime = useRolling ? t0 + 0.50 : t0 + 0.08;
      const lockHold = useRolling
        ? Math.max(1.0, slotDur - 0.72)
        : Math.max(1.0, slotDur - 0.30);
      const lockDissolve = Math.min(0.24, Math.max(0.12, slotDur * 0.1));

      const isLeftFlank = idx % 2 === 0;
      const flankSx = isLeftFlank ? 0.16 : 0.84;

      if (useRolling) {
        add(t0, (eng) => {
          const roll1Val = formatParsedMetricRatio(parsed, 0.32);
          const pts = getShape(`corpMetric_${idx}_${label}_${roll1Val}_${sub}_r1`, () =>
            sampleCorporateMetric(label, roll1Val, sub, textPal(), {
              centerSy: 0.33,
              targetTotal: 8500,
            })
          );
          if (pts && pts.length > 0) {
            eng.spawnShapeFormation(pts, {
              appearTime: 0.04,
              holdDuration: 0.16,
              dissolveDuration: 0.04,
              burstFlash: false,
              radialCorona: false,
              sharpMode: true,
            });
          }
        });

        add(t0 + 0.24, (eng) => {
          const roll2Val = formatParsedMetricRatio(parsed, 0.74);
          const pts = getShape(`corpMetric_${idx}_${label}_${roll2Val}_${sub}_r2`, () =>
            sampleCorporateMetric(label, roll2Val, sub, textPal(), {
              centerSy: 0.33,
              targetTotal: 9500,
            })
          );
          if (pts && pts.length > 0) {
            eng.spawnShapeFormation(pts, {
              appearTime: 0.04,
              holdDuration: 0.18,
              dissolveDuration: 0.04,
              burstFlash: false,
              radialCorona: false,
              sharpMode: true,
            });
          }
        });
      }

      // Final LOCK + crisp flank brand fireworks
      add(lockTime, (eng) => {
        const th = T();
        const pts = getShape(`corpMetric_${idx}_${label}_${finalValText}_${sub}_lock`, () =>
          sampleCorporateMetric(label, finalValText, sub, textPal(), {
            centerSy: 0.33,
            targetTotal: 12000,
          })
        );
        if (pts && pts.length > 0) {
          eng.spawnShapeFormation(pts, {
            appearTime: 0.08,
            holdDuration: lockHold,
            dissolveDuration: lockDissolve,
            burstFlash: true,
            radialCorona: true,
            coronaCount: 72,
            coronaRadius: 0.19,
            coronaColor: th.accent,
            sharpMode: true,
          });
        }

        const accentPal = isLeftFlank ? th.primary : th.secondary;
        eng.spawnAerialShell({
          sx: flankSx,
          sy: 0.34,
          type: idx === metrics.length - 1 ? 'chrysanthemum' : 'peony',
          palette: accentPal,
          dualLayer: true,
          pistilColor: th.accent,
          radius: 0.145,
          count: 230,
          duration: 1.75,
        });

        const oppSx = isLeftFlank ? 0.84 : 0.16;
        eng.spawnComet({
          sx0: oppSx,
          sy0: 0.748,
          targetSx: oppSx,
          targetSy: 0.42,
          flightDuration: 0.78,
          color: th.accent,
          trailDensity: 0.85,
          sizeScale: 0.9,
        });
      });
    });
  }

  // =========================================================================
  // Act 4 (24.0s – 40.0s): Milestones Filmstrip & Sky Cinema
  // Keep center sky (sy 0.25..0.55) clean for the Milestone Sky Projector!
  // =========================================================================
  add(24.30, (eng) => {
    const milestonesTitle = String(cfg.milestonesTitle ?? '2026 · 年度大事记').trim();
    const milestonesSub = String(cfg.milestonesSub ?? companyName ?? '').trim();
    if (!milestonesTitle && !milestonesSub) return;
    const pts = getShape(`corpMilestonesHeader_${milestonesTitle}_${milestonesSub}`, () =>
      sampleCorporateTitle(milestonesTitle, milestonesSub, textPal(), {
        centerSy: 0.175,
        height: 0.068,
        targetTotal: 15000,
      })
    );
    if (pts && pts.length > 0) {
      eng.spawnShapeFormation(pts, {
        appearTime: 0.16,
        holdDuration: 14.5,
        dissolveDuration: 0.75,
        burstFlash: true,
        radialCorona: false,
        sharpMode: true,
      });
    }
  });

  // Rhythmic edge-flank fireworks every ~2.6s (24.6..37.6) without occluding center projector
  const milestoneBeats = [
    { t: 24.6, sxL: 0.15, sxR: 0.85, sy: 0.30, kind: 'peony' },
    { t: 27.2, sxL: 0.19, sxR: 0.81, sy: 0.38, kind: 'chrysanthemum' },
    { t: 29.8, sxL: 0.14, sxR: 0.86, sy: 0.32, kind: 'strobe' },
    { t: 32.4, sxL: 0.20, sxR: 0.80, sy: 0.40, kind: 'peony' },
    { t: 35.0, sxL: 0.15, sxR: 0.85, sy: 0.30, kind: 'chrysanthemum' },
    { t: 37.6, sxL: 0.18, sxR: 0.82, sy: 0.36, kind: 'strobe' },
  ];

  milestoneBeats.forEach((b, i) => {
    add(b.t, (eng) => {
      const th = T();
      const leftCol = i % 2 === 0 ? th.primary : (th.warmAccent ?? th.primary);
      const rightCol = i % 2 === 0 ? th.secondary : (th.coolAccent ?? th.secondary);

      eng.spawnLaunchedShell({
        originSx: b.sxL,
        sx: b.sxL,
        sy: b.sy,
        flightDuration: 0.92,
        apexPause: 0.09,
        cometColor: leftCol,
        type: b.kind,
        palette: leftCol,
        pistilColor: th.accent,
        radius: 0.115,
        count: 185,
        duration: 1.75,
      });
      eng.spawnLaunchedShell({
        originSx: b.sxR,
        sx: b.sxR,
        sy: b.sy,
        flightDuration: 0.92,
        apexPause: 0.09,
        cometColor: rightCol,
        type: b.kind,
        palette: rightCol,
        pistilColor: th.accent,
        radius: 0.115,
        count: 185,
        duration: 1.75,
      });
    });
  });

  // =========================================================================
  // Act 5 (40.0s – 50.0s): Team & Honors
  // =========================================================================
  add(40.40, (eng) => {
    const teamTitle = String(cfg.teamTitle ?? fallbackPreset.teamTitle ?? '').trim();
    const teamSub = String(cfg.teamSub ?? fallbackPreset.teamSub ?? '').trim();
    if (!teamTitle && !teamSub) return;
    const pts = getShape(`corpTeamTitle_${teamTitle}_${teamSub}`, () =>
      sampleCorporateTitle(teamTitle, teamSub, textPal(), {
        centerSy: 0.180,
        height: 0.072,
        targetTotal: 15000,
      })
    );
    if (pts && pts.length > 0) {
      eng.spawnShapeFormation(pts, {
        appearTime: 0.16,
        holdDuration: 8.8,
        dissolveDuration: 0.65,
        burstFlash: true,
        radialCorona: false,
        sharpMode: true,
      });
    }
  });

  // Warm golden & brand-color salute arcs at 41.0s, 44.0s, 47.0s
  add(40.05, (eng) => {
    const th = T();
    eng.spawnLaunchedShell({
      originSx: 0.18,
      sx: 0.18,
      sy: 0.34,
      flightDuration: 0.85,
      apexPause: 0.10,
      cometColor: th.accent,
      type: 'heroWillow',
      coreColor: th.willowCore ?? th.accent,
      tipColor: th.willowTip ?? th.primary,
      radius: 0.16,
      count: 220,
      willowDroop: 1.0,
      duration: 2.3,
    });
    eng.spawnLaunchedShell({
      originSx: 0.82,
      sx: 0.82,
      sy: 0.34,
      flightDuration: 0.85,
      apexPause: 0.10,
      cometColor: th.accent,
      type: 'heroWillow',
      coreColor: th.willowCore ?? th.accent,
      tipColor: th.willowAltTip ?? th.secondary,
      radius: 0.16,
      count: 220,
      willowDroop: 1.0,
      duration: 2.3,
    });
  });

  add(41.00, (eng) => {
    const th = T();
    eng.spawnRomanFan({
      centerSx: 0.30,
      sy0: 0.748,
      minAngle: -50,
      maxAngle: -10,
      count: 9,
      speed: 0.94,
      color: th.accent,
      cometColor: th.primary,
      staggerSec: 0.02,
      duration: 1.3,
      trailLife: 0.88,
    });
    eng.spawnRomanFan({
      centerSx: 0.70,
      sy0: 0.748,
      minAngle: 10,
      maxAngle: 50,
      count: 9,
      speed: 0.94,
      color: th.accent,
      cometColor: th.secondary,
      staggerSec: 0.02,
      duration: 1.3,
      trailLife: 0.88,
    });
  });

  add(43.00, (eng) => {
    const th = T();
    eng.spawnLaunchedShell({
      originSx: 0.24,
      sx: 0.23,
      sy: 0.32,
      flightDuration: 0.90,
      apexPause: 0.10,
      cometColor: th.primary,
      type: 'chrysanthemum',
      palette: th.primary,
      pistilColor: th.accent,
      radius: 0.165,
      count: 270,
      duration: 2.0,
    });
    eng.spawnLaunchedShell({
      originSx: 0.76,
      sx: 0.77,
      sy: 0.32,
      flightDuration: 0.90,
      apexPause: 0.10,
      cometColor: th.secondary,
      type: 'chrysanthemum',
      palette: th.secondary,
      pistilColor: th.accent,
      radius: 0.165,
      count: 270,
      duration: 2.0,
    });
  });

  add(44.00, (eng) => {
    const th = T();
    eng.spawnPeacockFan({
      sx: 0.26,
      sy0: 0.748,
      spreadDeg: 72,
      rayCount: 15,
      speed: 0.45,
      color: th.accent,
      duration: 1.25,
    });
    eng.spawnPeacockFan({
      sx: 0.74,
      sy0: 0.748,
      spreadDeg: 72,
      rayCount: 15,
      speed: 0.45,
      color: th.primary,
      duration: 1.25,
    });
  });

  add(46.00, (eng) => {
    const th = T();
    eng.spawnLaunchedShell({
      originSx: 0.15,
      sx: 0.16,
      sy: 0.35,
      flightDuration: 0.90,
      apexPause: 0.10,
      cometColor: th.accent,
      type: 'kamuro',
      coreColor: th.willowCore ?? th.accent,
      tipColor: th.accent,
      radius: 0.17,
      count: 220,
      willowDroop: 1.05,
      duration: 2.35,
    });
    eng.spawnLaunchedShell({
      originSx: 0.85,
      sx: 0.84,
      sy: 0.35,
      flightDuration: 0.90,
      apexPause: 0.10,
      cometColor: th.accent,
      type: 'kamuro',
      coreColor: th.willowCore ?? th.accent,
      tipColor: th.accent,
      radius: 0.17,
      count: 220,
      willowDroop: 1.05,
      duration: 2.35,
    });
  });

  add(47.00, (eng) => {
    eng.spawnRainbowBayCarpet({ duration: 1.45, intensity: 1.0, waveCount: 2 });
  });

  // =========================================================================
  // Act 6 (50.0s – 60.0s): Vision 2027 & Grand Finale
  // =========================================================================
  add(49.25, (eng) => {
    const th = T();
    eng.spawnLaunchedShell({
      originSx: 0.20,
      sx: 0.18,
      sy: 0.30,
      flightDuration: 1.05,
      apexPause: 0.12,
      cometColor: th.accent,
      type: 'heroWillow',
      coreColor: th.willowCore ?? th.accent,
      tipColor: th.willowTip ?? th.primary,
      radius: 0.20,
      count: 260,
      willowDroop: 1.08,
      duration: 2.6,
    });
    eng.spawnLaunchedShell({
      originSx: 0.80,
      sx: 0.82,
      sy: 0.30,
      flightDuration: 1.05,
      apexPause: 0.12,
      cometColor: th.accent,
      type: 'heroWillow',
      coreColor: th.willowCore ?? th.accent,
      tipColor: th.willowAltTip ?? th.secondary,
      radius: 0.20,
      count: 260,
      willowDroop: 1.08,
      duration: 2.6,
    });
  });

  add(50.30, (eng) => {
    const th = T();
    const futureTitle = String(cfg.futureTitle ?? fallbackPreset.futureTitle ?? '').trim();
    const slogan = String(cfg.slogan ?? fallbackPreset.slogan ?? '').trim();
    if (futureTitle || slogan) {
      const pts = getShape(`corpFutureTitle_${futureTitle}_${slogan}`, () =>
        sampleCorporateTitle(futureTitle, slogan, textPal(), {
          centerSy: 0.20,
          height: 0.12,
          targetTotal: 13500,
        })
      );
      if (pts && pts.length > 0) {
        eng.spawnShapeFormation(pts, {
          appearTime: 0.16,
          holdDuration: 4.5,
          dissolveDuration: 0.55,
          burstFlash: true,
          radialCorona: true,
          coronaCount: 96,
          coronaRadius: 0.24,
          coronaColor: th.accent,
          sharpMode: true,
        });
      }
    }
    eng.spawnRainbowBayCarpet({ duration: 1.6, intensity: 1.1, waveCount: 3 });
  });

  add(51.80, (eng) => {
    const th = T();
    eng.spawnLaunchedShell({
      originSx: 0.50,
      sx: 0.50,
      sy: 0.38,
      flightDuration: 1.10,
      apexPause: 0.14,
      cometColor: th.accent,
      type: 'kamuro',
      coreColor: th.willowCore ?? th.accent,
      tipColor: th.accent,
      radius: 0.24,
      count: 280,
      willowDroop: 1.12,
      duration: 2.75,
    });
  });

  // Final Logo Lock-up at 55.0s + Grand Finale Barrage (55.2s – 58.8s)
  add(55.00, (eng) => {
    if (cfg.showLogo === false) return;
    if (!timeline?.logoImage && !logoKind && !companyName) return;
    const th = T();
    const logoKey = `corpFinaleLogo_${logoKind}_${companyName}_${timeline?.logoImage ? 'img' : 'gen'}`;
    const logoPts = getShape(logoKey, () =>
      sampleCorporateLogo(
        { image: timeline?.logoImage ?? null, kind: logoKind, companyName },
        textPal()
      )
    );
    if (logoPts && logoPts.length > 0) {
      eng.spawnShapeFormation(logoPts, {
        appearTime: 0.18,
        holdDuration: 4.6,
        dissolveDuration: 0.50,
        burstFlash: true,
        radialCorona: true,
        coronaCount: 120,
        coronaRadius: 0.27,
        coronaColor: th.accent,
        sharpMode: true,
      });
    }
  });

  add(55.20, (eng) => {
    const th = T();
    eng.spawnRomanFan({
      centerSx: 0.28,
      sy0: 0.748,
      minAngle: -64,
      maxAngle: -10,
      count: 11,
      speed: 1.04,
      color: th.primary,
      cometColor: th.accent,
      staggerSec: 0.018,
      duration: 1.4,
      trailLife: 0.92,
    });
    eng.spawnRomanFan({
      centerSx: 0.72,
      sy0: 0.748,
      minAngle: 10,
      maxAngle: 64,
      count: 11,
      speed: 1.04,
      color: th.secondary,
      cometColor: th.accent,
      staggerSec: 0.018,
      duration: 1.4,
      trailLife: 0.92,
    });
    eng.spawnRainbowBayCarpet({ duration: 1.8, intensity: 1.18, waveCount: 3 });
  });

  add(55.45, (eng) => {
    const th = T();
    eng.spawnLaunchedShell({
      originSx: 0.15,
      sx: 0.14,
      sy: 0.30,
      flightDuration: 1.05,
      apexPause: 0.12,
      cometColor: th.accent,
      type: 'heroWillow',
      coreColor: th.willowCore ?? th.accent,
      tipColor: th.willowTip ?? th.primary,
      radius: 0.21,
      count: 270,
      willowDroop: 1.14,
      duration: 2.65,
    });
    eng.spawnLaunchedShell({
      originSx: 0.85,
      sx: 0.86,
      sy: 0.30,
      flightDuration: 1.05,
      apexPause: 0.12,
      cometColor: th.accent,
      type: 'heroWillow',
      coreColor: th.willowCore ?? th.accent,
      tipColor: th.willowAltTip ?? th.secondary,
      radius: 0.21,
      count: 270,
      willowDroop: 1.14,
      duration: 2.65,
    });
  });

  add(56.10, (eng) => {
    const th = T();
    eng.spawnLaunchedShell({
      originSx: 0.28,
      sx: 0.26,
      sy: 0.26,
      flightDuration: 1.08,
      apexPause: 0.12,
      cometColor: th.primary,
      type: 'chrysanthemum',
      palette: th.primary,
      pistilColor: th.accent,
      radius: 0.18,
      count: 320,
      duration: 2.1,
    });
    eng.spawnLaunchedShell({
      originSx: 0.72,
      sx: 0.74,
      sy: 0.26,
      flightDuration: 1.08,
      apexPause: 0.12,
      cometColor: th.secondary,
      type: 'chrysanthemum',
      palette: th.secondary,
      pistilColor: th.accent,
      radius: 0.18,
      count: 320,
      duration: 2.1,
    });
  });

  add(56.85, (eng) => {
    const th = T();
    eng.spawnLaunchedShell({
      originSx: 0.50,
      sx: 0.50,
      sy: 0.24,
      flightDuration: 1.12,
      apexPause: 0.14,
      cometColor: th.accent,
      type: 'heroWillow',
      coreColor: th.willowCore ?? th.accent,
      tipColor: th.willowTip ?? th.accent,
      radius: 0.27,
      count: 340,
      willowDroop: 1.18,
      duration: 2.75,
    });
    eng.spawnLaunchedShell({
      originSx: 0.12,
      sx: 0.11,
      sy: 0.42,
      flightDuration: 0.92,
      apexPause: 0.09,
      cometColor: th.primary,
      type: 'strobe',
      palette: th.primary,
      coreColor: th.silverSpark,
      radius: 0.145,
      count: 230,
      duration: 1.85,
    });
    eng.spawnLaunchedShell({
      originSx: 0.88,
      sx: 0.89,
      sy: 0.42,
      flightDuration: 0.92,
      apexPause: 0.09,
      cometColor: th.secondary,
      type: 'strobe',
      palette: th.secondary,
      coreColor: th.silverSpark,
      radius: 0.145,
      count: 230,
      duration: 1.85,
    });
  });

  add(57.80, (eng) => {
    const th = T();
    const fanPos = [0.16, 0.30, 0.50, 0.70, 0.84];
    fanPos.forEach((fx, i) => {
      eng.spawnPeacockFan({
        sx: fx,
        sy0: 0.748,
        spreadDeg: 72,
        rayCount: 15,
        speed: 0.46,
        color: i % 2 === 0 ? th.accent : (i === 1 ? th.primary : th.secondary),
        duration: 1.25,
      });
    });
  });

  add(58.40, (eng) => {
    const th = T();
    eng.spawnLaunchedShell({
      originSx: 0.22,
      sx: 0.20,
      sy: 0.36,
      flightDuration: 0.88,
      apexPause: 0.08,
      cometColor: th.accent,
      type: 'peony',
      palette: th.primary,
      dualLayer: true,
      pistilColor: th.accent,
      radius: 0.16,
      count: 260,
      duration: 1.65,
    });
    eng.spawnLaunchedShell({
      originSx: 0.78,
      sx: 0.80,
      sy: 0.36,
      flightDuration: 0.88,
      apexPause: 0.08,
      cometColor: th.accent,
      type: 'peony',
      palette: th.secondary,
      dualLayer: true,
      pistilColor: th.accent,
      radius: 0.16,
      count: 260,
      duration: 1.65,
    });
  });

  add(58.80, (eng) => {
    const th = T();
    for (const sx of [0.14, 0.34, 0.66, 0.86]) {
      eng.spawnComet({
        sx0: sx,
        sy0: 0.748,
        targetSx: sx,
        targetSy: 0.32,
        flightDuration: 0.78,
        color: th.accent,
        trailDensity: 1.0,
        sizeScale: 1.05,
      });
    }
  });
}
