import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  CalendarPlus,
  Car,
  ChevronLeft,
  ChevronRight,
  Clock3,
  FileText,
  Home,
  IdCard,
  LogOut,
  MapPin,
  Moon,
  Navigation,
  Plus,
  Route,
  Sparkles,
  Star,
  Sun,
  User,
  UserCheck,
  Wallet,
} from "lucide-react";
import {
  Action,
  Empty,
  LinkRow,
  Tabs,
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

const clockStr = (n: number) =>
  [Math.floor(n / 60), n % 60]
    .map((p) => String(p).padStart(2, "0"))
    .join(":");
const mins = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);

const CORE_SKILLS = [
  "Steering",
  "Clutch control",
  "Braking",
  "Gear changes",
  "Reverse parking",
  "Hill start",
];

function initialsOf(name: string) {
  const parts = String(name || "FG")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? parts[0]?.[1] ?? ""))
    .toUpperCase()
    .slice(0, 2);
}

function greetingOf(nowHHMM: string) {
  const h = Number(String(nowHHMM || "09:00").slice(0, 2));
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function routeLabelOf(l: Row, learner: Row) {
  if (l.kind === "test") return "Academy → Pune RTO";
  if (l.pickup) {
    const area = String(learner.address || "Home").split(",")[0].trim();
    return `${area || "Home"} → Academy`;
  }
  return "FirstGear Academy · Training";
}

function DateStrip({
  date,
  set,
}: {
  date: string;
  set: (v: string) => void;
}) {
  return (
    <div className="op-strip">
      <button
        type="button"
        aria-label="Previous week"
        onClick={() => set(plus(date, -7))}
      >
        <ChevronLeft size={16} />
      </button>
      {Array.from({ length: 7 }, (_, i) => {
        const d = plus(date, i - 2);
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

function RideBentoCard({
  lesson,
  learner,
  lessonIndex,
  courseTotal,
  onOpenLesson,
  onOpenProgress,
}: {
  lesson: Row;
  learner: Row;
  lessonIndex?: number;
  courseTotal: number;
  onOpenLesson: () => void;
  onOpenProgress: () => void;
}) {
  const { s } = useDesk();
  const vehicle = find(s.vehicles, lesson.vehicleId);
  const instructor = find(s.instructors, lesson.instructorId);
  const isScheduled = lesson.status === "scheduled";
  const isDone = lesson.status === "completed";
  const isCancelled = ["cancelled", "late", "absent"].includes(lesson.status);
  const isTodayUpcoming = isScheduled && lesson.date === s.today;

  return (
    <article
      className="fg-bento-card"
      data-status={lesson.status}
      data-urgent={isTodayUpcoming}
    >
      <div className="fg-bento-card-top">
        <span
          className="fg-t-card-eyebrow"
          data-tone={isDone ? "green" : isCancelled ? "ember" : undefined}
        >
          {words(lesson.kind)} · {vehicle?.name ?? "Vehicle"}
        </span>
        <span
          className="fg-bento-pill"
          data-tone={
            isTodayUpcoming
              ? "amber"
              : isDone
                ? "green"
                : isCancelled
                  ? "ember"
                  : undefined
          }
        >
          {words(lesson.status)}
        </span>
      </div>

      <LinkRow
        onClick={onOpenLesson}
        sub={
          <>
            {day(lesson.date)} · {lesson.time} –{" "}
            {clockStr(mins(lesson.time) + lesson.minutes)} ({lesson.minutes}m)
            {instructor && <> · {instructor.name}</>}
            {lesson.pickup && learner.address && <> · {learner.address}</>}
          </>
        }
      >
        {routeLabelOf(lesson, learner)}
      </LinkRow>

      <div className="fg-bento-badges">
        {courseTotal > 0 && lessonIndex !== undefined && (
          <span className="fg-bento-pill" data-tone="amber">
            Lesson {lessonIndex} / {courseTotal}
          </span>
        )}
        {lesson.pickup && (
          <span className="fg-bento-pill">Pick-up +{s.config.buffer}m</span>
        )}
        {lesson.woman && lesson.woman !== "any" && (
          <span className="fg-bento-pill" data-tone="green">
            <UserCheck size={12} /> Woman {lesson.woman}
          </span>
        )}
        {lesson.kind === "test" && (
          <span className="fg-bento-pill" data-tone="amber">
            <IdCard size={12} /> RTO test
          </span>
        )}
      </div>

      {lesson.note && (
        <div className="fg-bento-handover">
          <strong>
            Note ({instructor?.name ?? "Instructor"} · {day(lesson.date)}):
          </strong>
          <span>{lesson.note}</span>
          {lesson.scores && (
            <span>
              {Object.entries(lesson.scores)
                .map(([k, v]) => `${k} ${v}/5`)
                .join(" · ")}
            </span>
          )}
        </div>
      )}

      <div className="fg-bento-actions">
        <button
          type="button"
          className={isTodayUpcoming ? "op-hot" : ""}
          onClick={onOpenLesson}
        >
          {isScheduled ? "View / manage" : "View summary"}
        </button>
        <button type="button" onClick={onOpenProgress}>
          Progress notes
        </button>
      </div>
    </article>
  );
}

function SessionHeroCard({
  kicker,
  title,
  subtitle,
  meta,
  ctaLabel,
  onCta,
}: {
  kicker: string;
  title: string;
  subtitle: string;
  meta: string;
  ctaLabel?: string;
  onCta?: () => void;
}) {
  return (
    <section className="fg-l-session-card" aria-label="Current session">
      <div className="fg-l-session-top">
        <div className="fg-l-session-copy">
          <span className="fg-l-session-kicker">{kicker}</span>
          <h2 className="fg-l-session-title">{title}</h2>
          <span className="fg-l-session-sub">{subtitle}</span>
        </div>
        <span className="fg-l-session-pin" aria-hidden="true">
          <MapPin size={20} />
        </span>
      </div>

      <div className="fg-l-session-route-wrap" aria-hidden="true">
        <svg
          className="fg-l-session-route"
          viewBox="0 0 320 36"
          preserveAspectRatio="none"
        >
          <path
            d="M 0 22 C 106 22, 165 26, 215 16 C 252 9, 286 12, 320 12"
            fill="none"
            stroke="var(--t-accent)"
            strokeWidth="2.8"
            vectorEffect="non-scaling-stroke"
            strokeLinecap="round"
            strokeDasharray="6 7"
          />
        </svg>
        <span className="fg-l-route-dot fg-l-route-dot-start" />
        <span className="fg-l-route-dot fg-l-route-dot-end" />
      </div>

      <div className="fg-l-session-foot">
        <span className="fg-l-session-meta">{meta}</span>
        {ctaLabel && onCta && (
          <button type="button" className="fg-t-map-cta" onClick={onCta}>
            {ctaLabel}
          </button>
        )}
      </div>
    </section>
  );
}

export function UserPortal({ view }: { view: string }) {
  const { s, me, open, go, post, theme, setTheme } = useDesk();
  const [date, setDate] = useState<string>(s.today);
  const [dayFilter, setDayFilter] = useState("all");
  const [tripFilter, setTripFilter] = useState("all");
  const [quickOpen, setQuickOpen] = useState(false);
  const [heroModeOverride, setHeroModeOverride] = useState<
    "auto" | "card" | "map"
  >("auto");

  const p = find(s.learners, me.learnerId);
  const c = p ? find(s.courses, p.courseId) : undefined;
  const isLearner = me.role === "learner";

  const lessons = useMemo(
    () =>
      (s.lessons as Row[])
        .slice()
        .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)),
    [s.lessons],
  );

  const lessonOrderById = useMemo(() => {
    const map = new Map<number, number>();
    let n = 0;
    for (const l of lessons) {
      if (l.kind !== "test" && l.status !== "cancelled") {
        n += 1;
        map.set(l.id, n);
      }
    }
    return map;
  }, [lessons]);

  const attempts = useMemo(
    () =>
      (s.attempts as Row[])
        .slice()
        .sort((a, b) =>
          (b.date + String(b.id)).localeCompare(a.date + String(a.id)),
        ),
    [s.attempts],
  );

  // Derive skill progress & latest instructor handover strictly from learner's lessons
  const skillSummary = useMemo(() => {
    const latest: Record<string, number> = {};
    let latestHandover: Row | undefined;
    for (const l of lessons) {
      if (l.scores && typeof l.scores === "object") {
        for (const [k, v] of Object.entries(l.scores)) {
          if (typeof v === "number") latest[k] = v;
        }
      }
      if (l.note) latestHandover = l;
    }
    const vals = Object.values(latest);
    const avg = vals.length
      ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10
      : null;
    const weak = Object.entries(latest)
      .filter(([, v]) => v <= 2)
      .map(([k]) => k);
    return { latest, avg, weak, latestHandover };
  }, [lessons]);

  const upcomingForHook = useMemo(
    () =>
      lessons.filter(
        (l) => l.status === "scheduled" && l.date + l.time >= s.today + s.now,
      ),
    [lessons, s.today, s.now],
  );
  const todayScheduledHook = upcomingForHook.find((l) => l.date === s.today);
  const spotlightHook = todayScheduledHook ?? upcomingForHook[0] ?? lessons.at(-1);
  const isLessonDayHook = Boolean(
    spotlightHook &&
      spotlightHook.date === s.today &&
      spotlightHook.status === "scheduled",
  );
  const trackingQuery = useQuery({
    queryKey: ["learner-instructor-location", spotlightHook?.id],
    queryFn: () =>
      api(
        `learner/instructor-location?lessonId=${encodeURIComponent(String(spotlightHook!.id))}`,
      ),
    enabled: Boolean(p && spotlightHook && isLessonDayHook),
    refetchInterval: isLessonDayHook ? 15000 : false,
    retry: false,
  });

  if (!p) {
    return (
      <div className="fg-t-stack">
        <Empty>No learner profile linked to this account yet.</Empty>
      </div>
    );
  }

  const firstName = String(p.name || me.name || "Driver").split(/\s+/)[0];
  const initials = initialsOf(p.name || me.name);

  const dayLessons = lessons.filter((l) => l.date === date);
  const filteredDayLessons = dayLessons.filter((l) => {
    if (dayFilter === "upcoming") return l.status === "scheduled";
    if (dayFilter === "done") return l.status === "completed";
    if (dayFilter === "canceled")
      return ["cancelled", "late", "absent"].includes(l.status);
    return true;
  });

  const upcoming = lessons.filter(
    (l) => l.status === "scheduled" && l.date + l.time >= s.today + s.now,
  );
  const otherUpcoming = upcoming.filter((l) => l.date !== date);

  const todayScheduled = upcoming.find((l) => l.date === s.today);
  const spotlight =
    todayScheduled ?? upcoming[0] ?? dayLessons[0] ?? lessons.at(-1);
  const isLessonDay = Boolean(
    spotlight && spotlight.date === s.today && spotlight.status === "scheduled",
  );
  const showLiveMap =
    Boolean(spotlight) &&
    (heroModeOverride === "map" ||
      (heroModeOverride === "auto" && isLessonDay));
  const trackData = trackingQuery.data;
  const instructorLiveCoords: [number, number] | null =
    trackData?.live &&
    typeof trackData.live.lat === "number" &&
    typeof trackData.live.lng === "number"
      ? [trackData.live.lat, trackData.live.lng]
      : null;

  const spotlightVehicle = spotlight
    ? find(s.vehicles, spotlight.vehicleId)
    : undefined;
  const spotlightInstructor = spotlight
    ? find(s.instructors, spotlight.instructorId)
    : undefined;

  const doneCount = lessons.filter((l) => l.status === "completed").length;
  const courseTotal = Number(c?.count ?? 0);
  const currentLessonNum = courseTotal
    ? Math.min(courseTotal, doneCount + (upcoming.length ? 1 : 0))
    : doneCount;
  const progressPct = courseTotal
    ? Math.min(100, Math.round((doneCount / courseTotal) * 100))
    : doneCount > 0
      ? 100
      : 0;

  const latestAttempt = attempts[0];
  const bestAttempt = attempts.reduce<Row | undefined>(
    (best, row) => (!best || row.score > best.score ? row : best),
    undefined,
  );
  const lessonPoints = doneCount * 100;
  const quizPoints = attempts.reduce(
    (sum, a) => sum + Number(a.score || 0) * 10,
    0,
  );
  const totalPoints = lessonPoints + quizPoints;

  const monthPrefix = String(s.today).slice(0, 7);
  const filteredTrips = [...lessons].reverse().filter((l) => {
    if (tripFilter === "this month") return String(l.date).startsWith(monthPrefix);
    if (tripFilter === "done") return l.status === "completed";
    if (tripFilter === "canceled")
      return ["cancelled", "late", "absent"].includes(l.status);
    return true;
  });

  const visibleSkills = CORE_SKILLS.filter(
    (sk) => p.courseId !== 1 || !/clutch|gear|reverse/i.test(sk),
  );

  const nowPct = Math.max(0, Math.min(100, ((mins(s.now) - 360) / 840) * 100));

  const activeTab = ["schedule", "practice", "billing", "profile"].includes(view)
    ? view
    : "home";

  const mapDestAddress =
    spotlight?.kind === "test"
      ? "RTO Pune"
      : spotlight?.pickup
        ? p.address
        : "Kothrud, Pune";
  const mapDestLabel =
    spotlight?.kind === "test"
      ? "Pune RTO"
      : spotlight?.pickup
        ? String(p.address || "Pick-up").split(",")[0].trim()
        : "FirstGear Academy";

  return (
    <div className="fg-t-stack">
      {/* ===================== HOME (INSTRUCTOR BENTO LAYOUT) ===================== */}
      {activeTab === "home" && (
        <>
          <header className="fg-t-hero">
            <div>
              <h1>
                {greetingOf(s.now)},
                <br />
                {firstName}
              </h1>
              <p className="fg-t-sub">
                {c?.name ?? "Driving course"} · {p.stage}
                {courseTotal > 0 ? ` · ${p.remaining} left` : ""}
              </p>
            </div>
            <button
              type="button"
              className="fg-t-avatar-btn"
              aria-label="Open profile"
              onClick={() => go("profile")}
            >
              <span className="fg-t-avatar">{initials}</span>
            </button>
          </header>

          {/* Primary 2-Column Bento Grid mirroring Instructor Home */}
          <div className="fg-t-home-grid">
            <div style={{ display: "grid", gap: 14 }}>
              <div>
                <div className="fg-t-section-label">
                  <span>
                    {showLiveMap
                      ? "Live instructor"
                      : isLessonDay
                        ? "Today's session"
                        : "Current session"}
                  </span>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    {spotlight && (
                      <button
                        type="button"
                        className="fg-t-mode-pill"
                        aria-pressed={showLiveMap}
                        onClick={() =>
                          setHeroModeOverride(showLiveMap ? "card" : "map")
                        }
                      >
                        <Navigation size={11} />
                        {showLiveMap ? "Session card" : "Live map"}
                      </button>
                    )}
                    <small>
                      {spotlight ? day(spotlight.date) : "Ready to start"}
                    </small>
                  </div>
                </div>

                {showLiveMap && spotlight ? (
                  <LiveRouteMap
                    kicker={
                      instructorLiveCoords
                        ? "Live instructor GPS"
                        : isLessonDay
                          ? "Today's lesson · Live map"
                          : "Route preview · Live on lesson day"
                    }
                    title={
                      spotlightInstructor?.name ?? routeLabelOf(spotlight, p)
                    }
                    subtitle={`${spotlightVehicle?.name ?? "Training vehicle"} · ${routeLabelOf(spotlight, p)}`}
                    destinationAddress={mapDestAddress}
                    destinationLabel={mapDestLabel}
                    originLabel="Your location"
                    instructorMode={true}
                    instructorLive={Boolean(instructorLiveCoords)}
                    instructorCoords={instructorLiveCoords}
                    instructorLabel={`${spotlightInstructor?.name ?? "Instructor"}${spotlightVehicle ? ` · ${spotlightVehicle.name}` : ""}`}
                    instructorUpdatedAt={trackData?.live?.updatedAt ?? null}
                    metaText={`${spotlight.time} · ${spotlight.minutes}m`}
                    ctaLabel={
                      spotlight.status === "scheduled" ? "Confirm" : "Details"
                    }
                    onCta={() => open("lesson", spotlight.id)}
                    ariaLabel="Live instructor location map"
                  />
                ) : (
                  <SessionHeroCard
                    kicker={
                      spotlight
                        ? spotlight.date === s.today
                          ? "Today's next slot"
                          : `Next session · ${day(spotlight.date)}`
                        : "Get started"
                    }
                    title={
                      spotlight
                        ? spotlightInstructor?.name ?? routeLabelOf(spotlight, p)
                        : isLearner
                          ? "Book your first ride"
                          : "No session scheduled"
                    }
                    subtitle={
                      spotlight
                        ? `${routeLabelOf(spotlight, p)} · ${spotlightVehicle?.name ?? "Training vehicle"}`
                        : "Pick a date, time, and dual-control vehicle to begin."
                    }
                    meta={
                      spotlight
                        ? `${day(spotlight.date)} · ${spotlight.time} · ${spotlightVehicle?.name ?? "Vehicle"}`
                        : `${c?.name ?? "Course"} · ${p.remaining} lessons left`
                    }
                    ctaLabel={
                      spotlight
                        ? spotlight.status === "scheduled"
                          ? "Confirm"
                          : "Details"
                        : isLearner
                          ? "Book"
                          : undefined
                    }
                    onCta={
                      spotlight
                        ? () => open("lesson", spotlight.id)
                        : isLearner
                          ? () => open("book")
                          : undefined
                    }
                  />
                )}
              </div>

              {/* Primary CTA Banner ("Book a ride" / "View rides") */}
              <button
                type="button"
                className="fg-t-cta"
                onClick={() => (isLearner ? open("book") : go("schedule"))}
              >
                <span className="fg-t-cta-copy">
                  <strong>{isLearner ? "Book a ride" : "View rides"}</strong>
                  <small>
                    {isLearner
                      ? upcoming.length
                        ? `Next slot: ${day(upcoming[0].date)} · ${upcoming[0].time}`
                        : "Pick your date, time & vehicle"
                      : `${upcoming.length} upcoming lesson(s) scheduled`}
                  </small>
                </span>
                <span className="fg-t-cta-circle">
                  <ArrowRight size={20} />
                </span>
              </button>

              {/* 2-Column Split KPI Cards: Current Lesson & Points */}
              <div className="fg-t-kpis">
                <button
                  type="button"
                  className="fg-t-kpi"
                  onClick={() => go("schedule")}
                >
                  <strong>
                    {courseTotal ? `${currentLessonNum}/${courseTotal}` : doneCount}
                  </strong>
                  <span>{courseTotal ? "Current lesson" : "Rides taken"}</span>
                  <small>
                    {courseTotal
                      ? `${doneCount} done · ${p.remaining} left`
                      : p.owed > 0
                        ? `${rupee(p.owed)} due`
                        : "All clear"}
                  </small>
                </button>

                <button
                  type="button"
                  className="fg-t-kpi"
                  data-dark="true"
                  onClick={() =>
                    isLearner
                      ? go("practice")
                      : open("person", p.id, { tab: "progress" })
                  }
                >
                  <strong>
                    <Star
                      size={19}
                      style={{ color: "var(--t-accent-hi)" }}
                      fill="var(--t-accent-hi)"
                    />
                    {totalPoints.toLocaleString("en-IN")}
                  </strong>
                  <span>Points</span>
                  <small>
                    {bestAttempt
                      ? `${bestAttempt.score}/15 best · ${attempts.length} quiz`
                      : p.ready
                        ? "Ready for LL test"
                        : isLearner
                          ? "Tap to earn quiz points"
                          : `${doneCount} rides completed`}
                  </small>
                </button>
              </div>
            </div>

            {/* Right Bento Column: DateStrip + Day Timeline + Filter + Skill Snapshot */}
            <div style={{ display: "grid", gap: 14 }}>
              <DateStrip date={date} set={setDate} />

              <section className="fg-bento-timeline" aria-label="Day timeline">
                <div className="fg-bento-timeline-head">
                  <span>
                    Lesson day · <strong>06:00 – 20:00</strong>
                  </span>
                  <span>{dayLessons.length} slot(s)</span>
                </div>
                <div className="fg-bento-track">
                  {date === s.today && (
                    <div
                      className="fg-bento-now"
                      style={{ left: `${nowPct}%` }}
                      title={`Current IST time: ${s.now}`}
                    />
                  )}
                  {dayLessons.map((l) => {
                    const left = Math.max(0, ((mins(l.time) - 360) / 840) * 100);
                    const width = Math.max(4, (l.minutes / 840) * 100);
                    return (
                      <button
                        key={l.id}
                        type="button"
                        className="fg-bento-slot"
                        data-status={l.status}
                        style={{ left: `${left}%`, width: `${width}%` }}
                        title={`${l.time} · ${routeLabelOf(l, p)}`}
                        onClick={() => open("lesson", l.id)}
                      >
                        {l.time}
                      </button>
                    );
                  })}
                </div>
                <div className="fg-bento-ticks">
                  {[
                    "06:00",
                    "08:00",
                    "10:00",
                    "12:00",
                    "14:00",
                    "16:00",
                    "18:00",
                    "20:00",
                  ].map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </div>
              </section>

              <div className="op-bar">
                <Tabs
                  list={["all", "upcoming", "done", "canceled"]}
                  value={dayFilter}
                  set={setDayFilter}
                />
                <input
                  aria-label="View date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value || s.today)}
                />
              </div>

              {/* Bento Skill & Handover Snapshot (exact Instructor skill-bar aesthetic) */}
              <section className="fg-t-panel" aria-label="Skill snapshot">
                <div className="fg-bento-card-top">
                  <div>
                    <span className="fg-t-card-eyebrow">
                      {p.ready ? "RTO ready" : "Skills & handover"}
                    </span>
                    <h3 style={{ marginTop: 4 }}>
                      {skillSummary.avg !== null
                        ? `${skillSummary.avg} / 5 average`
                        : "Track your skills"}
                    </h3>
                  </div>
                  <button
                    type="button"
                    aria-label="Progress"
                    className="fg-t-see-all"
                    onClick={() => open("person", p.id, { tab: "progress" })}
                  >
                    Progress
                  </button>
                </div>

                <div className="fg-bento-skillbars">
                  {visibleSkills.slice(0, 4).map((sk) => {
                    const val = skillSummary.latest[sk];
                    return (
                      <div className="fg-bento-skillrow" key={sk}>
                        <span>{sk}</span>
                        <div className="fg-bento-bar">
                          <i
                            style={{ width: `${(val ?? 0) * 20}%` }}
                            data-level={
                              val === undefined
                                ? "mid"
                                : val <= 2
                                  ? "low"
                                  : val >= 4
                                    ? "high"
                                    : "mid"
                            }
                          />
                        </div>
                        <b>{val !== undefined ? `${val}/5` : "—"}</b>
                      </div>
                    );
                  })}
                </div>

                {skillSummary.weak.length > 0 && (
                  <div className="fg-bento-badges">
                    <span className="fg-bento-pill" data-tone="ember">
                      <Sparkles size={12} /> Needs focus:{" "}
                      {skillSummary.weak.join(", ")}
                    </span>
                  </div>
                )}

                {skillSummary.latestHandover && (
                  <div className="fg-bento-handover">
                    <strong>
                      Latest note ·{" "}
                      {find(
                        s.instructors,
                        skillSummary.latestHandover.instructorId,
                      )?.name ?? "Instructor"}{" "}
                      ({day(skillSummary.latestHandover.date)})
                    </strong>
                    <span>{skillSummary.latestHandover.note}</span>
                  </div>
                )}

                <div className="fg-t-points-note">
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <Award size={14} style={{ color: "var(--t-accent-hi)" }} />
                    {totalPoints.toLocaleString("en-IN")} pts total
                  </span>
                  <span>
                    {lessonPoints} rides + {quizPoints} quiz
                  </span>
                </div>
              </section>
            </div>
          </div>

          {/* Full-width Instructor-style Day Agenda Cards */}
          <h3>
            {day(date, true)} · {filteredDayLessons.length}
          </h3>
          {filteredDayLessons.length ? (
            <div className="fg-t-cardlist">
              {filteredDayLessons.map((l) => (
                <RideBentoCard
                  key={l.id}
                  lesson={l}
                  learner={p}
                  lessonIndex={lessonOrderById.get(l.id)}
                  courseTotal={courseTotal}
                  onOpenLesson={() => open("lesson", l.id)}
                  onOpenProgress={() =>
                    open("person", p.id, { tab: "progress" })
                  }
                />
              ))}
            </div>
          ) : (
            <Empty>
              No lessons on {day(date, true)} matching this filter.
              {isLearner ? " Tap Book a ride to schedule one." : ""}
            </Empty>
          )}

          {/* Upcoming Lessons Section mirroring Instructor Home */}
          {otherUpcoming.length > 0 && (
            <>
              <h3>Upcoming ({otherUpcoming.length})</h3>
              <div className="fg-t-cardlist">
                {otherUpcoming.slice(0, 6).map((l) => (
                  <RideBentoCard
                    key={l.id}
                    lesson={l}
                    learner={p}
                    lessonIndex={lessonOrderById.get(l.id)}
                    courseTotal={courseTotal}
                    onOpenLesson={() => open("lesson", l.id)}
                    onOpenProgress={() =>
                      open("person", p.id, { tab: "progress" })
                    }
                  />
                ))}
              </div>
            </>
          )}

          {/* 3-Column Bento Shortcut Strip */}
          <div className="fg-bento-tri">
            <button
              type="button"
              className="fg-t-setting-row"
              onClick={() => open("person", p.id, { tab: "licence" })}
            >
              <span className="fg-t-setting-left">
                <span className="fg-t-setting-ico">
                  <IdCard size={18} />
                </span>
                <span>
                  <strong>Licence pipeline</strong>
                  <small>
                    {p.expires
                      ? `${p.stage} · LL ends ${day(p.expires, true)}`
                      : `Stage: ${p.stage}`}
                  </small>
                </span>
              </span>
              <ChevronRight size={17} style={{ color: "var(--t-subtle)" }} />
            </button>

            <button
              type="button"
              className="fg-t-setting-row"
              onClick={() => go("billing")}
            >
              <span className="fg-t-setting-left">
                <span className="fg-t-setting-ico">
                  <Wallet size={18} />
                </span>
                <span>
                  <strong>Invoices &amp; dues</strong>
                  <small>
                    {p.owed > 0
                      ? `${rupee(p.owed)} balance due`
                      : "All invoices settled"}
                  </small>
                </span>
              </span>
              <ChevronRight size={17} style={{ color: "var(--t-subtle)" }} />
            </button>

            <button
              type="button"
              className="fg-t-setting-row"
              onClick={() =>
                isLearner
                  ? go("practice")
                  : open("person", p.id, { tab: "progress" })
              }
            >
              <span className="fg-t-setting-left">
                <span className="fg-t-setting-ico">
                  <BookOpen size={18} />
                </span>
                <span>
                  <strong>Practice tests</strong>
                  <small>
                    {p.ready
                      ? "Ready for LL test"
                      : latestAttempt
                        ? `Latest: ${latestAttempt.score}/15`
                        : "Road signs & rules"}
                  </small>
                </span>
              </span>
              <ChevronRight size={17} style={{ color: "var(--t-subtle)" }} />
            </button>
          </div>

          {p.stage === "Passed" && isLearner && (
            <form
              className="fg-t-panel"
              onSubmit={async (e) => {
                const el = e.currentTarget;
                if (await post("reviews", dataOf(e), "Review saved"))
                  el.reset();
              }}
            >
              <h3>How did we do?</h3>
              <textarea
                required
                name="note"
                aria-label="Your review"
                placeholder="Share your driving school experience…"
              />
              <Action>Send review</Action>
            </form>
          )}
        </>
      )}

      {/* ===================== MY TRIPS (INSTRUCTOR BENTO CARDS) ===================== */}
      {activeTab === "schedule" && (
        <>
          <header className="fg-t-hero">
            <div>
              <h1>My Trips</h1>
              <p className="fg-t-sub">{lessons.length} rides total</p>
            </div>
            <button
              type="button"
              className="fg-t-avatar-btn"
              aria-label="Open profile"
              onClick={() => go("profile")}
            >
              <span className="fg-t-avatar">{initials}</span>
            </button>
          </header>

          <div className="op-bar">
            <Tabs
              list={["all", "this month", "done", "canceled"]}
              value={tripFilter}
              set={setTripFilter}
            />
            {isLearner && (
              <Action click={() => open("book")}>
                <CalendarPlus size={17} /> Book a ride
              </Action>
            )}
          </div>

          {filteredTrips.length ? (
            <div className="fg-t-cardlist">
              {filteredTrips.map((l) => (
                <RideBentoCard
                  key={l.id}
                  lesson={l}
                  learner={p}
                  lessonIndex={lessonOrderById.get(l.id)}
                  courseTotal={courseTotal}
                  onOpenLesson={() => open("lesson", l.id)}
                  onOpenProgress={() =>
                    open("person", p.id, { tab: "progress" })
                  }
                />
              ))}
            </div>
          ) : (
            <Empty>No rides match this filter.</Empty>
          )}
        </>
      )}

      {/* ===================== PRACTICE & SKILLS (BENTO SPLIT) ===================== */}
      {activeTab === "practice" && isLearner && (
        <>
          <header className="fg-t-hero">
            <div>
              <h1>Practice</h1>
              <p className="fg-t-sub">
                {p.ready ? "Ready for LL test" : `${attempts.length} attempt(s)`}
              </p>
            </div>
            <button
              type="button"
              className="fg-t-avatar-btn"
              aria-label="Open profile"
              onClick={() => go("profile")}
            >
              <span className="fg-t-avatar">{initials}</span>
            </button>
          </header>

          <div className="fg-t-kpis">
            <div className="fg-t-kpi">
              <strong>
                {latestAttempt ? `${latestAttempt.score}/15` : "—"}
              </strong>
              <span>Latest score</span>
            </div>
            <div className="fg-t-kpi" data-dark="true">
              <strong>
                <Star
                  size={19}
                  style={{ color: "var(--t-accent-hi)" }}
                  fill="var(--t-accent-hi)"
                />
                {bestAttempt ? `${bestAttempt.score}/15` : "—"}
              </strong>
              <span>Best score</span>
            </div>
          </div>

          <div className="fg-bento-split">
            <Quiz />

            <div style={{ display: "grid", gap: 14 }}>
              <section className="fg-t-panel" aria-label="Skill readiness">
                <div className="fg-bento-card-top">
                  <div>
                    <span className="fg-t-card-eyebrow">
                      {c?.name} · {p.ready ? "RTO ready" : p.stage}
                    </span>
                    <h3 style={{ marginTop: 4 }}>Driving skills</h3>
                  </div>
                  <strong
                    style={{
                      font: "800 18px/1 var(--display)",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {skillSummary.avg !== null ? `${skillSummary.avg}/5` : "—"}
                  </strong>
                </div>

                <div className="fg-bento-skillbars">
                  {visibleSkills.map((sk) => {
                    const val = skillSummary.latest[sk];
                    return (
                      <div className="fg-bento-skillrow" key={sk}>
                        <span>{sk}</span>
                        <div className="fg-bento-bar">
                          <i
                            style={{ width: `${(val ?? 0) * 20}%` }}
                            data-level={
                              val === undefined
                                ? "mid"
                                : val <= 2
                                  ? "low"
                                  : val >= 4
                                    ? "high"
                                    : "mid"
                            }
                          />
                        </div>
                        <b>{val !== undefined ? `${val}/5` : "—"}</b>
                      </div>
                    );
                  })}
                </div>

                {skillSummary.weak.length > 0 && (
                  <div className="fg-bento-badges">
                    <span className="fg-bento-pill" data-tone="ember">
                      <Sparkles size={12} /> Needs focus:{" "}
                      {skillSummary.weak.join(", ")}
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => open("person", p.id, { tab: "progress" })}
                >
                  View handover history <ChevronRight size={15} />
                </button>
              </section>

              {attempts.length > 0 && (
                <section className="fg-t-panel">
                  <h3>Recent attempts</h3>
                  {attempts.slice(0, 6).map((a) => (
                    <article className="op-log" key={a.id}>
                      <div className="op-bar">
                        <strong>{a.score} / 15</strong>
                        <span
                          className="fg-t-card-eyebrow"
                          data-tone={a.passed ? "green" : "ember"}
                        >
                          {a.passed ? "Passed" : "Keep practising"}
                        </span>
                      </div>
                      <small>{day(a.date, true)}</small>
                    </article>
                  ))}
                </section>
              )}
            </div>
          </div>
        </>
      )}

      {/* ===================== BILLING ===================== */}
      {activeTab === "billing" && (
        <>
          <header className="fg-t-hero">
            <div>
              <h1>Invoices</h1>
              <p className="fg-t-sub">
                {p.owed > 0 ? `${rupee(p.owed)} outstanding` : "All settled"}
              </p>
            </div>
            <button
              type="button"
              className="fg-t-avatar-btn"
              aria-label="Open profile"
              onClick={() => go("profile")}
            >
              <span className="fg-t-avatar">{initials}</span>
            </button>
          </header>
          <Money />
        </>
      )}

      {/* ===================== PROFILE (APPEARANCE TOGGLE ONLY HERE) ===================== */}
      {activeTab === "profile" && (
        <>
          <div className="fg-t-profile-head">
            <div>
              <div className="fg-t-avatar lg">{initials}</div>
              <h1 className="fg-t-profile-name">{p.name}</h1>
              <p className="fg-t-sub">
                {[p.phone, me.email].filter(Boolean).join(" · ")}
              </p>
            </div>
            <button
              type="button"
              className="fg-t-bell"
              aria-label="View upcoming rides"
              onClick={() => go("schedule")}
            >
              <Bell size={19} />
              {upcoming.length > 0 && <i className="fg-t-dot" />}
            </button>
          </div>

          <div className="fg-t-profile-pills">
            <span className="fg-t-pill-orange">
              <Star
                size={14}
                style={{ color: "var(--t-accent-pill-ink)" }}
                fill="var(--t-accent-pill-ink)"
              />{" "}
              {c?.name ?? "Learner"}
            </span>
            <button
              type="button"
              className="fg-t-pill-dark"
              onClick={() =>
                isLearner
                  ? open("book")
                  : open("person", p.id, { tab: "progress" })
              }
            >
              {isLearner ? "Book a ride" : "Progress"}
            </button>
          </div>

          <section className="fg-t-summary-dark" aria-label="Course summary">
            <div className="fg-t-summary-cols">
              <div>
                <strong>{totalPoints.toLocaleString("en-IN")}</strong>
                <span>Points earned</span>
              </div>
              <div>
                <strong>{courseTotal ? p.remaining : "—"}</strong>
                <span>Lessons left</span>
              </div>
              <div>
                <strong>{rupee(p.owed)}</strong>
                <span>Balance due</span>
              </div>
            </div>
            <div className="fg-t-dark-bar">
              <i style={{ width: `${progressPct}%` }} />
            </div>
            <div className="fg-t-dark-foot">
              <span>
                {doneCount} rides done · {progressPct}% course progress
              </span>
              <span>{p.stage}</span>
            </div>
          </section>

          <div className="fg-t-settings">
            <button
              type="button"
              className="fg-t-setting-row"
              onClick={() => open("person", p.id, { tab: "progress" })}
            >
              <span className="fg-t-setting-left">
                <span className="fg-t-setting-ico">
                  <Route size={18} />
                </span>
                <span>
                  <strong>Progress &amp; handover</strong>
                  <small>Skills, notes &amp; lesson history</small>
                </span>
              </span>
              <ChevronRight size={17} style={{ color: "var(--t-subtle)" }} />
            </button>

            <button
              type="button"
              className="fg-t-setting-row"
              onClick={() => open("person", p.id, { tab: "licence" })}
            >
              <span className="fg-t-setting-left">
                <span className="fg-t-setting-ico">
                  <IdCard size={18} />
                </span>
                <span>
                  <strong>Learner&apos;s licence</strong>
                  <small>
                    {p.ll
                      ? `${p.ll} · Expires ${day(p.expires, true)}`
                      : `Current stage: ${p.stage}`}
                  </small>
                </span>
              </span>
              <ChevronRight size={17} style={{ color: "var(--t-subtle)" }} />
            </button>

            {isLearner && (
              <button
                type="button"
                className="fg-t-setting-row"
                onClick={() => open("person", p.id, { tab: "documents" })}
              >
                <span className="fg-t-setting-left">
                  <span className="fg-t-setting-ico">
                    <FileText size={18} />
                  </span>
                  <span>
                    <strong>Documents &amp; ID</strong>
                    <small>ID, address proof &amp; signature</small>
                  </span>
                </span>
                <ChevronRight size={17} style={{ color: "var(--t-subtle)" }} />
              </button>
            )}

            <button
              type="button"
              className="fg-t-setting-row"
              onClick={() => go("billing")}
            >
              <span className="fg-t-setting-left">
                <span className="fg-t-setting-ico">
                  <Wallet size={18} />
                </span>
                <span>
                  <strong>Invoices &amp; payments</strong>
                  <small>
                    {p.owed > 0 ? `${rupee(p.owed)} due` : "All paid"}
                  </small>
                </span>
              </span>
              <ChevronRight size={17} style={{ color: "var(--t-subtle)" }} />
            </button>

            {isLearner && (
              <button
                type="button"
                className="fg-t-setting-row"
                onClick={() => go("practice")}
              >
                <span className="fg-t-setting-left">
                  <span className="fg-t-setting-ico">
                    <BookOpen size={18} />
                  </span>
                  <span>
                    <strong>Practice tests</strong>
                    <small>
                      {latestAttempt
                        ? `Latest: ${latestAttempt.score}/15`
                        : "Road signs & traffic rules"}
                    </small>
                  </span>
                </span>
                <ChevronRight size={17} style={{ color: "var(--t-subtle)" }} />
              </button>
            )}

            <div className="fg-t-setting-row">
              <div className="fg-t-setting-left">
                <span className="fg-t-setting-ico">
                  {theme === "dark" ? <Moon size={18} /> : <Sun size={18} />}
                </span>
                <div>
                  <strong>Appearance</strong>
                  <small>
                    {theme === "dark" ? "Dark mode (default)" : "Light mode"}
                  </small>
                </div>
              </div>
              <div
                className="fg-t-theme-switch"
                role="group"
                aria-label="Theme mode"
              >
                <button
                  type="button"
                  aria-pressed={theme === "dark"}
                  onClick={() => setTheme("dark")}
                >
                  <Moon size={13} /> Dark
                </button>
                <button
                  type="button"
                  aria-pressed={theme === "light"}
                  onClick={() => setTheme("light")}
                >
                  <Sun size={13} /> Light
                </button>
              </div>
            </div>

            <button
              type="button"
              className="fg-t-setting-row"
              onClick={() => void post("logout")}
            >
              <span className="fg-t-setting-left">
                <span className="fg-t-setting-ico">
                  <LogOut size={18} />
                </span>
                <span>
                  <strong>Sign out</strong>
                  <small>End session on this device</small>
                </span>
              </span>
              <ChevronRight size={17} style={{ color: "var(--t-subtle)" }} />
            </button>
          </div>
        </>
      )}

      {/* ===================== MOBILE-ONLY BOTTOM QUICK NAV ===================== */}
      <nav className="fg-t-bnav" aria-label="Quick navigation">
        <a
          href="#/home"
          aria-current={activeTab === "home" ? "page" : undefined}
        >
          <Home size={20} />
          Home
        </a>
        <a
          href="#/schedule"
          aria-current={activeTab === "schedule" ? "page" : undefined}
        >
          <Car size={20} />
          Rides
        </a>
        <button
          type="button"
          className="fg-t-plus"
          aria-label="Quick actions"
          onClick={() => setQuickOpen(true)}
        >
          <Plus size={22} />
        </button>
        <a
          href={isLearner ? "#/practice" : "#/billing"}
          aria-current={
            activeTab === (isLearner ? "practice" : "billing")
              ? "page"
              : undefined
          }
        >
          <Clock3 size={20} />
          {isLearner ? "Practice" : "Invoices"}
        </a>
        <a
          href="#/profile"
          data-profile="true"
          aria-current={activeTab === "profile" ? "page" : undefined}
        >
          <User size={20} />
          Profile
        </a>
      </nav>

      {quickOpen && (
        <div
          className="fg-t-quick-mask"
          role="dialog"
          aria-label="Quick actions"
          onClick={() => setQuickOpen(false)}
        >
          <div
            className="fg-t-quick-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <h3>Quick actions</h3>
            {isLearner && (
              <button
                type="button"
                onClick={() => {
                  setQuickOpen(false);
                  open("book");
                }}
              >
                <span>Book a ride</span>
                <ArrowRight size={17} />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setQuickOpen(false);
                open("person", p.id, { tab: "progress" });
              }}
            >
              <span>View progress &amp; handover</span>
              <Route size={17} />
            </button>
            {isLearner && (
              <button
                type="button"
                onClick={() => {
                  setQuickOpen(false);
                  go("practice");
                }}
              >
                <span>Take practice test</span>
                <BookOpen size={17} />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setQuickOpen(false);
                go("billing");
              }}
            >
              <span>Invoices &amp; payments</span>
              <Wallet size={17} />
            </button>
            <button
              type="button"
              onClick={() => setQuickOpen(false)}
              className="op-hot"
              style={{ justifyContent: "center" }}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
