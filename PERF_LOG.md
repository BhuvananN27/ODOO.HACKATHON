# Performance evidence

Targets in SPEC.md are goals. Record renderer and viewport with each measurement.

A · Playwright headless Chrome 1440 × 900, live opening frame sample via canvas data-perf, 20 fps / 51 calls / 476,486 triangles / DPR 1. Load on this machine varied substantially during installation.

B–E · 1600 × 1000 headless Chrome on this laptop, DPR 1, scene capture sampler. Course 43 calls / 124,074 triangles / 21–24 fps, scooter 26 / 107,496 / 27, bend 55 / 179,512 / 21, road 60 / 203,304 / 21, aerial 112 / 263,310 / 23. First movement had a 5 fps sample including idle/startup. Values reflect the last sampling interval during capture, not a sustained benchmark. Opening and garage use demand rendering. The sample interval includes idle frames and caps delta, so do not extrapolate to hardware targets.
