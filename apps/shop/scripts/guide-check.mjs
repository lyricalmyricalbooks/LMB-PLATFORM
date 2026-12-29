// Every "Show me how" guide still finds what it points at (admin/guides/guides.ts). Runs the real admin with made-up data
// (admin-fixture.html), on a computer and a phone: a busy shop walks every guide, and a brand-new shop of each kind opens
// for the first time, sees the welcome, takes the tour and walks each guide offered there. It fails when a stop has
// nothing to ring, its card covers the thing it points at, or the guide doesn't move on when the real button is pressed.
//
//   node scripts/guide-check.mjs                 every guide
//   GUIDES=refund,count node scripts/...         some of them
//   ADMIN_URL=http://localhost:5199 ...          against a dev server that is already running
//   SHOTS=/tmp/shots ...                         keeps a picture of every stop
import { chromium } from "playwright";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { asDrawn, firstGuides, GUIDES } from "../src/app/admin/guides/guides.ts";
import { buildFixture, serve } from "./admin-speed-check.mjs";

// A finished build opens in a second; the dev server takes several for every page.
let site, folder, base = process.env.ADMIN_URL;
if (!base) { folder = mkdtempSync(join(tmpdir(), "guides-")); site = await serve(await buildFixture(folder)); base = site.base; }
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const only = process.env.GUIDES?.split(",");
const SIZES = { computer: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } };
const WAIT = Number(process.env.WAIT) || 20000;

const plain = (g) => ({ id: g.id, name: g.name, side: g.side, press: g.stops.map((x) => !!x.press), until: g.stops.map((x) => x.until) });
const all = GUIDES.map(plain), offered = Object.fromEntries(["products", "services", "both"].map((k) => [k, firstGuides(k).map(plain)]));

