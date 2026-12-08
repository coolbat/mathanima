import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TEMPLATES, TEMPLATE_BY_ID, PALETTES, CATEGORIES, defaultParams } from '../public/lib/templates.js';
import { defaultProject, defaultCamera, normalizeProject, validateProject, DEFAULT_CAMERA, MOTIONS } from '../public/lib/project.js';
import { canvasFormula, formulaText } from '../public/lib/formula-tex.js';
import { changedRanges, splitTopLevel, splitDefinitions, splitOperators, segmentsBefore, layoutTeX, parseTeX } from '../public/lib/mathtext.js';
import { layoutFormula } from '../public/lib/formula-layout.js';
import { loopFrame, CROSSFADE } from '../public/lib/loop.js';
import { cameraMove, createNeonRenderer } from '../public/lib/renderer-neon.js';
import { ORDERED_TEMPLATES, FEATURED } from '../public/lib/catalog.js';
import { createHistory } from '../public/lib/history.js';
import { STRINGS } from '../public/lib/i18n.js';
import { TEMPLATE_EN, CATEGORY_EN, PALETTE_EN, MUSIC_EN } from '../public/lib/i18n-templates.js';
import { MUSIC } from '../public/lib/music.js';

const CJK = /[\u2e80-\u9fff\uff00-\uffef]/u;
// Sliders that only change rendering (trail length, flow speed), not the formula.
const RENDER_ONLY = new Set(['lorenz.c', 'breather.c']);

// A canvas stand-in that records drawing calls; widths are about half an em per character.
function mockCanvas(width, height, log = { lineTo: 0, arc: 0, rect: 0 }) {
  const path = () => ({ moveTo() {}, lineTo() { log.lineTo++; }, arc() { log.arc++; }, rect() { log.rect++; }, closePath() {} });
  globalThis.Path2D ??= class { moveTo() {} lineTo() { log.lineTo++; } arc() { log.arc++; } rect() { log.rect++; } closePath() {} };
  const ctx = new Proxy({
    ...path(), measureText: text => ({ width: String(text).length * 12 }),
    createLinearGradient: () => ({ addColorStop() {} }),
  }, { get: (target, key) => key in target ? target[key] : () => {}, set: () => true });
  const canvas = { width, height, getContext: () => ctx, ownerDocument: { createElement: () => mockCanvas(1, 1, log).canvas } };
  return { canvas, log };
}

test('the Rössler attractor draws connected lines on community-card canvases', () => {
  for (const [width, height] of [[180, 320], [360, 640], [720, 1280]]) {
    const { canvas, log } = mockCanvas(width, height);
    const renderer = createNeonRenderer(canvas);
    renderer.draw({ ...defaultProject('rossler'), title: '', showFormula: false }, 1.7);
    assert.ok(log.lineTo > 5000, width + ' px canvas drew only ' + log.lineTo + ' line segments');
  }
});

test('the loop blends its last moments into the start, except in a story', () => {
  const duration = 8;
  assert.equal(loopFrame(0, duration).weight, 0);
  assert.equal(loopFrame(duration - CROSSFADE - .01, duration).weight, 0);
  const end = loopFrame(duration - 1e-4, duration);
  assert.ok(end.weight > .999, 'the last frame shows the start');
  assert.ok(Math.abs(end.tail) < 1e-3, 'the blended moment is just before t = 0');
  assert.equal(loopFrame(duration - .1, duration, { story: true }).weight, 0);
});

test('camera moves start and end at rest so the clip loops', () => {
  for (const motion of MOTIONS) {
    const start = cameraMove(motion, 0, 8), end = cameraMove(motion, 8, 8);
    for (const key of ['zoom', 'x', 'y']) assert.ok(Math.abs(start[key] - end[key]) < 1e-9, motion + ' ' + key);
  }
  assert.ok(cameraMove('push', 4, 8).zoom > 1.1, 'push reaches its closest point mid-loop');
  assert.deepEqual(cameraMove('none', 3, 8), { zoom: 1, x: 0, y: 0 });
});

