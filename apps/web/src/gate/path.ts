// Distances in model units. The slot centreline lies on z=0, with +y towards
// the driver. Orthographic projection keeps the engraved plate legible.
export type Point = { x: number; y: number }
export const positions: Point[] = [
  { x: -52, y: -83 }, { x: -52, y: 83 },
  { x: 52, y: -83 }, { x: 52, y: 83 },
]
export const cos = Math.sqrt(.75)
export const project = ({x,y}:Point,z=0) => ({x:200+x, y:234+y*cos-z*.5})
export function lever(p: Point) {
  const depth = 490
  const scale = 667 / Math.hypot(depth,p.x,p.y)
  const z = depth * (scale - 1)
  const centre = {x:p.x*scale, y:p.y*scale}
  return { centre, z, screen:project(centre,z) }
}

// Interruptions can start on either rail or halfway along the crossbar.
export function route(from: Point, to: Point) {
  const path = [from]
  if (from.x !== to.x) {
    if (from.y) path.push({x:from.x,y:0})
    path.push({x:to.x,y:0})
  }
  const last = path[path.length-1]
  if (last.y !== to.y || last.x !== to.x) path.push(to)
  return path
}

export function shift(from:Point, to:Point) {
  const path = route(from,to)
  const times = path.slice(1).map((p,i) =>
    55 + 1.23 * Math.hypot(p.x-path[i].x,p.y-path[i].y))
  const travel = times.reduce((a,b)=>a+b,0)
  return {
    duration:travel+68,
    sample(ms:number) {
      for (let i=0;i<times.length;i++) {
        const length=times[i]
        if(ms>=length){ ms-=length; continue }
        const a=path[i], b=path[i+1], t=ms/length
        const s=t*t*(3-2*t)
        return {x:a.x+(b.x-a.x)*s,y:a.y+(b.y-a.y)*s}
      }
      // Compression of the end stop, contained within the rounded slot.
      const settle=Math.max(0,1-ms/68)
      return {x:to.x,y:to.y+Math.sign(to.y)*1.6*Math.sin(Math.PI*settle)*settle}
    }
  }
}

export function nearest(p:Point) {
  if(p.x<0||p.y<0||p.x>400||p.y>400)return -1
  let best=-1, min=Infinity
  positions.forEach((q,i)=>{
    const knob=lever(q).screen
    const label=project({x:Math.sign(q.x)*111,y:q.y})
    const end=project(q)
    const distance=Math.min(...[knob,label,end].map(v=>Math.hypot(p.x-v.x,p.y-v.y)))
    if(distance<min){min=distance;best=i}
  })
  return min<53?best:-1
}

// Convert the projection of the knob back into the folded H. The outer
// 40 units on either side guide a diagonal pull into or out of the rail.
export function dragPoint(origin:Point,dx:number,dy:number):Point {
  const rail=Math.abs(origin.x)<52 ? origin.x*30/52 : Math.sign(origin.x)*70
  const x=rail+dx
  if(Math.abs(x)<=30)return {x:x*52/30,y:0}
  const v=Math.max(-83,Math.min(83,origin.y+dy/1.16))
  return {x:Math.sign(x)*52,y:v*Math.min(1,(Math.abs(x)-30)/40)}
}