const bad = [];
let walked = 0;
async function shop(size, address, seen) {
  const context = await browser.newContext({ viewport: SIZES[size], reducedMotion: "reduce" });
  if (seen) await context.addInitScript(() => localStorage.setItem("lm:admin-tour", "tour-2"));
  const own = new URL(base).origin;
  await context.route((u) => u.origin !== own && !/^(data|blob):/.test(u.protocol), (r) => r.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(WAIT);
  await page.goto(`${base}/admin-fixture.html?${address}`, { timeout: 90000 });
  return page;
}
/** Walks a guide that has just been started, pressing the real button wherever the guide says to. */
async function walk(page, guide, where) {
  const last = guide.press.length;
  const picture = (i, end = "") => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/${where.replace(/\W+/g, "-")}-${guide.id}-${i}${end}.png` });
  for (let i = 1; i <= last; i++) {
    const stop = `${where}, ${guide.name}, step ${i}`;
    const there = await page.waitForFunction((n) => document.querySelector(".gd-dots")?.getAttribute("aria-label")?.startsWith(`Step ${n} `), i).catch(() => null);
    if (!there) { await picture(i, "-lost"); return bad.push(`${stop}: the guide never got here`); }
    if (!await page.waitForSelector(".gd-ring").catch(() => null)) { await picture(i, "-lost"); return bad.push(`${stop}: nothing on the page to point at`); }
    await page.waitForTimeout(700);
    await picture(i);
    const { ring, over } = await page.evaluate(() => {
      const r = document.querySelector(".gd-ring")?.getBoundingClientRect(), c = document.querySelector(".gd-card").getBoundingClientRect();
      if (!r) return { ring: null };
      const w = Math.min(r.right, c.right) - Math.max(r.left, c.left), h = Math.min(r.bottom, c.bottom) - Math.max(r.top, c.top);
      return { ring: { x: r.x, y: r.y, width: r.width, height: r.height }, over: w > 0 && h > 0 ? (w * h) / (r.width * r.height) : 0 };
    });
    if (!ring) return bad.push(`${stop}: what it points at went away`);
    if (over > 0.4) bad.push(`${stop}: the card covers what it points at`);
    if (i === last) break;
    if (guide.until[i - 1]) { await page.getByRole("dialog").getByRole("button", { name: guide.until[i - 1], exact: true }).last().click(); continue; }
    if (!guide.press[i - 1]) { await page.locator(".gd-card .rp-btn-primary").click(); continue; }
    // A choice of several is one ring: press the first real button inside it, or the thing itself.
    const at = await page.evaluate(({ x, y, width, height }) => {
      const inside = (r) => r.width > 0 && r.left >= x - 2 && r.top >= y - 2 && r.right <= x + width + 2 && r.bottom <= y + height + 2;
      const button = [...document.querySelectorAll("button, a[href]")].filter((b) => !b.closest(".gd-root")).map((b) => b.getBoundingClientRect()).find(inside);
      const r = button || { left: x, top: y, width, height };
      return [r.left + r.width / 2, r.top + r.height / 2];
    }, ring);
    await page.mouse.click(...at);
  }
  walked++;
}
async function fromHelp(size, guide, on = "") {
  const where = `Busy shop on a ${size}${on && `, ${on}`}`;
  const page = await shop(size, `busy=1&plan=open&ways=events,classes${on && `&on=${on}`}&page=help${guide.side === "services" ? "&setup=ready&kind=services" : ""}`, true);
  await page.waitForSelector(".rp-help-guides");
  await page.waitForTimeout(1200);
  const more = page.locator('.rp-help-guides button:has-text("Show all"), button:has-text("Show all")');
  if (await more.count()) await more.first().click();
  await page.locator(".rp-help-guides button", { hasText: guide.name }).click();
  await walk(page, guide, where);
  await page.context().close();
}
async function newOwner(size, kind, guide) {
  const where = `New ${kind} shop on a ${size}`;
  const page = await shop(size, `page=overview&setup=new&kind=${kind}&tour=1`, false);
  if (!await page.waitForSelector(".gd-welcome", { timeout: 40000 }).catch(() => null)) { bad.push(`${where}: no welcome the first time the admin opens`); return page.context().close(); }
  if (!guide) {
    const tour = all.find((g) => g.id === "look-around");
    await page.click(".gd-tour");
    await walk(page, tour, where);
    await page.locator(".gd-card .rp-btn-primary").click();
    if (!await page.waitForSelector(".gd-welcome").catch(() => null)) bad.push(`${where}: the guides aren't offered after the tour`);
  } else {
    await page.locator(".gd-welcome li button", { hasText: guide.name }).click();
    await walk(page, guide, where);
  }
  await page.context().close();
}
// Take the tour in the account menu while a guide is running: the guide closes, so its card never sits over the welcome.
async function tourDuringGuide() {
  const page = await shop("computer", "busy=1&plan=open&ways=events,classes&page=help", true);
  await page.locator(".rp-help-guides button").first().click();
  await page.waitForSelector(".gd-card");
  await page.locator('[aria-label="Account actions"]:visible').click();
  await page.getByText("Take the tour", { exact: true }).click({ timeout: 5000 });
  await page.waitForSelector(".gd-welcome");
  await page.waitForTimeout(500);
  if (await page.locator(".gd-card").count()) bad.push("Take the tour during a guide: the guide's card stays over the welcome");
  await page.context().close();
}
const want = (g) => !only || only.includes(g.id);
const jobs = Object.keys(SIZES).flatMap((size) => [
  ...all.filter(want).map((g) => [`${g.id} on a ${size}`, () => fromHelp(size, g)]),
  ...GUIDES.filter((g) => g.redrawn && want(g)).map((g) => [`${g.id}, ${g.redrawn.on}, on a ${size}`, () => fromHelp(size, plain(asDrawn(g, [g.redrawn.on])), g.redrawn.on)]),
  ...Object.entries(offered).flatMap(([kind, list]) => [
    ...(!only || only.includes("look-around") ? [[`tour, new ${kind} shop, ${size}`, () => newOwner(size, kind)]] : []),
    ...list.filter(want).map((g) => [`${g.id}, new ${kind} shop, ${size}`, () => newOwner(size, kind, g)]),
  ]),
]);
if (!only) jobs.push(["Take the tour during a guide", tourDuringGuide]);
const total = jobs.length;
await Promise.all(Array.from({ length: Number(process.env.WORKERS) || 4 }, async () => {
  for (let job; (job = jobs.shift());) await job[1]().catch((e) => bad.push(`${job[0]}: ${String(e.message).split("\n")[0]}`));
}));
await browser.close();
site?.close();
if (folder) rmSync(folder, { recursive: true, force: true });
if (bad.length) { console.error(`${bad.length} problems in ${total} walks:\n- ${bad.join("\n- ")}`); process.exit(1); }
console.log(`${walked} walks through ${all.length} guides: every stop found what it points at.`);
process.exit(0);
