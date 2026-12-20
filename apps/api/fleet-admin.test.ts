import { testLogin } from "./testAccounts";
import { afterAll, beforeAll, expect, it } from "vitest";
import { createApp } from "./app";
import { days } from "../../packages/shared/rules";

let app: Awaited<ReturnType<typeof createApp>>;
let admin = "";
let learner = "";

async function login(role: "admin" | "learner") {
  const response = await app.inject({
    url: "/api/v1/demo-login",
    method: "POST",
    payload: { role },
  });
  expect(response.statusCode).toBe(200);
  const cookie = response.cookies.find((entry) => entry.name === "fg");
  expect(cookie?.path).toBe("/api");
  return `fg=${cookie?.value}`;
}

beforeAll(async () => {
  app = await createApp(":memory:");
  admin = await testLogin(app, "admin");
  learner = await login("learner");
});

afterAll(async () => app.close());

it("lets authenticated admins register, read, and edit fleet vehicles", async () => {
  const payload = {
    registration: "  fg   9001 ",
    make: "Maruti",
    model: "WagonR",
    type: "car",
    transmission: "Manual",
    fuel_type: "Petrol",
    status: "available",
    rc_expiry: "2030-01-01",
    insurance_expiry: "2030-01-01",
    pucc_expiry: "2030-01-01",
  };
  const created = await app.inject({
    url: "/api/admin/vehicles",
    method: "POST",
    headers: { cookie: admin },
    payload,
  });
  expect(created.statusCode, created.body).toBe(200);
  expect(created.json()).toMatchObject({ plate: "FG 9001", make: "Maruti", model: "WagonR" });
  expect(created.json()).not.toHaveProperty("lastService");
  expect(created.json()).not.toHaveProperty("service");

  const duplicate = await app.inject({
    url: "/api/admin/vehicles",
    method: "POST",
    headers: { cookie: admin },
    payload: { ...payload, registration: "FG 9001" },
  });
  expect(duplicate.statusCode).toBe(409);

  const update = await app.inject({
    url: `/api/admin/vehicles/${created.json().id}`,
    method: "PATCH",
    headers: { cookie: admin },
    payload: { colour: "Blue" },
  });
  expect(update.statusCode, update.body).toBe(200);
  expect(update.json().colour).toBe("Blue");
});

it("keeps fleet administration authenticated and restricted to office staff", async () => {
  const anonymous = await app.inject({ url: "/api/admin/vehicles" });
  expect(anonymous.statusCode).toBe(401);
  expect(anonymous.json().error).toBe("Please sign in");

  const regularUser = await app.inject({
    url: "/api/admin/vehicles",
    headers: { cookie: learner },
  });
  expect(regularUser.statusCode).toBe(403);
  expect(regularUser.json().error).toBe("Admin or owner access required");
});

it("deactivates vehicles without deleting them or their assignment history", async () => {
  const created = await app.inject({
    url: "/api/admin/vehicles",
    method: "POST",
    headers: { cookie: admin },
    payload: { registration: "FG 9002", make: "Honda", model: "City", type: "car", status: "available" },
  });
  expect(created.statusCode).toBe(200);
  const vehicleId = created.json().id as number;
  const assigned = await app.inject({
    url: "/api/admin/vehicles/" + vehicleId + "/assignments",
    method: "POST",
    headers: { cookie: admin },
    payload: { instructor_id: 1, assignment_type: "primary" },
  });
  expect(assigned.statusCode).toBe(200);

  const removed = await app.inject({
    url: "/api/admin/vehicles/" + vehicleId + "/deactivate",
    method: "PATCH",
    headers: { cookie: admin },
    payload: {},
  });
  expect(removed.statusCode, removed.body).toBe(200);
  expect(removed.json()).toMatchObject({ vehicleId, status: "inactive", endedAssignments: 1 });
  const assignments = await app.inject({
    url: "/api/admin/vehicles/" + vehicleId + "/assignments",
    headers: { cookie: admin },
  });
  expect(assignments.json()).toHaveLength(1);
  expect(assignments.json()[0].endDate).toBeTruthy();
  const state = await app.inject({ url: "/api/v1/state", headers: { cookie: admin } });
  expect(state.json().vehicles.find((vehicle: { id: number }) => vehicle.id === vehicleId)).toMatchObject({ status: "retired", active: false });
  expect(state.json().vehicleHistory.some((event: { vehicleId: number; action: string }) => event.vehicleId === vehicleId && event.action === "vehicle_deactivated")).toBe(true);
});

it("blocks deactivation while a vehicle has a future scheduled lesson", async () => {
  const created = await app.inject({
    url: "/api/admin/vehicles",
    method: "POST",
    headers: { cookie: admin },
    payload: { registration: "FG 9003", make: "Tata", model: "Tiago", type: "car", status: "available", rc_expiry: "2030-01-01", insurance_expiry: "2030-01-01", pucc_expiry: "2030-01-01" },
  });
  expect(created.statusCode).toBe(200);
  const vehicleId = created.json().id as number;
  const state = (await app.inject({ url: "/api/v1/state", headers: { cookie: admin } })).json();
  const lesson = await app.inject({
    url: "/api/v1/lessons",
    method: "POST",
    headers: { cookie: admin },
    payload: { learnerId: state.learners[0].id, instructorId: 10, vehicleId, date: days(state.today, 10), time: "14:00" },
  });
  expect(lesson.statusCode, lesson.body).toBe(200);
  const removed = await app.inject({
    url: "/api/admin/vehicles/" + vehicleId + "/deactivate",
    method: "PATCH",
    headers: { cookie: admin },
    payload: {},
  });
  expect(removed.statusCode).toBe(409);
  expect(removed.json().error).toContain("upcoming or ongoing lesson");
});
