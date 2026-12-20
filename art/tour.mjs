import { chromium } from "playwright";
import sharp from "sharp";
import fs from "node:fs";
import assert from "node:assert/strict";
import { createApp } from "../apps/api/app.ts";
import { preview } from "vite";

const out = "verification/after";
fs.mkdirSync(out, { recursive: true });
fs.mkdirSync("tmp", { recursive: true });
const api = await createApp(":memory:");
await api.listen({ port: 4125, host: "127.0.0.1" });
const vite = await preview({
  preview: {
    host: "127.0.0.1",
    port: 4180,
    strictPort: true,
    proxy: { "/api": "http://127.0.0.1:4125" },
  },
});
const root = "http://127.0.0.1:4180/";
const b = await chromium.launch({ channel: "chrome" });
const errors = [],
  metrics = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const btn = (p, name) => p.getByRole("button", { name, exact: true }).first();
async function snap(p, n) {
  const width = p.viewportSize().width;
  await p.evaluate(() => document.fonts.ready);
  await wait(650);
  const img = await p.screenshot();
  await sharp(img)
    .webp({ quality: 93 })
    .toFile(out + "/" + n + width + ".webp");
  await sharp(img)
    .resize(Math.min(width, 880))
    .jpeg({ quality: 85 })
    .toFile("tmp/end-" + n + width + ".jpg");
  if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth))
    errors.push("overflow " + n + width);
  console.log(n, width);
}
try {
  for (const [width, height] of [
    [390, 844],
    [1440, 900],
    [768, 1024],
    [1366, 768],
    [1920, 1080],
  ]) {
    let film = width === 1440 && process.argv.includes("--film");
    const p = await b.newPage({
      viewport: { width, height },
      reducedMotion: width === 1366 ? "reduce" : "no-preference",
      recordVideo: film
        ? { dir: "tmp/recording", size: { width: 1152, height: 720 } }
        : undefined,
    });
    p.setDefaultTimeout(90000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.status() + " " + r.url());
    });
    await p.addInitScript((w) => {
      if (w === 1920)
        Object.defineProperty(window, "WebGL2RenderingContext", {
          value: undefined,
        });
      window.metrics = { lcp: 0, cls: 0 };
      for (const type of ["largest-contentful-paint", "layout-shift"])
        new PerformanceObserver((l) =>
          l.getEntries().forEach((e) => {
            if (type === "layout-shift") {
              if (!e.hadRecentInput) window.metrics.cls += e.value;
            } else window.metrics.lcp = e.startTime;
          }),
        ).observe({ type, buffered: true });
    }, width);
    await p.goto(root + (width === 1440 ? "?live=1" : ""));
    await p.locator("h1 em").waitFor();
    if (width === 1440) await p.locator(".loaded").waitFor();
    else assert.equal(await p.locator("canvas").count(), 0);
    await snap(p, "hero");
    metrics.push(
      await p.evaluate(() => ({
        ...window.metrics,
        width: innerWidth,
        bytes: performance
          .getEntriesByType("resource")
          .reduce((n, r) => n + r.transferSize, 0),
        gpu: (() => {
          const gl = document.querySelector("canvas")?.getContext("webgl2");
          const e = gl?.getExtension("WEBGL_debug_renderer_info");
          return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : null;
        })(),
      })),
    );
    if ([390, 1440, 768].includes(width)) {
      const next = async (stage) => {
        await btn(p, "Next scene").click();
        await p.locator(".screen.s" + stage).waitFor();
        await p.waitForFunction((i) => {
          const target = [0, 0.245, 0.485, 0.705, 0.91][i];
          return (
            Math.abs(
              scrollY / (document.documentElement.scrollHeight - innerHeight) -
                target,
            ) < 0.001
          );
        }, stage);
        await wait(800);
      };
      await next(1);
      await p.locator(".gears label").first().click();
      await wait(650);
      await snap(p, "scooter");
      await p.locator(".gears label").nth(2).click();
      await snap(p, "courses");
      await next(2);
      await snap(p, "road");
      await next(3);
      await snap(p, "licence");
      await next(4);
      await snap(p, "trial");
      assert.equal(await p.locator(".story select").inputValue(), "2");
      await p.fill(
        "input[name=name]",
        "Pune Demo " + (width === 390 ? "Mobile" : "Learner"),
      );
      await p.fill("input[name=phone]", String(9812000000 + width));
      await btn(p, "Send enquiry").click();
      await p.getByText(/Enquiry #/).waitFor();
      await snap(p, "sent");
      await p.locator(".signin").click();
      await btn(p, "Admin").waitFor();
      await snap(p, "login");
      await btn(p, "Admin").click();
      await p.locator(".op-header").waitFor();
      await snap(p, "day");
      await p.getByLabel("Filter day board").fill("zzzz");
      assert.equal(await p.locator(".op-line button,main .op-item").count(), 0);
      await p.goto(root + "#/enquiries");
      await p
        .getByText(/Pune Demo/)
        .first()
        .waitFor();
      await p.goto(root + "#/fleet");
      if (width !== 768) await btn(p, "Report breakdown").waitFor();
      else await p.locator(".op-garage").waitFor();
      if (width === 1440) {
        await btn(p, "Focus bay").waitFor();
        await wait(1200);
      }
      await snap(p, "fleet");
      if (width === 1440) {
        await btn(p, "Focus bay").click();
        await wait(1000);
        await snap(p, "focus");
        await btn(p, "All bays").click();
        await btn(p, "Report breakdown").click();
        await btn(p, "Confirm reassignment").waitFor();
        await wait(3000);
        await snap(p, "proposed");
        await btn(p, "Confirm reassignment").click();
        await btn(p, "View outbox →").waitFor();
        await p.evaluate(() => scrollTo(0, 0));
        await wait(3000);
        await snap(p, "confirmed");
        await btn(p, "View outbox →").click();
        await p.locator(".op-log").first().waitFor();
        await snap(p, "outbox");
        await p.reload();
        await p.locator(".op-log").first().waitFor();
      }
    }
    await p.close();
    if (film) await p.video().saveAs(out + "/walkthrough.webm");
  }
} finally {
  console.log({ metrics, errors });
  fs.writeFileSync(
    out + "/metrics.json",
    JSON.stringify({ metrics, errors }, null, 2),
  );
  await b.close();
  await api.close();
  await vite.close();
}
assert.deepEqual(errors, []);
