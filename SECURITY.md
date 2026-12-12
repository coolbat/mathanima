# Security

MathAnima handles two things worth attacking: people's own AI API keys, which pass through the Worker on their way to the AI service, and sign-in by emailed code. Reports about either, or anything else, are welcome.

## Reporting a vulnerability

Report it privately on GitHub: **Security → Report a vulnerability** in this repository (<https://github.com/coolbat/mathanima/security/advisories/new>). Please don't open a public issue.

Say what you found, how to reproduce it, and what an attacker could do with it. This is a one-person project, so replies are best effort.

In scope: this repository and <https://mathanima.com>. Copies of the code that other people run are their operators' responsibility.

While testing, please don't use other people's accounts or keys, send sign-in codes to addresses that aren't yours, run load or denial-of-service tests, or publish details before a fix is out.

Especially wanted:

- Any way a person's API key could be stored, logged, echoed back, or sent anywhere other than the service they chose.
- Flaws in sign-in, sessions or the daily limits.
- Escapes from the formula language, which must never run code (`public/lib/formula-lang.js`).
- Script injection through published works, titles or AI output.
- Ways to make the Worker fetch an address of an attacker's choice.

## How own API keys are handled

- The key is saved only in the visitor's browser (local storage, `formula-vitae:ai`).
- Each generation sends it in the body of a same-site request to `/api/compose` or `/api/ai/check`. The Worker (`src/providers.js`) puts it in the `Authorization` header of one request to the fixed address of the chosen service (Gemini, DeepSeek or Kie.ai) and keeps nothing: not in the database, not in the cache key, not in logs.
- A service's error text can quote the key, so only the kind of error and the HTTP status are logged or returned.
- The page's Content Security Policy (`public/_headers`) lets it connect only to its own site.

The live site is deployed from `main` by Cloudflare Workers Builds, so this is the code it runs. Anyone who runs a copy can change that code, though: only enter a key on a site whose operator you trust, and prefer a key with a spending limit (the AI settings dialog says how for each service).

## If your key leaked

Revoke it with the service (Google AI Studio, the DeepSeek platform or Kie.ai) and create a new one, then remove the old one in the studio: AI settings → Remove key.

## Secrets of the live site

None are in this repository. They are Worker secrets (`AUTH_SECRET`, optionally `REVIEW_EMAIL`, `REVIEW_CODE` and `AI_PROVIDER_KEY`; see `.dev.vars.example`). GitHub secret scanning with push protection is on.
