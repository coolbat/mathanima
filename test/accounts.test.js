// Sign-in by emailed code, sessions, the daily AI allowance, and AI generation
// (/api/compose) with a stand-in model.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { getPlatformProxy, unstable_splitSqlQuery } from 'wrangler';
import worker from '../src/worker.js';
import { defaultProject, normalizeProject, validateProject } from '../public/lib/project.js';

const local = 'http://127.0.0.1:8787', production = 'https://mathanima.com';
let platform, db;

before(async () => {
  platform = await getPlatformProxy({ persist: false, remoteBindings: false, envFiles: [] });
  db = platform.env.DB;
  for (const migration of (await readdir(new URL('../migrations/', import.meta.url))).filter(file => file.endsWith('.sql')).sort()) {
    const statements = unstable_splitSqlQuery(await readFile(new URL('../migrations/' + migration, import.meta.url), 'utf-8'));
    await db.batch(statements.map(query => db.prepare(query)));
  }
});
after(async () => platform?.dispose());

function call(path, { data, method = data === undefined ? 'GET' : 'POST', cookie, lang, origin = local, headers = {} } = {}, bindings = {}) {
  return worker.fetch(new Request(origin + path, {
    method,
    headers: {
      ...(data === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(cookie ? { Cookie: cookie } : {}), ...(lang ? { 'X-FV-Lang': lang } : {}), ...headers,
    },
    body: data === undefined ? undefined : JSON.stringify(data),
  }), { DB: db, LOCAL_DEV: '1', ...bindings });
}
const cookieOf = response => /fv_session=([^;]*)/.exec(response.headers.get('Set-Cookie') ?? '')?.[1];
async function signIn(email, bindings) {
  const { devCode } = await (await call('/api/auth/code', { data: { email } }, bindings)).json();
  const response = await call('/api/auth/verify', { data: { email, code: devCode } }, bindings);
  assert.equal(response.status, 200);
  return 'fv_session=' + cookieOf(response);
}
const wrong = code => String((Number(code) + 1) % 1_000_000).padStart(6, '0');

// Ideas the stand-in model returns.
const PETALS = {
  kind: 'particles', name: 'Seven Petals', n: 12000,
  params: { a: { label: '花瓣', min: 3, max: 9, step: 1, value: 7 } },
  lines: ['theta = 2pi*s*40', 'r = 120*(0.55 + 0.45*abs(sin(a*theta/2 + tau)))*(0.6 + 0.4u)', 'X = 200 + r*cos(theta)', 'Y = 380 + r*sin(theta)'],
};
const FLAT = { ...PETALS, name: 'Flat', lines: ['X = 200 + 0*s', 'Y = 380'] };
const IDEAS = [
  { kind: 'template', title: '紫色星尘', why: '旋臂用对数螺线', template: 'galaxy', controls: { a: .5, b: .3 }, palette: 'orchid', speed: .2 },
  { kind: 'fusion', title: '金色混沌蝶', why: '翅膀洛伦兹，花纹黄金角', template: 'lorenz', second: 'seedhead', blend: 'morph', amount: 1, palette: 'ember' },
  { kind: 'formula', title: '七瓣花', why: 'r 随 sin 起伏', formula: PETALS, palette: 'rose' },
  { kind: 'formula', title: '相泽', why: 'Aizawa 吸引子', formula: { kind: 'attractor', name: 'Aizawa', system: 'aizawa' }, controls: { a: .5 }, palette: 'aurora' },
  { kind: 'template', title: '坏的', why: '不存在的模板', template: 'eval', palette: 'spectrum' },
];
function model(replies) {
  const calls = [];
  return {
    calls,
    AI: {
      async run(name, options) {
        calls.push({ name, options });
        const reply = replies[Math.min(calls.length - 1, replies.length - 1)];
        if (reply instanceof Error) throw reply;
        return { response: { candidates: reply } };
      },
    },
  };
}

test('sign-in by emailed code: wrong codes, the resend wait, sessions and signing out', async () => {
  const code = await call('/api/auth/code', { data: { email: '  Ada@Example.COM ' } });
  assert.equal(code.status, 200);
  const { sent, devCode } = await code.json();
  assert.equal(sent, true);
  assert.match(devCode, /^\d{6}$/, 'local development shows the code instead of mailing it');
  const stored = await db.prepare('SELECT code_hash FROM login_codes WHERE email = ?').bind('ada@example.com').first('code_hash');
  assert.match(stored, /^[a-f0-9]{64}$/);
  assert.ok(!stored.includes(devCode), 'only a keyed hash of the code is stored');

  const again = await call('/api/auth/code', { data: { email: 'ada@example.com' } });
  assert.equal(again.status, 429);
  assert.ok(Number(again.headers.get('Retry-After')) > 0);
  assert.match((await again.json()).error, /秒后再试/);

  const bad = await call('/api/auth/verify', { data: { email: 'ada@example.com', code: wrong(devCode) } });
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).error, '验证码不对，请再输一次。');
  const english = await call('/api/auth/verify', { data: { email: 'ada@example.com', code: wrong(devCode) }, lang: 'en' });
  assert.equal((await english.json()).error, 'That code is not right. Please try again.');
  assert.equal((await call('/api/auth/verify', { data: { email: 'not-an-email', code: devCode } })).status, 400);

  const verified = await call('/api/auth/verify', { data: { email: 'ada@example.com', code: devCode.slice(0, 3) + ' ' + devCode.slice(3) } });
  assert.equal(verified.status, 200);
  const header = verified.headers.get('Set-Cookie');
  assert.match(header, /^fv_session=[\w-]{43}; Path=\/; HttpOnly; SameSite=Lax; Max-Age=2592000$/, 'no Secure flag on plain http');
  const token = cookieOf(verified), cookie = 'fv_session=' + token;
  const account = await verified.json();
  assert.equal(account.user.email, 'ada@example.com');
  assert.deepEqual(account.ai, { enabled: false, used: 0, limit: 20 });
  assert.equal(await db.prepare('SELECT COUNT(*) AS n FROM login_codes WHERE email = ?').bind('ada@example.com').first('n'), 0, 'a code works once');
  const hashes = (await db.prepare('SELECT token_hash FROM sessions').all()).results.map(row => row.token_hash);
  assert.ok(hashes.length >= 1 && !hashes.includes(token), 'the table keeps a hash of the session token');

  assert.equal((await (await call('/api/me', { cookie })).json()).user.email, 'ada@example.com');
  assert.equal((await (await call('/api/me', { cookie: 'fv_session=' + 'x'.repeat(43) })).json()).user, null);
  const out = await call('/api/auth/logout', { method: 'POST', cookie });
  assert.match(out.headers.get('Set-Cookie'), /^fv_session=; .*Max-Age=0/);
  assert.equal((await (await call('/api/me', { cookie })).json()).user, null, 'the old cookie no longer signs in');
});

