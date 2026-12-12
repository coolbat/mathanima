# Requirements: running MathAnima as an open-source project

Source: the owner's request (2026-12-10): run the project in the open, so people can fork the repository and build on it, or use the live site; pay special attention to API keys. Kiro reviewed the repository and the settings and recommended changes; the owner asked Kiro to choose the plan and carry it out (2026-12-11).

## Introduction

Two groups use the code. Visitors of https://mathanima.com may type their own AI keys into it and need to trust where those keys go. Developers fork the repository and run their own copy; they need to deploy without our accounts, names or secrets, and without opening holes we closed.

## Requirements

### 1. No secrets or account access in the repository

1. The repository SHALL contain no keys, tokens, codes or passwords in any commit; every secret SHALL be a Worker secret.
2. A fork SHALL run on its own Cloudflare account, database and secrets. `.dev.vars.example` SHALL name every secret, with no values.
3. Contributors SHALL be able to develop and run every test without any account (`npm run dev:mock`, `npm test`).

### 2. People's own API keys

1. Keys SHALL stay in the browser; the Worker forwards them and never stores or logs them, nor the services' error text (already built).
2. WHEN a service refuses a request because of the region it came from (Gemini does not serve some regions, including Hong Kong and mainland China) THEN the person SHALL be told so and pointed to another service, instead of being told to check the model name.
3. The AI settings dialog SHALL say, per service, how to cap what a key can spend, and that a key on a shared computer should be removed after use.
4. Code that decides where keys go SHALL be marked for the maintainer's review, and SHALL reach the live site only through a pull request whose CI passed.

### 3. Local development shortcuts stay local

1. Codes shown on the page instead of emailed, the fixed fallback secret and the stand-in model SHALL need both a local address and an explicit `LOCAL_DEV=1`, which only the npm dev scripts and the tests set.
2. Without `LOCAL_DEV`, a request to 127.0.0.1 or localhost SHALL behave like the live site, so a dev server behind a reverse proxy does not hand out sign-in codes.

### 4. Sign-in mail at volume

1. The site SHALL send at most `AUTH_DAILY_EMAILS` sign-in emails per UTC day (default 300, the same as the AI budget). After that it SHALL say so and point to the own-key option. The reviewer account and local development SHALL NOT count.

### 5. The repository

1. CI SHALL run `npm run check` on every pull request and every push to `main`, with read-only permissions and actions pinned to commits.
2. `main` SHALL reject force pushes and deletion, and SHALL change only through pull requests whose CI passed; an admin MAY override on a pull request.
3. Security reports SHALL go through GitHub's private vulnerability reporting, described in `SECURITY.md`. Dependabot SHALL alert on vulnerable dependencies, open fixes, and keep npm packages and actions current.
4. `CONTRIBUTING.md` SHALL give the setup and the project's rules (both languages, the frozen classic style, generated pages, no `eval`).

### 6. Forks and the name

1. The README SHALL list what a fork changes (Worker name, database, domain, sender, site address and repository link, name and logo, privacy notice) and what works without email or AI.
2. The code SHALL stay MIT. The name MathAnima / 公式生命 and the logo identify the official site; public copies SHALL be asked to use their own name and not present themselves as the official site.
3. The privacy notice SHALL say that it covers mathanima.com and that copies run by others are their operators' responsibility.
4. The site SHALL link to its source code.

## Out of scope (recommended, not built)

- A "Deploy to Cloudflare" button: the custom domain would have to move from `wrangler.jsonc` to the dashboard first.
- Calling the AI services straight from the browser: needs a wider CSP, moves generation code into the page, and Gemini cannot be reached directly from mainland China.
- Showing the deployed commit on the site.
- Turnstile on sign-in; reporting and takedown tools for community works.
- A different license (for example AGPL-3.0).
