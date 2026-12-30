// scratch: pictures of control room pages, printed as base64 lines.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { startWalkthrough } from "../walkthrough/server.js";
const { chromium } = createRequire(import.meta.url)("playwright");
const jobs = JSON.parse(readFileSync(new URL("./pictures.json", import.meta.url)));
const walk = await startWalkthrough({ sweepEveryMs: 50 });
const browser = await chromium.launch();
for (const [size, view] of [["desk", { width: 1440, height: 900 }], ["phone", { width: 390, height: 1900 }]]) {
  const context = await browser.newContext({ viewport: view, hasTouch: size === "phone", isMobile: size === "phone", timezoneId: "America/Toronto" });
  await context.route("**/*", (r) => (r.request().url().startsWith(walk.url) || /fonts\.g/.test(r.request().url()) ? r.continue() : r.abort()));
  await context.addInitScript(() => addEventListener("DOMContentLoaded", () => document.head.append(Object.assign(document.createElement("style"), { textContent: "#walkthrough-note{display:none!important}" }))));
  const page = await context.newPage();
  page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
  page.on("console", (m) => m.type() === "error" && console.log("CONSOLE", m.text()));
  await page.goto(`${walk.url}/control/`);
  await page.locator("button", { hasText: /with Google/ }).first().click({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(1500);
  for (const job of jobs) {
    try {
      for (const [path, body] of Object.entries(job.mock ?? {})) await page.route(`**/api${path}`, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, ...body }) }));
      if (job.path) await page.goto(walk.url + job.path); else { if (!page.url().includes('/control/')) { await page.goto(walk.url + '/control/'); await page.locator('button', { hasText: /with Google/ }).first().click({ timeout: 5000 }).catch(() => {}); await page.waitForTimeout(1500); } await page.evaluate((h) => { location.hash = "today"; location.hash = h; }, job.hash); }
      await page.waitForTimeout(900);
      for (const step of job.steps ?? []) {
        if (step.click) await page.locator(step.click).first().click({ timeout: 4000 });
        if (step.fill) await page.locator(step.fill[0]).first().fill(step.fill[1], { timeout: 4000 });
        if (step.eval) await page.evaluate(step.eval);
        await page.waitForTimeout(step.wait ?? 600);
      }
      await page.setViewportSize({ width: view.width, height: job.tall ? job.tall : view.height });
      if (job.tall) await page.waitForTimeout(300);
      const target = job.at ? page.locator(job.at).first() : null;
      const shot = target ? await target.screenshot({ type: "jpeg", quality: 55 }) : await page.screenshot({ type: "jpeg", quality: 55, fullPage: Boolean(job.full) });
      console.log(`PIC ${job.name}-${size} ${shot.toString("base64")}`);
    } catch (e) { console.log("FAILED", job.name, size, e.message.split("\n")[0]); }
  }
  await context.close();
}
await browser.close(); await walk.close(); process.exit(0);
