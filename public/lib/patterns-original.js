// Original compositions built on well-known, nameable rules. Each pattern is
// written for the formula-story mode: the rule is one sentence, a single
// parameter visibly reshapes it, and an optional `p.reveal` (0–1, set only by
// the story timeline) builds the picture step by step.
const { PI, sin, cos, floor, max, round } = Math;
const TAU = 2 * PI;
const f = x => String(Math.round(x * 1000) / 1000);
const slider = (label, min, max, step, value) => ({ label, min, max, step, value });
const revealed = (p, total) => p.reveal === undefined ? total : Math.min(total, max(1, round(p.reveal * total)));

// Collatz coral: every value visited by the starts 2…COLLATZ_MAX becomes one
// node of a single tree rooted at 1 (its parent is the next Collatz value).
// Nodes are ordered by the smallest start that reaches them, so the nodes for
// starts ≤ N are always a prefix and each edge is drawn exactly once.
const COLLATZ_MAX = 2001;
const nodeOf = new Map([[1, 0]]);
const value = [1], parent = [-1], firstStart = [1];
for (let n = 2; n <= COLLATZ_MAX; n++) {
  const fresh = [];
  for (let x = n; !nodeOf.has(x); x = x % 2 ? 3 * x + 1 : x / 2) { nodeOf.set(x, -1); fresh.push(x); }
  for (const x of fresh) { nodeOf.set(x, value.length); value.push(x); firstStart.push(n); }
}
for (let i = 1; i < value.length; i++) {
  const x = value[i];
  parent[i] = nodeOf.get(x % 2 ? 3 * x + 1 : x / 2);
}
const nodeCount = value.length;
const prefix = new Int32Array(COLLATZ_MAX + 2); // nodes reached by starts ≤ n
for (let i = 0, n = 1; n <= COLLATZ_MAX + 1; n++) {
  while (i < nodeCount && firstStart[i] <= n) i++;
  prefix[n] = i;
}
// Root-first order (each parent before its children) and depth from 1.
const depthOf = new Int32Array(nodeCount);
const order = Array.from({ length: nodeCount }, (_, i) => i);
for (const i of order) {
  let d = 0;
  for (let j = i; j > 0; j = parent[j]) d++;
  depthOf[i] = d;
}
order.sort((a, b) => depthOf[a] - depthOf[b]);
const nodeX = new Float64Array(nodeCount), nodeY = new Float64Array(nodeCount), heading = new Float64Array(nodeCount);
const collatzFrame = { key: '', fitKey: '', scale: 1, cx: 0, cy: 0, depth: 1 };

function layoutCollatz(t, p, count) {
  const even = p.a * PI / 180, odd = -p.b * PI / 180;
  let minX = 0, maxX = 0, minY = 0, maxY = 0, depth = 1;
  nodeX[0] = 0; nodeY[0] = 0; heading[0] = -PI / 2;
  for (const i of order) {
    if (i === 0 || i >= count) continue;
    const up = parent[i], d = depthOf[i];
    // A small, slowly varying bend accumulates towards the tips like seaweed.
    const h = heading[up] + (value[i] % 2 ? odd : even) + .004 * sin(.8 * t - .05 * d);
    heading[i] = h; nodeX[i] = nodeX[up] + cos(h); nodeY[i] = nodeY[up] + sin(h);
    minX = Math.min(minX, nodeX[i]); maxX = Math.max(maxX, nodeX[i]);
    minY = Math.min(minY, nodeY[i]); maxY = Math.max(maxY, nodeY[i]);
    depth = max(depth, d);
  }
  return { minX, maxX, minY, maxY, depth };
}

function collatzLayout(t, p) {
  const count = prefix[p.c + 1], fitKey = p.a + '/' + p.b + '/' + p.c;
  if (collatzFrame.fitKey !== fitKey) {
    // Fit once per parameter set (at t = 0) so the sway never rescales the picture.
    const b = layoutCollatz(0, p, count);
    Object.assign(collatzFrame, {
      fitKey, key: '', depth: b.depth, count,
      scale: Math.min(1.7 / Math.max(1, b.maxX - b.minX), 1.86 / Math.max(1, b.maxY - b.minY)),
      cx: (b.minX + b.maxX) / 2, cy: (b.minY + b.maxY) / 2,
    });
  }
  const key = t + '/' + fitKey;
  if (collatzFrame.key !== key) { layoutCollatz(t, p, count); collatzFrame.key = key; }
  return collatzFrame;
}

/** Normalized [x0, y0, x1, y1, …] from 1 to n along the drawn coral. */
export function collatzPath(n, t, p) {
  const index = nodeOf.get(n);
  if (index === undefined || index >= prefix[p.c + 1]) return [];
  const frame = collatzLayout(t, p), out = [];
  for (let i = index; i >= 0; i = parent[i]) {
    out.unshift((nodeX[i] - frame.cx) * frame.scale, (nodeY[i] - frame.cy) * frame.scale);
  }
  return out;
}

