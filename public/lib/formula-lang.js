// A small formula language for new pictures, written by people or by the AI.
//
//   k = (5 + a*sin(1.7*y - t)) * cos(x/29)
//
// One definition per line. Every line is computed for each particle; the last
// lines define its screen position X, Y (Y grows downward), and optionally a
// depth Z for 3D and a color position C between 0 and 1. Inputs:
//   i  particle number 0 … n−1        n  number of particles
//   s  (i + 0.5) / n, ordered 0 … 1    u, v, w  scattered 0 … 1 (low-discrepancy)
//   t  seconds                          τ (tau)  2πt/4: whole multiples of τ loop seamlessly
//   a, b, c  the sliders
// Operators + − * / ^ mod, parentheses, a number right before a name or "(" (2x, 3(…)).
// Functions: sin cos tan abs sqrt exp log floor fract min max atan2 hypot. Constant: π (pi).
//
// Formulas are parsed into a syntax tree and evaluated by this interpreter;
// nothing is ever turned into JavaScript, so a formula can only compute numbers.

export const LIMITS = Object.freeze({ lines: 16, lineLength: 160, depth: 24, nodes: 600, minN: 1000, maxN: 18000, labelLength: 12 });
export const TAU_PERIOD = 4;

// Lookup tables have no prototype, so names like "constructor" are simply unknown.
const table = entries => Object.assign(Object.create(null), entries);
const GREEK = table({ α: 'alpha', β: 'beta', γ: 'gamma', δ: 'delta', ε: 'epsilon', ζ: 'zeta', η: 'eta', θ: 'theta', κ: 'kappa', λ: 'lambda',
  μ: 'mu', ν: 'nu', ξ: 'xi', ρ: 'rho', σ: 'sigma', φ: 'phi', χ: 'chi', ψ: 'psi', ω: 'omega', π: 'pi', τ: 'tau' });
const GREEK_LETTER = table(Object.fromEntries(Object.entries(GREEK).map(([letter, name]) => [name, letter])));
const fract = x => x - Math.floor(x);
const FUNCTIONS = table({
  sin: [1, Math.sin], cos: [1, Math.cos], tan: [1, Math.tan], abs: [1, Math.abs], sqrt: [1, Math.sqrt], exp: [1, Math.exp],
  log: [1, Math.log], floor: [1, Math.floor], fract: [1, fract], min: [2, Math.min], max: [2, Math.max], atan2: [2, Math.atan2],
  hypot: [2, Math.hypot],
});
export const FUNCTION_NAMES = Object.freeze(Object.keys(FUNCTIONS));
const INPUTS = new Set(['i', 'n', 's', 'u', 'v', 'w', 't', 'tau', 'a', 'b', 'c', 'pi']);
const PER_PARTICLE = new Set(['i', 's', 'u', 'v', 'w']);
const OUTPUTS = new Set(['X', 'Y', 'Z', 'C']);
// A name is a letter or a Greek letter's name, with an optional short subscript: k, x1, r_0, theta, φ2.
const NAME = new RegExp('^(?:[A-Za-z]|' + Object.values(GREEK).join('|') + ')(?:[0-9]{1,2}|_[A-Za-z0-9]{1,3})?$');

class FormulaError extends Error {
  constructor(message, line) { super(line === undefined ? message : 'line ' + (line + 1) + ': ' + message); this.line = line; }
}

function tokenize(text, line) {
  const tokens = [];
  for (let k = 0; k < text.length;) {
    const ch = text[k], rest = text.slice(k);
    if (ch === ' ' || ch === '\t') { k++; continue; }
    const number = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(rest);
    if (number) { tokens.push({ type: 'num', value: Number(number[0]) }); k += number[0].length; continue; }
    const word = /^[A-Za-z_][A-Za-z0-9_]*/.exec(rest);
    if (word) { tokens.push(word[0] === 'mod' ? { type: 'op', value: 'mod' } : { type: 'name', value: word[0] }); k += word[0].length; continue; }
    if (GREEK[ch]) {
      const tail = /^[0-9_A-Za-z]*/.exec(text.slice(k + 1))[0];
      tokens.push({ type: 'name', value: GREEK[ch] + tail }); k += 1 + tail.length; continue;
    }
    const op = { '+': '+', '-': '-', '−': '-', '*': '*', '·': '*', '×': '*', '/': '/', '÷': '/', '^': '^', '%': 'mod',
      '(': '(', ')': ')', ',': ',', '=': '=' }[ch];
    if (!op) throw new FormulaError('unexpected character "' + ch + '"', line);
    tokens.push({ type: 'op', value: op }); k++;
  }
  return tokens;
}

