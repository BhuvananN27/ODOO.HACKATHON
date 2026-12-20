import { it, expect, beforeAll, afterAll } from "vitest";
import { createApp } from "./app";
import { testLogin } from "./testAccounts";
import { utc, days } from "../../packages/shared/rules";

const today = "2028-04-10";
const tomorrow = days(today, 1);
let ms = utc(today, "06:00");
let api: Awaited<ReturnType<typeof createApp>>;
let admin: string,
  owner: string,
  officer: string,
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
  officer = await login("officer");
  teacher = await login("instructor");
  learner = await login("learner");
  parent = await testLogin(api, "parent");
});

afterAll(async () => {
  await api.close();
});

it("rejects unauthenticated access to /api/v1/notifications", async () => {
  await req("/notifications", "", undefined, 401);
});

it("notifies instructor on learner booking, sends 15-min reminder once, notifies learner/parent on score publish, and alerts Office + booked learners on emergency", async () => {
  // Inspect state to grab IDs
  const adminState = await req("/state", admin);
  const myLearnerState = await req("/state", learner);
  const myLearner = myLearnerState.learners[0];
  const myInstState = await req("/state", teacher);
  const myInst = myInstState.instructors[0];

  // Book a lesson for today at 08:00 using learner's instructor & a vehicle matching the course
  const carCourse = adminState.courses.find(
    (c: any) => c.id === myLearner.courseId,
  );
  const vehicle = adminState.vehicles.find(
    (v: any) => v.type === carCourse.type && !v.out,
  );
  expect(vehicle).toBeTruthy();

  // Ensure learner is enrolled so they can book
  if (!myLearner.enrolled) {
    await req(`/learners/${myLearner.id}/enrol`, admin, {
      courseId: myLearner.courseId,
      paid: 0,
      method: "Cash",
      note: "Notification test",
    });
  }

  // 1) Learner books a lesson -> instructor gets notification
  const booked = await req("/lessons", learner, {
    learnerId: myLearner.id,
    instructorId: myInst.id,
    vehicleId: vehicle.id,
    date: today,
    time: "08:00",
    duration: 30,
    type: "lesson",
  });
  expect(booked.id).toBeTruthy();

  const instFeed = await req("/notifications", teacher);
  expect(
    instFeed.notifications.some(
      (n: any) => n.category === "booking" && /Booked/i.test(n.message),
    ),
  ).toBe(true);

  // 2) Move clock to 07:48 (12 minutes before 08:00) -> 15-min reminder generated once
  ms = utc(today, "07:48");
  const learnerFeed1 = await req("/notifications", learner);
  const reminders1 = learnerFeed1.notifications.filter(
    (n: any) =>
      n.category === "reminder" && /Reminder \(15 min\)/i.test(n.message),
  );
  expect(reminders1.length).toBeGreaterThanOrEqual(1);

  // Polling again must NOT duplicate the 15-min reminder
  const learnerFeed2 = await req("/notifications", learner);
  const reminders2 = learnerFeed2.notifications.filter(
    (n: any) =>
      n.category === "reminder" && /Reminder \(15 min\)/i.test(n.message),
  );
  expect(reminders2.length).toBe(reminders1.length);

  // 3) Book another upcoming lesson on the same vehicle for tomorrow, then trigger emergency breakdown
  const futureBooked = await req("/lessons", learner, {
    learnerId: myLearner.id,
    instructorId: myInst.id,
    vehicleId: vehicle.id,
    date: tomorrow,
    time: "09:00",
    duration: 30,
    type: "lesson",
  });
  expect(futureBooked.id).toBeTruthy();

  await req("/instructor/incidents", teacher, {
    vehicleId: vehicle.id,
    lessonId: booked.id,
    category: "breakdown",
    severity: "urgent",
    location: "FC Road, Pune",
    reason: "Battery dead near main junction",
  });

  // Office (admin, owner, officer) receives urgent emergency notification
  for (const cookie of [admin, owner, officer]) {
    const officeFeed = await req("/notifications", cookie);
    expect(
      officeFeed.notifications.some(
        (n: any) =>
          n.urgent === true &&
          /Battery dead near main junction/i.test(n.message),
      ),
    ).toBe(true);
  }

  // Upcoming booked learner ALSO receives urgent emergency notification
  const learnerEmergency = await req("/notifications", learner);
  expect(
    learnerEmergency.notifications.some(
      (n: any) =>
        n.urgent === true &&
        /Battery dead near main junction/i.test(n.message),
    ),
  ).toBe(true);

  // 4) Move clock to 08:30 and instructor publishes score -> learner & parent notified
  ms = utc(today, "08:30");
  await req(`/lessons/${booked.id}/complete`, teacher, {
    scores: { "Clutch control": 4, Braking: 4, Steering: 5 },
    note: "Smooth hill starts",
  });

  const learnerScore = await req("/notifications", learner);
  expect(
    learnerScore.notifications.some(
      (n: any) => n.category === "score" && /Score published/i.test(n.message),
    ),
  ).toBe(true);

  const parentScore = await req("/notifications", parent);
  expect(
    parentScore.notifications.some(
      (n: any) => n.category === "score" && /Score published/i.test(n.message),
    ),
  ).toBe(true);
});
