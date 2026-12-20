import { testLogin } from "../../../api/testAccounts.ts";
import { createApp } from "../../../api/app.ts";
import { chromium } from "@playwright/test";
import fs from "node:fs";
import sharp from "sharp";
const out = "tmp/opshots";
fs.mkdirSync(out, { recursive: true });
// Open the seeded assessment window before tomorrow's Car 7 bookings.
const isoDay = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
const app = await createApp(":memory:", () =>
  Date.parse(isoDay + "T10:00:00+05:30"),
);
const parentPassword = crypto.randomUUID();
const adminPassword = crypto.randomUUID();
await testLogin(app, "parent", parentPassword);
await testLogin(app, "admin", adminPassword);
await app.listen({ port: 4123, host: "127.0.0.1" });
const browser = await chromium.launch({ channel: "chrome", headless: true });
import { createServer } from "vite";
const vite = await createServer({
  server: {
    host: "127.0.0.1",
    port: 5181,
    hmr: false,
    proxy: { "/api": "http://127.0.0.1:4123" },
  },
  cacheDir: "../../node_modules/.op-vite",
});
await vite.listen();
const start = "http://127.0.0.1:5181/";
const errors = [];
async function page(width) {
  const p = await browser.newPage({
    viewport: { width, height: width === 390 ? 844 : 940 },
  });

  p.on("pageerror", (e) => errors.push(e.message));
  p.on("response", (r) => {
    if (r.status() >= 400)
      errors.push(
        new URL(r.url()).pathname.replace(/share\/.*/, "share") +
          " " +
          r.status(),
      );
  });
  p.setDefaultTimeout(18000);
  return p;
}
async function snap(p, id) {
  await p.waitForTimeout(280);
  const w = p.viewportSize().width,
    scroll = await p.evaluate(() => document.documentElement.scrollWidth);
  if (scroll > w) errors.push("OVERFLOW " + id + w + " → " + scroll);
  const overlap = await p.evaluate(() => {
    const banner = document
      .querySelector(".fg-notif-banner")
      ?.getBoundingClientRect();
    const header = document
      .querySelector(".op-header")
      ?.getBoundingClientRect();
    return (
      banner &&
      header &&
      header.bottom > banner.top &&
      banner.bottom > header.top
    );
  });
  if (overlap) errors.push("Notification overlap " + id + w);
  const img = await p.screenshot({ path: out + "/" + id + w + ".png" });
  await sharp(img)
    .resize({ width: Math.min(w, 850) })
    .toFile(out + "/" + id + w + "-lo.png");
}
const btn = (p, name) => p.getByRole("button", { name, exact: true }).first();
async function login(p, role) {
  await p.goto(start + "#/login");
  if (role === "Parent" || role === "Admin") {
    await p.locator("input[name=email]").first().fill(role.toLowerCase() + "@example.test");
    await p.locator("input[name=password]").first().fill(role === "Parent" ? parentPassword : adminPassword);
    await p
      .locator("form button")
      .filter({ hasText: /Sign in/i })
      .first()
      .click();
  } else await btn(p, role).click();
  await p.locator(".op-header").waitFor();
}
async function jump(p, r) {
  await p.goto(start + "#/" + r);
  await p.waitForTimeout(200);
}
try {
  for (let w of [1440, 768, 390]) {
    const p = await page(w);
    try {
      await p.goto(start + "#/login");
      await btn(p, "Admin & Owner").waitFor({ timeout: 90000 });
      await snap(p, "login");
      await login(p, "Admin");
      await snap(p, "day");
      await jump(p, "schedule");
      await snap(p, "planner");
      for (const r of [
        "enquiries",
        "learners",
        "licences",
        "instructors",
        "billing",
        "fines",
        "outbox",
        "audit",
        "accounts",
        "fleet",
      ]) {
        await jump(p, r);
        if (r === "accounts") {
          await p
            .getByRole("heading", { name: /Registered accounts/ })
            .waitFor();
          if (w <= 1100) await btn(p, "Navigation").click();
          await p
            .locator('.os-side nav a[aria-current="page"]')
            .filter({ hasText: "Accounts" })
            .waitFor();
          if (w <= 1100) await btn(p, "Navigation").click();
        }
        await snap(p, r);
      }
      await p.locator(".vr-line").filter({hasText:"Car 7"}).first().hover();
      await snap(p,"preview");
      await p.locator(".vr-line").filter({hasText:"Car 7"}).first().click();
      await snap(p,"inspect");
      if (w === 1440) {
        await btn(p, "Report breakdown").click();
        await btn(p, "Confirm reassignment").waitFor();
        await snap(p, "proposed");
        await btn(p, "Confirm reassignment").click();
        await btn(p, "View outbox →").waitFor();
        await snap(p, "confirmed");
        await p.keyboard.press("Escape");
        await jump(p, "enquiries");
        await btn(p, "New enquiry").click();
        await p.fill("input[name=name]", "Mira Example");
        await p.fill("input[name=phone]", "9191919191");
        await btn(p, "Save enquiry").click();
        await p.getByText("Mira Example", { exact: true }).click();
        await snap(p, "intake");
        await btn(p, "Book trial lesson").click();
        await btn(p, "Next week").click();
        await p.locator(".op-times button").first().click();
        await btn(p, "Confirm booking").click();
        await p.locator("dialog").waitFor({ state: "hidden" });
        await p.getByText("Mira Example", { exact: true }).click();
        const canvas = p.locator(".op-sign");
        await canvas.scrollIntoViewIfNeeded();
        const box = await canvas.boundingBox();
        await p.mouse.move(box.x + 10, box.y + 50);
        await p.mouse.down();
        await p.mouse.move(box.x + 60, box.y + 10);
        await p.mouse.move(box.x + 100, box.y + 50);
        await p.mouse.up();
        await btn(p, "Confirm enrolment").click();
        await btn(p, "Book lesson").click();
        await btn(p, "Next week").click();
        await p.locator(".op-times button").first().click();
        await snap(p, "booking");
        await p.locator(".vr-picker>button").click();
        await p.locator(".vr-choices button").first().waitFor()
        await snap(p,"vehicle-selection")
        await p.locator(".vr-choices button").last().click();
        await btn(p, "Confirm booking").click();
        await p.locator("dialog").waitFor({ state: "hidden" });
      }
      if (w === 1440) {
        await jump(p, "billing");
        await p.locator("input[type=search]").fill("Mira Example");
        await p.locator("main .op-item").first().click();
        await snap(p, "invoice");
        if (
          !(await p.locator(".op-print").evaluate((el) => {
            const bg = getComputedStyle(el).backgroundColor;
            const amounts = [...el.querySelectorAll("span")];
            return (
              amounts.length > 0 &&
              amounts.every((n) => getComputedStyle(n).color !== bg)
            );
          }))
        )
          throw Error("Invoice amounts are not readable");
        await btn(p, "Review payment").click();
        await btn(p, "Record payment").click();
        await p.locator(".op-print").getByText(/UPI/).waitFor();
        await p.keyboard.press("Escape");
      }
      if(w!==1440)await p.keyboard.press("Escape");
      if (w <= 1100) await btn(p, "Navigation").click();
      await btn(p, "Sign out").click();
      await btn(p, "Admin & Owner").waitFor();
      for (const role of ["Owner", "Learner", "Instructor", "Parent"]) {
        await login(p, role);
        await snap(p, role);
        if (role === "Owner") {
          if (w <= 1100) await btn(p, "Navigation").click();
          await p
            .locator(".op nav a")
            .getByText("Accounts", { exact: true })
            .click();
          await p
            .getByRole("heading", { name: /Registered accounts/ })
            .waitFor();
          const currentHash = await p.evaluate(() => location.hash);
          if (!currentHash.includes("/admin/accounts"))
            throw new Error(
              "Accounts link did not route to #/admin/accounts: " + currentHash,
            );
          await p.reload();
          await p
            .getByRole("heading", { name: /Registered accounts/ })
            .waitFor();
          await p.goto(start + "#/admin/accounts");
          await p
            .getByRole("heading", { name: /Registered accounts/ })
            .waitFor();
        }
        if (role === "Instructor") {
          await jump(p, "learners");
          await snap(p, "skills");
          await jump(p, "incidents");
          await snap(p, "incidents");
          await jump(p, "shift");
          await snap(p, "leave");
          await jump(p, "schedule");
          await p.locator(".fg-inst-cardlist .op-item").first().click();
          await p.locator("dialog").waitFor();
          await p.keyboard.press("Escape");
          await p.locator("dialog").waitFor({ state: "hidden" });
          await p.locator(".fg-inst-cardlist .op-item").first().click();
          await btn(p, "Close").click();
          await p.locator("dialog").waitFor({ state: "hidden" });
        }
        if (w === 1440) {
          if (role === "Owner") {
            await jump(p, "admin/reports");
            await btn(p, "Share report").click();
            const link = await p
              .locator('a[href*="share/"]')
              .first()
              .getAttribute("href");
            const shared = await page(w);
            await shared.goto(link);
            await shared.locator(".op-stats").waitFor();
            await snap(shared, "public");
            await shared.close();
            await btn(p, "Revoke").click();
            await p.locator('a[href*="share/"]').waitFor({ state: "hidden" });
            await jump(p, "payroll");
            await p.locator(".op-item").first().waitFor();
            await snap(p, "payroll");
          }
          if (role === "Learner") {
            await jump(p, "practice");
            await btn(p, "Start practice test").click();
            for (let i = 0; i < 15; i++) {
              await p.locator(".op-item").first().click();
              if (!i) await snap(p, "practice");
            }
            await btn(p, "Submit answers").click();
            await btn(p, "Start practice test").waitFor();
            await snap(p, "result");
          }
          if (role === "Instructor") {
            await btn(p, "Grade & attendance").click();
            await p.locator(".op-ratings button").nth(3).click();
            await p.fill(
              "textarea",
              "Confident stops. Continue with reverse parking.",
            );
            await snap(p, "assessment");
            await btn(p, "Complete lesson").click();
            await p.locator("dialog").waitFor({ state: "hidden" });
          }
          if (role === "Parent") {
            await btn(p, "Progress").click();
            await p
              .locator("dialog")
              .getByText("Confident stops. Continue with reverse parking.")
              .waitFor();
            await snap(p, "handover");
            await p.keyboard.press("Escape");
          }
        }
        if (w <= 1100) await btn(p, "Navigation").click();
        await btn(p, "Sign out").click();
        await btn(p, "Admin & Owner").waitFor();
      }
      console.log("passed", w);
    } catch (e) {
      errors.push(w + " " + e.message);
      console.log(
        w,
        e.message,
        e.stack?.split("\n").filter((line) => line.includes("verify.mjs")),
      );
      await snap(p, "fail");
    } finally {
      await p.close();
    }
  }
} finally {
  if (errors.length) {
    console.error(errors);
    process.exitCode = 1;
  }
  await browser.close();
  await app.close();
  await vite.close();
}
