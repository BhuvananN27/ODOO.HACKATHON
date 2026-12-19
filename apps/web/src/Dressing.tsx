import { useMemo } from "react";
import { Kit, Parts, cream, ink, metal, rubber, yellow } from "./Set";

const steel = "#9ba9ac",
  aluminium = "#c7cdcc",
  soil = "#443e31",
  stone = "#c0b39c";

// Bay 06 is directly behind the learner car. Detail the edges of that shutter
// and keep its middle clear so the roof board stays easy to read.
function garage() {
  const k = new Kit(),
    b = k.box;
  for (const x of [-5.08, 5.08]) {
    b(x, 0.08, -2.195, 4.61, 0.12, 0.08, rubber);
    for (const side of [-1, 1]) {
      const edge = x + side * 2.23;
      b(edge, 1.62, -2.17, 0.125, 3.23, 0.115, ink);
      b(edge - side * 0.062, 1.62, -2.139, 0.025, 3.23, 0.044, steel);
      for (const y of [0.25, 1.12, 2.1, 3])
        b(edge, y, -2.104, 0.042, 0.042, 0.019, aluminium);
      const grip = x + side * 1.32;
      b(grip, 0.44, -2.191, 0.47, 0.16, 0.057, rubber);
      b(grip, 0.45, -2.142, 0.36, 0.045, 0.057, steel);
      b(x + side * 1.86, 0.944, -2.195, 0.18, 0.082, 0.053, cream);
    }
  }
  b(-5.08, 2, -2.227, 1.58, 1.19, 0.029, rubber);
  for (const dx of [-0.75, 0.75]) {
    b(-5.08 + dx, 2, -2.197, 0.037, 1.13, 0.036, metal);
    for (const y of [1.47, 2.53])
      b(-5.08 + dx, y, -2.17, 0.041, 0.04, 0.023, steel);
  }
  for (const y of [1.44, 2.56]) b(-5.08, y, -2.197, 1.51, 0.032, 0.036, metal);

  // Mast switches, task lamp guards and short drain runs at the shutter sills.
  for (const x of [-2.55, 2.55]) {
    const side = Math.sign(x);
    b(x, 1.54, -1.76, 0.21, 0.34, 0.116, rubber);
    for (const dy of [-0.06, 0.06])
      b(
        x,
        1.54 + dy,
        -1.696,
        0.102,
        0.079,
        0.04,
        dy > 0 ? "#59a186" : "#cf5036",
      );
    b(x + side * 0.166, 2.3, -1.768, 0.033, 1.8, 0.04, steel);
    for (const y of [1.77, 2.36, 3.09])
      b(x + side * 0.166, y, -1.747, 0.072, 0.038, 0.06, ink);
    b(x, 2.99, -1.647, 0.36, 0.055, 0.338, rubber);
    for (const y of [2.708, 2.82]) b(x, y, -1.572, 0.268, 0.013, 0.015, ink);
    b(side * 3.83, 0.011, -1.475, 1.52, 0.018, 0.34, ink);
    for (let j = -6; j <= 6; j++)
      b(side * 3.83 + j * 0.111, 0.027, -1.475, 0.04, 0.017, 0.315, metal);
  }

  // Graduated spanners hung on a recessed rail, in the gap above the red chest.
  b(-2.31, 2.082, -4.437, 0.117, 1.15, 2.582, ink);
  b(-2.244, 2.082, -4.437, 0.042, 1.016, 2.452, "#414f59");
  b(-2.201, 2.363, -4.442, 0.073, 0.082, 2.312, rubber);
  b(-2.201, 1.655, -4.442, 0.073, 0.047, 2.312, metal);
  for (let i = 0; i < 7; i++) {
    const z = -3.492 - 0.194 * i,
      h = 0.277 + 0.042 * i;
    b(-2.153, 2.365, z, 0.065, 0.052, 0.056, steel);
    b(-2.157, 2.307 - h / 2, z, 0.039, h, 0.051, steel);
    b(-2.157, 2.308, z, 0.048, 0.056, 0.123, aluminium);
    b(-2.157, 2.306 - h, z, 0.052, 0.087, 0.11, aluminium);
    for (const side of [-1, 1])
      b(-2.155, 2.362, z + side * 0.041, 0.042, 0.091, 0.039, aluminium);
  }
  for (const z of [-5.387, -5.21, -5.033]) {
    b(-2.153, 2.168, z, 0.039, 0.411, 0.04, steel);
    b(-2.153, 1.934, z, 0.086, 0.234, 0.083, z === -5.21 ? yellow : "#ca4d25");
  }
  // Visible as the door lifts. A slatted service wall with two shelf lines,
  // toolbox and fire cylinder tucked to one side of the working aisle.
  b(-1.46, 1.49, -7.62, 1.65, 1.13, 0.13, ink);
  for (const y of [1, 1.52]) b(-1.46, y, -7.433, 1.7, 0.065, 0.388, metal);
  for (let i = 0; i < 5; i++) {
    const x = -2 + i * 0.25,
      h = i % 2 ? 0.29 : 0.355;
    k.rod(x, 1.555 + h / 2, -7.44, 0.085, h, i % 2 ? "#ad4325" : steel);
    k.rod(x, 1.57 + h, -7.44, 0.046, 0.055, rubber);
  }
  b(-1.78, 1.186, -7.4, 0.69, 0.298, 0.28, "#964223");
  b(-1.78, 1.208, -7.25, 0.69, 0.051, 0.032, rubber);
  const x = -2.14;
  k.rod(x, 0.822, -2.84, 0.134, 0.69, "#c8311d");
  k.rod(x, 0.8, -2.84, 0.136, 0.21, cream);
  k.rod(x, 1.184, -2.84, 0.082, 0.1, ink);
  b(x, 1.258, -2.84, 0.259, 0.05, 0.07, rubber, 0, 0.12);
  b(-2.27, 0.785, -2.84, 0.18, 0.487, 0.18, rubber);

  // Low roof ribs break up the long flat silhouette in the final crane shot.
  for (let i = -15; i <= 15; i++)
    b(i * 0.52, 4.332, -5, 0.043, 0.056, 6.24, steel);
  for (const z of [-7.98, -2.01]) b(0, 4.378, z, 16.27, 0.12, 0.121, ink);
  for (const x of [-6.31, 5.9]) {
    b(x, 4.43, -6.38, 1.91, 0.182, 1.59, ink);
    b(x, 4.647, -6.38, 1.73, 0.34, 1.37, metal);
    for (let j = -3; j <= 3; j++)
      b(x + j * 0.218, 4.838, -6.38, 0.126, 0.061, 1.21, rubber);
  }
  return k;
}

