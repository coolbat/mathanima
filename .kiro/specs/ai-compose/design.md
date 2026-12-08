# Design: AI generation, the formula language and accounts

## Flow

```
creation box ──POST /api/compose { prompt, project, batch, avoid, revise? }──▶ Worker
  Worker: same-origin → AI enabled → signed in → IP limit → body checks
        → cache lookup (key = hash of prompt, language, batch, avoid, model, current picture if revising)
        → spend 1 (per person + global, atomic UPSERT … WHERE count < limit)
        → compose(): model call with JSON schema → toProject() for each idea → one repair round → dedupe
        → refund on failure; store ideas in cache
  ◀── { candidates: [{ kind, title, why, project }], used, limit, cached }
browser: rank by a 90 × 160 test render (lit-pixel coverage), show 4, put #1 on stage
```

## Key modules

| Module | Role |
| --- | --- |
| `src/compose.js` | System prompt (library catalog, palettes, formula-language rules, two original examples), JSON schema, model call with 28 s timeout, JSON extraction for models without JSON mode, repair round, `rebuild()` for cached ideas |
| `public/lib/ideas.js` | `toProject(idea, base)`, `trialRun(spec)`, `describeProject()` (inverse of `toProject`, used for revisions), `projectSignature()` |
| `public/lib/inspiration.js` | `localIdeas()`: four ideas from keywords (match, fusion with a relative, kaleidoscope or attractor, another of the family) |
| `public/lib/formula-lang.js` | Tokenizer, Pratt parser with limits, prototype-free lookup tables, vectorized evaluator, TeX and plain-text printers |
| `public/lib/custom.js` | `validateCustom()`, `customTemplate()` (a runtime template with automatic framing over a whole loop), ids `custom-<FNV hash>` |
| `public/lib/attractors.js` | Lorenz, Rössler, Aizawa, Thomas, Halvorsen, Chen (RK4 flows), Clifford, de Jong (maps), each with bounded coefficient ranges |
| `src/auth.js` | Codes, sessions, reviewer account, usage, spend, refund, daily cleanup |
| `src/mock-ai.js` | Stand-in model for local development and the eval harness |
| `public/lib/compose-ui.js`, `account.js` | Creation box, idea cards, keep talking, sign-in and account dialogs |

## Data (migration `0004_accounts.sql`)

`users`, `login_codes`, `code_sends` (per-address daily count under a keyed hash), `sessions`, `ai_usage`, `ai_budget`, `compose_cache`. Works are not linked to users.

## Decisions

| Decision | Alternatives rejected and why |
| --- | --- |
| Own formula language and interpreter | `eval` / `new Function`: blocked by CSP and by Workers, and unsafe |
| AI chooses attractor systems, never writes ODEs | Made-up ODEs mostly blow up or collapse to a point |
| Email code sign-in | Passwords (storage and reset burden), OAuth (more providers and review) |
| Default model `@cf/meta/llama-3.3-70b-instruct-fp8-fast` | gpt-oss models are cheaper but not on the JSON-mode list; `AI_MODEL` switches, `scripts/eval-compose.mjs` compares |
| Cache ideas, not projects | Projects would leak the first requester's title and music to others |
| Quotas in D1 | A rate limiter alone cannot express daily per-person and global caps or refunds |

## Cost

Workers AI: 10,000 free Neurons a day, then $0.011 per 1,000 Neurons. Estimated about $0.005 per generation with the default model; the global budget caps a day's spend.
