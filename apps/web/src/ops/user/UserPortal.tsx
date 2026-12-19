import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BookOpen,
  CalendarPlus,
  Car,
  Check,
  ChevronRight,
  FileText,
  IdCard,
  MapPin,
  Moon,
  Navigation,
  Sun,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import {
  Action,
  Empty,
  api,
  dataOf,
  day,
  find,
  plus,
  rupee,
  useDesk,
  words,
  type Row,
} from "../elements";
import { Money } from "../Money";
import { Quiz } from "../People";
import { LiveRouteMap } from "../LiveRouteMap";
import { CourseRoad } from "./CourseRoad";
import "./journey.css";

const mins = (time: string) => +time.slice(0, 2) * 60 + +time.slice(3, 5);
const end = (lesson: Row) => {
  const total = mins(lesson.time) + lesson.minutes;
  return [Math.floor(total / 60), total % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
};
const when = (lesson: Row) => lesson.date + lesson.time;
const statusOf = (lesson: Row) =>
  lesson.status === "late" ? "Late cancellation" : words(lesson.status);
const place = (lesson: Row, learner: Row) =>
  lesson.kind === "test"
    ? "FirstGear Academy → Pune RTO"
    : lesson.pickup
      ? `Pick-up · ${learner.address || "Confirm address with school"}`
      : "Meet at FirstGear Academy";
const docs = ["ID", "Photo", "Address", "Signature"];
const missed = (l: Row) => ["cancelled", "late", "absent"].includes(l.status);
const documentCount = (s: Row) =>
  docs.filter((kind) => s.documents.some((d: Row) => d.kind === kind)).length;
const courseLessons = (lessons: Row[]) =>
  lessons.filter((l) => l.kind === "course" && l.status !== "cancelled");

function Book({ date }: { date?: string }) {
  const { me, s, open } = useDesk();
  return me.role === "learner" ? (
    <Action
      click={() =>
        open("book", undefined, {
          date: date && date > s.today ? date : s.today,
        })
      }
    >
      <CalendarPlus size={17} /> Book a ride
    </Action>
  ) : null;
}

function LessonTicket({ lesson, learner }: { lesson?: Row; learner: Row }) {
  const { me, s, go, open } = useDesk();
  const [map, setMap] = useState(false);
  const own = me.role === "learner";
  const today = lesson?.date === s.today;
  const tracking = useQuery({
    queryKey: ["learner-instructor-location", lesson?.id],
    queryFn: () =>
      api(
        "learner/instructor-location?lessonId=" +
          encodeURIComponent(lesson!.id),
      ),
    enabled: map && today,
    refetchInterval: map && today ? 15000 : false,
    retry: false,
  });
  if (!lesson)
    return (
      <section className="journey-ticket">
        <div className="j-main">
          <span className="j-brow">Next lesson</span>
          <h2>No upcoming lessons</h2>
          <p>
            {own
              ? "Choose a day to see available times."
              : "The next confirmed time will appear here."}
          </p>
        </div>
        <div className="j-actions">
          <Book />
          <button className="j-link" onClick={() => go("schedule")}>
            Lesson history <ArrowRight size={16} />
          </button>
        </div>
      </section>
    );
  const instructor =
    find(s.instructors, lesson.instructorId)?.name || "Check with school";
  const vehicle = find(s.vehicles, lesson.vehicleId);
  const current = today && lesson.time <= s.now;
  const live = tracking.data?.live;
  const coords: [number, number] | null =
    typeof live?.lat === "number" && typeof live?.lng === "number"
      ? [live.lat, live.lng]
      : null;
  const meeting = place(lesson, learner);
  return (
    <section className="journey-ticket" aria-label="Lesson ticket">
      <div className="j-main">
        <div className="j-between">
          <span className="j-brow">
            {current ? "Current slot" : "Next lesson"} · {words(lesson.kind)}
          </span>
          <span className="j-status">{statusOf(lesson)}</span>
        </div>
        <h2>
          {today
            ? "Today"
            : lesson.date === plus(s.today, 1)
              ? "Tomorrow"
              : day(lesson.date)}
          {(today || lesson.date === plus(s.today, 1)) && (
            <span> · {day(lesson.date)}</span>
          )}
        </h2>
        <div className="j-hours">
          {lesson.time} – {end(lesson)} <small>{lesson.minutes} min</small>
        </div>
        <div className="j-info">
          <span>
            <UserRound size={16} aria-hidden /> {instructor}
          </span>
          <span>
            <Car size={16} aria-hidden />{" "}
            {[vehicle?.name || "Training vehicle", vehicle?.plate]
              .filter(Boolean)
              .join(" · ")}
          </span>
          <span>
            <MapPin size={16} aria-hidden /> {meeting}
          </span>
        </div>
      </div>
      <div className="j-actions">
        <button className="op-hot" onClick={() => open("lesson", lesson.id)}>
          {own && lesson.kind !== "test" && !current
            ? "Manage lesson"
            : "Lesson details"}{" "}
          <ArrowRight size={16} />
        </button>
        <button
          className="j-link"
          aria-expanded={map}
          onClick={() => setMap(!map)}
        >
          <Navigation size={15} />
          {map ? "Hide map" : "View map"}
        </button>
      </div>
      {map && (
        <div className="j-map">
          <LiveRouteMap
            kicker={coords ? "Instructor location" : "Area preview"}
            title={instructor}
            subtitle={meeting}
            destinationAddress={
              lesson.kind === "test"
                ? "RTO Pune"
                : lesson.pickup
                  ? learner.address
                  : "Kothrud, Pune"
            }
            destinationLabel={
              lesson.kind === "test"
                ? "Pune RTO"
                : lesson.pickup
                  ? "Pick-up area"
                  : "FirstGear Academy"
            }
            instructorMode={!!coords}
            instructorLive={!!coords}
            instructorCoords={coords}
            instructorLabel={instructor}
            instructorUpdatedAt={live?.updatedAt ?? null}
            metaText={lesson.time + " · " + lesson.minutes + " min"}
            ariaLabel="Lesson area map"
          />
          <small>
            {coords
              ? "Instructor location shared for today’s lesson."
              : tracking.isFetching
                ? "Checking for location updates…"
                : "Instructor location unavailable. The map shows approximate areas."}{" "}
            The line is illustrative.
          </small>
        </div>
      )}
    </section>
  );
}

function JourneyRoad({
  learner: p,
  lessons,
  course,
  next,
}: {
  learner: Row;
  lessons: Row[];
  course?: Row;
  next?: Row;
}) {
  const { s, me, go, open } = useDesk();
  const [step, choose] = useState("Lessons");
  const counted = courseLessons(lessons);
  const total = course?.count ?? 0;
  const attended = (
    total ? counted : lessons.filter((l) => l.kind === "refresher")
  ).filter((l) => l.status === "completed").length;
  const reserved = counted.filter(
    (l) => l.status === "scheduled" && l.date + end(l) > s.today + s.now,
  ).length;
  const pending = counted.filter(
    (l) => l.status === "scheduled" && l.date + end(l) <= s.today + s.now,
  ).length;
  const deducted = counted.filter(missed).length;
  const isLearner = me.role === "learner";
  const documents = documentCount(s);
  const steps = [
    {
      label: "Enrolment",
      title: p.enrolled ? "Enrolled" : "Trial stage",
      body: isLearner
        ? `${documents} of 4 records on file · ${p.signature ? "Signed" : "Signature missing"}`
        : "Course · " + (course?.name ?? "Ask the school"),
      link: isLearner ? "Documents" : "Profile",
      act: () =>
        isLearner ? open("person", p.id, { tab: "documents" }) : go("profile"),
    },
    {
      label: "Lessons",
      title: total
        ? `${attended} of ${total} attended`
        : `${attended} refresher ${attended === 1 ? "lesson" : "lessons"} attended`,
      body: total
        ? [
            reserved + " scheduled",
            pending > 0 && pending + " awaiting attendance",
            deducted > 0 && deducted + " missed but counted",
            p.remaining + " left to book",
          ]
            .filter(Boolean)
            .join(" · ")
        : "Individual bookings, no fixed course length.",
      link: "All lessons",
      act: () => go("schedule"),
    },
    {
      label: "Practice",
      title: p.ready ? "Practice target met" : "Road signs & rules",
      body: s.attempts.length
        ? `${s.attempts.length} ${s.attempts.length === 1 ? "attempt" : "attempts"} · Best ${Math.max(...s.attempts.map((a: Row) => a.score))}/15`
        : "No practice tests recorded yet.",
      link: isLearner ? "Practise" : "View notes",
      act: () =>
        isLearner ? go("practice") : open("person", p.id, { tab: "progress" }),
    },
    {
      label: "Licence",
      title: p.fullLicence ? "Licence held" : p.stage,
      body:
        p.stage === "Passed"
          ? "Driving test passed."
          : p.expires
            ? `Learner’s licence ${p.expires <= s.today ? "expired" : "expires"} ${day(p.expires, true)}`
            : p.llTest
              ? "Test · " + day(p.llTest, true)
              : "School licence record",
      link: "View dates",
      act: () => open("person", p.id, { tab: "licence" }),
    },
  ];
  const active = steps.find((x) => x.label === step)!;
  return (
    <section className="journey-road" aria-label="Learning road">
      <CourseRoad
        hour={parseInt(next?.time || s.now, 10)}
        scooter={course?.type === "scooter"}
        fraction={total ? attended / total : 0.5}
      />
      <div
        className="j-stops"
        role="group"
        aria-label="Explore course milestones"
      >
        {steps.map((item, i) => (
          <button
            key={item.label}
            aria-pressed={step === item.label}
            onClick={() => choose(item.label)}
          >
            <span aria-hidden>0{i + 1}</span>
            {item.label}
          </button>
        ))}
      </div>
      <div className="j-stage" aria-live="polite">
        <div key={active.label}>
          <h3>{active.title}</h3>
          <small>{active.body}</small>
        </div>
        <button className="j-link" onClick={active.act}>
          {active.link} <ChevronRight size={16} />
        </button>
      </div>
    </section>
  );
}

function Skills({ lessons, learner: p }: { lessons: Row[]; learner: Row }) {
  const { s, open } = useDesk();
  const feedback = lessons.filter((l) => l.status === "completed").reverse();
  const note = feedback.find((l) => l.note);
  const skills = (s.skills as string[])
    .map((skill) => ({
      skill,
      rated: feedback.filter((l) => typeof l.scores?.[skill] === "number"),
    }))
    .filter((x) => x.rated.length)
    .sort((a, b) => a.rated[0].scores[a.skill] - b.rated[0].scores[b.skill]);
  return (
    <section className="j-skills">
      <div className="j-between">
        <h2>Instructor feedback</h2>
        <button
          className="j-link"
          aria-label="Progress"
          onClick={() => open("person", p.id, { tab: "progress" })}
        >
          Progress <ArrowRight size={16} />
        </button>
      </div>
      {note && (
        <blockquote>
          <p>{note.note}</p>
          <cite>
            {find(s.instructors, note.instructorId)?.name ?? "Instructor"} ·{" "}
            {day(note.date, true)}
          </cite>
        </blockquote>
      )}
      {skills.length ? (
        <>
          <p className="j-hint">Latest ratings · 1 needs help, 5 independent</p>
          {skills.map(({ skill, rated }) => (
            <details key={skill}>
              <summary>
                <span>{skill}</span>
                <b>
                  {rated[0].scores[skill] <= 2 && <em>Practise</em>}{" "}
                  {rated[0].scores[skill]}/5
                </b>
                <ChevronRight size={16} />
              </summary>
              {rated.map((lesson) => (
                <button
                  className="j-history"
                  key={lesson.id}
                  onClick={() => open("lesson", lesson.id)}
                >
                  <strong>{lesson.scores[skill]}/5</strong>
                  <span>
                    {day(lesson.date, true)} ·{" "}
                    {find(s.instructors, lesson.instructorId)?.name ||
                      "Instructor"}
                    <small>{lesson.note}</small>
                  </span>
                </button>
              ))}
            </details>
          ))}
        </>
      ) : (
        <p>Skills appear after the instructor records a rating.</p>
      )}
    </section>
  );
}

function WalletLinks({ learner: p }: { learner: Row }) {
  const { s, me, go, open } = useDesk();
  const own = me.role === "learner";
  const licence = p.fullLicence
    ? "Licence held"
    : p.stage === "Passed"
      ? "Test passed"
      : p.expires
        ? `Learner’s licence ${p.expires <= s.today ? "expired" : "expires"} ${day(p.expires, true)}`
        : p.stage;
  const items = [
    {
      Icon: IdCard,
      title: "Licence",
      summary: licence,
      action: () => open("person", p.id, { tab: "licence" }),
    },
    ...(own
      ? [
          {
            Icon: FileText,
            title: "School documents",
            summary: documentCount(s) + " of 4 records on file",
            action: () => open("person", p.id, { tab: "documents" }),
          },
        ]
      : []),
    {
      Icon: Wallet,
      title: "Invoices",
      summary: p.owed
        ? rupee(p.owed) + " due"
        : s.invoices.length
          ? "All paid"
          : "No invoices yet",
      action: () => go("billing"),
    },
    {
      Icon: BookOpen,
      title: "Practice tests",
      summary: p.ready
        ? "Practice target met"
        : s.attempts.length
          ? `Latest score · ${s.attempts.at(-1).score}/15`
          : "No attempts yet",
      action: () =>
        own ? go("practice") : open("person", p.id, { tab: "progress" }),
    },
  ];
  return (
    <section className="j-wallet">
      <h2>School wallet</h2>
      {items.map(({ Icon, title, summary, action }) => (
        <button className="j-record" key={title} onClick={action}>
          <Icon size={21} strokeWidth={1.7} />
          <span>
            {title}
            <small>{summary}</small>
          </span>
          <ChevronRight size={17} />
        </button>
      ))}
    </section>
  );
}
function LessonList({ lessons, learner }: { lessons: Row[]; learner: Row }) {
  const { s, open } = useDesk();
  const [filter, setFilter] = useState("All");
  const [date, selectDate] = useState("");
  const focused = date || s.today;
  const future = (lesson: Row) =>
    lesson.status === "scheduled" &&
    lesson.date + end(lesson) > s.today + s.now;
  const filtered = lessons.filter(
    (l) =>
      (!date || l.date === date) &&
      (filter === "All" ||
        (filter === "Upcoming" && future(l)) ||
        (filter === "This month" &&
          l.date.slice(0, 7) === s.today.slice(0, 7)) ||
        (filter === "Completed" && l.status === "completed") ||
        (filter === "Missed" && missed(l))),
  );
  const groups = [
    { title: "Upcoming", rows: filtered.filter(future) },
    { title: "History", rows: filtered.filter((l) => !future(l)).reverse() },
  ];
  const counted = courseLessons(lessons);
  const pick = (d: string) => {
    selectDate(d);
    setFilter("All");
  };
  return (
    <>
      <div className="j-between">
        <div className="j-date">
          <label>
            Filter by date{" "}
            <input
              type="date"
              value={date}
              onChange={(e) => pick(e.target.value)}
            />
          </label>
          <button onClick={() => pick(s.today)}>Today</button>
          {date && (
            <button className="j-link" onClick={() => pick("")}>
              All dates <X size={15} />
            </button>
          )}
        </div>
        <Book date={date} />
      </div>
      <div className="j-week" role="group" aria-label="Lesson calendar">
        <button
          aria-label="Previous week"
          onClick={() => pick(plus(focused, -7))}
        >
          <ChevronRight size={18} style={{ transform: "rotate(180deg)" }} />
        </button>
        {Array.from({ length: 7 }, (_, i) => {
          const d = plus(focused, i - 2);
          const count = lessons.filter((l) => l.date === d).length;
          return (
            <button
              key={d}
              aria-pressed={date === d}
              aria-label={day(d, true) + " · " + count + " lessons"}
              data-occupied={!!count}
              onClick={() => pick(d)}
            >
              {day(d).slice(0, 3)}
              <b>{+d.slice(-2)}</b>
            </button>
          );
        })}
        <button aria-label="Next week" onClick={() => pick(plus(focused, 7))}>
          <ChevronRight size={18} />
        </button>
      </div>
      <div className="op-tabs">
        {["All", "Upcoming", "Completed", "Missed", "This month"].map(
          (label) => (
            <button
              key={label}
              aria-pressed={label === filter}
              onClick={() => {
                setFilter(label);
                if (label === "This month") selectDate("");
              }}
            >
              {label}
            </button>
          ),
        )}
      </div>
      {!filtered.length ? (
        <div>
          <Empty>
            {date
              ? "No matching lessons on " + day(date, true) + "."
              : "No matching lessons."}
          </Empty>
          {!!lessons.length && (
            <button className="j-link" onClick={() => pick("")}>
              Show all lessons
            </button>
          )}
        </div>
      ) : (
        groups.map(
          ({ title, rows }) =>
            rows.length > 0 && (
              <section className="j-lesson-list" key={title}>
                <h2>
                  {title} <small>{rows.length}</small>
                </h2>
                {rows.map((l) => {
                  const n = counted.indexOf(l);
                  return (
                    <button
                      key={l.id}
                      className="j-lesson"
                      onClick={() => open("lesson", l.id)}
                    >
                      <span>
                        {day(l.date, true)}
                        <small>
                          {l.time} – {end(l)} · {l.minutes} min
                        </small>
                      </span>
                      <span>
                        {[
                          find(s.instructors, l.instructorId)?.name,
                          find(s.vehicles, l.vehicleId)?.name,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                        <small>
                          {place(l, learner)}
                          {l.pickup && " · " + s.config.buffer + " min buffer"}
                          {l.woman &&
                            l.woman !== "any" &&
                            " · Woman instructor " + l.woman}
                        </small>
                      </span>
                      <span>
                        {words(l.kind)}
                        {n >= 0 && " " + (n + 1)}
                        <small>
                          {l.status === "scheduled" &&
                          l.date + end(l) <= s.today + s.now
                            ? "Awaiting attendance"
                            : statusOf(l)}
                        </small>
                      </span>
                      <ChevronRight size={16} />
                      {l.note && <span className="j-note">{l.note}</span>}
                    </button>
                  );
                })}
              </section>
            ),
        )
      )}
    </>
  );
}

function Profile({
  learner: p,
  lessons,
  course,
}: {
  learner: Row;
  lessons: Row[];
  course?: Row;
}) {
  const { s, me, go, open, theme, setTheme } = useDesk();
  const own = me.role === "learner";
  const done = lessons.filter((l) => l.status === "completed").length;
  const quizPoints = s.attempts.reduce(
    (n: number, a: Row) => n + a.score * 10,
    0,
  );
  return (
    <div className="j-split">
      <div className="j-column">
        <section className="j-paper">
          <span className="j-brow">
            {own ? "Learner" : "Linked learner"} · {course?.name}
          </span>
          <h2>{p.name}</h2>
          <p>
            {[own && p.phone && "•••• " + String(p.phone).slice(-4), me.email]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <div className="j-between">
            <button className="j-link" onClick={() => go("schedule")}>
              {done} lessons attended <ChevronRight size={15} />
            </button>
            <Book />
          </div>
          <details>
            <summary>
              {(done * 100 + quizPoints).toLocaleString("en-IN")} activity
              points
            </summary>
            <p>
              {done * 100} from completed lessons and {quizPoints} from practice
              tests. Points track activity only.
            </p>
          </details>
        </section>
        {own && (
          <section className="j-docs">
            <div className="j-between">
              <h2>Enrolment records</h2>
              <button
                className="j-link"
                onClick={() => open("person", p.id, { tab: "documents" })}
              >
                Manage files <ArrowRight size={16} />
              </button>
            </div>
            {docs.map((kind) => {
              const entry = s.documents.find((d: Row) => d.kind === kind);
              return (
                <div key={kind} className="j-between">
                  <span>
                    {
                      {
                        ID: "Identity proof",
                        Photo: "Photograph",
                        Address: "Address proof",
                        Signature: "Signature",
                      }[kind]
                    }
                  </span>
                  {entry ? (
                    <b>
                      <Check size={15} /> On file
                    </b>
                  ) : (
                    <span>Missing</span>
                  )}
                </div>
              );
            })}
          </section>
        )}
        <div className="j-between">
          <h2>Appearance</h2>
          <div role="group" aria-label="Theme mode" className="j-date">
            <button
              aria-pressed={theme === "light"}
              onClick={() => setTheme("light")}
            >
              <Sun size={15} />
              Light
            </button>
            <button
              aria-pressed={theme === "dark"}
              onClick={() => setTheme("dark")}
            >
              <Moon size={15} />
              Dark
            </button>
          </div>
        </div>
        <button className="j-link" onClick={() => open("account")}>
          Account & sign out <ArrowRight size={15} />
        </button>
      </div>
      <div className="j-column">
        <WalletLinks learner={p} />
        <Skills learner={p} lessons={lessons} />
      </div>
    </div>
  );
}

export function UserPortal({ view }: { view: string }) {
  const { s, me, open, go, post } = useDesk();
  const p = find(s.learners, me.learnerId);
  const course = find(s.courses, p?.courseId);
  const own = me.role === "learner";
  const lessons = useMemo(
    () =>
      (s.lessons as Row[])
        .slice()
        .sort((a, b) => when(a).localeCompare(when(b))),
    [s.lessons],
  );
  if (!p)
    return <Empty>Ask the school to link a learner to this account.</Empty>;
  const next = lessons.find(
    (l) => l.status === "scheduled" && l.date + end(l) > s.today + s.now,
  );
  const attempts = (s.attempts as Row[])
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  const pending = lessons.filter(
    (l) => l.status === "scheduled" && l.date + end(l) <= s.today + s.now,
  );
  return (
    <div className="journey">
      {view === "home" && (
        <>
          <div className="j-between j-lead">
            <button className="j-link j-identity" onClick={() => go("profile")}>
              {p.name}
              <span>{course?.name}</span>
              <ChevronRight size={16} />
            </button>
            {own ? (
              next && <Book />
            ) : (
              <button className="j-link" onClick={() => go("schedule")}>
                View rides <ArrowRight size={16} />
              </button>
            )}
          </div>
          <div className="j-overview">
            <LessonTicket key={next?.id} learner={p} lesson={next} />
            <JourneyRoad
              learner={p}
              course={course}
              lessons={lessons}
              next={next}
            />
          </div>
          <div className="j-split">
            <Skills learner={p} lessons={lessons} />
            <div className="j-column">
              <WalletLinks learner={p} />
              {!!pending.length && (
                <button
                  className="j-record"
                  onClick={() => open("lesson", pending.at(-1)!.id)}
                >
                  <CalendarPlus size={19} />
                  <span>
                    Awaiting attendance
                    <small>
                      {day(pending.at(-1)!.date)} · Instructor update pending
                    </small>
                  </span>
                  <ChevronRight size={16} />
                </button>
              )}
            </div>
          </div>
          {p.stage === "Passed" && own && (
            <form
              className="j-paper"
              onSubmit={async (e) => {
                const el = e.currentTarget;
                if (await post("reviews", dataOf(e), "Review saved"))
                  el.reset();
              }}
            >
              <label>
                How did the lessons go?
                <textarea
                  name="note"
                  required
                  placeholder="Share your experience with the school"
                />
              </label>
              <Action>Send review</Action>
            </form>
          )}
        </>
      )}
      {view === "schedule" && <LessonList learner={p} lessons={lessons} />}
      {view === "profile" && (
        <Profile learner={p} course={course} lessons={lessons} />
      )}
      {view === "practice" && own && (
        <div className="j-split">
          <div className="j-column">
            <Quiz />
            {attempts.length > 0 && (
              <section className="j-docs">
                <div className="j-between">
                  <h2>Test history</h2>
                  <b>Best · {Math.max(...attempts.map((a) => a.score))}/15</b>
                </div>
                <p>
                  {p.ready
                    ? "Practice target met"
                    : "Practice target · " +
                      s.config.ready +
                      "% across the last three attempts"}
                </p>
                {attempts.map((a, i) => (
                  <div className="j-between" key={a.id}>
                    <span>
                      {i === 0 && "Latest · "}
                      {day(a.date, true)}
                    </span>
                    <span>
                      {a.passed ? "Passed" : "Keep practising"} · {a.score}/15
                    </span>
                  </div>
                ))}
              </section>
            )}
          </div>
          <Skills learner={p} lessons={lessons} />
        </div>
      )}
      {view === "billing" && (
        <>
          <div className="j-between j-charges">
            <span>
              {p.name} · {course?.name}
            </span>
            <strong>
              {p.owed
                ? rupee(p.owed) + " due"
                : s.invoices.length
                  ? "All paid"
                  : "No balance due"}
            </strong>
          </div>
          <div>
            <Money />
          </div>
        </>
      )}
    </div>
  );
}
