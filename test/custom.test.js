import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateCustom, customTemplate } from '../public/lib/custom.js';
import { SYSTEMS, SYSTEM_IDS, trajectory } from '../public/lib/attractors.js';
import { defaultProject, normalizeProject, validateProject } from '../public/lib/project.js';
import { canvasFormula } from '../public/lib/formula-tex.js';
import { templateOf, blendTemplateOf } from '../public/lib/resolve.js';
import { layoutTeX } from '../public/lib/mathtext.js';

export const RIBBON = {
  kind: 'particles', name: '金色丝带', n: 12000,
  params: { a: { label: '扭转', min: 1, max: 6, step: .5, value: 3 }, b: { label: '波长', min: 6, max: 30, step: 1, value: 19 } },
  lines: ['x = i mod 120', 'y = i/120', 'k = (a + 2sin(y/9 - tau))*cos(x/b)', 'd = sqrt(k^2 + (y/9 - 6)^2)', 'X = 3k*cos(d/3 - tau) + 200', 'Y = 50d + 120'],
};

test('a custom particle formula becomes a template the renderer can draw', () => {
  const spec = validateCustom(RIBBON), template = customTemplate(spec);
  assert.equal(template.n, 12000);
  assert.match(template.id, /^custom-/);
  assert.equal(customTemplate(validateCustom(RIBBON)), template, 'cached by content');
  assert.notEqual(customTemplate({ ...spec, name: '另一条' }).id, template.id);
  const params = { a: 3, b: 19 };
  let drawn = 0, inside = 0;
  for (let i = 0; i < template.n; i += 13) {
    const [x, y] = template.indexedPoint(i, 1.2, params);
    if (!Number.isFinite(x)) continue;
    drawn++;
    if (x > -40 && x < 440 && y > -40 && y < 751) inside++;
  }
  assert.ok(drawn > 800 && inside / drawn > .97, drawn + ' drawn');
  // τ = 2πt/4: whole loops come back exactly.
  assert.deepEqual(template.indexedPoint(500, 0, params), template.indexedPoint(500, 8, params));
  const ctx = { font: '30px serif', measureText(text) { return { width: String(text).length * .5 * parseFloat(/(\d+(?:\.\d+)?)px/.exec(this.font)[1]) }; } };
  for (const line of canvasFormula(template, params, 'zh')) assert.ok(layoutTeX(ctx, line, { size: 20 }).w > 0);
  assert.notDeepEqual(canvasFormula(template, { a: 4, b: 19 }), canvasFormula(template, params));
});

test('custom formulas are checked field by field before anything runs', () => {
  const bad = [
    { ...RIBBON, kind: 'script' }, { ...RIBBON, name: '' }, { ...RIBBON, n: 50 }, { ...RIBBON, n: 1e6 },
    { ...RIBBON, params: {} }, { ...RIBBON, params: { d: RIBBON.params.a } },
    { ...RIBBON, params: { a: { ...RIBBON.params.a, min: 5, max: 1 } } },
    { ...RIBBON, params: { a: RIBBON.params.a } }, // uses b without defining it
    { ...RIBBON, lines: ['X = fetch(1)', 'Y = 0'] }, { ...RIBBON, extra: true },
    { kind: 'attractor', name: 'x', system: 'nope' }, { kind: 'attractor', name: 'x', system: 'thomas', d: 'x' },
  ];
  for (const spec of bad) assert.throws(() => validateCustom(spec), undefined, JSON.stringify(spec).slice(0, 80));
});

test('each attractor stays bounded at every corner of its sliders', () => {
  for (const id of SYSTEM_IDS) {
    const system = SYSTEMS[id];
    const corners = Object.entries(system.params).reduce((sets, [key, spec]) =>
      sets.flatMap(p => ['min', 'max', 'value'].map(edge => ({ ...p, [key]: spec[edge] }))), [{}]);
    const template = customTemplate(validateCustom({ kind: 'attractor', name: id, system: id }));
    for (const p of corners) {
      if (system.kind === 'flow') {
        const path = trajectory(id, p);
        const finite = path.filter(Number.isFinite).length / path.length;
        assert.ok(finite > .99, id + ' blows up at ' + JSON.stringify(p));
      }
      let drawn = 0;
      for (let i = 0; i < template.n; i += 97) if (Number.isFinite(template.indexedPoint(i, 1, p)[0])) drawn++;
      assert.ok(drawn > 100, id + ' draws nothing at ' + JSON.stringify(p));
    }
  }
});

test('projects carry custom formulas as A or as the blended B, and public writes check them', () => {
  const spec = validateCustom(RIBBON);
  const project = { ...defaultProject('dragon'), custom: spec, params: { a: 3, b: 19 } };
  assert.deepEqual(validateProject(project), project);
  assert.equal(templateOf(project).name, '金色丝带');
  assert.equal(validateProject({ ...project, params: { a: 3, b: 99 } }), null);
  assert.equal(validateProject({ ...project, custom: { ...spec, lines: ['X = window', 'Y = 0'] } }), null);
  // A broken draft falls back to its template instead of failing to open.
  const repaired = normalizeProject({ ...project, custom: { ...spec, lines: ['X = (', 'Y = 0'] } });
  assert.equal(repaired.custom, null);
  assert.deepEqual(Object.keys(repaired.params), ['a', 'b']);
  const blended = { ...defaultProject('lorenz'), blend: { templateId: 'dragon', custom: { kind: 'attractor', name: '托马斯', system: 'thomas' },
    params: { a: .18 }, mode: 'morph', amount: 1 } };
  assert.deepEqual(validateProject(blended), blended);
  assert.equal(blendTemplateOf(blended).name, '托马斯');
  assert.equal(normalizeProject({ ...blended, story: true }).story, false);
});
