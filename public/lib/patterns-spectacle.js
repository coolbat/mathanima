// Spectacle patterns: compositions of many linked parts and simulations of
// natural and cosmic systems. Four are defined once in 3D world space; their 2D
// template is a fixed view of that world, auto-fitted into the prototype's
// 400 × 711 frame, and 3D mode renders the same world. The black hole is the
// exception: a lensed image exists only for one viewpoint, so its 2D image is
// computed directly and 3D mode shows the disk and photon sphere behind it.
const { PI, sin, cos, sqrt, floor, abs, min, max, round } = Math;
const TAU = 2 * PI;
const N = 18_000, BAND = N / 6;
const control = (label, min, max, step, value) => ({ label, min, max, step, value });
const f = value => String(Math.round(value * 1000) / 1000);
const frac = x => x - floor(x);
const G1 = .61803398875, G2 = .41421356237, G3 = .75487766625;
const hash = i => frac(sin(i * 12.9898 + 78.233) * 43758.5453);
const hide = out => { out[0] = NaN; out[1] = NaN; out[2] = NaN; out[3] = 0; return out; };
const quantile = (values, q) => values[min(values.length - 1, max(0, floor(q * values.length)))];
const range = (values, q = .004) => { const v = Float64Array.from(values).sort(); return [quantile(v, q), quantile(v, 1 - q)]; };

/** A template whose 2D view and 3D mode both come from one world function. */
export function worldPattern({ view, world, period, fitQuantile = .004, n = N, ...meta }) {
  const cy = cos(view.yaw), sy = sin(view.yaw), cp = cos(view.pitch), sp = sin(view.pitch);
  const fits = new Map(), scratch = [0, 0, 0, 0];
  let lastParams, lastFit;
  // Fit once per parameter set over a whole loop, so the framing never pumps.
  function fit(p) {
    if (p === lastParams) return lastFit;
    const key = p.a + '/' + p.b + '/' + p.c;
    let result = fits.get(key);
    if (!result) {
      const sx = [], sv = [], wx = [], wy = [], wz = [];
      const span = period ? period(p) : 6.5;
      for (let s = 0; s <= 12; s++) {
        for (let i = 0; i < n; i += Math.max(1, Math.round(29 * n / N))) {
          world(i, span * s / 12, p, scratch);
          const [x, y, z] = scratch;
          if (!Number.isFinite(x + y + z)) continue;
          wx.push(x); wy.push(y); wz.push(z);
          sx.push(x * cy + z * sy); sv.push(y * cp - (z * cy - x * sy) * sp);
        }
      }
      const [x0, x1] = range(sx, fitQuantile), [y0, y1] = range(sv, fitQuantile);
      const [a0, a1] = range(wx, fitQuantile), [b0, b1] = range(wy, fitQuantile), [c0, c1] = range(wz, fitQuantile);
      result = {
        scale: min(360 / max(1e-9, x1 - x0), 480 / max(1e-9, y1 - y0)), cx: (x0 + x1) / 2, cy: (y0 + y1) / 2,
        ox: (a0 + a1) / 2, oy: (b0 + b1) / 2, oz: (c0 + c1) / 2,
        scale3: 180 / max(1e-9, (a1 - a0) / 2, (b1 - b0) / 2, (c1 - c0) / 2),
      };
      if (fits.size > 24) fits.clear();
      fits.set(key, result);
    }
    lastParams = p; lastFit = result;
    return result;
  }
  return {
    ...meta, indexed: true, complex: true, n, ...(period ? { period } : {}),
    // 3D opens on the same angle as the fixed 2D view, so switching keeps the picture.
    camera3d: { yaw: view.yaw, pitch: view.pitch },
    indexedPoint(i, t, p) {
      const k = fit(p);
      world(i, t, p, scratch);
      const [x, y, z] = scratch;
      if (!Number.isFinite(x + y + z)) return [NaN, NaN];
      return [200 + (x * cy + z * sy - k.cx) * k.scale, 390 + (y * cp - (z * cy - x * sy) * sp - k.cy) * k.scale];
    },
    spatial(i, t, p, out) {
      const k = fit(p);
      world(i, t, p, out);
      out[0] = (out[0] - k.ox) * k.scale3; out[1] = (out[1] - k.oy) * k.scale3; out[2] = (out[2] - k.oz) * k.scale3;
      return out;
    },
  };
}

