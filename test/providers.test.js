// Own API keys for Gemini, DeepSeek and Kie.ai: the request each service gets,
// how its errors are read, and the Worker routes (no sign-in, no allowance,
// the key never stored, logged or echoed). The services are replaced by a
// stand-in fetch; nothing here calls the real APIs.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { after, afterEach, before, test } from 'node:test';
import { inspect } from 'node:util';
import { getPlatformProxy, unstable_splitSqlQuery } from 'wrangler';
import worker from '../src/worker.js';
import { providerClient, classify, ProviderError } from '../src/providers.js';
import { cleanOwnKey, PROVIDERS } from '../public/lib/providers.js';
import { defaultProject, validateProject } from '../public/lib/project.js';

const origin = 'http://127.0.0.1:8787';
const KEY = 'AIza-test-key-0123456789abcdef', OTHER = 'sk-test-0123456789abcdef';
let platform, db;
const realFetch = globalThis.fetch;
const SERVICE = /^https:\/\/(generativelanguage\.googleapis\.com|api\.deepseek\.com|api\.kie\.ai)\//;

before(async () => {
  platform = await getPlatformProxy({ persist: false, remoteBindings: false, envFiles: [] });
  db = platform.env.DB;
  for (const migration of (await readdir(new URL('../migrations/', import.meta.url))).filter(file => file.endsWith('.sql')).sort()) {
    const statements = unstable_splitSqlQuery(await readFile(new URL('../migrations/' + migration, import.meta.url), 'utf-8'));
    await db.batch(statements.map(query => db.prepare(query)));
  }
});
after(async () => platform?.dispose());
afterEach(() => { globalThis.fetch = realFetch; });

/** Replace the AI services with `reply(url, init, body)`; everything else (the local D1) still goes through. */
function stubServices(reply) {
  const calls = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input.url;
    if (!SERVICE.test(url)) return realFetch(input, init);
    const body = JSON.parse(init.body);
    calls.push({ url, headers: init.headers, body });
    const answer = Promise.resolve(reply(url, init, body, calls.length));
    // Like real fetch, give up when the request's signal aborts (the clients' timeout).
    const { signal } = init;
    if (!signal) return answer;
    return Promise.race([answer, new Promise((_, reject) => {
      if (signal.aborted) reject(signal.reason);
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    })]);
  };
  return calls;
}
/** Run `fn` and return everything it wrote to the console. */
async function captureLogs(fn) {
  const lines = [], saved = {};
  for (const level of ['log', 'info', 'warn', 'error', 'debug']) {
    saved[level] = console[level];
    console[level] = (...args) => { lines.push(args.map(arg => (typeof arg === 'string' ? arg : inspect(arg, { depth: 6 }))).join(' ')); };
  }
  try { await fn(); } finally { Object.assign(console, saved); }
  return lines.join('\n');
}
const jsonResponse = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } });
const IDEAS = [
  { kind: 'template', title: '紫色星尘', why: '旋臂用对数螺线', template: 'galaxy', controls: { a: .5, b: .3 }, palette: 'orchid' },
  { kind: 'fusion', title: '金色混沌蝶', why: '翅膀洛伦兹，花纹黄金角', template: 'lorenz', second: 'seedhead', blend: 'morph', palette: 'ember' },
  { kind: 'formula', title: '相泽', why: 'Aizawa 吸引子', formula: { kind: 'attractor', name: 'Aizawa', system: 'aizawa' }, palette: 'aurora' },
];
const chat = content => jsonResponse({ id: 'x', object: 'chat.completion', choices: [{ index: 0, message: { role: 'assistant', content } }] });

function call(path, data, { lang, cookie, bindings = {} } = {}) {
  return worker.fetch(new Request(origin + path, {
    method: 'POST', body: JSON.stringify(data),
    headers: { 'Content-Type': 'application/json', ...(lang ? { 'X-FV-Lang': lang } : {}), ...(cookie ? { Cookie: cookie } : {}) },
  }), { DB: db, LOCAL_DEV: '1', ...bindings });
}
async function signIn(email) {
  const { devCode } = await (await call('/api/auth/code', { email })).json();
  const response = await call('/api/auth/verify', { email, code: devCode });
  return /fv_session=[^;]+/.exec(response.headers.get('Set-Cookie'))[0];
}

