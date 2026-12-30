// Settings › Shipping's redesigned pages (src/app/admin/shipping/ShipDesk.tsx, the control room's newshipping), used in a
// real browser at computer, tablet and phone size through admin-fixture.html: a profile made, changed, moved, deleted and
// left for later. Nothing reaches Firestore and nothing uses AI.
//
//   node scripts/shipping-check.mjs
//   SHIPPING_SHOTS=dir node scripts/shipping-check.mjs   # also save a picture of each step
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";
import { listCovers } from "./ciCoverage.mjs";

const shots = process.env.SHIPPING_SHOTS || "";
if (shots) mkdirSync(shots, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: "error" });
await server.listen();
const base = server.resolvedUrls.local[0].replace(/\/$/, "");
const origin = new URL(base).origin;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
let failed = false;

async function visit(name, size, query, steps) {
  const { night, ...screen } = size;
  const context = await browser.newContext({ ...screen, reducedMotion: "reduce" });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  const lines = [], crashes = [];
  const check = (ok, what, detail = "") => { lines.push(`  ${ok ? "✓" : "✗"} ${what}${ok || !detail ? "" : `: ${detail}`}`); if (!ok) failed = true; };
  page.on("pageerror", (e) => crashes.push(e.message));
  await page.route("**/*", (r) => { const u = r.request().url(); return u.startsWith(origin) || u.startsWith("data:") || u.startsWith("blob:") ? r.continue() : r.abort(); });
  const settle = () => page.waitForTimeout(400);
  const shot = async (step, whole = true) => { if (!shots) return; await settle(); await page.screenshot({ path: join(shots, `${name}-${step}.jpg`), type: "jpeg", quality: 80, fullPage: whole }); };
  const fits = async (what) => { const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); check(over <= 1, `${what} fits across`, `${over}px too wide`); };
  // How `box` is laid out: nothing cut off, nothing over anything else, every word readable. The log lists where each
  // thing sits, so a change can be read without its picture.
  const tidy = async (what, box) => {
    // A button still fading from day to night reads as unreadable for a moment on a busy machine: let fades end first.
    await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a instanceof CSSTransition).map((a) => a.finished.catch(() => {}))));
    const { list, bad } = await page.locator(box).first().evaluate((root) => {
      const seen = (el) => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && s.opacity !== "0"; };
      const rgb = (c) => { const x = document.createElement("canvas").getContext("2d", { willReadFrequently: true }); x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data]; };
      const light = (c) => { const [r, g, b] = c.map((v) => { const n = v / 255; return n <= 0.03928 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const behind = (el) => { for (let at = el; at; at = at.parentElement) { const c = rgb(getComputedStyle(at).backgroundColor); if (c[3] > 250) return c; } return [255, 255, 255, 255]; };
      const items = [...root.querySelectorAll("h2, h3, p, li, label, select, button, .rp-badge")].filter(seen).filter((el) => el.getAttribute("role") !== "radio");
      const words = (el) => (el.getAttribute("aria-label") || el.innerText || el.value || "").replace(/\s+/g, " ").trim().slice(0, 40);
      const bad = [], list = [];
      for (const el of items) {
        const r = el.getBoundingClientRect(), s = getComputedStyle(el), own = (el.innerText || "").trim();
        list.push(`${el.tagName.toLowerCase()} "${words(el)}" ${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)} ${s.fontSize}`);
        // A box whose words may spill hides nothing: only one that clips them, or a button or title, counts.
        if ((s.overflowX !== "visible" || el.matches("button, h2, h3")) && el.scrollWidth > el.clientWidth + 1 && el.clientWidth && s.display !== "inline" && s.textOverflow !== "ellipsis" && !el.matches("select")) bad.push(`"${words(el)}" is cut off`);
        if (own && !el.disabled && el.children.length < 3) {
          const a = light(rgb(s.color)), b = light(behind(el)), ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
          if (ratio < 4.5) bad.push(`"${words(el)}" is hard to read (${ratio.toFixed(1)})`);
        }
      }
      for (const img of root.querySelectorAll("img")) if (img.complete && !img.naturalWidth && img.currentSrc) bad.push(`a picture is missing: ${img.currentSrc.split("/").pop()}`);
      const press = items.filter((el) => el.matches("button, select, h2, h3"));
      // Only what is on the screen counts: a list cut by its window hides its own rows, and a bar that floats is meant to pass over them.
      const floats = (el) => { for (let at = el; at && at !== document.body; at = at.parentElement) if (["sticky", "fixed"].includes(getComputedStyle(at).position)) return at; return null; };
      const shown = (el) => { let { left, top, right, bottom } = el.getBoundingClientRect(); for (let at = el.parentElement; at; at = at.parentElement) { if (getComputedStyle(at).overflowY === "visible") continue; const r = at.getBoundingClientRect(); left = Math.max(left, r.left); top = Math.max(top, r.top); right = Math.min(right, r.right); bottom = Math.min(bottom, r.bottom); } return { left, top, right, bottom }; };
      press.forEach((one, i) => press.slice(i + 1).forEach((two) => {
        if (one.contains(two) || two.contains(one) || floats(one) !== floats(two)) return;
        const a = shown(one), b = shown(two);
        if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) bad.push(`"${words(one)}" is over "${words(two)}"`);
      }));
      return { list, bad };
    });
    check(!bad.length, `${what} is tidy`, bad.join("; "));
    lines.push(...list.slice(0, 40).map((x) => `      ${x}`));
  };
  const press = (label, within = page) => within.getByRole("button", { name: label, exact: true }).first().click();
  const tab = (label) => page.getByRole("tab", { name: label }).click();
  const win = page.locator(".rp-dialog");
  const pays = (place) => page.locator(".shn-pays li", { hasText: place }).first().locator("em").innerText();
  try {
    await page.goto(`${base}/admin-fixture.html?page=settings/shipping&on=newshipping&${query}`);
    await page.locator(".shn").first().waitFor({ timeout: 60000 });
    if (night) await page.evaluate(() => document.querySelectorAll("[data-rp-appearance]").forEach((el) => el.setAttribute("data-rp-appearance", "dark")));
    await settle();
    await steps({ page, check, shot, fits, tidy, press, tab, win, pays, settle });
  } catch (error) {
    check(false, "ran to the end", error?.message || String(error));
    await shot("failed").catch(() => {});
  }
  check(!crashes.length, "no page crash", crashes.join(" | "));
  await context.close();
  console.log(`\n▸ ${name}\n${lines.join("\n")}`);
}

