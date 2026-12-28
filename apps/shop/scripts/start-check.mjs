// The new way to start a shop (control-room/features.js "Starting a shop"), used in a real browser on a computer and a
// phone: the first Home, a product and a service page left halfway and finished, hours, getting paid, waiting for Stripe,
// opening, the first week, a shop that moved in, and every "Show me how". Then the same Home with the switch off, which has
// to be today's. Made-up data in memory (src/adminFixture/setupShop.ts), no AI, nothing sent.
//
//   node scripts/start-check.mjs
//   ONLY=product,open START_SHOTS=/tmp/start node scripts/start-check.mjs    some walks, with a picture of every step
import { chromium } from "playwright";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildFixture, serve } from "./admin-speed-check.mjs";

const folder = mkdtempSync(join(tmpdir(), "start-"));
const site = await serve(await buildFixture(folder));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const shots = process.env.START_SHOTS || "", only = process.env.ONLY?.split(",");
if (shots) mkdirSync(shots, { recursive: true });
const SIZES = { computer: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } };
const ON = "newstart,startsite,drawings,firstweek";
const PHOTO = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900"><rect width="900" height="900" fill="#e8dfd1"/><circle cx="450" cy="470" r="230" fill="#9c6b4a"/></svg>');
const bad = [];

/** One owner on one device. Each step is checked for a sideways scroll and a crash, and pictured. */
async function walk(name, size, address, steps, on = ON) {
  const context = await browser.newContext({ viewport: SIZES[size], reducedMotion: "reduce" });
  await context.addInitScript(() => { localStorage.setItem("lm:admin-tour", "tour-2"); });
  await context.route((u) => u.origin !== site.base && !/^(data|blob):/.test(u.protocol), (r) => r.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  const where = `${name}, ${size}`, crashes = [];
  page.on("pageerror", (e) => crashes.push(e.message));
  let count = 0, step = "opening";
  const at = {
    page, size,
    see: (words) => page.getByText(words, { exact: false }).filter({ visible: true }).first().waitFor(),
    press: (label) => page.getByRole("button", { name: label, exact: true }).filter({ visible: true }).last().click(),
    go: (selector) => page.locator(selector).filter({ visible: true }).first().click(),
    is: async (ok, words) => { if (!await ok) throw new Error(words); },
    shot: async (words) => {
      step = words; count += 1;
      await page.waitForTimeout(700);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (wide > 1) bad.push(`${where}, ${words}: ${wide}px too wide`);
      if (shots) await page.screenshot({ path: join(shots, `${name}-${String(count).padStart(2, "0")}-${words.replace(/\W+/g, "-")}-${size}.jpg`), type: "jpeg", quality: 60, fullPage: true });
    },
  };
  try {
    await page.goto(`${site.base}/admin-fixture.html?page=overview&${address}${on ? `&on=${on}` : ""}`, { timeout: 90000 });
    await steps(at);
  } catch (e) {
    bad.push(`${where}, after "${step}": ${String(e.message).split("\n")[0]}`);
    if (shots) await page.screenshot({ path: join(shots, `${name}-STOPPED-${size}.jpg`), type: "jpeg", quality: 60, fullPage: true }).catch(() => {});
  }
  for (const c of new Set(crashes)) bad.push(`${where}: page error: ${c}`);
  await context.close();
}
/** Walks a guide that is showing, by its own Next. */
async function guide({ page, shot }, name) {
  for (let i = 1; ; i += 1) {
    await page.waitForFunction((n) => document.querySelector(".gd-dots")?.getAttribute("aria-label")?.startsWith(`Step ${n} `), i);
    await page.waitForSelector(".gd-ring");
    await shot(`${name} step ${i}`);
    const { last, over } = await page.evaluate(() => {
      const [, n, of] = document.querySelector(".gd-dots").getAttribute("aria-label").match(/(\d+)\D+(\d+)/), r = document.querySelector(".gd-ring").getBoundingClientRect(), c = document.querySelector(".gd-card").getBoundingClientRect();
      const w = Math.min(r.right, c.right) - Math.max(r.left, c.left), h = Math.min(r.bottom, c.bottom) - Math.max(r.top, c.top);
      return { last: n === of, over: w > 0 && h > 0 ? (w * h) / (r.width * r.height) : 0 };
    });
    if (over > 0.4) bad.push(`${name}, step ${i}: the card covers what it points at`);
    await page.locator(".gd-card .rp-btn-primary").click();
    if (last) return page.waitForSelector(".gd-card", { state: "detached" });
  }
}

const WALKS = {
  // A brand-new shop that sells things, all the way to open.
  product: ["setup=new", async (t) => {
    await t.see("Where do you want to start?"); await t.page.waitForSelector("[data-set]"); await t.page.waitForTimeout(2500); await t.shot("first Home");
    await t.go("[data-card=product]"); await t.page.waitForSelector("[data-start-part=photo]"); await t.shot("product page");
    await t.press("Put it in my shop"); await t.see("Add a photo, or use a drawing for now"); await t.shot("product errors");
    await t.page.getByLabel("Name", { exact: true }).fill("Speckled mug"); await t.see("Kept"); await t.press("Finish later");
    await t.see("Finish Speckled mug"); await t.shot("Home with a page left halfway");
    await t.go("[data-card=product]"); await t.press("Use a drawing for now");
    await t.page.getByLabel("Price", { exact: true }).fill("32"); await t.page.getByLabel("How many you have").fill("8"); await t.shot("product with a drawing");
    await t.press("Put it in my shop"); await t.page.waitForSelector("[data-start-made=product]"); await t.shot("product made");
    await t.press("Add another"); await t.page.locator("[data-start-part=photo] input[type=file]").setInputFiles({ name: "mug.svg", mimeType: "image/svg+xml", buffer: PHOTO }).catch(() => {}); await t.shot("product with a photo");
    await t.press("Home"); await t.see("What do you want to do next?"); await t.shot("Home with a product");
    await t.go("[data-card=yours]"); await t.page.waitForSelector("[aria-label='Make it yours']"); await t.page.waitForTimeout(2500); await t.shot("make it yours");
  }],
  service: ["setup=new&kind=services", async (t) => {
    await t.see("Where do you want to start?"); await t.page.waitForSelector("[data-set]"); await t.page.waitForTimeout(2500); await t.shot("first Home");
    await t.go("[data-card=service]"); await t.page.waitForSelector("[data-start-part=name]"); await t.shot("service page");
    await t.page.getByLabel("Name", { exact: true }).fill("Cut and finish"); await t.press("Finish later"); await t.see("Finish Cut and finish"); await t.shot("Home with a page left halfway");
    await t.go("[data-card=service]"); await t.page.getByLabel("Price", { exact: true }).fill("65"); await t.shot("service filled in");
    await t.go("[data-wizard-primary]"); await t.page.waitForSelector("[data-start-made=service]"); await t.shot("service made");
    await t.press("Home"); await t.page.waitForSelector("[data-start-home]"); await t.go("[data-card=hours]"); await t.page.waitForSelector(".rp-stage-days"); await t.shot("hours");
    await t.go("[data-wizard-primary]"); await t.page.waitForSelector("[data-start-home]"); await t.shot("Home after hours");
  }],
  // A shop that sign-up never asked: the same question as sign-up, never today's page with a website to choose next.
  ask: ["setup=new&ask=1", async (t) => {
    await t.page.waitForSelector("[data-start-offer] [data-pick]"); await t.is(t.page.locator("[data-offer-stage]").count().then((n) => !n), "today's What do you sell shows with the switch on"); await t.shot("what do you sell");
    await t.go("[data-pick=clothing]"); await t.go("[data-pick=books]"); await t.go("[data-pick=other]"); await t.page.getByLabel("What is it?").fill("Surfboards"); await t.shot("picked");
    await t.go(".rp-start-old"); await t.page.waitForSelector("[data-setup-page] [data-stage-title]"); await t.page.waitForTimeout(1200); await t.shot("bring the old shop"); await t.press("Home");
    await t.page.waitForSelector("[data-pick=clothing][aria-pressed=true]"); await t.go("[data-wizard-primary]");
    await t.see("Where do you want to start?"); await t.page.waitForSelector("[data-set]"); await t.page.waitForTimeout(2500); await t.shot("first Home");
  }],
  askservice: ["setup=new&ask=1&kind=services", async (t) => {
    await t.page.waitForSelector("[data-pick=beauty][aria-pressed=true]"); await t.shot("what do you sell"); await t.press("Skip");
    await t.see("Where do you want to start?"); await t.shot("first Home");
  }],
  asklater: ["setup=new&ask=1", async (t) => { await t.page.waitForSelector("[data-start-offer]"); await t.press("Home"); await t.page.waitForSelector("[data-start-home]"); await t.shot("Home without an answer"); }],
  both: ["setup=new&kind=both", async (t) => { await t.see("Where do you want to start?"); await t.page.waitForSelector("[data-set]"); await t.page.waitForTimeout(2500); await t.shot("first Home"); }],
  pay: ["setup=some", async (t) => { await t.page.waitForSelector("[data-start-home]"); await t.go("[data-card=pay]"); await t.see("Have these nearby"); await t.shot("get paid"); }],
  payhalf: ["setup=some&pay=half", async (t) => { await t.see("Finish getting paid"); await t.shot("Home"); await t.go("[data-card=pay]"); await t.see("You're halfway"); await t.shot("get paid halfway"); }],
  paycheck: ["setup=ready&pay=check", async (t) => { await t.page.waitForSelector("[data-start-home]"); await t.shot("Home waiting"); await t.go("[data-row=pay]"); await t.see("Nothing for you to do"); await t.shot("get paid being checked"); }],
  paycheckservice: ["setup=ready&pay=check&kind=services", async (t) => { await t.page.waitForSelector("[data-start-home]"); await t.shot("Home waiting"); }],
  open: ["setup=ready", async (t) => {
    await t.see("ready to open"); await t.shot("Home ready");
    await t.go(".rp-start-lead .rp-setup-pill"); await t.page.waitForSelector("[role=dialog]"); await t.shot("the last look");
    await t.page.getByRole("dialog").getByRole("button", { name: "Open my shop", exact: true }).click(); await t.see("is open"); await t.shot("the shop is open");
    await t.press("Go to Home"); await t.page.waitForSelector("[data-week]"); await t.shot("first week");
  }],
  openservice: ["setup=ready&kind=services", async (t) => { await t.see("ready to open"); await t.shot("Home ready"); }],
  week: ["setup=ready&open=1", async (t) => {
    await t.page.waitForSelector("[data-week=tell]"); await t.shot("first week");
    await t.press("I've sent it"); await t.page.waitForSelector("[data-week=bio]"); await t.press("Skip this one"); await t.page.waitForSelector("[data-week]:not([data-week=bio])"); await t.shot("one done and one skipped");
  }],
  // Someone is booked in today, so the day comes first and the week is a list under it.
  weekservice: ["setup=ready&open=1&kind=services", async (t) => { await t.see("Your first week"); await t.shot("first week"); }],
  moved: ["setup=some&moved=42", async (t) => { await t.see("42 products came over"); await t.shot("Home"); await t.go("[data-row=rest]"); await t.page.waitForSelector("[data-part]"); await t.shot("the rest of the old shop"); }],
  brought: ["setup=new&brought=10", async (t) => { await t.see("Bring in your 10 products"); await t.page.waitForSelector("[data-set]"); await t.shot("Home"); await t.go("[data-card=product]"); await t.page.waitForSelector("[data-setup-page]"); await t.page.waitForTimeout(1500); await t.shot("bring them in"); }],
  tour: ["setup=some", async (t) => { await t.press("Take the tour"); await guide(t, "tour"); await t.is(t.page.getByRole("button", { name: "Take the tour" }).count().then((n) => !n), "the tour's strip stays after the tour"); }],
  guideproduct: ["setup=new", async (t) => { await t.page.waitForSelector("[data-set]"); await t.go("[data-card=product]"); await t.press("Show me how"); await guide(t, "product guide"); }],
  guideservice: ["setup=new&kind=services", async (t) => { await t.page.waitForSelector("[data-set]"); await t.go("[data-card=service]"); await t.press("Show me how"); await guide(t, "service guide"); await t.press("Home"); await t.go("[data-card=hours]").catch(() => {}); if (await t.page.locator(".rp-stage-days").count()) { await t.press("Show me how"); await guide(t, "hours guide"); } }],
  guidepay: ["setup=some", async (t) => { await t.page.waitForSelector("[data-start-home]"); await t.go("[data-card=pay]"); await t.press("Show me how"); await guide(t, "pay guide"); }],
  // The switch off: today's Home, whatever the shop has done.
  offnew: ["setup=new", async (t) => { await t.page.waitForSelector("[data-setup-home]"); await t.is(t.page.locator("[data-start-home]").count().then((n) => !n), "the new Home shows with the switch off"); await t.shot("Home with the switch off"); }, ""],
  offask: ["setup=new&ask=1", async (t) => { await t.page.waitForSelector("[data-offer-stage]"); await t.is(t.page.locator("[data-start-offer]").count().then((n) => !n), "the new question shows with the switch off"); await t.shot("what do you sell with the switch off"); }, ""],
  offready: ["setup=ready", async (t) => { await t.page.waitForSelector("[data-setup-home]"); await t.shot("Home with the switch off"); }, ""],
};

const jobs = Object.keys(SIZES).flatMap((size) => Object.entries(WALKS).filter(([id]) => !only || only.includes(id)).map(([id, [address, steps, on]]) => () => walk(id, size, address, steps, on)));
const total = jobs.length;
await Promise.all(Array.from({ length: Number(process.env.WORKERS) || 4 }, async () => { for (let job; (job = jobs.shift());) await job(); }));
await browser.close();
site.close();
rmSync(folder, { recursive: true, force: true });
if (bad.length) { console.error(`${bad.length} problems in ${total} walks:\n- ${bad.join("\n- ")}`); process.exit(1); }
console.log(`${total} walks through starting a shop, on a computer and a phone: every step worked.`);
process.exit(0);
