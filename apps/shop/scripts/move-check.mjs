// A whole move from an old shop, clicked through on screen in a real browser (plan 23.22): the real admin through
// admin-fixture.html?move=1 (src/adminFixture/main.ts), the demo's sample files (demo/sampleFiles.js), and the shop's
// server answered here (exchangeRates, importPastOrders, removePastOrders, readOldLinks). Nothing reaches Firestore.
//
//   node scripts/move-check.mjs
//   CHROMIUM_PATH=/path/to/chrome MOVE_SHOTS=dir node scripts/move-check.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { createServer } from "vite";
import { listCovers } from "./ciCoverage.mjs";
import { SAMPLE_FILES } from "../../../demo/sampleFiles.js";
import { isOldPhoto, OLD_FILES, oldShopAnswer, OWN_SHEET, PRODUCTS, photoFile } from "./oldShopSample.mjs";

const files = join(tmpdir(), `move-check-${process.pid}`);
mkdirSync(files, { recursive: true });
// Spreadsheets as Excel and LibreOffice save them (plan 23.35), made from the same sample files.
const SHEETS = fileURLToPath(new URL("../src/app/admin/testdata/spreadsheets/", import.meta.url));
const sample = (name) => { const path = join(files, name); writeFileSync(path, SAMPLE_FILES[name].body()); return path; };
const shots = process.env.MOVE_SHOTS || "";
if (shots) mkdirSync(shots, { recursive: true });

const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: "error" });
await server.listen();
const base = server.resolvedUrls.local[0].replace(/\/$/, "");
const origin = new URL(base).origin;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
let failed = false;
const check = (ok, what, detail = "") => { console.log(`  ${ok ? "✓" : "✗"} ${what}${ok || !detail ? "" : ` — ${detail}`}`); if (!ok) failed = true; };

// The shop's server, as the admin's old-shop actions reach it.
const server_ = { imported: [], removed: 0, rated: [] };
const answer = (body) => {
  switch (body.action) {
    case "exchangeRates": return { rates: Object.fromEntries(body.currencies.map((c) => [c, 1.3712])), from: body.from, to: body.to };
    case "importPastOrders": server_.imported.push(...body.orders.map((o) => ({ ...o, batch: body.batch }))); return { added: body.orders.length, skipped: [] };
    case "removePastOrders": { const n = server_.imported.filter((o) => o.batch === body.batch).length; server_.imported = server_.imported.filter((o) => o.batch !== body.batch); server_.removed += n; return { removed: n, more: false }; }
    case "ratePastOrder": server_.rated.push([body.orderId, body.rate]); return { changed: true, total: Math.round(14.6 * body.rate * 100) / 100 };
    case "readOldLinks": return { host: "oldshop.example", paths: ["/", "/products/moth-hoodie", "/pages/about"], notes: [] };
    default: return { error: `not in this check: ${body.action}` };
  }
};

