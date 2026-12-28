// The new lists, calendars and top menus (src/app/admin/pickers/, the control room's newmenus), pressed in a real browser at
// computer and phone size: admin pages through admin-fixture.html, and the control room's page with its own styles.
// Nothing reaches Firestore and nothing uses AI.
//
//   node scripts/pickers-check.mjs
//   PICKER_SHOTS=dir node scripts/pickers-check.mjs   # also save pictures
import { mkdirSync, readFileSync } from "node:fs";
import { join, extname } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";
import { listCovers } from "./ciCoverage.mjs";

const shots = process.env.PICKER_SHOTS || "";
if (shots) mkdirSync(shots, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: "error" });
await server.listen();
const base = server.resolvedUrls.local[0].replace(/\/$/, "");
const origin = new URL(base).origin;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
let failed = false;

const COMPUTER = { viewport: { width: 1440, height: 900 } };
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const BOXES = "select:not([multiple]), input[type=date], input[type=time], input[type=datetime-local], input[type=color]";

async function visit(name, size, start, steps) {
  const context = await browser.newContext(size);
  const page = await context.newPage();
  const lines = [], crashes = [];
  const check = (ok, what, detail = "") => { if (!ok) failed = true; lines.push(`  ${ok ? "✓" : "✗"} ${what}${ok || !detail ? "" : `: ${detail}`}`); };
  page.on("pageerror", (e) => crashes.push(e.message));
  // The log says what each picture shows and where, so a change can be read without it.
  const shot = async (step) => {
    lines.push(`      ${step}: ${await page.evaluate(() => {
      const root = document.querySelector("[data-picker]")?.shadowRoot.querySelector(".panel") ?? [...document.querySelectorAll(".rp-menu-new .rp-menu, #more-filters, .cr-menu[open] .cr-menu-list")].find((el) => el.getBoundingClientRect().height);
      if (!root) return "nothing open";
      const at = (el) => { const b = el.getBoundingClientRect(); return `${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.width)}x${Math.round(b.height)}`; };
      return `${at(root)} | ${[...root.querySelectorAll(".top, .find, .row, .head, .quick, .month, .week, .type, .times, .foot, .square, .hue, .code, .dots, .rp-menu-face, .rp-menu-title, .rp-menu-item, .rp-field, .cr-menu-item, .cr-who-email")].slice(0, 14).map((el) => `${(el.innerText || el.className).replace(/\s+/g, " ").trim().slice(0, 26)} ${at(el)}`).join(" | ")}`;
    }).catch((e) => e.message)}`);
    if (shots) await page.screenshot({ path: join(shots, `${name}-${step}.jpg`), type: "jpeg", quality: 80 });
  };
  const press = (box) => (size.hasTouch ? box.tap() : box.click());
  try {
    await start(page);
    await steps({ page, check, shot, press, phone: !!size.hasTouch });
  } catch (error) { check(false, "ran to the end", error?.message || String(error)); await shot("failed").catch(() => {}); }
  check(!crashes.length, "no page crash", crashes.join(" | "));
  await context.close();
  console.log(`\n▸ ${name}\n${lines.join("\n")}`);
}
const admin = (query) => async (page) => {
  await page.route("**/*", (r) => { const u = r.request().url(); return u.startsWith(origin) || /^(data|blob):/.test(u) ? r.continue() : r.abort(); });
  await page.goto(`${base}/admin-fixture.html?on=newmenus,newshipping&${query}`);
  await page.locator("h1").first().waitFor({ timeout: 60000 });
  await page.waitForTimeout(2500);
};

