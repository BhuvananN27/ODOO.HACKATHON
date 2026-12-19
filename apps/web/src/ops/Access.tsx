import {lazy,Suspense,useEffect,useState} from 'react'
import {SafeScene,canRender} from '../Landing'
export default function Showroom(){
 const [live,set]=useState(false)
 useEffect(()=>{
  const mq=matchMedia('(min-width:901px) and (prefers-reduced-motion:no-preference)')
  const sync=()=>set(mq.matches&&canRender())
  sync();mq.addEventListener('change',sync)
  return ()=>mq.removeEventListener('change',sync)
 },[])
 return <section className={live?"showroom":"showroom static"} aria-label="FirstGear miniature">
 <svg className="foothills" aria-hidden viewBox="0 0 800 900" preserveAspectRatio="none">
 <path fill="#d7bb8c" d="M0 357 72 327 163 316 244 261 347 249 407 303 486 325 557 313 647 250 714 248 800 210V900H0Z"/>
 <path fill="#889071" d="M0 300 70 310 130 360 267 403 319 403 420 361 559 356 620 303 738 291 800 289V900H0Z"/>
 <path fill="#547076" d="M0 366 67 368 116 402 242 431 458 498 662 417 800 373V900H0Z"/>
 <path fill="#12354e" d="M0 462 Q110 451 275 497 T800 440V900H0Z"/>
 <path fill="#1b455b" d="M0 760 800 574V625L0 821Z"/>
 <path stroke="#ffefae" strokeWidth="2" opacity=".45" d="M0 785 800 596"/>
 </svg>
 <div className="edition"><span>FirstGear</span><strong>Morning<br/>Drive.</strong></div>
 {live?<SafeScene><Suspense fallback={null}><Turntable/></Suspense></SafeScene>:null}
 </section>
}

const Turntable=lazy(()=>import('../Turntable'))
