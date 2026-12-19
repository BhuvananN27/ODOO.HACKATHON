import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import {
  Kit,
  Parts,
  Sign,
  Soft,
  ink,
  yellow,
  cream,
  metal,
  rubber,
} from "./Set";
import Vehicle from "./Vehicle";
const curb = "#ded7bd",
  grass = "#87965d",
  pave = "#a59c8f";
const stops: [number, number, string, number][] = [
  [-4.8, 3, "01  ENQUIRY", 1.42],
  [-4.8, 10.2, "02  ENROLLED", 1.42],
  [4, 20.7, "03  LEARNER", Math.PI],
  [14, 20.7, "04  30 DAYS", Math.PI],
  [27.85, 9, "05  TEST", -1.45],
  [25.8, -6.4, "06  LICENCE", -0.94],
];
function campus() {
  const k = new Kit(),
    b = k.box;
  function building(
    x: number,
    z: number,
    w: number,
    d: number,
    floors: number,
    paint: string,
    trim: string,
    front = true,
  ) {
    const h = 3 * floors;
    b(x, h * 0.5, z, w, h, d, paint);
    for (let f = 0; f < floors; f++) {
      let base = f * 3;
      b(x, base + 2.86, z, w + 0.46, 0.26, d + 0.48, trim);
      for (let v of [-1, 1])
        for (let n = 0; n < Math.floor(w / 2); n++) {
          let cx = x - w / 2 + 1 + n * 2;
          b(cx, base + 1.52, z + (v * d) / 2, 1.54, 1.65, 0.18, ink);
          b(
            cx,
            base + 1.53,
            z + v * (d / 2 + 0.12),
            1.38,
            1.5,
            0.05,
            (n + f * 2) % 5 ? "#466077" : "#ffc36c",
          );
          b(cx, base + 1.53, z + v * (d / 2 + 0.16), 0.06, 1.5, 0.06, metal);
          b(cx, base + 2.36, z + v * (d / 2 + 0.22), 1.69, 0.1, 0.54, trim);
        }
      for (let v of [-1, 1])
        for (let n = 0; n < Math.floor(d / 2); n++) {
          let cz = z - d / 2 + 1 + n * 2;
          b(x + (v * w) / 2, base + 1.55, cz, 0.17, 1.56, 1.41, ink);
          b(
            x + v * (w / 2 + 0.13),
            base + 1.52,
            cz,
            0.12,
            1.38,
            1.26,
            n % 4 ? "#385267" : "#ffc370",
          );
          b(x + v * (w / 2 + 0.22), base + 2.35, cz, 0.71, 0.12, 1.66, trim);
        }
    }
    b(x, h + 0.16, z, w, 0.24, d, paint);
    b(x + w * 0.25, h + 0.63, z - 1, w * 0.28, 1.05, d * 0.49, paint);
    k.rod(x + w * 0.25, h + 1.83, z - 1, 0.83, 1.38, rubber);
    k.rod(x + w * 0.25, h + 2.5, z - 1, 0.89, 0.12, metal);
    if (front) {
      b(x, 1.21, z + d / 2 + 0.22, 2.85, 2.52, 0.24, ink);
      b(x, 1.25, z + d / 2 + 0.37, 2.42, 2.17, 0.08, "#73969f");
      b(x, 1.22, z + d / 2 + 0.46, 0.12, 2.36, 0.1, cream);
      b(x, 2.58, z + d / 2 + 0.98, 4.89, 0.26, 2.28, trim);
      for (let dx of [-2, 2])
        b(x + dx, 1.31, z + d / 2 + 1.86, 0.16, 2.64, 0.16, cream);
    }
  }
  // FirstGear academy and transport office flank the training loop.
  building(-12, 7, 9, 9, 2, "#d9cdae", yellow, false);
  b(-7.16, 3, 7, 1.03, 6.6, 3.4, ink);
  b(-6.9, 2.73, 7, 2.17, 0.24, 4.4, yellow);
  b(-6.58, 1.33, 7, 0.23, 2.63, 2.53, "#54707d");
  building(16, -13.4, 12, 6, 2, "#dfc6a4", "#aa543b");
  b(16, 4.4, -10.03, 8.3, 1.65, 0.58, ink);
  for (let i = 0; i < 5; i++) {
    building(
      -23,
      -14 + i * 10,
      8,
      7,
      2 + (i % 3),
      ["#c68553", "#bbb296", "#c79587"][i % 3],
      cream,
      false,
    );
    building(
      35,
      -14 + i * 11,
      9,
      8,
      2 + ((i + 1) % 3),
      ["#c39c71", "#d1a797", "#d8c58d"][i % 3],
      cream,
      false,
    );
    building(
      -14 + i * 10,
      -27,
      8,
      7,
      3 + (i % 4),
      i % 2 ? "#c39472" : "#d6b8a0",
      cream,
      false,
    );
  }
  b(-13, 0.077, 5, 16, 0.154, 32, pave);
  b(-13, 0.176, 7, 14, 0.12, 14, grass);
  b(33, 0.08, 6, 11, 0.16, 43, grass);
  b(5, 0.078, -18, 50, 0.156, 19, pave);
  b(11, 0.074, 25, 50, 0.148, 9, grass);
  b(11.45, 0.08, 6, 15, 0.16, 11, pave);
  b(11.42, 0.177, 6, 14.08, 0.042, 10.2, "#797b7c");
  // Painted two-way straights, crossings, parking stalls and island.
  for (let i = 0; i < 32; i++) {
    const c = i % 2 ? cream : ink;
    b(-4.94, 0.125, -0.65 + i * 0.64, 0.29, 0.25, 0.62, c);
    b(27.44, 0.12, -5 + i * 0.83, 0.29, 0.24, 0.81, c);
    b(-2 + i * 0.94, 0.12, 20.48, 0.92, 0.24, 0.29, c);
    b(4.12 + i * 0.46, 0.166, 11.48, 0.45, 0.18, 0.23, c);
    b(4.12 + i * 0.46, 0.166, 0.66, 0.45, 0.18, 0.23, c);
    b(4, 0.14, 0.76 + i * 0.331, 0.22, 0.23, 0.321, c);
    b(18.86, 0.14, 0.76 + i * 0.331, 0.22, 0.23, 0.321, c);
  }
  for (let i = 0; i < 6; i++) {
    b(-1.46, 0.011, 3.48 + i * 1.84, 0.106, 0.012, 1.01, cream);
    b(3.35 + i * 2.79, 0.012, 17.74, 1.24, 0.012, 0.11, cream);
    b(24.56, 0.012, 11 - i * 2.67, 0.11, 0.012, 1.21, cream);
    b(4.87 + i * 2.55, 0.212, 3.49, 0.112, 0.018, 4.65, cream);
    k.cone(5.2 + i * 2.37, 10.35);
  }
  for (let i = 0; i < 10; i++) {
    b(-4.1 + i * 0.75, 0.012, 11.53, 0.42, 0.012, 1.75, cream);
    b(15.3, 0.012, 12.46 + i * 0.75, 1.76, 0.014, 0.41, cream);
    b(19.91 + i * 0.74, 0.012, -0.8, 0.42, 0.013, 1.64, cream);
  }
  for (let x of [-4.46, 3.26]) b(x, 0.011, 7.34, 0.109, 0.01, 8.78, yellow);
  for (let z of [12.06, 19.87]) b(11.65, 0.011, z, 15.12, 0.01, 0.115, yellow);
  for (let x of [19.52, 26.93]) b(x, 0.011, 6.67, 0.115, 0.01, 12.89, yellow);
  k.rod(11.25, 0.22, 8.15, 2.32, 0.23, cream);
  k.rod(11.25, 0.38, 8.15, 2.05, 0.21, grass);
  k.tree(11.25, 8.15, 0.81);
  for (let i = 0; i < 18; i++) {
    const a = (i * Math.PI) / 9;
    b(
      11.25 + 2.65 * Math.cos(a),
      0.217,
      8.15 + 2.65 * Math.sin(a),
      0.1,
      0.02,
      0.59,
      cream,
      -a,
    );
  }
  for (let i = 0; i < 8; i++)
    for (const [x, z] of [
      [-17, i * 4 - 8],
      [29, i * 4 - 11],
      [-10 + i * 5, 24],
      [-14 + i * 3.2, -10.6],
      [3 + i * 3, -20],
    ])
      k.tree(x, z, 0.77 + 0.28 * Math.cos(x + z));
  // Keep the two milestone panels clear of branches from every gear view.
  for (const [z, height] of [
    [1, 0.72],
    [4.14, 0.612],
    [10.98, 0.616],
    [14, 0.8],
    [17, 0.71],
  ])
    k.tree(-6.38, z, height);
  for (let x of [8, 10, 22, 24]) k.tree(x, -10.4, 0.78);
  for (const x of [5.2, 17.8]) k.lamp(x, 1.27);
  for (const x of [-5, 26]) k.lamp(x, 21.41);
  for (const [x, z, , yaw] of stops) {
    const dx = Math.sin(yaw),
      dz = Math.cos(yaw);
    k.rod(x, 1.055, z, 0.068, 2.11, ink);
    k.rod(x, 0.213, z, 0.124, 0.426, metal);
    k.rod(x, 0.382, z, 0.127, 0.053, yellow);
    b(x - dx * 0.06, 2.37, z - dz * 0.06, 2.544, 0.601, 0.104, ink, yaw);
  }
  for (let x of [-4.58, 27.18]) {
    k.rod(x, 1.82, 15, 0.078, 3.64, metal);
    b(x, 3, 15, 0.55, 1.4, 0.39, rubber);
    k.rod(x, 0.244, 15, 0.151, 0.49, ink);
    k.rod(x, 0.385, 15, 0.153, 0.12, yellow);
    for (const dz of [-1, 1]) {
      for (const y of [2.58, 3, 3.42]) {
        b(x, y + 0.186, 15 + dz * 0.267, 0.399, 0.046, 0.216, ink);
        k.rods.push([
          x,
          y,
          15 + dz * 0.203,
          0.154,
          0.055,
          0.154,
          metal,
          Math.PI / 2,
          Math.PI / 2,
        ]);
        k.rods.push([
          x,
          y,
          15 + dz * 0.221,
          0.128,
          0.044,
          0.128,
          ink,
          Math.PI / 2,
          Math.PI / 2,
        ]);
      }
    }
  }
  for (let j = 0; j < 3; j++) {
    // Academy roof solar array
    for (let i = 0; i < 5; i++)
      b(-14.7 + j * 1.64, 6.4, 4 + i * 1.59, 1.5, 0.17, 1.48, "#324d67");
  }
  return k;
}
function Traffic() {
  const car = useRef<T.Group>(null!),
    distance = useRef(0),
    light = useRef<T.MeshBasicMaterial>(null!),
    opposite = useRef<T.MeshBasicMaterial>(null!),
    lenses = useRef<T.Group>(null!);
  useFrame((_, delta) => {
    // Demand rendering can sleep for minutes. Resume from the parked frame.
    distance.current += Math.min(delta, 0.1) * 3.3;
    const t = distance.current / 3.3;
    car.current.position.x = -29 + ((t * 3.3 + 24) % 70);
    lenses.current.position.y = t % 14 < 7 ? 2.58 : t % 14 < 9 ? 3 : 3.42;
    light.current.color.set(
      t % 14 < 7 ? "#37ff94" : t % 14 < 9 ? yellow : "#ff5236",
    );
    opposite.current.color.copy(light.current.color);
  });
  return (
    <>
      <group ref={car} rotation-y={Math.PI / 2} position-z={31}>
        <Vehicle fleet travel={distance} lights={false} color="#db6a47" />
        <Soft />
      </group>
      <group ref={lenses}>
        {[-4.58, 27.18].map((x, i) => (
          <mesh key={x} position={[x, 0, 15]} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.125, 0.125, 0.503, 12]} />
            <meshBasicMaterial ref={i ? opposite : light} />
          </mesh>
        ))}
      </group>
    </>
  );
}
export default function Campus() {
  const k = useMemo(campus, []);
  return (
    <>
      <Parts kit={k} distant />
      <Sign
        x={-6.614}
        y={4}
        z={7}
        w={3.4}
        h={0.8}
        text="FirstGear"
        angle={Math.PI / 2}
        fg={yellow}
      />
      <Sign
        x={-6.614}
        y={3.4}
        z={7}
        w={3.4}
        h={0.35}
        text="DRIVING  ACADEMY"
        angle={Math.PI / 2}
      />
      <Sign x={16} y={4.45} z={-9.72} w={8} h={1.45} text="RTO  ·  PUNE" />
      {stops.map(([x, z, text, angle]) => (
        <Sign
          key={text}
          text={text}
          x={x}
          y={2.37}
          z={z}
          w={2.46}
          h={0.52}
          angle={angle}
          bg={yellow}
          fg={ink}
        />
      ))}
      {[0, 1, 3, 4].map((i) => (
        <group key={i} position={[6.15 + i * 2.55, 0.21, 3.42]}>
          <Vehicle
            color={["#e3d8c0", "#cd4d29", "", "#467484", "#d3d4cf"][i]}
            lights={false}
            fleet
          />
          <Soft y={0.022} />
        </group>
      ))}
      <Traffic />
    </>
  );
}