// ── Hopf fibration ─────────────────────────────────────────────────────────
// Each point of the 2-sphere is a whole circle in 3-sphere space; projected to
// 3D, the circles over one latitude weave a torus, and any two are linked.
export function hopfPoint(theta, phi, psi, alpha, out) {
  const c = cos(theta / 2), s = sin(theta / 2);
  const x1 = c * cos(psi), x2 = c * sin(psi), x3 = s * cos(psi + phi), x4 = s * sin(psi + phi);
  const r1 = x1 * cos(alpha) - x4 * sin(alpha), r4 = x1 * sin(alpha) + x4 * cos(alpha);
  const k = 1 / (1 - r4);
  out[0] = r1 * k; out[1] = x2 * k; out[2] = x3 * k;
  return out;
}
const hopfLatitude = (g, t, p) => .25 + (.8 + .5 * p.b - .25) * g / 5 + .04 * sin(.6 * t + 1.3 * g);
const hopfLongitude = (g, k, t, p) => TAU * k / p.a + (g % 2 ? -.12 : .12) * t + .45 * g;
const hopfRotation = (t, p) => p.c * (.08 + .08 * sin(.35 * t));
function hopfWorld(i, t, p, out) {
  const g = floor(i / BAND), q = (i % BAND) * p.a / BAND, k = floor(q);
  hopfPoint(hopfLatitude(g, t, p), hopfLongitude(g, k, t, p), TAU * (q - k), hopfRotation(t, p), out);
  out[3] = (g + .5 * (q - k)) / 6;
  return out;
}

// ── Lorenz attractor ───────────────────────────────────────────────────────
const LORENZ_STEPS = 30_000, LORENZ_DT = .006, LORENZ_RATE = 150;
const lorenzCache = new Map();
let lorenzLast;
/** One long RK4 trajectory on the attractor, [x, y, z] per step. */
export function lorenzTrajectory(sigma, rho, beta = 8 / 3) {
  if (lorenzLast && lorenzLast.sigma === sigma && lorenzLast.rho === rho && lorenzLast.beta === beta) return lorenzLast.path;
  const key = sigma + '/' + rho + '/' + beta;
  let path = lorenzCache.get(key);
  if (!path) {
    path = new Float32Array(3 * LORENZ_STEPS);
    const d = (x, y, z) => [sigma * (y - x), x * (rho - z) - y, x * y - beta * z];
    let x = 1, y = 1, z = 1;
    const h = LORENZ_DT;
    for (let n = -2000; n < LORENZ_STEPS; n++) {
      const k1 = d(x, y, z);
      const k2 = d(x + h / 2 * k1[0], y + h / 2 * k1[1], z + h / 2 * k1[2]);
      const k3 = d(x + h / 2 * k2[0], y + h / 2 * k2[1], z + h / 2 * k2[2]);
      const k4 = d(x + h * k3[0], y + h * k3[1], z + h * k3[2]);
      x += h / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
      y += h / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
      z += h / 6 * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]);
      if (n >= 0) { path[3 * n] = x; path[3 * n + 1] = y; path[3 * n + 2] = z; }
    }
    if (lorenzCache.size > 8) lorenzCache.clear();
    lorenzCache.set(key, path);
  }
  lorenzLast = { sigma, rho, beta, path };
  return path;
}
function lorenzWorld(i, t, p, out) {
  const path = lorenzTrajectory(p.b, p.a);
  // Six particle streams share one trajectory; each is dense at its head.
  const g = floor(i / BAND), k = (i % BAND) / BAND;
  const back = BAND * (1.5 + 5 * p.c) * k ** 1.7;
  // Half a stream of offset keeps every head away from the trajectory's wrap near t = 0,
  // so the video can loop into the moments just before its start.
  let at = ((g + .5) * LORENZ_STEPS / 6 + LORENZ_RATE * t - back) % LORENZ_STEPS;
  if (at < 0) at += LORENZ_STEPS;
  const n0 = floor(at), n1 = (n0 + 1) % LORENZ_STEPS, s = at - n0;
  const x = path[3 * n0] + s * (path[3 * n1] - path[3 * n0]);
  const y = path[3 * n0 + 1] + s * (path[3 * n1 + 1] - path[3 * n0 + 1]);
  const z = path[3 * n0 + 2] + s * (path[3 * n1 + 2] - path[3 * n0 + 2]);
  out[0] = x; out[1] = -z; out[2] = y; out[3] = (g + .9 * k) / 6;
  return out;
}

