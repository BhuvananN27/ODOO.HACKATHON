import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Car,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Copy,
  MapPin,
  ShieldAlert,
  Sparkles,
  UserCheck,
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

const clockStr = (n: number) =>
  [Math.floor(n / 60), n % 60]
    .map((p) => String(p).padStart(2, "0"))
    .join(":");
const mins = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
const sortLessons = (a: Row, b: Row) =>
  (a.date + a.time).localeCompare(b.date + b.time);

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
  const [incidentReason, setIncidentReason] = useState("");
  const [incidentLocation, setIncidentLocation] = useState(
    lesson.pickup && learner?.address ? learner.address : "FirstGear Campus",
  );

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
        severity: incidentType === "delay" ? "normal" : "urgent",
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
            {insight?.totalCount
              ? ` · Lesson ${insight.doneCount} of ${insight.totalCount}`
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
            {lesson.pickup && learner?.address && (
              <button
                type="button"
                className="fg-inst-pill"
                onClick={() => {
                  void navigator.clipboard?.writeText(learner.address);
                  notify("Pick-up address copied");
                }}
              >
                <Copy size={12} /> Copy address
              </button>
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
            {insight.weakSkills?.length > 0 && (
              <span className="op-alert">
                Focus today: {insight.weakSkills.join(", ")}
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
              Updates sync directly to the learner & parent portal.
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
                      onClick={() => setIncidentType(t)}
                    >
                      {words(t)}
                    </button>
                  ))}
                </div>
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
  onClose,
}: {
  learner: Row;
  insight?: Row;
  onClose: () => void;
}) {
  const { s } = useDesk();
  const course = find(s.courses, learner.courseId);
  const history = s.lessons
    .filter((l: Row) => l.learnerId === learner.id && l.note)
    .sort((a: Row, b: Row) =>
      (b.date + b.time).localeCompare(a.date + a.time),
    );
  const stageMeta =
    STAGE_GROUPS[
      Math.max(0, Math.min(STAGE_GROUPS.length - 1, (insight?.estimatedStage ?? 1) - 1))
    ];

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
              <CheckCircle2 size={12} /> Practice ready
            </span>
          )}
          {(insight?.totalCount ?? 0) > 0 && (
            <span className="fg-inst-pill">
              {insight!.doneCount} / {insight!.totalCount} lessons done
            </span>
          )}
        </div>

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
  const { s, me, post, notify } = useDesk();
  const qc = useQueryClient();

  const [date, setDate] = useState<string>(s.today);
  const [month, setMonth] = useState<string>(String(s.today).slice(0, 7));
  const [dayFilter, setDayFilter] = useState<string>("all");
  const [learnerFilter, setLearnerFilter] = useState<string>("mine");
  const [search, setSearch] = useState("");
  const [selectedLesson, setSelectedLesson] = useState<{
    id: number;
    incident?: boolean;
  } | null>(null);
  const [selectedLearnerId, setSelectedLearnerId] = useState<number | null>(
    null,
  );

  // Incident tab state
  const [incLessonId, setIncLessonId] = useState<string>("");
  const [incVehicleId, setIncVehicleId] = useState<string>("1");
  const [incType, setIncType] = useState<"breakdown" | "safety" | "delay">(
    "breakdown",
  );
  const [incReason, setIncReason] = useState("");
  const [incLocation, setIncLocation] = useState("");

  // Leave request state
  const [leaveFrom, setLeaveFrom] = useState<string>(plus(s.today, 1));
  const [leaveTo, setLeaveTo] = useState<string>(plus(s.today, 1));
  const [leaveReason, setLeaveReason] = useState("");

  const dashboard = useQuery({
    queryKey: ["instructor-dashboard", me?.instructorId, date, month],
    queryFn: () =>
      api(
        `instructor/dashboard?date=${encodeURIComponent(date)}&month=${encodeURIComponent(month)}`,
      ),
    retry: false,
    refetchInterval: 60000,
  });

  const refreshAll = () => {
    void qc.invalidateQueries({ queryKey: ["instructor-dashboard"] });
  };

  const dash = dashboard.data;
  const myProfile =
    dash?.profile ?? find(s.instructors, me.instructorId) ?? {
      start: "06:00",
      end: "13:00",
      rate: 0,
      name: me.name,
    };

  const insightsByLearner = useMemo(() => {
    const map = new Map<number, Row>();
    for (const row of dash?.learnerInsights ?? []) map.set(row.learnerId, row);
    return map;
  }, [dash?.learnerInsights]);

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

  const dayLessons = useMemo(
    () => myLessons.filter((l) => l.date === date),
    [myLessons, date],
  );

  const nowMs = Date.parse(s.today + "T" + s.now + "Z");
  const filteredDayLessons = dayLessons.filter((l) => {
    const lessonMs = Date.parse(l.date + "T" + l.time + "Z");
    if (dayFilter === "due") return l.status === "scheduled" && lessonMs <= nowMs;
    if (dayFilter === "upcoming")
      return l.status === "scheduled" && lessonMs > nowMs;
    if (dayFilter === "done")
      return ["completed", "absent", "late", "cancelled"].includes(l.status);
    return true;
  });

  const otherUpcoming = myLessons.filter(
    (l) => l.status === "scheduled" && l.date !== date,
  );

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
    const payload: Row = {
      type: incType,
      severity: incType === "delay" ? "normal" : "urgent",
      reason: incReason.trim(),
      location: incLocation.trim(),
    };
    if (incLessonId) payload.lessonId = +incLessonId;
    else payload.vehicleId = +incVehicleId;

    const res = await post(
      "instructor/incidents",
      payload,
      "Incident alert pushed to Admin rescue queue",
    );
    if (res) {
      setIncReason("");
      setIncLocation("");
      refreshAll();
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
      refreshAll();
    }
  };

  const shiftStartPct = ((mins(myProfile.start) - 360) / 840) * 100;
  const shiftWidthPct =
    ((mins(myProfile.end) - mins(myProfile.start)) / 840) * 100;
  const nowPct = Math.max(0, Math.min(100, ((mins(s.now) - 360) / 840) * 100));

  const scheduledToday = dayLessons.filter((l) => l.status === "scheduled").length;
  const pendingCount =
    dash?.daySummary?.pendingAssessmentCount ??
    myLessons.filter(
      (l) =>
        l.status === "scheduled" &&
        l.kind !== "test" &&
        Date.parse(l.date + "T" + l.time + "Z") <= nowMs,
    ).length;
  const pickupToday = dayLessons.filter(
    (l) => l.pickup && ["scheduled", "completed"].includes(l.status),
  ).length;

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

  return (
    <div className="fg-inst">
      {dashboard.isError && <Warning>{dashboard.error.message}</Warning>}

      {/* ===================== TAB 1: DAILY SHIFT TIMELINE ===================== */}
      {(view === "schedule" || !["learners", "incidents", "shift"].includes(view)) && (
        <>
          <div className="fg-inst-kpis">
            <div className="fg-inst-kpi">
              <span>Today's slots</span>
              <strong>{dayLessons.length}</strong>
              <small>
                {scheduledToday} scheduled · {myProfile.start}–{myProfile.end}
              </small>
            </div>
            <div
              className="fg-inst-kpi"
              data-tone={pendingCount > 0 ? "warn" : "good"}
            >
              <span>Pending grading</span>
              <strong>{pendingCount}</strong>
              <small>
                {pendingCount > 0 ? "Ready for attendance" : "All caught up"}
              </small>
            </div>
            <div className="fg-inst-kpi">
              <span>Home pick-ups</span>
              <strong>{pickupToday}</strong>
              <small>{s.config.buffer} min travel buffer</small>
            </div>
            <div className="fg-inst-kpi" data-tone="good">
              <span>Est. month pay</span>
              <strong>{rupee(dash?.monthSummary?.pay ?? 0)}</strong>
              <small>
                {dash?.monthSummary?.hours ?? 0} h · {month}
              </small>
            </div>
          </div>

          <div className="op-bar">
            <div className="op-bar">
              <input
                aria-label="View date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value || s.today)}
              />
              <button type="button" onClick={() => setDate(s.today)}>
                Today
              </button>
            </div>
            <Tabs
              list={["all", "due", "upcoming", "done"]}
              value={dayFilter}
              set={setDayFilter}
            />
          </div>

          <DateStrip date={date} set={setDate} />

          <section className="fg-inst-shiftbar" aria-label="Shift timeline">
            <div className="fg-inst-shiftbar-head">
              <span>
                Shift window ·{" "}
                <strong>
                  {myProfile.start} – {myProfile.end}
                </strong>
              </span>
              <span>
                {day(date, true)} · {dayLessons.length} slot(s)
              </span>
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
                const startM = mins(l.time) - (l.pickup ? s.config.buffer : 0);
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
              {["06:00", "08:00", "10:00", "12:00", "14:00", "16:00", "18:00", "20:00"].map(
                (t) => (
                  <span key={t}>{t}</span>
                ),
              )}
            </div>
          </section>

          <h3>
            {day(date, true)} · {filteredDayLessons.length}
          </h3>
          {filteredDayLessons.length ? (
            <div className="fg-inst-cardlist">
              {filteredDayLessons.map((l) => {
                const learner = find(s.learners, l.learnerId);
                const vehicle = find(s.vehicles, l.vehicleId);
                const insight = insightsByLearner.get(l.learnerId);
                const lessonMs = Date.parse(l.date + "T" + l.time + "Z");
                const isDue = l.status === "scheduled" && l.kind !== "test" && lessonMs <= nowMs;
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
                    <LinkRow
                      onClick={() => setSelectedLesson({ id: l.id })}
                      sub={
                        <>
                          {l.time} – {clockStr(mins(l.time) + l.minutes)} ({l.minutes}m) ·{" "}
                          {vehicle?.name ?? "Vehicle"} ({vehicle?.gearbox})
                          {l.pickup && learner?.address && (
                            <>
                              <br />
                              <MapPin size={12} style={{ display: "inline" }} />{" "}
                              Pick-up: {learner.address}
                            </>
                          )}
                        </>
                      }
                      extra={words(l.status)}
                    >
                      {learner?.name} · {words(l.kind)}
                    </LinkRow>

                    <div className="fg-inst-badges">
                      {(insight?.totalCount ?? 0) > 0 && (
                        <span className="fg-inst-pill" data-tone="amber">
                          Lesson {insight!.doneCount} / {insight!.totalCount}
                        </span>
                      )}
                      {isDue && (
                        <span className="fg-inst-pill" data-tone="amber">
                          <Clock3 size={12} /> Ready to grade
                        </span>
                      )}
                      {l.pickup && (
                        <span className="fg-inst-pill">
                          Pick-up +{s.config.buffer}m buffer
                        </span>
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
                        <strong>
                          Handover ({insight.latestNote.instructorName}):
                        </strong>
                        <span>{insight.latestNote.note}</span>
                        {insight.weakSkills?.length > 0 && (
                          <span className="op-alert">
                            Drill today: {insight.weakSkills.join(", ")}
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
                      {l.status === "scheduled" && (
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedLesson({ id: l.id, incident: true })
                          }
                        >
                          <AlertTriangle size={14} /> Report vehicle issue
                        </button>
                      )}
                      {l.pickup && learner?.address && (
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(learner.address);
                            notify("Address copied");
                          }}
                        >
                          <Copy size={14} /> Address
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <Empty>No lessons match this day/filter.</Empty>
          )}

          {otherUpcoming.length > 0 && (
            <>
              <h3>Other scheduled lessons ({otherUpcoming.length})</h3>
              <div className="fg-inst-cardlist">
                {otherUpcoming.slice(0, 6).map((l) => {
                  const learner = find(s.learners, l.learnerId);
                  const vehicle = find(s.vehicles, l.vehicleId);
                  return (
                    <article
                      className="fg-inst-card"
                      data-status={l.status}
                      key={l.id}
                    >
                      <LinkRow
                        onClick={() => setSelectedLesson({ id: l.id })}
                        sub={`${day(l.date)} · ${l.time} · ${vehicle?.name ?? "Vehicle"}${l.pickup && learner?.address ? ` · ${learner.address}` : ""}`}
                        extra={words(l.status)}
                      >
                        {learner?.name} · {words(l.kind)}
                      </LinkRow>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}

      {/* ===================== TAB 2: LEARNERS & SKILL MATRIX ===================== */}
      {view === "learners" && (
        <>
          <div className="op-bar">
            <input
              type="search"
              aria-label="Search learners"
              placeholder="Search learner name"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Tabs
              list={["mine", "all", "focus", "ready"]}
              value={learnerFilter}
              set={setLearnerFilter}
            />
          </div>

          {learnerRows.length ? (
            <div className="fg-inst-matrix">
              {learnerRows.map(({ learner, insight }) => {
                const course = find(s.courses, learner.courseId);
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
                    <div className="op-bar">
                      <div>
                        <strong>{learner.name}</strong>
                        <small>
                          {course?.name} · {learner.stage}
                        </small>
                      </div>
                      <span
                        className="fg-inst-pill"
                        data-tone={learner.ready ? "green" : "amber"}
                      >
                        {learner.ready ? "RTO ready" : stageTitle}
                      </span>
                    </div>

                    {(insight?.totalCount ?? 0) > 0 && (
                      <div>
                        <small>
                          Progress: {insight!.doneCount} / {insight!.totalCount}{" "}
                          lessons ({learner.remaining} left)
                        </small>
                        <progress
                          value={insight!.doneCount}
                          max={insight!.totalCount}
                        />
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

                    {insight?.latestNote && (
                      <div className="fg-inst-handover">
                        <span>{insight.latestNote.note}</span>
                        <small>
                          — {insight.latestNote.instructorName} (
                          {day(insight.latestNote.date)})
                        </small>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setSelectedLearnerId(learner.id)}
                    >
                      Open full handover history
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

      {/* ===================== TAB 3: INCIDENTS / BREAKDOWN TRIGGER ===================== */}
      {view === "incidents" && (
        <div className="fg-inst-split">
          <section className="fg-inst-panel">
            <h3>
              <ShieldAlert size={20} style={{ display: "inline" }} /> Report
              vehicle issue
            </h3>
            <p>
              Push a breakdown, safety concern, or delay straight into Admin's
              Rescue queue without leaving the shift view.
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
                    onClick={() => setIncType(t)}
                  >
                    {words(t)}
                  </button>
                ))}
              </div>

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
                Issue description
                <textarea
                  required
                  value={incReason}
                  onChange={(e) => setIncReason(e.target.value)}
                  placeholder="Describe the fault or delay clearly..."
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

              <Action>Send alert to Admin rescue queue</Action>
            </form>
          </section>

          <section className="fg-inst-panel">
            <h3>Submitted alerts ({dash?.incidents?.length ?? 0})</h3>
            {dash?.incidents?.length ? (
              dash.incidents.map((inc: Row) => (
                <article className="op-log" key={inc.id}>
                  <div className="fg-inst-badges">
                    <span
                      className="fg-inst-pill"
                      data-tone={inc.status === "open" ? "ember" : "green"}
                    >
                      {inc.status === "open"
                        ? "Open · Admin notified"
                        : "Acknowledged"}
                    </span>
                    <span className="fg-inst-pill">{words(inc.type)}</span>
                  </div>
                  <strong>
                    <Car size={14} style={{ display: "inline" }} />{" "}
                    {inc.vehicleName} — {inc.reason}
                  </strong>
                  <small>
                    {day(inc.date, true)} · {inc.time}
                    {inc.learnerName ? ` · ${inc.learnerName}` : ""}
                    {inc.location ? ` · ${inc.location}` : ""}
                  </small>
                </article>
              ))
            ) : (
              <Empty>
                No vehicle incidents reported. Use the form on the left if a car
                won't start or is delayed.
              </Empty>
            )}
          </section>
        </div>
      )}

      {/* ===================== TAB 4: MY SHIFT, EARNINGS & LEAVE ===================== */}
      {view === "shift" && (
        <div className="fg-inst-split">
          <section className="fg-inst-panel">
            <div className="op-bar">
              <h3>
                <Wallet size={20} style={{ display: "inline" }} /> Shift &
                earnings
              </h3>
              <input
                type="month"
                aria-label="Select payroll month"
                value={month}
                onChange={(e) =>
                  setMonth(e.target.value || String(s.today).slice(0, 7))
                }
              />
            </div>

            <div className="fg-inst-kpis" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
              <div className="fg-inst-kpi" data-tone="good">
                <span>Estimated payout</span>
                <strong>{rupee(dash?.monthSummary?.pay ?? 0)}</strong>
                <small>{rupee(myProfile.rate)} / hour</small>
              </div>
              <div className="fg-inst-kpi">
                <span>Hours taught</span>
                <strong>{dash?.monthSummary?.hours ?? 0} h</strong>
                <small>
                  Shift {myProfile.start} – {myProfile.end}
                </small>
              </div>
            </div>

            <article className="op-log">
              <strong>Monthly breakdown ({month})</strong>
              <p>
                Completed: {dash?.monthSummary?.completedCount ?? 0} · Late
                cancel (&lt;3h paid): {dash?.monthSummary?.lateCount ?? 0} ·
                Absent: {dash?.monthSummary?.absentCount ?? 0} · Free cancel:{" "}
                {dash?.monthSummary?.cancelledCount ?? 0}
              </p>
              <small>
                Matches Admin payroll calculation (late cancellations count when
                paid-late policy is enabled).
              </small>
            </article>

            <h3>Approved leave</h3>
            {dash?.leave?.length ? (
              dash.leave.map((lv: Row) => (
                <article className="op-log" key={lv.id}>
                  <strong>
                    {day(lv.from, true)} – {day(lv.to, true)}
                  </strong>
                  <small>{lv.reason}</small>
                </article>
              ))
            ) : (
              <Empty>No approved leave scheduled.</Empty>
            )}
          </section>

          <section className="fg-inst-panel">
            <h3>Request leave</h3>
            <p>
              Requests notify Office with a conflict check against your
              scheduled lessons.
            </p>
            <form onSubmit={(e) => void submitLeaveRequest(e)}>
              <div className="op-pair">
                <label>
                  From
                  <input
                    type="date"
                    min={s.today}
                    value={leaveFrom}
                    onChange={(e) => setLeaveFrom(e.target.value)}
                    required
                  />
                </label>
                <label>
                  To
                  <input
                    type="date"
                    min={leaveFrom || s.today}
                    value={leaveTo}
                    onChange={(e) => setLeaveTo(e.target.value)}
                    required
                  />
                </label>
              </div>

              {leaveConflicts.length > 0 && (
                <Warning>
                  {leaveConflicts.length} scheduled lesson(s) overlap these
                  dates. Office will need to arrange cover.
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

            {dash?.leaveRequests?.length > 0 && (
              <>
                <h3>Recent requests</h3>
                {dash.leaveRequests.map((req: Row) => (
                  <article className="op-log" key={req.id}>
                    <div className="fg-inst-badges">
                      <span className="fg-inst-pill" data-tone="amber">
                        {words(req.status)}
                      </span>
                      {req.affectedLessonIds?.length > 0 && (
                        <span className="fg-inst-pill" data-tone="ember">
                          {req.affectedLessonIds.length} conflict(s)
                        </span>
                      )}
                    </div>
                    <strong>
                      {day(req.from, true)} – {day(req.to, true)}
                    </strong>
                    <small>{req.reason}</small>
                  </article>
                ))}
              </>
            )}
          </section>
        </div>
      )}

      {activeLessonObj && (
        <InstructorLessonDrawer
          lesson={activeLessonObj}
          insight={insightsByLearner.get(activeLessonObj.learnerId)}
          openIncidentByDefault={selectedLesson?.incident}
          onClose={() => setSelectedLesson(null)}
          onIncidentReported={refreshAll}
        />
      )}

      {activeLearnerObj && (
        <HandoverSheet
          learner={activeLearnerObj}
          insight={insightsByLearner.get(activeLearnerObj.id)}
          onClose={() => setSelectedLearnerId(null)}
        />
      )}
    </div>
  );
}
