// Build the two homepages from site/index.html: / in English and /zh/ in
// Chinese. Each page gets its language's text written into the HTML (so
// search engines and the first paint see it), its own head tags, the
// content sections below the studio, and the template directory.
//   node scripts/build-pages.mjs          write the files
//   import { buildPages } from it          the files as { path: text }, for tests
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { STRINGS } from '../public/lib/i18n.js';
import { TEMPLATE_BY_ID } from '../public/lib/templates.js';
import { TEMPLATE_EN } from '../public/lib/i18n-templates.js';
import { HOME, SITE, GROUPS, ONE_LINE } from '../site/home.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const escapeText = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const escapeAttr = value => escapeText(value).replaceAll('"', '&quot;');
const PATHS = { en: '/', zh: '/zh/' };
const PRIVACY = { en: '/privacy/', zh: '/zh/privacy/' };
const url = lang => SITE.origin + PATHS[lang];

/** Write each `data-i18n` text and `data-i18n-attr` attribute in `lang`. */
export function fillStrings(html, lang) {
  const text = key => {
    const value = STRINGS[lang][key] ?? STRINGS.zh[key];
    if (value === undefined) throw new Error('Missing string: ' + key);
    return value;
  };
  let out = html.replace(/<([a-z][\w-]*)(\s[^<>]*?\bdata-i18n="([\w-]+)"[^<>]*)>([^<]*)<\/\1>/g,
    (match, tag, attrs, key) => '<' + tag + attrs + '>' + escapeText(text(key)) + '</' + tag + '>');
  // An element with data-i18n but children of its own would keep stale text.
  const leftover = /<([a-z][\w-]*)\s[^<>]*\bdata-i18n="([\w-]+)"[^<>]*>(?=[^<]*<(?!\/\1>))/.exec(out);
  if (leftover) throw new Error('data-i18n on an element with children: ' + leftover[2]);
  out = out.replace(/<[a-z][\w-]*\s[^<>]*\bdata-i18n-attr="([^"]+)"[^<>]*>/g, tag => {
    let result = tag;
    for (const pair of /data-i18n-attr="([^"]+)"/.exec(tag)[1].split(';')) {
      const [attr, key] = pair.split(':').map(part => part.trim());
      if (!attr || !key) continue;
      const value = escapeAttr(text(key)), pattern = new RegExp('\\s' + attr + '="[^"]*"');
      result = pattern.test(result) ? result.replace(pattern, ' ' + attr + '="' + value + '"')
        : result.replace(/^<([a-z][\w-]*)/, '<$1 ' + attr + '="' + value + '"');
    }
    return result;
  });
  return out;
}

function templateName(id, lang) {
  return lang === 'en' ? TEMPLATE_EN[id]?.[0] ?? TEMPLATE_BY_ID.get(id).name : TEMPLATE_BY_ID.get(id).name;
}
function templateDescription(id, lang) {
  return lang === 'en' ? TEMPLATE_EN[id]?.[1] ?? '' : TEMPLATE_BY_ID.get(id).description;
}

