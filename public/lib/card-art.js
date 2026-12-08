// A small live picture for a card: a still frame once the card scrolls into
// view, and the animation while it is hovered or focused (canvas.play/stop).
import { el } from './client.js';
import { createRenderer } from './renderer.js';
import { t } from './i18n.js';
const STILL_TIME = 1.7;
// With reduced motion, cards stay still on hover; the detail view keeps its play button.
export const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
// Card art: a still frame when the card scrolls into view, the animation while hovered or focused.
const inView = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
  for (const entry of entries) if (entry.isIntersecting) { inView.unobserve(entry.target); entry.target.paintStill?.(); }
}, { rootMargin: '200px' }) : null;

export function cardArt(project, name, { width = 180, height = 320, label = false, className = 'work-art' } = {}) {
  const canvas = el('canvas', { class: className, width, height, ...(label ? { role: 'img', 'aria-label': t('artLabel', { name }) } : { 'aria-hidden': 'true' }) });
  const still = { ...project, title: '', showFormula: false, story: false };
  let renderer, frame = null, time = STILL_TIME, last = null;
  const ensure = () => (renderer ??= createRenderer(canvas));
  canvas.paintStill = () => { ensure().draw(still, STILL_TIME); };
  function tick(now) {
    if (last == null || now - last >= 33) {
      const dt = last == null ? 0 : Math.min(.1, (now - last) / 1000);
      time += dt * project.speed; last = now;
      ensure().draw({ ...still, trails: project.trails }, time);
    }
    frame = requestAnimationFrame(tick);
  }
  canvas.play = () => { if (!frame) { last = null; frame = requestAnimationFrame(tick); } };
  canvas.stop = () => { if (frame) { cancelAnimationFrame(frame); frame = null; time = STILL_TIME; canvas.paintStill(); } };
  if (inView) inView.observe(canvas); else canvas.paintStill();
  return canvas;
}

