// Sign-in by emailed code. No passwords: a 6-digit code (10 minutes, 5 tries)
// proves the address, then a random session token lives in an HttpOnly cookie.
// Only keyed hashes of codes and SHA-256 hashes of tokens are stored.
//
// Configuration (wrangler secrets / vars):
//   AUTH_SECRET   key for hashing codes (required outside local development)
//   EMAIL         send_email binding (Cloudflare Email Service)
//   EMAIL_FROM    sender, e.g. "MathAnima <login@mathanima.com>"
//   REVIEW_EMAIL, REVIEW_CODE  optional: one account for judges and reviewers.
//                 No email is sent to REVIEW_EMAIL; its code is the 6-digit
//                 REVIEW_CODE, with the same 5 tries per code and 8 codes a day.
//   REVIEW_DAILY  that account's daily AI generations (default 100)
//   AUTH_DAILY_EMAILS  sign-in emails the whole site sends per UTC day (default 300)
// In local development (LOCAL_DEV=1 on 127.0.0.1 or localhost) the code is
// printed to the console and returned to the page instead, so sign-in works
// end to end.

export const COOKIE = 'fv_session';
// The code_sends row that counts every sign-in email of the day (addresses are stored as hex hashes, never "*").
const ALL_SENDS = '*';
export const CODE_TTL = 10 * 60_000, SESSION_TTL = 30 * 24 * 3600_000, RESEND_AFTER = 60_000, MAX_ATTEMPTS = 5, MAX_SENDS_PER_DAY = 8;
const MAX_EMAIL = 254;
const emailPattern = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]{2,}$/;

export class AuthError extends Error {
  constructor(status, key, vars, headers) { super(key); this.status = status; this.key = key; this.vars = vars; this.headers = headers; }
}

/**
 * Local development: sign-in codes shown on the page instead of mailed, a fixed fallback
 * AUTH_SECRET, and the stand-in model. It takes the explicit LOCAL_DEV=1, which only
 * `npm run dev`, `npm run dev:mock` and the tests set, and a local address. The address
 * alone is not enough: a dev server behind a reverse proxy that forwards Host as
 * 127.0.0.1 (nginx's default) would hand sign-in codes to anyone. The var alone is not
 * enough either, so a mistaken var on the live site changes nothing.
 */
export const isLocalDev = (env, url) => env.LOCAL_DEV === '1' && (url.hostname === '127.0.0.1' || url.hostname === 'localhost');
export function normalizeEmail(value) {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return email.length <= MAX_EMAIL && emailPattern.test(email) ? email : null;
}

const hex = bytes => Array.from(new Uint8Array(bytes), value => value.toString(16).padStart(2, '0')).join('');
export async function sha256(text) { return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))); }
async function keyedHash(secret, text) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(text)));
}
function sameHash(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let difference = 0;
  for (let k = 0; k < a.length; k++) difference |= a.charCodeAt(k) ^ b.charCodeAt(k);
  return difference === 0;
}
function sixDigits() {
  // Rejection sampling keeps every code equally likely.
  const value = new Uint32Array(1), limit = 4_294_000_000;
  do crypto.getRandomValues(value); while (value[0] >= limit);
  return String(value[0] % 1_000_000).padStart(6, '0');
}
export function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}
function secretFor(env, url) {
  if (typeof env.AUTH_SECRET === 'string' && env.AUTH_SECRET.length >= 16) return env.AUTH_SECRET;
  if (isLocalDev(env, url)) return 'local-development-only-secret';
  throw new AuthError(503, 'authOff');
}

/** The reviewer account's email when REVIEW_EMAIL and a 6-digit REVIEW_CODE are both set, else null. */
export function reviewEmail(env) {
  return /^\d{6}$/.test(env.REVIEW_CODE ?? '') ? normalizeEmail(env.REVIEW_EMAIL) : null;
}

