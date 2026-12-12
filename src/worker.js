import {
  MAX_AUTHOR, MAX_PROMPT, MAX_WORK_NAME, validateProject, validText,
} from '../public/lib/project.js';
import { compose, rebuild, DEFAULT_MODEL } from './compose.js';
import { describeProject } from '../public/lib/ideas.js';
import { langOf, message } from './messages.js';
import { mockAI } from './mock-ai.js';
import { providerClient, ProviderError } from './providers.js';
import { PROVIDER_BY_ID, cleanOwnKey, validKey } from '../public/lib/providers.js';
import {
  AuthError, requestCode, verifyCode, currentUser, signOut, deleteAccount, usage, spend, refund, sha256, cleanup, isLocalDev,
} from './auth.js';

const PAGE_SIZE = 24;
const MAX_BODY_BYTES = 8_192, MAX_COMPOSE_BYTES = 16_384;
const CACHE_TTL = 24 * 3600_000, MAX_AVOID = 24;
const workIdPattern = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const selectWorks = [
  'SELECT w.id, w.name, w.author, w.project, w.source_id, s.name AS source_name, w.created_at',
  'FROM works AS w LEFT JOIN works AS s ON s.id = w.source_id',
].join(' ');

/** An error with a message key (see messages.js); the text is chosen in the request's language. */
class HttpError extends Error {
  constructor(status, key, headers, vars) {
    super(key);
    this.status = status;
    this.key = key;
    this.headers = headers;
    this.vars = vars;
  }
}

function json(data, status = 200, headers = {}) {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers },
  });
}

function requireSameOrigin(request, url) {
  const origin = request.headers.get('Origin');
  if ((origin && origin !== url.origin) || request.headers.get('Sec-Fetch-Site') === 'cross-site') {
    throw new HttpError(403, 'sameOrigin');
  }
}

async function readJson(request, limit = MAX_BODY_BYTES) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type') ?? '')) {
    throw new HttpError(415, 'notJson');
  }
  if (Number(request.headers.get('Content-Length')) > limit) throw new HttpError(413, 'tooLong');
  const reader = request.body?.getReader();
  if (!reader) throw new HttpError(400, 'noBody');
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0;
  let text = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw new HttpError(413, 'tooLong');
      }
      text += decoder.decode(value, { stream: true });
    }
    const parsed = JSON.parse(text + decoder.decode());
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Expected JSON object');
    return parsed;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, 'badJson');
  } finally {
    reader.releaseLock();
  }
}

async function enforceLimit(binding, key) {
  if (!binding) return;
  const { success } = await binding.limit({ key });
  if (!success) throw new HttpError(429, 'tooMany', { 'Retry-After': '60' });
}

