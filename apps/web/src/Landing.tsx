import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowRight, ArrowLeft, ArrowUpRight, Sunrise, Check, Menu, X, ChevronDown, SlidersHorizontal } from 'lucide-react'
import { useMutation } from '@tanstack/react-query'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { gears, useTour, stops } from './scene'
import { QUALITY_TIERS, useQuality } from './quality'
import './landing.css'

gsap.registerPlugin(ScrollTrigger)
const World = lazy(() => import('./World'))

export class SafeScene extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

export function canRender() {
  try {
    return !!window.WebGL2RenderingContext && !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
}

const chapter = ['First light', 'Courses', 'Training', 'Licence', 'Enquire']

function Enquiry({ trial, draft, setDraft }: { trial: boolean; draft: Record<string, string | boolean>; setDraft: (patch: Record<string, string | boolean>) => void }) {
  const gear = useTour((s) => s.gear)
  const send = useMutation({
    mutationFn: async (data: FormData) => {
      const res = await fetch('/api/v1/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...Object.fromEntries(data),
          phone: String(data.get('phone')).trim(),
          hasLL: data.has('hasLL'),
          trial: data.has('trial'),
          courseId: gear + 1,
          channel: 'Web',
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      return json
    },
    onSuccess: () => setDraft({ name: '', phone: '', address: '', time: '07:00', hasLL: false }),
  })
  return send.isSuccess ? (
    <div role="status" className="sent">
      <Check size={42} />
      <h2>
        You’re on
        <br />
        the list.
      </h2>
      <p>Enquiry #{send.data.id} received. The school can now follow up to confirm your slot.</p>
      <button className="cta" onClick={() => send.reset()}>
        New enquiry <ArrowRight />
      </button>
    </div>
  ) : (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        send.mutate(new FormData(e.currentTarget))
      }}
    >
      <div className="kicker">FirstGear · Pune</div>
      <h2>{trial ? 'Book a trial.' : 'Get in touch.'}</h2>
      <div className="inputs">
        <label>
          Full name
          <input
            name="name"
            required
            autoComplete="name"
            minLength={2}
            maxLength={80}
            placeholder="Your name"
            value={String(draft.name || '')}
            onChange={(e) => setDraft({ name: e.target.value })}
          />
        </label>
        <label>
          Mobile number
          <input
            name="phone"
            required
            type="tel"
            pattern="[0-9]{10}"
            inputMode="tel"
            autoComplete="tel"
            placeholder="10 digits"
            value={String(draft.phone || '')}
            onChange={(e) => setDraft({ phone: e.target.value })}
          />
        </label>
        <label>
          Course
          <select value={gear} onChange={(e) => useTour.setState({ gear: +e.target.value })}>
            {gears.map((g, i) => (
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
            required
            value={String(draft.time || '07:00')}
            onChange={(e) => setDraft({ time: e.target.value })}
          />
        </label>
        <label className="wide">
          Pick-up address (optional)
          <input
            name="address"
            maxLength={160}
            placeholder="Area or landmark in Pune"
            value={String(draft.address || '')}
            onChange={(e) => setDraft({ address: e.target.value })}
          />
        </label>
      </div>
      <label className="check">
        <input
          type="checkbox"
          name="hasLL"
          checked={Boolean(draft.hasLL)}
          onChange={(e) => setDraft({ hasLL: e.target.checked })}
        />{' '}
        I have a learner’s licence
      </label>
      <label className="check">
        <input
          type="checkbox"
          name="trial"
          checked={trial}
          onChange={(e) => setDraft({ trial: e.target.checked })}
        />{' '}
        Request a free trial lesson
      </label>
      {send.isError && <p role="alert">{send.error.message}</p>}
      <button className="cta" disabled={send.isPending}>
        {send.isPending ? 'Sending…' : 'Send enquiry'}
        <ArrowUpRight />
      </button>
      <small>Our team will call to confirm availability.</small>
    </form>
  )
}

export default function Landing() {
  const [menu, setMenu] = useState(false),
    [trial, setTrial] = useState(false)
  const [draft, setDraftState] = useState<Record<string, string | boolean>>({
    name: '',
    phone: '',
    address: '',
    time: '07:00',
    hasLL: false,
  })
  const setDraft = (patch: Record<string, string | boolean>) => {
    if ('trial' in patch) setTrial(Boolean(patch.trial))
    setDraftState((prev) => ({ ...prev, ...patch }))
  }
  const [live, setLive] = useState(false),
    [ready, setReady] = useState(false)
  const [showQuality, setShowQuality] = useState(false)
  const stage = useTour((s) => s.stage),
    gear = useTour((s) => s.gear),
    course = gears[gear]
  const tier = useQuality((s) => s.tier),
    setTier = useQuality((s) => s.setTier)
  const el = useRef<HTMLDivElement>(null),
    copy = useRef<HTMLDivElement>(null)
  const [sound, setSound] = useState(false),
    ac = useRef<AudioContext | null>(null)

  function click(pitch = 260) {
    const ctx = ac.current
    if (!ctx) return
    const o = ctx.createOscillator(),
      v = ctx.createGain()
    o.type = 'triangle'
    o.frequency.setValueAtTime(pitch, ctx.currentTime)
    o.frequency.exponentialRampToValueAtTime(62, ctx.currentTime + 0.085)
    v.gain.setValueAtTime(0.11, ctx.currentTime)
    v.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14)
    o.connect(v).connect(ctx.destination)
    o.start()
    o.stop(ctx.currentTime + 0.15)
  }

  function go(i: number, t = false) {
    setTrial(t)
    setMenu(false)
    setShowQuality(false)
    if (sound) click(240 + i * 25)
    const to = stops[i] * (el.current!.offsetHeight - innerHeight)
    scrollTo({
      top: to,
      behavior: matchMedia('(prefers-reduced-motion:reduce)').matches || Math.abs(stage - i) > 1 ? 'instant' : 'smooth',
    })
  }

  useEffect(() => {
    const mq = matchMedia('(min-width: 761px) and (prefers-reduced-motion:no-preference)')
    function update() {
      setLive(mq.matches && canRender())
    }
    update()
    mq.addEventListener('change', update)
    const sync = () => {
      const p = Math.max(0, Math.min(1, scrollY / Math.max(1, el.current!.offsetHeight - innerHeight)))
      useTour.setState({ progress: p, stage: p < 0.145 ? 0 : p < 0.356 ? 1 : p < 0.605 ? 2 : p < 0.811 ? 3 : 4 })
      el.current!.style.setProperty('--p', String(p))
    }
    const st = ScrollTrigger.create({ trigger: el.current, start: 'top top', end: 'bottom bottom', onUpdate: sync, onRefresh: sync })
    sync()
    function keys(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMenu(false)
        setShowQuality(false)
      }
      if (e.target !== document.body) return
      const s = useTour.getState().stage
      if (e.key === 'ArrowRight' && s < 4) go(s + 1)
      if (e.key === 'ArrowLeft' && s > 0) go(s - 1)
    }
    window.addEventListener('keydown', keys)
    return () => {
      st.kill()
      mq.removeEventListener('change', update)
      window.removeEventListener('keydown', keys)
      ac.current?.close()
    }
  }, [])

  useEffect(() => {
    if (!matchMedia('(prefers-reduced-motion:reduce)').matches) {
      gsap.fromTo(copy.current, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.48, ease: 'power3.out', overwrite: true })
    }
    copy.current!.scrollTop = 0
  }, [stage])

  const poster = stage === 0 ? 'hero' : stage === 1 ? (gear === 0 ? 'scooter' : 'car') : stage === 2 ? 'road' : 'school'

  return (
    <div ref={el} className="tour">
      <div className={'screen s' + stage}>
        <div className="still" style={{ backgroundImage: `url(/${poster}.webp)` }} />
        {live && (
          <div className={'world ' + (ready ? 'loaded' : '')} aria-hidden>
            <SafeScene>
              <Suspense fallback={null}>
                <World onReady={() => setReady(true)} onFail={() => setLive(false)} />
              </Suspense>
            </SafeScene>
          </div>
        )}
        <div className="shade" />
        <header>
          <button className="wordmark" onClick={() => go(0)}>
            <img src="/mark.svg" alt="" />
            FirstGear
          </button>
          <nav className={menu ? 'open' : ''}>
            {['Courses', 'Training', 'Licence', 'Enquire'].map((n, i) => (
              <button key={n} aria-current={stage === i + 1 ? 'step' : undefined} onClick={() => go(i + 1)}>
                {n}
              </button>
            ))}
          </nav>
          <a className="signin" href="#/login">
            Sign in <ArrowUpRight size={18} />
          </a>
          <button className="menu" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
            {menu ? <X /> : <Menu />}
          </button>
        </header>

        <div className="story-anchor">
          <main ref={copy} className="story">
          {stage === 0 ? (
            <>
              <div className="kicker">
                <span />
                Driving school <i /> Pune, India
              </div>
              <h1>
                Your first
                <br />
                <em>gear.</em>
              </h1>
              <p>Learn to drive with confidence, from your first lesson to your licence.</p>
              <button className="cta" onClick={() => go(4, true)}>
                Book a trial lesson <ArrowUpRight size={21} />
              </button>
            </>
          ) : stage === 1 ? (
            <>
              <div className="kicker">01 — 03 + R &nbsp; / &nbsp; Courses</div>
              <h2>
                Choose your
                <br />
                <em>gear.</em>
              </h2>
              <div className="gears" role="radiogroup" aria-label="Course">
                {gears.map((g, i) => (
                  <label key={i}>
                    <input
                      type="radio"
                      name="gear"
                      checked={gear === i}
                      aria-label={g.name}
                      onChange={() => {
                        useTour.setState({ gear: i })
                        if (sound) click(190 + i * 55)
                      }}
                    />
                    <b>{i === 3 ? 'R' : i + 1}</b>
                  </label>
                ))}
              </div>
              <div aria-live="polite">
                <h3>{course.name}</h3>
                <div className="spec">
                  ₹{course.price} &nbsp; / &nbsp; {course.length}
                </div>
                <p>{course.info}</p>
              </div>
              <button className="cta" onClick={() => go(4)}>
                Enquire now <ArrowRight />
              </button>
            </>
          ) : stage === 2 ? (
            <>
              <div className="kicker">On the road</div>
              <h2>
                Make every
                <br />
                turn <em>yours.</em>
              </h2>
              <p>Practise junctions, hill starts and reverse parking with an instructor. Keep track of each skill as you go.</p>
              <div className="spec">06:00 – 20:00 &nbsp; / &nbsp; Pune</div>
              <button className="cta" onClick={() => go(3)}>
                Your licence journey <ArrowRight />
              </button>
            </>
          ) : stage === 3 ? (
            <>
              <div className="kicker">Road to your licence</div>
              <h2>
                Ready for
                <br />
                <em>test day.</em>
              </h2>
              <p>Collect your documents, take a practice test and apply for your learner’s licence.</p>
              <div className="rules">
                <div>
                  <strong>30</strong> days
                  <br />
                  Minimum wait for the driving test
                </div>
                <div>
                  <strong>6</strong> months
                  <br />
                  Learner’s licence validity
                </div>
              </div>
              <button className="cta" onClick={() => go(4)}>
                Start learning <ArrowUpRight />
              </button>
            </>
          ) : (
            <Enquiry trial={trial} draft={draft} setDraft={setDraft} />
          )}
        </main>
        </div>

        <div className="clock">
          <Sunrise size={16} />
          <span>{['06:00', '06:09', '06:24', '06:36', '06:45'][stage]} AM</span> IST
        </div>

        <footer>
          <div className="footer-left">
            <button
              className="sound"
              aria-pressed={sound}
              onClick={() => {
                if (!sound) {
                  ac.current ??= new AudioContext()
                  click(320)
                }
                setSound(!sound)
              }}
            >
              <span>
                {[5, 13, 19, 10, 15, 6].map((v, i) => (
                  <b key={i} style={{ height: v }} />
                ))}
              </span>
              Sound {sound ? 'on' : 'off'}
            </button>
            {live && (
              <div className="quality-wrap">
                <button
                  className="quality-btn"
                  aria-expanded={showQuality}
                  aria-label="Graphics quality"
                  onClick={() => setShowQuality(!showQuality)}
                >
                  <SlidersHorizontal size={13} />
                  {QUALITY_TIERS.find((t) => t.id === tier)?.label}
                </button>
                {showQuality && (
                  <div className="quality-menu" role="menu">
                    {QUALITY_TIERS.map((t) => (
                      <button
                        key={t.id}
                        role="menuitemradio"
                        aria-checked={tier === t.id}
                        onClick={() => {
                          setTier(t.id)
                          setShowQuality(false)
                        }}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
          <button className="explore" onClick={() => go((stage + 1) % 5)}>
            {stage < 4 ? (
              <>
                <ArrowDown size={17} />
                Scroll to explore
              </>
            ) : (
              <>
                Back to start <ChevronDown style={{ transform: 'rotate(180deg)' }} />
              </>
            )}
          </button>
          <div className="pager">
            <span>0{stage + 1}</span>
            <div>
              <i />
            </div>
            05
            <button aria-label="Previous scene" title={chapter[(stage + 4) % 5]} onClick={() => go((stage + 4) % 5)}>
              <ArrowLeft size={19} />
            </button>
            <button aria-label="Next scene" title={chapter[(stage + 1) % 5]} onClick={() => go((stage + 1) % 5)}>
              <ArrowRight size={19} />
            </button>
          </div>
        </footer>
      </div>
    </div>
  )
}