export function WorkshopDressing() {
  const kit = useMemo(garage, []);
  return <Parts kit={kit} distant />;
}

// Group foliage around the existing tree trunks. Alternate warm tips and
// deep green undersides without placing any plants in pedestrian paths.
function plant(
  k: Kit,
  x: number,
  y: number,
  z: number,
  s: number,
  flowers = false,
) {
  const phase = x * 1.7 + z;
  const palette = ["#375840", "#607c35", "#91a742", "#527044"];
  k.leaves.push([
    x,
    y + s * 0.19,
    z,
    s * 0.97,
    s * 0.34,
    s * 0.88,
    palette[0],
    phase,
  ]);
  for (let i = 0; i < 3; i++) {
    const angle = phase + (i * Math.PI * 2) / 3;
    const dx = s * 0.54 * Math.sin(angle),
      dz = s * 0.54 * Math.cos(angle);
    const height = s * (0.5 + 0.18 * Math.cos(angle * 3));
    k.leaves.push([
      x + dx,
      y + height * 0.77,
      z + dz,
      s * 0.34,
      height,
      s * 0.37,
      palette[1 + (i % 3)],
      angle,
      0.58,
    ]);
    if (flowers && i < 2)
      k.leaves.push([
        x + dx,
        y + height * 1.51,
        z + dz,
        s * 0.18,
        s * 0.15,
        s * 0.185,
        i === 1 ? "#ef6636" : "#ffb735",
        angle,
      ]);
  }
}
function gardens(k: Kit) {
  const b = k.box;
  // Flanked walk to the academy and recessed planting strips.
  for (let i = 0; i < 17; i++) {
    const z = -0.32 + i * 1.18;
    b(-5.511, 0.191, z, 0.815, 0.08, 1.157, i % 3 ? "#b6ac99" : "#aca391");
  }
  for (const [z, n] of [
    [2.5, 6],
    [10.45, 4],
    [15.53, 7],
  ]) {
    const d = n * 0.7;
    b(-6.301, 0.289, z, 0.82, 0.189, d, stone);
    b(-6.301, 0.391, z, 0.703, 0.043, d - 0.126, soil);
    for (let j = 0; j < n; j++)
      plant(
        k,
        -6.32,
        0.405,
        z + (j - (n - 1) * 0.5) * 0.68,
        0.32 + 0.035 * Math.cos(j * 2.7 + z),
        j % 3 === 1,
      );
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 0.697;
    plant(
      k,
      11.25 + 1.46 * Math.cos(a),
      0.485,
      8.15 + 1.46 * Math.sin(a),
      0.448 + 0.08 * Math.sin(i),
      i % 2 === 0,
    );
  }
  for (const x of [8.24, 10.28, 21.78, 23.76]) {
    b(x, 0.294, -10.14, 1.97, 0.314, 1.32, stone);
    b(x, 0.453, -10.14, 1.845, 0.04, 1.182, soil);
    for (let i = -1; i <= 1; i++)
      plant(k, x + i * 0.54, 0.456, -9.91, 0.378, i === 0);
  }
  for (const x of [-6, 1.7, 7.45, 16, 20.4, 24.27])
    plant(k, x, 0.14, 23.19, 0.64 + 0.21 * Math.sin(x));
  for (const z of [-4, 2, 6, 9, 13.84, 18])
    plant(k, 28.55, 0.146, z, 0.73 + 0.19 * Math.cos(z));
}

