// Original indexed particle constructions. Each 3,000-point band keeps its own
// color while sharing the prototype's black canvas and additive-light recipe.
const { PI, sin, cos, sqrt, acos } = Math;
const TAU = 2 * PI;
const count = 18_000;
const bandSize = count / 6;
const control = (label, min, max, step, value) => ({ label, min, max, step, value });
const f = value => String(Math.round(value * 1000) / 1000);
const fraction = value => value - Math.floor(value);

export const COSMIC_PATTERNS = [
  {
    id: 'mandala', name: '千瓣曼陀罗', category: 'geometry',
    description: '六层花轮反向旋转，细密褶线在呼吸中交织成彩色曼陀罗。',
    palette: 'spectrum', indexed: true, complex: true, n: count, band: true,
    params: {
      a: control('花轮瓣数', 6, 14, 1, 9),
      b: control('褶线扭转', .3, 1.2, .05, .75),
      c: control('呼吸幅度', .2, 1.2, .05, .8),
    },
    indexedPoint(i, t, p) {
      const g = Math.floor(i / bandSize), j = i % bandSize;
      const u = (j % 250) / 250, v = Math.floor(j / 250) / 11;
      const direction = g % 2 ? -1 : 1;
      const phase = direction * .16 * t + .37 * g;
      const theta = TAU * u + phase;
      const petal = p.a * theta + .7 * g - direction * .35 * t;
      const breath = 1 + .04 * p.c * sin(1.4 * t - .65 * g);
      const r = (28 + 22 * g + 14 * v) * (.83 + .15 * cos(petal)) * breath;
      const angle = theta + p.b * .18 * v * sin(petal - .4 * t)
        + .024 * sin(3 * petal + TAU * v);
      return [200 + r * cos(angle), 385 + r * sin(angle)];
    },
    formula: p => [
      'g = floor(i/3000),  u = (i mod 250)/250,  v = floor((i mod 3000)/250)/11',
      'σ = (−1)ᵍ,  θ = 2πu + 0.16σt + 0.37g,  φ = ' + p.a + 'θ + 0.7g − 0.35σt',
      'r = (28 + 22g + 14v)(0.83 + 0.15cos φ)(1 + ' + f(.04 * p.c) + 'sin(1.4t − 0.65g))',
      'ψ = θ + ' + f(.18 * p.b) + 'v sin(φ − 0.4t) + 0.024sin(3φ + 2πv)',
      'X = 200 + r cos ψ,   Y = 385 + r sin ψ',
    ],
  },
  {
    id: 'binary-vortex', name: '双生星涡', category: 'cosmos',
    description: '两座分层星涡相向盘旋，六束潮汐丝带在双星之间流动。',
    palette: 'spectrum', indexed: true, complex: true, n: count, band: true,
    params: {
      a: control('旋臂数量', 2, 6, 1, 3),
      b: control('潮汐缠绕', 1, 4, .1, 2.6),
      c: control('双星间距', .6, 1.2, .05, .95),
    },
    indexedPoint(i, t, p) {
      const g = Math.floor(i / bandSize), j = i % bandSize;
      const side = g < 3 ? -1 : 1, ribbon = g % 3;
      let x, y;
      if (j < 2600) {
        // Two independent low-discrepancy coordinates fill the ribbon surface;
        // they avoid the correlated radius/angle samples that form thin coils.
        const u = fraction((j + .5) * .61803398875);
        const v = fraction((j + .5) * .41421356237);
        if (j < 150) {
          const r = 9 * sqrt(u), theta = TAU * v + .6 * side * t;
          x = side * 58 * p.c + r * cos(theta);
          y = .72 * r * sin(theta);
        } else {
          const arm = Math.floor(v * p.a), across = fraction(v * p.a) - .5;
          const r = (8 + 72 * sqrt(u) + 2 * cos(32 * PI * u) * sin(TAU * v))
            * (1 + .025 * sin(1.4 * t - 12 * u));
          const theta = side * (TAU * arm / p.a + 1.8 * p.b * PI * (1 - u) - .38 * t)
            + .28 * (ribbon - 1) + .24 * across;
          x = side * 58 * p.c + r * cos(theta);
          y = .72 * r * sin(theta);
        }
      } else {
        const k = j - 2600;
        const s = (k % 100) / 99, lane = Math.floor(k / 100) / 3 - .5;
        x = 58 * p.c * (2 * s - 1);
        y = sin(PI * s) * (10 * (g - 2.5) + 7 * p.b * sin(4 * PI * s - t + g))
          + 2 * lane;
      }
      const orbit = PI / 4 + .17 * t;
      return [200 + x * cos(orbit) - y * sin(orbit),
        385 + 1.25 * (x * sin(orbit) + y * cos(orbit))];
    },
    formula: p => [
      'u = frac((j + 0.5)·0.618034),  v = frac((j + 0.5)·0.414214),  m = floor(' + p.a + 'v)',
      'r = (8 + 72√u + 2cos(32πu)sin(2πv))(1 + 0.025sin(1.4t − 12u))',
      'θ = σ(2πm/' + p.a + ' + ' + f(1.8 * p.b) + 'π(1 − u) − 0.38t) + 0.28(g mod 3 − 1) + 0.24ℓ',
      '星涡: x = ' + f(58 * p.c) + 'σ + r cos θ,  y = 0.72r sin θ; 潮汐: y = sin(πs)(10(g − 2.5) + ' + f(7 * p.b) + 'sin(4πs − t + g)) + 2ℓ',
      'ω = π/4 + 0.17t,  X = 200 + x cos ω − y sin ω,  Y = 385 + 1.25(x sin ω + y cos ω)',
    ],
  },
  {
    id: 'celestial-engine', name: '天穹仪', category: 'geometry',
    description: '十五道折纹轨环绕着脉动星核，倾斜、穿插并缓缓翻转。',
    palette: 'spectrum', indexed: true, complex: true, n: count, band: true,
    params: {
      a: control('轨环折纹', 3, 9, 1, 5),
      b: control('轨面倾转', .2, 1.2, .05, .75),
      c: control('星核脉动', .2, 1.2, .05, .8),
    },
    indexedPoint(i, t, p) {
      const g = Math.floor(i / bandSize), j = i % bandSize;
      let x, y, z;
      if (g === 0) {
        const u = ((j % 150) + .5) / 150, v = Math.floor(j / 150) / 20;
        const phi = acos(1 - 2 * u), theta = TAU * v + .28 * t;
        const r = 33 * (1 + .18 * p.c * sin(p.a * theta + 3 * phi - 1.3 * t));
        x = r * sin(phi) * cos(theta);
        y = r * cos(phi);
        z = r * sin(phi) * sin(theta);
      } else {
        const family = Math.floor(j / 1000), k = j % 1000;
        const theta = TAU * (k % 250) / 250, v = Math.floor(k / 250) / 3;
        const r = 42 + 19 * g + 4 * family + 5 * (v - .5)
          + 5 * sin(p.a * theta + .7 * g + .5 * t);
        x = r * cos(theta);
        y = r * sin(theta);
        z = 5 * sin(TAU * v + p.a * theta + .7 * t);
        const spread = .26 * (family - 1);
        const alpha = .35 + .41 * g + spread + .35 * p.b * sin(.25 * t + g);
        const tiltedY = y * cos(alpha) - z * sin(alpha);
        z = y * sin(alpha) + z * cos(alpha);
        y = tiltedY;
      }
      const beta = .6 * g + (g % 2 ? .18 : -.13) * t;
      const projectedX = x * cos(beta) + z * sin(beta);
      return [200 + projectedX, 385 + 1.2 * y];
    },
    formula: p => [
      'g = floor(i/3000),  θ = 2πu,  轨环: r = 42 + 19g + 4h + 5(v − 0.5) + 5sin(' + p.a + 'θ + 0.7g + 0.5t)',
      '(x,y,z) = (r cos θ, r sin θ, 5sin(2πv + ' + p.a + 'θ + 0.7t))',
      '星核: θc = 2πv + 0.28t,  φ = arccos(1 − 2u),  ρ = 33(1 + ' + f(.18 * p.c) + 'sin(' + p.a + 'θc + 3φ − 1.3t))',
      'α = 0.35 + 0.41g + 0.26(h − 1) + ' + f(.35 * p.b) + 'sin(0.25t + g),  β = 0.6g + (g mod 2 ? 0.18 : −0.13)t',
      '(x′,y′,z′) = Rᵧ(β)Rₓ(α)(x,y,z),  X = 200 + x′,  Y = 385 + 1.2y′  (星核用球坐标，α = 0)',
    ],
  },
];
