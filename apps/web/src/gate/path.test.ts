import {expect,it} from 'vitest'
import {positions,shift,project,nearest,lever,dragPoint,type Point} from './path'

function inSlot(p:Point){
  return (Math.abs(p.x)===52 && Math.abs(p.y)<=85) || (p.y===0 && Math.abs(p.x)<=52)
}

for(const [i,a] of positions.entries())for(const [j,b] of positions.entries()){
  if(i===j)continue
  it(`shifts ${'123R'[i]} to ${'123R'[j]} along the gate and can retarget anywhere`,()=>{
    const move=shift(a,b)
    expect(move.duration).toBeLessThanOrEqual(a.x===b.x?400:650)
    expect(move.sample(0)).toEqual(a)
    expect(move.sample(move.duration)).toEqual(b)
    for(let t=0;t<move.duration;t+=7){
      const p=move.sample(t)
      expect(inSlot(p)).toBe(true)
      const {centre,z}=lever(p)
      expect(Math.hypot(centre.x,centre.y,z+490)).toBeCloseTo(667,8)
      for(const target of positions){
        const reroute=shift(p,target)
        expect(reroute.sample(0)).toEqual(p)
        expect(reroute.sample(reroute.duration)).toEqual(target)
        for(let s=0;s<reroute.duration;s+=11){
          if(!inSlot(reroute.sample(s)))throw Error('left slot')
        }
      }
    }
  })
}
it('maps the engravings and drag assistance to the same four detents',()=>{
  for(const [i,p] of positions.entries()){
    expect(nearest(project(p))).toBe(i)
    expect(nearest(lever(p).screen)).toBe(i)
    expect(nearest(project({...p,x:Math.sign(p.x)*111}))).toBe(i)
    for(let d=-155;d<=155;d+=4)expect(inSlot(dragPoint(p,d,1.3*d))).toBe(true)
  }
  expect(nearest({x:200,y:234})).toBe(-1)
  expect(nearest({x:120,y:-1})).toBe(-1)
})
