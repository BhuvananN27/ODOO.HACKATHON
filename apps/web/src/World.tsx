import {Canvas,useFrame} from '@react-three/fiber'
import {Environment} from '@react-three/drei'
import {useEffect,useMemo,useRef,useState} from 'react'
import * as T from 'three'
import {Kit,Parts,Sign,Tarmac,Soft,workshop,ink,yellow,cream} from './Set'
import {useTour} from './scene'
import Campus from './Campus'
import Vehicle from './Vehicle'

type Props={onReady:()=>void,onFail:()=>void}
const vec=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const path=(a:number[][])=>new T.CatmullRomCurve3(a.map(([x,y,z])=>vec(x,y,z)),false,'catmullrom',.38)
const track=path([[0,0,0],[0,0,4],[0,0,10],[1,0,14],[5,0,16],[12,0,16],[18,0,16],[22,0,14],[23,0,10],[23,0,1],[21,0,-4],[17,0,-5],[14,0,-5]])
const cameraRail=path([[6.06,3.52,7.25],[4.5,2.15,7.2],[5.3,2.65,9],[7.6,3,9],[10,4.8,13],[8,5.2,22],[3,6.3,25],[12,7.3,26],[16,9,18],[12,7,6],[8,5,3],[16,11,11],[24,26,28],[25,36,35],[18,36,35],[11,27,30]])
const clamp=T.MathUtils.clamp, smooth=T.MathUtils.smoothstep
function Stage({onReady}:{onReady:()=>void}){
 const kit=useMemo(()=>{const k=new Kit();workshop(k);return k},[])
 const door=useMemo(()=>{const k=new Kit();for(let i=0;i<20;i++)k.box(0,.073+i*.143,0,4.66,.14,.12,i===0?yellow:'#404b59');return k},[])
 const car=useRef<T.Group>(null!),shutter=useRef<T.Group>(null!),sun=useRef<T.DirectionalLight>(null!),fill=useRef<T.HemisphereLight>(null!)
 const t=useRef(useTour.getState().progress),travel=useRef(0),steer=useRef(0),clock=useRef(0)
 const gear=useTour(s=>s.gear),stage=useTour(s=>s.stage)
 const bike=gear===0&&stage>0
 const stats=useRef({time:0,frames:0,slow:0})
 const anchor=useMemo(()=>vec(0,0,0),[])
 useFrame(({camera,gl,scene,size,pointer,setDpr},dt)=>{
 const cam=camera as T.PerspectiveCamera
 const rate=1-Math.exp(-dt*7)
 const prog=useTour.getState().progress
 if(clock.current===0){t.current=prog;requestAnimationFrame(onReady)}
 clock.current+=dt
 const p=t.current=T.MathUtils.lerp(t.current,prog,rate)
 const day=smooth(p,.06,.77)
 const f=smooth(p,.1,.81)
 const u=.06*smooth(p,.08,.24)+.94*f
 const location=track.getPointAt(u)
 const heading=track.getTangentAt(u)
 const bend=track.getTangentAt(Math.min(1,u+.032))
 travel.current=track.getLength()*u;steer.current=clamp(Math.atan2(bend.x*heading.z-bend.z*heading.x,bend.dot(heading)),-.42,.42)
 car.current.position.copy(location);car.current.rotation.y=Math.atan2(heading.x,heading.z)
 shutter.current.position.y=2.13+1.16*smooth(p,0,.137)
 const view=cameraRail.getPoint(p)
 const lift=smooth(p,.69,.865)
 const course=smooth(p,.13,.215)*(1-smooth(p,.29,.38))
 const look=location.clone().add(vec(0,bike?.72:.94,0)).lerp(vec(10,0,5),lift)
 const shift=(gear-1)*course*.8
 anchor.x=T.MathUtils.lerp(anchor.x,shift,rate)
 view.x+=anchor.x+pointer.x*.14;view.y+=pointer.y*.09
 if(p<.105)view.z+=.5*Math.exp(-clock.current*1.8)
 const aspect=size.width/size.height
 cam.position.copy(view);cam.lookAt(look)
 cam.fov=(29+9*smooth(p,.09,.35)+9*lift)*Math.max(1,1.58/aspect)
 cam.setViewOffset(size.width,size.height,-size.width*(.199-.037*lift),-size.height*.016,size.width,size.height)
 cam.updateProjectionMatrix()
 sun.current.intensity=1.47+day*2.3
 sun.current.position.set(location.x-8,5+day*13,location.z+6)
 sun.current.target.position.copy(location);sun.current.target.updateMatrixWorld()
 fill.current.intensity=.68+day*.7
 scene.environmentIntensity=.47+day*.25
 scene.environmentRotation.y=p*1.3+pointer.x*.055
 const fog=scene.fog as T.Fog
 fog.color.set('#46547a').lerp(new T.Color('#ffd591'),day);fog.near=7+lift*32;fog.far=33+lift*39
 const s=stats.current;s.time+=dt;s.frames++
 if(s.time>=1){
 const fps=Math.round(s.frames/s.time)
 gl.domElement.dataset.perf=JSON.stringify({fps,calls:gl.info.render.calls,triangles:gl.info.render.triangles,dpr:gl.getPixelRatio(),p:p.toFixed(3)})
 if(fps<32&&++s.slow===3)setDpr(.8)
 s.frames=s.time=0
 }
 })
 return <>
 <Environment files="/studio.hdr" background={false}/>
 <color attach="background" args={['#f7c896']}/><fog attach="fog" args={['#59657a',12,45]}/>
 <hemisphereLight ref={fill} color="#b5d5ff" groundColor="#605553"/>
 <directionalLight ref={sun} color="#ffddaa" castShadow shadow-mapSize={[1536,1536]} shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={10} shadow-camera-bottom={-10} shadow-bias={-.00025} shadow-normalBias={.025}/>
 <pointLight position={[-.3,2.34,-3.45]} intensity={52} distance={8} decay={2} color="#ff9430"/>
 <pointLight position={[3.6,4.5,2]} intensity={10} distance={7} color="#adcfff"/>
 <Tarmac/><Campus/><Parts kit={kit}/>
 <group position-z={-2.09} ref={shutter}><Parts kit={door}/></group>
 <Soft x={-2.55} y={2.76} z={-1.54} w={1.65} d={1.65} tint="#ffaf60" glow opacity={.38}/>
 <Soft x={0} y={.011} z={-2.15} w={9} d={1.05} opacity={.53}/>
 <Soft x={-2.3} z={1} w={1.4} d={2.7}/><Soft x={2.97} z={-.42} w={2.3} d={1.2}/>
 <Sign text="07" x={2.55} y={2.06} z={-1.785} w={.45} h={.44} bg={yellow} fg={ink}/>
 <Sign text="FIRSTGEAR" x={0} y={3.77} z={-1.766} w={3.62} h={.58} fg={cream}/>
 <Sign text="06" x={-5.08} y={2} z={-2.207} w={1.47} h={1.08} bg="#3b454f"/>
 <group ref={car}><Vehicle travel={travel} steer={steer} scooter={bike} color={stage===0?undefined:[undefined,'#ffa514','#e24e23','#7189ae'][gear]}/>
 <Soft w={bike?1.3:3.04} d={bike?2.7:5.2}/><Soft w={bike?1:2.15} d={bike?2:4} y={.022}/>
 {!bike&&[-1,1].map(i=><group key={i}>
 <Soft x={i*.56} z={2.06} y={.64} w={1.26} d={1.26} glow tint="#ffcc88" opacity={.57}/>
 <Soft x={i*.58} z={3.7} y={.03} w={2} d={4.6} glow tint="#ffcb83" opacity={.35}/>
 </group>)}</group></>
}
export default function World({onReady,onFail}:Props){
 const [awake,wake]=useState(true)
 useEffect(()=>{function change(){wake(!document.hidden)}document.addEventListener('visibilitychange',change);return()=>document.removeEventListener('visibilitychange',change)},[])
 return <Canvas shadows dpr={[1,1.5]} frameloop={awake?'always':'never'} camera={{near:.08,far:155}} gl={{antialias:true,toneMapping:T.ACESFilmicToneMapping}} onCreated={({gl})=>{gl.domElement.addEventListener('webglcontextlost',onFail);gl.toneMappingExposure=1.12}}>
 <Stage onReady={onReady}/></Canvas>
}