/** Parse one expression; the tree is plain objects: num, name, neg, bin, call. */
function parseExpression(tokens, line) {
  let at = 0, nodes = 0;
  const peek = () => tokens[at], isOp = value => tokens[at]?.type === 'op' && tokens[at].value === value;
  const node = (value, depth) => {
    if (++nodes > LIMITS.nodes) throw new FormulaError('the formula is too long', line);
    if (depth > LIMITS.depth) throw new FormulaError('the formula is nested too deeply', line);
    return value;
  };
  function sum(depth) {
    let left = product(depth + 1);
    while (isOp('+') || isOp('-')) { const op = tokens[at++].value; left = node({ type: 'bin', op, left, right: product(depth + 1) }, depth); }
    return left;
  }
  function product(depth) {
    let left = unary(depth + 1);
    while (isOp('*') || isOp('/') || isOp('mod')) { const op = tokens[at++].value; left = node({ type: 'bin', op, left, right: unary(depth + 1) }, depth); }
    return left;
  }
  function unary(depth) {
    if (isOp('-')) { at++; return node({ type: 'neg', arg: unary(depth + 1) }, depth); }
    if (isOp('+')) { at++; return unary(depth + 1); }
    return power(depth);
  }
  function power(depth) {
    const base = primary(depth + 1);
    if (isOp('^')) { at++; return node({ type: 'bin', op: '^', left: base, right: unary(depth + 1) }, depth); }
    return base;
  }
  function primary(depth) {
    const token = peek();
    if (!token) throw new FormulaError('the formula ends too early', line);
    if (token.type === 'num') {
      at++;
      const number = node({ type: 'num', value: token.value }, depth);
      // "2x", "3(x + 1)", "0.5sin(t)": a number right before a name or "(" multiplies it.
      if (peek()?.type === 'name' || isOp('(')) return node({ type: 'bin', op: '*', left: number, right: power(depth + 1) }, depth);
      return number;
    }
    if (token.type === 'name') {
      at++;
      if (isOp('(')) {
        const spec = FUNCTIONS[token.value];
        if (!spec) throw new FormulaError('unknown function "' + token.value + '"; use ' + FUNCTION_NAMES.join(', '), line);
        at++;
        const args = [sum(depth + 1)];
        while (isOp(',')) { at++; args.push(sum(depth + 1)); }
        if (!isOp(')')) throw new FormulaError('missing ")" after ' + token.value + '(…', line);
        at++;
        if (args.length !== spec[0]) throw new FormulaError(token.value + ' takes ' + spec[0] + ' argument' + (spec[0] > 1 ? 's' : ''), line);
        return node({ type: 'call', fn: token.value, args }, depth);
      }
      if (FUNCTIONS[token.value]) throw new FormulaError(token.value + ' needs parentheses: ' + token.value + '(…)', line);
      return node({ type: 'name', name: token.value }, depth);
    }
    if (isOp('(')) {
      at++;
      const inner = sum(depth + 1);
      if (!isOp(')')) throw new FormulaError('missing ")"', line);
      at++;
      return inner;
    }
    throw new FormulaError('unexpected "' + token.value + '"', line);
  }
  const tree = sum(0);
  if (at < tokens.length) throw new FormulaError('unexpected "' + tokens[at].value + '" (use * between factors)', line);
  return tree;
}

function namesIn(tree, out = new Set()) {
  if (tree.type === 'name') out.add(tree.name);
  else if (tree.type === 'neg') namesIn(tree.arg, out);
  else if (tree.type === 'bin') { namesIn(tree.left, out); namesIn(tree.right, out); }
  else if (tree.type === 'call') for (const arg of tree.args) namesIn(arg, out);
  return out;
}

/**
 * Check and parse a list of definitions. Returns { lines: [{ name, tree, text }], varying }
 * or throws a FormulaError whose message says what to fix.
 */
