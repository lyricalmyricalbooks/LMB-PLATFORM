// How fast the website designer is (designer stage 13, 24 December 2026). Builds Studio's fixture the way the live admin
// is built, opens it in Chromium with a full shop and measures what an owner waits for, in ms:
//
//   open    until the page can be clicked (the shop is drawn in the designer and connected)
//   click   a click on a part until its panel is drawn
//   type    one letter typed on the page until it is drawn
//   colour  a new colour until the page shows it
//   pages   All pages until its first picture is drawn
//   freeze  the longest single stretch the designer could not answer while it opened
//
//   node scripts/studio-speed-check.mjs            prints them (median of SPEED_RUNS, 3)
//   SPEED_CHECK=1 …                                also fails when one is over its budget below
//   SPEED_DIST=dir                                 uses a build made before
//
// The computer's own speed is measured first and the budgets move with it, so a slow machine never fails a good change.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright";
import { buildFixture, serve } from "./admin-speed-check.mjs";

const BUDGET = { open: 8000, click: 700, type: 150, colour: 800, pages: 4500, freeze: 1500 };
/** `machine()` on the computer the budgets were written on. */
const USUAL = 180;
const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const RUNS = Number(process.env.SPEED_RUNS || 3);

/** How long a fixed piece of work takes here, against the machine the budgets were written on (1 = as fast, 2 = half as fast). */
const machine = (page) => page.evaluate(() => {
  const run = () => { const t = performance.now(); let n = 0; for (let i = 0; i < 3e7; i++) n = (n * 31 + i) | 0; window.__n = n; return performance.now() - t; };
  run(); return Math.min(run(), run(), run());
});
/** ms from the action until `done` is true and drawn. */
async function timed(page, act, done, arg) {
  const start = await page.evaluate(() => performance.now());
  await act();
  return page.evaluate(([src, a, from]) => new Promise((resolve, reject) => {
    const ok = (0, eval)(`(${src})`), stop = performance.now() + 20000;
    const look = () => { if (ok(a)) requestAnimationFrame(() => setTimeout(() => resolve(performance.now() - from))); else if (performance.now() > stop) reject(new Error(`never happened: ${src}`)); else requestAnimationFrame(look); };
    look();
  }), [done.toString(), arg, start]);
}

async function measure(browser, base) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const page = await context.newPage(), origin = new URL(base).origin;
  await page.route((u) => u.origin !== origin && /^https?:$/.test(u.protocol), (r) => r.abort());
  await page.addInitScript(() => {
    if (window.top !== window) return;
    window.__freeze = 0;
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__freeze = Math.max(window.__freeze, e.duration); }).observe({ type: "longtask", buffered: true });
  });
  // An older laptop on ordinary home internet: a quarter of the speed, 10 Mbit/s, 40 ms away.
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 40, downloadThroughput: 10e6 / 8, uploadThroughput: 3e6 / 8 });
  await page.goto(`${base}/studio-fixture.html?starter=starter-gallery&starterPages=1`);
  const out = {};
  await page.getByText("Preview connected").first().waitFor({ timeout: 60000, state: "attached" });
  out.open = await page.evaluate(() => performance.now());
  out.freeze = await page.evaluate(() => window.__freeze);
  if (process.env.SPEED_FILES) console.log(await page.evaluate(() => [performance, ...[...document.querySelectorAll("iframe")].map((f) => f.contentWindow.performance)].flatMap((p) => p.getEntriesByType("resource")).map((r) => [r.name.split("/").pop(), Math.round(r.startTime), Math.round(r.duration), Math.round(r.transferSize / 1024)]).sort((a, b) => b[3] - a[3]).slice(0, 40).map((r) => r.join("  ")).join("\n")));
  await page.waitForTimeout(1500);
  const shop = page.frameLocator("iframe").first();
  const part = shop.locator("[data-fm-section]").filter({ has: page.locator("[data-theme-field=title]") }).nth(1);
  await part.scrollIntoViewIfNeeded();
  const box = await part.boundingBox();
  out.click = await timed(page, () => page.mouse.click(box.x + 8, box.y + 8), () => !!document.querySelector("[data-scheme-tile=yours]"));
  await page.locator("[data-scheme-tile=yours]").click();
  const code = page.locator(".studio-colour-code input");
  await code.fill("#24423a");
  out.colour = await timed(page, () => code.press("Enter"), () => [...document.querySelector("iframe").contentDocument.querySelectorAll("[data-fm-section], [data-fm-section] *")].some((el) => getComputedStyle(el).backgroundColor === "rgb(36, 66, 58)"));
  const words = shop.locator("[data-theme-field=title]").first();
  await words.scrollIntoViewIfNeeded(); await words.click();
  await page.waitForTimeout(800);
  const typing = [];
  for (const letter of "abc") typing.push(await timed(page, () => page.keyboard.type(letter), () => true));
  out.type = Math.max(...typing);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
  out.pages = await timed(page, () => page.getByRole("button", { name: "Page to edit" }).click(), () => !!document.querySelector("[data-page-card] iframe"));
  await context.close();
  return out;
}

const dist = process.env.SPEED_DIST || await buildFixture(fs.mkdtempSync(path.join(os.tmpdir(), "studio-speed-")), ["studio-fixture.html", "index.html"]);
const site = await serve(path.resolve(dist), "index.html");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const over = [];
try {
  const blank = await browser.newPage();
  const slow = await machine(blank); await blank.close();
  await measure(browser, site.base); // warm
  const runs = []; for (let i = 0; i < RUNS; i++) runs.push(await measure(browser, site.base));
  const scale = Math.max(1, slow / USUAL);
  console.log(`this computer: ${scale.toFixed(2)} times the usual time`);
  for (const key of Object.keys(BUDGET)) {
    const now = median(runs.map((r) => r[key]));
    console.log(`${key.padEnd(8)}${String(Math.round(now)).padStart(6)} ms   budget ${Math.round(BUDGET[key] * scale)}   (${runs.map((r) => Math.round(r[key])).join(", ")})`);
    if (now > BUDGET[key] * scale) over.push(`${key} took ${Math.round(now)} ms, budget ${Math.round(BUDGET[key] * scale)}`);
  }
} finally { await browser.close(); site.close(); if (!process.env.SPEED_DIST) fs.rmSync(dist, { recursive: true, force: true }); }
if (process.env.SPEED_CHECK && over.length) { console.error(`\nThe designer got slower:\n- ${over.join("\n- ")}`); process.exit(1); }
