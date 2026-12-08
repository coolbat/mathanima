// Text-safe area for vertical short-video platforms (TikTok, Reels, Shorts).
// The commonly cited universal zone is 900 × 1400 centred in 1080 × 1920;
// scaled to the 720 × 1280 export canvas this is x 60–660, y 173–1107.
// Platform UI (tabs, captions, buttons) may cover anything outside it, so the
// artwork can extend there but titles, formulas and captions must not.
export const FRAME = Object.freeze({ width: 720, height: 1280 });
export const SAFE_AREA = Object.freeze({ left: 60, right: 660, top: 173, bottom: 1107 });

export const usesSafeArea = project => project.safeArea !== false;

/** Pixel radius of a normalized (`point`) template in the 720 × 1280 frame. */
export function artRadius(id, p) {
  if (id === 'dragon') return Math.min(299, 350 / (.65 * p.a + .44 * p.c));
  if (id === 'manta') return Math.min(299, 350 / p.a);
  if (id === 'supernova') return Math.min(299, 350 / (p.b + p.c + .175));
  if (id === 'aurora') return Math.min(245, 350 / (1 + p.c));
  if (id === 'shoal') return 278;
  return 299;
}
