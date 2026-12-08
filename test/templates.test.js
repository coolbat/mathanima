import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { CATEGORIES, PALETTE_BY_ID, TEMPLATES, defaultParams, samplePoint } from '../public/lib/templates.js';

test('each library entry has unique metadata, a palette, and a thumbnail', async () => {
  const ids = new Set();
  const categories = new Map(CATEGORIES.map(({id}) => [id, 0]));
  for (const template of TEMPLATES) {
    assert.ok(!ids.has(template.id), template.id);
    ids.add(template.id);
    assert.ok(categories.has(template.category), template.category);
    categories.set(template.category, categories.get(template.category) + 1);
    assert.ok(PALETTE_BY_ID.has(template.palette), template.palette);
    // Thumbnails are WebP stills from the neon renderer (scripts/render-thumbs.mjs).
    const thumb = new URL('../public/thumbs/'+template.id+'.webp', import.meta.url);
    await access(thumb);
    const bytes = await readFile(thumb);
    assert.equal(bytes.subarray(0, 4).toString('latin1'), 'RIFF', template.id);
    assert.equal(bytes.subarray(8, 12).toString('latin1'), 'WEBP', template.id);
    assert.ok(bytes.length > 2000 && bytes.length < 60_000, template.id + ' thumbnail size ' + bytes.length);
  }
  assert.ok(TEMPLATES.length >= 24);
  for (const amount of categories.values()) assert.ok(amount >= 6);
});

test('templates have drawable points throughout the slider ranges and react to motion', () => {
  for (const t of TEMPLATES) {
    const defaults = defaultParams(t);
    const point = [0,0,0];
    let moving = 0;
    for (let i=0;i<200;i++) {
      const [x0,y0] = samplePoint(t,i,0,defaults,point);
      const [x1,y1] = samplePoint(t,i,2.7,defaults,point);
      if (Number.isFinite(x0) !== Number.isFinite(x1) || Math.hypot(x0-x1,y0-y1)>.01) moving++;
    }
    assert.ok(moving>3, t.id+' is static');
    const corners = Object.entries(t.params).reduce((sets, [key, spec]) =>
      sets.flatMap(params => ['min', 'max'].map(edge => ({...params, [key]:spec[edge]}))), [{}]);
    for (const params of corners) {
      let drawn=0;
      for (let i=0;i<600;i++) {
        const [x,y,tone]=samplePoint(t,i,3.3,params,point);
        if (Number.isNaN(x) && Number.isNaN(y)) continue; // masked-out regions
        assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(tone), t.id+' has an invalid sample');
        assert.ok(Math.abs(x)<1.8 && Math.abs(y)<1.8, t.id+' exceeds renderer bounds');
        drawn++;
      }
      assert.ok(drawn>=8,t.id+' disappears at an edge of the slider range');
    }
  }
});

test('all slider positions represent valid controls and change the displayed formula', () => {
  for (const t of TEMPLATES) {
    const defaults=defaultParams(t);
    for (const [name,p] of Object.entries(t.params)) {
      for(const x of [p.value,p.max]){
        const steps=(x-p.min)/p.step;
        assert.ok(Math.abs(steps-Math.round(steps))<1e-6,t.id+' '+name+' is off step');
      }
      assert.notDeepEqual(t.formula(defaults),t.formula({...defaults,[name]:p.value===p.min?p.max:p.min}),t.id+' '+name+' is not represented by the formula');
    }
  }
});
