import Database from "better-sqlite3";
import { pngFixture } from "./testAccounts";
import { afterEach, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "./app";
import { store } from "./store";
afterEach(() => vi.unstubAllEnvs());
it("production requires explicit owner setup, secures sessions and persists logout across restarts", async () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("ALLOW_DEMO", "0");
  vi.stubEnv("ALLOW_INITIAL_SETUP", "0");
  vi.stubEnv("TRUST_PROXY", "1");
  const dir = mkdtempSync(join(tmpdir(), "firstgear-test-"));
  const db = join(dir, "school.sqlite");
  let app = await createApp(db);
  try {
    const payload = {
      name: "Local test",
      email: "local@example.test",
      password: randomUUID(),
    };
    const post = (path: string, data: object) =>
      app.inject({ method: "POST", url: "/api/v1/" + path, payload: data });
    expect((await post("demo-login", { role: "owner" })).statusCode).toBe(404);
    expect((await post("setup", payload)).statusCode).toBe(403);
    expect((await app.inject("/api/v1/public/courses")).json().needsSetup).toBe(
      true,
    );
    expect(
      (await post("register", { ...payload, phone: "9000000000" })).statusCode,
    ).toBe(409);
    expect(
      (await app.inject("/api/v1/public/courses")).json().setupEnabled,
    ).toBe(false);
    vi.stubEnv("ALLOW_INITIAL_SETUP", "1");
    const result = await post("setup", payload);
    expect(result.statusCode).toBe(200);
    expect(result.cookies[0].secure).toBe(true);
    expect(result.cookies[0].httpOnly).toBe(true);
    expect(result.json().hash).toBeUndefined();
    expect((await post("setup", payload)).statusCode).toBe(409);
    const headers = {
      cookie: "fg=" + result.cookies[0].value,
      "x-forwarded-proto": "https",
    };
    const get = () =>
      app.inject({ method: "GET", url: "/api/v1/session", headers });
    await app.close();
    app = await createApp(db);
    const res = await get();
    expect(res.json().name).toBe(payload.name);
    expect(res.headers["strict-transport-security"]).toBeDefined();
    expect(res.headers["cache-control"]).toBe("no-store");
    await app.inject({
      method: "POST",
      url: "/api/v1/logout",
      headers,
      payload: {},
    });
    await app.close();
    app = await createApp(db);
    expect((await get()).json()).toBeNull();
    expect((await post("login", payload)).statusCode).toBe(200);
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
it("accepts only one simultaneous payment against the same reviewed balance", async () => {
  const app = await createApp(":memory:");
  try {
    const login = await app.inject({
      url: "/api/v1/demo-login",
      method: "POST",
      payload: { role: "owner" },
    });
    const headers = { cookie: "fg=" + login.cookies[0].value };
    const state = async () =>
      (await app.inject({ url: "/api/v1/state", headers })).json();
    const before = await state();
    const r = before.invoices.find((i: any) => i.total - i.paid >= 2);
    const pay = () =>
      app.inject({
        url: "/api/v1/payments",
        method: "POST",
        headers,
        payload: {
          invoiceId: r.id,
          method: "UPI",
          amount: 1,
          expectedPaid: r.paid,
        },
      });
    expect(
      (await Promise.all([pay(), pay()])).map((x) => x.statusCode).sort(),
    ).toEqual([200, 409]);
    const after = await state();
    expect(after.payments.length).toBe(before.payments.length + 1);
    expect(after.invoices.find((i: any) => i.id === r.id).paid).toBeCloseTo(
      r.paid + 1,
    );
  } finally {
    await app.close();
  }
});
it("preserves the school and reservation index when a transaction fails", () => {
  const school = store(":memory:");
  try {
    const before = school.read();
    const slots = () =>
      school.db.prepare("SELECT COUNT(*) AS n FROM lesson_slots").get();
    const n = slots();
    expect(() =>
      school.change((s) => {
        s.lessons = [];
        throw new Error("rollback");
      }),
    ).toThrow("rollback");
    expect(school.read().lessons.length).toBe(before.lessons.length);
    expect(slots()).toEqual(n);
    school.change((s) => {
      s.lessons = [];
    });
    expect(slots()).toEqual({ n: 0 });
  } finally {
    school.db.close();
  }
});

it("round-trips a learner document and retires suspended sessions after reactivation", async () => {
  const app = await createApp(":memory:");
  try {
    const login = async (role: string) => {
      const res = await app.inject({
        method: "POST",
        url: "/api/v1/demo-login",
        payload: { role },
      });
      expect(res.statusCode).toBe(200);
      return { cookie: "fg=" + res.cookies[0].value };
    };
    const owner = await login("owner");
    const learner = await login("learner");
    const session = async () =>
      (await app.inject({ url: "/api/v1/session", headers: learner })).json();
    const user = await session();
    const put = (data: string) =>
      app.inject({
        method: "POST",
        url: "/api/v1/documents",
        headers: learner,
        payload: { learnerId: user.learnerId, kind: "Photo", data },
      });
    expect((await put("")).statusCode).toBe(400);
    expect(
      (await put(pngFixture.replace("image/png", "image/jpeg"))).statusCode,
    ).toBe(400);
    const record = await put(pngFixture);
    expect(record.statusCode).toBe(200);
    const url = "/api/v1/documents/" + record.json().id;
    const file = await app.inject({ url, headers: learner });
    expect(file.headers["content-disposition"]).toContain("attachment");
    expect(file.rawPayload.toString("base64")).toBe(pngFixture.split(",")[1]);
    expect(
      (await app.inject({ url, headers: await login("instructor") }))
        .statusCode,
    ).toBe(403);
    for (const status of ["suspended", "active"]) {
      const change = await app.inject({
        method: "PATCH",
        url: "/api/admin/users/" + user.id + "/status",
        headers: owner,
        payload: { status },
      });
      expect(change.statusCode).toBe(200);
      expect(await session()).toBeNull();
    }
    await login("learner");
  } finally {
    await app.close();
  }
});

it("rolls back rejected SQLite writes and allows a clean retry", async () => {
  const dir = mkdtempSync(join(tmpdir(), "firstgear-write-test-"));
  const path = join(dir, "test.sqlite");
  const app = await createApp(path);
  const db = new Database(path);
  try {
    const payload = {
      name: "Test learner",
      email: "learner-write@example.test",
      phone: "9000000001",
      password: randomUUID(),
    };
    const register = () =>
      app.inject({ method: "POST", url: "/api/v1/register", payload });
    const original = db.prepare("SELECT state FROM schools").get();
    db.exec(
      "CREATE TRIGGER block_test_write BEFORE UPDATE ON schools BEGIN SELECT RAISE(ABORT,'fixture failure'); END",
    );
    const failed = await register();
    expect(failed.statusCode).toBe(500);
    expect(failed.json()).toEqual({ error: "Could not save. Please retry." });
    expect(failed.cookies.length).toBe(0);
    expect(db.prepare("SELECT state FROM schools").get()).toEqual(original);
    db.exec("DROP TRIGGER block_test_write");
    expect((await register()).statusCode).toBe(200);
    expect((await register()).statusCode).toBe(409);
  } finally {
    db.close();
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
it("keeps existing demo data intact while refusing demo sessions in production", async () => {
  const dir = mkdtempSync(join(tmpdir(), "firstgear-demo-test-"));
  const path = join(dir, "test.sqlite");
  let app = await createApp(path);
  try {
    const demo = await app.inject({
      method: "POST",
      url: "/api/v1/demo-login",
      payload: { role: "owner" },
    });
    expect(demo.statusCode).toBe(200);
    const headers = { cookie: "fg=" + demo.cookies[0].value };
    await app.close();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ALLOW_DEMO", "0");
    app = await createApp(path);
    const catalog = (await app.inject("/api/v1/public/courses")).json();
    expect(catalog.needsSetup).toBe(false);
    expect(catalog.demoRoles).toEqual([]);
    expect(
      (await app.inject({ url: "/api/v1/session", headers })).json(),
    ).toBeNull();
    expect(
      (await app.inject({ url: "/api/admin/users", headers })).statusCode,
    ).toBe(401);
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
