import { documentData as binary } from "./uploads";
import { randomBytes } from "node:crypto";
import { quiz } from "./practice";
import { z } from "zod";
import {
  type School,
  type User,
  type Fault,
  type Learner,
  add,
  courses,
  skills,
  hash,
} from "./data";
import { type Store } from "./store";
import { account, notify, office, staff, report, fleetManager } from "./views";
import {
  type Clock,
  type Lesson,
  allowed,
  choices,
  licence,
  days,
  at,
  bill,
  minute,
  practised,
  recover,
  late,
  round,
  utc,
  windowOf,
  active,
} from "../../packages/shared/rules";

export function requireThat(
  value: unknown,
  msg: string,
  statusCode = 409,
): asserts value {
  if (!value) throw Object.assign(new Error(msg), { statusCode });
}
export const id = z.coerce.number().int().positive();
const str = z.string().trim().min(1).max(500);
const date = z.iso.date().refine((x) => x >= "1900-01-01" && x < "2200-01-01");
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const slot = time.refine((t) => minute(t) % 15 === 0, "Use 15 minute steps");
const money = z.number().min(0).max(10000000).multipleOf(0.01);
const woman = z.enum(["any", "preferred", "required"]);
const preferences = z.object({
  date,
  pickup: z.boolean().default(false),
  woman: woman.default("any"),
});
const selection = preferences.extend({
  time: slot,
  vehicleId: id.optional(),
  instructorId: id.optional(),
  extra: z.boolean().optional(),
});
function find<T extends { id: number }>(rows: T[], key: unknown) {
  const target = id.parse(key);
  const row = rows.find((r) => r.id === target);
  requireThat(row, "Record not found", 404);
  return row;
}
function access(ok: boolean) {
  requireThat(ok, "You do not have permission", 403);
}
function learner(s: School, user: User, key: unknown) {
  const l = find(s.learners, key);
  access(office(user) || (user.role === "learner" && user.learnerId === l.id));
  return l;
}
function draft(
  s: School,
  l: Learner,
  p: z.infer<typeof preferences>,
  extra = false,
  old?: Lesson,
): Lesson {
  const course = courses[l.courseId - 1];
  if (old) {
    requireThat(
      old.status === "scheduled" &&
        old.learnerId === l.id &&
        old.kind !== "test",
      "Only scheduled lessons may move",
    );
    return { ...old, ...p };
  }
  const kind = !l.enrolled
    ? "trial"
    : course.id === 4
      ? "refresher"
      : extra || account(s, l, p.date).remaining === 0
        ? "extra"
        : "course";
  if (kind === "trial")
    requireThat(
      !s.lessons.some(
        (x) =>
          x.learnerId === l.id &&
          x.kind === "trial" &&
          x.status !== "cancelled",
      ),
      "Trial already booked",
    );
  return {
    id: 0,
    learnerId: l.id,
    instructorId: 0,
    vehicleId: 0,
    time: "06:00",
    kind,
    minutes: kind === "trial" ? s.config.trial : course.minutes,
    status: "scheduled",
    ...p,
  };
}
function options(s: School, ms: number, l: Lesson, time: string) {
  const learnerRow = find(s.learners, l.learnerId);
  const course = courses.find((c) => c.id === learnerRow.courseId);
  requireThat(course, "Course not found", 404);
  const type = course.type;
  if (utc(l.date, time) - (l.pickup ? s.config.buffer : 0) * 60000 < ms)
    return [];
  return choices(
    s,
    l,
    type,
    time,
    new Set([l.id]),
    practised(s.lessons, l.learnerId),
  );
}
export function availability(s: School, user: User, ms: number, q: unknown) {
  const p = preferences
    .extend({
      learnerId: id,
      pickup: z
        .enum(["true", "false"])
        .default("false")
        .transform((x) => x === "true"),
      moveId: id.optional(),
    })
    .parse(q);
  const l = learner(s, user, p.learnerId);
  const lesson = draft(
    s,
    l,
    preferences.parse(p),
    false,
    p.moveId ? find(s.lessons, p.moveId) : undefined,
  );
  const slots = [];
  for (let t = 360; t + lesson.minutes <= 1200; t += 15) {
    const best = options(s, ms, lesson, at(t))[0];
    if (best)
      slots.push({
        time: best.lesson.time,
        instructorId: best.lesson.instructorId,
        vehicleId: best.lesson.vehicleId,
        vehicleName: s.vehicles.find(v=>v.id===best.lesson.vehicleId)?.name,
      });
  }
  return slots;
}

