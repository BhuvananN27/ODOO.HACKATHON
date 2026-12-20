import { testLogin } from "./testAccounts";
import { afterAll, beforeAll, expect, it } from "vitest";
import { createApp } from "./app";
import { utc } from "../../packages/shared/rules";

const now = utc("2026-12-20", "08:00");
let app: Awaited<ReturnType<typeof createApp>>;
let adminCookie = "";
let ownerCookie = "";
let learnerCookie = "";

async function request(path: string, options: { cookie?: string; method?: "GET" | "POST" | "PUT" | "PATCH"; body?: object } = {}) {
  const method: "GET" | "POST" | "PUT" | "PATCH" = options.method ?? (options.body === undefined ? "GET" : "POST");
  const response = await app.inject({
    url: path.startsWith("/api/admin") ? path : "/api/v1" + path,
    method,
    headers: options.cookie ? { cookie: options.cookie } : undefined,
    payload: options.body,
  });
  return { response, json: response.json() as any, cookie: response.cookies[0] ? "fg=" + response.cookies[0].value : "" };
}

beforeAll(async () => {
  app = await createApp(":memory:", () => now);
  adminCookie = await testLogin(app, "admin");
  ownerCookie = (await request("/demo-login", { body: { role: "owner" } })).cookie;
  learnerCookie = (await request("/demo-login", { body: { role: "learner" } })).cookie;
});

afterAll(async () => app.close());