/** The open panel or menu: whole on the screen, every word readable, nothing cut off, big enough for a thumb on a phone. */
const look = (page, phone, menu = "") => page.evaluate(([phone, menu]) => {
  const host = menu ? null : document.querySelector("[data-picker]");
  if (!menu && !host) return ["it did not open"];
  const root = menu ? [...document.querySelectorAll(menu)].find((el) => el.getBoundingClientRect().height > 0) : host.shadowRoot.querySelector(".panel"), bad = [];
  if (!root) return ["it did not open"];
  const r = root.getBoundingClientRect();
  if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1 || r.height < 40) bad.push(`it sits at ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`);
  const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const rgb = (v) => { c.clearRect(0, 0, 1, 1); c.fillStyle = v; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data]; };
  const light = (v) => { const [x, y, z] = v.map((n) => { const m = n / 255; return m <= 0.03928 ? m / 12.92 : ((m + 0.055) / 1.055) ** 2.4; }); return 0.2126 * x + 0.7152 * y + 0.0722 * z; };
  const behind = (el) => { for (let at = el; at; at = at.parentElement) { const v = rgb(getComputedStyle(at).backgroundColor); if (v[3] > 250) return v; } return [255, 255, 255, 255]; };
  for (const el of root.querySelectorAll("*")) {
    const b = el.getBoundingClientRect(), s = getComputedStyle(el), own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()), words = el.textContent.trim().slice(0, 30);
    if (!b.width || s.visibility === "hidden") continue;
    if (own && !el.closest("[aria-disabled], :disabled, select")) {
      const a = light(rgb(s.color)), z = light(behind(el)), ratio = (Math.max(a, z) + 0.05) / (Math.min(a, z) + 0.05);
      if (ratio < 4.5) bad.push(`"${words}" is hard to read (${ratio.toFixed(1)})`);
      if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth && s.display !== "inline") bad.push(`"${words}" is cut off`);
    }
    if (phone && el.matches("button, .row, .times div, .rp-menu-item") && (b.height < 36 || b.width < 36)) bad.push(`"${words || el.getAttribute("aria-label")}" is small for a thumb`);
  }
  return [...new Set(bad)].slice(0, 6);
}, [phone, menu]);
const gone = (page) => page.evaluate(() => !document.querySelector("[data-picker]"));

/** Opens every list, date, time and colour box that shows, and puts each away again. A picture of the first of each kind. */
const every = async ({ page, check, shot, press, phone }, what, inside = "") => {
  const all = page.locator(inside ? `${inside} :is(${BOXES})` : BOXES), n = Math.min(await all.count(), 14), seen = {}, bad = [];
  let opened = 0;
  for (let i = 0; i < n; i++) {
    const box = all.nth(i);
    if (!(await box.isVisible()) || (await box.isDisabled())) continue;
    const kind = await box.evaluate((el) => (el.tagName === "SELECT" ? (el.options.length > 12 ? "long" : "list") : el.type));
    const name = await box.evaluate((el) => el.getAttribute("aria-label") || el.labels?.[0]?.textContent || el.name || el.id);
    await box.scrollIntoViewIfNeeded();
    await press(box);
    await page.waitForTimeout(320);
    bad.push(...(await look(page, phone)).map((b) => `${name.trim().slice(0, 40)}: ${b}`));
    opened++;
    if (!seen[kind]) { seen[kind] = 1; await shot(`${what}-${kind}`); }
    await page.keyboard.press("Escape");
    if (!(await gone(page))) bad.push(`${name}: Escape did not close it`);
  }
  check(opened > 0, `${what}: ${opened} boxes open our panel`);
  check(!bad.length, `${what}: every panel is whole, readable and closes`, bad.join("; "));
};

