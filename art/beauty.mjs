import { chromium } from "playwright";
import sharp from "sharp";
import fs from "node:fs";
const [label = "after", url = "http://127.0.0.1:5196/"] = process.argv.slice(2);
const dir = "verification/beauty/" + label;
fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ channel: "chrome" });
const summary = {};
const full = /before|after/.test(label);
try {
  const p = await b.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "no-preference",
    ...(full
      ? { recordVideo: { dir: "tmp", size: { width: 960, height: 600 } } }
      : {}),
  });
  p.on("pageerror", (e) => console.log(e.message.slice(0, 250)));
  p.on("console", (e) => {
    if (e.type() === "error") console.log(e.text().slice(0, 280));
  });
  p.setDefaultTimeout(55000);
  async function snap(n, delay = 1750) {
    await p.waitForTimeout(delay);
    const buf = await p.screenshot({
      type: "jpeg",
      quality: 94,
      path: dir + "/" + n + ".jpg",
    });
    summary[n] = await p.evaluate(() => [
      document.documentElement.scrollWidth,
      document.querySelector("canvas")?.dataset.perf,
    ]);
    console.log(n, summary[n]);
    await sharp(buf)
      .resize({ width: 760, withoutEnlargement: true })
      .toFile("tmp/" + label + n + ".jpg");
  }
  await p.goto(url + "?live=1" + (process.env.LOOK || ""));
  await p.locator(".loaded canvas").first().waitFor();
  summary.gpu = await p.evaluate(() => {
    const g = document.querySelector("canvas").getContext("webgl2");
    return g.getParameter(
      g.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
    );
  });
  const go = async (x) =>
    p.evaluate(
      (x) =>
        scrollTo(0, x * (document.documentElement.scrollHeight - innerHeight)),
      x,
    );
  await snap("hero", 3500);
  if (full) {
    await go(0.08);
    await snap("bay");
  }
  await go(0.245);
  await snap("car");
  if (!process.env.FAST) {
    await p.locator(".gears label").first().click();
    await snap("scooter");
    await p.locator(".gears label").nth(1).click();
    await go(0.34);
    await snap("bend");
  }
  await go(0.485);
  await snap("road");
  if (!process.env.FAST) {
    await go(0.56);
    await snap("turn");
    await go(0.705);
    await snap("test");
    await go(0.91);
    await snap("school");
  }
  if (full) {
    await go(0);
    await p.waitForTimeout(2200);
    for (const [width, height] of [
      [1920, 1080],
      [1536, 864],
      [1366, 768],
      [768, 1024],
      [390, 844],
    ]) {
      await p.setViewportSize({ width, height });
      await go(0);
      await snap("hero" + width, 1150);
    }
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.goto(url + "#/login");
    await p.getByRole("button", { name: "Admin", exact: true }).first().click();
    await p.locator(".op-header").waitFor();
    await snap("admin", 550);
    await p.goto(url + "#/fleet");
    await p.getByRole("button", { name: "Focus bay" }).waitFor();
    await snap("fleet");
    await p.getByRole("button", { name: "Focus bay" }).click();
    await snap("focus");
  }
  await p.close();
  if (full) await p.video().saveAs(dir + "/drive.webm");
} finally {
  fs.writeFileSync(dir + "/metrics.json", JSON.stringify(summary, null, 2));
  await b.close();
}
