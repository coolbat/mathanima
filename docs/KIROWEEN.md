# MathAnima — Kiroween 2026 submission

Everything the Devpost form asks for, ready to paste. Category: **Frankenstein**.

- App: https://mathanima.com (Chinese: https://mathanima.com/zh/)
- Code: https://github.com/coolbat/mathanima (MIT)
- Video: *(YouTube link, public, under 3 minutes)*

## Tagline

It's alive! Stitch equations together and watch them move.

## Why Frankenstein

MathAnima stitches together parts that do not usually live in one body:

- **Formula chimeras.** Any two of 45 formulas can be sewn into one creature: particle k of the Lorenz attractor walks to particle k of the heart curve and back, or both play at once, or one formula is cloned 3–12 times around a circle with a mirror.
- **A language model that writes math, not code.** Workers AI picks, fuses and writes formulas in a small formula language we designed; a hand-written parser and vectorized interpreter run them, because neither the browser's CSP nor Workers allow code generated from strings.
- **Rigour plus spectacle.** Real physics and mathematics (RK4-integrated attractors, gravitational lensing, Hopf fibration, golden-angle phyllotaxis) wearing a short-video costume: glow, typeset formulas, camera moves, seamless 9:16 loops, synthesized music.
- **One small stack.** Vanilla ES modules, Canvas 2D, MediaRecorder, one Cloudflare Worker with D1, Workers AI, Email Service and rate limits.

## About the project

### Inspiration

Short-video feeds are full of "formula creature" clips: a few lines of math that draw a dragon or a jellyfish made of thousands of particles. They are beautiful, but making one means writing graphics code. We wanted a tool where the formula is the art: you see the equation on screen, change a number, and the creature changes with it.

### What it does

- 45 formulas, from the Lorenz butterfly and a black hole's lensing to a beating heart and a Christmas tree. Every point is computed from the formula shown beside it.
- Drag a slider and the changed numbers light up in the typeset formula on the video.
- Fuse formulas: morph, overlay, symmetry and mirror.
- Describe a picture in one sentence; get four ideas (a library formula, a fusion, a new AI-written formula or a strange attractor), each fully editable. Keep talking to refine it.
- Export 720 × 1280 MP4 loops of 8 or 12 seconds that start and end on the same frame; view in 3D; publish and remix.
- English and Chinese, desktop and phone.

### How we built it

With Kiro IDE in Autopilot, in long agent sessions. For each large feature Kiro first researched (search keyword suggestions, competitor page structure, Workers AI pricing and JSON-mode support, Email Service limits), then wrote a plan as requirements, design and tasks; the owner made the decisions, and Kiro implemented and verified. The plans are in `.kiro/specs/`.

### Challenges

- **Letting an AI write formulas safely.** We defined a formula language with hard limits, a parser that only produces a syntax tree, and an interpreter that evaluates each operation for all particles at once. Every AI idea goes through the same validation as a published work, new formulas are trial-run on 600 particles at four moments (finite, not collapsed, moving, not jumping), and failures go back to the model once with the exact reason.
- **Seamless loops everywhere.** Morph weights, symmetry spin, heartbeat rates and tree motions are all chosen so 8 s and 12 s clips start and end on the same frame.
- **Not breaking the original.** The "classic" style must stay pixel-identical to the first prototype; a browser test compares 20 template × palette pairs pixel by pixel after every change.

### Accomplishments

- An LLM that composes new, working particle formulas, shown as real typeset math.
- 90+ automated tests, including the Worker against a real local D1 and the AI flow against a stand-in model.
- A search-friendly bilingual homepage generated from one template.

### What we learned

Asking the model for data instead of code made AI generation both safer and better: the schema and the validator turn into precise feedback for the repair round.

### What's next

Run the model evaluation on real Workers AI and pick the production model; per-formula landing pages; a polar-wrap fusion mode.

## How Kiro was used

**Kiro IDE, Autopilot.** The studio was built in Kiro IDE agent sessions (Claude models) between 9 November and 4 December, starting from a single-file prototype. Kiro wrote the code, ran the tests, drove headless Chrome to screenshot and measure the UI on desktop, tablet and phone, looked at the screenshots itself, and reported to the owner in Chinese.

