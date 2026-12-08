# Design: fusing formulas

## Data

New optional project fields (format version stays 2):

| Field | Shape |
| --- | --- |
| `blend` | `null` or `{ templateId, custom?, params, mode: 'morph' \| 'overlay', amount: 0…1 }` |
| `symmetry` | `0` (off) or 3…12 |
| `mirror` | boolean, only meaningful with symmetry |

`normalizeProject` fills and snaps them; `validateProject` rejects anything outside these shapes. `resolve.js` gives `templateOf(project)` (A, a library or custom formula) and `blendTemplateOf(project)` (B or null).

## Rendering

- `public/lib/fusion.js`: `morphWeight(amount, t, T) = amount · (1 − cos 2πt/T) / 2`, `symmetrySpin`, `copies`, `isFused`, and the formula lines (`fusionFormula`, `fusionText`, `signatureLine`).
- `renderer-neon.js` `drawFused`: A and B are each framed into the same box first, then particle k of A is paired with particle k of B (by k/N), and colors move from A's to B's. Overlay draws both; symmetry rotates copies by 2πk/n (+ mirror). 3D interpolates in world space.
- The classic renderer is untouched, which keeps its pixel parity with the prototype.

## Interface

- Inspector group "融合与对称 / Blend and symmetry": add button, A/B slots with swap, change and remove, mode switch, amount, symmetry stepper, mirror switch.
- Pick mode: a banner over the library, cards marked A and B; Escape cancels.
- Highlights keep two maps: one for the video lines and one for the card lines.

## Performance

Morph evaluates two formulas per frame; the slowest library formula took about 6 ms per frame, so fused frames stay near 12 ms on desktop.
