import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseProgram, createEvaluator, toTeX, programTeX, programText, LIMITS } from '../public/lib/formula-lang.js';
import { layoutTeX, parseTeX } from '../public/lib/mathtext.js';

const kelp = [
  'x = i mod 190', 'y = i/190', 'e = y/7 - 13',
  'k = (5 + a*sin(1.7y - t))*cos(x/29)', 'd = sqrt(k^2 + e^2)',
  'q = 2.6sin(1.3k) + 0.25/k + b*sin(y/27)*k*(6 + 3sin(7e - 2d + 2t))',
  'X = q + 28c*cos(d - t) + 200', 'Y = 640 - q*sin(d - t) - 42d',
];

test('a formula parses into definitions and evaluates like the same JavaScript', () => {
  const program = parseProgram(kelp), count = 600, run = createEvaluator(program, count);
  const p = { a: 2.5, b: 1, c: 1 };
  for (const t of [0, 1.3]) {
    const { X, Y } = run(t, p);
    for (const i of [0, 1, 77, 389, 599]) {
      const x = i % 190, y = i / 190, e = y / 7 - 13;
      const k = (5 + p.a * Math.sin(1.7 * y - t)) * Math.cos(x / 29), d = Math.sqrt(k * k + e * e);
      const q = 2.6 * Math.sin(1.3 * k) + .25 / k + p.b * Math.sin(y / 27) * k * (6 + 3 * Math.sin(7 * e - 2 * d + 2 * t));
      assert.ok(Math.abs(X[i] - (q + 28 * p.c * Math.cos(d - t) + 200)) < 1e-9, 'X at ' + i);
      assert.ok(Math.abs(Y[i] - (640 - q * Math.sin(d - t) - 42 * d)) < 1e-9, 'Y at ' + i);
    }
  }
  // Evaluating again reuses buffers without mixing frames up.
  const first = Array.from(run(0, p).X.slice(0, 5));
  run(2, p);
  assert.deepEqual(Array.from(run(0, p).X.slice(0, 5)), first);
});

test('precedence, implicit products, Greek names and τ follow ordinary maths', () => {
  const value = (line, extra = []) => createEvaluator(parseProgram([...extra, 'X = ' + line, 'Y = 0']), 1)(0, { a: 2, b: 3, c: 4 }).X;
  assert.equal(value('2^3^2'), 512);
  assert.equal(value('-2^2'), -4);
  assert.equal(value('2a + 3b*c'), 40);
  assert.equal(value('7 mod 3 + 1'), 2);
  assert.equal(value('-7 % 3'), 2);
  assert.equal(value('θ*2', ['θ = 1.5']), 3);
  assert.equal(value('theta2 + 1', ['theta2 = 1']), 2);
  assert.ok(Math.abs(value('2π') - 2 * Math.PI) < 1e-12);
  assert.equal(createEvaluator(parseProgram(['X = tau', 'Y = 0']), 1)(4, {}).X, 2 * Math.PI);
  const both = createEvaluator(parseProgram(['k = u', 'X = k', 'Y = k*2']), 4)(0, {});
  assert.ok(both.Y[1] === 2 * both.X[1]);
});

test('anything that is not a numeric formula is refused with a fixable message', () => {
  const cases = [
    [['X = constructor', 'Y = 0'], /unknown name "constructor"/],
    [['X = __proto__', 'Y = 0'], /unexpected character|unknown name/],
    [['X = eval(1)', 'Y = 0'], /unknown function "eval"/],
    [['X = this.x', 'Y = 0'], /unexpected character "\."|unknown name/],
    [['X = sin 2', 'Y = 0'], /needs parentheses/],
    [['X = 1'], /define Y/],
    [['X = k', 'k = 1', 'Y = 0'], /used before it is defined/],
    [['i = 2', 'X = i', 'Y = 0'], /cannot be defined/],
    [['dx = 2', 'X = dx', 'Y = 0'], /cannot be defined/],
    [['X = 1', 'X = 2', 'Y = 0'], /defined twice/],
    [['X = (1 + 2', 'Y = 0'], /missing "\)"/],
    [['X = 2 3', 'Y = 0'], /unexpected "3"/],
    [['X = ' + '('.repeat(30) + '1' + ')'.repeat(30), 'Y = 0'], /nested too deeply/],
    [['X = ' + '1+'.repeat(80) + '1', 'Y = 0'], /1–160 characters/],
    [Array.from({ length: 17 }, (_, k) => 'k' + k + ' = 1'), /at most 16 lines/],
    ['X = 1', /list of lines/],
  ];
  for (const [source, message] of cases) assert.throws(() => parseProgram(source), message, JSON.stringify(source).slice(0, 60));
  assert.equal(LIMITS.maxN, 18000);
});

test('formulas typeset with slider values written in, so a moved slider lights up', () => {
  const ctx = { font: '30px serif', measureText(text) { return { width: String(text).length * .5 * parseFloat(/(\d+(?:\.\d+)?)px/.exec(this.font)[1]) }; } };
  const program = parseProgram(kelp);
  const lines = programTeX(program, { a: 2.5, b: 1, c: 1 });
  assert.ok(lines.length >= 3 && lines.length <= 6, lines.length + ' lines');
  for (const line of lines) {
    assert.ok(layoutTeX(ctx, line, { size: 20 }).w > 0);
    const unknown = JSON.stringify(parseTeX(line)).match(/"unknown":true/g);
    assert.equal(unknown, null, line);
  }
  assert.match(lines.join(' '), /2\.5/);
  assert.notEqual(programTeX(program, { a: 3, b: 1, c: 1 }).join(), lines.join());
  assert.equal(toTeX(parseProgram(['k = 1', 'X = sqrt(k)/2', 'Y = 0']).lines[1].tree), '\\frac{\\sqrt{k}}{2}');
  assert.match(programText(program, { a: 2.5, b: 1, c: 1 })[3], /^k = \(5 \+ 2\.5·sin/);
});
