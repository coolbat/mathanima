// AI generation: one sentence in, up to six candidate pictures out. The model
// only returns data (library choices, slider positions, or a new formula in
// the studio's formula language); every candidate is converted into a project
// and checked by the same code that checks published works, new formulas are
// trial-run, and invalid candidates go back to the model once with the reason.
import { TEMPLATES, PALETTES } from '../public/lib/templates.js';
import { TEMPLATE_EN } from '../public/lib/i18n-templates.js';
import { MOTIONS } from '../public/lib/project.js';
import { SYSTEM_IDS } from '../public/lib/attractors.js';
import { BLEND_MODES, SYMMETRY_RANGE } from '../public/lib/fusion.js';
import { FUNCTION_NAMES } from '../public/lib/formula-lang.js';
import { IDEA_KINDS, MAX_WHY, toProject, describeProject, projectSignature } from '../public/lib/ideas.js';

export const DEFAULT_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
// Models that accept response_format with a JSON schema on Workers AI.
const JSON_MODE = new Set(['@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/meta/llama-3.1-8b-instruct', '@cf/meta/llama-3-8b-instruct',
  '@cf/deepseek-ai/deepseek-r1-distill-qwen-32b']);
const TEMPLATE_IDS = TEMPLATES.map(t => t.id), PALETTE_IDS = PALETTES.map(p => p.id);
const MAX_CANDIDATES = 6;
const unit = { type: 'number', minimum: 0, maximum: 1 };
const controls = { type: 'object', properties: { a: unit, b: unit, c: unit }, additionalProperties: false };
const slider = { type: 'object', properties: { label: { type: 'string', maxLength: 12 }, min: { type: 'number' }, max: { type: 'number' },
  step: { type: 'number' }, value: { type: 'number' } }, required: ['label', 'min', 'max', 'step', 'value'], additionalProperties: false };

export const CANDIDATE_SCHEMA = {
  type: 'object',
  properties: {
    candidates: {
      type: 'array', minItems: 1, maxItems: MAX_CANDIDATES,
      items: {
        type: 'object',
        properties: {
          kind: { type: 'string', enum: IDEA_KINDS },
          title: { type: 'string', maxLength: 40 },
          why: { type: 'string', maxLength: MAX_WHY },
          template: { type: 'string', enum: TEMPLATE_IDS },
          controls,
          second: { type: 'string', enum: TEMPLATE_IDS },
          secondControls: controls,
          blend: { type: 'string', enum: BLEND_MODES },
          amount: unit,
          symmetry: { type: 'integer', minimum: 0, maximum: SYMMETRY_RANGE.max },
          mirror: { type: 'boolean' },
          formula: {
            type: 'object',
            properties: {
              kind: { type: 'string', enum: ['particles', 'attractor'] }, name: { type: 'string', maxLength: 24 },
              n: { type: 'integer', minimum: 6000, maximum: 18000 }, system: { type: 'string', enum: SYSTEM_IDS },
              params: { type: 'object', properties: { a: slider, b: slider, c: slider }, additionalProperties: false },
              lines: { type: 'array', items: { type: 'string', maxLength: 160 }, maxItems: 12 },
            },
            required: ['kind', 'name'], additionalProperties: false,
          },
          palette: { type: 'string', enum: PALETTE_IDS },
          motion: { type: 'string', enum: MOTIONS },
          speed: unit,
        },
        required: ['kind', 'title', 'why', 'palette'],
        additionalProperties: false,
      },
    },
  },
  required: ['candidates'],
  additionalProperties: false,
};

const catalog = TEMPLATES.map(template => {
  const [name, description, sliders] = TEMPLATE_EN[template.id] ?? [template.name, template.description, {}];
  const keys = Object.keys(template.params).map(key => key + ': ' + (sliders?.[key] ?? template.params[key].label)).join(', ');
  return template.id + ': ' + name + ' — ' + description + ' (' + keys + ')';
}).join('\n');
const PALETTE_NOTES = 'spectrum (rainbow neon), aurora (cyan, blue, violet), ember (red to gold), lunar (white and silver), '
  + 'jade (greens), orchid (purple and pink), ocean (sea blues), rose (soft pinks)';

