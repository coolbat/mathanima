// World-space geometry is deliberately independent of the canvas and camera.
// The original two-dimensional templates are never changed by this module.
const { PI, sin, cos, sqrt, floor, acos } = Math;
const TAU = PI * 2;
export const AUTO_ROTATE_SPEED = .12;
const frac = x => x - floor(x);
const U = new Float64Array(18000), V = new Float64Array(18000), Q = new Float64Array(18000);
for (let i = 0; i < U.length; i++) {
  U[i] = frac((i + .5) * .61803398875);
  V[i] = frac((i + .5) * .41421356237);
  Q[i] = frac((i + .5) * .75487766625);
}
const set = (out, x, y, z, tone) => {
  out[0] = x; out[1] = y; out[2] = z; out[3] = tone;
  return out;
};

/** Fill [x, y, z, paletteTone]. World axes: x right, y down, z towards camera. */
export function sampleSpatialPoint(template, index, t, p, out) {
  const i = index % (template.n || U.length);
  // Patterns defined in world space supply their own 3D geometry.
  if (template.spatial) return template.spatial(i, t, p, out);
  const u = U[i], v = V[i], w = Q[i];
  const g = floor(i / 3000), j = i % 3000;
  const tone = template.band ? (Math.ceil((i + 1) * 6 / template.n) - 1) / 6 : (i % 6) / 6;
  switch (template.id) {
    case 'celestial-engine': {
      let x, y, z;
      if (g === 0) {
        const phi = acos(1 - 2 * ((j % 150) + .5) / 150), theta = TAU * floor(j / 150) / 20 + .28 * t;
        const r = 33 * (1 + .18 * p.c * sin(p.a * theta + 3 * phi - 1.3 * t));
        x = r * sin(phi) * cos(theta); y = r * cos(phi); z = r * sin(phi) * sin(theta);
      } else {
        const family = floor(j / 1000), k = j % 1000;
        const theta = TAU * (k % 250) / 250, strip = floor(k / 250) / 3;
        const r = 42 + 19 * g + 4 * family + 5 * (strip - .5) + 5 * sin(p.a * theta + .7 * g + .5 * t);
        x = r * cos(theta); y = r * sin(theta); z = 5 * sin(TAU * strip + p.a * theta + .7 * t);
        const alpha = .35 + .41 * g + .26 * (family - 1) + .35 * p.b * sin(.25 * t + g);
        const oldY = y; y = oldY * cos(alpha) - z * sin(alpha); z = oldY * sin(alpha) + z * cos(alpha);
      }
      const beta = .6 * g + (g % 2 ? .18 : -.13) * t;
      return set(out, x * cos(beta) + z * sin(beta), y, z * cos(beta) - x * sin(beta), tone);
    }
    case 'torusknot': {
      const a = TAU * u, angle = p.a * a + .2 * t, r = .61 + p.c * cos(p.b * a);
      const tube = .025 + .018 * v, cross = TAU * w;
      return set(out, 180 * (r + tube * cos(cross)) * cos(angle),
        180 * (r + tube * cos(cross)) * sin(angle),
        180 * (p.c * sin(p.b * a) + tube * sin(cross)), .58 * u + .42 * v);
    }
    case 'mobius': {
      const a = TAU * u, s = p.b * (2 * v - 1), r = .66 + s * cos(p.a * a / 2), angle = a + .25 * t;
      const x = 180 * r * cos(angle), y = 180 * r * sin(angle), z = 180 * s * sin(p.a * a / 2);
      // The original viewing-angle control now tilts the actual strip in space.
      const tilt = acos(Math.min(1, p.c));
      return set(out, x, y * cos(tilt) + z * sin(tilt), z * cos(tilt) - y * sin(tilt), .63 * u + .37 * v);
    }
    case 'jellyfish': {
      const theta = (i % 200) / 200 * TAU, section = floor(i / 200) / 80;
      const pulse = 1 + p.a * .25 * sin(t * 2 - section * 3);
      if (section < .35) {
        const phi = section / .35 * PI / 2;
        const r = 130 * sin(phi) * pulse * (1 + .05 * sin(p.b * theta + t * 3));
        return set(out, r * cos(theta), -115 - 95 * cos(phi) * pulse, r * sin(theta), tone);
      }
      const strand = (section - .35) / .65;
      const angle = Math.round(theta / TAU * p.b * 3) / (p.b * 3) * TAU;
      const r = 130 * pulse * (1 - strand * .55) + 3 * sin(i);
      const sway = 28 * strand * sin(strand * 9 - t * 3 + angle * 2);
      return set(out, r * cos(angle) + sway, -115 + strand * 360 + 8 * sin(strand * 12 - t * 2),
        r * sin(angle) + 20 * strand * cos(strand * 9 - t * 3 + angle * 2), tone);
    }
    case 'galaxy': {
      const r = sqrt((i % 997) / 997) * 175, arm = i % p.a;
      const noise = frac(sin(i * 12.9898) * 43758.5453) - .5;
      const theta = r / 175 * p.b * PI + arm * TAU / p.a + t * .35 + noise * (.9 - r / 300);
      const pulse = 1 + .08 * sin(r / 12 - t * 2);
      const x = r * cos(theta) * pulse, diskY = r * sin(theta) * pulse;
      const height = noise * (9 + 17 * (1 - r / 175)) + 8 * sin(theta * 2 - t) * r / 175;
      return set(out, x, .72 * diskY - .69 * height, .69 * diskY + .72 * height, tone);
    }
    case 'dragon': {
      const x = i % 140, y = i / 140, k = (4 + p.a * sin(y / 9 - t)) * cos(x / 22);
      const e = y / 9 - 6, d = sqrt(k * k + e * e);
      const q = 2 * sin(k * 1.5) + .3 / k + sin(y / 25) * k * (6 + 2 * sin(e * p.b / 4 - d * 2 + t * 2));
      const phase = d / 3 - t / 2;
      return set(out, q * 2.4 + 45 * cos(phase), -210 + q * sin(phase) * 1.5 + d * 50,
        45 * sin(phase) + q * 1.35 * cos(phase) + 6 * sin(k + e), tone);
    }
    case 'heartflower': {
      const theta = i / 16000 * TAU * 40, layer = (i % 40) / 40;
      const r = (60 + 110 * layer) * (1 - p.b + p.b * Math.abs(sin(p.a * theta / 2 + t * (.6 + layer))));
      const angle = theta + layer * 1.2 * sin(t * .7);
      return set(out, r * cos(angle), r * sin(angle),
        64 * (layer - .5) + 25 * sin(p.a * theta / 2 + .6 * t) * (1 - layer), tone);
    }
    case 'anemone': {
      const pulse = 1 + .12 * p.c * sin(1.7 * t - .3 * g);
      if (j < 2600) {
        const q = j * p.a / 2600, k = floor(q), strand = frac(q);
        const theta = TAU * k / p.a + .075 * g + .12 * t;
        const r = (40 + g * 7) * pulse + (55 + g * 4) * strand;
        const phi = TAU * p.b * strand - 1.3 * t + theta;
        const coil = (4 + 12 * strand) * sin(PI * strand), sway = 23 * strand * sin(5 * strand - 1.4 * t + theta);
        return set(out, .85 * (r * cos(theta) + coil * cos(phi) + sway),
          75 - (165 + g * 5) * strand + .6 * coil * sin(phi), .85 * (r * sin(theta) + coil * sin(phi)), tone);
      }
      const q = j - 2600, theta = TAU * (q % 40) / 40 + .12 * t, phi = floor(q / 40) / 9 * PI / 2;
      const r = (40 + g * 7) * pulse * cos(phi);
      return set(out, .85 * r * cos(theta), 75 + 67 * sin(phi), .85 * r * sin(theta), tone);
    }
    case 'lotus-mandala': {
      const angle = TAU * (j % p.a) / p.a + g * PI / p.a + (g % 2 ? -1 : 1) * .09 * t;
      const length = (40 + g * 9) * (.8 + .2 * p.c + .045 * sin(1.1 * t - g * .4)), base = 13 + g * 9;
      let x, y, height;
      if (j < 2400) {
        const q = floor(j / p.a), rows = Math.ceil(2400 / (p.a * 32));
        const along = (q % 32) / 31, s = 2 * (floor(q / 32) + .5) / rows - 1, fold = sin(PI * along);
        const r = base + length * along, width = .37 * length * Math.pow(fold, .72) * s;
        height = (14 + g * 3) * p.c * fold * (1 - s * s) + 5 * fold * sin(p.b * PI * along - 1.2 * t + g);
        x = r * cos(angle) - width * sin(angle); y = r * sin(angle) + width * cos(angle);
      } else {
        const q = floor((j - 2400) / p.a), branch = q % 3, along = (floor(q / 3) % 20) / 19;
        const side = floor(q / 60) % 2 ? -1 : 1, local = angle + (branch - 1) * .34;
        const r = base + .57 * length, child = .3 * length * along, width = side * .09 * length * sin(PI * along);
        x = r * cos(angle) + child * cos(local) - width * sin(local);
        y = r * sin(angle) + child * sin(local) + width * cos(local);
        height = (19 + g * 3) * p.c * sin(PI * along) - 3 * sin(PI * along) * sin(p.b * PI * along - t);
      }
      // Petal height is retained as a third coordinate instead of flattened.
      return set(out, x, .76 * y - .65 * height, .65 * y + .76 * height + (g - 2.5) * 4, tone);
    }
    case 'mandala': {
      const point = template.indexedPoint(i, t, p), angle = Math.atan2(point[1] - 385, point[0] - 200);
      const strip = floor(j / 250) / 11;
      return set(out, point[0] - 200, point[1] - 385,
        15 * (g - 2.5) + (9 + 8 * strip) * sin(p.a * angle + p.b * TAU * strip - t * .4), tone);
    }
    case 'binary-vortex': {
      const point = template.indexedPoint(i, t, p), side = g < 3 ? -1 : 1;
      const radial = sqrt(frac((j + .5) * .61803398875));
      const depth = j < 2600 ? side * 23 + (g % 3 - 1) * 10 + 26 * radial * sin(TAU * v + side * t * .38)
        : 45 * sin(PI * ((j - 2600) % 100) / 99) * cos(g + t * .3);
      return set(out, point[0] - 200, point[1] - 385, depth, tone);
    }
    case 'phoenix': {
      const point = template.indexedPoint(i, t, p);
      let depth;
      if (j < 2100) {
        const q = floor(j / 2) * p.b / 1050, along = frac(q), feather = floor(q) / (p.b - 1);
        depth = (g - 2.5) * 8 + 65 * along * p.c * cos(1.8 * t + 2.1 * feather - .15 * g);
      } else if (j < 2700) {
        const along = ((j - 2100) % 200) / 199;
        depth = (g - 2.5) * 8 + 32 * along * cos(6 * along - 1.4 * t + .3 * g);
      } else depth = (g - 2.5) * 6 + 8 * sin(TAU * (j - 2700) / 160);
      return set(out, point[0] - 200, point[1] - 405, depth, tone);
    }
    default: {
      if (!template.point) {
        // Indexed pictures without native 3D keep their frontal shape with gentle
        // relief; strand-colored templates keep each strand's color.
        const [x, y] = template.indexedPoint(i, t, p);
        if (!Number.isFinite(x) || !Number.isFinite(y)) return set(out, NaN, NaN, NaN, 0);
        const sx = (x - 200) / 175, sy = (y - 385) / 175;
        const color = template.colorOf ? (template.colorOf(i, p) + .5) / 6
          : template.strand ? frac(template.strand(i, p) * .61803398875 + .21) : tone;
        return set(out, x - 200, y - 385, 28 * sin(2.4 * sx - .4 * t) * cos(1.7 * sy) + 26 * (w - .5), color);
      }
      // Planar motifs become folded/layered surfaces. Their existing frontal
      // silhouette and parameter animation are preserved, with explicit depth.
      template.point(u, v, w, t, p, out);
      const x = out[0], y = out[1], color = out[2];
      const radius = sqrt(x * x + y * y), angle = Math.atan2(y, x);
      let z;
      if (template.category === 'cosmos') {
        z = 58 * sin(angle * 2 + radius * 3 - t * .2) * Math.min(radius, 1) + 26 * (w - .5);
      } else if (template.category === 'botany') {
        z = 44 * radius * radius + 24 * sin(3 * angle + radius * 4 - t * .35) + 12 * (w - .5);
      } else if (template.category === 'life') {
        z = 42 * sin(x * 2.6 - t * .45) * cos(y * 2) + 24 * (w - .5);
      } else {
        z = 34 * sin(x * 3 + t * .3) * cos(y * 3 - t * .2) + 36 * (w - .5);
      }
      return set(out, x * 175, y * 175, z, color);
    }
  }
}

