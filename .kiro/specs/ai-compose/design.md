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

With an own key the body also carries `ownKey: { provider, model, key }` (from the browser's local storage). The Worker checks its form (`cleanOwnKey`), skips sign-in and the allowances, keeps the IP limit, and calls the service through `providerClient()` instead of the Workers AI binding; the cache key gets the service and model. `POST /api/ai/check { ownKey }` makes one tiny request so the dialog can say whether the key works.

| Service | Endpoint | Request details |
| --- | --- | --- |
| Gemini | `generativelanguage.googleapis.com/v1beta/openai/chat/completions` | OpenAI compatibility layer; `reasoning_effort: 'low'` (Gemini 3 and 4 always think), `max_tokens` ≥ 8192, default temperature, JSON schema |
| DeepSeek | `api.deepseek.com/chat/completions` | `thinking: disabled`, `response_format: json_object` |
| Kie.ai | `api.kie.ai/<model>/v1/chat/completions` | model in the path, message content as text parts; errors arrive as HTTP 200 with a `code` in the body |

A service that refuses the schema option gets one retry without it; the answer is still parsed and checked as JSON.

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
| `public/lib/providers.js`, `src/providers.js` | The services a person can use with their own key and the checks on that input; the HTTP clients, error kinds (`key`, `credit`, `limit`, `model`, `timeout`, `down`) |
| `public/lib/ai-settings.js` | The AI settings dialog; keeps the own key in local storage (`formula-vitae:ai`) |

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
| Own keys go through the Worker | Calling the services from the browser: the CSP allows same-origin requests only, Kie advises against keys in front-end code, and the ideas must still pass the server's checks |
| Own keys live only in the browser | Storing them on the server: a store of other people's keys is a liability for no gain |
| Three named services, fixed endpoints | Any OpenAI-compatible base URL: the Worker would fetch addresses chosen by visitors (SSRF risk) |
| Gemini through its OpenAI layer | The native `generateContent` API: a second request and response format for the same result |

## Cost

Workers AI: 10,000 free Neurons a day, then $0.011 per 1,000 Neurons. Measured on 2026-12-08: about 140 Neurons per generation with the default model (2,847 input and 310 output tokens on average), so about 71 free generations a day and about $0.0015 each after that; the global budget caps a day's spend.

Own keys are billed by the person's service. One generation is one call of about 3,000 input and 300–500 output tokens (two calls when the repair round runs). At list prices that is about $0.0006 (off-peak) to $0.0015 (peak) on DeepSeek Flash, and about $0.0075 plus thinking tokens on the paid tier of `gemini-4-hydrogen` ($1.50 / $7.50 per million tokens). Gemini's free tier costs nothing within its limits.