/** Real pages: its place in the menu, and the button that opens the form its boxes are on. */
const pages = [["discounts", "New discount"], ["settings/general"], ["settings/shipping"], ["settings/taxes"], ["stockroom/manual"], ["stockroom/expenses", "Log expense"], ["bookings"]];
let real = 0;
const adminPage = async (kit) => {
  // Every kind of box, on the real page beneath: a list picks, a date and a colour write.
  const { page, check, shot, press, phone } = kit;
  await page.evaluate(() => {
    const at = document.querySelector("h1").closest(".rp-page-header") ?? document.querySelector("h1");
    const box = document.createElement("div");
    box.id = "try"; box.style.cssText = "display:flex;flex-wrap:wrap;gap:12px;padding:12px 0";
    box.innerHTML = `<label>Who sees it <select class="rp-select" id="t-list"><option>Everyone</option><option data-hint="42 people">People who bought</option><optgroup label="Groups"><option>Regulars</option></optgroup></select></label>
      <label>Country <select class="rp-select" id="t-long">${["Argentina", "Australia", "Austria", "Belgium", "Brazil", "Canada", "Chile", "Denmark", "France", "Germany", "Italy", "Netherlands", "United Kingdom", "United States"].map((x) => `<option>${x}</option>`).join("")}</select></label>
      <label>Starts <input class="rp-input" id="t-date" type="date" value="2027-01-14"></label><label>Opens <input class="rp-input" id="t-when" type="datetime-local" value="2027-01-14T10:00"></label>
      <label>From <input class="rp-input" id="t-time" type="time" step="300" value="10:00"></label><label>Colour <input id="t-colour" type="color" value="#336699"></label>
      <label>Seller <input class="rp-input" id="t-hints" list="t-names"></label><datalist id="t-names"><option value="Paper Lantern"><option value="Kiln House"></datalist>`;
    at.after(box);
  });
  await every(kit, "each kind", "#try");
  const value = (id) => page.locator(id).evaluate((el) => el.value);
  await press(page.locator("#t-list")); await press(page.locator("[data-picker] .row", { hasText: "Regulars" }));
  check((await value("#t-list")) === "Regulars", "a list picks");
  await press(page.locator("#t-long")); await page.waitForTimeout(300);
  const find = page.locator("[data-picker] [data-find]");
  if (phone) await find.tap();
  await page.keyboard.type("holl"); await shot("typing");
  await page.keyboard.press("Enter");
  check((await value("#t-long")) === "Netherlands", "a long list finds by typing", await value("#t-long"));
  await press(page.locator("#t-date")); await page.waitForTimeout(300); await press(page.locator('[data-picker] [data-day="2027-01-21"]'));
  check((await value("#t-date")) === "2027-01-21", "a date picks", await value("#t-date"));
  await press(page.locator("#t-time")); await page.waitForTimeout(300); await press(page.locator('[data-picker] [data-time="10:05"]'));
  check((await value("#t-time")) === "10:05", "a time goes by five minutes", await value("#t-time"));
  await press(page.locator("#t-time")); await page.waitForTimeout(300); await press(page.locator("[data-picker] [data-type]")); await page.keyboard.type("9:40 am"); await shot("time typed"); await page.keyboard.press("Enter");
  check((await value("#t-time")) === "09:40", "a time can be typed", await value("#t-time"));
  await page.locator("#t-hints").evaluate((el) => el.addEventListener("blur", () => { el.dataset.left = "1"; }));
  await press(page.locator("#t-hints")); await page.keyboard.type("ki"); await page.waitForTimeout(300); await shot("suggestions");
  await press(page.locator("[data-picker] .row", { hasText: "Kiln House" }));
  check((await value("#t-hints")) === "Kiln House", "a suggestion fills the box", await value("#t-hints"));
  check(!(await page.locator("#t-hints").evaluate((el) => el.dataset.left)), "and the box is never left on the way");
  // The menus at the top.
  const menu = async (what, button, name) => {
    if (!(await button.count()) || !(await button.first().isVisible())) return check(false, `${what} is there to press`);
    await press(button.first()); await page.waitForTimeout(350);
    const bad = await look(page, phone, ".rp-menu-new .rp-menu");
    check(!bad.length, `${what} opens whole and readable`, bad.join("; ")); await shot(name);
    await page.keyboard.press("Escape"); await page.waitForTimeout(150);
    check(!(await page.locator(".rp-menu-new .rp-menu").count()), `${what} closes on Escape`);
  };
  await page.locator("#try").evaluate((el) => el.remove());
  await menu("the shop status menu", page.locator(".rp-status-btn"), "status");
  if (phone) { await press(page.getByRole("button", { name: "Open navigation" })); await page.waitForTimeout(500); }
  await menu("the account menu", page.locator(".rp-drawer-account [aria-haspopup=menu]"), "account");
};

/** Every menu that shows on a real page (More, Filter, the periods, three dots): opened, looked at, put away. Orders on a
    phone is a page of its own without any. */
