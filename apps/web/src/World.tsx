import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import * as T from "three";
import {
  Kit,
  Parts,
  Sign,
  Tarmac,
  Soft,
  workshop,
  ink,
  yellow,
  cream,
} from "./Set";
import { useTour } from "./scene";
import Campus from "./Campus";
import Vehicle from "./Vehicle";

type Props = { onReady: () => void; onFail: () => void };
const vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const path = (a: number[][]) =>
  new T.CatmullRomCurve3(
    a.map(([x, y, z]) => vec(x, y, z)),
    false,
    "catmullrom",
    0.38,
  );
const track = path([
  [0, 0, 0],
  [0, 0, 4],
  [0, 0, 10],
  [1, 0, 14],
  [5, 0, 16],
  [12, 0, 16],
  [18, 0, 16],
  [22, 0, 14],
  [23, 0, 10],
  [23, 0, 1],
  [21, 0, -4],
  [17, 0, -5],
  [14, 0, -5],
]);
const cameraRail = path([
  [6.35, 2.56, 7.88],
  [5.7, 1.95, 7.8],
  [5.3, 2.65, 9],
  [7.8, 2.65, 10.8],
  [9.6, 3.7, 15.4],
  [8, 5.2, 22],
  [3, 6.3, 25],
  [12, 7.3, 26],
  [16, 9, 18],
  [12, 7, 6],
  [8, 5, 3],
  [16, 11, 11],
  [24, 26, 28],
  [25, 36, 35],
  [18, 36, 35],
  [11, 27, 30],
]);
const clamp = T.MathUtils.clamp,
  smooth = T.MathUtils.smoothstep;
