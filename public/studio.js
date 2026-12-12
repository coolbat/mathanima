import { TEMPLATES, TEMPLATE_BY_ID, CATEGORIES, PALETTES, PALETTE_BY_ID, defaultParams } from './lib/templates.js';
import { defaultProject, defaultCamera, normalizeProject, DEFAULT_TITLES, isDefaultTitle } from './lib/project.js';
import { createLoopRenderer } from './lib/loop.js';
import { bindCameraControls, manualCamera, wrapAngle } from './lib/camera-controls.js';
import { AUTO_ROTATE_SPEED } from './lib/spatial.js';
import { MUSIC, previewMusic } from './lib/music.js';
import { canvasSnapshot, recordVideo } from './lib/export.js';
import { createAccount } from './lib/account.js';
import { createAiSettings } from './lib/ai-settings.js';
import { createCompose } from './lib/compose-ui.js';
import { createCommunity, workPath } from './lib/community.js';
import { $, el, loadLocal, saveLocal, toast, copyText } from './lib/client.js';
import { STORIES, hasStory } from './lib/story.js';
import { ORDERED_TEMPLATES } from './lib/catalog.js';
import { canvasFormula, formulaText, SYSTEMS } from './lib/formula-tex.js';
import { changedRanges } from './lib/mathtext.js';
import { createFormulaCard } from './lib/formula-card.js';
import { loadCanvasFonts, onFontsChange } from './lib/fonts.js';
import { radioGroup, listbox, setRangeFill } from './lib/controls.js';
import { createHistory } from './lib/history.js';
import { isFused, fusionFormula, fusionText, BLEND_MODES, SYMMETRY_RANGE } from './lib/fusion.js';
import { templateOf, blendTemplateOf } from './lib/resolve.js';
import {
  t, getLang, setLang, onLangChange, applyI18n, templateName, formulaNames, templateDescription, categoryName, basePath,
  paletteName, musicName, musicDescription, paramLabel,
} from './lib/i18n.js';

const DRAFT_KEY = 'formula-vitae:draft-v1';
const HIGHLIGHT_MS = 1400, SWITCH_REVEAL_MS = 650;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const easeOut = x => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;

// ── State ─────────────────────────────────────────────────────────────────
const initial = loadLocal(DRAFT_KEY, {});
const restoringReference = initial?.project?.version === 1 && TEMPLATE_BY_ID.get(initial.project.templateId)?.reference;
const draftBackedUp = restoringReference && saveLocal('formula-vitae:draft-before-reference-restore', initial);
let project = normalizeProject(initial?.project);
// A first visit in English starts with English on-screen text and title.
if (!initial?.project && getLang() === 'en') project = { ...project, captionLang: 'en', title: DEFAULT_TITLES.en };
let source = typeof initial?.source?.id === 'string' && typeof initial?.source?.name === 'string' ? initial.source : null;
let view, activeFilter = '', running = !reduceMotion, loopTime = 0, lastNow = null, dirty = true, frameCount = 0;
let revealStart = null, highlight = null, exportController, exportUrl, shotUrl, musicPlayer, musicTimer, draftTimer, compose;
const history = createHistory();
const canvas = $('canvas'), stage = $('stage'), studio = $('studio');
const loop = createLoopRenderer(canvas);
const card = createFormulaCard($('formulaCard'));
const template = () => templateOf(project);
const palette = () => PALETTE_BY_ID.get(project.paletteId);
const home = basePath(), communityPath = home + '#community';

const community = createCommunity({
  openWork: id => navigate(id ? workPath(id) : communityPath),
  getDraft: () => ({ project, source }),
  snapshot: () => canvasSnapshot(canvas),
  clearSource() { source = null; syncAll(); storeDraft(); },
  remixWork(work) {
    commit({ ...normalizeProject(work.project) }, null, { restart: true });
    source = { id: work.id, name: work.name };
    syncAll(); storeDraft();
    navigate(home);
    toast(t('remixLoaded', { name: work.name }));
  },
});

// ── Routing ───────────────────────────────────────────────────────────────
function navigate(path) {
  const current = location.pathname + location.search + location.hash;
  if (path !== current) window.history.pushState(null, '', path);
  applyRoute();
  window.scrollTo(0, 0);
}
function applyRoute() {
  const shared = new URLSearchParams(location.search).get('work');
  view = location.hash === '#community' || shared ? 'community' : 'studio';
  $('studio').hidden = view !== 'studio';
  $('community').hidden = view !== 'community';
  document.body.classList.toggle('is-community', view === 'community');
  for (const [id, on] of [['navStudio', view === 'studio'], ['navGallery', view === 'community']]) {
    if (on) $(id).setAttribute('aria-current', 'page'); else $(id).removeAttribute('aria-current');
  }
  if (view === 'community') { stopMusic(); setTheater(false); void community.show(shared); }
  else { community.hide(); dirty = true; lastNow = null; }
}
for (const [id, path] of [['navStudio', home], ['backToStudio', home], ['emptyCta', home], ['navGallery', communityPath], ['brand', home]]) {
  $(id).onclick = event => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; event.preventDefault(); navigate(path); };
}
window.addEventListener('popstate', applyRoute);

// ── Project changes, history and drafts ───────────────────────────────────
const snapshot = () => ({ project, source });
function storeDraft() {
  $('draftStatus').textContent = saveLocal(DRAFT_KEY, { project, source }) ? t('draftSaved') : t('draftFailed');
}
function storeDraftSoon() { clearTimeout(draftTimer); draftTimer = setTimeout(storeDraft, 250); }
/** Apply a change. `key` groups rapid edits of one control into one undo step. */
function commit(next, key = null, { restart = false, record = true } = {}) {
  const before = project;
  if (record) history.record(snapshot(), key);
  project = normalizeProject(next);
  if (restart || before.templateId !== project.templateId) restartPreview();
  dirty = true;
  syncAll();
  storeDraftSoon();
}
function restore(state) {
  const templateChanged = state.project.templateId !== project.templateId;
  project = state.project; source = state.source;
  if (templateChanged) restartPreview();
  dirty = true; syncAll(); storeDraftSoon();
}
const undo = () => { const state = history.undo(snapshot()); if (state) restore(state); };
const redo = () => { const state = history.redo(snapshot()); if (state) restore(state); };
$('undo').onclick = undo; $('redo').onclick = redo;

