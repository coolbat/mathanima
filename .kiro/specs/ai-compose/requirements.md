# Requirements: AI generation, the formula language and accounts

Source plan (Chinese, 2026-11-24): `plan.zh.md`, wireframe `wireframe.svg`, pipeline `pipeline.mmd`. The owner's decisions (2026-11-30): build through phase P2 (the AI may write new formulas); use Workers AI; AI generation requires sign-in, so add accounts; no voice input.

## Introduction

A person describes the picture they want in one sentence. The AI picks formulas from the library, fuses them, or writes a new formula in our own formula language. Four candidate pictures appear; each is a normal, editable project. The person can keep talking to change the picture on the stage.

## Requirements

### 1. Describe a picture, get four ideas

**User story:** As a creator with an image in mind but no formula, I want to describe it and get pictures I can edit.

1. The left panel SHALL start with a creation box with example prompts and a Generate button.
2. WHEN the person generates THEN up to six ideas SHALL be checked, ranked, and four shown as cards with a looping preview, a kind badge (template / blend / new AI formula / attractor), the formulas used and one sentence of why.
3. The first idea SHALL be put on the stage; picking another SHALL replace it; both SHALL be undoable.
4. "Another set" SHALL ask for different formulas than the ones already shown.
5. A typed title SHALL stay; the default title SHALL give way to the idea's title.
6. WHILE an idea from the AI is on the stage THEN its reason SHALL show above the frame.

### 2. Keep talking

1. A "keep talking" input SHALL send the current picture and a change request ("slower, blue and violet, 6-fold symmetry"); the result SHALL replace the picture and be undoable.

### 3. AI output is data, never code

1. The model SHALL return only JSON that matches a schema: library ids, slider positions 0…1, fusion settings, palettes, motion, speed, or a formula in the formula language, or one of 8 known attractor systems with coefficients.
2. Every idea SHALL be turned into a project and checked by `validateProject`; new particle formulas SHALL pass parsing, limits and a trial run (finite values, not collapsed, moving, not jumping).
3. WHEN some ideas fail THEN the model SHALL get one repair round with the exact reasons.
4. The model SHALL NOT receive the person's title.

### 4. The formula language

1. One definition per line, `name = expression`; inputs i, n, s, u, v, w, t, τ, a, b, c, π; outputs X, Y and optional Z, C.
2. Operators + − * / ^ mod, implicit multiplication, 13 functions; at most 16 lines, 160 characters per line, depth 24, 600 nodes per line, 1,000–18,000 particles.
3. Formulas SHALL be parsed to a syntax tree and evaluated by our interpreter, never turned into JavaScript (CSP `script-src 'self'`; Workers forbid code from strings).
4. Formulas SHALL be typeset as TeX on the video with the current slider values.

### 5. Accounts

1. Sign-in SHALL use an emailed 6-digit code: 10 minutes, 5 tries, 60 s before a resend, at most 8 codes per address per day; no passwords.
2. Codes SHALL be stored as keyed hashes; sessions SHALL be a random token in an HttpOnly, SameSite=Lax cookie for 30 days, stored as SHA-256.
3. A person SHALL be able to sign out and delete the account (email, sessions, usage).
4. Published works SHALL stay anonymous and unlinked to accounts.
5. A privacy notice SHALL exist in both languages.
6. WHEN the operator sets `REVIEW_EMAIL` and a 6-digit `REVIEW_CODE` THEN that one account SHALL sign in with the shared code and no email, for hackathon judges.

### 6. Limits and cost

1. Each person SHALL get `AI_USER_DAILY` generations per UTC day (default 20) and everyone together `AI_DAILY_BUDGET` (default 300); failed generations SHALL be given back.
2. The same request SHALL reuse the earlier ideas for 24 hours without counting; the cache SHALL hold the model's ideas, rebuilt on each person's own picture.
3. Per-IP rate limits SHALL apply to sign-in and generation.

### 7. Without AI

1. WHEN AI is off or the person chooses not to sign in THEN local keyword matching SHALL return four ideas through the same cards.
2. Local development SHALL offer a stand-in model (`AI_MOCK=1`) so the whole flow can be tried without a Cloudflare login.

### 8. The person's own API key (owner's request, 2026-12-08)

**User story:** As a creator who already pays for an AI service, I want to use my own key, so I need no account and have no daily limit.

1. An "AI settings" dialog SHALL offer the built-in AI or the person's own key for Gemini, DeepSeek or Kie.ai, with a model (suggested list, any valid id can be typed), the key, a Test button and a link to get a key. The line under the creation box that says which AI answers SHALL open it; the sign-in dialog SHALL link to it.
2. The key SHALL be saved only in the browser. The Worker SHALL forward it to the chosen service for each request and SHALL NOT store or log it, nor the service's error text (which may quote the key).
3. WITH an own key, generation and keep talking SHALL need no sign-in and SHALL NOT count against the daily allowances; the per-IP rate limit SHALL still apply.
4. Ideas from an own key SHALL go through the same checks as the built-in AI (`toProject`, `trialRun`, `validateProject`).
5. Failures SHALL say what to fix, in the person's language: key rejected, no credit, rate-limited, model refused, timed out, service down.
6. The cache SHALL be keyed by service and model, never by the key.
7. The operator MAY run the built-in AI on one of these services with `AI_PROVIDER` and the secret `AI_PROVIDER_KEY`.
8. SeeAPI was also requested; it is not offered because it has no chat model (its docs list image, video and music models and a decisions API; "Basic LLM access" is marked "Soon").
