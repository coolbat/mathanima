import { TEMPLATES, PALETTES, TEMPLATE_BY_ID, PALETTE_BY_ID, defaultParams, colorBand } from './templates.js';
import { sampleSpatialPoint, prepareSpatialCamera, projectSpatialPoint, AUTO_ROTATE_SPEED } from './spatial.js';
import { SAFE_AREA, usesSafeArea } from './layout.js';

const W = 720, H = 1280, MAX_POINTS = 18000, DEPTH_BUCKETS = 24;
const FONT = '"SF Pro Text", "PingFang SC", sans-serif';
const SERIF = '"Songti SC", "Noto Serif CJK SC", "STSong", Georgia, serif';
const TAU = 2 * Math.PI;
const nativeGeometry = new Set(['celestial-engine', 'torusknot', 'mobius', 'jellyfish', 'galaxy', 'dragon', 'anemone', 'lotus-mandala']);

function textLine(ctx, text, x, y, size, family, width) {
  ctx.font = size + 'px ' + family;
  const measured = ctx.measureText(text).width;
  if (measured > width) ctx.font = Math.max(12, size * width / measured) + 'px ' + family;
  ctx.fillText(text, x, y, width);
}

function spatialEquations(template, params) {
  if (template.id === 'torusknot') return [
    'θ = 2πu,  r = 0.61 + ' + params.c + ' cos(' + params.b + 'θ)',
    '(x, y, z) = 180(r cos(' + params.a + 'θ + 0.2t), r sin(' + params.a + 'θ + 0.2t), ' + params.c + ' sin(' + params.b + 'θ))',
  ];
  if (template.id === 'mobius') return [
    'θ = 2πu,  s = ' + params.b + '(2v − 1),  r = 0.66 + s cos(' + params.a + 'θ/2)',
    '(x, y, z) = 180(r cos(θ + 0.25t), r sin(θ + 0.25t), s sin(' + params.a + 'θ/2))',
  ];
  // These are explicitly labelled shape parameters, not claimed to be the
  // complete 3D equation: many original formulas describe 2D projections.
  return template.formula(params).slice(0, 2);
}

