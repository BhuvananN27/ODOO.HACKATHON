# Asset register

See ASSETS-VEHICLES.md for vehicle sources. Workshop, signage, architecture, road, markings, props and interface graphics are original project work unless indicated. Do not distribute the supplied reference PDFs as site assets.

The eight WebP backgrounds in apps/web/public are 1600 × 1000 Chrome renders of the project scene. Regenerate with node art/render.mjs while the dev server is running. No external photography. The workshop plan SVGs are original. Inter Tight, JetBrains Mono and Bricolage Grotesque are supplied locally via Fontsource under SIL OFL 1.1. See apps/web/public/credits.

Six additional course-specific road and RTO frames preserve vehicle choice on the lightweight route, bringing the total to fourteen. The existing studio.hdr matches the publisher manifest for [Studio Small 02](https://polyhaven.com/a/studio_small_02), 1K HDR, [Poly Haven CC0](https://polyhaven.com/license), 1,701,272 bytes. Confirmed against [file metadata](https://api.polyhaven.com/files/studio_small_02).

## Live map library & basemap attribution
- `leaflet` `1.9.4` (BSD-2-Clause) and `@types/leaflet` (MIT) installed at root for real-world interactive maps and live browser geolocation without WebGL or API keys (`apps/web/src/ops/LiveRouteMap.tsx`).
- Basemap raster tiles served from OpenStreetMap (`tile.openstreetmap.org`, ODbL) with a CSS dark-theme filter on `.leaflet-tile-pane` only so pins and routes retain full colour. Attribution (`© OpenStreetMap contributors`) is displayed inline on the map widget.
