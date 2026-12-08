# Design: SEO homepage and two seasonal formulas

## Page build

- `site/index.html` is the shared template with `{{placeholders}}` and `data-i18n` attributes. `site/home.js` holds the head tags, section copy, directory groups, one-line formulas and the privacy notice for both languages.
- `scripts/build-pages.mjs` fills placeholders, writes every `data-i18n` text and `data-i18n-attr` attribute in the page's language (so the first paint and crawlers see real text), and writes `public/index.html`, `public/zh/index.html`, both privacy pages, `sitemap.xml` and `robots.txt`. It throws on a missing string or on `data-i18n` placed on an element with children (which would keep stale text).
- `test/pages.test.js` rebuilds in memory and compares with the files on disk.

## Language

- `public/lib/i18n.js` reads the language from `<html lang>`; `setLang` stores the choice and navigates to `pathInLang(next, location)`.
- `public/lang.js` runs before render and redirects only to a stored explicit choice (never by Accept-Language, so crawlers always get the URL as written).
- The one-time offer bar is dismissed into `formula-vitae:lang-hint` in local storage.

## Alternatives rejected

| Option | Why not |
| --- | --- |
| Cookie or JS-only language switching | Search engines would index one language |
| Accept-Language auto-redirect | Crawlers and shared links land on the wrong page |
| FAQPage structured data | No longer shown as rich results by Google |
| Per-template landing pages now | The owner asked for the homepage first; templates are `?t=` links for now |

## Heart and tree

- Defined once in 3D world space with `worldPattern` (`public/lib/patterns-popular.js`); 2D is a fixed view of the same world.
- Heart: 6,300 points on the outline, 8,100 filling it (denser near the edge), the rest drift out as a halo once per beat. The heart-rate slider steps by 15 bpm so every beat count divides 8 s and 12 s.
- Tree: needles at the golden angle on a tiered cone, 3 garlands, a star and snow; every motion repeats every 4 s or every third of a turn.

## Share images and thumbnails

`site/og.html` rendered by `scripts/render-og.mjs` (1200 × 630 per language); thumbnails by `scripts/render-thumbs.mjs` (WebP, 240 × 320).
