import { testLogin } from "./testAccounts";
import { it, expect, beforeAll, afterAll } from "vitest";
import { createApp } from "./app";
import { utc, days } from "../../packages/shared/rules";

const today = "2028-02-01";
const tomorrow = days(today, 1);
let ms = utc(today, "06:00");
let api: Awaited<ReturnType<typeof createApp>>;
let admin: string,
  owner: string,
  teacher: string,
  learner: string,
  parent: string;

async function req(
  path: string,
  cookie = "",
  payload?: object,
  expected = 200,
) {
  const r = await api.inject({
    url: "/api/v1" + path,
    headers: { cookie },
    method: payload ? "POST" : "GET",
    payload,
  });
  expect(r.statusCode, path + " " + r.body.slice(0, 300)).toBe(expected);
  return r.json();
}

async function login(role: string) {
  const r = await api.inject({
    url: "/api/v1/login",
    method: "POST",
    payload: { email: role + "@firstgear.test", password: "FirstGear!" },
  });
  expect(r.statusCode, r.body).toBe(200);
  return "fg=" + r.cookies[0].value;
}

beforeAll(async () => {
  api = await createApp(":memory:", () => ms);
  admin = await testLogin(api, "admin");
  owner = await login("owner");
  teacher = await login("instructor");
  learner = await login("learner");
  parent = await testLogin(api, "parent");
});

afterAll(async () => {
  await api.close();
});

it("protects /instructor/* endpoints and keeps Admin breakdown route isolated", async () => {
  await req("/instructor/dashboard", "", undefined, 401);
  await req("/instructor/dashboard", learner, undefined, 403);
  await req("/instructor/dashboard", parent, undefined, 403);
  await req(
    "/instructor/incidents",
    learner,
    { vehicleId: 1, reason: "Test" },
    403,
  );
  // Existing boundary preserved: only admin/owner may execute breakdown reassignment
  await req("/vehicles/7/breakdown", teacher, { reason: "Won't start" }, 403);
});

it("returns scoped dashboard metrics matching owner payroll and protecting unrelated PII", async () => {
  const dash = await req(
    `/instructor/dashboard?date=${today}&month=2028-02`,
    teacher,
  );
  expect(dash.profile.id).toBe(1);
  expect(dash.curriculum).toHaveLength(5);
  expect(dash.daySummary.scheduledCount).toBeGreaterThanOrEqual(1);

  const payroll = await req("/payroll?month=2028-02", owner);
  expect(dash.monthSummary.pay).toBe(payroll[0].pay);
  expect(dash.monthSummary.hours).toBe(payroll[0].hours);

  // Learners NOT scheduled with instructor 1 must have phone & address stripped
  const unscheduled = dash.learnerInsights.find(
    (x: any) => !x.hasScheduledWithMe,
  );
  expect(unscheduled).toBeTruthy();
  expect(unscheduled.phone).toBe("");
  expect(unscheduled.address).toBe("");
});

it("reports incidents to Admin rescue queue and supports acknowledgement", async () => {
  const state = await req("/state", teacher);
  const myLesson = state.lessons.find(
    (l: any) => l.instructorId === 1 && l.status === "scheduled",
  );
  const otherLesson = state.lessons.find(
    (l: any) => l.instructorId !== 1 && l.status === "scheduled",
  );

  // Cannot report incident on another instructor's lesson
  if (otherLesson) {
    await req(
      "/instructor/incidents",
      teacher,
      { lessonId: otherLesson.id, reason: "Not mine" },
      403,
    );
  }

  const inc = await req("/instructor/incidents", teacher, {
    lessonId: myLesson.id,
    type: "breakdown",
    severity: "urgent",
    reason: "Battery dead outside gate",
    location: "Kothrud, Pune",
  });
  expect(inc.status).toBe("open");
  expect(inc.vehicleId).toBe(myLesson.vehicleId);

  // Urgent notification reached Admin's outbox immediately
  const adminState = await req("/state", admin);
  expect(
    adminState.outbox.some(
      (m: any) =>
        m.to === "Office" && m.message.includes("Battery dead outside gate"),
    ),
  ).toBe(true);

  // Instructor cannot acknowledge their own incident; Admin can
  await req(`/instructor/incidents/${inc.id}/acknowledge`, teacher, {}, 403);
  const ack = await req(
    `/instructor/incidents/${inc.id}/acknowledge`,
    admin,
    {},
  );
  expect(ack.status).toBe("acknowledged");
});

it("handles leave requests with conflict detection and rejects invalid date ranges", async () => {
  await req(
    "/instructor/leave-request",
    teacher,
    { from: tomorrow, to: today, reason: "Inverted" },
    400,
  );
  await req(
    "/instructor/leave-request",
    teacher,
    { from: days(today, -1), to: tomorrow, reason: "Past" },
    400,
  );

  const res = await req("/instructor/leave-request", teacher, {
    from: today,
    to: tomorrow,
    reason: "Medical checkup",
  });
  expect(res.status).toBe("pending");
  expect(res.affectedCount).toBeGreaterThanOrEqual(1);

  const adminState = await req("/state", admin);
  expect(
    adminState.outbox.some(
      (m: any) => m.to === "Office" && m.message.includes("Medical checkup"),
    ),
  ).toBe(true);
});

it("enforces <3h late cancellation penalty and >=3h balance preservation for instructor cancels", async () => {
  // Seeded instructor 1 has Car 1 today at 06:30 (30 min away from 06:00 -> late!)
  // and Car 7 tomorrow (more than 3h away -> free notice!)
  const before = await req("/state", admin);
  const learner1Before = before.learners.find((l: any) => l.id === 1).remaining;
  const imminent = before.lessons.find(
    (l: any) =>
      l.instructorId === 1 && l.date === today && l.status === "scheduled",
  );
  const futureLesson = before.lessons.find(
    (l: any) =>
      l.instructorId === 1 && l.date === tomorrow && l.status === "scheduled",
  );
  expect(imminent).toBeTruthy();
  expect(futureLesson).toBeTruthy();

  const lateRes = await req(
    `/instructor/lessons/${imminent.id}/cancel`,
    teacher,
    { reason: "Learner called sick 30m prior" },
  );
  expect(lateRes.status).toBe("late");
  expect(lateRes.late).toBe(true);

  const freeRes = await req(
    `/instructor/lessons/${futureLesson.id}/cancel`,
    teacher,
    { reason: "Learner rescheduled a day ahead" },
  );
  expect(freeRes.status).toBe("cancelled");
  expect(freeRes.late).toBe(false);

  const after = await req("/state", admin);
  const learner1After = after.learners.find((l: any) => l.id === 1).remaining;
  // Early cancellation restored 1 lesson; late cancellation kept its deduction
  expect(learner1After).toBe(
    futureLesson.learnerId === 1 ? learner1Before + 1 : learner1Before,
  );
});
