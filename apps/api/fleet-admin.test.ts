import { afterAll, beforeAll, expect, it } from "vitest";
import { createApp } from "./app";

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
  admin = await login("admin");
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
