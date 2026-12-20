import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CalendarClock,
  Car,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Copy,
  Home,
  Inbox,
  LocateFixed,
  LogOut,
  Moon,
  Phone,
  Plus,
  ShieldAlert,
  Sparkles,
  Star,
  Sun,
  User,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";
import {
  Action,
  Empty,
  LinkRow,
  Sheet,
  Tabs,
  Warning,
  api,
  day,
  find,
  plus,
  rupee,
  useDesk,
  words,
  type Row,
} from "../elements";
import "./instructor.css";
import { LiveRouteMap } from "../LiveRouteMap";

const clockStr = (n: number) =>
  [Math.floor(n / 60), n % 60]
    .map((p) => String(p).padStart(2, "0"))
    .join(":");
const mins = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
const sortLessons = (a: Row, b: Row) =>
  (a.date + a.time).localeCompare(b.date + b.time);

function initialsOf(name: string) {
  const parts = String(name || "FG")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? parts[0]?.[1] ?? ""))
    .toUpperCase()
    .slice(0, 2);
}

const INCIDENT_STEPS = [
  "open",
  "acknowledged",
  "recovery_assigned",
  "under_repair",
  "resolved",
] as const;

function monthLabel(ym: string) {
  if (!/^\d{4}-\d{2}$/.test(ym)) return ym;
  const dt = new Date(`${ym}-01T00:00:00Z`);
  return dt.toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function greetingOf(nowHHMM: string) {
  const h = Number(String(nowHHMM || "09:00").slice(0, 2));
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

const QUICK_NOTES = [
  "Smooth clutch & braking",
  "Needs hill-start practice",
  "Reverse parking improving",
  "Check mirrors before turns",
  "Confident lane discipline",
  "Ready for mock RTO test",
];

const INCIDENT_CHIPS = [
  "Won't start",
  "Flat tyre",
  "Brake / clutch issue",
  "Overheating / warning light",
  "Heavy traffic delay",
];

const STAGE_GROUPS = [
  {
    stage: 1,
    title: "Stage 1 · Basic",
    skills: ["Clutch control", "Braking", "Steering", "Traffic signs"],
  },
  {
    stage: 2,
    title: "Stage 2 · Intermediate",
    skills: [
      "Gear changes",
      "Junctions",
      "Lane discipline",
      "Mirrors and blind spots",
    ],
  },
  {
    stage: 3,
    title: "Stage 3 · Advanced",
    skills: ["Roundabouts"],
  },
  {
    stage: 4,
    title: "Stage 4 · Special Skills",
    skills: ["Hill start", "Reverse parking", "Parallel parking"],
  },
];

const CORE_MATRIX_SKILLS = [
  "Steering",
  "Clutch control",
  "Braking",
  "Gear changes",
  "Reverse parking",
  "Hill start",
];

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

function InstructorLessonDrawer({
  lesson,
  insight,
  openIncidentByDefault,
  onClose,
  onIncidentReported,
}: {
  lesson: Row;
  insight?: Row;
  openIncidentByDefault?: boolean;
  onClose: () => void;
  onIncidentReported: () => void;
}) {
  const { s, post, notify } = useDesk();
  const learner = find(s.learners, lesson.learnerId);
  const vehicle = find(s.vehicles, lesson.vehicleId);
  const course = find(s.courses, learner?.courseId);

  const [scores, setScores] = useState<Record<string, number>>({});
  const [note, setNote] = useState("");
  const [confirmAbsent, setConfirmAbsent] = useState(false);
  const [showCancel, setShowCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState(
    "Learner requested reschedule",
  );
  const [showIncident, setShowIncident] = useState(!!openIncidentByDefault);
  const [incidentType, setIncidentType] = useState<
    "breakdown" | "safety" | "delay"
  >("breakdown");
  const [incidentUrgency, setIncidentUrgency] = useState<
    "critical" | "high" | "medium" | "low"
  >("high");
  const [incidentReason, setIncidentReason] = useState("");
  const [incidentLocation, setIncidentLocation] = useState(
    lesson.pickup && learner?.address ? learner.address : "FirstGear Campus",
  );
  const contactPhone = insight?.phone || learner?.phone || "";
  const contactAddress = insight?.address || learner?.address || "";
  const weakSkillSet = new Set<string>(insight?.weakSkills ?? []);

  const delta =
    (Date.parse(lesson.date + "T" + lesson.time + "Z") -
      Date.parse(s.today + "T" + s.now + "Z")) /
    60000;

  const isScheduled = lesson.status === "scheduled" && lesson.kind !== "test";
  const canAssess = isScheduled && delta <= 0;
  const canCancel = isScheduled && delta > 0;
  const isScooter = learner?.courseId === 1;

  const stageGroups = STAGE_GROUPS.map((g) => ({
    ...g,
    skills: g.skills.filter(
      (k) =>
        s.skills.includes(k) &&
        (!isScooter || !/clutch|gear|reverse|parallel/i.test(k)),
    ),
  })).filter((g) => g.skills.length > 0);

  const previousScores: Record<string, number> = insight?.latest ?? {};

  const submitAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      await post(
        "lessons/" + lesson.id + "/complete",
        { note: note.trim(), scores },
        "Attendance & skills saved",
      )
    ) {
      onIncidentReported();
      onClose();
    }
  };

  const markAbsent = async () => {
    if (
      await post(
        "lessons/" + lesson.id + "/complete",
        { absent: true },
        "Marked absent",
      )
    ) {
      onIncidentReported();
      onClose();
    }
  };

  const submitCancel = async () => {
    const res = await post(
      "instructor/lessons/" + lesson.id + "/cancel",
      { reason: cancelReason },
      delta < 180
        ? "Cancelled (<3h late — counted toward balance)"
        : "Cancelled (balance preserved)",
    );
    if (res) {
      onIncidentReported();
      onClose();
    }
  };

  const submitIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!incidentReason.trim()) return;
    const res = await post(
      "instructor/incidents",
      {
        lessonId: lesson.id,
        type: incidentType,
        severity:
          incidentType === "delay" && !["critical", "high"].includes(incidentUrgency)
            ? "normal"
            : "urgent",
        urgency: incidentUrgency,
        reason: incidentReason.trim(),
        location: incidentLocation.trim(),
      },
      "Incident sent to Admin rescue queue",
    );
    if (res) {
      setShowIncident(false);
      setIncidentReason("");
      onIncidentReported();
      onClose();
    }
  };

  const addQuickNote = (chip: string) => {
    setNote((prev) =>
      prev.includes(chip) ? prev : prev ? `${prev.trim()}. ${chip}` : chip,
    );
  };

  return (
    <Sheet
      title={learner?.name ?? "Lesson"}
      sub={`${words(lesson.kind)} / ${words(lesson.status)}`}
      onDismiss={onClose}
    >
      <div className="op-stack">
        <div>
          <h3>
            {day(lesson.date, true)} · {lesson.time} –{" "}
            {clockStr(mins(lesson.time) + lesson.minutes)}
          </h3>
          <p>
            {course?.name} · {vehicle?.name ?? "Vehicle"} ({vehicle?.gearbox})
            {(insight?.totalCount ?? 0) > 0
              ? ` · Lesson ${insight!.doneCount} of ${insight!.totalCount}`
              : ""}
            <br />
            {lesson.pickup
              ? `Home pick-up · ${learner?.address || "No address on file"}`
              : "Meet at FirstGear Academy"}
            {lesson.woman !== "any" && ` · Woman instructor ${lesson.woman}`}
          </p>
          <div className="fg-inst-badges">
            {vehicle && vehicle.status !== "operational" && (
              <span className="fg-inst-pill" data-tone="ember">
                <AlertTriangle size={12} /> {words(vehicle.status)}
              </span>
            )}
            {lesson.pickup && contactAddress && (
              <button
                type="button"
                className="fg-inst-pill"
                onClick={() => {
                  void navigator.clipboard?.writeText(contactAddress);
                  notify("Pick-up address copied");
                }}
              >
                <Copy size={12} /> Copy address
              </button>
            )}
            {contactPhone && (
              <>
                <a
                  className="fg-inst-contact-link"
                  href={`tel:${contactPhone.replace(/[^\d+]/g, "")}`}
                >
                  <Phone size={12} /> Call {contactPhone}
                </a>
                <button
                  type="button"
                  className="fg-inst-pill"
                  onClick={() => {
                    void navigator.clipboard?.writeText(contactPhone);
                    notify("Phone number copied");
                  }}
                >
                  <Copy size={12} /> Copy phone
                </button>
              </>
            )}
          </div>
        </div>

        {insight?.latestNote && (
          <div className="fg-inst-handover">
            <strong>
              Last handover · {insight.latestNote.instructorName} (
              {day(insight.latestNote.date)})
            </strong>
            <span>{insight.latestNote.note}</span>
            {(insight?.weakSkills?.length ?? 0) > 0 && (
              <span className="op-alert">
                Focus today: {insight!.weakSkills.join(", ")}
              </span>
            )}
          </div>
        )}

        {lesson.note && lesson.status !== "scheduled" && (
          <div className="fg-inst-handover">
            <strong>Recorded assessment</strong>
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

        {canAssess && (
          <>
            <h3>Attendance & skill grading</h3>
            <p>
              Rate practised skills from 1 (needs help) to 5 (independent).
              Updates sync live to the learner & parent portal.
            </p>
            <form onSubmit={(e) => void submitAssessment(e)}>
              {stageGroups.map((group) => (
                <div className="fg-inst-stage" key={group.stage}>
                  <div className="fg-inst-stage-head">
                    <strong>{group.title}</strong>
                  </div>
                  {group.skills.map((skill) => (
                    <div className="op-ratings" key={skill}>
                      <span>
                        {skill}
                        {previousScores[skill] !== undefined && (
                          <span className="fg-inst-prev">
                            Prev {previousScores[skill]}/5
                          </span>
                        )}
                        {weakSkillSet.has(skill) && (
                          <span className="fg-inst-drill">Drill</span>
                        )}
                      </span>
                      <div>
                        {[1, 2, 3, 4, 5].map((scoreVal) => (
                          <button
                            key={scoreVal}
                            type="button"
                            aria-label={`${skill} ${scoreVal}`}
                            aria-pressed={scores[skill] === scoreVal}
                            onClick={() => {
                              setScores((prev) => {
                                const next = { ...prev };
                                if (prev[skill] === scoreVal) delete next[skill];
                                else next[skill] = scoreVal;
                                return next;
                              });
                            }}
                          >
                            {scoreVal}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ))}

              <div className="fg-inst-chips">
                {QUICK_NOTES.map((chip) => (
                  <button
                    type="button"
                    key={chip}
                    onClick={() => addQuickNote(chip)}
                  >
                    + {chip}
                  </button>
                ))}
              </div>

              <label>
                Handover notes
                <textarea
                  name="note"
                  required
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="What went well and what the next instructor should drill..."
                />
              </label>

              <Action disabled={!Object.keys(scores).length || !note.trim()}>
                Complete lesson
              </Action>

              {!confirmAbsent ? (
                <Action danger click={() => setConfirmAbsent(true)}>
                  Mark absent
                </Action>
              ) : (
                <div className="fg-inst-confirm">
                  <span>
                    Mark <strong>{learner?.name}</strong> absent for this slot?
                    The lesson will count toward their course balance.
                  </span>
                  <div className="fg-inst-row">
                    <Action danger click={() => void markAbsent()}>
                      Confirm absent
                    </Action>
                    <button
                      type="button"
                      onClick={() => setConfirmAbsent(false)}
                    >
                      Keep open
                    </button>
                  </div>
                </div>
              )}
            </form>
          </>
        )}

        {canCancel && (
          <div className="fg-inst-stage">
            {!showCancel ? (
              <Action danger click={() => setShowCancel(true)}>
                Cancel lesson ({delta < 180 ? "<3h late rule" : "free notice"})
              </Action>
            ) : (
              <div className="fg-inst-confirm">
                <Warning>
                  {delta < 180
                    ? `Only ${Math.max(1, Math.round(delta))} min remaining (<3 hours). This lesson still counts against the learner's balance.`
                    : "At least 3 hours remaining. The learner's balance will be preserved."}
                </Warning>
                <label>
                  Cancellation reason
                  <input
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    required
                  />
                </label>
                <div className="fg-inst-row">
                  <Action danger click={() => void submitCancel()}>
                    Confirm cancellation
                  </Action>
                  <button type="button" onClick={() => setShowCancel(false)}>
                    Back
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {isScheduled && (
          <div className="fg-inst-stage">
            {!showIncident ? (
              <button type="button" onClick={() => setShowIncident(true)}>
                <AlertTriangle size={16} /> Vehicle won't start / report issue
              </button>
            ) : (
              <form
                className="fg-inst-confirm"
                onSubmit={(e) => void submitIncident(e)}
              >
                <strong>Notify Admin Rescue Queue ({vehicle?.name})</strong>
                <div className="fg-inst-chips">
                  {(["breakdown", "safety", "delay"] as const).map((t) => (
                    <button
                      type="button"
                      key={t}
                      aria-pressed={incidentType === t}
                      onClick={() => {
                        setIncidentType(t);
                        setIncidentUrgency(t === "delay" ? "medium" : "high");
                      }}
                    >
                      {words(t)}
                    </button>
                  ))}
                </div>
                <label>
                  Urgency
                  <select
                    value={incidentUrgency}
                    onChange={(e) =>
                      setIncidentUrgency(
                        e.target.value as "critical" | "high" | "medium" | "low",
                      )
                    }
                  >
                    {(["critical", "high", "medium", "low"] as const).map(
                      (u) => (
                        <option key={u} value={u}>
                          {words(u)}
                        </option>
                      ),
                    )}
                  </select>
                </label>
                <div className="fg-inst-chips">
                  {INCIDENT_CHIPS.map((chip) => (
                    <button
                      type="button"
                      key={chip}
                      onClick={() => setIncidentReason(chip)}
                    >
                      {chip}
                    </button>
                  ))}
                </div>
                <label>
                  What happened?
                  <input
                    required
                    value={incidentReason}
                    onChange={(e) => setIncidentReason(e.target.value)}
                    placeholder="e.g. Battery dead outside learner gate"
                  />
                </label>
                <label>
                  Current location
                  <input
                    value={incidentLocation}
                    onChange={(e) => setIncidentLocation(e.target.value)}
                  />
                </label>
                <div className="fg-inst-row">
                  <Action>Send urgent alert</Action>
                  <button type="button" onClick={() => setShowIncident(false)}>
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </Sheet>
  );
}

function HandoverSheet({
  learner,
  insight,
  nextLesson,
  onOpenLesson,
  onClose,
}: {
  learner: Row;
  insight?: Row;
  nextLesson?: Row;
  onOpenLesson?: (lessonId: number) => void;
  onClose: () => void;
}) {
  const { s, notify } = useDesk();
  const course = find(s.courses, learner.courseId);
  const contactPhone = insight?.phone || learner.phone || "";
  const contactAddress = insight?.address || learner.address || "";
  const history = s.lessons
    .filter((l: Row) => l.learnerId === learner.id && l.note)
    .sort((a: Row, b: Row) =>
      (b.date + b.time).localeCompare(a.date + a.time),
    );
  const stageMeta =
    STAGE_GROUPS[
      Math.max(
        0,
        Math.min(STAGE_GROUPS.length - 1, (insight?.estimatedStage ?? 1) - 1),
      )
    ];
  const att = insight?.attendance;
  const testReady = !!learner.ready && !(insight?.weakSkills?.length ?? 0);

  return (
    <Sheet
      title={learner.name}
      sub={`${course?.name ?? "Course"} / ${learner.stage}`}
      onDismiss={onClose}
    >
      <div className="op-stack">
        <div className="fg-inst-badges">
          <span className="fg-inst-pill" data-tone="amber">
            {stageMeta?.title ?? "Stage 1 · Basic"}
          </span>
          {learner.ready && (
            <span className="fg-inst-pill" data-tone="green">
              <CheckCircle2 size={12} /> {testReady ? "Test ready" : "Quiz ready"}
            </span>
          )}
          {(insight?.totalCount ?? 0) > 0 && (
            <span className="fg-inst-pill">
              {insight!.doneCount} / {insight!.totalCount} lessons done
            </span>
          )}
        </div>

        {(contactPhone || contactAddress || nextLesson) && (
          <div className="fg-inst-badges">
            {contactPhone && (
              <a
                className="fg-inst-contact-link"
                href={`tel:${contactPhone.replace(/[^\d+]/g, "")}`}
              >
                <Phone size={12} /> Call {contactPhone}
              </a>
            )}
            {contactAddress && (
              <button
                type="button"
                className="fg-inst-pill"
                onClick={() => {
                  void navigator.clipboard?.writeText(contactAddress);
                  notify("Address copied");
                }}
              >
                <Copy size={12} /> Copy address
              </button>
            )}
            {nextLesson && onOpenLesson && (
              <button
                type="button"
                className="fg-inst-pill"
                data-tone="amber"
                onClick={() => {
                  onClose();
                  onOpenLesson(nextLesson.id);
                }}
              >
                Open next ({day(nextLesson.date)} {nextLesson.time})
              </button>
            )}
          </div>
        )}

        {att && (
          <div className="fg-inst-daystats" aria-label="Attendance summary">
            <div className="fg-inst-daystat">
              <strong>{att.completed}</strong>
              <span>Completed</span>
            </div>
            <div className="fg-inst-daystat">
              <strong>{att.absent}</strong>
              <span>Absent</span>
            </div>
            <div className="fg-inst-daystat">
              <strong>{att.late}</strong>
              <span>Late</span>
            </div>
            <div className="fg-inst-daystat">
              <strong>{att.cancelled}</strong>
              <span>Cancelled</span>
            </div>
          </div>
        )}

        {(insight?.weakSkills?.length ?? 0) > 0 && (
          <Warning>
            Needs practice: {insight!.weakSkills.join(", ")}
          </Warning>
        )}

        <div className="fg-inst-skillbars">
          {Object.entries((insight?.latest ?? {}) as Record<string, number>).map(
            ([skill, val]) => (
              <div className="fg-inst-skillrow" key={skill}>
                <span>{skill}</span>
                <div className="fg-inst-bar">
                  <i
                    style={{ width: `${val * 20}%` }}
                    data-level={val <= 2 ? "low" : val >= 4 ? "high" : "mid"}
                  />
                </div>
                <b>{val}/5</b>
              </div>
            ),
          )}
        </div>

        <h3>Instructor handover history</h3>
        {history.length ? (
          history.map((l: Row) => (
            <article className="op-log" key={l.id}>
              <small>
                {day(l.date, true)} · {l.time} ·{" "}
                {find(s.instructors, l.instructorId)?.name}
              </small>
              <strong>{l.note}</strong>
              {l.scores && (
                <p>
                  {Object.entries(l.scores)
                    .map(([k, v]) => `${k} ${v}/5`)
                    .join(" · ")}
                </p>
              )}
            </article>
          ))
        ) : (
          <Empty>No lesson notes recorded yet.</Empty>
        )}
      </div>
    </Sheet>
  );
}

export function InstructorPortal({ view }: { view: string }) {
  const { s, me, post, go, notify, busy, error, theme, setTheme } = useDesk();
  const qc = useQueryClient();

  const [date, setDate] = useState<string>(s.today);
  const [month, setMonth] = useState<string>(String(s.today).slice(0, 7));
  const [dayFilter, setDayFilter] = useState<string>("all");
  const [learnerFilter, setLearnerFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [quickOpen, setQuickOpen] = useState(false);
  const [tripFilter, setTripFilter] = useState<"all" | "upcoming" | "due" | "done">(
    "all",
  );
  const [tripSearch, setTripSearch] = useState("");
  const [tripDate, setTripDate] = useState("");
  const [mapFlipped, setMapFlipped] = useState(false);
  const [breakdownReportOpen, setBreakdownReportOpen] = useState(false);
  const [breakdownVehicleId, setBreakdownVehicleId] = useState("");
  const [breakdownKind, setBreakdownKind] = useState("");
  const [breakdownDescription, setBreakdownDescription] = useState("");
  const [breakdownLocation, setBreakdownLocation] = useState("");
  const [breakdownGpsStatus, setBreakdownGpsStatus] = useState<
    "idle" | "fetching" | "locked" | "fallback"
  >("idle");
  const [breakdownUrgency, setBreakdownUrgency] = useState("critical");
  const [breakdownPhoto, setBreakdownPhoto] = useState("");
  const [breakdownPhotoError, setBreakdownPhotoError] = useState("");
  const [breakdownPhotoLoading, setBreakdownPhotoLoading] = useState(false);
  const [breakdownSubmittingState, setBreakdownSubmittingState] =
    useState(false);
  const breakdownSubmitting = useRef(false);
  const [leaveExpanded, setLeaveExpanded] = useState(false);
  const [payExpanded, setPayExpanded] = useState(false);
  const [confirmCancelLeaveId, setConfirmCancelLeaveId] = useState<
    number | null
  >(null);
  const [incStatusFilter, setIncStatusFilter] = useState("all");
  const [selectedLesson, setSelectedLesson] = useState<{
    id: number;
    incident?: boolean;
  } | null>(null);
  const [selectedLearnerId, setSelectedLearnerId] = useState<number | null>(
    null,
  );

  // Incident tab state
  const [incLessonId, setIncLessonId] = useState<string>("");
  const [incVehicleId, setIncVehicleId] = useState<string>(
    String(s.vehicles[0]?.id ?? ""),
  );
  const [incType, setIncType] = useState<"breakdown" | "safety" | "delay">(
    "breakdown",
  );
  const [incUrgency, setIncUrgency] = useState<
    "critical" | "high" | "medium" | "low"
  >("high");
  const [incReason, setIncReason] = useState("");
  const [incDescription, setIncDescription] = useState("");
  const [incLocation, setIncLocation] = useState("");

  // Leave request state
  const [leaveFrom, setLeaveFrom] = useState<string>(plus(s.today, 1));
  const [leaveTo, setLeaveTo] = useState<string>(plus(s.today, 1));
  const [leaveReason, setLeaveReason] = useState("");

  // Optional live GPS sharing for lesson-day learner map tracking
  const [sharingGps, setSharingGps] = useState(false);
  const [gpsLastSync, setGpsLastSync] = useState<string>("");
  const [gpsError, setGpsError] = useState<string>("");
  const watchRef = useRef<number | null>(null);
  const lastPingRef = useRef<number>(0);

  // Keep incVehicleId aligned with scoped instructor vehicles
  useEffect(() => {
    if (!s.vehicles.length) {
      if (incVehicleId) setIncVehicleId("");
      return;
    }
    if (!s.vehicles.some((v: Row) => String(v.id) === incVehicleId)) {
      setIncVehicleId(String(s.vehicles[0].id));
    }
  }, [s.vehicles, incVehicleId]);

  // Allow closing breakdown dialog with Escape when idle
  useEffect(() => {
    if (!breakdownReportOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy && !breakdownSubmittingState) {
        setBreakdownReportOpen(false);
        setBreakdownPhotoError("");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [breakdownReportOpen, busy, breakdownSubmittingState]);

  const openEmergencyBreakdown = () => {
    const preferred =
      spotlightLesson?.vehicleId ?? breakdownVehicles[0]?.id ?? "";
    if (preferred) setBreakdownVehicleId(String(preferred));
    setBreakdownUrgency("critical");
    setBreakdownPhotoError("");
    const fallbackAddr =
      (spotlightLesson?.pickup &&
        find(s.learners, spotlightLesson.learnerId)?.address) ||
      "FirstGear Academy, Pune";
    setBreakdownLocation(fallbackAddr);
    setBreakdownReportOpen(true);

    if (typeof navigator !== "undefined" && navigator.geolocation) {
      setBreakdownGpsStatus("fetching");
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setBreakdownLocation(
            `GPS ${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`,
          );
          setBreakdownGpsStatus("locked");
        },
        () => {
          setBreakdownGpsStatus("fallback");
        },
        { enableHighAccuracy: true, timeout: 6000, maximumAge: 15000 },
      );
    } else {
      setBreakdownGpsStatus("fallback");
    }
  };

  // Wire top-bar emergency breakdown icon (left of profile avatar)
  useEffect(() => {
    const handler = () => openEmergencyBreakdown();
    window.addEventListener("fg:instructor-breakdown", handler);
    return () => window.removeEventListener("fg:instructor-breakdown", handler);
  });

  const stopGpsShare = (notifyUser = false) => {
    if (watchRef.current !== null && typeof navigator !== "undefined") {
      navigator.geolocation?.clearWatch(watchRef.current);
      watchRef.current = null;
    }
    setSharingGps(false);
    setGpsLastSync("");
    void api("instructor/location", { sharing: false }).catch(() => null);
    if (notifyUser) notify("Live GPS sharing stopped");
  };

  const toggleGpsShare = () => {
    if (sharingGps) {
      stopGpsShare(true);
      return;
    }
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsError("Browser GPS is unavailable on this device");
      notify("Browser GPS is unavailable on this device");
      return;
    }
    setGpsError("");
    setSharingGps(true);
    lastPingRef.current = 0;
    const sendPos = (pos: GeolocationPosition) => {
      const now = Date.now();
      if (now - lastPingRef.current < 10000) return;
      lastPingRef.current = now;
      void api("instructor/location", {
        sharing: true,
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
      })
        .then(() => {
          setGpsError("");
          const t = new Date();
          setGpsLastSync(
            `${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`,
          );
        })
        .catch(() => {
          setGpsError("Could not sync GPS — retrying on next move");
        });
    };
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        sendPos(pos);
        notify("Sharing live GPS with today's learners");
      },
      () => {
        stopGpsShare(false);
        setGpsError("Location permission denied");
        notify("Location permission denied");
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
    watchRef.current = navigator.geolocation.watchPosition(
      sendPos,
      () => {
        setGpsError("GPS signal unavailable");
      },
      {
        enableHighAccuracy: true,
        maximumAge: 10000,
      },
    );
  };

  useEffect(() => {
    return () => {
      if (watchRef.current !== null && typeof navigator !== "undefined") {
        navigator.geolocation?.clearWatch(watchRef.current);
        watchRef.current = null;
        void api("instructor/location", { sharing: false }).catch(() => null);
      }
    };
  }, []);

  const dashboard = useQuery({
    queryKey: ["instructor-dashboard", me?.instructorId, date, month],
    queryFn: () =>
      api(
        `instructor/dashboard?date=${encodeURIComponent(date)}&month=${encodeURIComponent(month)}`,
      ),
    retry: false,
    refetchInterval: 60000,
  });

  const inboxQuery = useQuery({
    queryKey: ["instructor-inbox", me?.id],
    queryFn: () => api("notifications?inbox=1"),
    enabled: view === "inbox",
    refetchInterval: view === "inbox" ? 15000 : false,
  });

  const refreshAll = () => {
    void qc.invalidateQueries({ queryKey: ["instructor-dashboard"] });
  };

  const dash = dashboard.data;
  const myProfile =
    dash?.profile ??
    find(s.instructors, me.instructorId) ?? {
      start: "06:00",
      end: "13:00",
      rate: 0,
      name: me.name,
    };

  const firstName = String(myProfile.name || me.name || "Instructor").split(
    /\s+/,
  )[0];
  const initials = initialsOf(myProfile.name || me.name);

  const insightsByLearner = useMemo(() => {
    const map = new Map<number, Row>();
    for (const row of dash?.learnerInsights ?? []) map.set(row.learnerId, row);
    return map;
  }, [dash?.learnerInsights]);

  const openIncidentsCount = useMemo(
    () =>
      (dash?.incidents ?? []).filter((inc: Row) => inc.status === "open")
        .length,
    [dash?.incidents],
  );

  const openIncidentsByVehicle = useMemo(() => {
    const set = new Set<number>();
    for (const inc of dash?.incidents ?? []) {
      if (inc.status === "open") set.add(inc.vehicleId);
    }
    return set;
  }, [dash?.incidents]);

  const myLessons = useMemo(
    () =>
      (s.lessons as Row[])
        .filter((l) => l.instructorId === me.instructorId)
        .sort(sortLessons),
    [s.lessons, me.instructorId],
  );

  const breakdownVehicles = useMemo(() => {
    const usedVehicleIds = new Set(myLessons.filter((lesson) => lesson.status === "scheduled").map((lesson) => lesson.vehicleId));
    for (const assignment of (s.vehicleAssignments ?? []) as Row[]) {
      if (assignment.instructorId === me.instructorId && !assignment.endDate)
        usedVehicleIds.add(assignment.vehicleId);
    }
    return (s.vehicles as Row[]).filter(
      (vehicle) => usedVehicleIds.has(vehicle.id) && vehicle.active !== false && vehicle.status !== "retired",
    );
  }, [s.vehicles, s.vehicleAssignments, myLessons, me.instructorId]);

  const dayLessons = useMemo(
    () => myLessons.filter((l) => l.date === date),
    [myLessons, date],
  );

  const todayLessonsAll = useMemo(
    () => myLessons.filter((l) => l.date === s.today),
    [myLessons, s.today],
  );
  const completedTodayCount = useMemo(
    () => todayLessonsAll.filter((l) => l.status === "completed").length,
    [todayLessonsAll],
  );

  const nowMs = Date.parse(s.today + "T" + s.now + "Z");
  const filteredDayLessons = dayLessons.filter((l) => {
    const lessonMs = Date.parse(l.date + "T" + l.time + "Z");
    if (dayFilter === "due")
      return l.status === "scheduled" && lessonMs <= nowMs;
    if (dayFilter === "upcoming")
      return l.status === "scheduled" && lessonMs > nowMs;
    if (dayFilter === "done")
      return ["completed", "absent", "late", "cancelled"].includes(l.status);
    return true;
  });

  const dueLesson = useMemo(
    () =>
      myLessons.find(
        (l) =>
          l.status === "scheduled" &&
          l.kind !== "test" &&
          Date.parse(l.date + "T" + l.time + "Z") <= nowMs,
      ),
    [myLessons, nowMs],
  );

  const spotlightLesson =
    dueLesson ??
    dayLessons.find((l) => l.status === "scheduled") ??
    myLessons.find((l) => l.status === "scheduled") ??
    dayLessons[0];

  const upcomingTrips = useMemo(
    () => myLessons.filter((l) => l.status === "scheduled"),
    [myLessons],
  );

  const pastTrips = useMemo(
    () =>
      myLessons
        .filter((l) => l.status !== "scheduled")
        .sort((a, b) => sortLessons(b, a)),
    [myLessons],
  );

  const homeBookings = useMemo(() => {
    const ordered = [...myLessons]
      .filter((l) => l.status === "scheduled" || l.date === s.today)
      .sort(
        (a, b) =>
          Number(b.status === "scheduled") - Number(a.status === "scheduled") ||
          sortLessons(a, b),
      );
    return ordered.slice(0, 2);
  }, [myLessons, s.today]);

  const learnerLocationQuery = useQuery({
    queryKey: ["instructor-learner-location", spotlightLesson?.id],
    queryFn: () =>
      api(`instructor/learner-location?lessonId=${spotlightLesson!.id}`),
    enabled:
      !!spotlightLesson &&
      spotlightLesson.status === "scheduled" &&
      spotlightLesson.date === s.today,
    refetchInterval: mapFlipped ? 10000 : 30000,
  });

  const learnerLive = learnerLocationQuery.data?.live;
  const learnerCoords: [number, number] | null =
    typeof learnerLive?.lat === "number" &&
    typeof learnerLive?.lng === "number"
      ? [learnerLive.lat, learnerLive.lng]
      : null;

  const activeLessonObj = selectedLesson
    ? myLessons.find((l) => l.id === selectedLesson.id) ??
      (s.lessons as Row[]).find((l) => l.id === selectedLesson.id)
    : undefined;

  const activeLearnerObj = selectedLearnerId
    ? find(s.learners, selectedLearnerId)
    : undefined;

  const leaveConflicts = useMemo(
    () =>
      myLessons.filter(
        (l) =>
          l.status === "scheduled" && l.date >= leaveFrom && l.date <= leaveTo,
      ),
    [myLessons, leaveFrom, leaveTo],
  );

  const submitStandaloneIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!incReason.trim()) return;
    if (!incLessonId && !incVehicleId) {
      notify("Select a lesson or assigned vehicle first");
      return;
    }
    const payload: Row = {
      type: incType,
      severity:
        incType === "delay" && !["critical", "high"].includes(incUrgency)
          ? "normal"
          : "urgent",
      urgency: incUrgency,
      reason: incReason.trim(),
      description: incDescription.trim(),
      location: incLocation.trim(),
    };
    if (incLessonId) payload.lessonId = +incLessonId;
    else if (incVehicleId) payload.vehicleId = +incVehicleId;

    const res = await post(
      "instructor/incidents",
      payload,
      "Incident alert pushed to Admin rescue queue",
    );
    if (res) {
      setIncReason("");
      setIncDescription("");
      setIncLocation("");
      refreshAll();
    }
  };

  const closeBreakdownModal = () => {
    setBreakdownReportOpen(false);
    setBreakdownPhotoError("");
  };

  const submitBreakdownReport = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy || breakdownSubmitting.current) return;
    const targetVehicleId =
      breakdownVehicleId ||
      String(spotlightLesson?.vehicleId ?? breakdownVehicles[0]?.id ?? "");
    if (!targetVehicleId) return;
    breakdownSubmitting.current = true;
    setBreakdownSubmittingState(true);
    try {
      const result = await post(
        "instructor/incidents",
        {
          type: "breakdown",
          vehicleId: Number(targetVehicleId),
          severity: ["critical", "high"].includes(breakdownUrgency)
            ? "urgent"
            : "normal",
          urgency: breakdownUrgency,
          reason: breakdownKind.trim() || "Emergency breakdown",
          description:
            breakdownDescription.trim() ||
            `Quick emergency alert sent by ${myProfile.name} on ${s.today} at ${s.now} IST.`,
          location: breakdownLocation.trim() || "FirstGear Academy, Pune",
          attachment: breakdownPhoto || undefined,
        },
        "Emergency breakdown sent to Office & Admin",
      );
      if (!result) return;
      setBreakdownReportOpen(false);
      setBreakdownKind("");
      setBreakdownDescription("");
      setBreakdownLocation("");
      setBreakdownUrgency("critical");
      setBreakdownPhoto("");
      setBreakdownPhotoError("");
      setBreakdownPhotoLoading(false);
      setBreakdownGpsStatus("idle");
      refreshAll();
    } finally {
      breakdownSubmitting.current = false;
      setBreakdownSubmittingState(false);
    }
  };

  const submitLeaveRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveReason.trim()) return;
    const res = await post(
      "instructor/leave-request",
      { from: leaveFrom, to: leaveTo, reason: leaveReason.trim() },
      "Leave request sent to Office",
    );
    if (res) {
      setLeaveReason("");
      setLeaveExpanded(false);
      refreshAll();
    }
  };

  const cancelLeaveRequest = async (id: number) => {
    const res = await post(
      `instructor/leave-request/${id}/cancel`,
      {},
      "Leave request withdrawn",
    );
    if (res) {
      setConfirmCancelLeaveId(null);
      refreshAll();
    }
  };

  const copyPayStatement = () => {
    const lines = [
      `FirstGear Pay Statement · ${myProfile.name} · ${monthLabel(month)}`,
      `Rate: ${rupee(myProfile.rate)}/hr`,
      `Lessons done: ${dash?.monthSummary?.completedCount ?? 0} | Late paid: ${dash?.monthSummary?.lateCount ?? 0} | Absent: ${dash?.monthSummary?.absentCount ?? 0}`,
      `Hours taught: ${monthlyHours} h`,
      `Total est. pay: ${rupee(dash?.monthSummary?.pay ?? 0)}`,
    ];
    void navigator.clipboard?.writeText(lines.join("\n"));
    notify("Pay statement copied");
  };

  const shiftStartPct = ((mins(myProfile.start) - 360) / 840) * 100;
  const shiftWidthPct =
    ((mins(myProfile.end) - mins(myProfile.start)) / 840) * 100;
  const nowPct = Math.max(0, Math.min(100, ((mins(s.now) - 360) / 840) * 100));

  const pendingCount =
    dash?.daySummary?.pendingAssessmentCount ??
    myLessons.filter(
      (l) =>
        l.status === "scheduled" &&
        l.kind !== "test" &&
        Date.parse(l.date + "T" + l.time + "Z") <= nowMs,
    ).length;

  const monthlyTargetHours = Math.max(
    1,
    Math.round(((mins(myProfile.end) - mins(myProfile.start)) / 60) * 20),
  );
  const monthlyHours = Number(dash?.monthSummary?.hours ?? 0);
  const monthlyPct = Math.min(
    100,
    Math.round((monthlyHours / monthlyTargetHours) * 100),
  );

  const nextLessonByLearner = useMemo(() => {
    const map = new Map<number, Row>();
    for (const l of myLessons) {
      if (l.status === "scheduled" && !map.has(l.learnerId)) {
        map.set(l.learnerId, l);
      }
    }
    return map;
  }, [myLessons]);

  const learnerCounts = useMemo(() => {
    const all = s.learners as Row[];
    return {
      all: all.length,
      mine: all.filter((l) => !!insightsByLearner.get(l.id)?.assignedToMe)
        .length,
      focus: all.filter(
        (l) => (insightsByLearner.get(l.id)?.weakSkills?.length ?? 0) > 0,
      ).length,
      ready: all.filter((l) => !!l.ready).length,
    };
  }, [s.learners, insightsByLearner]);

  const filteredIncidents = useMemo(() => {
    const list = (dash?.incidents ?? []) as Row[];
    if (incStatusFilter === "open")
      return list.filter((i) => i.status === "open");
    if (incStatusFilter === "active")
      return list.filter((i) =>
        ["acknowledged", "recovery_assigned", "under_repair"].includes(
          i.status,
        ),
      );
    if (incStatusFilter === "resolved")
      return list.filter((i) => i.status === "resolved");
    return list;
  }, [dash?.incidents, incStatusFilter]);

  const learnerRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (s.learners as Row[])
      .map((l) => ({
        learner: l,
        insight: insightsByLearner.get(l.id),
      }))
      .filter(({ learner, insight }) => {
        if (q && !learner.name.toLowerCase().includes(q)) return false;
        if (learnerFilter === "mine") return !!insight?.assignedToMe;
        if (learnerFilter === "focus")
          return (insight?.weakSkills?.length ?? 0) > 0;
        if (learnerFilter === "ready") return !!learner.ready;
        return true;
      })
      .sort(
        (a, b) =>
          Number(!!b.insight?.hasScheduledWithMe) -
            Number(!!a.insight?.hasScheduledWithMe) ||
          (b.insight?.weakSkills?.length ?? 0) -
            (a.insight?.weakSkills?.length ?? 0),
      );
  }, [s.learners, insightsByLearner, search, learnerFilter]);

  const activeTab = ["trips", "learners", "inbox", "incidents", "shift"].includes(
    view,
  )
    ? view
    : "schedule";

  const renderLessonCard = (l: Row, showDate = false) => {
    const learner = find(s.learners, l.learnerId);
    const vehicle = find(s.vehicles, l.vehicleId);
    const insight = insightsByLearner.get(l.learnerId);
    const lessonMs = Date.parse(l.date + "T" + l.time + "Z");
    const isDue =
      l.status === "scheduled" && l.kind !== "test" && lessonMs <= nowMs;
    const vehAlert =
      vehicle &&
      (vehicle.status !== "operational" ||
        openIncidentsByVehicle.has(vehicle.id));
    return (
      <article
        className="fg-inst-card"
        data-status={l.status}
        data-urgent={isDue || !!vehAlert}
        key={l.id}
      >
        <div className="fg-inst-card-top">
          <span
            className="fg-inst-cat"
            data-tone={
              vehAlert
                ? "ember"
                : l.status === "completed"
                  ? "green"
                  : undefined
            }
          >
            {showDate ? `${day(l.date)} · ` : ""}
            {words(l.kind)} · {vehicle?.name ?? "Vehicle"}
          </span>
          <span
            className="fg-inst-pill"
            data-tone={
              isDue
                ? "amber"
                : l.status === "completed"
                  ? "green"
                  : undefined
            }
          >
            {words(l.status)}
          </span>
        </div>

        <LinkRow
          onClick={() => setSelectedLesson({ id: l.id })}
          sub={
            <>
              {l.time} – {clockStr(mins(l.time) + l.minutes)} ({l.minutes}m)
              {l.pickup && learner?.address && <> · {learner.address}</>}
            </>
          }
        >
          {learner?.name}
        </LinkRow>

        <div className="fg-inst-badges">
          {(insight?.totalCount ?? 0) > 0 && (
            <span className="fg-inst-pill" data-tone="amber">
              Lesson {insight!.doneCount} / {insight!.totalCount}
            </span>
          )}
          {l.pickup && (
            <span className="fg-inst-pill">Pick-up +{s.config.buffer}m</span>
          )}
          {l.woman !== "any" && (
            <span className="fg-inst-pill" data-tone="green">
              <UserCheck size={12} /> Woman {l.woman}
            </span>
          )}
          {vehAlert && (
            <span className="fg-inst-pill" data-tone="ember">
              <AlertTriangle size={12} /> Vehicle alert
            </span>
          )}
        </div>

        {insight?.latestNote && (
          <div className="fg-inst-handover">
            <strong>Handover ({insight.latestNote.instructorName}):</strong>
            <span>{insight.latestNote.note}</span>
            {(insight?.weakSkills?.length ?? 0) > 0 && (
              <span className="op-alert">
                Drill today: {insight!.weakSkills.join(", ")}
              </span>
            )}
          </div>
        )}

        <div className="fg-inst-card-actions">
          <button
            type="button"
            className={isDue ? "op-hot" : ""}
            onClick={() => setSelectedLesson({ id: l.id })}
          >
            {isDue
              ? "Grade & attendance"
              : l.status === "scheduled"
                ? "View / manage"
                : "View summary"}
          </button>
          {l.status === "scheduled" && (insight?.phone || learner?.phone) && (
            <a
              className="fg-inst-contact-link"
              href={`tel:${String(insight?.phone || learner?.phone).replace(/[^\d+]/g, "")}`}
            >
              <Phone size={12} /> Call
            </a>
          )}
          {l.status === "scheduled" && (
            <button
              type="button"
              onClick={() => setSelectedLesson({ id: l.id, incident: true })}
            >
              <AlertTriangle size={14} /> Report issue
            </button>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="fg-inst">
      {dashboard.isError && <Warning>{dashboard.error.message}</Warning>}

      {/* ===================== TAB 1: HOME / MY SHIFT (CENTER MOCKUP) ===================== */}
      {activeTab === "schedule" && (
        <>
          <header className="fg-inst-hero">
            <div>
              <h1>
                {greetingOf(s.now)},
                <br />
                {firstName}
              </h1>
            </div>
            <button
              type="button"
              className="fg-inst-avatar-btn"
              aria-label="Open profile & pay"
              onClick={() => go("shift")}
            >
              <span className="fg-inst-avatar">{initials}</span>
            </button>
          </header>

          <div className="fg-inst-home-grid">
            <div style={{ display: "grid", gap: 14 }}>
              {/* 3D Flip Card: Tactile Lesson Details <-> Live Leaflet Route Map */}
              <div>
                <div className="fg-t-section-label">
                  <span>{mapFlipped ? "Live map" : "Today’s trip"}</span>
                  <small>
                    {spotlightLesson
                      ? day(spotlightLesson.date)
                      : "Pune · Shift"}
                  </small>
                </div>

                <section
                  className="fg-inst-ticket-flip"
                  data-flipped={mapFlipped}
                  aria-label="Today's trip details and map"
                >
                  <div className="fg-inst-flip-inner">
                    {/* Front Face: Brushed Matte-Asphalt Details Card (non-wireframe) */}
                    <div
                      className="fg-inst-detail-card fg-inst-flip-face fg-inst-flip-front"
                      aria-hidden={mapFlipped}
                    >
                      <div className="fg-inst-detail-top">
                        <div>
                          <span className="fg-inst-detail-kicker">
                            {spotlightLesson
                              ? dueLesson && spotlightLesson.id === dueLesson.id
                                ? "Ready to grade now"
                                : "Next scheduled ride"
                              : "All clear today"}
                          </span>
                          <h2 className="fg-inst-detail-title">
                            {spotlightLesson
                              ? find(s.learners, spotlightLesson.learnerId)
                                  ?.name ?? "Scheduled lesson"
                              : "FirstGear Academy"}
                          </h2>
                          <p className="fg-inst-detail-sub">
                            {spotlightLesson
                              ? spotlightLesson.pickup &&
                                find(s.learners, spotlightLesson.learnerId)
                                  ?.address
                                ? `Academy → ${find(s.learners, spotlightLesson.learnerId)?.address}`
                                : `FirstGear Academy · ${find(s.vehicles, spotlightLesson.vehicleId)?.name ?? "Vehicle"}`
                              : `Shift ${myProfile.start}–${myProfile.end} · No pending lessons`}
                          </p>
                        </div>
                        <button
                          type="button"
                          className="fg-inst-detail-pin"
                          aria-pressed={sharingGps}
                          aria-label={
                            sharingGps
                              ? "Stop sharing live GPS"
                              : "Share live GPS"
                          }
                          title={
                            sharingGps
                              ? "Live GPS active · Click to stop"
                              : "Click to share live GPS"
                          }
                          tabIndex={mapFlipped ? -1 : 0}
                          onClick={toggleGpsShare}
                        >
                          <LocateFixed size={18} />
                        </button>
                      </div>

                      {(sharingGps || gpsError) && (
                        <div className="fg-inst-gps-note" data-error={!!gpsError}>
                          {gpsError
                            ? gpsError
                            : `Live GPS on${gpsLastSync ? ` · Synced ${gpsLastSync}` : ""}`}
                        </div>
                      )}

                      <div className="fg-inst-detail-meta">
                        {spotlightLesson ? (
                          <>
                            <span>
                              {day(spotlightLesson.date)} ·{" "}
                              {spotlightLesson.time}
                            </span>
                            <span>
                              {find(s.vehicles, spotlightLesson.vehicleId)
                                ?.name ?? "Vehicle"}
                            </span>
                            <span>{words(spotlightLesson.kind)}</span>
                          </>
                        ) : (
                          <span>
                            Shift {myProfile.start}–{myProfile.end}
                          </span>
                        )}
                      </div>

                      <div className="fg-inst-route-rail" aria-hidden="true">
                        <i className="fg-inst-route-dot start" />
                        <span className="fg-inst-route-line" />
                        <i className="fg-inst-route-dot end" />
                      </div>

                      <div className="fg-inst-detail-actions">
                        {spotlightLesson && (
                          <button
                            type="button"
                            className="fg-inst-detail-cta"
                            tabIndex={mapFlipped ? -1 : 0}
                            onClick={() =>
                              setSelectedLesson({ id: spotlightLesson.id })
                            }
                          >
                            {dueLesson && spotlightLesson.id === dueLesson.id
                              ? "Grade now"
                              : "Confirm"}{" "}
                            <ArrowRight size={15} />
                          </button>
                        )}
                        <button
                          type="button"
                          className="fg-inst-detail-link"
                          aria-expanded={mapFlipped}
                          tabIndex={mapFlipped ? -1 : 0}
                          onClick={() => setMapFlipped(true)}
                        >
                          <LocateFixed size={14} /> View map
                        </button>
                      </div>
                    </div>

                    {/* Back Face: Live Route Map inside same footprint */}
                    <div
                      className="fg-inst-detail-card fg-inst-flip-face fg-inst-flip-back"
                      aria-hidden={!mapFlipped}
                    >
                      <div className="fg-inst-flip-map-body">
                        {mapFlipped && (
                          <LiveRouteMap
                            kicker={
                              spotlightLesson
                                ? dueLesson &&
                                  spotlightLesson.id === dueLesson.id
                                  ? "Ready to grade now"
                                  : "Next scheduled ride"
                                : "All clear today"
                            }
                            title={
                              spotlightLesson
                                ? find(s.learners, spotlightLesson.learnerId)
                                    ?.name ?? "Scheduled lesson"
                                : "FirstGear Academy, Pune"
                            }
                            subtitle={
                              spotlightLesson
                                ? spotlightLesson.pickup &&
                                  find(s.learners, spotlightLesson.learnerId)
                                    ?.address
                                  ? `Academy → ${find(s.learners, spotlightLesson.learnerId)?.address}`
                                  : `FirstGear Academy · ${find(s.vehicles, spotlightLesson.vehicleId)?.name ?? "Vehicle"}`
                                : `Shift ${myProfile.start}–${myProfile.end}`
                            }
                            destinationAddress={
                              spotlightLesson && spotlightLesson.pickup
                                ? find(s.learners, spotlightLesson.learnerId)
                                    ?.address
                                : "Kothrud, Pune"
                            }
                            destinationLabel={
                              spotlightLesson
                                ? find(s.learners, spotlightLesson.learnerId)
                                    ?.name || "Learner"
                                : "FirstGear Academy"
                            }
                            destinationCoords={learnerCoords}
                            destinationLive={!!learnerCoords}
                            originLabel="Your location"
                            metaText={
                              spotlightLesson
                                ? `${spotlightLesson.time} · ${find(s.vehicles, spotlightLesson.vehicleId)?.name ?? "Vehicle"}`
                                : `Shift ${myProfile.start}–${myProfile.end}`
                            }
                            ariaLabel="Today's trip live map"
                          />
                        )}
                      </div>
                      <div className="fg-inst-detail-actions">
                        <button
                          type="button"
                          className="fg-inst-detail-cta"
                          tabIndex={mapFlipped ? 0 : -1}
                          onClick={() => setMapFlipped(false)}
                        >
                          Back to details
                        </button>
                        <small className="fg-inst-gps-note">
                          {sharingGps
                            ? "Live GPS broadcast active."
                            : "Approximate route preview."}
                        </small>
                      </div>
                    </div>
                  </div>
                </section>
              </div>

              {/* Vibrant Orange Primary Action Banner ("Manage ride") */}
              <button
                type="button"
                className="fg-inst-cta"
                onClick={() => {
                  if (dueLesson) setSelectedLesson({ id: dueLesson.id });
                  else if (spotlightLesson)
                    setSelectedLesson({ id: spotlightLesson.id });
                  else go("incidents");
                }}
              >
                <span className="fg-inst-cta-copy">
                  <strong>Manage ride</strong>
                  <small>
                    {dueLesson
                      ? `${pendingCount} lesson(s) ready for attendance & skills`
                      : spotlightLesson
                        ? `Next: ${find(s.learners, spotlightLesson.learnerId)?.name ?? "Lesson"} · ${spotlightLesson.time}`
                        : "Report breakdown or manage your shift"}
                  </small>
                </span>
                <span className="fg-inst-cta-circle">
                  <ArrowRight size={19} />
                </span>
              </button>

              {/* Split Light / Dark KPI Cards */}
              <div className="fg-inst-kpis">
                <div className="fg-inst-kpi">
                  <strong>{completedTodayCount}</strong>
                  <span>Rides taken today</span>
                  <small>
                    {todayLessonsAll.length} scheduled today
                  </small>
                </div>
                <div className="fg-inst-kpi" data-dark="true">
                  <strong>
                    <Star size={19} fill="currentColor" color="currentColor" />
                    {rupee(dash?.monthSummary?.pay ?? 0)}
                  </strong>
                  <span>
                    {monthlyHours} h · {monthLabel(month)} pay
                  </span>
                </div>
              </div>
            </div>

            <div style={{ display: "grid", gap: 14 }}>
              <DateStrip date={date} set={setDate} />

              <section className="fg-inst-shiftbar" aria-label="Shift timeline">
                <div className="fg-inst-shiftbar-head">
                  <span>
                    Shift window ·{" "}
                    <strong>
                      {myProfile.start} – {myProfile.end}
                    </strong>
                  </span>
                  <span>{dayLessons.length} slot(s)</span>
                </div>
                <div className="fg-inst-track">
                  <div
                    className="fg-inst-window"
                    style={{
                      left: `${shiftStartPct}%`,
                      width: `${shiftWidthPct}%`,
                    }}
                  />
                  {date === s.today && (
                    <div
                      className="fg-inst-now"
                      style={{ left: `${nowPct}%` }}
                      title={`Current IST time: ${s.now}`}
                    />
                  )}
                  {dayLessons.map((l) => {
                    const startM =
                      mins(l.time) - (l.pickup ? s.config.buffer : 0);
                    const durM = l.minutes + (l.pickup ? s.config.buffer : 0);
                    const left = Math.max(0, ((startM - 360) / 840) * 100);
                    const width = Math.max(3, (durM / 840) * 100);
                    return (
                      <button
                        key={l.id}
                        type="button"
                        className="fg-inst-slot"
                        data-status={l.status}
                        style={{ left: `${left}%`, width: `${width}%` }}
                        title={`${l.time} · ${find(s.learners, l.learnerId)?.name}`}
                        onClick={() => setSelectedLesson({ id: l.id })}
                      >
                        {l.time}
                      </button>
                    );
                  })}
                </div>
                <div className="fg-inst-ticks">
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

              <section
                className="fg-inst-upcoming-box"
                aria-label="Upcoming bookings"
              >
                <div className="fg-inst-card-top">
                  <h3>Upcoming bookings</h3>
                  <button
                    type="button"
                    className="fg-inst-pill"
                    onClick={() => go("trips")}
                  >
                    View all trips <ArrowRight size={12} />
                  </button>
                </div>
                {homeBookings.length ? (
                  <div className="fg-inst-cardlist">
                    {homeBookings.map((l) => {
                      const learner = find(s.learners, l.learnerId);
                      const vehicle = find(s.vehicles, l.vehicleId);
                      const lessonMs = Date.parse(l.date + "T" + l.time + "Z");
                      const isDue =
                        l.status === "scheduled" &&
                        l.kind !== "test" &&
                        lessonMs <= nowMs;
                      return (
                        <article
                          className="fg-inst-card is-compact"
                          data-status={l.status}
                          data-urgent={isDue}
                          key={l.id}
                        >
                          <LinkRow
                            onClick={() => setSelectedLesson({ id: l.id })}
                            sub={`${day(l.date)} · ${l.time} – ${clockStr(mins(l.time) + l.minutes)} · ${vehicle?.name ?? "Vehicle"}`}
                            extra={isDue ? "Due" : words(l.status)}
                          >
                            {learner?.name}
                          </LinkRow>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <Empty>No upcoming bookings right now.</Empty>
                )}
              </section>
            </div>
          </div>
        </>
      )}

      {/* ===================== TAB 1B: MY TRIPS (DEDICATED PAGE, UPCOMING FIRST) ===================== */}
      {activeTab === "trips" && (() => {
        const q = tripSearch.trim().toLowerCase();
        const matchesTrip = (l: Row) => {
          if (tripDate && l.date !== tripDate) return false;
          if (!q) return true;
          const learnerName = (find(s.learners, l.learnerId)?.name ?? "").toLowerCase();
          const vehicleName = (find(s.vehicles, l.vehicleId)?.name ?? "").toLowerCase();
          return learnerName.includes(q) || vehicleName.includes(q);
        };
        const isDueTrip = (l: Row) =>
          l.status === "scheduled" &&
          l.kind !== "test" &&
          Date.parse(l.date + "T" + l.time + "Z") <= nowMs;
        const dueFiltered = upcomingTrips.filter(
          (l) => matchesTrip(l) && isDueTrip(l),
        );
        const upcomingFiltered = upcomingTrips.filter((l) => {
          if (!matchesTrip(l)) return false;
          if (tripFilter === "due") return isDueTrip(l);
          return true;
        });
        const pastFiltered = pastTrips.filter(matchesTrip);
        const hasTripFilter = Boolean(q || tripDate || tripFilter !== "all");
        const clearTripFilters = () => {
          setTripSearch("");
          setTripDate("");
          setTripFilter("all");
        };
        return (
          <>
            <header className="fg-inst-hero">
              <div>
                <h1>My Trips</h1>
                <p className="fg-inst-sub">
                  {upcomingTrips.length} upcoming · {pastTrips.length} past
                </p>
              </div>
              <button
                type="button"
                className="fg-inst-avatar-btn"
                aria-label="Open profile & pay"
                onClick={() => go("shift")}
              >
                <span className="fg-inst-avatar">{initials}</span>
              </button>
            </header>

            <div className="op-bar">
              <div className="op-tabs" role="group" aria-label="Filter trips">
                {(
                  [
                    ["all", `All (${myLessons.length})`],
                    ["upcoming", `Upcoming (${upcomingTrips.length})`],
                    ["due", `Due (${dueFiltered.length})`],
                    ["done", `Past (${pastTrips.length})`],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    aria-pressed={tripFilter === val}
                    onClick={() => setTripFilter(val)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <input
                  type="search"
                  aria-label="Search trips by learner or vehicle"
                  placeholder="Search learner or vehicle…"
                  value={tripSearch}
                  onChange={(e) => setTripSearch(e.target.value)}
                />
                <input
                  aria-label="Filter trips by date"
                  type="date"
                  value={tripDate}
                  onChange={(e) => setTripDate(e.target.value)}
                />
                {tripDate && (
                  <button
                    type="button"
                    className="fg-inst-today-btn"
                    onClick={() => setTripDate("")}
                  >
                    All dates
                  </button>
                )}
              </div>
            </div>

            {tripFilter !== "done" && (
              <>
                <h3>Upcoming ({upcomingFiltered.length})</h3>
                {upcomingFiltered.length ? (
                  <div className="fg-inst-cardlist">
                    {upcomingFiltered.map((l) => renderLessonCard(l, true))}
                  </div>
                ) : (
                  <Empty>
                    No upcoming trips match these filters.
                    {hasTripFilter && (
                      <button
                        type="button"
                        className="fg-inst-pill"
                        style={{ marginLeft: 10 }}
                        onClick={clearTripFilters}
                      >
                        Clear filters
                      </button>
                    )}
                  </Empty>
                )}
              </>
            )}

            {tripFilter !== "upcoming" && tripFilter !== "due" && (
              <>
                <h3>Past &amp; completed ({pastFiltered.length})</h3>
                {pastFiltered.length ? (
                  <div className="fg-inst-cardlist">
                    {pastFiltered.map((l) => renderLessonCard(l, true))}
                  </div>
                ) : (
                  <Empty>
                    No past trips match these filters.
                    {hasTripFilter && (
                      <button
                        type="button"
                        className="fg-inst-pill"
                        style={{ marginLeft: 10 }}
                        onClick={clearTripFilters}
                      >
                        Clear filters
                      </button>
                    )}
                  </Empty>
                )}
              </>
            )}
          </>
        );
      })()}

      {/* ===================== TAB 1C: INBOX (RECEIVED NOTIFICATIONS ONLY) ===================== */}
      {activeTab === "inbox" && (
        <>
          <header className="fg-inst-hero">
            <div>
              <h1>Inbox</h1>
              <p className="fg-inst-sub">
                {(inboxQuery.data?.notifications ?? []).length} received notification(s)
              </p>
            </div>
            <button
              type="button"
              className="fg-inst-avatar-btn"
              aria-label="Open profile & pay"
              onClick={() => go("shift")}
            >
              <span className="fg-inst-avatar">{initials}</span>
            </button>
          </header>

          {inboxQuery.isLoading ? (
            <Empty>Loading inbox…</Empty>
          ) : (inboxQuery.data?.notifications ?? []).length ? (
            <div className="fg-inst-cardlist">
              {(inboxQuery.data.notifications as Row[]).map((n) => (
                <article
                  className="fg-inst-card"
                  data-urgent={!!n.urgent}
                  key={n.id}
                >
                  <div className="fg-inst-card-top">
                    <span
                      className="fg-inst-cat"
                      data-tone={n.urgent ? "ember" : "amber"}
                    >
                      {words(n.category || "general")}
                    </span>
                    <span className="fg-inst-pill">
                      {day(n.date)} · {n.time}
                    </span>
                  </div>
                  <p style={{ margin: 0, color: "var(--t-ink)", fontSize: 14 }}>
                    {n.message}
                  </p>
                  {n.lessonId && (
                    <div className="fg-inst-card-actions">
                      <button
                        type="button"
                        onClick={() => setSelectedLesson({ id: n.lessonId })}
                      >
                        Open lesson
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <Empty>
              No incoming notifications yet. Alerts you send yourself are kept in Incidents.
            </Empty>
          )}
        </>
      )}

      {/* ===================== TAB 2: MY LEARNERS (RIGHT "MY TRIPS" MOCKUP) ===================== */}
      {activeTab === "learners" && (
        <>
          <header className="fg-inst-hero">
            <div>
              <h1>My Learners</h1>
              <p className="fg-inst-sub">
                {learnerRows.length} learners total
              </p>
            </div>
            <button
              type="button"
              className="fg-inst-avatar-btn"
              aria-label="Open profile & pay"
              onClick={() => go("shift")}
            >
              <span className="fg-inst-avatar">{initials}</span>
            </button>
          </header>

          <div className="op-bar">
            <div className="op-tabs" role="group" aria-label="Filter learners">
              {(
                [
                  ["all", `All (${learnerCounts.all})`],
                  ["mine", `Mine (${learnerCounts.mine})`],
                  ["focus", `Focus (${learnerCounts.focus})`],
                  ["ready", `Ready (${learnerCounts.ready})`],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  aria-pressed={learnerFilter === val}
                  onClick={() => setLearnerFilter(val)}
                >
                  {label}
                </button>
              ))}
            </div>
            <input
              type="search"
              aria-label="Search learners"
              placeholder="Search learner name"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {learnerRows.length ? (
            <div className="fg-inst-matrix">
              {learnerRows.map(({ learner, insight }) => {
                const course = find(s.courses, learner.courseId);
                const avg = insight?.averageScore;
                const nextLes = nextLessonByLearner.get(learner.id);
                const hasWeak = (insight?.weakSkills?.length ?? 0) > 0;
                const readyLabel = learner.ready
                  ? hasWeak
                    ? "Quiz ready"
                    : "Test ready"
                  : null;
                const stageTitle =
                  STAGE_GROUPS[
                    Math.max(
                      0,
                      Math.min(
                        STAGE_GROUPS.length - 1,
                        (insight?.estimatedStage ?? 1) - 1,
                      ),
                    )
                  ]?.title ?? "Stage 1 · Basic";
                return (
                  <article className="fg-inst-learner" key={learner.id}>
                    <div className="fg-inst-card-top">
                      <div>
                        <span
                          className="fg-inst-cat"
                          data-tone={readyLabel ? "green" : undefined}
                        >
                          {course?.name} · {readyLabel ?? stageTitle}
                        </span>
                        <h3 style={{ margin: "4px 0 2px" }}>{learner.name}</h3>
                        <small style={{ margin: 0 }}>
                          {(insight?.totalCount ?? 0) > 0
                            ? `${insight!.doneCount} / ${insight!.totalCount} lessons · ${learner.stage}`
                            : learner.stage}
                        </small>
                      </div>
                      <span className="fg-inst-learner-score">
                        {avg !== null && avg !== undefined ? `${avg}/5` : "—"}
                      </span>
                    </div>

                    {nextLes && (
                      <div className="fg-inst-badges">
                        <button
                          type="button"
                          className="fg-inst-pill"
                          data-tone="amber"
                          onClick={() => setSelectedLesson({ id: nextLes.id })}
                        >
                          Next: {day(nextLes.date)} {nextLes.time}
                        </button>
                      </div>
                    )}

                    <div className="fg-inst-skillbars">
                      {CORE_MATRIX_SKILLS.filter(
                        (sk) =>
                          learner.courseId !== 1 ||
                          !/clutch|gear|reverse/i.test(sk),
                      ).map((sk) => {
                        const val = insight?.latest?.[sk];
                        return (
                          <div className="fg-inst-skillrow" key={sk}>
                            <span>{sk}</span>
                            <div className="fg-inst-bar">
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

                    {(insight?.weakSkills?.length ?? 0) > 0 && (
                      <div className="fg-inst-badges">
                        <span className="fg-inst-pill" data-tone="ember">
                          <Sparkles size={12} /> Needs focus:{" "}
                          {insight!.weakSkills.join(", ")}
                        </span>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setSelectedLearnerId(learner.id)}
                    >
                      View handover history <ChevronRight size={15} />
                    </button>
                  </article>
                );
              })}
            </div>
          ) : (
            <Empty>No matching learners.</Empty>
          )}
        </>
      )}

      {/* ===================== TAB 3: INCIDENTS / ALERTS ===================== */}
      {activeTab === "incidents" && (
        <>
          <header className="fg-inst-hero">
            <div>
              <h1>Alerts</h1>
              <p className="fg-inst-sub">
                {dash?.incidents?.length ?? 0} submitted ·{" "}
                {openIncidentsCount} open
              </p>
            </div>
          </header>

          <div className="fg-inst-split">
            <section className="fg-inst-panel">
              <h3>
                <ShieldAlert size={19} style={{ display: "inline" }} /> Report
                vehicle issue
              </h3>
              <p>
                Push a breakdown, safety concern, or delay straight into Admin's
                Rescue queue.
              </p>
              <form onSubmit={(e) => void submitStandaloneIncident(e)}>
                <label>
                  Linked lesson (optional)
                  <select
                    value={incLessonId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setIncLessonId(val);
                      const les = myLessons.find((x) => String(x.id) === val);
                      if (les) {
                        setIncVehicleId(String(les.vehicleId));
                        const lrn = find(s.learners, les.learnerId);
                        if (les.pickup && lrn?.address)
                          setIncLocation(lrn.address);
                      }
                    }}
                  >
                    <option value="">General vehicle report</option>
                    {myLessons
                      .filter((l) => l.status === "scheduled")
                      .map((l) => (
                        <option key={l.id} value={l.id}>
                          {day(l.date)} {l.time} ·{" "}
                          {find(s.learners, l.learnerId)?.name} (
                          {find(s.vehicles, l.vehicleId)?.name})
                        </option>
                      ))}
                  </select>
                </label>

                {!incLessonId && (
                  <label>
                    Vehicle
                    <select
                      value={incVehicleId}
                      onChange={(e) => setIncVehicleId(e.target.value)}
                    >
                      {s.vehicles.map((v: Row) => (
                        <option key={v.id} value={v.id}>
                          {v.name} · {v.plate} ({words(v.status)})
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <div className="fg-inst-chips">
                  {(["breakdown", "safety", "delay"] as const).map((t) => (
                    <button
                      type="button"
                      key={t}
                      aria-pressed={incType === t}
                      onClick={() => {
                        setIncType(t);
                        setIncUrgency(t === "delay" ? "medium" : "high");
                      }}
                    >
                      {words(t)}
                    </button>
                  ))}
                </div>

                <label>
                  Urgency
                  <select
                    value={incUrgency}
                    onChange={(e) =>
                      setIncUrgency(
                        e.target.value as "critical" | "high" | "medium" | "low",
                      )
                    }
                  >
                    {(["critical", "high", "medium", "low"] as const).map(
                      (u) => (
                        <option key={u} value={u}>
                          {words(u)}
                        </option>
                      ),
                    )}
                  </select>
                </label>

                <div className="fg-inst-chips">
                  {INCIDENT_CHIPS.map((chip) => (
                    <button
                      type="button"
                      key={chip}
                      onClick={() => setIncReason(chip)}
                    >
                      {chip}
                    </button>
                  ))}
                </div>

                <label>
                  Issue summary
                  <input
                    required
                    minLength={2}
                    value={incReason}
                    onChange={(e) => setIncReason(e.target.value)}
                    placeholder="e.g. Battery dead / brake pedal soft"
                  />
                </label>

                <label>
                  Additional details (optional)
                  <textarea
                    maxLength={1200}
                    value={incDescription}
                    onChange={(e) => setIncDescription(e.target.value)}
                    placeholder="Describe any safety concern or traffic impact..."
                  />
                </label>

                <label>
                  Location
                  <input
                    value={incLocation}
                    onChange={(e) => setIncLocation(e.target.value)}
                    placeholder="e.g. Kothrud Depot / Learner gate"
                  />
                </label>

                {!incLessonId && !s.vehicles.length && (
                  <Warning>
                    No vehicles are currently assigned to you or linked to your
                    scheduled rides.
                  </Warning>
                )}

                <Action disabled={!incLessonId && !incVehicleId}>
                  Send alert to Admin rescue queue
                </Action>
              </form>
            </section>

            <section className="fg-inst-panel">
              <div className="fg-inst-card-top">
                <h3>Submitted alerts ({filteredIncidents.length})</h3>
              </div>
              <Tabs
                list={["all", "open", "active", "resolved"]}
                value={incStatusFilter}
                set={setIncStatusFilter}
              />
              {filteredIncidents.length ? (
                filteredIncidents.map((inc: Row) => {
                  const stepIdx = INCIDENT_STEPS.indexOf(inc.status);
                  return (
                    <article className="op-log" key={inc.id}>
                      <div className="fg-inst-badges">
                        <span
                          className="fg-inst-pill"
                          data-tone={
                            inc.status === "resolved"
                              ? "green"
                              : inc.status === "open"
                                ? "ember"
                                : "amber"
                          }
                        >
                          {words(inc.status)} · Admin notified
                        </span>
                        <span className="fg-inst-pill">{words(inc.type)}</span>
                        {inc.urgency && (
                          <span
                            className="fg-inst-pill"
                            data-tone={
                              inc.urgency === "critical" ||
                              inc.urgency === "high"
                                ? "ember"
                                : "amber"
                            }
                          >
                            {words(inc.urgency)} priority
                          </span>
                        )}
                      </div>
                      <strong>
                        <Car size={14} style={{ display: "inline" }} />{" "}
                        {inc.vehicleName} · {inc.registrationNumber} —{" "}
                        {inc.reason}
                      </strong>
                      <small>
                        {day(inc.date, true)} · {inc.time}
                        {inc.learnerName ? ` · ${inc.learnerName}` : ""}
                        {inc.location ? ` · ${inc.location}` : ""}
                      </small>
                      {inc.description && <p>{inc.description}</p>}
                      <div className="fg-inst-lifecycle" aria-label="Rescue status">
                        {INCIDENT_STEPS.map((st, idx) => (
                          <span
                            key={st}
                            className="fg-inst-step"
                            data-done={stepIdx > idx || inc.status === "resolved"}
                            data-active={stepIdx === idx && inc.status !== "resolved"}
                          >
                            {words(st)}
                          </span>
                        ))}
                      </div>
                      {inc.attachment && (
                        <a
                          href={inc.attachment}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <img
                            src={inc.attachment}
                            alt={`Reported damage on ${inc.vehicleName}`}
                          />
                        </a>
                      )}
                    </article>
                  );
                })
              ) : (
                <Empty>
                  {incStatusFilter === "all"
                    ? "No vehicle incidents reported. Use the form if a car won't start or is delayed."
                    : "No alerts match this status filter."}
                </Empty>
              )}
            </section>
          </div>
        </>
      )}

      {/* ===================== TAB 4: PROFILE / PAY & LEAVE (LEFT MOCKUP) ===================== */}
      {activeTab === "shift" && (
        <>
          <header className="fg-inst-profile-head">
            <div className="fg-inst-profile-identity">
              <div className="fg-inst-avatar lg">{initials}</div>
              <div className="fg-inst-profile-meta">
                <h1 className="fg-inst-profile-name">{myProfile.name}</h1>
                <p className="fg-inst-sub">
                  {me.email} · {myProfile.start} – {myProfile.end}
                </p>
              </div>
            </div>
          </header>

          <div className="fg-inst-profile-pills">
            <span className="fg-inst-pill-solid">
              <Star size={14} fill="currentColor" /> Active Instructor
            </span>
            <button
              type="button"
              className="fg-inst-pill-dark"
              onClick={() => setLeaveExpanded((v) => !v)}
            >
              {leaveExpanded ? "Close leave form" : "Request leave"}
            </button>
            <button
              type="button"
              className="fg-inst-bell-pill"
              aria-label="View alerts"
              onClick={() => go("incidents")}
            >
              <Bell size={14} />
              Alerts
              {openIncidentsCount > 0 && (
                <span className="fg-inst-bell-badge">{openIncidentsCount}</span>
              )}
            </button>
          </div>

          {/* Dark Summary Stats Card */}
          <section className="fg-inst-summary-dark" aria-label="Monthly summary">
            <div className="fg-inst-summary-cols">
              <div>
                <strong>{dash?.monthSummary?.completedCount ?? 0}</strong>
                <span>Lessons done</span>
              </div>
              <div>
                <strong>{monthlyHours}h</strong>
                <span>Hours taught</span>
              </div>
              <div>
                <strong>{rupee(dash?.monthSummary?.pay ?? 0)}</strong>
                <span>Est. pay</span>
              </div>
            </div>
            <div className="fg-inst-dark-bar">
              <i style={{ width: `${monthlyPct}%` }} />
            </div>
            <div className="fg-inst-dark-foot">
              <span>Monthly target: {monthlyPct}%</span>
              <input
                type="month"
                aria-label="Select payroll month"
                className="fg-inst-month-input"
                value={month}
                onChange={(e) =>
                  setMonth(e.target.value || String(s.today).slice(0, 7))
                }
              />
            </div>
          </section>

          {leaveExpanded && (
            <section className="fg-inst-panel">
              <h3>Request leave</h3>
              <p>
                Notifies Office with a live conflict check against your
                scheduled lessons.
              </p>
              <form onSubmit={(e) => void submitLeaveRequest(e)}>
                <div className="op-pair">
                  <label>
                    From
                    <input
                      type="date"
                      min={s.today}
                      max={plus(s.today, 180)}
                      value={leaveFrom}
                      onChange={(e) => {
                        const nextFrom = e.target.value;
                        setLeaveFrom(nextFrom);
                        if (nextFrom && nextFrom > leaveTo)
                          setLeaveTo(nextFrom);
                      }}
                      required
                    />
                  </label>
                  <label>
                    To
                    <input
                      type="date"
                      min={leaveFrom || s.today}
                      max={plus(s.today, 180)}
                      value={leaveTo}
                      onChange={(e) => setLeaveTo(e.target.value)}
                      required
                    />
                  </label>
                </div>
                {leaveConflicts.length > 0 && (
                  <Warning>
                    {leaveConflicts.length} scheduled lesson(s) overlap these
                    dates. Office will arrange cover.
                  </Warning>
                )}
                <label>
                  Reason
                  <input
                    required
                    value={leaveReason}
                    onChange={(e) => setLeaveReason(e.target.value)}
                    placeholder="e.g. Medical appointment / Family event"
                  />
                </label>
                <Action>Submit leave request</Action>
              </form>
            </section>
          )}

          {/* Settings-style Rows */}
          <div className="fg-inst-settings">
            <button
              type="button"
              className="fg-inst-setting-row"
              aria-expanded={payExpanded}
              onClick={() => setPayExpanded((v) => !v)}
            >
              <span className="fg-inst-setting-left">
                <span className="fg-inst-setting-ico">
                  <Wallet size={18} />
                </span>
                <span>
                  <strong>Shift & hourly rate</strong>
                  <small>
                    {myProfile.start} – {myProfile.end} · {rupee(myProfile.rate)}
                    /hr · Late paid: {dash?.monthSummary?.lateCount ?? 0}
                  </small>
                </span>
              </span>
              <ChevronRight
                size={17}
                style={{
                  color: "var(--t-subtle)",
                  transform: payExpanded ? "rotate(90deg)" : undefined,
                  transition: "transform .16s",
                }}
              />
            </button>

            {payExpanded && (
              <section
                className="fg-inst-panel"
                aria-label="Monthly pay statement"
              >
                <div className="fg-inst-card-top">
                  <h3>{monthLabel(month)} statement</h3>
                  <button
                    type="button"
                    className="fg-inst-pill"
                    onClick={copyPayStatement}
                  >
                    <Copy size={12} /> Copy summary
                  </button>
                </div>
                {(dash?.monthLessons ?? []).length > 0 ? (
                  <div className="fg-inst-paytable-wrap">
                    <table className="fg-inst-paytable">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Learner</th>
                          <th>Duration</th>
                          <th>Status</th>
                          <th>Earned</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(dash.monthLessons as Row[]).map((row) => (
                          <tr key={row.id}>
                            <td>
                              {day(row.date)} {row.time}
                            </td>
                            <td>{row.learnerName}</td>
                            <td>{row.minutes}m</td>
                            <td>{words(row.status)}</td>
                            <td>{rupee(row.earned)}</td>
                          </tr>
                        ))}
                        <tr>
                          <td colSpan={4}>
                            <strong>
                              Authoritative total ({monthlyHours} h)
                            </strong>
                          </td>
                          <td>
                            <strong>
                              {rupee(dash?.monthSummary?.pay ?? 0)}
                            </strong>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <Empty>No lessons recorded for {monthLabel(month)}.</Empty>
                )}
              </section>
            )}

            <div className="fg-inst-setting-row">
              <div className="fg-inst-setting-left">
                <span className="fg-inst-setting-ico">
                  <CalendarClock size={18} />
                </span>
                <div>
                  <strong>Leave & requests</strong>
                  <small>
                    {dash?.leave?.length ?? 0} approved ·{" "}
                    {dash?.leaveRequests?.length ?? 0} submitted
                  </small>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLeaveExpanded(true)}
                style={{ minHeight: 34, padding: "4px 12px", fontSize: 12 }}
              >
                New
              </button>
            </div>

            <button
              type="button"
              className="fg-inst-setting-row"
              onClick={() => go("incidents")}
            >
              <span className="fg-inst-setting-left">
                <span className="fg-inst-setting-ico">
                  <ShieldAlert size={18} />
                </span>
                <span>
                  <strong>Safety & vehicle alerts</strong>
                  <small>{openIncidentsCount} open alert(s)</small>
                </span>
              </span>
              <ChevronRight size={17} style={{ color: "var(--t-subtle)" }} />
            </button>

            <div className="fg-inst-setting-row fg-inst-appearance">
              <div className="fg-inst-setting-left">
                <span className="fg-inst-setting-ico">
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
              className="fg-inst-setting-row"
              onClick={() => void post("logout")}
            >
              <span className="fg-inst-setting-left">
                <span className="fg-inst-setting-ico">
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

          {(dash?.leave?.length > 0 || dash?.leaveRequests?.length > 0) && (
            <section className="fg-inst-panel">
              <h3>Leave history</h3>
              {(dash?.leave ?? []).map((lv: Row) => (
                <article className="op-log" key={"lv-" + lv.id}>
                  <span className="fg-inst-pill" data-tone="green">
                    Approved
                  </span>
                  <strong>
                    {day(lv.from, true)} – {day(lv.to, true)}
                  </strong>
                  <small>{lv.reason}</small>
                </article>
              ))}
              {(dash?.leaveRequests ?? []).map((req: Row) => (
                <article className="op-log" key={"lr-" + req.id}>
                  <div className="fg-inst-badges">
                    <span
                      className="fg-inst-pill"
                      data-tone={
                        req.status === "approved"
                          ? "green"
                          : req.status === "declined" ||
                              req.status === "cancelled"
                            ? "ember"
                            : "amber"
                      }
                    >
                      {words(req.status)}
                    </span>
                    {req.affectedLessonIds?.length > 0 && (
                      <span className="fg-inst-pill" data-tone="ember">
                        {req.affectedLessonIds.length} conflict(s)
                      </span>
                    )}
                    {req.status === "pending" &&
                      confirmCancelLeaveId !== req.id && (
                        <button
                          type="button"
                          className="fg-inst-pill"
                          onClick={() => setConfirmCancelLeaveId(req.id)}
                        >
                          Withdraw
                        </button>
                      )}
                  </div>
                  <strong>
                    {day(req.from, true)} – {day(req.to, true)}
                  </strong>
                  <small>{req.reason}</small>
                  {req.status === "pending" &&
                    confirmCancelLeaveId === req.id && (
                      <div className="fg-inst-row">
                        <button
                          type="button"
                          className="op-danger"
                          disabled={busy}
                          onClick={() => void cancelLeaveRequest(req.id)}
                        >
                          Confirm withdraw
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmCancelLeaveId(null)}
                        >
                          Keep request
                        </button>
                      </div>
                    )}
                </article>
              ))}
            </section>
          )}
        </>
      )}

      {/* ===================== MOBILE-ONLY BOTTOM QUICK NAV ===================== */}
      <nav className="fg-inst-bnav" aria-label="Instructor quick navigation">
        <a
          href="#/schedule"
          aria-current={activeTab === "schedule" ? "page" : undefined}
        >
          <Home size={20} />
          Home
        </a>
        <a
          href="#/learners"
          aria-current={activeTab === "learners" ? "page" : undefined}
        >
          <Users size={20} />
          Learners
        </a>
        <button
          type="button"
          className="fg-inst-plus"
          aria-label="Quick actions"
          onClick={() => setQuickOpen(true)}
        >
          <Plus size={22} />
        </button>
        <a
          href="#/trips"
          aria-current={activeTab === "trips" ? "page" : undefined}
        >
          <Car size={20} />
          My trips
        </a>
        <a
          href="#/shift"
          data-profile="true"
          aria-current={activeTab === "shift" ? "page" : undefined}
        >
          <User size={20} />
          Profile
        </a>
      </nav>

      {quickOpen && (
        <div
          className="fg-inst-quick-mask"
          role="dialog"
          aria-label="Quick instructor actions"
          onClick={() => setQuickOpen(false)}
        >
          <div
            className="fg-inst-quick-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <h3>Quick actions</h3>
            <button
              type="button"
              onClick={() => {
                setQuickOpen(false);
                if (dueLesson) setSelectedLesson({ id: dueLesson.id });
                else go("schedule");
              }}
            >
              <span>
                {dueLesson ? "Grade pending lesson" : "Open today's shift"}
              </span>
              <ArrowRight size={17} />
            </button>
            <button
              type="button"
              onClick={() => {
                setQuickOpen(false);
                go("inbox");
              }}
            >
              <span>Open Inbox</span>
              <Inbox size={17} />
            </button>
            <button
              type="button"
              onClick={() => {
                setQuickOpen(false);
                go("incidents");
              }}
            >
              <span>Report vehicle breakdown / delay</span>
              <AlertTriangle size={17} />
            </button>
            <button
              type="button"
              onClick={() => {
                setQuickOpen(false);
                setLeaveExpanded(true);
                go("shift");
              }}
            >
              <span>Request leave</span>
              <CalendarClock size={17} />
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

      {breakdownReportOpen && (
        <div
          className="fg-inst-report-mask"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !busy && !breakdownSubmittingState)
              closeBreakdownModal();
          }}
        >
          <section className="fg-inst-report-dialog" role="dialog" aria-modal="true" aria-labelledby="fg-breakdown-title">
            <header className="fg-inst-report-head">
              <div>
                <div className="op-kicker">Emergency SOS · Office &amp; Admin</div>
                <h2 id="fg-breakdown-title">Emergency Vehicle Breakdown</h2>
                <p>Auto-captured details below will be sent straight to Office &amp; Admin.</p>
              </div>
              <button type="button" aria-label="Close report form" disabled={busy || breakdownSubmittingState} onClick={closeBreakdownModal}>×</button>
            </header>
            {error && <Warning>{error}</Warning>}
            <form className="fg-inst-report-form" onSubmit={(e) => void submitBreakdownReport(e)}>
              {!breakdownVehicles.length ? (
                <Warning>No vehicles assigned to you or linked to your scheduled rides.</Warning>
              ) : (
                <>
                  {/* Auto-captured instant emergency summary */}
                  <div className="fg-inst-sos-snapshot">
                    <div>
                      <span>Instructor</span>
                      <strong>{myProfile.name}</strong>
                    </div>
                    <div>
                      <span>Vehicle</span>
                      <strong>
                        {breakdownVehicles.find((v) => String(v.id) === breakdownVehicleId)?.name ??
                          breakdownVehicles[0]?.name}
                        {" · "}
                        {breakdownVehicles.find((v) => String(v.id) === breakdownVehicleId)?.plate ??
                          breakdownVehicles[0]?.plate}
                      </strong>
                    </div>
                    <div>
                      <span>Date &amp; time</span>
                      <strong>{day(s.today, true)} · {s.now} IST</strong>
                    </div>
                    <div>
                      <span>Current location</span>
                      <strong>
                        {breakdownGpsStatus === "fetching"
                          ? "Fetching live GPS…"
                          : breakdownLocation || "FirstGear Academy, Pune"}
                      </strong>
                    </div>
                  </div>

                  <div className="fg-inst-report-actions">
                    <button type="button" disabled={busy || breakdownSubmittingState} onClick={closeBreakdownModal}>
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="fg-inst-sos-submit"
                      disabled={busy || breakdownPhotoLoading || breakdownSubmittingState || !breakdownVehicles.length}
                    >
                      <AlertTriangle size={17} />
                      {busy || breakdownSubmittingState
                        ? "Sending alert…"
                        : breakdownPhotoLoading
                          ? "Reading photo…"
                          : "Send Emergency Alert Now"}
                    </button>
                  </div>

                  {/* Compressed optional details (only if instructor needs to add more) */}
                  <details className="fg-inst-sos-optional">
                    <summary>Add optional details (only if needed)</summary>
                    <div className="fg-inst-sos-optional-body">
                      <label>
                        Vehicle
                        <select
                          value={breakdownVehicleId}
                          onChange={(e) => setBreakdownVehicleId(e.target.value)}
                        >
                          {breakdownVehicles.map((vehicle) => (
                            <option value={vehicle.id} key={vehicle.id}>
                              {vehicle.name} · {vehicle.plate}
                            </option>
                          ))}
                        </select>
                      </label>
                      <div className="fg-inst-report-pair">
                        <label>
                          Breakdown reason (optional)
                          <select
                            value={breakdownKind}
                            onChange={(e) => setBreakdownKind(e.target.value)}
                          >
                            <option value="">General emergency breakdown</option>
                            {["Won't start", "Engine problem", "Brake failure", "Tyre puncture", "Battery problem", "Clutch / Gear problem", "Accident damage", "Electrical problem", "Other"].map((reason) => (
                              <option key={reason}>{reason}</option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Urgency (optional)
                          <select
                            value={breakdownUrgency}
                            onChange={(e) => setBreakdownUrgency(e.target.value)}
                          >
                            {["critical", "high", "medium", "low"].map((urgency) => (
                              <option key={urgency} value={urgency}>
                                {words(urgency)}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <label>
                        Description (optional)
                        <textarea
                          maxLength={1200}
                          value={breakdownDescription}
                          onChange={(e) => setBreakdownDescription(e.target.value)}
                          placeholder="Add fault details or safety notes if required..."
                        />
                      </label>
                      <label>
                        Location override (optional)
                        <input
                          maxLength={240}
                          value={breakdownLocation}
                          onChange={(e) => setBreakdownLocation(e.target.value)}
                          placeholder="Enter exact landmark if different from GPS"
                        />
                      </label>
                      <label>
                        Damage photo (optional)
                        <input
                          type="file"
                          accept="image/jpeg,image/png"
                          onChange={(e) => {
                            const file = e.currentTarget.files?.[0];
                            setBreakdownPhotoError("");
                            setBreakdownPhoto("");
                            setBreakdownPhotoLoading(false);
                            if (!file) return;
                            if (!/^image\/(jpeg|png)$/.test(file.type) || file.size > 3 * 1024 * 1024) {
                              setBreakdownPhotoError("Choose a JPG or PNG image up to 3 MB.");
                              e.currentTarget.value = "";
                              return;
                            }
                            setBreakdownPhotoLoading(true);
                            const reader = new FileReader();
                            reader.onload = () => {
                              if (typeof reader.result === "string") setBreakdownPhoto(reader.result);
                              else setBreakdownPhotoError("The selected image could not be read.");
                              setBreakdownPhotoLoading(false);
                            };
                            reader.onerror = () => {
                              setBreakdownPhotoError("The selected image could not be read.");
                              setBreakdownPhotoLoading(false);
                            };
                            reader.readAsDataURL(file);
                          }}
                        />
                        {breakdownPhotoError && <small role="alert">{breakdownPhotoError}</small>}
                        {breakdownPhoto && (
                          <img className="fg-inst-photo-preview" src={breakdownPhoto} alt="Selected damage preview" />
                        )}
                      </label>
                    </div>
                  </details>
                </>
              )}
            </form>
          </section>
        </div>
      )}

      {activeLessonObj && (
        <InstructorLessonDrawer
          key={activeLessonObj.id}
          lesson={activeLessonObj}
          insight={insightsByLearner.get(activeLessonObj.learnerId)}
          openIncidentByDefault={selectedLesson?.incident}
          onClose={() => setSelectedLesson(null)}
          onIncidentReported={refreshAll}
        />
      )}

      {activeLearnerObj && (
        <HandoverSheet
          key={activeLearnerObj.id}
          learner={activeLearnerObj}
          insight={insightsByLearner.get(activeLearnerObj.id)}
          nextLesson={nextLessonByLearner.get(activeLearnerObj.id)}
          onOpenLesson={(lessonId) => setSelectedLesson({ id: lessonId })}
          onClose={() => setSelectedLearnerId(null)}
        />
      )}
    </div>
  );
}