function restartPreview() {
  loopTime = 0; lastNow = null; dirty = true;
  loop.reset();
  revealStart = project.intro || reduceMotion ? null : performance.now();
}

// ── Accent colors follow the palette ──────────────────────────────────────
function hsl(hex) {
  const [r, g, b] = [1, 3, 5].map(k => parseInt(hex.slice(k, k + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const s = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return { s, l };
}
function setAccent(colors) {
  const root = document.documentElement.style;
  colors.forEach((color, k) => root.setProperty('--c' + k, color));
  const accent = colors.reduce((best, color) => {
    const { s, l } = hsl(color), score = s * (1 - Math.abs(l - .62));
    return score > best.score ? { color, score } : best;
  }, { color: colors[0], score: -1 }).color;
  root.setProperty('--accent', accent);
}

// ── Library ───────────────────────────────────────────────────────────────
const check = () => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 20 20'); svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', 'm5 10.5 3.2 3.2L15 6.8'); svg.append(path);
  return svg;
};
// In pick mode the next card becomes formula B instead of replacing A.
let pickingBlend = false;
const library = listbox($('templates'), { onSelect: id => (pickingBlend ? setBlend(id) : chooseTemplate(id)) });
let filterGroup;
function drawFilters() {
  const items = [{ value: '', label: t('filterAll') }, ...CATEGORIES.map(category => ({ value: category.id, label: categoryName(category) })),
    { value: 'story', label: t('filterStory') }].map(item => ({ ...item, className: 'chip' }));
  if (filterGroup) filterGroup.update(items, activeFilter);
  else filterGroup = radioGroup($('filters'), { items, value: activeFilter, label: t('filters'), onChange(value) { activeFilter = value; drawTemplates(); } });
  $('filters').setAttribute('aria-label', t('filters'));
}
function visibleTemplates() {
  const term = $('templateSearch').value.trim().toLowerCase();
  return ORDERED_TEMPLATES.filter(item => {
    const inFilter = !activeFilter || (activeFilter === 'story' ? hasStory(item.id) : item.category === activeFilter);
    if (!inFilter) return false;
    if (!term) return true;
    const haystack = [item.name, item.id, item.description, templateName(item), templateDescription(item)].join(' ').toLowerCase();
    return haystack.includes(term);
  });
}
function drawTemplates() {
  const visible = visibleTemplates();
  $('templateCount').textContent = visible.length + ' / ' + TEMPLATES.length;
  $('emptyTemplates').hidden = visible.length > 0;
  $('templates').setAttribute('aria-label', t('templatesLabel'));
  $('templates').replaceChildren(...visible.map(item => {
    const name = templateName(item), story = hasStory(item.id);
    return el('div', {
      class: 'card', role: 'option', id: 'tpl-' + item.id, 'data-value': item.id, tabindex: '-1',
      'aria-label': story ? name + ' · ' + t('storyBadge') : name, title: templateDescription(item),
    },
    el('img', { src: '/thumbs/' + item.id + '.webp', alt: '', loading: 'lazy', decoding: 'async', width: '240', height: '320' }),
    ...(story ? [el('span', { class: 'card-badge', 'aria-hidden': 'true' }, t('storyBadge'))] : []),
    el('span', { class: 'card-check', 'aria-hidden': 'true' }, check()),
    el('span', { class: 'card-slot', 'aria-hidden': 'true' }),
    el('span', { class: 'card-name', 'aria-hidden': 'true' }, name));
  }));
  library.select(project.custom ? null : project.templateId);
  markSlots();
}
/** With two formulas, the cards say which one is A and which is B. */
function markSlots() {
  for (const card of $('templates').querySelectorAll('.card')) {
    const slot = project.blend ? (card.dataset.value === project.templateId ? 'A' : card.dataset.value === project.blend.templateId ? 'B' : '') : '';
    card.querySelector('.card-slot').textContent = slot;
    card.classList.toggle('has-slot', !!slot);
  }
}
/** Bring the template grid into view: the library scrolls on wide screens, the page on phones. */
function revealTemplates() {
  const body = $('libraryBody'), head = $('templatesHead'), behavior = reduceMotion ? 'auto' : 'smooth';
  if (getComputedStyle(body).overflowY !== 'visible') {
    body.scrollTo({ top: body.scrollTop + head.getBoundingClientRect().top - body.getBoundingClientRect().top - 8, behavior });
  } else {
    window.scrollTo({ top: scrollY + head.getBoundingClientRect().top - $('panelTabs').getBoundingClientRect().bottom - 8, behavior });
  }
}
function setPicking(on) {
  pickingBlend = on;
  $('pickBanner').hidden = !on;
  $('library').classList.toggle('is-picking', on);
  if (on) {
    $('pickText').textContent = t('pickBlend', { name: templateName(template()) });
    if (getComputedStyle($('panelTabs')).display !== 'none') selectTab('templates');
    revealTemplates();
    $('templates').querySelector('[tabindex="0"]')?.focus({ preventScroll: true });
  }
}
$('pickCancel').onclick = () => setPicking(false);
function setBlend(id) {
  const next = TEMPLATE_BY_ID.get(id);
  if (!next) return;
  const blend = project.blend;
  commit({ ...project, blend: { templateId: id, params: defaultParams(next), mode: blend?.mode ?? 'morph', amount: blend?.amount ?? 1 } },
    'blend', { restart: true });
  setPicking(false);
  if (getComputedStyle($('panelTabs')).display !== 'none') selectTab('params');
}
function chooseTemplate(id) {
  if (!TEMPLATE_BY_ID.has(id) || (id === project.templateId && !project.custom)) return;
  const next = TEMPLATE_BY_ID.get(id);
  // Story mode only carries over between templates that have a script.
  commit({ ...project, templateId: id, custom: null, params: defaultProject(id).params, paletteId: next.palette, speed: 1,
    story: project.story && hasStory(id), camera: defaultCamera(id) }, 'template', { restart: true });
  library.reveal(id);
}
function stepTemplate(direction) {
  const list = visibleTemplates().length ? visibleTemplates() : ORDERED_TEMPLATES;
  const index = list.findIndex(item => item.id === project.templateId);
  chooseTemplate(list[(index + direction + list.length) % list.length].id);
}

// The search box filters the library by name; describing a picture is the creation box's job.
$('templateSearch').addEventListener('input', drawTemplates);
$('templateSearch').addEventListener('keydown', event => {
  if (event.key === 'ArrowDown') {
    const first = $('templates').querySelector('[role="option"]');
    if (first) { event.preventDefault(); first.tabIndex = 0; first.focus(); }
  }
});
$('finder').onsubmit = event => {
  event.preventDefault();
  const first = $('templates').querySelector('[role="option"]');
  if (first) { first.tabIndex = 0; first.focus(); }
};

// ── Creation box, ideas and the account behind AI generation ─────────────
const account = createAccount();
const aiSettings = createAiSettings({ account });
compose = createCompose({
  account, settings: aiSettings, getProject: () => project, undo,
  apply(next) { commit(next, null, { restart: true }); library.select(project.custom ? null : project.templateId); },
});

// ── Stage controls ────────────────────────────────────────────────────────
const modeGroup = radioGroup($('modeSwitch'), { items: [], value: 'free', onChange: mode => setStory(mode === 'story') });
const viewGroup = radioGroup($('viewSwitch'), {
  items: [{ value: '2d', label: '2D' }, { value: '3d', label: '3D' }], value: project.viewMode,
  onChange: mode => commit({ ...project, viewMode: mode }, 'view'),
});
// The length switch sits in the transport; phones show the copy in the Scene tab instead.
const durationOptions = {
  items: [{ value: 8, label: '8s' }, { value: 12, label: '12s' }], value: project.duration,
  onChange: duration => { commit({ ...project, duration }, 'duration'); loopTime = Math.min(loopTime, duration - .01); },
};
const durationGroup = radioGroup($('durationSwitch'), durationOptions);
const durationSceneGroup = radioGroup($('durationSwitchScene'), durationOptions);
function setStory(on) {
  // The script has four beats; 12 seconds gives each one room to read.
  const before = project.duration, duration = on && before < 12 ? 12 : before;
  commit({ ...project, story: on, duration }, 'story', { restart: true });
  if (duration !== before) toast(t('story12'));
}
function setTheater(on) {
  if (studio.classList.contains('is-theater') === on) return;
  const frame = $('frame'), before = frame.getBoundingClientRect();
  studio.classList.toggle('is-theater', on);
  document.body.classList.toggle('is-theater', on);
  $('theater').setAttribute('aria-pressed', String(on));
  $('theaterLabel').textContent = on ? t('theaterExit') : t('theater');
  modeGroup.refresh(); viewGroup.refresh(); durationGroup.refresh();
  // The frame grows from (or shrinks back to) where it was, instead of jumping.
  const after = frame.getBoundingClientRect();
  if (!reduceMotion && frame.animate && before.width && after.width) {
    const from = 'translate(' + (before.left - after.left) + 'px, ' + (before.top - after.top) + 'px) scale(' + before.width / after.width + ')';
    frame.animate([{ transform: from }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.22, 1, .36, 1)' });
  }
}
$('theater').onclick = () => setTheater(!studio.classList.contains('is-theater'));

function changeCamera(camera) {
  project = normalizeProject({ ...project, camera, autoRotate: false });
  dirty = true;
  loop.reset();
  syncCamera();
}
bindCameraControls(canvas, {
  getProject: () => project, getTime: () => loopTime * project.speed,
  onChange: changeCamera, onCommit: storeDraft, getDefault: () => defaultCamera(project.templateId),
});
$('cameraZoom').oninput = event => {
  changeCamera({ ...manualCamera(project, loopTime * project.speed), zoom: event.target.valueAsNumber });
};
$('cameraZoom').onchange = storeDraft;
$('autoRotate').onchange = event => {
  const autoRotate = event.target.checked, time = loopTime * project.speed;
  const camera = manualCamera(project, time);
  if (autoRotate) camera.yaw = wrapAngle(camera.yaw - time * AUTO_ROTATE_SPEED);
  commit({ ...project, camera, autoRotate }, 'autoRotate');
};
$('resetCamera').onclick = () => { changeCamera(defaultCamera(project.templateId)); storeDraft(); };

const play = $('play');
function syncPlayback() {
  play.setAttribute('aria-label', running ? t('pause') : t('play'));
  play.title = running ? t('pause') : t('play');
  stage.classList.toggle('is-paused', !running);
}
function togglePlay() { running = !running; lastNow = null; syncPlayback(); }
play.onclick = togglePlay;
$('restart').onclick = () => { running = true; restartPreview(); syncPlayback(); };
const scrub = $('scrub');
scrub.addEventListener('input', () => {
  loopTime = scrub.valueAsNumber / 1000 * project.duration;
  lastNow = null; dirty = true;
  setRangeFill(scrub);
});

const clock = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + (s % 60).toFixed(1).padStart(4, '0');
function updateTime() {
  $('timeNow').textContent = clock(loopTime);
  $('timeTotal').textContent = '00:' + String(project.duration).padStart(2, '0');
  if (document.activeElement !== scrub) {
    scrub.value = String(Math.round(loopTime / project.duration * 1000));
    setRangeFill(scrub);
  }
  scrub.setAttribute('aria-valuetext', clock(loopTime) + ' / ' + clock(project.duration));
}

// ── Inspector ─────────────────────────────────────────────────────────────
const paletteGroup = radioGroup($('palettes'), {
  items: [], value: project.paletteId,
  onChange: id => { commit({ ...project, paletteId: id }, 'palette'); loop.reset(); },
});
function drawPalettes() {
  paletteGroup.update(PALETTES.map(item => ({
    value: item.id, label: '', className: 'swatch', title: paletteName(item), ariaLabel: t('paletteLabel', { name: paletteName(item) }),
  })), project.paletteId);
  for (const button of $('palettes').querySelectorAll('.swatch')) {
    const colors = PALETTE_BY_ID.get(button.dataset.value).colors;
    button.style.setProperty('--swatch', 'conic-gradient(from 200deg, ' + [...colors, colors[0]].join(', ') + ')');
  }
}

let paramRows = new Map(), paramsFor = '';
const formatValue = (value, spec) => {
  const digits = Math.max(0, (String(spec.step).split('.')[1] ?? '').length);
  return value.toFixed(digits).replace('-', '−');
};
function buildParams(item) {
  const other = blendTemplateOf(project);
  paramsFor = item.id + '/' + (other?.id ?? '') + '/' + getLang();
  paramRows = new Map();
  const rows = slot => ([key, spec]) => {
    const owner = slot === 'B' ? other : item;
    const { name, symbol } = paramLabel(owner, key);
    const id = (slot === 'B' ? 'blend-param-' : 'param-') + key;
    const output = el('output', { class: 'slider-value', for: id });
    const input = el('input', { id, class: 'range', type: 'range', min: spec.min, max: spec.max, step: spec.step,
      'aria-label': symbol ? name + ' ' + symbol : name });
    const row = el('div', { class: 'slider' },
      el('label', { class: 'slider-label', for: id },
        el('span', { class: 'slider-name' }, name, ...(symbol ? [el('span', { class: 'slider-symbol' }, symbol)] : [])), output),
      input);
    input.addEventListener('input', () => changeParam(slot, key, input.valueAsNumber, row));
    paramRows.set(slot + key, { input, output, spec, row, slot, key });
    return row;
  };
  const heading = (slot, owner) => el('p', { class: 'slider-group' }, t('paramsOf', { slot, name: templateName(owner) }));
  $('parameters').replaceChildren(
    ...(other ? [heading('A', item)] : []), ...Object.entries(item.params).map(rows('A')),
    ...(other ? [heading('B', other), ...Object.entries(other.params).map(rows('B'))] : []));
}
/** The formula lines on the video and, with two formulas, the fuller lines on the card. */
const videoLines = state => (isFused(state) ? fusionFormula(state) : canvasFormula(templateOf(state), state.params, state.captionLang));
const cardLines = state => (isFused(state) ? fusionFormula(state, { full: true }) : videoLines(state));
const plainLines = (state, lang) => (isFused(state) ? fusionText(state, lang) : formulaText(templateOf(state), state.params, lang));
function changes(before, after) {
  const map = new Map();
  after.forEach((line, index) => { const ranges = changedRanges(before[index] ?? '', line); if (ranges.length) map.set(index, ranges); });
  return map;
}
let activeRowTimer;
function changeParam(slot, key, value, row) {
  const beforeVideo = videoLines(project), beforeCard = cardLines(project);
  const next = slot === 'B' ? { ...project, blend: { ...project.blend, params: { ...project.blend.params, [key]: value } } }
    : { ...project, params: { ...project.params, [key]: value } };
  commit(next, 'param-' + slot + key);
  const map = changes(beforeVideo, videoLines(project)), cardMap = changes(beforeCard, cardLines(project));
  if (map.size || cardMap.size) { highlight = { map, cardMap, until: performance.now() + HIGHLIGHT_MS }; drawCard(); }
  for (const { row: other } of paramRows.values()) other.classList.toggle('is-active', other === row);
  clearTimeout(activeRowTimer);
  activeRowTimer = setTimeout(() => row.classList.remove('is-active'), HIGHLIGHT_MS);
}
$('speed').addEventListener('input', event => commit({ ...project, speed: event.target.valueAsNumber }, 'speed'));
$('randomize').onclick = () => {
  const item = template(), params = {};
  for (const [key, spec] of Object.entries(item.params)) {
    params[key] = spec.min + spec.step * Math.floor(Math.random() * (Math.floor((spec.max - spec.min) / spec.step + 1e-6) + 1));
  }
  const themes = item.reference || item.indexed ? PALETTES.slice(0, 5) : PALETTES;
  const other = blendTemplateOf(project), blendParams = {};
  if (other) for (const [key, spec] of Object.entries(other.params)) {
    blendParams[key] = spec.min + spec.step * Math.floor(Math.random() * (Math.floor((spec.max - spec.min) / spec.step + 1e-6) + 1));
  }
  commit({ ...project, params, paletteId: themes[Math.floor(Math.random() * themes.length)].id,
    ...(other ? { blend: { ...project.blend, params: blendParams } } : {}) }, null);
  loop.reset();
};
$('reset').onclick = () => {
  stopMusic();
  const base = defaultProject(project.templateId);
  commit({ ...base, paletteId: template().palette, viewMode: project.viewMode, camera: project.camera, autoRotate: project.autoRotate,
    captionLang: project.captionLang, duration: project.duration }, null, { restart: true });
  source = null; syncAll(); storeDraft();
  toast(t('resetDone'), { label: t('undo'), run: undo });
};
$('copyFormula').onclick = () => copyText(plainLines(project, getLang()).join('\n'));
function drawCard() {
  card.draw({ lines: cardLines(project), colors: palette().colors,
    highlight: highlight && performance.now() < highlight.until ? highlight.cardMap ?? highlight.map : undefined,
    system: !isFused(project) && SYSTEMS.has(project.templateId) });
  $('formulaCard').setAttribute('aria-label', plainLines(project, project.captionLang).join('; '));
}

$('title').addEventListener('input', event => { commit({ ...project, title: event.target.value }, 'title'); void loadCanvasFonts(project.title); });
for (const [id, key] of [['showFormula', 'showFormula'], ['trails', 'trails'], ['introMotion', 'intro'], ['safeArea', 'safeArea']]) {
  $(id).onchange = event => { commit({ ...project, [key]: event.target.checked }, key, { restart: key === 'intro' }); loop.reset(); };
}
const motionGroup = radioGroup($('motionSwitch'), { items: [], value: project.motion, onChange: motion => commit({ ...project, motion }, 'motion') });
const canvasLangGroup = radioGroup($('canvasLangSwitch'), {
  items: [{ value: 'zh', label: '中文' }, { value: 'en', label: 'English' }], value: project.captionLang,
  onChange: captionLang => {
    // An untouched default title follows the on-screen language; a typed one stays.
    const title = isDefaultTitle(project.title) ? DEFAULT_TITLES[captionLang] : project.title;
    commit({ ...project, captionLang, title }, 'captionLang', { restart: project.story });
    void loadCanvasFonts(title);
  },
});
const styleGroup = radioGroup($('styleSwitch'), { items: [], value: project.style, onChange: style => { commit({ ...project, style }, 'style'); loop.reset(); } });

for (const track of MUSIC) $('music').append(el('option', { value: track.id }, track.name));
$('music').onchange = event => { stopMusic(); commit({ ...project, musicId: event.target.value }, 'music'); };
$('volume').addEventListener('input', event => { stopMusic(); commit({ ...project, volume: event.target.valueAsNumber }, 'volume'); });
function stopMusic() {
  musicPlayer?.stop(); musicPlayer = null;
  clearTimeout(musicTimer);
  $('previewMusic').textContent = t('listen');
}
$('previewMusic').onclick = async () => {
  if (musicPlayer) { stopMusic(); return; }
  try {
    if (!project.volume) { toast(t('raiseVolume')); return; }
    const player = musicPlayer = previewMusic(project);
    if (!player) return;
    $('previewMusic').textContent = t('stop');
    await player.ready;
    if (musicPlayer === player) musicTimer = setTimeout(stopMusic, 6000);
  } catch (error) { stopMusic(); toast(error.message || t('musicFailed')); }
};

// Tabs for the tablet and phone layouts.
const tabs = [...document.querySelectorAll('#panelTabs [role="tab"]')];
function selectTab(name, focus = false) {
  studio.dataset.tab = name;
  for (const tab of tabs) {
    const on = tab.dataset.tab === name;
    tab.setAttribute('aria-selected', String(on));
    tab.tabIndex = on ? 0 : -1;
    if (on && focus) tab.focus();
  }
  requestAnimationFrame(() => {
    drawCard();
    for (const group of [motionGroup, canvasLangGroup, styleGroup, paletteGroup, durationSceneGroup]) group.refresh();
  });
}
for (const tab of tabs) tab.onclick = () => selectTab(tab.dataset.tab);
$('panelTabs').addEventListener('keydown', event => {
  const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
  if (!step) return;
  event.preventDefault();
  const index = tabs.findIndex(tab => tab.dataset.tab === studio.dataset.tab);
  selectTab(tabs[(index + step + tabs.length) % tabs.length].dataset.tab, true);
});

// ── Sync every control from the project ───────────────────────────────────
function syncAll() {
  const item = template(), pal = palette(), lang = getLang(), spatial = project.viewMode === '3d';
  const story = STORIES[item.id];
  setAccent(pal.colors);
  if (paramsFor !== item.id + '/' + (blendTemplateOf(project)?.id ?? '') + '/' + lang) buildParams(item);
  for (const { input, output, spec, slot, key } of paramRows.values()) {
    const value = slot === 'B' ? project.blend.params[key] : project.params[key];
    input.value = value;
    output.textContent = formatValue(value, spec);
    setRangeFill(input);
  }
  $('speed').value = project.speed; $('speedValue').textContent = project.speed.toFixed(1) + '×'; setRangeFill($('speed'));
  paletteGroup.set(project.paletteId);
  $('paletteName').textContent = paletteName(pal);
  modeGroup.update([
    { value: 'free', label: t('modeFree') },
    { value: 'story', label: t('modeStory'), disabled: !story || isFused(project),
      title: !story ? t('modeStoryOff') : isFused(project) ? t('modeStoryFused') : null },
  ], project.story && story ? 'story' : 'free');
  $('modeSwitch').setAttribute('aria-label', t('modeLabel'));
  viewGroup.set(project.viewMode); $('viewSwitch').setAttribute('aria-label', t('viewLabel'));
  durationGroup.set(project.duration); $('durationSwitch').setAttribute('aria-label', t('durationLabel'));
  durationSceneGroup.set(project.duration);
  $('stageName').textContent = formulaNames(item, blendTemplateOf(project));
  canvas.setAttribute('aria-label', spatial ? t('canvas3d', { name: templateName(item) }) : t('canvas2d', { name: templateName(item), desc: templateDescription(item) }));
  library.select(project.custom ? null : project.templateId);
  if (document.activeElement !== $('title')) $('title').value = project.title;
  $('showFormula').checked = project.showFormula;
  $('trails').checked = project.trails;
  $('introMotion').checked = project.intro;
  motionGroup.update([
    { value: 'none', label: t('motionNone') }, { value: 'push', label: t('motionPush') }, { value: 'drift', label: t('motionDrift') },
  ], project.motion);
  canvasLangGroup.set(project.captionLang);
  $('storyInfo').hidden = !story;
  if (story) {
    $('storyName').textContent = story.copy[project.captionLang === 'en' ? 'en' : 'zh'].title;
    $('storyOrigin').textContent = t('storyOrigin', { text: story.copy[lang === 'en' ? 'en' : 'zh'].origin });
  }
  $('storyNote').hidden = !(project.story && story && spatial);
  const single = !isFused(project) && !project.custom;
  styleGroup.update([{ value: 'neon', label: t('styleNeon') },
    { value: 'classic', label: t('styleClassic'), disabled: !single, title: single ? null : t('styleClassicFused') }], project.style === 'classic' ? 'classic' : 'neon');
  $('styleCopy').textContent = project.style === 'classic' ? t('styleClassicCopy') : t('styleNeonCopy');
  $('safeAreaToggle').hidden = project.style !== 'classic';
  $('safeArea').checked = project.safeArea;
  $('music').value = project.musicId;
  for (const option of $('music').options) option.textContent = musicName(MUSIC.find(track => track.id === option.value));
  $('volume').value = project.volume; $('volumeValue').textContent = project.volume + '%'; setRangeFill($('volume'));
  $('previewMusic').disabled = $('volume').disabled = project.musicId === 'none';
  $('musicDescription').textContent = musicDescription(MUSIC.find(track => track.id === project.musicId));
  syncCamera();
  $('remixAttribution').hidden = !source;
  $('remixAttribution').replaceChildren();
  if (source) {
    const link = el('a', { href: workPath(source.id) }, source.name);
    link.onclick = event => { event.preventDefault(); navigate(workPath(source.id)); };
    $('remixAttribution').append(t('remixOf') + ' ', link);
  }
  $('undo').disabled = !history.canUndo; $('redo').disabled = !history.canRedo;
  syncFusion();
  compose?.sync(project);
  updateTime();
  drawCard();
}
function syncCamera() {
  const spatial = project.viewMode === '3d';
  $('cameraControls').hidden = !spatial;
  $('autoRotate').checked = project.autoRotate;
  $('cameraZoom').value = project.camera.zoom; setRangeFill($('cameraZoom'));
  $('cameraZoomValue').textContent = Math.round(project.camera.zoom * 100) + '%';
  stage.classList.toggle('is-3d', spatial);
}

// ── Fusion: a second formula and symmetric copies ─────────────────────────
const blendModeGroup = radioGroup($('blendMode'), {
  items: [], value: 'morph', label: t('blendMode'),
  onChange: mode => commit({ ...project, blend: { ...project.blend, mode } }, 'blendMode', { restart: true }),
});
$('addBlend').onclick = () => setPicking(true);
$('changeBlend').onclick = () => setPicking(true);
$('removeBlend').onclick = () => { commit({ ...project, blend: null }, null, { restart: true }); $('addBlend').focus(); };
$('swapBlend').onclick = () => {
  const blend = project.blend;
  const { custom: customB, ...restB } = blend;
  commit({ ...project, templateId: blend.templateId, custom: customB ?? null, params: blend.params,
    blend: { ...restB, templateId: project.templateId, params: project.params, ...(project.custom ? { custom: project.custom } : {}) },
    camera: defaultCamera(blend.templateId) }, null, { restart: true });
};
$('blendAmount').addEventListener('input', event => commit({ ...project, blend: { ...project.blend, amount: event.target.valueAsNumber } }, 'blendAmount'));
function stepSymmetry(direction) {
  const { min, max } = SYMMETRY_RANGE, now = project.symmetry;
  const next = direction > 0 ? (now ? Math.min(max, now + 1) : min) : (now > min ? now - 1 : 0);
  if (next !== now) commit({ ...project, symmetry: next, mirror: next ? project.mirror : false }, 'symmetry', { restart: true });
}
$('symmetryDown').onclick = () => stepSymmetry(-1);
$('symmetryUp').onclick = () => stepSymmetry(1);
$('mirror').onchange = event => commit({ ...project, mirror: event.target.checked }, 'mirror');
function syncFusion() {
  const blend = project.blend, other = blendTemplateOf(project), classic = project.style === 'classic';
  $('addBlend').hidden = !!blend;
  $('blendPair').hidden = $('blendControls').hidden = !blend;
  if (blend) {
    $('blendNameA').textContent = templateName(template());
    $('blendNameB').textContent = templateName(other);
    blendModeGroup.update(BLEND_MODES.map(mode => ({ value: mode, label: t(mode === 'morph' ? 'blendMorph' : 'blendOverlay') })), blend.mode);
    $('blendModeNote').textContent = t(blend.mode === 'morph' ? 'blendMorphNote' : 'blendOverlayNote');
    $('blendAmount').value = blend.amount; setRangeFill($('blendAmount'));
    $('blendAmountValue').textContent = Math.round(blend.amount * 100) + '%';
    $('blendAmount').closest('.slider').hidden = blend.mode !== 'morph';
  }
  $('symmetryValue').textContent = project.symmetry ? '× ' + project.symmetry : t('symmetryOff');
  $('mirrorToggle').hidden = !project.symmetry;
  $('mirror').checked = project.mirror;
  // The classic style draws one formula: its fusion controls are off.
  for (const control of $('fusion').querySelectorAll('button, input')) control.disabled = classic;
  if (!classic) { $('symmetryDown').disabled = !project.symmetry; $('symmetryUp').disabled = project.symmetry >= SYMMETRY_RANGE.max; }
  $('fusionNote').hidden = !classic;
  $('fusionNote').textContent = t('fusionClassic');
  if (pickingBlend) $('pickText').textContent = t('pickBlend', { name: templateName(template()) });
  markSlots();
}

// ── Language ──────────────────────────────────────────────────────────────
const langGroup = radioGroup($('langSwitch'), {
  items: [{ value: 'zh', label: '中' }, { value: 'en', label: 'EN', ariaLabel: 'English' }], value: getLang(),
  onChange: setLang,
});
// Phones show one button that names the other language, in that language.
const langToggle = $('langToggle');
langToggle.onclick = () => setLang(getLang() === 'en' ? 'zh' : 'en');
function syncLangToggle() {
  const other = getLang() === 'en' ? { code: 'zh-CN', short: '中', name: '中文' } : { code: 'en', short: 'EN', name: 'English' };
  langToggle.textContent = other.short; langToggle.lang = other.code;
  langToggle.setAttribute('aria-label', other.name); langToggle.title = other.name;
}
// Phones: undo and redo sit in the stage bar, since the top bar has no room for them.
const phone = matchMedia('(max-width: 719px)'), historyTools = $('undo').parentElement;
function placeHistoryTools() {
  if (phone.matches) $('theater').before(historyTools); else $('langSwitch').before(historyTools);
  // "Keep talking" sits under the stage; on phones the stage has no room, so it opens the Create tab.
  if (phone.matches) $('libraryBody').prepend($('revise')); else $('stage').querySelector('.transport').after($('revise'));
}
phone.addEventListener('change', placeHistoryTools);
placeHistoryTools();
function relabel() {
  applyI18n();
  $('langSwitch').setAttribute('aria-label', t('uiLanguage'));
  langGroup.set(getLang());
  syncLangToggle();
  drawFilters(); drawTemplates(); drawPalettes(); syncAll(); syncPlayback();
  $('theaterLabel').textContent = studio.classList.contains('is-theater') ? t('theaterExit') : t('theater');
  $('previewMusic').textContent = musicPlayer ? t('stop') : t('listen');
  storeDraft();
}
// Switching language opens the other URL; the draft goes with it.
onLangChange((next, { leaving } = {}) => {
  clearTimeout(draftTimer); storeDraft();
  if (!leaving) { relabel(); community.relabel(); }
});

// A visitor whose browser asks for the other language gets one quiet offer.
const LANG_HINT_KEY = 'formula-vitae:lang-hint';
(() => {
  let chosen = null, dismissed = false;
  try { chosen = localStorage.getItem('formula-vitae:lang'); dismissed = localStorage.getItem(LANG_HINT_KEY) === '1'; } catch { /* private mode */ }
  const wants = /^zh\b/i.test(navigator.language || '') ? 'zh' : 'en';
  if (chosen || dismissed || wants === getLang()) return;
  const bar = $('langHint');
  bar.hidden = false;
  $('langHintGo').onclick = () => setLang(wants);
  $('langHintClose').onclick = () => { bar.hidden = true; try { localStorage.setItem(LANG_HINT_KEY, '1'); } catch { /* private mode */ } };
})();

// Space and the arrow keys belong to the studio only while it is on screen.
let studioInView = true;
if (typeof IntersectionObserver === 'function') {
  new IntersectionObserver(([entry]) => { studioInView = entry.intersectionRatio > .35; }, { threshold: [0, .35, .7, 1] }).observe(studio);
}

// ── Keyboard ──────────────────────────────────────────────────────────────
const typing = node => node && (node.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(node.tagName)) && !(node.tagName === 'INPUT' && node.type === 'range');
document.addEventListener('keydown', event => {
  if (document.querySelector('dialog[open]')) return;
  const mod = event.metaKey || event.ctrlKey, key = event.key.toLowerCase();
  if (event.key === 'Escape' && studio.classList.contains('is-theater')) { setTheater(false); $('theater').focus(); return; }
  if (event.key === 'Escape' && pickingBlend) { setPicking(false); $('addBlend').hidden ? $('changeBlend').focus() : $('addBlend').focus(); return; }
  // Below the studio the page reads like a page: Space and the arrows scroll it.
  if (view !== 'studio' || typing(event.target) || !studioInView) return;
  if (mod && key === 'z') { event.preventDefault(); if (event.shiftKey) redo(); else undo(); return; }
  if (mod && key === 'y') { event.preventDefault(); redo(); return; }
  if (mod || event.altKey) return;
  const target = event.target, onControl = target !== document.body && target !== canvas && target !== stage;
  if ((key === ' ' && !onControl) || key === 'k') { event.preventDefault(); togglePlay(); return; }
  if (key === 'r') { running = true; restartPreview(); syncPlayback(); return; }
  if (key === 'f') { setTheater(!studio.classList.contains('is-theater')); return; }
  if (key === '?') { $('helpDialog').showModal(); return; }
  const arrows = { arrowleft: -1, arrowright: 1 };
  if (arrows[key] && !onControl && !(target === canvas && project.viewMode === '3d')) { event.preventDefault(); stepTemplate(arrows[key]); }
});
$('openHelp').onclick = () => $('helpDialog').showModal();
// Mac keyboards show ⌘ and ⇧; everywhere else the shortcut reads Ctrl and Shift.
const mac = /mac|iphone|ipad/i.test(navigator.userAgentData?.platform || navigator.platform || '');
const keyCaps = mac ? { keysUndo: ['⌘', 'Z'], keysRedo: ['⇧', '⌘', 'Z'] } : { keysUndo: ['Ctrl', 'Z'], keysRedo: ['Ctrl', 'Shift', 'Z'] };
for (const [id, caps] of Object.entries(keyCaps)) $(id).replaceChildren(...caps.map(cap => el('kbd', {}, cap)));

// ── Export, still, dialogs ────────────────────────────────────────────────
function fileName(title, extension) {
  const safe = title.trim().replace(/[<>:"/\\|?*]+/g, '').replace(/^[.\s]+|[.\s]+$/g, '');
  return (safe || templateName(template())) + '.' + extension;
}
$('screenshot').onclick = async () => {
  const dialog = $('shotDialog'), status = $('shotStatus'), output = $('shotOutput'), title = project.title;
  output.hidden = true;
  status.textContent = t('shotWorking');
  dialog.showModal();
  try {
    const blob = await canvasSnapshot(canvas);
    if (!dialog.open) return;
    const url = URL.createObjectURL(blob), download = $('shotDownload');
    $('shotPreview').src = download.href = url;
    download.download = fileName(title, 'png');
    if (shotUrl) URL.revokeObjectURL(shotUrl);
    shotUrl = url;
    status.textContent = t('shotDone');
    output.hidden = false;
    download.focus();
  } catch (error) { status.textContent = error.message || t('shotFailed'); }
};

const exportDialog = $('exportDialog');
let lastExportState;
exportDialog.addEventListener('close', () => { exportController?.abort(); $('exportPreview').pause(); });
$('exportAction').onclick = () => exportDialog.close();
$('exportVideo').onclick = async () => {
  if (exportController) return;
  stopMusic();
  const selection = normalizeProject(project);
  if (selection.viewMode === '3d' && selection.autoRotate) selection.camera = manualCamera(selection, loopTime * selection.speed);
  const controller = exportController = new AbortController();
  const progress = $('exportProgress'), status = $('exportStatus'), output = $('exportOutput');
  const preview = $('exportPreview'), download = $('exportDownload'), action = $('exportAction');
  lastNow = null; lastExportState = '';
  progress.hidden = false; progress.value = 0;
  status.textContent = t('exportPreparing');
  output.hidden = true;
  action.textContent = t('cancelRecording');
  exportDialog.showModal();
  const recordingCanvas = el('canvas', { width: 720, height: 1280 });
  const recorder = createLoopRenderer(recordingCanvas);
  const duration = selection.duration;
  try {
    const blob = await recordVideo({
      canvas: recordingCanvas, project: selection, signal: controller.signal,
      draw: seconds => recorder.draw(selection, Math.min(seconds, duration - 1e-3), { duration, exporting: true }),
      onProgress: ({ phase, elapsed, remaining }) => {
        progress.value = elapsed / duration;
        const message = phase === 'recording' ? t('exportRecording', { s: Math.ceil(remaining) })
          : phase === 'finalizing' ? t('exportFinalizing') : t('exportPreparing');
        if (message !== lastExportState) status.textContent = lastExportState = message;
      },
    });
    if (controller.signal.aborted) return;
    const url = URL.createObjectURL(blob);
    const extension = blob.type.includes('mp4') ? 'mp4' : 'webm';
    preview.src = url;
    download.href = url;
    download.download = fileName(selection.title, extension);
    download.textContent = t('download', { ext: extension.toUpperCase() });
    if (exportUrl) URL.revokeObjectURL(exportUrl);
    exportUrl = url;
    $('exportMeta').textContent = t('exportMeta', { d: duration });
    status.textContent = t('exportDone');
    output.hidden = false;
    download.focus();
  } catch (error) {
    if (!controller.signal.aborted) status.textContent = error.message || t('exportFailed');
  } finally {
    progress.hidden = true;
    action.textContent = t('close');
    exportController = null;
    lastNow = null; dirty = true;
  }
};
for (const button of document.querySelectorAll('[data-close]')) button.onclick = () => button.closest('dialog').close();

// ── Animation loop ────────────────────────────────────────────────────────
function tick(now) {
  if (view === 'studio' && !exportController) {
    const dt = lastNow === null || !running ? 0 : Math.min(.05, (now - lastNow) / 1000);
    lastNow = now;
    const duration = project.duration;
    loopTime = (loopTime + dt) % duration;
    const lit = highlight && now < highlight.until;
    if (highlight && !lit) { highlight = null; dirty = true; drawCard(); }
    const reveal = revealStart === null ? 1 : easeOut((now - revealStart) / SWITCH_REVEAL_MS);
    if (reveal >= 1) revealStart = null;
    // Phones draw 3D at 30 fps to stay smooth and cool.
    const skip = coarse && project.viewMode === '3d' && running && !dirty && frameCount++ % 2;
    if ((running || dirty || reveal < 1) && !skip) {
      loop.draw(project, loopTime, { duration, intro: true, reveal, highlight: lit ? highlight.map : undefined });
      dirty = false;
      updateTime();
    }
  }
  requestAnimationFrame(tick);
}

// ── The formula directory below the studio ────────────────────────────────
// Its cards are plain links (?t=lorenz) for search engines and new tabs; a
// normal click opens the template here and brings the studio back into view.
function showStudio() {
  window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  canvas.focus({ preventScroll: true });
}
for (const link of document.querySelectorAll('.dir-card[data-template]')) {
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    chooseTemplate(link.dataset.template);
    showStudio();
  });
}
$('homeCta')?.addEventListener('click', event => { event.preventDefault(); showStudio(); });
function openRequestedTemplate() {
  const params = new URLSearchParams(location.search), id = params.get('t');
  if (!id) return;
  if (TEMPLATE_BY_ID.has(id)) chooseTemplate(id);
  params.delete('t');
  const query = params.toString();
  window.history.replaceState(null, '', location.pathname + (query ? '?' + query : '') + location.hash);
}

// ── Start ─────────────────────────────────────────────────────────────────
onFontsChange(() => { dirty = true; drawCard(); });
void loadCanvasFonts(project.title + '数学生命讲解');
new ResizeObserver(() => drawCard()).observe($('formulaCard'));
relabel();
syncPlayback();
applyRoute();
openRequestedTemplate();
if (draftBackedUp) { storeDraft(); $('draftStatus').textContent = t('draftRestored'); }
else storeDraft();
restartPreview();
requestAnimationFrame(tick);
