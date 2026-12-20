import {cos,lever,positions,project,type Point} from './path'
import {plate,ramp} from './plate'

// Ray/sphere intersections in orthographic view space. Cache the normals and
// softbox reflections, then shade the turned bands against the moving axis.
function enamel(size:number){
  const chip=document.createElement('canvas')
  chip.width=chip.height=size
  const pen=chip.getContext('2d')!
  const frame=pen.createImageData(size,size)
  const table=new Float32Array(size*size*7)
  for(let k=0;k<size*size;k++){
    const x=(k%size+.5)*2/size-1,y=(Math.floor(k/size)+.5)*2/size-1
    const z=Math.sqrt(Math.max(0,1-x*x-y*y))
    const u=x*2*z,v=y*2*z
    const {exp,pow}=Math
    const key=exp(-pow((u+.42+v*.27)/.56,8)-pow((v+.69-u*.14)/.105,4))
    const rim=exp(-pow((u-.87)/.075,4)-pow((v+.18)/.44,6))
    const glint=exp(-pow((u+.64)/.11,6)-pow((v+.32)/.037,4))
    const gloss=(key*.92+rim*.68+glint*.5)*(z>.63?1:.24)
    const sky=Math.max(0,1-y*.81-x*.43)*(.45+.55*z)
    const metal=.44+.22*Math.sin(v*8+u*3)+.32*Math.cos(v*4-u*2)+.38*gloss
    table.set([x,y,z,gloss,sky,metal,Math.min(1,Math.max(0,(1-x*x-y*y)*size*.25))],7*k)
  }
  return (ax:number,ay:number,az:number)=>{
    for(let k=0,j=0;k<table.length;k+=7,j+=4){
      const x=table[k],y=table[k+1],z=table[k+2]
      if(!z)continue
      const lat=x*ax+y*ay+z*az
      const spec=table[k+3]*235, light=table[k+4],steel=table[k+5]
      const edge=(1-z)**3*135
      const seam=Math.abs(lat-.823)
      let r,g,b
      if(seam<.042||Math.abs(lat+.03)<.036){
        const a=45+steel*200+Math.cos(seam*90)*17
        r=a;g=a+3;b=a+8
      }else if(lat>.823||lat<-.03){
        const lum=light*22+steel*15
        r=lum*.77;g=lum*.9;b=lum*1.16
      }else{
        const heat=light*light
        r=75+heat*118;g=6+heat*25;b=13+heat*10
      }
      frame.data[j]=r+spec+edge
      frame.data[j+1]=g+spec*.98+edge*.84
      frame.data[j+2]=b+spec*.91+edge*.7
      frame.data[j+3]=table[k+6]*255
    }
    pen.putImageData(frame,0,0)
    return chip
  }
}

export function instrument(canvas:HTMLCanvasElement){
  const ctx=canvas.getContext('2d')
  if(!ctx)return
  const scale=2
  const base=document.createElement('canvas')
  canvas.width=canvas.height=base.width=base.height=400*scale
  const back=base.getContext('2d')!
  back.scale(scale,scale)
  plate(back)
  ctx.scale(scale,scale)
  const shade=enamel(168)
  return (p:Point,selected:number,hover:number,down:boolean)=>{
    const c=ctx
    c.clearRect(0,0,400,400)
    c.drawImage(base,0,0,400,400)
    positions.forEach((v,i)=>{
      if(i!==selected&&i!==hover)return
      const side=Math.sign(v.x)
      const t=project({x:side*84,y:v.y})
      c.save()
      c.translate(t.x,t.y)
      c.scale(side,1)
      c.fillStyle='#232732'
      c.beginPath();c.roundRect(-5,-13,10,26,5);c.fill()
      c.fillStyle=i===selected?'#ffab18':'#fff3b1'
      c.shadowBlur=14;c.shadowColor='#ff9d00'
      c.beginPath();c.roundRect(-3,-10,6,20,3);c.fill()
      c.restore()
    })
    const {screen:q,z,centre}=lever(p)
    const basePoint=project(p)
    const dx=q.x-basePoint.x,dy=q.y-basePoint.y
    const len=Math.hypot(dx,dy)
    const ax=centre.x/667,ay=(centre.y*cos-(490+z)*.5)/667
    const az=Math.sqrt(1-ax*ax-ay*ay)
    // Soft projected shadow of the head cast by a long strip to camera left.
    c.save()
    c.translate(200+centre.x+z*.19,234+centre.y*cos+z*.08)
    c.scale(1,.79)
    c.fillStyle=ramp(c.createRadialGradient(0,0,0,0,0,72),'#090b1591','#0508125b','#090d1400')
    c.fillRect(-72,-72,144,144)
    c.restore()
    c.save()
    c.translate(basePoint.x,basePoint.y)
    c.rotate(Math.atan2(dx,-dy))
    c.shadowColor='#0009';c.shadowBlur=14;c.shadowOffsetX=8
    const chrome=(r:number)=>ramp(c.createLinearGradient(-r,0,r,0),'#101722','#eaf0fb','#ffffff','#99aab9','#303846','#18202d','#d6b88d','#665448')
    c.fillStyle=chrome(10)
    c.beginPath();c.roundRect(-11,-len,22,len+7,7);c.fill()
    c.shadowColor='transparent'
    c.fillStyle=ramp(c.createLinearGradient(0,-22,0,6),'#0f162200','#080b1294','#03060be6')
    c.fill()
    c.fillStyle=chrome(15)
    c.beginPath();c.roundRect(-15,-len+17,30,29,6);c.fill()
    c.fillStyle='#151c28'
    c.fillRect(-14,-len+39,28,3)
    c.restore()
    c.save()
    c.translate(q.x,q.y)
    c.shadowColor='#080b1544';c.shadowBlur=7;c.shadowOffsetY=5
    c.drawImage(shade(ax,ay,az),-45,-45,90,90)
    c.shadowColor='transparent'
    // The enamel badge sits on the cap plane normal to the shaft.
    c.translate(ax*37,ay*37)
    c.transform(1-ax*ax/(1+az),-ax*ay/(1+az),-ax*ay/(1+az),1-ay*ay/(1+az),0,0)
    c.fillStyle=down?'#fff6c8':'#ffb329'
    c.fill(new Path2D('M-7 -11 H16 L13 -5 H-3 L-11 11 H-18 Z M-1 -2 H11 L8 4 H2 L-2 11 H-8 Z'))
    c.restore()
  }
}
