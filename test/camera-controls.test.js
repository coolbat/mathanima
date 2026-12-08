import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bindCameraControls, manualCamera, orbitCamera, wrapAngle, zoomCamera } from '../public/lib/camera-controls.js';
import { CAMERA_LIMITS, DEFAULT_CAMERA, defaultProject, normalizeProject } from '../public/lib/project.js';
import { AUTO_ROTATE_SPEED, projectSpatialPoint } from '../public/lib/spatial.js';

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-10, `${actual} != ${expected}`);

class Canvas extends EventTarget {
  classes = new Set();
  classList = { add: name => this.classes.add(name), remove: name => this.classes.delete(name) };
  focus() { this.focused = true; }
  setPointerCapture(id) { this.captured = id; }
  getBoundingClientRect() { return { width: 400 }; }
  fire(type, values = {}) {
    const event = Object.assign(new Event(type, { cancelable: true }), values);
    this.dispatchEvent(event);
    return event;
  }
}

function harness(initial = {}) {
  const canvas = new Canvas();
  let project = normalizeProject({ ...defaultProject(), viewMode: '3d', ...initial });
  let time = 0, commits = 0, changes = 0;
  bindCameraControls(canvas, {
    getProject: () => project,
    getTime: () => time,
    onChange: camera => { project = normalizeProject({ ...project, camera, autoRotate: false }); changes++; },
    onCommit: () => commits++,
  });
  return { canvas, setTime: value => { time = value; },
    get project() { return project; }, get commits() { return commits; }, get changes() { return changes; } };
}

const pointer = (pointerId, clientX, clientY, pointerType = 'touch') => ({ pointerId, clientX, clientY, pointerType, button: 0 });

test('orbit angles wrap continuously while pitch and zoom stay within their limits', () => {
  const camera = { yaw: Math.PI - .01, pitch: 0, zoom: 1 };
  const wrapped = orbitCamera(camera, .02, 100);
  close(wrapped.yaw, -Math.PI + .01);
  assert.equal(wrapped.pitch, CAMERA_LIMITS.pitch.max);
  assert.equal(orbitCamera(camera, -200 * Math.PI, -100).pitch, CAMERA_LIMITS.pitch.min);
  close(wrapAngle(200 * Math.PI + .3), .3);
  close(wrapAngle(-200 * Math.PI - .3), -.3);
  assert.equal(zoomCamera(camera, 0).zoom, CAMERA_LIMITS.zoom.min);
  assert.equal(zoomCamera(camera, 100).zoom, CAMERA_LIMITS.zoom.max);
  assert.deepEqual(camera, { yaw: Math.PI - .01, pitch: 0, zoom: 1 }, 'helpers must not mutate a saved camera');
});

test('taking over an automatically rotating scene preserves the rendered view after many turns', () => {
  const h = harness({ autoRotate: true });
  const time = 1234.5;
  h.setTime(time);
  const point = [.45, -.2, .7];
  const before = projectSpatialPoint(point, { ...h.project.camera, yaw: h.project.camera.yaw + time * AUTO_ROTATE_SPEED }, []);
  const down = h.canvas.fire('pointerdown', pointer(1, 100, 100, 'mouse'));
  assert.equal(down.defaultPrevented, true);
  assert.equal(h.project.autoRotate, false);
  assert.equal(h.canvas.focused, true);
  assert.equal(h.canvas.captured, 1);
  const after = projectSpatialPoint(point, h.project.camera, []);
  before.forEach((value, index) => close(after[index], value));
  h.setTime(time + 20);
  assert.deepEqual(manualCamera(h.project, time + 20), h.project.camera);
  h.canvas.fire('pointerup', pointer(1, 100, 100, 'mouse'));
  h.canvas.fire('lostpointercapture', pointer(1, 100, 100, 'mouse'));
  assert.equal(h.commits, 1, 'pointerup and lost capture must not save the same gesture twice');
});

test('dragging, two-finger zoom and cancellation share a stable gesture lifecycle', () => {
  const h = harness();
  h.canvas.fire('pointerdown', pointer(1, 100, 100));
  h.canvas.fire('pointermove', pointer(1, 140, 120));
  close(h.project.camera.yaw, DEFAULT_CAMERA.yaw + Math.PI / 10);
  close(h.project.camera.pitch, DEFAULT_CAMERA.pitch + Math.PI / 20);
  h.canvas.fire('pointerdown', pointer(2, 240, 120));
  const yaw = h.project.camera.yaw;
  h.canvas.fire('pointermove', pointer(2, 290, 120));
  close(h.project.camera.zoom, 1.5);
  close(h.project.camera.yaw, yaw);
  h.canvas.fire('pointercancel', pointer(2, 290, 120));
  assert.equal(h.commits, 0);
  h.canvas.fire('pointermove', pointer(1, 160, 120));
  close(h.project.camera.yaw, yaw + Math.PI / 20);
  h.canvas.fire('pointercancel', pointer(1, 160, 120));
  assert.equal(h.commits, 1);
  assert.equal(h.canvas.classes.has('is-dragging'), false);
  const changes = h.changes;
  h.canvas.fire('pointermove', pointer(1, 200, 120));
  assert.equal(h.changes, changes, 'a released pointer must not change the view');
});

test('2D preview leaves scroll, pointer and keyboard events untouched', () => {
  const h = harness({ viewMode: '2d' });
  for (const [type, values] of [
    ['pointerdown', pointer(1, 100, 100)],
    ['pointermove', pointer(1, 200, 200)],
    ['wheel', { deltaY: 100, deltaMode: 0 }],
    ['keydown', { key: 'ArrowUp' }],
  ]) assert.equal(h.canvas.fire(type, values).defaultPrevented, false);
  assert.equal(h.changes, 0);
  assert.equal(h.commits, 0);
});

test('keyboard and wheel changes are bounded and persist after the interaction settles', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const h = harness();
  assert.equal(h.canvas.fire('keydown', { key: 'ArrowRight', ctrlKey: true }).defaultPrevented, false);
  assert.equal(h.canvas.fire('keydown', { key: 'Tab' }).defaultPrevented, false);
  assert.equal(h.changes, 0);
  assert.equal(h.canvas.fire('keydown', { key: 'ArrowRight', shiftKey: true }).defaultPrevented, true);
  close(h.project.camera.yaw, DEFAULT_CAMERA.yaw + .15);
  h.canvas.fire('wheel', { deltaY: -100, deltaMode: 1 });
  assert.equal(h.project.camera.zoom, CAMERA_LIMITS.zoom.max);
  t.mock.timers.tick(179);
  assert.equal(h.commits, 0);
  h.canvas.fire('wheel', { deltaY: 100, deltaMode: 2 });
  assert.equal(h.project.camera.zoom, CAMERA_LIMITS.zoom.min);
  t.mock.timers.tick(179);
  assert.equal(h.commits, 0);
  t.mock.timers.tick(1);
  assert.equal(h.commits, 1);
  h.canvas.fire('keydown', { key: 'Home' });
  assert.deepEqual(h.project.camera, DEFAULT_CAMERA);
  t.mock.timers.tick(180);
  assert.equal(h.commits, 2);
});
