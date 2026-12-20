import {Canvas,useFrame} from '@react-three/fiber'
import {ReflectionStage,Sky} from './Daybreak'
const alternate=import.meta.env.DEV&&new URLSearchParams(location.search).has('agx')
import {useEffect,useMemo,useRef,useState} from 'react'
import * as T from 'three'
import {Kit,Parts,Sign,Tarmac,Soft,workshop,ink,yellow,cream} from './TourSet'
import {useTour} from './scene'
import Campus from './Campus'
import Vehicle from './TourVehicle'

import {Dust} from './dawn/Dust'
import {usePrint} from './dawn/usePrint'
import {chapter,direct,canvasEnabled} from './dawn/director'
import {morning} from "./palette"
type Projection={lot:React.RefObject<HTMLDivElement|null>}
type Props=Projection & {onReady:()=>void,onFail:()=>void,paused:boolean}
// Project the parking stalls around the parked vehicles in Campus, including the
// front apron. The same coordinates drive the hit polygon and reveal centre.
const stalls=[[4.65,.24,.45],[17.85,.24,.45],[17.85,.24,6.25],[4.65,.24,6.25],[11.25,.24,5.7]]
function projectLot(node:HTMLDivElement,cam:T.Camera,settled:boolean){
 if(!settled){if(node.dataset.settled)delete node.dataset.settled;return}
 cam.updateMatrixWorld()
 const points=stalls.map(([x,y,z])=>{
  const p=new T.Vector3(x,y,z).project(cam)
  return [(50+50*p.x).toFixed(2)+"%",(50-50*p.y).toFixed(2)+"%"]
 })
 const [x,y]=points.pop()!
 const clip="polygon("+points.map(p=>p.join(" ")).join(",")+")"
 if(node.style.getPropertyValue("--lot")!==clip){
  node.style.setProperty("--lot",clip)
  node.style.setProperty("--lx",x);node.style.setProperty("--ly",y)
 }
 if(!node.dataset.settled)node.dataset.settled="true"
}
const vec=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const path=(a:number[][])=>new T.CatmullRomCurve3(a.map(([x,y,z])=>vec(x,y,z)),false,'catmullrom',.38)
const track=path([[0,0,0],[0,0,4],[0,0,10],[1,0,14],[5,0,16],[12,0,16],[18,0,16],[22,0,14],[23,0,10],[23,0,1],[21,0,-4],[17,0,-5],[14,0,-5]])
const cameraRail=path([[6.06,3.52,7.25],[4.5,2.15,7.2],[5.3,2.65,9],[7.6,3,9],[10,4.8,13],[8,5.2,22],[3,6.3,25],[12,4.7,25],[15,5.2,17],[12,5.8,6],[8,5,3],[16,11,11],[24,26,28],[25,36,35],[18,36,35],[11,27,30]])
const clamp=T.MathUtils.clamp, smooth=T.MathUtils.smoothstep
function Stage({onReady,lot}:Projection & {onReady:()=>void}){
 const kit=useMemo(()=>{const k=new Kit();workshop(k);return k},[])
 const door=useMemo(()=>{const k=new Kit();for(let i=0;i<20;i++)k.box(0,.073+i*.143,0,4.66,.14,.12,i===0?yellow:'#404b59');return k},[])
 const car=useRef<T.Group>(null!),shutter=useRef<T.Group>(null!),sun=useRef<T.DirectionalLight>(null!),fill=useRef<T.HemisphereLight>(null!)
 const lean=useRef(0)
 const t=useRef(useTour.getState().progress),travel=useRef(0),steer=useRef(0),clock=useRef(0)
 const gear=useTour(s=>s.gear),stage=useTour(s=>s.stage)
 const bike=gear===0&&stage>0
 const print=usePrint(car,bike)
 const announced=useRef(false)
 const quality=useTour(s=>s.quality)
 const stats=useRef({time:0,frames:0,slow:0})
 const cool=useMemo(()=>new T.Color(morning.salvia),[]),warm=useMemo(()=>new T.Color(morning.lemon),[])
 const haze=useMemo(()=>new T.Color(morning.sulphur),[])
 const beams=useRef<T.Group>(null!)
 const anchor=useMemo(()=>vec(0,0,0),[])
 useFrame(({camera,gl,scene,size,pointer,setDpr},elapsed)=>{
 const dt=Math.min(elapsed,.08)
 const cam=camera as T.PerspectiveCamera
 const rate=1-Math.exp(-dt*7)
 const prog=useTour.getState().progress
 if(clock.current===0)t.current=prog
 clock.current+=dt
 const timeline=t.current=T.MathUtils.lerp(t.current,prog,rate)
 const opening=chapter(timeline)
 scene.userData.opening=opening
 const painted=print(opening,dt)
 if(!announced.current&&(painted||clock.current>3||opening>.63)){
  announced.current=true
  requestAnimationFrame(onReady)
 }
 const base=Math.max(0,timeline)
 // Enter the existing rail at rest without changing its stop positions.
 const p=canvasEnabled && base<.064 ? base*(base/.064)*(2-base/.064) : base
 const day=smooth(p,.06,.77)
 const f=smooth(p,.1,.81)
 const u=.06*smooth(p,.08,.24)+.94*f
 const location=track.getPointAt(u)
 const heading=track.getTangentAt(u)
 const bend=track.getTangentAt(Math.min(1,u+.032))
 travel.current=track.getLength()*u;steer.current=clamp(Math.atan2(bend.x*heading.z-bend.z*heading.x,bend.dot(heading)),-.42,.42)
 lean.current=T.MathUtils.damp(lean.current,steer.current*(bike?-.26:.056),12,dt)
 car.current.position.copy(location);car.current.rotation.y=Math.atan2(heading.x,heading.z)
 shutter.current.position.y=2.13+1.16*smooth(p,0,.137)
 const view=cameraRail.getPoint(p)
 const lift=smooth(p,.69,.865)
 const course=smooth(p,.13,.215)*(1-smooth(p,.29,.38))
 const look=location.clone().add(vec(0,bike?.72:.94,0)).lerp(vec(10,0,5),lift)
 const shift=(gear-1)*course*.62
 anchor.x=T.MathUtils.lerp(anchor.x,shift,rate)
 anchor.y=T.MathUtils.damp(anchor.y,pointer.x,5,dt)
 anchor.z=T.MathUtils.damp(anchor.z,pointer.y,5,dt)
 view.x+=anchor.x+anchor.y*.14*smooth(p,0,.07);view.y+=anchor.z*.09*smooth(p,0,.07)
 if(!canvasEnabled)view.z+=.5*Math.exp(-clock.current*1.8)*(1-smooth(p,.06,.145))
 const aspect=size.width/size.height
 // Protect a full bumper margin in the tightest orbit. Bias towards the
 // smaller scooter without clipping the road furniture.
 const distance=view.distanceTo(look)
 const minDistance=7.92
 const radius=Math.max(distance,minDistance)*(bike?1-.22*course:1)
 view.sub(look).setLength(radius).add(look)
 cam.position.copy(view);cam.lookAt(look)
 cam.fov=(29+9*smooth(p,.09,.35)+9*lift)*Math.max(1,1.58/aspect)
 cam.setViewOffset(size.width,size.height,-size.width*(.199-.037*lift),-size.height*.016,size.width,size.height)
 direct(cam,opening,size.width,size.height)
 cam.updateProjectionMatrix()
 if(lot.current)projectLot(lot.current,cam,p>.865&&Math.abs(prog-p)<.002)
 scene.userData.day=day
 const key=sun.current
 key.intensity=(alternate?1.13:1.6)+day*3.37
 key.color.copy(cool).lerp(warm,smooth(p,.07,.48))
 // Keep the shadow projection fixed in world space while tracking around the loop.
 key.position.set(23,15+day*10,31)
 key.target.position.set(10,0,5);key.target.updateMatrixWorld()
 fill.current.intensity=.43+day*.39
 scene.environmentIntensity=(alternate?.57:.37)+day*.064
 scene.environmentRotation.y=.32+.4*f+anchor.y*.025
 const fog=scene.fog as T.Fog
 fog.color.set(morning.medici).lerp(haze,day);fog.near=10+lift*34;fog.far=47+lift*44

 beams.current.visible=!bike
 const ignition=smooth(clock.current,.07,.65)*(1-.85*day)*(.18+.82*smooth(opening,.5,.75)+.7*(1-smooth(opening,.22,.69))*(useTour.getState().hour===2?1:0))
 beams.current.children.forEach(g=>g.children.forEach((pool,i)=>{
  const m=pool.children[0] as T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>
  m.material.opacity=(i===0?.63:.4)*ignition
 }))
  const s=stats.current;s.time+=elapsed;s.frames++
 if(s.time>=1){
 const fps=Math.round(s.frames/s.time)
 gl.domElement.dataset.perf=JSON.stringify({fps,ms:+(s.time*1000/s.frames).toFixed(2),...gl.info.memory,calls:gl.info.render.calls,triangles:gl.info.render.triangles,dpr:gl.getPixelRatio(),opening:opening.toFixed(3),p:p.toFixed(3)})
 if(quality==='auto'){
 s.slow=fps<27?s.slow+1:0
 if(s.slow===3)setDpr(.9)
 }
 s.frames=s.time=0
 }
 })
 return <>
 <ReflectionStage/><Sky/>
 {canvasEnabled&&<Dust/>}
 <color attach="background" args={['#f7c896']}/><fog attach="fog" args={['#59657a',12,45]}/>
 <hemisphereLight ref={fill} color="#b5d5ff" groundColor={morning.medici}/>
 <directionalLight ref={sun} color="#ffddaa" castShadow key={quality} shadow-mapSize={quality==="cinema"?[4096,4096]:quality==="light"?[1024,1024]:[2048,2048]} shadow-camera-near={.5} shadow-camera-far={74} shadow-camera-left={-31} shadow-camera-right={31} shadow-camera-top={30} shadow-camera-bottom={-30} shadow-bias={-.00012} shadow-normalBias={.018}/>
 <pointLight position={[-.3,2.16,-4.65]} intensity={35} distance={8} decay={2} color="#ff9430"/>
 <pointLight position={[4.5,4.5,3]} intensity={22} distance={7} color="#adcfff"/>
 <pointLight position={[-2.55,2.76,-1.3]} intensity={8} distance={4} color="#ffad58"/>
 <pointLight position={[1.94,2.9,-1.1]} intensity={17} distance={6} color="#ffbd74"/>
 <Tarmac/><Campus/><Parts kit={kit}/>
 <group position-z={-2.09} ref={shutter}><Parts kit={door}/></group>
 <Soft x={-2.55} y={2.76} z={-1.48} w={2.05} d={2.05} tint="#ffaf60" glow opacity={.64}/>
 <Soft x={2.55} y={2.76} z={-1.49} w={2.05} d={2.05} tint="#ffaf60" glow opacity={.64}/>
 <Soft x={0} y={.011} z={-2.15} w={9} d={1.05} opacity={.53}/>
 <Soft x={-2.3} z={1} w={1.4} d={2.7}/><Soft x={2.97} z={-.42} w={2.3} d={1.2}/>
 <Sign text="07" x={2.55} y={2.06} z={-1.785} w={.45} h={.44} bg={yellow} fg={ink}/>
 <Sign text="FIRSTGEAR" x={0} y={3.77} z={-1.766} w={3.62} h={.58} fg={cream}/>
 <Sign text="06" x={-5.08} y={2} z={-2.207} w={1.47} h={1.08} bg="#3b454f"/>
 <group ref={car}><Vehicle travel={travel} lean={lean} steer={steer} scooter={bike} color={stage===0?morning.vermilion:[morning.amber,morning.vermilion,morning.amber,morning.salvia][gear]}/>
 <Soft w={bike?1.3:3.04} d={bike?2.7:5.2}/><Soft w={bike?1:2.15} d={bike?2:4} y={.022}/>
 <group ref={beams}>{[-1,1].map(i=><group key={i}>
 <Soft x={i*.56} z={2.09} y={.64} w={1.46} d={1.46} glow tint="#ffcc88" opacity={.57}/>
 <Soft x={i*.58} z={3.7} y={.03} w={2} d={4.6} glow tint="#ffcb83" opacity={.35}/>
 </group>)}</group>
 {[-1,1].map(i=><group key={i}>
 {[-1,1].map(j=><Soft key={j} x={bike?0:.77*j} y={.024} z={(bike?.65:1.27)*i} w={bike?.33:.54} d={.82} opacity={.88}/>)}
 </group>)}</group></>
}
export default function World({onReady,onFail,lot,paused}:Props){
 const quality=useTour(s=>s.quality)
 const [awake,wake]=useState(true)
 useEffect(()=>{function change(){wake(!document.hidden)}document.addEventListener('visibilitychange',change);return()=>document.removeEventListener('visibilitychange',change)},[])
 return <Canvas shadows dpr={quality==="cinema"?Math.min(2,Math.max(1.5,devicePixelRatio)):quality==="light"?.85:quality==="high"?1.25:[1,1.5]} frameloop={paused?'never':awake?'always':'demand'} camera={{near:.08,far:155}} gl={{antialias:true,toneMapping:alternate?T.AgXToneMapping:T.ACESFilmicToneMapping}} onCreated={({gl})=>{gl.domElement.addEventListener('webglcontextlost',()=>{if(gl.domElement.isConnected)onFail()},{once:true});gl.toneMappingExposure=alternate?1.3:1.05}}>
 <Stage onReady={onReady} lot={lot}/></Canvas>
}