test('codes run out after five wrong tries and expire after ten minutes', async () => {
  const email = 'grace@example.com';
  const { devCode } = await (await call('/api/auth/code', { data: { email } })).json();
  for (let k = 1; k <= 5; k++) {
    const response = await call('/api/auth/verify', { data: { email, code: wrong(devCode) } });
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, k < 5 ? /不对/ : /过期或已用完/);
  }
  assert.match((await (await call('/api/auth/verify', { data: { email, code: devCode } })).json()).error, /过期或已用完/);

  await db.prepare('DELETE FROM login_codes WHERE email = ?').bind(email).run();
  const { devCode: second } = await (await call('/api/auth/code', { data: { email } })).json();
  await db.prepare('UPDATE login_codes SET expires_at = ? WHERE email = ?').bind(Date.now() - 1, email).run();
  assert.match((await (await call('/api/auth/verify', { data: { email, code: second } })).json()).error, /过期或已用完/);
});

test('one inbox gets at most eight codes a day', async () => {
  const email = 'flood@example.com';
  for (let k = 1; k <= 8; k++) {
    assert.equal((await call('/api/auth/code', { data: { email } })).status, 200, 'code ' + k);
    await db.prepare('UPDATE login_codes SET sent_at = 0 WHERE email = ?').bind(email).run();
  }
  const ninth = await call('/api/auth/code', { data: { email } });
  assert.equal(ninth.status, 429);
  assert.equal((await ninth.json()).code, 'codeDaily');
  const stored = (await db.prepare("SELECT email_hash FROM code_sends WHERE email_hash != '*'").all()).results.map(row => row.email_hash);
  assert.ok(stored.length && stored.every(hash => /^[a-f0-9]{64}$/.test(hash)), 'the count is kept under a hash of the address');
});

