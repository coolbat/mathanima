import { TEMPLATES, PALETTES } from './templates.js';
import { MUSIC } from './music.js';
import { BLEND_MODES, SYMMETRY_RANGE } from './fusion.js';
import { validateCustom } from './custom.js';
import { SYSTEMS as ATTRACTOR_SYSTEMS } from './attractors.js';
const ATTRACTOR_PARAMS = () => Object.fromEntries(Object.entries(ATTRACTOR_SYSTEMS).map(([id, system]) => [id, system.params]));

export const PROJECT_VERSION = 2;
export const MAX_TITLE = 24;
export const MAX_WORK_NAME = 40;
export const MAX_AUTHOR = 24;
export const MAX_PROMPT = 200;
export const SPEED = { min: 0.2, max: 2, step: 0.1 };
export const DURATIONS = [8, 12];
export const PARAM_KEYS = ['a', 'b', 'c'];
export const REFERENCE_TEMPLATE_IDS = new Set(['dragon', 'jellyfish', 'galaxy', 'heartflower']);
export const CAPTION_LANGS = ['zh', 'en'];
// The starting video title in each on-screen language.
export const DEFAULT_TITLES = Object.freeze({ zh: '数学生命', en: 'MathAnima' });
// The project's earlier English name; drafts saved with it still count as an untouched default title.
const OLD_DEFAULT_TITLES = ['Formula Vitae'];
/** True for a title nobody typed: one of the default titles, old or current. */
export const isDefaultTitle = title => Object.values(DEFAULT_TITLES).includes(title) || OLD_DEFAULT_TITLES.includes(title);
export const STYLES = ['neon', 'classic'];
// Camera moves for the neon style; each one returns to its start at the loop point.
export const MOTIONS = ['none', 'push', 'drift'];
export const DEFAULT_CAMERA = Object.freeze({ yaw: 0.45, pitch: -0.25, zoom: 1 });
export const CAMERA_LIMITS = Object.freeze({
  yaw: Object.freeze({ min: -Math.PI, max: Math.PI }),
  pitch: Object.freeze({ min: -1.3, max: 1.3 }),
  zoom: Object.freeze({ min: 0.65, max: 1.8 }),
});

const templateById = new Map(TEMPLATES.map(template => [template.id, template]));

/** The starting 3D view: a template's own angle when it has one, else the shared default. */
export function defaultCamera(templateId) {
  const view = templateById.get(templateId)?.camera3d;
  return view ? { yaw: view.yaw, pitch: view.pitch, zoom: DEFAULT_CAMERA.zoom } : { ...DEFAULT_CAMERA };
}
const paletteIds = new Set(PALETTES.map(palette => palette.id));
const musicIds = new Set(MUSIC.map(track => track.id));
const defaultMusic = MUSIC.find(track => track.id !== 'none')?.id ?? 'none';
const invalidText = /[\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069]/u;
const invalidTextGlobal = new RegExp(invalidText.source, 'gu');
const volumeRange = { min: 0, max: 100, step: 1 };

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isInRange = (value, { min, max }) => Number.isFinite(value) && value >= min && value <= max;

function snap(value, { min, max, step }, fallback) {
  if (!Number.isFinite(value)) return fallback;
  const clamped = Math.min(max, Math.max(min, value));
  return Math.min(max, Math.max(min, Number((min + Math.round((clamped - min) / step) * step).toFixed(8))));
}

