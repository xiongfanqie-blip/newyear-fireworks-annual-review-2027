# 2027 4K 跨年烟花与企业年度回顾 · 双版本源码

本仓库包含两套基于 **Three.js + WebGL** 打造的 3D 实景海湾跨年烟花与年度回顾互动源码，开箱即用、支持高度自由定制与一键导出分享：

- **`couple-newyear-2027/`** — 个人 / 情侣跨年回忆版（默认端口 `5192`）：32 秒跨年仪式感烟花秀（倒计时、2027 跨年主字、萌羊贺岁、星河回忆照片/视频墙、天梯双侧寄语、锦冠终章），也支持一键切换企业模式。
- **`corporate-annual-review-2027/`** — 企业 / 团队年度回顾版（默认端口 `5193`）：60 秒六幕企业年度盛典（开场序幕 → 透明底 Logo 粒子化 → 年度核心数据 KPI → 3D 大事记胶片巨幕 → 团队与荣誉致敬 → 2027 展望与 Slogan）。

---

## 一、环境要求

- **Node.js 18+**（推荐 Node.js 18 / 20 / 22 LTS，自带 `npm`）
- 现代桌面或移动端浏览器（支持 WebGL2，推荐 Chrome / Edge / Safari）

---

## 二、3 步快速启动

### 1. 个人 / 情侣跨年回忆版（`couple-newyear-2027/`）

```bash
git clone <repository-url>
cd newyear-fireworks-annual-review-2027/couple-newyear-2027
npm install
npm run dev
```

启动成功后，在浏览器打开：**`http://localhost:5192/`**

### 2. 企业 / 团队年度回顾版（`corporate-annual-review-2027/`）

```bash
git clone <repository-url>
cd newyear-fireworks-annual-review-2027/corporate-annual-review-2027
npm install
npm run dev
```

启动成功后，在浏览器打开：**`http://localhost:5193/`**

> **提示**：如需打包上线部署，可执行 `npm run build`，生成的静态文件位于 `dist/` 目录，可托管至任意静态服务器、Nginx、Vercel 或 Netlify。

---

## 三、常用快捷键与交互操作

| 操作 / 按键 | 功能说明 |
| --- | --- |
| **点击夜空** | 在点击位置自由发射一颗烟花 |
| **`Shift + 点击夜空`** | 在点击位置放飞一盏 3D 写实孔明灯（愿景灯） |
| **`Space`（空格）** | 播放 / 暂停烟花秀与背景音乐 |
| **`R`** | 从头重播完整演出 |
| **`P`** | 定格子弹时间鉴赏（冻结画面并环绕欣赏烟花粒子与水面倒影） |
| **`M`** | 一键静音 / 恢复音乐与烟花音效 |
| **`H`** | 隐藏 / 显示底部控制栏（适合录屏与纯享投屏） |
| **鼠标拖拽 / 滚轮** | 自由旋转视角、缩放镜头（开启无人机运镜时可切换为自动电影运镜） |

---

## 四、核心定制功能亮点

1. **自由修改各幕主副标题（留空即隐藏）**
   - 打开右侧定制/配置面板，任意幕的主标题、副标题、署名或 Slogan 均可实时修改；**将输入框清空即自动隐藏该文字模块**，适合不同场景裁剪。
2. **透明底 Logo 粒子化（企业版 & 企业模式）**
   - 支持上传透明背景 PNG / SVG / WebP 品牌 Logo，引擎会自动采样轮廓与色彩生成高空 3D 烟花粒子阵列，也支持一键恢复 4 大行业几何徽标（科技互联网 / 制造实业 / 金融地产 / 新能源文旅）。
3. **年度核心数据 KPI 自由增删改**
   - 支持 **1–8 组**核心业绩指标自由添加、删除与修改（数值、单位/后缀、指标名称），高空 3D 粒子数字实时同步更新。