test('on the real site, sign-in needs a secret and mails the code', async () => {
  const email = 'lin@example.com', mail = [];
  const EMAIL = { async send(message) { mail.push(message); } };
  assert.equal((await call('/api/auth/code', { data: { email }, origin: production }, { EMAIL })).status, 503, 'no AUTH_SECRET');
  const secret = { AUTH_SECRET: 'a-test-secret-that-is-long-enough', EMAIL_FROM: 'MathAnima <login@mathanima.com>' };
  assert.equal((await call('/api/auth/code', { data: { email }, origin: production }, secret)).status, 503, 'no way to send mail');
  const failing = { ...secret, EMAIL: { async send() { throw Object.assign(new Error('rejected'), { code: 'E_SENDER' }); } } };
  const failed = await call('/api/auth/code', { data: { email }, origin: production }, failing);
  assert.equal(failed.status, 502);
  assert.equal(await db.prepare('SELECT COUNT(*) AS n FROM login_codes WHERE email = ?').bind(email).first('n'), 0, 'a failed send can be retried at once');

  const sent = await call('/api/auth/code', { data: { email }, origin: production, lang: 'en' }, { ...secret, EMAIL });
  assert.deepEqual(await sent.json(), { sent: true }, 'the code is never returned on the real site');
  assert.equal(mail.length, 1);
  assert.equal(mail[0].to, email);
  assert.equal(mail[0].from, secret.EMAIL_FROM);
  const code = /(\d{6})/.exec(mail[0].subject)[1];
  assert.match(mail[0].text, new RegExp('code is ' + code));
  const verified = await call('/api/auth/verify', { data: { email, code }, origin: production }, { ...secret, EMAIL });
  assert.equal(verified.status, 200);
  assert.match(verified.headers.get('Set-Cookie'), /; Secure$/);
  assert.equal((await call('/api/auth/code', { data: { email }, origin: production, headers: { Origin: 'https://elsewhere.invalid' } }, secret)).status, 403);
});

test('the whole site mails at most AUTH_DAILY_EMAILS codes a day; codes that are not mailed do not count', async () => {
  const mail = [], EMAIL = { async send(message) { mail.push(message); } };
  const live = { AUTH_SECRET: 'a-test-secret-that-is-long-enough', EMAIL_FROM: 'MathAnima <login@mathanima.com>', EMAIL, AUTH_DAILY_EMAILS: '2' };
  await db.prepare("DELETE FROM code_sends WHERE email_hash = '*'").run();
  for (const email of ['one@example.com', 'two@example.com']) {
    assert.equal((await call('/api/auth/code', { data: { email }, origin: production }, live)).status, 200, email);
  }
  const third = await call('/api/auth/code', { data: { email: 'three@example.com' }, origin: production, lang: 'en' }, live);
  assert.equal(third.status, 429);
  const refused = await third.json();
  assert.equal(refused.code, 'emailDaily');
  assert.match(refused.error, /own API key/, 'points to the way that needs no sign-in');
  assert.equal(mail.length, 2);
  assert.equal(await db.prepare('SELECT COUNT(*) AS n FROM login_codes WHERE email = ?').bind('three@example.com').first('n'), 0);
  // The reviewer's code is not mailed, and neither is local development's.
  const review = { ...live, REVIEW_EMAIL: 'review@example.com', REVIEW_CODE: '135790' };
  assert.equal((await call('/api/auth/code', { data: { email: 'review@example.com' }, origin: production }, review)).status, 200);
  const dev = await call('/api/auth/code', { data: { email: 'four@example.com' } }, live);
  assert.equal(dev.status, 200);
  assert.match((await dev.json()).devCode, /^\d{6}$/);
  assert.equal(mail.length, 2);
  assert.equal(await db.prepare("SELECT count FROM code_sends WHERE email_hash = '*'").first('count'), 2);
});

