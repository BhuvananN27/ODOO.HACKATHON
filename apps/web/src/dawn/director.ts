import * as T from 'three'

export {canvasEnabled,chapter,skies} from './timeline'
const start=new T.Vector3(4,.45,7.45)
const focal=new T.Vector3(0,1.49,0)
export const reference=new T.PerspectiveCamera(32,1.6,.08,155)
reference.position.copy(start)
reference.lookAt(focal)
reference.setViewOffset(1536,960,-.188*1536,0,1536,960)
reference.updateMatrixWorld()

// Anchor the first frame to the compositor plate. Travel very little while the
// steep surfaces use projection. Move across the fender as the paint opens.
export function direct(cam:T.PerspectiveCamera,t:number,w:number,h:number){
 if(t>=1)return
 const curve=T.MathUtils.smoothstep
 const roll=curve(t,.08,.59), rise=curve(t,.26,1), orbit=curve(t,.36,1)
 const arc=Math.sin(Math.PI*orbit)
 const aspect=w/h
 const at=focal.clone().lerp(new T.Vector3(0,.94,0),rise)
 cam.position.copy(start)
 cam.position.x+=2.06*orbit-.64*arc-.22*roll*(1-orbit)
 cam.position.z-=.2*orbit+.42*arc+.06*roll*(1-orbit)
 cam.position.y+=3.07*rise+.095*roll*(1-rise)
 cam.lookAt(at)
 const initial=2*Math.atan(Math.tan(16*Math.PI/180)*1.6/aspect)*180/Math.PI
 cam.fov=T.MathUtils.lerp(initial,cam.fov,orbit)
 // Keep the sun and rear tyre in the safe area of wide screens.
 const wide=T.MathUtils.smoothstep(aspect,1.60,1.83)*(1-orbit)
 cam.setViewOffset(w,h,-w*(.188+.011*orbit),-h*(.016*rise+.022*wide),w,h)
}
