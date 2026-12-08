const { PI, sin, cos, sqrt, floor, abs } = Math;
const TAU = 2 * PI;
const frac = value => value - floor(value);
const fmt = value => String(Math.round(value * 1000) / 1000);
const control = (label, min, max, step, value) => ({ label, min, max, step, value });
const base = { indexed: true, complex: true, n: 18000, band: true };

export const ORGANIC_PATTERNS = [
  {
    ...base, id: 'phoenix', name: '凤凰翎', category: 'life', palette: 'ember',
    description: '六层羽翼交错振动，翎冠与十八束长尾随气流舒展。',
    params: {
      a: control('翼展', .65, 1.15, .05, 1),
      b: control('羽列', 8, 20, 1, 15),
      c: control('振翅', .2, 1.2, .05, .65),
    },
    indexedPoint(i, t, p) {
      const layer = floor(i / 3000), j = i % 3000;
      if (j < 2100) {
        const side = j % 2 ? -1 : 1;
        const q = floor(j / 2) * p.b / 1050;
        const feather = floor(q), u = frac(q), v = feather / (p.b - 1);
        const angle = -1.25 + 1.36 * v + .025 * layer;
        const length = (111 + 27 * sin(PI * v)) * (1 - .065 * layer);
        const vein = (3 + .75 * layer) * sin(PI * u) * sin(6 * PI * u + .4 * t);
        const x = side * p.a * (20 + u * length * cos(angle) + vein * sin(angle));
        const lift = p.c * 24 * u * sin(1.8 * t + 2.1 * v - .15 * layer);
        const y = 352 + layer * 3 + u * length * sin(angle) - vein * cos(angle) + lift;
        return [200 + x, y];
      }
      if (j < 2700) {
        const q = j - 2100, plume = floor(q / 200), u = (q % 200) / 199;
        const x = (layer - 2.5) * 4.4 + (plume - 1) * (11 + 29 * u)
          + (13 + 10 * u) * sin(6 * u - 1.4 * t + .3 * layer + .6 * plume) * u;
        const y = 378 + 218 * u - layer * 3 + p.c * 8 * sin(7 * u - 1.8 * t) * u;
        return [200 + p.a * x, y];
      }
      const q = j - 2700;
      if (q < 160) {
        const theta = TAU * q / 160, r = 1 + .09 * sin(2 * t);
        return [200 + (7 + layer * 1.4) * cos(theta) * r,
          350 + (30 + layer * 1.9) * sin(theta) * r];
      }
      const q2 = q - 160, crown = floor(q2 / 28), u = (q2 % 28) / 27;
      const spread = (crown - 2) * (.12 + .018 * layer);
      return [200 + (38 + layer * 4) * u * sin(spread + .12 * sin(t)),
        319 - (38 + layer * 4) * u * cos(spread) + 2 * sin(8 * u - t)];
    },
    formula: p => [
      'ℓ = floor(i/3000),  k ∈ {0,…,' + (p.b - 1) + '},  u ∈ [0,1]',
      'θ = −1.25 + 1.36k/' + (p.b - 1) + ' + 0.025ℓ,  L = (111 + 27sin(πk/' + (p.b - 1) + '))(1 − 0.065ℓ)',
      '翼: X = 200 ± ' + fmt(p.a) + '(20 + uL cosθ + ν sinθ)',
      'Y = 352 + 3ℓ + uL sinθ − ν cosθ + ' + fmt(p.c * 24) + 'u sin(1.8t + 2.1k/' + (p.b - 1) + ' − 0.15ℓ)',
      'ν = (3 + 0.75ℓ)sin(πu)sin(6πu + 0.4t)',
    ],
  },
  {
    ...base, id: 'anemone', name: '海葵王冠', category: 'life', palette: 'aurora',
    description: '六圈螺旋触手从脉动的杯冠向上生长，卷曲的细丝环绕中心。',
    params: {
      a: control('触手', 8, 24, 1, 16),
      b: control('卷曲', 2, 7, .25, 4.5),
      c: control('呼吸', .2, 1.2, .05, .8),
    },
    indexedPoint(i, t, p) {
      const layer = floor(i / 3000), j = i % 3000;
      const pulse = 1 + .12 * p.c * sin(1.7 * t - .3 * layer);
      if (j < 2600) {
        const q = j * p.a / 2600, k = floor(q), u = frac(q);
        const theta = TAU * k / p.a + .075 * layer + .12 * t;
        const radius = (40 + layer * 7) * pulse + (55 + layer * 4) * u;
        const phi = TAU * p.b * u - 1.3 * t + theta;
        const coil = (4 + 12 * u) * sin(PI * u);
        const sway = 23 * u * sin(5 * u - 1.4 * t + theta);
        return [200 + .85 * (radius * cos(theta) + coil * cos(phi) + sway),
          430 + .28 * radius * sin(theta) - (165 + layer * 5) * u + .6 * coil * sin(phi)];
      }
      const q = j - 2600, theta = TAU * (q % 40) / 40 + .12 * t;
      const v = floor(q / 40) / 9, phi = v * PI / 2;
      const radius = (40 + layer * 7) * pulse * cos(phi);
      return [200 + .85 * radius * cos(theta), 430 + .28 * radius * sin(theta) + 67 * sin(phi)];
    },
    formula: p => [
      'ℓ = floor(i/3000),  θ = 2πk/' + p.a + ' + 0.075ℓ + 0.12t',
      'P = 1 + ' + fmt(.12 * p.c) + 'sin(1.7t − 0.3ℓ),  r = (40 + 7ℓ)P + (55 + 4ℓ)u',
      'φ = ' + fmt(2 * p.b) + 'πu − 1.3t + θ,  C = (4 + 12u)sin(πu)',
      'X = 200 + 0.85(r cosθ + C cosφ + 23u sin(5u − 1.4t + θ))',
      'Y = 430 + 0.28r sinθ − (165 + 5ℓ)u + 0.6C sinφ',
    ],
  },
  {
    ...base, id: 'lotus-mandala', name: '分形莲华', category: 'botany', palette: 'spectrum',
    description: '六层立体莲瓣交替旋转，每层花瓣又生出细小分瓣与波纹叶脉。',
    params: {
      a: control('主瓣', 6, 12, 1, 8),
      b: control('叶脉', 2, 8, 1, 5),
      c: control('绽放', .5, 1.3, .05, 1),
    },
    indexedPoint(i, t, p) {
      const layer = floor(i / 3000), j = i % 3000;
      const direction = layer % 2 ? -1 : 1;
      const angle = TAU * (j % p.a) / p.a + layer * PI / p.a + direction * .09 * t;
      const opening = .8 + .2 * p.c + .045 * sin(1.1 * t - layer * .4);
      const length = (40 + layer * 9) * opening, baseRadius = 13 + layer * 9;
      if (j < 2400) {
        const q = floor(j / p.a), rows = Math.ceil(2400 / (p.a * 32));
        const u = (q % 32) / 31, s = 2 * (floor(q / 32) + .5) / rows - 1;
        const fold = sin(PI * u);
        const r = baseRadius + length * u;
        const width = .37 * length * Math.pow(fold, .72) * s;
        const z = (14 + layer * 3) * p.c * fold * (1 - s * s)
          + 5 * fold * sin(p.b * PI * u - 1.2 * t + layer);
        return [200 + r * cos(angle) - width * sin(angle),
          402 + .76 * (r * sin(angle) + width * cos(angle)) - z];
      }
      const q = floor((j - 2400) / p.a), branch = q % 3;
      const u = (floor(q / 3) % 20) / 19;
      const side = floor(q / 60) % 2 ? -1 : 1;
      const localAngle = angle + (branch - 1) * .34;
      const r = baseRadius + .57 * length;
      const childLength = .3 * length * u;
      const width = side * .09 * length * sin(PI * u);
      const vein = 3 * sin(PI * u) * sin(p.b * PI * u - t);
      return [200 + r * cos(angle) + childLength * cos(localAngle) - width * sin(localAngle),
        402 + .76 * (r * sin(angle) + childLength * sin(localAngle) + width * cos(localAngle))
          - (19 + layer * 3) * p.c * sin(PI * u) + vein];
    },
    formula: p => [
      'θ = 2πk/' + p.a + ' + ℓπ/' + p.a + ' + (−1)ˡ0.09t,  u ∈ [0,1],  s ∈ [−1,1]',
      'L = (40 + 9ℓ)(' + fmt(.8 + .2 * p.c) + ' + 0.045sin(1.1t − 0.4ℓ)),  r = 13 + 9ℓ + Lu',
      'w = 0.37L sin(πu)⁰·⁷²s,  z = ' + fmt(p.c) + '(14 + 3ℓ)sin(πu)(1 − s²) + 5sin(πu)sin(' + p.b + 'πu − 1.2t + ℓ)',
      'X = 200 + r cosθ − w sinθ,  Y = 402 + 0.76(r sinθ + w cosθ) − z',
      '分瓣: θⱼ = θ + 0.34(j − 1),  Lⱼ = 0.3L,  j ∈ {0,1,2}',
    ],
  },
];
