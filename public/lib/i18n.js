// Interface language: Chinese or English, chosen once per browser.
// `t(key, vars)` looks up a string; template, palette and music names have helpers.
import { TEMPLATE_EN, CATEGORY_EN, PALETTE_EN, MUSIC_EN } from './i18n-templates.js';

export const LANGS = ['zh', 'en'];
const KEY = 'formula-vitae:lang';

export const STRINGS = {
  zh: {
    brandHome: '公式生命首页', skip: '跳到预览', footerNav: '页脚链接', navLabel: '主导航', navStudio: '创作台', navGallery: '作品社区',
    history: '编辑历史', undo: '撤销', undoTip: '撤销（⌘Z / Ctrl+Z）', redo: '重做', redoTip: '重做（⇧⌘Z / Ctrl+Y）',
    uiLanguage: '界面语言', help: '快捷键', publish: '发布', exportVideo: '导出视频', panels: '面板',
    tabTemplates: '创作', tabParams: '参数', tabScene: '画面', tabSound: '声音',
    searchPlaceholder: '搜索模板', searchLabel: '按名字搜索模板',
    needPrompt: '先写一句画面描述。', filters: '分类', filterAll: '全部', filterStory: '有讲解', templatesLabel: '模板列表',
    emptyTemplates: '没有名字匹配的模板。想要新的画面，可以在上面的创作框里描述。', storyBadge: '讲解', featured: '精选',
    createTitle: '创作', composeLabel: '描述想要的画面', composePlaceholder: '说说你想要的画面…', composeGo: '生成', composeExamples: '示例',
    ex1: '发光水母', ex1Text: '深海里慢慢游的发光水母', ex2: '混沌金蝶', ex2Text: '金色的蝴蝶在混沌里扇翅膀',
    ex3: '万花筒星系', ex3Text: '像万花筒一样旋转的星系', ex4: '跳动的心', ex4Text: '一颗粉色的心在跳动',
    modeAi: 'AI · 今天剩 {n} 次', modeAiDone: 'AI · 今天已用完', modeSignIn: '登录后由 AI 生成', modeAiTip: '今天还剩 {n} 次 AI 生成，每天 {limit} 次。',
    modeLocal: '本地匹配', modeLocalTip: 'AI 生成没有开启：按关键词从公式库里挑选和融合',
    composeWorking: 'AI 正在挑选和编写公式，通常要 5–20 秒…', composeRendering: '正在试画候选…',
    composeDone: '{n} 个方案，第 1 个已放到画面上。', composeDoneLocal: '本地匹配到 {n} 个方案，第 1 个已放到画面上。',
    composeCancel: '取消', composeCancelled: '已取消。', composeFallback: '改用本地匹配', composeNone: '这次没有能用的方案，换个说法再试。',
    resultsTitle: '生成结果', composeMore: '再来一组', fromTemplate: '或从模板开始',
    kindTemplate: '模板', kindFusion: '融合', kindFormula: 'AI 新公式', kindAttractor: '吸引子',
    sourceMorph: '{a} → {b} · 形变', sourceOverlay: '{a} + {b} · 叠加', sourceSymmetry: '{a} · {n} 份对称', sourceMirror: '{a} · {n} 份对称加镜像',
    sourceLines: 'AI 写的粒子公式 · {n} 行', sourceAttractor: '{name} · 混沌系统', ideaLabel: '{kind}：{title}。{why}',
    aiWhy: 'AI：{why}', reviseLabel: '继续说，让 AI 修改当前画面', revisePlaceholder: '继续说：更慢一点、换成蓝紫色、加 6 份对称…',
    reviseGo: '修改当前画面', reviseWorking: 'AI 正在修改…', revised: '已按「{prompt}」修改',
    signIn: '登录', signInHeading: '登录后用 AI 生成', signInCopy: '不需要密码。输入邮箱，我们发一个 6 位验证码。登录后每天可以 AI 生成 {limit} 次。',
    emailLabel: '邮箱', sendCode: '发送验证码', sendingCode: '正在发送…', useLocal: '先用本地匹配', emailInvalid: '请填写有效的邮箱地址。',
    codeSent: '验证码已发到 {email}，10 分钟内有效。', codeDev: '本地开发：验证码已自动填好。', codeLabel: '6 位验证码',
    codeInvalid: '请填写 6 位数字验证码。', verify: '登录', verifying: '正在登录…', changeEmail: '换个邮箱', resend: '重新发送',
    resendIn: '重新发送（{s} 秒）', signedIn: '已登录：{email}', accountLabel: '账号：{email}', accountHeading: '账号',
    accountUsage: '今天已用 {used} / {limit} 次 AI 生成，每天北京时间 8 点重置。', accountNote: '发布的作品是匿名的，不和账号关联。',
    signOut: '退出登录', signedOut: '已退出登录', deleteAccount: '删除账号',
    deleteConfirm: '删除账号会清除你的邮箱、登录记录和 AI 用量记录。已发布的作品本来就是匿名的，不受影响。确定删除？',
    accountDeleted: '账号已删除', styleClassicFused: '经典画风只画一个公式',
    aiSettings: 'AI 设置', aiSettingsTip: 'AI 设置：系统自带，或用自己的 API key', aiHeading: 'AI 设置', aiChoose: 'AI 由谁提供',
    aiSystem: '系统自带 AI', aiSystemNote: '网站提供，登录后每天免费生成 {limit} 次。',
    aiOwn: '用自己的 API key', aiOwnNote: '支持 Gemini、DeepSeek、Kie.ai。不用登录，没有每日次数限制，费用由服务商从你的账户扣。',
    aiProvider: '服务商', aiModel: '模型', aiKey: 'API key', aiKeyShow: '显示', aiKeyHide: '隐藏', aiGetKey: '获取 {name} 的 API key',
    aiKeyPrivacy: '密钥只保存在这个浏览器里。每次生成时，它随请求经我们的服务器转发给你选的服务商，服务器不保存、不记录。在公用电脑上用完请点「删除密钥」。',
    aiTipGemini: '在没有开通结算的项目里创建 key，它就只能用免费额度，不会扣费。', aiTipDeepseek: 'DeepSeek 先充值后使用：只充一小笔，就不会超支。',
    aiTipKie: 'Kie.ai 用预付积分，少买一些即可。给 key 设了 IP 白名单的话，这里用不了。',
    aiTest: '测试', aiTesting: '正在测试…', aiTestOk: '可以使用：{name} · {model}', aiSave: '保存', aiForget: '删除密钥',
    aiForgotten: '已从这个浏览器删除 API key。', aiSavedOwn: '已改用 {name}（你的 API key）', aiSavedSystem: '已改用系统自带 AI',
    aiKeyMissing: '请填写 API key。', aiKeyBad: 'API key 格式不对：应为 8–256 个字符，不含空格。',
    aiModelBad: '模型名称只能包含字母、数字、点、横线和下划线。', modeOwn: '{name} 密钥', modeOwnTip: '正在用你自己的 {name} API key 生成，不用登录，没有每日次数限制。',
    useOwnKey: '用自己的 API key', useOwnKeyLong: '用自己的 API key（Gemini、DeepSeek、Kie.ai）', signInOrOwn: '不想登录？',
    stageTitle: '预览', modeLabel: '模式', modeFree: '自由', modeStory: '讲解', modeStoryOff: '这个模板还没有讲解脚本',
    viewLabel: '视图', theater: '影院', theaterExit: '退出影院', storyOnly2d: '讲解只在 2D 下播放',
    canvas2d: '{name}的动画预览。{desc}',
    canvas3d: '{name}的 3D 预览。拖动旋转，滚轮或双指缩放；方向键旋转，加减键缩放，Home 恢复视角。',
    autoRotate: '自动旋转', zoom: '缩放', resetCamera: '恢复视角', cameraHint: '拖动旋转 · 滚轮缩放', cameraLabel: '三维视角',
    play: '播放', pause: '暂停', restart: '从头播放', scrub: '播放位置', durationLabel: '视频时长', screenshot: '保存截图',
    inspectorTitle: '设置', reset: '重置', resetTip: '恢复这个模板的默认设置，并清除 Remix 来源', resetDone: '已恢复默认设置',
    palette: '配色', paletteLabel: '配色：{name}', params: '参数', randomize: '随机参数', speed: '播放速度',
    formulaCard: '画面公式', formulaHint: '拖动滑杆，变化的数字会在画面里亮起。', copyFormula: '复制完整公式',
    scene: '画面', videoTitle: '视频标题', titlePlaceholder: '可留空', showFormula: '叠加公式', trails: '粒子拖尾',
    intro: '开场动画', introTip: '图案从无到有长出来，公式逐行打出',
    motion: '运镜', motionNone: '静止', motionPush: '缓推', motionDrift: '漂移', canvasLang: '画面文字',
    story: '讲解', storyOrigin: '来历：{text}',
    storyAbout: '先点出公式，再让图案一步步长出来，改一个数看变化，最后给出来历和一个问题。',
    story12: '讲解按 12 秒编排，时长已切换为 12 秒', advanced: '画风与安全区', style: '画风', styleNeon: '霓虹', styleClassic: '经典',
    styleNeonCopy: '发光粒子和排版公式；标题和公式都放在平台按钮挡不到的区域。',
    styleClassicCopy: '最早的画法：方形粒子，公式在顶部。', safeArea: '平台安全区',
    safeAreaTip: '标题和公式放进 TikTok、Reels、Shorts 都不会被按钮和文案遮挡的区域',
    sound: '声音', music: '背景音乐', listen: '试听', stop: '停止', volume: '配乐音量', raiseVolume: '请先调高配乐音量',
    musicFailed: '暂时无法试听配乐', draftSaved: '草稿自动保存在此浏览器', draftFailed: '此浏览器未能保存草稿',
    draftRestored: '已恢复案例参数，原草稿已备份', remixOf: 'Remix 自',
    close: '关闭', exportHeading: '导出竖屏视频', exportPreparing: '正在准备录制…',
    exportRecording: '正在录制，请保持页面打开 · 还剩 {s} 秒', exportFinalizing: '正在生成视频…',
    exportDone: '视频已生成，可以预览或保存到本机。', exportFailed: '导出失败，请重试。', cancelRecording: '取消录制',
    download: '下载 {ext}', exportMeta: '720 × 1280 · {d} 秒 · 首尾无缝循环',
    shotHeading: '保存截图', shotWorking: '正在生成截图…', shotDone: '截图已生成。', downloadPng: '下载 PNG',
    shotFailed: '无法保存截图，请重试。', shotAlt: '当前画面截图',
    publishHeading: '发布到作品社区', publishCopy: '发布后，访问社区的人可以查看你的参数并 Remix。',
    workName: '作品名称', authorName: '昵称', authorPlaceholder: '留空则匿名', cancel: '取消', confirmPublish: '确认发布',
    publishing: '正在发布…', nameRequired: '请输入作品名称。', published: '作品已发布。你可以复制链接，或者去社区查看。',
    workLink: '作品链接', copyLink: '复制链接', copied: '已复制', viewWork: '查看作品', clearMissingSource: '移除失效来源',
    missingSourceCleared: '已移除失效来源，可以重新发布。', anonymous: '匿名创作者',
    publishedNoToken: '作品已发布。浏览器未能保存撤下权限。', publishedToast: '作品已发布，可在社区查看。',
    fusion: '融合与对称', addBlend: '＋ 融合第二个公式', pickBlend: '选一个公式，和「{name}」融合', swapBlend: '交换 A 和 B',
    removeBlend: '移除第二个公式', changeBlend: '换一个公式', blendMode: '融合方式', blendMorph: '形变', blendOverlay: '叠加',
    blendMorphNote: '粒子从 A 走到 B 再回来，视频的开头和结尾都是 A。', blendOverlayNote: '两个公式同时画，各用各的滑杆。',
    blendAmount: '融合程度', symmetry: '对称', symmetryOff: '关', symmetryLess: '减少对称份数', symmetryMore: '增加对称份数',
    mirror: '镜像', fusionClassic: '经典画风只画一个公式。', modeStoryFused: '融合或对称时不能讲解', paramsOf: '{slot} · {name}',
    helpHeading: '快捷键', keyPlay: '播放 / 暂停', keyRestart: '从头播放', keyTheater: '影院模式',
    keyTemplates: '上一个 / 下一个模板', keyUndo: '撤销', keyRedo: '重做', keyHelp: '显示快捷键',
    communityTitle: '作品社区', communityCopy: '打开别人的公式，接着创作。Remix 会保留来源。', backToStudio: '回到创作台',
    worksHeading: '最新作品', refresh: '刷新', loadMore: '加载更多', examplesHeading: '官方示例', examplesHint: '选一件，试试 Remix',
    loadingWorks: '正在加载社区作品…', loadingMore: '正在加载更多作品…', loadingExamples: '正在加载官方示例…',
    loadingWork: '正在加载共享作品…', emptyWorks: '还没有人发布作品。做一件，第一个出现在这里。', emptyCta: '去创作',
    remix: 'Remix', remixLabel: 'Remix {name}', view: '查看', viewLabel2: '查看 {name}', playAnimation: '播放动画', pauseAnimation: '暂停动画',
    retract: '撤下作品', retractConfirm: '撤下后，作品链接将不可访问。确定撤下这件作品？', retracted: '已撤下作品',
    remixLoaded: '已载入「{name}」的公式和参数', sharedWork: '共享作品', artLabel: '{name}的动画预览',
    copiedToast: '已复制', copyManual: '请手动复制已选中的内容', copyFail: '无法自动复制，请手动选中内容',
    netError: '无法连接服务，请稍后重试。', serviceError: '服务暂时不可用，请稍后重试。',
    errNoRecorder: '此浏览器不支持视频录制，请在 Chrome 或 Edge 中打开。', errCanvas: '无法读取画布以录制视频，请刷新后重试。',
    errTrack: '未能建立视频轨道，请刷新后重试。', errDraw: '无法绘制视频，请尝试其他模板后重试。',
    errStop: '无法完成录制，请保持页面打开并重试。', errTimeout: '视频生成超时，请保持页面打开并重试。',
    errInterrupted: '录制中断，请保持页面打开并重试。', errIncomplete: '没有录到完整视频，请保持页面打开并重试。',
    errFormat: '无法识别录制格式，请在 Chrome 或 Edge 中重试。',
    errMusicRecorder: '浏览器无法录制带配乐的视频。请在 Chrome 或 Edge 中重试，或切换到「无配乐」。',
    errRecorder: '浏览器无法开始录制，请在 Chrome 或 Edge 中重试。', errStart: '无法开始生成视频，请重试。',
    errCancelled: '已取消导出。', errShot: '未能保存截图，请重试。',
  },
  en: {
    brandHome: 'MathAnima home', skip: 'Skip to preview', footerNav: 'Footer links', navLabel: 'Main', navStudio: 'Studio', navGallery: 'Community',
    history: 'History', undo: 'Undo', undoTip: 'Undo (⌘Z / Ctrl+Z)', redo: 'Redo', redoTip: 'Redo (⇧⌘Z / Ctrl+Y)',
    uiLanguage: 'Interface language', help: 'Shortcuts', publish: 'Publish', exportVideo: 'Export video', panels: 'Panels',
    tabTemplates: 'Create', tabParams: 'Parameters', tabScene: 'Scene', tabSound: 'Sound',
    searchPlaceholder: 'Search templates', searchLabel: 'Search templates by name',
    needPrompt: 'Describe the picture first.', filters: 'Categories', filterAll: 'All', filterStory: 'Explained', templatesLabel: 'Template list',
    emptyTemplates: 'No template has that name. To make something new, describe it in the box above.', storyBadge: 'Explained', featured: 'Featured',
    createTitle: 'Create', composeLabel: 'Describe the picture you want', composePlaceholder: 'Describe the picture you want…', composeGo: 'Generate', composeExamples: 'Examples',
    ex1: 'Glowing jellyfish', ex1Text: 'A glowing jellyfish drifting slowly in the deep sea', ex2: 'Chaos butterfly', ex2Text: 'A golden butterfly flapping its wings in chaos',
    ex3: 'Kaleidoscope galaxy', ex3Text: 'A galaxy turning like a kaleidoscope', ex4: 'Beating heart', ex4Text: 'A pink heart beating',
    modeAi: 'AI · {n} left', modeAiDone: 'AI · none left', modeSignIn: 'Sign in for AI', modeAiTip: '{n} of {limit} AI generations left today.',
    modeLocal: 'Local matching', modeLocalTip: 'AI generation is off: picks and blends library formulas by keyword',
    composeWorking: 'The AI is choosing and writing formulas. This usually takes 5–20 seconds…', composeRendering: 'Test-drawing the ideas…',
    composeDone: '{n} ideas; the first is on the stage.', composeDoneLocal: 'Local matching found {n} ideas; the first is on the stage.',
    composeCancel: 'Cancel', composeCancelled: 'Cancelled.', composeFallback: 'Use local matching', composeNone: 'No usable idea this time. Try putting it another way.',
    resultsTitle: 'Ideas', composeMore: 'Another set', fromTemplate: 'Or start from a template',
    kindTemplate: 'Template', kindFusion: 'Blend', kindFormula: 'New AI formula', kindAttractor: 'Attractor',
    sourceMorph: '{a} → {b} · morph', sourceOverlay: '{a} + {b} · overlay', sourceSymmetry: '{a} · {n}-fold', sourceMirror: '{a} · {n}-fold, mirrored',
    sourceLines: 'Particle formula by AI · {n} lines', sourceAttractor: '{name} · chaotic system', ideaLabel: '{kind}: {title}. {why}',
    aiWhy: 'AI: {why}', reviseLabel: 'Keep talking: ask the AI to change this picture', revisePlaceholder: 'Keep talking: slower, blue and violet, 6-fold symmetry…',
    reviseGo: 'Change this picture', reviseWorking: 'The AI is changing it…', revised: 'Changed: “{prompt}”',
    signIn: 'Sign in', signInHeading: 'Sign in to use AI ideas', signInCopy: 'No password. Enter your email and we’ll send a 6-digit code. Signed in, you get {limit} AI generations a day.',
    emailLabel: 'Email', sendCode: 'Send code', sendingCode: 'Sending…', useLocal: 'Use local matching for now', emailInvalid: 'Please enter a valid email address.',
    codeSent: 'We sent a code to {email}. It works for 10 minutes.', codeDev: 'Local development: the code is filled in for you.', codeLabel: '6-digit code',
    codeInvalid: 'Enter the 6-digit code.', verify: 'Sign in', verifying: 'Signing in…', changeEmail: 'Use another email', resend: 'Send again',
    resendIn: 'Send again ({s}s)', signedIn: 'Signed in as {email}', accountLabel: 'Account: {email}', accountHeading: 'Account',
    accountUsage: 'You have used {used} of {limit} AI generations today. The count resets at midnight UTC.', accountNote: 'Published works are anonymous and not linked to your account.',
    signOut: 'Sign out', signedOut: 'Signed out', deleteAccount: 'Delete account',
    deleteConfirm: 'Deleting your account erases your email, sign-in records and AI usage. Published works are anonymous and stay as they are. Delete it?',
    accountDeleted: 'Account deleted', styleClassicFused: 'The classic style draws one formula only',
    aiSettings: 'AI settings', aiSettingsTip: 'AI settings: built-in, or your own API key', aiHeading: 'AI settings', aiChoose: 'Who provides the AI',
    aiSystem: 'Built-in AI', aiSystemNote: 'Provided by the site. Sign in for {limit} free generations a day.',
    aiOwn: 'Use my own API key', aiOwnNote: 'Gemini, DeepSeek or Kie.ai. No sign-in and no daily limit; the service bills your own account.',
    aiProvider: 'Service', aiModel: 'Model', aiKey: 'API key', aiKeyShow: 'Show', aiKeyHide: 'Hide', aiGetKey: 'Get a {name} API key',
    aiKeyPrivacy: 'The key stays in this browser. Each generation sends it through our server to the service you chose; the server neither stores nor logs it. On a shared computer, press Remove key when you are done.',
    aiTipGemini: 'Create the key in a project without billing and it can only use the free tier, so it never costs anything.',
    aiTipDeepseek: 'DeepSeek is prepaid: top up a small amount and you can’t overspend.',
    aiTipKie: 'Kie.ai uses prepaid credits, so buy a small amount. A key limited to certain IP addresses won’t work here.',
    aiTest: 'Test', aiTesting: 'Testing…', aiTestOk: 'Works: {name} · {model}', aiSave: 'Save', aiForget: 'Remove key',
    aiForgotten: 'Removed the API key from this browser.', aiSavedOwn: 'Now using {name} with your API key', aiSavedSystem: 'Now using the built-in AI',
    aiKeyMissing: 'Enter the API key.', aiKeyBad: 'That does not look like an API key: 8–256 characters, no spaces.',
    aiModelBad: 'A model name may only contain letters, digits, dots, dashes and underscores.', modeOwn: '{name} key', modeOwnTip: 'Generating with your own {name} API key: no sign-in and no daily limit.',
    useOwnKey: 'Use your own API key', useOwnKeyLong: 'Use your own API key (Gemini, DeepSeek, Kie.ai)', signInOrOwn: 'Rather not sign in?',
    stageTitle: 'Preview', modeLabel: 'Mode', modeFree: 'Free', modeStory: 'Explain', modeStoryOff: 'No explainer script for this template yet',
    viewLabel: 'View', theater: 'Theater', theaterExit: 'Exit theater', storyOnly2d: 'Explainers play in 2D',
    canvas2d: 'Animated preview of {name}. {desc}',
    canvas3d: '3D preview of {name}. Drag to rotate, scroll or pinch to zoom; arrow keys rotate, plus and minus zoom, Home resets.',
    autoRotate: 'Auto-rotate', zoom: 'Zoom', resetCamera: 'Reset view', cameraHint: 'Drag to rotate · scroll to zoom', cameraLabel: '3D camera',
    play: 'Play', pause: 'Pause', restart: 'Play from start', scrub: 'Playback position', durationLabel: 'Video length', screenshot: 'Save still',
    inspectorTitle: 'Settings', reset: 'Reset', resetTip: 'Restore this template’s defaults and clear the remix source', resetDone: 'Defaults restored',
    palette: 'Palette', paletteLabel: 'Palette: {name}', params: 'Parameters', randomize: 'Randomize', speed: 'Speed',
    formulaCard: 'On-screen formula', formulaHint: 'Drag a slider and the numbers it changes light up on screen.', copyFormula: 'Copy full formula',
    scene: 'Scene', videoTitle: 'Video title', titlePlaceholder: 'Optional', showFormula: 'Show formula', trails: 'Trails',
    intro: 'Opening', introTip: 'The pattern grows in and the formula types out',
    motion: 'Camera', motionNone: 'Still', motionPush: 'Push in', motionDrift: 'Drift', canvasLang: 'On-screen text',
    story: 'Explainer', storyOrigin: 'Origin: {text}',
    storyAbout: 'Names the rule, grows the picture step by step, changes one number, then gives the origin and a question.',
    story12: 'Explainers are timed for 12 seconds; length switched to 12s', advanced: 'Style and safe area', style: 'Style', styleNeon: 'Neon', styleClassic: 'Classic',
    styleNeonCopy: 'Glowing particles and typeset formulas, kept clear of platform buttons.',
    styleClassicCopy: 'The first look: square particles, formula on top.', safeArea: 'Platform safe area',
    safeAreaTip: 'Keep the title and formula where TikTok, Reels and Shorts buttons never cover them',
    sound: 'Sound', music: 'Music', listen: 'Listen', stop: 'Stop', volume: 'Volume', raiseVolume: 'Turn the volume up first',
    musicFailed: 'Music preview is unavailable right now', draftSaved: 'Draft saved in this browser', draftFailed: 'This browser could not save the draft',
    draftRestored: 'Example restored; your old draft was backed up', remixOf: 'Remix of',
    close: 'Close', exportHeading: 'Export vertical video', exportPreparing: 'Preparing…',
    exportRecording: 'Recording, keep this tab open · {s}s left', exportFinalizing: 'Finishing the video…',
    exportDone: 'Done. Preview it or save it to this device.', exportFailed: 'Export failed. Please try again.', cancelRecording: 'Cancel',
    download: 'Download {ext}', exportMeta: '720 × 1280 · {d}s · seamless loop',
    shotHeading: 'Save still', shotWorking: 'Rendering…', shotDone: 'Still ready.', downloadPng: 'Download PNG',
    shotFailed: 'Could not save the still. Please try again.', shotAlt: 'Still of the current frame',
    publishHeading: 'Publish to the community', publishCopy: 'Anyone in the community can view your settings and remix them.',
    workName: 'Title', authorName: 'Your name', authorPlaceholder: 'Leave blank to stay anonymous', cancel: 'Cancel', confirmPublish: 'Publish',
    publishing: 'Publishing…', nameRequired: 'Please add a title.', published: 'Published. Copy the link or open it in the community.',
    workLink: 'Link', copyLink: 'Copy link', copied: 'Copied', viewWork: 'View', clearMissingSource: 'Remove missing source',
    missingSourceCleared: 'Source removed. You can publish again.', anonymous: 'Anonymous',
    publishedNoToken: 'Published. This browser could not keep the take-down key.', publishedToast: 'Published. Find it in the community.',
    fusion: 'Blend and symmetry', addBlend: '+ Blend in a second formula', pickBlend: 'Pick a formula to blend with {name}', swapBlend: 'Swap A and B',
    removeBlend: 'Remove the second formula', changeBlend: 'Choose another formula', blendMode: 'Blend mode', blendMorph: 'Morph', blendOverlay: 'Overlay',
    blendMorphNote: 'Particles travel from A to B and back; the clip starts and ends on A.', blendOverlayNote: 'Both formulas play at once, each with its own sliders.',
    blendAmount: 'Amount', symmetry: 'Symmetry', symmetryOff: 'Off', symmetryLess: 'Fewer copies', symmetryMore: 'More copies',
    mirror: 'Mirror', fusionClassic: 'The classic style draws one formula only.', modeStoryFused: 'Explainers play with a single formula', paramsOf: '{slot} · {name}',
    helpHeading: 'Keyboard shortcuts', keyPlay: 'Play / pause', keyRestart: 'Play from start', keyTheater: 'Theater mode',
    keyTemplates: 'Previous / next template', keyUndo: 'Undo', keyRedo: 'Redo', keyHelp: 'Show shortcuts',
    communityTitle: 'Community', communityCopy: 'Open someone’s formula and keep going. Remixes credit the source.', backToStudio: 'Back to studio',
    worksHeading: 'Latest', refresh: 'Refresh', loadMore: 'Load more', examplesHeading: 'Examples', examplesHint: 'Pick one and remix it',
    loadingWorks: 'Loading works…', loadingMore: 'Loading more…', loadingExamples: 'Loading examples…',
    loadingWork: 'Loading the shared work…', emptyWorks: 'Nothing published yet. Make one and be the first here.', emptyCta: 'Start creating',
    remix: 'Remix', remixLabel: 'Remix {name}', view: 'View', viewLabel2: 'View {name}', playAnimation: 'Play', pauseAnimation: 'Pause',
    retract: 'Take down', retractConfirm: 'The link will stop working. Take this work down?', retracted: 'Taken down',
    remixLoaded: 'Loaded “{name}”', sharedWork: 'Shared work', artLabel: 'Animated preview of {name}',
    copiedToast: 'Copied', copyManual: 'Copy the selected text manually', copyFail: 'Could not copy automatically; select the text manually',
    netError: 'Can’t reach the service. Please try again later.', serviceError: 'The service is unavailable. Please try again later.',
    errNoRecorder: 'This browser can’t record video. Open the studio in Chrome or Edge.', errCanvas: 'Could not read the canvas. Reload and try again.',
    errTrack: 'Could not create a video track. Reload and try again.', errDraw: 'Could not draw the video. Try another template.',
    errStop: 'Could not finish recording. Keep the tab open and try again.', errTimeout: 'Encoding timed out. Keep the tab open and try again.',
    errInterrupted: 'Recording stopped. Keep the tab open and try again.', errIncomplete: 'The recording is incomplete. Keep the tab open and try again.',
    errFormat: 'Unknown recording format. Try Chrome or Edge.',
    errMusicRecorder: 'This browser can’t record video with music. Try Chrome or Edge, or choose “No music”.',
    errRecorder: 'This browser can’t start recording. Try Chrome or Edge.', errStart: 'Could not start the export. Please try again.',
    errCancelled: 'Export cancelled.', errShot: 'Could not save the still. Please try again.',
  },
};

