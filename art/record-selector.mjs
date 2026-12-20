// Chrome compositor frames. No access to other windows or the desktop.
import {chromium} from '@playwright/test'
import sharp from 'sharp'
import fs from 'node:fs/promises'
const out=process.argv[2]||'tmp/selector'
await fs.mkdir(out,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--force_high_performance_gpu']})
const frames=[]
try{
 const p=await b.newPage({viewport:{width:1280,height:800}})
 await p.goto(process.env.TOUR_URL||'http://127.0.0.1:5196/')
 await p.waitForSelector('.world.loaded',{timeout:50000})
 await p.evaluate(()=>scrollTo(0,.396*(document.body.scrollHeight-innerHeight)))
 await p.waitForSelector('.gate')
 await p.waitForTimeout(1300)
 const cmd=await p.context().newCDPSession(p)
 cmd.on('Page.screencastFrame',({data,sessionId,metadata})=>{
   void cmd.send('Page.screencastFrameAck',{sessionId}).catch(()=>{})
   const time=metadata.timestamp*1000
   if(!frames.length||time-frames.at(-1).time>32)frames.push({time,data:Buffer.from(data,'base64')})
 })
 await cmd.send('Page.startScreencast',{format:'jpeg',quality:91,maxWidth:1280,maxHeight:800})
 await p.waitForTimeout(400)
 for(const i of [0,2,3,1]){
   await p.locator('.course-list label').nth(i).click()
   await p.waitForTimeout(1000)
 }
 await cmd.send('Page.stopScreencast')
 console.log('captured',frames.length,'over',frames.at(-1).time-frames[0].time)
}finally{await b.close()}
const width=864,height=540,delay=[],imgs=[]
for(const [i,{data,time}] of frames.entries()){
  const ms=Math.round((frames[i+1]?.time??(time+280))-time)
  delay.push(ms)
  imgs.push(await sharp(data).resize(width,height).removeAlpha().raw().toBuffer())
  if(i%3===0)await fs.writeFile(out+'/shift-'+i+'.jpg',data)
}
await sharp(Buffer.concat(imgs),{raw:{width,height:height*frames.length,pageHeight:height,channels:3}})
  .webp({quality:83,effort:2,delay,loop:0}).toFile(out+'/shifts.webp')
console.log((await sharp(out+'/shifts.webp').metadata()).pages,'encoded')
