import { t, getLang } from './i18n.js';

export const $ = id => document.getElementById(id);

export function el(tag, options = {}, ...children) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(options)) {
    if (key === 'class') element.className = value;
    else if (value != null) element.setAttribute(key, value);
  }
  element.append(...children);
  return element;
}

export async function api(path, { method = 'GET', data, token, signal } = {}) {
  let response;
  try {
    response = await fetch('/api' + path, {
      method, signal,
      // The server writes its error messages in this language.
      headers: {
        'X-FV-Lang': getLang(),
        ...(data === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
      },
      body: data === undefined ? undefined : JSON.stringify(data),
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error(t('netError'));
  }
  const value = await response.json().catch(() => null);
  if (response.status === 204) return null;
  if (!response.ok || !value) {
    const error = new Error(value?.error || t('serviceError'));
    error.status = response.status;
    error.code = value?.code ?? null;
    error.retryAfter = Number(response.headers.get('Retry-After')) || null;
    throw error;
  }
  return value;
}

export function loadLocal(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}

export function saveLocal(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { return false; }
}

let toastTimer;
/** A short status message; `action` adds one button, e.g. { label: 'Undo', run() {} }. */
export function toast(message, action) {
  const box = $('toast'), text = $('toastText'), button = $('toastAction');
  text.textContent = message;
  button.hidden = !action;
  button.onclick = null;
  if (action) {
    button.textContent = action.label;
    button.onclick = () => { hideToast(); action.run(); };
  }
  box.hidden = false;
  requestAnimationFrame(() => box.classList.add('is-shown'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, action ? 5200 : 3000);
}
function hideToast() {
  const box = $('toast');
  box.classList.remove('is-shown');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.hidden = true; }, 220);
}

export async function copyText(text, fallback) {
  try { await navigator.clipboard.writeText(text); toast(t('copiedToast')); return true; }
  catch {
    if (fallback) { fallback.focus(); fallback.select(); }
    toast(fallback ? t('copyManual') : t('copyFail'));
    return false;
  }
}