const menuPages = ["analytics", "catalog", "customers", "orders", "stockroom/expenses"];
let menus = 0, tall = 0;
const menusOn = async ({ page, check, shot, press, phone }) => {
  const all = page.locator("main .rp-menu-wrap > button");
  // Some pages read their samples for a few seconds first.
  await all.first().waitFor({ timeout: 12000 }).catch(() => {});
  await page.waitForTimeout(800);
  const n = Math.min(await all.count(), 24), seen = new Set(), bad = [];
  check(n > 0, "it has menus");
  for (let i = 0; i < n && seen.size < 6; i++) {
    const button = all.nth(i);
    if (!(await button.isVisible()) || (await button.isDisabled())) continue;
    const words = (await button.innerText()).trim(), kind = words === "⋯" ? "dots" : words;
    if (seen.has(kind)) continue;
    seen.add(kind);
    await button.scrollIntoViewIfNeeded();
    await press(button); await page.waitForTimeout(400);
    bad.push(...(await look(page, phone, ".rp-menu-new .rp-menu")).map((b) => `${kind}: ${b}`));
    const about = await page.evaluate(() => {
      const menu = document.querySelector(".rp-menu-new .rp-menu"), rows = [...(menu?.querySelectorAll(".rp-menu-item") ?? [])];
      return { tall: !!menu?.hasAttribute("data-tall"), bare: rows.filter((el) => !el.querySelector(".rp-menu-lead svg, .rp-menu-tick")).map((el) => el.innerText), red: rows.findIndex((el) => /^Delete/.test(el.innerText)), n: rows.length, inside: !!menu?.contains(document.activeElement) };
    });
    if (about.bare.length) bad.push(`${kind}: no picture on ${about.bare.join(", ")}`);
    if (about.red >= 0 && about.red !== about.n - 1) bad.push(`${kind}: Delete is not last`);
    if (!about.inside) bad.push(`${kind}: the keyboard is not in it`);
    menus++; if (about.tall) tall++;
    await shot(`menu-${kind.replace(/[^\w]+/g, "-").slice(0, 24)}`);
    // On a phone, a press on the dark part above the sheet puts it away; elsewhere Escape does.
    if (phone) await page.touchscreen.tap(195, 20); else await page.keyboard.press("Escape");
    await page.waitForTimeout(150);
    if (await page.locator(".rp-menu-new .rp-menu").count()) { bad.push(`${kind}: it did not close`); await page.keyboard.press("Escape"); }
  }
  check(!bad.length, `${seen.size} menus open whole, readable and with a picture on every choice (${[...seen].join(", ")})`, bad.join("; "));
};
const night = (page) => page.evaluate(() => document.querySelectorAll("[data-rp-appearance]").forEach((el) => el.setAttribute("data-rp-appearance", "dark")));

/** The control room's Shops page with its own markup, styles and menus; its app and its sign-in are left out. */
const root = new URL("../../../", import.meta.url).pathname;
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const room = async (page) => {
  await page.route("**/*", (r) => {
    const u = new URL(r.request().url());
    if (u.hostname !== "room.test" || u.pathname.endsWith("/app.js")) return r.fulfill({ status: 200, contentType: "text/javascript", body: "" });
    try { return r.fulfill({ contentType: TYPES[extname(u.pathname)] || "application/octet-stream", body: readFileSync(join(root, u.pathname)) }); } catch { return r.fulfill({ status: 404, body: "" }); }
  });
  await page.goto("http://room.test/control-room/index.html");
  await page.evaluate(async () => {
    const $ = (s) => document.querySelector(s);
    $("#gate").hidden = true;
    $("#shell").hidden = false;
    for (const el of document.querySelectorAll("section[data-page]")) el.hidden = el.dataset.page !== "shops";
    $("#shop-sort").innerHTML = "<option>Needs you</option><option>Newest</option><option>A to Z</option>";
    const button = $("#more-filters-btn"), panel = $("#more-filters");
    button.addEventListener("click", () => { panel.hidden = !panel.hidden; });
    // Its More menu as app.js builds it.
    const menu = Object.assign(document.createElement("details"), { className: "cr-menu cr-menu-end", id: "try-more" });
    menu.innerHTML = '<summary class="rp-btn rp-btn-secondary rp-btn-sm">More</summary><div class="cr-menu-list" role="menu"><button type="button" class="cr-menu-item" role="menuitem">Download the list</button><button type="button" class="cr-menu-item" role="menuitem">Check new shops can be made</button></div>';
    $("#shops-more").append(menu);
    const { newMenus } = await import("/control-room/ui/newMenus.js");
    newMenus({ root: $("#room"), button, panel, onClear() {} })({ features: [{ id: "newmenus", scope: "all", except: {} }] });
  });
  await page.waitForTimeout(500);
};
const roomPage = async (kit) => {
  const { page, check, shot, press, phone } = kit;
  await press(page.locator("#shop-sort")); await page.waitForTimeout(320);
  let bad = await look(page, phone); check(!bad.length, "Sort opens our list", bad.join("; ")); await shot("sort");
  await page.keyboard.press("Escape");
  await press(page.locator("#more-filters-btn")); await page.waitForTimeout(200);
  bad = await look(page, false, "#more-filters"); check(!bad.length, "Filters is whole and readable", bad.join("; ")); await shot("filters");
  await press(page.locator("#shop-billing")); await page.waitForTimeout(320); await shot("filters-billing");
  await press(page.locator("[data-picker] .row", { hasText: "Payment failing" }));
  check((await page.locator("#shop-billing").evaluate((el) => el.value)) === "past_due", "a filter picks");
  check(await page.locator("#more-filters").isVisible(), "Filters stays open for the next one");
  await page.keyboard.press("Escape");
  check(!(await page.locator("#more-filters").isVisible()), "Escape closes Filters");
  await press(page.locator("#try-more > summary")); await page.waitForTimeout(400);
  bad = await look(page, phone, "#try-more .cr-menu-list"); check(!bad.length, "More is whole and readable", bad.join("; ")); await shot("more");
  check((await page.locator("#try-more .cr-menu-pic").count()) === 2, "each of its choices has a picture");
  if (phone) { await page.touchscreen.tap(195, 20); check(!(await page.locator("#try-more").evaluate((el) => el.open)), "a press above the sheet closes it"); }
  await page.locator("#try-more").evaluate((el) => { el.open = false; });
  if (!phone) {
    await press(page.locator("#who-menu > summary")); await page.waitForTimeout(200);
    bad = await look(page, false, "#who-menu .cr-menu-list"); check(!bad.length, "the account menu is whole and readable", bad.join("; ")); await shot("account");
  }
};

