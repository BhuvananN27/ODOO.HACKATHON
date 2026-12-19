import {chromium} from 'playwright'
import sharp from 'sharp'
import fs from 'node:fs'
fs.mkdirSync('tmp',{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1600,height:1000},reducedMotion:'no-preference'})
p.on('pageerror',e=>console.log(e))
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,250))})
await p.goto("http://127.0.0.1:5173/?live=1",{timeout:90000})
await p.waitForSelector('.loaded',{timeout:90000})
await p.addStyleTag({content:'.screen>*:not(.world){visibility:hidden!important}.screen .world{transition:none!important;opacity:1!important}'})
const shots=[['hero',0],['ignition',.08],['car',.235],['licence',.235,2],['refresher',.235,3],['scooter',.235,0],['bend',.34],['road',.46],['turn',.56],['test',.68],['school',.91]]
fs.mkdirSync('verification/frames',{recursive:true})
for(const [n,progress,gear=1] of shots){
 await p.evaluate(async({progress,gear})=>{const {useTour}=await import('/src/scene.ts');useTour.setState({gear});scrollTo(0,progress*(document.documentElement.scrollHeight-innerHeight))},{progress,gear})
 await p.waitForTimeout(n==='hero'?3600:1850)
 const buf=await p.screenshot({timeout:45000})
 await sharp(buf).resize(600).jpeg({quality:87}).toFile('verification/frames/'+n+'.jpg')
 if(!['ignition','bend','turn'].includes(n))await sharp(buf).webp({quality:n==='hero'?88:81}).toFile('tmp/'+n+'.webp')
 console.log(n,await p.locator('canvas').first().getAttribute('data-perf'))
}
for(const [n] of shots)if(fs.existsSync('tmp/'+n+'.webp'))fs.copyFileSync('tmp/'+n+'.webp','apps/web/public/'+n+'.webp')
}finally{await b.close()}