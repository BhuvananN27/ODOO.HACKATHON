# FirstGear course selector

Open [the local tour](http://127.0.0.1:5196/) and choose Courses. The scope is stage 1 of the existing tour. The checkpoint is `codex/before-course-selector-85c7863`. The four native radio inputs use the existing course list and the same Zustand gear value as the vehicle, enquiry and signup. The gate is an optional pointer control. Only the knob claims touch drags. The selected row and the enquiry button remain available if canvas drawing fails.

[Before](before.jpg) · [Two-Wheeler](1.jpg) · [Car Learner](2.jpg) · [Car + Licence](3.jpg) · [Refresher](R.jpg) · [Tablet](tablet.jpg) · [Phone](phone.jpg) · [Browser recording](shifts.webp)

## Design and implementation

The [F355 console detail](https://www.bavariamotors.be/en/car/1250-ferrari-f355-spider-rosso-corsa-manual-original-paint/download#page=11) suggested long parallel slots and a round grip. The [Countach interior](https://www.lambocars.com/lamborghini-countach-edizione-oro-at-auction/) inspired a narrow warm trim line. The [Huayra mechanism study](https://www.cardesignnews.com/cars/pagani-huayra-exposed-shift-mechanism-2012/453934) informed the exposed shaft and short engagement movement. These were visual references only. The design uses original procedural geometry, the existing FirstGear colours and mark, existing typefaces, Lucide icons and the site's optional click. There are no new package, image, model, recording or font licences.

The fixed view uses an orthographic projection onto a Canvas 2D surface. The gate plate is drawn once with layered bevels, recessed channel walls, seeded machining strokes and socket screws. The pivot is 490 model units below the plane. A 667-unit lever projects through the current point on the H. A cached sphere normal table shades the moving cap, enamel band and studio highlights. The chrome shaft, badge and shadow use the projected pose. The mechanism is designed for this viewpoint and does not support free camera rotation.

A same-rail shift takes about 327 ms, a full H crossing about 565 ms. Each has a 68 ms end-stop interval. Retargeting starts at the current position. Pointer cancellation returns to the authoritative selection. Reduced motion skips the automatic movement.

## Reproduction

Run `npm test` and `npm run build` from the root on Node 24. With the local in-memory preview running, run `node art/check-selector.mjs` and `node art/record-selector.mjs` separately. Override `TOUR_URL` for a different local preview. Both default to port 5196 and write to tmp/selector. The animated WebP uses actual Chrome compositor frames. It is separate from the app bundle.