function homeSections(lang) {
  const copy = HOME[lang].sections, s = STRINGS[lang];
  const section = (id, h2, body) => '    <section class="home-section" id="' + id + '" aria-labelledby="h-' + id + '">\n'
    + '      <h2 id="h-' + id + '">' + escapeText(h2) + '</h2>\n' + body + '    </section>\n';
  const p = text => '      <p>' + escapeText(text) + '</p>\n';
  const steps = copy.steps.items.map(([h3, body], k) => '        <li class="step"><span class="step-n" aria-hidden="true">' + (k + 1)
    + '</span><h3>' + escapeText(h3) + '</h3><p>' + escapeText(body) + '</p></li>\n').join('');
  const directory = GROUPS.map(group => {
    const cards = group.ids.map(id => {
      const name = templateName(id, lang), formula = ONE_LINE[id];
      if (!formula) throw new Error('No one-line formula for ' + id);
      return '          <li><a class="dir-card" href="?t=' + id + '" data-template="' + id + '" aria-label="'
        + escapeAttr(copy.directory.open.replace('{name}', name)) + '">'
        + '<img src="/thumbs/' + id + '.webp" alt="' + escapeAttr(name + ' – ' + templateDescription(id, lang)) + '" width="240" height="320" loading="lazy" decoding="async">'
        + '<span class="dir-name">' + escapeText(name) + '</span><span class="dir-formula">' + escapeText(formula) + '</span></a></li>\n';
    }).join('');
    return '      <h3 class="dir-group">' + escapeText(copy.directory.groups[group.key]) + '</h3>\n'
      + '      <ul class="dir-grid">\n' + cards + '      </ul>\n';
  }).join('');
  const keys = [
    [['Space', 'K'], s.keyPlay], [['R'], s.keyRestart], [['F'], s.keyTheater], [['←', '→'], s.keyTemplates],
    [['⌘Z', 'Ctrl+Z'], s.keyUndo], [['⇧⌘Z', 'Ctrl+Y'], s.keyRedo], [['?'], s.keyHelp],
  ].map(([caps, label]) => '        <div><dt>' + caps.map(cap => '<kbd>' + escapeText(cap) + '</kbd>').join(' ') + '</dt><dd>'
    + escapeText(label) + '</dd></div>\n').join('');
  const faq = copy.faq.items.map(([q, a]) => '      <details class="faq-item"><summary>' + escapeText(q) + '</summary><p>'
    + escapeText(a) + '</p></details>\n').join('');
  return '  <div class="home" id="about">\n'
    + section('intro', copy.intro.h2, p(copy.intro.body) + '      <ul class="badges">' + copy.intro.badges.map(b => '<li>' + escapeText(b) + '</li>').join('') + '</ul>\n')
    + section('how', copy.steps.h2, '      <ol class="steps">\n' + steps + '      </ol>\n')
    + section('formulas', copy.directory.h2, p(copy.directory.intro) + directory)
    + section('sliders', copy.sliders.h2, p(copy.sliders.body))
    + section('export', copy.export.h2, p(copy.export.body))
    + section('explain', copy.explain.h2, p(copy.explain.body))
    + section('space', copy.space.h2, p(copy.space.body))
    + section('ai', copy.ai.h2, p(copy.ai.body) + p(copy.ai.fusion))
    + section('remix', copy.remix.h2, p(copy.remix.body))
    + section('free', copy.free.h2, p(copy.free.body))
    + section('keys', copy.keys.h2, '      <dl class="keys">\n' + keys + '      </dl>\n')
    + section('faq', copy.faq.h2, faq)
    + '    <p class="home-cta"><a class="btn primary" href="#studio" id="homeCta">' + escapeText(copy.cta) + '</a></p>\n'
    + '  </div>';
}

function footer(lang, page = 'home') {
  const copy = HOME[lang].footer, other = lang === 'en' ? 'zh' : 'en';
  return '  <footer class="site-footer">\n'
    + '    <p>© 2026 MathAnima · <span lang="zh-CN">公式生命</span></p>\n'
    + '    <nav aria-label="' + escapeAttr(STRINGS[lang].footerNav) + '"><a href="' + PRIVACY[lang] + '">' + escapeText(copy.privacy) + '</a>'
    + '<a href="' + escapeAttr(SITE.repo) + '">' + escapeText(copy.source) + '</a>'
    + '<a href="' + (page === 'privacy' ? PRIVACY : PATHS)[other] + '" hreflang="' + (other === 'zh' ? 'zh-Hans' : 'en')
    + '" lang="' + copy.otherLang + '" data-lang-link="' + other + '">' + escapeText(copy.other) + '</a></nav>\n'
    + '  </footer>';
}
/** The privacy notice, one static page per language. */
function privacyPage(lang) {
  const copy = HOME[lang].privacy, other = lang === 'en' ? 'zh' : 'en';
  const sections = copy.sections.map(([h2, paragraphs]) => '    <section class="home-section">\n      <h2>' + escapeText(h2) + '</h2>\n'
    + paragraphs.map(text => '      <p>' + escapeText(text) + '</p>\n').join('') + '    </section>\n').join('');
  return '<!doctype html>\n<html lang="' + HOME[lang].htmlLang + '">\n<head>\n'
    + '  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
    + '  <meta name="theme-color" content="#0e0f15">\n  <meta name="color-scheme" content="dark">\n'
    + '  <title>' + escapeText(copy.title) + '</title>\n  <meta name="description" content="' + escapeAttr(copy.description) + '">\n'
    + '  <link rel="canonical" href="' + SITE.origin + PRIVACY[lang] + '">\n'
    + '  <link rel="alternate" hreflang="en" href="' + SITE.origin + PRIVACY.en + '">\n'
    + '  <link rel="alternate" hreflang="zh-Hans" href="' + SITE.origin + PRIVACY.zh + '">\n'
    + '  <link rel="alternate" hreflang="x-default" href="' + SITE.origin + PRIVACY.en + '">\n'
    + '  <script src="/lang.js"></script>\n  <link rel="icon" href="/orbit.svg" type="image/svg+xml">\n'
    + '  <link rel="stylesheet" href="/fonts/fonts.css">\n  <link rel="stylesheet" href="/studio.css">\n</head>\n<body class="legal-page">\n'
    + '  <main class="home legal">\n    <p><a class="legal-back" href="' + PATHS[lang] + '">← ' + escapeText(copy.back) + '</a></p>\n'
    + '    <h1>' + escapeText(copy.h1) + '</h1>\n    <p class="meta">' + escapeText(copy.updated) + '</p>\n'
    + sections + '  </main>\n' + footer(lang, 'privacy') + '\n</body>\n</html>\n';
}

