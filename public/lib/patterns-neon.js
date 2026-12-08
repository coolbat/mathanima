// Patterns made for the neon style: glowing trajectories, a dotted surface with
// axes, a feather of curling barbs, a creature built with the grid technique of
// formula art (x = i, y = i / W fed through k, e, d, q) and a mesh jellyfish.
// The creature formulas are original to this project.
import { worldPattern } from './patterns-spectacle.js';

const { PI, sin, cos, sqrt, floor, abs, cosh, sinh, min, max } = Math;
const TAU = 2 * PI;
const N = 18_000, BAND = N / 6;
const control = (label, min, max, step, value) => ({ label, min, max, step, value });
const frac = x => x - floor(x);

// ── Rössler attractor ──────────────────────────────────────────────────────
const ROSSLER_STEPS = 40_000, ROSSLER_DT = .01, ROSSLER_RATE = 90;
const rosslerCache = new Map();
let rosslerLast;
export function rosslerTrajectory(a, b, c) {
  if (rosslerLast && rosslerLast.a === a && rosslerLast.b === b && rosslerLast.c === c) return rosslerLast.path;
  const key = a + '/' + b + '/' + c;
  let path = rosslerCache.get(key);
  if (!path) {
    path = new Float32Array(3 * ROSSLER_STEPS);
    const d = (x, y, z) => [-y - z, x + a * y, b + z * (x - c)];
    let x = 1, y = 1, z = 0;
    const h = ROSSLER_DT;
    for (let n = -3000; n < ROSSLER_STEPS; n++) {
      const k1 = d(x, y, z);
      const k2 = d(x + h / 2 * k1[0], y + h / 2 * k1[1], z + h / 2 * k1[2]);
      const k3 = d(x + h / 2 * k2[0], y + h / 2 * k2[1], z + h / 2 * k2[2]);
      const k4 = d(x + h * k3[0], y + h * k3[1], z + h * k3[2]);
      x += h / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
      y += h / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
      z += h / 6 * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]);
      if (n >= 0) { path[3 * n] = x; path[3 * n + 1] = y; path[3 * n + 2] = z; }
    }
    if (rosslerCache.size > 8) rosslerCache.clear();
    rosslerCache.set(key, path);
  }
  rosslerLast = { a, b, c, path };
  return path;
}
function rosslerWorld(i, t, p, out) {
  const path = rosslerTrajectory(p.a, p.b, p.c);
  // Six trajectories, each a line ending at a moving head.
  const g = floor(i / BAND), k = i % BAND;
  let at = (g * ROSSLER_STEPS / 6 + ROSSLER_RATE * t - 1.4 * k) % ROSSLER_STEPS;
  if (at < 0) at += ROSSLER_STEPS;
  // Where the stored trajectory wraps from its end to its start, skip one point
  // so the line breaks instead of jumping across the picture.
  if (k > 0 && at + 1.4 >= ROSSLER_STEPS) { out[0] = out[1] = out[2] = NaN; out[3] = 0; return out; }
  const n0 = floor(at), n1 = (n0 + 1) % ROSSLER_STEPS, s = at - n0;
  const lerp = o => path[3 * n0 + o] + s * (path[3 * n1 + o] - path[3 * n0 + o]);
  out[0] = lerp(0); out[1] = .8 * lerp(2); out[2] = lerp(1); out[3] = (g + .5) / 6;
  return out;
}

// ── Breather surface ───────────────────────────────────────────────────────
const BREATHER_ROWS = 150, BREATHER_COLS = N / BREATHER_ROWS;
export function breatherPoint(u, v, a, out) {
  const r = 1 - a * a, w = sqrt(r), d = a * ((w * cosh(a * u)) ** 2 + (a * sin(w * v)) ** 2);
  out[0] = -u + 2 * r * cosh(a * u) * sinh(a * u) / d;
  out[1] = 2 * w * cosh(a * u) * (-w * cos(v) * cos(w * v) - sin(v) * sin(w * v)) / d;
  out[2] = 2 * w * cosh(a * u) * (-w * sin(v) * cos(w * v) + cos(v) * sin(w * v)) / d;
  return out;
}
function breatherWorld(i, t, p, out) {
  const row = i % BREATHER_ROWS, col = floor(i / BREATHER_ROWS);
  const span = p.b, vSpan = 37.4;
  // Points drift along u, so the surface seems to breathe while it turns.
  const u = -span + 2 * span * frac((row + .5) / BREATHER_ROWS + .02 * p.c * t);
  const v = -vSpan + 2 * vSpan * (col + .5) / BREATHER_COLS;
  breatherPoint(u, v, p.a, out);
  out[3] = frac(col * .61803398875 + .1) * .999;
  return out;
}