export function parseProgram(source) {
  if (!Array.isArray(source) || source.length === 0) throw new FormulaError('give the formula as a list of lines');
  if (source.length > LIMITS.lines) throw new FormulaError('use at most ' + LIMITS.lines + ' lines');
  const defined = new Set(), lines = [], varying = new Set();
  source.forEach((raw, index) => {
    if (typeof raw !== 'string') throw new FormulaError('each line must be text', index);
    const text = raw.trim();
    if (text.length === 0 || text.length > LIMITS.lineLength) throw new FormulaError('a line must have 1–' + LIMITS.lineLength + ' characters', index);
    const tokens = tokenize(text, index);
    if (tokens[0]?.type !== 'name' || tokens[1]?.type !== 'op' || tokens[1].value !== '=') {
      throw new FormulaError('each line must look like "name = expression"', index);
    }
    const name = tokens[0].value;
    if (!OUTPUTS.has(name) && (!NAME.test(name) || INPUTS.has(name) || FUNCTIONS[name])) {
      throw new FormulaError('"' + name + '" cannot be defined; use a letter like k or q, optionally with a subscript (r_0)', index);
    }
    if (defined.has(name)) throw new FormulaError('"' + name + '" is defined twice', index);
    const tree = parseExpression(tokens.slice(2), index);
    for (const used of namesIn(tree)) {
      if (!INPUTS.has(used) && !defined.has(used)) {
        throw new FormulaError(OUTPUTS.has(used) || NAME.test(used) ? '"' + used + '" is used before it is defined' : 'unknown name "' + used + '"', index);
      }
      if (PER_PARTICLE.has(used) || varying.has(used)) varying.add(name);
    }
    defined.add(name);
    lines.push({ name, tree, text });
  });
  for (const required of ['X', 'Y']) if (!defined.has(required)) throw new FormulaError('define ' + required + ', the particle’s screen position');
  return { lines, varying };
}

// ── Evaluation ─────────────────────────────────────────────────────────────
const G1 = .61803398875, G2 = .41421356237, G3 = .75487766625;
const mod = (x, m) => x - m * Math.floor(x / m);
const SCALAR_OP = {
  '+': (x, y) => x + y, '-': (x, y) => x - y, '*': (x, y) => x * y, '/': (x, y) => x / y, '^': Math.pow, mod,
};

/**
 * An evaluator for `count` particles: evaluate(t, params) fills X, Y (and Z, C when defined).
 * `sample` evaluates only some particles of a larger picture: { n, indices } (trial runs).
 */
