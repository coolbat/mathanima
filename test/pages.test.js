import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { buildPages } from '../scripts/build-pages.mjs';
import { TEMPLATES } from '../public/lib/templates.js';
import { GROUPS, ONE_LINE, SITE } from '../site/home.js';
import { pathInLang } from '../public/lib/i18n.js';

const files = await buildPages();
const pages = { en: files['public/index.html'], zh: files['public/zh/index.html'] };
const tag = (html, pattern) => (pattern.exec(html) ?? [])[1];

test('the generated pages and sitemap match what is committed', async () => {
  for (const [path, text] of Object.entries(files)) {
    assert.equal(await readFile(new URL('../' + path, import.meta.url), 'utf8'), text, path + ' is stale: run npm run build:pages');
  }
});

test('each language has its own URL, title, description, canonical and hreflang', () => {
  for (const [lang, html] of Object.entries(pages)) {
    const url = SITE.origin + (lang === 'en' ? '/' : '/zh/');
    assert.equal(tag(html, /<html lang="([^"]+)"/), lang === 'en' ? 'en' : 'zh-CN');
    assert.equal(tag(html, /<link rel="canonical" href="([^"]+)"/), url);
    assert.equal(tag(html, /hreflang="en" href="([^"]+)"/), SITE.origin + '/');
    assert.equal(tag(html, /hreflang="zh-Hans" href="([^"]+)"/), SITE.origin + '/zh/');
    assert.equal(tag(html, /hreflang="x-default" href="([^"]+)"/), SITE.origin + '/');
    const title = tag(html, /<title>([^<]+)<\/title>/), description = tag(html, /<meta name="description" content="([^"]+)"/);
    assert.match(title, lang === 'en' ? /^Math Art Generator/ : /^数学公式画图/);
    assert.ok(description.length >= 50 && description.length <= (lang === 'en' ? 165 : 90), lang + ' description length ' + description.length);
    assert.equal((html.match(/<h1\b/g) ?? []).length, 1, lang + ' has one H1');
    assert.match(tag(html, /<h1 class="tagline">([^<]+)<\/h1>/), lang === 'en' ? /Math Art Generator/ : /数学公式画图/);
    const ld = JSON.parse(tag(html, /<script type="application\/ld\+json">([^<]+)<\/script>/));
    assert.equal(ld['@type'], 'WebApplication');
    assert.equal(ld.offers.price, '0');
    assert.ok(!/\{\{\w+\}\}/.test(html), lang + ' has an unfilled placeholder');
  }
});

test('the English page shows no Chinese outside elements marked as Chinese', () => {
  const visible = pages.en
    .replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '')
    .replace(/<([a-z]+)[^>]*\blang="zh-CN"[^>]*>[\s\S]*?<\/\1>/g, '')
    .replace(/<[^>]+>/g, ' ');
  const chinese = visible.match(/[\u3400-\u9fff][^<\n]{0,20}/u);
  assert.equal(chinese, null, 'Chinese text on the English page: ' + chinese);
});

test('the directory lists every template once, linked, with a one-line formula', () => {
  const grouped = GROUPS.flatMap(group => group.ids);
  assert.equal(new Set(grouped).size, grouped.length);
  assert.deepEqual([...grouped].sort(), TEMPLATES.map(t => t.id).sort());
  for (const html of Object.values(pages)) {
    for (const template of TEMPLATES) {
      assert.ok(html.includes('href="?t=' + template.id + '" data-template="' + template.id + '"'), template.id + ' link');
      assert.ok(ONE_LINE[template.id], template.id + ' formula');
    }
    assert.equal((html.match(/<details class="faq-item">/g) ?? []).length >= 8, true);
  }
  assert.match(files['public/sitemap.xml'], /<loc>https:\/\/mathanima\.com\/zh\/<\/loc>/);
  assert.match(files['public/robots.txt'], /Disallow: \/api\//);
});

test('switching language keeps the rest of the URL', () => {
  assert.equal(pathInLang('zh', { pathname: '/', search: '?work=x', hash: '#community' }), '/zh/?work=x#community');
  assert.equal(pathInLang('en', { pathname: '/zh/', search: '', hash: '#community' }), '/#community');
  assert.equal(pathInLang('en', { pathname: '/zh', search: '', hash: '' }), '/');
  assert.equal(pathInLang('zh', { pathname: '/zh/', search: '?t=heart', hash: '' }), '/zh/?t=heart');
});