/** Email a sign-in code. Returns { sent: true } (and the code itself in local development). */
export async function requestCode(env, url, body, render) {
  const email = normalizeEmail(body.email);
  if (!email) throw new AuthError(400, 'badEmail');
  const secret = secretFor(env, url), now = Date.now(), local = isLocalDev(env, url), review = email === reviewEmail(env);
  // Locally the code is shown on the page instead of mailed; elsewhere there must be a way to send it.
  if (!local && !review && typeof env.EMAIL?.send !== 'function') throw new AuthError(503, 'authOff');
  const pending = await env.DB.prepare('SELECT sent_at FROM login_codes WHERE email = ?').bind(email).first();
  if (pending && now - pending.sent_at < RESEND_AFTER) {
    const seconds = Math.ceil((RESEND_AFTER - (now - pending.sent_at)) / 1000);
    throw new AuthError(429, 'codeWait', { seconds }, { 'Retry-After': String(seconds) });
  }
  // At most a few codes per inbox per day, so the form cannot be used to flood someone's mail.
  const countSend = (key, limit) => env.DB.prepare('INSERT INTO code_sends (email_hash, day, count) VALUES (?, ?, 1) '
    + 'ON CONFLICT(email_hash, day) DO UPDATE SET count = count + 1 WHERE count < ? RETURNING count').bind(key, today(), limit).first();
  if (!await countSend(await keyedHash(secret, 'sends:' + email), MAX_SENDS_PER_DAY)) throw new AuthError(429, 'codeDaily');
  // And a cap for the whole site: many addresses from many IPs could otherwise make it send
  // mail at volume, and bounces and complaints would hurt the sending domain. Codes that are
  // not mailed (the reviewer's, local development's) do not count.
  if (!local && !review && !await countSend(ALL_SENDS, dailyEmails(env))) throw new AuthError(429, 'emailDaily');
  // The reviewer's code is the shared secret; it is stored and checked like any other code.
  const code = review ? env.REVIEW_CODE : sixDigits();
  await env.DB.prepare('INSERT INTO login_codes (email, code_hash, expires_at, attempts, sent_at) VALUES (?, ?, ?, 0, ?) '
    + 'ON CONFLICT(email) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0, sent_at = excluded.sent_at')
    .bind(email, await keyedHash(secret, email + ':' + code), now + CODE_TTL, now).run();
  if (review) return { sent: true };
  if (local) {
    console.log('[local sign-in] code for ' + email + ': ' + code);
    return { sent: true, devCode: code };
  }
  const mail = render(code);
  try {
    await env.EMAIL.send({ to: email, from: env.EMAIL_FROM, subject: mail.subject, text: mail.text });
  } catch (error) {
    await env.DB.prepare('DELETE FROM login_codes WHERE email = ?').bind(email).run();
    console.error('Sign-in email failed:', error?.code ?? error?.name ?? 'unknown');
    throw new AuthError(502, 'emailFailed');
  }
  return { sent: true };
}

/** Check a code; on success create the user if needed and start a session. */
export async function verifyCode(env, url, body) {
  const email = normalizeEmail(body.email), code = typeof body.code === 'string' ? body.code.replace(/\s/g, '') : '';
  if (!email) throw new AuthError(400, 'badEmail');
  if (!/^\d{6}$/.test(code)) throw new AuthError(400, 'badCode');
  const secret = secretFor(env, url), now = Date.now();
  const row = await env.DB.prepare('SELECT code_hash, expires_at, attempts FROM login_codes WHERE email = ?').bind(email).first();
  if (!row || row.expires_at < now || row.attempts >= MAX_ATTEMPTS) {
    if (row) await env.DB.prepare('DELETE FROM login_codes WHERE email = ?').bind(email).run();
    throw new AuthError(400, 'codeExpired');
  }
  if (!sameHash(row.code_hash, await keyedHash(secret, email + ':' + code))) {
    await env.DB.prepare('UPDATE login_codes SET attempts = attempts + 1 WHERE email = ?').bind(email).run();
    throw new AuthError(400, row.attempts + 1 >= MAX_ATTEMPTS ? 'codeExpired' : 'badCode');
  }
  const token = randomToken();
  const [, user] = await env.DB.batch([
    env.DB.prepare('DELETE FROM login_codes WHERE email = ?').bind(email),
    env.DB.prepare('INSERT INTO users (id, email, created_at, last_login_at) VALUES (?, ?, ?, ?) '
      + 'ON CONFLICT(email) DO UPDATE SET last_login_at = excluded.last_login_at RETURNING id, email, created_at')
      .bind(crypto.randomUUID(), email, now, now),
  ]);
  const account = user.results[0];
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ? AND expires_at < ?').bind(account.id, now),
    env.DB.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
      .bind(await sha256(token), account.id, now, now + SESSION_TTL),
  ]);
  return { user: { id: account.id, email: account.email, createdAt: account.created_at }, cookie: sessionCookie(url, token, SESSION_TTL) };
}

export function sessionCookie(url, token, maxAge) {
  return COOKIE + '=' + token + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + Math.floor(maxAge / 1000)
    + (url.protocol === 'https:' ? '; Secure' : '');
}
function tokenFrom(request) {
  const cookie = request.headers.get('Cookie') ?? '';
  for (const part of cookie.split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === COOKIE) { const value = rest.join('='); return /^[A-Za-z0-9_-]{43}$/.test(value) ? value : null; }
  }
  return null;
}

