import {create} from 'zustand'
export const stops=[0,.245,.485,.705,.91]
function savedQuality(){
 try{return localStorage.getItem('fg-quality')||'auto'}catch{return 'auto'}
}
export const useTour=create(()=>({progress:0,hour:0,stage:0,gear:1,quality:savedQuality()}))
export const gears=[
 {name:'Two-Wheeler',price:'3,500',length:'10 × 30 min',info:'Scooter handling, balance and a road signs class.'},
 {name:'Car Learner',price:'7,500',length:'20 × 45 min',info:'Dual-control car, home pick-up, theory and four simulator sessions.'},
 {name:'Car + Licence',price:'10,500',length:'20 × 45 min',info:'Everything in Car Learner plus licence forms, RTO booking and your test-day car.'},
 {name:'Refresher',price:'700',length:'1 × 60 min',info:'One hour of focused practice for full licence holders.'}]
