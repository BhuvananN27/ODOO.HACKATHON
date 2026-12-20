# Next Session Notes

The Final Cinematic Production pass is complete, built, tested, and visually verified.

## Completed State
- Production bundle builds cleanly: `npm run build` (0 errors, 9.04s).
- Server & business-rule tests pass: `npm test` (34/34 passed).
- Live captures & WebP fallback stills complete:
  - Before: `tmp/beauty/before/` and `tmp/beauty/look/`
  - After: `tmp/beauty/final/` (15 views across desktop, 1080p, laptop, tablet, mobile, fleet, focus)
  - Public stills: `apps/web/public/{hero,car,scooter,road,school}.webp`
- Recoverable pre-pass backup: `tmp/pre-polish-backup.patch` and `tmp/pre-polish-untracked/`.

## Recommended Next Actions (Optional Follow-Ups)
1. **Optimize aerial / 1080p FPS headroom**: Reduce tree canopy `IcosahedronGeometry(1, 2)` → `IcosahedronGeometry(1, 1)` (or add LOD distance swap) in `apps/web/src/Set.tsx` to lift `.91` aerial (34 FPS) and `0_1920` (30 FPS) closer to 55–60 FPS on RX 6600M `High` tier while preserving silhouette quality.
2. **Code-split Three.js vendor chunk** in `vite.config.ts` (`manualChunks`) to silence Vite's >500 kB chunk warning on `Vehicle-*.js`.
3. **Interactive breakdown visual demo capture**: Capture the live `Car 7` breakdown -> pulsing amber/ember bay -> proposed reassignment -> confirmed reassignment sequence in `Fleet.tsx` and inspect side-by-side.
4. **Hardware / mobile device QA**: Test live scroll feel and WebGL fallback transition on an integrated GPU laptop and physical mobile device.
5. **Commit checkpoint**: Review `git status` and commit the production beauty pass once satisfied (do not delete `tmp/pre-polish-backup.patch` until merged).
