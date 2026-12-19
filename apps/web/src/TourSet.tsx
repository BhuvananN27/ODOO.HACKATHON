import {useMemo,useEffect} from 'react'
import {useGLTF} from '@react-three/drei'
import {useFrame,useLoader} from '@react-three/fiber'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export const ink='#212936',yellow='#ffae27',cream='#f8eee0',metal='#667586',rubber='#161c24'
type Part=[number,number,number,number,number,number,string,number?,number?]
// Batch repeating scale-model parts into one draw per geometry.
export class Kit {
 details:Part[]=[];panes:Part[]=[]
 detail=(...p:Part)=>this.details.push(p)
 pane=(...p:Part)=>this.panes.push(p)
 boxes:Part[]=[];rods:Part[]=[];leaves:Part[]=[];strips:Part[]=[];cones:Part[]=[]
 box=(...p:Part)=>this.boxes.push(p)
 rod=(x:number,y:number,z:number,r:number,h:number,c:string)=>this.rods.push([x,y,z,r,h,r,c])
 light=(...p:Part)=>this.strips.push(p)
 cone(x:number,z:number){
 this.box(x,.032,z,.37,.064,.37,rubber,.14)
 this.rod(x,.081,z,.149,.038,ink);this.rod(x,.579,z,.055,.046,'#ec4c16')
 for(let i=0;i<4;i++)this.cones.push([x,.126+i*.128,z,.14-i*.029,.132,.14-i*.029,i===2?cream:'#ff5310'])
 }
 trees:Part[]=[];copper:Part[]=[]
 tree(x:number,z:number,h=1){
 const phase=Math.sin(x*13.6+z*3.75)
 const group=phase>.69?this.copper:this.trees
 const r=h*(.9+.14*phase)
 group.push([x,0,z,r,h,r,phase<-.3?'#b6d7c8':'#f3ffea',x+z])
 }
  lamp(x:number,z:number){
 this.rod(x,2,z,.057,4,ink);this.rod(x,.34,z,.128,.68,metal)
 this.rod(x,.091,z,.21,.182,rubber)
 this.rod(x,.65,z,.144,.125,yellow)
 this.rod(x,3.9,z,.084,.31,metal)
 this.detail(x,3.65,z+.17,.059,.079,.34,metal)
 this.box(x,4,z+.37,.12,.09,.87,ink);this.box(x,3.93,z+.86,.32,.12,.72,ink);this.light(x,3.86,z+.86,.26,.04,.59,'#ffdf9a')
 }
}
function Grove({kit:k}:{kit:Kit}){
 const {nodes}=useGLTF('/models/grove.glb',false)
 const wind=useMemo(()=>({value:0}),[])
 useFrame(({clock})=>{wind.value=clock.elapsedTime})
 const material=useMemo(()=>{
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.91})
 m.onBeforeCompile=shader=>{
   shader.uniforms.breeze=wind
   shader.vertexShader='uniform float breeze;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     float lift=smoothstep(1.3,4.6,position.y);
     transformed.x+=lift*.044*sin(breeze*1.2+instanceMatrix[3].z+position.y);
     transformed.z+=lift*.021*sin(breeze*1.76+instanceMatrix[3].x);
   `)
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     outgoingLight+=diffuseColor.rgb*vec3(.085,.105,.061);
     #include <opaque_fragment>
   `)
 }
 return m
 },[wind])
 const groups=useMemo(()=>[k.trees,k.copper,k.leaves].map((list,i)=>{
 const geom=(nodes[['RainTree','CopperTree','Hedge'][i]] as T.Mesh).geometry
 const mesh=new T.InstancedMesh(geom,material,list.length)
 const dummy=new T.Object3D()
 list.forEach(([x,y,z,w,h,d,tint,yaw=0,roll=0],j)=>{
 dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,yaw,roll)
 dummy.updateMatrix();mesh.setMatrixAt(j,dummy.matrix);mesh.setColorAt(j,new T.Color(tint))
 })
 mesh.castShadow=true;mesh.receiveShadow=true
 return mesh
 }),[k,nodes,material])
 useEffect(()=>()=>{groups.forEach(m=>m.dispose());material.dispose()},[groups,material])
 return <>{groups.map((mesh,i)=><primitive key={i} object={mesh}/>)}</>
}

