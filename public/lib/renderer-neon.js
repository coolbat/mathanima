// The neon renderer: round dots and glowing lines with a bloom pass, typeset
// formulas, and a short-video layout (title top-left, formulas at the bottom,
// all inside the platform safe area). The classic renderer stays available as
// `style: 'classic'` and reproduces the supplied prototype pixel for pixel.
//
// draw(project, time, options):
//   exporting  — a video frame; plays the opening (grow-in and typing)
//   elapsed    — real seconds since the start of the loop (story beats, opening)
//   intro      — play the opening in the live preview too
//   reveal     — 0…1, draw only the first part of the points (template switch)
//   loop       — { time, duration } for camera moves that return to their start
//   highlight  — Map(formula line → [[start, end]]) of characters to light up
import { TEMPLATES, PALETTES, TEMPLATE_BY_ID, PALETTE_BY_ID, defaultParams, colorBand } from './templates.js';
import { artBounds } from './reference-renderer.js';
import { sampleSpatialPoint, prepareSpatialCamera, projectSpatialPoint, AUTO_ROTATE_SPEED } from './spatial.js';
import { SAFE_AREA } from './layout.js';
import { STORIES, storyFrame } from './story.js';
import { drawStory } from './story-draw.js';
import { canvasFormula, SYSTEMS } from './formula-tex.js';
import { layoutFormula, drawFormula } from './formula-layout.js';
import { FONT } from './fonts.js';
import { isFused, morphWeight, symmetrySpin, fusionFormula } from './fusion.js';
import { templateOf, blendTemplateOf } from './resolve.js';

const W = 720, H = 1280, POINTS = 12_000, MAX = 24_000, BUCKETS = 8, TAU_R = 2 * Math.PI;
const TITLE_SIZE = 50;
const CJK = /[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]/u;
const frac = x => x - Math.floor(x);
const clamp01 = x => x <= 0 ? 0 : x >= 1 ? 1 : x;
const easeOut = x => 1 - (1 - clamp01(x)) ** 3;
const U = new Float64Array(POINTS), V = new Float64Array(POINTS), Z = new Float64Array(POINTS);
const HASH = new Float32Array(POINTS);
for (let i = 0; i < POINTS; i++) {
  U[i] = frac((i + .5) * .61803398875); V[i] = frac((i + .5) * .41421356237); Z[i] = frac((i + .5) * .75487766625);
  HASH[i] = frac(Math.sin(i * 12.9898 + 78.233) * 43758.5453);
}

// Opening timeline, in seconds of the video.
export const OPENING = Object.freeze({ grow: 1.2, typeStart: .55, typeRow: .62 });

// Normalized templates drawn as continuous dotted curves: `n` levels of v,
// each a line along u. Templates not listed keep a quasi-random particle cloud.
export const STRANDS = {
  manta: 34, butterfly: 48, nautilus: 22, shoal: 16, fern: 30, lotus: 26, ginkgo: 22, dandelion: 28,
  aurora: 26, nebula: 30, lissajous: 24, spirograph: 18, torusknot: 16, mobius: 22, harmonograph: 16, supernova: 30,
};
// Indexed templates whose index runs along strands get one color per strand.
const STRAND_OF = { dragon: i => i % 140, jellyfish: i => i % 200, heartflower: i => i % 40 };
const strandColor = s => Math.floor(frac(s * .61803398875 + .21) * 6);
function colorFunction(template) {
  if (template.colorOf) return template.colorOf;
  const strand = template.strand ?? STRAND_OF[template.id];
  return strand ? (i, p) => strandColor(strand(i, p)) : null;
}

function makeLayer(owner, w, h) {
  const doc = owner.ownerDocument;
  const canvas = doc?.createElement ? doc.createElement('canvas') : new OffscreenCanvas(1, 1);
  canvas.width = Math.max(1, Math.round(w)); canvas.height = Math.max(1, Math.round(h));
  return { canvas, ctx: canvas.getContext('2d') };
}

const quantile = (values, q) => {
  const v = Float64Array.from(values).sort();
  return v.length ? v[Math.min(v.length - 1, Math.floor(q * v.length))] : 1;
};

