// Typeset (TeX-subset) formulas drawn on the neon canvas, one entry per
// template, in Chinese or English. They follow the plain `template.formula`
// lines, which stay the source for copying and for the classic style, but
// leave out bookkeeping so the lines stay short enough to read on a phone.
// Labels go through `T` so an English video never shows Chinese.
const f = x => String(Math.round(x * 1000) / 1000).replace('-', '−');
const g = x => String(Math.round(x * 100) / 100).replace('-', '−');
const T = (lang, zh, en) => '\\text{' + (lang === 'en' ? en : zh) + '}';
const TAU = 2 * Math.PI;

export const SYSTEMS = new Set(['lorenz', 'rossler']);

export const TEX = {
  dragon: p => [
    'x = i \\bmod 140,\\quad y = \\frac{i}{140},\\quad e = \\frac{y}{9} - 6',
    'k = (4 + ' + g(p.a) + '\\sin(\\frac{y}{9} - t))\\cos\\frac{x}{22},\\quad d = \\sqrt{k^2 + e^2}',
    'q = 2\\sin(1.5k) + \\frac{0.3}{k} + \\sin(\\frac{y}{25})\\, k\\,(6 + 2\\sin(' + g(p.b / 4) + 'e - 2d + 2t))',
    'c = \\frac{d}{3} - \\frac{t}{2},\\quad X = 2.4q + 45\\cos c + 200,\\quad Y = 1.5q\\sin c + 50d + 170',
  ],
  jellyfish: (p, lang) => [
    'u = \\frac{2π(i \\bmod 200)}{200},\\quad v = \\frac{\\lfloor i/200 \\rfloor}{80},\\quad P = 1 + ' + g(p.a * .25) + '\\sin(2t - 3v)',
    'r = 130P\\sin w\\,(1 + 0.05\\sin(' + p.b + 'u + 3t))',
    'X = 200 + r\\cos u,\\quad Y = 250 - 95P\\cos w',
    T(lang, '触须', 'tentacles') + ':\\ X \\leftarrow X + 28w\\sin(9w - 3t + 2u),\\quad Y = 250 + 360w',
  ],
  galaxy: p => [
    'r = 175\\sqrt{\\frac{i \\bmod 997}{997}},\\quad m = i \\bmod ' + p.a,
    'θ = ' + g(p.b) + 'π\\frac{r}{175} + \\frac{2πm}{' + p.a + '} + 0.35t + ε',
    'X = 200 + r\\cos θ\\,(1 + 0.08\\sin(\\frac{r}{12} - 2t))',
    'Y = 400 + 0.62r\\sin θ\\,(1 + 0.08\\sin(\\frac{r}{12} - 2t))',
  ],
  heartflower: p => [
    'θ = \\frac{80π i}{N},\\quad ℓ = \\frac{i \\bmod 40}{40},\\quad ρ = 60 + 110ℓ',
    'r = ρ\\left(' + g(1 - p.b) + ' + ' + g(p.b) + '\\left|\\sin(\\frac{' + p.a + 'θ}{2} + (0.6 + ℓ)t)\\right|\\right)',
    'X = 200 + r\\cos(θ + 1.2ℓ\\sin 0.7t)',
    'Y = 380 + r\\sin(θ + 1.2ℓ\\sin 0.7t)',
  ],
  mandala: p => [
    'θ = 2πu + 0.16σt,\\quad φ = ' + p.a + 'θ - 0.35σt,\\quad σ = (−1)^g',
    'r = (28 + 22g)(0.83 + 0.15\\cos φ)B,\\quad B = 1 + ' + f(.04 * p.c) + '\\sin 1.4t',
    'ψ = θ + ' + f(.18 * p.b) + 'v\\sin(φ - 0.4t)',
    '(X, Y) = (200, 385) + r(\\cos ψ, \\sin ψ)',
  ],
  'binary-vortex': (p, lang) => [
    'r = 8 + 72\\sqrt{u},\\quad m = \\lfloor ' + p.a + 'v \\rfloor,\\quad ω = \\frac{π}{4} + 0.17t',
    'θ = σ(\\frac{2πm}{' + p.a + '} + ' + f(1.8 * p.b) + 'π(1 - u) - 0.38t)',
    T(lang, '星涡', 'arms') + ':\\ x = ' + f(58 * p.c) + 'σ + r\\cos θ,\\quad y = 0.72r\\sin θ',
    T(lang, '潮汐', 'tide') + ':\\ y = ' + f(7 * p.b) + '\\sin πs\\,\\sin(4πs - t + g)',
  ],
  'celestial-engine': (p, lang) => [
    T(lang, '轨环', 'rings') + ':\\ r = 42 + 19g + 5\\sin(' + p.a + 'θ + 0.7g + 0.5t),\\quad z = 5\\sin(2πv + ' + p.a + 'θ + 0.7t)',
    T(lang, '星核', 'core') + ':\\ ρ = 33(1 + ' + f(.18 * p.c) + '\\sin(' + p.a + 'θ_c + 3φ - 1.3t))',
    'α = 0.35 + 0.41g + ' + f(.35 * p.b) + '\\sin(0.25t + g),\\quad β = 0.6g \\pm 0.15t',
    '(X, Y) = (200, 385) + R_y(β)\\,R_x(α)\\,(x, y, z)',
  ],
  phoenix: p => [
    'θ = −1.25 + \\frac{1.36k}{' + (p.b - 1) + '} + 0.025ℓ,\\quad L = (111 + 27\\sin\\frac{πk}{' + (p.b - 1) + '})(1 - 0.065ℓ)',
    'X = 200 \\pm ' + g(p.a) + '(20 + uL\\cos θ + ν\\sin θ)',
    'Y = 352 + 3ℓ + uL\\sin θ - ν\\cos θ + ' + g(p.c * 24) + 'u\\sin(1.8t + \\frac{2.1k}{' + (p.b - 1) + '})',
    'ν = (3 + 0.75ℓ)\\sin πu\\,\\sin(6πu + 0.4t)',
  ],
  anemone: p => [
    'θ = \\frac{2πk}{' + p.a + '} + 0.12t,\\quad φ = ' + g(2 * p.b) + 'πu - 1.3t + θ',
    'r = (40 + 7ℓ)P + (55 + 4ℓ)u,\\quad P = 1 + ' + g(.12 * p.c) + '\\sin 1.7t',
    'X = 200 + 0.85(r\\cos θ + C\\cos φ),\\quad C = 12u\\sin πu',
    'Y = 430 + 0.28r\\sin θ - 165u + 0.6C\\sin φ',
  ],
  'lotus-mandala': p => [
    'θ = \\frac{2πk}{' + p.a + '} + \\frac{ℓπ}{' + p.a + '} + 0.09(−1)^ℓ t,\\quad r = 13 + 9ℓ + Lu',
    'L = (40 + 9ℓ)(' + g(.8 + .2 * p.c) + ' + 0.045\\sin 1.1t)',
    'z = ' + g(p.c) + '(14 + 3ℓ)(1 - s^2)\\sin πu + 5\\sin πu\\,\\sin(' + p.b + 'πu - 1.2t)',
    '(X, Y) = (200 + r\\cos θ,\\ 402 + 0.76r\\sin θ - z)',
  ],
  manta: (p, lang) => [
    'X = ' + f(p.a) + 'u,\\quad r = (1 - |u|)^{0.65}',
    'Y = 0.61r(v - 0.5) - ' + f(p.c * .49) + '|u| + ' + f(p.b * .24) + '|u|\\sin(2t - 3|u|)',
    T(lang, '尾', 'tail') + ':\\ X = 0.13s\\sin(7s - t),\\quad Y = 0.27 + 0.93s',
  ],
  butterfly: p => [
    'r = λu^{0.61}(0.87 + 0.09\\cos ' + p.b + 'φ),\\quad λ \\in \\{0.67, 1\\}',
    'X = ' + f(p.a) + 's\\,r\\cos φ\\,(0.88 + ' + f(p.c * .17) + '\\sin 2.1t),\\quad s = \\pm 1',
    'Y = 1.25r\\sin φ - 0.17r\\cos φ',
  ],
  nautilus: p => [
    'θ = 2π\\cdot ' + f(p.a) + 'u,\\quad r = e^{' + f(p.b) + '(θ - 2π\\cdot ' + f(p.a) + ')}',
    'R = r(0.83 + 0.16v + 0.035\\cos(' + p.c + 'θ - t))',
    'φ = θ + 0.2t,\\quad X = R\\cos φ,\\quad Y = 0.85R\\sin φ',
  ],
  shoal: p => [
    'k = \\lfloor ' + p.a + 'u \\rfloor,\\quad φ = \\frac{2πk}{' + p.a + '} + 0.18t',
    'X_0 = 0.68\\cos φ + ' + f(p.b * .13) + '\\sin(' + f(p.c) + 't + 2φ),\\quad Y_0 = 0.88\\sin φ',
    'X = X_0 + 0.3s,\\quad Y = Y_0 + 0.12v\\sqrt{1 - s^2}',
  ],
  fern: p => [
    's = \\frac{\\lfloor ' + p.a + 'u \\rfloor}{' + p.a + '},\\quad θ = 2π\\cdot ' + f(p.b) + 's + 0.2t',
    'r = 0.88(1 - 0.84s),\\quad φ = θ \\pm 0.72v',
    'R = r(1 + ' + f(p.c * .55) + 'v\\sin πs),\\quad (X, Y) = R(\\cos φ, \\sin φ)',
  ],
  lotus: p => [
    'j = \\lfloor ' + p.b + 'v \\rfloor,\\quad θ_0 = \\frac{2πk}{' + p.a + '} + 0.29j',
    'r = (0.18 + 0.8u)(0.45 + \\frac{0.48j}{' + p.b + '})',
    'θ = θ_0 + ' + f(p.c * .46 * TAU / p.a) + 's\\sin πu\\,(0.75 + 0.25\\sin t),\\quad (X, Y) = r(\\cos θ, \\sin θ)',
  ],
  seedhead: p => [
    'θ_n = n\\cdot(137.5° ' + (p.b >= 0 ? '+ ' : '- ') + g(Math.abs(p.b * 180 / Math.PI)) + '°),\\quad n = 1, 2, \\ldots, ' + p.a,
    'r_n = \\sqrt{\\frac{n}{' + p.a + '}}\\,(0.9 + ' + f(.06 * p.c) + '\\sin(0.9t + 0.08n))',
    '(x_n, y_n) = r_n(\\cos θ_n, \\sin θ_n)',
  ],
  dandelion: p => [
    'k = \\lfloor ' + p.a + 'u \\rfloor,\\quad θ = kπ(3 - \\sqrt{5}) + 0.14t,\\quad R = ' + f(p.b) + '(0.74 + 0.1\\sin 3θ)',
    'q = R(1 - \\frac{v}{0.36})\\ (v \\le 0.36),\\quad q = 0.15(1 - v)\\ (v > 0.36)',
    '(X, Y) = (R - q)(\\cos θ, \\sin θ) + (' + f(p.c * .11) + 'v\\sin t, 0)',
  ],
  ginkgo: p => [
    'k = \\lfloor ' + p.b + 'u \\rfloor,\\quad θ = \\frac{' + f(p.a) + '}{2}(\\frac{2k}{' + p.b + '} - 1)',
    'r = v(0.92 + ' + f(p.c * .16) + '|\\sin 2θ| - 0.16e^{-15θ^2})',
    'X = r\\sin θ,\\quad Y = 0.45 - 1.42r\\cos θ',
  ],
  accretion: (p, lang) => [
    'r = ' + f(p.a) + ' + (1 - ' + f(p.a) + ')u^2,\\quad θ = 2πv + t(1 - r)',
    T(lang, '盘面', 'disk') + ':\\ X = r\\cos θ,\\quad Y = ' + f(p.b) + 'r\\sin θ + 0.06\\sin(2θ - t)',
    T(lang, '喷流', 'jet') + ':\\ X = 0.12s\\sin(8s + t),\\quad Y = \\pm ' + f(p.c) + 's',
  ],
  supernova: p => [
    'θ = 2πu,\\quad s = 0.8v^{0.55} + 0.2',
    'r = s\\,(' + f(p.b) + ' + 0.13\\sin 1.2t + A),\\quad A = ' + f(p.c) + '\\cos(' + p.a + 'θ + 2s - t)',
    'X = r\\cos θ,\\quad Y = r\\sin θ',
  ],
  aurora: (p, lang) => [
    'X = 2u - 1 + ' + f(p.c) + '\\sin(2πv + 0.7t)',
    'Y = ' + f(p.b) + '(v - 0.5) + 0.33\\sin(' + p.a + 'πu - 0.55t + 0.4j) + 0.15\\cos(4πv + 5u) + 0.04j',
    T(lang, '层', 'layer') + ':\\ j = \\lfloor 4w \\rfloor',
  ],
  nebula: p => [
    'θ = 2πu,\\quad φ = ' + p.a + 'θ + 2πv + ' + f(p.c) + 't',
    'r = 0.68 + ' + f(p.b) + '\\cos φ,\\quad z = ' + f(p.b) + '\\sin φ',
    'X = r\\cos θ,\\quad Y = 0.72r\\sin θ + 0.64z',
  ],
  crescent: (p, lang) => [
    'r = 0.94\\sqrt{u},\\quad θ = 2πv,\\quad δ = ' + f(p.a) + ' + 0.12\\sin ' + f(p.c) + 't',
    'X = r\\cos θ,\\quad Y = r\\sin θ',
    T(lang, '可见', 'visible') + ':\\ (X - δ)^2 + (Y + 0.12)^2 > ' + f(p.b * p.b),
  ],
  lissajous: p => [
    'θ = 2πu,\\quad φ = ' + f(p.c) + ' + 0.37t + 0.26v',
    'X = (0.86 + 0.065w)\\sin(' + p.a + 'θ + φ)',
    'Y = 0.84\\sin(' + p.b + 'θ + 0.33v)',
  ],
  spirograph: p => [
    'R = ' + p.a + ',\\quad r = ' + p.b + ',\\quad k = \\frac{R - r}{r},\\quad d = ' + f(p.c) + 'r(0.84 + 0.32v)',
    'X = \\frac{(R - r)\\cos θ + d\\cos kθ}{R},\\quad Y = \\frac{(R - r)\\sin θ - d\\sin kθ}{R}',
    'θ = 6πu + 0.18t',
  ],
  torusknot: p => [
    'θ = 2πu,\\quad r = 0.61 + ' + f(p.c) + '\\cos ' + p.b + 'θ',
    'X = r\\cos(' + p.a + 'θ + 0.2t)',
    'Y = 0.75r\\sin(' + p.a + 'θ + 0.2t) + ' + f(p.c * .55) + '\\sin ' + p.b + 'θ',
  ],
  mobius: p => [
    'θ = 2πu,\\quad s = ' + f(p.b) + '(2v - 1),\\quad r = 0.66 + s\\cos\\frac{' + p.a + 'θ}{2}',
    'X = r\\cos(θ + 0.25t)',
    'Y = ' + f(p.c) + 'r\\sin(θ + 0.25t) + 0.65s\\sin\\frac{' + p.a + 'θ}{2}',
  ],
  interference: (p, lang) => [
    'd_\\pm = \\sqrt{(X \\pm ' + f(p.b) + ')^2 + Y^2}',
    'A = \\sin(' + p.a + 'd_+ - t) + \\sin(' + p.a + 'd_- + t)',
    T(lang, '可见', 'visible') + ':\\ A > ' + f(p.c) + ',\\quad X^2 + Y^2 < 1',
  ],
  harmonograph: p => [
    's = 24u + 0.13v,\\quad E = e^{-' + f(p.c) + 'u}',
    'X = 0.67E\\sin(' + f(p.a) + 's + 0.2t) + ' + f(p.b * .29) + 'E\\sin 3.2s',
    'Y = 0.69E\\sin(2.18s + 0.3t) + ' + f(p.b * .26) + 'E\\sin(4.1s + 0.6)',
  ],
  'times-circle': p => [
    'P(k) = \\left(\\sin\\frac{2πk}{' + p.b + '},\\ \\cos\\frac{2πk}{' + p.b + '}\\right)',
    'P(k) \\to P(m\\cdot k \\bmod ' + p.b + '),\\quad m = ' + g(p.a) + ' + ' + g(p.c) + '\\sin 0.3t',
  ],
  collatz: (p, lang) => [
    'n \\to \\frac{n}{2}\\ (' + T(lang, 'n 为偶数', 'n even') + '),\\quad n \\to 3n + 1\\ (' + T(lang, 'n 为奇数', 'n odd') + ')',
    T(lang, '偶数左转', 'even: left') + '\\ ' + p.a + '°,\\quad ' + T(lang, '奇数右转', 'odd: right') + '\\ ' + p.b + '°',
    T(lang, '从 1 倒着画回', 'drawn from 1 to') + '\\ n = 2, \\ldots, ' + (p.c + 1),
  ],
  epicycles: p => [
    'z(θ) = e^{iθ} + ' + g(p.c) + 'e^{' + p.a + 'iθ} + ' + g(.8 * p.c * p.c) + 'e^{' + f(p.b) + 'iθ}',
    'θ = 0.35t',
  ],
  hopf: p => [
    '(z_1, z_2) = (\\cos\\frac{θ}{2}\\,e^{iψ},\\ \\sin\\frac{θ}{2}\\,e^{i(ψ + φ)})',
    'θ \\in [0.25, ' + f(.8 + .5 * p.b) + '],\\quad φ = \\frac{2πk}{' + p.a + '},\\quad ψ \\in [0, 2π)',
    'α = ' + f(.08 * p.c) + '(1 + \\sin 0.35t),\\quad (X, Y, Z) = \\frac{(x_1, x_2, x_3)}{1 - x_4}',
  ],
  lorenz: p => [
    '\\frac{dx}{dt} = ' + g(p.b) + '\\cdot(y - x)',
    '\\frac{dy}{dt} = x\\cdot(' + p.a + ' - z) - y',
    '\\frac{dz}{dt} = x\\cdot y - \\frac{8}{3}z',
  ],
  'galaxy-collision': p => [
    '\\frac{d^2 r}{dt^2} = -\\sum_k \\frac{M_k (r - R_k)}{(|r - R_k|^2 + ε^2)^{3/2}}',
    'q = ' + g(p.a) + ',\\quad M_2 : M_1 = ' + g(p.b) + ',\\quad i = ' + p.c + '°',
  ],
  'black-hole': p => [
    'b^2 - s\\,b - 4M d = 0\\quad\\Rightarrow\\quad b = \\frac{s \\pm \\sqrt{s^2 + 16Md}}{2}',
    'b < 3\\sqrt{3}M = ' + g(3 * Math.sqrt(3) * p.b) + ',\\quad I \\propto (1 + ' + g(1.5 * p.c) + 'v)^3,\\quad i = ' + p.a + '°',
  ],
  'barnsley-fern': (p, lang) => [
    'f_2: \\left(x, y\\right) \\to 0.85\\,R(' + f(p.a) + ' + w)(x, y) + (0, 1.6)',
    'f_3, f_4: ' + T(lang, '小叶张角', 'leaflet angle') + '\\ \\pm' + f((p.b - 1) * .5) + ',\\quad f_1: (x, y) \\to (0, 0.16y)',
    'w = ' + g(.06 * p.c) + '\\sin 1.1t + ' + g(.02 * p.c) + '\\sin(2.7t + 1)',
  ],
  rossler: p => [
    '\\frac{dx}{dt} = -y - z',
    '\\frac{dy}{dt} = x + ' + g(p.a) + '\\cdot y',
    '\\frac{dz}{dt} = ' + g(p.b) + ' + z\\cdot(x - ' + g(p.c) + ')',
  ],
  breather: p => [
    'z = \\frac{2w\\cosh(au)(-w\\cos(v)\\cos(wv) - \\sin(v)\\sin(wv))}{d}',
    'x = \\frac{2w\\cosh(au)(-w\\sin(v)\\cos(wv) + \\cos(v)\\sin(wv))}{d}',
    'y = -u + \\frac{2r\\cosh(au)\\sinh(au)}{d},\\quad a = ' + g(p.a) + ',\\quad u \\in [−' + p.b + ', ' + p.b + ']',
  ],
  feather: (p, lang) => [
    T(lang, '羽轴', 'shaft') + ':\\ x = 200 + ' + f(22 * p.c) + 's\\sin(1.7s - 0.7t),\\quad y = 676 - 590s',
    'L = 200\\sin^{0.9}(πs^{0.8})(0.82 + 0.18\\sin(23s + 2)\\sin 7s)',
    'φ \\leftarrow φ - ' + f(p.a) + '\\,\\frac{0.3 + 3a^2}{90}\\,(2.4 + 0.8\\sin(5s + 0.8t))',
    T(lang, '波纹', 'ripple') + ':\\ ' + f(.025 * p.b) + '\\sin(9a - 1.6t + 13s)',
  ],
  'creature-kelp': p => [
    'x = i,\\quad y = \\frac{i}{190},\\quad e = \\frac{y}{7} - 13',
    'k = (5 + ' + g(p.a) + '\\sin(1.7y - t))\\cos\\left(\\frac{x}{29}\\right),\\quad d = \\sqrt{k^2 + e^2}',
    'q = 2.6\\sin(1.3k) + \\frac{0.25}{k} + ' + g(p.b) + '\\sin\\left(\\frac{y}{27}\\right) k\\,(6 + 3\\sin(7e - 2d + 2t))',
    'X = q + ' + g(28 * p.c) + '\\cos(d - t) + 200,\\quad Y = 640 - q\\sin(d - t) - 42d',
  ],
  heart: (p, lang) => {
    const rate = p.b / 60, beat = rate === 1 ? 'πt' : g(rate) + 'πt';
    return [
      'x = 16\\sin^3 θ,\\quad y = 13\\cos θ - 5\\cos 2θ - 2\\cos 3θ - \\cos 4θ',
      '(X, Y) = k\\,ρ\\,(x, y),\\quad k = 1 + ' + g(p.a) + '\\sin^{8}(' + beat + ')',
      T(lang, '内部', 'fill') + '\\ ρ = (1 - u)^{0.18},\\quad ' + T(lang, '光晕', 'halo') + '\\ ρ = 1.04 + '
        + g(.42 * p.c) + '\\{u + ' + (rate === 1 ? '' : g(rate)) + 't\\}',
    ];
  },
  'christmas-tree': (p, lang) => [
    T(lang, '针叶', 'needles') + ':\\ θ_n = n\\cdot 137.5°,\\quad s_n = \\sqrt{n/N},\\quad r = 0.62s\\,(0.75 + 0.5\\{' + p.b + 's\\})',
    T(lang, '灯串', 'garland') + ':\\ φ = 2π(' + g(p.a) + 's + \\frac{k}{3}) + \\frac{πt}{6}',
    T(lang, '雪', 'snow') + ':\\ y = \\{v + \\frac{t}{4}\\},\\quad ' + Math.round(p.c * 2000) + '\\ ' + T(lang, '片', 'flakes'),
  ],
  'mesh-jelly': (p, lang) => [
    'r(s, φ) = (\\sin\\frac{πs}{2} + 0.3s^4)\\,P\\,(1 + 0.06\\sin(6φ + 2s - t))',
    'y = -\\frac{0.85\\cos(πs/2)}{\\sqrt{P}},\\quad P = 1 + ' + f(.13 * p.a) + '\\sin(2t - 2.4s)',
    T(lang, '触须', 'tentacles') + ':\\ y \\leftarrow y + ' + f(2.1 * p.b) + 'a,\\quad x \\leftarrow x + ' + f(.22 * p.c) + 'a\\sin(5a - 2.2t + k)',
  ],
};