// Matching brushed frames at both ends of the journey. Entrances face
// perpendicular directions so build in door-local coordinates.
function entrance(k: Kit, x: number, z: number, academy: boolean) {
  const angle = academy ? Math.PI / 2 : 0;
  function panel(
    dx: number,
    y: number,
    dz: number,
    w: number,
    h: number,
    d: number,
    c: string,
  ) {
    k.box(
      x + (academy ? dz : dx),
      y,
      z + (academy ? -dx : dz),
      w,
      h,
      d,
      c,
      angle,
    );
  }
  panel(0, 0.256, 0.17, 2.88, 0.09, 0.65, stone);
  panel(0, 0.308, 0.21, 1.86, 0.025, 0.52, ink);
  panel(0, 2.345, 0.02, 2.55, 0.115, 0.12, steel);
  panel(0, 1.274, 0.027, 0.103, 2.17, 0.105, steel);
  for (const i of [-1, 1]) {
    panel(i * 1.21, 1.274, 0.021, 0.097, 2.17, 0.115, steel);
    panel(i * 0.61, 0.411, 0.032, 1.14, 0.225, 0.092, metal);
    panel(i * 0.61, 1.208, 0.046, 1.14, 0.076, 0.036, cream);
    panel(i * 0.61, 2.068, 0.033, 1.14, 0.075, 0.073, metal);
    panel(i * 0.171, 1.303, 0.107, 0.048, 0.536, 0.059, aluminium);
    panel(i * 0.62, 2.44, 0.063, 0.97, 0.079, 0.105, rubber);
  }
  // Posted timetable behind glass.
  panel(-0.676, 1.697, 0.047, 0.368, 0.407, 0.03, cream);
  panel(
    -0.676,
    1.802,
    0.068,
    0.368,
    0.097,
    0.018,
    academy ? yellow : "#cb623f",
  );
  for (let n = 0; n < 3; n++)
    panel(-0.676, 1.733 - 0.053 * n, 0.07, 0.265, 0.02, 0.02, metal);
}