export function createEvaluator(program, count, sample) {
  const pool = [], take = () => pool.pop() ?? new Float64Array(count), give = buffer => { if (buffer instanceof Float64Array) pool.push(buffer); };
  const I = new Float64Array(count), S = new Float64Array(count), U = new Float64Array(count), V = new Float64Array(count), W = new Float64Array(count);
  const total = sample?.n ?? count;
  for (let k = 0; k < count; k++) {
    const i = sample ? sample.indices[k] : k;
    I[k] = i; S[k] = (i + .5) / total; U[k] = fract((i + .5) * G1); V[k] = fract((i + .5) * G2); W[k] = fract((i + .5) * G3);
  }
  const fixed = { i: I, s: S, u: U, v: V, w: W };
  function binary(op, x, y) {
    const xs = typeof x === 'number', ys = typeof y === 'number';
    if (xs && ys) return SCALAR_OP[op](x, y);
    const out = take(), N = count;
    if (op === '+') { if (xs) for (let k = 0; k < N; k++) out[k] = x + y[k]; else if (ys) for (let k = 0; k < N; k++) out[k] = x[k] + y; else for (let k = 0; k < N; k++) out[k] = x[k] + y[k]; }
    else if (op === '-') { if (xs) for (let k = 0; k < N; k++) out[k] = x - y[k]; else if (ys) for (let k = 0; k < N; k++) out[k] = x[k] - y; else for (let k = 0; k < N; k++) out[k] = x[k] - y[k]; }
    else if (op === '*') { if (xs) for (let k = 0; k < N; k++) out[k] = x * y[k]; else if (ys) for (let k = 0; k < N; k++) out[k] = x[k] * y; else for (let k = 0; k < N; k++) out[k] = x[k] * y[k]; }
    else if (op === '/') { if (xs) for (let k = 0; k < N; k++) out[k] = x / y[k]; else if (ys) for (let k = 0; k < N; k++) out[k] = x[k] / y; else for (let k = 0; k < N; k++) out[k] = x[k] / y[k]; }
    else if (op === '^') {
      if (ys && y === 2) for (let k = 0; k < N; k++) out[k] = x[k] * x[k];
      else if (xs) for (let k = 0; k < N; k++) out[k] = Math.pow(x, y[k]);
      else if (ys) for (let k = 0; k < N; k++) out[k] = Math.pow(x[k], y);
      else for (let k = 0; k < N; k++) out[k] = Math.pow(x[k], y[k]);
    } else {
      if (xs) for (let k = 0; k < N; k++) out[k] = mod(x, y[k]); else if (ys) for (let k = 0; k < N; k++) out[k] = mod(x[k], y); else for (let k = 0; k < N; k++) out[k] = mod(x[k], y[k]);
    }
    if (!xs && !owned.has(x)) give(x);
    if (!ys && !owned.has(y)) give(y);
    return out;
  }
  let env, owned;
  function evaluate(tree) {
    switch (tree.type) {
      case 'num': return tree.value;
      case 'name': return env[tree.name];
      case 'neg': {
        const x = evaluate(tree.arg);
        if (typeof x === 'number') return -x;
        const out = owned.has(x) ? take() : x;
        for (let k = 0; k < count; k++) out[k] = -x[k];
        return out;
      }
      case 'bin': return binary(tree.op, evaluate(tree.left), evaluate(tree.right));
      default: {
        const fn = FUNCTIONS[tree.fn][1], args = tree.args.map(evaluate);
        if (args.every(arg => typeof arg === 'number')) return fn(...args);
        if (args.length === 1) {
          const x = args[0], out = owned.has(x) ? take() : x;
          for (let k = 0; k < count; k++) out[k] = fn(x[k]);
          return out;
        }
        const [x, y] = args, out = take();
        for (let k = 0; k < count; k++) out[k] = fn(typeof x === 'number' ? x : x[k], typeof y === 'number' ? y : y[k]);
        for (const arg of args) if (typeof arg !== 'number' && !owned.has(arg)) give(arg);
        return out;
      }
    }
  }
  let results = [];
  return function run(t, params) {
    for (const buffer of results) give(buffer);
    results = [];
    env = Object.assign(Object.create(null), fixed, { n: total, t, tau: 2 * Math.PI * t / TAU_PERIOD, pi: Math.PI,
      a: params.a ?? 0, b: params.b ?? 0, c: params.c ?? 0 });
    owned = new Set(Object.values(fixed));
    for (const { name, tree } of program.lines) {
      const value = evaluate(tree);
      env[name] = value;
      // "X = k" or "X = u" reuses a buffer that is already kept: keep it once.
      if (typeof value !== 'number' && !owned.has(value)) { owned.add(value); results.push(value); }
    }
    return { X: env.X, Y: env.Y, Z: env.Z, C: env.C };
  };
}

// ── Typesetting ────────────────────────────────────────────────────────────
const PRECEDENCE = { '+': 1, '-': 1, '*': 2, '/': 2, mod: 2, '^': 4 };
const formatNumber = x => {
  const rounded = Math.round(x * 1000) / 1000;
  return Object.is(rounded, -0) ? '0' : String(rounded);
};
const texName = name => {
  const [, base, sub] = /^([A-Za-z]+?)(?:_?([0-9]+|(?<=_)[A-Za-z0-9]+))?$/.exec(name) ?? [, name];
  const letter = GREEK_LETTER[base] ?? base;
  return sub ? letter + '_{' + sub + '}' : letter;
};
const TEX_FUNCTION = table({ sin: '\\sin', cos: '\\cos', tan: '\\tan', exp: '\\exp', log: '\\ln', min: '\\min', max: '\\max' });