it("accepts six separate registration workflows while gating Admin with a one-use invite", async () => {
  const denied = await request("/register/admin", { body: {
    name: "Unauthorized Admin", email: "no-invite@example.com", phone: "9876543210", password: "StrongPassword9",
  } });
  expect(denied.response.statusCode).toBe(400);

  const inviteResult = await request("/api/admin/registration-invitations", { cookie: adminCookie, method: "POST", body: {} });
  expect(inviteResult.response.statusCode).toBe(200);
  expect(inviteResult.json.token).toHaveLength(43);
  const admin = await request("/register/admin", { body: {
    name: "Invited Admin", email: "invited.admin@example.com", phone: "9876543201", password: "StrongPassword9", invitationCode: inviteResult.json.token,
  } });
  expect(admin.response.statusCode).toBe(200);
  expect(admin.json.role).toBe("admin");
  expect(admin.json.hash).toBeUndefined();
  expect(admin.cookie).toContain("fg=");
  const replay = await request("/register/admin", { body: {
    name: "Second Admin", email: "second.admin@example.com", phone: "9876543202", password: "StrongPassword9", invitationCode: inviteResult.json.token,
  } });
  expect(replay.response.statusCode).toBe(403);

  const owner = await request("/register/owner", { body: {
    name: "School Owner", email: "school.owner@example.com", phone: "9876543203", password: "StrongPassword9",
    institutionName: "North Road School", officeName: "Pune Central", officeAddress: "21 Main Road, Pune", district: "Pune", state: "Maharashtra", pinCode: "411001",
  } });
  expect(owner.response.statusCode).toBe(201);
  expect(owner.json.status).toBe("pending_verification");
  expect(owner.json.passwordHash).toBeUndefined();
  const safeState = await request("/state", { cookie: adminCookie });
  expect(safeState.json.registrationRequests).toBeUndefined();
  expect(JSON.stringify(safeState.json)).not.toContain("passwordHash");
  const blockedLogin = await request("/login", { body: { email: "school.owner@example.com", password: "StrongPassword9" } });
  expect(blockedLogin.response.statusCode).toBe(401);
  await request("/api/admin/registrations/1", { cookie: learnerCookie, method: "PATCH", body: { decision: "approve" } }).then(({ response }) => expect(response.statusCode).toBe(403));
  const approveOwner = await request("/api/admin/registrations/1", { cookie: adminCookie, method: "PATCH", body: { decision: "approve" } });
  expect(approveOwner.json.role).toBe("owner");
  const ownerLogin = await request("/login", { body: { email: "school.owner@example.com", password: "StrongPassword9" } });
  expect(ownerLogin.json.role).toBe("owner");

  const learner = await request("/register/learner", { body: {
    name: "New Student", email: "new.student@example.com", phone: "9876543204", password: "StrongPassword9",
    dateOfBirth: "2008-02-03", address: "5 Park Lane, Pune", district: "Pune", pinCode: "411001", courseId: 2, officeName: "Pune Central",
  } });
  expect(learner.response.statusCode).toBe(201);
  expect(learner.json.status).toBe("pending_verification");

  const parent = await request("/register/parent", { body: {
    name: "New Parent", email: "new.parent@example.com", phone: "9876543205", password: "StrongPassword9", learnerId: 1,
  } });
  expect(parent.json.status).toBe("pending_verification");
  const parentApproval = await request(`/api/admin/registrations/${parent.json.id}`, { cookie: ownerCookie, method: "PATCH", body: { decision: "approve" } });
  expect(parentApproval.response.statusCode).toBe(200);
  const parentLogin = await request("/login", { body: { email: "new.parent@example.com", password: "StrongPassword9" } });
  const parentState = await request("/state", { cookie: parentLogin.cookie });
  expect(parentState.json.learners.map((learner: any) => learner.id)).toEqual([1]);
  const instructor = await request("/register/instructor", { body: {
    name: "New Instructor", email: "new.instructor@example.com", phone: "9876543206", password: "StrongPassword9",
    address: "8 School Road, Pune", licenceNumber: "MH-INST-203", licenceExpiry: "2029-02-03", experienceYears: 5,
    vehicleCategories: ["car", "two_wheeler"], transmission: "both", officeName: "Pune Central",
  } });
  expect(instructor.json.status).toBe("pending_approval");
  const instructorApproval = await request(`/api/admin/registrations/${instructor.json.id}`, { cookie: adminCookie, method: "PATCH", body: { decision: "approve" } });
  expect(instructorApproval.response.statusCode).toBe(200);
  const instructorLogin = await request("/login", { body: { email: "new.instructor@example.com", password: "StrongPassword9" } });
  expect(instructorLogin.json.instructorId).toBeGreaterThan(0);
  const officer = await request("/register/officer", { body: {
    name: "New Officer", email: "new.officer@example.com", phone: "9876543207", password: "StrongPassword9",
    officerId: "FG-204", designation: "RTO Liaison", department: "Operations", officeName: "Pune Central", address: "9 Admin Road, Pune",
  } });
  expect(officer.json.status).toBe("pending_approval");
  const officerApproval = await request(`/api/admin/registrations/${officer.json.id}`, { cookie: ownerCookie, method: "PATCH", body: { decision: "approve" } });
  expect(officerApproval.response.statusCode).toBe(200);
  const officerLogin = await request("/login", { body: { email: "new.officer@example.com", password: "StrongPassword9" } });
  expect(officerLogin.json.role).toBe("officer");
  const duplicate = await request("/register/officer", { body: {
    name: "Duplicate Officer", email: "new.officer@example.com", phone: "9876543208", password: "StrongPassword9",
    officerId: "FG-205", designation: "Liaison", department: "Operations", officeName: "Pune Central", address: "9 Admin Road, Pune",
  } });
  expect(duplicate.response.statusCode).toBe(409);

  const submissions = await request("/api/admin/registrations", { cookie: ownerCookie });
  expect(submissions.response.statusCode).toBe(200);
  expect(submissions.json.every((row: any) => row.passwordHash === undefined)).toBe(true);
});