// The URL decides the language: / is English, /zh/ is Chinese. Each page is
// built with its language's text already in the HTML (scripts/build-pages.mjs),
// so search engines see both versions; switching language opens the other URL.
const pageLang = () => typeof document !== 'undefined' && /^en\b/i.test(document.documentElement.lang) ? 'en' : 'zh';
let lang = pageLang();
const listeners = new Set();

export const getLang = () => lang;
/** The studio's home path in the current language: "/" or "/zh/". */
export const basePath = () => (lang === 'en' ? '/' : '/zh/');
/** The same page in another language: /zh/… for Chinese, … without the prefix for English. */
export function pathInLang(next, { pathname, search = '', hash = '' }) {
  const rest = pathname === '/zh' ? '/' : pathname.startsWith('/zh/') ? pathname.slice(3) : pathname;
  return (next === 'zh' ? '/zh' + rest : rest) + search + hash;
}
/** Remember the choice (lang.js redirects to it next time) and open the other version. */
export function setLang(next) {
  if (!LANGS.includes(next) || next === lang) return;
  try { localStorage.setItem(KEY, next); } catch { /* private mode */ }
  if (typeof location === 'undefined') { lang = next; for (const listener of listeners) listener(lang); return; }
  for (const listener of listeners) listener(next, { leaving: true });
  location.assign(pathInLang(next, location));
}
/** Listeners run before the page switches language, e.g. to save the draft. */
export function onLangChange(listener) { listeners.add(listener); return () => listeners.delete(listener); }

