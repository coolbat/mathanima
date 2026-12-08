// A small TeX-subset typesetter for canvas: fractions, roots, scripts,
// stretchy \left( \right), Greek letters and function names. Plain Unicode
// formula lines are accepted too.
//
// Every leaf node remembers the characters of the source it came from (`src`),
// so a caller can highlight the numbers a slider changes. Top-level
// definitions separated by commas or \quad get their own segment index, so
// each definition can carry one color; list items ("1, 2, …") stay with theirs.
import { FONT } from './fonts.js';

const FUNCS = new Set(['sin', 'cos', 'tan', 'cosh', 'sinh', 'tanh', 'exp', 'ln', 'log', 'mod', 'floor', 'max', 'min',
  'arccos', 'arcsin', 'arctan', 'mag', 'frac', 'Re', 'Im']);
const GREEK = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ',
  kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', phi: 'φ',
  varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Pi: 'Π',
  Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω', ell: 'ℓ',
};
const SYMBOLS = {
  cdot: ['·', 'bin'], times: ['×', 'bin'], pm: ['±', 'bin'], mp: ['∓', 'bin'], to: ['→', 'rel'],
  rightarrow: ['→', 'rel'], leftarrow: ['←', 'rel'], approx: ['≈', 'rel'], le: ['≤', 'rel'], ge: ['≥', 'rel'], neq: ['≠', 'rel'],
  in: ['∈', 'rel'], infty: ['∞', 'ord'], partial: ['∂', 'ord'], sum: ['Σ', 'ord'], ldots: ['…', 'ord'],
  cdots: ['⋯', 'ord'], circ: ['°', 'ord'], bmod: ['mod', 'bin'], Rightarrow: ['⇒', 'rel'], propto: ['∝', 'rel'],
  lfloor: ['⌊', 'open'], rfloor: ['⌋', 'close'], prime: ['′', 'ord'], '{': ['{', 'open'], '}': ['}', 'close'],
  mid: ['|', 'rel'], land: ['∧', 'bin'],
};
const SPACES = { quad: 1, qquad: 2, ',': .17, ':': .22, ';': .28, '!': -.17, ' ': .3 };
const BIN = new Set(['+', '−', '±', '×', '·', '∓']);
const REL = new Set(['=', '<', '>', '≈', '→', '≤', '≥', '≠', '∈', '⇒', '←']);
const CJK = /[\u2e80-\u9fff\uff00-\uffef，。：；！？、「」]/u;

export const MATH_FAMILY = FONT.main;
const ITALIC_FAMILY = FONT.math;
const SYMBOL_FAMILY = FONT.symbols;
const TEXT_FAMILY = FONT.kai;
const LATIN_TEXT_FAMILY = FONT.main;

