import { strict as assert } from "node:assert";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { createApp } from "../app";
import { postgres } from "./postgres";
import { seed } from "../data";
import { utc } from "../../../packages/shared/rules";
import { chromium } from "@playwright/test";
import { createServer } from "vite";
process.loadEnvFile(".env.firstgear.local");
const url = new URL(process.env.DATABASE_URL!);
assert.equal(url.hostname, "127.0.0.1");
assert.equal(url.pathname, "/firstgear");
const schema = "verify_" + randomUUID().replaceAll("-", "");
const pool = new Pool({ connectionString: url.href });
await pool.query("CREATE SCHEMA " + schema);
url.searchParams.set("options", "-c search_path=" + schema);
process.env.DATABASE_URL = url.href;
try {
  const date = "2028-01-02";
  let now = utc(date, "06:15");
  const db = await postgres(url.href);
  try {
    assert.equal((await db.read()).users.length, 0);
    await db.change((s) => {
      const fixture = seed("2028-01-01");
      fixture.lessons = [];
      fixture.quizzes = [];
      fixture.attempts = [];
      Object.assign(s, fixture);
    });
    const api = await createApp(undefined, () => now);
    try {
      async function request(path: string, cookie = "", payload?: object) {
        return api.inject({
          url: "/api/v1/" + path,
          method: payload ? "POST" : "GET",
          headers: { cookie },
          payload,
        });
      }
      async function login(role: string) {
        const res = await request("login", "", {
          email: role + "@firstgear.test",
          password: "FirstGear!",
        });
        assert.equal(res.statusCode, 200);
        return "fg=" + res.cookies[0].value;
      }
      const learner = await login("learner"),
        parent = await login("parent"),
        admin = await login("admin"),
        teacher = await login("instructor");
      assert.equal((await request("state")).statusCode, 401);
      assert.equal(
        (await request("availability?learnerId=2&date=" + date, learner))
          .statusCode,
        403,
      );
      assert.equal((await request("lessons", parent, {})).statusCode, 403);
      assert.equal((await request("state", parent)).json().learners.length, 1);
      await pool.query(
        "UPDATE " +
          schema +
          ".courses SET data=jsonb_set(data,'{price}','8123') WHERE id=2",
      );
      assert.equal(
        (await request("state", learner)).json().courses[1].price,
        8123,
      );
      const availability = await request(
        "availability?learnerId=1&woman=required&pickup=true&date=" + date,
        learner,
      );
      assert.ok(availability.json().length, availability.body);
      const booking = {
        learnerId: 1,
        date,
        time: "11:30",
        instructorId: 1,
        vehicleId: 2,
        pickup: true,
      };
      const race = await Promise.all([
        request("lessons", learner, booking),
        request("lessons", learner, booking),
      ]);
      assert.deepEqual(
        race.map((r) => r.statusCode).sort(),
        [200, 409],
        race.map((r) => r.body).join(),
      );
      assert.equal(
        (await request("lessons", admin, { ...booking, learnerId: 10 }))
          .statusCode,
        409,
      );
      const state = await db.read();
      assert.equal(state.lessons[0].minutes, 45);
      const scooter = state.learners.find(
        (l) => l.courseId === 1 && l.enrolled,
      )!;
      const result = await request("lessons", admin, {
        learnerId: scooter.id,
        date,
        time: "10:00",
      });
      assert.equal(result.statusCode, 200, result.body);
      assert.equal((await db.read()).lessons[1].minutes, 30);
      now = utc(date, "12:30");
      const complete = await request("lessons/1/complete", teacher, {
        scores: { Steering: 4 },
        note: "Test feedback",
      });
      assert.equal(complete.statusCode, 200, complete.body);
      assert.equal(
        (await request("state", parent)).json().lessons[0].scores.Steering,
        4,
      );
      const quiz = (await request("practice/start", learner, {})).json();
      assert.equal(quiz.questions.length, 15);
      assert.equal(
        (
          await request("practice/" + quiz.id, learner, {
            answers: Array(15).fill(-1),
          })
        ).json().score,
        0,
      );
      assert.equal((await db.read()).attempts.length, 1);
      const payment = state.payments.find((p) => p.learnerId === 1)!;
      assert.ok(
        (await request("user/receipts/" + payment.id, learner)).body.includes(
          payment.amount.toFixed(2),
        ),
      );
      assert.equal(
        (
          await request(
            "user/receipts/" +
              state.payments.find((p) => p.learnerId !== 1)!.id,
            learner,
          )
        ).statusCode,
        404,
      );
      await request("logout", learner, {});
      assert.equal((await request("state", learner)).statusCode, 401);
      console.log("PostgreSQL API checks passed");
      await api.listen({ port: 4111, host: "127.0.0.1" });
      const web = await createServer({
        server: {
          host: "127.0.0.1",
          port: 5181,
          strictPort: true,
          proxy: { "/api": "http://127.0.0.1:4111" },
        },
      });
      try {
        await web.listen();
        const browser = await chromium.launch({
          channel: "msedge",
          headless: true,
        });
        try {
          const page = await browser.newPage();
          page.setDefaultTimeout(60000);
          page.on("pageerror", (e) => console.error(e.message));
          await page.goto("http://127.0.0.1:5181/#/login", {
            waitUntil: "domcontentloaded",
          });
          console.log("Login page loaded");
          const email = randomUUID() + "@example.test";
          const password = randomUUID();
          await page.getByText("New member? Register").click();
          await page.locator("[name=name]").fill("Registration check");
          await page.locator("[name=phone]").fill("9000000000");
          await page.locator("[name=email]").fill(email);
          await page.locator("[name=courseId]").selectOption("2");
          await page.locator("[name=password]").fill(password);
          await page.locator("[name=confirm]").fill(password);
          await page.getByText("Create account", { exact: true }).click();
          await page.getByText("Next lesson", { exact: true }).waitFor();
          const account = (await db.read()).users.find(
            (u) => u.email === email,
          );
          assert.equal(account?.role, "learner");
          assert.notEqual(account?.hash, password);
          const payload = {
            name: "Registration check",
            phone: "9000000000",
            courseId: 2,
            email,
            password,
          };
          assert.equal(
            (await request("auth/register", "", payload)).statusCode,
            409,
          );
          assert.equal(
            (await request("auth/register", "", { ...payload, role: "admin" }))
              .statusCode,
            400,
          );
          await page.getByRole("button", { name: "Sign out" }).click();
          await page.locator("[name=email]").fill("learner@firstgear.test");
          await page.locator("[name=password]").fill("FirstGear!");
          await page.getByRole("button", { name: "Sign in" }).click();
          await page.getByText("Next lesson", { exact: true }).waitFor();
          for (const width of [1366, 390]) {
            await page.setViewportSize({ width, height: 850 });
            for (const [route, label] of [
              ["home", "Next lesson"],
              ["progress", "Skills and attendance"],
              ["billing", "Payment history"],
              ["practice", "RTO practice"],
              ["schedule", "Upcoming lessons"],
            ]) {
              await page.goto("http://127.0.0.1:5181/#/" + route);
              await page.getByText(label, { exact: true }).waitFor();
              assert.ok(
                await page.evaluate(
                  () => document.documentElement.scrollWidth <= innerWidth + 1,
                ),
                route + " overflow " + width,
              );
            }
          }
          await page
            .getByRole("button", { name: "Book lesson", exact: true })
            .click();
          await page.getByText("Lesson date", { exact: true }).waitFor();
          await page.locator(".op-times button").first().click();
          await page.getByRole("button", { name: "Confirm booking" }).click();
          await page.getByText("Lesson booked", { exact: true }).waitFor();
          await page.goto("http://127.0.0.1:5181/#/practice");
          await page.getByText("Start practice test", { exact: true }).click();
          for (let n = 0; n < 15; n++) {
            await page.locator("fieldset button").first().click();
            await page
              .getByText(n === 14 ? "Submit answers" : "Next", { exact: true })
              .click();
          }
          await page.getByText("Test saved", { exact: true }).waitFor();
          assert.equal((await db.read()).attempts.length, 2);
          await page.goto("http://127.0.0.1:5181/#/billing");
          const receipt = page.waitForEvent("download");
          await page
            .getByText("Download receipt", { exact: true })
            .first()
            .click();
          assert.match(
            (await receipt).suggestedFilename(),
            /FirstGear-\d+\.txt/,
          );
          await page.setViewportSize({ width: 1366, height: 850 });
          await page.getByRole("button", { name: "Sign out" }).click();
          await page.locator("[name=email]").fill("parent@firstgear.test");
          await page.locator("[name=password]").fill("FirstGear!");
          await page.getByRole("button", { name: "Sign in" }).click();
          await page
            .getByText("Skills and attendance", { exact: true })
            .waitFor();
          assert.equal(
            await page.getByText("Book lesson", { exact: true }).count(),
            0,
          );
          console.log("Desktop and mobile portal checks passed");
        } finally {
          await browser.close();
        }
      } finally {
        await web.close();
      }
    } finally {
      await api.close();
    }
  } finally {
    await db.db.close();
  }
} finally {
  await pool.query("DROP SCHEMA " + schema + " CASCADE");
  await pool.end();
}