export function Parts({kit:k}:{kit:Kit}){
 const objects=useMemo(()=>[k.boxes,k.rods,[] as Part[],k.strips,k.cones,k.details,k.panes].map((parts,i)=>{
 if(!parts.length)return
 const geometry=i===1?new T.CylinderGeometry(1,1,1,12):i===2?new T.IcosahedronGeometry(1,1):i===3||i>=5?new T.BoxGeometry():i===4?new T.CylinderGeometry(.68,1,1,18):new RoundedBoxGeometry(1,1,1,1,.028)
 const mesh=new T.InstancedMesh(geometry,i===3?new T.MeshBasicMaterial({color:new T.Color(3,2.5,2),toneMapped:false}):new T.MeshStandardMaterial({roughness:i===2?.92:i===6?.16:.64,metalness:i===6?.52:i===0?.09:0}),parts.length)
 const dummy=new T.Object3D()
 parts.forEach(([x,y,z,a,b,c,tint,yaw=0,roll=0],n)=>{
 dummy.position.set(x,y,z);dummy.scale.set(a,b,c);dummy.rotation.set(0,yaw,roll);dummy.updateMatrix()
 mesh.setMatrixAt(n,dummy.matrix);mesh.setColorAt(n,new T.Color(tint))
 })
 mesh.castShadow=i!==3;mesh.receiveShadow=true
 return mesh
 }),[k])
 useEffect(()=>()=>objects.forEach(m=>{m?.geometry.dispose();m?.material.dispose();m?.dispose()}),[objects])
 return <>{(k.trees.length||k.leaves.length)>0&&<Grove kit={k}/>}{objects.map((m,i)=>m?<primitive key={i} object={m}/>:null)}</>
}
export function Sign({text,x,y,z,w,h,bg=ink,fg=cream,angle=0}:{text:string,x:number,y:number,z:number,w:number,h:number,bg?:string,fg?:string,angle?:number}){
 const map=useMemo(()=>{
 let c=document.createElement('canvas');c.width=Math.min(1024,Math.round(160*w/h));c.height=160
 let ctx=c.getContext('2d')!;ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,160);ctx.fillStyle=fg;ctx.font='900 120px Arial';ctx.textAlign='center';ctx.fillText(text,c.width/2,121,c.width*.89)
 let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
 },[text,bg,fg,w,h])
 useEffect(()=>()=>map.dispose(),[map])
 return <mesh position={[x,y,z]} rotation-y={angle}><planeGeometry args={[w,h]}/><meshBasicMaterial map={map} toneMapped={false}/></mesh>
}
export function Soft({x=0,y=.015,z=0,w=3,d=5,opacity=.9,tint='#000000',glow=false}:{x?:number,y?:number,z?:number,w?:number,d?:number,opacity?:number,tint?:string,glow?:boolean}){
 const map=useMemo(()=>{
 let c=document.createElement('canvas');c.width=c.height=128
 let ctx=c.getContext('2d')!,g=ctx.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'white');g.addColorStop(glow?.14:.52,glow?'rgba(255,255,255,.45)':'rgba(255,255,255,.84)');g.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
 return new T.CanvasTexture(c)
 },[glow]);useEffect(()=>()=>map.dispose(),[map])
 const plane=<mesh rotation-x={glow&&w===d?0:-Math.PI/2}><planeGeometry args={[w,d]}/><meshBasicMaterial transparent map={map} color={tint} opacity={opacity} fog={!glow} depthWrite={false} toneMapped={false} blending={glow?T.AdditiveBlending:T.NormalBlending}/></mesh>
 return <group position={[x,y,z]}>{plane}</group>
}
export function Tarmac({w=90,d=80,z=8}:{w?:number,d?:number,z?:number}){
 const surface=useLoader(T.TextureLoader,'/asphalt.webp')
 const map=useMemo(()=>{
 const t=surface.clone()
 t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(w/8,d/8)
 t.anisotropy=8;t.needsUpdate=true;return t
 },[surface,w,d])
 useEffect(()=>()=>map.dispose(),[map])
 return <mesh rotation-x={-Math.PI/2} position-z={z} receiveShadow><planeGeometry args={[w,d]}/><meshStandardMaterial color="#464b59" map={map} roughness={1} roughnessMap={map} bumpMap={map} bumpScale={.003} onBeforeCompile={w>30?roadShader:floorShader}/></mesh>
}