// ── Colliding galaxies ─────────────────────────────────────────────────────
// Restricted three-body model: two point-mass cores on a bound orbit, each with
// a disk of massless stars. The tidal bridge and tails come from gravity alone.
const STARS = 3000, PER_CLASS = STARS / 6, APOCENTER = 4, STEP = .01, FRAME = .05, PER_FRAME = round(FRAME / STEP);
const QUANT = 4000, RATE = .57, LEAD = 2.2, TAIL = 4.6, EPS_STAR = .12, EPS_CORE = .12;
let collision;
const collisions = new Map();
export function simulateCollision(q, m, inclination) {
  if (collision && collision.q === q && collision.m === m && collision.inc === inclination) return collision;
  const cacheKey = q + '/' + m + '/' + inclination;
  if (collisions.has(cacheKey)) return (collision = collisions.get(cacheKey));
  const Mt = 1 + m, A = (APOCENTER + q) / 2;
  const vApo = sqrt(Mt * (2 / APOCENTER - 1 / A));
  // Half an orbit from apocenter to pericenter, then time for the tails to grow.
  const pericenter = PI * sqrt(A ** 3 / Mt), T = pericenter + TAIL;
  const mass = [1, m];
  const core = [[0, -m / Mt * APOCENTER, 0], [0, APOCENTER / Mt, 0]];
  const coreV = [[m / Mt * vApo, 0, 0], [-vApo / Mt, 0, 0]];
  const pos = new Float64Array(3 * STARS), vel = new Float64Array(3 * STARS), acc = new Float64Array(3 * STARS);
  const incA = inclination * PI / 180, incB = (35 + inclination / 2) * PI / 180;
  for (let c = 0; c < 6; c++) {
    const gal = c < 3 ? 0 : 1, M = mass[gal], size = Math.cbrt(M);
    const [r0, r1] = [[.1, .38], [.38, .6], [.6, .85]][c % 3];
    for (let k = 0; k < PER_CLASS; k++) {
      const n = 3 * (c * PER_CLASS + k);
      // Hashed rather than lattice samples: a lattice shears into moiré stripes.
      const r = size * (r0 + (r1 - r0) * hash(7 * idxSeed(c, k))), a = TAU * hash(7 * idxSeed(c, k) + 3);
      const v = sqrt(M * r * r / (r * r + EPS_STAR ** 2) ** 1.5);
      let lx = r * cos(a), ly = r * sin(a), lz = .02 * size * (frac((k + .5) * G3) - .5);
      let ux = -v * sin(a), uy = v * cos(a), uz = 0;
      if (gal === 0) {
        [ly, lz] = [ly * cos(incA) - lz * sin(incA), ly * sin(incA) + lz * cos(incA)];
        [uy, uz] = [uy * cos(incA), uy * sin(incA)];
      } else {
        [lx, lz] = [lx * cos(incB) + lz * sin(incB), lz * cos(incB) - lx * sin(incB)];
        [ux, uz] = [ux * cos(incB), -ux * sin(incB)];
      }
      pos[n] = core[gal][0] + lx; pos[n + 1] = core[gal][1] + ly; pos[n + 2] = core[gal][2] + lz;
      vel[n] = coreV[gal][0] + ux; vel[n + 1] = coreV[gal][1] + uy; vel[n + 2] = coreV[gal][2] + uz;
    }
  }
  const starAcc = () => {
    for (let n = 0; n < 3 * STARS; n += 3) {
      let ax = 0, ay = 0, az = 0;
      for (let g = 0; g < 2; g++) {
        const dx = pos[n] - core[g][0], dy = pos[n + 1] - core[g][1], dz = pos[n + 2] - core[g][2];
        const k = mass[g] / (dx * dx + dy * dy + dz * dz + EPS_STAR ** 2) ** 1.5;
        ax -= k * dx; ay -= k * dy; az -= k * dz;
      }
      acc[n] = ax; acc[n + 1] = ay; acc[n + 2] = az;
    }
  };
  const coreAcc = () => {
    const d = [0, 1, 2].map(k => core[1][k] - core[0][k]);
    const k = 1 / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2 + EPS_CORE ** 2) ** 1.5;
    return [d.map(x => m * k * x), d.map(x => -k * x)];
  };
  const frames = floor(T / FRAME) + 1, data = new Int16Array(frames * 3 * STARS);
  const store = frame => {
    for (let n = 0, o = frame * 3 * STARS; n < 3 * STARS; n++) data[o + n] = max(-32767, min(32767, round(pos[n] * QUANT)));
  };
  let minSeparation = Infinity;
  store(0); starAcc();
  let ca = coreAcc();
  for (let step = 1; step < frames * PER_FRAME - PER_FRAME + 1; step++) {
    // Kick–drift–kick leapfrog keeps the orbits stable over many turns.
    for (let n = 0; n < 3 * STARS; n++) vel[n] += acc[n] * STEP / 2;
    for (let g = 0; g < 2; g++) for (let k = 0; k < 3; k++) coreV[g][k] += ca[g][k] * STEP / 2;
    for (let n = 0; n < 3 * STARS; n++) pos[n] += vel[n] * STEP;
    for (let g = 0; g < 2; g++) for (let k = 0; k < 3; k++) core[g][k] += coreV[g][k] * STEP;
    starAcc(); ca = coreAcc();
    for (let n = 0; n < 3 * STARS; n++) vel[n] += acc[n] * STEP / 2;
    for (let g = 0; g < 2; g++) for (let k = 0; k < 3; k++) coreV[g][k] += ca[g][k] * STEP / 2;
    minSeparation = min(minSeparation, Math.hypot(core[1][0] - core[0][0], core[1][1] - core[0][1], core[1][2] - core[0][2]));
    if (step % PER_FRAME === 0) store(step / PER_FRAME);
  }
  // The loop starts shortly before closest approach; earlier frames only let the disks settle.
  collision = { q, m, inc: inclination, T: (frames - 1) * FRAME, start: max(0, pericenter - LEAD), frames, data, minSeparation };
  // A few recent runs (≈ 2–3 MB each) so comparing settings does not re-simulate.
  if (collisions.size >= 4) collisions.delete(collisions.keys().next().value);
  collisions.set(cacheKey, collision);
  return collision;
}
const idxSeed = (c, k) => c * PER_CLASS + k + 1;
const collisionPeriod = p => { const sim = simulateCollision(p.a, p.b, p.c); return (sim.T - sim.start) / RATE; };
function collisionWorld(i, t, p, out) {
  const sim = simulateCollision(p.a, p.b, p.c);
  // i mod 6 is the color (and the galaxy ring); six trail samples per star.
  const cls = i % 6, rest = floor(i / 6), lag = floor(rest / PER_CLASS), star = cls * PER_CLASS + rest % PER_CLASS;
  const loop = sim.T - sim.start;
  let tau = (RATE * t) % loop;
  if (tau < 0) tau += loop;
  tau = max(0, sim.start + tau - .012 * lag);
  const at = tau / FRAME, f0 = min(sim.frames - 1, floor(at)), f1 = min(sim.frames - 1, f0 + 1), s = at - f0;
  const o0 = (f0 * STARS + star) * 3, o1 = (f1 * STARS + star) * 3, d = sim.data;
  out[0] = (d[o0] + s * (d[o1] - d[o0])) / QUANT;
  out[1] = (d[o0 + 1] + s * (d[o1 + 1] - d[o0 + 1])) / QUANT;
  out[2] = (d[o0 + 2] + s * (d[o1 + 2] - d[o0 + 2])) / QUANT;
  out[3] = (cls + .5) / 6;
  return out;
}