/** A true XYZ particle renderer sharing the existing captureStream canvas. */
export function createRenderer3D(canvas, ctx = canvas.getContext('2d')) {
  const world = [0, 0, 0, 0], projected = [0, 0, 0, 0];
  const sx = new Float32Array(MAX_POINTS), sy = new Float32Array(MAX_POINTS);
  const depth = new Float32Array(MAX_POINTS), perspective = new Float32Array(MAX_POINTS);
  const bands = new Uint8Array(MAX_POINTS), next = new Int32Array(MAX_POINTS);
  const heads = new Int32Array(DEPTH_BUCKETS * 6);
  let previousTime, previousCamera = '', identity = '';

  function reset() { previousTime = undefined; previousCamera = ''; identity = ''; }

  function draw(project, time, { exporting = false, elapsed = time } = {}) {
    const template = TEMPLATE_BY_ID.get(project.templateId) ?? TEMPLATES[0];
    const palette = PALETTE_BY_ID.get(project.paletteId) ?? PALETTES[0];
    const params = project.params ?? defaultParams(template), colors = palette.colors;
    const tiny = canvas.width < 400;
    const camera = prepareSpatialCamera({ ...project.camera,
      yaw: (project.camera?.yaw ?? .45) + (project.autoRotate ? time * AUTO_ROTATE_SPEED : 0), zoom: 1 });
    const zoom = project.camera?.zoom ?? 1;
    const cameraKey = [camera.cy, camera.sy, camera.cp, camera.sp, zoom].join('/');
    const key = [template.id, palette.id, canvas.width, canvas.height].join('/');
    const first = identity !== key || previousTime === undefined || time < previousTime;
    const cameraMoved = cameraKey !== previousCamera;
    identity = key; previousTime = time; previousCamera = cameraKey;
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = project.trails && !first && !cameraMoved ? .46 : 1;
    ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;

    // Keep the complete construction at full size. A low-resolution thumbnail
    // subsamples evenly across all color layers instead of taking its first band.
    const total = template.n || MAX_POINTS;
    const count = tiny ? Math.min(total, 4200) : total;
    let visible = 0, maxX = 1, maxY = 1, minDepth = Infinity, maxDepth = -Infinity;
    for (let k = 0; k < count; k++) {
      const index = tiny ? Math.floor(k * total / count) : k;
      sampleSpatialPoint(template, index, time, params, world);
      projectSpatialPoint(world, camera, projected);
      if (!Number.isFinite(projected[0]) || !Number.isFinite(projected[1])) continue;
      sx[visible] = projected[0]; sy[visible] = projected[1]; depth[visible] = projected[2]; perspective[visible] = projected[3];
      bands[visible] = colorBand(world[3], colors.length);
      maxX = Math.max(maxX, Math.abs(projected[0])); maxY = Math.max(maxY, Math.abs(projected[1]));
      minDepth = Math.min(minDepth, projected[2]); maxDepth = Math.max(maxDepth, projected[2]);
      visible++;
    }
    // Safe layout: formulas below the platform tabs, title above the caption area.
    const safe = usesSafeArea(project), shift = safe ? 125 : 0;
    const artTop = project.showFormula ? 244 + shift : 24;
    const artBottom = project.title ? (safe ? 1000 : 1086) : 1256;
    const centerY = safe ? (artTop + artBottom) / 2 : project.showFormula ? 670 : project.title ? 620 : 640;
    const halfHeight = safe ? (artBottom - artTop) / 2 - 20 : project.showFormula ? 370 : project.title ? 450 : 540;
    // Zoom acts after fitting, so it remains a real camera control. This stage
    // framing also keeps tall creatures and extreme parameter values readable.
    const scale = Math.min(300 / maxX, halfHeight / maxY, 2.5) * zoom;
    const span = Math.max(1, maxDepth - minDepth);
    heads.fill(-1);
    for (let i = 0; i < visible; i++) {
      const bucket = Math.min(DEPTH_BUCKETS - 1, Math.floor((depth[i] - minDepth) / span * DEPTH_BUCKETS));
      const slot = bucket * 6 + bands[i]; next[i] = heads[slot]; heads[slot] = i;
    }

    ctx.save();
    ctx.beginPath(); ctx.rect(16, artTop, W - 32, artBottom - artTop); ctx.clip();
    // Very sparse stars establish scale without competing with the artwork.
    if (template.category === 'cosmos') {
      ctx.fillStyle = '#8dacc5'; ctx.globalAlpha = .23;
      for (let i = 0; i < 44; i++) {
        const x = 28 + ((i * 137.508) % 664), y = 280 + ((i * 211.713) % 760);
        ctx.fillRect(x, y, i % 7 === 0 ? 1.5 : .8, i % 7 === 0 ? 1.5 : .8);
      }
    }
    const dots = tiny ? 1.5 : 1;
    // Far particles are drawn first. Source-over cores occlude particles behind
    // them; depth also controls brightness and projected radius.
    for (let bucket = 0; bucket < DEPTH_BUCKETS; bucket++) {
      const nearness = bucket / (DEPTH_BUCKETS - 1);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = .50 + .48 * nearness;
      for (let color = 0; color < colors.length; color++) {
        const path = new Path2D();
        for (let i = heads[bucket * 6 + color]; i !== -1; i = next[i]) {
          const radius = dots * (.95 + .40 * nearness) * Math.min(1.8, perspective[i]);
          const x = 360 + sx[i] * scale, y = centerY + sy[i] * scale;
          path.moveTo(x + radius, y); path.arc(x, y, radius, 0, TAU);
        }
        ctx.fillStyle = colors[color]; ctx.fill(path);
      }
    }
    // Small additive halos retain the supplied examples' luminous color,
    // without a costly blur or washing every intersecting layer into white.
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = tiny ? .20 : .18;
    for (let color = 0; color < colors.length; color++) {
      const glow = new Path2D();
      for (let i = 0; i < visible; i += 3) {
        if (bands[i] !== color) continue;
        const radius = dots * 3.0 * Math.min(1.6, perspective[i]);
        const x = 360 + sx[i] * scale, y = centerY + sy[i] * scale;
        glow.moveTo(x + radius, y); glow.arc(x, y, radius, 0, TAU);
      }
      ctx.fillStyle = colors[color]; ctx.fill(glow);
    }
    ctx.restore(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';

    if (project.showFormula) {
      const textLeft = safe ? SAFE_AREA.left + 6 : 42, textWidth = safe ? SAFE_AREA.right - SAFE_AREA.left - 12 : W - 84;
      ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, W, 242 + shift);
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = colors[0]; ctx.fillRect(textLeft, 48 + shift, 28, 2);
      ctx.font = '500 14px ' + FONT;
      ctx.fillText('形态参数  /  ' + (nativeGeometry.has(template.id) || template.spatial ? '3D GEOMETRY' : 'LAYERED SURFACE'), textLeft + 40, 54 + shift);
      const lines = [...spatialEquations(template, params),
        'P′ = Rₓ(俯仰) Rᵧ(环绕) · (x, y, z)',
        '(X, Y) = 中心 + 缩放 · 600 / (600 − z′) · (x′, y′)',
      ];
      let remaining = exporting && project.intro ? Math.max(0, Math.floor((elapsed - .13) * 70)) : Infinity;
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].slice(0, Math.max(0, remaining)); remaining -= line.length;
        ctx.fillStyle = i < 2 ? colors[(i + 1) % colors.length] : '#b5c0d1';
        textLine(ctx, line, textLeft, 95 + shift + i * 35, i < 2 ? 22 : 20, '"Times New Roman", "Songti SC", serif', textWidth);
      }
    }
    if (project.title) {
      const baseline = safe ? 1062 : 1174, fadeTop = baseline - 124;
      const fade = ctx.createLinearGradient(0, fadeTop, 0, H);
      fade.addColorStop(0, '#00000000'); fade.addColorStop(.45, '#000000ed'); fade.addColorStop(1, '#000000');
      ctx.fillStyle = fade; ctx.fillRect(0, fadeTop, W, H - fadeTop);
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#f3efff';
      textLine(ctx, project.title, W / 2, baseline, 52, SERIF, safe ? 560 : W - 90);
      ctx.fillStyle = colors[2]; ctx.fillRect(W / 2 - 12, baseline + 37, 24, 1.5);
      ctx.textAlign = 'left';
    }
  }
  return { draw, reset };
}
