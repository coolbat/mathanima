import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultProject, normalizeProject, validateProject } from '../public/lib/project.js';
import { TEMPLATE_BY_ID, defaultParams } from '../public/lib/templates.js';
import { morphWeight, symmetrySpin, fusionFormula, fusionText, signatureLine, isFused, copies } from '../public/lib/fusion.js';
import { layoutTeX } from '../public/lib/mathtext.js';
import { createNeonRenderer } from '../public/lib/renderer-neon.js';

const blend = (id, mode = 'morph', amount = 1) => ({ templateId: id, params: defaultParams(TEMPLATE_BY_ID.get(id)), mode, amount });

test('a project carries an optional second formula and symmetric copies', () => {
  const plain = defaultProject('lorenz');
  assert.equal(plain.blend, null);
  assert.equal(plain.symmetry, 0);
  assert.equal(isFused(plain), false);
  const fused = { ...plain, blend: blend('heart'), symmetry: 6, mirror: true };
  assert.deepEqual(validateProject(fused), fused);
  assert.equal(copies(fused), 12);
  // Older works have no fusion fields and stay valid.
  const { blend: _, symmetry, mirror, ...legacy } = plain;
  assert.deepEqual(validateProject(legacy), plain);
  // Public writes reject anything outside the catalog or the ranges.
  for (const bad of [
    { blend: { ...blend('heart'), templateId: 'eval' } }, { blend: { ...blend('heart'), mode: 'melt' } },
    { blend: { ...blend('heart'), amount: 2 } }, { blend: { ...blend('heart'), params: { a: 99, b: 60, c: .5 } } },
    { blend: { ...blend('heart'), code: 'x' } }, { symmetry: 2 }, { symmetry: 13 }, { symmetry: 4.5 }, { mirror: 'yes' },
  ]) assert.equal(validateProject({ ...plain, ...bad }), null, JSON.stringify(bad));
  // Drafts are repaired instead: sliders snap, unknown values fall back.
  const repaired = normalizeProject({ ...plain, blend: { templateId: 'heart', params: { a: 5 }, mode: 'x', amount: .33 }, symmetry: 99, mirror: true });
  assert.deepEqual(repaired.blend, { templateId: 'heart', params: { a: .3, b: 60, c: .6 }, mode: 'morph', amount: .35 });
  assert.equal(repaired.symmetry, 0);
  assert.equal(repaired.mirror, false);
  // A story follows one formula, so fusing turns it off.
  assert.equal(normalizeProject({ ...defaultProject('seedhead'), story: true, symmetry: 5 }).story, false);
});

test('morphs and symmetric copies come back to the start at the loop point', () => {
  for (const duration of [8, 12]) {
    assert.equal(morphWeight(1, 0, duration), 0);
    assert.ok(Math.abs(morphWeight(1, duration, duration)) < 1e-12);
    assert.equal(morphWeight(.6, duration / 2, duration), .6);
    for (const n of [3, 6, 12]) assert.ok(Math.abs(symmetrySpin(n, duration, duration) - 2 * Math.PI / n) < 1e-12);
  }
});

test('fused formulas name both parts, typeset, and change with either part’s sliders', () => {
  const ctx = { font: '30px serif', measureText(text) { return { width: String(text).length * .5 * parseFloat(/(\d+(?:\.\d+)?)px/.exec(this.font)[1]) }; } };
  const project = { ...defaultProject('lorenz'), blend: blend('heart'), symmetry: 6, mirror: true };
  for (const lang of ['zh', 'en']) {
    const lines = fusionFormula({ ...project, captionLang: lang });
    assert.equal(lines.length, 4);
    assert.match(lines[0], /^P = \(1 - s\)/);
    assert.match(lines[1], /^\\text\{A\}/);
    assert.match(lines[2], /^\\text\{B\}/);
    for (const line of [...lines, ...fusionFormula(project, { lang, full: true })]) assert.ok(layoutTeX(ctx, line, { size: 20 }).w > 0);
    if (lang === 'en') for (const line of [...lines, ...fusionText(project, 'en')]) assert.doesNotMatch(line, /[\u3400-\u9fff]/u, line);
  }
  const moved = { ...project, blend: { ...project.blend, params: { ...project.blend.params, a: .3 } } };
  assert.notEqual(fusionFormula(moved)[2], fusionFormula(project)[2]);
  assert.match(signatureLine(TEMPLATE_BY_ID.get('dragon'), defaultParams(TEMPLATE_BY_ID.get('dragon')), 'zh'), /\\sin/);
});

// A stand-in 2D context: enough for the neon renderer to run in Node.
function fakeCanvas(width = 720, height = 1280) {
  const noop = () => {};
  const ctx = new Proxy({ measureText: text => ({ width: String(text).length * 14 }), createLinearGradient: () => ({ addColorStop: noop }),
    getImageData: () => ({ data: new Uint8ClampedArray(4) }), canvas: null }, {
    get: (target, key) => (key in target ? target[key] : noop), set: (target, key, value) => { target[key] = value; return true; },
  });
  const canvas = { width, height, getContext: () => ctx, ownerDocument: { createElement: () => fakeCanvas(width, height) } };
  ctx.canvas = canvas;
  return canvas;
}

test('the renderer draws fused pictures inside the frame, in 2D and 3D', () => {
  globalThis.Path2D ??= class { moveTo() {} arc() {} rect() {} lineTo() {} };
  for (const viewMode of ['2d', '3d']) {
    for (const patch of [{ blend: blend('heart') }, { blend: blend('jellyfish', 'overlay') }, { symmetry: 6, mirror: true }, { blend: blend('galaxy'), symmetry: 3 }]) {
      const project = normalizeProject({ ...defaultProject('dragon'), ...patch, viewMode });
      const renderer = createNeonRenderer(fakeCanvas());
      assert.doesNotThrow(() => renderer.draw(project, 2, { loop: { time: 2, duration: 8 } }), JSON.stringify(patch));
    }
  }
});