function clamp(value, { min, max }, fallback) {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

export function validText(value, limit, { allowEmpty = false } = {}) {
  return typeof value === 'string'
    && !invalidText.test(value)
    && Array.from(value).length <= limit
    && (allowEmpty || value.trim().length > 0);
}

export function defaultProject(templateId = 'dragon') {
  const template = templateById.get(templateId) ?? templateById.get('dragon') ?? TEMPLATES[0];
  return {
    version: PROJECT_VERSION,
    templateId: template.id,
    paletteId: paletteIds.has('spectrum') ? 'spectrum' : PALETTES[0].id,
    params: Object.fromEntries(Object.entries(template.params).map(([key, parameter]) => [key, parameter.value])),
    speed: 1,
    title: DEFAULT_TITLES.zh,
    showFormula: true,
    trails: true,
    intro: true,
    musicId: defaultMusic,
    volume: 45,
    duration: 8,
    viewMode: '2d',
    camera: defaultCamera(template.id),
    autoRotate: false,
    safeArea: true,
    style: 'neon',
    story: false,
    captionLang: 'zh',
    motion: 'push',
    // A formula written by a person or the AI replaces the template (templateId stays as a fallback).
    custom: null,
    // Fusion: a second formula (null = none), and symmetric copies (0 = off).
    blend: null,
    symmetry: 0,
    mirror: false,
  };
}

const AMOUNT = { min: 0, max: 1, step: .05 };
/** A custom formula, checked; null when missing or invalid. */
function cleanCustom(input) {
  if (input === null || input === undefined) return null;
  try { return validateCustom(input); } catch { return null; }
}
const snapParams = (specs, params) => Object.fromEntries(Object.entries(specs).map(([key, spec]) => [key, snap(params?.[key], spec, spec.value)]));
/** A second formula: a template or custom formula, its sliders, how it combines with the first and how much. */
function normalizeBlend(input) {
  if (!isRecord(input)) return null;
  const template = templateById.get(input.templateId), custom = cleanCustom(input.custom);
  if (!template) return null;
  const params = isRecord(input.params) ? input.params : {};
  return {
    templateId: template.id,
    ...(custom ? { custom } : {}),
    params: snapParams(custom ? custom.params ?? attractorParams(custom) : template.params, params),
    mode: BLEND_MODES.includes(input.mode) ? input.mode : BLEND_MODES[0],
    amount: snap(input.amount, AMOUNT, 1),
  };
}
// An attractor's sliders are its system's coefficients.
let attractorSpecs;
function attractorParams(custom) {
  attractorSpecs ??= ATTRACTOR_PARAMS();
  return attractorSpecs[custom.system];
}
const validSymmetry = value => value === 0 || (Number.isInteger(value) && value >= SYMMETRY_RANGE.min && value <= SYMMETRY_RANGE.max);

// For drafts, URL imports and UI input: fill missing values and snap artwork
// parameters to sliders. Camera angles remain continuous for pointer gestures.
export function normalizeProject(input) {
  const data = isRecord(input) ? input : {};
  const fallback = defaultProject(data.templateId);
  const { params } = templateById.get(fallback.templateId);
  // Version 1 used different shapes and control semantics for these IDs. Keep
  // the old record intact; loading it starts the restored reference geometry
  // at its own defaults rather than interpreting unrelated values as sliders.
  const oldGeometry = data.version === 1 && REFERENCE_TEMPLATE_IDS.has(fallback.templateId);
  const inputParams = oldGeometry ? null : data.params;
  const camera = isRecord(data.camera) ? data.camera : {};
  const blend = normalizeBlend(data.blend), symmetry = validSymmetry(data.symmetry) ? data.symmetry : 0;
  const custom = cleanCustom(data.custom), customSpecs = custom && (custom.params ?? attractorParams(custom));
  return {
    ...fallback,
    paletteId: paletteIds.has(data.paletteId) ? data.paletteId : fallback.paletteId,
    params: customSpecs ? snapParams(customSpecs, data.params)
      : Object.fromEntries(Object.keys(params).map(key => [key, snap(inputParams?.[key], params[key], fallback.params[key])])),
    custom,
    speed: snap(data.speed, SPEED, fallback.speed),
    title: typeof data.title === 'string'
      ? Array.from(data.title.replace(invalidTextGlobal, '')).slice(0, MAX_TITLE).join('')
      : fallback.title,
    showFormula: typeof data.showFormula === 'boolean' ? data.showFormula : fallback.showFormula,
    trails: typeof data.trails === 'boolean' ? data.trails : fallback.trails,
    intro: typeof data.intro === 'boolean' ? data.intro : fallback.intro,
    musicId: musicIds.has(data.musicId) ? data.musicId : fallback.musicId,
    volume: snap(data.volume, volumeRange, fallback.volume),
    duration: DURATIONS.includes(data.duration) ? data.duration : fallback.duration,
    viewMode: data.viewMode === '3d' ? '3d' : '2d',
    camera: Object.fromEntries(Object.keys(DEFAULT_CAMERA).map(key => [key,
      clamp(camera[key], CAMERA_LIMITS[key], fallback.camera[key]),
    ])),
    autoRotate: typeof data.autoRotate === 'boolean' ? data.autoRotate : fallback.autoRotate,
    safeArea: typeof data.safeArea === 'boolean' ? data.safeArea : fallback.safeArea,
    // The classic style draws one library formula; fused and new formulas are neon only.
    style: custom || blend || symmetry ? 'neon' : STYLES.includes(data.style) ? data.style : fallback.style,
    captionLang: CAPTION_LANGS.includes(data.captionLang) ? data.captionLang : fallback.captionLang,
    motion: MOTIONS.includes(data.motion) ? data.motion : fallback.motion,
    blend, symmetry, mirror: symmetry ? data.mirror === true : false,
    // A story follows one formula's script, so it is off while formulas are fused.
    story: typeof data.story === 'boolean' && !blend && !symmetry && !custom ? data.story : false,
  };
}

// For public writes: accept only a complete, supported configuration.
export function validateProject(data) {
  if (!isRecord(data) || data.version !== PROJECT_VERSION) return null;
  const template = templateById.get(data.templateId);
  if (!template || !paletteIds.has(data.paletteId) || !musicIds.has(data.musicId)) return null;
  let custom = null;
  if (Object.hasOwn(data, 'custom') && data.custom !== null) {
    try { custom = validateCustom(data.custom); } catch { return null; }
  }
  const specs = custom ? custom.params ?? attractorParams(custom) : template.params, keys = Object.keys(specs);
  if (!isRecord(data.params) || Object.keys(data.params).length !== keys.length
    || !keys.every(key => isInRange(data.params[key], specs[key]))) return null;
  if (!isInRange(data.speed, SPEED) || !isInRange(data.volume, volumeRange) || !DURATIONS.includes(data.duration)) return null;
  if (!['showFormula', 'trails', 'intro'].every(key => typeof data[key] === 'boolean')) return null;
  if (!validText(data.title, MAX_TITLE, { allowEmpty: true })) return null;
  // The spatial settings extend v2 without making existing shared works or
  // saved drafts invalid. Supplied settings still pass strict public validation.
  if (Object.hasOwn(data, 'viewMode') && !['2d', '3d'].includes(data.viewMode)) return null;
  if (Object.hasOwn(data, 'autoRotate') && typeof data.autoRotate !== 'boolean') return null;
  if (Object.hasOwn(data, 'camera') && (!isRecord(data.camera)
    || Object.keys(data.camera).length !== Object.keys(DEFAULT_CAMERA).length
    || !Object.keys(DEFAULT_CAMERA).every(key => isInRange(data.camera[key], CAMERA_LIMITS[key])))) return null;
  // Layout and story options are optional too; older works fall back to defaults.
  if (['safeArea', 'story'].some(key => Object.hasOwn(data, key) && typeof data[key] !== 'boolean')) return null;
  if (Object.hasOwn(data, 'captionLang') && !CAPTION_LANGS.includes(data.captionLang)) return null;
  if (Object.hasOwn(data, 'style') && !STYLES.includes(data.style)) return null;
  if (Object.hasOwn(data, 'motion') && !MOTIONS.includes(data.motion)) return null;
  if (Object.hasOwn(data, 'blend') && data.blend !== null) {
    const blend = data.blend, other = isRecord(blend) && templateById.get(blend.templateId);
    if (!other || !BLEND_MODES.includes(blend.mode) || !isInRange(blend.amount, AMOUNT)) return null;
    let otherCustom = null;
    if (Object.hasOwn(blend, 'custom')) { try { otherCustom = validateCustom(blend.custom); } catch { return null; } }
    const otherSpecs = otherCustom ? otherCustom.params ?? attractorParams(otherCustom) : other.params, keys = Object.keys(otherSpecs);
    if (!isRecord(blend.params) || Object.keys(blend.params).length !== keys.length
      || !keys.every(key => isInRange(blend.params[key], otherSpecs[key]))) return null;
    if (Object.keys(blend).some(key => !['templateId', 'custom', 'params', 'mode', 'amount'].includes(key))) return null;
  }
  if (Object.hasOwn(data, 'symmetry') && !validSymmetry(data.symmetry)) return null;
  if (Object.hasOwn(data, 'mirror') && typeof data.mirror !== 'boolean') return null;
  return normalizeProject(data);
}
