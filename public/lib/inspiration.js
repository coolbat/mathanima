// Local matching: turns a description into ideas without any AI, by keywords.
// It backs the creation box when AI generation is off or the visitor is not
// signed in, and stands in for the AI in local development (src/mock-ai.js).
import { TEMPLATES, TEMPLATE_BY_ID, CATEGORIES } from './templates.js';
import { TEMPLATE_EN, CATEGORY_EN } from './i18n-templates.js';
import { normalizeProject } from './project.js';
import { toControls } from './ideas.js';

const motif = [
  ['christmas-tree', /圣诞|christmas|xmas/iu], ['heart', /爱心|心形|跳动的心|心跳|表白|heart|love/iu],
  ['black-hole', /黑洞|black hole/iu], ['galaxy-collision', /碰撞|并合|collid|merg/iu],
  ['lorenz', /洛伦兹|混沌|蝴蝶效应|lorenz|chaos/iu], ['hopf', /霍普夫|纤维|hopf|fibration/iu],
  ['barnsley-fern', /分形蕨|蕨|fern/iu],
  ['mandala', /曼陀罗|万花筒|mandala|kaleidoscope/iu], ['binary-vortex', /双生|双星|binary/iu],
  ['celestial-engine', /天穹|星仪|天体仪|orrery/iu], ['phoenix', /凤凰|phoenix/iu],
  ['anemone', /海葵|anemone/iu], ['lotus-mandala', /分形莲|莲华|fractal lotus/iu],
  ['dragon', /龙|dragon/iu], ['jellyfish', /水母|jellyfish/iu],
  ['butterfly', /蝴蝶|蝶|butterfly/iu], ['galaxy', /星云|星系|galaxy|nebula/iu],
  ['manta', /蝠鲼|manta/iu], ['dandelion', /蒲公英|dandelion/iu], ['lotus', /莲|荷花|lotus/iu],
  ['nautilus', /鹦鹉螺|海螺|贝壳|nautilus|shell/iu], ['feather', /羽毛|feather/iu],
  ['shoal', /鱼群|鱼|fish|shoal/iu], ['aurora', /极光|aurora/iu], ['supernova', /超新星|爆炸|烟花|supernova|firework/iu],
];
const groups = [
  ['botany', /花|树|藤|叶|植物|flower|tree|botan|petal|leaf/iu],
  ['cosmos', /星|宇宙|月|轨道|太空|space|star|orbit|planet/iu],
  ['geometry', /曲线|几何|图形|圆|方|摆|geometr|curve|wave|line/iu],
  ['life', /动物|海|生命|游动|翅|animal|ocean|sea|swim|wing/iu],
];
const tones = [
  ['ocean', /深海|海蓝|蓝色|蓝|blue|ocean/iu], ['ember', /金色|熔金|暖色|金黄|金|火|gold|warm|fire/iu],
  ['orchid', /紫|lavender|purple|violet/iu], ['jade', /绿|青瓷|green|jade/iu],
  ['rose', /粉|玫瑰|pink|rose/iu], ['lunar', /白|银|黑白|white|silver|monochrome/iu],
  ['aurora', /极光|赛博|aurora|cyber/iu], ['spectrum', /彩虹|霓虹|rainbow|neon/iu],
];
const SLOW = /缓|慢|静|轻|slow|calm|gentle/iu, FAST = /快|激烈|狂|fast|rapid|wild/iu;
const CHAOS = /混沌|吸引子|轨迹|奇异|chaos|chaotic|attractor|strange/iu;
const SYMMETRIC = /对称|万花筒|曼陀罗|镜像|symmetr|kaleidoscope|mandala|mirror/iu;
// Attractors the local matcher offers for chaotic descriptions, with a display name per language.
const ATTRACTOR_NAMES = {
  aizawa: ['Aizawa 吸引子', 'Aizawa attractor'], thomas: ['Thomas 吸引子', 'Thomas attractor'],
  halvorsen: ['Halvorsen 吸引子', 'Halvorsen attractor'], rossler: ['Rössler 吸引子', 'Rössler attractor'],
  clifford: ['Clifford 吸引子', 'Clifford attractor'], dejong: ['de Jong 吸引子', 'de Jong attractor'],
};
const COPY = {
  zh: {
    keyword: '「{word}」对应公式库里的{name}', group: '从{group}类里挑了{name}', random: '随手挑了{name}，不满意可以再来一组',
    morph: '粒子从{a}走到{b}，再走回来', kaleido: '{n} 份旋转对称加镜像，像万花筒', kaleidoTitle: '{a} · 万花筒',
    attractor: '{name}：一条永不重复的轨迹', alternative: '同一类的另一个公式：{name}',
  },
  en: {
    keyword: '“{word}” matches {name} in the library', group: 'Picked {name} from {group}', random: 'A random pick: {name}. Ask for another set if it misses.',
    morph: 'Particles travel from {a} to {b} and back', kaleido: '{n} rotated copies plus a mirror, like a kaleidoscope', kaleidoTitle: '{a} kaleidoscope',
    attractor: 'The {name}: one path that never repeats', alternative: 'Another formula from the same family: {name}',
  },
};
const fill = (text, vars) => text.replace(/\{(\w+)\}/g, (match, key) => String(vars[key] ?? match));
const nameOf = (template, lang) => (lang === 'en' ? TEMPLATE_EN[template.id]?.[0] ?? template.name : template.name);
const groupName = (id, lang) => (lang === 'en' ? CATEGORY_EN[id] ?? id : CATEGORIES.find(c => c.id === id)?.name ?? id);
function hashText(text) {
  return Array.from(text).reduce((hash, char) => (Math.imul(hash, 33) ^ char.codePointAt(0)) >>> 0, 5381);
}
/** The library formula a description points at, and why. */
function pick(prompt, hash) {
  const lower = prompt.toLowerCase();
  const explicit = TEMPLATES.find(item => (item.name.length > 1 && prompt.includes(item.name))
    || (TEMPLATE_EN[item.id]?.[0]?.length > 3 && lower.includes(TEMPLATE_EN[item.id][0].toLowerCase())));
  if (explicit) return { template: explicit, word: prompt.includes(explicit.name) ? explicit.name : TEMPLATE_EN[explicit.id][0] };
  for (const [id, pattern] of motif) {
    const found = pattern.exec(prompt);
    if (found) return { template: TEMPLATE_BY_ID.get(id), word: found[0] };
  }
  const group = groups.find(([, pattern]) => pattern.test(prompt))?.[0];
  const pool = group ? TEMPLATES.filter(item => item.category === group) : TEMPLATES;
  return { template: pool[hash % pool.length], group };
}
/** Small, repeatable nudges of each slider so the same words give the same picture. */
function nudged(template, hash) {
  const params = {};
  for (const [index, [key, spec]] of Object.entries(template.params).entries()) {
    const shift = ((hash >>> (index * 5)) % 5) - 2;
    params[key] = Math.min(spec.max, Math.max(spec.min, spec.value + shift * spec.step));
  }
  return params;
}
export function matchInspiration(prompt, project) {
  const hash = hashText(prompt), { template } = pick(prompt, hash);
  const paletteId = tones.find(([, pattern]) => pattern.test(prompt))?.[0] ?? template.palette;
  const speed = SLOW.test(prompt) ? .6 : FAST.test(prompt) ? 1.6 : 1;
  return normalizeProject({ ...project, templateId: template.id, paletteId, params: nudged(template, hash), speed });
}

