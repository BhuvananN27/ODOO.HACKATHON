export type Preference = "any" | "required" | "preferred";
export type Lesson = {
  id: number;
  learnerId: number;
  vehicleId: number;
  instructorId: number;
  date: string;
  time: string;
  minutes: number;
  pickup: boolean;
  woman: Preference;
  kind: "course" | "refresher" | "extra" | "test" | "trial";
  status: "scheduled" | "completed" | "absent" | "late" | "cancelled";
  note?: string;
  scores?: Record<string, number>;
  invoiceId?: number;
};
export type Vehicle = {
  id: number;
  name: string;
  type: "car" | "scooter" | "other";
  plate: string;
  gearbox: string;
  rc: string;
  puc: string;
  insurance: string;
  lastService?: string;
  service?: string;
  status: "operational" | "broken_down" | "retired" | "in_garage";
  make?: string;
  model?: string;
  fuelType?: "Petrol" | "Diesel" | "Electric" | "Hybrid";
  colour?: string;
  modelYear?: number;
  odometer?: number;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
  active?: boolean;
};
export type Instructor = {
  id: number;
  name: string;
  woman: boolean;
  start: string;
  end: string;
  rate: number;
  phone?: string;
  active?: boolean;
};
export type Calendar = {
  vehicles: Vehicle[];
  instructors: Instructor[];
  lessons: Lesson[];
  leave: { instructorId: number; from: string; to: string }[];
  usage: {
    vehicleId: number;
    date: string;
    time: string;
    end: string;
    driver: string;
  }[];
  config: { buffer: number };
};
export type Clock = { today: string; now: string };
export const SCHOOL_TIME_ZONE = "Asia/Kolkata";
const istParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: SCHOOL_TIME_ZONE,
  calendar: "gregory",
  numberingSystem: "latn",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
export const clock = (ms = Date.now()): Clock => {
  const values = Object.fromEntries(
    istParts.formatToParts(new Date(ms)).map(({ type, value }) => [type, value]),
  );
  return {
    today: `${values.year}-${values.month}-${values.day}`,
    now: `${values.hour}:${values.minute}`,
  };
};
export function days(date: string, n: number) {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + n);
  return value.toISOString().slice(0, 10);
}
export function calendarDaysBetween(from: string, to: string) {
  const [fromYear, fromMonth, fromDay] = from.split("-").map(Number);
  const [toYear, toMonth, toDay] = to.split("-").map(Number);
  return (Date.UTC(toYear, toMonth - 1, toDay) - Date.UTC(fromYear, fromMonth - 1, fromDay)) / 86400000;
}
export type DeadlineStatus = "expired" | "due_soon" | "valid" | "missing";
export function deadlineStatus(date: string | undefined, today: string, warningDays = 30): DeadlineStatus {
  if (!date) return "missing";
  const remaining = calendarDaysBetween(today, date);
  if (remaining < 0) return "expired";
  return remaining <= warningDays ? "due_soon" : "valid";
}
export function licence(issued: string) {
  const [year, month, day] = issued.split("-").map(Number);
  const expiryMonth = month - 1 + 6;
  const lastDay = new Date(Date.UTC(year, expiryMonth + 1, 0)).getUTCDate();
  const expires = new Date(Date.UTC(year, expiryMonth, Math.min(day, lastDay)))
    .toISOString()
    .slice(0, 10);
  return { earliest: days(issued, 30), expires };
}
export const minute = (time: string) => +time.slice(0, 2) * 60 + +time.slice(3);
export const at = (mins: number) =>
  String(Math.floor(mins / 60)).padStart(2, "0") +
  ":" +
  String(mins % 60).padStart(2, "0");
export const utc = (date: string, time: string) =>
  Date.parse(date + "T" + time + ":00+05:30");
export const late = (l: Lesson, now: number) =>
  utc(l.date, l.time) - now < 3 * 3600000;
export const active = (l: Lesson) =>
  l.status === "scheduled" || l.status === "completed" || l.status === "absent";
