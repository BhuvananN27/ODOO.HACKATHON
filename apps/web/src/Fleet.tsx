import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment } from "@react-three/drei";
import * as T from "three";
import { Kit, Parts, Sign, Soft, Tarmac, ink, yellow, cream } from "./Set";
import Vehicle from "./Vehicle";
import { SafeScene, canRender } from "./Landing";
type ID = number | string;
type Props = {
  plan: React.ReactNode;
  targets: number[];
  fallback: () => void;
  vehicles: { id: ID; type: string; name: string; status: string; plate?: string; instructorName?: string }[];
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
  setFocus,
  ready,
}: Props & {
  ready: () => void;
  focus: boolean;
  setFocus: (v: boolean) => void;
}) {
  const drawn = useRef(false);
  useEffect(() => {
    drawn.current = false;
  }, [vehicles.length]);
  const kit = useMemo(() => {
    let k = new Kit(),
      b = k.box;
    for (let row = 0; row < Math.max(3, Math.ceil(vehicles.length / 6)); row++) {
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
    for (let x of [-10.5, 10.5]) {
      b(x, 0.34, 0, 0.42, 0.68, 19, ink);
      for (let i = 0; i < 8; i++) k.cone(x * 0.955, i * 2.25 - 8);
    }
    return k;
  }, [vehicles.length]);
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
    let distance = Math.max(1, (1.32 * size.height) / size.width, Math.ceil(vehicles.length / 6) * 0.46);
    if (close) {
      pos.set(x + 3.25, 5.9 * distance, z + 6.85 * distance);
      target.set(x, 0, z);
    } else {
      pos.set(0.001, 24 * distance, 16 * distance);
      target.set(0, 0, 0);
    }
    let t = matchMedia("(prefers-reduced-motion:reduce)").matches
      ? 1
      : 1 - Math.exp(-dt * 7);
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
      <Environment files="/studio.hdr" environmentIntensity={0.44} />
      <hemisphereLight intensity={1.1} color="#dae8ff" groundColor="#696279" />
      <directionalLight
        position={[-9, 14, 5]}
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
      <Tarmac w={23} d={Math.max(21, Math.ceil(vehicles.length / 6) * 6.1 + 9)} z={(Math.ceil(vehicles.length / 6) - 3) * 3.05} />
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
          fault = v.status === "broken_down",
          active = i === idx;
        const transfer = targets.includes(Number(v.id)),
          tint = v.status === "in_garage" ? "#f3a84b" : v.status === "retired" ? "#87909a" : fault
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
                v.name === "Car 7"
                  ? yellow
                  : ["#e0e5ec", "#447f93", "#cf562e", "#e5dfcf"][i % 4]
              }
              lights={active && v.status === "operational"}
            />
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
                  (v.plate ? v.plate + " · " + (v.instructorName || "No instructor") : v.name)
                }
                x={0}
                y={0}
                z={0}
                w={2.18}
                h={0.68}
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
        background: "#151b24",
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
              setFocus={setFocus}
            />
          </Canvas>
          {!loaded ? (
            <div style={{ position: "absolute", inset: 0 }}>{props.plan}</div>
          ) : (
            <button
              style={{
                position: "absolute",
                top: 8,
                left: 8,
                background: "#111820",
                color: cream,
                padding: "8px 14px",
                minHeight: 44,
                border: "1px solid #67717c",
                borderRadius: 4,
              }}
              onClick={() => setFocus(!focus)}
            >
              {focus ? "All bays" : "Focus bay"}
            </button>
          )}
        </SafeScene>
      ) : (
        <p style={{ padding: 20 }}>Opening the workshop plan…</p>
      )}
    </div>
  );
}