/** Parse TeX-like source into a list of nodes. Leaf nodes carry `src: [start, end]`. */
export function parseTeX(src) {
  let i = 0;
  const peek = () => src[i];
  const mark = (nodes, start) => {
    for (const node of nodes) node.src ??= [start, i];
    return nodes;
  };
  function readGroupRaw() {
    // Raw text inside braces, for \text{…}.
    if (src[i] !== '{') return '';
    let depth = 0, out = '';
    for (; i < src.length; i++) {
      const c = src[i];
      if (c === '{') { if (depth++) out += c; continue; }
      if (c === '}') { if (--depth === 0) { i++; break; } out += c; continue; }
      out += c;
    }
    return out;
  }
  function arg(script = false) {
    while (src[i] === ' ') i++;
    const start = i;
    if (src[i] === '{') { i++; return seq('}'); }
    if (script && src[i] === '(') {
      // Plain-text formulas write e^(iθ); the parentheses only group the exponent.
      let depth = 0, j = i;
      for (; j < src.length; j++) { if (src[j] === '(') depth++; else if (src[j] === ')' && --depth === 0) break; }
      const offset = i + 1;
      const inner = parseTeX(src.slice(offset, j));
      shift(inner, offset);
      i = j + 1;
      return inner;
    }
    if (src[i] === '\\') return mark(atom(), start);
    const c = src[i++];
    return c === undefined ? [] : mark(atomFromChar(c), start);
  }
  function atomFromChar(c) {
    if (c === '-' || c === '−') return [{ type: 'op', text: '−', cls: 'bin' }];
    if (BIN.has(c)) return [{ type: 'op', text: c, cls: 'bin' }];
    if (REL.has(c)) return [{ type: 'op', text: c, cls: 'rel' }];
    if (c === ',' || c === ';') return [{ type: 'op', text: c, cls: 'punct' }];
    if (c === '(' || c === '[') return [{ type: 'ord', text: c, font: 'upright', cls: 'open' }];
    if (c === ')' || c === ']') return [{ type: 'ord', text: c, font: 'upright', cls: 'close' }];
    if (CJK.test(c)) return [{ type: 'ord', text: c, font: 'text', cls: 'text' }];
    if (/[A-Za-zα-ωΑ-Ω]/u.test(c)) return [{ type: 'ord', text: c, font: 'italic', cls: 'var' }];
    return [{ type: 'ord', text: c, font: 'upright', cls: 'ord' }];
  }
  // A delimiter after \left or \right: a character or a command such as \lfloor.
  function delimiter() {
    while (src[i] === ' ') i++;
    let c = src[i++];
    if (c === '\\') {
      let name = '';
      while (/[A-Za-z]/.test(src[i] ?? '')) name += src[i++];
      if (!name) name = src[i++];
      c = { lfloor: '⌊', rfloor: '⌋', lbrace: '{', rbrace: '}', '{': '{', '}': '}', '|': '|' }[name] ?? name;
    }
    return c === '.' ? '' : c;
  }
  function atom() {
    const c = src[i];
    const start = i;
    if (c === '\\') {
      i++;
      let name = '';
      if (/[A-Za-z]/.test(src[i])) while (/[A-Za-z]/.test(src[i] ?? '')) name += src[i++];
      else name = src[i++];
      if (name === 'frac') { const num = arg(), den = arg(); return [{ type: 'frac', num, den, src: [start, i] }]; }
      if (name === 'sqrt') { const body = arg(); return [{ type: 'sqrt', body, src: [start, i] }]; }
      if (name === 'text' || name === 'mathrm') {
        const text = readGroupRaw();
        return [{ type: 'ord', text, font: CJK.test(text) ? 'text' : 'roman', cls: 'text', src: [start, i] }];
      }
      if (name === 'left') {
        const open = delimiter();
        const body = seq('right');
        i += '\\right'.length;
        return [{ type: 'delim', open, close: delimiter(), body, src: [start, i] }];
      }
      if (name in SPACES) return [{ type: 'space', em: SPACES[name] }];
      if (name in GREEK) return [{ type: 'ord', text: GREEK[name], font: /[A-Z]/.test(name[0]) ? 'upright' : 'italic', cls: 'var' }];
      if (name in SYMBOLS) {
        const [text, cls] = SYMBOLS[name];
        return cls === 'bin' || cls === 'rel' ? [{ type: 'op', text, cls }] : [{ type: 'ord', text, font: 'upright', cls }];
      }
      if (FUNCS.has(name)) return [{ type: 'ord', text: name, font: 'upright', cls: 'func' }];
      return [{ type: 'ord', text: name, font: 'upright', cls: 'text', unknown: true }];
    }
    if (c === '{') { i++; return [{ type: 'group', body: seq('}') }]; }
    if (c === ' ') {
      // TeX ignores single spaces; plain-text lines use runs of spaces as gaps.
      let n = 0;
      while (src[i] === ' ') { i++; n++; }
      return n > 1 ? [{ type: 'space', em: .45 * n }] : [];
    }
    if (/[A-Za-z]/.test(c)) {
      let word = '';
      while (/[A-Za-z]/.test(src[i] ?? '')) word += src[i++];
      if (FUNCS.has(word)) return [{ type: 'ord', text: word, font: 'upright', cls: 'func' }];
      return Array.from(word, (ch, k) => ({ type: 'ord', text: ch, font: 'italic', cls: 'var', src: [start + k, start + k + 1] }));
    }
    if (/[0-9.]/.test(c)) {
      let num = '';
      while (/[0-9.]/.test(src[i] ?? '')) num += src[i++];
      return [{ type: 'ord', text: num, font: 'upright', cls: 'num' }];
    }
    i++;
    return atomFromChar(c);
  }
  function seq(stop) {
    const out = [];
    while (i < src.length) {
      if (stop === '}' && peek() === '}') { i++; return out; }
      if (stop === 'right' && src.startsWith('\\right', i)) return out;
      const c = peek();
      if (c === '^' || c === '_') {
        const start = i;
        i++;
        const script = arg(true);
        let base = out.pop() ?? { type: 'ord', text: '', font: 'upright', cls: 'ord', src: [start, start] };
        if (base.type !== 'scripts') base = { type: 'scripts', base, sup: null, sub: null, src: [base.src?.[0] ?? start, i] };
        base[c === '^' ? 'sup' : 'sub'] = script;
        base.src = [base.src[0], i];
        out.push(base);
        continue;
      }
      const start = i;
      out.push(...mark(atom(), start));
    }
    return out;
  }
  return seq(null);
}