export const SYSTEM_PROMPT = [
  'You design animated math art for a particle studio. Every picture is drawn by thousands of particles whose positions come from formulas, and becomes a looping 9:16 video. Answer with JSON only.',
  'Propose COUNT different candidates for the user’s description. Use three kinds:',
  '1. "template": one formula from the library, with slider positions ("controls": 0 = slider minimum, 1 = maximum).',
  '2. "fusion": two library formulas combined: "template" is A, "second" is B, "blend" is "morph" (particles travel from A to B and back over the loop) or "overlay" (both drawn). You may add "symmetry" (3–12 copies around the centre) and "mirror".',
  '3. "formula": a NEW formula you write in the formula language below ("formula": {"kind": "particles", …}), or a known strange attractor ({"kind": "attractor", "system": …}). It may also set "second" and "blend" to fuse with a library formula.',
  'Include at least one candidate of each kind when there are three or more. Prefer formulas whose shape matches the description; the palette and motion carry the mood.',
  '',
  'Library (id: name — look; sliders):',
  catalog,
  '',
  'Palettes: ' + PALETTE_NOTES + '. Motions: none, push (slow zoom in and back), drift (gentle sway). "speed": 0 = slowest, 1 = fastest, 0.45 = normal.',
  '',
  'Formula language (kind "particles"):',
  '- One definition per line: "name = expression". A name is one letter or a Greek letter name (theta, phi, rho …), optionally with a digit (k1). Do not define i, n, s, u, v, w, t, tau, a, b, c, pi.',
  '- Inputs: i (particle number 0 … n−1), n, s = (i + 0.5)/n, u v w (evenly scattered 0 … 1), t (seconds), tau = 2πt/4 (motion that uses only tau loops seamlessly), a b c (your sliders), pi.',
  '- Operators + - * / ^ mod and parentheses. A number may touch what follows: 2x, 3sin(t). Functions: ' + FUNCTION_NAMES.join(' ') + '.',
  '- Define X and Y last: the screen position, Y grows downward (larger Y is lower). Optional Z (depth for 3D) and C (color 0 … 1).',
  '- 3–8 lines, each under 100 characters; n from 6000 to 18000; one to three sliders a, b, c, each {label (2–6 characters, in the user’s language), min, max, step, value}.',
  '- Keep every value finite: no division by something that can be 0, no sqrt of negatives, no exp of large numbers. Use tau for the main motion.',
  '- Useful shapes: strands (x = i mod W, y = i/W, then bend them with sin and cos), curves (theta = 2pi*s*k, r = …, X = r*cos(theta), Y = r*sin(theta)), shells and petals (r depends on theta), clouds that breathe (scale by 1 + 0.1sin(tau)).',
  'Example of an original sea creature:',
  '{"kind":"particles","name":"Kelp Spirit","n":12000,"params":{"a":{"label":"sway","min":1,"max":4,"step":0.1,"value":2.5}},"lines":["x = i mod 190","y = i/190","e = y/7 - 13","k = (5 + a*sin(1.7y - tau))*cos(x/29)","d = sqrt(k^2 + e^2)","X = 2.6sin(1.3k)*k + 28cos(d - tau) + 200","Y = 640 - 42d"]}',
  'Example of a flower: {"kind":"particles","name":"Seven Petals","n":12000,"params":{"a":{"label":"petals","min":3,"max":9,"step":1,"value":7}},"lines":["theta = 2pi*s*40","r = 120*(0.55 + 0.45*abs(sin(a*theta/2 + tau)))*(0.6 + 0.4u)","X = 200 + r*cos(theta)","Y = 380 + r*sin(theta)"]}',
  'Attractors (kind "attractor"): system is one of ' + SYSTEM_IDS.join(', ') + '; set its coefficients through "controls".',
  '',
  'Every candidate has "title" (at most 12 Chinese characters or 24 letters, in the user’s language) and "why" (one short sentence in the user’s language saying which math draws which part of the picture).',
  'When the request has "avoid", those formulas were already shown: use other library ids and write different formulas.',
].join('\n');

