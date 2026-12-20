import { testLogin } from "./testAccounts";
import { it, expect, beforeAll, afterAll } from "vitest";
import { createApp } from "./app";
import { utc } from "../../packages/shared/rules";

const today = "2028-03-01";
const ms = utc(today, "08:00");
let api: Awaited<ReturnType<typeof createApp>>;
let adminCookie = "";
let ownerCookie = "";
let learnerCookie = "";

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
  return { json: r.json(), cookie: r.cookies[0] ? "fg=" + r.cookies[0].value : "" };
}

beforeAll(async () => {
  api = await createApp(":memory:", () => ms);
  adminCookie = await testLogin(api, "admin");
  ownerCookie = (await req("/demo-login", "", { role: "owner" })).cookie;
  learnerCookie = (await req("/demo-login", "", { role: "learner" })).cookie;
});

afterAll(async () => {
  await api.close();
});

it("exposes public courses and fleet counts without leaking PII", async () => {
  const { json } = await req("/public/courses");
  expect(json.courses).toHaveLength(4);
  expect(json.school.cars).toBeGreaterThanOrEqual(1);
  expect(json.school.scooters).toBeGreaterThanOrEqual(1);
  expect(json.school.instructors).toBe(10);
  expect(json.demoMode).toBe(true);
  expect(json.demoRoles.sort()).toEqual(["admin","instructor","learner","officer","owner"]);
  const adminDemo = await req("/demo-login", "", { role: "admin" });
  expect(adminDemo.json.role).toBe("admin");
  await req("/demo-login", "", { role: "parent" }, 400);
  await req("/login", "", { email: "parent@firstgear.test", password: "FirstGear!" }, 401);
});

it("registers a real learner account, gates enquiry behind sign-in, and unlocks full app after owner confirmation", async () => {
  // Unauthenticated enquiry is rejected
  await req(
    "/enquiries",
    "",
    { name: "Anon", phone: "9876543210", courseId: 2 },
    401,
  );

  const reg = await req("/register", "", {
    name: "Rohan Verma",
    email: "rohan.verma@example.com",
    phone: "9876543210",
    password: "StrongPassword9",
    courseId: 2,
    address: "Baner, Pune",
  });
  expect(reg.json.role).toBe("learner");
  expect(reg.json.approved).toBe(false);
  expect(reg.json.hash).toBeUndefined();
  expect(reg.cookie).toContain("fg=");

  // Before owner confirmation, user CANNOT open the full app state
  await req("/state", reg.cookie, undefined, 403);

  // Signed-in pending user CAN submit their enquiry
  const enq = await req("/enquiries", reg.cookie, {
    name: "Rohan Verma",
    phone: "9876543210",
    courseId: 2,
    address: "Baner, Pune",
    trial: true,
  });
  expect(enq.json.id).toBeGreaterThan(0);

  // Still locked until owner confirms the enquiry
  await req("/state", reg.cookie, undefined, 403);

  // Duplicate email rejected
  await req(
    "/register",
    "",
    {
      name: "Duplicate",
      email: "rohan.verma@example.com",
      phone: "9876543211",
      password: "StrongPassword9",
      courseId: 2,
    },
    409,
  );

  // Non-staff cannot self-approve
  await req(`/enquiries/${enq.json.id}/approve`, reg.cookie, {}, 403);

  // Owner confirms & approves the enquiry
  await req(`/enquiries/${enq.json.id}/approve`, ownerCookie, {});

  // Now the learner signs in with their real credentials and opens full app!
  const loginRes = await req("/login", "", {
    email: "rohan.verma@example.com",
    password: "StrongPassword9",
  });
  expect(loginRes.json.name).toBe("Rohan Verma");
  expect(loginRes.json.approved).toBe(true);
  await req("/state", loginRes.cookie, undefined, 200);
});

it("keeps a walk-in enrolment separate from the staff account entering it", async () => {
  const lead = await req("/enquiries", adminCookie, {
    name: "Walk-in learner",
    phone: "9876543299",
    courseId: 2,
    channel: "Walk-in",
  });
  const path = "/enquiries/" + lead.json.id;
  expect((await req("/session", adminCookie)).json.enquiryId).toBeNull();
  await req(path + "/approve", ownerCookie, {}, 400);
  const enrolled = await req(path + "/enrol", adminCookie, {});
  expect(enrolled.json.learnerId).toBeGreaterThan(0);
  expect((await req("/session", adminCookie)).json.learnerId).toBeUndefined();
});

