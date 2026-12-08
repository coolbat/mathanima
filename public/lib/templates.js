import { COSMIC_PATTERNS } from './patterns-cosmic.js';
import { ORGANIC_PATTERNS } from './patterns-organic.js';
import { ORIGINAL_PATTERNS } from './patterns-original.js';
import { SPECTACLE_PATTERNS } from './patterns-spectacle.js';
import { NEON_PATTERNS } from './patterns-neon.js';
import { POPULAR_PATTERNS } from './patterns-popular.js';

const { PI, sin, cos, sqrt, abs, floor, pow, exp, min, max } = Math;
const TAU = PI * 2;
const phi = PI * (3 - sqrt(5));
const fract = x => x - floor(x);
const f = x => String(Math.round(x * 1000) / 1000);
const slider = (label, min, max, step, value) => ({ label, min, max, step, value });
const xyz = (out, x, y, tone) => {
  out[0] = x;
  out[1] = y;
  out[2] = tone;
};
const polar = (out, r, angle, tone, squash = 1) => xyz(out, r * cos(angle), r * sin(angle) * squash, tone);
const shape = (id, name, category, description, palette, a, b, c, formula, point) =>
  ({ id, name, category, description, palette, params: { a, b, c }, formula, point });
const seedScratch = [0, 0, 0];

/** Centre [x, y, r] of seed k in the sunflower head (Vogel's model, golden angle + b). */
export function seedCenter(k, t, p, out = [0, 0, 0]) {
  const a = k * (phi + p.b) + .18 * t, r = sqrt(k / p.a) * (.9 + p.c * .06 * sin(.9 * t + .08 * k));
  out[0] = r * cos(a); out[1] = r * sin(a); out[2] = r;
  return out;
}
export const GOLDEN_ANGLE_DEGREES = phi * 180 / PI;

export const CATEGORIES = [
  { id: 'life', name: '生灵' }, { id: 'botany', name: '植物' },
  { id: 'cosmos', name: '宇宙' }, { id: 'geometry', name: '几何' },
];

export const PALETTES = [
  { id: 'spectrum', name: '霓虹', background: '#000000', colors: ['#ff4d6d','#ffb703','#f4ff52','#3ef0a0','#36d6ff','#b980ff'] },
  { id: 'aurora', name: '赛博', background: '#000000', colors: ['#00f0ff','#36a3ff','#8a5cff','#ff3df2','#00f0ff','#b0f8ff'] },
  { id: 'ember', name: '熔金', background: '#000000', colors: ['#ff3b1f','#ff7a1a','#ffb02e','#ffd76a','#fff1c2','#ff5a36'] },
  { id: 'lunar', name: '月白', background: '#000000', colors: ['#ffffff','#dfe7ff','#c7d3ee','#ffffff','#e9eef9','#b9c6e4'] },
  { id: 'jade', name: '青瓷', background: '#000000', colors: ['#5ef2c8','#2fd3a5','#a6ffe5','#7ad6ff','#d4fff3','#3fb8a0'] },
  { id: 'orchid', name: '紫藤', background: '#150f24', colors: ['#9c89f2','#bfa9ff','#f6a0ff','#ffbad9','#ffcde8','#ded6ff'] },
  { id: 'ocean', name: '深海', background: '#0a1722', colors: ['#8ff7e3','#54e2e7','#62bbfc','#6c9ef5','#98afff','#c6e7fb'] },
  { id: 'rose', name: '玫瑰', background: '#200f1a', colors: ['#f68bb6','#f47b96','#ffc49d','#ffbaad','#ffd8d9','#ffe9f0'] },
];

