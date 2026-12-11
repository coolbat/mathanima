// The creation box: describe a picture, get four ideas (from the person's own
// API key when they set one, else from the built-in AI once signed in, else from
// local matching), pick one, and keep talking to change it. Every idea is a
// project, applied like any edit.
import { $, api, el, toast } from './client.js';
import { t, getLang, templateName } from './i18n.js';
import { localIdeas } from './inspiration.js';
import { toProject, projectSignature } from './ideas.js';
import { cardArt, reduceMotion } from './card-art.js';
import { createRenderer } from './renderer.js';
import { listbox } from './controls.js';
import { templateOf, blendTemplateOf } from './resolve.js';
import { isDefaultTitle, MAX_PROMPT } from './project.js';

const SHOWN = 4, EXAMPLES = 4;
// What an idea changes; the rest of the current project (music, view, on-screen language) stays.
const PICTURE = ['templateId', 'custom', 'params', 'blend', 'symmetry', 'mirror', 'paletteId', 'motion', 'speed', 'camera', 'style', 'story'];
const nextFrame = () => new Promise(resolve => requestAnimationFrame(() => resolve()));

/** How well a picture fills the frame: renders one small still and measures lit pixels. */
let scoreCanvas;
function scorePicture(project) {
  scoreCanvas ??= Object.assign(document.createElement('canvas'), { width: 90, height: 160 });
  createRenderer(scoreCanvas).draw({ ...project, title: '', showFormula: false, story: false, trails: false, viewMode: '2d' }, 1.7);
  const { data } = scoreCanvas.getContext('2d').getImageData(0, 16, 90, 112);
  let lit = 0, blown = 0;
  for (let k = 0; k < data.length; k += 4) {
    const light = .2126 * data[k] + .7152 * data[k + 1] + .0722 * data[k + 2];
    if (light > 48) lit++;
    if (light > 240) blown++;
  }
  const total = data.length / 4, cover = lit / total, white = blown / total;
  return -Math.abs(Math.log((cover + .005) / .2)) - (cover < .02 ? 3 : 0) - (white > .3 ? (white - .3) * 4 : 0);
}

