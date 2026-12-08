// Compare Workers AI models on the studio's AI generation, using the same code
// path as /api/compose (prompt, schema, repair round, formula trial run).
//
//   CLOUDFLARE_ACCOUNT_ID=… CLOUDFLARE_API_TOKEN=… node scripts/eval-compose.mjs
//   node scripts/eval-compose.mjs --models @cf/openai/gpt-oss-120b,@cf/meta/llama-3.3-70b-instruct-fp8-fast --limit 10
//   node scripts/eval-compose.mjs --mock          (tries the harness with the local stand-in, no account needed)
//
// The token needs the "Workers AI: Read" permission. Each prompt costs one or
// two model calls per model; 40 prompts × 4 models is roughly 160–320 calls.
// Writes output/eval/<time>/results.json (everything) and summary.md (the table,
// plus every idea's title and reason for rating by hand).
import { mkdir, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { compose, DEFAULT_MODEL } from '../src/compose.js';
import { mockAI } from '../src/mock-ai.js';
import { defaultProject } from '../public/lib/project.js';

const PROMPTS = [
  ['zh', '深海里慢慢游的发光水母'], ['zh', '金色的蝴蝶在混沌里扇翅膀'], ['zh', '像万花筒一样旋转的星系'], ['zh', '一颗粉色的心在跳动'],
  ['zh', '下着雪的圣诞树'], ['zh', '夜空里炸开的烟花'], ['zh', '风吹过麦田的波浪'], ['zh', '一朵慢慢开放的莲花'],
  ['zh', '黑洞吞噬星光'], ['zh', '在水里游动的锦鲤'], ['zh', '燃烧的凤凰展开翅膀'], ['zh', '蒲公英的种子被风吹散'],
  ['zh', '像 DNA 一样的双螺旋'], ['zh', '安静的月光和海浪'], ['zh', '赛博朋克风格的城市脉冲'], ['zh', '雪花慢慢落下'],
  ['zh', '一棵发光的生命之树'], ['zh', '两颗星星互相绕着转'], ['zh', '紧张又焦虑的心情'], ['zh', '温柔的春天'],
  ['en', 'a glowing jellyfish drifting in the deep sea'], ['en', 'a golden butterfly flapping its wings in chaos'],
  ['en', 'a galaxy turning like a kaleidoscope'], ['en', 'a beating pink heart'], ['en', 'a snowy christmas tree'],
  ['en', 'fireworks bursting over a city'], ['en', 'ocean waves under the moon'], ['en', 'a lotus slowly opening'],
  ['en', 'a black hole bending starlight'], ['en', 'a school of fish turning together'], ['en', 'a phoenix rising from fire'],
  ['en', 'dandelion seeds in the wind'], ['en', 'a double helix of light'], ['en', 'northern lights over mountains'],
  ['en', 'a neon pulse of a cyberpunk city'], ['en', 'falling snowflakes'], ['en', 'a tree of life made of light'],
  ['en', 'two stars dancing around each other'], ['en', 'calm and peaceful'], ['en', 'something chaotic and wild'],
];
const DEFAULT_MODELS = [DEFAULT_MODEL, '@cf/openai/gpt-oss-120b', '@cf/openai/gpt-oss-20b', '@cf/meta/llama-3.1-8b-instruct'];

const { values: args } = parseArgs({ options: {
  models: { type: 'string' }, limit: { type: 'string' }, concurrency: { type: 'string', default: '2' }, mock: { type: 'boolean', default: false },
} });
const models = args.mock ? ['mock'] : (args.models ? args.models.split(',') : DEFAULT_MODELS);
const prompts = PROMPTS.slice(0, args.limit ? Number(args.limit) : PROMPTS.length);
const account = process.env.CLOUDFLARE_ACCOUNT_ID, token = process.env.CLOUDFLARE_API_TOKEN;
if (!args.mock && (!account || !token)) {
  console.error('Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN (Workers AI: Read), or pass --mock.');
  process.exit(1);
}

/** Workers AI over its REST API, shaped like the env.AI binding; counts calls. */
function restAI(counter) {
  return {
    async run(model, options) {
      counter.calls++;
      if (args.mock) return mockAI.run(model, options);
      const response = await fetch('https://api.cloudflare.com/client/v4/accounts/' + account + '/ai/run/' + model, {
        method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify(options),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body?.success) throw new Error('HTTP ' + response.status + ': ' + (body?.errors?.map(e => e.message).join('; ') || 'no body'));
      // Token counts, when the model reports them, for the cost estimate.
      counter.input += body.result?.usage?.prompt_tokens ?? 0;
      counter.output += body.result?.usage?.completion_tokens ?? 0;
      return body.result;
    },
  };
}

async function runOne(model, [lang, prompt]) {
  const counter = { calls: 0, input: 0, output: 0 }, started = performance.now();
  try {
    const result = await compose(restAI(counter), { prompt, lang, base: defaultProject(), model: model === 'mock' ? DEFAULT_MODEL : model });
    return {
      model, lang, prompt, ok: true, calls: counter.calls, ms: Math.round(performance.now() - started), tokens: [counter.input, counter.output],
      candidates: result.candidates.map(({ kind, title, why, project }) => ({ kind, title, why, formula: project.custom?.kind ?? null,
        template: project.templateId, second: project.blend?.templateId ?? null, symmetry: project.symmetry })),
      rejected: result.rejected,
    };
  } catch (error) {
    return { model, lang, prompt, ok: false, calls: counter.calls, ms: Math.round(performance.now() - started), tokens: [counter.input, counter.output], error: String(error.message).slice(0, 300), candidates: [], rejected: [] };
  }
}

async function pool(tasks, size) {
  const results = [];
  let next = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (next < tasks.length) {
      const index = next++;
      results[index] = await tasks[index]();
      process.stdout.write('.');
    }
  }));
  process.stdout.write('\n');
  return results;
}

