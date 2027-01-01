// The page budget (apps/shop/src/app/admin/CLAUDE.md › Look and components), checked on every admin page in a real browser.
// Calmer admin plan, part 1 (4 December 2026): every page opens in admin-fixture.html with all its sample data and counts
// showing, at laptop and phone width, and this measures what sits above the page's first list or form:
//
//   buttons   main buttons in the title row (a "More" menu is free; the budget is one)
//   rows      lines of buttons, tabs, tiles and fields between the title and the list (budget: tab row + tile row + toolbar = 3)
//   notes     sentences between the title and the list (budget: one)
//   repeats   numbers shown twice above the list, e.g. a tile and a pill with the same count (budget: none)
//
// Pages that are over budget today are listed in scripts/page-budget-baseline.json. A page may only get calmer: going over
// its line fails, and a new page must fit the budget. After making pages calmer, `--update` lowers the baseline (never raises).
//
//   node scripts/page-budget-check.mjs                 # check every page
//   node scripts/page-budget-check.mjs --update        # write the lower numbers
//   ADMIN_PAGES=orders,reviews node scripts/page-budget-check.mjs
//   BUDGET_SHOTS=dir node scripts/page-budget-check.mjs   # also save a whole-page screenshot of each
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { createServer } from "vite";
import { listCovers } from "./ciCoverage.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const BASELINE = path.join(here, "page-budget-baseline.json");
export const BUDGET = { buttons: 1, rows: 3, notes: 1, repeats: 0 };
// A row of pills that only just fits can wrap on one computer and not another (the preview's dates and fonts differ a
// little), so a page fails on rows only when it has two more than allowed. The other three are exact.
export const SLACK = { buttons: 0, rows: 1, notes: 0, repeats: 0 };
// One to a line, so two new pages never clash.
export const PAGES = [
  "overview",
  "orders",
  "orders/o1",
  "repeats",
  "sales",
  "messages",
  "catalog",
  "collections",
  "filters",
  "countries",
  "languages",
  "launches",
  "reviews",
  "customers",
  "trade",
  "points",
  "shopCard",
  "bookings",
  "takePayment",
  "discounts",
  "giftCards",
  "newsletter",
  "tellFriend",
  "bringBack",
  "linkPage",
  "ads",
  "ads/new",
  "channels",
  "channels/google",
  "channels/ebay",
  "channels/amazon",
  "socialPosts",
  "searchCheck",
  "analytics",
  "analytics/sales",
  "analytics/customers",
  "analytics/checkout",
  "analytics/reports",
  "analytics/notes",
  "design",
  "events",
  "classes",
  "giving",
  "memberships",
  "rentals",
  "inventory",
  "reorder",
  "stockroom/dashboard",
  "stockroom/history",
  "stockroom/customers",
  "stockroom/consignment",
  "stockroom/invoices",
  "stockroom/quotes",
  "stockroom/bills",
  "stockroom/recurring",
  "stockroom/taxcenter",
  "stockroom/books",
  "stockroom/expenses",
  "stockroom/receipts",
  "stockroom/reconcile",
  "stockroom/bkreports",
  "stockroom/pos",
  "stockroom/backups",
  "stockroom/artists",
  "stockroom/shipping",
  "stockroom/qrcodes",
  "stockroom/sheets",
  "settings/general",
  "settings/shipping",
  "settings/payments",
  "settings/taxes",
  "settings/accounts",
  "settings/questions",
  "settings/rules",
  "settings/notifications",
  "settings/google",
  "settings/apps",
  "settings/data",
  "settings/team",
  "settings/security",
  "settings/plan",
  "settings/refer",
];
const SIZES = { laptop: { viewport: { width: 1440, height: 900 } }, phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } };
// Every way to sell switched on and the alerts showing, so each page carries its busiest top.
const QUERY = "alerts=1&ways=events,classes,giving,memberships,rentals&on=shopcard";

