# Tasks: AI generation, the formula language and accounts

- [x] 1. Formula language (`formula-lang.js`): tokenizer, parser with limits, vectorized evaluator, TeX and text output; `test/formula-lang.test.js`
  - Found and fixed: lookup tables inherited from `Object.prototype`, so `constructor` resolved as a name
- [x] 2. Custom formulas as templates (`custom.js`, `resolve.js`) with automatic framing; 8 attractors (`attractors.js`); `test/custom.test.js`
  - Found and fixed: flow attractors were framed over a few seconds of their path; now framed over a whole sweep
- [x] 3. Accounts back end: migration 0004, `src/auth.js` (codes, sessions, sign-out, delete, usage, spend, refund, cleanup), `src/messages.js` (errors in both languages via `X-FV-Lang`)
- [x] 4. `/api/compose` in `src/worker.js` and `src/compose.js`: schema, prompt, repair round, trial run, cache of ideas, refunds; old `/api/suggest` removed
- [x] 5. Shared idea conversion (`ideas.js`) and four local ideas (`inspiration.js`)
- [x] 6. Studio UI: creation box, examples, idea cards with live previews and badges, ranking, another set, AI reason line, keep talking, sign-in and account dialogs, phone layout (first tab becomes 创作)
- [x] 7. Privacy pages `/privacy/` and `/zh/privacy/`, footer links
- [x] 8. Local stand-in model (`src/mock-ai.js`, `npm run dev:mock`)
- [x] 9. Model evaluation harness `scripts/eval-compose.mjs` (40 prompts × models; parse rate, ≥2 / ≥4 usable ideas, repairs, latency, tokens)
- [x] 10. Tests: `test/accounts.test.js` (sign-in, limits, reviewer account, compose with a mock model, repair, quotas, cache, revisions, deletion, cleanup), `test/ideas.test.js`
- [x] 11. Abuse limits found in review: at most 8 codes per address per day (`code_sends`)
- [x] 12. Reviewer account for hackathon judges (`REVIEW_EMAIL`, `REVIEW_CODE`, `REVIEW_DAILY`)
- [ ] 13. Run `npm run eval:ai` against real Workers AI and pick the production model (needs the Cloudflare account)
- [x] 14. Onboard mathanima.com in Cloudflare Email Service so codes reach any address (SPF, DKIM, DMARC added; Workers Paid)
