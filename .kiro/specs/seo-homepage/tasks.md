# Tasks: SEO homepage and two seasonal formulas

- [x] 1. Heart and Christmas tree formulas
  - [x] 1.1 `patterns-popular.js` with `heartCurve`, `heartScale`, `treeRadius`; TeX lines; English names; catalog positions 2–3
  - [x] 1.2 Loop-seam and framing tests in `test/popular.test.js`; local matching for "爱心 / heart" and "圣诞 / christmas"
  - [x] 1.3 Thumbnails regenerated (45 WebP files)
- [x] 2. Page template and build
  - [x] 2.1 `site/index.html` from the old `public/index.html`, with placeholders for head tags and sections
  - [x] 2.2 `site/home.js` copy in both languages, following the keyword plan; directory groups and one-line formulas
  - [x] 2.3 `scripts/build-pages.mjs` (strings, head, JSON-LD, sitemap, robots); `npm run build:pages`
  - [x] 2.4 `test/pages.test.js`: stale-page check, hreflang, canonical, H1, FAQ count, sitemap
- [x] 3. Language URLs
  - [x] 3.1 `i18n.js` reads `<html lang>`; `basePath`, `pathInLang`; `setLang` navigates
  - [x] 3.2 `public/lang.js` stored-choice redirect; one-time offer bar
  - [x] 3.3 Community links keep the language (`workPath`)
- [x] 4. Studio fits under a page
  - [x] 4.1 Scroll cue, `?t=` deep links, directory cards open the template and scroll back up
  - [x] 4.2 Keyboard shortcuts only while the studio is in view
- [x] 5. Share images (`site/og.html`, `scripts/render-og.mjs`)
- [x] 6. Verification: `output/redesign/verify-home.mjs` (query links, directory, Space below the studio, switching, redirect, offer bar) and the first-screen fold at 1280 × 720 – 1920 × 1080
