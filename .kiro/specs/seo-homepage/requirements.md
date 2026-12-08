# Requirements: SEO homepage and two seasonal formulas

Source plan (Chinese, approved by the owner on 2026-11-30 with changes): `plan.zh.md`, wireframe `wireframe.svg`.

## Introduction

The studio was a single app screen that search engines could read in one language only, under a title ("数学动画") that Baidu associates with children's cartoons. This spec adds a search-friendly homepage around the studio, one URL per language, and the two formulas people search for most that the library lacked: a beating heart and a Christmas tree.

Keyword research used public signals only (Google autocomplete in English and `hl=zh-CN`, Baidu suggestions, result pages), queried 2026-11-24. Main keywords: **数学公式画图** (Chinese) and **math art generator** (English).

## Requirements

### 1. One URL per language

**User story:** As a searcher in either language, I want a page in my language, so that the result I click matches my query.

1. The site SHALL serve English at `/` (also `x-default`) and Chinese at `/zh/`, each with its text written into the HTML.
2. Each page SHALL carry `canonical`, `hreflang` (en, zh-Hans, x-default), Open Graph tags with a share image, and WebApplication structured data.
3. WHEN a visitor switches language THEN the studio SHALL open the other URL, keep the draft, and remember the choice.
4. WHEN a visitor's browser language differs from the page THEN the studio SHALL offer the other version once, without redirecting automatically.

### 2. Content below the studio

**User story:** As a first-time visitor, I want to learn what the tool does after the first screen, so that I trust it before trying.

1. The first screen SHALL remain the working studio; content sections SHALL start below it, following the pimg.app layout.
2. The page SHALL include: what it is, three steps, a directory of all formulas (each a plain `?t=<id>` link with a one-line formula), sliders, video export, explainers, 3D, AI and fusion, remix, free use and fonts, keyboard shortcuts, FAQ and a call to action.
3. The H1 SHALL be the main keyword ("Math Art Generator" / "在线数学公式画图").
4. Structured data SHALL NOT include FAQPage (Google stopped showing FAQ rich results).
5. The FAQ SHALL NOT claim commercial-use rights until the prototype formulas' origin is verified.
6. WHEN focus is below the studio THEN Space and the arrow keys SHALL scroll the page instead of controlling playback.

### 3. Beating heart and Christmas tree

**User story:** As a creator making a Valentine's or Christmas video, I want ready formulas for those subjects.

1. The library SHALL include 跳动的爱心 (the classic heart curve x = 16 sin³θ, y = 13 cos θ − 5 cos 2θ − 2 cos 3θ − cos 4θ) and 圣诞树 (golden-angle needles on a tiered cone, garlands, star, snow).
2. Both SHALL loop seamlessly in 8 s and 12 s clips at speed 1, in 2D and 3D.
3. Both SHALL be featured in positions 2 and 3 of the library.

### 4. Pages stay in sync

1. Both pages SHALL be generated from one template (`site/index.html` + `site/home.js`) by `npm run build:pages`.
2. A test SHALL fail when the generated pages are stale or a UI string is missing.
