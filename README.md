# MathAnima · 公式生命

**Real equations, brought to life.** MathAnima turns math formulas into glowing particle animations and exports them as seamless 9:16 loops for TikTok, Reels, Shorts, Douyin and Xiaohongshu. Pick a formula, stitch two formulas into one creature, or describe a picture in one sentence and let the AI choose, fuse or write the math.

- Live: **https://mathanima.com** (English) · **https://mathanima.com/zh/** (Chinese)
- Built with [Kiro](https://kiro.dev) for Kiroween 2026, category **Frankenstein**. How Kiro was used: [`docs/KIROWEEN.md`](docs/KIROWEEN.md); specs, steering and hooks: [`.kiro/`](.kiro)
- 中文说明：[README.zh-CN.md](README.zh-CN.md)

## What it does

| | |
| --- | --- |
| **45 formulas** | Lorenz and Rössler attractors, a black hole's lensing, colliding galaxies, Hopf fibration, Barnsley fern, the heart curve, a golden-angle Christmas tree, harmonographs, spirographs and more. Every point on screen is computed from the formula shown next to it. |
| **Live formulas** | Drag a slider and the numbers it changes light up in the typeset formula on the video. |
| **Fusion** | Morph one formula into another and back (the clip starts and ends on A), overlay both, or repeat any formula 3–12 times around the centre with a mirror. |
| **AI generation** | Describe a picture; get four ideas: a library formula, a fusion, a new particle formula written by the AI in MathAnima's own formula language, or a strange attractor. Then keep talking ("slower, blue and violet, 6-fold symmetry"). The AI only returns data, and every idea is parsed, trial-run and validated before it is shown. Use the built-in AI (sign in, 20 a day) or your own Gemini, DeepSeek or Kie.ai API key (no sign-in, no daily limit). |
| **Video** | 720 × 1280, 8 or 12 s, MP4 (WebM where MP4 recording is unavailable), original synthesized music, seamless loop. Rendering and encoding run in the browser. |
| **3D** | Every formula also has a 3D view; drag to rotate, scroll or pinch to zoom. |
| **Community** | Publish anonymously, open shared links, remix with credit to the source. |

## Try it (judges and testers)

1. Open https://mathanima.com. Templates, sliders, fusion, 3D, export and publishing need no account.
2. The built-in AI needs sign-in: enter your email, then the 6-digit code that arrives. Judges can also use the reviewer account given in the Devpost testing instructions (email plus a shared code; no inbox needed). To use your own key instead, click the line under the creation box (it shows which AI answers), choose **Use my own API key**, pick Gemini, DeepSeek or Kie.ai, paste the key, then **Test** and **Save**.
3. Video export works best in Chrome or Edge on a desktop or Android phone.

## Run locally

Requires Node.js 22+.

```sh
npm ci
npm run dev        # http://127.0.0.1:8788/
npm run dev:mock   # same, with a built-in stand-in for the AI model (no Cloudflare login needed)
```

Locally, sign-in codes are filled in for you instead of emailed. Real Workers AI calls from local development need `npx wrangler login` and are billed to that account. Both scripts pass `--var LOCAL_DEV:1`, which turns on these local shortcuts; when you run `wrangler dev` yourself, add `--infer-origin-from-routes=false --var LOCAL_DEV:1`. Never put a dev server behind a public proxy: in local development anyone can sign in as anyone.

```sh
npm test           # 100+ Node tests: formulas, formula language, fusion, pages, works, accounts, AI generation, own API keys
npm run check      # tests + Worker build check
```

## Deploy (Cloudflare Workers + GitHub)

The repository deploys itself: Cloudflare **Workers Builds** watches `main` and runs `npx wrangler deploy`.

1. Create the D1 database and apply the schema once:
   `npx wrangler d1 create mathanima`, put the id in `wrangler.jsonc`, then `npx wrangler d1 migrations apply DB --remote`.
2. Secrets: `npx wrangler secret put AUTH_SECRET` (32+ random characters). Optional judges' account: `REVIEW_EMAIL` and a 6-digit `REVIEW_CODE`.
3. In the Cloudflare dashboard: **Workers & Pages → mathanima → Settings → Build → Connect** the GitHub repository, branch `main`, deploy command `npx wrangler deploy`.
4. Domain: add `mathanima.com` to Cloudflare and point the registrar's nameservers to it; the custom domain in `wrangler.jsonc` attaches on the next deploy.
5. Sign-in email: onboard `mathanima.com` in Cloudflare **Email Service**. Workers Free sends only to verified addresses; Workers Paid sends to anyone.
6. `main` changes only through pull requests: CI (`.github/workflows/ci.yml`) must pass before a merge, and Workers Builds deploys after it.

Configuration lives in `wrangler.jsonc`: `AI_MODEL` (default `@cf/meta/llama-3.3-70b-instruct-fp8-fast`), `AI_USER_DAILY` (20), `AI_DAILY_BUDGET` (300), `AUTH_DAILY_EMAILS` (300 sign-in emails a day for the whole site), rate limits, a daily cleanup cron. Compare models with `npm run eval:ai` (needs `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`).

The built-in AI can also run on Gemini, DeepSeek or Kie.ai with the site's own key: set the var `AI_PROVIDER` (`gemini`, `deepseek` or `kie`) and the secret `AI_PROVIDER_KEY`; `AI_MODEL` then names that service's model (a `@cf/` name falls back to the service's default). Sign-in and the daily limits stay the same. The privacy notice in `site/home.js` names Workers AI, so update it when you switch. Gemini refuses requests from some regions (Hong Kong and mainland China among them), and the Worker sends them from the Cloudflare data center nearest each visitor.

## Run your own copy

Fork the repository: locally everything runs without any account (`npm run dev:mock`). To put your copy online:

1. **Give it your own name and logo** (see [Name and logo](#name-and-logo)). `git grep -n -E "MathAnima|公式生命"` finds every place: the page copy in `site/`, the studio strings in `public/lib/i18n.js`, the sign-in email in `src/messages.js`, the reserved author name in `src/worker.js`. The logo is `public/orbit.svg`. Then run `npm run build:pages` and `node scripts/render-og.mjs`.
2. **Point it at yourself.** In `site/home.js` set `SITE.origin` (your address) and `SITE.repo` (your repository). In `wrangler.jsonc` change `name`, `EMAIL_FROM` and the custom domain under `routes`, or delete `routes` to use your workers.dev address.
3. **Create your own database:** `npx wrangler d1 create <name>`, put the new `database_id` in `wrangler.jsonc`, then `npx wrangler d1 migrations apply DB --remote`. The rate-limit `namespace_id`s can stay unless your account already uses those numbers.
4. **Set your own secrets.** `AUTH_SECRET` is required for sign-in; [`.dev.vars.example`](.dev.vars.example) lists the rest. Never commit them.
5. **Deploy** with `npx wrangler deploy`, or connect your repository to Workers Builds as above.
6. **Rewrite the privacy notice** in `site/home.js` with you as the operator and the services you use.

Without Email Service, sign-in is off, so the built-in AI is unavailable, but people's own API keys and local matching still work. The built-in AI runs on Workers AI in your account (10,000 free Neurons a day, about 70 generations), or on another service with `AI_PROVIDER`.

## Name and logo

The code is MIT-licensed: use it, change it, run it, sell it. The name **MathAnima / 公式生命** and the logo identify the official site, https://mathanima.com. If you run a public copy, give it your own name and logo and don't present it as the official site. People type API keys into this app, so they need to know whose site they are on.

## Security and contributing

- Vulnerabilities: report them privately as described in [SECURITY.md](SECURITY.md). It also explains how own API keys are handled and where to check that in the code.
- Contributions: [CONTRIBUTING.md](CONTRIBUTING.md) has the setup and the project's rules. CI runs `npm run check` on every pull request, and `main` changes only through pull requests that pass it.

## How it is built

- **Front end:** vanilla ES modules, no framework or bundler. Canvas 2D particle renderers, a TeX-style formula layout, self-hosted KaTeX and LXGW WenKai fonts, MediaRecorder export.
- **Formula language:** `public/lib/formula-lang.js` parses formulas to a syntax tree and runs them with a vectorized interpreter. No `eval`: the CSP is `script-src 'self'` and Workers forbid code from strings. See [`docs/formula-language.md`](docs/formula-language.md).
- **Back end:** one Cloudflare Worker (`src/`) with static assets, D1, Workers AI, Email Service and rate limits. Email-code sign-in with hashed codes and sessions, per-person and global daily AI quotas with refunds, and a 24-hour cache of AI ideas rebuilt on each person's own picture. A person's own API key is kept only in their browser; the Worker forwards it to the chosen service for that one request (the page's CSP allows same-origin requests only, and the ideas still go through the server's checks) and never stores or logs it.
- **Pages:** `site/` is the template and copy for `/` and `/zh/`; `npm run build:pages` writes the HTML so search engines see both languages. Never edit `public/index.html` directly.

More: [`docs/patterns.md`](docs/patterns.md) (how the formulas are built), [`docs/acceptance.md`](docs/acceptance.md) (verification records), [`docs/stories.md`](docs/stories.md) (explainer scripts).

## Pre-existing work and credits

- `公式生命-原型.html` is the project's first single-file prototype (9 November 2026). Its four particle formulas (Dragon, Jellyfish, Galaxy, Heart Flower) are carried into the studio unchanged as the "classic" templates. They follow the "formula creature" style shared on social media.
- Fonts: KaTeX fonts (MIT, `public/fonts/katex/LICENSE`) and LXGW WenKai (SIL OFL 1.1, `public/fonts/wenkai/OFL.txt`).
- The music is synthesized by the app's own code. Everything else was written during the Kiroween 2026 submission period.

## License

[MIT](LICENSE)
