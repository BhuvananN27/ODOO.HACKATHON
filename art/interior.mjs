import {createApp} from '../apps/api/app.ts'
import {testLogin} from '../apps/api/testAccounts.ts'
import {createServer,preview} from 'vite'
import {chromium} from 'playwright'
import sharp from 'sharp'
import fs from 'node:fs'
const tag=process.argv[2]||'after', out='verification/interior/'+tag
const subset=process.argv.slice(3)
fs.mkdirSync(out,{recursive:true})
const api=await createApp(':memory:',()=>Date.parse('2026-12-20T10:00:00+05:30'))
const credentials={parent:await testLogin(api,"parent"),admin:await testLogin(api,"admin")}
await api.listen({host:'127.0.0.1',port:4134})
const config={port:5194,host:'127.0.0.1',strictPort:true,proxy:{'/api':'http://127.0.0.1:4134'}}
const vite=process.env.BUILT?await preview({preview:config}):await createServer({server:{...config,hmr:false},cacheDir:'../../node_modules/.os-vite'})
if(!process.env.BUILT)await vite.listen()
const url='http://127.0.0.1:5194/'
const b=await chromium.launch({channel:'chrome'})
const screens={},issues=[]
const views={public:['','login','signup'],learner:['home','schedule','billing','profile','practice'],owner:['schedule','fleet','overview','reports','payroll','enquiries','learners','licences','instructors','fleetAlerts','fleetRescue','fines','billing','invoices','payments','outbox','accounts','audit'],instructor:['schedule','learners','incidents','shift'],officer:['overview','enquiries','kyc','licences','schedule','learners','outbox'],parent:['home','schedule','billing','profile'],admin:['overview','schedule','enquiries','learners','licences','instructors','fleet','fleetAlerts','fleetRescue','fines','billing','invoices','payments','outbox','accounts','audit']}
const wait=ms=>new Promise(r=>setTimeout(r,ms))
try{
for(const [role,routes] of Object.entries(views)){
 if(subset.length&&!subset.includes(role))continue
 const p=await b.newPage({viewport:{width:1440,height:940},reducedMotion:'reduce'})
 p.setDefaultTimeout(30000)
 p.on('response',r=>{if(r.status()>=400)issues.push(role+' HTTP '+r.status()+' '+new URL(r.url()).pathname.split('/').slice(0,4).join('/'))})
 p.on('pageerror',e=>issues.push(role+' '+e.message))
 try{
 if(credentials[role])await p.context().addCookies([{url,name:"fg",value:credentials[role].slice(3)}])
 else if(role!=='public'){const res=await p.request.post(url+'api/v1/demo-login',{data:{role}});if(!res.ok())throw Error(await res.text())}
 for(let r of routes){
 const dest=url+(r?'#/'+r:'')
 if(role==='public'&&r==='signup')await p.getByText('Create account',{exact:true}).first().click()
 else await p.goto(dest,{waitUntil:'domcontentloaded',timeout:120000})
 if(role==='public')await p.locator(r==='signup'?'.op-signup-picker':r?'.op-login, .access-page, input[name=email]':'#root h1').first().waitFor({state:'attached'})
 else await p.locator('.op-header').waitFor()
 await p.evaluate(()=>document.fonts.ready)
 await wait(role==="public"?1300:550)
 if(role!=='public' && await p.locator('.op.os').getAttribute('data-view')!==r) issues.push(role+' wrong route '+r)
 const widths=process.env.QUICK?[1440]:[1440,390]
 for(const w of widths){
 const name=role+'-'+(r||'landing')+'-'+w
 if(w!==1440){await p.setViewportSize({width:w,height:844});await wait(320)}
 const m=await p.evaluate(()=>({width:document.documentElement.scrollWidth,title:document.querySelector("main h1")?.textContent,load:Math.round(performance.getEntriesByType('navigation')[0]?.loadEventEnd),errors:[...document.querySelectorAll('[role=alert]')].map(e=>e.textContent.slice(0,80))}))
 if(m.errors.length)issues.push(name+' alert')
 if(m.width>w+1)issues.push(name+" overflow "+m.width)
 screens[name]=m
 const img=await p.screenshot({animations:'disabled',type:'jpeg',quality:90})
 await sharp(img).toFile(out+'/'+name+'.jpg')
 if(process.env.STUDY&&w===1440&&['learner-home','owner-schedule','owner-fleet'].includes(role+'-'+r)){
 await study(p,name,img)
 }
 }
 await p.setViewportSize({width:1440,height:940})
 }
 console.log(role,"done")
 }catch(e){issues.push(role+' '+e.message.slice(0,240));console.log(issues.at(-1))}
 await p.close()
}
}finally{
fs.writeFileSync(out+'/checks.json',JSON.stringify({issues,screens},null,2))
console.log(issues); if(issues.length)process.exitCode=1
await b.close();await vite.close();await api.close()
}
async function study(p,name,img){
 // Isolated browser-only layout prototypes using the actual roster, lesson and vehicle data
 const s=await (await p.request.get(url+"api/v1/state")).json()
 const learner=name.startsWith("learner"),fleet=name.includes("fleet")
 const rows=fleet?s.vehicles:s.lessons
 const title=learner?"Your next lesson":fleet?"Fleet garage":"Today's schedule"
 const cards=rows.slice(0,learner?4:8).map((v,i)=>'<div><b>'+(fleet?v.name:(v.start||v.time||v.date))+'</b><span>'+(fleet?(v.registration||v.reg||v.type):s.learners?.find(x=>x.id===v.learnerId)?.name||v.date)+'</span><em>'+(v.status||v.type)+'</em></div>').join("")
 const preview=await b.newPage({viewport:{width:1440,height:940}})
 for(const a of ["A","B"]){
 await preview.setContent('<style>body{background:#faf8f2;color:#12354e;font:20px Arial;margin:0}nav{background:#12354e;color:white;font-size:18px;padding:32px}main{padding:48px}article{background:white;padding:25px}article div{display:grid;grid-template-columns:1fr 1fr 1fr;border-top:1px solid #ddd;padding:20px}em{color:#426547}section{background:#ffefae;padding:30px;margin-bottom:24px}img{width:100%;max-height:350px;object-fit:cover}h1{letter-spacing:-2px}'+(a==="A"?'body{display:grid;grid-template-columns:200px 1fr}nav{height:100vh;line-height:3}main{display:grid;grid-template-columns:1fr 42%;gap:25px}h1{grid-column:span 2}section{order:1}':'section{display:flex;align-items:center;gap:40px}img{width:46%;height:180px}article{display:grid;grid-template-columns:1fr 1fr;gap:12px}')+'</style><nav>FirstGear &nbsp; · &nbsp; Today &nbsp; · &nbsp; '+(learner?"Lessons &nbsp; · &nbsp; Progress":"Fleet &nbsp; · &nbsp; Reports")+'</nav><main><h1>'+title+'</h1><section><img src="'+url+(fleet?'hero':'road')+'.webp"><h2>'+(learner?'Course history':fleet?'Bay view':'Lesson roster')+'</h2></section><article>'+cards+'</article></main>')
 await sharp(await preview.screenshot()).resize(620).toFile(out+'/'+name+'-'+a+'.jpg')
 }
 await preview.close()
}