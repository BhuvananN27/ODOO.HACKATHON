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
  await p.goto("http://127.0.0.1:5173/");
  await p.locator("h1 em").waitFor();
  async function check(n) {
    const issues = (
      await new AxeBuilder({ page: p })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations;
    console.log(
      n,
      JSON.stringify(
        issues.map((i) => [
          i.id,
          i.nodes
            .slice(0, 3)
            .map((t) => [t.target, t.failureSummary?.slice(0, 160)]),
        ]),
      ),
    );
  }
  await check("intro");
  await p.locator(".story .cta:visible").click();
  await p.locator(".screen.s4").waitFor();
  console.log(
    "checked trial",
    await p.locator("input[name=trial]").isChecked(),
  );
  await check("form");
  await p.locator(".signin").click();
  await p.locator(".op-login").waitFor();
  await check("login");
  await p.getByRole("button", { name: "Admin" }).click();
  await p.locator(".op-header").waitFor();
  await check("day");
  await p.getByRole("button", { name: "Book lesson" }).click();
  await p.locator("dialog select").first().selectOption({ index: 1 });
  await p.getByRole("button", { name: "Next week" }).last().click();
  await p.locator(".op-times button").first().waitFor();
  await p.waitForTimeout(550);
  await check("booking");
  await p.screenshot({ path: "verification/roles/booking-dialog.png" });
  await p.keyboard.press("Escape");
  await p.goto("http://127.0.0.1:5173/#/fleet");
  await p.locator(".op-bays").waitFor();
  await check("bays");
} finally {
  await browser.close();
}
