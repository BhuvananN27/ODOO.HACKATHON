import {useLayoutEffect,useRef,useState,type CSSProperties} from 'react'
import {ArrowRight,Check} from 'lucide-react'
import {useTour,type gears} from '../scene'
import {dragPoint,lever,nearest,positions,shift,type Point} from './path'
import {instrument} from './render'
import './selector.css'

const summaries=[
  'Learn to ride a scooter',
  'Learn to drive from scratch',
  'Car training + RTO help',
  'For licensed drivers',
]

function Gate({select,hover}:{select:(i:number)=>void,hover:number}){
  const root=useRef<HTMLDivElement>(null)
  const canvas=useRef<HTMLCanvasElement>(null)
  const handle=useRef<HTMLDivElement>(null)
  const onSelect=useRef(select)
  const preview=useRef<(i:number)=>void>(()=>{})
  useLayoutEffect(()=>{onSelect.current=select})
  useLayoutEffect(()=>{
    const host=root.current!, knob=handle.current!
    // Canvas creation can fail independently of the WebGL tour. The native
    // radios still drive the same course and enquiry without the instrument.
    let draw:ReturnType<typeof instrument>
    try{draw=instrument(canvas.current!)}catch{host.hidden=true;return}
    if(!draw){host.hidden=true;return}
    const motion=matchMedia('(prefers-reduced-motion:reduce)')
    let frame=0, selected=useTour.getState().gear, pos=positions[selected], highlight=-1
    let drag:{id:number,start:Point,origin:Point,moved:boolean}|undefined
    let tapped=-1
    function paint(){
      const q=lever(pos).screen
      knob.style.left=q.x/4+'%'
      knob.style.top=q.y/4+'%'
      draw?.(pos,selected,highlight,!!drag)
    }
    function light(i:number){
      if(highlight!==i){highlight=i;paint()}
    }
    preview.current=light
    function stop(){cancelAnimationFrame(frame);frame=0}
    function engage(){
      stop()
      const target=positions[selected]
      if(motion.matches||(pos.x===target.x&&pos.y===target.y)){
        pos=target;paint();return
      }
      const move=shift(pos,target), start=performance.now()
      const tick=(now:number)=>{
        const ms=Math.max(0,now-start)
        if(ms<move.duration){
          pos=move.sample(ms)
          frame=requestAnimationFrame(tick)
        }else{pos=target;frame=0}
        paint()
      }
      tick(start)
    }
    function release(){
      const old=drag
      drag=undefined
      highlight=-1
      if(old&&knob.hasPointerCapture(old.id))knob.releasePointerCapture(old.id)
    }
    function cancel(){
      if(!drag)return
      release();engage()
    }
    function point(e:MouseEvent){
      const r=host.getBoundingClientRect()
      return {x:(e.clientX-r.left)*400/r.width,y:(e.clientY-r.top)*400/r.height}
    }
    function down(e:PointerEvent){
      if(!e.isPrimary||e.button!==0||drag)return
      stop()
      knob.setPointerCapture(e.pointerId)
      drag={id:e.pointerId,start:point(e),origin:pos,moved:false}
      paint()
    }
    function move(e:PointerEvent){
      const q=point(e)
      if(!drag){
        const i=nearest(q)
        host.style.cursor=i<0?'default':'pointer'
        light(i);return
      }
      if(e.pointerId!==drag.id)return
      const dx=q.x-drag.start.x,dy=q.y-drag.start.y
      if(!drag.moved&&Math.hypot(dx,dy)<6)return
      drag.moved=true
      pos=dragPoint(drag.origin,dx,dy)
      highlight=nearest(q)
      paint()
    }
    function up(e:PointerEvent){
      if(drag?.id!==e.pointerId)return
      const dest=drag.moved?nearest(point(e)):-1
      release()
      if(dest>=0&&dest!==selected)onSelect.current(dest)
      else engage()
    }
    function tap(e:MouseEvent){
      // A release after losing pointer capture (e.g. during resize) can
      // synthesize a click on the common ancestor of the knob and plate.
      const i=nearest(point(e))
      if(i>=0&&i===tapped)onSelect.current(i)
      tapped=-1
    }
    function leave(){if(!drag)light(-1)}
    function preference(){release();engage()}
    function escape(e:KeyboardEvent){if(e.key==='Escape')cancel()}
    const events=new AbortController()
    const opts={signal:events.signal}
    knob.addEventListener('pointerdown',down,opts)
    host.addEventListener('pointerdown',e=>{
      tapped=e.target===knob||!e.isPrimary?-1:nearest(point(e))
    },opts)
    host.addEventListener('pointermove',move,opts)
    host.addEventListener('pointerleave',leave,opts)
    host.addEventListener('pointerup',up,opts)
    host.addEventListener('click',tap,opts)
    knob.addEventListener('lostpointercapture',cancel,opts)
    knob.addEventListener('pointercancel',cancel,opts)
    window.addEventListener('blur',cancel,opts)
    window.addEventListener('resize',cancel,opts)
    window.addEventListener('keydown',escape,opts)
    motion.addEventListener('change',preference,opts)
    const unsubscribe=useTour.subscribe(s=>{
      if(s.gear===selected)return
      selected=s.gear;release();engage()
    })
    paint()
    return ()=>{events.abort();release();stop();unsubscribe()}
  },[])
  useLayoutEffect(()=>{preview.current(hover)},[hover])
  return <div className="gate" ref={root} aria-hidden="true">
    <canvas ref={canvas}/>
    <div className="stick" ref={handle}/>
  </div>
}

export function CourseSelector({courses,enquire,sound}:{courses:typeof gears,enquire:()=>void,sound:()=>void}){
  const selected=useTour(s=>s.gear)
  const [hover,setHover]=useState(-1)
  const course=courses[selected]
  function choose(gear:number){
    if(useTour.getState().gear===gear)return
    useTour.setState({gear})
    sound()
  }
  return <section className="transmission" aria-labelledby="course-heading">
    <div className="kicker">FirstGear <i/> Driving school</div>
    <h2 id="course-heading">Choose your <em>course.</em></h2>
    <div className="gear-layout">
      <Gate select={choose} hover={hover}/>
      <div role="radiogroup" aria-label="Course" className="course-list" style={{'--index':selected*100+'%'} as CSSProperties} onPointerLeave={()=>setHover(-1)}>
        {courses.map((g,i)=><label key={i} onPointerEnter={()=>setHover(i)} onFocus={()=>setHover(i)} onBlur={()=>setHover(-1)}>
          <input type="radio" name="gear" aria-label={g.name} aria-describedby={'summary-'+i+' price-'+i}
            checked={selected===i} onChange={()=>choose(i)}/>
          <span className="gear-id" aria-hidden>{i===3?'R':'0'+(i+1)}</span>
          <span className="course-name">{g.name}<small id={'summary-'+i}>{summaries[i]}</small></span>
          <span className="course-price" id={'price-'+i}>₹{g.price}{i===3&&<small>per lesson</small>}</span>
          <span className="detent" aria-hidden>{selected===i&&<Check size={14} strokeWidth={3}/>}</span>
        </label>)}
      </div>
    </div>
    <div className="course-foot">
      <div role="status" aria-atomic="true">
        <div className="spec">{selected===3?'1 hour per lesson':course.length.replace(' ×',' lessons ×')}</div>
        <p>{course.info}</p>
      </div>
      <button className="cta" onClick={enquire} aria-label={'Enquire about '+course.name}>Enquire now <ArrowRight size={20}/></button>
    </div>
  </section>
}