const floorShader:T.Material['onBeforeCompile']=shader=>{
 shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
 float aggregate = texture2D(map, vMapUv).b;
 diffuseColor.rgb *= .48+aggregate;
 `)
}

const roadShader:T.Material['onBeforeCompile']=(shader,renderer)=>{
 floorShader(shader,renderer)
 shader.vertexShader='varying vec2 street;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
 #include <begin_vertex>
 street=(modelMatrix * vec4(position,1.)).xz;
 `)
 shader.fragmentShader='varying vec2 street;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
 #include <roughnessmap_fragment>
 // Continuous tyre paths through both quarter-circle turns.
 vec2 q=street-clamp(street, vec2(4.,-4.),vec2(19.,12.));
 float path=abs(length(q)-4.);
 float wear=(1.-smoothstep(.06,.39,abs(path-.76)))*smoothstep(-3.,-.8,street.y);
 float apron=abs(street.x)-.77;
 wear=max(wear,(1.-smoothstep(.05,.33,abs(apron)))*(1.-smoothstep(8.,13.,street.y)));
 float curb=min(abs(length(q)-8.4),abs(length(q)-.2));
 float shade=(1.-smoothstep(0.,.58,curb))*smoothstep(-2.,2.,street.y);
 diffuseColor.rgb*=1.-.118*wear-.32*shade;
 roughnessFactor=clamp(roughnessFactor-.085*wear,.29,.84);
 `)
}

export function workshop(k:Kit){
 const b=k.box
 b(0,2,-8,16,4,.3,ink)
 b(0,4.18,-5,16.3,.28,6.3,metal)
 b(0,3.76,-2.1,16,.8,.48,ink)
 for(const x of [-7.6,-2.55,2.55,7.6]){
 b(x,1.95,-5,.42,3.9,6,ink);b(x,1.7,-1.9,.45,3.4,.19,metal)
 b(x,.65,-1.77,.47,1.3,.12,yellow)
 for(let n=0;n<4;n++)b(x,.19+n*.29,-1.7,.48,.14,.03,ink,0,-.32)
 b(x,2.8,-1.74,.29,.38,.22,ink);k.light(x,2.76,-1.603,.22,.26,.05,'#ffd690')
 }
 for(let i=-34;i<=34;i++)b(i*.23,3.79,-1.84,.05,.78,.11,'#465260')
 for(let i=-1;i<=1;i++){
 const x=i*5.08
 b(x,3.34,-1.86,4.71,.14,.5,rubber)
 k.light(x,3.25,-1.65,3.9,.045,.065,'#ffcc83')
 if(i!==0)for(let j=0;j<23;j++)b(x,.08+j*.144,-2.27,4.69,.139,.11,j===6?yellow:'#495360')
 for(let j=0;j<3;j++)k.light(x,3.93,-3.1-1.8*j,3.8,.04,.15,'#ffe2a8')
 }
 b(0,1.8,-7.78,4.7,.35,.05,yellow)
 for(let j=0;j<4;j++)for(let i=0;i<2;i++)k.light(j*.96-1.48,2.5+i*.48,-7.75,.87,.42,.02,'#f79f51')
 for(const x of [-1.85,1.85]){
 b(x,.6,-3.76,.74,1.13,1.04,'#a6331a');b(x,1.19,-3.76,.81,.09,1.1,ink)
 for(let i=0;i<5;i++)b(x,.27+i*.18,-3.225,.59,.04,.02,metal)
 for(let i=0;i<3;i++){
  const cx=x+.189*i-.19
  k.rod(cx,1.38,-3.76,.078,.29,[yellow,cream,'#d43c19'][i])
  k.rod(cx,1.55,-3.76,.043,.054,rubber)
  k.rod(cx,1.386,-3.76,.08,.102,'#ced4d3')
 }

 b(x,.008,.48,.083,.01,4.96,'#eed5a0')
 }
 for(let i=0;i<28;i++)b(3.1+i*.36,.07,-1,.35,.14,.44,i%2?rubber:cream)
 // Cast drain grate with a recessed channel and flush edge strips.
 k.detail(0,.005,-1.44,4.24,.009,.314,rubber)
 for(let i=0;i<48;i++)k.detail(-2.068+i*.088,.011,-1.44,.047,.012,.26,'#505864')
 for(const s of [-1,1])k.detail(0,.012,-1.44+s*.15,4.27,.012,.027,metal)
 serviceBay(k)
 for(let i=0;i<3;i++)k.cone(-2.34+i*.04,.45+i*.61)
 k.cone(2.72,-.58);k.cone(3.16,-.36)
 for(let i=0;i<3;i++){k.rod(3.7,.11+.228*i,-.31,.35,.222,rubber);k.rod(3.7,.113+.228*i,-.31,.36,.04,ink)}
 for(let n=0;n<8;n++)b(3.8+n*.76,.4,-.85,.09,.79,.09,yellow)
}

function serviceBay(k:Kit){
 const b=k.box,d=k.detail
 // Standing seam roof with ridge caps, skylights and two vented extractor units.
 for(let i=0;i<29;i++)d(-7.87+i*.562,4.337,-5,.042,.052,6.15,'#8e9eaa')
 for(const s of [-1,1]){
  b(0,4.34,-5+s*3.08,16.22,.14,.13,ink)
  const x=5.36*s
  b(x,4.52,-6.51,1.96,.51,1.61,'#b3bbbf')
  k.rod(x,4.79,-6.51,.64,.06,ink)
  k.rod(x,4.86,-6.51,.17,.08,metal)
  for(let i=-4;i<=4;i++)d(x+.133*i,4.845,-6.51,.038,.034,1.06,metal)
  b(x*.45,4.41,-4.3,3.6,.18,1.57,ink)
  for(let i=-2;i<=2;i++)k.pane(x*.45+.69*i,4.52,-4.3,.64,.052,1.42,'#547387')
 }
 for(const x of [-7.6,-2.55,2.55,7.6]){
  for(const side of [-1,1]){
   d(x+side*.207,2.31,-1.752,.036,1.92,.083,ink)
   d(x+side*.139,2.75,-1.583,.029,.312,.045,metal)
   for(let j=0;j<4;j++)d(x+side*.176,.128+.369*j,-1.65,.033,.033,.022,metal)
  }
  b(x,2.98,-1.642,.409,.054,.342,rubber)
  b(x,2.535,-1.703,.36,.052,.263,rubber)
  for(let j=0;j<3;j++)d(x,2.674+.095*j,-1.568,.295,.015,.047,ink)
 }
 for(let n=-1;n<=1;n++){
  const x=n*5.08
  // Recessed tracks and maintenance brackets.
  for(let s of [-1,1]){
    d(x+2.298*s,1.66,-2.08,.123,3.3,.29,rubber)
    d(x+2.293*s,1.66,-1.924,.053,3.3,.039,metal)
  }
  if(!n)continue
  b(x,.053,-2.162,4.48,.106,.096,rubber)
  for(let j=0;j<22;j++)d(x,.146+j*.144,-2.198,4.44,.019,.035,'#212d3b')
  for(let s of [-1,1]){
   b(x+1.66*s,.665,-2.133,.34,.081,.095,ink)
   d(x+1.66*s,.692,-2.073,.274,.025,.06,metal)
  }
 }
 // Twin steel shelves, inspection lights, boxed spares and colour-coded bins.
 for(const s of [-1,1]){
  const x=s*2.04
  for(let z of [-7.26,-4.62])b(x,1.47,z,.087,2.94,.09,metal)
  for(let j=0;j<4;j++){
   const y=.646+j*.68
   b(x,y,-5.94,.55,.078,2.79,metal)
   for(let i=0;i<4;i++){
    const z=-6.925+i*.628
    b(x,y+.212,z,.44,.331,.562,[ink,'#996243','#345567','#bc4427'][(i+j)%4])
    d(x-s*.226,y+.229,z,.022,.068,.214,cream)
   }
  }
  k.light(s*1.72,1.944,-5.94,.054,.064,2.54,'#ffc278')
  for(let i=0;i<6;i++){
   b(s*1.85,.217+i*.16,-3.21,.67,.134,.034,'#992813')
   d(s*1.85,.254+i*.16,-3.177,.51,.03,.046,metal)
  }
  d(s*2.32,1.52,-3.23,.054,.18,2.29,yellow)
 }
 b(0,.503,-7.31,3.29,1,.74,'#364755')
 b(0,1.029,-7.31,3.4,.084,.79,'#ac7752')
 for(let i=-4;i<=4;i++)d(i*.34,.52,-6.921,.28,.78,.03,ink)
 k.light(0,1.954,-7.52,3.46,.053,.08,'#ffd288')
}
