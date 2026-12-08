// An "idea" is one candidate picture as data: a library formula with slider
// positions, two formulas fused, or a new formula. The AI, the local matcher
// and the dev stand-in for the AI all produce ideas, and this one function
// turns an idea into a project, so every source is checked the same way.
//   { kind: 'template' | 'fusion' | 'formula', title, why, palette,
//     template?, controls?, second?, secondControls?, blend?, amount?, symmetry?, mirror?,
//     formula?: { kind: 'particles', name, n, params, lines } | { kind: 'attractor', name, system },
//     motion?, speed? }
// Slider positions (`controls`, `amount`, `speed`) are 0 … 1 of each slider's range.
import { TEMPLATES, TEMPLATE_BY_ID, PALETTES } from './templates.js';
import { normalizeProject, validateProject, defaultCamera, MOTIONS, isDefaultTitle, MAX_TITLE, SPEED } from './project.js';
import { validateCustom } from './custom.js';
import { SYSTEMS as ATTRACTORS } from './attractors.js';
import { BLEND_MODES, SYMMETRY_RANGE } from './fusion.js';
import { parseProgram, createEvaluator } from './formula-lang.js';

export const IDEA_KINDS = Object.freeze(['template', 'fusion', 'formula']);
export const MAX_IDEA_TITLE = 24, MAX_WHY = 140;
const TEMPLATE_IDS = new Set(TEMPLATES.map(t => t.id)), PALETTE_IDS = new Set(PALETTES.map(p => p.id));

const clamp01 = value => (typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : .5);
/** Slider values from 0 … 1 positions; missing positions keep each slider's default. */
export function fromControls(specs, values = {}) {
  return Object.fromEntries(Object.entries(specs).map(([key, spec]) => {
    if (values?.[key] === undefined) return [key, spec.value];
    return [key, spec.min + (spec.max - spec.min) * clamp01(values[key])];
  }));
}
/** The other way round: each slider's position, rounded to hundredths. */
export function toControls(specs, params) {
  return Object.fromEntries(Object.entries(specs).map(([key, spec]) => [key,
    Math.round((params[key] - spec.min) / (spec.max - spec.min) * 100) / 100]));
}
export const cleanText = (value, limit) => (typeof value === 'string'
  ? Array.from(value.replace(/[\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069]/gu, '').trim()).slice(0, limit).join('') : '');

/**
 * Trial run of a new particle formula on 600 of its particles at four moments.
 * Returns null when it draws a usable picture, else what to fix (in words the model can act on).
 */
export function trialRun(spec) {
  const program = parseProgram(spec.lines), count = 600, stride = spec.n / count;
  const indices = Float64Array.from({ length: count }, (_, k) => Math.floor(k * stride));
  const run = createEvaluator(program, count, { n: spec.n, indices });
  const params = Object.fromEntries(Object.entries(spec.params).map(([key, p]) => [key, p.value]));
  const at = (values, k) => (typeof values === 'number' ? values : values[k]);
  const frames = [0, .033, 1.1, 2.3].map(t => {
    const { X, Y } = run(t, params);
    return Array.from({ length: count }, (_, k) => [at(X, k), at(Y, k)]);
  });
  for (const frame of frames) {
    const finite = frame.filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y)).length / count;
    if (finite < .9) return 'more than 10% of the points are not finite numbers (check divisions, sqrt and log)';
  }
  const sorted = axis => frames[2].map(p => p[axis]).filter(Number.isFinite).sort((a, b) => a - b);
  const xs = sorted(0), ys = sorted(1), q = (v, f) => v[Math.floor(f * (v.length - 1))];
  const w = q(xs, .98) - q(xs, .02), h = q(ys, .98) - q(ys, .02), size = Math.hypot(w, h);
  if (!(size > 0) || Math.min(w, h) / Math.max(w, h) < .06) return 'the picture collapses to a line or a point; spread the points in both X and Y';
  const moved = (a, b) => a.reduce((sum, [x, y], k) => sum + (Number.isFinite(x + y + b[k][0] + b[k][1]) ? Math.hypot(x - b[k][0], y - b[k][1]) : 0), 0) / count / size;
  if (moved(frames[0], frames[2]) < .002) return 'nothing moves; use tau or t in the formula';
  if (moved(frames[0], frames[1]) > .08) return 'the points jump around from frame to frame; make the motion slower and smoother';
  return null;
}

/**
 * One idea as a project built on `base` (the current picture: its title, view,
 * music and on-screen language carry over). Returns { kind, title, why, project };
 * throws an Error whose message says what to fix.
 */