test('a local address alone is not local development: without LOCAL_DEV it behaves like the live site', async () => {
  const off = { LOCAL_DEV: undefined };
  assert.equal((await call('/api/auth/code', { data: { email: 'proxy@example.com' } }, off)).status, 503, 'no fallback secret');
  const mail = [], EMAIL = { async send(message) { mail.push(message); } };
  const secret = { ...off, AUTH_SECRET: 'a-test-secret-that-is-long-enough', EMAIL_FROM: 'MathAnima <login@mathanima.com>' };
  assert.equal((await call('/api/auth/code', { data: { email: 'proxy@example.com' } }, secret)).status, 503, 'no way to send mail');
  const sent = await call('/api/auth/code', { data: { email: 'proxy@example.com' } }, { ...secret, EMAIL });
  assert.deepEqual(await sent.json(), { sent: true }, 'the code is mailed, not shown');
  assert.equal(mail.length, 1);
  assert.deepEqual(await (await call('/api/capabilities', {}, { ...off, AI_MOCK: '1' })).json(), { ai: false }, 'no stand-in model');
  assert.deepEqual(await (await call('/api/capabilities', {}, { AI_MOCK: '1' })).json(), { ai: true }, 'with LOCAL_DEV it is there');
  // LOCAL_DEV on the live site changes nothing.
  assert.deepEqual(await (await call('/api/capabilities', { origin: production }, { AI_MOCK: '1' })).json(), { ai: false });
});

test('the reviewer account signs in with its shared code and no email', async () => {
  const review = { AUTH_SECRET: 'a-test-secret-that-is-long-enough', REVIEW_EMAIL: 'Judges@Example.com', REVIEW_CODE: '246810' };
  const email = 'judges@example.com';
  // No EMAIL binding: ordinary addresses cannot sign in, the reviewer can.
  assert.equal((await call('/api/auth/code', { data: { email: 'someone@example.com' }, origin: production }, review)).status, 503);
  const sent = await call('/api/auth/code', { data: { email }, origin: production }, review);
  assert.deepEqual(await sent.json(), { sent: true }, 'the code is never echoed back');
  assert.equal((await call('/api/auth/verify', { data: { email, code: '135791' }, origin: production }, review)).status, 400);
  const verified = await call('/api/auth/verify', { data: { email, code: '246810' }, origin: production }, review);
  assert.equal(verified.status, 200);
  const account = await verified.json();
  assert.equal(account.user.email, email);
  assert.equal(account.ai.limit, 100, 'judges share one account, so it gets a larger daily allowance');
  // A short or missing REVIEW_CODE turns the reviewer account off.
  const off = { ...review, REVIEW_CODE: '12345' };
  await db.prepare('DELETE FROM login_codes WHERE email = ?').bind(email).run();
  assert.equal((await call('/api/auth/code', { data: { email }, origin: production }, off)).status, 503);
});

