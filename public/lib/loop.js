// One loop of the video, the same in the live preview and in the export.
// Short-video apps replay a clip as soon as it ends. Over the last CROSSFADE
// seconds the frame blends into the moments just before t = 0, so the last
// frame flows into the first. The opening (grow-in, typing) is part of the
// loop: with it on, the clip fades out to nothing and grows in again.
import { createRenderer } from './renderer.js';

import { TEMPLATE_BY_ID } from './templates.js';

export const CROSSFADE = .8, DIP = .6;
const PREROLL = 8, FRAME = 1 / 60;
const smooth = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);

/**
 * Which moments make up loop time `time`: the main frame and, near the end,
 * the blended start. Simulations (`dip`) fade through black at both ends instead.
 */
export function loopFrame(time, duration, { story = false, dip = false, crossfade = CROSSFADE } = {}) {
  if (story) return { main: time, tail: time - duration, weight: 0, black: 0 };
  if (dip) {
    const edge = Math.min(time, duration - time) / Math.min(DIP, duration / 4);
    return { main: time, tail: time - duration, weight: 0, black: 1 - smooth(edge) };
  }
  const fade = Math.min(crossfade, duration / 4);
  const from = duration - fade;
  const weight = fade > 0 && time > from ? smooth((time - from) / fade) : 0;
  return { main: time, tail: time - duration, weight, black: 0 };
}

export function createLoopRenderer(canvas) {
  const main = createRenderer(canvas);
  let tailCanvas, tail, lastMain, lastTail;
  const ctx = canvas.getContext('2d');

  function tailRenderer() {
    if (!tail) {
      const doc = canvas.ownerDocument;
      tailCanvas = doc?.createElement ? doc.createElement('canvas') : new OffscreenCanvas(canvas.width, canvas.height);
      tailCanvas.width = canvas.width; tailCanvas.height = canvas.height;
      tail = createRenderer(tailCanvas);
    }
    return tail;
  }

  // Trails are frame-to-frame state: after a jump, draw a few frames leading up to `time`.
  function drawAt(renderer, project, time, last, options) {
    const continuous = last !== undefined && time >= last && time - last < .25;
    if (project.trails && !continuous) {
      for (let k = PREROLL; k > 0; k--) renderer.draw(project, (time - k * FRAME) * project.speed, { ...options, elapsed: time - k * FRAME });
    }
    renderer.draw(project, time * project.speed, { ...options, elapsed: time });
    return time;
  }

  /**
   * Draw loop time `time` (seconds, 0 ≤ time < duration).
   * `options` are passed to the renderer: exporting, intro, reveal, highlight.
   */
  function draw(project, time, { duration, ...options } = {}) {
    const frame = loopFrame(time, duration, { story: !!project.story && project.viewMode !== '3d', dip: !!TEMPLATE_BY_ID.get(project.templateId)?.dip });
    const shared = { ...options, loop: { time, duration } };
    lastMain = drawAt(main, project, frame.main, lastMain, shared);
    if (frame.weight > 0) {
      const renderer = tailRenderer();
      lastTail = drawAt(renderer, project, frame.tail, lastTail, { ...shared, loop: { time: frame.tail + duration, duration }, highlight: undefined });
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = frame.weight;
      ctx.drawImage(tailCanvas, 0, 0);
      ctx.restore();
    } else lastTail = undefined;
    if (frame.black > 0) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = frame.black;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
    }
  }

  function reset() { main.reset(); tail?.reset(); lastMain = lastTail = undefined; }
  return { draw, reset };
}
