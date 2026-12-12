// The account, which exists only for AI generation: sign-in by emailed code,
// the account dialog (usage, sign out, delete), and the button in the panel head.
import { $, api, toast } from './client.js';
import { t } from './i18n.js';

const RESEND_SECONDS = 60;
const codePattern = /^\d{6}$/;

export function createAccount() {
  let state = { user: null, ai: { enabled: false }, loaded: false };
  let email = '', resendTimer, finish = null;
  const listeners = new Set();
  const emit = () => { syncButton(); for (const listener of listeners) listener(state); };

  async function refresh() {
    try { state = { ...(await api('/me')), loaded: true }; } catch { state = { ...state, loaded: true }; /* offline: keep what we had */ }
    emit();
    return state;
  }
  void refresh();

  // ── The button in the panel head ────────────────────────────────────────
  const button = $('accountButton');
  function syncButton() {
    button.hidden = !state.ai?.enabled;
    if (state.user) {
      button.replaceChildren(Object.assign(document.createElement('span'), { className: 'avatar', textContent: state.user.email[0].toUpperCase() }),
        Object.assign(document.createElement('span'), { className: 'account-name', textContent: state.user.email }));
      button.setAttribute('aria-label', t('accountLabel', { email: state.user.email }));
      button.title = state.user.email;
    } else {
      button.textContent = t('signIn');
      button.removeAttribute('aria-label');
      button.removeAttribute('title');
    }
  }
  button.onclick = () => (state.user ? openAccount() : signIn());

  // ── Sign-in dialog: email, then the code ─────────────────────────────────
  const dialog = $('signInDialog'), emailForm = $('emailForm'), codeForm = $('codeForm');
  function showStep(step) {
    emailForm.hidden = step !== 'email';
    codeForm.hidden = step !== 'code';
    (step === 'email' ? $('signInEmail') : $('signInCode')).focus();
  }
  function countdown(seconds) {
    clearInterval(resendTimer);
    const resend = $('resendCode');
    let left = seconds;
    const tick = () => {
      resend.disabled = left > 0;
      resend.textContent = left > 0 ? t('resendIn', { s: left }) : t('resend');
      left -= 1;
      if (left < -1) clearInterval(resendTimer);
    };
    tick();
    resendTimer = setInterval(tick, 1000);
  }
  async function sendCode() {
    const status = $('emailStatus'), send = $('sendCode');
    email = $('signInEmail').value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { status.textContent = t('emailInvalid'); return; }
    send.disabled = true; status.textContent = t('sendingCode');
    try {
      const result = await api('/auth/code', { method: 'POST', data: { email } });
      status.textContent = '';
      $('codeSent').textContent = t('codeSent', { email });
      $('signInCode').value = result.devCode ?? '';
      $('codeStatus').textContent = result.devCode ? t('codeDev') : '';
      countdown(RESEND_SECONDS);
      showStep('code');
    } catch (error) {
      // A code sent a moment ago still works: go on to typing it.
      if (error.code === 'codeWait') {
        $('codeSent').textContent = t('codeSent', { email });
        $('signInCode').value = '';
        $('codeStatus').textContent = error.message;
        countdown(error.retryAfter ?? RESEND_SECONDS);
        showStep('code');
      } else status.textContent = error.message;
    } finally { send.disabled = false; }
  }
  emailForm.onsubmit = event => { event.preventDefault(); void sendCode(); };
  $('resendCode').onclick = async () => {
    const status = $('codeStatus');
    $('resendCode').disabled = true;
    try {
      const result = await api('/auth/code', { method: 'POST', data: { email } });
      $('signInCode').value = result.devCode ?? '';
      status.textContent = result.devCode ? t('codeDev') : t('codeSent', { email });
      countdown(RESEND_SECONDS);
    } catch (error) {
      status.textContent = error.message;
      countdown(error.retryAfter ?? 10);
    }
  };
  $('changeEmail').onclick = () => { clearInterval(resendTimer); $('emailStatus').textContent = ''; showStep('email'); };
  codeForm.onsubmit = async event => {
    event.preventDefault();
    const status = $('codeStatus'), verify = $('verifyButton');
    const code = $('signInCode').value.replace(/\s/g, '');
    if (!codePattern.test(code)) { status.textContent = t('codeInvalid'); return; }
    verify.disabled = true; status.textContent = t('verifying');
    try {
      state = { ...(await api('/auth/verify', { method: 'POST', data: { email, code } })), loaded: true };
      emit();
      close('signed-in');
      toast(t('signedIn', { email: state.user.email }));
    } catch (error) {
      status.textContent = error.message;
      $('signInCode').select();
    } finally { verify.disabled = false; }
  };
  $('useLocal').onclick = () => close('local');
  $('signInOwnKey').onclick = () => close('own');
  dialog.addEventListener('close', () => { clearInterval(resendTimer); const done = finish; finish = null; done?.(null); });
  function close(result) {
    const done = finish;
    finish = null;
    dialog.close();
    done?.(result);
  }
  /**
   * Ask the visitor to sign in. Resolves 'signed-in', 'local' (they chose local
   * matching instead; offered when `offerLocal`), 'own' (they would rather use
   * their own API key) or null (closed).
   */
  function signIn({ offerLocal = false } = {}) {
    if (state.user) return Promise.resolve('signed-in');
    finish?.(null);
    $('signInCopy').textContent = t('signInCopy', { limit: state.ai?.limit ?? 20 });
    $('useLocal').hidden = !offerLocal;
    $('emailStatus').textContent = '';
    emailForm.hidden = false; codeForm.hidden = true;
    if (!dialog.open) dialog.showModal();
    $('signInEmail').focus();
    return new Promise(resolve => { finish = resolve; });
  }

  // ── Account dialog ───────────────────────────────────────────────────────
  const accountDialog = $('accountDialog');
  function openAccount() {
    if (!state.user) return;
    $('accountEmail').textContent = state.user.email;
    $('accountUsage').textContent = t('accountUsage', { used: state.ai.used ?? 0, limit: state.ai.limit ?? 20 });
    accountDialog.showModal();
  }
  $('signOut').onclick = async () => {
    try { await api('/auth/logout', { method: 'POST' }); } catch (error) { toast(error.message); return; }
    state = { ...state, user: null, ai: { enabled: state.ai.enabled } };
    accountDialog.close();
    emit();
    toast(t('signedOut'));
  };
  $('deleteAccount').onclick = async () => {
    if (!window.confirm(t('deleteConfirm'))) return;
    try { await api('/me', { method: 'DELETE' }); } catch (error) { toast(error.message); return; }
    state = { ...state, user: null, ai: { enabled: state.ai.enabled } };
    accountDialog.close();
    emit();
    toast(t('accountDeleted'));
  };

  return {
    get state() { return state; },
    signIn,
    /** After a generation: the server's count for today. */
    setUsage({ used, limit }) {
      if (Number.isInteger(used) && Number.isInteger(limit)) { state = { ...state, ai: { ...state.ai, used, limit } }; emit(); }
    },
    /** The session ended on the server (401): forget the user. */
    signedOut() { state = { ...state, user: null, ai: { enabled: state.ai.enabled } }; emit(); },
    onChange(listener) { listeners.add(listener); return () => listeners.delete(listener); },
  };
}