test('own-key settings accept only a known service, a plain model id and a key that cannot break a header', () => {
  assert.deepEqual(cleanOwnKey({ provider: 'gemini', key: KEY }), { provider: 'gemini', model: 'gemini-4-hydrogen', key: KEY });
  assert.deepEqual(cleanOwnKey({ provider: 'kie', model: 'gemini-3.1-pro', key: KEY }), { provider: 'kie', model: 'gemini-3.1-pro', key: KEY });
  for (const bad of [
    null, 'gemini', { provider: 'openai', key: KEY }, { provider: 'seeapi', key: KEY }, { provider: '__proto__', key: KEY },
    { provider: 'gemini', key: 'short' }, { provider: 'gemini', key: 'has space in it' }, { provider: 'gemini', key: KEY + '\r\nX-Evil: 1' },
    { provider: 'gemini', key: 'k'.repeat(257) }, { provider: 'kie', model: '../api/v1/jobs', key: KEY },
    { provider: 'kie', model: 'a/b', key: KEY }, { provider: 'kie', model: 'x..y', key: KEY }, { provider: 'deepseek', model: 'm?x=1', key: KEY },
  ]) assert.equal(cleanOwnKey(bad), null, JSON.stringify(bad));
  assert.ok(PROVIDERS.every(item => item.models.includes(item.defaultModel) && item.keyUrl.startsWith('https://')));
});

