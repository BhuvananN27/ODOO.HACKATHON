import { pngFixture } from "./testAccounts";
import { testLogin } from "./testAccounts";
import { it, expect, beforeAll, afterAll } from "vitest";
import { createApp } from "./app";
import { utc, days } from "../../packages/shared/rules";
import { store } from "./store";
const today = "2028-01-01",
  date = "2028-01-02";
let ms = utc(today, "06:15");
let api: Awaited<ReturnType<typeof createApp>>;
let admin: string, user: string, parent: string, teacher: string, owner: string;
async function request(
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
  user = await login("learner");
  parent = await testLogin(api, "parent");
  teacher = await login("instructor");
  owner = await login("owner");
});
afterAll(async () => {
  await api.close();
});
it("scopes parent, learner, staff and teacher permissions", async () => {
  expect(await request("/session")).toBeNull();
  await request("/state", "", undefined, 401);
  await request(
    "/login",
    "",
    { email: "admin@example.test", password: "wrong" },
    401,
  );
  expect((await request("/state", parent)).learners).toHaveLength(1);
  await request("/lessons", parent, {}, 403);
  await request("/lessons", user, { learnerId: 2 }, 403);
  await request("/vehicles/7/breakdown", teacher, { reason: "Test" }, 403);
  await request("/shares", admin, { range: "day" }, 403);
});
it("takes an enquiry through trial and enrolment to assessment", async () => {
  await request(
    "/enquiries",
    "",
    {
      name: "Guest Blocked",
      phone: "9000000000",
      courseId: 2,
      trial: true,
    },
    401,
  );
  const { id } = await request("/enquiries", admin, {
    name: "Test Learner",
    phone: "9000000000",
    courseId: 2,
    trial: true,
  });
  const { learnerId } = await request("/enquiries/" + id + "/trial", admin, {});
  const trial = await request("/lessons", admin, {
    learnerId,
    date: today,
    time: "11:00",
    instructorId: 1,
  });
  await request("/enquiries/" + id + "/enrol", admin, {
    signature: pngFixture,
  });
  ms = utc(today, "11:30");
  await request("/lessons/" + trial.id + "/complete", teacher, {
    scores: { Braking: 3 },
    note: "Smooth stop",
  });
  const s = await request("/state", admin);
  expect(s.learners.at(-1)).toMatchObject({
    id: learnerId,
    signature: true,
    enrolled: true,
    remaining: 20,
  });
  expect(s.lessons.at(-1).note).toBe("Smooth stop");
  ms = utc(today, "06:15");
});
it("prevents races and rechecks buffered learner windows after move", async () => {
  const booking = {
    learnerId: 10,
    date,
    time: "11:30",
    instructorId: 1,
    vehicleId: 2,
    pickup: true,
  };
  const results = await Promise.all(
    [10, 14].map((learnerId) =>
      api.inject({
        method: "POST",
        url: "/api/v1/lessons",
        headers: { cookie: admin },
        payload: { ...booking, learnerId },
      }),
    ),
  );
  expect(results.map((x) => x.statusCode).sort()).toEqual([200, 409]);
  const id = results.find((x) => x.statusCode === 200)!.json().id;
  await request("/lessons/" + id + "/move", admin, {
    date,
    time: "11:45",
    pickup: true,
    instructorId: 1,
    vehicleId: 2,
  });
  const l = (await request("/state", admin)).lessons.at(-1);
  await request(
    "/lessons",
    admin,
    {
      learnerId: l.learnerId,
      date,
      time: "11:15",
      vehicleId: 3,
      instructorId: 4,
    },
    409,
  );
  await request("/lessons/" + id + "/cancel", admin, {});
});
it("proposes, rejects stale availability, refreshes, commits and notifies", async () => {
  const fault = await request("/vehicles/7/breakdown", admin, {
    reason: "Won’t start",
  });
  expect(fault.items).toHaveLength(4);
  const p = fault.items[0];
  expect(p.reasons.length).toBeGreaterThan(1);
  await request("/usage", admin, {
    vehicleId: p.vehicleId,
    date,
    time: "06:00",
    end: "08:00",
    driver: "Tester",
  });
  await request("/reassignments/" + fault.id + "/apply", admin, {}, 409);
  const proposal = await request(
    "/reassignments/" + fault.id + "/refresh",
    admin,
    {},
  );
  await request("/reassignments/" + fault.id + "/apply", admin, {});
  await request("/reassignments/" + fault.id + "/apply", admin, {}, 409);
  const s = await request("/state", admin);
  for (const row of proposal.items) {
    expect(row.vehicleId).toBeTruthy();
    expect(s.lessons[row.lessonId - 1].vehicleId).toBe(row.vehicleId);
  }
  expect(s.audit.at(-1).action).toContain("/apply");
  expect(
    s.outbox.filter((x: any) => x.message.startsWith("Reassigned")).length,
  ).toBeGreaterThanOrEqual(8);
});
it("traces fines to lesson, usage or unresolved", async () => {
  const fine = (vehicleId: number, time: string) =>
    request("/fines", admin, { vehicleId, time, date: today, cost: 500 });
  expect((await fine(1, "06:45")).driver).toContain("Asha");
  expect((await fine(9, "06:45")).driver).toBe("Unresolved");
  await request("/usage", admin, {
    vehicleId: 9,
    date: today,
    time: "06:00",
    end: "07:00",
    driver: "Anil",
  });
  expect((await fine(9, "06:45")).driver).toBe("Anil");
});
it("checks licence dates, debts and practice car reservations", async () => {
  await request("/licences", admin, {
    learnerId: 1,
    ll: "TEST",
    issued: days(today, -28),
  });
  const test = { learnerId: 1, date, time: "10:00" };
  await request("/tests", admin, test, 409);
  test.date = days(today, 2);
  await request("/tests", admin, test, 409);
  const s = await request("/state", admin),
    b = s.invoices[0];
  await request(
    "/payments",
    admin,
    { invoiceId: b.id, amount: b.total, method: "Cash" },
    409,
  );
  await request("/payments", admin, {
    invoiceId: b.id,
    amount: b.total - b.paid,
    method: "UPI",
  });
  await request("/tests", admin, test);
  expect((await request("/state", admin)).tests.at(-1).vehicleId).toBe(5);
});
it("keeps practice answers private until grading and rejects replay", async () => {
  const quiz = await request("/practice/start", user, {});
  expect(quiz.correct).toBeUndefined();
  const answers = Array(15).fill(1);
  await request("/practice/" + quiz.id, user, { answers });
  await request("/practice/" + quiz.id, user, { answers }, 409);
});
it("shares aggregate snapshot and revokes access", async () => {
  const { token } = await request("/shares", owner, { range: "month" });
  expect((await request("/share/" + token)).income).toBeGreaterThan(0);
  await request("/shares/1/revoke", owner, {});
  await request("/share/" + token, "", undefined, 404);
});
it("rejects overlapping leave and expired documents; payroll reflects actual minutes", async () => {
  await request(
    "/leave",
    admin,
    { instructorId: 1, from: today, to: today, reason: "Sick" },
    409,
  );
  await request("/vehicles/11", admin, { insurance: today });
  await request(
    "/lessons",
    admin,
    { date, time: "12:00", learnerId: 2, vehicleId: 11 },
    409,
  );
  const rows = await request("/payroll?month=2028-01", owner);
  expect(rows[0].pay).toBe(100);
});
it("updates a learner countdown on early and late cancellation", async () => {
  const before = (await request("/state", user)).learners[0].remaining;
  const booked = await request("/lessons", user, {
    date,
    time: "12:00",
    learnerId: 1,
  });
  expect((await request("/state", user)).learners[0].remaining).toBe(
    before - 1,
  );
  await request("/lessons/" + booked.id + "/cancel", user, {});
  expect((await request("/state", user)).learners[0].remaining).toBe(before);
  const state = await request("/state", user);
  const imminent = state.lessons.find((x: any) => x.date === today);
  const result = await request("/lessons/" + imminent.id + "/cancel", user, {});
  expect(result.status).toBe("late");
  expect((await request("/state", user)).learners[0].remaining).toBe(before);
});
it("database rejects duplicate vehicle, learner or instructor even outside the booking service", () => {
  const db = store(":memory:");
  try {
    for (const resource of [
      "vehicleId",
      "learnerId",
      "instructorId",
    ] as const) {
      expect(() =>
        db.change((s) => {
          const a = s.lessons[0];
          s.lessons.push({
            ...a,
            id: 1000,
            vehicleId: 99,
            instructorId: 99,
            learnerId: 99,
            [resource]: a[resource],
          });
        }),
      ).toThrow(/UNIQUE/);
    }
    expect(db.read().lessons.at(-1)?.id).not.toBe(1000);
  } finally {
    db.db.close();
  }
});

