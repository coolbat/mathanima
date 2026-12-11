# 公式生命 · MathAnima

用真实的数学公式生成 9:16 粒子动画：选模板、融合两个公式、或者用一句话让 AI 挑公式和写公式，再导出竖屏视频。工作室在 `public/`，后端是 Cloudflare Worker（`src/`）加 D1；最初的单文件原型保存在根目录。English: [README.md](README.md)

网站：https://mathanima.com （英文）和 https://mathanima.com/zh/ （中文），两页由同一个模板生成（见「页面与 SEO」）。

## 本地运行

需要 Node.js 22 或更高版本：

```sh
npm ci
npm run dev        # http://127.0.0.1:8788/
npm run dev:mock   # 同上，AI 生成换成内置的替身模型，不需要 Cloudflare 登录
```

首次启动会生成页面、初始化本地 D1 并放入三件官方作品。8788 端口被占用时，直接运行 `npx wrangler dev --local --ip 127.0.0.1 --port 8789 --infer-origin-from-routes=false --var LOCAL_DEV:1`（再加 `--var AI_MOCK:1` 就是替身模型）。

- 本地登录：`LOCAL_DEV=1` 并且地址是 127.0.0.1 或 localhost 时，验证码不发邮件，直接填进登录框，也打印在终端里。两个 npm 脚本都会设置 `LOCAL_DEV`。不要把开发服务器通过反向代理暴露到公网：本地开发模式下任何人都能登录任何邮箱。
- 真实的 Workers AI 在本地也走 Cloudflare 的服务器，需要先 `npx wrangler login`，会产生费用；不想登录就用 `dev:mock`。
- 草稿和撤下作品的密钥存在当前浏览器；作品、账号和用量存在本地 D1（`.wrangler/`，不要提交）。

## 创作

1. **左栏「创作」**：在创作框写一句想要的画面（下面有示例），点「生成」得到 4 个方案，第 1 个直接放到画面上，点别的方案可以替换，都能撤销。方案有三种：公式库里的模板、两个公式的融合、AI 新写的公式（或 AI 选的混沌吸引子），卡片上标出来源、用了哪些公式和一句理由。「再来一组」换一批，会告诉 AI 避开已经给过的公式。
   - 开启 AI 且已登录：由系统自带的 AI 生成，每天有次数上限。
   - 未登录：会先请你登录；也可以选「先用本地匹配」，按关键词从公式库挑选和融合，界面一样；或者点「用自己的 API key」。
   - 用自己的 API key：点创作框下方那一行（显示当前由哪个 AI 生成）打开「AI 设置」，选「用自己的 API key」，选 Gemini、DeepSeek 或 Kie.ai，填模型和密钥，「测试」后「保存」。不用登录，没有每日次数，费用由服务商向你收取。
   - 没开启 AI：直接用本地匹配。
2. **继续说**：画面下方的输入框（手机上在「创作」页顶部），比如「更慢一点」「换成蓝紫色」「加 6 份对称」，AI 在当前画面上改，可以撤销。画面上方一行显示 AI 的理由。
3. **从模板开始**：创作框下面是 45 个模板，最强的排在最前（`public/lib/catalog.js`），可以按名字搜索、按生灵 / 植物 / 宇宙 / 几何筛选，或只看「有讲解」的。原理见 `docs/patterns.md`。
4. **右栏「设置」**：配色、融合与对称、参数、播放速度，以及公式卡片（拖动滑杆时公式里变化的数字会亮起，「复制完整公式」复制当前公式）。
   - 融合：「＋ 融合第二个公式」后在模板库里点公式 B；方式有形变（A 走到 B 再回来，视频首尾都是 A）和叠加；可以交换 A、B 或移除 B。参数按 A、B 分组。
   - 对称：3–12 份旋转复制，可加镜像，任何公式都能用。
   - 「画面」页：标题、叠加公式、拖尾、开场动画、运镜、画面文字语言、画风。「经典」画风与原型逐像素一致，只画单个模板；融合、对称和新公式只在霓虹画风下。
