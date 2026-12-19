import {it,expect} from 'vitest'
import {createApp} from './app'

it('creates only fresh learners with an enquiry, enforces privileges and supports repeat login',async()=>{
 const app=await createApp(':memory:')
 try{
 const profile={name:'Aditi Example',email:'Aditi@example.test',phone:'9000000000',password:'DemoOnly1',courseId:2}
 const post=(url:string,payload:object,cookie='')=>app.inject({url:'/api/v1/'+url,method:'POST',payload,headers:{cookie}})
 for(const extra of [{role:'admin'},{learnerId:1},{courseId:9},{password:'a'}])
 expect((await post('signup',{...profile,...extra})).statusCode).toBe(400)
 const registered=await post('signup',profile)
 expect(registered.statusCode).toBe(200)
 expect(registered.json()).toMatchObject({role:'learner',email:'aditi@example.test'})
 expect(registered.json()).not.toHaveProperty('hash')
 const cookie='fg='+registered.cookies[0].value
 const state=async()=> (await app.inject({url:'/api/v1/state',headers:{cookie}})).json()
 expect((await state()).learners).toMatchObject([{name:profile.name,enrolled:false,owed:0}])
 expect((await state()).lessons).toHaveLength(0)
 expect((await post('vehicles/7/breakdown',{reason:'test'},cookie)).statusCode).toBe(403)
 expect((await post('signup',{...profile,email:'aditi@example.test'})).statusCode).toBe(409)
 const office=await post('login',{email:'admin@firstgear.test',password:'FirstGear!'})
 const desk='fg='+office.cookies[0].value
 const data=(await app.inject({url:'/api/v1/state',headers:{cookie:desk}})).json()
 expect(data.enquiries.find((e:{learnerId:number})=>e.learnerId===registered.json().learnerId)).toMatchObject({status:"New",trial:false})
 await post('logout',{},cookie)
 expect((await state()).error).toBe('Please sign in')
 expect((await post('login',profile)).json().id).toBe(registered.json().id)
 }finally{await app.close()}
})
