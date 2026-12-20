import { VehiclePicker } from "./VehicleControl";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import {
  utc,
  at as clock,
  minute as mins,
  valid,
  choices,
  practised,
  type Calendar,
  type Lesson as LessonData,
  type Vehicle,
} from "../../../../packages/shared/rules";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarPlus,
  ChevronRight,
  ChevronLeft,
  Search,
  Sun,
  Sunset,
  Plus,
  MapPin,
  UsersRound,
  CarFront,
  List,
  ArrowLeft,
  Clock3,
} from "lucide-react";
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
  rupee,
  dataOf,
  type Row,
} from "./elements";
import "./planner.css";
const booked = (l: Row) => !["late", "cancelled"].includes(l.status);
const sortLessons = (a: Row, b: Row) =>
  (a.date + a.time).localeCompare(b.date + b.time);
export const isStaff = (me: Row) => ["admin", "owner"].includes(me.role);
export const isOffice = (me: Row) =>
  ["admin", "owner", "officer"].includes(me.role);
const endTime = (l: Row) => clock(mins(l.time) + l.minutes);
const labelStatus = (l: Row) =>
  l.status === "late" ? "Late cancellation" : words(l.status);
const onLeave = (s: Row, id: number, d: string) =>
  s.leave.some((x: Row) => x.instructorId === id && x.from <= d && x.to >= d);