const COMPUTER = { viewport: { width: 1440, height: 900 } };
const LAPTOP = { viewport: { width: 1180, height: 820 } };
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const seen = (page, words) => page.getByText(words, { exact: false }).first().waitFor();

/** Every page and window, with a profile made from the first question to Save. The same on a computer and a phone. */
const everyPage = async ({ page, check, shot, fits, tidy, press, tab, win, pays, settle }) => {
  const look = async (step, what, box = ".shn") => { await settle(); await fits(what); await tidy(what, box); await shot(step); };
  await look("01-overview", "Overview");
  await page.locator(".shn-place").nth(2).click();
  await look("02-overview-open", "Overview with a place open");
  // A price is two presses away: the place, then whose price. The box is ready to type over, and Save comes back here.
  await page.locator(".shn-who button", { hasText: "Flat and light" }).click(); await settle();
  const box = () => page.evaluate(() => { const el = document.activeElement, r = el.getBoundingClientRect(); return { where: el.closest(".shn-zone")?.querySelector("b")?.textContent, all: el.value !== "" && el.selectionEnd - el.selectionStart === el.value?.length, seen: r.top > 60 && r.bottom < innerHeight - 90, y: Math.round(r.top) }; });
  const at = await box(); check(at.where === "United States" && at.all && at.seen, "pressing a price lands on it", JSON.stringify(at));
  await shot("02b-landed", false);
  await page.keyboard.type("7.5"); await press("Save"); await page.locator(".shn-places li[data-hit]").waitFor(); await settle();
  check((await page.locator(".shn-places li[data-hit]").innerText()).includes("CA$7.50"), "Save comes back to the place, with its new price");
  await fits("Overview after a price is changed"); await tidy("Overview after a price is changed", ".shn"); await shot("02c-back", false);
  await tab("Profiles");
  await look("03-profiles", "Profiles");
  await press("New profile");
  await look("04-new", "the first question");
  await page.locator(".shn-reasons button").first().click();
  await seen(page, "Still to do").catch(() => {});
  check(await pays("Canada") === "CA$18.00", "a heavy one starts at twice the usual price", await pays("Canada"));
  await look("05-profile", "a new profile");
  await press("Choose products");
  await win.locator(".shn-ticks input").first().check();
  await settle(); await tidy("the products window", ".rp-dialog"); await shot("06-choose", false);
  await press("Use these", win);
  await press("Add a place");
  await press("Europe", win);
  await settle(); await tidy("the places window", ".rp-dialog"); await shot("07-places", false);
  await press("Add it", win);
  await seen(page, "Europe");
  check(await pays("Europe") !== "Can't buy it", "a new place starts with a price", await pays("Europe"));
  await press("Add a way to deliver");
  await settle(); await tidy("the way to deliver window", ".rp-dialog"); await shot("08-way", false);
  await press("By weight", win);
  await settle(); await shot("09-way-weight", false);
  await press("Cancel", win);
  await page.locator(".shn-zone .rp-menu-wrap button").first().click();
  await shot("10-menu", false);
  await page.keyboard.press("Escape");
  await page.locator(".shn-zone input").first().fill("21.5");
  await page.keyboard.press("Tab");
  check(await page.locator(".shn-zone input").first().inputValue() === "21.50", "an amount tidies itself");
  await look("11-profile-filled", "a filled-in profile");
  const bar = await page.locator(".rp-fk-status").boundingBox();
  check(bar && bar.y + bar.height <= page.viewportSize().height + 1, "Save stays on the screen", JSON.stringify(bar));
  await press("Save profile");
  await page.locator(".shn-rows li[data-hit]").waitFor();
  await look("12-saved", "Profiles after saving");
  await press("More for Fragile"); await page.getByRole("menuitem", { name: "Delete" }).click();
  await settle(); await tidy("the delete window", ".rp-dialog"); await shot("13-delete", false);
  await press("Move and delete", win);
  await win.waitFor({ state: "detached" });
  check(await page.locator(".shn-open", { hasText: "Fragile" }).count() === 0, "the deleted one is gone");
  await press("Open Usual prices");
  await page.locator(".shn-zone input").first().fill("10");
  await look("14-usual", "the usual prices");
  await tab("Profiles");
  await page.locator(".shn-drafts").waitFor();
  await look("15-unfinished", "Profiles with something unfinished");
};
const thumbs = async ({ page, check }) => {
  const small = await page.locator(".shn button, .shn input, .shn select").evaluateAll((all) => all.filter((b) => { const r = b.getBoundingClientRect(); return r.width && (r.height < 36 || r.width < 36); }).map((b) => b.getAttribute("aria-label") || b.textContent || b.id));
  check(!small.length, "every button is big enough for a thumb", small.join(", "));
};

