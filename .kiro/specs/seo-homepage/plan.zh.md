# 首页 SEO 关键词铺排方案

2026-11-24 · 方案稿，确认后再开发。

## 结论

- **中文主词：数学公式画图。** 百度联想里它的续写是「画画、画爱心、画圣诞树、画图网站」，是艺术意图，和产品一致。副词用「数学公式生成艺术图案」「公式动画」。
- **英文主词：math art generator。** 副词用 equation art、math animation maker、graph art with equations。
- **长尾词放在模板目录区块。** 例如洛伦兹吸引子、傅里叶画圆、黄金角、分形、利萨如曲线。第二阶段再给每个模板做独立页。
- **页面结构照 pimg.app 的做法。** 首屏是工作台；往下是 12 个区块，每个 H2 写成一个用户会搜的任务；最后是常见问题和回到工作台的按钮。
- **每种语言一个 URL。** 现在的语言切换是浏览器本地切换，搜索引擎只能看到一种语言，必须先改。
- **需求最大的两个缺口是我们没有的图案：** 爱心公式（跳动的爱心、心形线、heart equation）和圣诞树。圣诞树要赶 12 月。
- **现在的标题要换掉。** 现在叫「数学动画工作室」，但「数学动画」在百度联想里全是儿童动画片。

## 1. 调研方法

手头没有付费关键词工具，所以这份方案不报搜索量。我用了三种公开信号，都在 2026-11-24 查询：

1. Google 自动补全（英文和 `hl=zh-CN`）。
2. 百度联想。补全和联想按查询热度排序，能说明「有人这么搜、搜的是什么意思」，说明不了量级。
3. 主要词的搜索结果页。用来看谁在排名、搜索意图是什么。

上线后用 Google Search Console 和百度资源平台的真实展现、点击数据校准，见第 7 节。

## 2. 参考：pimg.app 怎么排

我抓了它的英文页和 `/zh` 页的 HTML：

| 位置 | pimg.app 的做法 |
|---|---|
| title | 主词 + 同义词 + 品牌。英文是「Combine Images Online – Free Image Merger \| Pimg.app」，中文是「在线图片拼接 - 免费多图合成一张、长图拼接 \| Pimg.app」 |
| H1 | 很短，放在首屏工具顶部的小标题栏里，旁边一句口号。英文「Free Online Image Combiner」，中文「在线图片拼接」 |
| 首屏 | 就是工具本身 |
| 工具下方 | 约 20 个 H2。每个 H2 是一个具体任务，例如「拼长截图，自动去掉重复部分」；每块配一张真实效果图和图注 |
| 区块顺序 | 一句话介绍加卖点徽章（免费、不上传、无水印）→ 4 步教程 → 几种用法 → 逐个功能 → 隐私 → 快捷键 → 常见问题 → 专门任务页链接 → 结尾按钮 |
| 常见问题 | 问题就是搜索句，例如「How do I combine two images into one?」「Is Pimg.app free?」 |
| 多语言 | `/`、`/zh`、`/ja`、`/ko` 各一个 URL，带 hreflang 和 x-default |
| 结构化数据 | WebApplication，加一个价格为 0 的 Offer |
| 文风 | 写尺寸、步骤和按键，很少用形容词 |

我们照搬它的结构，不照搬篇幅：它有 20 多个功能，我们写 12 个区块就够了。

## 3. 关键词调研

### 3.1 中文

