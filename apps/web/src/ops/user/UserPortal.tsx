import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BookOpen,
  CalendarPlus,
  CalendarRange,
  Car,
  Check,
  ChevronRight,
  FileText,
  Home,
  IdCard,
  LocateFixed,
  LogOut,
  MapPin,
  Moon,
  Navigation,
  Plus,
  Star,
  Sun,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import {
  Action,
  Empty,
  Sheet,
  Warning,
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

function Book({ date }: { date?: string }) {
  const { me, s, open } = useDesk();
  if (me.role !== "learner") return null;
  const p = find(s.learners, me.learnerId);
  const existingTrial =
    p && !p.enrolled
      ? (s.lessons as Row[]).find(
          (x) =>
            x.learnerId === p.id &&
            x.kind === "trial" &&
            x.status !== "cancelled",
        )
      : undefined;
  if (existingTrial) {
    if (existingTrial.status === "completed") {
      return (
        <Action
          click={() => open("book", undefined, { date: date && date > s.today ? date : s.today })}
        >
          <CalendarPlus size={17} /> Book next session
        </Action>
      );
    }
    return (
      <Action click={() => open("lesson", existingTrial.id)}>
        <CalendarPlus size={17} />{" "}
        {existingTrial.status === "scheduled"
          ? "Manage trial"
          : "View trial"}
      </Action>
    );
  }
  return (
    <Action
      click={() =>
        open("book", undefined, {
          date: date && date > s.today ? date : s.today,
        })
      }
    >
      <CalendarPlus size={17} /> Book a ride
    </Action>
  );
}

function LessonTicket({ lesson, learner }: { lesson?: Row; learner: Row }) {
  const { me, s, go, open, notify } = useDesk();
  const [map, setMap] = useState(false);
  const [sharingGps, setSharingGps] = useState(false);
  const watchRef = useRef<number | null>(null);
  const lastPingRef = useRef<number>(0);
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
    refetchInterval: map && today ? 10000 : false,
    retry: false,
  });

  const stopLearnerGps = (quiet = false) => {
    if (watchRef.current !== null && typeof navigator !== "undefined") {
      navigator.geolocation?.clearWatch(watchRef.current);
      watchRef.current = null;
    }
    setSharingGps(false);
    void api("learner/location", { sharing: false }).catch(() => null);
    if (!quiet) notify("Stopped sharing live location");
  };

  const toggleLearnerGps = () => {
    if (sharingGps) {
      stopLearnerGps(false);
      return;
    }
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      notify("Browser GPS is unavailable on this device");
      return;
    }
    setSharingGps(true);
    lastPingRef.current = 0;
    const sendPos = (pos: GeolocationPosition) => {
      const now = Date.now();
      if (now - lastPingRef.current < 10000) return;
      lastPingRef.current = now;
      void api("learner/location", {
        sharing: true,
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
      }).catch(() => null);
    };
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        sendPos(pos);
        notify("Sharing live GPS with your instructor");
      },
      () => {
        stopLearnerGps(true);
        notify("Location permission denied");
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
    watchRef.current = navigator.geolocation.watchPosition(sendPos, () => null, {
      enableHighAccuracy: true,
      maximumAge: 10000,
    });
  };

  useEffect(() => {
    return () => {
      if (watchRef.current !== null && typeof navigator !== "undefined") {
        navigator.geolocation?.clearWatch(watchRef.current);
        watchRef.current = null;
        void api("learner/location", { sharing: false }).catch(() => null);
      }
    };
  }, []);

  if (!lesson) {
    return (
      <section className="journey-ticket" aria-label="Lesson ticket">
        <div className="j-main">
          <div className="j-between">
            <span className="j-brow">Next lesson</span>
            <span className="j-ticket-pin" aria-hidden="true">
              <MapPin size={16} />
            </span>
          </div>
          <h2>No upcoming lessons</h2>
          <p>
            {own
              ? "Choose a day to see available times."
              : "The next confirmed time will appear here."}
          </p>
          <div className="j-route-rail" aria-hidden="true">
            <i className="j-route-dot start" />
            <span className="j-route-line" />
            <i className="j-route-dot end" />
          </div>
        </div>
        <div className="j-actions">
          <Book />
          <button type="button" className="j-link" onClick={() => go("schedule")}>
            Lesson history <ArrowRight size={16} />
          </button>
        </div>
      </section>
    );
  }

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
    <section
      className="journey-ticket-flip"
      data-flipped={map}
      aria-label="Lesson ticket"
    >
      <div className="j-flip-inner">
        {/* Front Face: Lesson Details */}
        <div className="journey-ticket j-flip-face j-flip-front" aria-hidden={map}>
          <div className="j-main">
            <div className="j-between">
              <span className="j-brow">
                {current
                  ? "Current slot"
                  : today
                    ? "Today’s next slot"
                    : "Next scheduled slot"}{" "}
                · {words(lesson.kind)}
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
                <UserRound size={15} aria-hidden /> {instructor}
              </span>
              <span>
                <Car size={15} aria-hidden />{" "}
                {[vehicle?.name || "Training vehicle", vehicle?.plate]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
              <span>
                <MapPin size={15} aria-hidden /> {meeting}
              </span>
            </div>
            <div className="j-route-rail" aria-hidden="true">
              <i className="j-route-dot start" />
              <span className="j-route-line" />
              <i className="j-route-dot end" />
            </div>
          </div>
          <div className="j-actions">
            <button
              type="button"
              className="j-ticket-cta"
              tabIndex={map ? -1 : 0}
              onClick={() => open("lesson", lesson.id)}
            >
              {own && lesson.kind !== "test" && !current
                ? "Manage lesson"
                : "Lesson details"}{" "}
              <ArrowRight size={15} />
            </button>
            <button
              type="button"
              className="j-link"
              aria-expanded={map}
              tabIndex={map ? -1 : 0}
              onClick={() => setMap(true)}
            >
              <Navigation size={15} />
              View map
            </button>
          </div>
        </div>

        {/* Back Face: Flipped Live Map View (same card footprint) */}
        <div className="journey-ticket j-flip-face j-flip-back" aria-hidden={!map}>
          <div className="j-flip-map-body">
            {map && (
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
            )}
          </div>
          <div className="j-actions">
            <button
              type="button"
              className="j-ticket-cta"
              tabIndex={map ? 0 : -1}
              onClick={() => setMap(false)}
            >
              Back to details
            </button>
            {own && today && (
              <button
                type="button"
                className="j-link"
                aria-pressed={sharingGps}
                tabIndex={map ? 0 : -1}
                onClick={toggleLearnerGps}
              >
                <LocateFixed size={15} />
                {sharingGps ? "GPS on" : "Share GPS"}
              </button>
            )}
            <small className="j-flip-note">
              {coords
                ? "Live instructor GPS shared."
                : tracking.isFetching
                  ? "Checking GPS updates…"
                  : "Approximate area preview."}
            </small>
          </div>
        </div>
      </div>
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
            type="button"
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
        <button type="button" className="j-link" onClick={active.act}>
          {active.link} <ChevronRight size={16} />
        </button>
      </div>
    </section>
  );
}

