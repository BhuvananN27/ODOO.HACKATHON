import {lazy,Suspense,useEffect,useState} from 'react'
import {ArrowLeft,ArrowRight} from 'lucide-react'
import {SafeScene,canRender} from '../Landing'
import {gears,useTour} from '../scene'
import {type Row,useDesk,dataOf,Warning,words} from './elements'
const Turntable=lazy(()=>import('../Turntable'))

function Showroom(){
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
export default function Access({signup,roles}:{signup:boolean,roles:string[]}){
 const {busy,error,post}=useDesk()
 const gear=useTour(s=>s.gear)
 return <div className="access-page">
 <Showroom/>
 <section className="access-form">
 <a href="#home" className="op-logo"><i/>FirstGear</a>
 <div>
 <h1>{signup?'Join FirstGear':'Sign in'}</h1>
 <p>{signup?'Create a learner account to book a free trial. Course enrolment is handled by the school.':'Access your driving school account.'}</p>
 <form key={String(signup)} onSubmit={e=>void post(signup?'signup':'login',dataOf(e),signup?'Learner account created':'')}>
 {signup&&<>
 <div className="op-pair">
 <label>Full name<input name="name" minLength={2} maxLength={80} required autoComplete="name"/></label>
 <label>Mobile number<input name="phone" type="tel" pattern="[0-9]{10}" placeholder="10 digits" required autoComplete="tel"/></label></div>
 <label>Course<select name="courseId" defaultValue={gear+1}>{gears.map((g,i)=><option key={i} value={i+1}>{g.name}</option>)}</select></label>
 </>}
 <label>Email<input type="email" name="email" autoComplete="username" maxLength={254} required/></label>
 <label>Password<input type="password" name="password" minLength={signup?8:undefined} maxLength={128} placeholder={signup?'At least 8 characters':undefined} required autoComplete={signup?'new-password':'current-password'}/></label>
 {error&&<Warning>{error}</Warning>}
 <button className="op-hot" disabled={busy}>{busy?'Please wait…':signup?'Create account':'Sign in'} <ArrowRight size={18}/></button>
 </form>
 <a className="access-link" href={signup?'#/login':'#/signup'}>{signup?'Already registered? Sign in':'Create learner account'}</a>
 {!signup&&<div className="demo-entry"><span>Explore the demo</span><div>{roles.map(role=><button key={role} disabled={busy} onClick={()=>post('login',{email:role+'@firstgear.test',password:'FirstGear!'})}>{words(role)}</button>)}</div></div>}
 </div>
 <a className="access-return" href="#home"><ArrowLeft size={16}/> Back to the school</a>
 </section>
 </div>
}