| 关键词 | 联想里的续写（说明意图） | 和产品的匹配 | 放在哪 |
|---|---|---|---|
| **数学公式画图** | 在线、工具、网站、画画、画爱心、画圣诞树、画人像 | 高 | title、H1、首段 |
| 数学公式生成 | 生成艺术图案、生成图像、生成动画教程、生成 3d 人物 | 高 | title 副词、S1 |
| 数学公式图案 | 大全、图片、怎么画、图片壁纸、头像图片 | 高 | S3 目录 H2 |
| 数学可视化 | 平台、软件、网站、工具 | 中（教学意图） | S4、S6 |
| 参数方程画图 | 在线、软件、绘制器 | 中（学生作图） | S4 正文一句 |
| 粒子动画 | 视频、素材、制作教程 | 中（设计师找素材） | S5 正文 |
| 数学的浪漫 | 浪漫公式、表白公式、文案 | 中（情感，适合小红书） | 社媒标签；爱心模板上线后的页面 |
| 爱心函数、笛卡尔爱心、心形线方程、跳动的爱心代码 | 公式、图像、怎么画、代码复制 | **需求很大，我们没有这个图案** | 新增模板后再用 |
| 洛伦兹吸引子、洛伦兹蝴蝶 | 联想里直接出现「洛伦兹蝴蝶」 | 高 | S3 卡片、模板页 |
| 傅里叶画图、傅里叶画圆、傅里叶画万物 | 绘图网站 | 高（对应「本轮星轨」） | S3、模板页 |
| 黄金螺旋 | 螺旋线、构图、怎么画 | 中（对应种子盘、鹦鹉螺） | S3 |
| 分形、分形艺术、分形图 | 曼德博集合 | 中（对应分形蕨、分形莲华；曼德博集合我们没有） | S3 |
| 三体运动 | 轨迹动态图、模型 | 中，**我们没有** | 新增模板可考虑 |
| 数学壁纸、数学公式图片壁纸 | 高清、手机、学霸 | 中（现在只能导出 720×1280） | 等有高清导出再用 |

**要避开的词：**

| 关键词 | 原因 |
|---|---|
| 数学动画 | 联想全是儿童动画片 |
| 公式动画 | 日文「公式」是「官方」的意思，结果里噪音多 |
| 生成艺术 | 联想全是艺术字和艺术签名 |
| 混沌 | 结果是馄饨和小说 |
| 数学艺术 | 联想是艺术字、手抄报、学校艺术节 |
| 函数图像生成器 | 用户要的是 GeoGebra 那类作图计算器 |

### 3.2 English

| 关键词 | 补全里的续写 | 匹配 | 放在哪 |
|---|---|---|---|
| **math art generator** | math pixel art generator | 高（工具意图） | title、H1、首段 |
| equation art、math equation art | desmos、math playground | 高 | S1 H2 |
| math animation generator / maker / creator | ai math animation generator | 中（结果被 AI 讲题视频占） | meta description、S2 |
| graph art | generator、maker、with equations | 中 | S1 正文 |
| mathematical art | artists、artwork、patterns、drawing | 中 | 正文 |
| generative art online | tool、free | 中 | 正文 |
| desmos art | contest、generator、equations、copy and paste、gallery | 邻近群体，不是我们的用户意图 | 常见问题「和 Desmos art 有什么不同」 |
| lorenz attractor | equations、simulation、animation、gif、art | 高 | S3、模板页 |
| fractal generator | online、online free、app | 高 | S3、模板页 |
| spirograph generator | online free、art generator、pattern generator | 高 | S3、模板页 |
| lissajous curve | generator、equation、simulator、3d | 高 | S3、模板页 |
| fourier epicycles | generator、drawing、online、heart | 高 | S3、模板页 |
| phyllotaxis、fibonacci spiral、golden ratio art | spiral、art、golden ratio | 高 | S3（种子盘） |
| mandala generator | online free、ai | 高 | S3（千瓣曼陀罗） |
| black hole simulation | online、desmos | 中 | S3（黑洞透镜） |
| heart equation | graph、desmos、3d、copy paste | **需求大，我们没有** | 新增模板后再用 |
| math wallpaper | aesthetic、phone、4k | 中 | 等有高清导出再用 |

**要避开的词：**

| 关键词 | 原因 |
|---|---|
| math art | 续写是 projects、worksheets、for kids，教育和手工意图 |
| generative art | 续写多是 AI 绘画 |
| formula art | 有同名品牌，意图混杂 |
| math video maker | 讲题视频意图 |
| particle animation | 续写是 css、js、after effects，开发者意图 |

### 3.3 谁在排名