export const ORIGINAL_PATTERNS = [
  {
    id: 'times-circle', name: '倍数圆环', category: 'geometry', palette: 'spectrum',
    description: '圆上第 k 个点连向第 m·k 个点，上百根直线的包络里浮现心形。',
    params: { a: slider('倍数 m', 2, 9, .1, 2), b: slider('点数 N', 40, 240, 10, 120), c: slider('漂移', 0, .6, .05, .1) },
    formula: p => [
      'P(k) = (sin 2πk/N, cos 2πk/N),  N = ' + p.b,
      'm = ' + f(p.a) + ' + ' + f(p.c) + ' sin(0.3t)',
      '连线: P(k) → P(m·k mod N)',
    ],
    point(u, v, w, t, p, out) {
      if (u > .94) {
        const a = TAU * (u - .94) / .06;
        out[0] = .95 * sin(a); out[1] = .95 * cos(a); out[2] = .99;
        return;
      }
      // Position along the chord comes from the same coordinate as the chord
      // index, which spreads it evenly instead of clumping into dashes.
      // Story growth spends every chord particle on the chords drawn so far.
      const N = p.b, q = u / .94 * Math.min(N, revealed(p, N)), k = floor(q);
      const m = p.a + p.c * sin(.3 * t), a1 = TAU * k / N, a2 = TAU * m * k / N, s = q - k;
      out[0] = .95 * ((1 - s) * sin(a1) + s * sin(a2)) + .004 * (w - .5);
      // Point 0 sits at the bottom so the cardioid reads as an upright heart.
      out[1] = .95 * ((1 - s) * cos(a1) + s * cos(a2));
      out[2] = .83 * k / N + .1 * s;
    },
  },
  {
    id: 'collatz', name: '考拉兹海藻', category: 'botany', palette: 'jade',
    description: '每个数按「偶数减半、奇数乘三加一」走回 1，倒着画出的路径长成一丛海藻。',
    params: { a: slider('偶数转角', 4, 16, 1, 8), b: slider('奇数转角', 8, 26, 1, 16), c: slider('数字个数', 100, 2000, 100, 1000) },
    formula: p => [
      'n 为偶数: n → n/2；n 为奇数: n → 3n + 1，直到 1',
      '从 1 倒着走回 n：偶数左转 ' + p.a + '°，奇数右转 ' + p.b + '°',
      'n = 2 … ' + (p.c + 1) + '，每一步前进一格',
    ],
    point(u, v, w, t, p, out) {
      const frame = collatzLayout(t, p), shown = prefix[revealed(p, p.c) + 1];
      // Each particle sits on one tree edge, child → parent.
      const q = 1 + u * (Math.min(frame.count, shown) - 1), i = floor(q), s = q - i;
      const up = parent[i];
      const x = nodeX[i] + s * (nodeX[up] - nodeX[i]), y = nodeY[i] + s * (nodeY[up] - nodeY[i]);
      out[0] = (x - frame.cx) * frame.scale + .004 * (w - .5);
      out[1] = (y - frame.cy) * frame.scale;
      out[2] = Math.min(.98, (depthOf[i] - s) / frame.depth);
    },
  },
  {
    id: 'epicycles', name: '本轮星轨', category: 'cosmos', palette: 'aurora',
    description: '三个圆首尾相接、各转各的，最外圈的笔尖描出一条闭合星轨。',
    params: { a: slider('二轮转速', 2, 9, 1, 6), b: slider('三轮转速', -9, -2, 1, -4), c: slider('轮径比', .2, .7, .05, .45) },
    formula: p => [
      'z(θ) = e^(iθ) + ' + f(p.c) + '·e^(' + p.a + 'iθ) + ' + f(.8 * p.c * p.c) + '·e^(' + p.b + 'iθ)',
      '三个圆首尾相接，转速 1 : ' + p.a + ' : ' + p.b,
      '笔尖 θ = 0.35t，转满一圈后曲线闭合',
    ],
    point(u, v, w, t, p, out) {
      const r2 = p.c * (1 + .05 * sin(.5 * t)), r3 = .8 * p.c * p.c;
      const scale = .9 / (1 + p.c + r3), turn = -PI / 2 + .03 * t;
      const tip = p.reveal === undefined ? .35 * t : TAU * p.reveal;
      let x, y, tone;
      if (u < .8) {
        const theta = TAU * u / .8 * (p.reveal === undefined ? 1 : Math.min(1, p.reveal));
        x = cos(theta) + r2 * cos(p.a * theta) + r3 * cos(p.b * theta);
        y = sin(theta) + r2 * sin(p.a * theta) + r3 * sin(p.b * theta);
        x += .012 * (w - .5); tone = .83 * theta / TAU;
      } else {
        const c1x = cos(tip), c1y = sin(tip);
        const c2x = c1x + r2 * cos(p.a * tip), c2y = c1y + r2 * sin(p.a * tip);
        const c3x = c2x + r3 * cos(p.b * tip), c3y = c2y + r3 * sin(p.b * tip);
        tone = .97;
        if (u < .94) {
          const ring = floor((u - .8) / .14 * 3), a = TAU * v;
          const [cx, cy, r] = ring === 0 ? [0, 0, 1] : ring === 1 ? [c1x, c1y, r2] : [c2x, c2y, r3];
          x = cx + r * cos(a); y = cy + r * sin(a);
        } else {
          const arm = floor((u - .94) / .06 * 3);
          const [ax, ay, bx, by] = arm === 0 ? [0, 0, c1x, c1y] : arm === 1 ? [c1x, c1y, c2x, c2y] : [c2x, c2y, c3x, c3y];
          x = ax + v * (bx - ax); y = ay + v * (by - ay);
        }
      }
      out[0] = scale * (x * cos(turn) - y * sin(turn));
      out[1] = scale * (x * sin(turn) + y * cos(turn));
      out[2] = tone;
    },
  },
];
