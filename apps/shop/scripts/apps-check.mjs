// Settings › Apps used as a shop owner would, on a computer and a phone, day and night: find an app, read what it does,
// connect it, see what it got, send again what didn't go, fix one that stopped, and disconnect. Made-up data through
// admin-fixture.html; nothing reaches Firestore, no company is called and nothing uses AI.
//
//   node scripts/apps-check.mjs
//   APPS_SHOTS=dir node scripts/apps-check.mjs   # also save pictures
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";
import { listCovers } from "./ciCoverage.mjs";

const shots = process.env.APPS_SHOTS || "";
if (shots) mkdirSync(shots, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: "error" });
await server.listen();
const base = server.resolvedUrls.local[0].replace(/\/$/, "");
const origin = new URL(base).origin;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
let failed = false;

const SIZES = {
  computer: { viewport: { width: 1440, height: 900 } },
  phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
};

/** Nothing slides sideways, no words are cut off or on top of others, and on a phone every button is big enough for a thumb. */
const look = (page, phone) => page.evaluate((phone) => {
  const bad = [];
  if (document.documentElement.scrollWidth > innerWidth + 1) bad.push(`the page slides sideways (${document.documentElement.scrollWidth}px)`);
  for (const el of document.querySelectorAll(".ap *")) {
    const b = el.getBoundingClientRect(), s = getComputedStyle(el);
    if (!b.width || !b.height || s.visibility === "hidden" || el.closest(".rp-sr-only")) continue;
    const words = (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 40);
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (own && s.display !== "inline" && el.scrollWidth > el.clientWidth + 1 && el.clientWidth) bad.push(`"${words}" is cut off`);
    if (b.right > innerWidth + 1 && !el.closest(".ap-filters, .rp-tabs, [role=tablist]")) bad.push(`"${words}" runs off the side`);
    if (phone && el.matches("button, a.rp-btn") && b.height < 36) bad.push(`"${words}" is ${Math.round(b.height)}px tall`);
  }
  // No words sit on top of other words.
  const words = [...document.querySelectorAll(".ap *")].filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && getComputedStyle(el).visibility !== "hidden" && !el.closest(".rp-sr-only") && ![...(function* () { for (let p = el; p; p = p.parentElement) yield p; })()].some((p) => getComputedStyle(p).clipPath !== "none"));
  // Line by line: a sentence that wraps beside another isn't on top of it.
  const lines = words.flatMap((el) => [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).flatMap((n) => { const r = document.createRange(); r.selectNodeContents(n); return [...r.getClientRects()].filter((b) => b.width && b.height).map((b) => ({ el, words: el.textContent.trim().slice(0, 30), b })); }));
  for (let i = 0; i < lines.length; i += 1) for (let j = i + 1; j < lines.length; j += 1) {
    const one = lines[i], two = lines[j];
    if (one.el === two.el) continue;
    const across = Math.min(one.b.right, two.b.right) - Math.max(one.b.left, two.b.left), down = Math.min(one.b.bottom, two.b.bottom) - Math.max(one.b.top, two.b.top);
    if (across > 3 && down > 5) bad.push(`"${one.words}" and "${two.words}" overlap`);
  }
  return [...new Set(bad)].slice(0, 6);
}, phone);

async function visit(name, size, query, steps) {
  const context = await browser.newContext({ ...SIZES[size], colorScheme: name.includes("night") ? "dark" : "light" });
  const page = await context.newPage();
  const lines = [], crashes = [];
  const check = (ok, what, detail = "") => { if (!ok) failed = true; lines.push(`  ${ok ? "✓" : "✗"} ${what}${ok || !detail ? "" : `: ${detail}`}`); };
  page.on("pageerror", (e) => crashes.push(e.message));
  const shot = async (step) => {
    const bad = await look(page, size === "phone");
    check(!bad.length, `${step}: nothing cut off or too small`, bad.join("; "));
    if (shots) await page.screenshot({ path: join(shots, `${name}-${size}-${step}.jpg`), type: "jpeg", quality: 80, fullPage: true });
  };
  const press = async (box) => { await box.scrollIntoViewIfNeeded(); await (size === "phone" ? box.tap() : box.click()); await page.waitForTimeout(350); };
  const button = (words) => page.locator(".ap button, .rp-dialog button").filter({ hasText: words }).first();
  const says = (words) => page.getByText(words, { exact: false }).first().waitFor({ timeout: 5000 }).then(() => true, () => false);
  try {
    await page.route("**/*", (r) => { const u = r.request().url(); return u.startsWith(origin) || /^(data|blob):/.test(u) ? r.continue() : r.abort(); });
    await page.goto(`${base}/admin-fixture.html?${query}`);
    await page.locator(".ap").waitFor({ timeout: 60000 });
    await page.waitForTimeout(1800);
    if (name.includes("night")) { await page.evaluate(() => document.querySelectorAll("[data-rp-appearance]").forEach((el) => el.setAttribute("data-rp-appearance", "dark"))); await page.waitForTimeout(400); }
    await steps({ page, check, shot, press, button, says });
  } catch (error) { check(false, "ran to the end", error?.message || String(error)); await shot("failed").catch(() => {}); }
  check(!crashes.length, "no page crash", crashes.join(" | "));
  await context.close();
  console.log(`\n▸ ${name}, ${size}\n${lines.join("\n")}`);
}