const jobs = [
  ...[["computer", COMPUTER], ["phone", PHONE], ["night", { ...COMPUTER, colorScheme: "dark" }]].map(([name, size]) => () => visit(name, size, async (page) => { await admin("page=discounts")(page); if (name === "night") await night(page); }, adminPage)),
  ...menuPages.flatMap((id) => [["computer", COMPUTER], ...(id === "orders" ? [] : [["phone", PHONE]]), ...(id === "analytics" ? [["night", { ...COMPUTER, colorScheme: "dark" }]] : [])].map(([name, size]) => () => visit(`menus-${id.replace("/", "-")}-${name}`, size, async (page) => { await admin(`page=${encodeURIComponent(id)}`)(page); if (name === "night") await night(page); }, menusOn))),
  () => visit("room-computer", COMPUTER, room, roomPage), () => visit("room-phone", PHONE, room, roomPage),
  ...pages.flatMap(([id, opens]) => [["computer", COMPUTER], ["phone", PHONE]].map(([name, size]) => () => visit(`${id.replace("/", "-")}-${name}`, size, admin(`page=${encodeURIComponent(id)}`), async (kit) => {
    const button = opens ? kit.page.getByRole("button", { name: opens }) : null;
    // Some pages read their samples for a few seconds first.
    await (button ?? kit.page.locator(BOXES)).first().waitFor({ timeout: 12000 }).catch(() => {});
    if (button && (await button.count())) { await kit.press(button.first()); await kit.page.waitForTimeout(1500); }
    if (await kit.page.locator(BOXES).evaluateAll((all) => all.some((el) => el.offsetParent && !el.disabled))) { real++; await every(kit, "the page"); }
    else kit.check(true, `nothing to pick${button && !(await button.count()) ? `, and no ${opens} button` : ""}`);
  }))),
];
try {
  await Promise.all(Array.from({ length: 4 }, async () => { for (let job; (job = jobs.shift());) await job(); }));
  if (menus < 12 || tall < 4) { failed = true; console.error(`\nOnly ${menus} menus opened, ${tall} of them with a line for each choice.`); }
  if (real < 6) { failed = true; console.error(`\nOnly ${real} real pages had a box to press.`); }
} finally {
  await browser.close();
  if (!listCovers("admin", server)) failed = true;
  await server.close();
}
process.exit(failed ? 1 : 0);
