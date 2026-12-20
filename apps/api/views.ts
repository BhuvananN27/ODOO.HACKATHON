import {
  type School,
  type User,
  type Learner,
  add,
  courses,
  skills,
} from "./data";
import {
  type Clock,
  calendarDaysBetween,
  remaining,
  days,
  licence,
  round,
  pay,
  minute,
  utc,
} from "../../packages/shared/rules";

export const fleetManager = (u: User) => u.role === "admin" || u.role === "officer";
export const staff = (u: User) => ["admin", "owner"].includes(u.role);
export const office = (u: User) =>
  ["admin", "owner", "officer"].includes(u.role);
export function account(s: School, l: Learner, today: string) {
  const tests = s.tests.filter((x) => x.learnerId === l.id),
    last = tests.at(-1);
  const practice = s.attempts.filter((a) => a.learnerId === l.id).slice(-3);
  const ready =
    practice.length === 3 &&
    practice.reduce((n, a) => n + a.score, 0) * 100 >= s.config.ready * 45;
  const dates = l.issued ? licence(l.issued) : undefined;
  const docs = s.documents.filter((d) => d.learnerId === l.id);
  const stage = !l.enrolled
    ? "Trial"
    : last?.result === "Passed"
      ? "Passed"
      : dates && today >= dates.expires
        ? "Expired"
        : last?.result === "Booked"
          ? "Booked"
          : dates && today < dates.earliest
            ? "Waiting"
            : last?.result === "Failed"
              ? "Failed"
              : dates
                ? "Eligible"
                : l.applied
                  ? "Applied"
                  : ["ID", "Address", "Photo"].every((k) =>
                        docs.some((d) => d.kind === k),
                      )
                    ? "Documents"
                    : "Enrolled";
  return {
    ...l,
    ...dates,
    stage,
    ready,
    signature: docs.some((d) => d.kind === "Signature"),
    remaining: remaining(
      courses[l.courseId - 1].count,
      s.lessons.filter((x) => x.learnerId === l.id),
    ),
    owed: round(
      s.invoices
        .filter((x) => x.learnerId === l.id && !x.void)
        .reduce((a, b) => a + b.total - b.paid, 0),
    ),
  };
}
export function notify(
  s: School,
  c: Clock,
  to: string,
  message: string,
  sendOn = c.today,
  lessonId?: number,
) {
  if (
    !lessonId &&
    s.outbox.some(
      (x) => x.to === to && x.message === message && x.sendOn === sendOn,
    )
  )
    return;
  add(s.outbox, { date: c.today, time: c.now, to, message, sendOn, lessonId });
}
export function reminders(s: School, c: Clock) {
  function alert(name: string, date: string) {
    const left = calendarDaysBetween(c.today, date);
    if (left > 30) return;
    const window = left <= 0 ? 0 : left <= 7 ? 7 : left <= 14 ? 14 : 30;
    notify(
      s,
      c,
      "Office",
      name +
        " due " +
        date +
        (window ? " · " + window + "-day alert" : " · due or overdue"),
      days(date, -window),
    );
  }
  for (const v of s.vehicles)
    if (v.status !== "retired")
      for (const k of ["insurance", "rc", "puc", "service"] as const)
        if (v[k]) alert(v.name + " " + k.toUpperCase(), v[k]!);
  for (const l of s.learners)
    if (
      l.issued &&
      !s.tests.some((x) => x.learnerId === l.id && x.result === "Passed")
    )
      alert(l.name + " LL expiry", licence(l.issued).expires);
  for (const e of s.enquiries)
    if (e.followUp && !["Closed", "Enrolled"].includes(e.status))
      notify(
        s,
        c,
        "Office",
        "Follow up with " + e.name + " · " + e.phone,
        e.followUp,
      );
}
/**
 * Creates deduplicated 15-minute pre-lesson reminder notifications in s.outbox
 * for any scheduled lesson starting within the next 15 minutes.
 */
export function lessonReminders(s: School, c: Clock, ms: number): boolean {
  let added = false;
  for (const l of s.lessons) {
    if (l.status !== "scheduled" || l.date !== c.today) continue;
    const diffMin = (utc(l.date, l.time) - ms) / 60000;
    if (diffMin < 0 || diffMin > 15) continue;
    const lrn = s.learners.find((x) => x.id === l.learnerId);
    if (!lrn) continue;
    const veh = s.vehicles.find((x) => x.id === l.vehicleId)?.name ?? "Vehicle";
    const inst =
      s.instructors.find((x) => x.id === l.instructorId)?.name ?? "Instructor";
    const msg = `Reminder (15 min) · Lesson starts at ${l.time} · ${veh} · ${inst}`;
    if (
      !s.outbox.some(
        (n) =>
          n.lessonId === l.id &&
          n.to === lrn.name &&
          n.message.startsWith("Reminder (15 min)"),
      )
    ) {
      add(s.outbox, {
        date: c.today,
        time: c.now,
        to: lrn.name,
        message: msg,
        sendOn: c.today,
        lessonId: l.id,
      });
      added = true;
    }
  }
  return added;
}
/**
 * Strictly role-scoped notification feed for phone/OS push & sound alerts.
 */
