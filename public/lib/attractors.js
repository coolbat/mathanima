// Strange attractors the AI may choose for a new picture: it picks a system
// and its coefficients; it never writes differential equations itself, because
// most made-up systems blow up or collapse to a point. Ranges keep each system
// in its bounded, chaotic regime.
//   flows  — three equations integrated with RK4; six streams follow one path
//   maps   — 2D iterated maps; a coefficient breathes with τ so the clip loops
const { sin, cos, floor, PI } = Math;
const control = (label, min, max, step, value) => ({ label, min, max, step, value });

export const SYSTEMS = Object.freeze({
  lorenz: { kind: 'flow', dt: .006, rate: 260, view: { yaw: .55, pitch: -.35 },
    params: { a: control('σ', 6, 16, .5, 10), b: control('ρ', 24, 50, .5, 28), c: control('β', 1.5, 4, .05, 2.65) },
    d: (x, y, z, p) => [p.a * (y - x), x * (p.b - z) - y, x * y - p.c * z],
    tex: p => ['\\frac{dx}{dt} = ' + p.a + '(y - x)', '\\frac{dy}{dt} = x(' + p.b + ' - z) - y', '\\frac{dz}{dt} = xy - ' + p.c + 'z'] },
  rossler: { kind: 'flow', dt: .02, rate: 90, view: { yaw: .55, pitch: -.62 },
    params: { a: control('a', .1, .3, .01, .2), b: control('b', .1, .6, .02, .2), c: control('c', 4, 9, .1, 5.7) },
    d: (x, y, z, p) => [-y - z, x + p.a * y, p.b + z * (x - p.c)],
    tex: p => ['\\frac{dx}{dt} = -y - z', '\\frac{dy}{dt} = x + ' + p.a + 'y', '\\frac{dz}{dt} = ' + p.b + ' + z(x - ' + p.c + ')'] },
  aizawa: { kind: 'flow', dt: .01, rate: 120, view: { yaw: .4, pitch: -.5 },
    params: { a: control('a', .7, 1, .01, .95), b: control('b', .6, .8, .01, .7), c: control('c', .5, .7, .01, .6) },
    d: (x, y, z, p) => [(z - p.b) * x - 3.5 * y, 3.5 * x + (z - p.b) * y,
      p.c + p.a * z - z * z * z / 3 - (x * x + y * y) * (1 + .25 * z) + .1 * z * x * x * x],
    tex: p => ['\\frac{dx}{dt} = (z - ' + p.b + ')x - 3.5y', '\\frac{dy}{dt} = 3.5x + (z - ' + p.b + ')y',
      '\\frac{dz}{dt} = ' + p.c + ' + ' + p.a + 'z - \\frac{z^3}{3} - (x^2 + y^2)(1 + 0.25z) + 0.1zx^3'] },
  thomas: { kind: 'flow', dt: .05, rate: 60, view: { yaw: .7, pitch: -.4 },
    params: { a: control('b', .1, .2, .002, .18) },
    d: (x, y, z, p) => [sin(y) - p.a * x, sin(z) - p.a * y, sin(x) - p.a * z],
    tex: p => ['\\frac{dx}{dt} = \\sin y - ' + p.a + 'x', '\\frac{dy}{dt} = \\sin z - ' + p.a + 'y', '\\frac{dz}{dt} = \\sin x - ' + p.a + 'z'] },
  halvorsen: { kind: 'flow', dt: .006, rate: 160, view: { yaw: .8, pitch: -.5 },
    params: { a: control('a', 1.3, 1.6, .01, 1.4) },
    d: (x, y, z, p) => [-p.a * x - 4 * y - 4 * z - y * y, -p.a * y - 4 * z - 4 * x - z * z, -p.a * z - 4 * x - 4 * y - x * x],
    tex: p => ['\\frac{dx}{dt} = -' + p.a + 'x - 4y - 4z - y^2', '\\frac{dy}{dt} = -' + p.a + 'y - 4z - 4x - z^2', '\\frac{dz}{dt} = -' + p.a + 'z - 4x - 4y - x^2'] },
  chen: { kind: 'flow', dt: .002, rate: 600, view: { yaw: .5, pitch: -.3 },
    params: { a: control('a', 32, 38, .5, 35), b: control('b', 2.5, 3.5, .05, 3), c: control('c', 26, 30, .5, 28) },
    d: (x, y, z, p) => [p.a * (y - x), (p.c - p.a) * x - x * z + p.c * y, x * y - p.b * z],
    tex: p => ['\\frac{dx}{dt} = ' + p.a + '(y - x)', '\\frac{dy}{dt} = ' + (p.c - p.a) + 'x - xz + ' + p.c + 'y', '\\frac{dz}{dt} = xy - ' + p.b + 'z'] },
  clifford: { kind: 'map',
    params: { a: control('a', -2, 2, .05, -1.4), b: control('b', -2, 2, .05, 1.6), c: control('c', -2, 2, .05, 1) },
    step: (x, y, p) => [sin(p.a * y) + p.c * cos(p.a * x), sin(p.b * x) + .7 * cos(p.b * y)],
    tex: p => ['x_{n+1} = \\sin(' + p.a + 'y_n) + ' + p.c + '\\cos(' + p.a + 'x_n)', 'y_{n+1} = \\sin(' + p.b + 'x_n) + 0.7\\cos(' + p.b + 'y_n)'] },
  dejong: { kind: 'map',
    params: { a: control('a', -3, 3, .05, 1.4), b: control('b', -3, 3, .05, -2.3), c: control('c', -3, 3, .05, 2.4) },
    step: (x, y, p) => [sin(p.a * y) - cos(p.b * x), sin(p.c * x) - cos(-2.1 * y)],
    tex: p => ['x_{n+1} = \\sin(' + p.a + 'y_n) - \\cos(' + p.b + 'x_n)', 'y_{n+1} = \\sin(' + p.c + 'x_n) - \\cos(2.1y_n)'] },
});
export const SYSTEM_IDS = Object.freeze(Object.keys(SYSTEMS));