// ── Barnsley fern ──────────────────────────────────────────────────────────
const FERN_WARM = 24;
const fernRandom = (() => {
  const r = new Float64Array(N + FERN_WARM);
  for (let k = 0, s = 20260521; k < r.length; k++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; r[k] = s / 2 ** 32; }
  return r;
})();
/** The chaos game with four affine maps; the same random sequence every frame. */
export function fernPoints(t, p, X = new Float64Array(N), Y = new Float64Array(N)) {
  const sway = p.c * (.06 * sin(1.1 * t) + .02 * sin(2.7 * t + 1));
  const bend = p.a + sway, c2 = .851 * cos(bend), s2 = .851 * sin(bend);
  const d = (p.b - 1) * .5 + .6 * sway, cd = cos(d), sd = sin(d);
  // Leaflet maps rotated by ±d about their attachment point.
  const m3 = [cd * .2 - sd * .23, cd * -.26 - sd * .22, sd * .2 + cd * .23, sd * -.26 + cd * .22];
  const m4 = [cd * -.15 + sd * .26, cd * .28 + sd * .24, -sd * -.15 + cd * .26, -sd * .28 + cd * .24];
  let x = 0, y = 0;
  for (let k = -FERN_WARM; k < N; k++) {
    const r = fernRandom[k + FERN_WARM];
    let nx, ny;
    if (r < .01) { nx = 0; ny = .16 * y; }
    else if (r < .86) { nx = c2 * x - s2 * y; ny = s2 * x + c2 * y + 1.6; }
    else if (r < .93) { nx = m3[0] * x + m3[1] * y; ny = m3[2] * x + m3[3] * y + 1.6; }
    else { nx = m4[0] * x + m4[1] * y; ny = m4[2] * x + m4[3] * y + .44; }
    x = nx; y = ny;
    if (k >= 0) { X[k] = x; Y[k] = y; }
  }
  return [X, Y];
}
const fernOrders = new Map(), fernFrames = new Map();
let fernFrame;
function fernWorld(i, t, p, out) {
  if (!fernFrame || fernFrame.t !== t || fernFrame.p !== p) {
    const settings = p.a + '/' + p.b + '/' + p.c, key = t + '/' + settings;
    fernFrame = fernFrames.get(key);
    if (!fernFrame) {
      let order = fernOrders.get(settings);
      if (!order) {
        // Color bands follow height at rest (tip first), so colors stay on the leaves.
        const [, Y] = fernPoints(0, p);
        order = Int32Array.from({ length: N }, (_, k) => k).sort((a, b) => Y[b] - Y[a]);
        if (fernOrders.size >= 8) fernOrders.delete(fernOrders.keys().next().value);
        fernOrders.set(settings, order);
      }
      const [x, y] = fernPoints(t, p);
      fernFrame = { x, y, order };
      if (fernFrames.size >= 4) fernFrames.delete(fernFrames.keys().next().value);
      fernFrames.set(key, fernFrame);
    }
    fernFrame.t = t; fernFrame.p = p;
  }
  const k = fernFrame.order[i], x = fernFrame.x[k], y = fernFrame.y[k];
  out[0] = x; out[1] = -y; out[2] = .32 * x * x - .05 * y; out[3] = i / N;
  return out;
}