// Robust bounds of a normalized template over several moments.
const boundsCache = new Map();
function pointBounds(template, params) {
  const key = template.id + JSON.stringify(params);
  let b = boundsCache.get(key);
  if (b) return b;
  const xs = [], ys = [], out = [0, 0, 0];
  for (const t of [0, 1.7, 3.4, 5.1]) {
    for (let i = 0; i < 1600; i++) {
      template.point(U[i * 7], V[i * 7], Z[i * 7], t, params, out);
      if (Number.isFinite(out[0]) && Number.isFinite(out[1])) { xs.push(out[0]); ys.push(out[1]); }
    }
  }
  b = xs.length ? { minX: quantile(xs, .004), maxX: quantile(xs, .996), minY: quantile(ys, .004), maxY: quantile(ys, .996) }
    : { minX: -1, maxX: 1, minY: -1, maxY: 1 };
  if (boundsCache.size > 96) boundsCache.clear();
  boundsCache.set(key, b);
  return b;
}

// Projected half-width and half-height of a 3D template at one pitch, taken
// over a full turn of yaw: framing fits the 9:16 box and never pumps while the
// scene rotates.
const extentCache = new Map();
function spatialExtent(template, params, pitch) {
  const p = Math.round(pitch * 20) / 20;
  const key = template.id + JSON.stringify(params) + '/' + p;
  let e = extentCache.get(key);
  if (e) return e;
  const world = [0, 0, 0, 0], out = [0, 0, 0, 0], xs = [], ys = [], n = template.n || 18000;
  const cameras = Array.from({ length: 8 }, (_, k) => prepareSpatialCamera({ yaw: k * Math.PI / 4, pitch: p, zoom: 1 }));
  for (const t of [0, 2.2, 4.4]) {
    for (let i = 0; i < n; i += 23) {
      sampleSpatialPoint(template, i, t, params, world);
      for (const camera of cameras) {
        projectSpatialPoint(world, camera, out);
        if (Number.isFinite(out[0]) && Number.isFinite(out[1])) { xs.push(Math.abs(out[0])); ys.push(Math.abs(out[1])); }
      }
    }
  }
  e = { x: Math.max(1, quantile(xs, .995)), y: Math.max(1, quantile(ys, .995)) };
  if (extentCache.size > 160) extentCache.clear();
  extentCache.set(key, e);
  return e;
}

const fitBox = (b, box, max) => {
  const k = Math.min((box.right - box.left) / Math.max(1e-9, b.maxX - b.minX), (box.bottom - box.top) / Math.max(1e-9, b.maxY - b.minY), max);
  return { k, dx: (box.left + box.right) / 2 - k * (b.minX + b.maxX) / 2, dy: (box.top + box.bottom) / 2 - k * (b.minY + b.maxY) / 2 };
};

/** Zoom and offset of the camera move at loop time `time` of `duration` seconds. */
export function cameraMove(motion, time, duration) {
  if (!duration || motion === 'none' || !motion) return { zoom: 1, x: 0, y: 0 };
  const phase = 2 * Math.PI * time / duration;
  if (motion === 'drift') return { zoom: 1.06, x: 16 * Math.sin(phase), y: 11 * Math.sin(2 * phase) };
  return { zoom: 1 + .13 * (1 - Math.cos(phase)) / 2, x: 0, y: 0 };
}