function buildings(k: Kit) {
  const b = k.box;
  entrance(k, -6.46, 7, true);
  entrance(k, 16, -9.98, false);
  b(-6.322, 0.219, 7, 0.816, 0.097, 2.9, stone);
  b(-5.847, 2.604, 7, 0.11, 0.082, 4.39, ink);
  for (const side of [-1, 1]) {
    const z = 7 + side * 1.49;
    b(-6.618, 1.382, z, 0.077, 2.41, 0.126, metal);
    b(-6.579, 1.382, z, 0.055, 2.4, 0.051, yellow);
    b(-6.586, 3.83, 7 + side * 1.735, 0.065, 1.41, 0.058, yellow);
    b(-6.301, 2.575, 7 + side * 0.86, 0.118, 0.106, 0.916, cream);
    b(-6.88, 5.426, 7 + side * 1.318, 0.625, 1.254, 0.082, metal);
    b(16 + side * 2, 0.468, -8.54, 0.356, 0.508, 0.356, "#b75c3f");
    b(16 + side * 2, 1.031, -8.54, 0.215, 0.686, 0.215, stone);
    b(16 + side * 2.965, 0.489, -10.177, 2.49, 0.598, 0.446, "#ad7654");
    b(16 + side * 2.965, 0.807, -10.178, 2.61, 0.082, 0.51, stone);
    b(16 + side * 3.78, 1.483, -10.196, 0.069, 1.44, 0.087, steel);
    b(16 + side * 1.005, 2.431, -9.136, 1.45, 0.066, 0.132, cream);
  }
  // Waiting bench to the west of the RTO entrance.
  for (const x of [12.01, 13.37]) {
    b(x, 0.438, -9.105, 0.093, 0.48, 0.49, ink);
    b(x, 0.824, -9.302, 0.091, 0.671, 0.088, ink);
  }
  for (let i = 0; i < 3; i++) {
    b(12.69, 0.702, -9.238 + i * 0.163, 1.844, 0.082, 0.142, "#9f6646");
    b(12.69, 0.838 + i * 0.138, -9.234, 1.844, 0.115, 0.064, "#9f6646");
  }
  for (let i = 0; i < 16; i++) {
    b(
      8.216 + i * 1.16,
      0.192,
      -9.11,
      1.14,
      0.09,
      1.99,
      i % 3 ? "#bfb39f" : "#b4a799",
    );
  }
  for (const x of [11.18, 13.54, 18.44, 20.81]) {
    k.rod(x, 0.56, -8.321, 0.092, 0.683, ink);
    k.rod(x, 0.796, -8.321, 0.096, 0.092, yellow);
    k.rod(x, 0.29, -8.321, 0.141, 0.14, metal);
  }
  // Fascia and parapets read from the final overhead position.
  for (const [x, z, w, d] of [
    [-12, 7, 9, 9],
    [16, -13.4, 12, 6],
  ]) {
    for (const i of [-1, 1]) {
      b(x + i * (w / 2 - 0.07), 6.396, z, 0.14, 0.244, d, stone);
      b(x, 6.396, z + i * (d / 2 - 0.07), w - 0.28, 0.244, 0.14, stone);
    }
    for (const y of [7.403, 8.144])
      k.rod(x + w * 0.25, y, z - 1, 0.862, 0.093, metal);
  }
}

function road(k: Kit) {
  const b = k.box;
  // Continue the dashed separators through the two practice bends.
  for (const [cx, cz, rx, rz, count] of [
    [3.35, 12.93, -4.81, 4.81, 2],
    [17.3, 11, 7.26, 6.74, 3],
  ]) {
    for (let i = 1; i <= count; i++) {
      const a = (i * Math.PI) / (2 * (count + 1));
      const x = cx + rx * Math.sin(a);
      const z = cz + rz * Math.cos(a);
      b(x, 0.012, z, 1.14, 0.012, 0.11, cream, a * Math.sign(rx));
    }
  }
  function stud(x: number, z: number, yaw = 0) {
    b(x, 0.016, z, 0.118, 0.031, 0.157, rubber, yaw);
    b(x, 0.034, z, 0.096, 0.031, 0.126, yellow, yaw);
  }
  for (let i = 0; i < 6; i++) {
    for (const x of [-4.639, 3.512]) stud(x, 3.728 + i * 1.366);
    for (const z of [11.847, 20.078]) stud(4.438 + i * 2.78, z, Math.PI / 2);
    for (const x of [19.273, 27.091]) stud(x, 1.157 + i * 1.966);
  }
  for (const [x, z] of [
    [-4.465, 1.478],
    [-4.463, 13.03],
    [3.398, 7.442],
    [26.79, 2.403],
    [26.808, 10.197],
    [19.5, 8.566],
  ]) {
    b(x, 0.024, z, 0.472, 0.024, 0.828, metal);
    b(x, 0.038, z, 0.397, 0.014, 0.754, rubber);
    for (let j = -3; j <= 3; j++)
      b(x, 0.052, z + j * 0.101, 0.407, 0.018, 0.039, metal);
  }
  for (let i = 0; i < 5; i++) {
    const x = 6.15 + i * 2.55;
    b(x, 0.257, 1.477, 1.687, 0.114, 0.183, rubber);
    for (const n of [-1, 1])
      b(x + n * 0.485, 0.267, 1.479, 0.295, 0.131, 0.188, yellow);
  }
  // Guardrails bracketing the crossing and pedestrian waiting area.
  for (const [x, z, n] of [
    [-5.27, 16.36, 4],
    [27.761, 7.2, 5],
    [27.761, -3.54, 2],
  ]) {
    for (let i = 0; i <= n; i++) {
      const at = z + (i - n / 2) * 1.392;
      b(x, 0.608, at, 0.089, 0.903, 0.088, ink);
      b(x, 0.996, at, 0.101, 0.102, 0.101, yellow);
    }
    for (const y of [0.592, 0.925]) b(x, y, z, 0.064, 0.055, n * 1.392, steel);
  }
}

function campus() {
  const k = new Kit();
  buildings(k);
  gardens(k);
  road(k);
  return k;
}

export function CampusDressing() {
  const kit = useMemo(campus, []);
  return <Parts kit={kit} distant />;
}
