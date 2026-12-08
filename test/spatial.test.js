import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CAMERA_LIMITS, DEFAULT_CAMERA, defaultProject, normalizeProject, validateProject,
} from '../public/lib/project.js';
import { TEMPLATES, defaultParams, samplePoint } from '../public/lib/templates.js';
import { prepareSpatialCamera, projectSpatialPoint, sampleSpatialPoint } from '../public/lib/spatial.js';

const indices = template => Array.from({ length: 509 }, (_, index) =>
  Math.round(index * ((template.n || 18000) - 1) / 508));

function corners(template) {
  return Object.entries(template.params).reduce((sets, [key, spec]) =>
    sets.flatMap(params => [spec.min, spec.max].map(value => ({ ...params, [key]: value }))), [{}]);
}

test('existing v2 projects retain their 2D appearance when spatial settings are absent', () => {
  const current = defaultProject('galaxy');
  const { viewMode, camera, autoRotate, ...legacy } = current;
  assert.equal(legacy.version, 2);
  assert.equal(viewMode, '2d');
  assert.equal(autoRotate, false);
  assert.deepEqual(camera, DEFAULT_CAMERA);
  assert.deepEqual(normalizeProject(legacy), current);
  assert.deepEqual(validateProject(legacy), current);
  camera.yaw = 1;
  assert.equal(defaultProject().camera.yaw, DEFAULT_CAMERA.yaw, 'projects must own their camera state');
});

test('spatial draft normalization preserves precise orbit gestures and repairs unsafe input', () => {
  const camera = { yaw: 0.123456789, pitch: -0.456789123, zoom: 1.13749268 };
  const project = { ...defaultProject('mandala'), viewMode: '3d', camera, autoRotate: true };
  assert.deepEqual(normalizeProject(JSON.parse(JSON.stringify(project))), project);
  assert.deepEqual(validateProject(project), project);
  const clamped = normalizeProject({ ...project, camera: { yaw: 100, pitch: -100, zoom: Infinity } });
  assert.deepEqual(clamped.camera, {
    yaw: CAMERA_LIMITS.yaw.max, pitch: CAMERA_LIMITS.pitch.min, zoom: DEFAULT_CAMERA.zoom,
  });
  const repaired = normalizeProject({ ...project, viewMode: '4d', camera: null, autoRotate: 'true' });
  assert.equal(repaired.viewMode, '2d');
  assert.equal(repaired.autoRotate, false);
  assert.deepEqual(repaired.camera, DEFAULT_CAMERA);
});

test('public project validation rejects explicit invalid spatial settings', () => {
  const project = { ...defaultProject(), viewMode: '3d', autoRotate: true };
  for (const mode of ['3D', '', null, undefined, 3]) {
    assert.equal(validateProject({ ...project, viewMode: mode }), null);
  }
  for (const value of [1, 'true', null, undefined]) {
    assert.equal(validateProject({ ...project, autoRotate: value }), null);
  }
  for (const camera of [null, undefined, [], {}, { ...DEFAULT_CAMERA, extra: 1 }]) {
    assert.equal(validateProject({ ...project, camera }), null);
  }
  for (const [key, { min, max }] of Object.entries(CAMERA_LIMITS)) {
    for (const value of [NaN, Infinity, -Infinity, '1', min - .001, max + .001]) {
      assert.equal(validateProject({ ...project, camera: { ...DEFAULT_CAMERA, [key]: value } }), null,
        `${key}=${value} must be rejected`);
    }
    for (const value of [min, max]) {
      assert.ok(validateProject({ ...project, camera: { ...DEFAULT_CAMERA, [key]: value } }));
    }
  }
});

test('every template has spatial depth and responds to a change in viewing angle', () => {
  for (const template of TEMPLATES) {
    const params = defaultParams(template);
    let minDepth = Infinity, maxDepth = -Infinity, visible = 0, moved = 0;
    for (const i of indices(template)) {
      const point = sampleSpatialPoint(template, i, 2.7, params, []);
      if (!point.every(Number.isFinite)) continue;
      minDepth = Math.min(minDepth, point[2]);
      maxDepth = Math.max(maxDepth, point[2]);
      const front = projectSpatialPoint(point, { yaw: 0, pitch: 0, zoom: 1 }, []);
      const turned = projectSpatialPoint(point, { yaw: .7, pitch: -.25, zoom: 1 }, []);
      if (!front.every(Number.isFinite) || !turned.every(Number.isFinite)) continue;
      visible++;
      if (Math.hypot(front[0] - turned[0], front[1] - turned[1]) > 1) moved++;
    }
    assert.ok(maxDepth - minDepth > 20, template.id + ' has collapsed to a flat plane');
    assert.ok(visible > 8, template.id + ' has no visible spatial geometry');
    assert.ok(moved / visible > .5, template.id + ' does not respond to the camera');
  }
});

