// Run against the in-memory local school only. Does not submit live data.
import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
const url=process.env.TOUR_URL||'http://127.0.0.1:5196/'
const out=process.argv[2]||'tmp/selector'
await fs.mkdir(out,{recursive:true})
const launch=disable=>chromium.launch({channel:'chrome',args:disable?['--disable-webgl']:['--enable-unsafe-swiftshader','--force_high_performance_gpu']})
const errors=[]
const names=['Two-Wheeler','Car Learner','Car + Licence','Refresher']
const b=await launch(false)
const quiet=await launch(true)
async function page(browser,options){
 const p=await browser.newPage(options)
 p.setDefaultTimeout(16000)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250))})
 await p.goto(url)
 return p
}
const pause=(p,n=790)=>p.waitForTimeout(n)
async function shot(p,name){
 await p.screenshot({path:out+'/'+name+'.jpg',quality:94})
 const sizes=await p.locator('.story').evaluate(el=>[el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight,document.documentElement.scrollWidth-innerWidth])
 console.log(name,sizes)
 assert.equal(sizes[2],0)
}
async function courses(p){
 await p.locator('.wordmark').waitFor()
 await p.evaluate(()=>scrollTo(0,.396*(document.body.scrollHeight-innerHeight)))
 await p.waitForSelector('.gate')
 await pause(p,1050)
}
const selected=async(p,i)=>{
 assert.equal(await p.locator('input[name=gear]:checked').getAttribute('aria-label'),names[i])
 assert.equal(await p.locator('.course-foot button').getAttribute('aria-label'),'Enquire about '+names[i])
}
const knob=p=>p.locator('.stick').evaluate(el=>[parseFloat(el.style.left),parseFloat(el.style.top)])
const checkKnob=async(p,i)=>{
 const [x,y]=await knob(p)
 assert.ok(Math.abs(x-(i<2?32.65:67.35))<.3&&Math.abs(y-(i%2?62:14))<.7,JSON.stringify({i,x,y}))
}
try{
 const p=await page(b,{viewport:{width:1440,height:900}})
 await p.waitForSelector('.world.loaded',{timeout:60000})
 await pause(p)
 await shot(p,'hero')
 await courses(p)
 const rows=p.locator('.course-list label')
 const click=async i=>{await rows.nth(i).click();await selected(p,i)}
 const box=await p.locator('.gate').boundingBox()
 const xy=(x,y)=>[box.x+box.width*x/400,box.y+box.width*y/400]
 const drag=async(points,abort=false)=>{
   const [x,y]=await knob(p)
   await p.mouse.move(...xy(4*x,4*y));await p.mouse.down()
   for(const q of points)await p.mouse.move(...xy(...q),{steps:5})
   if(abort)await p.keyboard.press('Escape')
   await p.mouse.up();await pause(p)
 }
 await shot(p,'2')
 for(const i of [0,2,3,0,1,3,2,1,2,0,3,1]){
   await click(i);await pause(p);await checkKnob(p,i)
   if(i!==1)await shot(p,'123R'[i])
 }
 console.log('12 directional shifts')
 for(const i of [2,0,1,3]){
  await p.mouse.click(...xy(i<2?89:311,i%2?306:162));await selected(p,i);await pause(p);await checkKnob(p,i)
 }
 console.log('4 gate labels')
 await drag([[270,150],[130,150],[130,55]])
 await selected(p,0);await checkKnob(p,0)
 await drag([[200,145],[410,210]])
 await selected(p,0);await checkKnob(p,0)
 await drag([[270,245]],true)
 await selected(p,0);await checkKnob(p,0)
 await drag([[270,245]])
 await selected(p,3);await checkKnob(p,3)
 console.log('drag, invalid, cancellation, assisted diagonal')
 for(const i of [0,1,2,0,3,1]){await click(i);await pause(p,83)}
 await pause(p);await checkKnob(p,1)
 await rows.nth(1).locator('input').focus()
 await p.keyboard.press('ArrowDown')
 await selected(p,2);await pause(p);await checkKnob(p,2)
 await p.locator('.course-foot button').click()
 await p.waitForSelector('.story a[href="#/signup"]')
 await p.locator('.story a[href="#/signup"]').click()
 await p.locator('.op-signup-role').filter({hasText:'Request a learner'}).click()
 assert.equal(await p.inputValue('select[name=courseId]'),'3')
 await p.locator('.access-return').click()
 await courses(p);await checkKnob(p,2);await selected(p,2)
 console.log('rapid, keyboard, course prefill, remount')
 for(const [width,height] of [[1920,1080],[1366,768],[1280,720],[1024,768],[768,1024],[430,932],[390,844],[360,800],[375,667],[320,568],[844,390]]){
   await p.setViewportSize({width,height});await courses(p)
   await shot(p,String(width))
 }
 await p.close()
 const q=await page(quiet,{viewport:{width:1280,height:720},hasTouch:true})
 await courses(q)
 assert.equal(await q.locator('.world').count(),0)
 await q.locator('.course-list label').first().tap()
 await pause(q);await selected(q,0);await checkKnob(q,0)
 await shot(q,'fallback')
 await q.emulateMedia({reducedMotion:'reduce'})
 await q.locator('.course-list label').last().click()
 await checkKnob(q,3)
 await q.setViewportSize({width:390,height:844});await courses(q)
 const gate=await q.locator('.gate').boundingBox()
 const at=(x,y)=>({x:gate.x+gate.width*x/400,y:gate.y+gate.width*y/400})
 const touch=await q.context().newCDPSession(q)
 const swipe=async points=>{
   for(const [i,v] of points.entries()){
     await touch.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[v]})
     await pause(q,35)
   }
   await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 }
 await swipe([at(270,248),at(270,145),at(130,145),at(130,58)])
 await selected(q,0);await checkKnob(q,0)
 await q.locator('.course-list label').nth(1).tap()
 await selected(q,1)
 await pause(q);await shot(q,'phone')
 const before=await q.evaluate(()=>scrollY)
 await swipe([at(315,310),at(315,205),at(315,120),at(315,20)])
 await pause(q,200)
 assert.ok(await q.evaluate(()=>scrollY)>before+40)
 console.log('touch, scrolling, reduced motion, no WebGL')
 assert.deepEqual(errors,[])
 console.log('no page or console errors')
}finally{console.log(errors);await b.close();await quiet.close()}
