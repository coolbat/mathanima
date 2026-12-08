// The two pictures people search for most: the heart curve and a Christmas
// tree. Both are defined once in 3D world space (see worldPattern); the 2D
// template is a fixed view of the same world.
//
// Loop-safe timing: the heart beats b/60 times a second with b a multiple of
// 15, and the tree's motions repeat every 4 seconds or every third of a turn,
// so 8 and 12 second clips start and end on the same frame at speed 1.
import { worldPattern } from './patterns-spectacle.js';

const { PI, sin, cos, sqrt, floor, max } = Math;
const TAU = 2 * PI;
const N = 18_000;
const G1 = .61803398875, G2 = .41421356237, G3 = .75487766625;
const frac = x => x - floor(x);
const control = (label, min, max, step, value) => ({ label, min, max, step, value });
const f = value => String(Math.round(value * 1000) / 1000);
const hide = out => { out[0] = NaN; out[1] = NaN; out[2] = NaN; out[3] = 0; return out; };
const tone = index => (index + .5) / 6;

// ── Beating heart ──────────────────────────────────────────────────────────
// The classic heart curve x = 16 sin³θ, y = 13 cos θ − 5 cos 2θ − 2 cos 3θ − cos 4θ.
// Points sit on the curve, fill it (densest near the edge, like the popular
// "beating heart" code) and drift outward as a halo once per beat.
const EDGE = 6_300, FILL = 8_100, HALO = N - EDGE - FILL;
export function heartCurve(theta, out = [0, 0]) {
  const s = sin(theta);
  out[0] = 16 * s * s * s;
  out[1] = 13 * cos(theta) - 5 * cos(2 * theta) - 2 * cos(3 * theta) - cos(4 * theta);
  return out;
}
/** Beats per second for the 心率 slider (beats per minute). */
const beatRate = p => p.b / 60;
/** The heart's scale at time t: one sharp pulse per beat. */
export const heartScale = (t, p) => 1 + p.a * sin(PI * beatRate(p) * t) ** 8;
// A hashed u scatters the fill; a quasi-random u lines the points up into arcs.
const hash = i => frac(sin(i * 12.9898 + 78.233) * 43758.5453);
const fillRadius = i => (1 - hash(i)) ** .18;
function heartColor(i) {
  if (i < EDGE) return 4 + (i % 2);
  if (i < EDGE + FILL) return fillRadius(i) < .78 ? 1 : 0;
  return 2 + (i % 2);
}
const heartScratch = [0, 0];
function heartWorld(i, t, p, out) {
  const theta = TAU * frac(i * G1), u = frac(i * G2), w = frac(i * G3);
  const [hx, hy] = heartCurve(theta, heartScratch);
  const k = heartScale(t, p);
  let rho, z;
  if (i < EDGE) {
    rho = 1 + .012 * (u - .5);
    z = .05 * (w - .5);
  } else if (i < EDGE + FILL) {
    rho = fillRadius(i);
    // A rounded, pillow-like body in 3D: thickest in the middle.
    z = .7 * (w - .5) * sqrt(max(0, 1 - rho * rho)) * 1.6;
  } else {
    rho = 1.04 + .42 * p.c * frac(u + beatRate(p) * t);
    z = .35 * (w - .5);
  }
  out[0] = k * rho * hx / 17;
  out[1] = -k * rho * (hy + 2.6) / 17;
  out[2] = k * z;
  out[3] = tone(heartColor(i));
  return out;
}