const quantile = (values, q) => { const sorted = [...values].sort((a, b) => a - b); return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0; };
const percent = (part, whole) => (whole ? Math.round(part / whole * 100) + '%' : '–');
function summarize(rows) {
  const ok = rows.filter(row => row.ok), all = rows.length;
  const kinds = { template: 0, fusion: 0, formula: 0 };
  for (const row of ok) for (const candidate of row.candidates) kinds[candidate.kind]++;
  const reasons = new Map();
  for (const row of rows) for (const reason of row.rejected) reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
  return {
    prompts: all, answered: percent(ok.length, all), twoOrMore: percent(ok.filter(row => row.candidates.length >= 2).length, all),
    fourOrMore: percent(ok.filter(row => row.candidates.length >= 4).length, all),
    newFormula: percent(ok.filter(row => row.candidates.some(c => c.formula === 'particles')).length, all),
    repaired: percent(rows.filter(row => row.calls > 1).length, all),
    kinds, p50: quantile(rows.map(row => row.ms), .5), p90: quantile(rows.map(row => row.ms), .9),
    tokensIn: Math.round(rows.reduce((sum, row) => sum + row.tokens[0], 0) / Math.max(1, all)),
    tokensOut: Math.round(rows.reduce((sum, row) => sum + row.tokens[1], 0) / Math.max(1, all)),
    reasons: [...reasons].sort((a, b) => b[1] - a[1]).slice(0, 6),
  };
}

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const dir = new URL('../output/eval/' + stamp + '/', import.meta.url);
await mkdir(dir, { recursive: true });
const rows = [];
for (const model of models) {
  console.log(model, '×', prompts.length);
  rows.push(...await pool(prompts.map(prompt => () => runOne(model, prompt)), Number(args.concurrency)));
}
const summary = Object.fromEntries(models.map(model => [model, summarize(rows.filter(row => row.model === model))]));
await writeFile(new URL('results.json', dir), JSON.stringify({ models, prompts, summary, rows }, null, 2));
const table = ['| Model | Answered | ≥2 ideas | ≥4 ideas | Has a new formula | Needed repair | Kinds (template / fusion / formula) | p50 ms | p90 ms | Tokens in / out per prompt |',
  '|---|---|---|---|---|---|---|---|---|---|',
  ...models.map(model => { const s = summary[model];
    return '| ' + model + ' | ' + [s.answered, s.twoOrMore, s.fourOrMore, s.newFormula, s.repaired, s.kinds.template + ' / ' + s.kinds.fusion + ' / ' + s.kinds.formula, s.p50, s.p90, s.tokensIn + ' / ' + s.tokensOut].join(' | ') + ' |'; })];
const reasons = models.map(model => '### ' + model + '\n' + (summary[model].reasons.map(([reason, n]) => '- ' + n + ' × ' + reason).join('\n') || '- none'));
const ideas = rows.map(row => '- **' + row.model + '** · ' + row.prompt + (row.ok ? '' : ' · failed: ' + row.error) + '\n'
  + row.candidates.map(c => '  - [' + c.kind + '] ' + c.title + ' — ' + c.why).join('\n'));
await writeFile(new URL('summary.md', dir), ['# AI generation eval, ' + stamp, '', 'Rate the best idea per prompt from 1 to 5 by opening it in the studio. Target: ≥2 usable ideas for 90% of prompts, average best score ≥3.5.', '',
  ...table, '', '## Why ideas were turned away', '', ...reasons, '', '## Every idea', '', ...ideas, ''].join('\n'));
console.log(table.join('\n'));
console.log('Wrote', new URL('summary.md', dir).pathname);