test('AI generation needs AI and a session, and every idea becomes a checked project', async () => {
  const base = { ...defaultProject('dragon'), title: '不会传给生成模型', musicId: 'none', viewMode: '3d' };
  const body = { prompt: '金色的蝴蝶在混沌里扇翅膀', project: base };
  assert.deepEqual(await (await call('/api/capabilities')).json(), { ai: false });
  assert.equal((await call('/api/compose', { data: body })).status, 503);
  const stand = model([IDEAS]);
  assert.deepEqual(await (await call('/api/capabilities', {}, stand)).json(), { ai: true });
  const anonymous = await call('/api/compose', { data: body }, stand);
  assert.equal(anonymous.status, 401);
  assert.equal((await anonymous.json()).error, '请先登录，再用 AI 生成；也可以在「AI 设置」里填自己的 API key。');

  const cookie = await signIn('mei@example.com', stand);
  const response = await call('/api/compose', { data: body, cookie }, stand);
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(stand.calls.length, 1, 'four usable ideas need no repair round');
  assert.doesNotMatch(JSON.stringify(stand.calls[0].options.messages), /不会传给生成模型/, 'the title stays private');
  assert.equal(stand.calls[0].name, '@cf/meta/llama-3.3-70b-instruct-fp8-fast');
  assert.equal(stand.calls[0].options.response_format.type, 'json_schema');
  assert.deepEqual(result.candidates.map(c => c.kind), ['template', 'fusion', 'formula', 'formula']);
  assert.deepEqual([result.used, result.limit, result.cached], [1, 20, false]);
  for (const candidate of result.candidates) {
    assert.ok(validateProject(candidate.project), candidate.title);
    assert.equal(candidate.project.title, base.title, 'a typed title stays');
    assert.equal(candidate.project.viewMode, '3d');
    assert.equal(candidate.project.musicId, 'none');
  }
  const [galaxy, fusion, petals, aizawa] = result.candidates.map(c => c.project);
  assert.equal(galaxy.templateId, 'galaxy');
  assert.equal(galaxy.paletteId, 'orchid');
  assert.equal(galaxy.speed, .6);
  assert.deepEqual([fusion.templateId, fusion.blend.templateId, fusion.blend.mode], ['lorenz', 'seedhead', 'morph']);
  assert.deepEqual(petals.custom.lines, PETALS.lines);
  assert.equal(petals.params.a, 7);
  assert.equal(aizawa.custom.system, 'aizawa');
  assert.equal(result.candidates[0].why, '旋臂用对数螺线');
});

test('unusable ideas get one repair round, and a failed generation is given back', async () => {
  const cookie = await signIn('repair@example.com');
  const body = { prompt: '一朵会呼吸的花', project: defaultProject() };
  const repaired = model([[{ kind: 'formula', title: '平', why: '一条线', formula: FLAT, palette: 'rose' }], IDEAS.slice(2, 3)]);
  const response = await call('/api/compose', { data: body, cookie }, repaired);
  assert.equal(response.status, 200);
  assert.equal(repaired.calls.length, 2);
  assert.match(repaired.calls[1].options.messages.at(-1).content, /candidate 1: the picture collapses to a line or a point/);
  assert.deepEqual((await response.json()).candidates.map(c => c.title), ['七瓣花']);

  const hopeless = model([[IDEAS[4]]]);
  const failed = await call('/api/compose', { data: { ...body, prompt: '别的' }, cookie, lang: 'en' }, hopeless);
  assert.equal(failed.status, 502);
  assert.match((await failed.json()).error, /could not produce a usable idea/);
  const broken = model([new Error('network')]);
  assert.equal((await call('/api/compose', { data: { ...body, prompt: '第三句' }, cookie }, broken)).status, 502);
  const me = await (await call('/api/me', { cookie }, broken)).json();
  assert.equal(me.ai.used, 1, 'only the generation that worked counts');
  assert.equal((await call('/api/compose', { data: { ...body, prompt: '' }, cookie }, broken)).status, 400);
  assert.equal((await call('/api/compose', { data: { ...body, project: { templateId: 'eval' } }, cookie }, broken)).status, 400);
});

