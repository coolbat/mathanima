# Tech stack and commands

## Stack

- Front end: vanilla ES modules, no framework and no bundler (`public/`). Canvas 2D renderers, own TeX-style formula layout, KaTeX fonts (MIT) and LXGW WenKai (OFL) self-hosted.
- Back end: one Cloudflare Worker (`src/worker.js`) with static assets, D1 (SQLite), Workers AI, Email Service (`send_email`), rate-limit bindings and a daily cron.
- Tests: Node's built-in runner (`node --test`), with real local D1 through `wrangler`'s `getPlatformProxy`. Browser checks use headless Chrome over CDP (scripts under `output/`, not committed).

## Commands

| Task | Command |
| --- | --- |
| Run locally | `npm run dev` (port 8788) or `npm run dev:mock` (AI replaced by a stand-in); both pass `--infer-origin-from-routes=false --var LOCAL_DEV:1`, and a manual `wrangler dev` needs the same |
| All tests | `npm test` |
| Tests + build check | `npm run check` |
| Regenerate pages | `npm run build:pages` (after any change in `site/` or UI strings) |
| Thumbnails / share images | `node scripts/render-thumbs.mjs`, `node scripts/render-og.mjs` (need Chrome) |
| Compare AI models | `npm run eval:ai` (needs `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`) |
| Deploy | open a pull request; when CI (`.github/workflows/ci.yml`) passes and it is merged into `main`, Workers Builds runs `npx wrangler deploy` |

## Constraints

- Content Security Policy is `script-src 'self'`, and Workers forbid code generation from strings: never use `eval` or `new Function`. User and AI formulas go through `public/lib/formula-lang.js` (parser + vectorized interpreter).
- Code shared by browser and Worker lives in `public/lib/` and must not touch the DOM at import time.
- Validate at trust boundaries: `validateProject` for every public write, `validateCustom` + `trialRun` for every formula, JSON size limits on every body.
- Secrets (`AUTH_SECRET`, `REVIEW_CODE`, `AI_PROVIDER_KEY`) live in Worker secrets, never in the repo. Session tokens and codes are stored only as hashes.
- A person's own AI key (Gemini, DeepSeek, Kie.ai) stays in their browser; the Worker forwards it per request (`src/providers.js`) and never stores or logs it, nor the service's error text.
- Local shortcuts (codes on the page, the fallback secret, `AI_MOCK`) need `LOCAL_DEV=1` and a local hostname (`isLocalDev`). Never put `LOCAL_DEV` in `wrangler.jsonc`. Since the custom domain is in `routes`, `wrangler dev` would otherwise show the Worker `https://mathanima.com` as its URL; `--infer-origin-from-routes=false` keeps the real local address.
- Migrations are append-only files in `migrations/`; apply with `wrangler d1 migrations apply DB --remote`.
- Keep every animation loop-safe: motion that should loop uses τ = 2πt/4 or periods that divide 8 s and 12 s.