export function createCompose({ account, settings, getProject, apply, undo }) {
  let ideas = [], from = 'local', prompt = '', batch = 0, request = null, revising = null;
  let preferLocal = false;   // chose local matching instead of signing in, for this visit
  let applied = null;   // { signature, why, ai } of the idea now on the stage
  const box = $('composePrompt'), go = $('composeGo'), statusText = $('composeStatus'), action = $('composeAction');
  const list = listbox($('ideas'), { onSelect: value => choose(Number(value)) });

  // ── Status line under the box, with one optional action ──────────────────
  function status(text, next = null) {
    statusText.textContent = text;
    action.hidden = !next;
    action.onclick = null;
    if (next) { action.textContent = next.label; action.onclick = next.run; }
  }
  /** The line under the box says which AI will answer; it is also the button that opens the AI settings. */
  function syncMode() {
    const { user, ai, loaded } = account.state, own = settings.ownName();
    let text = '', tip = '';
    if (own) { text = t('modeOwn', { name: own }); tip = t('modeOwnTip', { name: own }); }
    else if (!loaded) text = '';
    else if (!ai?.enabled) { text = t('modeLocal'); tip = t('modeLocalTip'); }
    else if (!user) text = t('modeSignIn');
    else {
      const left = Math.max(0, (ai.limit ?? 0) - (ai.used ?? 0));
      text = left ? t('modeAi', { n: left }) : t('modeAiDone');
      tip = t('modeAiTip', { n: left, limit: ai.limit ?? 0 });
    }
    $('composeModeText').textContent = text;
    const mode = $('composeMode');
    mode.title = (tip ? tip + ' · ' : '') + t('aiSettingsTip');
    mode.setAttribute('aria-label', (text ? text + ' · ' : '') + t('aiSettings'));
    $('revise').hidden = !own && !ai?.enabled;
  }
  account.onChange(syncMode);
  settings.onChange(syncMode);
  /** Ask the visitor to sign in for the built-in AI; they may pick their own key instead. True when AI can be used now. */
  async function signInOrOwnKey(options) {
    const answer = await account.signIn(options);
    if (answer === 'own') return settings.open({ own: true });
    if (answer === 'local') preferLocal = true;
    return answer === 'signed-in';
  }
  // Errors that a different key, model or service would fix offer the settings; a used-up allowance offers an own key.
  const SETTINGS_FIX = new Set(['badOwnKey', 'ownKeyInvalid', 'ownKeyCredit', 'ownKeyModel', 'ownKeyRegion', 'ownKeyTimeout']);
  const OWN_KEY_FIX = new Set(['userLimit', 'budgetLimit', 'aiOff']);

  // ── Examples fill the box ────────────────────────────────────────────────
  function drawExamples() {
    $('composeExamples').replaceChildren(...Array.from({ length: EXAMPLES }, (_, k) => {
      const chip = el('button', { type: 'button', class: 'chip' }, t('ex' + (k + 1)));
      chip.onclick = () => { box.value = t('ex' + (k + 1) + 'Text'); box.focus(); box.setSelectionRange(box.value.length, box.value.length); };
      return chip;
    }));
  }

  // ── Generating ───────────────────────────────────────────────────────────
  box.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); $('compose').requestSubmit(); }
  });
  $('compose').onsubmit = event => { event.preventDefault(); void generate(); };
  $('composeMore').onclick = () => void generate({ more: true });

  async function generate({ more = false } = {}) {
    const text = box.value.trim().slice(0, MAX_PROMPT) || (more ? prompt : '');
    if (!text) { status(t('needPrompt')); box.focus(); return; }
    if (request) return;
    if (more && text === prompt) batch += 1; else { prompt = text; batch = 0; }
    if (settings.ownKey()) { await generateAi(); return; }
    let useAi = !!account.state.ai?.enabled && !(preferLocal && !account.state.user);
    if (useAi && !account.state.user) {
      preferLocal = false;
      useAi = await signInOrOwnKey({ offerLocal: true });
      if (!useAi && !preferLocal) return;
    }
    if (useAi) await generateAi(); else generateLocal();
  }
  function generateLocal() {
    const base = getProject();
    const candidates = localIdeas(prompt, { batch, lang: getLang() }).flatMap(idea => {
      try { return [toProject(idea, base)]; } catch { return []; }
    });
    show(candidates, 'local');
  }
  async function generateAi() {
    const controller = request = new AbortController(), previous = ideas;
    // Another set for the same words: tell the AI which formulas it already showed.
    const avoid = batch ? [...new Set(ideas.flatMap(({ project }) => [project.custom?.name ?? project.templateId, ...(project.blend ? [project.blend.templateId] : [])]))] : [];
    busy(true);
    skeletons();
    status(t('composeWorking'), { label: t('composeCancel'), run: () => controller.abort() });
    try {
      const own = settings.ownKey();
      const result = await api('/compose', { method: 'POST', signal: controller.signal,
        data: { prompt, project: getProject(), batch, avoid, ...(own ? { ownKey: own } : {}) } });
      account.setUsage(result);
      status(t('composeRendering'));
      await nextFrame();
      show(await rank(result.candidates), 'ai');
    } catch (error) {
      ideas = previous;
      drawIdeas();
      if (error.name === 'AbortError') status(t('composeCancelled'));
      else if (error.status === 401) { account.signedOut(); status(error.message, { label: t('signIn'), run: () => void generate() }); }
      else if (SETTINGS_FIX.has(error.code)) status(error.message, { label: t('aiSettings'), run: () => void settings.open({ own: true }) });
      else if (OWN_KEY_FIX.has(error.code)) status(error.message, { label: t('useOwnKey'), run: () => void settings.open({ own: true }) });
      else status(error.message, { label: t('composeFallback'), run: generateLocal });
    } finally {
      request = null;
      busy(false);
    }
  }
  function busy(on) {
    go.disabled = on;
    $('composeMore').disabled = on;
    $('results').classList.toggle('is-busy', on);
  }
  /** Keep the model's order; when there are more than four, drop the ones that fill the frame worst. */
  async function rank(candidates) {
    if (candidates.length <= SHOWN) return candidates;
    const scores = [];
    for (const candidate of candidates) { scores.push(scorePicture(candidate.project)); await nextFrame(); }
    const keep = new Set(scores.map((score, index) => ({ score, index })).sort((a, b) => b.score - a.score).slice(0, SHOWN).map(item => item.index));
    return candidates.filter((_, index) => keep.has(index));
  }
  function show(candidates, source) {
    ideas = candidates.slice(0, SHOWN);
    from = source;
    drawIdeas();
    if (!ideas.length) { status(t('composeNone')); return; }
    choose(0);
    status(source === 'ai' ? t('composeDone', { n: ideas.length }) : t('composeDoneLocal', { n: ideas.length }));
  }

  // ── Idea cards ───────────────────────────────────────────────────────────
  function kindLabel({ kind, project }) {
    if (kind === 'formula') return project.custom?.kind === 'attractor' ? t('kindAttractor') : t('kindFormula');
    return kind === 'fusion' ? t('kindFusion') : t('kindTemplate');
  }
  function sourceLine({ project }) {
    const a = templateOf(project), b = blendTemplateOf(project);
    if (project.custom?.kind === 'particles') return t('sourceLines', { n: project.custom.lines.length });
    if (project.custom?.kind === 'attractor') return t('sourceAttractor', { name: project.custom.name });
    if (b) return t(project.blend.mode === 'morph' ? 'sourceMorph' : 'sourceOverlay', { a: templateName(a), b: templateName(b) });
    if (project.symmetry) return t(project.mirror ? 'sourceMirror' : 'sourceSymmetry', { a: templateName(a), n: project.symmetry });
    return templateName(a);
  }
  function skeletons() {
    $('results').hidden = false;
    $('ideas').replaceChildren(...Array.from({ length: SHOWN }, () => el('div', { class: 'idea is-skeleton', 'aria-hidden': 'true' },
      el('span', { class: 'idea-art' }), el('span', { class: 'idea-text' }, el('span', { class: 'bone' }), el('span', { class: 'bone short' })))));
  }
  function drawIdeas() {
    $('results').hidden = !ideas.length;
    $('ideas').replaceChildren(...ideas.map((idea, index) => {
      const art = cardArt(idea.project, idea.title, { width: 240, height: 427, className: 'idea-canvas' });
      const option = el('div', {
        class: 'idea', role: 'option', id: 'idea-' + index, 'data-value': String(index), tabindex: '-1', 'aria-selected': 'false',
        'aria-label': t('ideaLabel', { kind: kindLabel(idea), title: idea.title, why: idea.why }),
      },
      el('span', { class: 'idea-art' }, art,
        el('span', { class: 'idea-kind' + (idea.kind === 'formula' ? ' is-new' : ''), 'aria-hidden': 'true' }, kindLabel(idea)),
        el('span', { class: 'card-check', 'aria-hidden': 'true' }, checkMark())),
      el('span', { class: 'idea-text', 'aria-hidden': 'true' },
        el('span', { class: 'idea-title' }, idea.title),
        // The formulas it uses, unless the title already says so.
        ...(sourceLine(idea) !== idea.title ? [el('span', { class: 'idea-source' }, sourceLine(idea))] : []),
        ...(idea.why ? [el('span', { class: 'idea-why' }, idea.why)] : [])));
      if (!reduceMotion) {
        option.addEventListener('pointerenter', () => art.play());
        option.addEventListener('pointerleave', () => art.stop());
        option.addEventListener('focus', () => art.play());
        option.addEventListener('blur', () => art.stop());
      }
      return option;
    }));
    sync(getProject());
  }
  function checkMark() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 20 20');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'm5 10.5 3.2 3.2L15 6.8');
    svg.append(path);
    return svg;
  }

  // ── Putting an idea on the stage ─────────────────────────────────────────
  /** The idea's picture over the current project; a title the person typed stays. */
  function merged(candidate) {
    const current = getProject(), next = { ...current };
    for (const key of PICTURE) next[key] = candidate.project[key];
    const generated = isDefaultTitle(current.title) || current.title === applied?.title;
    if (generated) next.title = candidate.project.title;
    return next;
  }
  function put(candidate, ai) {
    const next = merged(candidate);
    applied = { signature: projectSignature(next), why: candidate.why, ai, title: next.title };
    apply(next);
  }
  function choose(index) {
    const candidate = ideas[index];
    if (candidate) put(candidate, from === 'ai');
  }
  /** Called after every change: which card is on the stage, and whether the AI's reason still applies. */
  function sync(project) {
    const signature = projectSignature(project), current = applied?.signature === signature;
    const index = current ? ideas.findIndex(idea => projectSignature(idea.project) === signature) : -1;
    list.select(index < 0 ? null : String(index));
    const why = $('aiWhy');
    why.hidden = !(current && applied.ai && applied.why);
    if (!why.hidden) why.textContent = '✦ ' + t('aiWhy', { why: applied.why });
  }

  // ── Keep talking: the AI changes the picture on the stage ────────────────
  $('revise').onsubmit = async event => {
    event.preventDefault();
    const input = $('revisePrompt'), text = input.value.trim().slice(0, MAX_PROMPT);
    if (!text || revising) return;
    if (!settings.ownKey() && !account.state.user && !(await signInOrOwnKey())) return;
    const controller = revising = new AbortController();
    $('revise').classList.add('is-busy');
    $('reviseGo').disabled = true;
    input.placeholder = t('reviseWorking');
    try {
      const own = settings.ownKey();
      const result = await api('/compose', { method: 'POST', signal: controller.signal,
        data: { prompt: text, project: getProject(), revise: true, ...(own ? { ownKey: own } : {}) } });
      account.setUsage(result);
      const [candidate] = result.candidates;
      put(candidate, true);
      input.value = '';
      toast(t('revised', { prompt: Array.from(text).slice(0, 18).join('') + (Array.from(text).length > 18 ? '…' : '') }), { label: t('undo'), run: undo });
    } catch (error) {
      if (error.status === 401) account.signedOut();
      if (SETTINGS_FIX.has(error.code) || OWN_KEY_FIX.has(error.code)) toast(error.message, { label: t('aiSettings'), run: () => void settings.open({ own: true }) });
      else toast(error.message);
    } finally {
      revising = null;
      $('revise').classList.remove('is-busy');
      $('reviseGo').disabled = false;
      input.placeholder = t('revisePlaceholder');
    }
  };

  function relabel() {
    drawExamples();
    syncMode();
    if (ideas.length) drawIdeas();
  }
  relabel();
  return { sync };
}