// ── Black hole ─────────────────────────────────────────────────────────────
const BH_OUTER = 13, BH_SCALE = 13.3;
const bh = { g: 0, j: 0, r: 0, phi: 0, phi0: 0, ring: false, u: 0, v: 0 };
function blackHoleState(i, t, p) {
  const g = floor(i / BAND), j = i % BAND, M = p.b, inner = 6 * M;
  bh.g = g; bh.j = j; bh.u = frac((j + .5) * G1); bh.v = frac((j + .5) * G2);
  bh.ring = g === 5 && j < BAND / 2;
  if (bh.ring) return bh;
  // Zones 0 (outer) … 4, then 5 = the hot band at the innermost stable orbit.
  const base = inner + 1.2, span = BH_OUTER - base;
  const [lo, hi] = g === 5 ? [inner, base] : [base + span * (4 - g) / 5, base + span * (5 - g) / 5];
  bh.r = lo + (hi - lo) * bh.u; bh.phi0 = TAU * bh.v;
  bh.phi = bh.phi0 + 9 * sqrt(M / bh.r ** 3) * t; // Kepler: inner rings turn faster, so clumps shear into spirals
  return bh;
}
const diskBands = s => .62 + .38 * sin(2.4 * s.r + 2.2 * sin(3 * s.phi0 + .8 * s.r));
export const blackHoleShadow = M => 3 * sqrt(3) * M;