const STEPS = 40_000, WARMUP = 3_000, LIMIT = 1e4;
/** Seconds the six streams of a flow take to sweep its whole stored path: the span to frame it over. */
export const flowSweep = id => STEPS / SYSTEMS[id].rate / 6;
const trajectories = new Map();
/** The stored path of a flow; points after a blow-up are NaN. */
export function trajectory(id, p) {
  const key = id + JSON.stringify(p);
  let path = trajectories.get(key);
  if (path) return path;
  const system = SYSTEMS[id], h = system.dt;
  path = new Float32Array(3 * STEPS).fill(NaN);
  let x = .1, y = 0, z = 0;
  for (let n = -WARMUP; n < STEPS; n++) {
    const k1 = system.d(x, y, z, p);
    const k2 = system.d(x + h / 2 * k1[0], y + h / 2 * k1[1], z + h / 2 * k1[2], p);
    const k3 = system.d(x + h / 2 * k2[0], y + h / 2 * k2[1], z + h / 2 * k2[2], p);
    const k4 = system.d(x + h * k3[0], y + h * k3[1], z + h * k3[2], p);
    x += h / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
    y += h / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
    z += h / 6 * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]);
    if (!(Math.abs(x) + Math.abs(y) + Math.abs(z) < LIMIT)) break;
    if (n >= 0) { path[3 * n] = x; path[3 * n + 1] = y; path[3 * n + 2] = z; }
  }
  if (trajectories.size > 12) trajectories.clear();
  trajectories.set(key, path);
  return path;
}

/** World point i of n at time t for an attractor (x, y, z, tone). */
export function attractorWorld(id, i, n, t, p, out) {
  const system = SYSTEMS[id];
  if (system.kind === 'flow') {
    const path = trajectory(id, p), band = n / 6, g = floor(i / band), k = i % band;
    let at = (g * STEPS / 6 + system.rate * t - 1.6 * k) % STEPS;
    if (at < 0) at += STEPS;
    if (k > 0 && at + 1.6 >= STEPS) { out[0] = out[1] = out[2] = NaN; out[3] = 0; return out; }
    const n0 = floor(at), n1 = (n0 + 1) % STEPS, s = at - n0;
    for (let o = 0; o < 3; o++) out[o] = path[3 * n0 + o] + s * (path[3 * n1 + o] - path[3 * n0 + o]);
    out[3] = (g + .5) / 6;
    return out;
  }
  const frame = mapFrame(id, n, t, p);
  out[0] = frame.x[i]; out[1] = frame.y[i]; out[2] = .35 * frame.y[i] * frame.x[i]; out[3] = frame.tone[i];
  return out;
}

let lastMap;
/** All n points of a map at time t; coefficient a breathes by ±0.06 over τ. */
function mapFrame(id, n, t, p) {
  if (lastMap && lastMap.id === id && lastMap.n === n && lastMap.t === t && lastMap.key === JSON.stringify(p)) return lastMap;
  const system = SYSTEMS[id], q = { ...p, a: p.a + .06 * sin(2 * PI * t / 4) };
  const x = new Float32Array(n), y = new Float32Array(n), tone = new Float32Array(n);
  let px = .1, py = .1;
  for (let k = 0; k < 100; k++) [px, py] = system.step(px, py, q);
  for (let k = 0; k < n; k++) {
    const [nx, ny] = system.step(px, py, q);
    tone[k] = Math.min(.999, Math.hypot(nx - px, ny - py) / 3);
    px = nx; py = ny; x[k] = px; y[k] = py;
  }
  lastMap = { id, n, t, key: JSON.stringify(p), x, y, tone };
  return lastMap;
}
