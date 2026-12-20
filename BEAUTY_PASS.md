# FirstGear | First light

## Baseline audit

The working tree contained an interrupted merge. The raw snapshot is firstgear-merge-snapshot. The first renderable integration is firstgear-beauty-baseline. Capture conditions and images are in verification/beauty/before.

Keep the bay composition, Car 7 silhouette and dial. The stock car glass reads black, the course sign competes with the heading, and yellow fog obscures the road and rooflines. Strong specular clipping, uniform roads, weak contact at the tyres and a 500-unit shadow far plane reduce separation. Navigation can collide with the heading after a portrait resize. Garage selection, Plan and List must keep working with the same data. Address glazing, contacts, lighting and dressing before final grading.

# FirstGear — Final Cinematic Production Beauty Pass

Checkpoint preserved before edits:
- Branch: `firstgear-integration` (base commit `fa29f2e`, baseline branch `codex/beauty-baseline-fa29f2e`).
- Existing working-tree patch saved to `tmp/pre-polish-backup.patch`; existing untracked files backed up under `tmp/pre-polish-untracked/`.
- Original source GLBs and `apps/web/public/models/{compact,scooter}.glb` preserved without destructive modification.

## What Changed (Visual Evidence Across Identical Camera Positions)

### 1. Hero Vehicle Look-Dev (`Vehicle.tsx`, `Coachwork.ts`)
- Replaced blocky rectangular headlamps with sculpted twin dark-anodized projector pods, chrome bezel rings, lower LED DRL blades, and recessed fog-lamp chrome surrounds.
- Added zero-UV object-space metallic-flake shader perturbation (`420/480` cell scale, gentle `0.011` normal jitter) on `meshPhysicalMaterial` (`metalness: 0.56, roughness: 0.24, clearcoat: 1.0, clearcoatRoughness: 0.065`) so curved amber enamel reads silky and metallic instead of flat mustard or coarse grain.
- Deepened automotive glazing tint with grazing Fresnel specular sheen while preserving RHD cabin readability.
- Enriched RHD cabin: dashboard cowl, instrument binnacle with glowing RPM/KM/H/FUEL dial texture, center screen bezel, chrome vents, gear shifter, handbrake, dual-control passenger instructor brake pedal, twin-post headrests, two-tone bolsters, sun visors, door armrests.
- Added exterior realism: rear wiper, roof antenna mast, rubber magnetic L-sign plinth & gasket, twin chrome exhaust tips, mud flaps, door handle recesses, stamped amber fuel filler flap gap, licence plate mounting screws, ember-painted brake calipers peeking through spoke wheels, dark wheel-well backing disc, and 4 chrome lug nuts.
- Upgraded scooter with chrome headlamp ring, handlebar brake levers, floorboard grip ribs, folded pillion pegs, exhaust tip, and rear plate mount.
- Upgraded parked/fleet cars with `meshPhysicalMaterial` clearcoat enamel and softened tinted glass glare.

### 2. Environment, Botanical Trees & PBR Surfaces (`Textures.ts`, `Set.tsx`, `Street.ts`, `Campus.tsx`)
- Added pure procedural seeded PBR generators (zero external downloads/licences): multi-octave asphalt (`map`, `roughnessMap`, `normalMap` with subtle tar cracks and silica speckle), sealed epoxy workshop concrete, stucco/plaster building finish, monocrystalline PV solar panel texture, road stencils (`P1–P5`, lane arrows, `L` zone, oil patches, speed breaker chevrons, hazard tape), Bay 07 road-signs training poster, and RTO Form Guide noticeboard.
- Upgraded balloon icosahedron trees to multi-tier sculpted Pune trees (root flare, angled trunk, primary branches, layered asymmetrical flattened canopies with vertical warm/cool foliage separation, subtle vertex wind sway, and flowering Gulmohar accents).
- Upgraded planters with multi-stem botanical shrub rosettes and marigold/bougainvillea blossoms; added timber benches with backrests, waste bin, glowing bollard lamps, rainwater downpipes, AC condenser unit, manhole covers, flush storm drain grate, and speed breaker placed cleanly ahead of the zebra crossing.
- Deepened Hero Bay 07 interior: hydraulic two-post lift columns, steel workbench with drawers, pegboard tools, backlit schematic lightboxes, oil drums, coiled yellow air hose, rolling diagnostic cart with cool cyan screen bounce, painted hazard threshold, and drum-clipped rolling shutter slats (fixing the aerial tombstone roof poke-through bug).
- Enriched Pune neighborhood rooftops with varied water tanks (charcoal, blue, cream), stairwell mumties, solar water heaters, satellite dishes, and tilted monocrystalline solar panels on the Academy roof.
- Relocated occluding lamp `[18.2, 10.78]` out of `p=0.56`/`0.81` sightlines, repositioned `04 30 DAYS` sign, added solid rear sign housings, added westbound commuter scooter + 2 parked Academy scooters, and added distant Pune hill silhouettes (`HorizonHills`).

