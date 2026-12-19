import * as T from 'three'
import { useLayoutEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'

// A small reflection stage. Bright sky ports, workshop strip lights, glazed
// apartments and shaded ground have different widths in the clearcoat.
export function ReflectionStage() {
 const {gl,scene}=useThree()
 useLayoutEffect(()=>{
  const stage=new T.Scene()
  stage.background=new T.Color(.49,.72,1.12)
  const geometry=new T.BoxGeometry()
  const materials:T.MeshBasicMaterial[]=[]
  function card(x:number,y:number,z:number,w:number,h:number,d:number,r:number,g:number,b:number){
    const material=new T.MeshBasicMaterial({color:new T.Color(r,g,b)})
    const mesh=new T.Mesh(geometry,material)
    materials.push(material)
    mesh.position.set(x,y,z)
    mesh.scale.set(w,h,d)
    stage.add(mesh)
  }
  card(0,-1.7,0,90,.1,90,.085,.102,.144)
  card(0,2,-10,28,8,.2,.05,.063,.105)
  card(0,2.8,-9.7,18,.34,.2,12,7.2,3.3)
  for(let i=-2;i<=2;i++){
    card(i*3.4,1.3,-9.4,3,1.4,.1,2.7,1.6,.8)
    card(i*4.2,1.1,12,4.1,4.8+2*Math.cos(i),.25,.13,.2,.32)
    card(i*4.2,.75,11.8,3,.8,.08,.58,.82,1.2)
  }
  for(const side of [-1,1]){
    card(side*10,.65,0,.2,4.8,22,.07,.125,.19)
    for(let i=-2;i<=2;i++)card(side*9.5,1.48,i*3.4,.2,2,2.85,1.12,1.54,2.15)
    card(side*9,3.4,0,.15,.38,17,6.5,8.5,12)
  }
  card(-4,5,2,1.6,.15,14,8,10,14)
  card(4,5,2,1,.15,11,4,6,9)
  card(0,5,-3,9,.12,.45,11,6,3)
  card(-6,4.8,8,8,.9,.2,11,8.8,5.7)
  const pmrem=new T.PMREMGenerator(gl)
  const probe=pmrem.fromScene(stage,0,.1,80,{size:256})
  const previous=scene.environment
  scene.environment=probe.texture
  geometry.dispose()
  materials.forEach(m=>m.dispose())
  pmrem.dispose()
  return ()=>{scene.environment=previous;probe.dispose()}
 },[gl,scene])
 return null
}

export function Sky(){
 const uniforms=useMemo(()=>({day:{value:0},time:{value:0}}),[])
 useFrame(({clock,scene})=>{
  uniforms.day.value=scene.userData.day??0
  uniforms.time.value=clock.elapsedTime*.006
 })
 return <mesh renderOrder={-10}>
 <sphereGeometry args={[80,40,24]}/>
 <shaderMaterial depthWrite={false} side={T.BackSide} uniforms={uniforms}
 vertexShader={`
 varying vec3 ray;
 void main(){
  ray=position;
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
 }`}
 fragmentShader={`
 varying vec3 ray;
 uniform float day,time;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 void main(){
  vec3 dir=normalize(ray);
  float h=max(.0,dir.y);
  vec3 horizon=mix(vec3(.39,.35,.47),vec3(1.35,.97,.61),day);
  vec3 sky=mix(horizon,mix(vec3(.033,.078,.18),vec3(.16,.46,.87),day),smoothstep(.0,.54,h));
  vec2 uv=dir.xz/(h+.04)*vec2(1.,2.)+vec2(time,0.);
  float cloud=noise(uv)*.6+noise(uv*2.1)*.27+noise(uv*5.)*.13;
  sky=mix(sky,horizon*1.32,.5*smoothstep(.44,.72,cloud)*smoothstep(.01,.14,h));
  float sun=max(0.,dot(dir,normalize(vec3(.5,.58+day*.38,1.))));
  gl_FragColor=vec4(sky+vec3(1.,.54,.23)*pow(sun,22.)*(.32+day),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`}/>
 </mesh>
}