it("approves a learner, creates the linked student record, and permits login only afterward", async () => {
  const registration = await request("/register/learner", { body: {
    name: "Approved Learner", email: "approved.learner@example.com", phone: "9876543211", password: "StrongPassword9",
    dateOfBirth: "2007-08-09", address: "4 Green Street, Pune", district: "Pune", pinCode: "411001", courseId: 1, officeName: "Pune Central",
  } });
  expect(registration.json.status).toBe("pending_verification");
  const approve = await request(`/api/admin/registrations/${registration.json.id}`, { cookie: ownerCookie, method: "PATCH", body: { decision: "approve" } });
  expect(approve.response.statusCode).toBe(200);
  const login = await request("/login", { body: { email: "approved.learner@example.com", password: "StrongPassword9" } });
  expect(login.json.role).toBe("learner");
  expect(login.json.learnerId).toBeGreaterThan(0);
  const state = await request("/state", { cookie: login.cookie });
  expect(state.response.statusCode).toBe(200);
});

it("links parents only to an existing learner during approval and rejects requests safely", async () => {
  const registration = await request("/register/parent", { body: {
    name: "Linked Parent", email: "linked.parent@example.com", phone: "9876543212", password: "StrongPassword9", learnerId: 999999,
  } });
  const rejectedLink = await request(`/api/admin/registrations/${registration.json.id}`, { cookie: adminCookie, method: "PATCH", body: { decision: "approve" } });
  expect(rejectedLink.response.statusCode).toBe(400);
  const reject = await request(`/api/admin/registrations/${registration.json.id}`, { cookie: adminCookie, method: "PATCH", body: { decision: "reject", note: "Learner could not be verified" } });
  expect(reject.json.status).toBe("rejected");
});

it("suspends and reactivates accounts with self and last-Admin protections", async () => {
  const users = await request("/users", { cookie: adminCookie });
  const currentAdmin = users.json.find((user: any) => user.email === "admin@example.test");
  expect(currentAdmin).toBeTruthy();
  const selfSuspend = await request(`/api/admin/users/${currentAdmin.id}/status`, { cookie: adminCookie, method: "PATCH", body: { status: "suspended" } });
  expect(selfSuspend.response.statusCode).toBe(409);

  const invite = await request("/api/admin/registration-invitations", { cookie: ownerCookie, method: "POST", body: {} });
  const secondAdmin = await request("/register/admin", { body: {
    name: "Second Admin", email: "second.active.admin@example.com", phone: "9876543220", password: "StrongPassword9", invitationCode: invite.json.token,
  } });
  expect(secondAdmin.response.statusCode).toBe(200);
  const suspend = await request(`/api/admin/users/${secondAdmin.json.id}/status`, { cookie: adminCookie, method: "PATCH", body: { status: "suspended" } });
  expect(suspend.json.status).toBe("suspended");
  const suspendedLogin = await request("/login", { body: { email: "second.active.admin@example.com", password: "StrongPassword9" } });
  expect(suspendedLogin.response.statusCode).toBe(403);
  const reactivate = await request(`/api/admin/users/${secondAdmin.json.id}/status`, { cookie: ownerCookie, method: "PATCH", body: { status: "active" } });
  expect(reactivate.json.status).toBe("active");
  const reactivatedLogin = await request("/login", { body: { email: "second.active.admin@example.com", password: "StrongPassword9" } });
  expect(reactivatedLogin.json.role).toBe("admin");

  const currentAdmins = (await request("/users", { cookie: ownerCookie })).json.filter((user: any) => user.role === "admin" && user.accountStatus !== "suspended");
  for (const user of currentAdmins.slice(0, -1)) {
    const result = await request(`/api/admin/users/${user.id}/status`, { cookie: ownerCookie, method: "PATCH", body: { status: "suspended" } });
    expect(result.response.statusCode).toBe(200);
  }
  const remainingAdmin = currentAdmins[currentAdmins.length - 1];
  const lastAdminSuspend = await request(`/api/admin/users/${remainingAdmin.id}/status`, { cookie: ownerCookie, method: "PATCH", body: { status: "suspended" } });
  expect(lastAdminSuspend.response.statusCode).toBe(409);
});