test('each service gets its own request: endpoint, key header, JSON mode and thinking settings', async () => {
  const calls = stubServices(() => chat('{"candidates": []}'));
  const options = { messages: [{ role: 'system', content: 'Answer with JSON only.' }, { role: 'user', content: 'hi' }], max_tokens: 3000, temperature: .75,
    response_format: { type: 'json_schema', json_schema: { type: 'object' } } };
  await providerClient('gemini', KEY).run('gemini-4-hydrogen', options);
  await providerClient('deepseek', OTHER).run('deepseek-flash', options);
  await providerClient('kie', KEY).run('gemini-3-8-flash-openai', options);
  const [gemini, deepseek, kie] = calls;

  assert.equal(gemini.url, 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');
  assert.equal(gemini.headers.Authorization, 'Bearer ' + KEY);
  assert.equal(gemini.body.model, 'gemini-4-hydrogen');
  assert.equal(gemini.body.reasoning_effort, 'low');
  assert.ok(gemini.body.max_tokens >= 8192, 'room for thinking tokens');
  assert.equal(gemini.body.temperature, undefined, 'Gemini keeps its default temperature');
  assert.deepEqual(gemini.body.response_format, { type: 'json_schema', json_schema: { name: 'candidates', strict: false, schema: { type: 'object' } } });

  assert.equal(deepseek.url, 'https://api.deepseek.com/chat/completions');
  assert.equal(deepseek.headers.Authorization, 'Bearer ' + OTHER);
  assert.deepEqual(deepseek.body.thinking, { type: 'disabled' });
  assert.deepEqual(deepseek.body.response_format, { type: 'json_object' });
  assert.equal(deepseek.body.temperature, .75);

  assert.equal(kie.url, 'https://api.kie.ai/gemini-3-8-flash-openai/v1/chat/completions', 'Kie takes the model in the path');
  assert.equal(kie.body.model, undefined);
  assert.deepEqual(kie.body.messages[1], { role: 'user', content: [{ type: 'text', text: 'hi' }] });
  assert.equal(kie.body.stream, false);
});

test('errors are read from the status or, for Kie, from the body, and never carry the service’s text', async () => {
  assert.equal(classify(400, [{ error: { code: 400, message: 'Please pass a valid API key', status: 'INVALID_ARGUMENT' } }]), 'key', 'Gemini');
  assert.equal(classify(401, { error: { message: 'Authentication Fails, Your api key: ****cdef is invalid' } }), 'key', 'DeepSeek');
  assert.equal(classify(200, { code: 401, msg: 'Unauthorized' }), 'key', 'Kie');
  assert.equal(classify(402, { error: { message: 'Insufficient Balance' } }), 'credit');
  assert.equal(classify(200, { code: 402, msg: 'Credits insufficient' }), 'credit');
  assert.equal(classify(429, {}), 'limit');
  assert.equal(classify(400, [{ error: { code: 400, message: 'User location is not supported for the API use.', status: 'FAILED_PRECONDITION' } }]),
    'region', 'Gemini from a region it does not serve');
  assert.equal(classify(404, { error: { message: 'model not found' } }), 'model');
  assert.equal(classify(503, null), 'down');

  stubServices(() => jsonResponse({ error: { message: 'Authentication Fails, Your api key: ****cdef is invalid' } }, 401));
  const error = await providerClient('deepseek', OTHER).run('deepseek-flash', { messages: [] }).catch(e => e);
  assert.ok(error instanceof ProviderError);
  assert.equal(error.kind, 'key');
  assert.doesNotMatch(error.message, /cdef|Authentication/, 'the service’s wording, which may quote the key, is dropped');

  stubServices(() => new Promise(() => {}));
  const slow = await providerClient('gemini', KEY, { timeout: 50 }).run('gemini-4-hydrogen', { messages: [] }).catch(e => e);
  assert.equal(slow.kind, 'timeout');
});

test('a service that refuses the schema option gets one plain retry', async () => {
  const calls = stubServices((url, init, body, n) => (n === 1 ? jsonResponse({ code: 422, msg: 'response_format not supported' }) : chat('{"ok":true}')));
  const result = await providerClient('kie', KEY).run('gemini-3.1-pro', { messages: [{ role: 'user', content: 'x' }], response_format: { type: 'json_schema', json_schema: {} } });
  assert.equal(calls.length, 2);
  assert.ok(calls[0].body.response_format);
  assert.equal(calls[1].body.response_format, undefined);
  assert.equal(result.choices[0].message.content, '{"ok":true}');
});

test('with an own key, generation needs no account, counts against no allowance, and the key is never kept', async () => {
  const calls = stubServices(() => chat(JSON.stringify({ candidates: IDEAS })));
  const project = { ...defaultProject(), title: '不会传给生成模型' };
  const body = { prompt: '金色的蝴蝶在混沌里扇翅膀', project, ownKey: { provider: 'gemini', model: 'gemini-3.8-flash', key: KEY } };
  // No Workers AI binding and no session: the own key still works.
  let response;
  const logs = await captureLogs(async () => { response = await call('/api/compose', body); });
  assert.ok(!logs.includes(KEY), 'the key is not logged');
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.source, 'gemini');
  assert.equal(result.model, 'gemini-3.8-flash');
  assert.equal(result.used, undefined, 'no daily allowance');
  assert.deepEqual(result.candidates.map(c => c.kind), ['template', 'fusion', 'formula']);
  assert.ok(result.candidates.every(c => validateProject(c.project)));
  assert.equal(calls.length, 1);
  assert.equal(calls[0].body.model, 'gemini-3.8-flash');
  assert.doesNotMatch(JSON.stringify(calls[0].body.messages), /不会传给生成模型/, 'the title stays private');
  assert.doesNotMatch(JSON.stringify(result), new RegExp(KEY), 'the key is not echoed');

  // Stored nowhere: not in the cache, not in any table.
  for (const { name } of (await db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '_cf%' AND name NOT LIKE 'sqlite%'").all()).results) {
    const rows = JSON.stringify((await db.prepare('SELECT * FROM "' + name + '"').all()).results);
    assert.ok(!rows.includes(KEY), 'key found in ' + name);
  }
  assert.equal(await db.prepare('SELECT COUNT(*) AS n FROM ai_usage').first('n'), 0);

  // The same request again comes from the cache, keyed by service and model, without calling the service.
  const again = await (await call('/api/compose', body)).json();
  assert.equal(again.cached, true);
  assert.equal(calls.length, 1);
  // Another service does not get Gemini's cached ideas.
  await call('/api/compose', { ...body, ownKey: { provider: 'deepseek', key: OTHER } });
  assert.equal(calls.length, 2);
  assert.equal(calls[1].url, 'https://api.deepseek.com/chat/completions');
});

test('own-key failures say what to fix, in the visitor’s language', async () => {
  const project = defaultProject();
  const ask = (ownKey, lang) => call('/api/compose', { prompt: '星空 ' + Math.random(), project, ownKey }, { lang });
  const bodies = [];
  const logs = await captureLogs(async () => {
    stubServices(() => jsonResponse([{ error: { code: 400, message: 'Please pass a valid API key', status: 'INVALID_ARGUMENT' } }], 400));
    let response = await ask({ provider: 'gemini', key: KEY });
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: '服务商拒绝了这个 API key，请检查后重新填写。', code: 'ownKeyInvalid' });
    response = await ask({ provider: 'gemini', key: KEY }, 'en');
    assert.equal((await response.json()).error, 'The service rejected this API key. Check it and enter it again.');

    // DeepSeek quotes the key in its error text; neither the answer nor the logs may repeat it.
    stubServices(() => jsonResponse({ error: { message: 'Authentication Fails, Your api key: ' + OTHER + ' is invalid', type: 'authentication_error' } }, 401));
    response = await ask({ provider: 'deepseek', key: OTHER });
    assert.equal(response.status, 400);
    bodies.push(await response.text());
    assert.equal(JSON.parse(bodies.at(-1)).code, 'ownKeyInvalid');

    stubServices(() => jsonResponse({ code: 402, msg: 'Credits insufficient' }));
    response = await ask({ provider: 'kie', key: KEY });
    assert.equal(response.status, 402);
    assert.equal((await response.json()).code, 'ownKeyCredit');

    stubServices(() => jsonResponse({ error: { message: 'Rate limit reached' } }, 429));
    assert.equal((await ask({ provider: 'deepseek', key: OTHER })).status, 429);

    // Gemini from a region it does not serve: say so and suggest another service, with no second try.
    const region = stubServices(() => jsonResponse([{ error: { code: 400, message: 'User location is not supported for the API use.', status: 'FAILED_PRECONDITION' } }], 400));
    response = await ask({ provider: 'gemini', key: KEY });
    assert.equal(response.status, 403);
    bodies.push(await response.text());
    assert.equal(JSON.parse(bodies.at(-1)).code, 'ownKeyRegion');
    assert.match(JSON.parse(bodies.at(-1)).error, /DeepSeek 或 Kie\.ai/);
    assert.equal(region.length, 1, 'a region refusal is not retried without the schema');
  });
  for (const text of [logs, ...bodies]) {
    assert.ok(!text.includes(KEY) && !text.includes(OTHER), 'a key reached the logs or a response');
    assert.doesNotMatch(text, /Please pass|Authentication Fails|Credits insufficient|Rate limit reached|User location/, 'a service’s own text was passed on');
  }
  assert.match(logs, /Compose provider error: deepseek key 401/, 'the kind and status are still logged');

  let response = await ask({ provider: 'gemini', key: 'bad key with spaces' });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).code, 'badOwnKey');
  assert.equal((await ask({ provider: 'seeapi', key: KEY })).status, 400);
});

