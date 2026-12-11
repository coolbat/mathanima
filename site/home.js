// Copy for the two homepages (/ in English, /zh/ in Chinese): head tags, the
// sections below the studio, and the template directory. Keyword placement
// follows output/plans/seo-keywords.md. scripts/build-pages.mjs turns this
// into public/index.html and public/zh/index.html.

/** The site's address (canonical, hreflang and the sitemap use it) and its source code (linked in the footer). A fork changes both. */
export const SITE = Object.freeze({
  origin: 'https://mathanima.com',
  repo: 'https://github.com/coolbat/mathanima',
  ogImage: { en: '/og/home-en.jpg', zh: '/og/home-zh.jpg' },
});

// Directory groups and their templates; every template appears exactly once.
export const GROUPS = [
  { key: 'chaos', ids: ['lorenz', 'rossler', 'galaxy-collision', 'black-hole', 'harmonograph', 'interference', 'breather',
    'galaxy', 'binary-vortex', 'accretion', 'supernova', 'nebula', 'aurora', 'crescent', 'celestial-engine'] },
  { key: 'growth', ids: ['seedhead', 'christmas-tree', 'barnsley-fern', 'fern', 'lotus-mandala', 'lotus', 'ginkgo',
    'dandelion', 'heartflower', 'collatz', 'nautilus'] },
  { key: 'curves', ids: ['heart', 'times-circle', 'epicycles', 'lissajous', 'spirograph', 'torusknot', 'mobius', 'hopf', 'mandala'] },
  { key: 'creatures', ids: ['dragon', 'jellyfish', 'mesh-jelly', 'creature-kelp', 'feather', 'phoenix', 'anemone', 'manta',
    'butterfly', 'shoal'] },
];

// One line of each formula, in plain text so search engines can read it.
export const ONE_LINE = {
  lorenz: 'dx/dt = σ(y − x),  dz/dt = xy − βz',
  rossler: 'dx/dt = −y − z,  dz/dt = b + z(x − c)',
  'galaxy-collision': 'r̈ = −Σ Mₖ(r − Rₖ) / (|r − Rₖ|² + ε²)^(3/2)',
  'black-hole': 'b² − s·b − 4M·d = 0',
  harmonograph: 'X = e^(−1.3u)·(0.67 sin(2.7s + 0.2t) + …)',
  interference: 'A = sin(12d₊ − t) + sin(12d₋ + t)',
  breather: 'x = −u + 2r·cosh(au)·sinh(au) / d',
  galaxy: 'θ = 4π·r/175 + 2πm/3 + 0.35t',
  'binary-vortex': 'θ = σ(2πm/3 + 4.68π(1 − u) − 0.38t)',
  accretion: 'θ = 2πv + t(1 − r)',
  supernova: 'r = s(0.8 + 0.13 sin 1.2t + 0.19 cos(8θ + 2s − t))',
  nebula: 'r = 0.68 + 0.29 cos φ,  φ = 5θ + 2πv + 0.65t',
  aurora: 'X = 2u − 1 + 0.28 sin(2πv + 0.7t)',
  crescent: '(X − δ)² + (Y + 0.12)² > 0.757',
  'celestial-engine': 'r = 42 + 19g + 5 sin(5θ + 0.7g + 0.5t)',
  seedhead: 'θₙ = n × 137.5°,  r = c·√n',
  'christmas-tree': 'θₙ = n·137.5°,  sₙ = √(n/N)',
  'barnsley-fern': 'f₂: (x, y) → 0.85·R(x, y) + (0, 1.6)',
  fern: 'θ = 2π·1.65s + 0.2t,  r = 0.88(1 − 0.84s)',
  'lotus-mandala': 'θ = 2πk/8 + ℓπ/8 + (−1)ˡ·0.09t',
  lotus: 'θ₀ = 2πk/8 + 0.29j',
  ginkgo: 'X = r sin θ,  Y = 0.45 − 1.42r cos θ',
  dandelion: 'θ = kπ(3 − √5) + 0.14t',
  heartflower: 'r = ρ(0.55 + 0.45|sin(5θ/2 + (0.6 + ℓ)t)|)',
  collatz: 'n → n/2  or  n → 3n + 1',
  nautilus: 'r = e^(0.18(θ − 2π·2.6))',
  heart: 'x = 16 sin³θ,  y = 13 cos θ − 5 cos 2θ − 2 cos 3θ − cos 4θ',
  'times-circle': 'P(k) → P(m·k mod N)',
  epicycles: 'z(θ) = e^(iθ) + 0.45·e^(6iθ) + 0.162·e^(−4iθ)',
  lissajous: 'X = sin(3θ + φ),  Y = 0.84 sin 4θ',
  spirograph: 'X = ((R − r) cos θ + d cos kθ) / R',
  torusknot: 'r = 0.61 + 0.32 cos 3θ',
  mobius: 'r = 0.66 + s cos(θ/2)',
  hopf: '(z₁, z₂) = (cos(θ/2)·e^(iψ), sin(θ/2)·e^(i(ψ + φ)))',
  mandala: 'r = (28 + 22g)(0.83 + 0.15 cos 9θ)',
  dragon: 'k = (4 + 3 sin(y/9 − t)) cos(x/22)',
  jellyfish: 'r = 130 sin w·P·(1 + 0.05 sin(7u + 3t))',
  'mesh-jelly': 'r(s, φ) = (sin(πs/2) + 0.3s⁴)·P',
  'creature-kelp': 'k = (5 + 2.5 sin(1.7y − t)) cos(x/29)',
  feather: 'φ ← φ − 1.35(2.4 + 0.8 sin(5s + 0.8t))(0.3 + 3a²)/90',
  phoenix: 'X = 200 ± (20 + uL cos θ + ν sin θ)',
  anemone: 'θ = 2πk/16 + 0.075ℓ + 0.12t',
  manta: 'r = (1 − |u|)^0.65',
  butterfly: 'r = λu^0.61 (0.87 + 0.09 cos 9φ)',
  shoal: 'φ = 2πk/6 + 0.18t',
};

