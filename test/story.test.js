import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TEMPLATES, TEMPLATE_BY_ID, GOLDEN_ANGLE_DEGREES, defaultParams } from '../public/lib/templates.js';
import { defaultProject, normalizeProject, validateProject } from '../public/lib/project.js';
import { STORIES, BEATS, storyFrame, storyText, hasStory } from '../public/lib/story.js';
import { collatzPath } from '../public/lib/patterns-original.js';
import { SAFE_AREA } from '../public/lib/layout.js';

const originals = ['times-circle', 'collatz', 'epicycles'];
const sample = (template, params, t, count = 4000) => {
  const out = [0, 0, 0], points = [];
  for (let i = 0; i < count; i++) {
    template.point(((i + .5) * .61803398875) % 1, ((i + .5) * .41421356237) % 1, ((i + .5) * .75487766625) % 1, t, params, out);
    if (Number.isFinite(out[0]) && Number.isFinite(out[1])) points.push([out[0], out[1]]);
  }
  return points;
};

test('original patterns are appended so existing plate numbers stay the same', () => {
  assert.deepEqual(TEMPLATES.slice(30, 33).map(t => t.id), originals);
  assert.equal(TEMPLATES.findIndex(t => t.id === 'harmonograph'), 29);
});

test('the times-table circle draws the cardioid cusp at the doubling point', () => {
  const template = TEMPLATE_BY_ID.get('times-circle');
  const points = sample(template, { ...defaultParams(template), c: 0 }, 0, 15000);
  // For m = 2 the cusp sits a third of the radius from the centre, opposite
  // point 0 (at the bottom), so it is above the centre and the heart is upright.
  const near = points.filter(([x, y]) => Math.hypot(x, y + .95 / 3) < .02).length;
  const control = points.filter(([x, y]) => Math.hypot(x, y - .95 / 3) < .02).length;
  assert.ok(near > 3 * control, `cusp density ${near} vs mirror ${control}`);
});

test('the Collatz coral contains the real 111-step trail of 27', () => {
  const template = TEMPLATE_BY_ID.get('collatz');
  const path = collatzPath(27, 0, defaultParams(template));
  assert.equal(path.length / 2, 112, '27 needs 111 steps, so its path has 112 nodes');
  for (const value of path) assert.ok(Number.isFinite(value) && Math.abs(value) < 1.2);
});

test('original patterns stay framed and every slider changes the picture', () => {
  for (const id of originals) {
    const template = TEMPLATE_BY_ID.get(id), defaults = defaultParams(template);
    const project = defaultProject(id);
    assert.deepEqual(validateProject(project), project, id);
    for (const t of [0, 3.1, 7.4]) {
      for (const [x, y] of sample(template, defaults, t)) assert.ok(Math.abs(x) <= 1 && Math.abs(y) <= 1, id + ' leaves the frame');
    }
    const base = sample(template, defaults, 1.5, 1500);
    for (const [key, spec] of Object.entries(template.params)) {
      const other = sample(template, { ...defaults, [key]: spec.value === spec.max ? spec.min : spec.max }, 1.5, 1500);
      const moved = base.filter((p, i) => !other[i] || Math.hypot(p[0] - other[i][0], p[1] - other[i][1]) > .01).length;
      assert.ok(moved > base.length * .05, id + ' slider ' + key + ' has no visible effect');
    }
  }
});

test('every story builds the picture, changes one number, then returns to the rule', () => {
  for (const [id, story] of Object.entries(STORIES)) {
    assert.ok(hasStory(id) && TEMPLATE_BY_ID.has(id), id);
    const params = defaultParams(TEMPLATE_BY_ID.get(id));
    const start = storyFrame(story, .02, params), built = storyFrame(story, BEATS.grow + .02, params);
    const middle = storyFrame(story, .7, params), end = storyFrame(story, .95, params);
    assert.ok(start.count < built.count || id === 'epicycles', id + ' does not grow');
    assert.ok(start.params.reveal < built.params.reveal, id + ' reveal does not advance');
    assert.equal(middle.sweep, 1, id);
    assert.equal(end.sweep, 0, id);
    for (const key of Object.keys(story.sweep)) {
      assert.equal(middle.params[key], story.sweep[key], id + ' does not reach the sweep target');
      assert.equal(end.params[key], end.base[key], id + ' does not return to the rule');
    }
    assert.ok(start.captions.hook === 1 && middle.captions.sweep === 1 && end.captions.end === 1, id + ' captions');
    for (const lang of ['zh', 'en']) {
      const copy = story.copy[lang];
      for (const field of ['title', 'hook', 'sweep', 'origin', 'question']) {
        const text = storyText(copy[field], params);
        assert.ok(typeof text === 'string' && text.length > 3, id + ' ' + lang + ' ' + field);
      }
      const [law, detail] = story.law(middle.params, lang, middle);
      assert.ok(law && detail, id + ' law');
    }
  }
});

test('the sunflower story starts at the golden angle and sweeps to 960/7°', () => {
  const story = STORIES.seedhead, params = { ...defaultParams(TEMPLATE_BY_ID.get('seedhead')), b: .1 };
  assert.equal(storyFrame(story, .1, params).params.b, 0, 'the story fixes the offset to the golden angle');
  assert.match(story.law(storyFrame(story, .1, params).params, 'zh', { count: 1 })[0], /137\.5°/);
  const swept = GOLDEN_ANGLE_DEGREES + storyFrame(story, .7, params).params.b * 180 / Math.PI;
  assert.ok(Math.abs(swept - 960 / 7) < 1e-6, 'rational angle 960/7° gives 21 straight rows');
});

test('safe-area and story settings round-trip, and older works keep their layout defaults', () => {
  const project = { ...defaultProject('seedhead'), story: true, captionLang: 'en', safeArea: false };
  assert.deepEqual(validateProject(project), project);
  assert.deepEqual(normalizeProject(JSON.parse(JSON.stringify(project))), project);
  const { safeArea, story, captionLang, ...legacy } = defaultProject();
  assert.deepEqual(validateProject(legacy), defaultProject());
  for (const bad of [{ story: 'yes' }, { safeArea: 1 }, { captionLang: 'fr' }]) {
    assert.equal(validateProject({ ...project, ...bad }), null, JSON.stringify(bad));
  }
  assert.equal(normalizeProject({ ...project, captionLang: 'fr' }).captionLang, 'zh');
  assert.ok(SAFE_AREA.right - SAFE_AREA.left === 600 && SAFE_AREA.bottom - SAFE_AREA.top === 934);
});