it("enforces RBAC on /users and allows creating a real linked instructor account", async () => {
  await req("/users", "", undefined, 401);
  await req("/users", learnerCookie, undefined, 403);

  const list = (await req("/users", adminCookie)).json;
  expect(list.length).toBeGreaterThanOrEqual(5);
  expect(list.every((u: any) => u.hash === undefined)).toBe(true);

  // Admin cannot create an owner account
  await req(
    "/users",
    adminCookie,
    {
      name: "Bad Owner",
      email: "bad.owner@example.com",
      password: "StrongPassword9",
      role: "owner",
    },
    403,
  );

  // Admin creates real login for Instructor #2
  const inst = (
    await req("/users", adminCookie, {
      name: "Sachin Patil Real",
      email: "sachin2@example.com",
      password: "StrongPassword9",
      role: "instructor",
      instructorId: 2,
    })
  ).json;
  expect(inst.instructorId).toBe(2);
  expect(inst.hash).toBeUndefined();

  // Instructor #2 logs in and views their own instructor dashboard
  const instCookie = (
    await req("/login", "", {
      email: "sachin2@example.com",
      password: "StrongPassword9",
    })
  ).cookie;
  const dash = (await req("/instructor/dashboard", instCookie)).json;
  expect(dash.profile.id).toBe(2);

  // Password reset works and invalidates old password
  await req(
    `/users/${inst.id}/password`,
    adminCookie,
    { password: "NewPassword123" },
    200,
  );
  await req(
    "/login",
    "",
    { email: "sachin2@example.com", password: "StrongPassword9" },
    401,
  );
  await req("/login", "", {
    email: "sachin2@example.com",
    password: "NewPassword123",
  });

  expect((await req("/session",instCookie)).json).toBeNull();
  // Owner can create another owner account
  await req("/users", ownerCookie, {
    name: "Co Owner",
    email: "coowner@example.com",
    password: "StrongPassword9",
    role: "owner",
  });
});

it("disables demo-login when DISABLE_DEMO_BUTTONS=1", async () => {
  const prev = process.env.DISABLE_DEMO_BUTTONS;
  process.env.DISABLE_DEMO_BUTTONS = "1";
  const prodApp = await createApp(":memory:", () => ms);
  try {
    const pub = await prodApp.inject({ url: "/api/v1/public/courses" });
    expect(pub.json().demoMode).toBe(false);
    const demo = await prodApp.inject({
      method: "POST",
      url: "/api/v1/demo-login",
      payload: { role: "admin" },
    });
    expect(demo.statusCode).toBe(404);
  } finally {
    if (prev === undefined) delete process.env.DISABLE_DEMO_BUTTONS;
    else process.env.DISABLE_DEMO_BUTTONS = prev;
    await prodApp.close();
  }
});

it("boots a fresh empty database into first-time setup and allows adding owner, instructor, and vehicle", async () => {
  const prev = process.env.FRESH_DB;
  process.env.FRESH_DB = "1";
  const freshApp = await createApp(":memory:", () => ms);
  try {
    const pub = await freshApp.inject({ url: "/api/v1/public/courses" });
    expect(pub.json().needsSetup).toBe(true);
    expect(pub.json().demoMode).toBe(false);

    const setup = await freshApp.inject({
      method: "POST",
      url: "/api/v1/setup",
      payload: {
        name: "First Owner",
        email: "owner@realschool.in",
        password: "OwnerPassword123",
      },
    });
    expect(setup.statusCode).toBe(200);
    const cookie = "fg=" + setup.cookies[0].value;

    // Setup is permanently locked after first account exists
    const setupAgain = await freshApp.inject({
      method: "POST",
      url: "/api/v1/setup",
      payload: {
        name: "Second Owner",
        email: "hacker@realschool.in",
        password: "OwnerPassword123",
      },
    });
    expect(setupAgain.statusCode).toBe(409);

    // The owner adds an instructor and provisions a fleet administrator.
    const inst = await freshApp.inject({
      method: "POST",
      url: "/api/v1/instructors",
      headers: { cookie },
      payload: {
        name: "Real Instructor",
        woman: true,
        start: "06:00",
        end: "13:00",
        rate: 250,
      },
    });
    expect(inst.statusCode).toBe(200);
    expect(inst.json().id).toBe(1);

    const credentials={email:"admin@realschool.in",password:"AdminPassword123"};
    const created=await freshApp.inject({method:"POST",url:"/api/v1/users",headers:{cookie},payload:{...credentials,name:"Fleet admin",role:"admin"}});
    expect(created.statusCode).toBe(200);
    const login=await freshApp.inject({method:"POST",url:"/api/v1/login",payload:credentials});
    const veh = await freshApp.inject({
      method: "POST",
      url: "/api/v1/vehicles",
      headers: { cookie: "fg="+login.cookies[0].value },
      payload: {
        name: "Car 1",
        plate: "KL 07 AB 1234",
        type: "car",
        gearbox: "Manual",
        rc: "2029-01-01",
        insurance: "2028-12-01",
        puc: "2028-09-01",
        service: "2028-06-01",
      },
    });
    expect(veh.statusCode).toBe(200);
    expect(veh.json().id).toBe(1);
  } finally {
    if (prev === undefined) delete process.env.FRESH_DB;
    else process.env.FRESH_DB = prev;
    await freshApp.close();
  }
});
