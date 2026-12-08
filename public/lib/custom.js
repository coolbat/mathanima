// A formula written by a person or by the AI, turned into a template at run
// time so the renderer, 3D, fusion, export and publishing treat it like any
// built-in one. Two kinds:
//   { kind: 'particles', name, n, params: { a: { label, min, max, step, value } … }, lines: [ "k = …", …, "X = …", "Y = …" ] }
//   { kind: 'attractor', name, system: 'aizawa' }  — a known system; its sliders are its coefficients
import { parseProgram, createEvaluator, programTeX, programText, LIMITS, FormulaError } from './formula-lang.js';
import { SYSTEMS as ATTRACTORS, SYSTEM_IDS, attractorWorld, flowSweep } from './attractors.js';
import { worldPattern } from './patterns-spectacle.js';

export const CUSTOM_KINDS = Object.freeze(['particles', 'attractor']);
const PARAM_KEYS = ['a', 'b', 'c'];
const MAX_NAME = 24;
const invalidText = /[\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069]/u;
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const goodText = (value, limit) => typeof value === 'string' && value.trim().length > 0 && Array.from(value).length <= limit && !invalidText.test(value);
const finite = value => typeof value === 'number' && Number.isFinite(value);

/** Check a custom formula and return a clean copy; throws FormulaError with a message that says what to fix. */
export function validateCustom(spec) {
  if (!isRecord(spec) || !CUSTOM_KINDS.includes(spec.kind)) throw new FormulaError('kind must be "particles" or "attractor"');
  if (!goodText(spec.name, MAX_NAME)) throw new FormulaError('name must be 1–' + MAX_NAME + ' characters');
  const name = spec.name.trim();
  if (spec.kind === 'attractor') {
    if (!SYSTEM_IDS.includes(spec.system)) throw new FormulaError('system must be one of ' + SYSTEM_IDS.join(', '));
    if (Object.keys(spec).some(key => !['kind', 'name', 'system'].includes(key))) throw new FormulaError('unexpected field in an attractor');
    return { kind: 'attractor', name, system: spec.system };
  }
  if (!Number.isInteger(spec.n) || spec.n < LIMITS.minN || spec.n > LIMITS.maxN) throw new FormulaError('n must be a whole number from ' + LIMITS.minN + ' to ' + LIMITS.maxN);
  if (!isRecord(spec.params)) throw new FormulaError('params must name the sliders a, b and c');
  const keys = Object.keys(spec.params);
  if (keys.length === 0 || keys.length > 3 || keys.some(key => !PARAM_KEYS.includes(key))) throw new FormulaError('use one to three sliders named a, b, c');
  const params = {};
  for (const key of PARAM_KEYS.filter(k => keys.includes(k))) {
    const p = spec.params[key];
    if (!isRecord(p) || !goodText(p.label, LIMITS.labelLength) || ![p.min, p.max, p.step, p.value].every(finite)) {
      throw new FormulaError('slider ' + key + ' needs label, min, max, step and value');
    }
    if (!(p.max > p.min) || !(p.step > 0) || (p.max - p.min) / p.step > 1000 || p.value < p.min || p.value > p.max
      || Math.abs(p.min) > 1e5 || Math.abs(p.max) > 1e5) throw new FormulaError('slider ' + key + ' has an invalid range');
    params[key] = { label: p.label.trim(), min: p.min, max: p.max, step: p.step, value: p.value };
  }
  if (Object.keys(spec).some(key => !['kind', 'name', 'n', 'params', 'lines'].includes(key))) throw new FormulaError('unexpected field in a formula');
  const program = parseProgram(spec.lines);
  for (const used of new Set(program.lines.flatMap(line => line.text.match(/\b[abc]\b/g) ?? []))) {
    if (!params[used]) throw new FormulaError('the formula uses slider ' + used + ' but does not define it');
  }
  return { kind: 'particles', name, n: spec.n, params, lines: program.lines.map(line => line.text) };
}

const cache = new Map();
// FNV-1a of the formula: each formula gets its own id, so caches keyed by id never mix two formulas.
function hashId(text) {
  let h = 0x811c9dc5;
  for (let k = 0; k < text.length; k++) { h ^= text.charCodeAt(k); h = Math.imul(h, 0x01000193) >>> 0; }
  return 'custom-' + h.toString(36);
}
/** The template for a validated custom formula (cached by its content). */
export function customTemplate(spec) {
  const key = JSON.stringify(spec);
  let template = cache.get(key);
  if (template) return template;
  template = spec.kind === 'attractor' ? attractorTemplate(spec, hashId(key)) : particleTemplate(spec, hashId(key));
  if (cache.size > 24) cache.clear();
  cache.set(key, template);
  return template;
}