export function toProject(idea, base) {
  if (!idea || typeof idea !== 'object' || !IDEA_KINDS.includes(idea.kind)) throw new Error('kind must be template, fusion or formula');
  const title = cleanText(idea.title, MAX_IDEA_TITLE), why = cleanText(idea.why, MAX_WHY);
  if (!title) throw new Error('title is missing');
  let templateId = TEMPLATE_IDS.has(idea.template) ? idea.template : null;
  let custom = null, params;
  if (idea.kind === 'formula') {
    if (!idea.formula || typeof idea.formula !== 'object') throw new Error('a formula candidate needs "formula"');
    const spec = { ...idea.formula, name: cleanText(idea.formula.name, 24) || title };
    if (spec.kind === 'attractor') { delete spec.n; delete spec.params; delete spec.lines; }
    else delete spec.system;
    custom = validateCustom(spec);
    if (custom.kind === 'particles') {
      const problem = trialRun(custom);
      if (problem) throw new Error(problem);
      params = Object.fromEntries(Object.entries(custom.params).map(([key, p]) => [key, p.value]));
    } else params = fromControls(ATTRACTORS[custom.system].params, idea.controls);
    templateId ??= 'dragon';
  } else {
    if (!templateId) throw new Error('"template" must be a library id');
    params = fromControls(TEMPLATE_BY_ID.get(templateId).params, idea.controls);
  }
  let blend = null;
  if (idea.kind === 'fusion' && !TEMPLATE_IDS.has(idea.second) && !(idea.symmetry >= SYMMETRY_RANGE.min)) {
    throw new Error('a fusion candidate needs "second" (a library id) or "symmetry"');
  }
  if (TEMPLATE_IDS.has(idea.second) && !(idea.second === templateId && !custom)) {
    blend = {
      templateId: idea.second, params: fromControls(TEMPLATE_BY_ID.get(idea.second).params, idea.secondControls),
      mode: BLEND_MODES.includes(idea.blend) ? idea.blend : 'morph', amount: idea.amount === undefined ? 1 : clamp01(idea.amount),
    };
  }
  const symmetry = Number.isInteger(idea.symmetry) && idea.symmetry >= SYMMETRY_RANGE.min && idea.symmetry <= SYMMETRY_RANGE.max ? idea.symmetry : 0;
  // A title the person typed stays; the default title gives way to the idea's.
  const keepTitle = base.title && !isDefaultTitle(base.title);
  const sameShape = !custom && !base.custom && base.templateId === templateId;
  const project = normalizeProject({
    ...base, templateId, custom, params, blend, symmetry, mirror: symmetry > 0 && idea.mirror === true,
    paletteId: PALETTE_IDS.has(idea.palette) ? idea.palette : base.paletteId,
    motion: MOTIONS.includes(idea.motion) ? idea.motion : base.motion,
    speed: idea.speed === undefined ? base.speed : SPEED.min + (SPEED.max - SPEED.min) * clamp01(idea.speed),
    title: keepTitle ? base.title : Array.from(title).slice(0, MAX_TITLE).join(''),
    story: false, camera: sameShape ? base.camera : defaultCamera(templateId),
  });
  if (!validateProject(project)) throw new Error('the candidate does not form a valid picture');
  const kind = custom ? 'formula' : blend || symmetry ? 'fusion' : 'template';
  return { kind, title, why, project };
}

/** What an AI needs to know about a picture to change it: the idea that would rebuild it. */
export function describeProject(project) {
  const template = TEMPLATE_BY_ID.get(project.templateId);
  const kind = project.custom ? 'formula' : project.blend || project.symmetry ? 'fusion' : 'template';
  const custom = project.custom, attractor = custom?.kind === 'attractor' ? ATTRACTORS[custom.system] : null;
  // A new formula is described with its sliders where they are now.
  const formula = custom?.kind === 'particles'
    ? { ...custom, params: Object.fromEntries(Object.entries(custom.params).map(([key, p]) => [key, { ...p, value: project.params[key] ?? p.value }])) }
    : custom;
  return {
    kind,
    ...(custom ? { formula } : { template: project.templateId, controls: toControls(template.params, project.params) }),
    ...(attractor ? { controls: toControls(attractor.params, project.params) } : {}),
    ...(project.blend ? {
      second: project.blend.templateId, blend: project.blend.mode, amount: project.blend.amount,
      secondControls: toControls(TEMPLATE_BY_ID.get(project.blend.templateId).params, project.blend.params),
    } : {}),
    ...(project.symmetry ? { symmetry: project.symmetry, mirror: project.mirror } : {}),
    palette: project.paletteId, motion: project.motion,
    speed: Math.round((project.speed - SPEED.min) / (SPEED.max - SPEED.min) * 100) / 100,
  };
}

/** Two ideas that draw the same formulas count as one. */
export function projectSignature(project) {
  const shape = project.custom ? JSON.stringify(project.custom) : project.templateId;
  return [shape, project.blend ? project.blend.templateId + ':' + project.blend.mode : '', project.symmetry, project.mirror].join('|');
}
