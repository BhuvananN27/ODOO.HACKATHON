import { z } from "zod";
import {
  type School,
  type User,
  type Incident,
  type LeaveRequest,
  type InstructorLocation,
  add,
  courses,
  skills,
} from "./data";
import { account, notify, staff } from "./views";
import { requireThat, id } from "./actions";
import {
  type Clock,
  days,
  late,
  pay,
  utc,
} from "../../packages/shared/rules";

const isoDate = z
  .iso.date()
  .refine((x) => x >= "1900-01-01" && x < "2200-01-01");
const monthParam = z.string().regex(/^\d{4}-\d{2}$/);
const shortText = z.string().trim().min(2).max(400);

/**
 * 5-Stage Curriculum mapping (matches FirstGear Hackathon spec)
 * onto the existing 12 driving skills stored on lessons.
 */
export const curriculumStages = [
  {
    stage: 1,
    title: "Basic",
    subtitle: "Controls, seating, safe start/stop & road signs",
    skills: ["Clutch control", "Braking", "Steering", "Traffic signs"],
  },
  {
    stage: 2,
    title: "Intermediate",
    subtitle: "Gear shifting, turns, lane discipline & mirrors",
    skills: [
      "Gear changes",
      "Junctions",
      "Lane discipline",
      "Mirrors and blind spots",
    ],
  },
  {
    stage: 3,
    title: "Advanced",
    subtitle: "Roundabouts, defensive judgement & multi-lane flow",
    skills: ["Roundabouts", "Lane discipline", "Braking"],
  },
  {
    stage: 4,
    title: "Special Skill Modules",
    subtitle: "Hill start, reverse parking & parallel parking",
    skills: ["Hill start", "Reverse parking", "Parallel parking"],
  },
  {
    stage: 5,
    title: "Test Prep",
    subtitle: "Mock driving test & final readiness check",
    skills: ["Hill start", "Reverse parking", "Junctions", "Traffic signs"],
  },
] as const;

function ensureCollections(s: School) {
  s.incidents ??= [];
  s.leaveRequests ??= [];
  s.instructorLocations ??= [];
  return {
    incidents: s.incidents,
    leaveRequests: s.leaveRequests,
    instructorLocations: s.instructorLocations,
  };
}

function skillSummary(s: School, learnerId: number, courseId: number) {
  const relevantSkills = skills.filter(
    (k) => courseId !== 1 || !/clutch|gear|reverse|parallel/i.test(k),
  );
  const completed = s.lessons
    .filter(
      (l) => l.learnerId === learnerId && l.status === "completed" && l.scores,
    )
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

  const latest: Record<string, number> = {};
  const previous: Record<string, number> = {};
  let latestNote:
    | { date: string; instructorName: string; note: string; instructorId: number }
    | undefined;

  for (const l of completed) {
    for (const [k, v] of Object.entries(l.scores || {})) {
      if (latest[k] !== undefined) previous[k] = latest[k];
      latest[k] = v;
    }
    if (l.note) {
      latestNote = {
        date: l.date,
        instructorId: l.instructorId,
        instructorName:
          s.instructors.find((i) => i.id === l.instructorId)?.name ??
          "Instructor",
        note: l.note,
      };
    }
  }

  const weakSkills = relevantSkills.filter(
    (k) => latest[k] !== undefined && latest[k] <= 2,
  );
  const ratedValues = relevantSkills
    .map((k) => latest[k])
    .filter((v): v is number => typeof v === "number");
  const averageScore = ratedValues.length
    ? Math.round((ratedValues.reduce((a, b) => a + b, 0) / ratedValues.length) * 10) / 10
    : null;

  const learnerLessons = s.lessons.filter((l) => l.learnerId === learnerId);
  const doneCount = learnerLessons.filter(
    (l) =>
      l.kind === "course" &&
      ["completed", "absent", "late"].includes(l.status),
  ).length;
  const attendance = {
    completed: learnerLessons.filter((l) => l.status === "completed").length,
    absent: learnerLessons.filter((l) => l.status === "absent").length,
    late: learnerLessons.filter((l) => l.status === "late").length,
    cancelled: learnerLessons.filter((l) => l.status === "cancelled").length,
  };
  const totalCount = courses.find((c) => c.id === courseId)?.count ?? 0;

  let estimatedStage = 1;
  if (ratedValues.length >= 2 && (averageScore ?? 0) >= 2.5) estimatedStage = 2;
  if (doneCount >= Math.max(4, Math.floor(totalCount * 0.35)))
    estimatedStage = Math.max(estimatedStage, 3);
  if (
    latest["Hill start"] !== undefined ||
    latest["Reverse parking"] !== undefined ||
    doneCount >= Math.max(6, Math.floor(totalCount * 0.55))
  )
    estimatedStage = Math.max(estimatedStage, 4);
  if (
    ratedValues.length >= Math.min(4, relevantSkills.length) &&
    weakSkills.length === 0 &&
    (averageScore ?? 0) >= 4
  )
    estimatedStage = 5;

  return {
    latest,
    previous,
    weakSkills,
    averageScore,
    latestNote,
    doneCount,
    totalCount,
    attendance,
    estimatedStage,
  };
}

