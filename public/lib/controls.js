// Accessible single-select controls with one Tab stop each.
import { el } from './client.js';

const NEXT = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/**
 * Radio group of buttons (segmented controls, chips, swatches). Arrow keys
 * move the selection, Home/End jump to the ends; disabled items are skipped.
 * items: [{ value, label, content?, disabled?, title?, className? }]
 */
export function radioGroup(container, { items, value, onChange, label }) {
  container.setAttribute('role', 'radiogroup');
  if (label) container.setAttribute('aria-label', label);
  const segmented = container.classList.contains('seg');
  let current = value, buttons = [], signature = '';
  const sign = list => JSON.stringify(list.map(item => [item.value, item.label, !!item.disabled, item.title ?? '', item.ariaLabel ?? '', item.className ?? '']));
  let thumb = segmented ? container.querySelector('.seg-thumb') : null;
  if (segmented && !thumb) thumb = el('span', { class: 'seg-thumb', 'aria-hidden': 'true' });

  function render(nextItems = items) {
    items = nextItems;
    signature = sign(items);
    buttons = items.map(item => {
      const button = el('button', {
        type: 'button', role: 'radio', class: item.className ?? '', 'data-value': String(item.value),
        title: item.title ?? null, 'aria-label': item.ariaLabel ?? null,
      }, ...(item.content ? [item.content] : [item.label]));
      button.disabled = !!item.disabled;
      button.onclick = () => choose(item.value, true);
      return button;
    });
    container.replaceChildren(...(thumb ? [thumb] : []), ...buttons);
    sync();
  }
  function choose(next, emit) {
    const item = items.find(entry => entry.value === next);
    if (!item || item.disabled) return;
    const changed = next !== current;
    current = next;
    sync();
    if (emit && changed) onChange?.(next);
  }
  function sync() {
    let focusable = buttons.find((button, k) => items[k].value === current && !items[k].disabled)
      ?? buttons.find((button, k) => !items[k].disabled);
    buttons.forEach((button, k) => {
      const checked = items[k].value === current;
      button.setAttribute('aria-checked', String(checked));
      button.tabIndex = button === focusable ? 0 : -1;
    });
    placeThumb();
  }
  function placeThumb() {
    if (!thumb) return;
    const active = buttons.find((button, k) => items[k].value === current);
    if (!active || !active.offsetWidth) { thumb.style.opacity = active ? '' : '0'; return; }
    thumb.style.opacity = '1';
    thumb.style.width = active.offsetWidth + 'px';
    thumb.style.transform = 'translateX(' + active.offsetLeft + 'px)';
  }
  container.addEventListener('keydown', event => {
    const step = NEXT[event.key], enabled = buttons.filter((button, k) => !items[k].disabled);
    if (!enabled.length) return;
    let index = enabled.indexOf(document.activeElement);
    if (step) index = (index + step + enabled.length) % enabled.length;
    else if (event.key === 'Home') index = 0;
    else if (event.key === 'End') index = enabled.length - 1;
    else return;
    event.preventDefault();
    const button = enabled[index];
    button.focus();
    choose(items[buttons.indexOf(button)].value, true);
  });
  if (segmented && typeof ResizeObserver === 'function') new ResizeObserver(placeThumb).observe(container);
  render(items);
  return {
    set(next) { choose(next, false); },
    // Re-render only when the items differ, so focus survives ordinary syncs.
    update(nextItems, next = current) {
      current = next;
      if (sign(nextItems) === signature) { items = nextItems; sync(); return; }
      const hadFocus = container.contains(document.activeElement);
      render(nextItems);
      if (hadFocus) buttons.find(button => button.tabIndex === 0)?.focus();
    },
    get value() { return current; },
    refresh: placeThumb,
  };
}

/**
 * Listbox of option elements laid out in a grid: arrow keys move focus by
 * row and column, Enter or Space (or a click) selects. One Tab stop.
 */
export function listbox(container, { onSelect, label }) {
  container.setAttribute('role', 'listbox');
  if (label) container.setAttribute('aria-label', label);
  const options = () => [...container.querySelectorAll('[role="option"]')];
  const columns = list => {
    if (list.length < 2) return 1;
    const top = list[0].offsetTop;
    const count = list.findIndex(option => option.offsetTop !== top);
    return count < 0 ? list.length : count;
  };
  function focusOption(option) {
    for (const other of options()) other.tabIndex = other === option ? 0 : -1;
    option.focus();
    option.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  container.addEventListener('keydown', event => {
    const list = options(), index = list.indexOf(document.activeElement);
    if (index < 0) return;
    const cols = columns(list);
    let next = index;
    if (event.key === 'ArrowRight') next = index + 1;
    else if (event.key === 'ArrowLeft') next = index - 1;
    else if (event.key === 'ArrowDown') next = index + cols;
    else if (event.key === 'ArrowUp') next = index - cols;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = list.length - 1;
    else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(list[index].dataset.value); return; }
    else return;
    event.preventDefault();
    focusOption(list[Math.max(0, Math.min(list.length - 1, next))]);
  });
  container.addEventListener('click', event => {
    const option = event.target.closest('[role="option"]');
    if (option && container.contains(option)) { focusOption(option); onSelect(option.dataset.value); }
  });
  return {
    /** Mark the selected option and make it (or the first option) the Tab stop. */
    select(value) {
      const list = options();
      let selected = null;
      for (const option of list) {
        const on = option.dataset.value === value;
        option.setAttribute('aria-selected', String(on));
        if (on) selected = option;
      }
      const stop = selected ?? list[0];
      for (const option of list) option.tabIndex = option === stop ? 0 : -1;
    },
    reveal(value) {
      const option = options().find(item => item.dataset.value === value);
      option?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    },
  };
}

/** Paint a range input's filled part; CSS reads --fill. */
export function setRangeFill(input) {
  const min = Number(input.min || 0), max = Number(input.max || 100), value = Number(input.value);
  input.style.setProperty('--fill', (max > min ? (value - min) / (max - min) * 100 : 0).toFixed(2) + '%');
}
