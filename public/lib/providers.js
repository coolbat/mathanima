// AI services a person can use with their own API key instead of the built-in
// Workers AI. Shared by the studio (the AI settings dialog) and the Worker
// (request checks); the HTTP clients live in src/providers.js.
// Model lists are suggestions: any model id the service accepts can be typed in.
export const PROVIDERS = Object.freeze([
  Object.freeze({
    id: 'gemini', name: 'Gemini', vendor: 'Google', keyUrl: 'https://aistudio.google.com/apikey',
    defaultModel: 'gemini-4-hydrogen', models: Object.freeze(['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-4-neon']),
  }),
  Object.freeze({
    id: 'deepseek', name: 'DeepSeek', vendor: 'DeepSeek', keyUrl: 'https://platform.deepseek.com/api_keys',
    defaultModel: 'deepseek-flash', models: Object.freeze(['deepseek-flash', 'deepseek-v4-pro']),
  }),
  Object.freeze({
    id: 'kie', name: 'Kie.ai', vendor: 'Kie.ai', keyUrl: 'https://kie.ai/api-key',
    defaultModel: 'gemini-4-hydrogen-openai',
    models: Object.freeze(['gemini-4-hydrogen-openai', 'gemini-3-8-flash-openai', 'gemini-4-neon-openai', 'gemini-3.1-pro']),
  }),
]);
export const PROVIDER_BY_ID = new Map(PROVIDERS.map(provider => [provider.id, provider]));

// Printable ASCII without spaces, so a key can never break the outgoing request header.
const KEY = /^[\x21-\x7e]{8,256}$/;
// Letters, digits, dots, dashes and underscores; no "..", so a Kie model id stays one path segment.
const MODEL = /^(?!.*\.\.)[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
export const validKey = value => typeof value === 'string' && KEY.test(value);
export const validModel = value => typeof value === 'string' && MODEL.test(value);

/** A person's own-key settings from untrusted input: { provider, model, key }, or null when unusable. */
export function cleanOwnKey(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const provider = PROVIDER_BY_ID.get(input.provider);
  if (!provider || !validKey(input.key)) return null;
  const model = input.model === undefined || input.model === '' ? provider.defaultModel : input.model;
  if (!validModel(model)) return null;
  return { provider: provider.id, model, key: input.key };
}