// ── Feather ────────────────────────────────────────────────────────────────
// Barbs grow from both sides of a swaying shaft. Each barb is integrated step
// by step, turning more and more towards its tip, so it sweeps out and curls.
const SHAFT = 400, BARBS = 130, BARB_POINTS = 90, FEATHER_N = SHAFT + BARBS * BARB_POINTS;
let featherFrame;
function featherLayout(t, p) {
  if (featherFrame && featherFrame.t === t && featherFrame.p === p) return featherFrame;
  const X = new Float64Array(FEATHER_N), Y = new Float64Array(FEATHER_N);
  const shaftAt = s => [200 + 22 * p.c * sin(1.7 * s - .7 * t) * s, 676 - 590 * s];
  for (let i = 0; i < SHAFT; i++) [X[i], Y[i]] = shaftAt(i / (SHAFT - 1));
  for (let b = 0; b < BARBS; b++) {
    const s = .03 + .95 * (b + .5) / BARBS, side = b % 2 ? 1 : -1;
    let [x, y] = shaftAt(s);
    // Vane outline: wide in the middle, with a few lobes where barbs separate.
    const vane = sin(PI * s ** .8) ** .9 * (.82 + .18 * sin(23 * s + 2) * sin(7 * s));
    const length = 200 * vane, step = length / (BARB_POINTS - 1);
    // φ is the barb's elevation above horizontal: it leaves the shaft rising,
    // then turns ever faster towards its tip until it curls down and back.
    let phi = 1.05 - .5 * s;
    const turn = p.a * (2.4 + .8 * sin(5 * s + .8 * t)) / BARB_POINTS;
    for (let k = 0; k < BARB_POINTS; k++) {
      const i = SHAFT + b * BARB_POINTS + k, a = k / (BARB_POINTS - 1);
      X[i] = x; Y[i] = y;
      phi -= turn * (.3 + 3 * a * a) + p.b * .025 * sin(9 * a - 1.6 * t + 13 * s);
      x += side * step * cos(phi); y -= step * sin(phi);
    }
  }
  featherFrame = { t, p, X, Y };
  return featherFrame;
}
function featherPoint(i, t, p) {
  const frame = featherLayout(t, p);
  return [frame.X[i], frame.Y[i]];
}

// ── Formula creatures ──────────────────────────────────────────────────────
// Consecutive i trace one strand: x = i, y = i / W (the grid technique of
// formula art). Constants are original to this project.
const KELP_W = 190;
function kelp(i, t, p) {
  const x = i, y = i / KELP_W, e = y / 7 - 13;
  const k = (5 + p.a * sin(1.7 * y - t)) * cos(x / 29), d = sqrt(k * k + e * e);
  const q = 2.6 * sin(1.3 * k) + .25 / k + sin(y / 27) * k * (6 + 3 * sin(7 * e - 2 * d + 2 * t)) * p.b;
  const c = d - t;
  return [q + 28 * p.c * cos(c) + 200, 640 - q * sin(c) - 42 * d];
}

// A jellyfish bell woven from rings and meridians, trailing tentacles.
const RINGS = 34, MERIDIANS = 44, TENTACLES = 14;
const BELL_RINGS = 6800, BELL_MERIDIANS = 7600, TENTACLE_POINTS = N - BELL_RINGS - BELL_MERIDIANS;
function bell(s, phi, t, p, out) {
  const pulse = 1 + .13 * p.a * sin(2 * t - 2.4 * s);
  const r = (sin(s * PI / 2) + .3 * s ** 4) * pulse * (1 + .06 * sin(6 * phi + 2 * s - t));
  out[0] = r * cos(phi); out[2] = r * sin(phi);
  out[1] = -.85 * cos(s * PI / 2) / pulse ** .5 + .12 * s * sin(3 * phi - t);
  return out;
}
function meshJellyWorld(i, t, p, out) {
  if (i < BELL_RINGS) {
    const per = BELL_RINGS / RINGS, ring = floor(i / per), a = (i % per) / per;
    bell((ring + 1) / RINGS, TAU * a + .15 * t, t, p, out);
    out[3] = .12 + .2 * ring / RINGS;
  } else if (i < BELL_RINGS + BELL_MERIDIANS) {
    const j = i - BELL_RINGS, per = BELL_MERIDIANS / MERIDIANS, line = floor(j / per), a = (j % per) / (per - 1);
    bell(a, TAU * line / MERIDIANS + .15 * t, t, p, out);
    out[3] = .45 + .2 * a;
  } else {
    const j = i - BELL_RINGS - BELL_MERIDIANS, per = TENTACLE_POINTS / TENTACLES, k = floor(j / per), a = (j % per) / (per - 1);
    const phi = TAU * (k + .5) / TENTACLES + .15 * t;
    bell(1, phi, t, p, out);
    const sway = .22 * p.c * a * sin(5 * a - 2.2 * t + k);
    out[0] = out[0] * (1 - .35 * a) + sway * cos(phi + PI / 2);
    out[2] = out[2] * (1 - .35 * a) + sway * sin(phi + PI / 2);
    out[1] += 2.1 * p.b * a;
    out[3] = .75 + .24 * a;
  }
  return out;
}

const f = value => String(Math.round(value * 1000) / 1000);