const en = {
  htmlLang: 'en',
  title: 'Math Art Generator – Animated Equation Art | MathAnima',
  description: 'Turn real equations into glowing particle animations: the Lorenz attractor, the heart curve and 43 more. Export 9:16 loops for TikTok, Reels and Shorts. Free.',
  ogTitle: 'MathAnima – Math Art Generator',
  ogAlt: 'Particle animations drawn from equations: a Lorenz butterfly, a beating heart and a black hole',
  h1: 'Math Art Generator',
  noscript: 'Turn on JavaScript to use the MathAnima studio.',
  scrollCue: 'Learn more',
  langHint: 'This page is also available in Chinese.',
  langHintGo: '中文版',
  langHintClose: 'Close',
  sections: {
    intro: {
      h2: 'Turn equations into moving art',
      body: 'MathAnima is a math art generator that runs in your browser. Pick an equation and thousands of particles draw it and set it moving. Drag a slider and the numbers in the formula change with the picture. Then export a vertical video for TikTok, Reels or Shorts.',
      badges: ['Free', 'Runs in your browser', '9:16 video export', '45 formulas', 'English and Chinese'],
    },
    steps: {
      h2: 'How to make math art in 3 steps',
      items: [
        ['Pick a formula, or describe a picture', 'Start from 45 formulas, search them by name, or write one sentence and choose from four ideas.'],
        ['Drag the sliders', 'Each slider is a number in the formula. The number lights up on screen while it changes.'],
        ['Export a 9:16 video', 'An MP4 of 8 or 12 seconds that loops without a seam, with music if you want it.'],
      ],
    },
    directory: {
      h2: '45 equations to start from: the Lorenz attractor, Fourier epicycles, the heart curve',
      intro: 'Every picture below is drawn by the formula under its name. Open one and change its numbers.',
      groups: { chaos: 'Chaos, physics and the cosmos', growth: 'Plants and growth', curves: 'Curves and geometry', creatures: 'Formula creatures' },
      open: 'Open {name} in the studio',
    },
    sliders: {
      h2: 'Drag a slider, watch the equation change',
      body: 'Each slider is one number in the formula, such as ρ in the Lorenz equations. As you drag it, that number lights up in the picture and in the formula card, so you can see what each term does. “Copy full formula” copies it with the current values.',
    },
    export: {
      h2: 'Export 9:16 videos for TikTok, Reels and Shorts',
      body: 'Videos are 720 × 1280 and 8 or 12 seconds long. The last moment blends into the first, so the clip loops without a seam. Titles and formulas stay clear of the buttons and captions that TikTok, Reels and Shorts lay over a video. Add one of three original music tracks, or save a still as PNG.',
    },
    explain: {
      h2: 'Explainer mode: the story behind a formula in 12 seconds',
      body: 'Four formulas come with a short script: Sunflower Head, Times-Table Circle, Collatz Coral and Epicycles. The rule appears, the picture grows step by step, one number changes, and the video ends with where the idea comes from and a question for your viewers. Captions are in English or Chinese.',
    },
    space: {
      h2: 'See the same equation in 3D',
      body: 'Switch to 3D and the particles get real depth. Drag to turn the camera; scroll or pinch to zoom. The Lorenz attractor, the Hopf fibration and the Christmas tree are defined in 3D space, so every angle shows the same shape.',
    },
    ai: {
      h2: 'Describe a picture and get the equations',
      body: 'Write what you want to see, like “a golden butterfly flapping in chaos”, and get four ideas: a formula from the library, two formulas blended together, or a new formula written for you. Every idea is real math that you can open, edit and export, not a painted image. The built-in AI needs a free account; with your own Gemini, DeepSeek or Kie.ai API key you need none.',
      fusion: 'You can also blend two formulas yourself: one turns into the other and back, both play at once, or the pattern repeats around a circle like a kaleidoscope.',
    },
    remix: {
      h2: 'Open someone else’s formula and keep going',
      body: 'Publish a piece to the community and anyone can open its exact settings and remix it. Remixes link back to the original.',
    },
    free: {
      h2: 'Free, and it runs in your browser',
      body: 'The studio is free. Drawing and video encoding happen on your device, and drafts stay in this browser. You only need an account for the built-in AI generation. The fonts are open source: KaTeX’s Computer Modern (MIT) and LXGW WenKai (OFL).',
    },
    keys: { h2: 'Keyboard shortcuts' },
    faq: {
      h2: 'Questions',
      items: [
        ['Is MathAnima free?', 'Yes. Templates, sliders, 3D, video export and publishing are free. The built-in AI generation needs a free account and has a daily limit. You can also use your own Gemini, DeepSeek or Kie.ai API key: no account and no limit, and the service bills you directly.'],
        ['Do I need an account?', 'Only for the built-in AI generation, and not even for that if you use your own API key. Everything else works as soon as the page opens.'],
        ['Are the equations real?', 'Yes. Every point on screen is computed from the formula shown with it, at the values you set. To stay readable on a phone, some formulas leave out bookkeeping such as how the points are numbered; “Copy full formula” gives the complete version.'],
        ['How is this different from Desmos art?', 'Desmos is a graphing calculator: you type equations, it plots them, and sliders can animate them. MathAnima is a video tool: it starts from finished formulas made of thousands of moving particles, adds glow and camera moves, and exports a looping 9:16 video.'],
        ['What is the Lorenz attractor?', 'Three equations that Edward Lorenz wrote in 1963 as a simple model of convection in the air. Its path never repeats and never settles, and two starting points that differ by a hair soon go separate ways, which is where the idea of the “butterfly effect” comes from. Here, six streams of particles follow one path around its two wings.'],
        ['How do I animate a heart equation?', 'Open Beating Heart. Its outline is the curve x = 16 sin³θ, y = 13 cos θ − 5 cos 2θ − 2 cos 3θ − cos 4θ. The heart rate slider sets the beats per minute and the beat slider sets how far it swells.'],
        ['What size are the videos?', '720 × 1280 pixels, 8 or 12 seconds, as MP4 (WebM in browsers that cannot record MP4), with or without music.'],
        ['Can I post the videos on TikTok?', 'Yes. They are vertical 9:16, and titles and formulas sit where the app’s buttons and captions do not cover them.'],
        ['Does it work on my phone?', 'Yes. On a phone the picture stays at the top while you change settings below it. Video export works best in Chrome or Edge.'],
      ],
    },
    cta: 'Start making math art',
  },
  footer: { privacy: 'Privacy', source: 'Source code', other: '中文', otherLang: 'zh-CN' },
  signInPrivacy: 'Signing in means you agree to the <a href="/privacy/">privacy notice</a>.',
  privacy: {
    title: 'Privacy notice | MathAnima',
    description: 'What MathAnima stores, why, for how long, and how to delete it.',
    h1: 'Privacy notice',
    updated: 'Last updated 11 December 2026.',
    sections: [
      ['Without an account', [
        'The studio works without signing in. Your draft, language choice and the keys for taking down your published works stay in this browser (local storage). We do not see them.',
        'There are no ads and no analytics or tracking cookies.',
      ]],
      ['Publishing a work', [
        'A published work is public: its title, the name you give (or “anonymous”) and its settings. It is not linked to any account. The key that lets you take it down stays in your browser; the server keeps only a hash of it.',
      ]],
      ['Signing in (only for the built-in AI)', [
        'We store your email address and when you signed up and last signed in.',
        'Sign-in codes are stored only as keyed hashes and stop working after 10 minutes or 5 wrong tries. To stop the form being used to flood an inbox, we count the codes sent to each address per day under a hash of the address, and delete the count the next day.',
        'Your session is one HttpOnly cookie named fv_session that lasts 30 days. The server keeps only a hash of it.',
        'We count your AI generations per day to apply the daily limit, and delete the counts after 30 days.',
      ]],
      ['AI generation', [
        'When you press Generate or send a change, your description and the current picture’s settings (not its title) go to an AI model on Cloudflare Workers AI. We do not keep the text you write. The same request within 24 hours reuses the earlier ideas; that cache is keyed by a hash and holds only the generated ideas.',
      ]],
      ['Your own API key', [
        'If you choose your own Gemini, DeepSeek or Kie.ai key in AI settings, the key is saved only in this browser (local storage). With each generation it travels to our server inside the request, and the server passes it straight to that service and forgets it: the key is never stored or logged. Your description and the picture’s settings then go to that service instead of Workers AI, under its own terms and privacy policy, and it bills your account. Remove the key at any time with Remove key.',
      ]],
      ['Who handles the data', [
        'Cloudflare hosts the site and provides the database (D1), the AI model (Workers AI) and the sign-in emails (Email Service).',
        'This notice covers mathanima.com. The code is open source under the MIT license; copies that other people run are their responsibility and may handle data differently.',
      ]],
      ['Deleting your data', [
        'Open Account in the studio and choose Delete account: your email, sessions and usage counts are erased at once. To take down a work, open it in the browser that published it and choose Take down.',
      ]],
    ],
    back: 'Back to the studio',
  },
};

