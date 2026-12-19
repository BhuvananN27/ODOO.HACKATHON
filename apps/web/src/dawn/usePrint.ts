import {useLayoutEffect,useMemo,type RefObject} from 'react'
import {useThree} from '@react-three/fiber'
import * as T from 'three'
import study from './study.glsl?raw'
import shaderText from './ink.glsl?raw'
import {canvasEnabled,reference,skies} from './director'
import {useTour} from '../scene'

function studio(){
 const plate=()=>({value:null as T.Texture|null})
 return {
  illustrator:{value:new T.Matrix4().multiplyMatrices(reference.projectionMatrix,reference.matrixWorldInverse)},
  paperA:plate(),paperB:plate(),paperC:plate(),coachwork:plate(),hasCoach:{value:0},
  chapterT:{value:1},lightHours:{value:new T.Vector3(1,0,0)},
  pigment:{value:0},airTime:{value:0},
  treatment:{value:import.meta.env.DEV?Number(new URLSearchParams(location.search).get('study')):0}
 }
}

// Materials belong to this Stage. Geometries and source GLTFs stay untouched.
// Compose with existing clearcoat, wind, glass and asphalt shader hooks.
function fit(m:T.Material, surface:number, u:ReturnType<typeof studio>){
 const original=m.onBeforeCompile, key=m.customProgramCacheKey
 const program=key.call(m)
 const sky=m instanceof T.ShaderMaterial
 m.customProgramCacheKey=()=>program+'-firstlight-ink'
 m.onBeforeCompile=function(shader,renderer){
  original.call(this,shader,renderer)
  Object.assign(shader.uniforms,u,{surface:{value:surface}})
  const vertex=sky?'ray=position;':'#include <project_vertex>'
  shader.vertexShader='varying vec3 sheetPoint;\n'+shader.vertexShader.replace(vertex,vertex+'\n sheetPoint='+
    (sky?'position+vec3(4.,.45,7.45);':'cameraPosition+transpose(mat3(viewMatrix))*mvPosition.xyz;'))
  const end=sky?'#include <colorspace_fragment>':'#include <dithering_fragment>'
  const normal=m instanceof T.MeshStandardMaterial?'normalize(transpose(mat3(viewMatrix))*normal)':'vec3(0.,0.,1.)'
  const variant=import.meta.env.DEV && u.treatment.value>=3
  const source=variant?'const float isLeaf='+(m.vertexColors?'1.0':'0.0')+';\n'+shaderText.replace('if(chapterT>=.946)',study+'\n if(chapterT>=.946)'):shaderText
  shader.fragmentShader=source+'\n'+shader.fragmentShader.replace(end,end+'\n gl_FragColor=printFrame(gl_FragColor,'+normal+');')
 }
 m.needsUpdate=true
 return ()=>{m.onBeforeCompile=original;m.customProgramCacheKey=key;m.needsUpdate=true}
}

export function usePrint(car:RefObject<T.Group>,bike:boolean){
 const scene=useThree(s=>s.scene)
 const u=useMemo(studio,[])
 const maps=useMemo(()=>[u.paperA,u.paperB,u.paperC,u.coachwork],[u])
 const weight=useMemo(()=>new T.Vector3(),[])
 useLayoutEffect(()=>{
  if(!canvasEnabled)return
  const restore=new Map<T.Material,()=>void>()
  const body=new Set<T.Object3D>()
  car.current.traverse(o=>body.add(o))
  scene.traverse(o=>{
   if(!(o instanceof T.Mesh))return
   const m=o.material
   if(!m || Array.isArray(m) || restore.has(m))return
   if(m.transparent && !(m instanceof T.MeshPhysicalMaterial) && !body.has(o))return
   if(m instanceof T.MeshBasicMaterial && m.transparent)return
   const k=o.name.split('_').pop()
   const type=!body.has(o)?0:m.transparent&&m.map?5:k==='enamel'?1:k==='glass'?2:o.name.startsWith('wheel')?3:4
   restore.set(m,fit(m,type,u))
  })
  return ()=>restore.forEach(undo=>undo())
 },[scene,car,bike,u])
 useLayoutEffect(()=>{
  if(!canvasEnabled)return
  const loader=new T.TextureLoader()
  const loading=new Set<number>()
  u.pigment.value=u.hasCoach.value=0
  let active=true
  const approved=import.meta.env.DEV && new URLSearchParams(location.search).has('approved')
  const artwork=[approved?'morning':'gouache',...skies.slice(1),'coach']
  function load(i:number){
   if(loading.has(i))return
   loading.add(i)
   loader.load('/daybreak/'+artwork[i]+'.webp',tex=>{
    if(!active){tex.dispose();return}
    tex.anisotropy=4
    maps[i].value=tex
    if(!i)u.pigment.value=1
    if(i===3)u.hasCoach.value=1
   },undefined,()=>{
    loading.delete(i)
    if(active && i===0 && artwork[0]!=='morning'){artwork[0]='morning';load(0)}
   })
  }
  load(0)
  if(!approved)load(3)
  load(useTour.getState().hour)
  const unsubscribe=useTour.subscribe((s,old)=>{if(s.hour!==old.hour)load(s.hour)})
  return ()=>{active=false;unsubscribe();maps.forEach(slot=>{slot.value?.dispose();slot.value=null})}
 },[maps,u])
 return (t:number,dt:number)=>{
  if(!canvasEnabled)return true
  u.chapterT.value=t
  u.airTime.value+=dt
  const i=useTour.getState().hour
  if(maps[i].value){
   weight.set(0,0,0).setComponent(i,1)
   u.lightHours.value.lerp(weight,1-Math.exp(-dt*8))
   if(weight.distanceToSquared(u.lightHours.value)<.00001)u.lightHours.value.copy(weight)
  }
  return !!(maps[0].value && (maps[3].value || (import.meta.env.DEV && location.search.includes('approved'))))
 }
}