function shift(nodes, offset) {
  for (const node of nodes) {
    if (node.src) node.src = [node.src[0] + offset, node.src[1] + offset];
    for (const key of ['body', 'num', 'den', 'sup', 'sub']) if (Array.isArray(node[key])) shift(node[key], offset);
    if (node.base) shift([node.base], offset);
  }
}

// The command or escaped character after a backslash at `i`: "quad", "{", ",".
const commandAt = (source, i) => /^\\([A-Za-z]+|[^A-Za-z])/su.exec(source.slice(i, i + 24))?.[1] ?? '';
const OPENERS = new Set(['left', '{', 'lfloor']), CLOSERS = new Set(['right', '}', 'rfloor']);

/**
 * Split a source line at top-level separators (a comma followed by a space or
 * \quad, or a bare \quad) into parts that can be set on separate rows. Each
 * part is `{ at, end }` in `source` and keeps its trailing comma; separators
 * inside braces, \{…\}, \left…\right or parentheses stay put. A run of
 * consecutive parts, `source.slice(parts[i].at, parts[j].end)`, is valid source.
 */
export function splitTopLevel(source) {
  const parts = [];
  let depth = 0, start = 0;
  const push = end => {
    let a = start, b = end;
    while (a < b && source[a] === ' ') a++;
    while (b > a && source[b - 1] === ' ') b--;
    if (b > a) parts.push({ at: a, end: b });
  };
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (c === '\\') {
      // \{ … \} and \left … \right group like parentheses; \, and other escapes are skipped.
      const name = commandAt(source, i);
      if (OPENERS.has(name)) depth++;
      else if (CLOSERS.has(name)) depth--;
      else if (depth === 0 && (name === 'quad' || name === 'qquad')) { push(i); start = i + 1 + name.length; }
      i += name.length;
      continue;
    }
    if (c === '{' || c === '(' || c === '[') depth++;
    else if (c === '}' || c === ')' || c === ']') depth--;
    else if (depth === 0 && c === ',' && (source[i + 1] === ' ' || source.startsWith('\\quad', i + 1))) {
      push(i + 1);
      start = i + 1;
    }
  }
  push(source.length);
  return parts.length ? parts : [{ at: 0, end: source.length }];
}

/**
 * Second-choice break points inside one definition: before a top-level
 * binary + or − after the first relation, as in displayed equations. Returns
 * parts in the same `{ at, end }` form for `source.slice(from, to)`.
 */
