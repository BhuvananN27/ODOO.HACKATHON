import {useMemo,useRef} from 'react'
import {useFrame} from '@react-three/fiber'
import * as T from 'three'
import {Kit,Parts,Sign,Soft,ink,yellow,cream,metal,rubber} from './TourSet'
import Vehicle from './TourVehicle'
import {forecourts,roadFinish} from './Street'
import {morning} from './palette'
const grass=morning.olive,pave='#9a9289'
const stops:[number,number,string,number][]=[[-4.8,3,'01  ENQUIRY',1.35],[-4.8,11,'02  ENROLLED',1.22],[4,20.7,'03  LEARNER',Math.PI],[18.8,20.7,'04  30 DAYS',Math.PI],[27.56,7.27,'05  TEST',-1.45],[26.1,-7.4,'06  LICENCE',-.94]]
function campus(){
 const k=new Kit(),b=k.box,detail=k.detail
 function building(x:number,z:number,w:number,d:number,floors:number,paint:string,trim:string,front=true){
 const h=3*floors,near=front||x===-12
 b(x,h*.5,z,w,h,d,paint)
 for(let f=0;f<floors;f++){
 let base=f*3
 b(x,base+2.86,z,w+.46,.26,d+.48,trim)
 for(let v of [-1,1])for(let n=0;n<Math.floor(w/2);n++){
 let cx=x-w/2+1+n*2
 if(front&&v===1&&Math.abs(cx-x)<(f===0?1.5:4))continue
 detail(cx,base+1.52,z+v*d/2,1.54,1.65,.18,ink)
 const lit=(n+f*2+Math.round(Math.abs(x)))%7===0
 const pane=lit?k.light:k.pane
 pane(cx,base+1.53,z+v*(d/2+.12),1.38,1.5,.05,lit?'#ae7845':(n+f)%3?'#6393a8':'#4f7283')
 if(near){
  detail(cx,base+.68,z+v*(d/2+.21),1.59,.092,.33,cream)
  for(let j=0;j<3;j++)detail(cx,base+2.17-j*.092,z+v*(d/2+.18),1.44,.054,.05,'#a18a70')
 }
 detail(cx,base+1.53,z+v*(d/2+.16),.06,1.5,.06,metal)
 detail(cx,base+2.36,z+v*(d/2+.22),1.69,.1,.54,trim)
 }
 for(let v of [-1,1])for(let n=0;n<Math.floor(d/2);n++){
 let cz=z-d/2+1+n*2
 if(x===-12&&v===1&&Math.abs(cz-z)<2)continue
 detail(x+v*w/2,base+1.55,cz,.17,1.56,1.41,ink)
 const lit=(n*3+f+Math.round(z))%6===0
 const pane=lit?k.light:k.pane
 pane(x+v*(w/2+.13),base+1.52,cz,.12,1.38,1.26,lit?'#a27147':'#56788d')
 detail(x+v*(w/2+.21),base+1.58,cz,.05,1.46,.057,metal)
 detail(x+v*(w/2+.21),base+1.96,cz,.05,.054,1.36,metal)
 detail(x+v*(w/2+.22),base+2.35,cz,.71,.12,1.66,trim)
 }
 }
 detail(x,h+.16,z,w,.24,d,paint)
 for(let s of [-1,1]){
  detail(x,h+.4,z+s*(d/2-.06),w,.32,.14,paint)
  detail(x+s*(w/2-.06),h+.4,z,.14,.32,d,paint)
 }
 // Offset water tank and roof access. Fluted shell and overflow pipe.
 for(let i=0;i<4;i++)k.rod(x+w*.25,h+1.34+i*.3,z-1,.86,.07,ink)
 detail(x+w*.25+.91,h+1.71,z-1,.081,1.47,.081,cream)
 detail(x+w*.25+.75,h+2.4,z-1,.39,.076,.088,cream)
 b(x+w*.25,h+.63,z-1,w*.28,1.05,d*.49,paint)
 k.rod(x+w*.25,h+1.83,z-1,.83,1.38,rubber)
 k.rod(x+w*.25,h+2.5,z-1,.89,.12,metal)
 if(front){
 b(x,1.21,z+d/2+.22,2.85,2.52,.24,ink)
 k.pane(x,1.25,z+d/2+.37,2.42,2.17,.08,'#577788')
 b(x,1.22,z+d/2+.46,.12,2.36,.1,cream)
 b(x,2.58,z+d/2+.98,4.89,.26,2.28,trim)

 }
 }
 // FirstGear academy and transport office flank the training loop.
 building(-12,7,9,9,2,morning.sulphur,morning.isabella,false)
 b(-7.16,3,7,1.03,6.6,3.4,ink);b(-6.9,2.73,7,2.17,.24,4.4,yellow)
 k.pane(-6.58,1.33,7,.23,2.63,2.53,'#54707d')
 building(16,-13.4,12,6,2,morning.sulphur,'#aa543b')
 b(16,4.4,-10.03,8.3,1.65,.58,ink)
 for(let i=0;i<5;i++){
 building(-23,-14+i*10,8,7,2+i%3,['#c68553','#bbb296','#c79587'][i%3],cream,false)
 building(35,-14+i*11,9,8,2+(i+1)%3,['#c39c71','#d1a797','#d8c58d'][i%3],cream,false)
 building(-14+i*10,-27,8,7,3+i%4,i%2?'#c39472':'#d6b8a0',cream,false)
 }
 detail(-13,.077,5,16,.154,32,pave);detail(-13,.176,7,14,.12,14,grass)
 detail(33,.08,6,11,.16,43,grass);detail(5,.078,-18,50,.156,19,pave)
 detail(11,.074,25,50,.148,9,grass)
 detail(11.45,.08,6,15,.16,11,pave);detail(11.42,.177,6,14.08,.042,10.2,'#797b7c')
 // Painted two-way straights, crossings, parking stalls and island.
 for(let i=0;i<32;i++){
 const c=i%2?cream:ink
 b(-4.94,.125,-.65+i*.64,.29,.25,.62,c)
 b(27.44,.12,-5+i*.83,.29,.24,.81,c)
 b(-2+i*.94,.12,20.48,.92,.24,.29,c)
 b(4.12+i*.46,.166,11.48,.45,.18,.23,c)
 b(4.12+i*.46,.166,.66,.45,.18,.23,c)
 b(4,.14,.76+i*.331,.22,.23,.321,c)
 b(18.86,.14,.76+i*.331,.22,.23,.321,c)
 }
 for(let i=0;i<6;i++){
 if(i<4)detail(-1.46,.011,3.48+i*1.84,.106,.012,1.01,cream)
 if(i<4)detail(5+i*2.52,.012,17.74,1.24,.012,.11,cream)
 if(i<5)detail(24.56,.012,11-i*2.43,.11,.012,1.21,cream)
 b(4.87+i*2.55,.212,3.49,.112,.018,4.65,cream)
 k.cone(5.2+i*2.37,10.35)
 }
 for(let i=0;i<10;i++){
 b(-4.1+i*.75,.012,11.53,.42,.012,1.75,cream)
 b(15.3,.012,12.46+i*.75,1.76,.014,.41,cream)
 b(19.91+i*.74,.012,-.8,.42,.013,1.64,cream)
 }
 roadFinish(k)
 forecourts(k)
 k.rod(11.25,.22,8.15,2.32,.23,cream)
 k.rod(11.25,.38,8.15,2.05,.21,grass)
 k.tree(11.25,8.15,.81)
 for(let i=0;i<18;i++){
 const a=i*Math.PI/9
 b(11.25+2.65*Math.cos(a),.217,8.15+2.65*Math.sin(a),.1,.02,.59,cream,-a)
 }
 for(let i=0;i<8;i++)for(const [x,z] of [[-17,i*4-8],[29,i*4-11],[-10+i*5,24],[-14+i*3.2,-10.6],[3+i*3,-20]])k.tree(x,z===9&&x===29?10.75:z,.77+.28*Math.cos(x+z))
 for(let z of [1,4,10,14,17])k.tree(-6.04,z,.76)
 for(let x of [8.8,23.4,25.6])k.tree(x,-10.8,.69)
 // Avoid the tracking camera's line of sight through the training bays.
 for(const [x,z] of [[4.6,1.27],[18.2,10.78],[-4.3,21.41],[2.1,21.41],[21,21.41],[25.7,21.41],[28.91,6.5]])k.lamp(x,z)
 for(const [x,z,,a] of stops){
  k.rod(x,1.21,z,.058,2.42,metal)
  k.rod(x,.42,z,.108,.77,ink)
  k.rod(x,.74,z,.116,.11,yellow)
  b(x+.125*Math.sin(a),2.37,z+.125*Math.cos(a),2.56,.62,.115,ink,a)
 }
 for(const [x,z,a] of signals){
  k.rod(x,1.82,z,.073,3.64,metal)
  k.rod(x,.46,z,.135,.92,rubber)
  b(x,3,z,.52,1.41,.31,rubber,a)
  for(let i=0;i<3;i++)b(x+Math.sin(a)*.238,3.63-i*.43,z+Math.cos(a)*.238,.46,.054,.34,ink,a)
 }
 for(let j=0;j<3;j++){
 // Academy roof solar array
 for(let i=0;i<5;i++)b(-14.7+j*1.64,6.4,4+i*1.59,1.5,.17,1.48,'#324d67')
 }
 return k
}
const signals=[[ -4.58,15,2.3 ],[27.79,14.7,-1.9]]
function Traffic(){
 const car=useRef<T.Group>(null!),distance=useRef(0),light=useRef<T.InstancedMesh>(null!)
 const color=useMemo(()=>new T.Color(),[])
 const active=useRef(-1)
 useFrame(({clock})=>{
 const t=clock.elapsedTime
 car.current.position.x=-29+((t*3.3+24)%70);distance.current=t*3.3
 const phase=t%14<7?2:t%14<9?1:0
 if(active.current!==phase){
  active.current=phase
  signals.forEach(([x,z,a],n)=>{
   for(let i=0;i<3;i++){
    light.current.setMatrixAt(3*n+i,new T.Matrix4().makeTranslation(x+Math.sin(a)*.157,3.42-i*.43,z+Math.cos(a)*.157))
    light.current.setColorAt(3*n+i,color.set(['#ff4933',yellow,'#35e987'][i]).multiplyScalar(i===phase?1:.065))
   }
  })
  light.current.instanceColor!.needsUpdate=true
  light.current.instanceMatrix.needsUpdate=true
 }
 })
 return <><group ref={car} rotation-y={Math.PI/2} position-z={31}><Vehicle fleet travel={distance} lights={false} color="#db6a47"/><Soft/></group>
 <instancedMesh args={[undefined,undefined,signals.length*3]} ref={light}><sphereGeometry args={[.143,12,8]}/><meshBasicMaterial toneMapped={false}/></instancedMesh></>
}
export default function Campus(){
 const k=useMemo(campus,[])
 return <><Parts kit={k}/>
 <Sign x={-6.614} y={4} z={7} w={3.4} h={.8} text="FirstGear" angle={Math.PI/2} fg={yellow}/>
 <Sign x={-6.614} y={3.4} z={7} w={3.4} h={.35} text="DRIVING  ACADEMY" angle={Math.PI/2}/>
 <Sign x={16} y={4.45} z={-9.72} w={8} h={1.45} text="RTO  ·  PUNE"/>
 {stops.map(([x,z,text,angle])=><Sign key={text} text={text} x={x+.19*Math.sin(angle)} y={2.37} z={z+.19*Math.cos(angle)} w={2.46} h={.52} angle={angle} bg={yellow} fg={ink}/>)}
 {[0,1,3,4].map(i=><group key={i} position={[6.15+i*2.55,.21,3.42]}><Vehicle color={['#e3d8c0','#cd4d29','','#467484','#d3d4cf'][i]} lights={false} fleet/><Soft y={.022}/></group>)}
 <Traffic/></>
}