5. **中间画面**：自由 / 讲解、2D / 3D、影院（F 键）。讲解只在有脚本的模板上可用（`docs/stories.md`）。3D 下拖动旋转、滚轮或双指缩放。
6. **导出和发布**：导出 720 × 1280、8 或 12 秒的 MP4（不支持时 WebM），首尾无缝循环；「发布」到作品社区，可以 Remix，来源会保留。作品是匿名的，不和账号关联。

快捷键：空格或 K 播放 / 暂停，R 从头播放，←/→ 换模板，⌘Z / Ctrl+Z 撤销，⇧⌘Z / Ctrl+Y 重做，? 显示全部。

## AI 生成和账号

- **谁提供 AI**：系统自带的是 Workers AI，Cloudflare 的 GPU 推理服务。每天免费 10,000 Neurons，超出后每 1,000 Neurons $0.011。用户也可以填自己的 API key（见下文）。
- **模型**：默认 `@cf/meta/llama-3.3-70b-instruct-fp8-fast`（支持 JSON Schema 模式），用变量 `AI_MODEL` 换。用 `npm run eval:ai` 比较模型。
- **AI 只输出数据**：模板 id、滑杆位置、融合方式，或用公式语言写的新公式（`docs/formula-language.md`）。每个方案都经过和发布作品相同的校验，新公式还要试算。
- **登录**：邮箱验证码，不用密码。验证码 6 位、10 分钟有效、最多试 5 次、60 秒后才能重发、每个邮箱每天最多 8 封，只存带密钥的哈希；登录状态是 30 天的 HttpOnly Cookie。
- **评委账号**：设置 `REVIEW_EMAIL` 和 6 位数字的 `REVIEW_CODE` 两个 secret 后，这个邮箱不发邮件，用共享验证码登录，每天 `REVIEW_DAILY` 次（默认 100）。
- **额度和缓存**：每人每天 `AI_USER_DAILY` 次（默认 20），全站每天 `AI_DAILY_BUDGET` 次（默认 300），按 UTC 日计；失败不扣次数；24 小时内同样的请求复用结果。
- **登录邮件上限**：全站每天最多发 `AUTH_DAILY_EMAILS` 封验证码邮件（默认 300），防止有人换着邮箱和 IP 让网站大量发信、损害发信域名的信誉。到上限后提示明天再来，或者用自己的 API key。评委账号和本地开发不发邮件，不计入。
- **自己的 API key**：支持 Gemini（Google AI Studio）、DeepSeek 和 Kie.ai（只支持它把模型名写在路径里的 OpenAI 格式对话接口，例如 Gemini 系列；它的 DeepSeek 模型走另一种接口，不支持）。密钥只存在浏览器的 localStorage；每次生成随请求发到 Worker，由 Worker 转发给服务商，不保存、不写日志，服务商返回的错误原文也不记录（里面可能带着密钥）。不用登录、不占每日额度，但每个 IP 每分钟最多 4 次的限流照样有效。缓存按服务商和模型区分，从不包含密钥。页面的 CSP 只允许同源请求，而且方案要经过服务端校验，所以不让浏览器直接调用服务商。SeeAPI 目前没有对话模型，暂不支持。请求从离用户最近的 Cloudflare 机房发出，Gemini 不服务的地区（包括香港和中国大陆）会被拒绝，这时界面会提示换成 DeepSeek 或 Kie.ai。「AI 设置」里按服务商提示怎样限制密钥的花费。
- **系统自带的 AI 换成其他服务**：设置变量 `AI_PROVIDER`（`gemini`、`deepseek` 或 `kie`）和 secret `AI_PROVIDER_KEY`，`AI_MODEL` 改成该服务的模型名（写 `@cf/` 开头的名字时用该服务的默认模型）。登录和额度不变。隐私说明（`site/home.js`）写的是 Workers AI，换服务时要一起改。
- **隐私**：说明页在 `/privacy/` 和 `/zh/privacy/`。

## 部署（Cloudflare 自动部署）

推送到 GitHub 的 `main` 分支后，Cloudflare Workers Builds 自动运行 `npx wrangler deploy`。

