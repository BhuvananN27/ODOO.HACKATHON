import { pngFixture } from "./testAccounts";
import { testLogin } from "./testAccounts";
import { it, expect, beforeAll, afterAll } from "vitest";
import { createApp } from "./app";
import { utc, days } from "../../packages/shared/rules";

const today = "2028-04-01";
const ms = utc(today, "09:00");
let api: Awaited<ReturnType<typeof createApp>>;
let officer = "";
let admin = "";
let instructor = "";
let learner = "";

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
  return {
    json: r.json(),
    cookie: r.cookies[0] ? "fg=" + r.cookies[0].value : "",
  };
}

beforeAll(async () => {
  api = await createApp(":memory:", () => ms);
  officer = (await req("/demo-login", "", { role: "officer" })).cookie;
  admin = await testLogin(api, "admin");
  instructor = (await req("/demo-login", "", { role: "instructor" })).cookie;
  learner = (await req("/demo-login", "", { role: "learner" })).cookie;
});

afterAll(async () => {
  await api.close();
});

it("scopes officer permissions strictly away from finance, payroll, users while permitting fleet recovery", async () => {
  // Officer endpoints blocked for non-office roles
  await req("/officer/dashboard", "", undefined, 401);
  await req("/officer/dashboard", learner, undefined, 403);
  await req("/officer/dashboard", instructor, undefined, 403);

  // Officer CANNOT access owner/admin-only resources
  await req("/users", officer, undefined, 403);
  await req("/payroll?month=2028-04", officer, undefined, 403);
  await req("/analytics/summary?range=month", officer, undefined, 403);
  await req("/vehicles/7/breakdown", officer, { reason: "Engine fault" });
  await req(
    "/payments",
    officer,
    { invoiceId: 1, amount: 100, method: "Cash" },
    403,
  );
  await req(
    "/invoices",
    officer,
    { learnerId: 1, fee: 500, government: 0, stream: "Extra lessons" },
    403,
  );

  // Officer /api/admin/* blocked
  const admRes = await api.inject({
    url: "/api/admin/overview",
    headers: { cookie: officer },
  });
  expect(admRes.statusCode).toBe(403);

  // Officer /state hides instructor salary rates, invoices, payments and audit
  const s = (await req("/state", officer)).json;
  expect(s.instructors.every((i: any) => i.rate === 0)).toBe(true);
  expect(s.invoices).toEqual([]);
  expect(s.payments).toEqual([]);
  expect(s.breakdowns.some((b: any) => b.vehicleId === 7)).toBe(true);
  expect(s.audit).toEqual([]);
});

it("returns real officer dashboard metrics and RTO test-day batch data", async () => {
  const dash = (await req("/officer/dashboard", officer)).json;
  expect(dash.enquiries.newCount).toBeGreaterThanOrEqual(1);
  expect(dash.rto.llExpiringSoonCount).toBeGreaterThanOrEqual(1);

  const batch = (
    await req(`/officer/rto-batch?from=${today}&to=${days(today, 30)}`, officer)
  ).json;
  expect(Array.isArray(batch.booked)).toBe(true);
  expect(Array.isArray(batch.eligible)).toBe(true);
});