const store = async ({ page, check, shot, press, button, says }) => {
  await shot("store");
  const find = page.locator(".ap-tools input");
  await find.fill("newsletter");
  await page.waitForTimeout(200);
  const found = await page.locator(".ap-card").evaluateAll((all) => all.map((c) => c.dataset.app));
  check(["klaviyo", "mailerlite", "mailchimp"].every((id) => found.includes(id)), "newsletter finds the three newsletter apps", found.join());
  await shot("find");
  await press(page.locator('.ap-card[data-app="mailerlite"]'));
  check(await says("Mailchimp already gets your readers"), "a second newsletter app says one already does it");
  check(await page.locator(".ap-which").isVisible(), "it helps to choose");
  await shot("choose");
  await press(page.locator(".rp-back-link"));
  check((await find.inputValue()) === "newsletter", "Back keeps what was typed");
  await find.fill("qqzzx");
  check(await says("No app for"), "says so when there's no such app");
  await shot("none");
  await press(button("Connect it by its address"));
  check(await page.locator('[data-app-page="anyapp"]').isVisible(), "and leads somewhere useful");
};
const trouble = async ({ page, check, shot, press, button, says }) => {
  await shot("list");
  check(await says("2 orders didn't go"), "the list says which app missed orders");
  await press(page.locator('.ap-list [data-app="anyapp"] button'));
  await shot("missed");
  check((await page.locator('.ap-sent li[data-state="failed"]').count()) === 2, "both orders are named, with the reason");
  await press(page.locator('.ap-sent li[data-state="failed"] button').first());
  check(await says("1 order didn't go"), "one goes on a press");
  await press(button("Send it again"));
  check(await says("It's working"), "and then the other");
  await shot("sent");
  await press(page.locator(".rp-back-link"));
  await press(page.locator('.ap-list [data-app="stallion"] button'));
  check(await says("2 orders are still to go"), "a stopped app says what waits");
  await shot("stopped");
  await press(button("Disconnect"));
  check(await says("still to go won't be sent"), "Disconnect says what stops");
  if (shots) await page.screenshot({ path: join(shots, `disconnect-${page.viewportSize().width}.jpg`), type: "jpeg", quality: 80 });
};
const connect = async ({ page, check, shot, press, button, says }) => {
  await shot("before");
  await page.locator(".ap-form input").fill("https://discord.gg/abc");
  await press(button("Connect"));
  check(await says("invite to your server"), "the wrong thing is named");
  await page.locator(".ap-form input").fill(`https://discord.com/api/webhooks/123456789012345678/${"a".repeat(40)}`);
  await press(button("Connect"));
  check(await says("It's working"), "it connects");
  await shot("after");
};

const runs = [];
for (const size of ["computer", "phone"]) {
  runs.push(["store", size, "page=settings/apps", store], ["trouble", size, "page=settings/apps/connected&pasted=on", trouble], ["connect", size, "page=settings/apps/discord", connect],
    ["activity", size, "page=settings/apps/activity&pasted=on", async ({ page, check, shot, says }) => { check(await says("Got order"), "what apps got is in Activity"); const row = await page.locator(".ap table").innerText(); check(!/1042\S/.test(row), "a reason never runs into the words before it", row.match(/.{0,20}1042\S.{0,20}/)?.[0]); await shot("activity"); }],
    ["chat", size, "page=settings/apps/tawk&pasted=on&banner=off", async ({ check, shot, press, button, says }) => {
      check(await says("Your cookie banner is off"), "chat says why it isn't running");
      await shot("quiet");
      await press(button("Turn the cookie banner on"));
      check(await says("It's on"), "one press puts it right");
    }],
    ["store-night", size, "page=settings/apps&pasted=on", async ({ shot }) => { await shot("store"); }],
    ["empty", size, "page=settings/apps/connected&apps=none&gstate=ready", async ({ check, shot, says }) => { check(await says("No apps yet"), "an empty list says so"); await shot("empty"); }]);
}
try { for (let i = 0; i < runs.length; i += 4) await Promise.all(runs.slice(i, i + 4).map((r) => visit(...r))); } finally {
  await browser.close();
  if (!listCovers("admin", server)) failed = true;
  await server.close();
}
if (failed) { console.error("\nSettings › Apps needs a look (above)."); process.exit(1); }
console.log("\nSettings › Apps works on a computer and a phone.");
process.exit(0);
