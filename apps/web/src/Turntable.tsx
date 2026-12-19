import {useEffect,useRef,useState} from 'react'
import {Canvas,useFrame,useThree} from '@react-three/fiber'
import * as T from 'three'
import Vehicle from './TourVehicle'
import {ReflectionStage} from './Daybreak'
import {Soft} from './TourSet'
import {morning} from './palette'
import {RotateCcw,RotateCw} from 'lucide-react'

function RotatingDeck({angle}:{angle:number}){
 const deck=useRef<T.Group>(null!)
 const redraw=useThree(s=>s.invalidate)
 useEffect(()=>{redraw()},[angle,redraw])
 useFrame(({camera,size,scene,invalidate},dt)=>{
 scene.environmentIntensity=.43
 camera.position.set(0,3.55,Math.max(8.9,9.7/size.width*size.height))
 camera.lookAt(0,.74,0)
 deck.current.rotation.y=T.MathUtils.damp(deck.current.rotation.y,angle,12,Math.min(dt,.1))
 if(Math.abs(angle-deck.current.rotation.y)>.0001)invalidate()
 })
 return <>
 <ReflectionStage/>
 <hemisphereLight intensity={.82} color="#cadfff" groundColor={morning.isabella}/>
 <directionalLight castShadow position={[-4,7,4]} intensity={3.65} color="#ffe6bc" shadow-mapSize={[1536,1536]} shadow-camera-far={18} shadow-normalBias={.01} shadow-bias={-.00016}/>
 <directionalLight position={[3,2,-4]} color={morning.salvia} intensity={1.85}/>
 <group ref={deck} rotation-y={-.87}>
 <mesh position-y={-.158} receiveShadow><cylinderGeometry args={[2.68,2.74,.316,112]}/><meshStandardMaterial color="#ecd9b5" roughness={.52}/></mesh>
 <mesh position-y={-.34}><cylinderGeometry args={[2.69,2.61,.082,112]}/><meshStandardMaterial color={morning.tyrian}/></mesh>
 <mesh position-y={-.2}><cylinderGeometry args={[2.73,2.73,.042,112]}/><meshStandardMaterial color={morning.vermilion}/></mesh>
 {[2.4,2.5].map(r=><mesh key={r} rotation-x={-Math.PI/2} position-y={.004}><ringGeometry args={[r,r+.016,128]}/><meshBasicMaterial color={morning.isabella}/></mesh>)}
 <Vehicle color={morning.vermilion} lights={false}/>
 <Soft w={3.25} d={5} opacity={.85}/><Soft w={2.14} d={4.2} y={.019}/>
 </group>
 </>
}
export default function Turntable(){
 const [angle,set]=useState(-.87)
 const drag=useRef<number|null>(null)
 return <div className="turntable">
 <div className="turn-drag" onPointerDown={e=>{drag.current=e.clientX;e.currentTarget.setPointerCapture(e.pointerId)}}
 onLostPointerCapture={()=>drag.current=null} onPointerMove={e=>{
 if(drag.current===null)return
 const change=(e.clientX-drag.current)*.012
 drag.current=e.clientX
 set(a=>a+change)
 }}>
 <Canvas frameloop="demand" shadows camera={{fov:33}} gl={{alpha:true,antialias:true}} dpr={[1,1.5]}>
 <RotatingDeck angle={angle}/>
 </Canvas></div>
 <div className="turn-controls"><button aria-label="Rotate left" onClick={()=>set(a=>a-.72)}><RotateCcw size={18}/></button>Drag to rotate<button aria-label="Rotate right" onClick={()=>set(a=>a+.72)}><RotateCw size={18}/></button></div>
 </div>
}