try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const crashes = [];
  page.on("pageerror", (e) => crashes.push(e.message));
  await page.route("**/*", async (route) => {
    const url = route.request().url();
    if (/createStripeCheckoutSession/.test(url)) {
      const body = JSON.parse(route.request().postData() || "{}");
      const data = answer(body);
      return route.fulfill({ status: data.error ? 400 : 200, contentType: "application/json", body: JSON.stringify(data) });
    }
    return new URL(url).origin === origin || url.startsWith("data:") ? route.continue() : route.abort();
  });
  const open = async (hash) => {
    await page.goto(`${base}/admin-fixture.html?move=1&page=${encodeURIComponent(hash)}`);
    await page.waitForSelector("main, [data-admin-theme], .admin-reso", { timeout: 30000 });
    await page.waitForTimeout(1200);
  };
  // The fixture's firstWeek lives in the page, so the move carries on within one page: go between screens by hash.
  const go = async (hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(1200); };
  const shot = async (name) => { if (shots) await page.screenshot({ path: join(shots, `${name}.png`), fullPage: true }); };
  const ticked = () => page.evaluate(() => Object.keys(window.__adminFixture.firstWeek.done || {}).sort());
  // Home's "When you have a minute" has one row for the move; pressing it opens the list in a window.
  const moveRow = page.getByRole("button", { name: /^(Finish moving in|You're all moved in)/ });
  const card = page.getByRole("dialog", { name: "Your move so far" });

  // MOVE_ONLY=whole-shop skips to the bring-over page, for working on it.
  if (process.env.MOVE_ONLY !== "whole-shop") {
  console.log("\n▸ A whole move, on screen");
  await open("overview");
  // The first page also waits for the dev server to build everything, which is slow on a busy machine.
  await moveRow.waitFor({ timeout: 30000 }).catch(() => {});
  check(await moveRow.count() > 0, "Home has a row to finish moving in");
  check(/1 of 5 done/.test(await moveRow.innerText().catch(() => "")), "books already ticked from Get started (1 of 5)");
  await shot("1-overview-start");

  // Customers.
  await go("customers");
  // Calmer admin (4 December 2026): Customers and Orders keep their rarer jobs in the More menu by the title.
  await page.getByRole("button", { name: "More actions" }).first().click();
  await page.getByRole("menuitem", { name: "Bring customers over" }).click();
  await page.setInputFiles('input[aria-label="Customer list file"]', join(SHEETS, "old-shop-customers.xlsx"));
  await page.getByRole("button", { name: /^Bring over 4 customers$/ }).click();
  await page.getByRole("button", { name: "Done", exact: true }).waitFor({ timeout: 10000 });
  const notes = await page.evaluate(() => window.__adminFixture.calls.filter((c) => c[0] === "saveCustomerNote").length);
  check(notes === 4, "4 customers saved, from an Excel file", `${notes}`);
  await shot("2-customers");
  await page.getByRole("button", { name: "Done", exact: true }).click();

  // Gift cards.
  await go("giftCards");
  // With cards already there it sits in More; an empty page offers it as a button.
  const giftMore = page.getByRole("button", { name: "More actions" });
  if (await giftMore.count()) { await giftMore.first().click(); await page.getByRole("menuitem", { name: "Bring gift cards over" }).click(); }
  else await page.getByRole("button", { name: "Bring gift cards over" }).first().click();
  await page.setInputFiles('input[aria-label="Gift card file"]', join(SHEETS, "old-shop-gift-cards.xls"));
  await page.getByRole("button", { name: /^Bring 2 gift cards over$/ }).click();
  await page.waitForTimeout(800);
  const cards = await page.evaluate(() => window.__adminFixture.calls.find((c) => c[0] === "giftCardAdmin")?.[2]?.cards?.length || 0);
  check(cards === 2, "2 gift cards sent, the used-up one left out", `${cards}`);
  await shot("3-gift-cards");
  await page.keyboard.press("Escape");

  // Past orders: the suggested rate, bring, take back, bring again.
  await go("orders");
  await page.getByRole("button", { name: "More actions" }).first().click();
  await page.getByRole("menuitem", { name: "Bring past orders over" }).click();
  await page.setInputFiles('input[aria-label="Order file"]', sample("old-shop-orders.csv"));
  const rate = page.locator('input[inputmode="decimal"]');
  await rate.waitFor({ timeout: 10000 });
  await page.waitForTimeout(800);
  check(await rate.inputValue() === "1.3712", "US-dollar rate suggested", await rate.inputValue());
  check(/Bank of Canada average/.test(await page.locator("body").innerText()), "the suggestion says where it came from");
  const shown = await page.locator('[role="dialog"]').textContent();
  check(/pending/.test(shown) && /#1007: it was cancelled/.test(shown), "the pending and cancelled orders are listed as left out");
  await shot("4-orders-preview");
  await page.getByRole("button", { name: /^Bring 5 past orders over$/ }).click();
  await page.getByRole("button", { name: "Wrong file? Take this import back" }).waitFor({ timeout: 10000 });
  check(server_.imported.length === 5, "5 past orders reached the server", `${server_.imported.length}`);
  check(server_.imported.find((o) => o.number === "#1003")?.paidIn?.rate === 1.3712, "#1003 sent with its US-dollar rate");
  // Refunds come over as what was paid back (plan 23.31): the server marks a whole refund as refunded.
  check(server_.imported.find((o) => o.number === "#1005")?.refunded === 42 && server_.imported.find((o) => o.number === "#1006")?.refunded === 10,
    "the refund and the part refund are sent with what was paid back");
  check(server_.imported.every((o) => o.file === "old-shop-orders.csv"), "each order says which file it came from");
  await page.getByRole("button", { name: "Wrong file? Take this import back" }).click();
  await page.getByRole("button", { name: "Yes, remove them" }).click();
  await page.getByText(/5 past orders removed/).waitFor({ timeout: 10000 });
  check(server_.imported.length === 0 && server_.removed === 5, "taking it back removed all 5");
  await shot("5-orders-taken-back");
  // The next file comes over in the same window (plan 23.32), as a run of its own.
  const firstRun = server_.removed;
  await page.getByRole("button", { name: "Bring another file" }).click();
  await page.setInputFiles('input[aria-label="Order file"]', join(SHEETS, "old-shop-orders.ods"));
  await page.getByRole("button", { name: /^Bring 5 past orders over$/ }).click();
  await page.getByRole("button", { name: "Wrong file? Take this import back" }).waitFor({ timeout: 10000 });
  check(server_.imported.length === 5 && server_.removed === firstRun && new Set(server_.imported.map((o) => o.batch)).size === 1,
    "Bring another file brought the next file (a LibreOffice sheet) over in the same window", `${server_.imported.length}`);
  await page.keyboard.press("Escape");

  // A brought-over order's page says which file it came from (plan 23.33).
  await go("orders/past-1004");
  await page.getByText("Came from the file").waitFor({ timeout: 10000 });
  check(/Came from the file old-shop-orders\.csv/.test(await page.locator("body").innerText()), "the order's page names its file");
  await shot("5b-past-order");
  // Its rate can change for that order alone (plan 23.34).
  check(/Sold for 14\.60 USD, brought over at 1 USD = 1\.3712 Canadian dollars/.test(await page.locator("body").innerText()), "the order's page shows what it sold for and its rate");
  await page.getByRole("button", { name: "Change the rate" }).click();
  await page.getByLabel("1 USD in Canadian dollars").fill("1.4");
  await page.getByText("This order becomes CA$20.44.").waitFor({ timeout: 5000 });
  await shot("5c-past-order-rate");
  await page.getByRole("button", { name: "Use this rate" }).click();
  await page.getByRole("button", { name: "Change the rate" }).waitFor({ timeout: 10000 });
  check(JSON.stringify(server_.rated) === JSON.stringify([["PAST-1004", 1.4]]), "the new rate reached the server for that one order", JSON.stringify(server_.rated));

  // Old links.
  // While parts are left the window has one button for them all, to the bring-over page.
  await go("overview");
  await moveRow.click();
  await card.getByRole("button", { name: "Bring the rest over" }).click();
  await page.getByRole("heading", { name: "Where is your shop now?" }).waitFor({ timeout: 10000 });
  check(true, "Bring the rest over opens the bring-over page");
  await go("design");
  await page.locator("#gs-redirects").waitFor({ timeout: 10000 });
  await page.locator("#gs-redirects").scrollIntoViewIfNeeded();
  check(await page.locator("#gs-redirects").evaluate((el) => { const r = el.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }),
    "the old-links card is on the Online store page");
  await page.getByLabel("Your old shop's address").fill("oldshop.example");
  await page.getByRole("button", { name: "Check old links" }).click();
  await page.getByText(/old addresses on oldshop\.example/).waitFor({ timeout: 10000 });
  await page.waitForTimeout(500);
  await shot("6-old-links");

  check(JSON.stringify(await ticked()) === JSON.stringify(["move-customers", "move-giftcards", "move-links", "move-orders"]),
    "each window ticked its part", JSON.stringify(await ticked()));

  // Back on the Overview every part is done: it says so once, until closed. Hide and show is checked on a fresh visit.
  await go("overview");
  check(/You're all moved in/.test(await moveRow.innerText()), "Home: You're all moved in, in place of the list");
  await moveRow.click();
  const movedIn = page.getByRole("dialog", { name: "You're all moved in" });
  await movedIn.getByText(/came over/).waitFor({ timeout: 5000 });
  check(/4 customers and 2 gift cards came over/.test(await movedIn.innerText()), "it says what came over", await movedIn.innerText());
  if (shots) await movedIn.screenshot({ path: join(shots, "7-overview-moved-in.png") });
  await movedIn.getByRole("button", { name: "Take this off Home" }).click();
  await page.waitForTimeout(500);
  check(await movedIn.count() === 0 && await moveRow.count() === 0 && (await ticked()).includes("move-list"), "Take this off Home puts it away for good");

  await open("overview");
  await moveRow.click();
  await card.getByRole("button", { name: "We had none" }).first().click();
  await page.waitForTimeout(300);
  check(/2 of 5 done/.test(await moveRow.innerText()), "We had none counts as done (2 of 5)");
  await shot("8-overview-window");
  await card.getByRole("button", { name: "Put this list away" }).click();
  await page.waitForTimeout(500);
  check(await moveRow.count() === 0, "Put this list away takes the row off Home");

  // Books › Import spreadsheet with a real product file from an old shop, then take the whole import back.
  const MOVES = fileURLToPath(new URL("../testdata/moves/", import.meta.url));
  const booksCalls = (name) => page.evaluate((n) => window.__adminFixture.calls.filter((c) => c[0] === n).length, name);
  for (const [width, name] of [[1280, "desktop"], [390, "phone"]]) {
    await page.setViewportSize({ width, height: 900 });
    await open("catalog");
    // Import lives in the More menu since the Products page redesign (#1205).
    await page.getByRole("button", { name: /More ways to add/ }).first().click();
    await page.getByRole("menuitem", { name: /^Import a spreadsheet$/ }).click();
    const made = await booksCalls("createBook");
    const gone = await booksCalls("deleteBook");
    await page.setInputFiles('input[aria-label="Spreadsheet file"]', join(MOVES, "shopify-products.csv"));
    const dialog = page.getByRole("dialog");
    const start = dialog.getByRole("button", { name: /^(Import|Add|Save)\b/ }).last();
    await start.waitFor({ timeout: 10000 });
    await shot(`9-books-preview-${name}`);
    await start.click();
    const back = dialog.getByRole("button", { name: "Take this import back" });
    await back.waitFor({ timeout: 15000 });
    const added = (await booksCalls("createBook")) - made;
    check(added > 0, `${name}: the product file is imported as drafts`, String(added));
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${name}: the import window fits the screen`);
    await shot(`9-books-imported-${name}`);
    await back.click();
    await page.getByRole("button", { name: /^Take it back$|^Take back$|^Yes/ }).last().click();
    await dialog.getByText(/^Taken back:/).waitFor({ timeout: 15000 });
    check((await booksCalls("deleteBook")) - gone === added, `${name}: Take this import back deletes exactly the drafts it added`, `${(await booksCalls("deleteBook")) - gone} of ${added}`);
    await shot(`9-books-taken-back-${name}`);
  }
  await page.setViewportSize({ width: 1280, height: 900 });

  }

  // The whole shop in one go, from setup's products card (move/MovePath.tsx): its address, then its files, then take it back.
  const bring = async (width, name, whole) => {
    // A browser of its own: a move is kept in the browser it runs in.
    const own = await browser.newContext({ viewport: { width, height: 900 } });
    const p = await own.newPage();
    p.on("pageerror", (e) => crashes.push(e.message));
    await p.route("**/*", async (route) => {
      const url = route.request().url();
      if (/createStripeCheckoutSession/.test(url)) {
        const body = JSON.parse(route.request().postData() || "{}");
        if (body.action === "readOldShop") await new Promise((r) => setTimeout(r, 1500));
        const data = oldShopAnswer(body) ?? (body.action === "importPastOrders" ? { added: body.orders.length, skipped: [] } : body.action === "removePastOrders" ? { removed: 1, more: false } : { error: `not in this check: ${body.action}` });
        return route.fulfill({ status: data.error ? 400 : 200, contentType: "application/json", body: JSON.stringify(data) });
      }
      if (isOldPhoto(url)) return route.fulfill({ path: fileURLToPath(new URL(`../public/samples/${photoFile(url)}`, import.meta.url)) });
      return new URL(url).origin === origin || /^(data|blob):/.test(url) ? route.continue() : route.abort();
    });
    const press = (label) => p.getByRole("button", { name: label, exact: true }).first().click();
    const heading = (words) => p.getByRole("heading", { name: words }).first().waitFor({ timeout: 40000 });
    const fits = async (what) => check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${name}: ${what} fits the screen`);
    const take = async (n) => { if (shots) await p.screenshot({ path: join(shots, `10-${name}-${n}.png`), fullPage: true }); };
    await p.goto(`${base}/admin-fixture.html?page=overview&setup=new`);
    await p.locator("[data-tile=product]").click({ timeout: 40000 });
    await press("Bring your whole shop");
    await heading("Where is your shop now?");
    await whole({ p, press, heading, fits, take });
    await own.close();
  };
  const inShop = (p) => p.evaluate(() => { const s = window.__setupShop; return { products: s.books().length, ...Object.fromEntries(Object.entries(s.moved).map(([k, v]) => [k, v.length])), collections: (s.settings.collections || []).length }; });
  // Written once, before any browser starts: the desktop and phone walks run side by side, and Chrome refuses a file
  // that is rewritten while it is being read.
  const write = (name, body) => { const path = join(files, name); writeFileSync(path, body); return path; };
  const oldFiles = Object.entries(OLD_FILES).map(([n, body]) => write(n, body));
  const ownSheet = write("my-list.csv", OWN_SHEET);
  const everything = async ({ p, press, heading, fits, take }) => {
    await p.locator("input[inputmode=url]").fill("fernandpine.example");
    await press("Look at my shop");
    await p.getByText(new RegExp(`\\d+ of ${PRODUCTS.length}`)).first().waitFor({ timeout: 10000 });
    await fits("reading the shop"); await take("reading");
    await heading("Fern & Pine can come over");
    // Its prices are in US dollars and this shop sells in Canadian ones: said, with a rate that can be changed.
    const money = p.getByRole("region", { name: "Your prices" });
    await money.getByText(/Speckled mug: US\$28 becomes CA\$38/).waitFor({ timeout: 10000 });
    await money.getByRole("button", { name: "Keep the same numbers" }).click();
    await money.getByText(/Speckled mug: US\$28 becomes CA\$28/).waitFor({ timeout: 5000 });
    await money.getByRole("button", { name: /^Change to/ }).click();
    await money.getByRole("textbox").fill("1.5");
    await money.getByText(/becomes CA\$42/).waitFor({ timeout: 5000 });
    check(true, "old prices in another currency are changed at the owner's rate");
    check((await inShop(p)).products === 0, "nothing is saved before the owner says so");
    await fits("what can come over"); await take("found");
    // One page stays behind, then comes after all.
    await p.getByRole("button", { name: /: 3 pages/ }).click();
    await p.getByRole("dialog").getByText("Stockists", { exact: true }).click(); await take("pages");
    await p.getByRole("dialog").getByRole("button", { name: "Done", exact: true }).click();
    await p.getByRole("button", { name: /^4 picked\s*: 3 pages/ }).waitFor({ timeout: 5000 });
    await p.getByRole("button", { name: /: 3 pages/ }).click();
    await p.getByRole("dialog").getByText("Stockists", { exact: true }).click();
    await p.getByRole("dialog").getByRole("button", { name: "Done", exact: true }).click();
    await press("Add files");
    await p.setInputFiles('input[aria-label="Files from your old shop"]', oldFiles);
    await p.getByText("said yes to my emails").click();
    await fits("the files page"); await take("files");
    await press("Use these files"); await press("Bring it all over");
    await heading("Fern & Pine is here");
    const came = await inShop(p);
    check(came.products === PRODUCTS.length, "every product came over", JSON.stringify(came));
    const mug = await p.evaluate(() => window.__setupShop.books().find((b) => b.title === "Speckled mug")?.retailPrice);
    check(mug === 42, "at the changed price", String(mug));
    check(came.pages === 3 && came.posts === 2 && came.collections === 5 && came.joiners === 188, "pages, posts, collections and the mailing list came over", JSON.stringify(came));
    await fits("the finish page"); await take("done");
    await press("Take it all back"); await press("Yes, take it all back");
    await heading("It's all been taken back");
    const left = await inShop(p);
    check(Object.values(left).every((n) => n === 0), "taking it back leaves nothing behind", JSON.stringify(left));
  };
  const ownList = async ({ p, press, heading, fits, take }) => {
    await p.setInputFiles('input[aria-label="Your spreadsheet"]', ownSheet);
    await heading("Is this right?");
    await fits("Is this right?"); await take("sheet");
    await press("Yes, that's right"); await press("Bring it all over");
    await heading("It's all here");
    check((await inShop(p)).products === 3, "a hand-made list of 3 comes over as 3 products");
  };
  console.log("\n▸ Bring your whole shop");
  await Promise.all([bring(1440, "desktop", everything), bring(390, "phone", everything)]);
  await bring(390, "phone-list", ownList);

  check(crashes.length === 0, "no page crash", crashes.join(" | "));
} catch (err) {
  check(false, "the move ran to the end", err?.message || String(err));
  const pages = browser.contexts().flatMap((c) => c.pages());
  if (shots) for (const [i, p] of pages.entries()) await p.screenshot({ path: join(shots, `failed-${i}.png`) }).catch(() => {});
  const shown = pages.length ? await pages[0].locator('[role="dialog"], main').first().innerText().catch(() => "") : "";
  console.log(`\n  What the screen showed:\n${shown.slice(0, 1500)}`);
} finally {
  await browser.close();
  if (!listCovers("admin", server)) failed = true;
  await server.close();
}
process.exit(failed ? 1 : 0);
