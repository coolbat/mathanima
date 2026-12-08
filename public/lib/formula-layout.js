// Lay out a block of formula lines at one shared size, wrapping long lines
// between definitions instead of shrinking them, and draw it with one color per
// definition. Shared by the neon canvas and the studio's formula card.
import { layoutTeX, splitTopLevel, splitDefinitions, splitOperators, segmentsBefore, formulaStyle } from './mathtext.js';
import { fontEpoch } from './fonts.js';

// 26 px on the 720 px frame is about 14 pt on a phone held upright.
export const FORMULA_SIZES = Object.freeze([32, 30, 28, 27, 26]);

const cache = new Map();

/**
 * @returns {{ rows: Array<{ line, at, text, box, indent, seg }>, size, gap, height, width }}
 * `line` is the index of the source line, `at` the row's offset in it, `seg`
 * the number of definitions before this row on the same line.
 */
export function layoutFormula(ctx, lines, { maxWidth, sizes = FORMULA_SIZES, weight = '700', maxRows, maxHeight = Infinity, minSize = 12 } = {}) {
  const key = [fontEpoch(), maxWidth, weight, sizes.join(','), maxRows, maxHeight, minSize, ...lines].join('\u0001');
  const hit = cache.get(key);
  if (hit) return hit;
  const limit = maxRows ?? Math.min(7, Math.max(3, lines.length + 3));
  let best = null;
  for (const size of sizes) {
    const rows = [];
    let fits = true;
    for (const [line, source] of lines.entries()) {
      const whole = layoutTeX(ctx, source, { size, weight });
      if (whole.w <= maxWidth) { rows.push({ line, at: 0, text: source, box: whole, indent: 0, seg: 0 }); continue; }
      // Greedy: as many whole definitions per row as fit; continuation rows are
      // indented. A definition that is still too wide breaks at the commas of
      // its list, then before a top-level + or −, indented a little further.
      const indent = Math.round(size * .9), deeper = Math.round(size * 1.8);
      const finer = (level, at, end) => level === 0
        ? splitTopLevel(source).filter(part => part.at >= at && part.end <= end)
        : splitOperators(source, at, end);
      const pack = (parts, level, firstIndent, restIndent) => {
        let first = 0;
        while (first < parts.length) {
          const rowIndent = first === 0 ? firstIndent : restIndent, room = maxWidth - rowIndent;
          let last = first, box = null;
          for (let k = first; k < parts.length; k++) {
            const candidate = layoutTeX(ctx, source.slice(parts[first].at, parts[k].end), { size, weight });
            if (candidate.w <= room || k === first) { last = k; box = candidate; }
            else break;
          }
          const at = parts[first].at, end = parts[last].end;
          if (box.w > room && last === first && level < 2) {
            // Use the next finer level that has break points in this piece.
            let next = level, pieces = finer(next, at, end);
            if (pieces.length < 2 && next === 0) pieces = finer(++next, at, end);
            if (pieces.length > 1) { pack(pieces, next + 1, rowIndent, Math.max(rowIndent, deeper)); first++; continue; }
          }
          if (box.w > room) fits = false;
          rows.push({ line, at, text: source.slice(at, end), box, indent: rowIndent, seg: segmentsBefore(source, at) });
          first = last + 1;
        }
      };
      pack(splitDefinitions(source), 0, 0, indent);
    }
    best = { rows, size };
    if (fits && rows.length <= limit && blockHeight(rows, size) <= maxHeight) break;
  }
  // Last resort for a single part wider than the column: scale that row down.
  for (const row of best.rows) {
    const room = maxWidth - row.indent;
    if (row.box.w > room) row.box = layoutTeX(ctx, row.text, { size: Math.max(minSize, Math.floor(best.size * room / row.box.w * 10) / 10), weight });
  }
  const gap = Math.round(best.size * .42), wrapGap = Math.round(best.size * .22);
  let height = 0, width = 0;
  best.rows.forEach((row, k) => {
    row.gapBefore = k === 0 ? 0 : row.line === best.rows[k - 1].line ? wrapGap : gap;
    height += row.gapBefore + row.box.a + row.box.d;
    width = Math.max(width, row.indent + row.box.w);
  });
  const result = { rows: best.rows, size: best.size, gap, height, width };
  if (cache.size > 120) cache.clear();
  cache.set(key, result);
  return result;
}

function blockHeight(rows, size) {
  const gap = Math.round(size * .42), wrapGap = Math.round(size * .22);
  return rows.reduce((sum, row, k) => sum + row.box.a + row.box.d + (k === 0 ? 0 : row.line === rows[k - 1].line ? wrapGap : gap), 0);
}

/**
 * Draw a laid-out block with its top-left corner at (x, top).
 * `highlight` maps a source line index to character ranges to mark;
 * `progress` reveals rows one after another (Infinity shows everything).
 */
export function drawFormula(ctx, layout, x, top, colors, { highlight, progress = Infinity, underline = false, highlightColor = '#ffffff' } = {}) {
  let y = top;
  layout.rows.forEach((row, k) => {
    y += row.gapBefore + row.box.a;
    const shown = Math.max(0, Math.min(1, progress - k));
    if (shown > 0) {
      const ranges = (highlight?.get(row.line) ?? [])
        .map(([a, b]) => [a - row.at, b - row.at]).filter(([a, b]) => b > 0 && a < row.text.length);
      const style = formulaStyle(colors, { offset: row.line + row.seg, highlight: ranges, highlightColor, underline });
      ctx.save();
      if (shown < 1) {
        ctx.beginPath();
        ctx.rect(x + row.indent - 6, y - row.box.a - 6, row.box.w * shown + 12, row.box.a + row.box.d + 12);
        ctx.clip();
      }
      row.box.draw(ctx, x + row.indent, y, style);
      ctx.restore();
    }
    y += row.box.d;
  });
  return y;
}