function jsonLd(lang) {
  const copy = HOME[lang];
  return JSON.stringify({
    '@context': 'https://schema.org', '@type': 'WebApplication',
    name: 'MathAnima', alternateName: '公式生命', url: url(lang), inLanguage: copy.htmlLang,
    description: copy.description, applicationCategory: 'DesignApplication', operatingSystem: 'Any',
    browserRequirements: 'Requires JavaScript. Video export works best in Chrome or Edge.',
    image: SITE.origin + SITE.ogImage[lang],
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  }).replaceAll('<', '\\u003c');
}

export async function buildPages() {
  const template = await readFile(root + 'site/index.html', 'utf8');
  const files = {};
  for (const lang of ['en', 'zh']) {
    const copy = HOME[lang];
    const values = {
      htmlLang: copy.htmlLang, title: copy.title, description: copy.description, canonical: url(lang),
      urlEn: url('en'), urlZh: url('zh'), ogTitle: copy.ogTitle, ogImage: SITE.origin + SITE.ogImage[lang], ogAlt: copy.ogAlt,
      ogLocale: lang === 'en' ? 'en_US' : 'zh_CN', h1: copy.h1, base: PATHS[lang], noscript: copy.noscript,
      scrollCue: copy.scrollCue, langHint: copy.langHint, langHintGo: copy.langHintGo, langHintClose: copy.langHintClose,
      otherLang: lang === 'en' ? 'zh-CN' : 'en',
    };
    const raw = {
      jsonld: jsonLd(lang), home: homeSections(lang), footer: footer(lang), signInPrivacy: copy.signInPrivacy,
      brandText: lang === 'en'
        ? '<span class="brand-main">MathAnima</span><span class="brand-sub" lang="zh-CN">公式生命</span>'
        : '<span class="brand-main">公式生命</span><span class="brand-sub" lang="en">MathAnima</span>',
    };
    let html = template.replace(/\{\{(\w+)\}\}/g, (match, key) => {
      if (key in raw) return raw[key];
      if (!(key in values)) throw new Error('Unknown placeholder ' + key);
      return escapeAttr(values[key]);
    });
    html = fillStrings(html, lang);
    files[lang === 'en' ? 'public/index.html' : 'public/zh/index.html'] = html;
    files['public' + PRIVACY[lang] + 'index.html'] = privacyPage(lang);
  }
  files['public/sitemap.xml'] = '<?xml version="1.0" encoding="UTF-8"?>\n'
    + '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n'
    + ['en', 'zh'].map(lang => '  <url>\n    <loc>' + url(lang) + '</loc>\n'
      + '    <xhtml:link rel="alternate" hreflang="en" href="' + url('en') + '"/>\n'
      + '    <xhtml:link rel="alternate" hreflang="zh-Hans" href="' + url('zh') + '"/>\n'
      + '    <xhtml:link rel="alternate" hreflang="x-default" href="' + url('en') + '"/>\n  </url>\n').join('')
    + '</urlset>\n';
  files['public/robots.txt'] = 'User-agent: *\nDisallow: /api/\n\nSitemap: ' + SITE.origin + '/sitemap.xml\n';
  return files;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const files = await buildPages();
  for (const [path, text] of Object.entries(files)) {
    await mkdir(dirname(root + path), { recursive: true });
    await writeFile(root + path, text);
    console.log('wrote', path, (text.length / 1024).toFixed(1) + ' KB');
  }
}
