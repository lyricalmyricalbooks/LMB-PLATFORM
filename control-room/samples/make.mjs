// Makes samples/shops.js, what "See it with sample shops" shows in the control room (24 December 2026). It starts the
// walkthrough on its made-up data, adds a few more kinds of shop, opens every control room page and every shop in a
// browser, and keeps each answer the pages were given. Run it again after a page starts asking for something new:
//
//   npm run samples        (needs Playwright; about a minute; nothing leaves this computer)
//
// samples.test.js fails when the file no longer matches what the platform answers.
import { MADE_AT } from "./steady.mjs"; // first: it holds the clock and the made-up ids still
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { SEED_WAITLIST, seedWalkthrough, startWalkthrough } from "../../walkthrough/server.js";
import { person, platformWorld } from "../../walkthrough/world.js";
import { TERMS_VERSION } from "../../terms/terms.js";
import { FROM_THE_PLATFORM, sampleKey } from "./samples.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const DAY = 86_400_000;

/** The shops added to the walkthrough's own: [address, name, owner, starter, style, days open, orders in each week so far, usual order]. */
const MORE = [
  ["northline", "Northline Outfitters", "Noor Haddad", "starter-expedition", "harbour", 131, [9, 11, 10, 14, 13, 17, 16, 19, 22, 21, 26, 31], 84],
  ["alder-hair", "Alder Hair Room", "Ines Alder", "starter-salon", "sage", 96, [6, 8, 9, 9, 11, 10, 12, 13, 12, 14, 15, 18], 62],
  ["ridgeway-denim", "Ridgeway Denim", "Theo Ridge", "starter-wardrobe", "bone", 68, [0, 0, 1, 3, 4, 6, 5, 8, 9, 9, 12, 14], 118],
  ["small-hours", "Small Hours Prints", "Mina Okafor", "starter-gallery", "linen", 44, [0, 0, 0, 0, 0, 1, 3, 4, 4, 6, 7, 9], 27],
  ["goldhawk", "Goldhawk Upholstery", "Sam Goldhawk", "starter-commission", "cedar", 12, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1], 640],
];

/** The walkthrough's shops as other kinds of shop, longest words first. Its own words stay where they fit any shop. */
const WORDS = [
  ["Kestrel Books", "Marchmount Bread"], ["Kit Kestrel", "Kit Marchmount"], ["kit.kestrel", "kit.marchmount"], ["kestrelbooks", "marchmountbread"],
  ["Lantern Zines", "Carlaw Ceramics"], ["Lou Lantern", "Lou Carlaw"], ["lantern-zines", "carlaw"], ["lanternzines", "carlawceramics"],
  ["Paper Lantern Books", "Paper Lantern Toys"], ["Dee Driftwood", "Dee Lindqvist"],
  ["Moth Press", "Lisgar Beauty"], ["moth-press", "lisgar"], ["mothpress", "lisgarbeauty"],
  ["Paper Wasp Press", "Paper Wasp Goods"], ["Fieldnote Editions", "Fieldnote Goods"],
  ["My press is", "My shop is"], ["20 copies of Birdsong to the Toronto fair", "20 seeded ryes to the winter market"], ["the books they ordered", "what they ordered"],
  ["Autumn books are here", "Autumn loaves are here"], ["Replica letterpress poster", "Replica enamel mug"], ["Birdsong", "Seeded rye"], ["The Quiet Field", "Rye and seeds"], ["Night Buses", "Cinnamon knots"], ["Last Tram", "Plum tart"],
  ["Can I sell one book in two editions?", "Can I sell one hand cream in two sizes?"], ["We have a hardcover and a riso edition of the same book. Can they share one page?", "We make the same cream in a tin and a tall jar. Can they share one page?"],
  ["sells mostly at fairs; half a percent online", "sells mostly at markets; half a percent online"], ["Wren & Ash", "Wren & Ash Florals"], ["Chapbook Corner", "Clover Records"],
];
/** The website each one wears, as [starter, style]. */
const WEBSITES = {
  kestrel: ["starter-larder", "harvest"], "lantern-zines": ["starter-homeware", "wine"], "moth-press": ["starter-ritual", "apricot"], "paper-wasp": ["juniper-catalogue", "acid"], fieldnote: ["starter-warehouse", "signal"], driftwood: null,
};

const playwright = () => {
  for (const from of [import.meta.url, pathToFileURL(`${process.cwd()}/`).href]) {
    try { return createRequire(from)("playwright"); } catch { /* the next place */ }
  }
  throw new Error("Playwright isn't installed. Run: npm install --no-save playwright");
};