/**
 * Conflict-free read handler for `/api/v1/instructor/*`.
 * Returns `null` if the route is not owned by the instructor module.
 */
export function handleInstructorGet(
  s: School,
  user: User,
  c: Clock,
  route: string,
  query: unknown,
) {
  if (!route.startsWith("/instructor/")) return null;
  requireThat(
    user.role === "instructor" || staff(user),
    "Instructor access required",
    403,
  );

  if (route === "/instructor/location") {
    const q = z.object({ instructorId: id.optional() }).parse(query ?? {});
    const targetId =
      staff(user) && q.instructorId
        ? q.instructorId
        : user.instructorId ?? s.instructors[0]?.id;
    const { instructorLocations } = ensureCollections(s);
    const row = instructorLocations.find((x) => x.instructorId === targetId);
    return row ?? { instructorId: targetId ?? null, sharing: false, lat: null, lng: null, updatedAt: null };
  }

  if (route === "/instructor/learner-location") {
    requireThat(
      user.role === "instructor" || staff(user),
      "Instructor access required",
      403,
    );
    const q = z.object({ lessonId: id.optional() }).parse(query ?? {});
    const targetInstructorId =
      user.role === "instructor" ? user.instructorId : undefined;
    const lesson = q.lessonId
      ? s.lessons.find((l) => l.id === q.lessonId)
      : s.lessons
          .filter(
            (l) =>
              (!targetInstructorId || l.instructorId === targetInstructorId) &&
              l.status === "scheduled" &&
              l.date === c.today,
          )
          .sort((a, b) => a.time.localeCompare(b.time))[0];
    if (!lesson && !q.lessonId) {
      return { lessonId: null, trackingAllowed: false, live: null };
    }
    requireThat(lesson, "Lesson not found", 404);
    requireThat(
      staff(user) || lesson.instructorId === user.instructorId,
      "You cannot track another instructor's learner",
      403,
    );
    const trackingAllowed =
      lesson.date === c.today && lesson.status === "scheduled";
    const learner = s.learners.find((l) => l.id === lesson.learnerId);
    const loc = trackingAllowed
      ? (s.learnerLocations ?? []).find(
          (x) =>
            x.learnerId === lesson.learnerId &&
            x.sharing &&
            x.lat !== null &&
            x.lng !== null,
        )
      : undefined;
    return {
      lessonId: lesson.id,
      learnerId: lesson.learnerId,
      learnerName: learner?.name ?? "Learner",
      trackingAllowed,
      live: loc
        ? { lat: loc.lat, lng: loc.lng, updatedAt: loc.updatedAt }
        : null,
    };
  }

  if (route === "/instructor/dashboard") {
    const q = z
      .object({
        date: isoDate.optional(),
        month: monthParam.optional(),
        instructorId: id.optional(),
      })
      .parse(query ?? {});

    const targetInstructorId =
      user.role === "instructor" ? user.instructorId : q.instructorId ?? 1;
    const profile = s.instructors.find((i) => i.id === targetInstructorId);
    requireThat(profile, "Instructor profile not found", 404);

    const activeDate = q.date ?? c.today;
    const activeMonth = q.month ?? activeDate.slice(0, 7);

    const myLessons = s.lessons.filter((l) => l.instructorId === profile.id);
    const monthLessons = myLessons.filter((l) =>
      l.date.startsWith(activeMonth),
    );
    const earnings = pay(monthLessons, profile.rate, s.config.payLate);

    const dayLessons = myLessons.filter((l) => l.date === activeDate);
    const nowMs = utc(c.today, c.now);
    const pendingAssessmentCount = myLessons.filter(
      (l) =>
        l.status === "scheduled" &&
        l.kind !== "test" &&
        utc(l.date, l.time) <= nowMs,
    ).length;

    const assignedLearnerIds = new Set(myLessons.map((l) => l.learnerId));
    const activeScheduledLearnerIds = new Set(
      myLessons
        .filter((l) => l.status === "scheduled")
        .map((l) => l.learnerId),
    );

    const learnerInsights = s.learners
      .map((l) => {
        const summary = skillSummary(s, l.id, l.courseId);
        const acc = account(s, l, c.today);
        const isAssigned = assignedLearnerIds.has(l.id);
        const hasScheduled = activeScheduledLearnerIds.has(l.id);
        return {
          learnerId: l.id,
          name: l.name,
          courseId: l.courseId,
          stage: acc.stage,
          ready: acc.ready,
          remaining: acc.remaining,
          assignedToMe: isAssigned,
          hasScheduledWithMe: hasScheduled,
          ...summary,
          // Keep pickup/phone scoped strictly to active scheduled students.
          phone: hasScheduled || staff(user) ? l.phone : "",
          address: hasScheduled || staff(user) ? l.address : "",
        };
      })
      .sort((a, b) => Number(b.hasScheduledWithMe) - Number(a.hasScheduledWithMe));

    const { incidents, leaveRequests } = ensureCollections(s);
    const myIncidents = incidents
      .filter((x) => staff(user) || x.instructorId === profile.id)
      .sort((a, b) => b.id - a.id)
      .map((x) => {
        const v = s.vehicles.find((veh) => veh.id === x.vehicleId);
        const l = x.lessonId
          ? s.lessons.find((les) => les.id === x.lessonId)
          : undefined;
        const lrn = l
          ? s.learners.find((p) => p.id === l.learnerId)
          : undefined;
        return {
          ...x,
          vehicleName: x.vehicleName ?? v?.name ?? `Vehicle #${x.vehicleId}`,
          registrationNumber: x.registrationNumber ?? v?.plate ?? "Registration unavailable",
          vehicleStatus: v?.status ?? "unknown",
          learnerName: lrn?.name ?? null,
          lessonDate: l?.date ?? null,
          lessonTime: l?.time ?? null,
        };
      });

    const myLeaveRequests = leaveRequests
      .filter((x) => x.instructorId === profile.id)
      .sort((a, b) => b.id - a.id);

    return {
      profile: {
        id: profile.id,
        name: profile.name,
        woman: profile.woman,
        start: profile.start,
        end: profile.end,
        rate: profile.rate,
      },
      curriculum: curriculumStages,
      monthSummary: {
        month: activeMonth,
        hours: earnings.hours,
        pay: earnings.pay,
        completedCount: monthLessons.filter((l) => l.status === "completed")
          .length,
        lateCount: monthLessons.filter((l) => l.status === "late").length,
        absentCount: monthLessons.filter((l) => l.status === "absent").length,
        cancelledCount: monthLessons.filter((l) => l.status === "cancelled")
          .length,
      },
      monthLessons: monthLessons
        .slice()
        .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))
        .map((l) => {
          const isPaid =
            l.status === "completed" ||
            (l.status === "late" && s.config.payLate);
          const earned = isPaid
            ? Math.round(((l.minutes * profile.rate) / 60) * 100) / 100
            : 0;
          return {
            id: l.id,
            date: l.date,
            time: l.time,
            minutes: l.minutes,
            kind: l.kind,
            status: l.status,
            learnerName:
              s.learners.find((lrn) => lrn.id === l.learnerId)?.name ??
              "Learner",
            vehicleName:
              s.vehicles.find((veh) => veh.id === l.vehicleId)?.name ??
              `Vehicle #${l.vehicleId}`,
            earned,
          };
        }),
      daySummary: {
        date: activeDate,
        scheduledCount: dayLessons.filter((l) => l.status === "scheduled")
          .length,
        completedCount: dayLessons.filter((l) => l.status === "completed")
          .length,
        totalMinutes: dayLessons
          .filter((l) => ["scheduled", "completed"].includes(l.status))
          .reduce((sum, l) => sum + l.minutes, 0),
        pickupCount: dayLessons.filter(
          (l) => l.pickup && ["scheduled", "completed"].includes(l.status),
        ).length,
        pendingAssessmentCount,
      },
      learnerInsights,
      incidents: myIncidents,
      leave: s.leave.filter((x) => x.instructorId === profile.id),
      leaveRequests: myLeaveRequests,
    };
  }

  throw Object.assign(new Error("Not found"), { statusCode: 404 });
}

