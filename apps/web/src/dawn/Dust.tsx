import {useMemo,useRef} from 'react'
import {useFrame} from '@react-three/fiber'
import * as T from 'three'
import {useTour} from '../scene'

// Small backlit motes move only in the shaft between the lamp and the apron.
export function Dust(){
 const ref=useRef<T.Points>(null!)
 const motes=useMemo(()=>{
  let k=91
  const rnd=()=>((k=k*16807%2147483647)/2147483647)
  return new Float32Array(Array.from({length:52},()=>{
    const y=.45+3.4*rnd()
    return [2.15-y*.48+(rnd()-.5)*1.9,y,-1.55+3.1*rnd()]
  }).flat())
 },[])
 const u=useMemo(()=>({air:{value:0},visibleLight:{value:0}}),[])
 useFrame(({scene,clock})=>{
   const t=scene.userData.opening
   ref.current.visible=t<.73
   u.air.value=clock.elapsedTime
   u.visibleLight.value=(1-T.MathUtils.smoothstep(t,.3,.73))*(useTour.getState().hour===2?.25:1)
 })
 return <points ref={ref} renderOrder={2}>
  <bufferGeometry><bufferAttribute attach="attributes-position" args={[motes,3]}/></bufferGeometry>
  <shaderMaterial transparent depthWrite={false} blending={T.AdditiveBlending} uniforms={u}
    vertexShader={`
     uniform float air,visibleLight;
     varying float a;
     void main(){
       float seed=position.x*16.+position.z*38.;
       vec3 p=position+.12*vec3(sin(seed+air*.58),sin(air*.38+seed*3.),cos(seed+air*.35));
       a=visibleLight*(.22+.19*sin(air*.89+seed));
       vec4 v=modelViewMatrix*vec4(p,1.);
       gl_Position=projectionMatrix*v;
       gl_PointSize=clamp((22.+9.*sin(seed))/-v.z,1.,6.);
     }`}
    fragmentShader={`
     varying float a;
     void main(){gl_FragColor=vec4(1.,.78,.34,a*(1.-smoothstep(.05,.5,length(gl_PointCoord-.5))));}
    `}/>
 </points>
}