try {
  await Promise.all([
    visit("computer", COMPUTER, "delivery=several", everyPage),
    visit("phone", PHONE, "delivery=several", async (t) => { await thumbs(t); await everyPage(t); await thumbs(t); }),
    visit("laptop", LAPTOP, "delivery=stop", async ({ page, shot, tidy, fits, press, check, settle }) => {
      await tidy("what stops sales", ".shn"); await fits("what stops sales"); await shot("1-stops");
      await page.getByRole("button", { name: /^Switch it on/ }).click();
      await page.locator(".shn-zone").first().waitFor(); await settle();
      await tidy("a profile on a laptop", ".shn"); await fits("a profile on a laptop"); await shot("2-profile");
      await press("Save"); await page.locator("#shn-overview").waitFor(); check(!(await page.getByRole("button", { name: /^Switch it on/ }).count()), "Save comes back to Overview, with that fixed"); await shot("3-back"); await fits("Overview after the fix");
    }),
  ]);
  await Promise.all([
    visit("phone-stops", PHONE, "delivery=stop", async ({ shot, tidy, fits }) => { await tidy("what stops sales", ".shn"); await fits("what stops sales"); await shot("1-stops"); }),
    visit("new-shop", COMPUTER, "delivery=new", async ({ page, shot, tidy, tab, press, check, settle }) => {
      await seen(page, "Delivery is filled in for you"); await tidy("a new shop's Overview", ".shn"); await shot("1-overview");
      await page.locator(".shn-place").nth(1).click(); await settle(); check(await page.evaluate(() => document.activeElement.closest(".shn-zone")?.querySelector("b")?.textContent) === "The territories", "with one profile, a place opens its price"); await page.getByRole("button", { name: /Overview$/ }).click(); await page.locator("#shn-overview").waitFor();
      await tab("Profiles"); await tidy("a new shop's Profiles", ".shn"); await shot("2-profiles");
      await press("Open Standard shipping"); await shot("3-profile");
    }),
    visit("many", COMPUTER, "delivery=many&savefail=1", async ({ page, shot, tidy, tab, press, check }) => {
      await shot("1-overview"); await tab("Profiles"); await tidy("lots of profiles", ".shn"); await shot("2-profiles");
      await page.getByRole("searchbox", { name: "Find a profile or product" }).fill("stool"); await seen(page, "Oak stool is on this one"); await shot("3-found");
      await press("Open Heavy and large"); await page.locator(".shn-zone input").first().fill("30"); await press("Save");
      await seen(page, "Your changes are still here."); await tidy("a save that failed", ".shn"); await shot("4-failed");
      await press("Try again"); await page.locator(".shn-rows li[data-hit]").waitFor(); check(true, "trying again saves it");
    }),
    visit("no-prices", PHONE, "delivery=none", async ({ page, shot, press, tidy }) => { await seen(page, "There are no delivery prices yet"); await shot("1-overview"); await page.getByRole("button", { name: /^Set them up/ }).click(); await tidy("the first prices", ".shn"); await shot("2-first"); await press("Save profile"); await seen(page, "Yes,"); await shot("3-saved"); }),
  ]);
  await visit("night", { ...COMPUTER, colorScheme: "dark", night: true }, "delivery=several", async ({ shot, tidy, tab, press }) => {
    await tidy("Overview at night", ".shn"); await shot("1-overview"); await tab("Profiles"); await tidy("Profiles at night", ".shn"); await shot("2-profiles");
    await press("Open Fragile"); await tidy("a profile at night", ".shn"); await shot("3-profile"); await press("Add a place"); await tidy("a window at night", ".rp-dialog"); await shot("4-places", false);
  });
} finally {
  await browser.close();
  if (!listCovers("admin", server)) failed = true;
  await server.close();
}
process.exit(failed ? 1 : 0);
