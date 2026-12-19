import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const ink = '#141923', slate = '#313b49', chrome = '#b2c1cc', brass = '#ffc755'

// The GLBs use metres, Y up, Z forward. Bake tiny trim pieces together
// in model space so detail costs one draw per assembly.
function assembly() {
  const parts:T.BufferGeometry[] = []
  function add(geometry:T.BufferGeometry, tint:string, x:number, y:number, z:number) {
    const g=geometry.index ? geometry.toNonIndexed() : geometry
    g.translate(x,y,z)
    const color=new T.Color(tint)
    const colors=new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3)
    for(let i=0;i<colors.count;i++) colors.setXYZ(i,color.r,color.g,color.b)
    parts.push(g.setAttribute('color', colors))
  }
  function block(tint:string,x:number,y:number,z:number,w:number,h:number,d:number,r=0,pitch=0,roll=0){
    const g=r ? new RoundedBoxGeometry(w,h,d,1,r) : new T.BoxGeometry(w,h,d)
    add(g.rotateX(pitch).rotateZ(roll),tint,x,y,z)
  }
  return {block,add,finish:()=>mergeGeometries(parts)}
}

export function cabin() {
  const {add,block,finish}=assembly()
  // Charcoal dash, parcel shelf, rear bench and front bucket seats.
  block(ink,0,.865,-.444,1.536,.105,2.088,.048,.036)
  block(slate,0,.905,.477,1.45,.091,.349,.043)
  block(slate,0,.981,-1.137,1.34,.218,.17,.068,-.168)
  for(const side of [-1,1]){
    const x=.359*side
    block('#514137',x,1,-.289,.56,.329,.182,.071,-.155)
    block('#8f6545',x,1.033,-.221,.398,.24,.088,.042,-.155)
    block('#57453c',x,1.227,-.328,.303,.177,.13,.05,-.155)
    block(slate,x,1.154,-1.155,.283,.156,.114,.045)
  }
  // Right-hand drive steering and central mirror.
  add(new T.TorusGeometry(.143,.018,6,22).rotateX(-.4),ink,-.359,1.007,.21)
  block(ink,-.359,.996,.213,.254,.044,.06,.019)
  block(chrome,-.359,.996,.181,.07,.04,.016)
  block(ink,0,1.309,.181,.024,.129,.028)
  block(slate,0,1.251,.175,.245,.077,.043,.019)
  return finish()
}

export function brightwork(scooter:boolean) {
  const {block,add,finish}=assembly()
  if(scooter){
    // Pillion rail, heat shield, leg-shield grille and fluted headlight.
    for(const s of [-1,1]){
      block(chrome,s*.125,.758,-.662,.027,.222,.03,.012,.23)
      block(slate,s*.145,.892,-.667,.022,.018,.242,.008)
      block(slate,s*.213,.576,-.364,.014,.022,.309,.006)
    }
    for(let j=0;j<4;j++) block(ink,0,.646-j*.031,.586+j*.001,.166-j*.019,.013,.018,.006)
    for(let j=-2;j<=2;j++)block(chrome,.033*j,.884,.626,.004,.124,.006)
    block(slate,0,.897,-.764,.32,.034,.034,.012)
    block(ink,.162,.226,-.601,.124,.119,.544,.054,-.14)
    block(chrome,.22,.235,-.62,.023,.079,.388,.011,-.14)
    return finish()
  }

  // Windscreen seal, resting wipers and side window beading.
  block(ink,0,.831,.814,1.369,.034,.046,.015)
  block(ink,0,.944,-1.727,1.34,.023,.043,.011)
  block(ink,0,.986,-1.718,.78,.023,.021,.008,.36,-.057)
  for(const s of [-1,1]){
    block(ink,.31*s,.861,.803,.519,.021,.021,.008,0,-.052)
    block(ink,.31*s-.1,.839,.822,.219,.02,.023,.008,0,.156)
    block(ink,.824*s,.868,-.451,.031,.034,2.158,.013,.034)
    block(chrome,.837*s,.861,-.451,.012,.012,2.161,.005,.034)

    // Tie the side rub strips into the arches. Divide each LED into
    // projectors, with a smaller recessed aperture around the fog lamp.
    block(ink,.901*s,.288,0,.024,.068,1.729,.01)
    block(chrome,.915*s,.304,0,.009,.009,1.723)
    block(ink,.571*s,.311,2.002,.177,.084,.031,.015)
    block('#ff8c22',.687*s,.594,2.045,.026,.089,.012,.005)
    for(let j=-1;j<=1;j++){
      block(slate,.511*s+.086*j,.63,2.053,.012,.077,.009)
      block('#78180c',.57*s+.068*j,.656,-2.042,.01,.068,.012)
    }
    // Slender bonnet shut-lines follow the taper at each wheel arch.
    const points=[[.698,.805,.855],[.692,.788,1.26],[.676,.776,1.548],[.661,.786,1.654],[.625,.77,1.79],[.583,.745,1.882],[.518,.731,1.932]]
    const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(s*x,y,z)))
    add(new T.TubeGeometry(curve,18,.0048,5),slate,0,0,0)
  }
  for(const s of [-1,1]){
    // Raised FirstGear chevron on both grille and tailgate.
    block(chrome,0,.611,2.035*s,.15,.135,.018,.008)
    block(ink,0,.611,2.045*s,.135,.122,.012,.006)
    block(brass,-.035*s,.611,2.053*s,.017,.078,.007,0,0,-.36*s)
    block(brass,.005*s,.65,2.053*s,.084,.017,.007)
    block(brass,.007*s,.616,2.053*s,.047,.014,.007)
  }
  block(ink,0,1.337,-1.521,.439,.043,.047,.018)
  block('#fd2723',0,1.337,-1.544,.403,.024,.01)
  return finish()
}

export function wheelTrim(){
  const {add,finish}=assembly()
  // Positive X is the outside of the right wheel. Matched brake rotor,
  // rolled lip, embossed sidewall and centre cap turn with the axle.
  add(new T.RingGeometry(.045,.151,32).rotateY(Math.PI/2), '#717684',.039,0,0)
  for (const [r,thickness,x,tint] of [[.194,.007,.125,chrome],[.252,.003,.14,'#424652']] as const)
    add(new T.TorusGeometry(r,thickness,5,36).rotateY(Math.PI/2),tint,x,0,0)
  add(new T.CircleGeometry(.023,12).rotateY(Math.PI/2),brass,.103,0,0)
  return finish()
}
