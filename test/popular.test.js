import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TEMPLATES, TEMPLATE_BY_ID, defaultParams } from '../public/lib/templates.js';
import { defaultProject, validateProject } from '../public/lib/project.js';
import { heartCurve, heartScale, treeRadius } from '../public/lib/patterns-popular.js';
import { canvasFormula, formulaText } from '../public/lib/formula-tex.js';
import { matchInspiration } from '../public/lib/inspiration.js';
import { FEATURED } from '../public/lib/catalog.js';

const ids = ['heart', 'christmas-tree'];
const corners = template => Object.entries(template.params).reduce((sets, [key, spec]) =>
  sets.flatMap(params => ['min', 'max'].map(edge => ({ ...params, [key]: spec[edge] }))), [defaultParams(template)]);

test('the heart and the Christmas tree are appended last, featured, and publishable', () => {
  assert.deepEqual(TEMPLATES.slice(-2).map(t => t.id), ids);
  assert.deepEqual(FEATURED.slice(1, 3), ids);
  for (const id of ids) {
    const template = TEMPLATE_BY_ID.get(id);
    for (const params of corners(template)) {
      const project = { ...defaultProject(id), params };
      assert.deepEqual(validateProject(project), project, id);
      for (const t of [0, 1.3, 5.9]) {
        let inside = 0, drawn = 0;
        for (let i = 0; i < template.n; i += 31) {
          const [x, y] = template.indexedPoint(i, t, params);
          if (x !== x && y !== y) continue; // hidden on purpose: light gaps, unused snow
          assert.ok(Number.isFinite(x) && Number.isFinite(y), id + ' invalid point');
          drawn++;
          if (x >= -40 && x <= 440 && y >= -40 && y <= 751) inside++;
        }
        assert.ok(drawn > template.n / 31 * .6, `${id} draws only ${drawn} points at t=${t}`);
        assert.ok(inside / drawn > .97, `${id} leaves the frame at t=${t} ${JSON.stringify(params)}`);
      }
    }
  }
});

// The picture is the set of colored points: the tree's garland and star come
// back to the same picture after a third (or a fifth) of a turn, even though
// each point has moved on to where a neighbour was. The star, a flat shape
// turning about the trunk, looks the same after half a turn.
function picture(template, params, t) {
  const out = [0, 0, 0, 0], points = [];
  for (let i = 0; i < template.n; i++) {
    template.spatial(i, t, params, out);
    if (Number.isNaN(out[0])) continue;
    points.push(out.map(v => Math.round(v * 1e3)).join(','));
  }
  return points.sort();
}
test('both loop seamlessly in 8 and 12 second clips at every beat rate', () => {
  for (const id of ids) {
    const template = TEMPLATE_BY_ID.get(id);
    const rates = id === 'heart' ? [60, 75, 90, 105, 120] : [template.params.b.value];
    for (const b of rates) {
      const params = { ...defaultParams(template), b };
      const start = picture(template, params, 0);
      for (const duration of [8, 12]) {
        const end = picture(template, params, duration), counts = new Map();
        for (const key of start) counts.set(key, (counts.get(key) ?? 0) + 1);
        let differ = 0;
        for (const key of end) { const left = counts.get(key) ?? 0; if (left) counts.set(key, left - 1); else differ++; }
        // A few points may round across a boundary; a visible seam moves thousands.
        assert.ok(differ < start.length * .01, `${id} b=${b}: ${differ} of ${start.length} points differ after ${duration} s`);
      }
    }
  }
});

test('the heart is the classic curve and beats once per beat; the tree narrows to its top', () => {
  const [x0, y0] = heartCurve(0), [xb, yb] = heartCurve(Math.PI);
  assert.deepEqual([x0, y0], [0, 5]);
  assert.ok(Math.abs(xb) < 1e-12 && Math.abs(yb + 17) < 1e-12);
  const p = { a: .2, b: 60, c: .5 };
  assert.equal(heartScale(0, p), 1);
  assert.ok(Math.abs(heartScale(.5, p) - 1.2) < 1e-12);
  assert.ok(Math.abs(heartScale(1, p) - 1) < 1e-12);
  const tree = { a: 5, b: 5, c: .5 };
  assert.equal(treeRadius(0, tree), 0);
  assert.ok(treeRadius(.99, tree) > treeRadius(.5, tree) * .9);
});

test('the formulas read in both languages and searches find both pictures', () => {
  for (const id of ids) {
    const template = TEMPLATE_BY_ID.get(id), params = defaultParams(template);
    assert.ok(canvasFormula(template, params, 'zh').length >= 3);
    for (const line of [...canvasFormula(template, params, 'en'), ...formulaText(template, params, 'en')]) {
      assert.doesNotMatch(line, /[\u3400-\u9fff]/u, id + ': ' + line);
    }
  }
  assert.equal(matchInspiration('一颗跳动的爱心', defaultProject()).templateId, 'heart');
  assert.equal(matchInspiration('a glowing Christmas tree with snow', defaultProject()).templateId, 'christmas-tree');
});
