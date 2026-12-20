import { mkdirSync } from "node:fs";
import { createApp } from "../apps/api/app.ts";
mkdirSync("tmp", { recursive: true });
const app = await createApp(":memory:");
const root = await app.listen({ host: "127.0.0.1", port: 0 });
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  reducedMotion: "reduce",
});
const p = await context.newPage();
p.setDefaultTimeout(90000);
try {
  await p.goto(root);
  await p.locator("h1 em").waitFor();
  async function check(n) {
    const issues = (
      await new AxeBuilder({ page: p })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations;
    if (issues.length) process.exitCode = 1;
    console.log(
      n,
      JSON.stringify(
        issues.map((i) => [
          i.id,
          i.nodes
            .map((t) => [t.target, t.failureSummary?.slice(0, 160)]),
        ]),
      ),
    );
  }
  await check("intro");
  await p.locator(".story .cta:visible").click();
  await p.locator(".screen.s4").waitFor();
  await p.locator(".story a[href='#/signup']").waitFor();
  await check("account gate");
  await p.locator(".story a[href='#/login']").click();
  await p.locator("input[name=email]").first().waitFor();
  await check("login");
  await p.getByRole("button", { name: "Admin & Owner", exact: true }).click();
  await p.locator(".op-header").waitFor();
  await check("day");
  await p.goto(root + "/#/schedule");
  await p.getByRole("button", { name: "Book lesson" }).click();
  await p.locator("dialog .pl-select-learner .op-item").first().click();
  await p.getByRole("button", { name: "Next week" }).last().click();
  await p.locator(".op-times button").first().waitFor();
  await p.waitForTimeout(550);
  await check("booking");
  await p.screenshot({ path: "tmp/booking-dialog.png" });
  await p.keyboard.press("Escape");
  await p.goto(root + "/#/fleet");
  await p.getByRole("button", { name: "Plan", exact: true }).first().click();
  await p.locator(".op-bays").waitFor();
  await check("bays");
} finally {
  await browser.close();
  await app.close();
}