it("lets a learner self-enrol after completing their trial and immediately book their next lesson", async () => {
  const nextDay = days(today, 1);
  const { id } = await request("/enquiries", admin, {
    name: "Post Trial Learner",
    phone: "9898989898",
    courseId: 2,
    address: "Kothrud, Pune",
    trial: true,
    pickup: false,
    ll: false,
    woman: "any",
  });
  const { learnerId } = await request("/enquiries/" + id + "/trial", admin, {});
  await request("/learners/" + learnerId + "/enrol", admin, {}, 200);
  // Second attempt rejected
  await request("/learners/" + learnerId + "/enrol", admin, {}, 409);

  // Also test fresh learner who completes a trial, enrols, and books next lesson
  const e2 = await request("/enquiries", admin, {
    name: "Self Enrol Student",
    phone: "9797979797",
    courseId: 2,
    address: "Kothrud, Pune",
    trial: true,
    pickup: false,
    ll: false,
    woman: "any",
  });
  const { learnerId: l2 } = await request(
    "/enquiries/" + e2.id + "/trial",
    admin,
    {},
  );
  const trialLesson = await request("/lessons", admin, {
    learnerId: l2,
    date: today,
    time: "08:00",
    pickup: false,
    woman: "any",
  });
  const prevMs = ms;
  ms = utc(today, "08:30");
  await request("/lessons/" + trialLesson.id + "/complete", admin, {
    note: "Good trial run",
    scores: { Steering: 4 },
  });
  ms = prevMs;
  const enrolled = await request("/learners/" + l2 + "/enrol", admin, {});
  expect(enrolled.enrolled).toBe(true);
  const slots = await request(
    `/availability?learnerId=${l2}&date=${nextDay}&pickup=false&woman=any`,
    admin,
  );
  expect(slots.length).toBeGreaterThan(0);
  const nextLesson = await request("/lessons", admin, {
    learnerId: l2,
    date: nextDay,
    time: slots[0].time,
    pickup: false,
    woman: "any",
  });
  expect(nextLesson.id).toBeGreaterThan(0);
});
