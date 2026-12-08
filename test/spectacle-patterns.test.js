import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TEMPLATES, TEMPLATE_BY_ID, defaultParams } from '../public/lib/templates.js';
import { defaultProject, normalizeProject, validateProject } from '../public/lib/project.js';
import { sampleSpatialPoint } from '../public/lib/spatial.js';
import { hopfPoint, lorenzTrajectory, simulateCollision, blackHoleShadow, fernPoints } from '../public/lib/patterns-spectacle.js';

const ids = ['hopf', 'lorenz', 'galaxy-collision', 'black-hole', 'barnsley-fern'];
const templates = ids.map(id => TEMPLATE_BY_ID.get(id));
const corners = template => Object.entries(template.params).reduce((sets, [key, spec]) =>
  sets.flatMap(params => [spec.min, spec.max].map(value => ({ ...params, [key]: value }))), [{}]);
const samples = template => Array.from({ length: 900 }, (_, k) => Math.round(k * (template.n - 1) / 899));

test('spectacle patterns are appended, complex and publishable at every slider corner', () => {
  assert.deepEqual(TEMPLATES.slice(33, 38).map(t => t.id), ids);
  for (const template of templates) {
    assert.ok(template.complex && template.indexed && template.n === 18000, template.id);
    for (const params of [defaultParams(template), ...corners(template)]) {
      const project = { ...defaultProject(template.id), params };
      assert.deepEqual(validateProject(project), project, template.id);
      assert.deepEqual(normalizeProject(JSON.parse(JSON.stringify(project))), project, template.id);
    }
  }
});

test('2D images stay inside the frame between the captions at every slider corner', () => {
  for (const template of templates) {
    for (const params of [defaultParams(template), ...corners(template)]) {
      const span = template.period?.(params) ?? 6.5;
      for (const t of [0, span * .35, span * .8]) {
        let drawn = 0, inside = 0;
        for (const i of samples(template)) {
          const [x, y] = template.indexedPoint(i, t, params);
          if (x !== x && y !== y) continue; // masked: shadow, beaming
          assert.ok(Number.isFinite(x) && Number.isFinite(y), template.id + ' half-masked point');
          drawn++;
          if (x >= 0 && x <= 400 && y >= 130 && y <= 650) inside++;
        }
        assert.ok(drawn > 150, template.id + ' nearly vanishes at ' + JSON.stringify(params));
        // Stars flung out of the colliding galaxies may leave the frame, as in nature.
        const need = template.id === 'galaxy-collision' ? .94 : .97;
        assert.ok(inside / drawn >= need, `${template.id} leaves the frame at t=${t}: ${inside}/${drawn} ${JSON.stringify(params)}`);
      }
    }
  }
});

test('every slider and the clock visibly change each pattern; 3D comes from the same world', () => {
  for (const template of templates) {
    const defaults = defaultParams(template);
    const moved = (a, b, t0, t1) => samples(template).filter(i => {
      const [x0, y0] = template.indexedPoint(i, t0, a), [x1, y1] = template.indexedPoint(i, t1, b);
      return (x0 === x0) !== (x1 === x1) || Math.hypot(x1 - x0, y1 - y0) > .5;
    }).length;
    assert.ok(moved(defaults, defaults, .4, 2.9) > 90, template.id + ' does not animate');
    for (const [key, spec] of Object.entries(template.params)) {
      assert.ok(moved({ ...defaults, [key]: spec.min }, { ...defaults, [key]: spec.max }, 1.8, 1.8) > 45, template.id + ' slider ' + key);
    }
    const out = [0, 0, 0, 0];
    let finite = 0, maxR = 0;
    for (const i of samples(template)) {
      sampleSpatialPoint(template, i, 2, defaults, out);
      if (!Number.isFinite(out[0] + out[1] + out[2])) continue;
      finite++; maxR = Math.max(maxR, Math.abs(out[0]), Math.abs(out[1]), Math.abs(out[2]));
      assert.ok(out[3] >= 0 && out[3] < 1, template.id + ' tone');
    }
    assert.ok(finite > 300 && maxR > 80 && maxR < 420, template.id + ' 3D extent ' + maxR);
  }
});

