import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment } from "@react-three/drei";
import * as T from "three";
import { Kit, Parts, Sign, Soft, Tarmac, ink, yellow, cream } from "./Set";
import Vehicle from "./Vehicle";
import { SafeScene, canRender } from "./Landing";
import { ArrowLeft, ArrowRight, Scan, RotateCcw } from "lucide-react";
const modelTints: Record<string, string> = {
  black: "#252c33",
  blue: "#416383",
  white: "#f3f0e8",
  cream: "#f4eed9",
  red: "#dd4027",
  yellow: "#ffaf2d",
  silver: "#bec4c8",
  grey: "#839298",
  gray: "#839298",
  green: "#46716a",
  orange: "#eb7e28",
};
type ID = number | string;
type Props = {
  plan: React.ReactNode;
  targets: number[];
  fallback: () => void;
  vehicles: {
    id: ID;
    type: string;
    name: string;
    status: string;
    plate?: string;
    colour?: string;
  }[];
  selected: ID | null | undefined;
  onSelect: (id: any) => void;
};
const bay = (i: number) => [
  ((i % 6) - 2.5) * 3.2,
  Math.floor(i / 6) * 6.1 - 6.1,
];
function Workshop({
  vehicles,
  targets,
  selected,
  onSelect,
  focus,
  bearing,
  setFocus,
  ready,
}: Props & {
  ready: () => void;
  focus: boolean;
  bearing: number;
  setFocus: (v: boolean) => void;
}) {
  const drawn = useRef(false);
  useEffect(() => {
    drawn.current = false;
  }, [vehicles.length]);
  const rows = Math.max(3, Math.ceil(vehicles.length / 6));
  const centre = (rows - 3) * 3.05;
  const kit = useMemo(() => {
    let k = new Kit(),
      b = k.box;
    for (let row = 0; row < rows; row++) {
      const z = bay(row * 6)[1];
      for (let i = 0; i < 7; i++)
        b((i - 3) * 3.2, 0.018, z, 0.065, 0.02, 4.96, cream);
      b(0, 0.015, z - 2.5, 19.2, 0.02, 0.065, cream);
      for (let i = 0; i < 6; i++) {
        let x = bay(i)[0];
        b(x, 0.09, z - 2.24, 1.73, 0.18, 0.21, yellow);
        for (let d of [-0.5, 0, 0.5])
          b(x + d, 0.1, z - 2.24, 0.16, 0.19, 0.22, ink);
      }
    }
    b(0, 1.6, -9.4, 22, 3.2, 0.4, ink);
    b(0, 1, -9.19, 22, 0.24, 0.06, yellow);
    b(0, 3.34, -9.36, 22.4, 0.3, 1.25, "#58616e");
    for (let i = -3; i <= 3; i++) {
      b(i * 3.2, 1.6, -9, 0.21, 3.2, 0.25, "#909298");
      for (const t of [-1, 1]) {
        b(i * 3.2 + t * 0.08, 0.48, -8.86, 0.052, 0.96, 0.09, yellow);
      }
      if (i < 3) {
        b(i * 3.2 + 1.6, 2.8, -8.97, 2.85, 0.096, 0.14, "#687885");
        k.light(i * 3.2 + 1.6, 2.74, -8.97, 2.5, 0.058, 0.08, "#ffc26e");
      }
      k.light(i * 3.2, 2.9, -8.82, 0.14, 0.4, 0.1, "#ffe8ad");
    }
    // High strip vents on the rear louvres and reflector bands at floor level.
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * 3.2;
      b(x, 0.38, -9.13, 2.9, 0.64, 0.09, "#435668");
      for (let j = 0; j < 4; j++)
        b(x, 0.18 + j * 0.13, -9.04, 2.74, 0.047, 0.09, "#202f37");
      if (i === 0 || i === 5) {
        b(x, 1.92, -9.12, 2.8, 0.84, 0.12, "#142d3b");
        for (let j = 0; j < 5; j++)
          b(
            x - 0.98 + j * 0.51,
            1.92,
            -9,
            0.19,
            0.69,
            0.05,
            "#fbdd97",
            0,
            -0.48,
          );
      }
    }
    for (let x of [-10.5, 10.5]) {
      b(x, 0.34, centre, 0.42, 0.68, 19 + 2 * centre, ink);
      for (let i = 0; i < 8 + Math.floor((2 * centre) / 2.25); i++)
        k.cone(x * 0.955, i * 2.25 - 8);
    }
    return k;
  }, [centre, rows]);
  const aim = useRef(new T.Vector3()),
    pos = new T.Vector3(),
    target = new T.Vector3();
  const idx = vehicles.findIndex((v) => v.id === selected);
  useFrame(({ camera, size, invalidate, gl }, dt) => {
    gl.shadowMap.autoUpdate = false;
    if (!drawn.current) {
      gl.shadowMap.needsUpdate = true;
      drawn.current = true;
      requestAnimationFrame(ready);
    }
    let [x, z] = bay(idx),
      close = idx >= 0 && focus;
    // Frame the full footprint on small screens without pulling the focused vehicle away.
    const fit = Math.max(1, (1.18 * size.height) / size.width);
    if (close) {
      const bike = vehicles[idx].type === "scooter";
      const offset = (bike ? 3.4 : 5.95) * fit;
      pos.set(
        x + Math.sin(bearing) * offset,
        (bike ? 2.6 : 4.15) * fit,
        z + Math.cos(bearing) * offset,
      );
      target.set(x, bike ? 0.5 : 0.77, z);
    } else {
      const distance = Math.max(fit, 1 + centre / 13);
      pos.set(0.001, 23 * distance, centre + 14 * distance);
      target.set(0, 0, centre + 0.5);
    }
    let t = matchMedia("(prefers-reduced-motion:reduce)").matches
      ? 1
      : 1 - Math.exp(-Math.min(dt, 0.06) * 8);
    camera.position.lerp(pos, t);
    aim.current.lerp(target, t);
    camera.lookAt(aim.current);
    if (
      camera.position.distanceToSquared(pos) +
        aim.current.distanceToSquared(target) >
      0.00001
    )
      invalidate();
  });
  return (
    <>
      <Environment files="/studio.hdr" environmentIntensity={0.52} />
      <hemisphereLight intensity={1.1} color="#dae8ff" groundColor="#696279" />
      <directionalLight
        position={[-10, 13, 6]}
        intensity={2.65}
        color="#ffe2b1"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-16}
        shadow-camera-right={16}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
        shadow-camera-far={50}
        shadow-bias={-0.00028}
        shadow-normalBias={0.019}
      />
      <Tarmac w={23} d={21 + 2 * centre} z={centre} />
      <Parts kit={kit} />
      <Sign
        text="FIRSTGEAR   /   SERVICE"
        x={0}
        y={2}
        z={-9.16}
        w={5.8}
        h={0.66}
      />
      {vehicles.map((v, i) => {
        const [x, z] = bay(i),
          s = v.type === "scooter",
          fault = v.status !== "operational",
          active = i === idx;
        const transfer = targets.includes(Number(v.id)),
          tint = fault
            ? "#ff6846"
            : active
              ? yellow
              : transfer
                ? "#8dc9ff"
                : "#4ed5aa";
        return (
          <group
            key={v.id}
            position={[x, 0, z]}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(v.id);
              setFocus(true);
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              document.body.style.cursor = "pointer";
            }}
            onPointerOut={() => (document.body.style.cursor = "")}
          >
            <Vehicle
              scooter={s}
              fleet
              color={
                modelTints[v.colour?.trim().toLowerCase() ?? ""] ??
                (v.name === "Car 7"
                  ? yellow
                  : [
                      "#f6eed9",
                      "#45778d",
                      "#ca5434",
                      "#f5edd5",
                      "#79a499",
                      "#d2ab83",
                    ][i % 6])
              }
              lights={active && v.status === "operational"}
            />
            {focus && active && v.plate && !s && (
              <Sign
                x={0}
                y={0.37}
                z={2.041}
                text={v.plate}
                w={0.516}
                h={0.118}
                bg="#f8f8ed"
                fg={ink}
              />
            )}
            <Soft y={0.04} w={s ? 1.3 : 3} d={s ? 2.8 : 5} />
            <mesh
              position={[0, 0.06, 0]}
              rotation-x={-Math.PI / 2}
              scale={[1, s ? 1 : 1.6, 1]}
            >
              <ringGeometry args={[active ? 1.36 : 1.415, 1.45, 56]} />
              <meshBasicMaterial color={tint} toneMapped={false} />
            </mesh>
            <group position={[0, 0.38, s ? 1.6 : 2.51]} rotation-x={-0.82}>
              <Sign
                text={
                  (fault ? "!  " : active ? "›  " : transfer ? "→ " : "") +
                  v.name
                }
                x={0}
                y={0}
                z={0}
                w={2.44}
                h={0.6}
                bg={active || fault || transfer ? tint : ink}
                fg={active || fault || transfer ? ink : cream}
              />
            </group>
            <mesh position-y={0.65}>
              <boxGeometry args={[2.9, 1.4, 4.7]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          </group>
        );
      })}
    </>
  );
}
export default function Fleet(props: Props) {
  const [loaded, setLoaded] = useState(false);
  const [live] = useState(canRender),
    [focus, setFocus] = useState(false);
  const [bearing, rotate] = useState(0.58);
  const selected = props.vehicles.find((v) => v.id === props.selected);
  const el = useRef<HTMLDivElement>(null),
    [visible, setVisible] = useState(true);
  useEffect(() => {
    if (!live) props.fallback();
    const io = new IntersectionObserver(([entry]) =>
      setVisible(entry.isIntersecting),
    );
    io.observe(el.current!);
    return () => {
      io.disconnect();
      document.body.style.cursor = "";
    };
  }, []);
  return (
    <div
      ref={el}
      style={{
        position: "relative",
        height: "100%",
        width: "100%",
        background: "radial-gradient(ellipse at top,#597883,#133044)",
      }}
    >
      {live ? (
        <SafeScene onError={props.fallback}>
          <Canvas
            onCreated={({ gl }) =>
              gl.domElement.addEventListener(
                "webglcontextlost",
                props.fallback,
                { once: true },
              )
            }
            frameloop={visible ? "demand" : "never"}
            shadows
            dpr={[1, 1.35]}
            camera={{ position: [0, 24, 16], fov: 48 }}
          >
            <Workshop
              ready={() => setLoaded(true)}
              {...props}
              focus={focus}
              bearing={bearing}
              setFocus={setFocus}
            />
          </Canvas>
          {!loaded ? (
            <div style={{ position: "absolute", inset: 0 }}>{props.plan}</div>
          ) : (
            <div className="bay-camera">
              <button
                type="button"
                disabled={!selected}
                onClick={() => {
                  rotate(0.58);
                  setFocus(!focus);
                }}
              >
                <Scan size={15} aria-hidden />
                {focus ? "All bays" : "Focus bay"}
              </button>
              {focus && (
                <div role="group" aria-label="Viewing angle">
                  <button
                    type="button"
                    aria-label="Rotate view left"
                    disabled={bearing <= -0.82}
                    onClick={() =>
                      rotate((angle) => Math.max(-0.82, angle - 0.34))
                    }
                  >
                    <ArrowLeft size={17} />
                  </button>
                  <button
                    type="button"
                    aria-label="Reset viewing angle"
                    onClick={() => rotate(0.58)}
                  >
                    <RotateCcw size={16} />
                  </button>
                  <button
                    type="button"
                    aria-label="Rotate view right"
                    disabled={bearing >= 0.82}
                    onClick={() =>
                      rotate((angle) => Math.min(0.82, angle + 0.34))
                    }
                  >
                    <ArrowRight size={17} />
                  </button>
                </div>
              )}
            </div>
          )}
        </SafeScene>
      ) : (
        <p style={{ padding: 20 }}>Opening the workshop plan…</p>
      )}
    </div>
  );
}