export function mutate(
  s: School,
  user: User,
  c: Clock,
  ms: number,
  route: string,
  body: unknown,
  db: Store,
) {
  const { today } = c;
  const [, resource, key, verb] = route.split("/");
  function invoice(l: Learner, stream: string, fee: number, government = 0) {
    return add(s.invoices, {
      learnerId: l.id,
      stream,
      date: today,
      createdAt: new Date(ms).toISOString(),
      paid: 0,
      ...bill(fee, government, s.config.gst),
    });
  }
  function upload(l: Learner, kind: string, data: string) {
    requireThat(
      !["Photo", "Signature"].includes(kind) || data.startsWith("data:image/"),
      "An image is required",
    );
    const d = add(s.documents, { learnerId: l.id, date: today, kind });
    db.save(d.id, data);
    return { id: d.id };
  }
  function schedule(l: Lesson, action: string) {
    for (const n of s.outbox)
      if (n.lessonId === l.id && n.sendOn >= today) {
        n.to = "Withdrawn";
      }
    const to = find(s.learners, l.learnerId).name;
    const message =
      l.date +
      " " +
      l.time +
      " · " +
      find(s.vehicles, l.vehicleId).name +
      " · " +
      find(s.instructors, l.instructorId).name;
    notify(s, c, to, action + " · " + message);
    notify(
      s,
      c,
      find(s.instructors, l.instructorId).name,
      action + " · " + to + " · " + message,
    );
    if (l.status === "scheduled" && l.date > today)
      notify(s, c, to, "Tomorrow · " + message, days(l.date, -1), l.id);
  }
  if (route === "/enquiries") {
    const p = z
      .object({
        name: str.max(80),
        phone: z
          .string()
          .trim()
          .regex(/^[+\d\s()-]{7,24}$/)
          .refine((x) => x.replace(/\D/g, "").length >= 7),
        courseId: id.max(4),
        address: z.string().max(300).default(""),
        time: z.union([time, z.literal("")]).default(""),
        hasLL: z.boolean().default(false),
        trial: z.boolean().default(false),
        channel: z.enum(["Call", "Walk-in", "WhatsApp", "Web"]).default("Web"),
      })
      .parse(body);
    const e = add(s.enquiries, {
      ...p,
      status: "New",
      date: today,
      followUp: days(today, 1),
      ...(user.role === "learner" && user.approved === false
        ? { userId: user.id }
        : {}),
    });
    return { id: e.id };
  }
  if (route === "/documents") {
    const p = z
      .object({
        learnerId: id,
        kind: z.enum(["ID", "Address", "Photo", "Signature"]),
        data: binary,
      })
      .parse(body);
    return upload(learner(s, user, p.learnerId), p.kind, p.data);
  }
  if (resource === "lessons" && verb === "complete") {
    const l = find(s.lessons, key);
    access(
      staff(user) ||
        (user.role === "instructor" && l.instructorId === user.instructorId),
    );
    requireThat(
      l.status === "scheduled" &&
        l.kind !== "test" &&
        utc(l.date, l.time) <= ms,
      "Lesson must have started and still be open",
    );
    const p = z
      .union([
        z.object({ absent: z.literal(true) }),
        z.object({
          note: str,
          scores: z
            .record(z.string(), z.number().int().min(1).max(5))
            .refine(
              (x) =>
                Object.keys(x).length > 0 &&
                Object.keys(x).every((k) => skills.includes(k)),
            ),
        }),
      ])
      .parse(body);
    if ("absent" in p) {
      l.status = "absent";
      const learnerName = find(s.learners, l.learnerId).name;
      const instName = find(s.instructors, l.instructorId).name;
      notify(
        s,
        c,
        learnerName,
        `Attendance updated · Marked absent for ${l.date} ${l.time} · ${instName}`,
      );
    } else {
      Object.assign(l, p, { status: "completed" });
      const learnerName = find(s.learners, l.learnerId).name;
      const instName = find(s.instructors, l.instructorId).name;
      const entries = Object.entries(p.scores);
      const avg =
        Math.round(
          (entries.reduce((sum, [, v]) => sum + v, 0) / entries.length) * 10,
        ) / 10;
      const summary = entries
        .slice(0, 3)
        .map(([k, v]) => `${k} ${v}/5`)
        .join(", ");
      notify(
        s,
        c,
        learnerName,
        `Score published · Avg ${avg}/5 (${summary}) · ${l.date} ${l.time} · ${instName} · ${p.note}`.slice(
          0,
          480,
        ),
      );
    }
    return { id: l.id, status: l.status };
  }
  if (resource === "lessons") {
    const old = key ? find(s.lessons, key) : undefined;
    const l = learner(
      s,
      user,
      old?.learnerId ?? z.object({ learnerId: id }).parse(body).learnerId,
    );
    if (old) {
      requireThat(
        old.status === "scheduled" &&
          old.kind !== "test" &&
          utc(old.date, old.time) > ms,
        "Only future scheduled lessons may change",
      );
      if (verb === "cancel") {
        old.status = late(old, ms) ? "late" : "cancelled";
        if (old.status === "cancelled" && old.invoiceId) {
          const bill = find(s.invoices, old.invoiceId);
          requireThat(
            !bill.paid,
            "Paid lesson needs rebooking. Contact the office.",
          );
          bill.void = true;
        }
        schedule(old, "Cancelled");
        return { id: old.id, status: old.status };
      }
      requireThat(verb === "move", "Unknown action", 400);
      requireThat(
        office(user) || !late(old, ms),
        "Contact the office to move within three hours",
      );
    }
    const p = selection.parse(body);
    const d = draft(s, l, preferences.parse(p), p.extra, old);
    if (d.pickup) requireThat(l.address, "A pickup address is needed");
    const match = options(s, ms, d, p.time).find(
      (x) =>
        (!p.instructorId || p.instructorId === x.lesson.instructorId) &&
        (!p.vehicleId || p.vehicleId === x.lesson.vehicleId),
    );
    requireThat(
      match,
      "Slot unavailable. Check the shift, pickup buffer, instructor and vehicle.",
    );
    const lesson = old
      ? Object.assign(old, match.lesson)
      : add(s.lessons, match.lesson);
    if (!old && d.kind === "extra")
      lesson.invoiceId = invoice(l, "Extra lessons", s.config.extra).id;
    if (!old && d.kind === "refresher")
      lesson.invoiceId = invoice(l, "Refresher", courses[3].price).id;
    schedule(lesson, old ? "Moved" : "Booked");
    return {
      id: lesson.id,
      vehicleId: lesson.vehicleId,
      instructorId: lesson.instructorId,
      date: lesson.date,
      time: lesson.time,
    };
  }
  if (resource === "learners" && key && verb === "enrol") {
    const l = learner(s, user, key);
    requireThat(!l.enrolled, "Already enrolled");
    const hasCompletedTrial = s.lessons.some(
      (x) =>
        x.learnerId === l.id &&
        x.kind === "trial" &&
        x.status === "completed",
    );
    requireThat(
      office(user) || hasCompletedTrial,
      "Complete your trial lesson before enrolling",
    );
    const p = z
      .object({
        fullLicence: z.boolean().default(false),
        government: money.default(0),
      })
      .parse(body ?? {});
    requireThat(
      p.fullLicence || l.courseId !== 4,
      "A refresher requires a driving licence",
    );
    l.enrolled = true;
    l.date = today;
    l.fullLicence = p.fullLicence || l.fullLicence;
    const matchedEnquiry = s.enquiries.find(
      (e) =>
        e.phone === l.phone ||
        e.name.trim().toLowerCase() === l.name.trim().toLowerCase(),
    );
    if (matchedEnquiry) matchedEnquiry.status = "Enrolled";
    const course = courses[l.courseId - 1];
    if (l.courseId !== 4)
      invoice(l, "Course fees", course.price, p.government);
    else if (p.government) invoice(l, "Licence services", 0, p.government);
    notify(
      s,
      c,
      "Office",
      `${l.name} enrolled in ${course.name} after trial`,
    );
    return { learnerId: l.id, enrolled: true };
  }
  if (resource === "reviews") {
    const l = learner(s, user, user.learnerId);
    requireThat(
      account(s, l, today).stage === "Passed",
      "Review after passing the test",
    );
    const note = z.object({ note: str }).parse(body).note;
    return add(s.reviews, { learnerId: l.id, date: today, note });
  }
  if (resource === "practice") {
    const l = learner(s, user, user.learnerId);
    if (key === "start") {
      const { questions, correct } = quiz();
      const q = add(s.quizzes, { learnerId: l.id, correct });
      return { id: q.id, questions };
    }
    const { answers } = z
      .object({ answers: z.array(z.number().int().min(0).max(2)).length(15) })
      .parse(body);
    const q = find(s.quizzes, key);
    requireThat(
      q.learnerId === l.id && q.correct.length,
      "Attempt unavailable",
    );
    const correct = q.correct;
    q.correct = [];
    const score = answers.filter((x, i) => x === correct[i]).length;
    const attempt = add(s.attempts, {
      learnerId: l.id,
      date: today,
      score,
      passed: score >= s.config.pass,
    });
    return { ...attempt, correct };
  }
  access(office(user));
  if (resource === "enquiries") {
    const e = find(s.enquiries, key);
    requireThat(e.status !== "Enrolled", "Already enrolled");
    if (!verb) {
      const p = z
        .object({
          status: z.enum(["Contacted", "Closed"]).optional(),
          followUp: date.optional(),
        })
        .parse(body);
      Object.assign(e, p);
      return { id: e.id, ...p };
    }
    requireThat(["trial", "enrol", "approve"].includes(verb), "Unknown action", 400);
    const l = e.learnerId
      ? find(s.learners, e.learnerId)
      : add(s.learners, {
          name: e.name,
          phone: e.phone,
          time: e.time,
          address: e.address,
          enquiryId: e.id,
          courseId: e.courseId,
          fullLicence: false,
          date: today,
          enrolled: false,
        });
    e.learnerId = l.id;
    // Older staff-entered enquiries can contain the agent’s user ID.
    const linkedUser = e.userId
      ? s.users.find(
          (u) =>
            u.id === e.userId &&
            u.role === "learner" &&
            (u.approved === false || u.learnerId === l.id),
        )
      : undefined;
    if (verb === "approve") {
      requireThat(linkedUser, "This enquiry has no pending learner login", 400);
      if (e.status === "New" || e.status === "Contacted") e.status = "Trial";
      linkedUser.approved = true;
      linkedUser.learnerId = l.id;
      notify(
        s,
        c,
        e.name,
        "Your enquiry has been confirmed by the owner. You can now sign in to access FirstGear.",
      );
      return { learnerId: l.id, approved: true };
    }
    if (verb === "trial") {
      e.trial = true;
      e.status = "Trial";
    } else {
      const p = z
        .object({
          fullLicence: z.boolean().default(false),
          government: money.default(0),
          signature: binary.optional(),
          email: z.email().optional(),
          password: z.string().min(8).max(128).optional(),
        })
        .parse(body);
      requireThat(
        p.fullLicence || l.courseId !== 4,
        "A refresher requires a driving licence",
      );
      e.status = "Enrolled";
      Object.assign(l, {
        date: today,
        enrolled: true,
        fullLicence: p.fullLicence,
      });
      if (linkedUser) {
        linkedUser.approved = true;
        linkedUser.learnerId = l.id;
      }
      if (p.signature) upload(l, "Signature", p.signature);
      if (p.email || p.password) {
        requireThat(
          p.email &&
            p.password &&
            !s.users.some((x) => x.email === p.email?.toLowerCase()),
          "Supply an unused email and password",
        );
        add(s.users, {
          name: l.name,
          email: p.email.toLowerCase(),
          role: "learner",
          learnerId: l.id,
          hash: hash(p.password),
        });
      }
      if (l.courseId !== 4)
        invoice(l, "Course fees", courses[l.courseId - 1].price, p.government);
      else if (p.government) invoice(l, "Licence services", 0, p.government);
    }
    return { learnerId: l.id };
  }
  if (resource === "instructors" || resource === "leave") {
    access(staff(user));
    const leave = resource === "leave";
    const p = leave
      ? z
          .object({ instructorId: id, from: date, to: date, reason: str })
          .parse(body)
      : z.object({ start: slot, end: slot, rate: money }).parse(body);
    const i = find(s.instructors, "instructorId" in p ? p.instructorId : key);
    if ("from" in p) {
      requireThat(p.from <= p.to, "Check leave dates");
      add(s.leave, p);
    } else {
      requireThat(
        p.start >= "06:00" && p.end <= "20:00" && p.start < p.end,
        "Shift must fall between 06:00 and 20:00",
      );
      Object.assign(i, p);
    }
    for (const l of s.lessons.filter(
      (x) =>
        x.instructorId === i.id &&
        x.status === "scheduled" &&
        utc(x.date, x.time) >= ms,
    )) {
      const [start, end] = windowOf(l, s.config.buffer);
      requireThat(
        start >= minute(i.start) &&
          end <= minute(i.end) &&
          !s.leave.some(
            (h) =>
              h.instructorId === i.id && h.from <= l.date && h.to >= l.date,
          ),
        "Move lesson " + l.id + " on " + l.date + " at " + l.time + " first",
      );
    }
    return p;
  }
  if (route === "/licences") {
    const p = z
      .object({
        learnerId: id,
        llTest: date.optional(),
        ll: str.optional(),
        issued: date.optional(),
        applied: z.boolean().optional(),
      })
      .parse(body);
    const l = find(s.learners, p.learnerId);
    requireThat(
      l.enrolled &&
        !s.tests.some((x) => x.learnerId === l.id && x.result !== "Failed"),
      "Enrol first or finish the current test",
    );
    if (p.ll || p.issued) {
      requireThat(
        p.ll && p.issued && p.issued <= today,
        "Enter the LL number and an issue date up to today",
      );
      l.ll = p.ll;
      l.issued = p.issued;
    }
    if (p.applied) l.applied = true;
    if (p.llTest) l.llTest = p.llTest;
    return { learnerId: l.id };
  }
  if (route === "/tests") {
    const p = z
      .object({
        learnerId: id,
        date,
        time: slot,
        override: z.string().trim().max(500).optional(),
      })
      .parse(body);
    const l = find(s.learners, p.learnerId);
    const info = account(s, l, today);
    requireThat(
      l.enrolled && info.earliest && info.expires,
      "Issue the learner licence first",
    );
    requireThat(
      p.date >= info.earliest &&
        p.date < info.expires &&
        utc(p.date, p.time) > ms,
      "Book between " + info.earliest + " and " + days(info.expires, -1),
    );
    requireThat(
      !info.owed || p.override,
      "Clear the balance or supply an override reason",
    );
    const attempts = s.tests.filter((x) => x.learnerId === l.id);
    const last = attempts.at(-1);
    if (last)
      requireThat(
        last.result === "Failed" && p.date >= days(last.date, s.config.retest),
        "Only failed tests can be repeated. Allow " +
          s.config.retest +
          " days.",
      );
    const favourite = practised(s.lessons, l.id)[0];
    requireThat(
      favourite,
      "At least one completed lesson is needed to reserve a practice vehicle",
    );
    const draft: Lesson = {
      id: 0,
      status: "scheduled",
      kind: "test",
      minutes: courses[l.courseId - 1].minutes,
      learnerId: l.id,
      date: p.date,
      time: p.time,
      pickup: false,
      woman: "any",
      vehicleId: favourite,
      instructorId: 0,
    };
    const match = options(s, ms, draft, p.time).find(
      (x) => x.lesson.vehicleId === favourite,
    );
    requireThat(
      match,
      "Practice vehicle " +
        find(s.vehicles, favourite).name +
        " or instructor unavailable. Choose another time.",
    );
    schedule(add(s.lessons, match.lesson), "RTO test");
    const test = add(s.tests, {
      learnerId: l.id,
      date: p.date,
      time: p.time,
      vehicleId: favourite,
      result: "Booked",
      attempt: attempts.length + 1,
    });
    return { id: test.id, learnerId: l.id, override: p.override };
  }
  if (resource === "tests") {
    const test = find(s.tests, key);
    requireThat(
      test.result === "Booked" && utc(test.date, test.time) <= ms,
      "Test must be due and awaiting a result",
    );
    const { result } = z
      .object({ result: z.enum(["Passed", "Failed"]) })
      .parse(body);
    test.result = result;
    const l = find(s.learners, test.learnerId);
    const booking = s.lessons.find(
      (x) =>
        x.kind === "test" &&
        x.learnerId === l.id &&
        x.date === test.date &&
        x.time === test.time,
    );
    requireThat(booking, "Missing test reservation");
    booking.status = "completed";
    notify(
      s,
      c,
      l.name,
      result === "Passed"
        ? "Congratulations! Please leave a review. Ask us about " +
            (l.courseId === 1 ? "Car Learner" : "Refresher") +
            "."
        : "Book extra lessons and arrange a new test from " +
            days(test.date, s.config.retest),
    );
    return test;
  }
  if (route === "/invoices") {
    access(staff(user));
    const p = z
      .object({
        learnerId: id,
        fee: money,
        government: money,
        stream: z.enum(["Extra lessons", "Licence services"]),
      })
      .parse(body);
    requireThat(p.fee + p.government > 0, "Enter a positive amount");
    return invoice(
      find(s.learners, p.learnerId),
      p.stream,
      p.fee,
      p.government,
    );
  }
  if (route === "/payments") {
    access(staff(user));
    const p = z
      .object({
        invoiceId: id,
        expectedPaid: money.optional(),
        amount: money.positive(),
        method: z.enum(["Cash", "Card", "UPI"]),
      })
      .parse(body);
    const b = find(s.invoices, p.invoiceId);
    requireThat(
      p.expectedPaid === undefined || b.paid === p.expectedPaid,
      "This balance has changed. Reopen the invoice to review payments before continuing.",
      409,
    );
    requireThat(
      !b.void && round(b.paid + p.amount) <= b.total,
      "Payment exceeds outstanding balance",
    );
    b.paid = round(b.paid + p.amount);
    return add(s.payments, {
      invoiceId: p.invoiceId,
      method: p.method,
      amount: p.amount,
      date: today,
      paidAt: new Date(ms).toISOString(),
      learnerId: b.learnerId,
    });
  }
  if (resource === "shares") {
    access(user.role === "owner");
    if (verb === "revoke") {
      find(s.shares, key).revoked = true;
      return;
    }
    const { range } = z
      .object({ range: z.enum(["day", "week", "month"]) })
      .parse(body);
    const token = randomBytes(24).toString("hex");
    add(s.shares, {
      range,
      token,
      expires: days(today, 7),
      revoked: false,
      report: report(s, range, today),
    });
    return { token };
  }
  if (["services", "fuel", "usage", "fines"].includes(resource)) {
    access(fleetManager(user));
    const base = z.object({ vehicleId: id, date });
    const { vehicleId } = base.parse(body);
    const v = find(s.vehicles, vehicleId);
    if (resource === "services") {
      const { service, ...row } = base
        .extend({ service: date.optional(), note: str, cost: money })
        .parse(body);
      if (service) v.service = service;
      return add(s.services, { ...row, recordedAt: new Date(ms).toISOString() });
    }
    if (resource === "fuel")
      return add(s.fuel, {
        ...base.extend({ litres: z.number().positive(), cost: money }).parse(body),
        recordedAt: new Date(ms).toISOString(),
      });
    if (resource === "usage") {
      const p = base.extend({ time, end: time, driver: str }).parse(body);
      const conflict = (x: { date: string; vehicleId: number }) =>
        x.vehicleId === vehicleId && x.date === p.date;
      requireThat(
        p.time < p.end &&
          !s.usage.some(
            (x) => conflict(x) && x.time < p.end && x.end > p.time,
          ) &&
          !s.lessons.some(
            (x) =>
              conflict(x) &&
              active(x) &&
              windowOf(x, s.config.buffer)[0] < minute(p.end) &&
              windowOf(x, s.config.buffer)[1] > minute(p.time),
          ),
        "Check times or existing reservations",
      );
      return add(s.usage, p);
    }
    const p = base.extend({ time, cost: money }).parse(body);
    const cover = (x: { date: string; time: string; vehicleId: number }) =>
      p.date === x.date && x.vehicleId === vehicleId && x.time <= p.time;
    const lesson = s.lessons.find(
      (x) =>
        cover(x) &&
        ["scheduled", "completed"].includes(x.status) &&
        minute(x.time) + x.minutes > minute(p.time),
    );
    const driver = lesson
      ? find(s.learners, lesson.learnerId).name +
        " · " +
        find(s.instructors, lesson.instructorId).name
      : (s.usage.find((x) => cover(x) && p.time < x.end)?.driver ??
        "Unresolved");
    return add(s.fines, {
      ...p,
      violationAt: new Date(utc(p.date, p.time)).toISOString(),
      driver,
    });
  }
  function affected(v: number) {
    return s.lessons.filter(
      (x) =>
        x.vehicleId === v &&
        x.status === "scheduled" &&
        utc(x.date, x.time) >= ms,
    );
  }
  function plan(f: Fault) {
    const lessons = affected(f.vehicleId);
    f.original = JSON.stringify(lessons);
    let remaining = lessons;
    while (remaining.length) {
      const items = recover(s, remaining, ms);
      const unresolved = items.filter((x) => !x.vehicleId);
      if (!unresolved.length) {
        f.items.push(...items);
        break;
      }
      f.items.push(...unresolved);
      remaining = remaining.filter(
        (x) => !unresolved.some((y) => y.lessonId === x.id),
      );
    }
    const { original, ...out } = f;
    return out;
  }
  if (resource === "vehicles") {
    access(fleetManager(user));
    const v = find(s.vehicles, key);
    if (verb === "breakdown") {
      const { reason } = z.object({ reason: str }).parse(body);
      requireThat(v.status === "operational", "Vehicle is already unavailable");
      v.status = "broken_down";
      s.vehicleHistory.push({ id: s.vehicleHistory.reduce((n,h)=>Math.max(n,h.id),0)+1, vehicleId:v.id, date:today, time:c.now, actorId:user.id, action:"breakdown_reported", detail:reason });
      const note = v.name + " breakdown · " + reason;
      notify(s, c, "Office", note);
      for (const l of affected(v.id))
        notify(
          s,
          c,
          find(s.instructors, l.instructorId).name,
          note + " · " + l.date + " " + l.time,
        );
      return plan(
        add(s.breakdowns, {
          vehicleId: v.id,
          date: today,
          reportedAt: new Date(ms).toISOString(),
          reason,
          applied: false,
          items: [],
          original: "",
        }),
      );
    }
    const p = z
      .object({
        rc: date.optional(),
        insurance: date.optional(),
        puc: date.optional(),
        service: date.optional(),
        lastService: date.optional(),
        plate: z.string().trim().min(3).max(20).optional(),
        name: z.string().trim().min(1).max(100).optional(),
        make: z.string().trim().max(60).optional(),
        model: z.string().trim().max(60).optional(),
        type: z.enum(["car", "scooter", "other"]).optional(),
        gearbox: z.enum(["Manual", "Automatic"]).optional(),
        fuelType: z.enum(["Petrol", "Diesel", "Electric", "Hybrid"]).optional(),
        colour: z.string().trim().max(40).optional(),
        modelYear: z.coerce.number().int().min(1950).max(new Date().getFullYear()+1).optional(),
        odometer: z.coerce.number().nonnegative().optional(),
        notes: z.string().trim().max(1000).optional(),
        active: z.boolean().optional(),
        status: z.enum(["operational", "in_garage", "retired", "broken_down"]).optional(),
      })
      .parse(body);
    requireThat(p.status !== "retired", "Use the Remove Vehicle confirmation to safely deactivate this vehicle", 409);
    Object.assign(
      v,
      Object.fromEntries(Object.entries(p).filter(([, value]) => value !== undefined)),
    );
    for (const l of affected(v.id))
      requireThat(
        (v.status === "operational" || v.status === "broken_down") &&
          [v.rc, v.insurance, v.puc].every((d) => d >= l.date),
        "Move lesson " + l.id + " first",
      );
    return { vehicleId: v.id, ...p };
  }
  if (resource === "reassignments") {
    access(fleetManager(user));
    const f = find(s.breakdowns, key);
    requireThat(
      !f.applied && find(s.vehicles, f.vehicleId).status === "broken_down",
      "Proposal no longer active",
    );
    if (verb === "refresh") {
      f.items = [];
      return plan(f);
    }
    const stale = "Schedule changed. Refresh the proposal.";
    requireThat(
      verb === "apply" && JSON.stringify(affected(f.vehicleId)) === f.original,
      stale,
    );
    const moved = f.items.filter((x) => x.vehicleId);
    const release = new Set(moved.map((x) => x.lessonId));
    for (const item of moved) {
      const l = find(s.lessons, item.lessonId);
      const replacement = find(s.vehicles, item.vehicleId);
      const i = find(s.instructors, item.instructorId);
      const next = {
        ...l,
        vehicleId: replacement.id,
        instructorId: i.id,
        time: item.time!,
      };
      requireThat(
        allowed(s, next, replacement, i, release) &&
          utc(next.date, at(windowOf(next, s.config.buffer)[0])) >= ms,
        stale,
      );
      if (l.instructorId !== i.id)
        notify(
          s,
          c,
          find(s.instructors, l.instructorId).name,
          "Reassigned lesson " + l.id + " to " + i.name,
        );
      Object.assign(l, next);
      release.delete(l.id);
      schedule(l, "Reassigned");
    }
    for (const item of f.items.filter((x) => !x.vehicleId)) {
      const l = find(s.lessons, item.lessonId);
      notify(
        s,
        c,
        find(s.learners, l.learnerId).name,
        "Breakdown · " +
          l.date +
          " " +
          l.time +
          " needs rescheduling. Contact the office.",
      );
    }
    f.applied = true;
    s.vehicleHistory.push({ id:s.vehicleHistory.reduce((n,h)=>Math.max(n,h.id),0)+1, vehicleId:f.vehicleId, date:today, time:c.now, actorId:user.id, action:"breakdown_resolved", detail:`Breakdown #${f.id} recovery applied` });
    return { id: f.id, items: f.items };
  }
  throw Object.assign(new Error("Unknown action"), { statusCode: 404 });
}
