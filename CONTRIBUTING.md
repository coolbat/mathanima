# Contributing

Issues and pull requests are welcome, in English or Chinese. Security problems go through [SECURITY.md](SECURITY.md), not public issues.

## Set up

Node.js 22 or later. No Cloudflare account is needed.

```sh
npm ci
npm run dev:mock   # http://127.0.0.1:8788/
npm test
```

`dev:mock` replaces the AI with a stand-in, and sign-in codes appear in the dialog instead of being emailed. `npm run dev` calls the real Workers AI and needs `npx wrangler login` (it is billed to that account). Both scripts set `LOCAL_DEV=1`. Never put a dev server behind a public proxy: in local development anyone can sign in as anyone.

## Before a pull request

- `npm run check` passes. CI runs the same command.
- For visual changes, attach screenshots on desktop (1440 × 900) and on a phone (390 × 844).
- If a change could touch the classic style, serve the repository with `python3 -m http.server 8790 --bind 127.0.0.1` and open `http://127.0.0.1:8790/test/visual-parity.html`; it must report 20 / 20.

## Project rules

- **Both languages.** Every user-facing string exists in Chinese and English: `public/lib/i18n.js` for the studio, `src/messages.js` for API errors, `site/home.js` for the homepage and the privacy notice.
- **Generated pages.** Don't edit `public/index.html`, `public/zh/index.html`, the two privacy pages, `sitemap.xml` or `robots.txt`. Change `site/` or the strings, then run `npm run build:pages`. A test fails when the pages are stale.
- **No code from strings.** No `eval` or `new Function`: the CSP and Workers forbid them. Formulas from people and from the AI go through `public/lib/formula-lang.js`.
- **The math is real.** The formula on screen is always the one drawing the picture.
- **The classic style is frozen.** It stays pixel-identical to `公式生命-原型.html`; new features use the neon style.
- **Seamless loops.** Motion that loops uses τ = 2πt/4 or periods that divide 8 s and 12 s.
- **Check what crosses a trust boundary:** `validateProject` for works, `validateCustom` and `trialRun` for formulas, size limits on JSON bodies. Never log anything that could hold a key, code or token.
- **Migrations only add.** Put a new file in `migrations/`; never change one that has been applied.

Where things live: [`.kiro/steering/structure.md`](.kiro/steering/structure.md). Plans for large features: [`.kiro/specs/`](.kiro/specs). A new library formula needs a `patterns-*.js` module, an entry in `catalog.js`, English names in `i18n-templates.js`, a one-line formula in `site/home.js`, a thumbnail (`node scripts/render-thumbs.mjs`) and a test.

Pull requests that change the paths in [`.github/CODEOWNERS`](.github/CODEOWNERS) (key handling, sign-in, the CSP, the formula interpreter, dependencies, CI) get a closer review.

## License

Contributions are released under the [MIT License](LICENSE), like the rest of the project.