test('every canvas formula typesets in both languages, English without Chinese', () => {
  const ctx = mockCanvas(1, 1).canvas.getContext();
  const flat = nodes => nodes.flatMap(node => [node, ...['body', 'num', 'den', 'sup', 'sub'].flatMap(key => flat(node[key] ?? [])), ...(node.base ? flat([node.base]) : [])]);
  for (const template of TEMPLATES) {
    for (const lang of ['zh', 'en']) {
      const lines = canvasFormula(template, defaultParams(template), lang);
      assert.ok(lines.length >= 1 && lines.length <= 5, template.id + ' has ' + lines.length + ' lines');
      for (const line of lines) {
        assert.deepEqual(flat(parseTeX(line)).filter(node => node.unknown).map(node => node.text), [], template.id + ': ' + line);
        if (lang === 'en') assert.ok(!CJK.test(line), template.id + ' shows Chinese in English: ' + line);
        assert.ok(layoutTeX(ctx, line, { size: 26, weight: '700' }).w > 0);
      }
      if (lang === 'en') for (const line of formulaText(template, defaultParams(template), 'en')) assert.ok(!CJK.test(line), template.id + ' copy: ' + line);
    }
  }
});

test('every slider changes a number in the canvas formula, so dragging it can light the number up', () => {
  for (const template of TEMPLATES) {
    const base = defaultParams(template);
    for (const [key, spec] of Object.entries(template.params)) {
      if (RENDER_ONLY.has(template.id + '.' + key)) continue;
      const before = canvasFormula(template, { ...base, [key]: spec.min }), after = canvasFormula(template, { ...base, [key]: spec.max });
      assert.ok(after.some((line, k) => changedRanges(before[k] ?? '', line).length > 0), template.id + '.' + key);
    }
  }
  const before = 'k = (4 + 3\\sin(t))', after = 'k = (4 + 5.5\\sin(t))';
  assert.deepEqual(changedRanges(before, after).map(([a, b]) => after.slice(a, b)), ['5.5']);
});

test('long lines wrap at definitions first, then before + or −, and colors follow definitions', () => {
  const line = 'x = i \\bmod 140,\\quad y = \\frac{i}{140},\\quad e = \\frac{y}{9} - 6';
  assert.deepEqual(splitTopLevel(line).map(part => line.slice(part.at, part.end)), ['x = i \\bmod 140,', 'y = \\frac{i}{140},', 'e = \\frac{y}{9} - 6']);
  assert.equal(segmentsBefore(line, line.indexOf('e =')), 2);
  const sum = 'q = 2\\sin(1.5k) + \\frac{0.3}{k} + k\\,(6 + 2\\sin(2e - 2d))';
  assert.deepEqual(splitOperators(sum).map(part => sum.slice(part.at, part.end)), ['q = 2\\sin(1.5k)', '+ \\frac{0.3}{k}', '+ k\\,(6 + 2\\sin(2e - 2d))']);
  // With a mock font half an em wide, a narrow column wraps instead of shrinking below the floor.
  const ctx = { font: '30px serif', measureText(text) { return { width: String(text).length * .5 * parseFloat(/(\d+(?:\.\d+)?)px/.exec(this.font)[1]) }; } };
  const block = layoutFormula(ctx, [line, sum], { maxWidth: 300 });
  assert.ok(block.size >= 26, 'size ' + block.size);
  assert.ok(block.rows.length > 2 && block.rows.every(row => row.indent + row.box.w <= 300 + 1e-6));
  assert.equal(layoutTeX(ctx, line, { size: 20 }).segments, 3);
  // A list ("n = 1, 2, …, 240") is one definition: one color, and the row breaks before it, not inside it.
  const list = 'θ_n = n\\cdot(137.5° + 0°),\\quad n = 1, 2, \\ldots, 240';
  assert.deepEqual(splitDefinitions(list).map(part => list.slice(part.at, part.end)), ['θ_n = n\\cdot(137.5° + 0°),', 'n = 1, 2, \\ldots, 240']);
  assert.equal(segmentsBefore(list, list.indexOf('240')), 1);
  assert.equal(layoutTeX(ctx, list, { size: 20 }).segments, 2);
  const narrow = layoutFormula(ctx, [list], { maxWidth: Math.round(layoutTeX(ctx, list, { size: 32 }).w * .75) });
  assert.deepEqual(narrow.rows.map(row => row.text), ['θ_n = n\\cdot(137.5° + 0°),', 'n = 1, 2, \\ldots, 240']);
  // \{…\} groups like parentheses; a text label starts its own definition.
  assert.equal(splitTopLevel('λ \\in \\{0.67, 1\\}').length, 1);
  assert.equal(splitDefinitions('\\text{even: left}\\ 8°, \\text{odd: right}\\ 16°').length, 2);
});