const REVISE_PROMPT = 'The user wants to change the current picture. Apply the change and keep everything else. Return exactly one candidate.';

function extractText(result) {
  if (typeof result === 'string') return result;
  if (result?.response !== undefined) return typeof result.response === 'string' ? result.response : JSON.stringify(result.response);
  if (typeof result?.output_text === 'string') return result.output_text;
  const choice = result?.choices?.[0]?.message?.content;
  if (typeof choice === 'string') return choice;
  const output = Array.isArray(result?.output) ? result.output.flatMap(item => item?.content ?? []).find(part => typeof part?.text === 'string') : null;
  if (output) return output.text;
  throw new Error('Unrecognized model output');
}
/** The first JSON object in the model's text (models without JSON mode may wrap it in prose). */
export function parseCandidates(text) {
  const start = text.indexOf('{'), end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('No JSON in model output');
  const value = JSON.parse(text.slice(start, end + 1));
  const list = Array.isArray(value?.candidates) ? value.candidates : value?.kind ? [value] : null;
  if (!list) throw new Error('No candidates');
  return list.slice(0, MAX_CANDIDATES);
}

async function askModel(ai, model, messages) {
  let timer;
  const options = { messages, max_tokens: 3000, temperature: .75 };
  // Clients for other services (src/providers.js) say they can take a schema and turn it into their own form.
  if (ai.structured || JSON_MODE.has(model)) options.response_format = { type: 'json_schema', json_schema: CANDIDATE_SCHEMA };
  // Those clients time out on their own, a little sooner, with a clearer error.
  const limit = ai.timeout ? ai.timeout + 2_000 : 28_000;
  const result = await Promise.race([
    ai.run(model, options),
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Model timeout')), limit); }),
  ]).finally(() => clearTimeout(timer));
  return parseCandidates(extractText(result));
}

/**
 * Generate candidates. `current` (a project) switches to revising it; `avoid`
 * lists formulas already shown, so "another set" brings new ones.
 * Returns { candidates: [{ kind, title, why, project, idea }], rejected } where
 * `idea` is the model's own data (base-independent, so it can be cached).
 */
export async function compose(ai, { prompt, lang, base, current = null, batch = 0, avoid = [], model = DEFAULT_MODEL }) {
  const count = current ? 1 : 4;
  const system = SYSTEM_PROMPT.replace('COUNT', String(current ? 1 : count + 1)) + (current ? '\n\n' + REVISE_PROMPT : '');
  const user = JSON.stringify({
    description: prompt, language: lang === 'en' ? 'English' : 'Chinese',
    ...(batch ? { variation: batch } : {}), ...(avoid.length ? { avoid } : {}),
    ...(current ? { current: describeProject(current) } : {}),
  });
  const messages = [{ role: 'system', content: system }, { role: 'user', content: user }];
  const accepted = [], problems = [], seen = new Set();
  const consider = list => list.forEach((idea, index) => {
    try {
      const candidate = toProject(idea, current ?? base), signature = projectSignature(candidate.project);
      if (!seen.has(signature)) { seen.add(signature); accepted.push({ ...candidate, idea }); }
    } catch (error) { problems.push({ index, reason: error.message }); }
  });
  const first = await askModel(ai, model, messages);
  consider(first);
  if (problems.length && accepted.length < count) {
    // One repair round: the model sees exactly what was wrong and fixes only those.
    const repair = 'These candidates could not be used:\n' + problems.map(p => '- candidate ' + (p.index + 1) + ': ' + p.reason).join('\n')
      + '\nReturn JSON with only the corrected candidates, in the same format.';
    const retry = [...messages, { role: 'assistant', content: JSON.stringify({ candidates: first }) }, { role: 'user', content: repair }];
    problems.length = 0;
    consider(await askModel(ai, model, retry));
  }
  return { candidates: accepted.slice(0, current ? 1 : MAX_CANDIDATES), rejected: problems.map(p => p.reason) };
}

/** Rebuild cached ideas on another person's current picture; drops any that no longer pass. */
export function rebuild(ideas, base) {
  return ideas.flatMap(idea => {
    try { return [{ ...toProject(idea, base), idea }]; } catch { return []; }
  });
}
