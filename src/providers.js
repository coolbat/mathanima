// HTTP clients for the AI services in public/lib/providers.js. Each client looks
// like the Workers AI binding to compose(): `run(model, options)` takes
// { messages, max_tokens, temperature, response_format } (response_format in the
// Workers AI form, { type: 'json_schema', json_schema: <schema> }) and resolves to
// an OpenAI-style body with choices[0].message.content.
//
// The key is used for this one outgoing request only. It is never stored or
// logged, and the service's error text (which may quote the key) never reaches
// logs or responses: failures become a ProviderError with a kind.
import { PROVIDER_BY_ID } from '../public/lib/providers.js';

export const PROVIDER_TIMEOUT = 55_000;
const MAX_RESPONSE = 1_000_000;

/**
 * kind: 'key' (key rejected), 'credit' (no balance), 'limit' (rate or quota), 'region' (the service
 * does not serve the place the request came from), 'model' (request or model rejected), 'timeout',
 * 'down' (error or empty answer).
 */
export class ProviderError extends Error {
  constructor(kind, status = 0) {
    super('provider ' + kind + (status ? ' ' + status : ''));
    this.name = 'ProviderError';
    this.kind = kind;
    this.status = status;
  }
}

const textOf = content => (typeof content === 'string' ? content : '');
/** The Workers AI response_format, written the OpenAI way. */
const openAiSchema = format => (format?.type === 'json_schema'
  ? { type: 'json_schema', json_schema: { name: 'candidates', strict: false, schema: format.json_schema } } : undefined);

// What each service needs. All three speak the OpenAI chat-completions format.
const REQUESTS = {
  gemini: (model, { messages, max_tokens, response_format }) => ({
    url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    // Gemini 3 and 4 always think; "low" keeps it quick. Thinking counts toward max_tokens, so leave room.
    // Temperature stays at Gemini's default (1.0), which Google recommends for these models.
    body: { model, messages, max_tokens: Math.max(8192, max_tokens ?? 0), reasoning_effort: 'low', response_format: openAiSchema(response_format) },
  }),
  deepseek: (model, { messages, max_tokens, temperature, response_format }) => ({
    url: 'https://api.deepseek.com/chat/completions',
    // Without thinking DeepSeek answers faster and cheaper; JSON output mode needs "json" in the prompt, which it has.
    body: { model, messages, max_tokens: max_tokens ?? 3000, temperature, thinking: { type: 'disabled' },
      response_format: response_format ? { type: 'json_object' } : undefined, stream: false },
  }),
  kie: (model, { messages, response_format }) => ({
    // Kie puts the model in the path and takes message content as a list of parts.
    url: 'https://api.kie.ai/' + model + '/v1/chat/completions',
    body: { messages: messages.map(({ role, content }) => ({ role, content: [{ type: 'text', text: textOf(content) }] })),
      stream: false, reasoning_effort: 'low', response_format: openAiSchema(response_format) },
  }),
};

/** The error's message, whatever shape the service wraps it in (Gemini sends an array). */
function messageOf(body) {
  const first = Array.isArray(body) ? body[0] : body;
  return String(first?.error?.message ?? first?.msg ?? first?.message ?? '');
}
// Gemini answers 400 FAILED_PRECONDITION "User location is not supported for the API use." when the
// request comes from a region it does not serve. The Worker sends it from the Cloudflare data
// center nearest the visitor, and Gemini does not serve some of them (Hong Kong, for one).
const REGION = /location is not supported|not (?:available|supported) in your (?:country|region)|unsupported_country/i;

/** What went wrong, from the HTTP status, or from the code inside the body (Kie answers errors with HTTP 200). */
export function classify(status, body) {
  const first = Array.isArray(body) ? body[0] : body;
  const code = Number(first?.error?.code) || Number(first?.code) || status;
  const message = messageOf(body);
  if (first?.error?.status === 'FAILED_PRECONDITION' || REGION.test(message)) return 'region';
  if (code === 401 || code === 403) return 'key';
  if (code === 402 || /insufficient (balance|credit)|balance is insufficient|credits? (are )?insufficient/i.test(message)) return 'credit';
  if (code === 429) return 'limit';
  // Gemini rejects a bad key with 400 INVALID_ARGUMENT "Please pass a valid API key".
  if (code === 400 && /api[ _-]?key/i.test(message)) return 'key';
  if (code === 400 || code === 404 || code === 405 || code === 422) return 'model';
  return 'down';
}

async function post(request, key, signal) {
  let response;
  try {
    response = await fetch(request.url, {
      method: 'POST', signal,
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(request.body),
    });
  } catch (error) {
    throw new ProviderError(error?.name === 'TimeoutError' || error?.name === 'AbortError' ? 'timeout' : 'down');
  }
  const text = await response.text().catch(() => '');
  if (signal?.aborted) throw new ProviderError('timeout');
  if (text.length > MAX_RESPONSE) throw new ProviderError('down', response.status);
  let body = null;
  try { body = JSON.parse(text); } catch { /* not JSON: handled below */ }
  if (response.ok && Array.isArray(body?.choices)) return body;
  throw new ProviderError(response.ok && !body?.code ? 'down' : classify(response.status, body), Number(body?.code) || response.status);
}

/** A client for service `id` (see public/lib/providers.js) with the person's key. */
export function providerClient(id, key, { timeout = PROVIDER_TIMEOUT } = {}) {
  const build = REQUESTS[id];
  if (!build || !PROVIDER_BY_ID.has(id)) throw new Error('Unknown provider ' + id);
  return {
    provider: id,
    // compose() asks for schema-constrained JSON; each service gets it in its own form.
    structured: true,
    timeout,
    async run(model, options) {
      const signal = AbortSignal.timeout(timeout);
      const request = build(model, options);
      try {
        return await post(request, key, signal);
      } catch (error) {
        // A service that refuses the schema option gets one plain try; the reply is still checked as JSON.
        if (error instanceof ProviderError && error.kind === 'model' && request.body.response_format) {
          delete request.body.response_format;
          return post(request, key, signal);
        }
        throw error;
      }
    },
  };
}
