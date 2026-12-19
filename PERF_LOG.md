# Performance evidence

Targets in SPEC.md are goals. Record renderer and viewport with each measurement.

A · Playwright headless Chrome 1440 × 900, live opening frame sample via canvas data-perf, 20 fps / 51 calls / 476,486 triangles / DPR 1. Load on this machine varied substantially during installation.

B–E · 1600 × 1000 headless Chrome on this laptop, DPR 1, scene capture sampler. Course 43 calls / 124,074 triangles / 21–24 fps, scooter 26 / 107,496 / 27, bend 55 / 179,512 / 21, road 60 / 203,304 / 21, aerial 112 / 263,310 / 23. First movement had a 5 fps sample including idle/startup. Values reflect the last sampling interval during capture, not a sustained benchmark. Opening and garage use demand rendering. The sample interval includes idle frames and caps delta, so do not extrapolate to hardware targets.

F · Initial local production trace in Chrome using PerformanceObserver and Resource Timing. 390 phone still LCP 1,216 ms / CLS 0.00232 / 464,113 resource bytes. Live 1440 desktop on Intel UHD via D3D11 LCP 1,288 ms / CLS 0.00234 / 2,607,140 bytes. 768 tablet still 816 ms / 0.00180 / 464,113 bytes. Single cold local samples during capture, before final crop adjustments. No throttle, no field percentiles. The first tour harness stopped during tablet selection. See final metrics for the repeat.

## Final local production tour

Chrome · Windows · Intel UHD via ANGLE D3D11 for the live scene. PerformanceObserver at the opening screen and resource transfer bytes excluding the HTML document. One sample per viewport. Includes concurrent activity on this laptop. The test uses desktop Chrome viewport emulation. These are not measured on physical phones.

| Width | Path | LCP ms | CLS | Resource bytes |
| ---: | --- | ---: | ---: | ---: |
| 390 | phone still | 1024 | 0.00231 | 464428 |
| 1440 | live | 1224 | 0.00230 | 2607472 |
| 768 | tablet still | 652 | 0.00180 | 464428 |
| 1366 | reduced motion | 1116 | 0.00279 | 464428 |
| 1920 | WebGL disabled | 2828 | 0.00180 | 464428 |

1920 missed the 2.5 s LCP target in this run. Scene capture also missed 60 fps. No sustained FPS, INP, GPU memory or Lighthouse score is claimed. art/tour.mjs writes the raw readings to verification/after/metrics.json. Fourteen local WebPs total 1,975,382 bytes. Only the opening poster is preloaded. The 1.70 MB HDR is the biggest single live asset. Initial JS 129.99 kB gzip, operations 21.63 kB and optional shared vehicle/Three code 277.29 kB. Vite warns on the latter chunk at 1,000.47 kB minified. Prioritise profiling shadow cost and GPU texture use on the presentation laptop before expanding this scene.

Final npm build after calendar CSS polish · entry 130.00 kB gzip, Ops 21.62 kB, shared optional 3D 277.29 kB, 2,324 modules transformed. Vite build stage 50.65 seconds.