export function t(key, vars) {
  let text = STRINGS[lang][key] ?? STRINGS.zh[key] ?? key;
  if (vars) for (const [name, value] of Object.entries(vars)) text = text.split('{' + name + '}').join(String(value));
  return text;
}

export const templateName = template => lang === 'en' ? TEMPLATE_EN[template.id]?.[0] ?? template.name : template.name;
/** "A" for one formula, "A × B" for two. */
export const formulaNames = (a, b) => (b ? templateName(a) + ' × ' + templateName(b) : templateName(a));
export const templateDescription = template => lang === 'en' ? TEMPLATE_EN[template.id]?.[1] ?? template.description : template.description;
export const categoryName = category => lang === 'en' ? CATEGORY_EN[category.id] ?? category.name : category.name;
export const paletteName = palette => lang === 'en' ? PALETTE_EN[palette.id] ?? palette.name : palette.name;
export const musicName = track => lang === 'en' ? MUSIC_EN[track.id]?.[0] ?? track.name : track.name;
export const musicDescription = track => lang === 'en' ? MUSIC_EN[track.id]?.[1] ?? track.description : track.description;

const SYMBOL = /^[A-Za-zα-ωΑ-Ω]$/u;
/** Slider name without its symbol, plus the symbol it controls when the label names one. */
export function paramLabel(template, key) {
  const spec = template.params[key];
  const raw = String(spec.label ?? spec.l ?? key).trim();
  const words = raw.split(/\s+/);
  let symbol = null, name = raw;
  if (words.length > 1 && SYMBOL.test(words[0])) { symbol = words[0]; name = words.slice(1).join(' '); }
  else if (words.length > 1 && SYMBOL.test(words.at(-1))) { symbol = words.at(-1); name = words.slice(0, -1).join(' '); }
  if (lang === 'en') {
    name = TEMPLATE_EN[template.id]?.[2]?.[key] ?? name;
    name = name.charAt(0).toUpperCase() + name.slice(1);
  }
  return { name, symbol };
}

/** Fill `[data-i18n]` text and `[data-i18n-attr="attr:key;…"]` attributes under `root`. */
export function applyI18n(root = document) {
  for (const node of root.querySelectorAll('[data-i18n]')) node.textContent = t(node.dataset.i18n);
  for (const node of root.querySelectorAll('[data-i18n-attr]')) {
    for (const pair of node.dataset.i18nAttr.split(';')) {
      const [attr, key] = pair.split(':').map(s => s.trim());
      if (attr && key) node.setAttribute(attr, t(key));
    }
  }
}
