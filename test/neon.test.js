import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TEMPLATES, TEMPLATE_BY_ID, defaultParams } from '../public/lib/templates.js';
import { defaultProject, normalizeProject, validateProject } from '../public/lib/project.js';
import { parseTeX, layoutTeX } from '../public/lib/mathtext.js';
import { TEX } from '../public/lib/formula-tex.js';
import { rosslerTrajectory, breatherPoint } from '../public/lib/patterns-neon.js';
import { sampleSpatialPoint } from '../public/lib/spatial.js';

const ids = ['rossler', 'breather', 'feather', 'creature-kelp', 'mesh-jelly'];
const corners = template => Object.entries(template.params).reduce((sets, [key, spec]) =>
  sets.flatMap(params => [spec.min, spec.max].map(value => ({ ...params, [key]: value }))), [{}]);
const flat = nodes => nodes.flatMap(node => [node, ...flat(node.body ?? []), ...flat(node.num ?? []), ...flat(node.den ?? []),
  ...(node.base ? flat([node.base]) : []), ...flat(node.sup ?? []), ...flat(node.sub ?? [])]);
// Measures every glyph as half its font size per character, enough for layout checks.
const mockContext = () => {
  let size = 10;
  return {
    set font(value) { size = Number(/(\d+(?:\.\d+)?)px/.exec(value)[1]); }, get font() { return size + 'px'; },
    measureText: text => ({ width: Array.from(text).length * size * .5 }),
  };
};

test('the TeX subset parses fractions, roots, scripts and stretchy delimiters', () => {
  const [frac, eq, minus, y] = parseTeX('\\frac{dx}{dt} = -y - z');
  assert.equal(frac.type, 'frac');
  assert.deepEqual(frac.num.map(n => n.text), ['d', 'x']);
  assert.equal(eq.cls, 'rel');
  assert.equal(minus.text, '−');
  assert.equal(y.text, 'y');
  const [root] = parseTeX('\\sqrt{k^2 + e^2}');
  assert.equal(root.type, 'sqrt');
  assert.equal(root.body[0].type, 'scripts');
  assert.equal(parseTeX('\\left(\\frac{x}{35}\\right)')[0].type, 'delim');
  assert.equal(parseTeX('\\left\\lfloor\\frac{i}{120}\\right\\rfloor')[0].open, '⌊');
  // Plain-text formulas write exponents as e^(iθ); the parentheses only group.
  const [power] = parseTeX('e^(iθ)');
  assert.deepEqual(power.sup.map(n => n.text), ['i', 'θ']);
  assert.ok(parseTeX('\\sin(x) + \\cosh(y)').some(n => n.cls === 'func' && n.text === 'cosh'));
});

test('every template formula typesets without unknown commands or invalid boxes', () => {
  const ctx = mockContext();
  for (const template of TEMPLATES) {
    const params = defaultParams(template);
    for (const lines of [TEX[template.id]?.(params), template.formula(params)].filter(Boolean)) {
      for (const line of lines) {
        const unknown = flat(parseTeX(line)).filter(node => node.unknown).map(node => node.text);
        assert.deepEqual(unknown, [], template.id + ': ' + line);
        const box = layoutTeX(ctx, line, { size: 24 });
        assert.ok(box.w > 0 && Number.isFinite(box.a + box.d) && box.a > 0, template.id + ' box');
      }
    }
  }
  const fraction = layoutTeX(ctx, '\\frac{dx}{dt}', { size: 24 }), plain = layoutTeX(ctx, 'dx', { size: 24 });
  assert.ok(fraction.a + fraction.d > 1.6 * (plain.a + plain.d), 'a fraction stacks numerator over denominator');
});

test('the neon style is the default and older works keep a valid style', () => {
  assert.equal(defaultProject().style, 'neon');
  const classic = { ...defaultProject('dragon'), style: 'classic' };
  assert.deepEqual(validateProject(classic), classic);
  assert.equal(validateProject({ ...classic, style: 'retro' }), null);
  assert.equal(normalizeProject({ ...classic, style: 'retro' }).style, 'neon');
  const { style, ...legacy } = classic;
  assert.equal(validateProject(legacy).style, 'neon');
});

