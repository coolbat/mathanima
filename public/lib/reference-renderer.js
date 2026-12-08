import { SAFE_AREA, usesSafeArea } from './layout.js';

// Preserve the supplied single-file prototype's drawing recipe in 400 × 711 space.
// At 720 × 1280 every coordinate, path batch, color and alpha matches that file
// when the platform safe layout is off (`safeArea: false`).
const W = 400, H = 711, FRAME_SCALE = 720 / W;
// Safe layout in prototype units: text sits inside the platform-safe box.
const SAFE = {
  left: SAFE_AREA.left / FRAME_SCALE + 6, width: (SAFE_AREA.right - SAFE_AREA.left) / FRAME_SCALE - 12,
  formulaTop: SAFE_AREA.top / FRAME_SCALE + 4, title: 590,
};
const lineStep = 15 * 1.55;

// Robust artwork bounds over several moments, cached per template and settings,
// so the fitted framing is stable while the animation plays.
const boundsCache = new Map();
export function artBounds(template, params) {
  const key = template.id + JSON.stringify(params);
  if (boundsCache.has(key)) return boundsCache.get(key);
  const xs = [], ys = [], step = Math.max(1, Math.floor(template.n / 700));
  // Simulations that loop over a longer span are fitted over their whole loop.
  const span = template.period?.(params) ?? 6.5;
  for (const t of [0, 1, 2, 3, 4, 5].map(k => span * k / 5)) {
    for (let i = 0; i < template.n; i += step) {
      const [x, y] = template.indexedPoint(i, t, params);
      if (x !== x || y !== y || x < -20 || x > W + 20 || y < -20 || y > H + 20) continue;
      xs.push(x); ys.push(y);
    }
  }
  const sorted = values => values.sort((a, b) => a - b);
  const pick = (values, q) => values[Math.min(values.length - 1, Math.floor(q * values.length))];
  sorted(xs); sorted(ys);
  const bounds = xs.length
    ? { minX: pick(xs, .005), maxX: pick(xs, .995), minY: pick(ys, .005), maxY: pick(ys, .995) }
    : { minX: 0, maxX: W, minY: 0, maxY: H };
  if (boundsCache.size > 64) boundsCache.clear();
  boundsCache.set(key, bounds);
  return bounds;
}

/** Scale (≤ 1) and offset that keep the artwork clear of the safe-layout text. */
function fitArt(template, project, formulaLines) {
  const top = project.showFormula ? SAFE.formulaTop + formulaLines * lineStep + 14 : 70;
  const bottom = project.title.trim() ? SAFE.title - 40 : 670;
  const left = 12, right = W - 12;
  const b = artBounds(template, project.params);
  const width = Math.max(1, b.maxX - b.minX), height = Math.max(1, b.maxY - b.minY);
  const k = Math.min(1, (bottom - top) / height, (right - left) / width);
  let dx = 0, dy = 0;
  if (k < 1) {
    dx = (left + right) / 2 - k * (b.minX + b.maxX) / 2;
    dy = (top + bottom) / 2 - k * (b.minY + b.maxY) / 2;
  } else {
    // Already fits: move only as far as needed, keeping the original framing.
    dy = Math.max(top - b.minY, Math.min(0, bottom - b.maxY));
    dx = Math.max(left - b.minX, Math.min(0, right - b.maxX));
  }
  return { k, dx, dy };
}

export function createReferenceRenderer(canvas, ctx) {
  let identity, previousTime;
  function reset() { identity = undefined; previousTime = undefined; }

  function draw(template, palette, project, time, { exporting = false, elapsed = time } = {}) {
    const S = canvas.width / W;
    const safe = usesSafeArea(project);
    const formulas = project.showFormula ? template.formula(project.params) : [];
    const fit = safe ? fitArt(template, project, formulas.length) : null;
    const key = [template.id, palette.id, canvas.width, canvas.height].join('/');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    if (identity !== key || previousTime === undefined || time < previousTime) {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    identity = key;
    previousTime = time;
    ctx.fillStyle = project.trails ? 'rgba(0,0,0,.28)' : '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const colors = palette.colors, n = template.n, nb = colors.length;
    ctx.globalCompositeOperation = 'lighter';
    const size = 1.35 * S;
    for (let b = 0; b < nb; b++) {
      ctx.fillStyle = colors[b]; ctx.globalAlpha = .38; ctx.beginPath();
      const i0 = template.band ? Math.floor(b * n / nb) : b;
      const i1 = template.band ? Math.floor((b + 1) * n / nb) : n;
      const di = template.band ? 1 : nb;
      for (let i = i0; i < i1; i += di) {
        const [x, y] = template.indexedPoint(i, time, project.params);
        if (x !== x || y !== y || x < -20 || x > W + 20 || y < -20 || y > H + 20) continue;
        if (fit) ctx.rect((fit.dx + fit.k * x) * S, (fit.dy + fit.k * y) * S, size, size);
        else ctx.rect(x * S, y * S, size, size);
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    if (project.showFormula) {
      const textTop = safe ? SAFE.formulaTop : 18;
      const textLeft = safe ? SAFE.left : 12, textWidth = safe ? SAFE.width : W - 24;
      if (safe) {
        // Solid behind the text, fading out just below the last line.
        const end = textTop + formulas.length * lineStep + 30;
        const gradient = ctx.createLinearGradient(0, 0, 0, end * S);
        gradient.addColorStop(0, 'rgba(0,0,0,.82)');
        gradient.addColorStop((end - 30) / end, 'rgba(0,0,0,.7)');
        gradient.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gradient; ctx.fillRect(0, 0, canvas.width, end * S);
      } else {
        const gradient = ctx.createLinearGradient(0, 0, 0, 130 * S);
        gradient.addColorStop(0, 'rgba(0,0,0,.75)');
        gradient.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gradient; ctx.fillRect(0, 0, canvas.width, 130 * S);
      }
      ctx.save(); ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      let y = textTop;
      let remaining = exporting && project.intro ? Math.max(0, Math.floor((elapsed - .13) * 60)) : Infinity;
      formulas.forEach((line, k) => {
        let fs = 15;
        ctx.font = 'italic ' + fs * S + 'px "Times New Roman",Georgia,serif';
        while (ctx.measureText(line).width > textWidth * S && fs > 9) {
          fs -= .5;
          ctx.font = 'italic ' + fs * S + 'px "Times New Roman",Georgia,serif';
        }
        ctx.fillStyle = colors[k % nb]; ctx.shadowColor = colors[k % nb]; ctx.shadowBlur = 8;
        const text = line.slice(0, remaining);
        remaining -= text.length;
        ctx.fillText(text, textLeft * S, y * S);
        y += fs * 1.55;
      });
      ctx.restore();
    }
    const title = project.title.trim();
    if (title) {
      ctx.save(); ctx.font = 'bold ' + 26 * S + 'px "Noto Serif CJK SC","Songti SC",serif';
      ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.92)';
      ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 12;
      if (safe) ctx.fillText(title, W / 2 * S, SAFE.title * S, (SAFE.width - 20) * S);
      else ctx.fillText(title, W / 2 * S, (H - 48) * S);
      ctx.restore();
    }
  }
  return { draw, reset };
}