export function splitOperators(source, from = 0, to = source.length) {
  const parts = [];
  let depth = 0, start = from, seenRelation = false;
  for (let i = from; i < to; i++) {
    const c = source[i];
    if (c === '\\') {
      const name = commandAt(source, i);
      if (OPENERS.has(name)) depth++;
      else if (CLOSERS.has(name)) depth--;
      else if (depth === 0 && RELATION_COMMANDS.has(name)) seenRelation = true;
      i += name.length;
      continue;
    }
    if (c === '{' || c === '(' || c === '[') depth++;
    else if (c === '}' || c === ')' || c === ']') depth--;
    else if (depth === 0 && (c === '=' || c === '<' || c === '>' || c === '→' || c === '←')) seenRelation = true;
    else if (depth === 0 && seenRelation && (c === '+' || c === '-' || c === '−') && source[i - 1] === ' ' && source[i + 1] === ' ' && i > start) {
      parts.push({ at: start, end: i - 1 });
      start = i;
    }
  }
  parts.push({ at: start, end: to });
  return parts.filter(part => part.end > part.at);
}

const RELATION_COMMANDS = new Set(['to', 'rightarrow', 'leftarrow', 'Rightarrow', 'approx', 'le', 'ge', 'neq', 'propto', 'in']);

/**
 * A top-level part opens a new definition when it has its own relation
 * (=, →, ∈ …) or starts with a text label. List items, such as the "2," in
 * "n = 1, 2, …, 240", continue the definition before them.
 */
function opensDefinition(nodes) {
  const first = nodes.find(node => node.type !== 'space' && !(node.type === 'op' && node.cls === 'punct'));
  if (first?.cls === 'text') return true;
  let parens = 0;
  for (const node of nodes) {
    if (node.cls === 'open') parens++;
    else if (node.cls === 'close') parens = Math.max(0, parens - 1);
    else if (parens === 0 && node.type === 'op' && node.cls === 'rel') return true;
  }
  return false;
}

/** Top-level separators among parsed nodes: a comma, or a wide space not right after one. */
function separators(nodes) {
  const out = [];
  let parens = 0, afterComma = false;
  nodes.forEach((node, k) => {
    if (node.cls === 'open') parens++;
    else if (node.cls === 'close') parens = Math.max(0, parens - 1);
    const comma = parens === 0 && node.type === 'op' && node.cls === 'punct' && node.text === ',';
    const wide = parens === 0 && node.type === 'space' && node.em >= 1;
    if (comma || (wide && !afterComma)) out.push(k);
    if (node.type !== 'space') afterComma = comma;
  });
  return out;
}

/** Whole definitions of a line, in the `{ at, end }` form of `splitTopLevel`. */
export function splitDefinitions(source) {
  const definitions = [];
  for (const part of splitTopLevel(source)) {
    if (!definitions.length || opensDefinition(parseTeX(source.slice(part.at, part.end)))) definitions.push({ ...part });
    else definitions[definitions.length - 1].end = part.end;
  }
  return definitions;
}

/** Number of top-level definitions that start before `index` in `source`. */
export function segmentsBefore(source, index) {
  let count = 0;
  for (const part of splitDefinitions(source)) if (part.at > 0 && part.at <= index) count++;
  return count;
}

// ── Layout ─────────────────────────────────────────────────────────────────
function fontFor(node, size, weight) {
  if (node.font === 'text') return weight + ' ' + size + 'px ' + TEXT_FAMILY;
  if (node.font === 'roman') return weight + ' ' + size + 'px ' + LATIN_TEXT_FAMILY;
  if (node.font === 'italic') return 'italic ' + weight + ' ' + size + 'px ' + ITALIC_FAMILY;
  if (node.cls === 'ord' && /[∝∂⌊⌋]/u.test(node.text)) return weight + ' ' + size + 'px ' + SYMBOL_FAMILY;
  return weight + ' ' + size + 'px ' + MATH_FAMILY;
}

