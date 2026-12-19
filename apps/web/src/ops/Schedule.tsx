import { useState } from "react";
import { utc } from "../../../../packages/shared/rules";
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
export const isOffice = (me: Row) =>
  ["admin", "owner", "officer"].includes(me.role);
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
  const staff = isOffice(me),
    [date, set] = useState(s.today as string),
    [tab, setTab] = useState(
      staff && !matchMedia("(max-width:600px)").matches
        ? "instructors"
        : "agenda",
    ),
    [drag, setDrag] = useState(0);
  const [query, search] = useState("");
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
  const needle = query.trim().toLowerCase();
  const matches = (l: Row) =>
    !needle ||
    [
      find(s.learners, l.learnerId)?.name,
      find(s.instructors, l.instructorId)?.name,
      find(s.vehicles, l.vehicleId)?.name,
      l.time,
      l.kind,
    ]
      .join(" ")
      .toLowerCase()
      .includes(needle);
  const visible = daily.filter(matches);
  const scheduled = daily.filter((l: Row) => l.status === "scheduled");
  const field = tab === "instructors" ? "instructorId" : "vehicleId";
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
        <div className="op-dispatch">
          <div>
            <span>Scheduled</span>
            <b>{scheduled.length}</b>
          </div>
          <div>
            <span>Completed</span>
            <b>{daily.filter((l: Row) => l.status === "completed").length}</b>
          </div>
          <div>
            <span>Pick-ups</span>
            <b>{scheduled.filter((l: Row) => l.pickup).length}</b>
          </div>
          <div>
            <span>Vehicles in use</span>
            <b>
              {new Set(daily.filter(booked).map((l: Row) => l.vehicleId)).size}
            </b>
          </div>
        </div>
      )}
      {staff && (
        <div className="op-bar">
          <Tabs
            list={["instructors", "vehicles", "agenda"]}
            value={tab}
            set={setTab}
          />
          <input
            aria-label="Filter day board"
            type="search"
            placeholder="Learner, instructor, vehicle or time"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </div>
      )}
      {tab === "agenda" ? (
        <>
          <h3>
            {day(date, true)} · {visible.length}
          </h3>
          {visible.map((l: Row) => (
            <LessonRow key={l.id} l={l} />
          ))}
          {!visible.length && (
            <Empty>
              {needle
                ? "No lessons match this filter."
                : "No lessons on this day."}
            </Empty>
          )}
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
          <p>
            {visible.filter(booked).length} lessons · Select a lesson to view or
            move it. Drag to check a new time.
          </p>
          <div className="op-board" tabIndex={0}>
            <div className="op-line">
              <b>{words(tab)}</b>
              {Array.from({ length: 14 }, (_, i) => (
                <span key={i}>{clock(i * 60 + 360)}</span>
              ))}
            </div>
            {s[tab].map((r: Row) => (
              <div
                className="op-line"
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
                <b>
                  {r.name}
                  {r.start && (
                    <small>
                      {r.start} – {r.end}
                    </small>
                  )}
                </b>
                {r.start && (
                  <i
                    style={{
                      left: 142 + 2 * (mins(r.start) - 360),
                      width: 2 * (mins(r.end) - mins(r.start)),
                    }}
                  />
                )}
                {visible
                  .filter((l: Row) => l[field] === r.id && booked(l))
                  .map((l: Row) => (
                    <button
                      key={l.id}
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
                  ))}
              </div>
            ))}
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
    [woman, pref] = useState<string>(l?.woman || "any"),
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
              {l?.minutes ||
                (kind === "trial" ? s.config.trial : course?.minutes)}{" "}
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
                    pref(e.target.value);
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
            {q.isError ? (
              <Warning>{q.error.message}</Warning>
            ) : q.isFetching ? (
              <p>Checking availability…</p>
            ) : !q.data?.length ? (
              <Empty>No free slots for these preferences.</Empty>
            ) : (
              <div className="op-times">
                {q.data.map((t: Row) => (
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
            {slot && (
              <>
                <h3>
                  {day(date)} · {time}
                </h3>
                {isOffice(me) ? (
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
                            {s[k].map((r: Row) => (
                              <option key={r.id} value={r.id}>
                                {r.name}
                              </option>
                            ))}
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
                {(slot.instructorId !== instructorId ||
                  slot.vehicleId !== vehicleId) && (
                  <p>Manual selection will be checked when you confirm.</p>
                )}
                <Action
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
                        l ? "Lesson moved" : "Lesson booked",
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
  const delta = (utc(l.date, l.time) - utc(s.today, s.now)) / 60000;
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
    [id, set] = useState<number>(s.instructors[0]?.id ?? 0);
  const i = find(s.instructors, id) ?? s.instructors[0];
  return (
    <div className="op-columns">
      <section>
        <h3>Add instructor</h3>
        <form
          onSubmit={async (e) => {
            const form = e.currentTarget;
            const d = dataOf(e);
            const res = await post(
              "instructors",
              {
                name: d.name,
                woman: !!d.woman,
                start: d.start,
                end: d.end,
                rate: +d.rate,
              },
              "Instructor added",
            );
            if (res?.id) {
              set(res.id);
              form.reset();
            }
          }}
        >
          <label>
            Full name
            <input name="name" required minLength={2} maxLength={80} />
          </label>
          <div className="op-pair">
            <label>
              Shift start
              <input
                type="time"
                name="start"
                defaultValue="06:00"
                required
              />
            </label>
            <label>
              Shift end
              <input type="time" name="end" defaultValue="13:00" required />
            </label>
          </div>
          <label>
            Rate per hour (₹)
            <input
              type="number"
              name="rate"
              defaultValue="200"
              min="0"
              required
            />
          </label>
          <label>
            <input type="checkbox" name="woman" />
            Woman instructor
          </label>
          <Action>Add instructor</Action>
        </form>
        <h3>Instructors ({s.instructors.length})</h3>
        {!s.instructors.length && (
          <Empty>No instructors added yet. Create your first one above.</Empty>
        )}
        {s.instructors.map((r: Row) => (
          <LinkRow
            key={r.id}
            onClick={() => set(r.id)}
            sub={r.start + " – " + r.end}
            extra={rupee(r.rate) + "/h"}
          >
            {r.name}
          </LinkRow>
        ))}
      </section>
      {i ? (
        <section className="op-panel" key={i.id}>
          <h2>{i.name}</h2>
          <form
            onSubmit={(e) => {
              const d = dataOf(e);
              void post(
                "instructors/" + i.id,
                { ...d, rate: +d.rate },
                "Shift saved",
              );
            }}
          >
            <div className="op-pair">
              <label>
                Start
                <input
                  type="time"
                  name="start"
                  defaultValue={i.start}
                  required
                />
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
            .filter((r: Row) => r.instructorId === i.id)
            .map((r: Row) => (
              <p key={r.id}>
                {day(r.from)} – {day(r.to)} · {r.reason}
              </p>
            ))}
          <form
            onSubmit={(e) =>
              void post(
                "leave",
                { ...dataOf(e), instructorId: i.id },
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
      ) : (
        <section className="op-panel">
          <Empty>Select or add an instructor to edit shifts and leave.</Empty>
        </section>
      )}
    </div>
  );
}
