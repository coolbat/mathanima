import { CAMERA_LIMITS, DEFAULT_CAMERA } from './project.js';
import { AUTO_ROTATE_SPEED } from './spatial.js';

export const wrapAngle = angle => ((angle + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
const limit = (value, range) => Math.min(range.max, Math.max(range.min, value));

export function manualCamera(project, time) {
  return {
    ...project.camera,
    yaw: wrapAngle(project.camera.yaw + (project.autoRotate ? time * AUTO_ROTATE_SPEED : 0)),
  };
}

export function orbitCamera(camera, dx, dy) {
  return { ...camera, yaw: wrapAngle(camera.yaw + dx), pitch: limit(camera.pitch + dy, CAMERA_LIMITS.pitch) };
}

export function zoomCamera(camera, zoom) {
  return { ...camera, zoom: limit(zoom, CAMERA_LIMITS.zoom) };
}

// Keep gestures outside the animation loop. Drafts are persisted once a gesture
// finishes, while every move can redraw the current view, including when paused.
export function bindCameraControls(canvas, { getProject, getTime, onChange, onCommit, getDefault }) {
  const pointers = new Map();
  let distance = 0, wheelTimer;
  const enabled = () => getProject().viewMode === '3d';
  const camera = () => manualCamera(getProject(), getTime());
  const pinchDistance = () => {
    const [a, b] = [...pointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const commitSoon = () => {
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(onCommit, 180);
  };

  canvas.addEventListener('pointerdown', event => {
    if (!enabled() || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.preventDefault();
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    distance = pinchDistance();
    canvas.classList.add('is-dragging');
    onChange(camera());
  });
  canvas.addEventListener('pointermove', event => {
    if (!enabled() || !pointers.has(event.pointerId)) return;
    const previous = pointers.get(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size > 1) {
      const nextDistance = pinchDistance();
      if (distance > 0) onChange(zoomCamera(camera(), camera().zoom * nextDistance / distance));
      distance = nextDistance;
    } else {
      // A full canvas-width drag rotates half a turn, independent of screen size.
      const scale = Math.PI / Math.max(200, canvas.getBoundingClientRect().width);
      onChange(orbitCamera(camera(), (event.clientX - previous.x) * scale, (event.clientY - previous.y) * scale));
    }
  });
  const release = event => {
    if (!pointers.delete(event.pointerId)) return;
    distance = pinchDistance();
    if (!pointers.size) { canvas.classList.remove('is-dragging'); onCommit(); }
  };
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(event, release);
  canvas.addEventListener('wheel', event => {
    if (!enabled()) return;
    event.preventDefault();
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 240 : 1);
    onChange(zoomCamera(camera(), camera().zoom * Math.exp(-delta * .0015)));
    commitSoon();
  }, { passive: false });
  canvas.addEventListener('keydown', event => {
    if (!enabled() || event.ctrlKey || event.metaKey || event.altKey) return;
    const amount = event.shiftKey ? .15 : .05;
    const current = camera();
    let next;
    switch (event.key) {
      case 'ArrowLeft': next = orbitCamera(current, -amount, 0); break;
      case 'ArrowRight': next = orbitCamera(current, amount, 0); break;
      case 'ArrowUp': next = orbitCamera(current, 0, -amount); break;
      case 'ArrowDown': next = orbitCamera(current, 0, amount); break;
      case '+': case '=': next = zoomCamera(current, current.zoom + .05); break;
      case '-': case '_': next = zoomCamera(current, current.zoom - .05); break;
      case 'Home': next = getDefault ? getDefault() : { ...DEFAULT_CAMERA }; break;
      default: return;
    }
    event.preventDefault();
    onChange(next);
    commitSoon();
  });
}