**Spec-driven development.** Large features started as plans in requirements → design → tasks form, with open questions listed for the owner (for example: which URL gets which language, how far the AI may go, whether AI needs sign-in). The owner answered; Kiro then implemented task by task and kept a build log. The specs are in `.kiro/specs/`: `seo-homepage`, `formula-fusion`, `ai-compose` (each with the original Chinese plan, `plan.zh.md`, and an English requirements/design/tasks version). Compared with vibe coding, the plans caught expensive decisions before any code existed: per-language URLs had to come before SEO copy; FAQPage markup was dropped because Google no longer shows it; the AI would return data and never code. Small UI fixes stayed vibe-coded.

**Steering.** `.kiro/steering/` holds the product rules (the math shown is the math drawn; AI returns data; works stay anonymous), the stack and commands, the project map with the files that must never be edited by hand, and our working agreements (plan first, report in Chinese, keep the classic style pixel-identical, verify and say what was not verified, the dev server port on the owner's machine). These rules were first given in conversation; we moved them into steering so every new session starts with them.

**Agent hooks.** `.kiro/hooks/`: rebuild both homepages whenever the page template, copy or UI strings are saved; block edits to generated pages and point to the source file instead; run the test suite after every spec task.

**Agent skills.** The design critique, interface audit and frontend-design skills guided a 24-issue UI audit and the redesign.

**Research tools.** Kiro's web search and fetch gathered keyword suggestions, competitor page structure, model pricing, JSON-mode model lists, Email Service limits and this hackathon's rules.

**Testing.** Kiro wrote 90+ Node tests and browser check pages. Bugs found during the build and now pinned by tests include: formula-language lookups that resolved `constructor` from `Object.prototype`; an AI cache that would have shown one person's title and music to another; attractors framed over too short a stretch of their path; and a one-off pixel difference on the prototype's first load in a fresh browser. We did not use a property-based testing library or MCP servers.

## Testing instructions (private field)

1. Open https://mathanima.com. No account is needed for templates, sliders, fusion, 3D, export and publishing.
2. To try AI generation: click **Sign in** in the Create panel (or press Generate). Use your own email and the 6-digit code it receives, or the reviewer account: email `REVIEW_EMAIL`, code `REVIEW_CODE` *(fill in the values set as Worker secrets)*. With your own Gemini, DeepSeek or Kie.ai API key no sign-in is needed: click the line under the creation box to open **AI settings**.
3. Try: "a golden butterfly flapping its wings in chaos", then pick the "New AI formula" card, then type "slower, blue and violet, 6-fold symmetry" under the picture.
4. Export works best in Chrome or Edge.

## Pre-existing work

The first single-file prototype (`公式生命-原型.html`, 9 November 2026, inside the submission period) contains the four "classic" formulas (Dragon, Jellyfish, Galaxy, Heart Flower), in the style of "formula creature" art shared on social media. Fonts: KaTeX (MIT) and LXGW WenKai (OFL). No starter template was used.

## Demo video plan (under 3 minutes)

| Time | Show | Say |
| --- | --- | --- |
| 0:00 | A Lorenz butterfly in particles with its equations on screen | "These particles are drawing a real equation." |
| 0:12 | Drag σ and ρ; the numbers light up on the video | Who it is for: creators and math teachers |
| 0:35 | Fusion: Lorenz → heart morph, then 6-fold symmetry with mirror | "Frankenstein: stitch two formulas into one creature." |
| 1:05 | Type a prompt; four ideas appear; pick the AI-written formula; show its lines | "The AI writes math in our formula language, never code." |
| 1:40 | Keep talking: "slower, blue and violet, 6-fold symmetry"; undo | |
| 2:00 | Export the MP4 and play it on a phone; it loops seamlessly | |
| 2:20 | `.kiro/specs`, steering and hooks; the test suite passing | How Kiro planned, built and verified it |
| 2:45 | mathanima.com | Call to action |

Use the app's own music or none; no third-party music or logos.