/** Precompute rotation once per frame, avoiding per-particle camera trig. */
export function prepareSpatialCamera(camera = {}) {
  const yaw = Number.isFinite(camera.yaw) ? camera.yaw : .45;
  const pitch = Number.isFinite(camera.pitch) ? camera.pitch : -.25;
  return { cy: cos(yaw), sy: sin(yaw), cp: cos(pitch), sp: sin(pitch),
    zoom: Number.isFinite(camera.zoom) ? camera.zoom : 1 };
}

/** Fill [screenX, screenY, depth, perspective] in centered, unscaled units. */
export function projectSpatialPoint(point, camera, out) {
  const c = camera && Number.isFinite(camera.cy) ? camera : prepareSpatialCamera(camera);
  const x = point[0] * c.cy + point[2] * c.sy;
  const z = point[2] * c.cy - point[0] * c.sy;
  const y = point[1] * c.cp - z * c.sp;
  const depth = point[1] * c.sp + z * c.cp;
  // Clipping keeps singular reference samples and the near plane out of paths.
  if (!Number.isFinite(x + y + depth) || Math.abs(point[0]) > 420 || Math.abs(point[1]) > 480 || Math.abs(point[2]) > 420 || depth >= 560) {
    out[0] = NaN; out[1] = NaN; out[2] = depth; out[3] = 0;
    return out;
  }
  const perspective = 600 / (600 - depth);
  out[0] = x * perspective * c.zoom; out[1] = y * perspective * c.zoom;
  out[2] = depth; out[3] = perspective;
  return out;
}