const BLACK_HOLE = {
  id: 'black-hole', name: '黑洞透镜', category: 'cosmos', palette: 'ember',
  description: '吸积盘背面的光被引力弯过黑洞头顶，正面的盘挡在阴影前，靠近你的一侧更亮。',
  // The disk may run past the frame's sides; the shadow and photon ring stay whole.
  indexed: true, complex: true, n: N, band: true, bleed: 1.3,
  params: {
    a: control('观测仰角', 3, 30, 1, 9),
    b: control('黑洞质量', .6, 1.6, .05, 1),
    c: control('多普勒增亮', 0, 1, .05, .7),
  },
  indexedPoint(i, t, p) {
    const s = blackHoleState(i, t, p), M = p.b, elev = p.a * PI / 180, shadow = blackHoleShadow(M), h = hash(i);
    if (s.ring) {
      // Photon ring: light that circles the hole before escaping to the camera.
      const a = TAU * s.v + .25 * t, r = shadow * (1.03 + .03 * (s.u - .5));
      if (h > min(1, max(.05, .6 * (1 - .8 * p.c * cos(a))))) return [NaN, NaN];
      return [200 + BH_SCALE * r * cos(a), 390 - BH_SCALE * r * sin(a)];
    }
    // Relativistic beaming: gas moving towards the camera (left side) brightens.
    const toward = -sqrt(M / s.r) * cos(s.phi) * cos(elev);
    if (h > min(1, max(.05, .62 * (1 + 1.5 * p.c * toward) ** 3 * diskBands(s)))) return [NaN, NaN];
    const X = s.r * cos(s.phi), Z = s.r * sin(s.phi);
    const sx = X, sy = Z * sin(elev), depth = Z * cos(elev), secondary = s.j % 5 === 4;
    let ix = sx, iy = sy;
    if (depth > 0) {
      // Point-lens equation b² − s·b − 4M·d = 0: two images, one on each side.
      const len = Math.hypot(sx, sy), root = sqrt(len * len + 16 * M * depth);
      const b = secondary ? (len - root) / 2 : (len + root) / 2;
      if (abs(b) < shadow) return [NaN, NaN];
      ix = (len > 1e-9 ? sx / len : 0) * b; iy = (len > 1e-9 ? sy / len : 1) * b;
    } else if (secondary) return [NaN, NaN];
    return [200 + BH_SCALE * ix, 390 - BH_SCALE * iy];
  },
  spatial(i, t, p, out) {
    const k = 180 / BH_OUTER;
    // 3D may thin the disk into rings, but only where the 2D image is also dark.
    const masked = hash(i) > min(1, .55 * diskBands(blackHoleState(i, t, p)));
    if (masked && !(BLACK_HOLE.indexedPoint(i, t, p)[0] >= -Infinity)) return hide(out);
    const s = blackHoleState(i, t, p);
    if (s.ring || s.j % 5 === 4) {
      // The photon sphere at r = 3M, where light can orbit.
      const z = 2 * s.u - 1, a = TAU * s.v + .2 * t, rr = sqrt(1 - z * z), R = 3 * p.b * k;
      out[0] = R * rr * cos(a); out[1] = R * z; out[2] = R * rr * sin(a); out[3] = 5.5 / 6;
      return out;
    }
    out[0] = k * s.r * cos(s.phi); out[1] = k * .12 * (hash(i + 7) - .5); out[2] = k * s.r * sin(s.phi);
    out[3] = (s.g + .5) / 6;
    return out;
  },
  formula: p => [
    '盘面: r ∈ [6M, 13],  φ = φ₀ + 9√(M/r³)·t,  M = ' + f(p.b),
    '透镜: b² − s·b − 4M·d = 0  ⇒  b = (s ± √(s² + 16M·d)) / 2',
    '阴影: b < 3√3·M = ' + f(blackHoleShadow(p.b)) + ' 的光被黑洞吞没',
    '增亮: I ∝ (1 + ' + f(1.5 * p.c) + '·v)³,  仰角 ' + p.a + '°',
  ],
};