export function notificationsFor(
  s: School,
  user: User,
  c: Clock,
  opts?: { excludeSelf?: boolean },
) {
  const isOffice = ["admin", "owner", "officer"].includes(user.role);
  const learnerName =
    user.role === "learner" || user.role === "parent"
      ? s.learners.find((l) => l.id === user.learnerId)?.name
      : undefined;
  const instructorName =
    user.role === "instructor"
      ? s.instructors.find((i) => i.id === user.instructorId)?.name
      : undefined;
  const rows = s.outbox.filter((n) => {
    if (n.to === "Withdrawn" || n.sendOn > c.today) return false;
    if (opts?.excludeSelf && n.senderUserId === user.id) return false;
    if (
      opts?.excludeSelf &&
      instructorName &&
      (n.message.includes(`by ${instructorName}`) ||
        n.message.includes(`${instructorName} requested leave`))
    ) {
      return false;
    }
    if (isOffice) return n.to === "Office";
    if (learnerName) return n.to === learnerName;
    if (instructorName) return n.to === instructorName;
    return false;
  });
  return rows
    .slice()
    .sort((a, b) => b.id - a.id)
    .slice(0, 40)
    .map((n) => {
      const msg = n.message;
      const urgent = /EMERGENCY|BREAKDOWN|SAFETY INCIDENT/i.test(msg);
      const category = urgent
        ? "emergency"
        : /Reminder \(15 min\)/i.test(msg)
          ? "reminder"
          : /Score published|Attendance updated/i.test(msg)
            ? "score"
            : /Booked|Moved|Cancelled/i.test(msg)
              ? "booking"
              : "general";
      return {
        id: n.id,
        date: n.date,
        time: n.time,
        to: n.to,
        message: msg,
        urgent,
        category,
        lessonId: n.lessonId,
      };
    });
}
export function view(s: School, user: User, c: Clock) {
  const { users, quizzes, registrationRequests, registrationInvites, institutionProfile, ...safe } = s;
  const learners = s.learners.map((l) => account(s, l, c.today));
  const common = { ...c, user, courses, skills, config: s.config };
  if (staff(user))
    return {
      ...safe,
      ...(user.role === "owner" ? {
        fleetSummary: { total: s.vehicles.length, operational: s.vehicles.filter(v=>v.status==="operational").length },
        vehicles: [], vehicleAssignments: [], vehicleHistory: [], usage: [], fuel: [], services: [], fines: [],
        audit: s.audit.map(row => /vehicles|incidents|reassignments|usage|fuel|services|fines|vehicle-assignments/.test(row.action)
          ? {...row, detail: "Fleet record updated"} : row),
      } : {}),
      ...common,
      institutionProfile,
      learners,
      invoices: s.invoices.filter((x) => !x.void),
      shares:
        user.role === "owner"
          ? s.shares.map(({ report, ...link }) => link)
          : [],
      breakdowns: user.role === "owner" ? [] : s.breakdowns.map(({ original, ...b }) => b),
      incidents: user.role === "owner" ? [] : (s.incidents ?? []).map((incident) => {
        const vehicle = s.vehicles.find((item) => item.id === incident.vehicleId);
        const instructor = s.instructors.find((item) => item.id === incident.instructorId);
        const lesson = incident.lessonId ? s.lessons.find((item) => item.id === incident.lessonId) : undefined;
        return {
          ...incident,
          vehicleName: incident.vehicleName ?? vehicle?.name ?? `Vehicle #${incident.vehicleId}`,
          registrationNumber: incident.registrationNumber ?? vehicle?.plate ?? "Registration unavailable",
          instructorName: instructor?.name ?? "Instructor",
          learnerName: lesson ? s.learners.find((item) => item.id === lesson.learnerId)?.name : undefined,
        };
      }),
      outbox: s.outbox.filter((x) => x.to !== "Withdrawn"),
    };
  if (user.role === "officer")
    return {
      ...common,
      learners,
      enquiries: s.enquiries,
      documents: s.documents,
      lessons: s.lessons,
      tests: s.tests,
      attempts: s.attempts,
      reviews: s.reviews,
      vehicles: s.vehicles,
      instructors: s.instructors.map((i) => ({ ...i, rate: 0 })),
      leave: s.leave,
      leaveRequests: s.leaveRequests ?? [],
      incidents: s.incidents ?? [],
      outbox: s.outbox.filter((x) => x.to !== "Withdrawn"),
      invoices: [],
      payments: [],
      services: s.services, usage: s.usage, fuel: s.fuel, fines: s.fines,
      vehicleAssignments: s.vehicleAssignments, vehicleHistory: s.vehicleHistory,
      breakdowns: s.breakdowns.map(({original,...record})=>record),
      audit: [],
      shares: [],
    };
  const teacher = user.role === "instructor";
  const own = (x: { learnerId: number }) => x.learnerId === user.learnerId;
  const visible = learners.filter((l) => teacher || l.id === user.learnerId);
  const lessons = teacher
    ? s.lessons.filter(
        (x) => x.instructorId === user.instructorId || x.status === "completed",
      )
    : s.lessons.filter(own);
  const routes = new Set(
    lessons
      .filter(
        (x) => x.instructorId === user.instructorId && x.status === "scheduled",
      )
      .map((x) => x.learnerId),
  );
  const instructorVehicleIds = new Set([
    ...(s.vehicleAssignments ?? [])
      .filter((assignment) => assignment.instructorId === user.instructorId && !assignment.endDate)
      .map((assignment) => assignment.vehicleId),
    ...s.lessons
      .filter((lesson) => lesson.instructorId === user.instructorId && lesson.status === "scheduled")
      .map((lesson) => lesson.vehicleId),
  ]);
  return {
    ...common,
    learners: teacher
      ? visible.map((l) => ({
          ...l,
          phone: routes.has(l.id) ? l.phone : "",
          address: routes.has(l.id) ? l.address : "",
          ll: undefined,
          owed: 0,
        }))
      : visible,
    lessons,
    vehicles: s.vehicles
      .filter(v => teacher ? instructorVehicleIds.has(v.id) : lessons.some(l=>l.vehicleId===v.id))
      .map(({id,name,type,gearbox,plate,status,active})=>({id,name,type,gearbox,...(teacher ? {plate,status,active} : lessons.some(l=>l.vehicleId===id&&l.status==="scheduled")?{plate}:{})})),
    vehicleAssignments: (s.vehicleAssignments ?? []).filter((assignment) => assignment.instructorId === user.instructorId && !assignment.endDate),
    instructors: s.instructors.map((i) => ({
      ...i,
      rate: i.id === user.instructorId ? i.rate : 0,
    })),
    leave: s.leave.filter((x) => x.instructorId === user.instructorId),
    invoices: s.invoices.filter((x) => own(x) && !x.void),
    payments: s.payments.filter(own),
    documents: user.role === "learner" ? s.documents.filter(own) : [],
    attempts: s.attempts.filter(own),
    tests: s.tests.filter(own),
    reviews: s.reviews.filter(own),
    enquiries: [],
    outbox: [],
    audit: [],
    services: [],
    usage: [],
    fuel: [],
    fines: [],
    breakdowns: [],
    shares: [],
  };
}
export function report(s: School, range: string, to: string) {
  const from =
    range === "day"
      ? to
      : range === "week"
        ? days(to, -((new Date(to).getUTCDay() + 6) % 7))
        : to.slice(0, 7) + "-01";
  const period = (x: { date: string }) => x.date >= from && x.date <= to;
  const payments = s.payments.filter(period);
  const sum = (a: number[]) => round(a.reduce((x, y) => x + y, 0));
  function group(key: (p: School["payments"][number]) => string) {
    const r: Record<string, number> = {};
    for (const p of payments) {
      const k = key(p);
      r[k] = round((r[k] || 0) + p.amount);
    }
    return r;
  }
  const first = s.tests.filter(
    (t) => t.attempt === 1 && period(t) && t.result !== "Booked",
  );
  const enquiries = s.enquiries.filter(period);
  const vehicles = s.vehicles.map((v) => ({
    name: v.name,
    cost: sum(
      [...s.services, ...s.fuel]
        .filter((x) => period(x) && x.vehicleId === v.id)
        .map((x) => x.cost),
    ),
    breakdowns: s.breakdowns.filter((x) => x.vehicleId === v.id && period(x))
      .length,
  }));
  const instructors = s.instructors.map((i) => {
    const { hours } = pay(
      s.lessons.filter((l) => l.instructorId === i.id && period(l)),
      0,
      false,
    );
    let shifts = 0;
    for (let day = from; day <= to; day = days(day, 1))
      if (
        !s.leave.some(
          (x) => x.instructorId === i.id && x.from <= day && x.to >= day,
        )
      )
        shifts++;
    return {
      name: i.name,
      hours,
      utilisation: shifts
        ? round((6000 * hours) / (shifts * (minute(i.end) - minute(i.start))))
        : 0,
    };
  });
  return {
    range,
    from,
    to,
    income: sum(payments.map((p) => p.amount)),
    receivables: sum(
      s.invoices.filter((x) => !x.void).map((x) => x.total - x.paid),
    ),
    byCourse: group((p) => {
      const l = s.learners.find((x) => x.id === p.learnerId);
      return courses.find((c) => c.id === l?.courseId)?.name ?? "Unknown";
    }),
    byStream: group(
      (p) => s.invoices.find((x) => x.id === p.invoiceId)?.stream ?? "Unknown",
    ),
    byMethod: group((p) => p.method),
    passed: first.filter((t) => t.result === "Passed").length,
    firstAttempts: first.length,
    enquiries: enquiries.length,
    enrolled: enquiries.filter((x) => x.status === "Enrolled").length,
    vehicles,
    instructors,
  };
}
