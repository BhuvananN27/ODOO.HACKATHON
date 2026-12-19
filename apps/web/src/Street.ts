import {Kit,ink,cream,yellow,metal,rubber} from './TourSet'

const paving=['#c5baab','#c3b7a6','#b7ad9e','#c7baae']
const foliage=['#697f43','#516d43','#819141','#96a04b','#445f3e']

// The short approach to each building gets the most detailed street furniture.
export function forecourts(k:Kit){
 const b=k.box,d=k.detail
 function shrub(x:number,y:number,z:number,r:number,seed:number){
  k.leaves.push([x,y,z,r,r*(.86+.2*Math.sin(x)),r*.86,foliage[seed%5],x,z*.16])
 }
 function planter(x:number,z:number){
  b(x,.35,z,2.26,.42,.69,'#ac613c')
  b(x,.565,z,2.32,.08,.77,'#da8a5b')
  d(x,.61,z,2.1,.025,.64,'#462d29')
  for(let i=0;i<9;i++){
   const cx=x-.94+i*.235,cz=z+.09*Math.sin(i*5)
   shrub(cx,.685,cz,.22+.09*Math.cos(2*i+x),i)
   if(i%3){
    k.leaves.push([cx,.9+.08*Math.cos(2*i+x),cz+.08,.074,.085,.093,i%2?'#f6c046':'#dd6047',i])
   }
  }
 }

 // Civic building. Set the recessed doors behind steel pulls and privacy stripes.
 for(let i=0;i<18;i++){
  for(let j=0;j<2;j++) d(8.5+i,.166,-9.87+j*.94,.987,.028,.929,paving[(i*5+j*3)%4])
 }
 for(let j=0;j<2;j++) b(16,.19+j*.095,-9.67-j*.19,3.68-j*.28,.13,1.37-j*.38,'#e3d5be')
 b(16,.345,-9.82,2.13,.03,.58,rubber)
 for(let s of [-1,1]){
  const x=16+s*1.98
  b(x,.45,-8.65,.36,.59,.35,'#a55738')
  b(x,.74,-8.65,.39,.055,.38,cream)
  b(x,1.62,-8.65,.2,1.8,.19,'#e4d8bf')
  b(x,2.4,-8.65,.37,.13,.32,'#c2936d')
  d(16+s*.19,1.21,-9.85,.046,.59,.055,cream)
  for(let y of [.96,1.48])d(16+s*.19,y,-9.91,.046,.06,.12,metal)
  planter(16+s*3.64,-9.49)
  for(let i=0;i<6;i++) d(16+s*(4.17+i*.148),4.42,-10.15,.073,2.48,.53,'#c77953')
 }
 for(let y of [1.08,1.18])d(16,y,-9.955,2.4,.045,.023,'#c3c4b3')
 b(16,2.71,-9.39,5.21,.12,2.26,'#d2764e')
 for(let i=0;i<12;i++)d(13.6+i*.436,2.79,-9.37,.045,.044,2.16,'#ae5c43')
 k.light(16,2.435,-8.7,2.76,.036,.09,'#ffdb9a')
 for(let y of [3.55,5.26]) b(16,y,-9.68,8.4,.065,.11,'#d39565')
 for(let x of [10.2,21.8]) {
  b(x,3.03,-10.18,.32,5.67,.42,'#b06548')
  b(x,.56,-10.05,.52,.82,.63,'#dfbe92')
 }
 // Academy. The street-side entrance aligns with the existing canopy.
 for(let i=0;i<8;i++)d(-5.73,.232,5.24+i*.5,1.34,.057,.48,paving[i%4])
 d(-6.26,.269,7,.45,.033,2.65,ink)
 for(let s of [-1,1]){
  const z=7+s*1.49
  b(-6.54,1.43,z,.32,2.39,.15,'#394858')
  d(-6.32,1.26,7+s*.14,.08,.52,.045,cream)
  for(let y of [1.04,1.48])d(-6.4,y,7+s*.14,.19,.05,.045,metal)
  for(let i=0;i<4;i++)d(-6.87,4.48,7+s*(1.78+i*.12),.59,2.86,.06,'#a77840')
 }
 d(-6.44,1.43,7,.067,2.39,.067,ink)
 d(-6.43,1.14,7,.067,.081,2.53,yellow)
 k.light(-6.12,2.59,7,.11,.052,2.89,'#ffd789')
 for(let i=0;i<11;i++)d(-6.48,2.86,5.05+i*.39,1.24,.04,.061,'#986324')

 // Dress the verge below the canopy line. Leave openings at crossings and signs.
 for(let i=0;i<22;i++)d(28.18,.171,-4.5+i*1.125,1.22,.028,1.11,paving[i%4])
 for(let z of [-3.4,3.1,10.87,17.6]){
  for(let j=0;j<8;j++)shrub(29.07+.09*Math.cos(j),.404,z-1.64+j*.46,.45+.116*Math.sin(j*1.26+z),j)
 }
 for(let z of [1,3.76,9.8,13.7])for(let j=0;j<5;j++)shrub(-5.82,.4,z-.7+j*.32,.32+.04*Math.sin(z+j),j)
 // Central island, groundcover and flower accents.
 for(let i=0;i<24;i++){
  const a=i*Math.PI/12,x=11.25+1.6*Math.cos(a),z=8.15+1.6*Math.sin(a)
  shrub(x,.62,z,.35+.11*Math.cos(a*4),i)
  if(i%3===0)k.leaves.push([x,.94+.09*Math.cos(a*4),z,.128,.124,.123,'#fbb844',a])
 }
 for(let x of [7.2,15.3]){
  b(x,.44,8.93,.56,.11,1.89,ink)
  for(let i=0;i<4;i++)d(x-.21+i*.14,.53,8.93,.115,.08,1.92,'#bb794b')
  for(let z of [8.17,9.69])b(x,.32,z,.52,.26,.115,metal)
 }
}

