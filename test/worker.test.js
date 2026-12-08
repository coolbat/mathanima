import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { getPlatformProxy, unstable_splitSqlQuery } from 'wrangler';
import worker from '../src/worker.js';
import { defaultProject, normalizeProject, validateProject } from '../public/lib/project.js';
import { TEMPLATES } from '../public/lib/templates.js';

const origin = 'http://127.0.0.1:8787';
const sample = '00000000-0000-4000-8000-000000000001';
const unknownId = '00000000-0000-4000-8000-ffffffffffff';
let platform;
let db;

before(async () => {
  platform = await getPlatformProxy({ persist: false, remoteBindings: false, envFiles: [] });
  db = platform.env.DB;
  for (const migration of (await readdir(new URL('../migrations/', import.meta.url))).filter(file => file.endsWith('.sql')).sort()) {
    const file = new URL('../migrations/' + migration, import.meta.url);
    const statements = unstable_splitSqlQuery(await readFile(file, 'utf-8'));
    await db.batch(statements.map(query => db.prepare(query)));
  }
});
after(async () => platform?.dispose());

function request(path, init, bindings) {
  return worker.fetch(new Request(origin + path, init), { DB: db, ...bindings });
}

function send(path, data, { headers, ...options } = {}, bindings) {
  return request(path, {
    method: 'POST',
    body: JSON.stringify(data),
    headers: { 'Content-Type': 'application/json', ...headers },
    ...options,
  }, bindings);
}

test('official examples are readable and valid against their templates', async () => {
  const response = await request('/api/works');
  assert.equal(response.status, 200);
  const { works, nextCursor } = await response.json();
  assert.equal(works.length, 3);
  assert.equal(nextCursor, null);
  assert.ok(works.every(work => work.author === '公式生命' && validateProject(work.project)));
  assert.ok(works.every(work => normalizeProject(work.project).viewMode === '2d'));
  assert.equal((await (await request('/api/works/' + sample)).json()).work.name, '游龙入夜');
  assert.equal((await request('/api/works/' + unknownId)).status, 404);
});

test('a publishable work retains lineage and only its secret can retract it', async () => {
  const project = {
    ...defaultProject('mandala'), viewMode: '3d', autoRotate: true,
    camera: { yaw: 1.123456789, pitch: -.456789123, zoom: 1.23456 },
  };
  const create = await send('/api/works', { name: ' 微光 ', author: '创作者', project, sourceId: sample });
  assert.equal(create.status, 201);
  const { work, deleteToken } = await create.json();
  const path = '/api/works/' + work.id;
  assert.equal(create.headers.get('Location'), path);
  assert.equal(work.name, '微光');
  assert.equal(work.sourceId, sample);
  assert.equal(work.sourceName, '游龙入夜');
  assert.deepEqual(work.project, project, 'publishing must retain the selected spatial view');
  assert.match(deleteToken, /^[\w-]{43}$/);
  assert.deepEqual(await (await request(path)).json(), { work });
  const tokenAtRest = await db.prepare('SELECT delete_hash FROM works WHERE id = ?').bind(work.id).first('delete_hash');
  assert.match(tokenAtRest, /^[a-f0-9]{64}$/);
  assert.notEqual(tokenAtRest, deleteToken);
  const remixedProject = normalizeProject({ ...work.project, title: '立体再创作' });
  const child = await send('/api/works', { name: '再创作', author: '新作者', project: remixedProject, sourceId: work.id });
  const { work: remixed, deleteToken: childToken } = await child.json();
  assert.equal(remixed.sourceName, work.name);
  assert.deepEqual(remixed.project, remixedProject, 'remixing must retain the spatial camera and rotation');
  assert.equal((await request(path, { method: 'DELETE' })).status, 401);
  assert.equal((await request(path, { method: 'DELETE', headers: { Authorization: 'Bearer ' + childToken } })).status, 403);
  assert.equal((await request(path, { method: 'DELETE', headers: { Authorization: 'Bearer ' + deleteToken } })).status, 204);
  assert.equal((await request(path)).status, 404);
  const childPath = '/api/works/' + remixed.id;
  const liveChild = (await (await request(childPath)).json()).work;
  assert.equal(liveChild.sourceId, null);
  assert.equal(liveChild.sourceName, null);
  assert.equal((await request(childPath, { method: 'DELETE', headers: { Authorization: 'Bearer ' + childToken } })).status, 204);
});

test('publish rejects invalid, oversized, cross-origin, rate limited and missing-source requests', async () => {
  const data = { name: '作品', author: '创作者', project: defaultProject() };
  assert.equal((await send('/api/works', { ...data, author: '公式生命' })).status, 400);
  assert.equal((await send('/api/works', { ...data, project: { ...data.project, speed: '1' } })).status, 400);
  assert.equal((await send('/api/works', { ...data, project: { ...data.project, templateId: '__proto__' } })).status, 400);
  assert.equal((await send('/api/works', { ...data, project: { ...data.project, camera: { yaw: 0, pitch: 0, zoom: 50 } } })).status, 400);
  assert.equal((await send('/api/works', { ...data, name: '图'.repeat(6000) })).status, 413);
  assert.equal((await send('/api/works', { ...data, sourceId: unknownId })).status, 404);
  assert.equal((await send('/api/works', data, { headers: { Origin: 'https://elsewhere.invalid' } })).status, 403);
  assert.equal((await request('/api/works', { method: 'POST', body: '{}' })).status, 415);
  const limited = await send('/api/works', data, {}, { WRITE_LIMITER: { limit: async () => ({ success: false }) } });
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('Retry-After'), '60');
});

test('cursor pagination does not lose or repeat works with identical timestamps', async () => {
  const project = JSON.stringify(defaultProject());
  await db.batch(Array.from({ length: 25 }, (_, i) => db.prepare(
    'INSERT INTO works (id, name, author, project, created_at, delete_hash) VALUES (?, ?, ?, ?, ?, ?)',
  ).bind(
    '00000000-0000-4000-8000-' + (i + 100).toString(16).padStart(12, '0'),
    '第 ' + i + ' 件', '分页测试', project, 1794268800000, 'fixture',
  )));
  const first = await (await request('/api/works')).json();
  assert.equal(first.works.length, 24);
  assert.equal(first.works[0].name, '第 24 件');
  const second = await (await request('/api/works?cursor=' + encodeURIComponent(first.nextCursor))).json();
  assert.equal(second.works.length, 4);
  assert.equal(second.works[0].name, '第 0 件');
  assert.equal(second.nextCursor, null);
  assert.equal(new Set([...first.works, ...second.works].map(work => work.id)).size, 28);
  assert.equal((await request('/api/works?cursor=garbage')).status, 400);
});

test('draft normalization clamps sliders without accepting arbitrary project settings', () => {
  for (const template of TEMPLATES) {
    const normalized = normalizeProject({
      templateId: template.id,
      title: '\u0000' + '🌕'.repeat(29),
      params: { a: Infinity, b: -10_000, c: 10_000 },
      speed: 0, volume: 200, duration: 42, unexpected: true,
    });
    assert.equal(normalized.params.a, template.params.a.value);
    assert.equal(normalized.params.b, template.params.b.min);
    if (template.params.c) assert.equal(normalized.params.c, template.params.c.max);
    else assert.equal(normalized.params.c, undefined);
    assert.equal(normalized.speed, 0.2);
    assert.equal(normalized.volume, 100);
    assert.equal(normalized.duration, 8);
    assert.equal(Array.from(normalized.title).length, 24);
    assert.equal(normalized.unexpected, undefined);
    assert.ok(validateProject(normalized));
  }
});
