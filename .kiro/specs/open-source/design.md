# Design: running MathAnima as an open-source project

## Who holds which secret

| Secret | Where | Notes |
| --- | --- | --- |
| `AUTH_SECRET` | each deployment's Worker secret | Never shared between copies. Rotating it only voids unused sign-in codes; sessions are plain SHA-256 and survive. |
| `REVIEW_EMAIL`, `REVIEW_CODE` | official Worker secrets | The address is public in old commits, so only the 6-digit code protects it (40 guesses a day). Delete both after judging. |
| `AI_PROVIDER_KEY` | Worker secret, optional | Set a spending limit at the service. |
| A person's own AI key | their browser's local storage | Forwarded per request by `src/providers.js`; never stored or logged. |
| GitHub and Cloudflare accounts | the owner | Whoever can change `main` can change where keys go: two-factor sign-in on both. |

## Decisions

| Decision | Alternatives rejected and why |
| --- | --- |
| Keep forwarding own keys through the Worker | Browser-direct calls: the three services allow it (CORS), but the CSP would widen, the checks would move into the page, and mainland China cannot reach Gemini directly |
| A region error kind (`region`, from Gemini's `FAILED_PRECONDITION` / "User location is not supported") | Leaving it as `model`: it sent people to check the model name and made a second, pointless request without the schema |
| Spending tips per service in the dialog | One generic warning: the useful advice differs (Gemini: a project without billing only uses the free tier; DeepSeek and Kie.ai are prepaid) |
| `LOCAL_DEV=1` and a local hostname | Hostname alone: nginx's default `proxy_set_header Host $proxy_host` makes a proxied dev server look local. Var alone: a mistaken var in `wrangler.jsonc` would turn the shortcuts on in production |
| Global daily cap on sign-in mail, counted in `code_sends` under the key `*` | Turnstile: a third-party script in the CSP and friction for everyone. A new table: the existing one already has the day, the count and the daily cleanup |
| Ruleset on `main` with admin bypass on pull requests only | Classic branch protection without admin enforcement: the owner could still push straight to `main` and skip CI |
| Keep MIT, ask public copies to rename | AGPL-3.0: would make hosted forks publish changes, but puts off some contributors, and the hackathon entry is MIT |
| Actions pinned to commit SHAs, Dependabot keeps them current | Version tags: a moved tag would run new code in CI |

## Files

| File | Role |
| --- | --- |
| `src/providers.js`, `src/messages.js`, `public/lib/compose-ui.js` | `region` kind, `ownKeyRegion` message, the AI settings fix offered with it |
| `public/lib/ai-settings.js`, `site/index.html`, `public/lib/i18n.js` | Per-service spending tip under the key field; the shared-computer sentence |
| `src/auth.js`, `src/worker.js`, `package.json` | `isLocalDev(env, url)`; the dev scripts pass `--var LOCAL_DEV:1`; the daily mail cap |
| `.github/workflows/ci.yml`, `.github/dependabot.yml`, `.github/CODEOWNERS` | CI, dependency updates, review of the key and sign-in paths |
| `SECURITY.md`, `CONTRIBUTING.md`, `.dev.vars.example` | Reporting, contributor rules, the list of secrets |
| `README.md`, `README.zh-CN.md`, `site/home.js`, `scripts/build-pages.mjs` | Fork checklist, the name, source link in the footer, the privacy note on copies |