/**
 * Conflict-free write handler for `/api/v1/instructor/*`.
 * Returns `undefined` if handled with no body, or `null` if route does not belong here.
 */
export function handleInstructorPost(
  s: School,
  user: User,
  c: Clock,
  ms: number,
  route: string,
  body: unknown,
): { handled: true; result: unknown } | null {
  if (!route.startsWith("/instructor/")) return null;
  requireThat(
    user.role === "instructor" || staff(user),
    "Instructor access required",
    403,
  );

  const { incidents, leaveRequests } = ensureCollections(s);
  const parts = route.split("/");
  // ["", "instructor", resource, key?, verb?]
  const resource = parts[2];
  const key = parts[3];
  const verb = parts[4];

  // 1. One-tap Vehicle Breakdown / Safety / Delay Incident trigger
  // Pushes cleanly into Admin's rescue queue (outbox + incidents) without
  // overriding Admin's exclusive `/vehicles/:id/breakdown` reassignment endpoint.
  if (resource === "incidents" && !key) {
    const p = z
      .object({
        lessonId: id.optional(),
        vehicleId: id.optional(),
        type: z.enum(["breakdown", "safety", "delay"]).default("breakdown"),
        severity: z.enum(["urgent", "normal"]).default("urgent"),
        urgency: z.enum(["critical", "high", "medium", "low"]).optional(),
        reason: shortText,
        description: z.string().trim().max(1200).default(""),
        location: z.string().trim().max(240).default(""),
        attachment: z.string().max(4_200_000).regex(/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/]+=*$/).optional(),
      })
      .parse(body);

    requireThat(
      p.lessonId || p.vehicleId,
      "Select a lesson or vehicle for the incident report",
      400,
    );

    const linkedLesson = p.lessonId
      ? s.lessons.find((l) => l.id === p.lessonId)
      : undefined;
    if (p.lessonId) {
      requireThat(linkedLesson, "Lesson not found", 404);
      requireThat(
        staff(user) || linkedLesson.instructorId === user.instructorId,
        "You can only report incidents for your own lessons",
        403,
      );
    }

    const vehicleId = linkedLesson?.vehicleId ?? p.vehicleId!;
    const vehicle = s.vehicles.find((v) => v.id === vehicleId);
    requireThat(vehicle, "Vehicle not found", 404);
    if (user.role === "instructor") {
      const assigned = (s.vehicleAssignments ?? []).some(
        (assignment) => assignment.instructorId === user.instructorId && assignment.vehicleId === vehicleId && !assignment.endDate,
      );
      const usedOnOwnLesson = s.lessons.some(
        (lesson) => lesson.instructorId === user.instructorId && lesson.vehicleId === vehicleId && lesson.status === "scheduled",
      );
      requireThat(assigned || usedOnOwnLesson, "You can only report a vehicle assigned to you or used on one of your lessons", 403);
    }

    const instructorId =
      linkedLesson?.instructorId ?? user.instructorId ?? 0;
    const instructorName =
      s.instructors.find((i) => i.id === instructorId)?.name ?? user.name;
    const learnerName = linkedLesson
      ? s.learners.find((x) => x.id === linkedLesson.learnerId)?.name
      : undefined;

    const record = add<Incident>(incidents, {
      vehicleId: vehicle.id,
      vehicleName: vehicle.name,
      registrationNumber: vehicle.plate,
      lessonId: linkedLesson?.id,
      instructorId,
      reportedByUserId: user.id,
      type: p.type,
      severity: p.severity,
      urgency: p.urgency,
      reason: p.reason,
      description: p.description || undefined,
      location: p.location,
      attachment: p.attachment,
      date: c.today,
      time: c.now,
      status: "open",
    });

    const prefix =
      p.type === "breakdown"
        ? `${(p.urgency ?? "high").toUpperCase()} BREAKDOWN`
        : p.type === "safety"
          ? "SAFETY INCIDENT"
          : "DELAY ALERT";
    const slotMeta = linkedLesson
      ? ` · Lesson #${linkedLesson.id} (${learnerName ?? "Learner"}, ${linkedLesson.date} ${linkedLesson.time})`
      : "";
    const locMeta = p.location ? ` · Location: ${p.location}` : "";
    const descriptionMeta = p.description ? ` · ${p.description}` : "";
    notify(
      s,
      c,
      "Office",
      `${prefix} · ${vehicle.name} (${vehicle.plate}) reported by ${instructorName}${slotMeta} · ${p.reason}${descriptionMeta}${locMeta}`.slice(0, 1200),
    );

    // Notify every upcoming booked learner on this vehicle / linked lesson
    const affectedLessons = s.lessons.filter(
      (l) =>
        l.status === "scheduled" &&
        l.date >= c.today &&
        (l.id === linkedLesson?.id || l.vehicleId === vehicle.id),
    );
    const notifiedLearnerIds = new Set<number>();
    for (const affected of affectedLessons) {
      if (notifiedLearnerIds.has(affected.learnerId)) continue;
      notifiedLearnerIds.add(affected.learnerId);
      const lrn = s.learners.find((x) => x.id === affected.learnerId);
      if (!lrn) continue;
      notify(
        s,
        c,
        lrn.name,
        `${prefix} · ${vehicle.name} (${vehicle.plate}) · Reason: ${p.reason} · Instructor: ${instructorName}${locMeta} · Your lesson on ${affected.date} ${affected.time} may be updated.`.slice(
          0,
          480,
        ),
        c.today,
        affected.id,
      );
    }

    return {
      handled: true,
      result: {
        ...record,
        vehicleName: vehicle.name,
      },
    };
  }

  // Admin can acknowledge an instructor incident from Rescue queue
  if (resource === "incidents" && key && verb === "acknowledge") {
    requireThat(staff(user), "Office access required", 403);
    const inc = incidents.find((x) => x.id === id.parse(key));
    requireThat(inc, "Incident not found", 404);
    inc.status = "acknowledged";
    return { handled: true, result: inc };
  }

  if (resource === "incidents" && key && verb === "status") {
    requireThat(staff(user), "Office access required", 403);
    const p = z.object({ status: z.enum(["open", "acknowledged", "recovery_assigned", "under_repair", "resolved"]) }).parse(body);
    const inc = incidents.find((x) => x.id === id.parse(key));
    requireThat(inc, "Incident not found", 404);
    inc.status = p.status;
    return { handled: true, result: inc };
  }

  // 2. Instructor Lesson Cancel with <3-hour late-cancellation penalty enforcement
  if (resource === "lessons" && key && verb === "cancel") {
    const lessonId = id.parse(key);
    const l = s.lessons.find((x) => x.id === lessonId);
    requireThat(l, "Lesson not found", 404);
    requireThat(
      staff(user) || l.instructorId === user.instructorId,
      "You can only cancel your own assigned lessons",
      403,
    );
    requireThat(
      l.status === "scheduled" && l.kind !== "test" && utc(l.date, l.time) > ms,
      "Only future scheduled lessons may be cancelled",
    );

    const p = z
      .object({
        reason: z.string().trim().max(300).default("Reported via instructor app"),
      })
      .parse(body ?? {});

    const isLate = late(l, ms);
    const inv =
      !isLate && l.invoiceId
        ? s.invoices.find((x) => x.id === l.invoiceId)
        : undefined;
    if (inv) {
      requireThat(
        !inv.paid,
        "Paid lesson needs rebooking. Contact the office.",
      );
    }

    l.status = isLate ? "late" : "cancelled";
    l.note = l.note
      ? `${l.note}\n[Cancelled] ${p.reason}`
      : `[Cancelled · ${isLate ? "<3h late, counts toward balance" : ">=3h notice, balance preserved"}] ${p.reason}`;

    if (inv) inv.void = true;

    for (const n of s.outbox)
      if (n.lessonId === l.id && n.sendOn >= c.today) n.to = "Withdrawn";

    const learnerRow = s.learners.find((x) => x.id === l.learnerId);
    const vehicleRow = s.vehicles.find((x) => x.id === l.vehicleId);
    const instructorRow = s.instructors.find((x) => x.id === l.instructorId);
    const detail = `${l.date} ${l.time} · ${vehicleRow?.name ?? "Vehicle"} · ${instructorRow?.name ?? user.name}`;

    notify(
      s,
      c,
      learnerRow?.name ?? "Learner",
      `Cancelled (${isLate ? "late — lesson counted" : "balance preserved"}) · ${detail} · ${p.reason}`,
    );
    notify(
      s,
      c,
      "Office",
      `Instructor cancel · ${learnerRow?.name ?? "Learner"} · ${detail} · ${p.reason}`,
    );

    return {
      handled: true,
      result: { id: l.id, status: l.status, late: isLate },
    };
  }

  // 3. Instructor Leave Request (flags colliding scheduled lessons for Office handoff)
  if (resource === "leave-request" && !key) {
    const p = z
      .object({
        from: isoDate,
        to: isoDate,
        reason: shortText,
      })
      .parse(body);

    const instructorId = user.instructorId;
    requireThat(
      instructorId,
      "Leave requests must be submitted by an instructor account",
      400,
    );
    requireThat(p.from >= c.today, "Start date must be today or later", 400);
    requireThat(p.from <= p.to, "End date must be on or after start date", 400);
    requireThat(
      p.to <= days(c.today, 180),
      "Leave request cannot exceed 180 days ahead",
      400,
    );
    requireThat(
      !leaveRequests.some(
        (x) =>
          x.instructorId === instructorId &&
          x.status === "pending" &&
          x.from <= p.to &&
          x.to >= p.from,
      ),
      "You already have a pending leave request overlapping these dates",
      409,
    );

    const affectedLessons = s.lessons.filter(
      (l) =>
        l.instructorId === instructorId &&
        l.status === "scheduled" &&
        l.date >= p.from &&
        l.date <= p.to,
    );
    const reqRecord = add<LeaveRequest>(leaveRequests, {
      instructorId,
      from: p.from,
      to: p.to,
      reason: p.reason,
      date: c.today,
      status: "pending",
      affectedLessonIds: affectedLessons.map((l) => l.id),
    });

    const name =
      s.instructors.find((i) => i.id === instructorId)?.name ?? user.name;
    const conflictNote = affectedLessons.length
      ? ` (${affectedLessons.length} scheduled lesson(s) need cover)`
      : " (no scheduled conflicts)";
    notify(
      s,
      c,
      "Office",
      `Leave request · ${name} · ${p.from} to ${p.to} · ${p.reason}${conflictNote}`,
    );

    return {
      handled: true,
      result: {
        ...reqRecord,
        affectedCount: affectedLessons.length,
      },
    };
  }

  // Withdraw a pending leave request submitted by the instructor
  if (resource === "leave-request" && key && verb === "cancel") {
    const reqRecord = leaveRequests.find((x) => x.id === id.parse(key));
    requireThat(reqRecord, "Leave request not found", 404);
    requireThat(
      staff(user) || reqRecord.instructorId === user.instructorId,
      "You can only withdraw your own leave requests",
      403,
    );
    requireThat(
      reqRecord.status === "pending",
      "Only pending leave requests can be cancelled",
      409,
    );
    reqRecord.status = "cancelled";
    const name =
      s.instructors.find((i) => i.id === reqRecord.instructorId)?.name ??
      user.name;
    notify(
      s,
      c,
      "Office",
      `Leave request cancelled · ${name} · ${reqRecord.from} to ${reqRecord.to}`,
    );
    return { handled: true, result: reqRecord };
  }

  // 4. Instructor live GPS location broadcast (scoped to lesson-day learner view)
  if (resource === "location" && !key) {
    const p = z
      .object({
        sharing: z.boolean().default(true),
        lat: z.number().finite().min(-90).max(90).optional(),
        lng: z.number().finite().min(-180).max(180).optional(),
        instructorId: id.optional(),
      })
      .parse(body);

    const targetId =
      staff(user) && p.instructorId ? p.instructorId : user.instructorId;
    requireThat(
      targetId && s.instructors.some((i) => i.id === targetId),
      "Instructor profile required",
      400,
    );
    if (p.sharing) {
      requireThat(
        p.lat !== undefined && p.lng !== undefined,
        "Valid latitude and longitude are required when sharing location",
        400,
      );
    }

    const { instructorLocations } = ensureCollections(s);
    const updatedAt = new Date(ms).toISOString();
    const record: InstructorLocation = p.sharing
      ? {
          instructorId: targetId,
          lat: p.lat!,
          lng: p.lng!,
          updatedAt,
          sharing: true,
        }
      : {
          instructorId: targetId,
          lat: null,
          lng: null,
          updatedAt,
          sharing: false,
        };

    const existingIdx = instructorLocations.findIndex(
      (x) => x.instructorId === targetId,
    );
    if (existingIdx >= 0) instructorLocations[existingIdx] = record;
    else instructorLocations.push(record);

    return {
      handled: true,
      result: record,
    };
  }

  throw Object.assign(new Error("Not found"), { statusCode: 404 });
}