export function roadFinish(k:Kit){
 const d=k.detail,b=k.box
 // Gutter seams, storm drains and reflective edge studs. Keep between line and kerb.
 function gutter(x:number,z:number,horizontal:boolean,count:number){
  const put=(along:number,y:number,w:number,h:number,l:number,color:string)=>{
   if(horizontal)d(x+along,y,z,l,h,w,color)
   else d(x,y,z+along,w,h,l,color)
  }
  put(0,.005,.245,.009,count*1.8,'#464954')
  for(let i=0;i<count;i++){
   const q=(i-(count-1)/2)*1.8
   if(i%5===1){
    put(q,.012,.244,.011,.78,rubber)
    for(let j=0;j<10;j++)put(q-.35+j*.077,.019,.216,.01,.043,metal)
   }
   else {
    put(q,.018,.135,.024,.159,rubber)
    put(q,.034,.103,.015,.113,yellow)
   }
  }
 }
 gutter(-4.66,6.3,false,7)
 gutter(27.15,8.72,false,11)
 gutter(19.12,6.02,false,6)
 gutter(11.45,11.76,true,8)
 gutter(12.18,20.18,true,15)
 gutter(15.76,-8.31,true,8)
 // Deliberately break the edge stripe at pedestrian crossings.
 for(let z of [12.06,19.87])for(let [x,len] of [[9.12,10.2],[17.54,2.15]])d(x,.011,z,len,.01,.115,yellow)
 for(let x of [19.52,26.93])d(x,.011,6.67,.115,.01,12.89,yellow)
 for(let x of [-4.46,3.26])d(x,.011,6.56,.109,.01,7.4,yellow)
 for(let x of [14.06,16.54])d(x,.012,x<15?14.76:18.76,.21,.011,x<15?4.66:1.65,cream)
 // Curved continuation of the centre dashes through the two training turns.
 for(let [x,z,phase] of [[4.26,12.02,Math.PI/2],[18.84,12.02,0]]){
  for(let i=0;i<4;i++){
   const a=phase+(i+.5)*Math.PI/8
   d(x+5.72*Math.cos(a),.011,z+5.72*Math.sin(a),.11,.012,1.04,cream,-a)
  }
 }
 // Training bay wheel stops and parking entrance hash marks.
 for(let n=0;n<5;n++){
  const x=6.15+n*2.55
  b(x,.282,1.35,1.49,.168,.23,rubber)
  for(let s of [-1,1])d(x+s*.47,.292,1.35,.18,.17,.24,yellow)
 }
 // Raised reflector posts at the outside of the second bend.
 for(let i=0;i<5;i++){
  const angle=.14+i*.314
  const x=19+8.6*Math.sin(angle),z=12.08+8.6*Math.cos(angle)
  if(i===2)continue
  k.rod(x,.41,z,.081,.82,ink)
  k.rod(x,.69,z,.089,.11,yellow)
  k.rod(x,.82,z,.085,.049,cream)
 }
}