test('the key check makes one tiny request and reports the result', async () => {
  const calls = stubServices(() => chat('{"ok": true}'));
  const ok = await call('/api/ai/check', { ownKey: { provider: 'deepseek', key: OTHER } });
  assert.equal(ok.status, 200);
  assert.deepEqual(await ok.json(), { ok: true, provider: 'deepseek', model: 'deepseek-flash' });
  assert.equal(calls[0].body.max_tokens, 64);
  stubServices(() => jsonResponse({ code: 401, msg: 'Unauthorized' }));
  const bad = await call('/api/ai/check', { ownKey: { provider: 'kie', key: KEY } }, { lang: 'en' });
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).code, 'ownKeyInvalid');
  assert.equal((await call('/api/ai/check', { ownKey: { provider: 'kie', key: 'x' } })).status, 400);
  const cross = await worker.fetch(new Request(origin + '/api/ai/check', {
    method: 'POST', body: JSON.stringify({ ownKey: { provider: 'deepseek', key: OTHER } }),
    headers: { 'Content-Type': 'application/json', Origin: 'https://elsewhere.invalid' },
  }), { DB: db });
  assert.equal(cross.status, 403, 'other sites cannot use the check');
});

test('the built-in AI can run on one of these services with the site’s own key', async () => {
  const calls = stubServices(() => chat(JSON.stringify({ candidates: IDEAS })));
  const bindings = { AI_PROVIDER: 'deepseek', AI_PROVIDER_KEY: OTHER, AI_MODEL: '@cf/meta/llama-3.3-70b-instruct-fp8-fast' };
  const cookie = await signIn('system-provider@example.com');
  const response = await call('/api/compose', { prompt: '海浪', project: defaultProject() }, { cookie, bindings });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.source, 'system');
  assert.equal(result.model, 'deepseek-flash', 'a Workers AI model name is not sent to DeepSeek');
  assert.equal(result.used, 1, 'the built-in AI still counts against the allowance');
  assert.equal(calls[0].headers.Authorization, 'Bearer ' + OTHER);
  // A failure at the service is the site’s problem, not the visitor’s key.
  stubServices(() => jsonResponse({ error: { message: 'bad key' } }, 401));
  const failed = await call('/api/compose', { prompt: '雪山', project: defaultProject() }, { cookie, bindings });
  assert.equal(failed.status, 502);
  assert.equal((await failed.json()).code, 'aiFailed');
  assert.equal((await (await worker.fetch(new Request(origin + '/api/me', { headers: { Cookie: cookie } }), { DB: db, ...bindings })).json()).ai.used, 1, 'refunded');
  // Without a usable key the built-in AI is off.
  assert.deepEqual(await (await worker.fetch(new Request(origin + '/api/capabilities'), { DB: db, AI_PROVIDER: 'gemini' })).json(), { ai: false });
});
