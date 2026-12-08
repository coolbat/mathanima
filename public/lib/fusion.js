// Two formulas in one picture, and symmetric copies of a picture.
//   morph    — every particle travels between its place in A and in B: the
//              clip starts and ends on A and is furthest towards B halfway
//   overlay  — A and B are drawn together, each with its own sliders
//   symmetry — n copies turned about the centre (optionally mirrored); the
//              copies turn one step per loop, so the clip still loops
import { TEMPLATE_BY_ID, defaultParams } from './templates.js';
import { canvasFormula, formulaText } from './formula-tex.js';
import { changedRanges } from './mathtext.js';
import { TEMPLATE_EN } from './i18n-templates.js';
import { templateOf, blendTemplateOf } from './resolve.js';

export const BLEND_MODES = Object.freeze(['morph', 'overlay']);
export const SYMMETRY_RANGE = Object.freeze({ min: 3, max: 12 });
const TAU = 2 * Math.PI;
const g = x => String(Math.round(x * 100) / 100);

/** Morph weight at loop time `time` of a `duration`-second loop: 0 at both ends, `amount` halfway. */
export const morphWeight = (amount, time, duration = 8) => amount * (1 - Math.cos(TAU * time / duration)) / 2;
/** Extra turn of the symmetric copies: one step of 2π/n per loop. */
export const symmetrySpin = (n, time, duration = 8) => TAU * time / duration / n;
export const isFused = project => !!project.blend || project.symmetry >= SYMMETRY_RANGE.min;
/** How many copies symmetry draws: n turns, doubled when mirrored. */
export const copies = project => (project.symmetry >= SYMMETRY_RANGE.min ? project.symmetry * (project.mirror ? 2 : 1) : 1);

const signatureCache = new Map();
/** The line of a template's formula that its sliders change: the one shown when two formulas share the screen. */
export function signatureLine(template, params, lang) {
  const key = template.id + '/' + lang;
  let index = signatureCache.get(key);
  if (index === undefined) {
    const base = defaultParams(template), lines = canvasFormula(template, base, lang);
    index = 0;
    search: for (let k = 0; k < lines.length; k++) {
      for (const [name, spec] of Object.entries(template.params)) {
        const moved = canvasFormula(template, { ...base, [name]: base[name] === spec.max ? spec.min : spec.max }, lang);
        if (changedRanges(lines[k], moved[k] ?? '').length) { index = k; break search; }
      }
    }
    signatureCache.set(key, index);
  }
  return canvasFormula(template, params, lang)[index] ?? '';
}

function symmetryLine(project, lang) {
  const n = project.symmetry;
  return '(X, Y) \\to R\\left(\\frac{2πk + τ}{' + n + '}\\right)(X, Y),\\quad k = 0, \\ldots, ' + (n - 1)
    + (project.mirror ? ',\\quad \\text{' + (lang === 'en' ? 'mirrored' : '镜像') + '}' : '');
}
const label = (name, line) => '\\text{' + name + '}:\\ ' + line;

/**
 * Formula lines for a fused project. The video shows one line per formula;
 * `full` (the studio's formula card) shows every line of both.
 */
export function fusionFormula(project, { lang = project.captionLang, full = false } = {}) {
  const a = templateOf(project), blend = project.blend, b = blendTemplateOf(project);
  const lines = [];
  const all = (template, params) => canvasFormula(template, params, lang);
  if (b) {
    if (blend.mode === 'morph') lines.push('P = (1 - s)\\,A + s\\,B,\\quad s = ' + g(blend.amount) + '\\cdot\\frac{1 - \\cos τ}{2}');
    if (full) {
      const [a0, ...aRest] = all(a, project.params), [b0, ...bRest] = all(b, blend.params);
      lines.push(label('A', a0), ...aRest, label('B', b0), ...bRest);
    } else {
      lines.push(label('A', signatureLine(a, project.params, lang)), label('B', signatureLine(b, blend.params, lang)));
    }
  } else {
    lines.push(...all(a, project.params).slice(0, full ? undefined : 3));
  }
  if (project.symmetry >= SYMMETRY_RANGE.min) lines.push(symmetryLine(project, lang));
  return lines;
}

/** Plain lines for "copy full formula". */
export function fusionText(project, lang) {
  const a = templateOf(project), blend = project.blend, b = blendTemplateOf(project);
  const lines = [];
  if (b) {
    if (blend.mode === 'morph') lines.push('P = (1 − s)·A + s·B,  s = ' + g(blend.amount) + '·(1 − cos τ)/2');
    const name = template => (lang === 'en' ? TEMPLATE_EN[template.id]?.[0] ?? template.name : template.name);
    lines.push('A: ' + name(a), ...formulaText(a, project.params, lang));
    lines.push('B: ' + name(b), ...formulaText(b, blend.params, lang));
  } else lines.push(...formulaText(a, project.params, lang));
  if (project.symmetry >= SYMMETRY_RANGE.min) {
    const n = project.symmetry;
    lines.push('(X, Y) → R((2πk + τ)/' + n + ')·(X, Y),  k = 0 … ' + (n - 1) + (project.mirror ? (lang === 'en' ? ', mirrored' : '，镜像') : ''));
  }
  return lines;
}