/** Runs in the page: what sits above the first list or form of `main`. */
export function measureTop() {
  const main = document.querySelector("main");
  if (!main) return null;
  const shown = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
  const top = (el) => el.getBoundingClientRect().top + main.scrollTop + scrollY;
  const header = main.querySelector(".rp-page-header");
  const headerBottom = header ? top(header) + header.getBoundingClientRect().height : top(main);
  // Analytics is rows of tiles all the way down: the first row is its tiles, the next one is where its content starts.
  const lists = [...main.querySelectorAll("table, [role=table], [role=grid], [role=list], ul, ol, form, .rp-empty, .rp-card, .rp-section-card, .rp-fk-section, .rp-fk-card, .rp-settings-body, .rp-hl, .an-tiles ~ .an-tiles, .an-tiles ~ .rp-an-ever")]
    .filter(shown).filter((e) => !e.closest(".rp-page-header, .rp-menu, [role=tablist], [role=group], nav, .rp-board") && !e.parentElement?.closest(".an-tiles") && e.getBoundingClientRect().height > 100);
  const listTop = lists.length ? Math.min(...lists.map(top)) : Infinity;
  const above = (el) => { const t = top(el); return t >= headerBottom - 1 && t < listTop; };
  // Title row: buttons beside the title, a menu trigger counts as free.
  const actions = header ? [...header.querySelectorAll(".rp-page-actions button, .rp-page-actions a")].filter(shown) : [];
  const buttons = actions.filter((b) => !b.closest(".rp-menu-wrap, .rp-menu") && !b.classList.contains("rp-page-help")).length;
  // Rows of controls between the title and the list (tab rows, tiles, pills, the toolbar), grouped by the line they sit on.
  const controls = [...main.querySelectorAll("button, a.rp-btn, a.rp-page-tab, [role=tab], select, input:not([type=hidden]), textarea, .rp-tile, .bk-tile, .rp-metric, .rp-board, .an-tiles")]
    .filter(shown).filter((e) => !e.closest(".rp-page-header, .rp-menu, table, [role=table], [role=grid]"))
    // "On your website" (OnYourWebsite.tsx) is the foot of the page. A page without a list has nothing else to end its top.
    .filter((e) => !e.closest("[data-on-your-website]"))
    // The bookings on a calendar are the page's list. How many there are, and when, moves with the day the check runs.
    .filter((e) => !e.closest(".bkg-tday-block, .bkg-blocked"))
    // A board of tiles (riso/board.tsx, Analytics' own rows of them) is one row, whatever its tiles hold.
    .filter((e) => !e.parentElement?.closest(".rp-board, .an-tiles"))
    // A side column of section links (Settings) sits beside the form, not above it.
    // On a laptop the Settings column is a .rp-page-tabs nav standing as a column: beside the page too, not a row above it.
    .filter((e) => !e.closest("nav:not(.rp-page-tabs), aside"))
    .filter((e) => { const col = e.closest('.rp-page-tabs[data-layout="column"]'); return !col || getComputedStyle(col).flexDirection !== "column"; })
    .filter(above);
  const lines = [];
  for (const t of controls.map(top).sort((a, b) => a - b)) if (!lines.length || t - lines[lines.length - 1] > 14) lines.push(t);
  // Sentences between the title and the list (a hint, a beta line, an explainer), not the words inside a control or tile.
  // An empty list's own message (.rp-state) stands where the list is: every list is empty on 1 January.
  const NOTE = "p, .rp-hint, [role=status], [role=note], .rp-notice, .rp-banner";
  const notes = [...main.querySelectorAll(NOTE)]
    .filter(shown).filter(above).filter((e) => !e.closest("[data-on-your-website], .rp-page-header, .rp-state, button, [role=tab], label, .rp-menu, .rp-tile, .rp-tax-tile, .bk-tile, .rp-metric, .rp-board, .an-tiles"))
    .filter((e) => !e.parentElement?.closest(NOTE))
    .filter((e) => (e.innerText || "").trim().split(/\s+/).length >= 4);
  // A count shown twice above the list: a tile and a pill or tab with the same name and the same number.
  const named = (el) => {
    const text = (el.innerText || "").replace(/\s+/g, " ").trim();
    const m = text.match(/(^|\s|\()(\d[\d,]*)(\)|\s|$)/);
    return m ? { n: m[2], word: text.replace(m[0], " ").trim().split(" ")[0].toLowerCase() } : null;
  };
  const tiles = [...main.querySelectorAll(".rp-tile, .bk-tile, .rp-metric, .rp-btile")].filter(shown).filter(above).map((e) => {
    const value = e.querySelector("strong, .rp-tile-value, .rp-metric-value, .rp-btile-big");
    const label = e.querySelector(".rp-tile-label, .rp-metric-label, .rp-btile h2, span");
    return value && label ? { n: (value.innerText || "").trim(), word: (label.innerText || "").trim().split(/\s+/)[0].toLowerCase() } : null;
  }).filter(Boolean);
  const pills = [...main.querySelectorAll("[role=tab], .rp-tab, a.rp-page-tab, .rp-pill, .rp-chip, .rp-ftab")].filter(shown).filter(above).map(named).filter(Boolean);
  const repeats = pills.filter((p) => tiles.some((t) => t.n === p.n && t.word === p.word)).length;
  return { buttons, rows: lines.length, notes: notes.length, repeats };
}

const over = (m) => Object.fromEntries(Object.entries(BUDGET).map(([k, max]) => [k, Math.max(0, (m[k] ?? 0) - max)]));