function layoutSeq(ctx, nodes, size, weight, depth = 0, seg = 0, split = false) {
  const boxes = [];
  let prev = null, segment = seg;
  // Separators after which a new definition, and so a new color, begins.
  const cuts = split ? separators(nodes) : [];
  const opens = new Set(cuts.filter((cut, j) => opensDefinition(nodes.slice(cut + 1, cuts[j + 1] ?? nodes.length))));
  for (let k = 0; k < nodes.length; k++) {
    const node = nodes[k];
    // Unary minus: an operator at the start or after another operator/opening.
    let cls = node.type === 'op' ? node.cls : null;
    if (cls === 'bin' && (!prev || prev.cls === 'bin' || prev.cls === 'rel' || prev.cls === 'open' || prev.cls === 'punct')) cls = 'unary';
    const gap = depth > 0 ? .6 : 1;
    if (node.cls === 'func' && prev && ['var', 'num', 'close', 'ord'].includes(prev.cls)) boxes.push(spaceBox(.14 * size));
    if (cls === 'bin') boxes.push(spaceBox(.22 * size * gap));
    if (cls === 'rel') boxes.push(spaceBox(.28 * size * gap));
    boxes.push(layoutNode(ctx, node, size, weight, depth, segment));
    if (cls === 'bin') boxes.push(spaceBox(.22 * size * gap));
    if (cls === 'rel') boxes.push(spaceBox(.28 * size * gap));
    if (cls === 'punct') boxes.push(spaceBox(.3 * size));
    if (opens.has(k)) segment++;
    prev = { cls: cls ?? node.cls ?? node.type };
  }
  const box = hbox(boxes);
  box.segments = segment - seg + 1;
  return box;
}

const spaceBox = w => ({ w, a: 0, d: 0, draw() {} });
function hbox(boxes) {
  let w = 0, a = 0, d = 0;
  for (const box of boxes) { w += box.w; a = Math.max(a, box.a); d = Math.max(d, box.d); }
  return {
    w, a, d,
    draw(ctx, x, y, st) { let cx = x; for (const box of boxes) { box.draw(ctx, cx, y, st); cx += box.w; } },
  };
}

function glyph(ctx, text, font, size, meta) {
  ctx.font = font;
  const w = ctx.measureText(text).width;
  return {
    w, a: .72 * size, d: .22 * size,
    draw(c, x, y, st) {
      c.font = font;
      const marked = st.fill(c, x + w / 2, meta);
      c.fillText(text, x, y);
      if (marked && st.underline) c.fillRect(x, y + .16 * size, w, Math.max(1.5, .07 * size));
    },
  };
}

