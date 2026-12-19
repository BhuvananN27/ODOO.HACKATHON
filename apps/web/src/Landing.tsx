import {
  Component,
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Box,
  Lightbulb,
  SlidersHorizontal,
  ArrowDown,
  ArrowRight,
  ArrowLeft,
  ArrowUpRight,
  Sunrise,
  Check,
  Menu,
  X,
  ChevronDown,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { gears, useTour, stops } from "./scene";
import "./landing.css";
gsap.registerPlugin(ScrollTrigger);
const World = lazy(() => import("./World"));
export class SafeScene extends Component<
  { children: ReactNode; onError?: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError?.();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
export function canRender() {
  try {
    return (
      !!window.WebGL2RenderingContext &&
      !!document.createElement("canvas").getContext("webgl2")
    );
  } catch {
    return false;
  }
}

function DawnDial({ stage, go }: { stage: number; go: (i: number) => void }) {
  const dial = useRef<HTMLInputElement>(null);
  const time = useRef<HTMLTimeElement>(null);
  useEffect(() => {
    function sync() {
      const { progress } = useTour.getState();
      const minutes = Math.round(45 * progress);
      const label = "06:" + String(minutes).padStart(2, "0");
      if (time.current) time.current.textContent = label;
      if (dial.current) {
        dial.current.value = String(Math.round(progress * 1000));
        dial.current.setAttribute(
          "aria-valuetext",
          label + " · " + chapter[useTour.getState().stage],
        );
      }
    }
    sync();
    return useTour.subscribe(sync);
  }, []);
  return (
    <div className="dawn">
      <div className="readout">
        <Sunrise size={20} />
        <time ref={time}>06:00</time> IST
      </div>
      <div className="ticks">
        <input
          aria-label="Scrub the morning drive"
          ref={dial}
          type="range"
          min="0"
          max="1000"
          step="1"
          defaultValue="0"
          onChange={(e) =>
            scrollTo({
              top:
                (+e.target.value / 1000) *
                (document.documentElement.scrollHeight - innerHeight),
              behavior: "instant",
            })
          }
        />
        {chapter.map((c, i) => (
          <button
            key={c}
            aria-label={"Jump to " + c}
            aria-current={i === stage ? "step" : undefined}
            style={{ left: stops[i] * 100 + "%" }}
            onClick={() => go(i)}
          >
            <span>0{i + 1}</span>
            <small>{c}</small>
          </button>
        ))}
      </div>
    </div>
  );
}
const chapter = ["First light", "Courses", "Training", "Licence", "Enquire"];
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
export default function Landing() {
  const [menu, setMenu] = useState(false),
    [trial, setTrial] = useState(false);
  const [enabled, enable] = useState(true),
    [supported, support] = useState(false);
  const [live, setLive] = useState(false),
    [ready, setReady] = useState(false);
  const [quality, setQuality] = useState(
    () => sessionStorage.getItem("fgQuality") || "Auto",
  );
  const [lights, switchLights] = useState(true);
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
  const schoolMeta = catalog.data?.school;
  const stage = useTour((s) => s.stage),
    gear = useTour((s) => s.gear),
    course = courseList[gear] || courseList[0];

  const el = useRef<HTMLDivElement>(null),
    copy = useRef<HTMLDivElement>(null);
  const [sound, setSound] = useState(false),
    ac = useRef<AudioContext | null>(null);
  function click() {
    const ctx = ac.current;
    if (!ctx) return;
    const o = ctx.createOscillator(),
      v = ctx.createGain();
    o.frequency.setValueAtTime(260, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(65, ctx.currentTime + 0.085);
    v.gain.setValueAtTime(0.12, ctx.currentTime);
    v.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
    o.connect(v).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.15);
  }
  function go(i: number, t = false) {
    if (i === 4) setTrial(t);
    setMenu(false);
    if (sound) click();
    const to = stops[i] * (el.current!.offsetHeight - innerHeight);
    scrollTo({
      top: to,
      behavior:
        matchMedia("(prefers-reduced-motion:reduce)").matches ||
        Math.abs(useTour.getState().stage - i) > 1
          ? "instant"
          : "smooth",
    });
  }
  useEffect(() => {
    const mq = matchMedia(
      "(min-width: 761px) and (prefers-reduced-motion:no-preference)",
    );
    function update() {
      const ok = mq.matches && canRender();
      if (!ok) setReady(false);
      support(ok);
      const lite =
        !new URLSearchParams(location.search).has("live") &&
        (((navigator.hardwareConcurrency <= 4 || innerWidth < 1000) &&
          sessionStorage.getItem("tour") !== "live") ||
          sessionStorage.getItem("tour") === "still");
      enable(!lite);
      setLive(ok && !lite);
    }
    update();
    mq.addEventListener("change", update);
    const sync = () => {
      let p = Math.max(
        0,
        Math.min(
          1,
          scrollY / Math.max(1, el.current!.offsetHeight - innerHeight),
        ),
      );
      useTour.setState({
        progress: p,
        stage:
          p < 0.145 ? 0 : p < 0.356 ? 1 : p < 0.605 ? 2 : p < 0.811 ? 3 : 4,
      });
      el.current!.style.setProperty("--p", String(p));
    };
    const st = ScrollTrigger.create({
      trigger: el.current,
      start: "top top",
      end: "bottom bottom",
      onUpdate: sync,
      onRefresh: sync,
    });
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
    sync();
    function keys(e: KeyboardEvent) {
      if (e.key === "Escape") setMenu(false);
      if (e.target !== document.body) return;
      const s = useTour.getState().stage;
      if (e.key === "ArrowRight" && s < 4) go(s + 1);
      if (e.key === "ArrowLeft" && s > 0) go(s - 1);
    }
    window.addEventListener("keydown", keys);
    return () => {
      st.kill();
      mq.removeEventListener("change", update);
      window.removeEventListener("keydown", keys);
      ac.current?.close();
    };
  }, []);
  useEffect(() => {
    const story = copy.current!;
    story.scrollTop = 0;
    if (matchMedia("(prefers-reduced-motion:reduce)").matches) return;
    // Animate transform independently so the responsive CSS translate remains intact.
    const motion = story.animate(
      [
        { opacity: 0, transform: "translateY(12px)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      { duration: 410, easing: "cubic-bezier(.16,1,.3,1)" },
    );
    return () => motion.cancel();
  }, [stage]);
  return (
    <div ref={el} className="tour">
      <div className={"screen s" + stage}>
        <div
          className="still"
          style={{
            backgroundImage:
              "url(/" +
              (stage === 0
                ? "hero"
                : stage === 1
                  ? ["scooter", "car", "licence", "refresher"][gear]
                  : stage === 2
                    ? "road" + (gear === 1 ? "" : gear)
                    : stage === 3
                      ? "test" + (gear === 1 ? "" : gear)
                      : "school") +
              ".webp)",
          }}
        />
        {live && (
          <div className={"world " + (ready ? "loaded" : "")} aria-hidden>
            <SafeScene
              onError={() => {
                setLive(false);
                support(false);
              }}
            >
              <Suspense fallback={null}>
                <World
                  lights={lights}
                  quality={quality}
                  onReady={() => setReady(true)}
                  onFail={() => {
                    setLive(false);
                    support(false);
                  }}
                />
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
          <nav className={menu ? "open" : ""}>
            {["Courses", "Training", "Licence", "Enquire"].map((n, i) => (
              <button
                key={n}
                aria-current={stage === i + 1 ? "step" : undefined}
                onClick={() => go(i + 1)}
              >
                {n}
              </button>
            ))}
          </nav>
          <a className="signin" href={session ? "#/app" : "#/login"}>
            {session
              ? session.approved === false
                ? "Status"
                : "Open app"
              : "Sign in"}{" "}
            <ArrowUpRight size={18} />
          </a>
          <button
            className="menu"
            aria-label="Menu"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </header>
        <main ref={copy} className="story" aria-label={chapter[stage]}>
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
              <p>
                Learn to drive on Pune roads, from your first turn to your
                driving test.
              </p>
              <button className="cta" onClick={() => go(4, true)}>
                Book a trial lesson <ArrowUpRight size={21} />
              </button>
              <button className="discover" onClick={() => go(1)}>
                Explore courses <ArrowDown size={17} />
              </button>
            </>
          ) : stage === 1 ? (
            <>
              <div className="kicker">Four courses · Pune</div>
              <h2>
                Choose your
                <br />
                <em>gear.</em>
              </h2>
              <div className="gears" role="radiogroup" aria-label="Course">
                {courseList.map((g, i) => (
                  <label key={i}>
                    <input
                      type="radio"
                      name="gear"
                      checked={gear === i}
                      aria-label={g.name}
                      onChange={() => {
                        useTour.setState({ gear: i });
                        if (sound) click();
                      }}
                    />
                    <b>{i === 3 ? "R" : i + 1}</b>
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
              <p>
                Practise junctions, hill starts and reverse parking with an
                instructor. Keep track of each skill as you go.
              </p>
              <div className="spec">
                {schoolMeta
                  ? `${schoolMeta.hours}  /  ${schoolMeta.cars} cars · ${schoolMeta.scooters} scooters · ${schoolMeta.instructors} instructors`
                  : "06:00 – 20:00  /  Pune"}
              </div>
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
              <p>
                Collect your documents, take a practice test and apply for your
                learner’s licence.
              </p>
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
          ) : null}
          <div hidden={stage !== 4}>
            <Enquiry
              trial={trial}
              courseList={courseList}
              session={session}
              onSent={() => void sessionQuery.refetch()}
            />
          </div>
        </main>
        <div className="caption">
          <span />{" "}
          {
            [
              "Bay 07 · First light",
              course.name,
              "Training circuit",
              "Test route",
              "FirstGear Academy",
            ][stage]
          }
        </div>
        {live && (
          <div className="scene-controls">
            {!ready ? (
              <small role="status">Loading 3D…</small>
            ) : (
              <>
                {stage < 4 && (
                  <button
                    type="button"
                    title={
                      lights ? "Switch headlights off" : "Switch headlights on"
                    }
                    aria-label="Headlights"
                    aria-pressed={lights}
                    onClick={() => {
                      switchLights(!lights);
                      if (sound) click();
                    }}
                  >
                    <Lightbulb size={17} />
                  </button>
                )}
                <label title="3D quality">
                  <SlidersHorizontal size={15} />
                  <select
                    aria-label="3D quality"
                    value={quality}
                    onChange={(e) => {
                      sessionStorage.setItem("fgQuality", e.target.value);
                      setQuality(e.target.value);
                    }}
                  >
                    {["Auto", "Cinematic", "Balanced", "Light"].map((q) => (
                      <option key={q}>{q}</option>
                    ))}
                  </select>
                </label>
              </>
            )}
          </div>
        )}
        <footer>
          <div className="options">
            <button
              className="sound"
              aria-pressed={sound}
              onClick={() => {
                if (!sound) {
                  ac.current ??= new AudioContext();
                  click();
                }
                setSound(!sound);
              }}
            >
              <span>
                {[5, 13, 19, 10, 15, 6].map((v, i) => (
                  <b key={i} style={{ height: v }} />
                ))}
              </span>
              Sound {sound ? "on" : "off"}
            </button>
            {supported && (
              <button
                className="graphics"
                aria-pressed={enabled}
                title={enabled ? "Use still images" : "Start live 3D"}
                onClick={() => {
                  sessionStorage.setItem("tour", enabled ? "still" : "live");
                  setReady(false);
                  setLive(!enabled);
                  enable(!enabled);
                }}
              >
                <Box size={16} />
                3D {enabled ? "on" : "off"}
              </button>
            )}
          </div>
          <DawnDial stage={stage} go={go} />
          <div className="pager">
            <span>0{stage + 1}</span>
            <div>
              <i />
            </div>
            05
            <button
              aria-label="Previous scene"
              title={chapter[(stage + 4) % 5]}
              onClick={() => go((stage + 4) % 5)}
            >
              <ArrowLeft size={19} />
            </button>
            <button
              aria-label="Next scene"
              title={chapter[(stage + 1) % 5]}
              onClick={() => go((stage + 1) % 5)}
            >
              <ArrowRight size={19} />
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
