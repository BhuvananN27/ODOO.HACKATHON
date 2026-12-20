import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chromium } from "playwright";
import { createApp } from "../apps/api/app.ts";

// Exercise the same Fastify origin used for deployment. No persistent DB or real credentials.
Object.assign(process.env, {
  NODE_ENV: "production",
  ALLOW_DEMO: "0",
  ALLOW_INITIAL_SETUP: "0",
  SERVE_WEB: "1",
  SESSION_SECRET: randomUUID() + randomUUID(),
});
const app = await createApp(":memory:");
const root = await app.listen({ host: "127.0.0.1", port: 0 });
let browser;
try {
  const check = async (path, status) => {
    const res = await fetch(root + path);
    assert.equal(res.status, status, path);
    return res;
  };
  assert.equal((await (await check("/api/v1/health", 200)).json()).ok, true);
  assert.match(
    (await check("/mark.svg", 200)).headers.get("content-type"),
    /svg/,
  );
  await check("/missing-artifact.png", 404);
  await check("/admin/accounts", 200);
  browser = await chromium.launch({ channel: "chrome" });
  const p = await browser.newPage({
    reducedMotion: "reduce",
    viewport: { width: 1440, height: 940 },
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.name));
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.status());
  });
  const button = (name) => p.getByRole("button", { name }).first();
  await p.goto(root + "/#/login");
  await p.getByText("School setup pending").waitFor();
  process.env.ALLOW_INITIAL_SETUP = "1";
  await p.reload();
  await p.locator("input[name=name]").fill("Local operator");
  await p.locator("input[name=email]").fill("local@example.test");
  const password = p.locator("input[name=password]");
  await password.fill("short");
  assert.equal(await password.evaluate((n) => n.checkValidity()), false);
  await password.fill(randomUUID());
  await button(/Create owner/).click();
  await p.locator('.op.os[data-view="overview"]').waitFor();
  process.env.ALLOW_INITIAL_SETUP = "0";
  await p.reload();
  await p.locator('.op.os[data-view="overview"]').waitFor();
  const get = (path) =>
    p.evaluate(async (url) => {
      const response = await fetch(url);
      return { status: response.status, data: await response.json() };
    }, path);
  const times = [];
  for (let i = 0; i < 15; i++) {
    const t = performance.now();
    const r = await get("/api/v1/state");
    assert.equal(r.status, 200);
    assert.equal(r.data.learners.length, 0);
    times.push(Math.round(performance.now() - t));
  }
  times.sort((a, b) => a - b);
  console.log(
    "Empty-school state, 15 sequential requests, median and max (ms)",
    times[7],
    times.at(-1),
  );
  await button("Sign out").click();
  await p.locator("input[name=email]").first().waitFor();
  assert.equal((await get("/api/v1/session")).data, null);
  console.log(
    "Production startup, private setup, persistence, sign-out and assets passed",
  );
  // Delay only the first read beyond the real 20 s client deadline, then use the real server to recover.
  await p.route(
    "**/api/v1/session",
    async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 22000));
      await route.abort().catch(() => {});
    },
    { times: 1 },
  );
  await p.reload({ waitUntil: "domcontentloaded" });
  await button(/Try again/).waitFor({ timeout: 40000 });
  await button(/Try again/).click();
  await p.locator("input[name=email]").first().waitFor();
  assert.deepEqual(errors, []);
  console.log("Delayed API, timeout state and retry passed");
} finally {
  await browser?.close();
  await app.close();
}
