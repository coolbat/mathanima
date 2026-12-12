# Tasks: running MathAnima as an open-source project

- [x] 1. Region refusals: `region` kind in `classify()`, no schema-free retry for it, `ownKeyRegion` in both languages, AI settings offered as the fix; tests
- [x] 2. AI settings: per-service spending tip under the key field, shared-computer sentence; screenshots on desktop and phone
- [x] 3. `LOCAL_DEV=1` for local shortcuts (`isLocalDev`), set by `npm run dev` / `dev:mock` and the tests; a test that 127.0.0.1 without it behaves like the live site
- [x] 4. Daily cap on sign-in emails (`AUTH_DAILY_EMAILS`, default 300) and its message in both languages; tests
- [x] 5. Repository files: CI, Dependabot, CODEOWNERS, `SECURITY.md`, `CONTRIBUTING.md`, `.dev.vars.example` (and its `.gitignore` exception)
- [x] 6. README in both languages: fork checklist, the name, security and contributing; source link in the site footer; privacy note on copies; steering and acceptance records
- [x] 7. Branch, pull request, CI green; then the `main` ruleset, private vulnerability reporting, Dependabot alerts and security updates
  - Found and fixed: Workers Builds runs `npx wrangler preview` for other branches, which requires a `previews` block; an empty one keeps previews off production data
- [ ] 8. Owner: merge the pull request (deploys); turn on two-factor sign-in for GitHub and Cloudflare; delete `REVIEW_EMAIL` and `REVIEW_CODE` after judging