async function main() {
  const update = process.argv.includes("--update");
  const all = process.env.ADMIN_PAGES ? process.env.ADMIN_PAGES.split(",") : PAGES;
  // BUDGET_SHARD=1/2: every second page, for two CI machines.
  const [shard, shards] = (process.env.BUDGET_SHARD || "1/1").split("/").map(Number);
  if (!(shard >= 1 && shard <= shards && shards <= all.length)) throw new Error(`BUDGET_SHARD must look like 1/2, not ${process.env.BUDGET_SHARD}`);
  const pages = all.filter((_, i) => i % shards === shard - 1);
  const shots = process.env.BUDGET_SHOTS;
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const baseline = fs.existsSync(BASELINE) ? JSON.parse(fs.readFileSync(BASELINE, "utf8")) : {};
  const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: "silent", clearScreen: false });
  await server.listen();
  const base = server.resolvedUrls.local[0].replace(/\/$/, "");
  const origin = new URL(base).origin;
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const found = {};
  let failed = false;
  try {
    for (const [size, opts] of Object.entries(SIZES)) {
      const context = await browser.newContext(opts);
      console.log(`\n▸ ${pages.length} admin pages, ${size}`);
      // A few pages at once (BUDGET_WORKERS, default 4); results print in page order.
      const lines = new Array(pages.length);
      let next = 0;
      const measure = async (hash) => {
        const page = await context.newPage();
        await page.route("**/*", (r) => { const u = r.request().url(); return u.startsWith(origin) || u.startsWith("data:") || u.startsWith("blob:") ? r.continue() : r.abort(); });
        await page.goto(`${base}/admin-fixture.html?page=${encodeURIComponent(hash)}&${QUERY}`);
        await page.waitForSelector("main h1", { timeout: 30000 }).catch(() => {});
        // Pages fill in as their lazy parts and sample data arrive: wait for the network to go quiet, then measure until
        // four readings in a row agree (at most ~10 s more).
        await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
        await page.waitForTimeout(800);
        let m = null; let same = 0;
        for (let i = 0; i < 16 && same < 3; i++) {
          await page.waitForTimeout(600);
          const reading = await page.evaluate(measureTop);
          same = JSON.stringify(reading) === JSON.stringify(m) ? same + 1 : 0;
          m = reading;
        }
        if (shots) await page.screenshot({ path: path.join(shots, `${hash.replace(/\//g, "_")}-${size}.jpg`), type: "jpeg", quality: 70, fullPage: true });
        await page.close();
        return m;
      };
      const one = async (index) => {
        const hash = pages[index];
        let m = await measure(hash);
        // A page that reads busier than allowed is opened once more and keeps its calmer reading, so a slow load never fails a pull request.
        const allowedNow = baseline[`${hash} ${size}`] || {};
        if (m && Object.keys(BUDGET).some((k) => Math.max(0, m[k] - BUDGET[k]) > (allowedNow[k] || 0) + SLACK[k])) {
          const again = await measure(hash);
          if (again) m = Object.fromEntries(Object.keys(BUDGET).map((k) => [k, Math.min(m[k], again[k])]));
        }
        const key = `${hash} ${size}`;
        if (!m) { lines[index] = `  ✗ ${key}: did not open`; failed = true; return; }
        const now = over(m);
        found[key] = now;
        const allowed = baseline[key] || { buttons: 0, rows: 0, notes: 0, repeats: 0 };
        const worse = Object.keys(BUDGET).filter((k) => now[k] > (allowed[k] || 0) + SLACK[k]);
        const better = Object.keys(BUDGET).filter((k) => now[k] < (allowed[k] || 0));
        const sum = Object.values(now).reduce((a, b) => a + b, 0);
        if (worse.length) {
          failed = true;
          lines[index] = `  ✗ ${key}: busier than allowed (${worse.map((k) => `${k} ${m[k]}, budget ${BUDGET[k] + (allowed[k] || 0)}`).join("; ")})`;
        } else lines[index] = `  ${sum ? "·" : "✓"} ${key}${sum ? ` over budget by ${JSON.stringify(now)} (allowed)` : ""}${better.length ? `  ↓ calmer: ${better.join(", ")} (run --update)` : ""}`;
      };
      const worker = async () => { while (next < pages.length) await one(next++); };
      await Promise.all(Array.from({ length: Number(process.env.BUDGET_WORKERS || 4) }, worker));
      for (const line of lines) console.log(line);
      await context.close();
    }
  } finally {
    await browser.close();
    if (!listCovers("admin", server)) failed = true;
    await server.close();
  }
  if (update) {
    const next = { ...baseline };
    for (const [key, now] of Object.entries(found)) {
      const prev = baseline[key];
      const lowered = Object.fromEntries(Object.keys(BUDGET).map((k) => [k, prev ? Math.min(prev[k] || 0, now[k]) : now[k]]));
      if (Object.values(lowered).some(Boolean)) next[key] = lowered; else delete next[key];
    }
    const sorted = Object.fromEntries(Object.keys(next).sort().map((k) => [k, next[k]]));
    fs.writeFileSync(BASELINE, JSON.stringify(sorted, null, 1) + "\n");
    console.log(`\nWrote ${Object.keys(sorted).length} pages over budget to ${path.relative(process.cwd(), BASELINE)}`);
    return;
  }
  const left = Object.values(baseline).reduce((a, o) => a + Object.values(o).reduce((x, y) => x + y, 0), 0);
  console.log(`\n${failed ? "✗ A page got busier than its budget allows." : "✓ No page got busier."} ${left} things over budget still to calm in the baseline.`);
  process.exit(failed ? 1 : 0);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) await main();
