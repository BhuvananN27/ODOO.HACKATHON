# FirstGear vehicle workshop

The two shipped models are local derivatives of [3DAssets.dev's Car Park and Road Vehicle Fleet](https://3dassets.dev/packs/car-park-and-road-vehicle-fleet). The [publisher manifest](https://3dassets.dev/api/v1/packs/car-park-and-road-vehicle-fleet) identifies AI-assisted originals and records [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/) for both files with no attribution required. The originals loaded in Blender 5.2.5. Their reworked versions use metre units, +Y up, +Z forward and centred origins at road level. The shader bindings live in `apps/web/src/Vehicle.tsx`.

| Local GLB under apps/web/public/models | Source by 3DAssets.dev | Triangles | Meshopt bytes |
|---|---|---:|---:|
| compact.glb | [Three-door hatchback](https://3dassets.dev/assets/car-park-and-road-vehicle-fleet-three-door-hatchback-87fedf50) · [original file](https://cdn.3dassets.dev/assets/32493/v1/model.glb) | 26,924 | 461,548 |
| scooter.glb | [Scooter on its stand](https://3dassets.dev/assets/car-park-and-road-vehicle-fleet-scooter-2e680ced) · [original file](https://cdn.3dassets.dev/assets/32538/v1/model.glb) | 10,534 | 201,296 |

## Art decisions and QA

- Compared the [Kenney Car Kit](https://kenney.nl/assets/car-kit) CC0 hatchback, sedan and SUV with the downloaded hatchbacks in Blender Cycles. The Kenney vehicles had short cabins, flat glazing and simpler wheels. [Styloo's scooter](https://styloo.itch.io/scooter) listed a purchase requirement at inspection. No purchases or proprietary assets were used.
- The first WebGL inspection exposed an occluded windshield, panels through the wheels and a detached-looking scooter handlebar. The car now has original lofted bodywork around the donor wheel assemblies, swept arches with inner liners, curved glazing, pillars, mirrors, rolled roof, headlamp and grille assemblies, sill trim and a learner roof board. The scooter retains the source wheels, fork, rack, headlight and mechanical details with a new leg shield, floor, saddle, fairing, mirrors, grips and wheel apron.
- Recalculated normals on lofted parts, welded coincident vertices, applied world transforms, centred pivots on axles and removed unused animations. Distance drives wheel roll. The display model simplifies steering and has opaque tinted windows. The parked fleet uses one cached vertex-coloured trim assembly per vehicle type, shared geometry, simpler paint and blank plates to avoid repeating the hero identifier.
- No image textures in either GLB. Runtime-generated learner sign at 512 × 158, fictional hero plate at 512 × 128, door wordmarks at 768 × 140. The vehicle graphics are original to this project.
- Inspected isolated 1050 × 690 Playwright renders of the front, rear, fleet variant and scooter under the project's studio HDRI. Temporary captures live in `tmp/vehicles`. The root QA log covers assembled scenes.

## Rebuild

The committed GLBs are sufficient to run the application. For model changes, download the two original files linked above into `tmp/vehicles/compact.glb` and `tmp/vehicles/scooter.glb` respectively. Run from the repository root in an isolated Blender background process after installing project dependencies.

```sh
blender -b --factory-startup --disable-autoexec --python art/vehicles/prep.py
node art/vehicles/compress.mjs
```

The second step uses the Meshoptimizer package in the project lockfile. Drei loads the compressed buffers through its bundled decoder. Both models use the same paths before and after compression.

