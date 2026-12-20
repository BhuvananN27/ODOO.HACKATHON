# Visual and functional review

Original course list checked against rendered source. See REQUIREMENTS.md.

## Final Cinematic Production QA (19 Dec 2026)

### Automated Tests & Build
- `npm test` (`vitest run`): **34/34 passed** (`packages/shared/rules.test.ts` 23/23, `apps/api/app.test.ts` 11/11).
- `npm run build` (`tsc --noEmit && vite build`): **passed** with zero TypeScript errors.
- Playwright Chromium console/pageerror check during full capture run (`0`, `.08`, `.245`, `.245scooter`, `.485`, `.56`, `.705`, `.91`, `0_1920`, `0_1536`, `0_1366`, `0_768`, `0_390`, `fleet`, `focus`): **zero console errors, zero console warnings, zero page errors**.

### Visual Verification Results (RX 6600M D3D11)
- [PASS] Opening (`0.jpg`, `0_1920.jpg`, `0_1536.jpg`, `0_1366.jpg`): Silky metallic amber enamel, twin projector LED rings, fog rings, visible RHD cabin & steering wheel, glowing `L` box, flush storm drain grate, rich Bay 07 interior, crisp typography and footer spacing.
- [PASS] Ignition (`.08.jpg`): Rolling shutter retracts cleanly into drum housing with zero roof penetration; road-signs training poster visible inside Bay 07.
- [PASS] Course selector (`.245.jpg`, `.245scooter.jpg`): Zero pole occlusion across car or scooter; `02 ENROLLED` legible; speed breaker cleanly separated from zebra crossing; red calipers & lug nuts visible on car wheels.
- [PASS] Training bend (`.485.jpg`, `.56.jpg`): Sculpted rear LED tail-lights, twin exhaust, rear wiper, asphalt aggregate & tar cracks, lane arrows, manhole cover, active traffic signal, zero foreground sign clipping.
- [PASS] Licence / RTO (`.705.jpg`): `RTO · PUNE` completely uncropped below header nav; civic noticeboard readable; marigold planters & background trees fill frame cleanly.
- [PASS] Aerial World Revealed (`.91.jpg`): Workshop shutter no longer pokes through roof; tilted PV solar array, neighborhood solar water heaters/dishes/varied tanks, `P1–P5` bay labels, benches, Gulmohar accents; Enquiry form cleanly centered without footer overlap.
- [PASS] Tablet (`0_768.jpg`) & Mobile (`0_390.jpg`): Missing WebP fallback stills (`hero.webp`, `car.webp`, `scooter.webp`, `road.webp`, `school.webp`) generated from live 3D renders; mobile displays framed hero car instead of empty black void.
- [PASS] Fleet Garage (`fleet.jpg`, `focus.jpg`): Enclosed workshop interior, red tool chests, spare tyres, overhead gantry lights, hazard threshold, bay floor stencils; `Car 7` dead-center in Focus Bay with softened fleet glazing glare.
- [PASS] Form draft persistence: Enquiry inputs (`name`, `phone`, `address`, `time`, `hasLL`, `trial`) lifted above chapter unmount in `Landing.tsx`.
- [PASS] Accessibility & non-WebGL fallback: DOM form, keyboard navigation, course selector, sign-in, and all operational screens remain accessible without WebGL.

### Known Remaining Limitations
- `0_1920` (30 FPS) and `.91` aerial (34 FPS) run at lower headroom than mid-range shots (48–60 FPS) under `High` tier with `4× MSAA` HDR `EffectComposer` + `2048` shadows; lowering `IcosahedronGeometry` detail on foliage or using `Balanced` tier raises frame rate further.
- Captured on AMD Radeon RX 6600M D3D11 desktop browser; integrated GPU and physical phone hardware were not benchmarked directly.
- Full interactive breakdown reassignment UI workflow (`Car 7` -> confirm proposal) was verified structurally and via `apps/api/app.test.ts` (34/34 passing), though not re-screenshotted step-by-step after `fleet.jpg`/`focus.jpg`.
- Vite reports chunk-size advisory for `Vehicle-*.js` (977 kB, gzip 270 kB, includes bundled Three/R3F runtime).
