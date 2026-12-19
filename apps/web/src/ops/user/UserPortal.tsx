import { useMemo, useState } from "react";
import {
  ArrowRight,
  Bell,
  BookOpen,
  CalendarPlus,
  Car,
  ChevronRight,
  Clock3,
  FileText,
  Home,
  IdCard,
  LogOut,
  Moon,
  Plus,
  Route,
  Star,
  Sun,
  User,
  Wallet,
} from "lucide-react";
import {
  Action,
  Empty,
  Tabs,
  dataOf,
  day,
  find,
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

export function UserPortal({ view }: { view: string }) {
  const { s, me, open, go, post, theme, setTheme } = useDesk();
  const [tripFilter, setTripFilter] = useState("all");
  const [quickOpen, setQuickOpen] = useState(false);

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

  const attempts = useMemo(
    () =>
      (s.attempts as Row[])
        .slice()
        .sort((a, b) => (b.date + String(b.id)).localeCompare(a.date + String(a.id))),
    [s.attempts],
  );

  if (!p) {
    return (
      <div className="fg-t-stack">
        <Empty>No learner profile linked to this account yet.</Empty>
      </div>
    );
  }

  const firstName = String(p.name || me.name || "Driver").split(/\s+/)[0];
  const initials = initialsOf(p.name || me.name);

  const todayLessons = lessons.filter((l) => l.date === s.today);
  const upcoming = lessons.filter(
    (l) => l.status === "scheduled" && l.date + l.time >= s.today + s.now,
  );
  const spotlight = upcoming[0] ?? todayLessons[0] ?? lessons.at(-1);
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

  const monthPrefix = String(s.today).slice(0, 7);
  const filteredTrips = [...lessons].reverse().filter((l) => {
    if (tripFilter === "this month") return String(l.date).startsWith(monthPrefix);
    if (tripFilter === "done") return l.status === "completed";
    if (tripFilter === "canceled")
      return ["cancelled", "late", "absent"].includes(l.status);
    return true;
  });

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
      {/* ===================== HOME (CENTER MOCKUP) ===================== */}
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

          <div className="fg-t-home-grid">
            <div style={{ display: "grid", gap: 14 }}>
              <div>
                <p className="fg-t-section-label">
                  <span>Today&apos;s trip</span>
                  <small>
                    {spotlight
                      ? day(spotlight.date)
                      : "Pune · Live map"}
                  </small>
                </p>
                <LiveRouteMap
                  kicker={
                    spotlight
                      ? spotlight.status === "scheduled"
                        ? `${words(spotlight.kind)} · ${spotlight.time}`
                        : words(spotlight.status)
                      : "Ready to drive"
                  }
                  title={
                    spotlight
                      ? routeLabelOf(spotlight, p)
                      : "FirstGear Academy, Pune"
                  }
                  subtitle={
                    spotlight
                      ? `${spotlightVehicle?.name ?? "Training vehicle"}${spotlightInstructor ? ` · ${spotlightInstructor.name}` : ""}`
                      : "Book your next lesson to see your route here."
                  }
                  destinationAddress={mapDestAddress}
                  destinationLabel={mapDestLabel}
                  originLabel="Your location"
                  metaText={
                    spotlight
                      ? `${spotlight.time} · ${spotlight.minutes}m`
                      : "Kothrud · Academy"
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
              </div>

              {/* Vibrant Orange Primary Banner */}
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

              {/* 2-Column Split Cards: Current Lesson (light) + Score (dark) */}
              <div className="fg-t-kpis">
                <button
                  type="button"
                  className="fg-t-kpi"
                  onClick={() => go("schedule")}
                >
                  <strong>
                    {courseTotal ? `${currentLessonNum}/${courseTotal}` : doneCount}
                  </strong>
                  <span>
                    {courseTotal ? "Current lesson" : "Rides taken"}
                  </span>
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
                    <Star size={19} fill="#ff8a34" color="#ff8a34" />
                    {latestAttempt ? `${latestAttempt.score}/15` : "—"}
                  </strong>
                  <span>Practice score</span>
                  <small>
                    {p.ready
                      ? "Ready for LL test"
                      : latestAttempt
                        ? `Best ${bestAttempt?.score ?? latestAttempt.score}/15 · ${attempts.length} try`
                        : isLearner
                          ? "Tap to take test"
                          : "In progress"}
                  </small>
                </button>
              </div>
            </div>

            {/* Right column on desktop / below fold on mobile */}
            <div style={{ display: "grid", gap: 14 }}>
              <div className="fg-t-panel">
                <div className="fg-t-section-label" style={{ margin: 0 }}>
                  <span>Upcoming rides</span>
                  <button
                    type="button"
                    className="fg-t-see-all"
                    onClick={() => go("schedule")}
                  >
                    See all
                  </button>
                </div>
                {upcoming.length ? (
                  <div className="fg-t-cardlist">
                    {upcoming.slice(0, 3).map((l) => (
                      <article
                        className="fg-t-card fg-t-card-nested"
                        data-status={l.status}
                        key={l.id}
                      >
                        <button
                          type="button"
                          className="fg-t-card-btn"
                          onClick={() => open("lesson", l.id)}
                        >
                          <span>
                            <span className="fg-t-card-eyebrow">
                              {words(l.kind)} ·{" "}
                              {find(s.vehicles, l.vehicleId)?.name ?? "Car"}
                            </span>
                            <span className="fg-t-card-title">
                              {routeLabelOf(l, p)}
                            </span>
                            <span className="fg-t-card-meta">
                              {day(l.date)} · {l.time} –{" "}
                              {clockStr(mins(l.time) + l.minutes)}
                            </span>
                          </span>
                          <span className="fg-t-card-val">{l.minutes}m</span>
                        </button>
                      </article>
                    ))}
                  </div>
                ) : (
                  <Empty>
                    No upcoming rides yet.
                    {isLearner ? " Tap Book a ride to schedule." : ""}
                  </Empty>
                )}
              </div>

              {/* Quick shortcuts including accessible "Progress" button for Parent & Learner */}
              <div className="fg-t-settings">
                <button
                  type="button"
                  aria-label="Progress"
                  className="fg-t-setting-row"
                  onClick={() => open("person", p.id, { tab: "progress" })}
                >
                  <span className="fg-t-setting-left">
                    <span className="fg-t-setting-ico">
                      <Route size={18} />
                    </span>
                    <span>
                      <strong>Progress</strong>
                      <small>Instructor handovers & skill scores</small>
                    </span>
                  </span>
                  <ChevronRight size={17} color="#8a8883" />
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
                      <strong>Licence pipeline</strong>
                      <small>
                        {p.expires
                          ? `${p.stage} · LL ends ${day(p.expires, true)}`
                          : `Stage: ${p.stage}`}
                      </small>
                    </span>
                  </span>
                  <ChevronRight size={17} color="#8a8883" />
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
                      <strong>Invoices & dues</strong>
                      <small>
                        {p.owed > 0
                          ? `${rupee(p.owed)} balance due`
                          : "All invoices settled"}
                      </small>
                    </span>
                  </span>
                  <ChevronRight size={17} color="#8a8883" />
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
            </div>
          </div>
        </>
      )}

      {/* ===================== MY TRIPS (RIGHT MOCKUP) ===================== */}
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
              {filteredTrips.map((l) => {
                const veh = find(s.vehicles, l.vehicleId);
                const inst = find(s.instructors, l.instructorId);
                return (
                  <article
                    className="fg-t-card"
                    data-status={l.status}
                    key={l.id}
                  >
                    <button
                      type="button"
                      className="fg-t-card-btn"
                      onClick={() => open("lesson", l.id)}
                    >
                      <span>
                        <span
                          className="fg-t-card-eyebrow"
                          data-tone={
                            l.status === "completed"
                              ? "green"
                              : ["cancelled", "late", "absent"].includes(
                                    l.status,
                                  )
                                ? "ember"
                                : undefined
                          }
                        >
                          {words(l.kind)} · {veh?.name ?? "Vehicle"}
                        </span>
                        <span className="fg-t-card-title">
                          {routeLabelOf(l, p)}
                        </span>
                        <span className="fg-t-card-meta">
                          {day(l.date)} · {l.time}
                          {inst ? ` · ${inst.name}` : ""}
                        </span>
                      </span>
                      <span className="fg-t-card-val">{words(l.status)}</span>
                    </button>
                  </article>
                );
              })}
            </div>
          ) : (
            <Empty>No rides match this filter.</Empty>
          )}
        </>
      )}

      {/* ===================== PRACTICE TEST ===================== */}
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
              <strong>{latestAttempt ? `${latestAttempt.score}/15` : "—"}</strong>
              <span>Latest score</span>
            </div>
            <div className="fg-t-kpi" data-dark="true">
              <strong>
                <Star size={19} fill="#ff8a34" color="#ff8a34" />
                {bestAttempt ? `${bestAttempt.score}/15` : "—"}
              </strong>
              <span>Best score</span>
            </div>
          </div>

          <Quiz />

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

      {/* ===================== PROFILE (LEFT MOCKUP) ===================== */}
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
              <Star size={14} fill="#ffffff" /> {c?.name ?? "Learner"}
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
                <strong>{doneCount}</strong>
                <span>Rides done</span>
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
              <span>Course progress: {progressPct}%</span>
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
              <ChevronRight size={17} color="#8a8883" />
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
              <ChevronRight size={17} color="#8a8883" />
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
                <ChevronRight size={17} color="#8a8883" />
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
              <ChevronRight size={17} color="#8a8883" />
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
                <ChevronRight size={17} color="#8a8883" />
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
                    {theme === "dark"
                      ? "Dark mode (default)"
                      : "Light mode"}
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
              <ChevronRight size={17} color="#8a8883" />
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