function layoutNode(ctx, node, size, weight, depth, seg) {
  const meta = { seg, src: node.src };
  switch (node.type) {
    case 'ord': case 'op': {
      const box = glyph(ctx, node.text, fontFor(node, size, weight), size, meta);
      // Italic letters lean right; a hair of space keeps them clear of what follows.
      if (node.font === 'italic') box.w += .04 * size;
      return box;
    }
    case 'space': return spaceBox(node.em * size);
    case 'group': return layoutSeq(ctx, node.body, size, weight, depth, seg);
    case 'scripts': {
      const base = layoutNode(ctx, node.base, size, weight, depth, seg);
      const s = size * (depth > 0 ? .78 : .7);
      const sup = node.sup && layoutSeq(ctx, node.sup, s, weight, depth + 1, seg);
      const sub = node.sub && layoutSeq(ctx, node.sub, s, weight, depth + 1, seg);
      const supShift = sup ? Math.max(.4 * size, base.a - .32 * size) : 0;
      const subShift = sub ? Math.max(.18 * size, base.d + .08 * size) : 0;
      const w = base.w + Math.max(sup?.w ?? 0, sub?.w ?? 0) + .04 * size;
      return {
        w, a: Math.max(base.a, sup ? supShift + sup.a : 0), d: Math.max(base.d, sub ? subShift + sub.d : 0),
        draw(c, x, y, st) {
          base.draw(c, x, y, st);
          sup?.draw(c, x + base.w + .02 * size, y - supShift, st);
          sub?.draw(c, x + base.w + .02 * size, y + subShift, st);
        },
      };
    }
    case 'frac': {
      const s = size * (depth > 0 ? .8 : .84);
      const num = layoutSeq(ctx, node.num, s, weight, depth + 1, seg), den = layoutSeq(ctx, node.den, s, weight, depth + 1, seg);
      const axis = .27 * size, rule = Math.max(1, .055 * size * (weight >= 600 ? 1.25 : 1)), gap = .12 * size, pad = .1 * size;
      const w = Math.max(num.w, den.w) + 2 * pad;
      const numBase = -axis - rule / 2 - gap - num.d, denBase = -axis + rule / 2 + gap + den.a;
      const ruleMeta = { seg, src: null };
      return {
        w: w + .08 * size, a: -numBase + num.a, d: denBase + den.d,
        draw(c, x, y, st) {
          num.draw(c, x + (w - num.w) / 2, y + numBase, st);
          den.draw(c, x + (w - den.w) / 2, y + denBase, st);
          st.fill(c, x + w / 2, ruleMeta);
          c.fillRect(x + pad * .4, y - axis - rule / 2, w - pad * .8, rule);
        },
      };
    }
    case 'sqrt': {
      const body = layoutSeq(ctx, node.body, size, weight, depth, seg);
      const rw = .62 * size, top = body.a + .16 * size, bottom = Math.max(body.d, .12 * size) + .04 * size;
      const line = Math.max(1, .06 * size * (weight >= 600 ? 1.25 : 1));
      const signMeta = { seg, src: null };
      return {
        w: rw + body.w + .14 * size, a: top + line, d: bottom,
        draw(c, x, y, st) {
          st.fill(c, x + rw / 2, signMeta);
          c.lineWidth = line; c.lineJoin = 'round'; c.lineCap = 'round';
          c.beginPath();
          c.moveTo(x + .06 * size, y - .28 * size);
          c.lineTo(x + .18 * size, y - .36 * size);
          c.lineTo(x + .34 * size, y + bottom - line);
          c.lineTo(x + rw, y - top);
          c.lineTo(x + rw + body.w + .1 * size, y - top);
          c.stroke();
          body.draw(c, x + rw + .05 * size, y, st);
        },
      };
    }
    case 'delim': {
      const body = layoutSeq(ctx, node.body, size, weight, depth, seg);
      const tall = body.a + body.d > 1.12 * size;
      const a = Math.max(body.a, .74 * size) + (tall ? .06 * size : 0), d = Math.max(body.d, .24 * size) + (tall ? .06 * size : 0);
      const delimMeta = { seg, src: null };
      const delim = text => {
        if (!text) return { w: 0, draw() {} };
        if (!tall) return glyph(ctx, text, weight + ' ' + size + 'px ' + MATH_FAMILY, size, delimMeta);
        const h = a + d, w = Math.min(.5 * size, .2 * size + .07 * h);
        return {
          w: w + .06 * size,
          draw(c, x, y, st) {
            st.fill(c, x + w / 2, delimMeta);
            c.lineWidth = Math.max(1, .065 * size * (weight >= 600 ? 1.2 : 1)); c.lineCap = 'round';
            const left = text === '(' || text === '[' || text === '{' || text === '|' || text === '⌊';
            const x0 = left ? x + w : x + .06 * size, x1 = left ? x + .08 * size : x + w - .02 * size;
            c.beginPath();
            if (text === '(' || text === ')') { c.moveTo(x0, y - a); c.quadraticCurveTo(x1, y + (d - a) / 2, x0, y + d); }
            else if (text === '|') { c.moveTo((x0 + x1) / 2, y - a); c.lineTo((x0 + x1) / 2, y + d); }
            else if (text === '⌊' || text === '⌋') { c.moveTo(x1, y - a); c.lineTo(x1, y + d); c.lineTo(x0, y + d); }
            else { c.moveTo(x0, y - a); c.lineTo(x1, y - a); c.lineTo(x1, y + d); c.lineTo(x0, y + d); }
            c.stroke();
          },
        };
      };
      const open = delim(node.open), close = delim(node.close);
      return {
        w: open.w + body.w + close.w, a, d,
        draw(c, x, y, st) { open.draw(c, x, y, st); body.draw(c, x + open.w, y, st); close.draw(c, x + open.w + body.w, y, st); },
      };
    }
    default: return spaceBox(0);
  }
}