/** The extra shops, made through the platform's own sign-up and billing, with twelve weeks of sales. */
async function addShops(world) {
  const now = world.clock.date().getTime();
  const dayOf = (days) => new Date(now - days * DAY).toISOString().slice(0, 10);
  for (const [address, pressName, name] of MORE) await world.signup.start(person(`uid-${address}`, `${address}@example.com`, name), { pressName, plan: "both", country: "CA", address, termsAccepted: true, termsVersion: TERMS_VERSION, sellingToday: "online", publishes: "other" });
  await world.shopMaker.sweep();
  for (const [address, , name, starter, style, open, weeks, price] of MORE) {
    const asked = await world.ask(person(`uid-${address}`, `${address}@example.com`, name), "POST", "/api/billing/card", { shopId: address });
    if (!asked.body?.url) throw new Error(`no card for ${address}: ${asked.body?.message}`);
    await world.stripeEvent("checkout.session.completed", world.stripe.completeSetup(asked.body.url.split("/").pop()));
    const sub = [...world.stripe.world.subscriptions.values()].find((one) => one.metadata?.lmb_shop_id === address);
    if (sub && open > 14) await world.stripeEvent("customer.subscription.updated", world.stripe.payMonth(sub.id));
    const days = {};
    for (const [w, count] of weeks.entries()) for (let i = 0; i < count; i += 1) {
      const day = days[dayOf((weeks.length - 1 - w) * 7 + (i % 6) + (w === weeks.length - 1 && i === 0 ? 1 : 0))] ??= { orders: 0, cents: 0 };
      day.orders += 1;
      day.cents += (price + (i % 3) * Math.round(price / 5)) * 100;
    }
    const first = Object.keys(days).sort()[0];
    const row = await world.registry.getShop(address);
    const at = new Date(now - DAY / 3).toISOString();
    await world.registry.updateShop(address, {
      createdAt: new Date(now - open * DAY).toISOString(), liveAt: new Date(now - (open - 1) * DAY).toISOString(), website: { starter, style }, sales: { at, days, fair: {}, firstOrderOn: first, earlier: open > 84 ? 40 : 0 },
      health: { ...(row.health ?? {}), checkedAt: at, ok: true, checks: { ...Object.fromEntries(["pages", "checkout", "webhook"].map((id) => [id, { ok: true }])), backup: { ok: true, memo: { shopAt: at, stockroomAt: at } } } },
    });
  }
  for (const [shopId, look] of Object.entries(WEBSITES)) if (look) await world.registry.updateShop(shopId, { website: { starter: look[0], style: look[1] } });
}

/** Opens every page and every shop, and returns each answer by its key. */
async function record(walk) {
  const answers = {};
  const browser = await playwright().chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  try {
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: "UTC" })).newPage();
    await page.clock.setFixedTime(MADE_AT);
    await page.route("**/*", (route) => (route.request().url().startsWith(walk.url) ? route.continue() : route.abort()));
    page.on("response", async (response) => {
      const { pathname, search } = new URL(response.url());
      if (!pathname.startsWith("/api/control/") || !response.ok()) return;
      const path = `${pathname.slice(4)}${search}`;
      const body = response.request().postDataJSON() ?? undefined;
      if (FROM_THE_PLATFORM.some((start) => path === start)) return;
      try { answers[sampleKey(response.request().method(), path, body)] = await response.json(); } catch { /* the page moved on */ }
    });
    await page.goto(`${walk.url}/control/`);
    await page.locator("button", { hasText: /with Google/ }).first().click({ timeout: 5000 }).catch(() => {});
    await page.locator("#view-shops").waitFor({ timeout: 10_000 });
    await page.waitForLoadState("networkidle");
    const settle = () => page.waitForTimeout(180);
    for (const one of await page.evaluate(() => [...document.querySelectorAll("[data-page]")].map((e) => e.dataset.page))) {
      await page.evaluate((to) => { location.hash = to; }, one);
      await settle();
    }
    // Every week The week can go back to.
    await page.evaluate(() => { location.hash = "week"; });
    await settle();
    for (let i = 0; i < 12 && await page.locator("#week-before:visible").count(); i += 1) { await page.locator("#week-before").click(); await settle(); }
    for (const row of await walk.world.registry.listShops()) {
      await page.evaluate((to) => { location.hash = to; }, `shop/${row.shopId}`);
      await settle();
      const tabs = page.locator('[role="tab"]:visible');
      for (let i = 0; i < await tabs.count(); i += 1) { await tabs.nth(i).click({ timeout: 1000 }).catch(() => {}); await page.waitForTimeout(90); }
    }
    await page.waitForLoadState("networkidle");
  } finally {
    await browser.close();
  }
  return answers;
}

// More shops than the platform starts in a day, so its limit is lifted here.
const clock = { ms: () => Date.now(), date: () => new Date(), tick() {}, days() {} };
let made = 0;
const world = await seedWalkthrough(platformWorld({ clock, env: { SIGNUP_DAILY_CAP: "100" }, suffix: () => `s${(made += 1)}`, waitlisted: structuredClone(SEED_WAITLIST) }));
const walk = await startWalkthrough({ port: 0, world });
try {
  await addShops(walk.world);
  const answers = await record(walk);
  // Live makes its own orders as the day goes on (samples.js). Growth says how far these shops really got: the ones added
  // above are open and selling, which the walkthrough's own order lists don't know about.
  answers["POST /control/live"].sales = [];
  answers["GET /control/phone-alerts"].publicKey = "sample";
  const reached = { open: 7, sold: 6 };
  for (const step of answers["GET /control/marketing"].growth.steps) step.count = reached[step.id] ?? step.count;
  let text = JSON.stringify({ madeAt: MADE_AT, answers: Object.fromEntries(Object.entries(answers).sort(([a], [b]) => a.localeCompare(b))) });
  for (const [from, to] of WORDS) text = text.replaceAll(from, to);
  text = text.replaceAll('"kestrel"', '"marchmount"').replaceAll('\\"kestrel\\"', '\\"marchmount\\"').replace(/\bkestrel(?=[~.@/_-])/g, "marchmount").replace(/(?<=[#/~=])kestrel(?![a-z])/g, "marchmount");
  // No real person's address, and no shop address that could be somebody's.
  text = text.replace(/[\w.+-]+@gmail\.com/g, "owner@example.com").replace(/\b(?!lmb-)([a-z0-9-]+)\.web\.app\b/g, "$1.example");
  // One value to a line, so two changes that each add something to the samples can be put together by themselves.
  const lines = JSON.stringify(JSON.parse(text), null, 1).replace(/\n +/g, "\n");
  writeFileSync(join(HERE, "shops.js"), `// Made by make.mjs from the walkthrough: change that, not this.\nexport default ${lines};\n`);
  console.log(`${Object.keys(answers).length} answers kept, ${Math.round(lines.length / 1024)} KB`);
} finally {
  await walk.close();
}
process.exit(0);