function Stage({ onReady }: { onReady: () => void }) {
  const kit = useMemo(() => {
    const k = new Kit();
    workshop(k);
    return k;
  }, []);
  const door = useMemo(() => {
    const k = new Kit();
    for (let i = 0; i < 20; i++)
      k.box(
        0,
        0.073 + i * 0.143,
        0,
        4.66,
        0.14,
        0.12,
        i === 0 ? yellow : "#404b59",
      );
    return k;
  }, []);
  const car = useRef<T.Group>(null!),
    shutter = useRef<T.Group>(null!),
    sun = useRef<T.DirectionalLight>(null!),
    fill = useRef<T.HemisphereLight>(null!);
  const t = useRef(useTour.getState().progress),
    travel = useRef(0),
    steer = useRef(0),
    clock = useRef(0);
  const gear = useTour((s) => s.gear),
    stage = useTour((s) => s.stage);
  const bike = gear === 0 && stage > 0;
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => useTour.subscribe(() => invalidate()), [invalidate]);
  const stats = useRef({ time: 0, frames: 0, slow: 0 });
  const anchor = useMemo(() => vec(0, 0, 0), []);
  useFrame(({ camera, gl, scene, size, pointer, setDpr }, dt) => {
    const cam = camera as T.PerspectiveCamera;
    const rate = 1 - Math.exp(-Math.min(dt, 0.1) * 8);
    const prog = useTour.getState().progress;
    if (clock.current === 0) {
      t.current = prog;
      requestAnimationFrame(onReady);
    }
    clock.current += dt;
    const p = (t.current = T.MathUtils.lerp(t.current, prog, rate));
    if (
      clock.current < 2.9 ||
      Math.abs(prog - p) > 0.0001 ||
      Math.abs(
        anchor.x -
          (gear - 1) *
            smooth(p, 0.13, 0.215) *
            (1 - smooth(p, 0.29, 0.38)) *
            0.8,
      ) > 0.001
    )
      invalidate();
    const day = smooth(p, 0.06, 0.77);
    const f = smooth(p, 0.1, 0.81);
    const u = 0.06 * smooth(p, 0.08, 0.24) + 0.94 * f;
    const location = track.getPointAt(u);
    const heading = track.getTangentAt(u);
    const bend = track.getTangentAt(Math.min(1, u + 0.032));
    travel.current = track.getLength() * u;
    steer.current = clamp(
      Math.atan2(bend.x * heading.z - bend.z * heading.x, bend.dot(heading)),
      -0.42,
      0.42,
    );
    car.current.position.copy(location);
    car.current.rotation.y = Math.atan2(heading.x, heading.z);
    shutter.current.position.y = 2.13 + 1.16 * smooth(p, 0, 0.137);
    const view = cameraRail.getPoint(p);
    const lift = smooth(p, 0.69, 0.865);
    const course = smooth(p, 0.13, 0.215) * (1 - smooth(p, 0.29, 0.38));
    const look = location
      .clone()
      .add(vec(0, bike ? 0.72 : 0.94, 0))
      .lerp(vec(10, 0, 5), lift);
    const shift = (gear - 1) * course * 0.8;
    anchor.x = T.MathUtils.lerp(anchor.x, shift, rate);
    view.x += anchor.x + pointer.x * 0.14;
    view.y += pointer.y * 0.09;
    if (p < 0.105) view.z += 0.5 * Math.exp(-clock.current * 1.8);
    const aspect = size.width / size.height;
    cam.position.copy(view);
    cam.lookAt(look);
    cam.fov =
      (28 + 10 * smooth(p, 0.09, 0.35) + 9 * lift) *
      T.MathUtils.clamp(1.62 / aspect, 0.83, 1.8);
    cam.setViewOffset(
      size.width,
      size.height,
      -size.width * (0.199 - 0.037 * lift),
      -size.height * 0.016,
      size.width,
      size.height,
    );
    cam.updateProjectionMatrix();
    sun.current.intensity = 1.17 + day * 2.25;
    sun.current.position.set(location.x - 8, 5 + day * 13, location.z + 6);
    sun.current.target.position.copy(location);
    sun.current.target.updateMatrixWorld();
    fill.current.intensity = 0.68 + day * 0.7;
    scene.environmentIntensity = 0.62 + day * 0.18;
    scene.environmentRotation.y = 0.52 + p * 1.3 + pointer.x * 0.09;
    const fog = scene.fog as T.Fog;
    fog.color.set("#364666").lerp(new T.Color("#ffd591"), day);
    fog.near = 8 + lift * 32;
    fog.far = 33 + lift * 39;
    const s = stats.current;
    if (dt > 0.25) {
      s.time = 0;
      s.frames = 0;
      return;
    }
    s.time += dt;
    s.frames++;
    if (s.time >= 1) {
      const fps = Math.round(s.frames / s.time);
      gl.domElement.dataset.perf = JSON.stringify({
        fps,
        calls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        dpr: gl.getPixelRatio(),
        p: p.toFixed(3),
      });
      if (fps < 32 && ++s.slow === 2) setDpr(0.85);
      s.frames = s.time = 0;
    }
  });
  return (
    <>
      <Environment files="/studio.hdr" background={false} />
      <color attach="background" args={["#f7c896"]} />
      <fog attach="fog" args={["#59657a", 12, 45]} />
      <hemisphereLight ref={fill} color="#b5d5ff" groundColor="#605553" />
      <directionalLight
        ref={sun}
        color="#ffdda5"
        castShadow
        shadow-mapSize={[1536, 1536]}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-bias={-0.00025}
        shadow-normalBias={0.025}
      />
      <pointLight
        position={[-0.3, 2.34, -3.45]}
        intensity={78}
        distance={8}
        decay={2}
        color="#ff9430"
      />
      <pointLight
        position={[3.6, 4.5, 2]}
        intensity={19}
        distance={8}
        color="#adcfff"
      />
      <pointLight
        position={[-2.35, 2.48, -1.26]}
        intensity={19}
        distance={6}
        color="#ff9e42"
      />
      <pointLight
        position={[3, 2.7, -1.33]}
        intensity={22}
        distance={5}
        color="#ff9844"
      />
      <Soft
        x={2.55}
        y={2.76}
        z={-1.54}
        w={1.65}
        d={1.65}
        tint="#ffaf60"
        glow
        opacity={0.48}
      />
      <Tarmac />
      <Campus />
      <Parts kit={kit} />
      <group position-z={-2.09} ref={shutter}>
        <Parts kit={door} />
      </group>
      <Soft
        x={-2.55}
        y={2.76}
        z={-1.54}
        w={1.65}
        d={1.65}
        tint="#ffaf60"
        glow
        opacity={0.38}
      />
      <Soft x={0} y={0.011} z={-2.15} w={9} d={1.05} opacity={0.53} />
      <Soft x={-2.3} z={1} w={1.4} d={2.7} />
      <Soft x={2.97} z={-0.42} w={2.3} d={1.2} />
      <Sign
        text="07"
        x={2.55}
        y={2.06}
        z={-1.785}
        w={0.45}
        h={0.44}
        bg={yellow}
        fg={ink}
      />
      <Sign
        text="FIRSTGEAR"
        x={0}
        y={3.77}
        z={-1.766}
        w={3.62}
        h={0.58}
        fg={cream}
      />
      <Sign
        text="06"
        x={-5.08}
        y={2}
        z={-2.207}
        w={1.47}
        h={1.08}
        bg="#3b454f"
      />
      <group ref={car}>
        <Vehicle
          travel={travel}
          steer={steer}
          scooter={bike}
          color={
            stage === 0
              ? undefined
              : [undefined, "#ffa514", "#e24e23", "#7189ae"][gear]
          }
        />
        <Soft w={bike ? 1.3 : 3.04} d={bike ? 2.7 : 5.2} />
        <Soft w={bike ? 1 : 2.15} d={bike ? 2 : 4} y={0.022} />
        {!bike &&
          [-1, 1].map((i) => (
            <group key={i}>
              <Soft
                x={i * 0.56}
                z={2.06}
                y={0.64}
                w={1.52}
                d={1.52}
                glow
                tint="#ffcc88"
                opacity={0.71}
              />
              <Soft
                x={i * 0.58}
                z={3.18}
                y={0.03}
                w={1.47}
                d={3.95}
                glow
                tint="#ffcb83"
                opacity={0.5}
              />
            </group>
          ))}
      </group>
    </>
  );
}
export default function World({ onReady, onFail }: Props) {
  const [awake, wake] = useState(true);
  useEffect(() => {
    function change() {
      wake(!document.hidden);
    }
    document.addEventListener("visibilitychange", change);
    return () => document.removeEventListener("visibilitychange", change);
  }, []);
  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      frameloop={awake ? "demand" : "never"}
      camera={{ near: 0.08, far: 155 }}
      gl={{ antialias: true, toneMapping: T.ACESFilmicToneMapping }}
      onCreated={({ gl, invalidate }) => {
        gl.domElement.addEventListener("pointermove", () => invalidate());
        gl.domElement.addEventListener("webglcontextlost", onFail);
        gl.toneMappingExposure = 1.12;
      }}
    >
      <Stage onReady={onReady} />
    </Canvas>
  );
}