export const SPECTACLE_PATTERNS = [
  worldPattern({
    id: 'hopf', name: '霍普夫纤维', category: 'geometry', palette: 'spectrum', band: true,
    description: '六层圆环套在一起，每一个圆都和其它任何一个圆恰好扣住一次。',
    params: {
      a: control('每层圆数', 6, 20, 1, 10),
      b: control('纬度张开', 0, 1, .05, .6),
      c: control('四维旋转', 0, 1, .05, .6),
    },
    view: { yaw: .25, pitch: -.4 }, world: hopfWorld,
    formula: p => [
      '(z₁, z₂) = (cos(θ/2)·e^(iψ),  sin(θ/2)·e^(i(ψ+φ)))',
      '球面上一点 (θ, φ) 对应一整个圆：ψ 从 0 走到 2π',
      '6 个纬度 θ ∈ [0.25, ' + f(.8 + .5 * p.b) + ']，每层 ' + p.a + ' 个经度 φ',
      '四维旋转 α = ' + f(.08 * p.c) + '(1 + sin 0.35t)，(X, Y, Z) = (x₁, x₂, x₃) / (1 − x₄)',
    ],
  }),
  worldPattern({
    id: 'lorenz', name: '洛伦兹蝴蝶', category: 'geometry', palette: 'aurora', band: true,
    description: '六股粒子流沿着同一条混沌轨道奔流，永不重复，却始终困在两只翅膀上。',
    params: {
      a: control('ρ 温差', 28, 46, 1, 28),
      b: control('σ 普朗特数', 8, 14, .5, 10),
      c: control('尾迹长度', .2, 1, .05, .7),
    },
    view: { yaw: .35, pitch: -.12 }, world: lorenzWorld,
    formula: p => [
      'dx/dt = ' + p.b + '(y − x)',
      'dy/dt = x(' + p.a + ' − z) − y',
      'dz/dt = xy − (8/3)z',
      '6 股粒子流共用一条轨迹，每股尾迹 ' + round(BAND * (1.5 + 5 * p.c) * LORENZ_DT) + ' 个时间单位',
    ],
  }),
  worldPattern({
    id: 'galaxy-collision', name: '星系碰撞', category: 'cosmos', palette: 'spectrum', band: false,
    description: '两个旋涡星系擦身而过，引力把外圈的恒星拉成一座桥和两条长长的潮汐尾。',
    params: {
      a: control('近心距', .8, 2, .05, 1.25),
      b: control('质量比', .3, 1, .05, .7),
      c: control('盘面倾角', 0, 80, 5, 20),
    },
    // A simulation restarts rather than repeats; its video loops through a short dip to black.
    view: { yaw: .2, pitch: -.45 }, world: collisionWorld, period: collisionPeriod, fitQuantile: .006, dip: true,
    formula: p => [
      'r̈ = − Σₖ Mₖ (r − Rₖ) / (|r − Rₖ|² + ε²)^(3/2)',
      '两个核心沿椭圆轨道相遇：远心距 4，近心距 ' + f(p.a) + '，质量比 1 : ' + f(p.b),
      '盘面倾角 ' + p.c + '°，3000 颗恒星只受两个核心的引力',
    ],
  }),
  BLACK_HOLE,
  worldPattern({
    id: 'barnsley-fern', name: '分形蕨', category: 'botany', palette: 'jade', band: true,
    description: '四个仿射变换随机反复作用，一万八千个点拼出一片在风里摆动的蕨叶。',
    params: {
      a: control('主轴弯曲', -.12, .06, .01, -.05),
      b: control('小叶张角', .5, 1.5, .05, 1),
      c: control('风力', 0, 1, .05, .5),
    },
    view: { yaw: .5, pitch: 0 }, world: fernWorld,
    formula: p => [
      'f₁: (x, y) → (0, 0.16y)                     概率 1%',
      'f₂: (x, y) → 0.85·R(' + f(p.a) + ' + w)(x, y) + (0, 1.6)     概率 85%',
      '风: w = ' + f(.06 * p.c) + ' sin 1.1t + ' + f(.02 * p.c) + ' sin(2.7t + 1)',
      'f₃, f₄: 左右小叶，张角偏转 ±' + f((p.b - 1) * .5) + '          各 7%',
    ],
  }),
];
