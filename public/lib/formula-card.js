// The studio's formula card: the same typeset lines as the video, small,
// with the numbers a slider just changed marked.
import { layoutFormula, drawFormula } from './formula-layout.js';

export function createFormulaCard(canvas) {
  const ctx = canvas.getContext('2d');
  return {
    draw({ lines, colors, highlight, system = false }) {
      const width = Math.max(160, Math.round(canvas.clientWidth || canvas.parentElement?.clientWidth || 280));
      const dpr = Math.min(2, globalThis.devicePixelRatio || 1), pad = 14, brace = system ? 14 : 0;
      const block = layoutFormula(ctx, lines, { maxWidth: width - 2 * pad - brace, sizes: [17, 16, 15, 14, 13, 12], maxRows: 9, minSize: 7 });
      const height = Math.ceil(block.height + 2 * pad);
      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr; canvas.height = height * dpr;
        canvas.style.height = height + 'px';
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
      if (system) {
        const x = pad + 4, top = pad, bottom = pad + block.height, mid = (top + bottom) / 2;
        ctx.strokeStyle = 'rgba(240,242,255,.85)'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x + 5, top); ctx.quadraticCurveTo(x, top, x, top + 8); ctx.lineTo(x, mid - 6);
        ctx.quadraticCurveTo(x, mid, x - 4, mid); ctx.quadraticCurveTo(x, mid, x, mid + 6);
        ctx.lineTo(x, bottom - 8); ctx.quadraticCurveTo(x, bottom, x + 5, bottom);
        ctx.stroke();
      }
      drawFormula(ctx, block, pad + brace, pad, colors, { highlight, underline: true });
    },
  };
}
