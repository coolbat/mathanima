import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { PALETTES, TEMPLATE_BY_ID } from '../public/lib/templates.js';
import { defaultProject, normalizeProject, validateProject, SPEED } from '../public/lib/project.js';

// Load only this project's supplied, local formula declarations. No DOM, page
// handlers, network resources or user formulas are executed by this fixture.
const html = readFileSync(new URL('../公式生命-原型.html', import.meta.url), 'utf8');
const source = html.slice(html.indexOf('const THEMES='), html.indexOf('let st='));
const fixture = runInNewContext(
  "const {sin,cos,sqrt,PI,abs,atan2}=Math; const f=(v,n=1)=>(+v).toFixed(n).replace(/\\.0+$/,'');\n"
  + source + '\n({themes:THEMES,templates:TPLS})', {}, {timeout:1000});
const ids = ['dragon','jellyfish','galaxy','heartflower'];
const palettes = ['spectrum','aurora','ember','lunar','jade'];

test('the supplied HTML palettes and slider settings are preserved exactly', () => {
  fixture.themes.forEach((reference, i) => {
    const actual = PALETTES.find(p => p.id === palettes[i]);
    assert.equal(actual.name, reference.name);
    assert.deepEqual(actual.colors, Array.from(reference.c));
    assert.equal(actual.background, '#000000');
  });
  fixture.templates.forEach((reference, i) => {
    const actual = TEMPLATE_BY_ID.get(ids[i]);
    assert.ok(actual.reference);
    assert.equal(actual.n, reference.n);
    assert.equal(Boolean(actual.band), Boolean(reference.band));
    assert.deepEqual(Object.keys(actual.params), ['a','b']);
    for (const key of ['a','b']) {
      const expected = reference.params[key];
      assert.deepEqual(actual.params[key], {label:expected.l,min:expected.min,max:expected.max,step:expected.step,value:expected.v});
    }
    assert.deepEqual(SPEED, {min:reference.params.s.min,max:reference.params.s.max,step:reference.params.s.step});
    assert.equal(defaultProject(actual.id).speed, reference.params.s.v);
  });
});

test('every default particle and parameter-edge sample matches the supplied equations', () => {
  fixture.templates.forEach((reference, index) => {
    const actual = TEMPLATE_BY_ID.get(ids[index]);
    const defaults = {a:reference.params.a.v,b:reference.params.b.v};
    const corners = ['min','max'].flatMap(a => ['min','max'].map(b => ({a:reference.params.a[a],b:reference.params.b[b]})));
    for (const [setting, params] of [defaults, ...corners].entries()) {
      const stride = setting === 0 ? 1 : 113;
      for (const time of [0, 2.7]) {
        for (let i=0;i<reference.n;i+=stride) {
          const expected = reference.fn(i,time,params);
          const value = actual.indexedPoint(i,time,params);
          assert.equal(value[0], expected[0], actual.id+' X at '+i);
          assert.equal(value[1], expected[1], actual.id+' Y at '+i);
        }
      }
      assert.deepEqual(actual.formula(params), Array.from(reference.lines(params)));
    }
  });
});

test('old reference drafts regain correct geometry without losing captions or audio settings', () => {
  for (const templateId of ids) {
    const old = {version:1,templateId,params:{a:0.9,b:4,c:0.7},title:'保留我的标题',musicId:'still',volume:23,speed:1.4,paletteId:'jade'};
    const original = structuredClone(old);
    const migrated = normalizeProject(old);
    assert.deepEqual(old, original);
    assert.equal(migrated.version,2);
    assert.deepEqual(migrated.params, defaultProject(templateId).params);
    for (const key of ['title','musicId','volume','speed','paletteId']) assert.equal(migrated[key],old[key]);
    assert.ok(validateProject(migrated));
    assert.equal(validateProject(old),null);
    assert.equal(validateProject({...migrated,params:{...migrated.params,c:0.5}}),null);
  }
  const oldOther = {...defaultProject('manta'),version:1,params:{a:.8,b:.6,c:.75}};
  assert.deepEqual(normalizeProject(oldOther).params,oldOther.params);
});