1. 建 D1 并建表（只需一次）：`npx wrangler d1 create mathanima`，把 id 写进 `wrangler.jsonc`，再 `npx wrangler d1 migrations apply DB --remote`。以后有新的迁移文件时也要运行这一条。
2. Secret：`npx wrangler secret put AUTH_SECRET`（32 位以上随机字符串）；可选 `REVIEW_EMAIL`、`REVIEW_CODE`。
3. Cloudflare 后台：Workers & Pages → mathanima → Settings → Build → 连接 GitHub 仓库，分支 `main`，部署命令 `npx wrangler deploy`。
4. 域名：在 Cloudflare 添加 mathanima.com，把注册商（Spaceship）的 nameserver 改成 Cloudflare 给的两个；生效后，`wrangler.jsonc` 里的自定义域名会在下一次部署时绑定。
5. 登录邮件：在 Cloudflare Email Service 接入 mathanima.com。Workers Free 只能发给验证过的地址，正式使用要 Workers Paid。
6. `main` 只通过 Pull Request 更新：CI（`.github/workflows/ci.yml`）跑 `npm run check` 通过后才能合并，合并后 Workers Builds 自动部署。

## 部署你自己的副本（fork 二开）

fork 之后，本地不需要任何账号就能跑（`npm run dev:mock`）。要放到线上：

1. **换成你自己的名字和图标**（见下文「名称和图标」）。`git grep -n -E "MathAnima|公式生命"` 能找到所有位置：`site/` 里的页面文案、`public/lib/i18n.js` 里的界面文字、`src/messages.js` 里的登录邮件、`src/worker.js` 里保留的作者名。图标是 `public/orbit.svg`。改完运行 `npm run build:pages` 和 `node scripts/render-og.mjs`。
2. **指向你自己**：`site/home.js` 里的 `SITE.origin`（你的网址）和 `SITE.repo`（你的仓库）；`wrangler.jsonc` 里的 `name`、`EMAIL_FROM` 和 `routes` 下的自定义域名（不用自定义域名就删掉 `routes`，用 workers.dev 地址）。
3. **建你自己的数据库**：`npx wrangler d1 create <名字>`，把新的 `database_id` 写进 `wrangler.jsonc`，再 `npx wrangler d1 migrations apply DB --remote`。限流的 `namespace_id` 可以不改，除非你的账户里已经用了这几个数字。
4. **设置你自己的 secret**：登录必须有 `AUTH_SECRET`，其他见 [`.dev.vars.example`](.dev.vars.example)。不要提交到仓库。
5. **部署**：`npx wrangler deploy`，或者像上面一样把仓库连到 Workers Builds。
6. **改写隐私说明**（`site/home.js`），写明你是运营者、用了哪些服务。

没有 Email Service 时登录不可用，系统自带的 AI 也就用不了，但用户自己的 API key 和本地匹配照常可用。系统自带的 AI 用你账户里的 Workers AI（每天免费 10,000 Neurons，约 70 次生成），也可以用 `AI_PROVIDER` 换成其他服务。

## 名称和图标

代码采用 MIT 许可：可以随意使用、修改、部署和商用。**MathAnima / 公式生命** 这个名称和图标指的是官方站 https://mathanima.com。公开运行的副本请换成你自己的名称和图标，不要以官方站的名义出现。用户会在这个应用里填 API key，他们需要知道自己在谁的网站上。

## 安全和贡献

- 安全问题：按 [SECURITY.md](SECURITY.md) 私下报告，不要开公开 issue。里面也写了自己的 API key 是怎么处理的，以及在代码哪里可以核对。
- 参与开发：见 [CONTRIBUTING.md](CONTRIBUTING.md)（开发环境和项目规则）。CI 会在每个 Pull Request 上跑 `npm run check`。

## 页面与 SEO

- `site/index.html` 是两种语言共用的页面模板，`site/home.js` 是首页文案、模板目录和隐私说明。`npm run build:pages` 生成两个首页、两个隐私页、`sitemap.xml` 和 `robots.txt`。**不要直接改生成的文件**；`test/pages.test.js` 会在页面过期时失败，`.kiro/hooks` 里的钩子会在保存源文件时自动重新生成。
- 分享图：`node scripts/render-og.mjs`；模板缩略图：`node scripts/render-thumbs.mjs`。两个脚本都需要本机的 Chrome。

## 检查

```sh
npm run check
```

运行全部测试，再做 Worker 构建预检，不会发布。

## 许可

[MIT](LICENSE)。字体：KaTeX（MIT）、霞鹜文楷（SIL OFL 1.1）。
