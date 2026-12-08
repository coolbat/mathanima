import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TEMPLATES, defaultParams } from '../public/lib/templates.js';
import { defaultProject, normalizeProject, validateProject } from '../public/lib/project.js';

const ids = ['mandala', 'binary-vortex', 'celestial-engine', 'phoenix', 'anemone', 'lotus-mandala'];
// The first six complex patterns; the later spectacle patterns have their own tests.
const patterns = TEMPLATES.filter(template => ids.includes(template.id));
const indices = template => Array.from({ length: 601 }, (_, index) =>
  Math.round(index * (template.n - 1) / 600));

function corners(template) {
  return Object.entries(template.params).reduce((sets, [key, spec]) =>
    sets.flatMap(params => [spec.min, spec.max].map(value => ({ ...params, [key]: value }))), [{}]);
}

function coverage(template, params, time) {
  let visible = 0;
  const bounds = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
  const samples = indices(template);
  for (const i of samples) {
    const [x, y] = template.indexedPoint(i, time, params);
    assert.ok(Number.isFinite(x) && Number.isFinite(y),
      `${template.id}: non-finite particle ${i} at t=${time}, ${JSON.stringify(params)}`);
    if (x >= 0 && x <= 400 && y >= 130 && y <= 650) visible++;
    bounds.minX = Math.min(bounds.minX, x);
    bounds.maxX = Math.max(bounds.maxX, x);
    bounds.minY = Math.min(bounds.minY, y);
    bounds.maxY = Math.max(bounds.maxY, y);
  }
  assert.ok(visible / samples.length >= .98,
    `${template.id}: artwork overlaps captions or leaves canvas at t=${time}, ${JSON.stringify(params)}; ${JSON.stringify(bounds)}`);
  return bounds;
}

test('six complex patterns are publishable projects with stable parameter round trips', () => {
  assert.deepEqual(patterns.map(template => template.id).sort(), [...ids].sort());
  for (const template of patterns) {
    assert.equal(template.indexed, true, template.id);
    assert.equal(template.reference, undefined, 'new patterns must not alter the four reference examples');
    assert.equal(Object.keys(template.params).length, 3, template.id);
    assert.ok(Number.isInteger(template.n) && template.n >= 12000 && template.n <= 24000, template.id);
    const project = defaultProject(template.id);
    for (const params of [defaultParams(template), ...corners(template)]) {
      const candidate = { ...project, params };
      assert.deepEqual(validateProject(candidate), candidate, template.id);
      assert.deepEqual(normalizeProject(JSON.parse(JSON.stringify(candidate))), candidate, template.id);
    }
  }
});

test('complex scenes stay visible at every slider corner throughout their animation', () => {
  assert.equal(patterns.length, 6);
  for (const template of patterns) {
    for (const params of [defaultParams(template), ...corners(template)]) {
      for (const time of [0, 2.7, 6.2]) coverage(template, params, time);
    }
    const bounds = coverage(template, defaultParams(template), 2.7);
    assert.ok(bounds.maxX - bounds.minX >= 100 && bounds.maxY - bounds.minY >= 100,
      template.id + ' collapses to a tiny or flat shape at defaults');
  }
});

test('animation and every complex-pattern slider change visible geometry', () => {
  for (const template of patterns) {
    const defaults = defaultParams(template);
    const samples = indices(template);
    const moved = (left, right, t0, t1) => samples.filter(i => {
      const [x0, y0] = template.indexedPoint(i, t0, left);
      const [x1, y1] = template.indexedPoint(i, t1, right);
      return Math.hypot(x1 - x0, y1 - y0) > .5;
    }).length;
    assert.ok(moved(defaults, defaults, .3, 2.7) > samples.length * .1,
      template.id + ' does not animate enough particles');
    for (const [key, spec] of Object.entries(template.params)) {
      assert.ok(moved({ ...defaults, [key]: spec.min }, { ...defaults, [key]: spec.max }, 1.8, 1.8) > samples.length * .05,
        template.id + ' slider ' + key + ' does not change visible geometry');
    }
  }
});