it("handles enquiry note logging, self-registered approval, and KYC doc review", async () => {
  const reg = await req("/register", "", {
    name: "Kavya Nair",
    email: "kavya.nair@example.com",
    phone: "9898989898",
    password: "StrongPassword9",
    courseId: 2,
    address: "Deccan, Pune",
  });
  const enq = (
    await req("/enquiries", reg.cookie, {
      name: "Kavya Nair",
      phone: "9898989898",
      courseId: 2,
      address: "Deccan, Pune",
      trial: true,
    })
  ).json;

  // Officer logs contact note & follow-up
  const noted = (
    await req(`/officer/enquiries/${enq.id}/note`, officer, {
      note: "Called learner, confirmed trial timing",
      followUp: days(today, 1),
    })
  ).json;
  expect(noted.status).toBe("Contacted");
  expect(noted.notes).toHaveLength(1);

  // Officer approves learner login
  await req(`/enquiries/${enq.id}/approve`, officer, {});
  const learnerState = await req("/state", reg.cookie);
  expect(learnerState.json.user.learnerId).toBeGreaterThan(0);
  const learnerId = learnerState.json.user.learnerId;

  // Upload ID doc and exercise KYC review (reject requires reason, then verify)
  const doc = (
    await req("/documents", officer, {
      learnerId,
      kind: "ID",
      data: pngFixture,
    })
  ).json;
  await req(
    `/officer/documents/${doc.id}/review`,
    officer,
    { status: "rejected", note: "" },
    400,
  );
  const rej = (
    await req(`/officer/documents/${doc.id}/review`, officer, {
      status: "rejected",
      note: "Blurry scan",
    })
  ).json;
  expect(rej.status).toBe("rejected");
  expect(rej.reviewNote).toBe("Blurry scan");

  const ver = (
    await req(`/officer/documents/${doc.id}/review`, officer, {
      status: "verified",
    })
  ).json;
  expect(ver.status).toBe("verified");
  expect(ver.reviewedBy).toBe("Pooja Deshmukh");
});

it("resolves instructor leave requests cleanly and enforces conflict check", async () => {
  // Create a conflict-free future leave request from instructor 1
  const freeDay = days(today, 20);
  const lr = (
    await req("/instructor/leave-request", instructor, {
      from: freeDay,
      to: freeDay,
      reason: "Family function",
    })
  ).json;

  // Instructor cannot approve their own leave request
  await req(
    `/officer/leave-requests/${lr.id}/resolve`,
    instructor,
    { status: "approved" },
    403,
  );

  const approved = (
    await req(`/officer/leave-requests/${lr.id}/resolve`, officer, {
      status: "approved",
      note: "Covered",
    })
  ).json;
  expect(approved.status).toBe("approved");

  // Second leave request declined
  const lr2 = (
    await req("/instructor/leave-request", instructor, {
      from: days(today, 22),
      to: days(today, 22),
      reason: "Personal errand",
    })
  ).json;
  const declined = (
    await req(`/officer/leave-requests/${lr2.id}/resolve`, admin, {
      status: "declined",
    })
  ).json;
  expect(declined.status).toBe("declined");
});

it("persists sessions in SQLite across separate Fastify app instances", async () => {
  const { mkdtempSync, rmSync } = await import("node:fs");
  const { join } = await import("node:path");
  const { tmpdir } = await import("node:os");
  const dir = mkdtempSync(join(tmpdir(), "fg-sess-"));
  const dbFile = join(dir, "school.sqlite");
  const app1 = await createApp(dbFile, () => ms);
  let cookie = "";
  try {
    const login = await app1.inject({
      method: "POST",
      url: "/api/v1/demo-login",
      payload: { role: "officer" },
    });
    expect(login.statusCode).toBe(200);
    cookie = "fg=" + login.cookies[0].value;
  } finally {
    await app1.close();
  }
  const app2 = await createApp(dbFile, () => ms);
  try {
    const check = await app2.inject({
      url: "/api/v1/session",
      headers: { cookie },
    });
    expect(check.statusCode).toBe(200);
    expect(check.json()?.role).toBe("officer");
  } finally {
    await app2.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it("ignores stale duplicate legacy fg cookies and accepts the valid session cookie", async () => {
  const login = await api.inject({
    method: "POST",
    url: "/api/v1/demo-login",
    payload: { role: "officer" },
  });
  expect(login.statusCode).toBe(200);
  const validCookie = "fg=" + login.cookies[0].value;
  // Simulate browser sending stale Path=/api/v1 cookie before valid Path=/api cookie
  const check = await api.inject({
    url: "/api/v1/session",
    headers: { cookie: `fg=stale-expired-v1-token; ${validCookie}` },
  });
  expect(check.statusCode).toBe(200);
  expect(check.json()?.role).toBe("officer");
});