// The four supplied HTML examples are preserved verbatim in their 400 × 711 coordinate space.
const referenceF=(v,n=1)=>(+v).toFixed(n).replace(/\.0+$/,'');
const REFERENCE_TEMPLATES=[
 {name:'游龙', n:14000, band:true,
  params:{a:{l:'扭动 a',min:1,max:6,step:.1,v:3},b:{l:'频率 b',min:4,max:14,step:.5,v:8},s:{l:'速度',min:.2,max:2,step:.1,v:1}},
  fn(i,t,p){const x=i%140,y=i/140;
    const k=(4+p.a*sin(y/9-t))*cos(x/22), e=y/9-6, d=sqrt(k*k+e*e);
    const q=2*sin(k*1.5)+.3/k+sin(y/25)*k*(6+2*sin(e*p.b/4-d*2+t*2));
    const c=d/3-t/2;
    return [q*2.4+45*cos(c)+200, 170+q*sin(c)*1.5+d*50];},
  lines:p=>[`x = i mod 140,  y = i / 140`,`k = (4 + ${referenceF(p.a)}·sin(y/9 − t))·cos(x/22),  e = y/9 − 6`,`d = √(k² + e²),  c = d/3 − t/2`,`q = 2sin(1.5k) + 0.3/k + sin(y/25)·k·(6 + 2sin(${referenceF(p.b/4,2)}e − 2d + 2t))`,`X = 2.4q + 45cos c + 200,   Y = 1.5q·sin c + 50d + 170`]},
 {name:'水母', n:16000,
  params:{a:{l:'脉动 a',min:0,max:1,step:.05,v:.5},b:{l:'触须 b',min:2,max:12,step:1,v:7},s:{l:'速度',min:.2,max:2,step:.1,v:1}},
  fn(i,t,p){const u=(i%200)/200*2*PI, v=(i/200|0)/80;
    const pulse=1+p.a*.25*sin(t*2-v*3);
    if(v<.35){const w=v/.35*PI/2, r=130*sin(w)*pulse*(1+.05*sin(p.b*u+t*3));
      return [200+r*cos(u), 250-95*cos(w)*pulse+.25*r*sin(u)];}
    const w=(v-.35)/.65, ang=(Math.round(u/(2*PI)*p.b*3))/(p.b*3)*2*PI;
    const r=130*pulse*(1-w*.55)+3*sin(i);
    return [200+r*cos(ang)+28*w*sin(w*9-t*3+ang*2), 250+28*sin(ang)+w*360+8*sin(w*12-t*2)];},
  lines:p=>[`u = 2π·(i mod 200)/200,   v = floor(i/200)/80`,`P = 1 + ${referenceF(p.a*.25,2)}·sin(2t − 3v)`,`伞: r = 130·sin(w)·P·(1 + 0.05sin(${p.b}u + 3t))`,`X = 200 + r·cos u,   Y = 250 − 95·cos(w)·P`,`须: X += 28w·sin(9w − 3t + 2u),  Y = 250 + 360w`]},
 {name:'星系', n:18000,
  params:{a:{l:'旋臂 a',min:2,max:6,step:1,v:3},b:{l:'缠绕 b',min:1,max:8,step:.1,v:4},s:{l:'速度',min:.2,max:2,step:.1,v:1}},
  fn(i,t,p){const r=sqrt((i%997)/997)*175, arm=i%p.a, j=sin(i*12.9898)*43758.5453, n=j-Math.floor(j)-.5;
    const th=r/175*p.b*PI+arm*2*PI/p.a+t*.35+n*(.9-r/300);
    const z=1+.08*sin(r/12-t*2);
    return [200+r*cos(th)*z, 400+r*sin(th)*.62*z+n*14];},
  lines:p=>[`r = 175·√((i mod 997)/997),   m = i mod ${p.a}`,`θ = ${referenceF(p.b)}π·r/175 + 2πm/${p.a} + 0.35t + ε`,`z = 1 + 0.08·sin(r/12 − 2t)`,`X = 200 + r·cos θ·z`,`Y = 400 + 0.62·r·sin θ·z`]},
 {name:'心花', n:16000,
  params:{a:{l:'花瓣 a',min:2,max:9,step:1,v:5},b:{l:'起伏 b',min:0,max:1,step:.05,v:.45},s:{l:'速度',min:.2,max:2,step:.1,v:1}},
  fn(i,t,p){const th=i/16000*2*PI*40, layer=(i%40)/40;
    const r=(60+110*layer)*(1-p.b+p.b*abs(sin(p.a*th/2+t*(.6+layer))));
    const tw=th+layer*1.2*sin(t*.7);
    return [200+r*cos(tw), 380+r*sin(tw)];},
  lines:p=>[`θ = 80π·i/N,   ℓ = (i mod 40)/40`,`ρ = 60 + 110ℓ`,`r = ρ·(${referenceF(1-p.b,2)} + ${referenceF(p.b,2)}·|sin(${p.a}θ/2 + (0.6+ℓ)t)|)`,`X = 200 + r·cos(θ + 1.2ℓ·sin 0.7t)`,`Y = 380 + r·sin(θ + 1.2ℓ·sin 0.7t)`]},
];
const referenceIds=['dragon','jellyfish','galaxy','heartflower'];
const referenceDescriptions=[
  '原型游龙：14000 个粒子按纵向色带分组，随时间扭动。',
  '原型水母：伞冠呼吸起伏，触须随波摆动。',
  '原型星系：18000 个粒子汇成旋转的螺旋星系。',
  '原型心花：40 层曲线交叠，花瓣随时间舒展。',
];
const references=REFERENCE_TEMPLATES.map((original,index)=>({
  id:referenceIds[index], name:original.name,
  category:index===2?'cosmos':index===3?'botany':'life',
  description:referenceDescriptions[index], palette:'spectrum', reference:true,
  n:original.n, band:!!original.band,
  // Neon only: the wide spiral may run past the frame's sides to fill more of the height.
  ...(referenceIds[index]==='galaxy'?{bleed:1.3}:{}),
  params:Object.fromEntries(Object.entries(original.params).filter(([key])=>key!=='s')
    .map(([key,p])=>[key,{label:p.l,min:p.min,max:p.max,step:p.step,value:p.v}])),
  indexedPoint:original.fn, formula:original.lines,
}));