export function remaining(count: number, lessons: Lesson[]) {
  return Math.max(
    0,
    count -
      lessons.filter((l) => l.kind === "course" && l.status !== "cancelled")
        .length,
  );
}
export const round = (n: number) =>
  Math.round((n + Number.EPSILON) * 100) / 100;
export function bill(fee: number, government: number, rate: number) {
  const gst = round((fee * rate) / 100);
  const total = round(fee + gst + government);
  return { fee, government, gst, total, first: round(total / 2) };
}
export function pay(lessons: Lesson[], rate: number, payLate: boolean) {
  const minutes = lessons.reduce(
    (a, l) =>
      a +
      (l.status === "completed" || (payLate && l.status === "late")
        ? l.minutes
        : 0),
    0,
  );
  return { hours: round(minutes / 60), pay: round((minutes * rate) / 60) };
}
export const windowOf = (l: Lesson, buffer: number) =>
  [
    minute(l.time) - (l.pickup ? buffer : 0),
    minute(l.time) + l.minutes,
  ] as const;
export function occupied(a: Lesson, b: Lesson, buffer: number) {
  if (
    a.date !== b.date ||
    !(
      a.learnerId === b.learnerId ||
      a.vehicleId === b.vehicleId ||
      a.instructorId === b.instructorId
    )
  )
    return false;
  const [s, e] = windowOf(a, buffer),
    [t, u] = windowOf(b, buffer);
  return s < u && t < e;
}
export function valid(v: Vehicle, date: string) {
  return (
    v.status === "operational" &&
    [v.puc, v.rc, v.insurance].every((x) => x >= date)
  );
}
export function practised(lessons: Lesson[], id: number) {
  const counts = new Map<number, number>();
  for (const l of lessons)
    if (l.learnerId === id && l.status === "completed" && l.kind !== "test")
      counts.set(l.vehicleId, 1 + (counts.get(l.vehicleId) || 0));
  return [...counts].sort((a, b) => b[1] - a[1]).map(([v]) => v);
}

// Shared by booking, leave validation, day moves and recovery. Windows are half open.
export function allowed(
  c: Calendar,
  l: Lesson,
  v: Vehicle,
  i: Instructor,
  freeOf: Set<number>,
) {
  const [start, end] = windowOf(l, c.config.buffer);
  return (
    start >= 360 &&
    end <= 1200 &&
    start % 15 === 0 &&
    end % 15 === 0 &&
    valid(v, l.date) &&
    minute(i.start) <= start &&
    minute(i.end) >= end &&
    (l.woman !== "required" || i.woman) &&
    !c.leave.some(
      (x) => x.instructorId === i.id && x.from <= l.date && x.to >= l.date,
    ) &&
    !c.usage.some(
      (x) =>
        x.vehicleId === v.id &&
        l.date === x.date &&
        minute(x.time) < end &&
        start < minute(x.end),
    ) &&
    !c.lessons.some(
      (x) => !freeOf.has(x.id) && active(x) && occupied(l, x, c.config.buffer),
    )
  );
}
type Candidate = { lesson: Lesson; score: number; reasons: string[] };
export type Proposal = {
  lessonId: number;
  vehicleId?: number;
  instructorId?: number;
  date?: string;
  time?: string;
  reasons: string[];
  alternatives: string[];
};
export function choices(
  c: Calendar,
  l: Lesson,
  type: string,
  time: string,
  freeOf: Set<number>,
  history: number[],
  recovery = false,
): Candidate[] {
  const previous = c.vehicles.find((x) => x.id === l.vehicleId);
  const soon = c.lessons.find(
    (x) =>
      x.learnerId === l.learnerId &&
      x.kind === "test" &&
      x.status === "scheduled" &&
      x.date >= l.date &&
      x.date <= days(l.date, 2),
  );
  const result: Candidate[] = [];
  for (const v of c.vehicles) {
    if (v.type !== type || (recovery && v.gearbox !== previous?.gearbox))
      continue;
    for (const i of c.instructors) {
      const lesson = { ...l, time, vehicleId: v.id, instructorId: i.id };
      if (!allowed(c, lesson, v, i, freeOf)) continue;
      let score = -Math.abs(minute(time) - minute(l.time)) / 15;
      const reasons = [
        v.name +
          " · " +
          v.gearbox +
          " · free " +
          at(windowOf(lesson, c.config.buffer)[0]) +
          "–" +
          at(windowOf(lesson, c.config.buffer)[1]),
      ];
      if (i.id === l.instructorId) {
        score += 50;
        reasons.push("Instructor retained");
      }
      if (time === l.time) {
        score += 40;
        reasons.push("Original time");
      }
      if (i.woman && l.woman !== "any") {
        if (l.woman === "preferred") score += 20;
        reasons.push("Woman instructor");
      }
      if (history.includes(v.id)) {
        score += 10;
        reasons.push("Practised here");
      }
      if (soon?.vehicleId === v.id) {
        score += 30;
        reasons.push("Test vehicle retained");
      }
      result.push({ lesson, score, reasons });
    }
  }
  return result.sort((a, b) => b.score - a.score);
}

