# Product: MathAnima (公式生命)

MathAnima turns real equations into glowing particle animations and exports them as looping 9:16 videos for TikTok, Reels, Shorts, Douyin and Xiaohongshu. Live at https://mathanima.com (English at `/`, Chinese at `/zh/`).

## Who it is for

- Short-video creators who want striking, original visuals without learning shader code.
- Math teachers and math fans who want to show that formulas are beautiful, with the formula on screen next to the picture it draws.

## What the product promises

- **The math is real.** Every point on screen is computed from the formula shown with it, at the values the person set. Never show a formula that is not the one drawing the picture.
- **Three ways to start:** a library of 45 formulas; fusing two formulas (morph, overlay, symmetry and mirror); or describing a picture in one sentence and letting the AI pick, fuse or write formulas.
- **Everything stays editable.** Ideas from the AI are ordinary projects: sliders, palette, camera, undo, export, publish and remix all work on them.
- **Free and local first.** Drawing and video encoding run in the browser; drafts stay in the browser. Only the built-in AI needs an account (email code, no password); people with their own Gemini, DeepSeek or Kie.ai API key need none.
- **Seamless loops.** Exported clips start and end on the same frame.

## Product rules

- The AI only returns data (library ids, slider positions, or formulas in our own formula language). It never returns code, and every idea is validated by the same code that validates published works.
- Published works are anonymous and never linked to accounts.
- A person's own API key is saved only in their browser; the server passes it on and never stores or logs it.
- The "classic" style must stay pixel-identical to the original prototype (`公式生命-原型.html`); new features (fusion, custom formulas) use the neon style.
- Do not claim commercial-use rights for the four prototype formulas until their origin is confirmed.
- Both languages ship together: every user-facing string exists in Chinese and English.