const quantile = (values, q) => values[Math.min(values.length - 1, Math.max(0, Math.floor(q * values.length)))];
function particleTemplate(spec, id) {
  const program = parseProgram(spec.lines), n = spec.n, run = createEvaluator(program, n);
  const hasZ = program.lines.some(line => line.name === 'Z'), hasC = program.lines.some(line => line.name === 'C');
  let frame = { t: NaN }, fitFor = null, fit = null;
  const keyOf = p => PARAM_KEYS.map(k => p[k]).join('/');
  function evaluate(t, p) {
    const key = keyOf(p);
    if (frame.t === t && frame.key === key) return frame;
    const result = run(t, p);
    frame = { t, key, X: result.X, Y: result.Y, Z: result.Z, C: result.C };
    return frame;
  }
  // Fit the formula's own coordinates into the 400 × 711 frame of the indexed templates, over a whole loop.
  function framing(p) {
    const key = keyOf(p);
    if (fitFor === key) return fit;
    const xs = [], ys = [], zs = [];
    for (const t of [0, 1.3, 2.6, 3.9, 5.2, 6.5]) {
      const { X, Y, Z } = evaluate(t, p);
      for (let i = 0; i < n; i += 7) {
        const x = typeof X === 'number' ? X : X[i], y = typeof Y === 'number' ? Y : Y[i], z = Z === undefined ? 0 : typeof Z === 'number' ? Z : Z[i];
        if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) { xs.push(x); ys.push(y); zs.push(z); }
      }
    }
    const sort = v => v.sort((a, b) => a - b);
    sort(xs); sort(ys); sort(zs);
    const x0 = quantile(xs, .004), x1 = quantile(xs, .996), y0 = quantile(ys, .004), y1 = quantile(ys, .996);
    const z0 = quantile(zs, .004), z1 = quantile(zs, .996);
    const scale = Math.min(360 / Math.max(1e-9, x1 - x0), 640 / Math.max(1e-9, y1 - y0));
    fit = xs.length ? { scale, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, cz: (z0 + z1) / 2,
      scale3: 180 / Math.max(1e-9, (x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2) } : { scale: 1, cx: 200, cy: 385, cz: 0, scale3: 1 };
    fitFor = key;
    return fit;
  }
  const at = (values, i) => (typeof values === 'number' ? values : values[i]);
  const colorOf = hasC ? i => Math.min(5, Math.max(0, Math.floor(at(frame.C, i) * 6) || 0)) : i => Math.min(5, Math.floor(i * 6 / n));
  return {
    id, name: spec.name, category: 'geometry', palette: 'spectrum', description: spec.name, custom: spec,
    indexed: true, complex: true, n, band: !hasC, dot: n > 14000 ? 1.4 : 1.65, params: spec.params, colorOf,
    indexedPoint(i, t, p) {
      const k = framing(p), { X, Y } = evaluate(t, p), x = at(X, i), y = at(Y, i);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return [NaN, NaN];
      return [200 + (x - k.cx) * k.scale, 385 + (y - k.cy) * k.scale];
    },
    ...(hasZ ? {
      spatial(i, t, p, out) {
        const k = framing(p), { X, Y, Z } = evaluate(t, p);
        out[0] = (at(X, i) - k.cx) * k.scale3; out[1] = (at(Y, i) - k.cy) * k.scale3; out[2] = (at(Z, i) - k.cz) * k.scale3;
        out[3] = colorOf(i) / 6 + .08;
        return out;
      },
    } : {}),
    formula: p => programText(program, p),
    tex: p => programTeX(program, p),
  };
}

function attractorTemplate(spec, id) {
  const system = ATTRACTORS[spec.system], N = 18_000;
  const template = worldPattern({
    id, name: spec.name, category: 'geometry', palette: system.kind === 'flow' ? 'ember' : 'spectrum', description: spec.name,
    // A flow's streams show part of its path at a time, so it is framed over a whole sweep.
    custom: spec, band: true, ...(system.kind === 'flow' ? { lines: true, fade: true, period: () => flowSweep(spec.system) } : { dot: 1.2 }), system: system.kind === 'flow',
    params: system.params, view: system.view ?? { yaw: 0, pitch: 0 }, n: N,
    world: (i, t, p, out) => attractorWorld(spec.system, i, N, t, p, out),
    formula: p => system.tex(p).map(line => line.replace(/\\frac\{(\w+)\}\{(\w+)\}/g, '$1/$2').replace(/\\(sin|cos)/g, '$1').replace(/[{}]/g, '').replace(/_n\+1/g, 'ₙ₊₁').replace(/_n/g, 'ₙ')),
    tex: p => system.tex(p),
  });
  return template;
}