### 3. Lighting, Reflections, Atmosphere & Compositing (`Daybreak.tsx`, `Composer.tsx`, `World.tsx`)
- Upgraded 360° PMREM `ReflectionStage` with dawn horizon ribbons, cool opposite fill, overhead automotive softbox strips, dark asphalt ground bounce, and dedicated `GarageReflectionStage` for the Fleet Garage.
- Switched renderer shadows to `PCFShadowMap` (`shadows="percentage"`) with `shadow-radius` scaling by tier and widened frustum (`[-38, 38]`) covering the whole campus.
- Added cool opposite sky rim directional light, real warm `spotLight` headlights illuminating the textured asphalt/cones/kerb, tapered additive headlight beam cones, fading streetlamp ground pools, and subtle golden Bay 07 doorway `DawnMotes`.
- Added 3-stage Rayleigh/Mie procedural `Sky` dome with drifting sunlit clouds, fading blue-hour stars, solar halo, and `linearOut` switch for double-tonemap-free HDR rendering.
- Added native Three.js `EffectComposer` (`HalfFloatType`, `4× MSAA`, high-threshold `UnrealBloomPass` `threshold: 1.08, strength: 0.19`, split-tone `CinematicGradeShader` + subtle vignette + anti-banding dither, `OutputPass`) toggled cleanly by quality tier.
- Added subtle physics-flavored vehicle motion: braking taillight flare, cornering turn indicators, chassis roll/pitch heave, scooter corner lean, and click-to-flash headlights.

### 4. Fleet Garage, UI, UX & Fallback Stills (`Fleet.tsx`, `Landing.tsx`, `landing.css`, `ops/ops.css`, `quality.ts`)
- Grounded Fleet Garage inside an enclosed workshop with side curbs, back service wall, I-beams, gantry strips, red tool chests, spare tyres, hazard apron, `01–12`/`S1–S6` floor stencils, pulsing ember alert ring on unavailable vehicles, and centered `Focus bay` showroom framing for Car 7.
- Added user-selectable graphics quality tier menu (`Cinematic` / `High` / `Balanced` / `Lite`, persisted in `localStorage`) in the landing footer.
- Fixed `.story` vertical centering conflict with GSAP `translate` by wrapping `<main>` inside a non-animated `.story-anchor` flex container.
- Preserved Enquiry form draft inputs across chapter changes.
- Generated all 5 missing WebP stills (`hero.webp`, `car.webp`, `scooter.webp`, `road.webp`, `school.webp`) directly from the live upgraded 3D renders, resolving the blank mobile screen.
- Refined `.shade` scrim, nav indicator, button transitions, clock badge contrast, and Ops panel shadows.
- Re-framed `p=0.705` so `RTO · PUNE` sits fully uncropped below the header nav.

## Visual Inspection Captures
- Before: `tmp/beauty/before/` & `tmp/beauty/look/`
- After: `tmp/beauty/final/` (`0`, `.08`, `.245`, `.245scooter`, `.485`, `.56`, `.705`, `.91`, `0_1920`, `0_1536`, `0_1366`, `0_768`, `0_390`, `fleet`, `focus`).