/** The signed-in user for this request, or null. */
export async function currentUser(env, request) {
  const token = tokenFrom(request);
  if (!token || !env.DB) return null;
  const hash = await sha256(token);
  const row = await env.DB.prepare('SELECT u.id, u.email, u.created_at FROM sessions AS s JOIN users AS u ON u.id = s.user_id '
    + 'WHERE s.token_hash = ? AND s.expires_at > ?').bind(hash, Date.now()).first();
  return row ? { id: row.id, email: row.email, createdAt: row.created_at, tokenHash: hash } : null;
}

export async function signOut(env, request, url) {
  const token = tokenFrom(request);
  if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
  return sessionCookie(url, '', 0);
}

export async function deleteAccount(env, user, url) {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM login_codes WHERE email = ?').bind(user.email),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(user.id),
    env.DB.prepare('DELETE FROM ai_usage WHERE user_id = ?').bind(user.id),
    env.DB.prepare('DELETE FROM users WHERE id = ?').bind(user.id),
  ]);
  return sessionCookie(url, '', 0);
}

// ── Daily AI allowance ─────────────────────────────────────────────────────
export const today = () => new Date().toISOString().slice(0, 10);
/** Daily AI generations for a person; the shared reviewer account gets more. */
export const userLimit = (env, user) => {
  const limit = Math.max(1, Number(env.AI_USER_DAILY) || 20);
  return user && user.email === reviewEmail(env) ? Math.max(limit, Number(env.REVIEW_DAILY) || 100) : limit;
};
export const dailyBudget = env => Math.max(1, Number(env.AI_DAILY_BUDGET) || 300);
/** Sign-in emails the whole site sends per UTC day; counted in code_sends under ALL_SENDS. */
export const dailyEmails = env => Math.max(1, Math.floor(Number(env.AUTH_DAILY_EMAILS)) || 300);
export async function usage(env, user) {
  const row = await env.DB.prepare('SELECT count FROM ai_usage WHERE user_id = ? AND day = ?').bind(user.id, today()).first();
  return { used: row?.count ?? 0, limit: userLimit(env, user) };
}
/** Count one generation against the user's day and everyone's day; throws when either is used up. */
export async function spend(env, user) {
  const day = today(), limit = userLimit(env, user);
  const mine = await env.DB.prepare('INSERT INTO ai_usage (user_id, day, count) VALUES (?, ?, 1) '
    + 'ON CONFLICT(user_id, day) DO UPDATE SET count = count + 1 WHERE count < ? RETURNING count').bind(user.id, day, limit).first();
  if (!mine) throw new AuthError(429, 'userLimit', { limit });
  const all = await env.DB.prepare('INSERT INTO ai_budget (day, count) VALUES (?, 1) '
    + 'ON CONFLICT(day) DO UPDATE SET count = count + 1 WHERE count < ? RETURNING count').bind(day, dailyBudget(env)).first();
  if (!all) {
    await env.DB.prepare('UPDATE ai_usage SET count = count - 1 WHERE user_id = ? AND day = ?').bind(user.id, day).run();
    throw new AuthError(429, 'budgetLimit');
  }
  return { used: mine.count, limit };
}
/** Give a generation back when the AI failed to produce anything usable. */
export async function refund(env, user) {
  const day = today();
  await env.DB.batch([
    env.DB.prepare('UPDATE ai_usage SET count = MAX(0, count - 1) WHERE user_id = ? AND day = ?').bind(user.id, day),
    env.DB.prepare('UPDATE ai_budget SET count = MAX(0, count - 1) WHERE day = ?').bind(day),
  ]);
}

/** Daily cleanup (cron): expired codes, sessions and cached results, and usage older than 30 days. */
export async function cleanup(env, now = Date.now()) {
  const old = new Date(now - 30 * 24 * 3600_000).toISOString().slice(0, 10);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM login_codes WHERE expires_at < ?').bind(now),
    env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now),
    env.DB.prepare('DELETE FROM compose_cache WHERE expires_at < ?').bind(now),
    env.DB.prepare('DELETE FROM ai_usage WHERE day < ?').bind(old),
    env.DB.prepare('DELETE FROM ai_budget WHERE day < ?').bind(old),
    env.DB.prepare('DELETE FROM code_sends WHERE day < ?').bind(new Date(now).toISOString().slice(0, 10)),
  ]);
}