export function createNeonRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const scale = canvas.width / W, tiny = canvas.width < 400;
  const art = makeLayer(canvas, canvas.width, canvas.height);
  const glows = [[4, 1.5, .5], [8, 2, .32], [16, 2, .22]].map(([div, blur, alpha]) =>
    ({ ...makeLayer(canvas, canvas.width / div, canvas.height / div), blur, alpha }));
  const canFilter = typeof art.ctx.filter === 'string';
  const xs = new Float32Array(MAX), ys = new Float32Array(MAX), ds = new Float32Array(MAX), ps = new Float32Array(MAX);
  const cs = new Uint8Array(MAX), seq = new Int32Array(MAX);
  // Fusion works particle by particle: particle k of A travels to particle k of B.
  const baseX = new Float32Array(POINTS), baseY = new Float32Array(POINTS), baseC = new Uint8Array(POINTS), baseSeq = new Int32Array(POINTS);
  const xb = new Float32Array(POINTS), yb = new Float32Array(POINTS), cb = new Uint8Array(POINTS);
  const okA = new Uint8Array(POINTS), okB = new Uint8Array(POINTS);
  const wa = new Float32Array(4 * POINTS), wb = new Float32Array(4 * POINTS);
  const world = [0, 0, 0, 0], projected = [0, 0, 0, 0];
  let identity = '', previousTime, previousCamera = '', mode;

  function reset() { identity = ''; previousTime = undefined; previousCamera = ''; }

  function layout(project, template, params, lctx) {
    const title = project.title.trim();
    let formula = null;
    if (project.showFormula && !project.story) {
      const fused = isFused(project);
      const lines = fused ? fusionFormula(project) : canvasFormula(template, params, project.captionLang);
      const system = !fused && (SYSTEMS.has(template.id) || template.system === true);
      const left = SAFE_AREA.left + 8 + (system ? 26 : 0), maxWidth = SAFE_AREA.right - 8 - left;
      // At most a quarter of the frame, so the picture keeps the stage.
      const block = layoutFormula(lctx, lines, { maxWidth, maxHeight: 330 });
      formula = { block, left, top: SAFE_AREA.bottom - 14 - block.height, height: block.height, system };
    }
    return { title, formula, artTop: title ? SAFE_AREA.top + 86 : 150, artBottom: formula ? formula.top - 18 : 1130 };
  }

  // Draw dots (or connected lines) from xs/ys/cs, far to near when depth is known.
  function paint(lctx, count, colors, { lines = false, depth = false, dot = 1.75, fade = false } = {}) {
    const radius = Math.max(dot, 1.15 / scale) * (tiny ? 1.3 : 1);
    if (lines) {
      const width = Math.max(2.2, 1.4 / scale);
      lctx.lineWidth = width; lctx.lineCap = 'round'; lctx.lineJoin = 'round';
      for (let c = 0; c < colors.length; c++) {
        // Runs of consecutive samples become one polyline each.
        const runs = [];
        let run = null, last = -2, lastI = -1;
        for (let i = 0; i < count; i++) {
          if (cs[i] !== c) continue;
          // A skipped index (where a stored trajectory wraps) or a long jump starts a new run.
          const joined = run && seq[i] === last + 1 && Math.abs(xs[i] - xs[lastI]) + Math.abs(ys[i] - ys[lastI]) < 120;
          if (!joined) { run = []; runs.push(run); }
          run.push(i);
          last = seq[i]; lastI = i;
        }
        lctx.strokeStyle = colors[c]; lctx.fillStyle = colors[c];
        for (const points of runs) {
          if (points.length < 2) continue;
          if (!fade) {
            lctx.beginPath(); lctx.moveTo(xs[points[0]], ys[points[0]]);
            for (let k = 1; k < points.length; k++) lctx.lineTo(xs[points[k]], ys[points[k]]);
            lctx.stroke();
            continue;
          }
          // A comet: bright at the head (the first sample), fading along the tail.
          const pieces = 7, per = Math.ceil(points.length / pieces);
          for (let piece = 0; piece < pieces; piece++) {
            const from = piece * per, to = Math.min(points.length - 1, from + per);
            if (to <= from) break;
            lctx.globalAlpha = 1 - .78 * piece / (pieces - 1);
            lctx.lineWidth = width * (1.25 - .5 * piece / (pieces - 1));
            lctx.beginPath(); lctx.moveTo(xs[points[from]], ys[points[from]]);
            for (let k = from + 1; k <= to; k++) lctx.lineTo(xs[points[k]], ys[points[k]]);
            lctx.stroke();
          }
          lctx.globalAlpha = 1;
          lctx.beginPath(); lctx.arc(xs[points[0]], ys[points[0]], width * 1.7, 0, 2 * Math.PI); lctx.fill();
        }
        lctx.lineWidth = width;
      }
      return;
    }
    let minD = Infinity, maxD = -Infinity;
    if (depth) for (let i = 0; i < count; i++) { minD = Math.min(minD, ds[i]); maxD = Math.max(maxD, ds[i]); }
    const span = Math.max(1e-6, maxD - minD), buckets = depth ? BUCKETS : 1;
    for (let b = 0; b < buckets; b++) {
      const near = depth ? b / (buckets - 1) : 1;
      lctx.globalAlpha = depth ? .5 + .5 * near : 1;
      for (let c = 0; c < colors.length; c++) {
        const path = new Path2D();
        for (let i = 0; i < count; i++) {
          if (cs[i] !== c) continue;
          if (depth && Math.min(buckets - 1, Math.floor((ds[i] - minD) / span * buckets)) !== b) continue;
          const r = depth ? radius * (.75 + .45 * near) * Math.min(1.7, ps[i]) : radius;
          if (tiny) path.rect(xs[i] - r, ys[i] - r, 2 * r, 2 * r);
          else { path.moveTo(xs[i] + r, ys[i]); path.arc(xs[i], ys[i], r, 0, 2 * Math.PI); }
        }
        lctx.fillStyle = colors[c]; lctx.fill(path);
      }
    }
    lctx.globalAlpha = 1;
  }

  // `move` scales and shifts the fitted picture about the centre of its box.
  function sample2D(project, template, params, time, box, story, frame, reveal, move) {
    let count = 0;
    const bx = (box.left + box.right) / 2, by = (box.top + box.bottom) / 2;
    const place = (x, y) => { xs[count] = bx + (x - bx) * move.zoom + move.x; ys[count] = by + (y - by) * move.zoom + move.y; };
    // A wide subject may run past the sides of the frame by `bleed` (never into the
    // title or the formula), so it fills more of the 9:16 height. Stories show it whole.
    const bleed = story ? 1 : template.bleed ?? 1;
    const fit = bleed > 1 ? { ...box, left: bx - (bx - box.left) * bleed, right: bx + (box.right - bx) * bleed } : box;
    if (template.indexed || template.reference) {
      const m = fitBox(artBounds(template, project.params), fit, 3);
      const colorOf = colorFunction(template), n = template.n;
      // Small canvases thin out dots; connected lines need every sample to stay joined.
      const step = tiny && !template.lines ? Math.ceil(n / 4500) : 1, end = Math.ceil(n * reveal);
      for (let i = 0; i < end; i += step) {
        const [x, y] = template.indexedPoint(i, time, params);
        if (x !== x || y !== y || x < -40 || x > 440 || y < -40 || y > 751) continue;
        place(m.dx + m.k * x, m.dy + m.k * y); seq[count] = i;
        cs[count] = colorOf ? colorOf(i, params) : template.band ? Math.min(5, Math.floor(i * 6 / n)) : i % 6;
        count++;
      }
      return count;
    }
    const m = fitBox(pointBounds(template, story ? frame.base : params), fit, 340);
    const zoom = story?.zoom?.(frame) ?? 1, cx = (box.left + box.right) / 2, cy = (box.top + box.bottom) / 2;
    const strands = story ? 0 : STRANDS[template.id] ?? 0, out = [0, 0, 0];
    const total = tiny ? 3000 : POINTS, per = strands ? Math.floor(total / strands) : 0, end = Math.ceil(total * reveal);
    for (let j = 0; j < end; j++) {
      let u, v, w, s = 0;
      if (strands) { s = j % strands; u = (Math.floor(j / strands) + .5) / per; v = (s + .5) / strands; w = frac((s + .5) * .75487766625); }
      else { u = U[j]; v = V[j]; w = Z[j]; }
      template.point(u, v, w, time, params, out);
      if (!Number.isFinite(out[0]) || !Number.isFinite(out[1])) continue;
      // Story close-ups zoom about the fitted centre of the picture.
      place(cx + (m.dx + m.k * out[0] - cx) * zoom, cy + (m.dy + m.k * out[1] - cy) * zoom);
      cs[count] = strands ? strandColor(s) : colorBand(out[2], 6); seq[count] = j;
      count++;
    }
    if (frame) frame.mapping = { cx: cx + (m.dx - cx) * zoom, cy: cy + (m.dy - cy) * zoom, r: m.k * zoom };
    return count;
  }

  // ── Fusion: two formulas in one picture, symmetric copies ──────────────
  /** Particle k of M of a template, fitted into `fit`; OK[k] says whether it is drawable. */
  function denseSample2D(template, params, time, fit, M, X, Y, C, OK) {
    if (template.indexed || template.reference) {
      const m = fitBox(artBounds(template, params), fit, 3), colorOf = colorFunction(template), n = template.n;
      for (let k = 0; k < M; k++) {
        const i = Math.min(n - 1, Math.floor((k + .5) * n / M));
        const [x, y] = template.indexedPoint(i, time, params);
        const ok = x === x && y === y && x >= -40 && x <= 440 && y >= -40 && y <= 751;
        OK[k] = ok ? 1 : 0;
        if (!ok) continue;
        X[k] = m.dx + m.k * x; Y[k] = m.dy + m.k * y;
        C[k] = colorOf ? colorOf(i, params) : template.band ? Math.min(5, Math.floor(i * 6 / n)) : i % 6;
      }
      return;
    }
    const m = fitBox(pointBounds(template, params), fit, 340), out = [0, 0, 0];
    const strands = STRANDS[template.id] ?? 0, per = strands ? Math.max(1, Math.floor(M / strands)) : 0;
    for (let k = 0; k < M; k++) {
      let u, v, w, s = 0;
      if (strands) { s = k % strands; u = Math.min(.999999, (Math.floor(k / strands) + .5) / per); v = (s + .5) / strands; w = frac((s + .5) * .75487766625); }
      else { u = U[k]; v = V[k]; w = Z[k]; }
      template.point(u, v, w, time, params, out);
      const ok = Number.isFinite(out[0]) && Number.isFinite(out[1]);
      OK[k] = ok ? 1 : 0;
      if (!ok) continue;
      X[k] = m.dx + m.k * out[0]; Y[k] = m.dy + m.k * out[1];
      C[k] = strands ? strandColor(s) : colorBand(out[2], 6);
    }
  }
  /** Particle k of M in 3D, scaled so the template's projected size is about 1. */
  function dense3D(template, params, time, M, W, OK, pitch) {
    const extent = spatialExtent(template, params, pitch), norm = 1 / Math.max(extent.x, extent.y);
    const total = template.n || 18000;
    for (let k = 0; k < M; k++) {
      sampleSpatialPoint(template, Math.min(total - 1, Math.floor((k + .5) * total / M)), time, params, world);
      const ok = Number.isFinite(world[0] + world[1] + world[2]);
      OK[k] = ok ? 1 : 0;
      if (!ok) continue;
      W[4 * k] = world[0] * norm; W[4 * k + 1] = world[1] * norm; W[4 * k + 2] = world[2] * norm; W[4 * k + 3] = world[3];
    }
  }
  /**
   * Sample one fused layer into xs/ys/cs/seq (ds/ps in 3D) and return the count.
   * A layer is one template, or a morph of A into B. With symmetry the picture
   * is drawn small above the centre and turned n times about it (mirrored
   * copies flip left and right); the copies turn one step per loop.
   */
  function sampleFused(project, layer, time, box, camera, f, move) {
    const { M, shown, s, n, mirrored, spin } = f, spatial = !!camera, morph = !!layer.morph;
    const cx = (box.left + box.right) / 2, cy = (box.top + box.bottom) / 2;
    const flips = mirrored ? 2 : 1;
    let count = 0;
    if (!spatial) {
      let fit = box;
      if (n > 1) {
        const R = Math.min(box.right - box.left, box.bottom - box.top) / 2, h = .42 * R, d = .5 * R;
        fit = { left: cx - h, right: cx + h, top: cy - d - h, bottom: cy - d + h };
      }
      if (morph) {
        denseSample2D(layer.a, layer.pa, time, fit, M, xs, ys, cs, okA);
        denseSample2D(layer.b, layer.pb, time, fit, M, xb, yb, cb, okB);
      } else denseSample2D(layer.template, layer.params, time, fit, M, xs, ys, cs, okA);
      let base = 0;
      for (let k = 0; k < shown; k++) {
        if (!okA[k] || (morph && !okB[k])) continue;
        let x = xs[k], y = ys[k], c = cs[k];
        if (morph) { x += s * (xb[k] - x); y += s * (yb[k] - y); if (HASH[k] < s) c = cb[k]; }
        else c = (c + layer.shift) % 6;
        baseX[base] = x; baseY[base] = y; baseC[base] = c; baseSeq[base] = k; base++;
      }
      for (let j = 0; j < n; j++) {
        const angle = TAU_R * j / n + spin, ca = Math.cos(angle), sa = Math.sin(angle);
        for (let flip = 0; flip < flips; flip++) {
          for (let q = 0; q < base; q++) {
            const x = (flip ? -1 : 1) * (baseX[q] - cx), y = baseY[q] - cy;
            xs[count] = cx + (x * ca - y * sa) * move.zoom + move.x;
            ys[count] = cy + (x * sa + y * ca) * move.zoom + move.y;
            cs[count] = baseC[q]; seq[count] = baseSeq[q] + (j * flips + flip) * (M + 2);
            count++;
          }
        }
      }
      return count;
    }
    const pitch = project.camera?.pitch ?? -.25;
    if (morph) { dense3D(layer.a, layer.pa, time, M, wa, okA, pitch); dense3D(layer.b, layer.pb, time, M, wb, okB, pitch); }
    else dense3D(layer.template, layer.params, time, M, wa, okA, pitch);
    const zoom = (project.camera?.zoom ?? 1) * move.zoom;
    const k = Math.min(box.right - box.left, box.bottom - box.top) / 2 * .97 * zoom;
    const scale = n > 1 ? .45 : 1, offset = n > 1 ? .55 : 0, px = cx + move.x, py = cy + move.y;
    for (let j = 0; j < n; j++) {
      const angle = TAU_R * j / n + spin, ca = Math.cos(angle), sa = Math.sin(angle);
      for (let flip = 0; flip < flips; flip++) {
        for (let q = 0; q < shown; q++) {
          if (!okA[q] || (morph && !okB[q])) continue;
          let x = wa[4 * q], y = wa[4 * q + 1], z = wa[4 * q + 2], tone = wa[4 * q + 3];
          if (morph) {
            x += s * (wb[4 * q] - x); y += s * (wb[4 * q + 1] - y); z += s * (wb[4 * q + 2] - z);
            if (HASH[q] < s) tone = wb[4 * q + 3];
          }
          x = x * scale + offset; y *= scale; z *= scale * (flip ? -1 : 1);
          world[0] = x * ca + z * sa; world[1] = y; world[2] = z * ca - x * sa; world[3] = tone;
          projectSpatialPoint(world, camera, projected);
          if (!Number.isFinite(projected[0]) || !Number.isFinite(projected[1])) continue;
          xs[count] = px + projected[0] * k; ys[count] = py + projected[1] * k;
          ds[count] = projected[2]; ps[count] = projected[3];
          cs[count] = morph ? colorBand(tone, 6) : (colorBand(tone, 6) + layer.shift) % 6;
          seq[count] = q + (j * flips + flip) * (M + 2);
          count++;
        }
      }
    }
    return count;
  }
  function drawFused(lctx, project, template, params, time, box, camera, reveal, move, colors, style, loop) {
    const blend = project.blend, other = blendTemplateOf(project);
    const n = project.symmetry >= 3 ? project.symmetry : 1, mirrored = n > 1 && project.mirror;
    const loopTime = loop ? loop.time : time, duration = loop ? loop.duration : 8;
    const M = Math.max(300, Math.floor((tiny ? 3000 : POINTS) / (n * (mirrored ? 2 : 1))));
    const f = { M, shown: Math.ceil(M * reveal), n, mirrored, spin: n > 1 ? symmetrySpin(n, loopTime, duration) : 0,
      s: other && blend.mode === 'morph' ? morphWeight(blend.amount, loopTime, duration) : 0 };
    const layers = !other ? [{ template, params, shift: 0 }]
      : blend.mode === 'morph' ? [{ morph: true, a: template, pa: params, b: other, pb: blend.params }]
        : [{ template, params, shift: 0 }, { template: other, params: blend.params, shift: 3 }];
    for (const layer of layers) {
      const count = sampleFused(project, layer, time, box, camera, f, move);
      // A morph between a trajectory and a cloud would draw lines across the cloud: dots only.
      const lines = layer.morph ? layer.a.lines === true && layer.b.lines === true : layer.template.lines === true;
      const dot = layer.morph ? (style.dot + (layer.b.dot ?? style.dot)) / 2 : layer.template.dot ?? style.dot;
      paint(lctx, count, colors, { ...style, lines, dot, fade: lines && style.fade, depth: !!camera && !lines });
    }
  }

  function cameraFor(project, time) {
    return prepareSpatialCamera({ ...project.camera,
      yaw: (project.camera?.yaw ?? .45) + (project.autoRotate ? time * AUTO_ROTATE_SPEED : 0), zoom: 1 });
  }

  function sample3D(project, template, params, time, box, camera, reveal, move) {
    const zoom = (project.camera?.zoom ?? 1) * move.zoom;
    const extent = spatialExtent(template, params, project.camera?.pitch ?? -.25);
    const k = Math.min((box.right - box.left) / 2 / extent.x, (box.bottom - box.top) / 2 / extent.y) * .97 * zoom;
    const cx = (box.left + box.right) / 2 + move.x, cy = (box.top + box.bottom) / 2 + move.y;
    const total = template.n || 18000, count = tiny && !template.lines ? Math.min(total, 4500) : total;
    const end = Math.ceil(count * reveal);
    let visible = 0;
    for (let j = 0; j < end; j++) {
      const index = count === total ? j : Math.floor(j * total / count);
      sampleSpatialPoint(template, index, time, params, world);
      projectSpatialPoint(world, camera, projected);
      if (!Number.isFinite(projected[0]) || !Number.isFinite(projected[1])) continue;
      xs[visible] = cx + projected[0] * k; ys[visible] = cy + projected[1] * k;
      ds[visible] = projected[2]; ps[visible] = projected[3];
      cs[visible] = colorBand(world[3], 6); seq[visible] = index;
      visible++;
    }
    return { visible, k, cx, cy };
  }

  function drawAxes(lctx, camera, k, cx, cy, length) {
    lctx.strokeStyle = 'rgba(235,240,255,.55)'; lctx.fillStyle = 'rgba(245,248,255,.9)'; lctx.lineWidth = 1.4;
    for (const axis of [[1, 0, 0], [0, -1, 0], [0, 0, 1]]) {
      const end = axis.map(v => v * length), start = axis.map(v => -v * length);
      const a = projectSpatialPoint([...start, 0], camera, [0, 0, 0, 0]).slice(), b = projectSpatialPoint([...end, 0], camera, [0, 0, 0, 0]).slice();
      if (![a[0], a[1], b[0], b[1]].every(Number.isFinite)) continue;
      const x0 = cx + a[0] * k, y0 = cy + a[1] * k, x1 = cx + b[0] * k, y1 = cy + b[1] * k;
      lctx.beginPath(); lctx.moveTo(x0, y0); lctx.lineTo(x1, y1); lctx.stroke();
      const angle = Math.atan2(y1 - y0, x1 - x0), s = 13;
      lctx.beginPath(); lctx.moveTo(x1, y1);
      lctx.lineTo(x1 - s * Math.cos(angle - .38), y1 - s * Math.sin(angle - .38));
      lctx.lineTo(x1 - s * Math.cos(angle + .38), y1 - s * Math.sin(angle + .38)); lctx.closePath(); lctx.fill();
    }
  }

  function drawText(lctx, view, palette, { opening, elapsed, highlight }) {
    const colors = palette.colors;
    if (view.title) {
      const x = SAFE_AREA.left + 8, y = SAFE_AREA.top + 58;
      // Titles with Chinese use WenKai; Latin-only titles use the formulas' Computer Modern.
      const latin = !CJK.test(view.title);
      lctx.font = '700 ' + (latin ? TITLE_SIZE - 4 : TITLE_SIZE) + 'px ' + (latin ? FONT.main : FONT.kai);
      lctx.textAlign = 'left'; lctx.textBaseline = 'alphabetic';
      const width = Math.min(SAFE_AREA.right - x - 8, lctx.measureText(view.title).width);
      lctx.lineWidth = 7; lctx.lineJoin = 'round'; lctx.strokeStyle = 'rgba(0,0,0,.85)';
      lctx.strokeText(view.title, x, y, width);
      const gradient = lctx.createLinearGradient(x, y - 46, x + width, y);
      gradient.addColorStop(0, '#fffdf0'); gradient.addColorStop(.6, '#ffe9a8'); gradient.addColorStop(1, colors[2]);
      lctx.fillStyle = gradient; lctx.fillText(view.title, x, y, width);
    }
    const f = view.formula;
    if (!f) return;
    // A soft shade keeps the formulas legible over the artwork.
    const shade = lctx.createLinearGradient(0, f.top - 56, 0, f.top + f.height + 18);
    shade.addColorStop(0, 'rgba(0,0,0,0)'); shade.addColorStop(.4, 'rgba(0,0,0,.52)'); shade.addColorStop(1, 'rgba(0,0,0,.66)');
    lctx.fillStyle = shade; lctx.fillRect(0, f.top - 56, W, f.height + 74);
    // Opening: each row types in from the left, one after another.
    const progress = opening ? Math.max(0, (elapsed - OPENING.typeStart) / OPENING.typeRow) : Infinity;
    if (f.system && progress > 0) {
      const x = f.left - 16, top = f.top + 1, bottom = f.top + f.height - 1, mid = (top + bottom) / 2;
      lctx.globalAlpha = Math.min(1, progress);
      lctx.strokeStyle = '#f2f4ff'; lctx.lineWidth = 2.8; lctx.lineCap = 'round';
      lctx.beginPath();
      lctx.moveTo(x + 8, top); lctx.quadraticCurveTo(x, top, x, top + 13); lctx.lineTo(x, mid - 10);
      lctx.quadraticCurveTo(x, mid, x - 8, mid); lctx.quadraticCurveTo(x, mid, x, mid + 10);
      lctx.lineTo(x, bottom - 13); lctx.quadraticCurveTo(x, bottom, x + 8, bottom);
      lctx.stroke();
      lctx.globalAlpha = 1;
    }
    drawFormula(lctx, f.block, f.left, f.top, colors, { highlight, progress, underline: true });
  }

  // Bloom: blurred, downscaled copies of the frame added back on top.
  function composite() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.filter = 'none';
    ctx.drawImage(art.canvas, 0, 0);
    let source = art.canvas;
    for (const glow of glows) {
      glow.ctx.globalCompositeOperation = 'copy'; glow.ctx.imageSmoothingEnabled = true;
      if (canFilter) glow.ctx.filter = 'blur(' + glow.blur + 'px)';
      glow.ctx.drawImage(source, 0, 0, glow.canvas.width, glow.canvas.height);
      if (canFilter) glow.ctx.filter = 'none';
      source = glow.canvas;
    }
    // Screen keeps each palette's hue in dense cores, where adding light would clip to white.
    ctx.imageSmoothingEnabled = true; ctx.globalCompositeOperation = 'screen';
    for (const glow of glows) { ctx.globalAlpha = Math.min(1, glow.alpha * 1.25); ctx.drawImage(glow.canvas, 0, 0, canvas.width, canvas.height); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  function draw(project, time, options = {}) {
    const { exporting = false, elapsed = time, intro = false, loop, highlight } = options;
    const template = templateOf(project);
    const palette = PALETTE_BY_ID.get(project.paletteId) ?? PALETTES[0];
    const spatial = project.viewMode === '3d';
    if (mode !== (spatial ? '3d' : '2d')) { reset(); mode = spatial ? '3d' : '2d'; }
    let params = project.params ?? defaultParams(template);
    const story = project.story && !spatial ? STORIES[template.id] : undefined;
    let frame;
    if (story) {
      const duration = project.duration === 12 ? 12 : 8;
      frame = storyFrame(story, (Math.max(0, elapsed) % duration) / duration, params);
      params = frame.params;
    }
    // The opening grows the picture from its first point, then types the formula.
    const opening = !story && project.intro && (exporting || intro);
    const reveal = Math.min(options.reveal ?? 1, opening ? easeOut(elapsed / OPENING.grow) : 1);
    const move = story || !loop ? { zoom: 1, x: 0, y: 0 } : cameraMove(project.motion, loop.time, loop.duration);
    const lctx = art.ctx;
    lctx.setTransform(scale, 0, 0, scale, 0, 0);
    lctx.filter = 'none'; lctx.shadowBlur = 0;
    const view = layout(project, template, params, lctx);
    // The art may use the full width: only text has to stay inside the safe area.
    const box = { left: story ? 40 : 10, right: story ? 680 : 710, top: story ? 330 : view.artTop, bottom: story ? 900 : view.artBottom };
    const camera = spatial ? cameraFor(project, time) : null;
    const cameraKey = camera ? [camera.cy, camera.sy, camera.cp, camera.sp, project.camera?.zoom].join('/') : '';
    const key = template.id + '/' + palette.id + '/' + canvas.width + '/' + (spatial ? '3d' : '2d');
    const first = key !== identity || previousTime === undefined || time < previousTime || cameraKey !== previousCamera;
    identity = key; previousTime = time; previousCamera = cameraKey;
    lctx.globalCompositeOperation = 'source-over';
    lctx.globalAlpha = project.trails && !first ? .6 : 1;
    lctx.fillStyle = '#000'; lctx.fillRect(0, 0, W, H); lctx.globalAlpha = 1;
    if (template.category === 'cosmos') {
      lctx.fillStyle = '#9aa8c8'; lctx.globalAlpha = .3;
      for (let i = 0; i < 70; i++) lctx.fillRect(20 + 680 * U[i + 9], 60 + 1160 * V[i + 31], i % 9 ? 1.2 : 2, i % 9 ? 1.2 : 2);
      lctx.globalAlpha = 1;
    }
    // Dense prototype-style templates use finer dots so overlaps keep their color.
    const style = { lines: template.lines === true, fade: template.fade === true,
      dot: template.dot ?? (template.reference ? 1.2 : template.indexed ? 1.4 : 1.75) };
    if (reveal > 0 && !story && isFused(project)) {
      drawFused(lctx, project, template, params, time, box, camera, reveal, move, palette.colors, style, loop);
    } else if (reveal > 0) {
      if (spatial) {
        const { visible, k, cx, cy } = sample3D(project, template, params, time, box, camera, reveal, move);
        if (template.axes) {
          const extent = spatialExtent(template, params, project.camera?.pitch ?? -.25);
          drawAxes(lctx, camera, k, cx, cy, .96 * Math.max(extent.x, extent.y));
        }
        paint(lctx, visible, palette.colors, { ...style, depth: !style.lines });
      } else {
        paint(lctx, sample2D(project, template, params, time, box, story, frame, reveal, move), palette.colors, style);
      }
    }
    if (!story) drawText(lctx, view, palette, { opening, elapsed, highlight });
    composite();
    if (story && frame?.mapping) {
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      drawStory(ctx, story, frame, project, palette.colors, frame.mapping.r, frame.mapping.cy, time, frame.mapping.cx,
        { sans: FONT.sans, math: FONT.main, title: FONT.kai });
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
  }

  return { draw, reset };
}