/** Lines for the neon canvas, in the canvas language. */
export function canvasFormula(template, params, lang = 'zh') {
  // Custom formulas carry their own typesetting.
  if (template.tex) return template.tex(params, lang === 'en' ? 'en' : 'zh');
  const tex = TEX[template.id];
  return tex ? tex(params, lang === 'en' ? 'en' : 'zh') : template.formula(params);
}

// English for the Chinese words inside the plain formula lines, which are
// what "copy formula" copies. Longer phrases come first.
const PLAIN_EN = [
  ['内部 ρ', 'fill ρ'], ['，光晕 ρ', ', halo ρ'], ['针叶 ', 'needles: '], ['灯串 ', 'garland: '], ['雪 y', 'snow: y'], [' 片', ' flakes'],
  ['从 1 倒着走回 n：偶数左转', 'walk back from 1 to n: even turns left'], ['，奇数右转', ', odd turns right'],
  ['，每一步前进一格', ', one step each'], ['n 为偶数', 'if n is even'], ['；n 为奇数', '; if n is odd'], ['，直到', ', until'],
  ['三个圆首尾相接，转速', 'three circles end to end, speeds'], ['笔尖', 'pen'], ['，转满一圈后曲线闭合', ', the curve closes after one turn'],
  ['球面上一点', 'a point on the sphere'], ['对应一整个圆：ψ 从 0 走到', 'is a whole circle: ψ runs from 0 to'],
  ['个纬度', ' latitudes'], ['，每层 ', ', '], [' 个经度', ' longitudes each'], ['四维旋转', '4D rotation'],
  ['股粒子流共用一条轨迹，每股尾迹', ' particle streams share one trajectory, trail'], ['个时间单位', ' time units'],
  ['两个核心沿椭圆轨道相遇：远心距 4，近心距', 'two cores meet on an elliptic orbit: apocentre 4, pericentre'],
  ['，质量比', ', mass ratio'], ['盘面倾角', 'disk tilt'], ['，3000 颗恒星只受两个核心的引力', ', 3000 stars feel only the two cores'],
  ['的光被黑洞吞没', ' is swallowed by the hole'], ['左右小叶，张角偏转', 'side leaflets, angle'], ['小叶张角', 'leaflet angle'],
  ['星核用球坐标，', 'core in spherical coordinates, '], ['种子局部', 'seed'], ['可见条件', 'visible if'], ['羽枝长', 'barb length'],
  ['每一步', 'each step'], ['根羽枝', ' barbs'], ['个点，波纹', ' points, ripple'], ['道环线', ' rings'], ['道经线', ' meridians'],
  ['根触须', ' tentacles'], ['伞面', 'bell'], ['触须', 'tentacles'], ['横摆', 'sway'], ['羽轴', 'shaft'], ['流速', 'flow'],
  ['透镜', 'lens'], ['阴影', 'shadow'], ['增亮', 'beaming'], ['仰角', 'elevation'], ['概率', 'p ='], ['盘面', 'disk'],
  ['极向', 'jet'], ['星涡', 'arms'], ['潮汐', 'tide'], ['轨环', 'rings'], ['星核', 'core'], ['分瓣', 'split'], ['鱼身', 'body'],
  ['连线', 'chord'], ['偶数', 'even'], ['奇数', 'odd'], ['各', 'each'], ['且', 'and'], ['伞', 'bell'], ['须', 'tentacles'],
  ['翼', 'wing'], ['尾', 'tail'], ['层', 'layer'], ['风', 'wind'], ['；', '; '], ['，', ', '], ['：', ': '],
];
/** The plain lines for copying, in the given language. */
export function formulaText(template, params, lang = 'zh') {
  const lines = template.formula(params);
  if (lang !== 'en') return lines;
  return lines.map(line => PLAIN_EN.reduce((text, [zh, en]) => text.split(zh).join(en), line));
}