// ── Christmas tree ─────────────────────────────────────────────────────────
// Needles are the sunflower model (θ = n·137.5°, distance √n) wrapped onto a
// tiered cone; three garlands spiral up it with chasing lights; a star turns
// on top and snow falls through it.
const NEEDLES = 10_000, STRAND = 1_800, GARLAND = 3 * STRAND, STAR = 600, SNOW = N - NEEDLES - GARLAND - STAR;
const GOLDEN = PI * (3 - sqrt(5));
/** Tree radius at distance s (0 at the top, 1 at the base) with b tiers. */
export const treeRadius = (s, p) => .62 * s * (.75 + .5 * frac(p.b * s));
const treeY = s => -1 + 1.94 * s;
// The tree leans gently in the wind, the top most, once every 4 seconds.
const sway = (s, t) => .035 * (1 - s) ** 2 * sin(TAU * t / 4);
function treeColor(i) {
  if (i < NEEDLES) return i % 13 === 0 ? [0, 1, 5][floor(i / 13) % 3] : 3;
  // Bulbs change color along each strand, so a third of a turn leaves the picture unchanged.
  if (i < NEEDLES + GARLAND) return [0, 1, 5][floor(((i - NEEDLES) % STRAND) / 36) % 3];
  if (i < NEEDLES + GARLAND + STAR) return 2;
  return 4;
}
function treeWorld(i, t, p, out) {
  out[3] = tone(treeColor(i));
  if (i < NEEDLES) {
    const s = sqrt((i + .5) / NEEDLES), theta = i * GOLDEN, r = treeRadius(s, p) * (.86 + .14 * frac(i * G3));
    out[0] = r * cos(theta) + sway(s, t); out[1] = treeY(s); out[2] = r * sin(theta);
    return out;
  }
  if (i < NEEDLES + GARLAND) {
    const j = i - NEEDLES, k = floor(j / STRAND), m = j % STRAND, s = m / (STRAND - 1);
    // Chasing lights: gaps run along each strand, one step every 2 seconds.
    if (frac(m / 36 - t / 2) > .78) return hide(out);
    const phi = TAU * (p.a * s + k / 3) + PI * t / 6, r = treeRadius(s, p) * 1.05 + .012;
    out[0] = r * cos(phi) + sway(s, t); out[1] = treeY(s); out[2] = r * sin(phi);
    return out;
  }
  if (i < NEEDLES + GARLAND + STAR) {
    // A five-pointed star turning about the trunk; it looks the same after half a turn (4 s).
    const j = i - NEEDLES - GARLAND, edge = floor(j / (STAR / 10)), a = (j % (STAR / 10)) / (STAR / 10);
    const radius = e => (e % 2 ? .052 : .13), angle = e => -PI / 2 + e * PI / 5;
    const x0 = radius(edge) * cos(angle(edge)), y0 = radius(edge) * sin(angle(edge));
    const x1 = radius(edge + 1) * cos(angle(edge + 1)), y1 = radius(edge + 1) * sin(angle(edge + 1));
    const x = x0 + (x1 - x0) * a, y = y0 + (y1 - y0) * a, spin = PI * t / 4;
    out[0] = x * cos(spin) + sway(0, t); out[1] = -1.1 + y; out[2] = x * sin(spin);
    return out;
  }
  const j = i - NEEDLES - GARLAND - STAR;
  if (j >= Math.round(p.c * SNOW)) return hide(out);
  const u = frac(j * G1), v = frac(j * G2), w = frac(j * G3), fall = frac(v + t / 4);
  out[0] = 1.9 * (u - .5) + .03 * sin(TAU * (3 * fall + u));
  out[1] = -1.22 + 2.3 * fall;
  out[2] = 1.6 * (w - .5);
  return out;
}

export const POPULAR_PATTERNS = [
  worldPattern({
    id: 'heart', name: '跳动的爱心', category: 'geometry', palette: 'rose', band: false, dot: 1.55,
    description: '经典的心形曲线 x = 16 sin³θ，一万八千个点填满它，跟着心跳一收一放。',
    params: { a: control('心跳', 0, .3, .01, .12), b: control('心率', 60, 120, 15, 60), c: control('光晕', 0, 1, .05, .6) },
    view: { yaw: 0, pitch: 0 }, world: heartWorld, fitQuantile: .02, colorOf: heartColor,
    formula: p => {
      const rate = beatRate(p) === 1 ? '' : f(beatRate(p));
      return [
        'x = 16 sin³θ,  y = 13 cos θ − 5 cos 2θ − 2 cos 3θ − cos 4θ',
        '(X, Y) = k·ρ·(x, y),  k = 1 + ' + f(p.a) + ' sin⁸(' + rate + 'πt)',
        '内部 ρ = (1 − u)^0.18，光晕 ρ = 1.04 + ' + f(.42 * p.c) + '·{u + ' + rate + 't}',
      ];
    },
  }),
  worldPattern({
    id: 'christmas-tree', name: '圣诞树', category: 'botany', palette: 'spectrum', band: false, dot: 1.5,
    description: '向日葵的黄金角种子卷成一个圆锥，就是一棵树；三条灯串绕着它盘旋，雪从树间落下。',
    params: { a: control('灯串圈数', 2, 8, .5, 5), b: control('层数', 3, 7, 1, 5), c: control('雪量', 0, 1, .05, .6) },
    view: { yaw: 0, pitch: -.2 }, world: treeWorld, colorOf: treeColor,
    formula: p => [
      '针叶 θₙ = n·137.5°,  sₙ = √(n/N)',
      'r = 0.62s(0.75 + 0.5·{' + p.b + 's})',
      '灯串 φ = 2π(' + f(p.a) + 's + k/3) + πt/6',
      '雪 y = {v + t/4}，' + Math.round(p.c * SNOW) + ' 片',
    ],
  }),
];