/**
 * Four ideas for a description (see ideas.js): the matching formula, it fused
 * with a relative, a kaleidoscope or an attractor, and another formula of the
 * same family. `batch` gives a different set for the same words.
 */
export function localIdeas(prompt, { batch = 0, lang = 'zh' } = {}) {
  const copy = COPY[lang === 'en' ? 'en' : 'zh'], name = template => nameOf(template, lang);
  const base = hashText(prompt), hash = (base + Math.imul(batch, 2654435761)) >>> 0;
  const first = pick(prompt, base);
  // Later sets move on from the first match to its relatives.
  const family = TEMPLATES.filter(item => item.category === first.template.category && item.id !== first.template.id);
  const main = batch === 0 ? first.template : family[(hash >>> 3) % family.length] ?? first.template;
  const others = family.filter(item => item.id !== main.id);
  const partner = others[(hash >>> 7) % others.length] ?? TEMPLATES[(hash >>> 7) % TEMPLATES.length];
  const alternative = others.filter(item => item.id !== partner.id)[(hash >>> 11) % Math.max(1, others.length - 1)] ?? partner;
  const palette = tones.find(([, pattern]) => pattern.test(prompt))?.[0];
  const speed = SLOW.test(prompt) ? .22 : FAST.test(prompt) ? .78 : .45;
  const shared = { speed };
  const controls = template => toControls(template.params, nudged(template, hash));
  const why = main === first.template
    ? (first.word ? fill(copy.keyword, { word: first.word, name: name(main) })
      : first.group ? fill(copy.group, { group: groupName(first.group, lang), name: name(main) }) : fill(copy.random, { name: name(main) }))
    : fill(copy.alternative, { name: name(main) });
  const ideas = [{ kind: 'template', title: name(main), why, template: main.id, controls: controls(main), palette: palette ?? main.palette, ...shared }];
  const pair = name(main) + ' × ' + name(partner);
  ideas.push({ kind: 'fusion', title: Array.from(pair).length <= 24 ? pair : name(main), why: fill(copy.morph, { a: name(main), b: name(partner) }),
    template: main.id, controls: controls(main), second: partner.id, blend: 'morph', amount: 1, palette: palette ?? main.palette, ...shared });
  if (CHAOS.test(prompt) && !SYMMETRIC.test(prompt)) {
    const systems = Object.keys(ATTRACTOR_NAMES), system = systems[(hash >>> 5) % systems.length];
    const title = ATTRACTOR_NAMES[system][lang === 'en' ? 1 : 0];
    ideas.push({ kind: 'formula', title, why: fill(copy.attractor, { name: title }), formula: { kind: 'attractor', name: title, system },
      palette: palette ?? 'ember', ...shared });
  } else {
    const n = 5 + ((hash >>> 9) % 4);
    ideas.push({ kind: 'fusion', title: fill(copy.kaleidoTitle, { a: name(main) }), why: fill(copy.kaleido, { n }),
      template: main.id, controls: controls(main), symmetry: n, mirror: true, palette: palette ?? 'spectrum', ...shared });
  }
  ideas.push({ kind: 'template', title: name(alternative), why: fill(copy.alternative, { name: name(alternative) }),
    template: alternative.id, controls: controls(alternative), palette: palette ?? alternative.palette, ...shared });
  return ideas;
}
