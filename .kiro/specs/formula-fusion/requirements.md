# Requirements: fusing formulas

Source plan (Chinese): `../ai-compose/plan.zh.md`, section 3 ("融合方式（P0）"). Approved by the owner on 2026-11-30: morph, overlay and symmetry with mirror now; polar wrap later.

## Introduction

Creation used to mean picking one template and moving its sliders. Fusion lets two formulas make one picture, and lets any formula repeat around a circle like a kaleidoscope. It is also the base the AI uses when it combines formulas.

## Requirements

### 1. Two formulas in one picture

**User story:** As a creator, I want to combine two formulas, so that I can make pictures no single template draws.

1. WHEN the person chooses "+ Blend in a second formula" and picks a card THEN the picked formula SHALL become B and the current one A.
2. The fusion modes SHALL be **morph** (each particle travels from its place in A to its place in B and back) and **overlay** (both drawn, each with its own sliders).
3. In morph mode, every clip SHALL start and end on A, and an amount slider SHALL set how far it goes towards B.
4. The person SHALL be able to swap A and B, change B and remove B; every change SHALL be undoable.
5. Sliders SHALL be grouped under "A · name" and "B · name".

### 2. Symmetry

**User story:** As a creator, I want any formula repeated around the centre, so that I can make mandalas and kaleidoscopes.

1. Symmetry SHALL offer off or 3–12 copies, with an optional mirror.
2. The copies SHALL rotate one step per loop so the clip still loops seamlessly.

### 3. Honest formulas

1. WHEN formulas are fused THEN the video SHALL show the fusion formula (P = (1 − s)·A + s·B, s = ½(1 − cos τ), or the rotation for symmetry) followed by A's and B's main formulas.
2. The formula card SHALL show the fuller version, and "Copy full formula" SHALL copy it.
3. Changed numbers SHALL light up on the video and on the card when a slider moves.

### 4. Compatibility

1. Fused projects SHALL save, export (2D and 3D), publish and remix like any other.
2. Old works without fusion fields SHALL open unchanged; `validateProject` SHALL check every fusion field on public writes.
3. The classic style draws one formula, so its fusion controls SHALL be disabled, and a fused project SHALL use the neon style.
4. Explainer mode SHALL be off while formulas are fused.