test('neon patterns are appended, publishable and framed at every slider corner', () => {
  // The heart and the Christmas tree come after them; plate numbers never move.
  assert.deepEqual(TEMPLATES.slice(-7, -2).map(t => t.id), ids);
  for (const id of ids) {
    const template = TEMPLATE_BY_ID.get(id);
    for (const params of [defaultParams(template), ...corners(template)]) {
      const project = { ...defaultProject(id), params };
      assert.deepEqual(validateProject(project), project, id);
      for (const t of [0, 2.7, 6.2]) {
        let inside = 0, drawn = 0;
        for (let i = 0; i < template.n; i += 37) {
          const [x, y] = template.indexedPoint(i, t, params);
          if (x !== x && y !== y) continue; // a deliberate break in a line
          assert.ok(Number.isFinite(x) && Number.isFinite(y), id + ' invalid point');
          drawn++;
          if (x >= -40 && x <= 440 && y >= -40 && y <= 751) inside++;
        }
        assert.ok(inside / drawn > .97, `${id} leaves the drawing area at t=${t} ${JSON.stringify(params)}`);
      }
    }
  }
});

test('every neon pattern slider and the clock change the picture; 3D is drawable', () => {
  for (const id of ids) {
    const template = TEMPLATE_BY_ID.get(id), defaults = defaultParams(template);
    const moved = (a, b, t0, t1) => {
      let count = 0;
      for (let i = 0; i < template.n; i += 41) {
        const [x0, y0] = template.indexedPoint(i, t0, a), [x1, y1] = template.indexedPoint(i, t1, b);
        if ((x0 === x0) !== (x1 === x1) || Math.hypot(x1 - x0, y1 - y0) > .5) count++;
      }
      return count;
    };
    assert.ok(moved(defaults, defaults, .4, 2.9) > 40, id + ' does not animate');
    for (const [key, spec] of Object.entries(template.params)) {
      assert.ok(moved({ ...defaults, [key]: spec.min }, { ...defaults, [key]: spec.max }, 1.8, 1.8) > 20, id + ' slider ' + key);
    }
    const out = [0, 0, 0, 0];
    let finite = 0;
    for (let i = 0; i < template.n; i += 53) {
      sampleSpatialPoint(template, i, 2, defaults, out);
      if (Number.isFinite(out[0] + out[1] + out[2]) && out[3] >= 0 && out[3] < 1) finite++;
    }
    assert.ok(finite > template.n / 53 * .9, id + ' 3D samples');
  }
});

test('the Rössler trajectory stays on its attractor across the slider range', () => {
  for (const [a, b, c] of [[.2, .2, 5.7], [.1, .1, 4], [.3, .6, 8], [.3, .1, 4], [.1, .6, 8]]) {
    const path = rosslerTrajectory(a, b, c);
    let maxAbs = 0, minZ = Infinity, turns = 0;
    for (let n = 3; n < path.length - 3; n += 3) {
      maxAbs = Math.max(maxAbs, Math.abs(path[n]), Math.abs(path[n + 1]));
      minZ = Math.min(minZ, path[n + 2]);
      if (path[n + 1] < 0 && path[n + 4] >= 0) turns++;
    }
    assert.ok(maxAbs < 40 && minZ > -1, `bounded at a=${a} b=${b} c=${c}`);
    assert.ok(turns > 40, 'keeps circling the spiral');
  }
});

test('the breather surface matches its closed form at the origin', () => {
  // u = v = 0: cosh 0 = 1, sinh 0 = 0, so (x, y, z) = (0, −2/a, 0).
  for (const a of [.3, .4, .6]) {
    const [x, y, z] = breatherPoint(0, 0, a, [0, 0, 0]);
    assert.ok(Math.abs(x) < 1e-12 && Math.abs(y + 2 / a) < 1e-12 && Math.abs(z) < 1e-12, String(a));
  }
});
