# Tasks: fusing formulas

- [x] 1. `public/lib/fusion.js`: modes, symmetry range, morph weight, spin, copies, fusion formula lines in both languages
- [x] 2. Project fields `blend`, `symmetry`, `mirror` in `project.js` (normalize, validate, keep old works valid)
- [x] 3. Renderer: `drawFused` for morph, overlay and symmetry in 2D and 3D; sampling for 3D (`sampleFused`, `dense3D`)
- [x] 4. Studio: pick mode, A/B slots, swap, change, remove, mode, amount, symmetry, mirror; A/B slider groups; highlight maps for video and card
- [x] 5. Classic style: fusion controls disabled; fused projects switch to neon; explainers off while fused
- [x] 6. Community cards and publish names show "A × B"
- [x] 7. Tests: `test/fusion.test.js` (loop seams, morph endpoints, symmetry spin, validation, old works)
- [x] 8. Visual check: `output/redesign/fusion-preview.html` in 2D and 3D; exported an 8 s MP4 of galaxy → heart morph with 4-fold symmetry and checked frames
- [ ] 9. Polar wrap (deferred by the owner)