export const NEON_PATTERNS = [
  worldPattern({
    id: 'rossler', name: '无限趋近', category: 'geometry', palette: 'ember', band: true, lines: true, fade: true,
    description: '六条轨道在同一个吸引子上无限靠近，却永远不会相交，转出漩涡又翻折下坠。',
    params: { a: control('a 旋涡', .1, .3, .01, .2), b: control('b 抬升', .1, .6, .02, .2), c: control('c 折叠', 4, 8, .1, 5.7) },
    view: { yaw: .55, pitch: -.62 }, world: rosslerWorld,
    formula: p => ['dx/dt = −y − z', 'dy/dt = x + ' + f(p.a) + 'y', 'dz/dt = ' + f(p.b) + ' + z(x − ' + f(p.c) + ')'],
  }),
  worldPattern({
    id: 'breather', name: '呼吸曲面', category: 'geometry', palette: 'spectrum', band: false, axes: true, dot: 1.6,
    description: '孤立波方程的「呼吸子」解画成的曲面，一圈圈卷起又展开，像一颗会呼吸的星。',
    params: { a: control('呼吸参数 a', .3, .6, .02, .4), b: control('u 范围', 6, 14, .5, 13), c: control('流动', 0, 1, .05, .5) },
    view: { yaw: .7, pitch: -.38 }, world: breatherWorld,
    formula: p => [
      'a = ' + f(p.a) + ',  u ∈ [−' + p.b + ', ' + p.b + '],  v ∈ [−37.4, 37.4],  流速 ' + f(.02 * p.c),
      'r = 1 − a²,  w = √r,  d = a((w cosh(au))² + (a sin(wv))²)',
      'x = −u + 2r cosh(au) sinh(au) / d',
      'y = 2w cosh(au)(−w cos v cos(wv) − sin v sin(wv)) / d',
      'z = 2w cosh(au)(−w sin v cos(wv) + cos v sin(wv)) / d',
    ],
  }),
  {
    id: 'feather', name: '流光羽', category: 'life', palette: 'spectrum', indexed: true, complex: true, n: FEATHER_N, band: true, dot: 1.35,
    description: '一百三十根羽枝从羽轴两侧长出，越往末端转得越急，卷成一片流光的羽毛。',
    params: { a: control('卷曲', .4, 2, .05, 1.35), b: control('波纹', 0, 1, .05, .5), c: control('摆动', 0, 1, .05, .5) },
    indexedPoint: featherPoint,
    formula: p => [
      '羽轴: (x, y) = (200 + ' + f(22 * p.c) + 's·sin(1.7s − 0.7t),  676 − 590s)',
      '羽枝长 L = 200·sin(πs^0.8)^0.9·(0.82 + 0.18 sin(23s + 2) sin 7s)',
      '每一步: φ ← φ − ' + f(p.a) + '(2.4 + 0.8 sin(5s + 0.8t))(0.3 + 3a²)/' + BARB_POINTS,
      BARBS + ' 根羽枝 × ' + BARB_POINTS + ' 个点，波纹 ' + f(.025 * p.b) + ' sin(9a − 1.6t + 13s)',
    ],
  },
  {
    id: 'creature-kelp', name: '海神须', category: 'life', palette: 'spectrum', indexed: true, complex: true, n: 12_000, band: false, dot: 1.75,
    description: '一万两千个点按顺序连成上百根发丝，从同一根脊柱上飘散、卷曲。',
    params: { a: control('扭动 a', 1, 4, .1, 2.5), b: control('张开 b', .5, 1.3, .05, 1), c: control('摆幅 c', .4, 1.4, .05, 1) },
    strand: i => floor(i / KELP_W), indexedPoint: kelp,
    formula: p => [
      'x = i,  y = i/190,  e = y/7 − 13',
      'k = (5 + ' + f(p.a) + ' sin(1.7y − t)) cos(x/29),  d = √(k² + e²)',
      'q = 2.6 sin(1.3k) + 0.25/k + ' + f(p.b) + ' sin(y/27)·k·(6 + 3 sin(7e − 2d + 2t))',
      'X = q + ' + f(28 * p.c) + ' cos(d − t) + 200,  Y = 640 − q sin(d − t) − 42d',
    ],
  },
  worldPattern({
    id: 'mesh-jelly', name: '网纹水母', category: 'life', palette: 'ocean', band: false, dot: 1.45,
    description: '三十四道环线和四十四道经线织成会呼吸的伞，十四根触须在身后飘荡。',
    params: { a: control('脉动 a', 0, 1.5, .05, .9), b: control('触须长 b', .3, 1.2, .05, .8), c: control('摆动 c', 0, 1.5, .05, .9) },
    view: { yaw: .45, pitch: -.42 }, world: meshJellyWorld,
    formula: p => [
      '伞面: r(s, φ) = (sin(πs/2) + 0.3s⁴)·P·(1 + 0.06 sin(6φ + 2s − t))',
      'y = −0.85 cos(πs/2) / √P,  P = 1 + ' + f(.13 * p.a) + ' sin(2t − 2.4s)',
      '触须: y += ' + f(2.1 * p.b) + 'a,  横摆 ' + f(.22 * p.c) + 'a·sin(5a − 2.2t + k)',
      RINGS + ' 道环线 × ' + MERIDIANS + ' 道经线 + ' + TENTACLES + ' 根触须',
    ],
  }),
];
