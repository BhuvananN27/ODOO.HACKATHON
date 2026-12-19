import {Component,lazy,Suspense,useEffect,useRef,useState,type ReactNode} from 'react'
import {ArrowDown,ArrowRight,ArrowLeft,ArrowUpRight,Sun,Sunrise,Sunset,Moon,Check,Menu,X,ChevronDown} from 'lucide-react'
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query'
import {gsap} from 'gsap'
import {ScrollTrigger} from 'gsap/ScrollTrigger'
import {gears,useTour,stops} from './scene'
import './landing.css'
gsap.registerPlugin(ScrollTrigger)
import {canvasEnabled,stopsInTour,railProgress,chapter as openingAt,skies} from './dawn/timeline'
import {PrintedFrames} from './dawn/PrintedFrames'
const World=lazy(()=>import('./World'))
export class SafeScene extends Component<{children:ReactNode,onError?:()=>void},{failed:boolean}>{
 state={failed:false};static getDerivedStateFromError(){return {failed:true}}
 componentDidCatch(){this.props.onError?.()}
 render(){return this.state.failed?null:this.props.children}
}
export function canRender(){
 try{return !!window.WebGL2RenderingContext&&!!document.createElement('canvas').getContext('webgl2')}catch{return false}
}
const chapter=['First light','Courses','Training','Licence','Enquire']
type LiveCourse = {
  id: number;
  name: string;
  price: number;
  minutes: number;
  count: number;
  type: string;
  info: string;
};
type PublicCatalog = {
  demoMode: boolean;
  school: {
    name: string;
    city: string;
    hours: string;
    cars: number;
    scooters: number;
    instructors: number;
  };
  courses: LiveCourse[];
};
function formatCourse(c: LiveCourse) {
  return {
    name: c.name,
    price: c.price.toLocaleString("en-IN"),
    length:
      c.count > 0 ? `${c.count} × ${c.minutes} min` : `1 × ${c.minutes} min`,
    info: c.info,
  };
}
type SessionUser = {
  id: number;
  name: string;
  email: string;
  role: string;
  approved?: boolean;
  enquiryStatus?: string | null;
  enquiryId?: number | null;
};
function Enquiry({
  trial,
  courseList,
  session,
  onSent,
}: {
  trial: boolean;
  courseList: typeof gears;
  session: SessionUser | null | undefined;
  onSent: () => void;
}) {
  const gear = useTour((s) => s.gear);
  const registration = useQueryClient().getQueryData<{
    phone: string;
    address: string;
  }>(["registration", session?.id]);
  function remember() {
    sessionStorage.setItem("fgCourse", String(gear));
    sessionStorage.setItem("fgTrial", trial ? "1" : "0");
  }
  const send = useMutation({
    mutationFn: async (data: FormData) => {
      const res = await fetch("/api/v1/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...Object.fromEntries(data),
          phone: String(data.get("phone")).trim(),
          hasLL: data.has("hasLL"),
          trial: data.has("trial"),
          courseId: gear + 1,
          channel: "Web",
        }),
      });
      const json = await res.json().catch(() => null);
      if (!json)
        throw new Error("School service unavailable. Please try again.");
      if (!res.ok) throw new Error(json.error);
      return json;
    },
    onSuccess: () => onSent(),
  });
  if (!session) {
    return (
      <div role="status">
        <div className="kicker">Account required</div>
        <h2>
          Sign in to
          <br />
          <em>enquire.</em>
        </h2>
        <p>
          Create an account or sign in first to send your enquiry. Once the
          owner confirms it, your login unlocks the full FirstGear app.
        </p>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "12px",
            marginTop: "20px",
          }}
        >
          <a className="cta" onClick={remember} href="#/signup">
            Sign up <ArrowUpRight />
          </a>
          <a className="signin" onClick={remember} href="#/login">
            Sign in <ArrowRight />
          </a>
        </div>
      </div>
    );
  }
  if (send.isSuccess) {
    return (
      <div role="status">
        <Check size={42} />
        <h2>
          Enquiry
          <br />
          received.
        </h2>
        <p>
          Enquiry #{send.data.id} is waiting for owner confirmation. Once
          confirmed, sign in with your email and password to access FirstGear.
        </p>
        <a className="cta" href="#/app">
          Check status <ArrowRight />
        </a>
      </div>
    );
  }
  if (
    session.role === "learner" &&
    session.approved === false &&
    session.enquiryId
  ) {
    return (
      <div role="status">
        <Check size={42} />
        <h2>
          Waiting for
          <br />
          <em>approval.</em>
        </h2>
        <p>
          Enquiry #{session.enquiryId} ({session.enquiryStatus || "Pending"}) is
          with the owner. Once confirmed, your login unlocks the full FirstGear
          app.
        </p>
        <a className="cta" href="#/app">
          Check status <ArrowRight />
        </a>
      </div>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!send.isPending) send.mutate(new FormData(e.currentTarget));
      }}
    >
      <div className="kicker">Signed in as {session.name}</div>
      <h2>{trial ? "Book a trial." : "Get in touch."}</h2>
      <div className="inputs">
        <label>
          Full name
          <input
            name="name"
            required
            defaultValue={session.name}
            autoComplete="name"
            minLength={2}
            maxLength={80}
          />
        </label>
        <label>
          Mobile number
          <input
            name="phone"
            defaultValue={registration?.phone}
            title="Enter 10 digits without spaces"
            required
            type="tel"
            pattern="[0-9]{10}"
            inputMode="tel"
            autoComplete="tel"
            placeholder="10 digits"
          />
        </label>
        <label>
          Course
          <select
            value={gear}
            onChange={(e) => useTour.setState({ gear: +e.target.value })}
          >
            {courseList.map((g, i) => (
              <option key={i} value={i}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Preferred time
          <input
            type="time"
            name="time"
            min="06:00"
            max="20:00"
            defaultValue="07:00"
            required
          />
        </label>
        <label className="wide">
          Pick-up address (optional)
          <input
            name="address"
            defaultValue={registration?.address}
            maxLength={160}
          />
        </label>
      </div>
      <label className="check">
        <input type="checkbox" name="hasLL" /> I have a learner’s licence
      </label>
      <label className="check">
        <input
          key={String(trial)}
          type="checkbox"
          name="trial"
          defaultChecked={trial}
        />{" "}
        Request a free trial lesson
      </label>
      {send.isError && <p role="alert">{send.error.message}</p>}
      <button className="cta" disabled={send.isPending}>
        {send.isPending ? "Sending…" : "Send enquiry"}
        <ArrowUpRight />
      </button>
      <small>Once confirmed by the owner, your login opens the full app.</small>
    </form>
  );
}
export default function Landing(){
 const hour=useTour(s=>s.hour)
 const client = useQueryClient();
  const catalog = useQuery<PublicCatalog>({
    queryKey: ["public-courses"],
    queryFn: async () => {
      const r = await fetch("/api/v1/public/courses");
      if (!r.ok) throw new Error("offline");
      return r.json();
    },
    staleTime: 60000,
    retry: false,
  });
  const sessionQuery = useQuery<SessionUser | null>({
    queryKey: ["opauth"],
    queryFn: async () => {
      const r = await fetch("/api/v1/session");
      if (!r.ok) return null;
      return r.json();
    },
    staleTime: 30000,
    retry: false,
  });
  const session = sessionQuery.data;
  const courseList = catalog.data?.courses?.length
    ? catalog.data.courses.map(formatCourse)
    : gears;

 const quality=useTour(s=>s.quality)
 const [menu,setMenu]=useState(false),[trial,setTrial]=useState(false)
 const [live,setLive]=useState(false),[ready,setReady]=useState(false)
 const stage=useTour(s=>s.stage),gear=useTour(s=>s.gear),course=courseList[gear] || courseList[0]
 const el=useRef<HTMLDivElement>(null),copy=useRef<HTMLDivElement>(null)
 const [sound,setSound]=useState(false),ac=useRef<AudioContext|null>(null)
 function failed(){setReady(false);setLive(false)}
 function click(){
 const ctx=ac.current;if(!ctx)return
 const o=ctx.createOscillator(),v=ctx.createGain()
 o.frequency.setValueAtTime(260,ctx.currentTime);o.frequency.exponentialRampToValueAtTime(65,ctx.currentTime+.085)
 v.gain.setValueAtTime(.12,ctx.currentTime);v.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.14);o.connect(v).connect(ctx.destination);o.start();o.stop(ctx.currentTime+.15)
 }
 function go(i:number,t=false){
 if(t)setTrial(true);setMenu(false);if(sound)click()
 const to=stopsInTour(stops[i])*(el.current!.offsetHeight-innerHeight)
 scrollTo({top:to,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches||Math.abs(stage-i)>1?'instant':'smooth'})
 }
 useEffect(()=>{
 const mq=matchMedia('(min-width: 761px) and (prefers-reduced-motion:no-preference)')
 function update(){setReady(false);setLive(mq.matches&&canRender())} update();mq.addEventListener('change',update)
 const sync=()=>{
   const node=el.current!
   const scroll=Math.max(0,Math.min(1,scrollY/Math.max(1,node.offsetHeight-innerHeight)))
   const p=railProgress(scroll)
   useTour.setState({progress:p,stage:p<.145?0:p<.356?1:p<.605?2:p<.811?3:4})
   node.style.setProperty('--p',String(scroll))
   node.style.setProperty('--paper-weight',String(1-Math.min(1,openingAt(p)*1.8)))
   node.dataset.illustrated=String(openingAt(p)<.39)
 }
 const st=ScrollTrigger.create({trigger:el.current,start:'top top',end:'bottom bottom',onUpdate:sync,onRefresh:sync})
    if (location.hash === "#enquiry") {
      const user = client.getQueryData<SessionUser>(["opauth"]);
      const registration = client.getQueryData<{ courseId: number }>([
        "registration",
        user?.id,
      ]);
      const selected = registration?.courseId
        ? registration.courseId - 1
        : Number(sessionStorage.getItem("fgCourse") ?? 1);
      if (gears[selected]) useTour.setState({ gear: selected });
      go(4, sessionStorage.getItem("fgTrial") === "1");
    }
 sync()
 function keys(e:KeyboardEvent){if(e.key==='Escape')setMenu(false);if(e.target!==document.body&&e.target!==copy.current)return;const s=useTour.getState().stage;if(e.key==='ArrowRight'&&s<4)go(s+1);if(e.key==='ArrowLeft'&&s>0)go(s-1)}
 window.addEventListener('keydown',keys)
 return ()=>{st.kill();mq.removeEventListener('change',update);window.removeEventListener('keydown',keys);ac.current?.close()}
 },[])
 useEffect(()=>{if(!matchMedia('(prefers-reduced-motion:reduce)').matches)gsap.fromTo(copy.current,{opacity:0},{opacity:1,duration:.48,ease:'power3.out',overwrite:true});copy.current!.scrollTop=0;if(stage===4&&document.activeElement===document.body)copy.current!.focus({preventScroll:true})},[stage])
 return <div ref={el} className={canvasEnabled?"tour canvas-tour":"tour"}>
 <div className={'screen s'+stage}>
 <div className="still" style={{backgroundImage:'url(/'+(stage===0?'hero':stage===1?(gear===0?'scooter':'car'):stage===2?'road':'school')+'.webp)'}}/>
 {canvasEnabled&&stage===0&&(!ready||!live)&&<PrintedFrames/>}
 {live&&<div className={'world '+(ready?'loaded':'')} aria-hidden><SafeScene onError={failed}><Suspense fallback={null}><World onReady={()=>setReady(true)} onFail={failed}/></Suspense></SafeScene></div>}
 <div className="shade"/>
 <header><button className="wordmark" onClick={()=>go(0)}><img src="/mark.svg" alt=""/>FirstGear</button>
 <nav className={menu?'open':''}>{['Courses','Training','Licence','Enquire'].map((n,i)=><button key={n} aria-current={stage===i+1?'step':undefined} onClick={()=>go(i+1)}>{n}</button>)}</nav>
 <a className="signin" href={session?"#/app":"#/login"}>{session?(session.approved===false?"Status":"Open app"):"Sign in"} <ArrowUpRight size={18}/></a>
 <button className="menu" aria-label="Menu" aria-expanded={menu} onClick={()=>setMenu(!menu)}>{menu?<X/>:<Menu/>}</button></header>
 <main ref={copy} tabIndex={-1} className="story">
 {stage===0?<><div className="kicker"><span/>Driving school <i/> Pune, India</div>
 <h1>Your first<br/><em>gear.</em></h1>
 <p>Learn to drive with confidence, from your first lesson to your licence.</p>
 <button className="cta" onClick={()=>go(4,true)}>Book a trial lesson <ArrowUpRight size={21}/></button></>:
 stage===1?<><div className="kicker">01 — 03 + R &nbsp; / &nbsp; Courses</div><h2>Choose your<br/><em>gear.</em></h2>
 <div className="gears" role="radiogroup" aria-label="Course">{courseList.map((g,i)=><label key={i}><input type="radio" name="gear" checked={gear===i} aria-label={g.name} onChange={()=>{useTour.setState({gear:i});if(sound)click()}}/><b>{i===3?'R':i+1}</b></label>)}</div>
 <div aria-live="polite"><h3>{course.name}</h3><div className="spec">₹{course.price} &nbsp; / &nbsp; {course.length}</div><p>{course.info}</p></div>
 <button className="cta" onClick={()=>go(4)}>Enquire now <ArrowRight/></button></>:
 stage===2?<><div className="kicker">On the road</div><h2>Make every<br/>turn <em>yours.</em></h2><p>Practise junctions, hill starts and reverse parking with an instructor. Keep track of each skill as you go.</p><div className="spec">06:00 – 20:00 &nbsp; / &nbsp; Pune</div><button className="cta" onClick={()=>go(3)}>Your licence journey <ArrowRight/></button></>:
 stage===3?<><div className="kicker">Road to your licence</div><h2>Ready for<br/><em>test day.</em></h2><p>Collect your documents, take a practice test and apply for your learner’s licence.</p>
 <div className="rules"><div><strong>30</strong> days<br/>Minimum wait for the driving test</div><div><strong>6</strong> months<br/>Learner’s licence validity</div></div>
 <button className="cta" onClick={()=>go(4)}>Start learning <ArrowUpRight/></button></>:null}
 <div hidden={stage!==4}><Enquiry trial={trial} courseList={courseList} session={session} onSent={()=>void sessionQuery.refetch()}/></div>
 </main>
 {canvasEnabled&&stage===0&&<div className="hours" role="group" aria-label="Light at the workshop">
 {[Sun,Sunset,Moon].map((Icon,i)=><button key={i} aria-label={skies[i]} aria-pressed={hour===i} onClick={()=>useTour.setState({hour:i})}><Icon size={18}/><span>{skies[i]}</span></button>)}
 </div>}
 <div className="clock"><Sunrise size={18}/><span>{['06:00','06:09','06:24','06:36','06:45'][stage]} AM</span> IST</div>
 <footer>
 <div className="instruments"><button className="sound" aria-pressed={sound} onClick={()=>{if(!sound){ac.current??=new AudioContext();click()}setSound(!sound)}}><span>{[5,13,19,10,15,6].map((v,i)=><b key={i} style={{height:v}}/>)}</span>Sound {sound?'on':'off'}</button>
 {live&&<label className="quality">3D<select value={quality} aria-label="3D quality" onChange={e=>{
 const quality=e.target.value;useTour.setState({quality})
 try{localStorage.setItem('fg-quality',quality)}catch{}
 }}><option value="auto">Auto</option><option value="cinema">Cinematic</option><option value="high">High</option><option value="light">Light</option></select></label>}
 </div>
 <button className="explore" onClick={()=>go((stage+1)%5)}>{stage<4?<><ArrowDown size={17}/>Scroll to explore</>:<>Back to start <ChevronDown style={{transform:'rotate(180deg)'}}/></>}</button>
 <div className="pager"><span>0{stage+1}</span><div><i/></div>05<button aria-label="Previous scene" title={chapter[(stage+4)%5]} onClick={()=>go((stage+4)%5)}><ArrowLeft size={19}/></button><button aria-label="Next scene" title={chapter[(stage+1)%5]} onClick={()=>go((stage+1)%5)}><ArrowRight size={19}/></button></div>
 </footer></div>
 </div>
}
