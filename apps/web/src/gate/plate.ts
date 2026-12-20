import {cos,positions} from './path'
type Pen=CanvasRenderingContext2D
const tau=Math.PI*2
const black='#080c13'
export function ramp(g:CanvasGradient,...colors:string[]){
  colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c))
  return g
}
function round(c:Pen,x:number,y:number,r:number,color:string|CanvasGradient){
  c.beginPath()
  c.arc(x,y,r,0,tau)
  c.fillStyle=color
  c.fill()
}
function bolt(c:Pen,x:number,y:number){
  c.save()
  c.translate(x,y)
  round(c,0,1,10,'#fffff0')
  round(c,0,0,10,ramp(c.createLinearGradient(0,-10,0,10),'#202329','#727477','#eaecd9'))
  round(c,0,0,8.4,black)
  round(c,0,-.6,7.4,ramp(c.createLinearGradient(-5,-5,5,5),'#fffbe7','#969ca1','#494d52','#ffeed5'))
  c.rotate(x*y*.001)
  c.beginPath()
  for(let i=0;i<6;i++)c.lineTo(4.5*Math.sin(tau*i/6),4.5*Math.cos(tau*i/6))
  c.closePath()
  c.lineWidth=1.2
  c.strokeStyle='#ffffffa0'
  c.stroke()
  c.fillStyle=black
  c.fill()
  c.restore()
}

// One cached orthographic plate per mounted instrument. Profiles are cut
// concentrically so the walls, end radii and the lip share the same path.
export function plate(c:Pen){
  c.save()
  c.translate(200,234)
  c.scale(1,cos)
  const across=(...colors:string[])=>ramp(c.createLinearGradient(-177,0,177,0),...colors)
  const vertical=(...colors:string[])=>ramp(c.createLinearGradient(0,-174,0,174),...colors)
  function housing(half:number,offset:number,paint:string|CanvasGradient){
    c.beginPath()
    c.roundRect(-half,-half+12+offset,2*half,2*(half-12),half-120)
    c.fillStyle=paint
    c.fill()
  }
  const graphite=across('#080a10','#565b63','#252934','#080d17','#14181e','#383435','#0a0e14')
  const trim=across('#383a40','#ebeced','#6c747e','#a4abb5','#fff3ce','#454647','#b2a798')
  housing(181,27,black)
  housing(181,23,graphite)
  housing(181,15,trim)
  housing(181,13,graphite)
  housing(181,1,vertical('#888880','#313845','#090c13'))
  housing(179,3,vertical('#384252','#1d232c','#12171d'))
  housing(170,3,black)
  housing(167,4,across('#773e0a','#ffb130','#fff0a6','#a1570a','#ffb026'))
  housing(166,3,black)
  housing(161,5,trim)
  housing(161,0,vertical('#fff7da','#f2efe6','#717173','#44474d'))
  housing(158,0,across('#c2c5c0','#f7f6ef','#b2bdc3','#848f9c','#cdd0d0','#fff1d6','#b8b6b0'))
  c.save()
  c.clip()
  c.fillStyle=ramp(c.createLinearGradient(-65,-155,72,168),'#fff9dc4a','#e9f0ff16','#29354b45','#09112173','#ffc89136')
  c.fillRect(-165,-160,330,320)
  let seed=28
  const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
  for(let i=0;i<4500;i++){
    c.fillStyle=i%2?'#ffffff19':'#1e263312'
    c.fillRect(rnd()*430-265,rnd()*300-150,20+rnd()*165,.32)
  }
  c.restore()

  for(const [r,edge] of [[151,'#ffffff84'],[150,'#20304562']] as const){
    c.beginPath()
    c.roundRect(-r,12-r,2*r,2*r-24,r-120)
    c.lineWidth=1
    c.strokeStyle=edge
    c.stroke()
  }
  // Tangent arcs at the internal shoulders and the four blind ends.
  function cut(r:number,y:number,color:string|CanvasGradient){
    c.save()
    c.translate(0,y)
    c.beginPath()
    c.moveTo(-52-r,-83)
    c.arc(-52,-83,r,Math.PI,tau)
    c.arcTo(-52+r,-r,52-r,-r,6)
    c.arcTo(52-r,-r,52-r,-83,6)
    c.arc(52,-83,r,Math.PI,tau)
    c.arc(52,83,r,0,Math.PI)
    c.arcTo(52-r,r,-52+r,r,6)
    c.arcTo(-52+r,r,-52+r,83,6)
    c.arc(-52,83,r,0,Math.PI)
    c.closePath()
    c.fillStyle=color
    c.fill()
    c.restore()
  }
  cut(22,1,'#ffffffcb')
  cut(22,0,vertical('#383b44','#929aa7','#444b55','#fff9e8'))
  cut(20,0,across('#393c4a','#fff7e0','#6a7281','#292d36','#838894','#f2faff','#484745'))
  cut(18,0,black)
  c.save()
  c.clip()
  cut(17,0,across('#838892','#494e59','#151a22','#616466','#1e232b','#777674'))
  cut(17,8,'#161b21')
  cut(16,11,'#06090f')
  cut(13,17,'#11161d')
  c.restore()
  for(const x of [-128,128])for(const y of [-116,116])bolt(c,x,y)
  c.textAlign='center'
  c.textBaseline='middle'
  function engrave(text:string,x:number,y:number){
    c.fillStyle='#fffbe4c9'
    c.fillText(text,x,y+1.5)
    c.fillStyle='#19212c'
    c.fillText(text,x,y)
  }
  c.font='bold 34px Arial'
  positions.forEach((p,i)=>engrave('123R'[i],Math.sign(p.x)*111,p.y))
  c.font='italic 900 17px Arial'
  engrave('FirstGear',0,119)
  c.fillStyle='#212930'
  for(const side of [-1,1]){
    c.fillRect(side*110-12,-1,24,2)
    for(let i=-3;i<=3;i++)if(i)c.fillRect(side*110-6,i*8,12,1)
  }
  c.restore()
}