test('a daily allowance per person and for everyone; cached answers are free and keep each person’s own settings', async () => {
  await db.prepare('DELETE FROM ai_budget').run();
  const stand = model([IDEAS]), limits = { ...stand, AI_USER_DAILY: '2', AI_DAILY_BUDGET: '3' };
  const first = await signIn('first@example.com', limits), second = await signIn('second@example.com', limits);
  const ask = (cookie, prompt, project = defaultProject()) => call('/api/compose', { data: { prompt, project }, cookie }, limits);
  assert.equal((await ask(first, '星空')).status, 200);
  assert.equal((await ask(first, '海洋')).status, 200);
  const over = await ask(first, '森林');
  assert.equal(over.status, 429);
  assert.equal((await over.json()).error, '今天的 AI 生成次数用完了（2 次），明天再来。');

  const calls = stand.calls.length;
  const mine = { ...defaultProject(), title: '第二个人的标题', musicId: 'none' };
  const cached = await ask(second, '星空', mine);
  const reply = await cached.json();
  assert.equal(reply.cached, true);
  assert.equal(stand.calls.length, calls, 'a cached answer does not call the model');
  assert.equal(reply.used, 0, 'and does not count');
  assert.ok(reply.candidates.every(c => c.project.title === '第二个人的标题' && c.project.musicId === 'none'), 'built on the second person’s picture');

  assert.equal((await ask(second, '沙漠')).status, 200);
  const budget = await ask(second, '雪山');
  assert.equal(budget.status, 429);
  assert.match((await budget.json()).error, /所有人的 AI 生成额度已用完/);
  assert.equal((await (await call('/api/me', { cookie: second }, limits)).json()).ai.used, 1, 'a refused request is not counted');
});

test('keep talking: a revision sends the current picture and returns one candidate', async () => {
  const stand = model([[{ ...IDEAS[1], palette: 'ocean', speed: .1, title: '蓝色混沌蝶' }]]);
  const cookie = await signIn('revise@example.com', stand);
  const current = normalizeProject({ ...defaultProject('lorenz'), blend: { templateId: 'seedhead', mode: 'morph', amount: 1 } });
  const response = await call('/api/compose', { data: { prompt: '换成蓝色，更慢', project: current, revise: true }, cookie }, stand);
  assert.equal(response.status, 200);
  const request = JSON.parse(stand.calls[0].options.messages[1].content);
  assert.equal(request.current.template, 'lorenz');
  assert.equal(request.current.second, 'seedhead');
  assert.match(stand.calls[0].options.messages[0].content, /Return exactly one candidate/);
  const { candidates } = await response.json();
  assert.equal(candidates.length, 1);
  assert.equal(candidates[0].project.paletteId, 'ocean');
  assert.equal(candidates[0].project.title, '蓝色混沌蝶', 'the default title gives way to the idea’s');
});

test('deleting an account removes the person, their sessions and usage; cleanup clears expired rows', async () => {
  const stand = model([IDEAS]);
  const cookie = await signIn('leaving@example.com', stand);
  assert.equal((await call('/api/compose', { data: { prompt: '告别', project: defaultProject() }, cookie }, stand)).status, 200);
  const id = await db.prepare('SELECT id FROM users WHERE email = ?').bind('leaving@example.com').first('id');
  assert.equal((await call('/api/me', { method: 'DELETE' })).status, 401);
  const gone = await call('/api/me', { method: 'DELETE', cookie });
  assert.equal(gone.status, 200);
  assert.match(gone.headers.get('Set-Cookie'), /Max-Age=0/);
  for (const [table, column] of [['users', 'id'], ['sessions', 'user_id'], ['ai_usage', 'user_id']]) {
    assert.equal(await db.prepare('SELECT COUNT(*) AS n FROM ' + table + ' WHERE ' + column + ' = ?').bind(id).first('n'), 0, table);
  }
  assert.equal((await (await call('/api/me', { cookie })).json()).user, null);

  await db.prepare("INSERT INTO compose_cache (key, body, expires_at) VALUES ('old', '[]', 1)").run();
  await db.prepare("INSERT INTO ai_budget (day, count) VALUES ('2000-01-01', 5)").run();
  const pending = [];
  await worker.scheduled({ cron: '17 3 * * *' }, { DB: db }, { waitUntil: promise => pending.push(promise) });
  await Promise.all(pending);
  assert.equal(await db.prepare("SELECT COUNT(*) AS n FROM compose_cache WHERE key = 'old'").first('n'), 0);
  assert.equal(await db.prepare("SELECT COUNT(*) AS n FROM ai_budget WHERE day = '2000-01-01'").first('n'), 0);
});
