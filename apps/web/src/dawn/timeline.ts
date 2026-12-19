export const canvasEnabled=import.meta.env.VITE_CANVAS!=='off'
export const lead=canvasEnabled ? .25 : 0
export const chapter=(p:number)=>lead?Math.min(1,Math.max(0,1+p/lead)):1
export const skies=['morning','sunset','night']
export const stopsInTour=(p:number)=>p===0?0:(p+lead)/(1+lead)
export const railProgress=(position:number)=>position*(1+lead)-lead