- **公式生成画面的工具：** [imageonlinetools](https://www.imageonlinetools.com/create-animations-using-math-equations) 用逐像素公式出动画，[ArtByLogic](https://www.artbylogic.com/parametricart/spirograph/spirograph.htm) 做的是 spirograph。都只做一种功能，界面也旧。
- **标着「AI equation art」的页面：** 例如 [a1.art](https://a1.art/features/ai-equation-art-generator)，其实是 AI 生成图片，画面里的公式不是真的。
- **math animation：** 被 AI 讲题视频工具占了，例如 [Leadde](https://leadde.ai/it/solutions/math-animation)、[Mathify](https://mathify.dev/fr)、[animg.app](https://animg.app/ja/manim-for-educators)。
- **兴趣社群：** Desmos art 比赛，以及 yuruyurau 的「公式生物」。后者被 [80.lv](https://80.lv/articles/this-elegant-animation-is-made-purely-from-math) 和 [dynamicmath.xyz](https://www.dynamicmath.xyz/sea-creatures/) 报道过。

我们和它们的区别：画面里每个点都由屏幕上的公式算出来；拖滑杆时公式里的数字跟着变；能直接导出竖屏循环视频。文案里写成一句话：中文「画面里的公式是真的，每个点都是它算出来的」，英文「Real equations, not AI pictures of equations」。

## 4. 首页铺排

### 4.1 URL 和语言

- **建议：** `/` 放英文并设为 x-default，`/zh/` 放中文。
  - Google 是站外搜索流量的主要来源。
  - 站点放在 Cloudflare 上且没有备案，百度收录会慢；中文用户更多在小红书、抖音、B 站里搜到我们（见第 5 节）。
  - 如果你更看重中文，可以反过来放，结构不变。
- **每个版本的 HTML 直接写好该语言的文字。** 现在英文是由 JS 替换上去的，爬虫（尤其百度）看到的仍是中文。每个版本都要有 `<html lang>`、canonical，以及 hreflang（en、zh-Hans、x-default）。
- **语言切换改成跳转。** 切换语言时跳到另一个 URL。不按浏览器语言自动跳转；语言不符时在顶部提示一句「切换到中文？」。Google 的建议是[每种语言用不同 URL，不要靠 cookie 或浏览器设置切换](https://developers.google.com/search/docs/specialty/international/managing-multi-regional-sites)，并[用 hreflang 标出各语言版本](https://developers.google.com/search/docs/specialty/international/localized-versions)。

### 4.2 head

| | 中文 `/zh/` | English `/` |
|---|---|---|
| title | 数学公式画图 · 用公式生成艺术图案和动画 \| 公式生命 | Math Art Generator – Animated Equation Art \| Formula Vitae |
| description | 用真实的数学公式生成会动的艺术图案：洛伦兹蝴蝶、傅里叶画圆、黄金角等 43 个模板，拖动参数公式实时变化，一键导出抖音、小红书竖屏视频。免费，无需注册。 | Turn real equations into glowing particle animations. Drag a slider to change the formula, then export a 9:16 video for TikTok, Reels or Shorts. Free. |
| H1（首屏顶栏，小字） | 在线数学公式画图 | Math Art Generator |
| og:image | 新做一张 1200×630 分享图（现在没有） | 同左，英文版 |

结构化数据只用 WebApplication 一种：免费 Offer、两种语言、截图。

FAQPage 不加，因为不会再出富结果：Google 在 [2023 年 8 月把 FAQ 富结果限制为政府和医疗网站](https://developers.google.com/search/blog/2023/08/howto-faq-changes)，[2026 年 5 月全部停止展示](https://searchenginejournal.com/google-drops-faq-rich-results-from-search/574429)。常见问题照样写：问题本身就是搜索句，用户读得到，AI 搜索也会引用。

### 4.3 首屏（工作台）里的关键词

- **H1：** 放在顶栏 logo 旁边。桌面显示；手机上视觉隐藏但留在页面里，同一句话在 S1 的 H2 里还会出现。
- **模板卡的缩略图：** 现在 `alt` 是空的，改成「模板名 + 图案名」，例如「洛伦兹蝴蝶：洛伦兹吸引子粒子动画」。卡片的读屏名称来自 `aria-label`，改 `alt` 不影响无障碍。
- **模板目录要有静态版：** 现在的模板网格由 JS 生成，爬虫看不到。下面的 S3 目录用静态 HTML 列出全部模板和链接，补上这一块。

### 4.4 首屏以下的区块

每块写明 H2、要覆盖的词和内容。示例文案只写开头，确认后再写全文。

| # | H2（中文 / English） | 覆盖的词 | 内容 |
|---|---|---|---|
| S1 | 用数学公式生成会动的图案 / Turn equations into moving art | 数学公式画图、数学公式生成艺术图案 / math art generator、equation art、graph art | 两三句介绍，一排徽章（免费 · 无需注册 · 在浏览器里渲染 · 导出 9:16 视频 · 中英双语），一段循环示例 |
| S2 | 三步做一条数学公式动画 / How to make math art in 3 steps | 公式动画 / math animation maker | H3：选公式（或写一句描述）→ 拖动参数 → 导出视频 |
| S3 | 43 个公式图案：洛伦兹蝴蝶、傅里叶画圆、黄金角种子盘 / 43 formula patterns: Lorenz attractor, Fourier epicycles, golden-angle sunflower | 全部长尾词 | 按 4 组 H3 分组：混沌与物理、植物与生长、曲线与几何、公式生物。每张卡写名字和一行公式文字（例如 dx/dt = σ(y − x)），这行字能匹配「lorenz attractor equations」这类搜索；链接到 `/?t=lorenz`，第二阶段改成模板页 |
| S4 | 拖动滑杆，公式里的数字一起变 / Drag a slider, watch the equation change | 数学可视化、参数方程 / math visualization | 高亮截图和一段说明 |
| S5 | 导出抖音、小红书、TikTok、Reels 竖屏视频 / Export 9:16 videos for TikTok, Reels and Shorts | 粒子动画视频 / TikTok math video、loop animation | 720×1280、8 或 12 秒、首尾无缝循环、按钮挡不到的安全区、原创配乐、PNG 截图 |
| S6 | 讲解模式：12 秒讲清一个公式的来历 / Explainer mode: the story behind a formula | 数学科普、黄金角 / golden angle explained | 4 个讲解模板 |
| S7 | 同一个公式，换到 3D 看 / See the same equation in 3D | 3D 洛伦兹吸引子 / 3D lorenz attractor | 2D 和 3D 对比图 |
| S8 | 说出想要的画面，AI 帮你挑公式 / Describe it, get the equations | AI | **等「自由创作」方案上线后再加**，不为还没有的功能写文案 |
| S9 | 打开别人的公式，接着改 / Remix someone else's equation | — | 社区和 Remix |
| S10 | 免费，在浏览器里完成 / Free, and it runs in your browser | 免费、在线 / free、online | 不用注册；草稿和渲染都在本机；字体是开源许可 |
| S11 | 快捷键 / Keyboard shortcuts | — | 和帮助弹窗同一份 |
| S12 | 常见问题 / Questions | 问句形式的长尾词 | 见下 |
| — | 结尾按钮：开始用公式画图 / Start making math art | 主词 | 滚回顶部并把焦点放到画面 |

S1 示例文案：

- 中文：公式生命是一个在线数学公式画图工具。选一个公式，粒子会按公式一颗颗画出图案并动起来；拖动参数，屏幕上的公式和画面一起变。做好后导出竖屏视频，直接发抖音、小红书、TikTok 和 Reels。
- English: Formula Vitae is a math art generator that runs in your browser. Pick an equation and thousands of particles draw it and set it moving. Drag a slider and the numbers in the formula change with the picture. Then export a vertical video for TikTok, Reels or Shorts.

S12 常见问题（中文）：

- 公式生命免费吗？需要注册吗？
- 画面里的公式是真的吗？
- 和 Desmos、GeoGebra 有什么不同？
- 洛伦兹吸引子是什么？为什么叫蝴蝶效应？
- 怎么用数学公式画爱心？（爱心模板上线后再加）
- 导出的视频是什么格式、多大？
- 手机上能用吗？
- 能导出壁纸吗？
- 视频能商用吗？（见第 8 节第 5 条，核实前不写）

S12 常见问题（English）：

- Is it free?
- Are the equations real?
- How is this different from Desmos art?
- What is the Lorenz attractor?
- What size are the videos?
- Can I post them on TikTok?
- Does it work on my phone?
- How do I animate a heart equation?（爱心模板上线后再加）

### 4.5 用词规则

- **主词：** 在 title、H1、S1 的 H2 和首段、一张图的 alt、结尾按钮里各出现一次，全页 3 到 5 次，不堆砌。
- **副词：** 每个只放进一个 H2，正文里自然出现一两次。
- **长尾词：** 放进 S3 的卡片（名字加公式）和常见问题。
- **中英文：** 分开写，不逐字翻译。中文用「画图、洛伦兹蝴蝶、傅里叶画圆」，英文用「equation、attractor、epicycles」。

## 5. 中文站外：小红书、抖音、B 站

中文用户多半在这几个 App 里搜，网页搜索是次要入口。同一套词用在这些地方：

- 作品和视频的标题
- 话题标签
- 社区作品页的 title

建议的标签（来自上面的联想词，没有平台内搜索量数据）：

- 中文：#数学公式画图 #数学之美 #数学的浪漫 #洛伦兹吸引子 #蝴蝶效应 #傅里叶 #黄金螺旋 #分形 #粒子动画
- English: #mathart #mathematicalart #equationart #generativeart #lorenzattractor #fractal #satisfying

## 6. 第二阶段（建议，不在这次首页范围内）

1. **模板独立页。** 路径例如 `/t/lorenz-attractor` 和 `/zh/t/lorenz-attractor`。每页包括：H1（「洛伦兹吸引子动画」/「Lorenz Attractor Animation」）、文字版公式、来历说明（从 `docs/stories.md` 和 `docs/patterns.md` 来）、3 组参数预设、「在工作台打开」按钮。页面由数据生成，但每页内容都不一样。先做 15 个精选模板，再做其余的。
2. **社区作品改成路径 URL**（例如 `/w/<id>`），并给每件作品生成分享图。分享图是上一轮记下的未完成项。
3. **补需求缺口的模板：** 跳动的爱心（心形线）、圣诞树（赶 12 月）、三体、曼德博集合。
4. **收录基础：** sitemap.xml、robots.txt，并提交到 Google Search Console 和百度资源平台。
5. **高清导出：** PNG 壁纸（1440×3200）和 1:1 头像，对应「数学壁纸」「数学公式头像」「math wallpaper」。

## 7. 开发时要改的技术点

1. **两个静态 HTML。** `public/index.html`（英文）和 `public/zh/index.html`（中文）由一个构建脚本从同一份模板加两份文案生成。JS 从 `<html lang>` 读语言，不再用 localStorage 决定语言；用户主动切换时跳转到对应 URL。
2. **首屏和性能。** 工作台保持一屏高（现在已是视口高度减顶栏）。下面的区块加 `content-visibility: auto`，图片懒加载，复用现有 WebP 缩略图，首屏下载量不变。
3. **滚动和快捷键。**
   - 现在空格和方向键在页面上会被工作台拦截，翻页会失灵。改成只在工作台位于视口内时生效。
   - 3D 画布上的滚轮缩放保留。
   - 首屏底部加一个「向下了解 ↓」。
4. **手机。** 画面的吸顶只在工作台区块内生效（sticky 受父元素约束），滚到内容区后画面自然离开。
5. **社区。** 社区仍用 `#community` 时，内容区块只在创作台视图显示。
6. **测试。** 检查两种语言的 title、description、hreflang、canonical 和唯一 H1；现有首屏布局检查（verify-ui）继续通过；跑一遍 Lighthouse SEO。
7. **上线后跟踪。** 在 Search Console 和百度资源平台看 4 周展现和点击，按真实数据调整 title 和 H2。

## 8. 需要你决定

1. `/` 放英文还是中文？我建议放英文。
2. 正式域名用什么？
3. 这次要不要同时做模板独立页？我建议先做首页，下一步做 15 个精选模板页。
4. 要不要新增「跳动的爱心」和「圣诞树」模板？这是需求最大的两个缺口，圣诞树要在 12 月中前上线才有用。
5. 导出的视频能不能写「可商用」？原型里 4 个模板的公式出处还没核实（`docs/patterns.md` 里有记录），核实之前常见问题里不写这句。
