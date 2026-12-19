import {useEffect,useMemo,useRef,useState} from 'react'
import {Canvas,useFrame} from '@react-three/fiber'
import {Environment} from '@react-three/drei'
import * as T from 'three'
import {Kit,Parts,Sign,Soft,Tarmac,ink,yellow,cream} from './Set'
import Vehicle from './Vehicle'
import {SafeScene,canRender} from './Landing'
type ID=number|string
type Props={targets:number[],fallback:()=>void,vehicles:{id:ID,type:string,name:string,status:string}[],selected:ID|null,onSelect:(id:any)=>void}
const bay=(i:number)=>[(i%6-2.5)*3.2,Math.floor(i/6)*6.1-6.1]
function Workshop({vehicles,targets,selected,onSelect,focus,setFocus}:Props&{focus:boolean,setFocus:(v:boolean)=>void}){
 const kit=useMemo(()=>{
 let k=new Kit(),b=k.box
 for(let row=0;row<3;row++){
 const z=bay(row*6)[1]
 for(let i=0;i<7;i++)b((i-3)*3.2,.018,z,.065,.02,4.96,cream)
 b(0,.015,z-2.5,19.2,.02,.065,cream)
 for(let i=0;i<6;i++){let x=bay(i)[0];b(x,.09,z-2.24,1.73,.18,.21,yellow);for(let d of [-.5,0,.5])b(x+d,.1,z-2.24,.16,.19,.22,ink)}
 }
 b(0,1.6,-9.4,22,3.2,.4,ink);b(0,1,-9.19,22,.24,.06,yellow)
 b(0,3.34,-9.36,22.4,.3,1.25,'#58616e')
 for(let i=-3;i<=3;i++){b(i*3.2,1.6,-9,.21,3.2,.25,'#909298');k.light(i*3.2,2.9,-8.82,.14,.4,.1,'#ffe8ad')}
 for(let x of [-10.5,10.5]){b(x,.34,0,.42,.68,19,ink);for(let i=0;i<8;i++)k.cone(x*.955,i*2.25-8)}
 return k
 },[])
 const aim=useRef(new T.Vector3()),pos=new T.Vector3(),target=new T.Vector3()
 const idx=vehicles.findIndex(v=>v.id===selected)
 useFrame(({camera,size,invalidate},dt)=>{
 let [x,z]=bay(idx),close=idx>=0&&focus
 let distance=Math.max(1,1.32*size.height/size.width)
 if(close){pos.set(x+3,7*distance,z+7*distance);target.set(x,0,z)}
 else {pos.set(.001,24*distance,16*distance);target.set(0,0,0)}
 let t=matchMedia('(prefers-reduced-motion:reduce)').matches?1:1-Math.exp(-dt*7)
 camera.position.lerp(pos,t);aim.current.lerp(target,t);camera.lookAt(aim.current);if(camera.position.distanceToSquared(pos)+aim.current.distanceToSquared(target)>.00001)invalidate()
 })
 return <><Environment files="/studio.hdr" environmentIntensity={.44}/>
 <hemisphereLight intensity={1.4} color="#dae8ff" groundColor="#696279"/>
 <directionalLight position={[-9,14,5]} intensity={2.1} color="#ffe2b1" castShadow shadow-mapSize={[1024,1024]} shadow-camera-left={-16} shadow-camera-right={16} shadow-camera-top={16} shadow-camera-bottom={-16} shadow-bias={-.0004}/>
 <Tarmac w={23} d={21} z={0}/><Parts kit={kit}/>
 <Sign text="FIRSTGEAR   /   SERVICE" x={0} y={2} z={-9.16} w={5.8} h={.66}/>
 {vehicles.map((v,i)=>{
 const [x,z]=bay(i),s=v.type==='scooter',fault=v.status!=='operational',active=i===idx
 const transfer=targets.includes(Number(v.id)),tint=fault?'#ff6846':active?yellow:transfer?'#8dc9ff':'#4ed5aa'
 return <group key={v.id} position={[x,0,z]} onClick={e=>{e.stopPropagation();onSelect(v.id);setFocus(true)}} onPointerOver={e=>{e.stopPropagation();document.body.style.cursor='pointer'}} onPointerOut={()=>document.body.style.cursor=''}>
 <Vehicle scooter={s} fleet color={v.name==='Car 7'?yellow:['#e0e5ec','#447f93','#cf562e','#e5dfcf'][i%4]} lights={active&&!fault}/>
 <Soft y={.04} w={s?1.3:3} d={s?2.8:5}/>
 <mesh position={[0,.06,0]} rotation-x={-Math.PI/2} scale={[1,s?1:1.6,1]}><ringGeometry args={[active?1.36:1.415,1.45,56]}/><meshBasicMaterial color={tint} toneMapped={false}/></mesh>
 <group position={[0,.38,s?1.6:2.51]} rotation-x={-.82}><Sign text={(fault?'!  ':active?'›  ':transfer?'→ ':'')+v.name} x={0} y={0} z={0} w={2.18} h={.68} bg={active||fault||transfer?tint:ink} fg={active||fault||transfer?ink:cream}/></group>
 <mesh position-y={.65}><boxGeometry args={[2.9,1.4,4.7]}/><meshBasicMaterial transparent opacity={0} depthWrite={false}/></mesh></group>
 })}</>
}
export default function Fleet(props:Props){
 const [live]=useState(canRender),[focus,setFocus]=useState(false)
 const el=useRef<HTMLDivElement>(null),[visible,setVisible]=useState(true)
 useEffect(()=>{if(!live)props.fallback(); const io=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting));io.observe(el.current!);return ()=>{io.disconnect();document.body.style.cursor=''}},[])
 return <div ref={el} style={{position:'relative',height:'100%',width:'100%',background:'#151b24'}}>
 {live?<SafeScene><Canvas onCreated={({gl})=>gl.domElement.addEventListener("webglcontextlost",props.fallback,{once:true})} frameloop={visible?'demand':'never'} shadows dpr={[1,1.35]} camera={{position:[0,24,16],fov:48}}><Workshop {...props} focus={focus} setFocus={setFocus}/></Canvas>
 <button style={{position:'absolute',top:8,left:8,background:'#111820',color:cream,padding:'8px 14px',minHeight:44,border:'1px solid #67717c',borderRadius:4}} onClick={()=>setFocus(!focus)}>{focus?'All bays':'Focus bay'}</button></SafeScene>:<p style={{padding:20}}>Opening the workshop plan…</p>}
 </div>
}