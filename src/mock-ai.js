// A stand-in for Workers AI in local development (AI_MOCK=1 in .dev.vars, and
// only on 127.0.0.1 or localhost). It answers like the model would, from the
// local keyword matcher plus two original particle formulas, so the creation
// box, the candidates and "keep talking" can be tried without a Cloudflare login.
import { localIdeas } from '../public/lib/inspiration.js';

const FORMULAS = [
  { title: ['海带精灵', 'Kelp spirit'], why: ['190 列粒子按 sin 摆动，d 决定每层的高度', 'Columns of particles sway with sin; d sets each layer’s height'],
    formula: { kind: 'particles', name: 'Kelp Spirit', n: 12000,
      params: { a: { label: 'sway', min: 1, max: 4, step: .1, value: 2.5 } },
      lines: ['x = i mod 190', 'y = i/190', 'e = y/7 - 13', 'k = (5 + a*sin(1.7y - tau))*cos(x/29)', 'd = sqrt(k^2 + e^2)',
        'X = 2.6sin(1.3k)*k + 28cos(d - tau) + 200', 'Y = 640 - 42d'] } },
  { title: ['七瓣花', 'Seven petals'], why: ['r 随 |sin(aθ/2)| 起伏，开出 a 片花瓣', 'r rises and falls with |sin(aθ/2)|, giving a petals'],
    formula: { kind: 'particles', name: 'Seven Petals', n: 12000,
      params: { a: { label: 'petals', min: 3, max: 9, step: 1, value: 7 } },
      lines: ['theta = 2pi*s*40', 'r = 120*(0.55 + 0.45*abs(sin(a*theta/2 + tau)))*(0.6 + 0.4u)', 'X = 200 + r*cos(theta)', 'Y = 380 + r*sin(theta)'] } },
];
const PALETTE_WORDS = [['ocean', /蓝|blue/iu], ['orchid', /紫|purple|violet/iu], ['ember', /金|火|gold|fire|warm/iu],
  ['jade', /绿|green/iu], ['rose', /粉|pink/iu], ['lunar', /白|银|white|silver/iu], ['spectrum', /彩虹|rainbow/iu]];

function revise(current, words) {
  const idea = { ...current, title: current.formula?.name ?? 'Revised', why: '' };
  if (/慢|slow/iu.test(words)) idea.speed = Math.max(0, (current.speed ?? .45) - .15);
  if (/快|fast/iu.test(words)) idea.speed = Math.min(1, (current.speed ?? .45) + .15);
  const palette = PALETTE_WORDS.find(([, pattern]) => pattern.test(words));
  if (palette) idea.palette = palette[0];
  const copies = /(\d+)\s*(?:份|个|fold|copies)/iu.exec(words);
  if (copies || /对称|symmetr|kaleidoscope|万花筒/iu.test(words)) {
    idea.kind = idea.kind === 'formula' ? 'formula' : 'fusion';
    idea.symmetry = Math.min(12, Math.max(3, Number(copies?.[1]) || 6));
    idea.mirror = true;
  }
  idea.why = 'mock: ' + words;
  return idea;
}

export const mockAI = {
  async run(model, { messages }) {
    const request = JSON.parse(messages[1].content);
    const lang = request.language === 'English' ? 'en' : 'zh', k = lang === 'en' ? 1 : 0;
    await new Promise(resolve => setTimeout(resolve, 900));
    if (request.current) return { response: { candidates: [revise(request.current, request.description)] } };
    const ideas = localIdeas(request.description, { batch: request.variation ?? 0, lang });
    const extra = FORMULAS[(request.variation ?? 0) % FORMULAS.length];
    ideas.splice(2, 0, { kind: 'formula', title: extra.title[k], why: extra.why[k], formula: extra.formula, palette: 'aurora' });
    return { response: { candidates: ideas } };
  },
};