test('spatial parameter corners retain drawable geometry throughout animation', () => {
  for (const template of TEMPLATES) {
    for (const params of [defaultParams(template), ...corners(template)]) {
      for (const time of [0, 2.7, 6.2]) {
        let visible = 0;
        for (const i of indices(template)) {
          const point = sampleSpatialPoint(template, i, time, params, []);
          if (!point.every(Number.isFinite)) {
            // Crescent/interference deliberately mask points in their source
            // formulas. Spatial sampling must not invent additional holes.
            const source = samplePoint(template, i, time, params, []);
            assert.ok(!Number.isFinite(source[0]) && !Number.isFinite(source[1]),
              `${template.id}: unexpected invalid spatial sample at ${i}, t=${time}`);
            continue;
          }
          const screen = projectSpatialPoint(point, DEFAULT_CAMERA, []);
          if (!Number.isFinite(screen[0])) continue; // singular samples are clipped before drawing
          assert.ok(screen.every(Number.isFinite), template.id + ' has an invalid perspective');
          assert.ok(Math.abs(screen[0]) < 1000 && Math.abs(screen[1]) < 1000,
            template.id + ' produces an unbounded projected particle');
          visible++;
        }
        assert.ok(visible >= 8,
          `${template.id}: disappears at t=${time}, params=${JSON.stringify(params)}`);
      }
    }
  }
});

test('perspective gives near particles size and parallax while safely clipping invalid geometry', () => {
  const camera = { yaw: 0, pitch: 0, zoom: 1 };
  const near = projectSpatialPoint([80, 30, 120], camera, []);
  const far = projectSpatialPoint([80, 30, -120], camera, []);
  assert.ok(near[0] > far[0] && near[1] > far[1] && near[3] > far[3],
    'equal-size geometry must appear larger nearer the camera');
  const right = projectSpatialPoint([0, 0, 120], { ...camera, yaw: Math.PI / 2 }, []);
  const left = projectSpatialPoint([0, 0, -120], { ...camera, yaw: Math.PI / 2 }, []);
  assert.ok(right[0] > 100 && left[0] < -100,
    'points sharing frontal coordinates must separate when viewed from the side');
  const zoomed = projectSpatialPoint([80, 30, 120], { ...camera, zoom: 1.5 }, []);
  assert.equal(zoomed[0], near[0] * 1.5);
  assert.equal(zoomed[1], near[1] * 1.5);
  assert.equal(zoomed[2], near[2], 'zoom must not alter geometry depth');

  for (const yaw of [CAMERA_LIMITS.yaw.min, CAMERA_LIMITS.yaw.max]) {
    for (const pitch of [CAMERA_LIMITS.pitch.min, CAMERA_LIMITS.pitch.max]) {
      for (const zoom of [CAMERA_LIMITS.zoom.min, CAMERA_LIMITS.zoom.max]) {
        const extreme = { yaw, pitch, zoom };
        const direct = projectSpatialPoint([100, 80, 90], extreme, []);
        const prepared = projectSpatialPoint([100, 80, 90], prepareSpatialCamera(extreme), []);
        assert.ok(direct.every(Number.isFinite));
        assert.deepEqual(prepared, direct, 'preview/export camera preparation must preserve perspective');
      }
    }
  }
  for (const point of [[NaN, 0, 0], [Infinity, 0, 0], [10000, 0, 0], [0, 0, 600]]) {
    const clipped = projectSpatialPoint(point, camera, []);
    assert.ok(Number.isNaN(clipped[0]) && Number.isNaN(clipped[1]));
    assert.equal(clipped[3], 0, 'clipped particles must not enter canvas paths');
  }
});