function DateStrip({
  date,
  set,
  min,
  lessons,
}: {
  date: string;
  set: (v: string) => void;
  min?: string;
  lessons?: Row[];
}) {
  const { s } = useDesk();
  const first = plus(date, -2);
  const start = min && first < min ? min : first;
  return (
    <div className="pl-week" role="group" aria-label="Choose a day">
      <button
        type="button"
        disabled={!!min && start <= min}
        aria-label="Previous week"
        onClick={() => set(min && plus(date, -7) < min ? min : plus(date, -7))}
      >
        <ChevronLeft size={16} />
      </button>
      {Array.from({ length: 7 }, (_, i) => {
        const d = plus(start, i);
        const count = lessons?.filter((l) => l.date === d && booked(l)).length;
        return (
          <button
            type="button"
            aria-pressed={date === d}
            aria-current={d === s.today ? "date" : undefined}
            aria-label={day(d, true)}
            key={d}
            onClick={() => set(d)}
          >
            <span>{day(d).slice(0, 3)}</span>
            <b>{+d.slice(-2)}</b>
            {count !== undefined && (
              <small>
                {count || "–"}
                <span> {count === 1 ? "lesson" : "lessons"}</span>
              </small>
            )}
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
        l.time + "–" + endTime(l),
        find(s.instructors, l.instructorId)?.name,
        find(s.vehicles, l.vehicleId)?.name,
        l.pickup && find(s.learners, l.learnerId)?.address,
      ]
        .filter(Boolean)
        .join(" · ")}
      extra={labelStatus(l)}
    >
      {find(s.learners, l.learnerId)?.name} · {words(l.kind)}
    </LinkRow>
  );
}

const shifts = [360, 780];
const blockMinutes = 420;
function overlaps(l: Row, start: number) {
  return (
    mins(l.time) < start + blockMinutes && mins(l.time) + l.minutes > start
  );
}
function percent(n: number) {
  return (100 * n) / blockMinutes + "%";
}
function bounds(a: number, b: number, start: number) {
  const from = Math.max(a, start);
  return {
    left: percent(from - start),
    width: percent(Math.min(b, start + blockMinutes) - from),
  };
}

function Timeline({
  date,
  rows,
  daily,
  field,
  start,
  onScheduled,
}: {
  date: string;
  rows: Row[];
  daily: Row[];
  field: string;
  start: number;
  onScheduled: (date: string, time: string) => void;
}) {
  const { s, open } = useDesk();
  const [target, aim] = useState<{ id: number; time: number } | null>(null);
  const moving = useRef(0);
  const vehicles = field === "vehicleId";
  const now = date === s.today ? mins(s.now) : -1;
  const showNow = now >= start && now < start + blockMinutes;
  const end = start + blockMinutes;
  function pointer(e: MouseEvent<HTMLElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    return (
      start +
      15 *
        Math.max(
          0,
          Math.min(27, Math.floor(((e.clientX - box.left) * 28) / box.width)),
        )
    );
  }
  return (
    <>
      <div
        className="pl-timeline"
        role="region"
        aria-label={vehicles ? "Vehicle timetable" : "Instructor timetable"}
        tabIndex={0}
      >
        <div className="pl-scroll">
          <div className="pl-row pl-axis">
            <div>{vehicles ? "Vehicle" : "Instructor"}</div>
            <div>
              {Array.from({ length: 7 }, (_, i) => (
                <span key={i}>{clock(start + i * 60)}</span>
              ))}
            </div>
          </div>
          {rows.map((r) => {
            const lessons = daily.filter((l) => booked(l) && l[field] === r.id);
            const disabled = vehicles
              ? r.status !== "operational"
                ? words(r.status)
                : !valid(r as Vehicle, date)
                  ? "Papers expired"
                  : ""
              : onLeave(s, r.id, date)
                ? "On leave"
                : "";
            const from = vehicles ? start : Math.max(start, mins(r.start));
            const to = vehicles ? end : Math.min(end, mins(r.end));
            const uses = vehicles
              ? s.usage.filter(
                  (u: Row) =>
                    u.vehicleId === r.id &&
                    u.date === date &&
                    mins(u.time) < end &&
                    mins(u.end) > start,
                )
              : [];
            const first = Math.max(
              from,
              now < 0 ? 0 : Math.floor(now / 15 + 1) * 15,
            );
            const available = (time: number) =>
              date >= s.today &&
              !disabled &&
              time >= first &&
              time < to &&
              !lessons.some(
                (l) =>
                  mins(l.time) - (l.pickup ? s.config.buffer : 0) <= time &&
                  mins(l.time) + l.minutes > time,
              ) &&
              !uses.some(
                (u: Row) => mins(u.time) <= time && mins(u.end) > time,
              );
            const firstFree = Array.from(
              { length: 28 },
              (_, i) => start + i * 15,
            ).find(available);
            const at = target && target.id === r.id ? target.time : undefined;
            function check(time: number, lesson?: number) {
              if (available(time) || lesson)
                open("book", lesson, {
                  date,
                  time: clock(time),
                  onScheduled,
                  [field]: r.id,
                });
            }
            return (
              <div className="pl-row" key={r.id}>
                <div className="pl-name">
                  <strong>{r.name}</strong>
                  <small className={disabled ? "pl-blocked" : ""}>
                    {disabled || (vehicles ? r.plate : r.start + "–" + r.end)}
                  </small>
                </div>
                <div
                  className="pl-track"
                  onDragOver={(e) => {
                    if (moving.current) {
                      e.preventDefault();
                      aim({ id: r.id, time: pointer(e) });
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (moving.current) check(pointer(e), moving.current);
                    moving.current = 0;
                    aim(null);
                  }}
                  onMouseLeave={() => aim(null)}
                >
                  {!disabled && from < to && (
                    <div className="pl-band" style={bounds(from, to, start)} />
                  )}
                  {uses.map((u: Row) => (
                    <span
                      key={u.id}
                      className="pl-use"
                      style={bounds(mins(u.time), mins(u.end), start)}
                    >
                      In use
                    </span>
                  ))}
                  {firstFree !== undefined && (
                    <button
                      type="button"
                      className="pl-slot"
                      aria-label={
                        "Check a lesson with " +
                        r.name +
                        " at " +
                        clock(at ?? firstFree) +
                        ". Use the left and right arrows to change time."
                      }
                      onFocus={() => aim({ id: r.id, time: firstFree })}
                      onBlur={() => aim(null)}
                      onKeyDown={(e) => {
                        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight")
                          return;
                        e.preventDefault();
                        const step = e.key === "ArrowLeft" ? -15 : 15;
                        for (
                          let t = (at ?? firstFree) + step;
                          t >= start && t < end;
                          t += step
                        ) {
                          if (available(t)) {
                            aim({ id: r.id, time: t });
                            break;
                          }
                        }
                      }}
                      onMouseMove={(e) => {
                        const t = pointer(e);
                        aim(available(t) ? { id: r.id, time: t } : null);
                      }}
                      onClick={(e) =>
                        check(e.detail ? pointer(e) : (at ?? firstFree))
                      }
                    />
                  )}
                  {lessons.map((l) => {
                    const t = mins(l.time),
                      p = t - (l.pickup ? s.config.buffer : 0);
                    const who =
                      find(s.learners, l.learnerId)?.name || "Learner";
                    const full = [
                      who,
                      l.time + "–" + endTime(l),
                      labelStatus(l),
                      words(l.kind),
                      find(s.instructors, l.instructorId)?.name,
                      find(s.vehicles, l.vehicleId)?.name,
                      l.pickup && "Pick-up from " + clock(p),
                    ]
                      .filter(Boolean)
                      .join(" · ");
                    return (
                      <div key={l.id}>
                        {p < t && p < end && t > start && (
                          <span
                            className="pl-buffer"
                            style={bounds(p, t, start)}
                            title={"Pick-up from " + clock(p)}
                          >
                            <MapPin size={12} />
                          </span>
                        )}
                        {overlaps(l, start) && (
                          <button
                            className="pl-lesson"
                            data-status={l.status}
                            aria-label={full}
                            title={full}
                            style={bounds(t, t + l.minutes, start)}
                            draggable={
                              l.status === "scheduled" &&
                              l.kind !== "test" &&
                              l.date + l.time > s.today + s.now
                            }
                            onDragStart={(e) => {
                              e.dataTransfer.setData(
                                "text/plain",
                                String(l.id),
                              );
                              moving.current = l.id;
                            }}
                            onDragEnd={() => {
                              moving.current = 0;
                              aim(null);
                            }}
                            onClick={() =>
                              open("lesson", l.id, { onScheduled })
                            }
                          >
                            <strong>
                              {l.status === "completed"
                                ? "✓ "
                                : l.status === "absent"
                                  ? "× "
                                  : ""}
                              {l.time}
                            </strong>
                            <span>{who}</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                  {showNow && (
                    <div
                      className="pl-now"
                      style={{ left: percent(now - start) }}
                    />
                  )}
                  {at !== undefined && (
                    <span
                      className="pl-cursor"
                      style={{
                        left:
                          "clamp(0px, " +
                          percent(at - start) +
                          ", 100% - 63px)",
                      }}
                    >
                      + {clock(at)}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="pl-key">
        {showNow && <span className="pl-blocked">Now {s.now} IST</span>}
        <span>
          <i />
          Scheduled
        </span>
        <span>
          <MapPin size={13} />
          Pick-up
        </span>
        <span>✓ Completed</span>
        <span>× Absent</span>
        <span>
          <i />
          Unavailable
        </span>
      </div>
    </>
  );
}

const views = { instructors: UsersRound, vehicles: CarFront, agenda: List };
type View = keyof typeof views;
type VehicleFocus = { name: string; date: string; time?: string };
let handoff: VehicleFocus | undefined;
// Keep the garage selection in this tab for the next route transition only.
export function focusVehicle(name: string, date: string, time?: string) {
  handoff = { name, date, time };
}

export function Schedule() {
  const { s, me, open } = useDesk();
  const [fromGarage] = useState(handoff);
  const [previous] = useState(() =>
    history.state?.planner?.user === me.id ? history.state.planner : undefined,
  );
  const [date, setDate] = useState<string>(
    fromGarage?.date ?? previous?.date ?? s.today,
  );
  const [tab, setTab] = useState<View>(
    matchMedia("(max-width:760px)").matches
      ? "agenda"
      : fromGarage
        ? "vehicles"
        : (previous?.tab ?? "instructors"),
  );
  const [query, search] = useState(fromGarage?.name ?? "");
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLElement &&
        (e.target.closest("input,textarea,select,[contenteditable]") ||
          document.querySelector("dialog[open]"))
      )
        return;
      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        document.querySelector<HTMLInputElement>(".pl-search input")?.focus();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  const [period, setPeriod] = useState<number>(
    fromGarage
      ? Number((fromGarage.time || "") >= "13:00")
      : (previous?.period ?? Number(s.now >= "13:00" && s.now < "20:00")),
  );
  useEffect(() => {
    handoff = undefined;
    // Preserve the board position on Back without storing searches or learner details.
    history.replaceState(
      { ...history.state, planner: { user: me.id, date, period, tab } },
      "",
    );
  }, [me.id, date, period, tab]);
  function onScheduled(d: string, t: string) {
    setDate(d);
    setPeriod(Number(t >= "13:00"));
    search("");
  }
  const daily: Row[] = s.lessons
    .filter((l: Row) => l.date === date)
    .sort(sortLessons);
  const scheduled = daily.filter((l) => l.status === "scheduled");
  const field = tab === "instructors" ? "instructorId" : "vehicleId";
  const needle = query.trim().toLowerCase();
  const matches = (str: string) => str.toLowerCase().includes(needle);
  const exactVehicle = s.vehicles.find(
    (v: Vehicle) =>
      v.name.toLowerCase() === needle ||
      v.plate.toLowerCase().replace(/\s/g, "") === needle.replace(/\s/g, ""),
  );
  const visible = daily.filter((l) =>
    exactVehicle
      ? l.vehicleId === exactVehicle.id
      : matches(
          [
            find(s.learners, l.learnerId)?.name,
            find(s.instructors, l.instructorId)?.name,
            find(s.vehicles, l.vehicleId)?.name,
            find(s.vehicles, l.vehicleId)?.plate,
            l.time,
            l.kind,
            labelStatus(l),
          ].join(" "),
        ),
  );
  const filtered = visible.filter(booked);
  const start = shifts[period];
  const rows: Row[] =
    tab === "agenda"
      ? []
      : s[tab].filter(
          (r: Row) =>
            !needle ||
            (!exactVehicle && matches([r.name, r.plate].join(" "))) ||
            (tab === "vehicles" && r.id === exactVehicle?.id) ||
            filtered.some((l) => l[field] === r.id),
        );
  const startBooking = () =>
    open("book", undefined, {
      date: date < s.today ? s.today : date,
      onScheduled,
    });
  const reset = () => {
    search("");
    setDate(s.today);
    setPeriod(0);
  };
  const conflicts = scheduled.filter(
    (l) =>
      l.date + l.time >= s.today + s.now &&
      (!s.vehicles.some(
        (v: Vehicle) => v.id === l.vehicleId && valid(v, l.date),
      ) ||
        onLeave(s, l.instructorId, date)),
  );
  return (
    <section className="planner" aria-label="Lesson planner">
      <div className="pl-bar">
        <div className="pl-date">
          <input
            aria-label="View date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value || s.today)}
          />
          <button onClick={reset}>Today</button>
        </div>
        <Action click={() => startBooking()}>
          <CalendarPlus size={17} />
          Book lesson
        </Action>
      </div>
      <DateStrip date={date} set={setDate} lessons={s.lessons} />
      <div className="pl-summary" aria-live="polite">
        <span>
          <strong>{scheduled.length}</strong> scheduled
        </span>
        <span>
          <strong>
            {daily.filter((l) => l.status === "completed").length}
          </strong>{" "}
          completed
        </span>
        <span>
          <strong>{scheduled.filter((l) => l.pickup).length}</strong> pick-ups
        </span>
        <span>
          <strong>
            {new Set(daily.filter(booked).map((l) => l.vehicleId)).size}
          </strong>{" "}
          vehicles
        </span>
      </div>
      {conflicts.length > 0 && (
        <Warning>
          <div>
            Assigned resource unavailable. Review before the lesson.
            {conflicts.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => open("lesson", l.id)}
              >
                {l.time} · {find(s.learners, l.learnerId)?.name}
              </button>
            ))}
          </div>
        </Warning>
      )}
      <div className="pl-tools">
        <div role="group" aria-label="View schedule by">
          {(Object.keys(views) as View[]).map((key) => {
            const Icon = views[key];
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                aria-pressed={tab === key}
              >
                <Icon size={16} />
                {words(key)}
              </button>
            );
          })}
        </div>
        <label className="pl-search">
          <Search size={16} />
          <input
            type="search"
            aria-label="Filter day board"
            value={query}
            placeholder="Search names, vehicles, times  /"
            aria-keyshortcuts="/"
            onChange={(e) => search(e.target.value)}
          />
        </label>
      </div>
      {tab === "agenda" ? (
        <div className="pl-agenda">
          {visible.map((l) => (
            <button
              key={l.id}
              onClick={() => open("lesson", l.id, { onScheduled })}
            >
              <span>
                <strong>{l.time}</strong> – {endTime(l)}
              </span>
              <span>
                <strong>{find(s.learners, l.learnerId)?.name}</strong>
                <small>
                  {words(l.kind)} · {l.pickup ? "Home pick-up" : "At school"}
                </small>
              </span>
              <span>
                {find(s.instructors, l.instructorId)?.name}
                <small>{find(s.vehicles, l.vehicleId)?.name}</small>
              </span>
              <span data-status={l.status}>{labelStatus(l)}</span>
              <ChevronRight size={16} />
            </button>
          ))}
          {!visible.length && (
            <Empty>
              {needle
                ? "No matching lessons. Clear the search or try a different date."
                : "No lessons on this day. Choose another date or book a lesson."}
            </Empty>
          )}
        </div>
      ) : (
        <>
          <div className="pl-shift">
            <div role="group" aria-label="Hours displayed">
              {shifts.map((t, k) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={period === k}
                  onClick={() => setPeriod(k)}
                >
                  {k ? <Sunset size={17} /> : <Sun size={17} />} {clock(t)}–
                  {clock(t + blockMinutes)}{" "}
                  <b>{filtered.filter((l) => overlaps(l, t)).length}</b>
                </button>
              ))}
            </div>
            <small>
              {needle
                ? "Matching rows show all reservations."
                : "Select a space to check a time. Drag a future lesson to preview a move."}
            </small>
          </div>
          {!rows.length ? (
            <Empty>
              {needle
                ? "No matches. Clear the search or try a different day."
                : "No resources to show."}
            </Empty>
          ) : (
            <Timeline
              key={date + field + start}
              onScheduled={onScheduled}
              rows={rows}
              daily={daily}
              field={field}
              date={date}
              start={start}
            />
          )}
        </>
      )}
      {needle && (
        <button type="button" onClick={() => search("")}>
          Clear search
        </button>
      )}
    </section>
  );
}

export function Booking() {
  const { s, me, modal: m, post, close, open } = useDesk();
  const l = find(s.lessons, m!.id);
  const fixed = !!(l || me.learnerId || m!.learnerId);
  const [id, choose] = useState<number>(
    l?.learnerId || m!.learnerId || me.learnerId || 0,
  );
  const [date, set] = useState<string>(m!.date || l?.date || s.today);
  const [time, pick] = useState<string>(m!.time || l?.time || "");
  const [pickup, toggle] = useState(!!l?.pickup);
  const [woman, pref] = useState<string>(l?.woman || "any");
  const [extra, add] = useState(!!m!.extra);
  const [manual, edit] = useState<Row>({});
  const [query, search] = useState("");
  const [period, setPeriod] = useState(-1);
  const p = find(s.learners, id),
    course = find(s.courses, p?.courseId);
  const existingTrial =
    !l && p && !p.enrolled
      ? (s.lessons as Row[]).find(
          (x) =>
            x.learnerId === p.id &&
            x.kind === "trial" &&
            x.status !== "cancelled",
        )
      : undefined;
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
    enabled: !!p && !!date && !existingTrial,
    retry: false,
  });
  const slots: Row[] = q.data ?? [];
  const groups = [
    slots.filter((t) => t.time < "13:00"),
    slots.filter((t) => t.time >= "13:00"),
  ];
  const selectedPeriod =
    period === -1
      ? time
        ? Number(time >= "13:00")
        : groups[0].length
          ? 0
          : 1
      : period;
  const slot = slots.find((r) => r.time === time);
  const kind =
    l?.kind ||
    (!p?.enrolled
      ? "trial"
      : p.courseId === 4
        ? "refresher"
        : !p.remaining || extra
          ? "extra"
          : "course");
  const duration =
    l?.minutes || (kind === "trial" ? s.config.trial : course?.minutes);
  const fee =
    kind === "extra"
      ? rupee(s.config.extra)
      : kind === "refresher"
        ? rupee(course?.price)
        : kind === "course"
          ? p?.remaining + " left"
          : "Free";
  const office = isOffice(me);
  // Availability is always obtained from the API. For office overrides, narrow
  // choices with the shared solver on the visible calendar. POST revalidates.
  const options =
    slot && office
      ? choices(
          s as Calendar,
          {
            ...l,
            id: l?.id ?? 0,
            learnerId: id,
            minutes: duration,
            kind,
            date,
            time,
            pickup,
            woman,
            status: "scheduled",
            vehicleId: l?.vehicleId ?? 0,
            instructorId: l?.instructorId ?? 0,
          } as LessonData,
          course!.type,
          time,
          new Set([l?.id ?? 0]),
          practised(s.lessons, id),
        ).map((r) => r.lesson)
      : [];
  const eligible = (k: string, id: number) =>
    options.some((o) => o[k as keyof LessonData] === id);
  const choice = (field: string) => {
    const requested = (time === m!.time && date === m!.date && m![field]) || 0;
    return (
      manual[field] ||
      (requested && eligible(field, requested) ? requested : slot?.[field])
    );
  };
  const vehicleId = choice("vehicleId"),
    instructorId = choice("instructorId");
  const fallback =
    slot &&
    time === m!.time &&
    date === m!.date &&
    !Object.keys(manual).length &&
    ((m!.vehicleId && vehicleId !== m!.vehicleId) ||
      (m!.instructorId && instructorId !== m!.instructorId));
  const selectDate = (d: string) => {
    set(d);
    edit({});
    setPeriod(-1);
  };
  const starts = groups[selectedPeriod];
  const restricted =
    l && !office && utc(l.date, l.time) - utc(s.today, s.now) < 3 * 3600000;
  const matches = s.learners.filter((row: Row) =>
    [row.name, row.phone]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  return (
    <Sheet
      title={l ? "Move lesson" : "Book lesson"}
      sub={
        l
          ? day(l.date) + " · " + l.time + " · Current booking"
          : "Schedule · IST"
      }
      back={
        l && !m!.time
          ? () => open("lesson", l.id, { onScheduled: m!.onScheduled })
          : undefined
      }
    >
      <div className="planner pl-book">
        {restricted ? (
          <Warning>
            Contact the office to move a lesson within three hours of its start.
          </Warning>
        ) : (
          <>
            {!fixed && !p && (
              <div className="pl-select-learner">
                <label>
                  Find a learner
                  <input
                    type="search"
                    placeholder="Name or mobile number"
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                </label>
                {matches.length === 0 ? (
                  <Empty>
                    No matches. Try a phone number or part of a name.
                  </Empty>
                ) : (
                  matches.map((r: Row) => (
                    <LinkRow
                      key={r.id}
                      sub={[
                        find(s.courses, r.courseId)?.name,
                        r.phone ? "•••• " + r.phone.slice(-4) : "",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                      extra={!r.enrolled ? "Trial" : ""}
                      onClick={() => choose(r.id)}
                    >
                      {r.name}
                    </LinkRow>
                  ))
                )}
              </div>
            )}
            {p && (
              <>
                <div className="pl-bar">
                  <div>
                    <h3>{p.name}</h3>
                    <small>
                      {course?.name} · {duration} min · {words(kind)} · {fee}
                    </small>
                  </div>
                  {!fixed && (
                    <button
                      type="button"
                      onClick={() => {
                        choose(0);
                        toggle(false);
                        pref("any");
                        add(false);
                        edit({});
                        pick(m!.time || "");
                        setPeriod(-1);
                      }}
                    >
                      Change
                    </button>
                  )}
                </div>
                <label className="pl-book-date">
                  Lesson date
                  <input
                    type="date"
                    value={date}
                    min={s.today}
                    onChange={(e) => selectDate(e.target.value || s.today)}
                  />
                </label>
                <DateStrip date={date} set={selectDate} min={s.today} />
                <div className="pl-pref">
                  <label>
                    Woman instructor
                    <select
                      value={woman}
                      onChange={(e) => {
                        pref(e.target.value);
                        edit({});
                        setPeriod(-1);
                      }}
                    >
                      <option value="any">No preference</option>
                      <option value="preferred">Preferred</option>
                      <option value="required">Required</option>
                    </select>
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={pickup}
                      onChange={(e) => {
                        toggle(e.target.checked);
                        edit({});
                        setPeriod(-1);
                      }}
                    />
                    Home pick-up
                  </label>
                  {pickup &&
                    (p.address ? (
                      <small>
                        {p.address} · Reserves {s.config.buffer} min before the
                        lesson
                      </small>
                    ) : (
                      <Warning>
                        An address is needed for pick-up. Turn it off to meet at
                        school.
                      </Warning>
                    ))}
                  {!l && p.enrolled && p.courseId !== 4 && p.remaining > 0 && (
                    <label>
                      <input
                        type="checkbox"
                        checked={extra}
                        onChange={(e) => add(e.target.checked)}
                      />
                      Paid extra lesson · {rupee(s.config.extra)}
                    </label>
                  )}
                </div>
                {existingTrial ? (
                  <div className="op-panel" style={{ display: "grid", gap: 10 }}>
                    <Warning>
                      {existingTrial.status === "scheduled"
                        ? `Your trial lesson is already scheduled for ${day(existingTrial.date, true)} at ${existingTrial.time}.`
                        : existingTrial.status === "completed"
                          ? `Trial complete! Enrol in ${course?.name ?? "your course"} (${rupee(course?.price ?? 0)} + GST) to unlock lesson booking immediately without re-filling your details.`
                          : "Your trial lesson was missed or marked late. Enrol with the office or contact them to continue."}
                    </Warning>
                    <div className="op-bar">
                      {existingTrial.status === "completed" ? (
                        <button
                          type="button"
                          className="op-hot"
                          onClick={async () => {
                            const ok = await post(
                              `learners/${p.id}/enrol`,
                              { fullLicence: p.fullLicence || p.courseId === 4 },
                              `Enrolled in ${course?.name ?? "course"} — choose your next slot!`,
                            );
                            if (ok) void q.refetch();
                          }}
                        >
                          Enrol &amp; book next lesson
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="op-hot"
                          onClick={() => open("lesson", existingTrial.id)}
                        >
                          Manage trial lesson
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => open("lesson", existingTrial.id)}
                      >
                        View trial details
                      </button>
                      <button type="button" onClick={close}>
                        Close
                      </button>
                    </div>
                  </div>
                ) : q.isError ? (
                  <Warning>
                    {q.error.message}{" "}
                    <button type="button" onClick={() => void q.refetch()}>
                      Check again
                    </button>
                  </Warning>
                ) : q.isFetching ? (
                  <p role="status">Checking availability…</p>
                ) : !slots.length ? (
                  <Empty>
                    No matching times. Try another day or change your
                    preferences.
                  </Empty>
                ) : (
                  <>
                    {time && !slot && (
                      <Warning>
                        {time} is unavailable. Choose a different time.
                      </Warning>
                    )}
                    <div
                      className="pl-shift"
                      role="group"
                      aria-label="Available times"
                    >
                      <div>
                        {groups.map((g, j) => (
                          <button
                            key={j}
                            type="button"
                            disabled={!g.length}
                            aria-pressed={selectedPeriod === j}
                            onClick={() => {
                              setPeriod(j);
                              pick("");
                              edit({});
                            }}
                          >
                            {j ? <Sunset size={16} /> : <Sun size={16} />}{" "}
                            {j ? "From 13:00" : "Before 13:00"}{" "}
                            <b>{g.length}</b>
                          </button>
                        ))}
                      </div>
                    </div>
                    {starts.length ? (
                      <div className="op-times" key={date + selectedPeriod}>
                        {starts.map((t) => (
                          <button
                            key={t.time}
                            aria-pressed={time === t.time}
                            type="button"
                            onClick={() => {
                              pick(t.time);
                              edit({});
                            }}
                          >
                            {t.time}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p>Select the other shift to view available times.</p>
                    )}
                    {slot && (
                      <div className="pl-review">
                        <div aria-live="polite">
                          <strong>
                            {day(date)} · {time}–{clock(mins(time) + duration)}
                          </strong>
                          <small>
                            {pickup
                              ? "Pick-up at " +
                                clock(mins(time) - s.config.buffer)
                              : "Meet at school"}{" "}
                            · {words(kind)} · {fee}
                          </small>
                        </div>
                        {fallback && (
                          <Warning>
                            The requested resource is unavailable. Review this
                            alternative before confirming.
                          </Warning>
                        )}
                        {office ? (
                          <div className="op-pair">
                            <label>
                              Instructor
                              <select
                                value={instructorId}
                                onChange={(e) => {
                                  const instructorId = Number(e.target.value);
                                  const available = options.filter(
                                    (o) => o.instructorId === instructorId,
                                  );
                                  edit({
                                    instructorId,
                                    vehicleId:
                                      available.find(
                                        (o) => o.vehicleId === vehicleId,
                                      )?.vehicleId ?? available[0]?.vehicleId,
                                  });
                                }}
                              >
                                {s.instructors
                                  .filter((r: Row) =>
                                    eligible("instructorId", r.id),
                                  )
                                  .map((r: Row) => (
                                    <option key={r.id} value={r.id}>
                                      {r.name}
                                    </option>
                                  ))}
                              </select>
                            </label>
                            <VehiclePicker
                              slot
                              value={vehicleId}
                              rows={s.vehicles.filter((r: Row) =>
                                options.some(
                                  (o) =>
                                    o.vehicleId === r.id &&
                                    o.instructorId === instructorId,
                                ),
                              )}
                              onChange={(vehicleId) =>
                                edit({ ...manual, vehicleId })
                              }
                            />
                          </div>
                        ) : (
                          <p>
                            {find(s.instructors, instructorId)?.name} ·{" "}
                            {find(s.vehicles, vehicleId)?.name ??
                              slot.vehicleName ??
                              "Training vehicle"}
                          </p>
                        )}
                        <Action
                          disabled={pickup && !p.address}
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
                                (l ? "Lesson moved" : "Lesson booked") +
                                  " · " +
                                  day(date) +
                                  " at " +
                                  time,
                              )
                            ) {
                              m!.onScheduled?.(date, time);
                              close();
                            } else {
                              edit({});
                              void q.refetch();
                            }
                          }}
                        >
                          Confirm {l ? "move" : "booking"}
                        </Action>
                      </div>
                    )}
                  </>
                )}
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
    <Sheet title={p.name} sub={words(l.kind) + " / " + labelStatus(l)}>
      <div className="planner pl-lesson-sheet">
        <div className="pl-ticket">
          <span>
            <Clock3 size={16} />
            {day(l.date, true)} · {l.minutes} min
          </span>
          <strong>
            {l.time}–{endTime(l)}
          </strong>
          <span>
            {find(s.instructors, l.instructorId)?.name} ·{" "}
            {find(s.vehicles, l.vehicleId)?.name}
          </span>
          <small>
            {l.pickup
              ? "Pick-up at " +
                clock(mins(l.time) - s.config.buffer) +
                " · " +
                p.address
              : "Meet at school"}
            {l.woman !== "any" && " · Woman instructor " + l.woman}
          </small>
        </div>
        <LinkRow
          onClick={() => open("person", p.id, { tab: "progress" })}
          sub={l.note}
        >
          {l.note ? "Assessment" : "Progress & handover"}
        </LinkRow>
        {canEdit && delta > 0 && me.role !== "instructor" && (
          <>
            {!isOffice(me) && delta < 180 ? (
              <p>
                Contact the office to move this lesson within three hours of its
                start.
              </p>
            ) : (
              <Action
                click={() =>
                  open("book", l.id, { onScheduled: modal!.onScheduled })
                }
              >
                Move lesson
              </Action>
            )}
            {cancel && (
              <Warning>
                {delta < 180
                  ? "Less than 3 hours left. This lesson still counts."
                  : "At least 3 hours left. This lesson will not count."}
              </Warning>
            )}
            {cancel && (
              <Action primary={false} click={() => ask(false)}>
                Keep lesson
              </Action>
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
                <textarea name="note" maxLength={500} required />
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
  const { s, post, open } = useDesk();
  const [id, set] = useState<number | null>(null);
  const [query, search] = useState("");
  const [adding, show] = useState(false);
  const [leave, setLeave] = useState({ from: "", to: "" });
  const filtered = s.instructors.filter((r: Row) =>
    [r.name, r.start, r.end]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const selected = find(s.instructors, id ?? 0) ?? s.instructors[0];
  const upcoming: Row[] = s.lessons
    .filter(
      (l: Row) =>
        l.instructorId === selected?.id &&
        l.status === "scheduled" &&
        l.date + l.time >= s.today + s.now,
    )
    .sort(sortLessons);
  const blocked = upcoming.filter(
    (l) => l.date >= leave.from && l.date <= leave.to,
  );
  const list = useRef<HTMLDivElement>(null);
  const name = useRef<HTMLHeadingElement>(null);
  function inspect(key: number) {
    set(key);
    setLeave({ from: "", to: "" });
    requestAnimationFrame(() => name.current?.focus());
  }
  return (
    <div className="planner pl-staff" data-detail={id !== null}>
      <div className="pl-list" ref={list}>
        <div className="pl-bar">
          <h3>Roster · {s.instructors.length}</h3>
          <Action click={() => show(true)}>
            <Plus size={16} />
            Add instructor
          </Action>
        </div>
        <label className="pl-search">
          <Search size={16} />
          <input
            type="search"
            aria-label="Search instructors"
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder="Search by name or shift"
          />
        </label>
        {filtered.length === 0 && (
          <Empty>
            {query
              ? "No matches. Try a different name."
              : "Add an instructor to schedule lessons."}
          </Empty>
        )}
        {filtered.map((r: Row) => (
          <button
            className="pl-profile"
            type="button"
            aria-pressed={r.id === selected?.id}
            key={r.id}
            onClick={() => inspect(r.id)}
          >
            <span>
              <strong>{r.name}</strong>
              <small>
                {onLeave(s, r.id, s.today)
                  ? "On leave today"
                  : r.start + "–" + r.end}
              </small>
            </span>
            <span>{rupee(r.rate)}/h</span>
            <ChevronRight size={16} />
          </button>
        ))}
      </div>
      {selected && (
        <section className="pl-person" key={selected.id}>
          <button
            className="pl-back"
            type="button"
            onClick={() => {
              set(null);
              requestAnimationFrame(() =>
                list.current
                  ?.querySelector<HTMLButtonElement>("[aria-pressed=true]")
                  ?.focus(),
              );
            }}
          >
            <ArrowLeft size={16} />
            Roster
          </button>
          <h2 ref={name} tabIndex={-1}>
            {selected.name}
          </h2>
          <small>
            {upcoming.length} upcoming · {selected.start}–{selected.end} IST
          </small>
          {upcoming.length > 0 && (
            <LinkRow
              onClick={() => open("lesson", upcoming[0].id)}
              sub={
                day(upcoming[0].date) +
                " · " +
                upcoming[0].time +
                " · " +
                find(s.vehicles, upcoming[0].vehicleId)?.name
              }
            >
              Next lesson · {find(s.learners, upcoming[0].learnerId)?.name}
            </LinkRow>
          )}
          <h3>Shift & hourly rate</h3>
          <form
            onSubmit={(e) => {
              const d = dataOf(e);
              void post(
                "instructors/" + selected.id,
                { ...d, rate: +d.rate },
                "Shift saved",
              );
            }}
          >
            <ShiftFields instructor={selected} />
            <Action>Save shift</Action>
          </form>
          <h3>Leave</h3>
          {s.leave
            .filter((x: Row) => x.instructorId === selected.id)
            .map((x: Row) => (
              <p key={x.id}>
                {day(x.from)} – {day(x.to)} · {x.reason}
              </p>
            ))}
          <form
            onSubmit={async (e) => {
              const form = e.currentTarget;
              const d = dataOf(e);
              if (
                await post(
                  "leave",
                  { ...d, instructorId: selected.id },
                  "Leave recorded",
                )
              ) {
                form.reset();
                setLeave({ from: "", to: "" });
              }
            }}
          >
            <div className="op-pair">
              {(["from", "to"] as const).map((k) => (
                <label key={k}>
                  {words(k)}
                  <input
                    type="date"
                    name={k}
                    value={leave[k]}
                    onChange={(e) =>
                      setLeave({ ...leave, [k]: e.target.value })
                    }
                    min={k === "to" && leave.from ? leave.from : s.today}
                    required
                  />
                </label>
              ))}
            </div>
            {blocked.length > 0 && (
              <div>
                <Warning>Move these lessons before recording leave.</Warning>
                {blocked.map((l) => (
                  <LessonRow key={l.id} l={l} />
                ))}
              </div>
            )}
            <label>
              Reason
              <input name="reason" required maxLength={500} />
            </label>
            <Action primary={false} disabled={!!blocked.length}>
              Record leave
            </Action>
          </form>
        </section>
      )}
      {adding && (
        <Sheet
          title="Add instructor"
          sub="Teaching team"
          onDismiss={() => show(false)}
        >
          <form
            onSubmit={async (e) => {
              const d = dataOf(e);
              const result = await post(
                "instructors",
                { ...d, woman: !!d.woman, rate: +d.rate },
                "Instructor added",
              );
              if (result?.id) {
                show(false);
                search("");
                inspect(result.id);
              }
            }}
          >
            <label>
              Full name
              <input name="name" required minLength={2} maxLength={80} />
            </label>
            <ShiftFields />
            <label>
              <input type="checkbox" name="woman" />
              Woman instructor
            </label>
            <Action>Add instructor</Action>
          </form>
        </Sheet>
      )}
    </div>
  );
}
function ShiftFields({ instructor }: { instructor?: Row }) {
  return (
    <>
      <div className="op-pair">
        {["start", "end"].map((k) => (
          <label key={k}>
            Shift {k}
            <input
              type="time"
              name={k}
              min="06:00"
              max="20:00"
              step={900}
              defaultValue={
                instructor?.[k] ?? (k === "start" ? "06:00" : "13:00")
              }
              required
            />
          </label>
        ))}
      </div>
      <label>
        Rate per hour (₹)
        <input
          type="number"
          name="rate"
          defaultValue={instructor?.rate ?? 200}
          required
          min="0"
          max="100000"
          step=".01"
        />
      </label>
    </>
  );
}
