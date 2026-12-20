import { pngFixture } from "./testAccounts";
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
  expect(Array.isArray(dash.monthLessons)).toBe(true);
  const sumEarned =
    Math.round(
      dash.monthLessons.reduce((acc: number, row: any) => acc + row.earned, 0) *
        100,
    ) / 100;
  expect(sumEarned).toBe(dash.monthSummary.pay);
  expect(dash.learnerInsights[0].attendance).toBeTruthy();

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

  const ownVehicleIds = new Set<number>([
    ...state.lessons.filter((lesson: any) => lesson.instructorId === 1 && lesson.status === "scheduled").map((lesson: any) => lesson.vehicleId),
    ...(state.vehicleAssignments ?? []).map((assignment: any) => assignment.vehicleId),
  ]);
  expect(state.vehicles.map((vehicle: any) => vehicle.id).sort()).toEqual([...ownVehicleIds].sort());
  const adminBefore = await req("/state", admin);
  const unrelatedVehicle = adminBefore.vehicles.find((vehicle: any) => !ownVehicleIds.has(vehicle.id));
  if (unrelatedVehicle) {
    await req("/instructor/incidents", teacher, {
      vehicleId: unrelatedVehicle.id,
      type: "breakdown",
      reason: "Tyre puncture",
    }, 403);
  }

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
    vehicleId: myLesson.vehicleId,
    type: "breakdown",
    severity: "urgent",
    urgency: "critical",
    reason: "Battery dead outside gate",
    description: "Vehicle will not start and is blocking the driveway.",
    location: "Kothrud, Pune",
    attachment: pngFixture,
  });
  expect(inc.status).toBe("open");
  expect(inc.vehicleId).toBe(myLesson.vehicleId);

  // Urgent notification reached Admin's outbox immediately
  const adminState = await req("/state", admin);
  const rescueReport = adminState.incidents.find((item: any) => item.id === inc.id);
  expect(rescueReport.reportedByUserId).toBe(state.user.id);
  expect(rescueReport.vehicleName).toBeTruthy();
  expect(rescueReport.registrationNumber).toBeTruthy();
  expect(rescueReport.instructorName).toBe(state.instructors.find((item: any) => item.id === inc.instructorId).name);
  expect(rescueReport.urgency).toBe("critical");
  expect(rescueReport.description).toContain("blocking the driveway");
  expect(rescueReport.attachment).toContain("data:image/png");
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

  const deniedResolve = await api.inject({
    url: `/api/admin/instructor/incidents/${inc.id}/status`,
    method: "PATCH",
    headers: { cookie: teacher },
    payload: { status: "resolved" },
  });
  expect(deniedResolve.statusCode).toBe(403);
  const resolved = await api.inject({
    url: `/api/admin/instructor/incidents/${inc.id}/status`,
    method: "PATCH",
    headers: { cookie: admin },
    payload: { status: "resolved" },
  });
  expect(resolved.statusCode, resolved.body).toBe(200);
  expect(resolved.json().status).toBe("resolved");
  const instructorView = await req(`/instructor/dashboard?date=${today}&month=2028-02`, teacher);
  expect(instructorView.incidents.find((item: any) => item.id === inc.id).status).toBe("resolved");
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

  // Overlapping duplicate pending leave request is rejected
  await req(
    "/instructor/leave-request",
    teacher,
    { from: today, to: tomorrow, reason: "Duplicate overlapping leave" },
    409,
  );

  // Instructor can withdraw their own pending leave request
  await req(
    `/instructor/leave-request/${res.id}/cancel`,
    learner,
    {},
    403,
  );
  const withdrawn = await req(
    `/instructor/leave-request/${res.id}/cancel`,
    teacher,
    {},
  );
  expect(withdrawn.status).toBe("cancelled");

  // Withdrawing an already cancelled request is rejected
  await req(
    `/instructor/leave-request/${res.id}/cancel`,
    teacher,
    {},
    409,
  );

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

it("scopes instructor live location strictly to assigned learners on lesson day", async () => {
  const fresh = await createApp(":memory:", () => utc(today, "06:00"));
  try {
    const inject = async (
      path: string,
      cookie = "",
      payload?: object,
      expected = 200,
    ) => {
      const r = await fresh.inject({
        url: "/api/v1" + path,
        headers: { cookie },
        method: payload ? "POST" : "GET",
        payload,
      });
      expect(r.statusCode, path + " " + r.body.slice(0, 300)).toBe(expected);
      return r.json();
    };
    const signIn = async (role: string) => {
      const r = await fresh.inject({
        url: "/api/v1/login",
        method: "POST",
        payload: { email: role + "@firstgear.test", password: "FirstGear!" },
      });
      expect(r.statusCode).toBe(200);
      return "fg=" + r.cookies[0].value;
    };

    const adm = await testLogin(fresh, "admin");
    const inst = await signIn("instructor");
    const lrn = await signIn("learner");
    const par = await testLogin(fresh, "parent");

    // Non-instructors cannot publish GPS coordinates
    await inject(
      "/instructor/location",
      lrn,
      { sharing: true, lat: 18.51, lng: 73.82 },
      403,
    );
    // Missing coords when sharing=true fails validation
    await inject("/instructor/location", inst, { sharing: true }, 400);

    // Instructor shares valid Pune GPS coordinates
    const shared = await inject("/instructor/location", inst, {
      sharing: true,
      lat: 18.515,
      lng: 73.835,
    });
    expect(shared.sharing).toBe(true);
    expect(shared.lat).toBe(18.515);

    const lrnState = await inject("/state", lrn);
    const todayLesson = lrnState.lessons.find(
      (l: any) =>
        l.date === today && l.status === "scheduled" && l.instructorId === 1,
    );
    const futureLesson = lrnState.lessons.find(
      (l: any) => l.date > today && l.status === "scheduled",
    );
    expect(todayLesson).toBeTruthy();

    // Assigned learner & parent can see live coordinates on lesson day
    const lrnTrack = await inject(
      `/learner/instructor-location?lessonId=${todayLesson.id}`,
      lrn,
    );
    expect(lrnTrack.trackingAllowed).toBe(true);
    expect(lrnTrack.live.lat).toBe(18.515);
    expect(lrnTrack.live.lng).toBe(73.835);

    const parTrack = await inject(
      `/learner/instructor-location?lessonId=${todayLesson.id}`,
      par,
    );
    expect(parTrack.trackingAllowed).toBe(true);
    expect(parTrack.live.lng).toBe(73.835);

    // Future lesson day MUST NOT expose instructor live coordinates
    if (futureLesson) {
      const futureTrack = await inject(
        `/learner/instructor-location?lessonId=${futureLesson.id}`,
        lrn,
      );
      expect(futureTrack.trackingAllowed).toBe(false);
      expect(futureTrack.live).toBeNull();
    }

    // Another learner's lesson returns 403
    const admState = await inject("/state", adm);
    const otherLesson = admState.lessons.find(
      (l: any) => l.learnerId !== lrnState.user.learnerId,
    );
    if (otherLesson) {
      await inject(
        `/learner/instructor-location?lessonId=${otherLesson.id}`,
        lrn,
        undefined,
        403,
      );
    }

    // Stopping GPS sharing clears live coordinates for the learner immediately
    const stopped = await inject("/instructor/location", inst, {
      sharing: false,
    });
    expect(stopped.sharing).toBe(false);
    const afterStop = await inject(
      `/learner/instructor-location?lessonId=${todayLesson.id}`,
      lrn,
    );
    expect(afterStop.live).toBeNull();
  } finally {
    await fresh.close();
  }
});
