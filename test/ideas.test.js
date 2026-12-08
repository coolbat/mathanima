import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultProject, normalizeProject, validateProject } from '../public/lib/project.js';
import { toProject, describeProject, projectSignature, trialRun } from '../public/lib/ideas.js';
import { localIdeas } from '../public/lib/inspiration.js';
import { mockAI } from '../src/mock-ai.js';
import { compose } from '../src/compose.js';

const PROMPTS = ['深海里慢慢游的发光水母', '金色的蝴蝶在混沌里扇翅膀', '像万花筒一样的星系', '一颗跳动的心', '下雪的圣诞树',
  'a calm blue jellyfish', 'chaotic golden wings', 'kaleidoscope galaxy', 'something nobody has a template for', '花'];

test('local matching gives four different, valid ideas in both languages and in later sets', () => {
  const base = defaultProject();
  for (const prompt of PROMPTS) {
    for (const lang of ['zh', 'en']) {
      for (const batch of [0, 1, 2]) {
        const ideas = localIdeas(prompt, { batch, lang });
        assert.equal(ideas.length, 4, prompt);
        const projects = ideas.map(idea => toProject(idea, base));
        for (const { project, title, why } of projects) {
          assert.ok(validateProject(project), prompt + ' / ' + title);
          assert.ok(title && why, 'every idea says what it is and why');
        }
        assert.equal(new Set(projects.map(p => projectSignature(p.project))).size, 4, prompt + ' gives four different pictures');
      }
    }
  }
  assert.equal(toProject(localIdeas('一颗跳动的心')[0], base).project.templateId, 'heart');
  assert.equal(toProject(localIdeas('深海里慢慢游的发光水母')[0], base).project.speed, .6, '慢 slows it down');
  assert.notEqual(localIdeas('水母', { batch: 1 })[0].template, localIdeas('水母')[0].template, 'another set moves on');
  assert.equal(localIdeas('金色的蝴蝶在混沌里扇翅膀')[2].formula.kind, 'attractor', 'chaos brings an attractor');
  assert.ok(localIdeas('像万花筒一样的星系')[2].symmetry >= 5, 'a kaleidoscope brings symmetry');
});

test('an idea keeps the person’s own title, view and music, and takes the idea’s title over the default one', () => {
  const idea = localIdeas('a calm blue jellyfish', { lang: 'en' })[0];
  const typed = toProject(idea, { ...defaultProject(), title: 'Mine', viewMode: '3d', musicId: 'none' }).project;
  assert.deepEqual([typed.title, typed.viewMode, typed.musicId], ['Mine', '3d', 'none']);
  assert.equal(toProject(idea, defaultProject()).project.title, idea.title);
  // A classic-style picture that becomes a fusion switches to neon, the only style that draws two formulas.
  const fused = toProject(localIdeas('水母')[1], { ...defaultProject(), style: 'classic' }).project;
  assert.equal(fused.style, 'neon');
  assert.equal(normalizeProject({ ...defaultProject(), style: 'classic', symmetry: 6 }).style, 'neon');
  assert.equal(normalizeProject({ ...defaultProject(), style: 'classic' }).style, 'classic');
});

test('describing a picture and building it again gives the same picture', () => {
  const pictures = [
    normalizeProject({ ...defaultProject('lorenz'), params: { a: 12, b: 30, c: 2 }, paletteId: 'ember', speed: 1.4 }),
    normalizeProject({ ...defaultProject('galaxy'), blend: { templateId: 'heart', mode: 'overlay', amount: .5 }, symmetry: 6, mirror: true }),
    normalizeProject({ ...defaultProject(), custom: { kind: 'attractor', name: 'Thomas', system: 'thomas' }, params: { a: .15 } }),
  ];
  for (const picture of pictures) {
    const again = toProject({ ...describeProject(picture), title: 'x', why: 'y' }, picture).project;
    assert.equal(projectSignature(again), projectSignature(picture));
    assert.deepEqual(again.params, picture.params);
    assert.equal(again.paletteId, picture.paletteId);
    assert.equal(again.speed, picture.speed);
  }
});

test('the trial run turns away formulas that would not make a picture', () => {
  const spec = lines => ({ kind: 'particles', name: 't', n: 6000, params: { a: { label: 'a', min: 0, max: 1, step: .1, value: .5 } }, lines });
  assert.equal(trialRun(spec(['theta = 2pi*s', 'X = cos(theta + tau)', 'Y = sin(theta + tau)'])), null);
  assert.match(trialRun(spec(['X = 1/(s - s)', 'Y = s'])), /not finite/);
  assert.match(trialRun(spec(['X = s + 0*tau', 'Y = 380'])), /collapses/);
  assert.match(trialRun(spec(['theta = 2pi*s', 'X = cos(theta)', 'Y = sin(theta)'])), /nothing moves/);
  assert.match(trialRun(spec(['X = sin(9999*t + s)', 'Y = cos(7777*t + 3s)'])), /jump around/);
});

test('the local stand-in for the AI answers in the model’s format, for new sets and revisions', async () => {
  const fresh = await compose(mockAI, { prompt: '金色的蝴蝶在混沌里扇翅膀', lang: 'zh', base: defaultProject() });
  assert.ok(fresh.candidates.length >= 4);
  assert.ok(fresh.candidates.some(c => c.kind === 'formula' && c.project.custom.kind === 'particles'), 'includes a new particle formula');
  const current = fresh.candidates[1].project;
  const revised = await compose(mockAI, { prompt: '更慢一点，换成蓝色，加 8 份对称', lang: 'zh', base: current, current });
  assert.equal(revised.candidates.length, 1);
  const project = revised.candidates[0].project;
  assert.equal(project.paletteId, 'ocean');
  assert.equal(project.symmetry, 8);
  assert.ok(project.speed < current.speed);
});