const zh = {
  htmlLang: 'zh-CN',
  title: '数学公式画图 · 用公式生成艺术图案和动画 | 公式生命',
  description: '用真实的数学公式生成会动的艺术图案：洛伦兹蝴蝶、傅里叶画圆、跳动的爱心等 45 个公式。拖动参数，公式和画面一起变；一键导出抖音、小红书竖屏视频。免费使用。',
  ogTitle: '公式生命 · 在线数学公式画图',
  ogAlt: '由公式画出的粒子动画：洛伦兹蝴蝶、跳动的爱心和黑洞',
  h1: '在线数学公式画图',
  noscript: '开启 JavaScript 后即可使用公式生命工作室。',
  scrollCue: '了解更多',
  langHint: '这个页面也有英文版。',
  langHintGo: 'English',
  langHintClose: '关闭',
  sections: {
    intro: {
      h2: '用数学公式生成会动的图案',
      body: '公式生命是一个在线数学公式画图工具。选一个公式，几千个粒子会按公式画出图案并动起来；拖动参数，屏幕上的公式和画面一起变。做好后导出竖屏视频，直接发抖音、小红书、TikTok 和 Reels。',
      badges: ['免费', '在浏览器里渲染', '导出 9:16 视频', '45 个公式', '中英双语'],
    },
    steps: {
      h2: '三步做一条数学公式动画',
      items: [
        ['选一个公式，或写一句描述', '从 45 个公式开始，可以按名字搜索；也可以写一句想要的画面，从 4 个方案里挑一个。'],
        ['拖动滑杆', '每个滑杆都是公式里的一个数，拖动时这个数会在画面里亮起。'],
        ['导出 9:16 竖屏视频', 'MP4，8 或 12 秒，首尾无缝循环，可以加配乐。'],
      ],
    },
    directory: {
      h2: '45 个公式图案：洛伦兹蝴蝶、傅里叶画圆、跳动的爱心……',
      intro: '下面每个图案都由它名字下面的公式画出。点开一个，改改里面的数。',
      groups: { chaos: '混沌、物理与星空', growth: '植物与生长', curves: '曲线与几何', creatures: '公式生物' },
      open: '在工作台打开「{name}」',
    },
    sliders: {
      h2: '拖动滑杆，公式里的数字一起变',
      body: '每个滑杆都对应公式里的一个数，比如洛伦兹方程里的 ρ。拖动时，这个数在画面和公式卡里亮起，看得出每一项管什么。「复制完整公式」会带上当前的数值。',
    },
    export: {
      h2: '导出抖音、小红书、TikTok、Reels 竖屏视频',
      body: '视频 720 × 1280，8 或 12 秒。结尾淡入开头，首尾无缝循环。标题和公式放在平台按钮和文案挡不到的区域。可以加三首原创配乐之一，也可以存一张 PNG。',
    },
    explain: {
      h2: '讲解模式：12 秒讲清一个公式的来历',
      body: '种子盘、倍数圆环、考拉兹海藻和本轮星轨带讲解脚本：先点出规则，再让图案一步步长出来，改一个数看变化，最后给出来历和一个问题。字幕可选中文或英文。',
    },
    space: {
      h2: '同一个公式，换到 3D 看',
      body: '切到 3D，粒子有了真实的深度。拖动旋转，滚轮或双指缩放。洛伦兹吸引子、霍普夫纤维和圣诞树都是在三维空间里定义的，换任何角度都是同一个形状。',
    },
    ai: {
      h2: '说出想要的画面，AI 帮你挑公式、写公式',
      body: '写一句想看的画面，比如「金色的蝴蝶在混沌里扇翅膀」，会得到 4 个方案：公式库里的一个公式、两个公式的融合，或者专门写的新公式。每个方案都是真的数学，可以打开、修改、导出，不是画出来的图片。系统自带的 AI 需要登录；用自己的 Gemini、DeepSeek 或 Kie.ai API key 则不用登录。',
      fusion: '你也可以自己融合两个公式：一个变成另一个再变回来，两个同时播放，或者像万花筒一样绕一圈重复。',
    },
    remix: {
      h2: '打开别人的公式，接着改',
      body: '把作品发布到社区，任何人都能打开它的全部参数接着改；Remix 会链接回原作品。',
    },
    free: {
      h2: '免费，在浏览器里完成',
      body: '工作台免费使用。绘制和视频编码都在你的设备上完成，草稿只存在这个浏览器里。只有系统自带的 AI 生成需要账号。字体是开源字体：KaTeX 的 Computer Modern（MIT 许可）和霞鹜文楷（OFL 许可）。',
    },
    keys: { h2: '快捷键' },
    faq: {
      h2: '常见问题',
      items: [
        ['公式生命免费吗？', '免费。模板、滑杆、3D、导出视频和发布都不收费。系统自带的 AI 生成需要登录，每天有次数上限。也可以填自己的 Gemini、DeepSeek 或 Kie.ai API key：不用登录、没有次数上限，费用由服务商直接向你收取。'],
        ['需要注册吗？', '只有系统自带的 AI 生成需要登录；用自己的 API key 连这个也不用。其他功能打开网页就能用。'],
        ['画面里的公式是真的吗？', '是真的。屏幕上每个点都是按旁边的公式、用你设的数值算出来的。为了在手机上看得清，有些公式省略了粒子编号这类细节；「复制完整公式」可以拿到完整版本。'],
        ['和 Desmos、GeoGebra 有什么不同？', 'Desmos 和 GeoGebra 是作图计算器：你输入方程，它画出图像，也能让滑杆动起来。公式生命是做视频的工具：从现成的、由几千个粒子组成的公式出发，加上发光和运镜，导出首尾循环的竖屏视频。'],
        ['洛伦兹吸引子是什么？为什么叫蝴蝶效应？', '洛伦兹在 1963 年写下这三条方程，作为大气对流的简化模型。它的轨迹永不重复、也不停下；起点只差一点点，过一会儿就走上完全不同的路，这就是「蝴蝶效应」说法的来源。在这里，六股粒子流沿同一条轨迹绕着两只翅膀流动。'],
        ['怎么用数学公式画爱心？', '打开「跳动的爱心」。它的轮廓是心形线 x = 16 sin³θ，y = 13 cos θ − 5 cos 2θ − 2 cos 3θ − cos 4θ。「心率」设每分钟跳几下，「心跳」设每次放大多少。'],
        ['导出的视频是什么格式、多大？', '720 × 1280 像素，8 或 12 秒，MP4（不支持录制 MP4 的浏览器用 WebM），可带配乐。'],
        ['能发到抖音、小红书吗？', '能。视频是 9:16 竖屏，标题和公式放在平台按钮和文案挡不到的地方。'],
        ['手机上能用吗？', '能。手机上画面固定在顶部，下面调参数。导出视频建议用 Chrome 或 Edge。'],
      ],
    },
    cta: '开始用公式画图',
  },
  footer: { privacy: '隐私说明', source: '源代码', other: 'English', otherLang: 'en' },
  signInPrivacy: '登录即表示你同意<a href="/zh/privacy/">隐私说明</a>。',
  privacy: {
    title: '隐私说明 | 公式生命',
    description: '公式生命存哪些数据、为什么存、存多久，以及怎么删除。',
    h1: '隐私说明',
    updated: '更新于 2026 年 12 月 11 日。',
    sections: [
      ['不登录时', [
        '工作台不用登录就能用。草稿、语言选择和撤下作品用的密钥都存在你的浏览器里（localStorage），我们看不到。',
        '没有广告，也没有统计或追踪类 Cookie。',
      ]],
      ['发布作品', [
        '发布的作品是公开的：作品名、你填的昵称（或“匿名”）和参数。作品不和任何账号关联。撤下作品的密钥只在你的浏览器里，服务器只存它的哈希。',
      ]],
      ['登录（只用于系统自带的 AI）', [
        '我们保存你的邮箱，以及注册和最近登录的时间。',
        '验证码只存带密钥的哈希，10 分钟或输错 5 次后失效。为了防止有人用登录框轰炸别人的邮箱，我们按天记录每个邮箱收到验证码的次数，只存邮箱的哈希，第二天删除。',
        '登录状态是一个名为 fv_session 的 HttpOnly Cookie，有效 30 天。服务器只存它的哈希。',
        '为了执行每天的次数上限，我们按天记录你的 AI 生成次数，30 天后删除。',
      ]],
      ['AI 生成', [
        '点「生成」或发送修改时，你写的描述和当前画面的参数（不含标题）会发给 Cloudflare Workers AI 上的模型。我们不保存你写的原文。24 小时内同样的请求会复用之前的结果；这份缓存按哈希存放，只含生成的方案。',
      ]],
      ['用自己的 API key', [
        '如果你在「AI 设置」里填了自己的 Gemini、DeepSeek 或 Kie.ai 密钥，它只保存在这个浏览器里（localStorage）。每次生成时，密钥随请求发到我们的服务器，服务器直接转发给该服务商，用完即弃，不保存、不记录。这时你写的描述和画面参数发给该服务商而不是 Workers AI，适用它自己的条款和隐私政策，费用记在你的账户上。随时可以点「删除密钥」删掉。',
      ]],
      ['谁在处理这些数据', [
        '网站托管、数据库（D1）、AI 模型（Workers AI）和登录邮件（Email Service）都由 Cloudflare 提供。',
        '这份说明只适用于 mathanima.com。公式生命的代码以 MIT 许可开源，别人运行的副本由他们自己负责，处理数据的方式可能不同。',
      ]],
      ['删除你的数据', [
        '在工作台打开「账号」，选「删除账号」，邮箱、登录记录和用量记录会立即删除。要撤下作品，在发布它的浏览器里打开作品，点「撤下作品」。',
      ]],
    ],
    back: '回到创作台',
  },
};

export const HOME = { en, zh };