export function recover(
  c: Calendar,
  affected: Lesson[],
  ms: number,
): Proposal[] {
  const release = new Set(affected.map((l) => l.id));
  const pool = affected
    .map((l) => {
      const type = c.vehicles.find((v) => v.id === l.vehicleId)!.type;
      const history = practised(c.lessons, l.learnerId);
      const candidates: Candidate[] = [];
      if (l.kind !== "test")
        for (let t = 360; t + l.minutes <= 1200; t += 15) {
          if (
            utc(l.date, at(t)) - (l.pickup ? c.config.buffer : 0) * 60000 <
            ms
          )
            continue;
          candidates.push(
            ...choices(c, l, type, at(t), release, history, true),
          );
        }
      return { l, candidates: candidates.sort((a, b) => b.score - a.score) };
    })
    .sort((a, b) => a.candidates.length - b.candidates.length);
  // Maximise count first. Upper bound disregards pairwise conflicts. Preserve best
  // feasible result under a deterministic node budget for crowded days.
  const max = pool.map((p) =>
    p.candidates.length ? 10000 + p.candidates[0].score : 0,
  );
  const bound = [...max, 0];
  for (let n = max.length - 1; n >= 0; n--) bound[n] += bound[n + 1];
  let bestScore = -Infinity,
    best = new Map<number, Candidate>(),
    budget = 150000;
  const used = new Map<number, Candidate>();
  function search(k: number, sum: number) {
    if (sum + bound[k] <= bestScore || budget <= 0) return;
    if (k === pool.length) {
      bestScore = sum;
      best = new Map(used);
      return;
    }
    const { l, candidates } = pool[k];
    for (const option of candidates) {
      const next = sum + 10000 + option.score;
      if (next + bound[k + 1] <= bestScore || --budget <= 0) break;
      if (
        [...used.values()].some((o) =>
          occupied(o.lesson, option.lesson, c.config.buffer),
        )
      )
        continue;
      used.set(l.id, option);
      search(k + 1, next);
      used.delete(l.id);
    }
    search(k + 1, sum);
  }
  search(0, 0);
  return affected.map((l) => {
    const option = best.get(l.id);
    const alternatives: string[] = [];
    for (const x of pool.find((p) => p.l.id === l.id)!.candidates) {
      if (alternatives.length === 3) break;
      if (
        x.lesson.time !== option?.lesson.time &&
        !alternatives.includes(x.lesson.time) &&
        ![...best.values()].some(
          (y) => y !== option && occupied(x.lesson, y.lesson, c.config.buffer),
        )
      )
        alternatives.push(x.lesson.time);
    }
    if (!option)
      return {
        lessonId: l.id,
        alternatives,
        reasons: [
          l.kind === "test"
            ? "Test requires the practised vehicle. Contact RTO."
            : "No compatible full window" +
              (l.woman === "required" ? " with a woman instructor" : "") +
              ". Contact learner to change day.",
        ],
      };
    const { vehicleId, instructorId, date, time } = option.lesson;
    return {
      lessonId: l.id,
      vehicleId,
      instructorId,
      date,
      time,
      reasons: option.reasons,
      alternatives,
    };
  });
}