function Skills({ lessons, learner: p }: { lessons: Row[]; learner: Row }) {
  const { s, open } = useDesk();
  const [expanded, setExpanded] = useState(false);
  const feedback = lessons
    .filter((l) => l.status === "completed")
    .slice()
    .sort((a, b) => when(b).localeCompare(when(a)));
  const note = feedback.find((l) => l.note);
  const skills = (s.skills as string[])
    .map((skill) => ({
      skill,
      rated: feedback.filter((l) => typeof l.scores?.[skill] === "number"),
    }))
    .filter((x) => x.rated.length)
    .sort((a, b) => {
      const dateDiff = when(b.rated[0]).localeCompare(when(a.rated[0]));
      return dateDiff !== 0
        ? dateDiff
        : a.rated[0].scores[a.skill] - b.rated[0].scores[b.skill];
    });
  const weakSkills = skills.filter((x) => x.rated[0].scores[x.skill] <= 2);
  const avgScore = skills.length
    ? Math.round(
        (skills.reduce((acc, x) => acc + x.rated[0].scores[x.skill], 0) /
          skills.length) *
          10,
      ) / 10
    : null;

  return (
    <section
      className="j-skills j-bento-card j-skills-collapsible"
      data-expanded={expanded}
    >
      <div className="j-between">
        <button
          type="button"
          className="j-skills-toggle"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
        >
          <h2>Instructor feedback</h2>
          <span className="j-status-pill" data-tone={weakSkills.length ? "amber" : undefined}>
            {skills.length ? `${skills.length} skills` : "No ratings"}
          </span>
          <ChevronRight
            size={17}
            className="j-skills-chevron"
            style={{
              transform: expanded ? "rotate(90deg)" : undefined,
            }}
          />
        </button>
        <button
          type="button"
          className="j-link"
          aria-label="Progress"
          onClick={(e) => {
            e.stopPropagation();
            open("person", p.id, { tab: "progress" });
          }}
        >
          Progress <ArrowRight size={16} />
        </button>
      </div>

      {/* Compressed summary view (click to expand full latest ratings) */}
      {!expanded && (
        <button
          type="button"
          className="j-skills-summary"
          onClick={() => setExpanded(true)}
          aria-label="Expand instructor feedback"
        >
          {note ? (
            <span className="j-skills-quote-preview">
              “{note.note}”
              <small>
                {find(s.instructors, note.instructorId)?.name ?? "Instructor"}{" "}
                · {day(note.date, true)}
              </small>
            </span>
          ) : (
            <span className="j-skills-quote-preview">
              Skills appear after the instructor records a rating.
            </span>
          )}
          <span className="j-skills-meta-row">
            {avgScore !== null && (
              <span className="j-score-pill" data-level={avgScore >= 4 ? "high" : avgScore <= 2 ? "low" : "mid"}>
                Avg {avgScore}/5
              </span>
            )}
            {weakSkills.length > 0 && (
              <span className="j-status-pill" data-tone="ember">
                Focus: {weakSkills.map((w) => w.skill).slice(0, 2).join(", ")}
              </span>
            )}
            <span className="j-expand-hint">
              {skills.length ? "Tap to view latest list" : ""}
            </span>
          </span>
        </button>
      )}

      {/* Expanded complete list showcasing latest results */}
      {expanded && (
        <div className="j-skills-body">
          {note && (
            <blockquote className="j-quote-card">
              <p>{note.note}</p>
              <cite>
                {find(s.instructors, note.instructorId)?.name ?? "Instructor"} ·{" "}
                {day(note.date, true)}
              </cite>
            </blockquote>
          )}
          {skills.length ? (
            <>
              <p className="j-hint">
                Latest results first · 1 needs help, 5 independent
              </p>
              <div className="j-skill-list">
                {skills.map(({ skill, rated }) => {
                  const latestScore = rated[0].scores[skill];
                  return (
                    <details key={skill} className="j-skill-row">
                      <summary>
                        <span>
                          {skill}
                          <small className="j-skill-date">
                            {day(rated[0].date)}
                          </small>
                        </span>
                        <b>
                          {latestScore <= 2 && <em>Practise</em>}
                          <i
                            className="j-score-pill"
                            data-level={
                              latestScore <= 2
                                ? "low"
                                : latestScore >= 4
                                  ? "high"
                                  : "mid"
                            }
                          >
                            {latestScore}/5
                          </i>
                        </b>
                        <ChevronRight size={16} />
                      </summary>
                      {rated.map((lesson) => (
                        <button
                          type="button"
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
                  );
                })}
              </div>
            </>
          ) : (
            <p className="j-empty-copy">
              Skills appear after the instructor records a rating.
            </p>
          )}
          <button
            type="button"
            className="j-link"
            onClick={() => setExpanded(false)}
          >
            Collapse feedback
          </button>
        </div>
      )}
    </section>
  );
}

function WalletLinks({ learner: p }: { learner: Row }) {
  const { s, me, go, open, post, busy } = useDesk();
  const [walletModal, setWalletModal] = useState<
    "licence" | "documents" | "invoices" | "practice" | null
  >(null);
  const [docErr, setDocErr] = useState("");
  const own = me.role === "learner";
  const myDocs = (s.documents as Row[]).filter((d) => d.learnerId === p.id);
  const myInvoices = (s.invoices as Row[]).filter((inv) => inv.learnerId === p.id);
  const licence = p.fullLicence
    ? "Licence held"
    : p.stage === "Passed"
      ? "Test passed"
      : p.expires
        ? `Learner’s licence ${p.expires <= s.today ? "expired" : "expires"} ${day(p.expires, true)}`
        : p.stage;
  const items = [
    {
      id: "licence" as const,
      Icon: IdCard,
      title: "Licence",
      summary: licence,
    },
    ...(own
      ? [
          {
            id: "documents" as const,
            Icon: FileText,
            title: "School documents",
            summary: documentCount(s) + " of 4 records on file",
          },
        ]
      : []),
    {
      id: "invoices" as const,
      Icon: Wallet,
      title: "Invoices",
      summary: p.owed
        ? rupee(p.owed) + " due"
        : myInvoices.length
          ? "All paid"
          : "No invoices yet",
    },
    {
      id: "practice" as const,
      Icon: BookOpen,
      title: "Practice tests",
      summary: p.ready
        ? "Practice target met"
        : s.attempts.length
          ? `Latest score · ${s.attempts.at(-1).score}/15`
          : "No attempts yet",
    },
  ];
  return (
    <section className="j-wallet j-bento-card">
      <div className="j-between">
        <h2>School wallet</h2>
        <span className="j-brow-plain">Quick actions</span>
      </div>
      <div className="j-wallet-grid">
        {items.map(({ id, Icon, title, summary }) => (
          <button
            type="button"
            className="j-wallet-tile"
            key={id}
            onClick={() => {
              setDocErr("");
              setWalletModal(id);
            }}
          >
            <span className="j-tile-ico">
              <Icon size={18} strokeWidth={1.8} />
            </span>
            <span className="j-tile-copy">
              <strong>{title}</strong>
              <small>{summary}</small>
            </span>
            <ChevronRight size={15} className="j-tile-arrow" />
          </button>
        ))}
      </div>

      {walletModal === "licence" && (
        <Sheet
          title="Licence & RTO status"
          sub={p.name || "School wallet"}
          onDismiss={() => setWalletModal(null)}
        >
          <div className="op-stack">
            <div className="j-doc-item">
              <div>
                <strong>Stage: {p.stage || "Enrolled"}</strong>
                <small>{licence}</small>
              </div>
              <span className="j-status-pill" data-tone={p.fullLicence || p.stage === "Passed" ? "green" : "amber"}>
                {p.fullLicence ? "Full licence" : words(p.stage || "Enrolled")}
              </span>
            </div>
            {p.llNumber && (
              <p>
                <strong>Learner licence no.:</strong> {p.llNumber}
              </p>
            )}
            <Action
              click={() => {
                setWalletModal(null);
                open("person", p.id, { tab: "licence" });
              }}
            >
              Open full licence record
            </Action>
          </div>
        </Sheet>
      )}

      {walletModal === "documents" && (
        <Sheet
          title="School documents"
          sub={`${documentCount(s)} of 4 records on file`}
          onDismiss={() => setWalletModal(null)}
        >
          <div className="op-stack">
            {myDocs.length ? (
              myDocs.map((doc) => (
                <div className="j-doc-item" key={doc.id}>
                  <div>
                    <strong>{words(doc.kind)}</strong>
                    <small>Uploaded {day(doc.date, true)}</small>
                  </div>
                  <div className="j-doc-actions">
                    <a
                      className="j-doc-link"
                      target="_blank"
                      rel="noreferrer"
                      href={`/api/v1/documents/${doc.id}?view=1`}
                    >
                      View ↗
                    </a>
                    <a
                      className="j-doc-link"
                      href={`/api/v1/documents/${doc.id}`}
                    >
                      Save
                    </a>
                  </div>
                </div>
              ))
            ) : (
              <Empty>No documents uploaded yet.</Empty>
            )}

            <form
              className="op-stack"
              onSubmit={(e) => {
                e.preventDefault();
                const el = e.currentTarget;
                const d = dataOf(e);
                const reader = new FileReader();
                setDocErr("");
                if (!(d.data instanceof File) || !d.data.size) {
                  setDocErr("Please choose a file to upload.");
                  return;
                }
                if (d.data.size > 3145728) {
                  setDocErr("The file is larger than 3 MB. Choose a smaller scan or photo.");
                  return;
                }
                reader.onload = () => {
                  void post(
                    "documents",
                    { learnerId: p.id, kind: d.kind, data: String(reader.result) },
                    "Document uploaded",
                  ).then((ok) => {
                    if (ok) el.reset();
                  });
                };
                reader.onerror = () => {
                  setDocErr("Could not read that file. Please try another.");
                };
                reader.readAsDataURL(d.data);
              }}
            >
              {docErr && <Warning>{docErr}</Warning>}
              <label>
                Document type
                <select name="kind">
                  <option value="ID">ID proof</option>
                  <option value="Address">Address proof</option>
                  <option value="Photo">Photo</option>
                </select>
              </label>
              <label>
                JPEG, PNG or PDF · max 3 MB
                <input
                  type="file"
                  accept="image/png,image/jpeg,application/pdf"
                  name="data"
                  required
                />
              </label>
              <Action disabled={busy}>Upload document</Action>
            </form>
          </div>
        </Sheet>
      )}

      {walletModal === "invoices" && (
        <Sheet
          title="Invoices & dues"
          sub={p.owed ? `${rupee(p.owed)} balance due` : "All paid"}
          onDismiss={() => setWalletModal(null)}
        >
          <div className="op-stack">
            {myInvoices.length ? (
              myInvoices.slice(0, 6).map((inv) => {
                const due = Math.max(0, Number(inv.total || 0) - Number(inv.paid || 0));
                return (
                  <div className="j-doc-item" key={inv.id}>
                    <div>
                      <strong>
                        {words(inv.stream || "Course")} · {rupee(inv.total)}
                      </strong>
                      <small>{day(inv.date, true)}</small>
                    </div>
                    <span
                      className="j-status-pill"
                      data-tone={due > 0 ? "amber" : "green"}
                    >
                      {due > 0 ? `${rupee(due)} due` : "Paid"}
                    </span>
                  </div>
                );
              })
            ) : (
              <Empty>No invoices recorded yet.</Empty>
            )}
            <Action
              click={() => {
                setWalletModal(null);
                go("billing");
              }}
            >
              Open full billing
            </Action>
          </div>
        </Sheet>
      )}

      {walletModal === "practice" && (
        <Sheet
          title="Practice tests"
          sub={p.ready ? "Practice target met" : "More practice recommended"}
          onDismiss={() => setWalletModal(null)}
        >
          <div className="op-stack">
            {s.attempts?.length ? (
              s.attempts.slice(-4).reverse().map((att: Row) => (
                <div className="j-doc-item" key={att.id}>
                  <div>
                    <strong>
                      Score: {att.score} / {att.total ?? 15}
                    </strong>
                    <small>{day(att.date, true)}</small>
                  </div>
                  <span
                    className="j-status-pill"
                    data-tone={att.passed ? "green" : "amber"}
                  >
                    {att.passed ? "Passed" : "Keep practising"}
                  </span>
                </div>
              ))
            ) : (
              <Empty>No practice test attempts yet.</Empty>
            )}
            <Action
              click={() => {
                setWalletModal(null);
                if (own) go("practice");
                else open("person", p.id, { tab: "progress" });
              }}
            >
              {own ? "Open practice tests" : "View learner progress"}
            </Action>
          </div>
        </Sheet>
      )}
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
    <div className="j-stack">
      <section className="j-bento-card j-toolbar">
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
            <button type="button" onClick={() => pick(s.today)}>
              Today
            </button>
            {date && (
              <button
                type="button"
                className="j-link"
                onClick={() => pick("")}
              >
                All dates <X size={15} />
              </button>
            )}
          </div>
          <Book date={date} />
        </div>
        <div className="j-week" role="group" aria-label="Lesson calendar">
          <button
            type="button"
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
                type="button"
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
          <button
            type="button"
            aria-label="Next week"
            onClick={() => pick(plus(focused, 7))}
          >
            <ChevronRight size={18} />
          </button>
        </div>
        <div className="j-pill-tabs" role="group" aria-label="Lesson status filter">
          {["All", "Upcoming", "Completed", "Missed", "This month"].map(
            (label) => (
              <button
                type="button"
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
      </section>

      {!filtered.length ? (
        <div className="j-bento-card">
          <Empty>
            {date
              ? "No matching lessons on " + day(date, true) + "."
              : "No matching lessons."}
          </Empty>
          {!!lessons.length && (
            <button type="button" className="j-link" onClick={() => pick("")}>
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
                <div className="j-lesson-grid">
                  {rows.map((l) => {
                    const n = counted.indexOf(l);
                    const awaiting =
                      l.status === "scheduled" &&
                      l.date + end(l) <= s.today + s.now;
                    return (
                      <button
                        type="button"
                        key={l.id}
                        className="j-lesson"
                        data-status={l.status}
                        onClick={() => open("lesson", l.id)}
                      >
                        <div className="j-lesson-top">
                          <span className="j-lesson-cat">
                            {words(l.kind)}
                            {n >= 0 && " " + (n + 1)}
                          </span>
                          <span
                            className="j-status-pill"
                            data-tone={
                              l.status === "completed"
                                ? "green"
                                : awaiting
                                  ? "amber"
                                  : missed(l)
                                    ? "ember"
                                    : undefined
                            }
                          >
                            {awaiting ? "Awaiting attendance" : statusOf(l)}
                          </span>
                        </div>
                        <div className="j-lesson-body">
                          <span>
                            <strong>{day(l.date, true)}</strong>
                            <small>
                              {l.time} – {end(l)} · {l.minutes} min
                            </small>
                          </span>
                          <span>
                            <strong>
                              {[
                                find(s.instructors, l.instructorId)?.name,
                                find(s.vehicles, l.vehicleId)?.name,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </strong>
                            <small>
                              {place(l, learner)}
                              {l.pickup &&
                                " · " + s.config.buffer + " min buffer"}
                              {l.woman &&
                                l.woman !== "any" &&
                                " · Woman instructor " + l.woman}
                            </small>
                          </span>
                          <ChevronRight size={16} className="j-tile-arrow" />
                        </div>
                        {l.note && <span className="j-note">{l.note}</span>}
                      </button>
                    );
                  })}
                </div>
              </section>
            ),
        )
      )}
    </div>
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
  const [progressOpen, setProgressOpen] = useState(false);
  const [docsOpen, setDocsOpen] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);
  const own = me.role === "learner";
  const done = lessons.filter((l) => l.status === "completed").length;
  const total = course?.count ?? 0;
  const quizPoints = s.attempts.reduce(
    (n: number, a: Row) => n + a.score * 10,
    0,
  );
  const progressPct = total
    ? Math.min(100, Math.round((done / total) * 100))
    : done
      ? 100
      : 0;
  return (
    <div className="j-column">
      <section className="j-bento-card j-profile-hero">
        <div className="j-profile-top">
          <span className="j-avatar lg">{initialsOf(p.name)}</span>
          <div>
            <span className="j-brow">
              {own ? "Learner" : "Linked learner"} · {course?.name}
            </span>
            <h2>{p.name}</h2>
            <p>
              {[
                own && p.phone && "•••• " + String(p.phone).slice(-4),
                me.email,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </div>
        <div className="j-profile-pills">
          <button
            type="button"
            className="j-pill-solid"
            onClick={() => go("schedule")}
          >
            <Star size={13} fill="currentColor" /> {done} lessons attended
          </button>
          <Book />
        </div>
      </section>

      <div className="j-settings">
        <button
          type="button"
          className="j-setting-row"
          aria-expanded={progressOpen}
          onClick={() => setProgressOpen((v) => !v)}
        >
          <span className="j-setting-left">
            <span className="j-tile-ico">
              <Star size={18} />
            </span>
            <span>
              <strong>Course &amp; activity progress</strong>
              <small>
                {done}
                {total ? `/${total}` : ""} attended · {p.remaining} left ·{" "}
                {progressPct}%
              </small>
            </span>
          </span>
          <ChevronRight
            size={17}
            style={{
              color: "var(--t-subtle)",
              transform: progressOpen ? "rotate(90deg)" : undefined,
              transition: "transform .16s",
            }}
          />
        </button>

        {progressOpen && (
          <div className="j-dark-summary">
            <div className="j-summary-cols">
              <div>
                <strong>
                  {done}
                  {total ? `/${total}` : ""}
                </strong>
                <span>Attended</span>
              </div>
              <div>
                <strong>{p.remaining}</strong>
                <span>Left to book</span>
              </div>
              <div>
                <strong>
                  {(done * 100 + quizPoints).toLocaleString("en-IN")}
                </strong>
                <span>Activity pts</span>
              </div>
            </div>
            <div className="j-dark-bar">
              <i style={{ width: `${progressPct}%` }} />
            </div>
            <p style={{ margin: 0, fontSize: 12, color: "var(--t-dark-card-muted)" }}>
              {done * 100} pts from completed lessons and {quizPoints} pts from
              practice tests.
            </p>
          </div>
        )}

        {own && (
          <>
            <button
              type="button"
              className="j-setting-row"
              aria-expanded={docsOpen}
              onClick={() => setDocsOpen((v) => !v)}
            >
              <span className="j-setting-left">
                <span className="j-tile-ico">
                  <FileText size={18} />
                </span>
                <span>
                  <strong>Enrolment records</strong>
                  <small>{documentCount(s)} of 4 files on file</small>
                </span>
              </span>
              <ChevronRight
                size={17}
                style={{
                  color: "var(--t-subtle)",
                  transform: docsOpen ? "rotate(90deg)" : undefined,
                  transition: "transform .16s",
                }}
              />
            </button>

            {docsOpen && (
              <section className="j-bento-card j-docs">
                <div className="j-between">
                  <h2>Enrolment records</h2>
                  <button
                    type="button"
                    className="j-link"
                    onClick={() => open("person", p.id, { tab: "documents" })}
                  >
                    Manage files <ArrowRight size={16} />
                  </button>
                </div>
                {docs.map((kind) => {
                  const entry = s.documents.find((d: Row) => d.kind === kind);
                  return (
                    <div key={kind} className="j-doc-row">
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
                        <b className="j-status-pill" data-tone="green">
                          <Check size={13} /> On file
                        </b>
                      ) : (
                        <span className="j-status-pill">Missing</span>
                      )}
                    </div>
                  );
                })}
              </section>
            )}
          </>
        )}

        <button
          type="button"
          className="j-setting-row"
          aria-expanded={walletOpen}
          onClick={() => setWalletOpen((v) => !v)}
        >
          <span className="j-setting-left">
            <span className="j-tile-ico">
              <Wallet size={18} />
            </span>
            <span>
              <strong>School wallet</strong>
              <small>Licence, documents, invoices &amp; practice</small>
            </span>
          </span>
          <ChevronRight
            size={17}
            style={{
              color: "var(--t-subtle)",
              transform: walletOpen ? "rotate(90deg)" : undefined,
              transition: "transform .16s",
            }}
          />
        </button>

        {walletOpen && <WalletLinks learner={p} />}

        <div className="j-setting-row">
          <div className="j-setting-left">
            <span className="j-tile-ico">
              {theme === "dark" ? <Moon size={18} /> : <Sun size={18} />}
            </span>
            <div>
              <strong>Appearance</strong>
              <small>{theme === "dark" ? "Dark mode" : "Light mode"}</small>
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
          className="j-setting-row"
          onClick={() => open("account")}
        >
          <span className="j-setting-left">
            <span className="j-tile-ico">
              <LogOut size={18} />
            </span>
            <span>
              <strong>Account &amp; sign out</strong>
              <small>Manage session on this device</small>
            </span>
          </span>
          <ChevronRight size={17} style={{ color: "var(--t-subtle)" }} />
        </button>
      </div>
    </div>
  );
}

export function UserPortal({ view }: { view: string }) {
  const { s, me, open, go, post } = useDesk();
  const [quickOpen, setQuickOpen] = useState(false);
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
  const counted = courseLessons(lessons);
  const total = course?.count ?? 0;
  const attended = (
    total ? counted : lessons.filter((l) => l.kind === "refresher")
  ).filter((l) => l.status === "completed").length;
  const existingTrial = !p.enrolled
    ? lessons.find((x) => x.kind === "trial" && x.status !== "cancelled")
    : undefined;
  const firstName = String(p.name || me.name || "Learner").split(/\s+/)[0];

  return (
    <div className="journey">
      {view === "home" && (
        <>
          <header className="j-hero-head">
            <div>
              <h1>
                {greetingOf(s.now)},
                <br />
                {firstName}
              </h1>
              <button
                type="button"
                className="j-link j-identity"
                onClick={() => go("profile")}
              >
                {p.name}
                <span>{course?.name}</span>
                <ChevronRight size={15} />
              </button>
            </div>
            <div className="j-hero-right">
              {own ? (
                next && <Book />
              ) : (
                <button
                  type="button"
                  className="j-link"
                  onClick={() => go("schedule")}
                >
                  View rides <ArrowRight size={16} />
                </button>
              )}
            </div>
          </header>

          {/* Bento Row 1: Hero Lesson Ticket + Interactive Course Road */}
          <div className="j-overview">
            <div className="j-left-stack">
              <LessonTicket key={next?.id} learner={p} lesson={next} />

              {/* Primary Orange Bento CTA Banner (matches Instructor home style) */}
              <button
                type="button"
                className="j-bento-cta"
                onClick={() => {
                  if (!own) {
                    go("schedule");
                  } else if (existingTrial && existingTrial.status !== "completed") {
                    open("lesson", existingTrial.id);
                  } else {
                    open("book", undefined, { date: s.today });
                  }
                }}
              >
                <span className="j-cta-copy">
                  <strong>
                    {!own
                      ? "View rides & progress"
                      : existingTrial
                        ? existingTrial.status === "scheduled"
                          ? "Manage trial lesson"
                          : existingTrial.status === "completed"
                            ? "Enrol & book next lesson"
                            : "View trial details"
                        : "Book a ride"}
                  </strong>
                  <small>
                    {!own
                      ? `${attended}${total ? ` of ${total}` : ""} lessons attended · ${p.stage}`
                      : existingTrial
                        ? existingTrial.status === "scheduled"
                          ? `${day(existingTrial.date)} · ${existingTrial.time} (trial booked)`
                          : existingTrial.status === "completed"
                            ? "Trial complete — join your course and pick your next slot"
                            : "Contact the office to continue after your trial"
                        : next
                          ? `Next: ${day(next.date)} · ${next.time} (${p.remaining} left to book)`
                          : "Pick an available slot on your schedule"}
                  </small>
                </span>
                <span className="j-cta-circle">
                  <ArrowRight size={19} />
                </span>
              </button>

              {/* Split Light / Dark Bento KPI Cards */}
              <div className="j-kpis">
                <div className="j-kpi">
                  <strong>
                    {attended}
                    {total ? <small>/{total}</small> : null}
                  </strong>
                  <span>Lessons attended</span>
                  <small>
                    {total
                      ? `${p.remaining} left to book`
                      : "Refresher bookings"}
                  </small>
                </div>
                <div className="j-kpi" data-dark="true">
                  <strong>
                    <Star size={18} fill="currentColor" color="currentColor" />
                    {p.owed ? rupee(p.owed) : rupee(0)}
                  </strong>
                  <span>
                    {p.owed
                      ? "Balance due"
                      : s.invoices.length
                        ? "All paid"
                        : "No balance due"}
                  </span>
                </div>
              </div>
            </div>

            <JourneyRoad
              learner={p}
              course={course}
              lessons={lessons}
              next={next}
            />
          </div>

          {/* Bento Row 2: School Wallet + Instructor Feedback */}
          <div className="j-column">
            <WalletLinks learner={p} />
            {!!pending.length && (
              <button
                type="button"
                className="j-bento-card j-alert-tile"
                onClick={() => open("lesson", pending.at(-1)!.id)}
              >
                <span className="j-tile-ico" data-tone="amber">
                  <CalendarPlus size={18} />
                </span>
                <span className="j-tile-copy">
                  <strong>Awaiting attendance</strong>
                  <small>
                    {day(pending.at(-1)!.date)} · Instructor update pending
                  </small>
                </span>
                <ChevronRight size={16} className="j-tile-arrow" />
              </button>
            )}
            <Skills learner={p} lessons={lessons} />
          </div>

          {p.stage === "Passed" && own && (
            <form
              className="j-bento-card j-review-form"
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
        <div className="j-column">
          <section className="j-bento-card">
            <Quiz />
          </section>
          {attempts.length > 0 && (
            <section className="j-bento-card j-docs">
              <div className="j-between">
                <h2>Test history</h2>
                <b className="j-status-pill" data-tone="amber">
                  Best · {Math.max(...attempts.map((a) => a.score))}/15
                </b>
              </div>
              <p>
                {p.ready
                  ? "Practice target met"
                  : "Practice target · " +
                    s.config.ready +
                    "% across the last three attempts"}
              </p>
              {attempts.map((a, i) => (
                <div className="j-doc-row" key={a.id}>
                  <span>
                    {i === 0 && "Latest · "}
                    {day(a.date, true)}
                  </span>
                  <span
                    className="j-status-pill"
                    data-tone={a.passed ? "green" : "amber"}
                  >
                    {a.passed ? "Passed" : "Keep practising"} · {a.score}/15
                  </span>
                </div>
              ))}
            </section>
          )}
        </div>
      )}
      {view === "billing" && (
        <div className="j-stack">
          <section className="j-dark-summary j-charges">
            <div>
              <span className="j-brow">{course?.name}</span>
              <h2>{p.name}</h2>
            </div>
            <strong>
              {p.owed
                ? rupee(p.owed) + " due"
                : s.invoices.length
                  ? "All paid"
                  : "No balance due"}
            </strong>
          </section>
          <div className="j-bento-card">
            <Money />
          </div>
        </div>
      )}

      {/* Mobile-Only Floating Bento Bottom Nav (matches Instructor style) */}
      <nav className="fg-lrn-bnav" aria-label="Learner quick navigation">
        <a
          href="#/home"
          aria-current={view === "home" ? "page" : undefined}
        >
          <Home size={20} />
          Home
        </a>
        <a
          href="#/schedule"
          aria-current={view === "schedule" ? "page" : undefined}
        >
          <CalendarRange size={20} />
          Lessons
        </a>
        <button
          type="button"
          className="fg-lrn-plus"
          aria-label="Quick actions"
          onClick={() => setQuickOpen(true)}
        >
          <Plus size={22} />
        </button>
        {own ? (
          <a
            href="#/practice"
            aria-current={view === "practice" ? "page" : undefined}
          >
            <BookOpen size={20} />
            Practice
          </a>
        ) : (
          <a
            href="#/billing"
            aria-current={view === "billing" ? "page" : undefined}
          >
            <Wallet size={20} />
            Invoices
          </a>
        )}
        <a
          href="#/profile"
          data-profile="true"
          aria-current={view === "profile" ? "page" : undefined}
        >
          <UserRound size={20} />
          Profile
        </a>
      </nav>

      {quickOpen && (
        <div
          className="fg-lrn-quick-mask"
          role="dialog"
          aria-label="Quick learner actions"
          onClick={() => setQuickOpen(false)}
        >
          <div
            className="fg-lrn-quick-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <h3>Quick actions</h3>
            {own && (
              <button
                type="button"
                onClick={() => {
                  setQuickOpen(false);
                  if (existingTrial && existingTrial.status !== "completed")
                    open("lesson", existingTrial.id);
                  else open("book", undefined, { date: s.today });
                }}
              >
                <span>
                  {existingTrial
                    ? existingTrial.status === "scheduled"
                      ? "Manage trial lesson"
                      : existingTrial.status === "completed"
                        ? "Enrol & book next lesson"
                        : "View trial details"
                    : "Book a ride"}
                </span>
                <CalendarPlus size={17} />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setQuickOpen(false);
                go("schedule");
              }}
            >
              <span>View lesson schedule</span>
              <ArrowRight size={17} />
            </button>
            {own && (
              <button
                type="button"
                onClick={() => {
                  setQuickOpen(false);
                  open("person", p.id, { tab: "documents" });
                }}
              >
                <span>School documents</span>
                <FileText size={17} />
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
