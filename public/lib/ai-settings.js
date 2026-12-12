// Which AI writes the ideas: the built-in one (sign-in and a daily allowance) or
// the person's own API key for Gemini, DeepSeek or Kie.ai. The key stays in this
// browser's local storage and goes along with each generation request; the
// server passes it to the chosen service and keeps nothing.
import { $, api, el, loadLocal, saveLocal, toast } from './client.js';
import { t } from './i18n.js';
import { PROVIDERS, PROVIDER_BY_ID, cleanOwnKey, validKey, validModel } from './providers.js';

const KEY = 'formula-vitae:ai';
// How to cap what a key can spend, per service.
const TIPS = { gemini: 'aiTipGemini', deepseek: 'aiTipDeepseek', kie: 'aiTipKie' };

export function createAiSettings({ account }) {
  let saved = load(), finish = null, showKey = false;
  const listeners = new Set();
  const dialog = $('aiDialog'), form = $('aiForm'), status = $('aiStatus');
  const provider = $('aiProvider'), model = $('aiModel'), keyInput = $('aiKey');

  function load() {
    const value = loadLocal(KEY, null);
    const own = cleanOwnKey(value?.own);
    return { mode: value?.mode === 'own' && own ? 'own' : 'system', own };
  }
  const emit = () => { for (const listener of listeners) listener(); };

  // ── The dialog ───────────────────────────────────────────────────────────
  const mode = () => form.querySelector('input[name="aiMode"]:checked')?.value ?? 'system';
  function drawProviders() {
    provider.replaceChildren(...PROVIDERS.map(item => el('option', { value: item.id }, item.name)));
  }
  function syncProvider(resetModel) {
    const item = PROVIDER_BY_ID.get(provider.value) ?? PROVIDERS[0];
    $('aiModels').replaceChildren(...item.models.map(id => el('option', { value: id })));
    if (resetModel || !model.value) model.value = item.defaultModel;
    model.placeholder = item.defaultModel;
    const link = $('aiGetKey');
    link.href = item.keyUrl;
    link.textContent = t('aiGetKey', { name: item.name }) + ' ↗';
    $('aiKeyTip').textContent = TIPS[item.id] ? t(TIPS[item.id]) : '';
  }
  function syncMode() {
    const own = mode() === 'own';
    $('aiOwnFields').hidden = !own;
    $('aiTest').hidden = !own;
    $('aiForget').hidden = !saved.own;
    $('aiSystemNote').textContent = t('aiSystemNote', { limit: account.state.ai?.limit ?? 20 });
  }
  function syncKeyToggle() {
    keyInput.type = showKey ? 'text' : 'password';
    $('aiKeyShow').textContent = showKey ? t('aiKeyHide') : t('aiKeyShow');
    $('aiKeyShow').setAttribute('aria-pressed', String(showKey));
  }
  /** The own-key settings as typed, or an error message for the first thing to fix. */
  function typed() {
    const key = keyInput.value.trim(), modelId = model.value.trim();
    if (!key) return { error: t('aiKeyMissing'), focus: keyInput };
    if (!validKey(key)) return { error: t('aiKeyBad'), focus: keyInput };
    if (modelId && !validModel(modelId)) return { error: t('aiModelBad'), focus: model };
    return { own: cleanOwnKey({ provider: provider.value, model: modelId, key }) };
  }

  provider.onchange = () => { syncProvider(true); status.textContent = ''; };
  for (const radio of form.querySelectorAll('input[name="aiMode"]')) radio.onchange = () => { syncMode(); status.textContent = ''; };
  $('aiKeyShow').onclick = () => { showKey = !showKey; syncKeyToggle(); keyInput.focus(); };
  $('aiTest').onclick = async () => {
    const result = typed();
    if (result.error) { status.textContent = result.error; result.focus.focus(); return; }
    const button = $('aiTest');
    button.disabled = true;
    status.textContent = t('aiTesting');
    try {
      await api('/ai/check', { method: 'POST', data: { ownKey: result.own } });
      status.textContent = t('aiTestOk', { name: PROVIDER_BY_ID.get(result.own.provider).name, model: result.own.model });
    } catch (error) { status.textContent = error.message; }
    finally { button.disabled = false; }
  };
  $('aiForget').onclick = () => {
    saved = { mode: 'system', own: null };
    saveLocal(KEY, saved);
    keyInput.value = '';
    form.querySelector('input[value="system"]').checked = true;
    syncMode();
    emit();
    status.textContent = t('aiForgotten');
  };
  form.onsubmit = event => {
    event.preventDefault();
    if (mode() === 'own') {
      const result = typed();
      if (result.error) { status.textContent = result.error; result.focus.focus(); return; }
      saved = { mode: 'own', own: result.own };
    } else saved = { mode: 'system', own: saved.own };
    if (!saveLocal(KEY, saved)) { status.textContent = t('draftFailed'); return; }
    emit();
    close(saved.mode === 'own');
    toast(saved.mode === 'own' ? t('aiSavedOwn', { name: PROVIDER_BY_ID.get(saved.own.provider).name }) : t('aiSavedSystem'));
    // The built-in AI needs an account: offer the sign-in right away (it can also switch back to an own key).
    if (saved.mode === 'system' && account.state.ai?.enabled && !account.state.user) {
      void account.signIn().then(answer => { if (answer === 'own') void open({ own: true }); });
    }
  };
  dialog.addEventListener('close', () => { const done = finish; finish = null; done?.(false); });
  function close(result) {
    const done = finish;
    finish = null;
    dialog.close();
    done?.(result);
  }
  /** Open the dialog, preferring the own-key option when `own`. Resolves true when an own key was saved. */
  function open({ own = false } = {}) {
    finish?.(false);
    drawProviders();
    const current = saved.own;
    provider.value = current?.provider ?? PROVIDERS[0].id;
    model.value = current?.model ?? '';
    keyInput.value = current?.key ?? '';
    showKey = false;
    syncKeyToggle();
    syncProvider(!current);
    form.querySelector('input[value="' + (own || saved.mode === 'own' ? 'own' : 'system') + '"]').checked = true;
    syncMode();
    status.textContent = '';
    if (!dialog.open) dialog.showModal();
    (mode() === 'own' && !keyInput.value ? keyInput : form.querySelector('input[name="aiMode"]:checked')).focus();
    return new Promise(resolve => { finish = resolve; });
  }
  $('composeMode').onclick = () => void open();

  return {
    open,
    /** { provider, model, key } while the own key is in use, else null. */
    ownKey: () => (saved.mode === 'own' ? saved.own : null),
    /** The service's display name while the own key is in use. */
    ownName: () => (saved.mode === 'own' ? PROVIDER_BY_ID.get(saved.own.provider).name : null),
    onChange(listener) { listeners.add(listener); return () => listeners.delete(listener); },
  };
}
