# Project structure

| Path | What lives there |
| --- | --- |
| `public/studio.js` | The studio page controller: state, history, panels, keyboard, export |
| `public/lib/templates.js`, `patterns-*.js` | The 45 library formulas; `catalog.js` sets their display order |
| `public/lib/renderer*.js`, `loop.js` | Neon and classic renderers, 3D, the seamless loop crossfade |
| `public/lib/fusion.js`, `resolve.js` | Morph / overlay / symmetry, and which template draws a project |
| `public/lib/formula-lang.js`, `custom.js`, `attractors.js` | The formula language, custom formulas as runtime templates, 8 strange attractors |
| `public/lib/ideas.js`, `inspiration.js`, `compose-ui.js` | Idea → project conversion, local matching, the creation box and idea cards |
| `public/lib/account.js`, `client.js`, `i18n.js` | Sign-in dialogs, API client, both languages' strings |
| `public/lib/ai-settings.js`, `providers.js` | The AI settings dialog (built-in AI or the person's own key) and the list of services |
| `src/worker.js` | API routes: works, auth, me, compose, ai/check, capabilities; cron cleanup |
| `src/auth.js`, `src/compose.js`, `src/messages.js`, `src/mock-ai.js` | Accounts, quotas and the daily mail cap, AI generation, localized API errors, local AI stand-in |
| `src/providers.js` | HTTP clients for Gemini, DeepSeek and Kie.ai; error kinds; keys never stored or logged |
| `site/index.html`, `site/home.js`, `site/og.html` | Page template, homepage and privacy copy, share-image template |
| `scripts/` | Page build, thumbnails, share images, AI model evaluation |
| `migrations/` | D1 schema and official examples |
| `test/` | Node tests and browser check pages |
| `docs/` | Patterns, stories, formula language, acceptance records, hackathon write-up |
| `.github/` | CI (`npm run check`), Dependabot, CODEOWNERS for the key, sign-in and CSP paths |
| `SECURITY.md`, `CONTRIBUTING.md`, `.dev.vars.example` | How to report vulnerabilities and how keys are handled; contributor rules; the list of secrets |

## Generated files: never edit by hand

`public/index.html`, `public/zh/index.html`, `public/privacy/index.html`, `public/zh/privacy/index.html`, `public/sitemap.xml` and `public/robots.txt` are written by `npm run build:pages` from `site/`. `test/pages.test.js` fails when they are stale. Thumbnails in `public/thumbs/` and images in `public/og/` come from the render scripts.

## Where new things go

- A new library formula: a `patterns-*.js` module, an entry in `catalog.js`, English names in `i18n-templates.js`, a one-line formula in `site/home.js`, a thumbnail, a test.
- A new UI string: both languages in `public/lib/i18n.js`, then `npm run build:pages`.
- A new API error: both languages in `src/messages.js`.
