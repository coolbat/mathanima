// Font stacks shared by the canvas renderers and the studio, plus loading.
// The FV families are self-hosted in /fonts/fonts.css; the system fonts after
// them only show while a face downloads or when a browser blocks web fonts.
export const FONT = Object.freeze({
  kai: '"FV Kai", "Kaiti SC", "STKaiti", "KaiTi", "Songti SC", serif',
  main: '"FV Main", "STIX Two Text", "Times New Roman", serif',
  math: '"FV Math", "FV Main", "STIX Two Text", "Times New Roman", serif',
  symbols: '"FV Main", "FV Symbols", "STIX Two Math", "STIX Two Text", serif',
  sans: '"FV Sans", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
  mono: '"FV Mono", "SFMono-Regular", Menlo, Consolas, monospace',
});

let epoch = 0;
const listeners = new Set();
/** Increments whenever a web font finishes loading; text measured earlier is stale. */
export const fontEpoch = () => epoch;
export function onFontsChange(listener) { listeners.add(listener); return () => listeners.delete(listener); }

const fonts = () => (typeof document !== 'undefined' && document.fonts?.load ? document.fonts : null);
function bump() { epoch++; for (const listener of listeners) listener(epoch); }
fonts()?.addEventListener?.('loadingdone', bump);

const loaded = new Set();
/**
 * Load the faces a frame needs: the math fonts and the Kai characters of
 * `text` (titles, story captions). Resolves even when fonts are unavailable.
 */
export function loadCanvasFonts(text = '') {
  const set = fonts();
  if (!set) return Promise.resolve();
  const requests = [];
  for (const face of ['700 30px "FV Main"', 'italic 700 30px "FV Math"', '400 30px "FV Main"', 'italic 400 30px "FV Math"']) {
    if (!loaded.has(face)) { loaded.add(face); requests.push(set.load(face, 'x = 1.5')); }
  }
  const chars = [...new Set(Array.from(String(text)))].join('');
  if (chars.trim()) requests.push(set.load('700 48px "FV Kai"', chars));
  return Promise.allSettled(requests).then(() => { bump(); });
}
