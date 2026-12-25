// The shop admin at phone width in a real browser (plan 13.11): the busiest pages must not scroll sideways and must
// open without a page crash. Runs the real admin through admin-fixture.html with sample orders and books and no shop data
// (src/adminFixture/main.ts). CI job `shop-admin-phone` runs it on every pull request.
//
//   node scripts/admin-phone-check.mjs
//   CHROMIUM_PATH=/path/to/chrome node scripts/admin-phone-check.mjs
import { chromium } from "playwright";
import { createServer } from "vite";
import { listCovers } from "./ciCoverage.mjs";

const PAGES = (process.env.ADMIN_PAGES || "overview,analytics,orders,orders/o1,customers,inventory,catalog,discounts,giftCards,reviews,messages,bookings,events,classes,giving,memberships,rentals,channels,channels/google,channels/ebay,channels/amazon,social-posts,design,settings/general,settings/shipping,settings/payments,settings/taxes,settings/notifications,settings/google,settings/apps,settings/data,settings/team,settings/security,settings/plan").split(",");
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: "error" });
await server.listen();
const base = server.resolvedUrls.local[0].replace(/\/$/, "");
const origin = new URL(base).origin;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
let failed = false;
const check = (ok, what, detail = "") => { console.log(`  ${ok ? "✓" : "✗"} ${what}${ok || !detail ? "" : ` — ${detail}`}`); if (!ok) failed = true; };

try {
  const width = Number(process.env.ADMIN_WIDTH || 390);
  const context = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: width < 600, isMobile: width < 600 });
  const us = process.env.ADMIN_COUNTRY === "US";
  if (process.env.ADMIN_COUNTRY) {
    const { DEFAULT_SHOP_PROFILE } = await server.ssrLoadModule("/src/lib/shopProfile.ts");
    await context.addInitScript(profile => { window.__SHOP_PROFILE__ = profile; }, {
      ...DEFAULT_SHOP_PROFILE, shopId: us ? "test-press-us" : "test-press",
      currency: us ? "USD" : "CAD", timeZone: us ? "America/Denver" : "America/Toronto",
    });
  }
  console.log(`\n▸ ${PAGES.length} admin pages at ${width} pixels wide`);
  const one = async (hash) => {
    const page = await context.newPage();
    const crashes = [];
    page.on("pageerror", (e) => crashes.push(e.message));
    await page.route("**/*", (route) => (new URL(route.request().url()).origin === origin || route.request().url().startsWith("data:") ? route.continue() : route.abort()));
    await page.goto(`${base}/admin-fixture.html?page=${encodeURIComponent(hash)}`);
    await page.waitForSelector("main, [data-admin-theme], .admin-reso", { timeout: 30000 }).catch(() => {});
    await page.waitForFunction(() => document.body.innerText.length > 50, undefined, { timeout: 15000 }).catch(() => {});
    if (hash === "settings/general") await page.getByText("Country & currency", { exact: true }).first().waitFor({ timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1500);
    const m = await page.evaluate(() => ({ width: window.innerWidth, scroll: document.documentElement.scrollWidth, text: document.body.innerText.length }));
    if (hash === "settings/general" && process.env.ADMIN_COUNTRY) {
      const text = await page.locator("body").innerText();
      for (const word of us ? ["USD", "USPS", "America/Denver"] : ["CAD", "Canada Post", "America/Toronto"]) {
        check(text.includes(word), "Settings shows " + word);
      }
    }
    check(m.text > 50, `${hash}: opens with content`, `${m.text} characters`);
    check(m.scroll <= m.width + 1, `${hash}: does not scroll sideways`, `${m.scroll}px of content in ${m.width}px`);
    check(crashes.length === 0, `${hash}: no page crash`, crashes.join(" | "));
    await page.close();
  };
  // A few pages at once (ADMIN_WORKERS, default 3).
  const queue = [...PAGES];
  await Promise.all(Array.from({ length: Math.max(1, Number(process.env.ADMIN_WORKERS) || 3) }, async () => {
    for (let hash = queue.shift(); hash; hash = queue.shift()) await one(hash);
  }));
} finally {
  await browser.close();
  if (!listCovers("admin", server)) failed = true;
  await server.close();
}
process.exit(failed ? 1 : 0);
