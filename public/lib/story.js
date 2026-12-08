// Formula stories: a scripted short-video timeline that names the rule, builds
// the picture step by step, changes one number, then gives the origin and a
// question for the comments. Facts in `origin` are cited in docs/stories.md.
import { GOLDEN_ANGLE_DEGREES, seedCenter } from './templates.js';
import { collatzPath } from './patterns-original.js';

const { PI, sin, cos, round, max, min } = Math;
const TAU = 2 * PI;
export const smooth = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
const span = (x, a, b) => smooth((x - a) / (b - a));
const fixed1 = x => String(Math.round(x * 10) / 10).replace('-', '−');

// Fractions of the video. Growth continues past 1 so moving machines keep moving.
export const BEATS = Object.freeze({ grow: .42, sweepIn: [.5, .66], sweepOut: [.74, .8], end: .8 });
const growEase = power => q => q < 1 ? q ** power : 1 + (q - 1);

export const STORIES = {
  seedhead: {
    fixed: { b: 0 },
    sweep: { b: (137.142857 - GOLDEN_ANGLE_DEGREES) * PI / 180 },
    growth: growEase(3),
    total: p => p.a,
    // Start close up on the first seeds, then pull back as the head fills in.
    zoom: ({ count, params }) => Math.min(4, Math.max(1, .62 / Math.sqrt(count / params.a))),
    law(p, lang, { count }) {
      const angle = fixed1(GOLDEN_ANGLE_DEGREES + p.b * 180 / PI);
      return ['θ = n × ' + angle + '°', 'r = c·√n   ·   n = ' + count];
    },
    guides({ t, params, count }) {
      if (count > 14) return [];
      const alpha = 1 - smooth((count - 8) / 6), k = count - 1;
      if (k < 1) return [];
      const [x1, y1] = seedCenter(k, t, params), [x0, y0] = seedCenter(k - 1, t, params);
      return [
        { points: [0, 0, x0, y0], alpha: alpha * .45, width: 1.5 },
        { points: [0, 0, x1, y1], alpha, width: 2.5, label: '+137.5°', at: [x1 * 1.18, y1 * 1.18 + .02] },
      ];
    },
    copy: {
      zh: {
        title: '黄金角 · 向日葵模型',
        hook: '每颗新种子，只比上一颗多转 137.5°',
        sweep: '只差 0.4°，种子排成 21 条直线，空隙出现了',
        origin: 'Vogel 向日葵模型 · 1979',
        question: '为什么偏偏是 137.5°？',
      },
      en: {
        title: 'GOLDEN ANGLE · SUNFLOWER MODEL',
        hook: 'Each new seed turns 137.5° past the last one',
        sweep: 'Off by 0.4°: the seeds line up in 21 rows and gaps open',
        origin: "Vogel's sunflower model, 1979",
        question: 'Why exactly 137.5°?',
      },
    },
  },

  'times-circle': {
    fixed: { a: 2, c: 0 },
    sweep: { a: 3 },
    growth: growEase(2),
    total: p => p.b,
    law(p, lang, { count }) {
      return ['k → ' + fixed1(p.a) + 'k  (mod ' + p.b + ')', lang === 'en' ? 'line ' + count : '第 ' + count + ' 条线'];
    },
    guides({ params, count }) {
      if (count > 40) return [];
      const k = count - 1, m = params.a, a1 = TAU * k / params.b, a2 = TAU * m * k / params.b;
      const alpha = 1 - smooth((count - 24) / 16);
      return [{
        points: [.95 * sin(a1), .95 * cos(a1), .95 * sin(a2), .95 * cos(a2)], alpha, width: 2.5,
        label: k + ' → ' + round(m * k), at: [1.1 * sin(a1), 1.1 * cos(a1)],
      }];
    },
    copy: {
      zh: {
        title: '倍数圆环 · 心脏线',
        hook: p => '圆上 ' + p.b + ' 个点：第 k 个连向第 2k 个',
        sweep: '把 ×2 改成 ×3，心形变成两瓣的肾形线',
        origin: '心脏线（cardioid）· 1741 年得名',
        question: p => p.b + ' 个点里，×' + (p.b + 2) + ' 会画出什么？',
      },
      en: {
        title: 'TIMES TABLE CIRCLE · CARDIOID',
        hook: p => p.b + ' dots on a circle. Join dot k to dot 2k.',
        sweep: 'Change ×2 to ×3 and the heart becomes a nephroid',
        origin: 'The cardioid, named in 1741',
        question: p => 'With ' + p.b + ' dots, what does ×' + (p.b + 2) + ' draw?',
      },
    },
  },

  collatz: {
    fixed: {},
    sweep: {},
    growth: growEase(1.6),
    total: p => p.c,
    law(p, lang, { count }) {
      return lang === 'en'
        ? ['n → n/2  or  3n + 1', count + ' numbers drawn']
        : ['n → n/2  或  3n + 1', '已画 ' + count + ' 个数'];
    },
    guides({ t, params, progress }) {
      const alpha = span(progress, .5, .55) - span(progress, .77, .8);
      if (alpha <= 0) return [];
      const points = collatzPath(27, t, params);
      if (points.length < 4) return [];
      return [{ points, alpha, width: 2.5, label: '27', at: [points.at(-2) + .05, points.at(-1)] }];
    },
    copy: {
      zh: {
        title: '考拉兹猜想 · 冰雹数',
        hook: '任选一个数：偶数减半，奇数乘 3 加 1',
        sweep: '27 要走 111 步才回到 1，中途冲到 9232',
        origin: '考拉兹猜想 · 1937 · 珊瑚画法源自 Edmund Harriss',
        question: '每个数都会回到 1 吗？至今没人能证明',
      },
      en: {
        title: 'COLLATZ CONJECTURE',
        hook: 'Pick a number. Even: halve it. Odd: triple it and add 1.',
        sweep: '27 takes 111 steps to reach 1, peaking at 9232',
        origin: 'Collatz conjecture, 1937 · coral drawing after Edmund Harriss',
        question: 'Does every number reach 1? Nobody has proved it.',
      },
    },
  },

  epicycles: {
    fixed: { a: 6, b: -4 },
    sweep: { a: 4, b: -2 },
    growth: growEase(1),
    total: () => 1,
    law(p, lang) {
      return [(lang === 'en' ? 'speeds 1 : ' : '转速 1 : ') + fixed1(p.a) + ' : ' + fixed1(p.b), 'z(θ) = Σ rₖ·e^(iωₖθ)'];
    },
    copy: {
      zh: {
        title: '本轮 · 傅里叶级数',
        hook: '三个圆首尾相接，各转各的',
        sweep: '转速改成 1 : 4 : −2，五瓣变成三瓣',
        origin: '古代天文学的「本轮」· 傅里叶级数',
        question: '要多少个圆，才能画出你的名字？',
      },
      en: {
        title: 'EPICYCLES · FOURIER SERIES',
        hook: 'Three chained circles, each spinning at its own speed',
        sweep: 'Speeds 1 : 4 : −2 turn five petals into three',
        origin: 'Epicycles of ancient astronomy · Fourier series',
        question: 'How many circles would it take to draw your name?',
      },
    },
  },
};

export const hasStory = templateId => Object.hasOwn(STORIES, templateId);

/** Parameters, beat and caption opacity at `progress` (0–1) through the video. */
export function storyFrame(story, progress, params) {
  const base = { ...params, ...story.fixed };
  const sweep = span(progress, ...BEATS.sweepIn) - span(progress, ...BEATS.sweepOut);
  const current = { ...base };
  for (const [key, target] of Object.entries(story.sweep)) current[key] = base[key] + (target - base[key]) * sweep;
  current.reveal = story.growth(progress / BEATS.grow);
  const total = story.total(current);
  const count = min(total, max(1, round(min(1, current.reveal) * total)));
  return {
    progress, base, params: current, count, sweep,
    captions: {
      hook: 1 - span(progress, .47, .5),
      sweep: span(progress, .5, .53) - span(progress, .77, .8),
      end: span(progress, .8, .84),
    },
  };
}

export function storyText(value, params) {
  return typeof value === 'function' ? value(params) : value;
}