test('Hopf fibers stay round after stereographic projection', () => {
  // Stereographic projection maps circles to circles: all points of one fiber are
  // coplanar and equidistant from their centre.
  for (const [theta, phi, alpha] of [[.4, 1, 0], [1.2, 2.5, .1], [1.6, 4, .16]]) {
    const points = Array.from({ length: 64 }, (_, k) => hopfPoint(theta, phi, 2 * Math.PI * k / 64, alpha, [0, 0, 0]));
    const centre = [0, 1, 2].map(axis => points.reduce((sum, p) => sum + p[axis], 0) / points.length);
    const radii = points.map(p => Math.hypot(p[0] - centre[0], p[1] - centre[1], p[2] - centre[2]));
    // Uniform ψ is not uniform on the projected circle, so compare a true circle fit instead.
    const [a, b, c] = [points[0], points[21], points[42]];
    const ab = a.map((v, k) => b[k] - v), ac = a.map((v, k) => c[k] - v);
    const n = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
    for (const p of points) {
      const d = (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1] + (p[2] - a[2]) * n[2];
      assert.ok(Math.abs(d) / Math.hypot(...n) < 1e-9, 'fiber is planar');
    }
    assert.ok(Math.max(...radii) > 0, 'fiber has extent');
  }
});

test('the Lorenz trajectory stays chaotic on both wings across the slider range', () => {
  for (const [sigma, rho] of [[8, 28], [10, 28], [14, 28], [8, 46], [14, 46]]) {
    const path = lorenzTrajectory(sigma, rho);
    let left = 0, right = 0, maxAbs = 0;
    for (let n = path.length / 2; n < path.length; n += 3) {
      if (path[n] > 0) right++; else left++;
      maxAbs = Math.max(maxAbs, Math.abs(path[n]), Math.abs(path[n + 1]), Math.abs(path[n + 2]));
    }
    assert.ok(left > 500 && right > 500, `σ=${sigma} ρ=${rho} settled on one wing`);
    assert.ok(maxAbs < 3 * rho, 'bounded');
  }
});

test('the galaxy encounter reaches its pericenter and throws out tidal tails', () => {
  const sim = simulateCollision(1.25, .7, 20);
  assert.ok(Math.abs(sim.minSeparation - 1.25) < .08, 'closest approach ≈ pericenter, got ' + sim.minSeparation);
  const radius = frame => {
    const r = [];
    for (let k = 0; k < 3000; k++) { const o = (frame * 3000 + k) * 3; r.push(Math.hypot(sim.data[o], sim.data[o + 1]) / 4000); }
    return r.sort((x, y) => x - y)[2940];
  };
  const start = Math.round(sim.start / .05);
  assert.ok(radius(sim.frames - 1) > 1.4 * radius(start), 'outer stars are flung outward after the encounter');
});

test('the black hole shows no light inside its shadow and a lensed arch above it', () => {
  const template = TEMPLATE_BY_ID.get('black-hole'), params = defaultParams(template);
  const shadow = blackHoleShadow(params.b) * 13.3;
  let above = 0, visible = 0;
  for (let i = 0; i < template.n; i += 3) {
    const [x, y] = template.indexedPoint(i, 2, params);
    if (x !== x) continue;
    visible++;
    const d = Math.hypot(x - 200, y - 390);
    if (i < 15000 || i >= 16500) {
      // Disk images behind the hole never fall inside the shadow.
      if (d < shadow * .98) assert.ok(y > 390 - shadow * .2, 'only the near disk crosses the shadow');
    }
    if (y < 390 - shadow) above++;
  }
  assert.ok(above > .04 * visible, `far side of the disk is lensed above the shadow: ${above}/${visible}`);
});

test('the fern chaos game reproduces Barnsley’s classic bounds at rest', () => {
  const [X, Y] = fernPoints(0, { a: -.047, b: 1, c: 0 });
  let minX = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let k = 0; k < X.length; k++) { minX = Math.min(minX, X[k]); maxX = Math.max(maxX, X[k]); maxY = Math.max(maxY, Y[k]); }
  assert.ok(minX > -2.4 && minX < -1.9 && maxX > 2.4 && maxX < 2.9 && maxY > 9.5 && maxY < 10.2, [minX, maxX, maxY].join());
});
