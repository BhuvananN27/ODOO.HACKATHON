import { useMemo, useEffect } from "react";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export const ink = "#212936",
  yellow = "#ffae27",
  cream = "#f8eee0",
  metal = "#667586",
  rubber = "#161c24";
type Part = [
  number,
  number,
  number,
  number,
  number,
  number,
  string,
  number?,
  number?,
];
// Batch repeating scale-model parts into one draw per geometry.
export class Kit {
  boxes: Part[] = [];
  rods: Part[] = [];
  leaves: Part[] = [];
  strips: Part[] = [];
  cones: Part[] = [];
  box = (...p: Part) => this.boxes.push(p);
  rod = (x: number, y: number, z: number, r: number, h: number, c: string) =>
    this.rods.push([x, y, z, r, h, r, c]);
  light = (...p: Part) => this.strips.push(p);
  cone(x: number, z: number) {
    this.box(x, 0.032, z, 0.37, 0.064, 0.37, rubber, 0.14);
    for (let i = 0; i < 4; i++)
      this.cones.push([
        x,
        0.126 + i * 0.128,
        z,
        0.14 - i * 0.029,
        0.132,
        0.14 - i * 0.029,
        i === 2 ? cream : "#ff5310",
      ]);
  }
  tree(x: number, z: number, h = 1) {
    this.rod(x, 1.35 * h, z, 0.15 * h, 2.7 * h, "#78543d");
    for (let j = 0; j < 6; j++) {
      const r = h * (j === 0 ? 1.5 : 1);
      this.leaves.push([
        x + (j ? Math.cos(j * 1.26) * h : 0),
        (j ? 2.6 + 0.24 * Math.sin(x * j) : 3.4) * h,
        z + (j ? Math.sin(j * 1.26) * h : 0),
        r,
        r * 1.18,
        r,
        ["#728847", "#486b4b", "#526f37", "#91a652"][
          Math.abs(Math.round(j + x)) % 4
        ],
        j,
        Math.sin(j),
      ]);
    }
  }
  lamp(x: number, z: number) {
    this.rod(x, 2, z, 0.057, 4, ink);
    this.rod(x, 0.34, z, 0.128, 0.68, metal);
    this.box(x, 4, z + 0.37, 0.12, 0.09, 0.87, ink);
    this.box(x, 3.93, z + 0.86, 0.32, 0.12, 0.72, ink);
    this.light(x, 3.86, z + 0.86, 0.26, 0.04, 0.59, "#ffdf9a");
  }
}
export function Parts({
  kit: k,
  distant = false,
}: {
  kit: Kit;
  distant?: boolean;
}) {
  const objects = useMemo(
    () =>
      [k.boxes, k.rods, k.leaves, k.strips, k.cones].map((parts, i) => {
        if (!parts.length) return;
        const geometry =
          i === 1
            ? new T.CylinderGeometry(1, 1, 1, 12)
            : i === 2
              ? new T.IcosahedronGeometry(1, 1)
              : i === 3
                ? new T.BoxGeometry()
                : i === 4
                  ? new T.CylinderGeometry(0.68, 1, 1, 18)
                  : distant
                    ? new T.BoxGeometry()
                    : new RoundedBoxGeometry(1, 1, 1, 1, 0.028);
        // Sky-facing leaf clusters catch more light than the undersides.
        if (i === 2) {
          const p = geometry.attributes.position,
            colors = [];
          for (let n = 0; n < p.count; n++) {
            const l = 0.89 + 0.29 * p.getY(n);
            colors.push(l * 1.04, l, l * 0.94);
          }
          geometry.setAttribute(
            "color",
            new T.Float32BufferAttribute(colors, 3),
          );
        }
        const mesh = new T.InstancedMesh(
          geometry,
          i === 3
            ? new T.MeshBasicMaterial({
                color: new T.Color(3, 2.5, 2),
                toneMapped: false,
              })
            : new T.MeshStandardMaterial({
                roughness: i === 2 ? 0.92 : 0.58,
                metalness: i === 0 ? 0.12 : 0,
                flatShading: i === 2,
                vertexColors: i === 2,
              }),
          parts.length,
        );
        const dummy = new T.Object3D();
        parts.forEach(([x, y, z, a, b, c, tint, yaw = 0, roll = 0], n) => {
          dummy.position.set(x, y, z);
          dummy.scale.set(a, b, c);
          dummy.rotation.set(0, yaw, roll);
          dummy.updateMatrix();
          mesh.setMatrixAt(n, dummy.matrix);
          mesh.setColorAt(n, new T.Color(tint));
        });
        mesh.castShadow = i !== 3;
        mesh.receiveShadow = true;
        return mesh;
      }),
    [k, distant],
  );
  useEffect(
    () => () =>
      objects.forEach((m) => {
        m?.geometry.dispose();
        m?.material.dispose();
        m?.dispose();
      }),
    [objects],
  );
  return (
    <>{objects.map((m, i) => (m ? <primitive key={i} object={m} /> : null))}</>
  );
}
export function Sign({
  text,
  x,
  y,
  z,
  w,
  h,
  bg = ink,
  fg = cream,
  angle = 0,
}: {
  text: string;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  bg?: string;
  fg?: string;
  angle?: number;
}) {
  const map = useMemo(() => {
    let c = document.createElement("canvas");
    c.width = Math.min(1024, Math.round((160 * w) / h));
    c.height = 160;
    let ctx = c.getContext("2d")!;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, c.width, 160);
    ctx.fillStyle = fg;
    ctx.font = "900 120px Arial";
    ctx.textAlign = "center";
    ctx.fillText(text, c.width / 2, 121, c.width * 0.89);
    let t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, [text, bg, fg, w, h]);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <mesh position={[x, y, z]} rotation-y={angle}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={map} toneMapped={false} />
    </mesh>
  );
}
export function Soft({
  x = 0,
  y = 0.015,
  z = 0,
  w = 3,
  d = 5,
  opacity = 0.9,
  tint = "#000000",
  glow = false,
}: {
  x?: number;
  y?: number;
  z?: number;
  w?: number;
  d?: number;
  opacity?: number;
  tint?: string;
  glow?: boolean;
}) {
  const map = useMemo(() => {
    let c = document.createElement("canvas");
    c.width = c.height = 128;
    let ctx = c.getContext("2d")!,
      g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "white");
    g.addColorStop(
      glow ? 0.14 : 0.52,
      glow ? "rgba(255,255,255,.45)" : "rgba(255,255,255,.84)",
    );
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(c);
  }, [glow]);
  useEffect(() => () => map.dispose(), [map]);
  const plane = (
    <mesh rotation-x={glow && w === d ? 0 : -Math.PI / 2}>
      <planeGeometry args={[w, d]} />
      <meshBasicMaterial
        transparent
        map={map}
        color={tint}
        opacity={opacity}
        depthWrite={false}
        toneMapped={false}
        blending={glow ? T.AdditiveBlending : T.NormalBlending}
      />
    </mesh>
  );
  return <group position={[x, y, z]}>{plane}</group>;
}
// A broad second UV channel carries wheel wear and occlusion under permanent fixtures.
// Coordinates are in metres and share the track and workshop origins.
function groundMask(w: number, d: number, z: number) {
  const c = document.createElement("canvas");
  c.width = c.height = w > 30 ? 1024 : 512;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.scale(c.width / w, c.height / d);
  ctx.translate(w / 2, d / 2 - z);
  const stroke = (points: number[][], width: number, alpha: number) => {
    ctx.beginPath();
    for (const p of points) {
      if (p.length === 6) ctx.bezierCurveTo(p[0], p[1], p[2], p[3], p[4], p[5]);
      else ctx.lineTo(p[0], p[1]);
    }
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(0,0,0," + alpha + ")";
    ctx.stroke();
  };
  function edge(points: number[][]) {
    for (const [size, density] of [
      [1.05, 0.06],
      [0.63, 0.09],
      [0.43, 0.15],
      [0.31, 0.25],
    ])
      stroke(points, size, density);
  }
  if (w > 30) {
    edge([
      [-5, 18.9],
      [-5, -0.7],
    ]);
    edge([
      [27.55, -5],
      [27.55, 20.5],
      [-2, 20.5],
    ]);
    edge([
      [4, 0.67],
      [18.85, 0.67],
      [18.85, 11.47],
      [4, 11.47],
      [4, 0.67],
    ]);
    edge([
      [-8, -2.13],
      [8, -2.13],
    ]);
    edge([
      [3.15, -1],
      [13, -1],
    ]);
    edge([
      [-2.35, 0.49],
      [-2.25, 1.68],
    ]);
    edge([
      [2.63, -0.56],
      [3.72, -0.31],
    ]);
    for (let i of [-0.72, 0.72]) {
      const path = [
        [i, -2.1],
        [i, 9],
        [i, 14.4, 2, 16 - i, 6, 16 - i],
        [17, 16 - i],
        [21, 16 - i, 23 - i, 14, 23 - i, 10],
        [23 - i, 0],
      ];
      for (const [width, alpha] of [
        [0.88, 0.03],
        [0.53, 0.042],
        [0.21, 0.044],
      ])
        stroke(path, width, alpha);
      stroke(
        [
          [i + 0.08, 0.4],
          [i + 0.08, 3.4],
        ],
        0.105,
        0.06,
      );
    }
  } else {
    for (let r = -1; r <= 1; r++) {
      for (let j = 0; j < 6; j++) {
        const x = (j - 2.5) * 3.2;
        edge([
          [x - 0.9, 6.1 * r - 2.21],
          [x + 0.9, 6.1 * r - 2.21],
        ]);
        for (const dx of [-0.75, 0.75])
          stroke(
            [
              [x + dx, 6.1 * r - 1],
              [x + dx, 6.1 * r + 1.8],
            ],
            0.25,
            0.085,
          );
      }
    }
  }
  const t = new T.CanvasTexture(c);
  t.channel = 1;
  return t;
}
export function Tarmac({
  w = 90,
  d = 80,
  z = 8,
}: {
  w?: number;
  d?: number;
  z?: number;
}) {
  const surface = useMemo(() => {
    const geo = new T.PlaneGeometry(w, d);
    geo.setAttribute("uv1", geo.attributes.uv.clone());
    const mask = groundMask(w, d, z);
    let seed = 539;
    const random = () =>
      (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
    const s = 512,
      data = new Uint8Array(s * s * 4);
    // Periodic multi-scale variation keeps the aggregate seamless in long shots.
    const grids = [4, 16, 64].map((n) => ({
      n,
      values: Float32Array.from({ length: n * n }, random),
    }));
    const noise = (
      x: number,
      y: number,
      { n, values }: (typeof grids)[number],
    ) => {
      const u = (x * n) / s,
        v = (y * n) / s,
        i = Math.floor(u),
        j = Math.floor(v);
      const line = (row: number) =>
        T.MathUtils.lerp(
          values[(row % n) * n + i],
          values[(row % n) * n + ((i + 1) % n)],
          u - i,
        );
      return T.MathUtils.lerp(line(j), line(j + 1), v - j);
    };
    for (let i = 0; i < s * s; i++) {
      const x = i % s,
        y = i >> 9;
      const v =
        67 +
        noise(x, y, grids[0]) * 13 +
        noise(x, y, grids[1]) * 10 +
        noise(x, y, grids[2]) * 12 +
        random() * 41;
      data[i * 4] = v;
      data[i * 4 + 1] = v + 4;
      data[i * 4 + 2] = v + 11;
      data[i * 4 + 3] = 255;
    }
    const map = new T.DataTexture(data, s, s);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(w / 5, d / 5);
    map.colorSpace = T.SRGBColorSpace;
    map.generateMipmaps = true;
    map.minFilter = T.LinearMipMapLinearFilter;
    map.magFilter = T.LinearFilter;
    map.anisotropy = 4;
    map.needsUpdate = true;
    return { geo, map, mask };
  }, [w, d, z]);
  useEffect(
    () => () => {
      surface.geo.dispose();
      surface.map.dispose();
      surface.mask.dispose();
    },
    [surface],
  );
  return (
    <mesh
      rotation-x={-Math.PI / 2}
      position-z={z}
      receiveShadow
      geometry={surface.geo}
    >
      <meshStandardMaterial
        map={surface.map}
        aoMap={surface.mask}
        aoMapIntensity={1.55}
        bumpMap={surface.map}
        bumpScale={0.018}
        roughness={0.61}
      />
    </mesh>
  );
}
export function workshop(k: Kit) {
  const b = k.box;
  b(0, 2, -8, 16, 4, 0.3, ink);
  b(0, 4.18, -5, 16.3, 0.28, 6.3, metal);
  b(0, 3.76, -2.1, 16, 0.8, 0.48, ink);
  for (const x of [-7.6, -2.55, 2.55, 7.6]) {
    b(x, 1.95, -5, 0.42, 3.9, 6, ink);
    b(x, 1.7, -1.9, 0.45, 3.4, 0.19, metal);
    b(x, 0.65, -1.77, 0.47, 1.3, 0.12, yellow);
    for (let n = 0; n < 4; n++)
      b(x, 0.19 + n * 0.29, -1.7, 0.48, 0.14, 0.03, ink, 0, -0.32);
    b(x, 2.8, -1.74, 0.29, 0.38, 0.22, ink);
    k.light(x, 2.76, -1.603, 0.22, 0.26, 0.05, "#ffd690");
  }
  for (let i = -34; i <= 34; i++)
    b(i * 0.23, 3.79, -1.84, 0.05, 0.78, 0.11, "#465260");
  for (let i = -1; i <= 1; i++) {
    const x = i * 5.08;
    b(x, 3.34, -1.86, 4.71, 0.14, 0.5, rubber);
    k.light(x, 3.25, -1.65, 3.9, 0.045, 0.065, "#ffcc83");
    if (i !== 0)
      for (let j = 0; j < 23; j++)
        b(
          x,
          0.08 + j * 0.144,
          -2.27,
          4.69,
          0.139,
          0.11,
          j === 6 ? yellow : "#495360",
        );
    for (let j = 0; j < 3; j++)
      k.light(x, 3.93, -3.1 - 1.8 * j, 3.8, 0.04, 0.15, "#ffe2a8");
  }
  for (const x of [-2.25, 2.25]) {
    k.light(x, 1.6, -2.36, 0.042, 2.84, 0.06, "#ffb941");
    b(x, 1.6, -2.44, 0.11, 3, 0.1, ink);
  }
  for (let j = 0; j < 4; j++)
    b(-1.9 + j * 0.32, 0.012, 2.86, 0.16, 0.009, 0.45, yellow, 0.38);
  b(0, 1.8, -7.78, 4.7, 0.35, 0.05, yellow);
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 2; i++)
      k.light(
        j * 0.96 - 1.48,
        2.5 + i * 0.48,
        -7.75,
        0.87,
        0.42,
        0.02,
        "#f79f51",
      );
  for (const x of [-1.85, 1.85]) {
    b(x, 0.6, -3.76, 0.74, 1.13, 1.04, "#a6331a");
    b(x, 1.19, -3.76, 0.81, 0.09, 1.1, ink);
    for (let i = 0; i < 5; i++)
      b(x, 0.27 + i * 0.18, -3.225, 0.59, 0.04, 0.02, metal);
    for (let i = 0; x > 0 && i < 3; i++)
      k.rod(
        x + 0.16 * i - 0.22,
        1.38,
        -3.76,
        0.07,
        0.29,
        [yellow, cream, "#d43c19"][i],
      );
    for (let j = 0; j < 4; j++)
      k.rod(x, 0.122 + j * 0.25, -5.2, 0.36, 0.235, rubber);
    b(x, 0.008, 0.48, 0.083, 0.01, 4.96, "#eed5a0");
  }
  for (let i = 0; i < 28; i++)
    b(3.1 + i * 0.36, 0.07, -1, 0.35, 0.14, 0.44, i % 2 ? rubber : cream);
  for (let i = 0; i < 22; i++)
    b(-2 + i * 0.19, 0.016, -1.44, 0.1, 0.016, 0.31, ink);
  for (let i = 0; i < 3; i++) k.cone(-2.34 + i * 0.04, 0.45 + i * 0.61);
  k.cone(2.72, -0.58);
  k.cone(3.16, -0.36);
  for (let i = 0; i < 3; i++) {
    k.rod(3.7, 0.11 + 0.228 * i, -0.31, 0.35, 0.222, rubber);
    k.rod(3.7, 0.113 + 0.228 * i, -0.31, 0.36, 0.04, ink);
  }
  for (let n = 0; n < 8; n++)
    b(3.8 + n * 0.76, 0.4, -0.85, 0.09, 0.79, 0.09, yellow);
}
