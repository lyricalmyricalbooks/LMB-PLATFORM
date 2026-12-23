// Pictures of every starter in each of its colours, for the website cards on Online store and in the setup guide
// (admin/websitePicker). Real screenshots of the demo shop, never a drawing. Run after changing a starter:
//   npx vite --port 5199 --strictPort  (in another terminal), then  node scripts/starter-thumbs.mjs
// Writes public/starters/thumbs/<starter>-<style>.jpg (720×450), and public/starters/phones/<starter>.jpg (390×1000, the
// starter's own colours on a phone, for Home's "Choose your website"). websitePicker.test.ts fails when one is missing.
// PHONES=1 makes only the phone pictures.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
// The control room keeps every starter with its colours (its list is checked against the shop's in starterSites.test.js).
import { STARTERS } from "../../../control-room/starterSites.js";

const base = process.env.DEMO_URL || "http://localhost:5199";
const out = fileURLToPath(new URL("../public/starters/thumbs/", import.meta.url));
const phones = fileURLToPath(new URL("../public/starters/phones/", import.meta.url));
mkdirSync(out, { recursive: true });
mkdirSync(phones, { recursive: true });
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 0.5, reducedMotion: "reduce" });
// STARTERS=id,id … only these.
const only = (process.env.STARTERS || "").split(",").filter(Boolean);
const shown = STARTERS.filter((s) => !only.length || only.includes(s.id));
const onPhone = await browser.newContext({ viewport: { width: 390, height: 1000 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
const jobs = [
  ...(process.env.PHONES ? [] : shown.flatMap((s) => s.styles.map((style) => ({ on: context, starter: s.id, style: style.id, path: `${out}${s.id}-${style.id}.jpg` })))),
  ...shown.map((s) => ({ on: onPhone, starter: s.id, style: s.styles[0].id, path: `${phones}${s.id}.jpg` })),
];
for (let i = 0; i < jobs.length; i += 3) {
  await Promise.all(jobs.slice(i, i + 3).map(async ({ on, starter, style, path }) => {
    const page = await on.newPage();
    await page.goto(`${base}/demo.html?starter=${starter}&style=${style}&frame=1`);
    await page.waitForSelector("[data-fm-store]", { timeout: 20000 });
    // The demo's router reads the address it was opened at: send it home.
    await page.evaluate(() => { history.pushState(null, "", "/"); dispatchEvent(new PopStateEvent("popstate")); });
    await page.waitForSelector("[data-fm-store] section", { timeout: 20000 });
    await page.evaluate(() => document.fonts?.ready);
    await page.waitForTimeout(1200);
    await page.screenshot({ path, type: "jpeg", quality: 72 });
    await page.close();
    console.log(starter, style);
  }));
}
await browser.close();