export const TEMPLATES = [
  ...references,
  ...COSMIC_PATTERNS,
  ...ORGANIC_PATTERNS,
  shape('manta','蝠鲼','life','宽翼滑过流场，尾迹在身后收成一根线。','jade',
    slider('展翼', .55, 1.2, .05, 1.1), slider('振翅', .3, 1.5, .05, .85), slider('扫掠', .3, 1.25, .05, .8),
    p => ['X = '+f(p.a)+'u,  r = (1 − |u|)⁰·⁶⁵',
      'Y = 0.61r(v − 0.5) − '+f(p.c*.49)+'|u| + '+f(p.b*.24)+'|u| sin(2t − 3|u|)',
      '尾: X = 0.13s sin(7s − t),  Y = 0.27 + 0.93s'],
    (u,v,w,t,p,out) => {
      if(u>.91){
        const s=(u-.91)/.09;
        xyz(out,.13*s*sin(7*s-t)+.028*(v-.5),.27+.93*s, .46+.4*s);
      } else {
        const a=u/.91*2-1,h=abs(a),r=pow(1-h,.65);
        xyz(out,p.a*a,.61*r*(v-.5)-p.c*.49*h+p.b*.24*h*sin(2*t-3*h)+.045*sin(19*v+6*h+w),.15+.68*h+.13*v);
      }
    }),

  shape('butterfly','蝶影','life','两对翻折的翅膀，带着放射状细纹。','orchid',
    slider('翼展', .65, 1.2, .05, 1.05), slider('翅纹', 4, 16, 1, 9), slider('扇动', .1, 1.2, .05, .65),
    p => ['r = λu⁰·⁶¹(0.87 + 0.09 cos('+p.b+'φ)),  λ ∈ {0.67, 1},  s ∈ {−1, 1}',
      'X = '+f(p.a)+'sr cos φ(0.88 + '+f(p.c*.17)+' sin 2.1t)',
      'Y = 1.25r sin φ − 0.17r cos φ'],
    (u,v,w,t,p,out) => {
      const side=v<.5?-1:1, q=fract(v*2);
      const lower=q>.53, phi=(lower?(q-.53)/.47:q/.53)*(lower?.89:-1.04)+(lower?.16:-.12);
      const r=pow(u,.61)*(lower?.67:1)*(.87+.09*cos(p.b*phi)+.025*sin(w*TAU+13*u));
      xyz(out,side*p.a*r*cos(phi)*(.88+p.c*.17*sin(2.1*t)),1.25*r*sin(phi)-.17*r*cos(phi),.45*u+.52*q);
    }),

  shape('nautilus','鹦鹉螺','life','一圈圈密室沿对数螺线生长。','ember',
    slider('圈数', 1.5, 3.5, .1, 2.6), slider('生长', .1, .27, .01, .18), slider('壳纹', 8, 32, 1, 17),
    p => ['θ = 2π·'+f(p.a)+'u,  r = exp('+f(p.b)+'(θ − 2π·'+f(p.a)+'))',
      'R = r(0.83 + 0.16v + 0.035 cos('+p.c+'θ − t))',
      'φ = θ + 0.2t,  X = R cos φ,  Y = 0.85R sin φ'],
    (u,v,w,t,p,out) => {
      const a=TAU*p.a*u,r=exp(p.b*(a-TAU*p.a)), R=r*(.83+.16*v+.035*cos(p.c*a-t))+.014*(w-.5);
      xyz(out,R*cos(a+.2*t),.85*R*sin(a+.2*t),.85*u+.15*v);
    }),

  shape('shoal','鱼群','life','连续的鱼影沿波带穿过同一片水域。','ocean',
    slider('鱼群', 3, 9, 1, 6), slider('偏航', .25, 1.15, .05, .65), slider('游速', .25, 1.4, .05, .8),
    p => ['k = ⌊'+p.a+'u⌋,  φ = 2πk/'+p.a+' + 0.18t',
      'X₀ = 0.68 cos φ + '+f(p.b*.13)+' sin('+f(p.c)+'t + 2φ),  Y₀ = 0.88 sin φ',
      '鱼身: X = X₀ + 0.30s,  Y = Y₀ + 0.12v√(1 − s²)'],
    (u,v,w,t,p,out) => {
      const k=floor(p.a*u),a=TAU*k/p.a+.18*t,q=fract(u*p.a),s=q*2-1;
      const x=.68*cos(a)+p.b*.13*sin(p.c*t+2*a),y=.88*sin(a);
      const lateral=q<.2?.12*abs(s)*(2*v-1):.12*sqrt(1-s*s)*(2*v-1);
      xyz(out,x+.30*s,y+lateral+.03*sin(9*q+p.c*t+5*a)+.013*(w-.5), k/p.a+.1*v);
    }),

  shape('fern','蕨卷','botany','放射羽叶沿螺旋茎逐层递减。','jade',
    slider('羽叶', 12, 36, 1, 25), slider('卷曲', .75, 2.5, .05, 1.65), slider('叶宽', .25, 1.25, .05, .85),
    p => ['s = ⌊'+p.a+'u⌋/'+p.a+',  θ = 2π·'+f(p.b)+'s + 0.2t',
      'r = 0.88(1 − 0.84s),  φ = θ ± 0.72v',
      'R = r(1 + '+f(p.c*.55)+'v sin πs),  (X, Y) = R(cos φ, sin φ)'],
    (u,v,w,t,p,out) => {
      const s=floor(u*p.a)/p.a,a=TAU*p.b*s+.2*t,r=.88*(1-.84*s);
      const a2=a+(w>.5?1:-1)*.72*v+.055*(fract(u*p.a)-.5);
      polar(out,r*(1+p.c*.55*v*sin(PI*s))+.018*sin(24*v+w*5),a2,.55*s+.45*v,1.04);
    }),

  shape('lotus','莲盏','botany','多层花瓣沿同心圆排布，外缘缓缓张开。','orchid',
    slider('瓣数', 5, 13, 1, 8), slider('层数', 2, 7, 1, 4), slider('开幅', .45, 1.1, .05, .8),
    p => ['j = ⌊'+p.b+'v⌋,  θ₀ = 2πk/'+p.a+' + 0.29j',
      'r = (0.18 + 0.8u)(0.45 + 0.48j/'+p.b+'),  s = 2 frac('+p.a+'w) − 1',
      'θ = θ₀ + '+f(p.c*.46*TAU/p.a)+'s sin(πu)(0.75 + 0.25 sin t),  (X, Y) = r(cos θ, sin θ)'],
    (u,v,w,t,p,out) => {
      const j=floor(p.b*v),k=floor(p.a*w),side=2*fract(p.a*w)-1;
      const a=TAU*k/p.a+.29*j+p.c*.46*TAU/p.a*side*sin(PI*u)*(.75+.25*sin(t));
      const r=(.18+.8*u)*(.45+.48*j/p.b)+.026*sin(60*v+u*4);
      polar(out,r,a,j/p.b*.61+.37*u,1.01);
    }),

  shape('seedhead','种子盘','botany','黄金角排出的种子，在盘面形成交错螺旋。','ember',
    slider('种子', 72, 380, 4, 240), slider('角偏', -.15, .15, .01, 0), slider('呼吸', .1, 1.1, .05, .55),
    p => ['k = ⌊'+p.a+'u⌋,  θ = k(π(3 − √5) + '+f(p.b)+') + 0.18t',
      'r = √(k/'+p.a+')(0.9 + '+f(p.c*.06)+' sin(0.9t + 0.08k))',
      '种子局部: (X, Y) = r(cos θ, sin θ) + ρ(cos φ, sin φ)'],
    (u,v,w,t,p,out) => {
      // Story mode grows the head seed by seed, spending every particle on the
      // seeds shown so far; ordinary playback shows all seeds.
      const shown=p.reveal===undefined?p.a:min(p.a,max(1,Math.round(p.reveal*p.a)));
      const k=floor(shown*u);
      const [x,y,r]=seedCenter(k,t,p,seedScratch);
      const rr=.035*sqrt(v),aa=TAU*w;
      xyz(out,x+rr*cos(aa),y+rr*sin(aa),.65*r+.35*v);
    }),

  shape('dandelion','蒲公英','botany','种子停在一簇悬浮的伞状细丝上。','lunar',
    slider('伞簇', 18, 68, 2, 32), slider('散开', .45, 1.17, .03, .93), slider('风向', -.8, .8, .05, .3),
    p => ['k = ⌊'+p.a+'u⌋,  θ = kπ(3 − √5) + 0.14t',
      'R = '+f(p.b)+'(0.74 + 0.10 sin 3θ)',
      'q = R(1 − v/0.36) (v ≤ 0.36)；q = 0.15(1 − v) (v > 0.36)',
      '(X, Y) ≈ (R − q)(cos θ, sin θ) + '+f(p.c*.11)+'v sin t·(1, 0)'],
    (u,v,w,t,p,out) => {
      const k=floor(p.a*u),a=k*phi+.14*t,r=p.b*(.74+.1*sin(3*a)),s=fract(u*p.a);
      const cap=v>.36, q=cap?.15*(1-v):r*(1-v/.36);
      const f=cap?.125*(s-.5)*(v-.36)/.64:.026*(w-.5);
      xyz(out,(r-q)*cos(a)-f*sin(a)+p.c*.11*v*sin(t), (r-q)*sin(a)+f*cos(a),.36+.60*v);
    }),

  shape('ginkgo','银杏','botany','扇叶的细脉从同一点出发，双裂外缘轻轻摆动。','jade',
    slider('开角', 1.3, 2.9, .05, 2.25), slider('叶脉', 12, 50, 1, 29), slider('弯折', .2, 1.2, .05, .7),
    p => ['k = ⌊'+p.b+'u⌋,  θ = '+f(p.a)+'(2k/'+p.b+' − 1) / 2',
      'r = v(0.92 + '+f(p.c*.16)+'|sin 2θ| − 0.16e⁻¹⁵θ²)',
      'X = r sin θ,  Y = 0.45 − 1.42r cos θ'],
    (u,v,w,t,p,out) => {
      const k=floor(p.b*u),a=p.a*(2*k/p.b-1)/2+.035*(w-.5)+.055*sin(t+.13*k);
      const r=v*(.92+p.c*.16*abs(sin(2*a))-.16*exp(-15*a*a));
      xyz(out,r*sin(a)+.055*v*sin(t+4*v),.45-1.42*r*cos(a), .45+.52*v);
    }),

  shape('accretion','视界','cosmos','稀薄尘埃向空心视界聚拢，掠过两道极向射流。','ember',
    slider('视界', .22, .55, .03, .34), slider('盘倾角', .15, .65, .05, .35), slider('射流', .3, 1.15, .05, .85),
    p => ['r = '+f(p.a)+' + (1 − '+f(p.a)+')u²,  θ = 2πv + t(1 − r)',
      '盘面: X = r cos θ,  Y = '+f(p.b)+'r sin θ + 0.06 sin(2θ − t)',
      '极向: X = 0.12s sin(8s + t),  Y = ±'+f(p.c)+'s'],
    (u,v,w,t,p,out) => {
      if(u>.88){
        const s=(u-.88)/.12;
        xyz(out,.12*s*sin(8*s+t)+.15*s*(v-.5),(w>.5?1:-1)*p.c*s,.39+.53*s);
      }else{
        const q=u/.88,r=p.a+(1-p.a)*q*q,a=TAU*v+t*(1-r);
        xyz(out,r*cos(a),p.b*r*sin(a)+.06*sin(2*a-t)+.073*(w-.5)*(1-r),.68*q+.27*v);
      }
    }),

  shape('supernova','超新星','cosmos','膨胀壳层破出亮纹与飞散的细碎星点。','rose',
    slider('壳纹', 4, 15, 1, 8), slider('膨胀', .35, 1, .05, .8), slider('扰动', .05, .38, .01, .19),
    p => ['θ = 2πu,  s = 0.8v⁰·⁵⁵ + 0.2',
      'r = s('+f(p.b)+' + 0.13 sin(1.2t) + '+f(p.c)+' cos('+p.a+'θ + 2s − t))',
      'X = r cos θ,  Y = r sin θ'],
    (u,v,w,t,p,out) => {
      const a=TAU*u,s=.8*pow(v,.55)+.2;
      const r=s*(p.b+.13*sin(1.2*t)+p.c*cos(p.a*a+2*s-t))+.09*(w-.5);
      polar(out,r,a,.72*s+.27*u);
    }),

  shape('aurora','极光帘','cosmos','层叠的薄帘在横向风里舒展。','aurora',
    slider('褶数', 2, 8, 1, 4), slider('帘高', .38, 1.18, .05, .88), slider('风幅', .1, .6, .02, .28),
    p => ['X = 2u − 1 + '+f(p.c)+' sin(2πv + 0.7t)',
      'Y = '+f(p.b)+'(v − 0.5) + 0.33 sin('+p.a+'πu − 0.55t + 0.4j) + 0.15 cos(4πv + 5u) + 0.04j',
      '层: j = ⌊4w⌋'],
    (u,v,w,t,p,out) => {
      const j=floor(w*4);
      xyz(out,2*u-1+p.c*sin(TAU*v+.7*t),p.b*(v-.5)+.33*sin(p.a*PI*u-.55*t+j*.4)+.15*cos(4*PI*v+5*u)+.04*j,.68*v+.09*j);
    }),

  shape('nebula','星云','cosmos','细薄气体在环面上卷成丝，像一团仍在运动的云。','orchid',
    slider('环数', 2, 8, 1, 5), slider('膨松', .15, .43, .02, .29), slider('漂移', .15, 1.15, .05, .65),
    p => ['θ = 2πu,  φ = '+p.a+'θ + 2πv + '+f(p.c)+'t',
      'r = 0.68 + '+f(p.b)+' cos φ,  z = '+f(p.b)+' sin φ',
      'X = r cos θ,  Y = 0.72r sin θ + 0.64z'],
    (u,v,w,t,p,out) => {
      const a=TAU*u,b=p.a*a+TAU*v+p.c*t;
      const r=.68+p.b*cos(b)+.12*(w-.5),z=p.b*sin(b);
      xyz(out,r*cos(a),.72*r*sin(a)+.64*z,.72*v+.23*u);
    }),

  shape('crescent','弦月','cosmos','被偏心阴影切开的星尘圆面。','lunar',
    slider('月相', .2, .95, .05, .6), slider('阴影', .5, 1.04, .01, .87), slider('章动', .1, .8, .05, .4),
    p => ['r = 0.94√u,  θ = 2πv,  δ = '+f(p.a)+' + 0.12 sin('+f(p.c)+'t)',
      'X = r cos θ,  Y = r sin θ',
      '可见条件: (X − δ)² + (Y + 0.12)² > '+f(p.b*p.b)],
    (u,v,w,t,p,out) => {
      const r=.94*sqrt(u),a=TAU*v,x=r*cos(a),y=r*sin(a),d=p.a+.12*sin(p.c*t);
      if((x-d)*(x-d)+(y+.12)*(y+.12)<=p.b*p.b){xyz(out,NaN,NaN,0);return;}
      xyz(out,x,y,.3+.48*r+.17*w);
    }),

  shape('lissajous','相位回声','geometry','两个方向的独立振荡，交织成透明的相位丝。','ocean',
    slider('横频', 1, 8, 1, 3), slider('纵频', 1, 9, 1, 4), slider('相差', .2, 2.8, .05, 1.6),
    p => ['θ = 2πu,  φ = '+f(p.c)+' + 0.37t + 0.26v',
      'X = (0.86 + 0.065w)sin('+p.a+'θ + φ),  Y = 0.84 sin('+p.b+'θ + 0.33v)'],
    (u,v,w,t,p,out) => {
      const a=TAU*u,d=p.c+.37*t+.26*v,r=.86+.065*w;
      xyz(out,r*sin(p.a*a+d),.84*sin(p.b*a+.33*v)+.025*(w-.5),.62*u+.38*v);
    }),

  shape('spirograph','内旋轮','geometry','小圆在大圆内滚动，画笔留下密密的旋轮线。','ember',
    slider('外半径', 4, 11, 1, 7), slider('内半径', 1, 3, 1, 3), slider('画笔偏心', .3, .95, .05, .7),
    p => ['R = '+p.a+',  r = '+p.b+',  k = (R − r)/r',
      'θ = 6πu + 0.18t,  d = '+f(p.c)+'r(0.84 + 0.32v)',
      'X = ((R − r)cos θ + d cos kθ)/R,  Y = ((R − r)sin θ − d sin kθ)/R'],
    (u,v,w,t,p,out) => {
      const a=6*PI*u+.18*t,k=(p.a-p.b)/p.b,d=p.c*p.b*(.84+.32*v);
      xyz(out,((p.a-p.b)*cos(a)+d*cos(k*a))/p.a,((p.a-p.b)*sin(a)-d*sin(k*a))/p.a+.015*(w-.5),.6*u+.4*v);
    }),

  shape('torusknot','环结','geometry','一根穿过环面的闭合曲线，随视角旋转。','aurora',
    slider('主绕数', 2, 7, 1, 2), slider('副绕数', 2, 9, 1, 3), slider('截面', .15, .42, .01, .32),
    p => ['θ = 2πu,  r = 0.61 + '+f(p.c)+' cos('+p.b+'θ)',
      'X = r cos('+p.a+'θ + 0.2t),  Y = 0.75r sin('+p.a+'θ + 0.2t) + '+f(p.c*.55)+' sin('+p.b+'θ)'],
    (u,v,w,t,p,out) => {
      const a=TAU*u,r=.61+p.c*cos(p.b*a)+.084*(v-.5),k=p.a*a+.2*t;
      xyz(out,r*cos(k),.75*r*sin(k)+p.c*.55*sin(p.b*a)+.081*(w-.5),.58*u+.42*v);
    }),

  shape('mobius','莫比乌斯','geometry','半扭转的曲面没有分离的正反两面。','orchid',
    slider('半扭数', 1, 5, 2, 1), slider('带宽', .18, .48, .03, .36), slider('俯角', .35, .8, .05, .65),
    p => ['θ = 2πu,  s = '+f(p.b)+'(2v − 1),  r = 0.66 + s cos('+p.a+'θ/2)',
      'X = r cos(θ + 0.25t),  Y = '+f(p.c)+'r sin(θ + 0.25t) + 0.65s sin('+p.a+'θ/2)'],
    (u,v,w,t,p,out) => {
      const a=TAU*u,s=p.b*(2*v-1),r=.66+s*cos(p.a*a/2),q=a+.25*t;
      xyz(out,r*cos(q),p.c*r*sin(q)+.65*s*sin(p.a*a/2)+.011*(w-.5),.63*u+.37*v);
    }),

  shape('interference','干涉纹','geometry','两束波相遇，只有亮度超过阈值的节点留下点迹。','spectrum',
    slider('波数', 6, 20, 1, 12), slider('间距', .2, .75, .05, .45), slider('阈值', .1, 1.35, .05, .55),
    p => ['X = 2u − 1,  Y = 2v − 1,  d± = √((X ± '+f(p.b)+')² + Y²)',
      'A = sin('+p.a+'d₊ − t) + sin('+p.a+'d₋ + t)',
      '可见条件: A > '+f(p.c)+' 且 X² + Y² < 1'],
    (u,v,w,t,p,out) => {
      const x=2*u-1,y=2*v-1,y2=y*y,d1=sqrt((x+p.b)*(x+p.b)+y2),d2=sqrt((x-p.b)*(x-p.b)+y2);
      const a=sin(p.a*d1-t)+sin(p.a*d2+t);
      if(a<=p.c || x*x+y2>=1){xyz(out,NaN,NaN,0);return;}
      xyz(out,x,y,.38*(x+1)+.12*(a-p.c)+.08*w);
    }),

  shape('harmonograph','谐振绘图','geometry','阻尼摆的能量逐步消散，轨迹向中心凝聚。','rose',
    slider('摆频', 1.4, 5.4, .1, 2.7), slider('耦合', .2, 1.15, .05, .7), slider('阻尼', .4, 2.2, .05, 1.3),
    p => ['s = 24u + 0.13v,  E = exp(−'+f(p.c)+'u)',
      'X = E(0.67 sin('+f(p.a)+'s + 0.2t) + '+f(p.b*.29)+' sin(3.2s))',
      'Y = E(0.69 sin(2.18s + 0.3t) + '+f(p.b*.26)+' sin(4.1s + 0.6))'],
    (u,v,w,t,p,out) => {
      const s=24*u+v*.13,e=exp(-p.c*u);
      xyz(out,e*(.67*sin(p.a*s+.2*t)+p.b*.29*sin(3.2*s))+.027*(w-.5),e*(.69*sin(2.18*s+.3*t)+p.b*.26*sin(4.1*s+.6)),.65*u+.35*v);
    }),

  // Appended last so existing plate numbers stay the same.
  ...ORIGINAL_PATTERNS,
  ...SPECTACLE_PATTERNS,
  ...NEON_PATTERNS,
  ...POPULAR_PATTERNS,
];

export const TEMPLATE_BY_ID = new Map(TEMPLATES.map(template => [template.id, template]));
export const PALETTE_BY_ID = new Map(PALETTES.map(palette => [palette.id, palette]));

export function defaultParams(template) {
  return Object.fromEntries(Object.entries(template.params).map(([key, param]) => [key, param.value]));
}

export function samplePoint(template, index, time, params, out) {
  if(template.reference || template.indexed){
    const i=index%template.n;
    const [x,y]=template.indexedPoint(i,time,params);
    const tone=template.band?(Math.ceil((i+1)*6/template.n)-1)/6:(i%6)/6;
    if(!Number.isFinite(x)||!Number.isFinite(y)||x<-20||x>420||y<-20||y>731){
      xyz(out,NaN,NaN,tone);
    } else xyz(out,(x-200)/200,(y-355.5)/355.5,tone);
    return out;
  }
  template.point(fract((index+.5)*.61803398875), fract((index+.5)*.41421356237),
    fract((index+.5)*.75487766625), time, params, out);
  return out;
}

export function colorBand(tone, size) {
  return min(size-1,max(0,floor(tone*size)));
}