test('projects carry a camera move and start 3D on a world pattern’s own angle', () => {
  assert.equal(defaultProject().motion, 'push');
  const project = { ...defaultProject('rossler'), motion: 'drift' };
  assert.deepEqual(validateProject(project), project);
  assert.equal(validateProject({ ...project, motion: 'zoom' }), null);
  assert.equal(normalizeProject({ ...project, motion: 'zoom' }).motion, 'push');
  const { motion, ...legacy } = project;
  assert.equal(validateProject(legacy).motion, 'push');
  const view = TEMPLATE_BY_ID.get('rossler').camera3d;
  assert.deepEqual(defaultCamera('rossler'), { yaw: view.yaw, pitch: view.pitch, zoom: 1 });
  assert.deepEqual(defaultProject('rossler').camera, defaultCamera('rossler'));
  assert.deepEqual(defaultCamera('dragon'), DEFAULT_CAMERA);
  assert.deepEqual(normalizeProject({ ...project, camera: null }).camera, defaultCamera('rossler'));
});

test('the library shows every template once, strongest first', () => {
  assert.equal(ORDERED_TEMPLATES.length, TEMPLATES.length);
  assert.equal(new Set(ORDERED_TEMPLATES.map(t => t.id)).size, TEMPLATES.length);
  assert.deepEqual(ORDERED_TEMPLATES.slice(0, FEATURED.length).map(t => t.id), [...FEATURED]);
  assert.equal(ORDERED_TEMPLATES[0].id, defaultProject().templateId);
});

test('undo merges one slider drag into one step and redo replays it', () => {
  const history = createHistory({ mergeMs: 10_000 });
  history.record('a', 'slider'); history.record('b', 'slider'); history.record('c', 'title');
  assert.equal(history.undo('d'), 'c');
  assert.equal(history.undo('c'), 'a');
  assert.equal(history.canUndo, false);
  assert.equal(history.redo('a'), 'c');
  history.record('x', null);
  assert.equal(history.canRedo, false, 'a new edit clears redo');
});

test('both interface languages cover every string, template, palette, category and track', () => {
  assert.deepEqual(Object.keys(STRINGS.en).sort(), Object.keys(STRINGS.zh).sort());
  for (const template of TEMPLATES) {
    const entry = TEMPLATE_EN[template.id];
    assert.ok(entry?.[0] && entry[1], template.id);
    assert.deepEqual(Object.keys(entry[2]).sort(), Object.keys(template.params).sort(), template.id + ' slider names');
    assert.ok(![entry[0], entry[1], ...Object.values(entry[2])].some(text => CJK.test(text)), template.id);
  }
  for (const palette of PALETTES) assert.ok(PALETTE_EN[palette.id], palette.id);
  for (const category of CATEGORIES) assert.ok(CATEGORY_EN[category.id], category.id);
  for (const track of MUSIC) assert.ok(MUSIC_EN[track.id]?.[0], track.id);
});