/** TeX for one expression, with slider values written in so moving a slider changes the numbers. */
export function toTeX(tree, params = {}) {
  const wrap = (child, inner) => (precedenceOf(child) < inner ? '\\left(' + toTeX(child, params) + '\\right)' : toTeX(child, params));
  switch (tree.type) {
    case 'num': return formatNumber(tree.value);
    case 'name':
      if (tree.name in params && ['a', 'b', 'c'].includes(tree.name)) return formatNumber(params[tree.name]);
      if (tree.name === 'tau') return 'τ';
      return texName(tree.name);
    case 'neg': return '-' + wrap(tree.arg, 3);
    case 'call': {
      const args = tree.args.map(arg => toTeX(arg, params));
      if (tree.fn === 'sqrt') return '\\sqrt{' + args[0] + '}';
      if (tree.fn === 'abs') return '\\left|' + args[0] + '\\right|';
      if (tree.fn === 'floor') return '\\lfloor ' + args[0] + ' \\rfloor';
      if (tree.fn === 'fract') return '\\{' + args[0] + '\\}';
      if (TEX_FUNCTION[tree.fn]) return TEX_FUNCTION[tree.fn] + '(' + args.join(', ') + ')';
      return '\\text{' + tree.fn + '}(' + args.join(', ') + ')';
    }
    default: {
      const { op, left, right } = tree, p = PRECEDENCE[op];
      if (op === '/') return '\\frac{' + toTeX(left, params) + '}{' + toTeX(right, params) + '}';
      if (op === '^') {
        if (left.type === 'call' && ['sin', 'cos', 'tan'].includes(left.fn) && right.type === 'num') {
          return TEX_FUNCTION[left.fn] + '^{' + formatNumber(right.value) + '}(' + toTeX(left.args[0], params) + ')';
        }
        return wrap(left, 5) + '^{' + toTeX(right, params) + '}';
      }
      if (op === 'mod') return wrap(left, p) + ' \\bmod ' + wrap(right, p + 1);
      if (op === '*') {
        const l = wrap(left, p), r = wrap(right, p + 1);
        const rightIsNumber = right.type === 'num' || (right.type === 'name' && ['a', 'b', 'c'].includes(right.name) && right.name in params);
        // 3k, 2\sin(t), k\,(…): juxtapose unless two numbers would run together.
        return l + (rightIsNumber ? '\\cdot ' : /^[\d.]/.test(r) || /[\d.]$/.test(l) && /^[\d.]/.test(r) ? '\\cdot ' : '\\,') + r;
      }
      const r = op === '-' ? wrap(right, p + 1) : wrap(right, p);
      return wrap(left, p) + ' ' + op + ' ' + r;
    }
  }
}
function precedenceOf(tree) {
  if (tree.type === 'bin') return PRECEDENCE[tree.op];
  if (tree.type === 'neg') return 3;
  return 6;
}
/** One TeX line per definition, short neighbours joined: what the video shows. */
export function programTeX(program, params, { join = 58 } = {}) {
  const parts = program.lines.map(({ name, tree }) => texName(name) + ' = ' + toTeX(tree, params));
  const lines = [];
  for (const part of parts) {
    const last = lines.length - 1;
    if (last >= 0 && plainLength(lines[last]) + plainLength(part) < join) lines[last] += ',\\quad ' + part;
    else lines.push(part);
  }
  return lines;
}
const plainLength = tex => tex.replace(/\\[a-z]+|[{}\\]/gi, '').length;

/** Plain text of one expression (for copying), slider values written in. */
export function toText(tree, params = {}) {
  const wrap = (child, inner) => (precedenceOf(child) < inner ? '(' + toText(child, params) + ')' : toText(child, params));
  switch (tree.type) {
    case 'num': return formatNumber(tree.value);
    case 'name':
      if (['a', 'b', 'c'].includes(tree.name) && tree.name in params) return formatNumber(params[tree.name]);
      return tree.name === 'tau' ? 'τ' : tree.name === 'pi' ? 'π' : (GREEK_LETTER[tree.name] ?? tree.name);
    case 'neg': return '−' + wrap(tree.arg, 3);
    case 'call': return tree.fn + '(' + tree.args.map(arg => toText(arg, params)).join(', ') + ')';
    default: {
      const { op, left, right } = tree, p = PRECEDENCE[op];
      const symbol = { '+': ' + ', '-': ' − ', '*': '·', '/': '/', '^': '^', mod: ' mod ' }[op];
      return wrap(left, op === '^' ? 5 : p) + symbol + wrap(right, op === '-' || op === '/' || op === 'mod' ? p + 1 : p);
    }
  }
}
export const programText = (program, params) => program.lines.map(({ name, tree }) => (GREEK_LETTER[name] ?? name) + ' = ' + toText(tree, params));

export { FormulaError };