/** Measure one formula line. Returns a box with draw(ctx, x, baseline, style) and `segments`. */
export function layoutTeX(ctx, source, { size = 30, weight = '500' } = {}) {
  return layoutSeq(ctx, parseTeX(source), size, weight, 0, 0, true);
}

// ── Color ──────────────────────────────────────────────────────────────────
const hex = c => [1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16));
const mix = (a, b, s) => 'rgb(' + a.map((v, k) => Math.round(v + (b[k] - v) * s)).join(',') + ')';
const overlaps = (src, ranges) => !!src && ranges.some(([a, b]) => src[0] < b && src[1] > a);

/**
 * Drawing style for one formula line: each top-level definition (segment) is
 * one palette color, starting `offset` colors into the cycle. Characters whose
 * source overlaps `highlight` ranges are drawn in `highlightColor`.
 */
export function formulaStyle(colors, { offset = 0, highlight = [], highlightColor = '#ffffff', underline = false, glow = 0 } = {}) {
  const solid = colors.map(color => color);
  return {
    underline,
    color(seg) { return solid[(((offset + seg) % solid.length) + solid.length) % solid.length]; },
    fill(c, x, meta) {
      const marked = highlight.length > 0 && overlaps(meta?.src, highlight);
      const color = marked ? highlightColor : this.color(meta?.seg ?? 0);
      c.fillStyle = color; c.strokeStyle = color;
      if (glow) { c.shadowColor = color; c.shadowBlur = glow; }
      return marked;
    },
  };
}

/**
 * The older drawing style: colors drift through `span` palette steps from left
 * to right, starting `offset` steps into the cycle.
 */
export function lineStyle(colors, { x0, width, offset = 0, span = 2.6, glow = 0 }) {
  const rgb = colors.map(hex);
  return {
    color(x) {
      const u = offset + Math.max(0, Math.min(1, (x - x0) / Math.max(1, width))) * span;
      const k = Math.floor(u), s = u - k;
      return mix(rgb[((k % rgb.length) + rgb.length) % rgb.length], rgb[(((k + 1) % rgb.length) + rgb.length) % rgb.length], s);
    },
    fill(c, x) {
      const color = this.color(x);
      c.fillStyle = color; c.strokeStyle = color;
      if (glow) { c.shadowColor = color; c.shadowBlur = glow; }
      return false;
    },
  };
}

/**
 * Character ranges of `next` that differ from `previous`, by comparing number
 * tokens when the two lines share the same shape, or by trimming the common
 * prefix and suffix otherwise. Used to highlight what a slider changes.
 */
export function changedRanges(previous, next) {
  if (previous === next) return [];
  const tokens = s => [...s.matchAll(/\d+(?:\.\d+)?|[^\d]+/g)].map(m => ({ text: m[0], at: m.index, num: /^\d/.test(m[0]) }));
  const a = tokens(previous), b = tokens(next);
  if (a.length === b.length && a.every((t, k) => t.num === b[k].num && (t.num || t.text === b[k].text))) {
    const out = [];
    b.forEach((t, k) => { if (t.num && t.text !== a[k].text) out.push([t.at, t.at + t.text.length]); });
    return out;
  }
  let start = 0;
  while (start < previous.length && start < next.length && previous[start] === next[start]) start++;
  let endA = previous.length, endB = next.length;
  while (endA > start && endB > start && previous[endA - 1] === next[endB - 1]) { endA--; endB--; }
  // Widen to the surrounding number so a partial digit change reads as a whole value.
  while (start > 0 && /[\d.]/.test(next[start - 1])) start--;
  while (endB < next.length && /[\d.]/.test(next[endB])) endB++;
  return endB > start ? [[start, endB]] : [];
}