function publicWork(row) {
  return {
    id: row.id,
    name: row.name,
    author: row.author,
    project: JSON.parse(row.project),
    sourceId: row.source_id,
    sourceName: row.source_name,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

function findWork(db, id) {
  return db.prepare(selectWorks + ' WHERE w.id = ?').bind(id);
}

async function listWorks(db, cursor) {
  let query;
  if (cursor !== null) {
    const [timestamp, id, extra] = cursor.split('.');
    if (extra !== undefined || !/^\d{1,15}$/.test(timestamp) || !workIdPattern.test(id ?? '')) {
      throw new HttpError(400, 'badCursor');
    }
    query = db.prepare(selectWorks + ' WHERE (w.created_at, w.id) < (?, ?) ORDER BY w.created_at DESC, w.id DESC LIMIT ?')
      .bind(Number(timestamp), id, PAGE_SIZE + 1);
  } else {
    query = db.prepare(selectWorks + ' ORDER BY w.created_at DESC, w.id DESC LIMIT ?').bind(PAGE_SIZE + 1);
  }
  const { results } = await query.all();
  const last = results[PAGE_SIZE - 1];
  return json({
    works: results.slice(0, PAGE_SIZE).map(publicWork),
    nextCursor: results.length > PAGE_SIZE ? last.created_at + '.' + last.id : null,
  });
}

function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

async function createWork(request, db) {
  const body = await readJson(request, MAX_COMPOSE_BYTES);
  if (!validText(body.name, MAX_WORK_NAME)) throw new HttpError(400, 'badName');
  if (!validText(body.author, MAX_AUTHOR)) throw new HttpError(400, 'badAuthor');
  const author = body.author.trim();
  if (author === '公式生命') throw new HttpError(400, 'reservedAuthor');
  const project = validateProject(body.project);
  if (!project) throw new HttpError(400, 'badProject');
  const sourceId = body.sourceId ?? null;
  if (sourceId !== null && (typeof sourceId !== 'string' || !workIdPattern.test(sourceId))) {
    throw new HttpError(400, 'badSource');
  }
  const id = crypto.randomUUID();
  const deleteToken = randomToken();
  const deleteHash = await sha256(deleteToken);
  const insert = db.prepare(
    'INSERT INTO works (id, name, author, project, source_id, created_at, delete_hash) '
    + 'SELECT ?, ?, ?, ?, ?, ?, ? WHERE ? IS NULL OR EXISTS (SELECT 1 FROM works WHERE id = ?)',
  ).bind(id, body.name.trim(), author, JSON.stringify(project), sourceId, Date.now(), deleteHash, sourceId, sourceId);
  const [, selected] = await db.batch([insert, findWork(db, id)]);
  const row = selected.results[0];
  if (!row) throw new HttpError(404, 'sourceGone');
  return json({ work: publicWork(row), deleteToken }, 201, { Location: '/api/works/' + id });
}

async function deleteWork(request, db, id) {
  const token = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(request.headers.get('Authorization') ?? '')?.[1];
  if (!token) throw new HttpError(401, 'noRetract');
  const hash = await sha256(token);
  const deleted = await db.prepare('DELETE FROM works WHERE id = ? AND delete_hash = ? RETURNING id')
    .bind(id, hash).first('id');
  if (!deleted) throw new HttpError(403, 'cannotRetract');
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}

/**
 * The built-in AI: Workers AI, or another service when AI_PROVIDER (gemini, deepseek
 * or kie) and the secret AI_PROVIDER_KEY are set; locally with AI_MOCK=1, the stand-in.
 */
function aiFor(env, url) {
  if (env.AI_MOCK === '1' && isLocalDev(env, url)) return mockAI;
  const provider = env.AI_PROVIDER;
  if (provider && provider !== 'workers-ai') {
    return PROVIDER_BY_ID.has(provider) && validKey(env.AI_PROVIDER_KEY) ? providerClient(provider, env.AI_PROVIDER_KEY) : null;
  }
  return typeof env.AI?.run === 'function' ? env.AI : null;
}
/** The built-in AI's model: AI_MODEL, unless it names a Workers AI model while another service is in use. */
function systemModel(env, ai) {
  const model = typeof env.AI_MODEL === 'string' ? env.AI_MODEL : '';
  if (ai.provider) return model && !model.startsWith('@cf/') ? model : PROVIDER_BY_ID.get(ai.provider).defaultModel;
  return model || DEFAULT_MODEL;
}

async function account(env, url, user) {
  return {
    user: user ? { email: user.email, createdAt: new Date(user.createdAt).toISOString() } : null,
    ai: { enabled: !!aiFor(env, url), ...(user ? await usage(env, user) : {}) },
  };
}

const publicCandidate = ({ kind, title, why, project }) => ({ kind, title, why, project });

// A person's own key went wrong at the service: say which way, in their language.
const OWN_KEY_ERRORS = {
  key: [400, 'ownKeyInvalid'], credit: [402, 'ownKeyCredit'], limit: [429, 'ownKeyLimit'], region: [403, 'ownKeyRegion'],
  model: [400, 'ownKeyModel'], timeout: [504, 'ownKeyTimeout'], down: [502, 'ownKeyDown'],
};
const ownKeyError = error => new HttpError(...(OWN_KEY_ERRORS[error.kind] ?? OWN_KEY_ERRORS.down));
/** The request's own-key settings: null for the built-in AI; a 400 when they are present but unusable. */
function ownKeyOf(body) {
  if (body.ownKey === undefined || body.ownKey === null) return null;
  const own = cleanOwnKey(body.ownKey);
  if (!own) throw new HttpError(400, 'badOwnKey');
  return own;
}

async function composeRoute(request, env, url, clientKey, lang) {
  requireSameOrigin(request, url);
  const body = await readJson(request, MAX_COMPOSE_BYTES);
  // With their own key a person needs no account and has no daily allowance: their service bills them.
  const own = ownKeyOf(body);
  let ai, model, user = null;
  if (own) {
    ai = providerClient(own.provider, own.key);
    model = own.model;
  } else {
    ai = aiFor(env, url);
    if (!ai) throw new HttpError(503, 'aiOff');
    user = await currentUser(env, request);
    if (!user) throw new HttpError(401, 'signInFirst');
    model = systemModel(env, ai);
  }
  await enforceLimit(env.AI_LIMITER, clientKey);
  if (!validText(body.prompt, MAX_PROMPT)) throw new HttpError(400, 'badPrompt');
  const base = validateProject(body.project);
  if (!base) throw new HttpError(400, 'badProject');
  const revise = body.revise === true, prompt = body.prompt.trim();
  const batch = Number.isInteger(body.batch) && body.batch >= 0 && body.batch < 100 ? body.batch : 0;
  const avoid = Array.isArray(body.avoid) ? body.avoid.filter(item => validText(item, 40)).slice(0, MAX_AVOID) : [];
  const source = own ? own.provider : 'system';
  // The same request gives the same ideas for a day. The cache holds the model's
  // ideas, not projects, so each person's own title, music and view carry over.
  // It is keyed by the service and model, never by anyone's API key.
  const key = await sha256(JSON.stringify({ v: 2, ...(own ? { source } : {}), prompt, lang, batch, avoid, model,
    current: revise ? describeProject(base) : null }));
  const cached = await env.DB.prepare('SELECT body FROM compose_cache WHERE key = ? AND expires_at > ?').bind(key, Date.now()).first('body');
  if (cached) {
    const candidates = rebuild(JSON.parse(cached), base);
    if (candidates.length) {
      return json({ candidates: candidates.map(publicCandidate), model, source, ...(user ? await usage(env, user) : {}), cached: true });
    }
  }
  const quota = user ? await spend(env, user) : {};
  let result;
  try {
    result = await compose(ai, { prompt, lang, base, current: revise ? base : null, batch, avoid, model });
  } catch (error) {
    if (user) await refund(env, user);
    if (error instanceof ProviderError) {
      // Only the kind and status: a service's own error text can quote the key.
      console.error('Compose provider error:', ai.provider, error.kind, error.status);
      if (own) throw ownKeyError(error);
    } else console.error('Compose failed:', error instanceof Error ? error.message.slice(0, 120) : 'unknown');
    throw new HttpError(502, 'aiFailed');
  }
  if (!result.candidates.length) {
    if (user) await refund(env, user);
    if (result.rejected.length) console.error('Compose rejected all:', result.rejected.slice(0, 3).join(' | ').slice(0, 240));
    throw new HttpError(502, 'aiFailed');
  }
  await env.DB.prepare('INSERT INTO compose_cache (key, body, expires_at) VALUES (?, ?, ?) '
    + 'ON CONFLICT(key) DO UPDATE SET body = excluded.body, expires_at = excluded.expires_at')
    .bind(key, JSON.stringify(result.candidates.map(candidate => candidate.idea)), Date.now() + CACHE_TTL).run();
  return json({ candidates: result.candidates.map(publicCandidate), model, source, ...quota, cached: false });
}

/** Try a person's own key with a tiny request, so the settings dialog can say whether it works. */
async function checkOwnKey(request, url, env, clientKey) {
  requireSameOrigin(request, url);
  const own = ownKeyOf(await readJson(request));
  if (!own) throw new HttpError(400, 'badOwnKey');
  await enforceLimit(env.AI_LIMITER, clientKey);
  try {
    await providerClient(own.provider, own.key, { timeout: 25_000 }).run(own.model, {
      messages: [{ role: 'system', content: 'Answer with JSON only.' }, { role: 'user', content: 'Return {"ok": true} as JSON.' }],
      max_tokens: 64,
    });
  } catch (error) {
    if (error instanceof ProviderError) {
      console.error('Key check failed:', own.provider, error.kind, error.status);
      throw ownKeyError(error);
    }
    throw error;
  }
  return json({ ok: true, provider: own.provider, model: own.model });
}

async function handleApi(request, env, url) {
  const path = url.pathname;
  const method = request.method;
  const clientKey = request.headers.get('CF-Connecting-IP') ?? 'local';
  const lang = langOf(request);
  if (path === '/api/capabilities') {
    if (method === 'GET') return json({ ai: !!aiFor(env, url) });
    throw new HttpError(405, 'notAllowed', { Allow: 'GET' });
  }
  if (path === '/api/works') {
    if (method === 'GET') return listWorks(env.DB, url.searchParams.get('cursor'));
    if (method === 'POST') {
      requireSameOrigin(request, url);
      await enforceLimit(env.WRITE_LIMITER, clientKey);
      return createWork(request, env.DB);
    }
    throw new HttpError(405, 'notAllowed', { Allow: 'GET, POST' });
  }
  if (path.startsWith('/api/works/')) {
    const id = path.slice('/api/works/'.length);
    if (!workIdPattern.test(id)) throw new HttpError(404, 'noWork');
    if (method === 'GET') {
      const work = await findWork(env.DB, id).first();
      if (!work) throw new HttpError(404, 'noWork');
      return json({ work: publicWork(work) });
    }
    if (method === 'DELETE') {
      requireSameOrigin(request, url);
      await enforceLimit(env.WRITE_LIMITER, clientKey);
      return deleteWork(request, env.DB, id);
    }
    throw new HttpError(405, 'notAllowed', { Allow: 'GET, DELETE' });
  }
  if (path === '/api/auth/code') {
    if (method !== 'POST') throw new HttpError(405, 'notAllowed', { Allow: 'POST' });
    requireSameOrigin(request, url);
    await enforceLimit(env.AUTH_LIMITER, clientKey);
    const body = await readJson(request);
    return json(await requestCode(env, url, body, code => ({
      subject: message(lang, 'emailSubject', { code }), text: message(lang, 'emailText', { code }),
    })));
  }
  if (path === '/api/auth/verify') {
    if (method !== 'POST') throw new HttpError(405, 'notAllowed', { Allow: 'POST' });
    requireSameOrigin(request, url);
    await enforceLimit(env.AUTH_LIMITER, clientKey);
    const { user, cookie } = await verifyCode(env, url, await readJson(request));
    return json(await account(env, url, user), 200, { 'Set-Cookie': cookie });
  }
  if (path === '/api/auth/logout') {
    if (method !== 'POST') throw new HttpError(405, 'notAllowed', { Allow: 'POST' });
    requireSameOrigin(request, url);
    return json({ user: null }, 200, { 'Set-Cookie': await signOut(env, request, url) });
  }
  if (path === '/api/me') {
    const user = await currentUser(env, request);
    if (method === 'GET') return json(await account(env, url, user));
    if (method === 'DELETE') {
      requireSameOrigin(request, url);
      if (!user) throw new HttpError(401, 'signInFirst');
      return json({ user: null }, 200, { 'Set-Cookie': await deleteAccount(env, user, url) });
    }
    throw new HttpError(405, 'notAllowed', { Allow: 'GET, DELETE' });
  }
  if (path === '/api/compose') {
    if (method !== 'POST') throw new HttpError(405, 'notAllowed', { Allow: 'POST' });
    return composeRoute(request, env, url, clientKey, lang);
  }
  if (path === '/api/ai/check') {
    if (method !== 'POST') throw new HttpError(405, 'notAllowed', { Allow: 'POST' });
    return checkOwnKey(request, url, env, clientKey);
  }
  throw new HttpError(404, 'noApi');
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api' && !url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    const lang = langOf(request);
    try {
      return await handleApi(request, env, url);
    } catch (error) {
      if (error instanceof HttpError || error instanceof AuthError) {
        return json({ error: message(lang, error.key, error.vars), code: error.key }, error.status, error.headers);
      }
      console.error('MathArt API failure:', error instanceof Error ? error.name : 'unknown');
      return json({ error: message(lang, 'unavailable') }, 500);
    }
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(cleanup(env));
  },
};
