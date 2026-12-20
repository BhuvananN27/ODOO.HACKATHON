import { useRef, useState } from "react";
import { choices, valid, type Calendar, type Vehicle, type Preference } from "../../../../packages/shared/rules";
import { useQuery } from "@tanstack/react-query";
import { CalendarPlus, ChevronRight, ChevronLeft } from "lucide-react";
import {
  Action,
  api,
  day,
  find,
  plus,
  words,
  useDesk,
  LinkRow,
  Empty,
  Sheet,
  Warning,
  Tabs,
  rupee,
  dataOf,
  type Row,
} from "./elements";
const clock = (n: number) =>
  [Math.floor(n / 60), n % 60].map((p) => String(p).padStart(2, "0")).join(":");
const mins = (s: string) => +s.slice(0, 2) * 60 + +s.slice(-2);
const booked = (l: Row) => !["late", "cancelled"].includes(l.status);
const sortLessons = (a: Row, b: Row) =>
  (a.date + a.time).localeCompare(b.date + b.time);
export const isStaff = (me: Row) => ["admin", "owner"].includes(me.role);
function DateStrip({
  date,
  set,
  min,
}: {
  date: string;
  set: (v: string) => void;
  min?: string;
}) {
  return (
    <div className="op-strip">
      <button
        type="button"
        disabled={!!min && date <= min}
        aria-label="Previous week"
        onClick={() => set(min && plus(date, -7) < min ? min : plus(date, -7))}
      >
        <ChevronLeft size={16} />
      </button>
      {Array.from({ length: 7 }, (_, i) => {
        const d = plus(
          date,
          i -
            (!min
              ? 2
              : Math.min(2, (+new Date(date) - +new Date(min)) / 86400000)),
        );
        return (
          <button
            type="button"
            aria-pressed={d === date}
            aria-label={day(d, true)}
            key={d}
            onClick={() => set(d)}
          >
            {day(d).slice(0, 3)}
            <b>{+d.slice(-2)}</b>
          </button>
        );
      })}
      <button
        type="button"
        aria-label="Next week"
        onClick={() => set(plus(date, 7))}
      >
        <ChevronRight size={16} />
      </button>
    </div>
  );
}
export function LessonRow({ l }: { l: Row }) {
  const { s, open } = useDesk();
  return (
    <LinkRow
      onClick={() => open("lesson", l.id)}
      sub={[
        day(l.date),
        l.time,
        find(s.instructors, l.instructorId)?.name,
        find(s.vehicles, l.vehicleId)?.name,
        l.pickup && find(s.learners, l.learnerId)?.address,
      ]
        .filter(Boolean)
        .join(" · ")}
      extra={words(l.status)}
    >
      {find(s.learners, l.learnerId)?.name} · {words(l.kind)}
    </LinkRow>
  );
}
export function Schedule() {
  const { s, me, open } = useDesk();
  const board = useRef<HTMLDivElement>(null);
  const jump = (hour:number) => board.current?.scrollTo({left:(hour-6)*120,
    behavior:matchMedia("(prefers-reduced-motion:reduce)").matches ? "instant" : "smooth"});
  const staff = isStaff(me),
    [date, set] = useState(s.today as string),
    [tab, setTab] = useState(
      staff && !matchMedia("(max-width:600px)").matches
        ? "instructors"
        : "agenda",
    ),
    [drag, setDrag] = useState(0);
  const daily = s.lessons
    .filter(
      (l: Row) =>
        l.date === date &&
        (me.role !== "instructor" || l.instructorId === me.instructorId),
    )
    .sort(sortLessons);
  const upcoming = s.lessons
    .filter((l: Row) => l.status === "scheduled" && l.date !== date)
    .sort(sortLessons);
  const field = tab === "instructors" ? "instructorId" : "vehicleId";
  const now = date === s.today && s.now >= "06:00" && s.now < "20:00";
  const blocked = (r: Row) => tab === "instructors"
    ? s.leave.some((a:Row)=> a.instructorId===r.id && a.from<=date && date<=a.to) ? "On leave" : ""
    : valid(r as Vehicle,date) ? "" : r.status === "operational" ? "Papers expired" : words(r.status);
  return (
    <>
      <div className="op-bar">
        <div className="op-bar">
          <input
            aria-label="View date"
            type="date"
            value={date}
            onChange={(e) => set(e.target.value || s.today)}
          />
          <button onClick={() => set(s.today)}>Today</button>
        </div>
        {(staff || me.role === "learner") && (
          <Action
            click={() =>
              open("book", undefined, { date: date < s.today ? s.today : date })
            }
          >
            <CalendarPlus size={18} />
            Book lesson
          </Action>
        )}
      </div>
      <DateStrip date={date} set={set} />
      {staff && (
        <Tabs
          list={["instructors", "vehicles", "agenda"]}
          value={tab}
          set={setTab}
        />
      )}
      {tab === "agenda" ? (
        <>
          <h3>
            {day(date, true)} · {daily.length}
          </h3>
          {daily.map((l: Row) => (
            <LessonRow key={l.id} l={l} />
          ))}
          {!daily.length && <Empty>No lessons on this day.</Empty>}
          {!staff && upcoming.length > 0 && (
            <>
              <h3>Other scheduled lessons</h3>
              {upcoming.map((l: Row) => (
                <LessonRow key={l.id} l={l} />
              ))}
            </>
          )}
        </>
      ) : (
        <>
          <div className="op-bar op-board-tools">
            <p>{daily.filter(booked).length} lessons · Select to view or move. Drag to check a new time.</p>
            <div role="group" aria-label="Jump to time">
              <button onClick={()=>jump(6)}>Morning</button>
              {now && <button onClick={()=>jump(mins(s.now)/60-1)}>Now · {s.now}</button>}
              <button onClick={()=>jump(14)}>Afternoon</button>
            </div>
          </div>
          <div className="op-board" tabIndex={0} ref={board} aria-label="Lesson timetable" role="region">
            <div className="op-line">
              <b>{words(tab)}</b>
              {Array.from({ length: 14 }, (_, i) => (
                <span key={i}>{clock(i * 60 + 360)}</span>
              ))}
            </div>
            {s[tab].map((r: Row) => {
              const reason = blocked(r);
              return (
              <div
                className="op-line"
                data-blocked={!!reason}
                key={r.id}
                onDragOver={(e) => {
                  if (drag) e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (!drag) return;
                  const time = clock(
                    360 +
                      Math.max(
                        0,
                        Math.min(
                          55,
                          Math.floor(
                            (e.clientX -
                              e.currentTarget.getBoundingClientRect().left -
                              142) /
                              30,
                          ),
                        ),
                      ) *
                        15,
                  );
                  open("book", drag, { date, time, [field]: r.id });
                  setDrag(0);
                }}
              >
                <b>{r.name}
                  <small>{reason || (r.start ? r.start + " – " + r.end : r.gearbox)}</small>
                </b>
                {now && <span className="op-now" style={{left:142+2*(mins(s.now)-360)}}/>}
                {r.start && !reason && (
                  <i
                    style={{
                      left: 142 + 2 * (mins(r.start) - 360),
                      width: 2 * (mins(r.end) - mins(r.start)),
                    }}
                  />
                )}
                {daily
                  .filter((l: Row) => l[field] === r.id && booked(l))
                  .map((l: Row) => (
                    <div key={l.id}>
                    {l.pickup && s.config.buffer>0 && <span className="op-buffer"
                      title={"Pick-up · " + s.config.buffer + " min"}
                      style={{left:142 + 2*(mins(l.time)-360-s.config.buffer),width:s.config.buffer*2}} />}
                    <button
                      aria-label={[l.time,find(s.learners,l.learnerId)?.name,words(l.status),l.pickup && "Home pick-up"].filter(Boolean).join(" · ")}
                      data-status={l.status}
                      draggable={l.status === "scheduled" && l.kind !== "test"}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/plain", String(l.id));
                        setDrag(l.id);
                      }}
                      onDragEnd={() => setDrag(0)}
                      onClick={() => open("lesson", l.id)}
                      style={{
                        left: 142 + 2 * (mins(l.time) - 360),
                        width: l.minutes * 2 - 2,
                        borderLeftWidth: l.pickup ? 5 : 0,
                      }}
                      title={
                        l.time + " · " + find(s.learners, l.learnerId)?.name
                      }
                    >
                      {l.time}
                      <small>{find(s.learners, l.learnerId)?.name}</small>
                    </button>
                    </div>
                  ))}
              </div>
            )})}
          </div>
          <div className="op-keys">
            <span>Scheduled</span><span>Completed</span><span>Pick-up buffer</span><span>Unavailable</span>
          </div>
        </>
      )}
    </>
  );
}
export function Booking() {
  const { s, me, modal: m, post, close } = useDesk();
  const l = find(s.lessons, m!.id);
  const [id, choose] = useState<number>(
    l?.learnerId || m!.learnerId || me.learnerId || 0,
  );
  const [date, set] = useState<string>(m!.date || l?.date || s.today),
    [time, pick] = useState<string>(m!.time || l?.time || ""),
    [pickup, toggle] = useState(!!l?.pickup),
    [woman, pref] = useState<Preference>(l?.woman || "any"),
    [period, setPeriod] = useState("all"),
    [extra, add] = useState(!!m!.extra),
    [manual, edit] = useState<Row>({});
  const p = find(s.learners, id),
    course = find(s.courses, p?.courseId);
  const path =
    "availability?learnerId=" +
    id +
    "&date=" +
    date +
    "&pickup=" +
    pickup +
    "&woman=" +
    woman +
    (l ? "&moveId=" + l.id : "");
  const q = useQuery({
    queryKey: ["opslots", path],
    queryFn: () => api(path),
    enabled: !!p && !!date,
    retry: false,
  });
  const slot = q.data?.find((r: Row) => r.time === time);
  const choice = (field: string) =>
    manual[field] ||
    (time === m!.time && date === m!.date && m![field]) ||
    slot?.[field];
  const vehicleId = choice("vehicleId"),
    instructorId = choice("instructorId");
  const kind =
    l?.kind ||
    (!p?.enrolled
      ? "trial"
      : p.courseId === 4
        ? "refresher"
        : !p.remaining || extra
          ? "extra"
          : "course");
  const minutes = l?.minutes || (kind === "trial" ? s.config.trial : course?.minutes);
  // Preview manual assignments with the same constraints as the API. The server rechecks on save.
  const pairs = slot && isStaff(me)
    ? choices(s as Calendar, {
        id:l?.id || 0, learnerId:id, date, time, minutes, woman, pickup, kind,
        status:"scheduled", instructorId, vehicleId,
      },course!.type,time,new Set([l?.id || 0]),[])
    : [];
  const compatible = !isStaff(me) || pairs.some(({lesson})=>lesson.vehicleId===vehicleId && lesson.instructorId===instructorId);
  const times = q.data?.filter((t:Row)=>period==="all" || (period==="morning" ? t.time<"12:00":t.time>="12:00"));
  return (
    <Sheet title={l ? "Move lesson" : "Book lesson"} sub="Schedule / IST">
      <div className="op-stack">
        {l || me.learnerId || m!.learnerId ? (
          <h3>{p?.name}</h3>
        ) : (
          <label>
            Learner
            <select
              value={id}
              onChange={(e) => {
                choose(+e.target.value);
                pick("");
                add(false);
                setPeriod("all");
                edit({});
              }}
            >
              <option value="">Choose a learner</option>
              {s.learners.map((r: Row) => (
                <option key={r.id} value={r.id}>
                  {r.name} · {r.phone}
                </option>
              ))}
            </select>
          </label>
        )}
        {p && (
          <>
            <p>
              {course?.name} ·{" "}
              {minutes}{" "}
              min · {words(kind)}{" "}
              {kind === "extra"
                ? rupee(s.config.extra)
                : kind === "refresher"
                  ? rupee(course?.price)
                  : kind === "course"
                    ? p.remaining + " left"
                    : "· Free"}
            </p>
            {!l && p.enrolled && p.courseId !== 4 && p.remaining > 0 && (
              <label>
                <input
                  type="checkbox"
                  checked={extra}
                  onChange={(e) => add(e.target.checked)}
                />
                Paid extra lesson
              </label>
            )}
            <div className="op-pair">
              <label>
                Lesson date
                <input
                  type="date"
                  value={date}
                  min={s.today}
                  onChange={(e) => {
                    set(e.target.value || s.today);
                    edit({});
                  }}
                />
              </label>
              <label>
                Woman instructor
                <select
                  value={woman}
                  onChange={(e) => {
                    pref(e.target.value as Preference);
                    edit({});
                  }}
                >
                  <option value="any">No preference</option>
                  <option value="preferred">Preferred</option>
                  <option value="required">Required</option>
                </select>
              </label>
            </div>
            <label>
              <input
                type="checkbox"
                checked={pickup}
                onChange={(e) => {
                  toggle(e.target.checked);
                  edit({});
                }}
              />
              Home pick-up · reserve {s.config.buffer} min before
            </label>
            {pickup && <p>{p.address || "No pick-up address recorded"}</p>}
            <DateStrip
              date={date}
              set={(d) => {
                set(d);
                edit({});
              }}
              min={s.today}
            />
            <div className="op-period">
              <Tabs list={["all","morning","afternoon"]} value={period} set={(value)=>{
                setPeriod(value);
                if(value!=="all" && time && (value==="morning") !== (time<"12:00")) pick("");
              }}/>
              <small role="status">{q.isFetching ? "Checking…" : q.data && `${times.length} free`}</small>
            </div>
            {q.isError ? (
              <Warning>{q.error.message}</Warning>
            ) : q.isFetching ? (
              <p>Checking availability…</p>
            ) : !q.data?.length ? (
              <Empty>No free slots for these preferences.</Empty>
            ) : !times.length ? (
              <button onClick={()=>setPeriod("all")}>No {period} slots · Show all times</button>
            ) : (
              <div className="op-times" key={period}>
                {times.map((t: Row) => (
                  <button
                    aria-pressed={time === t.time}
                    key={t.time}
                    onClick={() => {
                      pick(t.time);
                      edit({});
                    }}
                  >
                    {t.time}
                  </button>
                ))}
              </div>
            )}
            {time && !q.isFetching && !slot && (
              <Warning>{time} unavailable. Choose another time.</Warning>
            )}
            {slot && !q.isFetching && !q.isError && (
              <>
                <h3>
                  {day(date)} · {time} – {clock(mins(time)+minutes)}
                </h3>
                {pickup && p.address && <small>Pick-up from {clock(mins(time)-s.config.buffer)} · {p.address}</small>}
                {isStaff(me) ? (
                  <div className="op-pair">
                    {["instructors", "vehicles"].map((k, i) => {
                      const f = i ? "vehicleId" : "instructorId";
                      return (
                        <label key={k}>
                          {i ? "Vehicle" : "Instructor"}
                          <select
                            value={choice(f)}
                            onChange={(e) =>
                              edit({ ...manual, [f]: +e.target.value })
                            }
                          >
                            {s[k].map((r: Row) => {
                              const free=pairs.some(({lesson})=>lesson[f]===r.id);
                              if(!free && r.id!==choice(f)) return null;
                              return <option key={r.id} value={r.id} disabled={!free}>
                                {r.name}{!free ? " · Unavailable" : i ? " · " + r.gearbox : ""}
                              </option>
                            })}
                          </select>
                        </label>
                      );
                    })}
                  </div>
                ) : (
                  <p>
                    {find(s.instructors, instructorId)?.name} ·{" "}
                    {find(s.vehicles, vehicleId)?.name}
                  </p>
                )}
                {!compatible && <Warning>This pairing is unavailable. Choose another instructor or vehicle.</Warning>}
                <Action
                  disabled={!compatible || (pickup && !p.address)}
                  click={async () => {
                    if (
                      await post(
                        l ? "lessons/" + l.id + "/move" : "lessons",
                        {
                          learnerId: l ? undefined : id,
                          date,
                          time,
                          pickup,
                          woman,
                          vehicleId,
                          instructorId,
                          extra: l ? undefined : extra,
                        },
                        (l ? "Lesson moved" : "Lesson booked") + " · " + day(date) + " · " + time,
                      )
                    )
                      close();
                    else void q.refetch();
                  }}
                >
                  Confirm {l ? "move" : "booking"}
                </Action>
              </>
            )}
          </>
        )}
      </div>
    </Sheet>
  );
}
export function Lesson() {
  const { s, me, modal, open, close, post } = useDesk();
  const l = find(s.lessons, modal!.id)!,
    p = find(s.learners, l.learnerId)!;
  const [scores, rate] = useState<Record<string, number>>({}),
    [cancel, ask] = useState(false);
  const delta =
    (Date.parse(l.date + "T" + l.time + "Z") -
      Date.parse(s.today + "T" + s.now + "Z")) /
    60000;
  const canEdit =
    l.kind !== "test" && l.status === "scheduled" && me.role !== "parent";
  const skills = s.skills.filter(
    (k: string) => p.courseId !== 1 || !/clutch|gear|reverse|parallel/i.test(k),
  );
  const finish = async (body: Row) => {
    if (await post("lessons/" + l.id + "/complete", body, "Attendance saved"))
      close();
  };
  return (
    <Sheet title={p.name} sub={words(l.kind) + " / " + words(l.status)}>
      <div className="op-stack">
        <h3>
          {day(l.date, true)} · {l.time} – {clock(mins(l.time) + l.minutes)}
        </h3>
        <p>
          {find(s.instructors, l.instructorId)?.name} ·{" "}
          {find(s.vehicles, l.vehicleId)?.name}
          <br />
          {l.pickup ? "Pick-up · " + p.address : "Meet at school"}
          {l.woman !== "any" && " · Woman instructor " + l.woman}
        </p>
        <LinkRow
          onClick={() => open("person", p.id, { tab: "progress" })}
          sub={l.note}
        >
          {l.note ? "Assessment" : "Progress & handover"}
        </LinkRow>
        {canEdit && delta > 0 && me.role !== "instructor" && (
          <>
            <Action click={() => open("book", l.id)}>Move lesson</Action>
            {cancel && (
              <Warning>
                {delta < 180
                  ? "Less than 3 hours left. This lesson still counts."
                  : "At least 3 hours left. This lesson will not count."}
              </Warning>
            )}
            <Action
              danger
              click={async () => {
                if (!cancel) ask(true);
                else if (
                  await post(
                    "lessons/" + l.id + "/cancel",
                    {},
                    "Lesson cancelled",
                  )
                )
                  close();
              }}
            >
              {cancel ? "Confirm cancellation" : "Cancel lesson"}
            </Action>
          </>
        )}
        {canEdit && delta <= 0 && (isStaff(me) || me.role === "instructor") && (
          <>
            <h3>Attendance & assessment</h3>
            <p>
              Rate practised skills from 1 (needs help) to 5 (independent). Tap
              again to clear.
            </p>
            <form onSubmit={(e) => void finish({ ...dataOf(e), scores })}>
              {skills.map((k: string) => (
                <div className="op-ratings" key={k}>
                  {k}
                  <div>
                    {[1, 2, 3, 4, 5].map((i) => (
                      <button
                        key={i}
                        type="button"
                        aria-label={k + " " + i}
                        aria-pressed={scores[k] === i}
                        onClick={() => {
                          const next = { ...scores };
                          if (scores[k] === i) delete next[k];
                          else next[k] = i;
                          rate(next);
                        }}
                      >
                        {i}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              <label>
                Handover notes
                <textarea name="note" required />
              </label>
              <Action disabled={!Object.keys(scores).length}>
                Complete lesson
              </Action>
              <Action
                danger
                click={() => {
                  if (confirm("Mark this learner absent?"))
                    void finish({ absent: true });
                }}
              >
                Mark absent
              </Action>
            </form>
          </>
        )}
      </div>
    </Sheet>
  );
}
export function Staff() {
  const { s, post } = useDesk(),
    [id, set] = useState<number>(s.instructors[0]?.id);
  const i = find(s.instructors, id)!;
  return (
    <div className="op-columns">
      <section>
        {s.instructors.map((r: Row) => (
          <LinkRow
            key={r.id}
            current={r.id===id}
            onClick={() => {
              set(r.id);
              if(matchMedia("(max-width:800px)").matches) requestAnimationFrame(()=>
                document.querySelector(".op-columns .op-panel")?.scrollIntoView({block:"start"}));
            }}
            sub={r.start + " – " + r.end}
            extra={rupee(r.rate) + "/h"}
          >
            {r.name}
          </LinkRow>
        ))}
      </section>
      <section className="op-panel" key={id}>
        <h2>{i.name}</h2>
        <form
          onSubmit={(e) => {
            const d = dataOf(e);
            void post(
              "instructors/" + id,
              { ...d, rate: +d.rate },
              "Shift saved",
            );
          }}
        >
          <div className="op-pair">
            <label>
              Start
              <input type="time" name="start" defaultValue={i.start} required />
            </label>
            <label>
              End
              <input type="time" name="end" defaultValue={i.end} required />
            </label>
          </div>
          <label>
            Rate per hour (₹)
            <input
              type="number"
              name="rate"
              defaultValue={i.rate}
              required
              min="0"
            />
          </label>
          <Action>Save shift</Action>
        </form>
        <h3>Leave</h3>
        {s.leave
          .filter((r: Row) => r.instructorId === id)
          .map((r: Row) => (
            <p key={r.id}>
              {day(r.from)} – {day(r.to)} · {r.reason}
            </p>
          ))}
        <form
          onSubmit={(e) =>
            void post(
              "leave",
              { ...dataOf(e), instructorId: id },
              "Leave recorded",
            )
          }
        >
          <div className="op-pair">
            {["from", "to"].map((k) => (
              <label key={k}>
                {words(k)}
                <input type="date" name={k} min={s.today} required />
              </label>
            ))}
          </div>
          <label>
            Reason
            <input name="reason" required />
          </label>
          <Action>Record leave</Action>
        </form>
      </section>
    </div>
  );
}