4. **大事记 / 回忆墙支持逐条换图片或视频**
   - 个人版支持批量上传照片/视频，并可切换「时光流逝漂流」「年度总结巡礼」或「隐藏」；
   - 企业版支持逐条编辑月份、标题、描述，并**逐条单独上传替换图片或 MP4/WebM 视频**。
5. **实景背景支持换图片或视频（带水面实时倒影）**
   - 内置多套 16:9 夜景水岸实景预设，同时支持上传本地图片或 MP4/WebM 动态视频作为背景；提供「海湾融合（带水面倒影）」与「全屏背景」两种模式及氛围压暗滑块。
6. **3D 写实孔明灯自由开关**
   - 可在面板中一键开启/关闭漫天飘升的 3D 孔明灯，或按住 `Shift + 点击夜空` 随时手动放飞许愿灯。
7. **JSON 配置一键导出 / 导入 & 专属链接分享**
   - 企业版支持将定制好的公司名称、标题、KPI、大事记及主题配色**一键导出为 JSON 文件**或**导入恢复**，方便团队协作与多套方案切换；个人版支持复制专属分享链接。

---

## 五、附赠：16:9 夜景水岸实景 AI 背景提示词

如需使用主流 AI 绘图工具生成与本引擎水面倒影完美契合的新背景图，建议严格保留 **16:9 横屏** 与 **画面下方约 25% 为平静水面（水岸线位于画面垂直约 75% 高度）**、**上方约 75% 为深邃夜空（留出充足空白供烟花绽放）** 的构图：

### 1. 盛唐金阁夜景（古风宫阙水岸）
> **Prompt**：`Ultra-detailed 4K cinematic wide shot, 16:9 aspect ratio. Ancient Tang dynasty golden pavilion and curved stone bridge perched quietly along the distant waterfront horizon at roughly 75% down from the top of the frame. The upper 70% of the frame is a vast, calm, deep midnight-blue clear night sky with faint stars and zero fireworks, leaving huge clean dark sky space for fireworks. The bottom 25% is a mirror-like calm dark lake reflecting warm golden lantern lights of the pavilion. Tranquil atmosphere, photorealistic, architectural night photography, 35mm wide lens, subtle mist.`

### 2. 江畔 CBD 总部夜景（现代都市天际线）
> **Prompt**：`Ultra-detailed 4K cinematic wide architectural night photography, 16:9 aspect ratio. Modern metropolitan CBD glass skyscraper skyline along a distant riverfront horizon positioned at about 75% down from the top edge. Warm amber and cool cyan office window lights glowing softly across the towers. The upper 70% is an expansive, unobstructed deep indigo-black night sky with clean dark negative space and no fireworks. The lower 25% is a wide, calm dark river surface with shimmering vertical city light reflections. Crisp, photorealistic, wide-angle lens.`

### 3. 科技园区湖景（未来感创新园区）
> **Prompt**：`Ultra-detailed 4K cinematic wide shot, 16:9 aspect ratio. Sleek futuristic tech campus with low-profile curved glass research buildings and glowing warm-white architectural strips nestled along a calm lakeside horizon at 75% vertical height from top. Surrounded by dark pine silhouettes. The upper 70% is a vast, clean deep midnight sky with subtle stars and empty dark space. The bottom 25% is tranquil dark lake water softly reflecting the warm and cool blue campus lights. Photorealistic, ultra-clean composition.`

### 4. 现代智造基地夜景（工业港区灯火）
> **Prompt**：`Ultra-detailed 4K cinematic wide night landscape, 16:9 aspect ratio. Modern smart manufacturing industrial park and illuminated harbor gantry cranes silhouetted along a distant coastal bay horizon positioned at 75% down from the top of the frame. Warm golden floodlights and subtle cyan indicator lights along the automated factory roofline. The upper 70% is a vast, unobstructed deep twilight-navy sky with plenty of empty dark space. The bottom 25% is calm dark harbor water catching gentle golden reflections. Photorealistic, cinematic wide angle.`

---

祝你 2027 新年快乐，盛典圆满！
