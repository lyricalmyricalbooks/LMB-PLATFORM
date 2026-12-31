// Online store with websites that open in the list (src/app/admin/StarterTry.tsx) and are live in it (StarterLive.tsx), used in
// a real browser at computer and phone size through admin-fixture.html. Nothing reaches Firestore and nothing uses AI.
//
//   node scripts/online-store-check.mjs
//   STORE_SHOTS=dir node scripts/online-store-check.mjs   # also save a picture of each step
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";
import { listCovers } from "./ciCoverage.mjs";

const shots = process.env.STORE_SHOTS || "";
if (shots) mkdirSync(shots, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: "error" });
await server.listen();
const base = server.resolvedUrls.local[0].replace(/\/$/, "");
const origin = new URL(base).origin;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
let failed = false;

async function visit(name, size, query, steps) {
  const context = await browser.newContext(size);
  const page = await context.newPage();
  const lines = [], crashes = [];
  const check = (ok, what, detail = "") => { lines.push(`  ${ok ? "✓" : "✗"} ${what}${ok || !detail ? "" : `: ${detail}`}`); if (!ok) failed = true; };
  page.on("pageerror", (e) => crashes.push(e.message));
  await page.route("**/*", (r) => { const u = r.request().url(); return u.startsWith(origin) || u.startsWith("data:") || u.startsWith("blob:") ? r.continue() : r.abort(); });
  const shot = async (step, whole = false) => { if (shots) await page.screenshot({ path: join(shots, `${name}-${step}.jpg`), type: "jpeg", quality: 80, fullPage: whole }); };
  // A shop in a window is awake once it says what it is.
  const awake = (box, nth = 0) => page.locator(`${box} [data-website-frame]`).nth(nth).and(page.locator("[data-drawn]")).waitFor({ state: "attached", timeout: 60000 }).then(() => page.waitForTimeout(1200));
  const fits = async (what) => { const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); check(over <= 1, `${what} fits across`, `${over}px too wide`); };
  // How `box` is laid out: nothing cut off, nothing over anything else, every word readable. The log lists where each
  // thing sits, so a change can be read without its picture.
  const tidy = async (what, box) => {
    const { list, bad } = await page.locator(box).first().evaluate((root) => {
      const seen = (el) => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && s.opacity !== "0"; };
      const rgb = (c) => { const x = document.createElement("canvas").getContext("2d", { willReadFrequently: true }); x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data]; };
      const light = (c) => { const [r, g, b] = c.map((v) => { const n = v / 255; return n <= 0.03928 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const behind = (el) => { for (let at = el; at; at = at.parentElement) { const c = rgb(getComputedStyle(at).backgroundColor); if (c[3] > 250) return c; } return [255, 255, 255, 255]; };
      const items = [...root.querySelectorAll("h2, h3, p, li, label, select, button, .rp-badge, .rp-wf-url")].filter(seen).filter((el) => el.getAttribute("role") !== "radio");
      const words = (el) => (el.getAttribute("aria-label") || el.innerText || el.value || "").replace(/\s+/g, " ").trim().slice(0, 40);
      const bad = [], list = [];
      for (const el of items) {
        const r = el.getBoundingClientRect(), s = getComputedStyle(el), own = (el.innerText || "").trim();
        list.push(`${el.tagName.toLowerCase()} "${words(el)}" ${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)} ${s.fontSize}`);
        // A box whose words may spill hides nothing: only one that clips them, or a button or title, counts.
        if ((s.overflowX !== "visible" || el.matches("button, h2, h3")) && el.scrollWidth > el.clientWidth + 1 && el.clientWidth && s.display !== "inline" && s.textOverflow !== "ellipsis" && !el.matches("select, .rp-wf-url")) bad.push(`"${words(el)}" is cut off`);
        if (own && !el.disabled && !el.closest(".rp-wf") && el.children.length < 3) {
          const a = light(rgb(s.color)), b = light(behind(el)), ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
          if (ratio < 4.5) bad.push(`"${words(el)}" is hard to read (${ratio.toFixed(1)})`);
        }
      }
      for (const img of root.querySelectorAll("img")) if (img.complete && !img.naturalWidth && img.currentSrc) bad.push(`a picture is missing: ${img.currentSrc.split("/").pop()}`);
      const press = items.filter((el) => el.matches("button, select, h2, h3") && !el.matches(".rp-site-look"));
      press.forEach((one, i) => press.slice(i + 1).forEach((two) => {
        if (one.contains(two) || two.contains(one)) return;
        const a = one.getBoundingClientRect(), b = two.getBoundingClientRect();
        if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) bad.push(`"${words(one)}" is over "${words(two)}"`);
      }));
      return { list, bad };
    });
    check(!bad.length, `${what} is tidy`, bad.join("; "));
    lines.push(...list.slice(0, 40).map((x) => `      ${x}`));
  };
  try {
    await page.goto(`${base}/admin-fixture.html?page=design&site=starter-gallery&${query}`);
    await page.locator("[data-starter-card]").first().waitFor({ timeout: 60000 });
    await awake("[data-testid=your-website]");
    await steps({ page, check, shot, awake, fits, tidy });
  } catch (error) {
    check(false, "ran to the end", error?.message || String(error));
    await shot("failed").catch(() => {});
  }
  check(!crashes.length, "no page crash", crashes.join(" | "));
  await context.close();
  console.log(`\n▸ ${name}\n${lines.join("\n")}`);
}

const COMPUTER = { viewport: { width: 1440, height: 900 } };
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const tile = ".rp-try", sheet = "dialog.rp-try-sheet";

const onComputer = async ({ page, check, shot, awake, fits, tidy }) => {
  await tidy("your website", "[data-testid=your-website]");
  await tidy("the list's heading", ".rp-site-heading");
  await shot("1-page", true);
  await fits("the page");
  await tidy("every website's card", ".rp-site-grid");
  // The list itself: the first card wakes, a resting pointer scrolls its two screens together, and at the end of the
  // website the page moves on. A wheel that only passes over a card moves the page.
  const card = page.locator(".rp-live").first();
  await card.scrollIntoViewIfNeeded();
  for (const screen of ["desktop", "phone"]) await card.locator(`[data-screen=${screen}] [data-drawn]`).waitFor({ state: "attached", timeout: 60000 });
  await page.waitForTimeout(700);
  const spots = () => page.evaluate(() => {
    const el = document.querySelector(".rp-live");
    return { page: Math.round(el.getBoundingClientRect().top), at: [...el.querySelectorAll("iframe")].map((f) => { const w = f.contentWindow; return w.scrollY / (w.document.documentElement.scrollHeight - w.innerHeight); }) };
  });
  const turn = async (times, by) => { for (let i = 0; i < times; i++) { await page.mouse.wheel(0, by); await page.waitForTimeout(20); } await page.waitForTimeout(700); };
  const middle = await card.boundingBox(), start = await spots();
  await page.mouse.move(middle.x + middle.width / 2, middle.y + middle.height / 2);
  await page.waitForTimeout(400);
  await turn(6, 120);
  const moved = await spots();
  check(moved.page === start.page && moved.at[0] > 0.1, "the wheel moves the website under a resting pointer, not the page", JSON.stringify(moved));
  check(Math.abs(moved.at[0] - moved.at[1]) < 0.02, "its computer and phone move together", moved.at.join(" and "));
  await shot("1-scrolled");
  await turn(60, 300);
  check((await spots()).page < start.page - 200, "at the end of the website the page moves on");
  const awakeNow = await page.locator(".rp-live iframe").count();
  check(awakeNow > 2 && awakeNow <= 8, "only the shops in view run", `${awakeNow} awake`);
  await page.mouse.move(4, 400);
  await page.evaluate(() => document.querySelector("#website-change").scrollIntoView());
  const names = () => page.locator("[data-starter-card], [data-starter-open]").evaluateAll((all) => all.map((el) => el.dataset.starterOpen || el.dataset.starterCard));
  const before = await names();
  await page.getByRole("button", { name: "Try Larder" }).click();
  await awake(tile);
  await page.waitForTimeout(600);
  check((await names()).join() === before.join(), "Larder opens in its own place");
  const box = await page.locator(tile).boundingBox();
  check(box && box.y >= -2 && box.y < 200 && box.y + box.height <= 902, "the open website fits the screen", JSON.stringify(box));
  await shot("2-open");
  await fits("the open website");
  await tidy("the open website", tile);
  const inside = page.frameLocator(`${tile} .rp-try-window iframe`);
  check((await inside.locator("body").innerText()).length > 100, "the sample shop is really there");
  // It works: scroll it, then go somewhere in it.
  await page.locator(`${tile} .rp-try-window iframe`).hover();
  await page.mouse.wheel(0, 900);
  await page.waitForTimeout(700);
  const down = await page.locator(`${tile} .rp-try-window iframe`).evaluate((f) => f.contentWindow.scrollY);
  check(down > 100, "the wheel moves the sample shop", `${down}px`);
  await shot("3-scrolled");
  await page.locator(tile).getByRole("radio").nth(1).click();
  await page.waitForTimeout(900);
  check((await page.locator(`${tile} .rp-try-window iframe`).evaluate((f) => f.contentWindow.scrollY)) > 100, "a new colour keeps its place");
  const top = (await page.locator(tile).boundingBox()).y;
  await page.getByRole("button", { name: "Next website" }).click();
  await awake(tile);
  check(Math.abs((await page.locator(tile).boundingBox()).y - top) < 3, "the next website stays put on the screen");
  await page.getByRole("button", { name: "Compare" }).click();
  await awake(tile, 0); await awake(tile, 1);
  await page.locator(`${tile} .rp-try-window iframe`).first().hover();
  await page.mouse.wheel(0, 700);
  await page.waitForTimeout(700);
  const both = await page.locator(`${tile} .rp-try-window iframe`).evaluateAll((all) => all.map((f) => f.contentWindow.scrollY));
  check(both[0] > 100 && Math.abs(both[0] - both[1]) < 4, "two scroll together", both.join(" and "));
  await shot("4-compare");
  await page.getByRole("button", { name: "Computer", exact: true }).last().click();
  await page.waitForTimeout(900);
  await shot("5-compare-computer");
  await tidy("two side by side", tile);
  await fits("two side by side");
  await page.getByRole("button", { name: "Stop comparing" }).click();
  await page.keyboard.press("Escape");
  await page.locator(tile).waitFor({ state: "detached" });
  check(await page.evaluate(() => !!document.activeElement?.closest("[data-starter-card]")), "Escape goes back to the card");
  await page.getByLabel("Made for").selectOption({ label: "Home and garden" });
  await page.waitForTimeout(500);
  await shot("6-made-for");
  await page.getByLabel("Made for").selectOption({ label: "Any shop" });
  await page.getByRole("button", { name: "Try Salon" }).click();
  await awake(tile);
  await page.getByRole("button", { name: "Use this website" }).click();
  await page.getByTestId("your-draft").waitFor({ timeout: 30000 });
  await page.waitForTimeout(1500);
  await shot("7-draft");
  await tidy("the draft", "[data-testid=your-website]");
  await page.getByRole("button", { name: "Live now" }).click();
  await page.waitForTimeout(1200);
  await shot("8-live");
  check(await page.getByRole("button", { name: "View shop" }).isVisible(), "the live shop is one press away");
};

const onPhone = async ({ page, check, shot, awake, fits, tidy }) => {
  await tidy("your website", "[data-testid=your-website]");
  await tidy("the list's heading", ".rp-site-heading");
  await shot("1-page", true);
  await fits("the page");
  check(await page.locator(".rp-live iframe").count() === 0, "on a phone the cards stay pictures");
  await page.getByRole("button", { name: "Try Larder" }).click();
  await awake(sheet);
  await shot("2-open");
  await tidy("the open website", sheet);
  const box = await page.locator(sheet).boundingBox();
  check(box && box.width === 390 && Math.round(box.height) === 844, "it covers the screen", JSON.stringify(box));
  check(await page.locator(sheet).getByRole("button", { name: "Use this website" }).isVisible(), "Use this website is in reach");
  const small = await page.locator(`${sheet} button`).evaluateAll((all) => all.filter((b) => { const r = b.getBoundingClientRect(); return r.width && (r.height < 36 || r.width < 36); }).map((b) => b.getAttribute("aria-label") || b.textContent));
  check(!small.length, "every button is big enough for a thumb", small.join(", "));
  await page.locator(sheet).getByRole("button", { name: "Compare" }).click();
  await awake(sheet, 0); await awake(sheet, 1);
  await shot("3-compare");
  await tidy("two to flip between", sheet);
  await page.locator(".rp-try-seg[data-wide] button").nth(1).click();
  await page.waitForTimeout(500);
  await shot("4-compare-other");
  await page.goBack();
  await page.locator(sheet).waitFor({ state: "detached" });
  check(await page.getByTestId("change-website").isVisible(), "Back closes it and stays on Online store");
  await page.getByRole("button", { name: /^Look around/ }).click();
  await awake(sheet);
  await shot("5-your-shop");
  await page.locator(sheet).getByRole("button", { name: "Close", exact: true }).click();
  await page.locator(sheet).waitFor({ state: "detached" });
};

const notOpenYet = async ({ page, check, shot, awake }) => {
  await shot("1-page");
  await page.getByRole("button", { name: "Try Ritual" }).click();
  await awake(tile);
  await page.getByRole("button", { name: "Use this website" }).click();
  await page.locator("[data-testid=your-website] h2", { hasText: "Ritual" }).waitFor({ timeout: 30000 });
  check(await page.getByTestId("your-draft").count() === 0, "before opening, a website goes straight in");
  await page.waitForTimeout(1500);
  await shot("2-chosen");
};

try {
  await Promise.all([
    visit("computer", COMPUTER, "draft=0", onComputer),
    visit("phone", PHONE, "draft=0", onPhone),
    visit("not-open", { viewport: { width: 1180, height: 820 } }, "draft=0&wall=1", notOpenYet),
    visit("night", { ...COMPUTER, colorScheme: "dark" }, "back=1", async ({ page, shot, awake, tidy }) => {
      await page.evaluate(() => document.querySelectorAll("[data-rp-appearance]").forEach((el) => el.setAttribute("data-rp-appearance", "dark")));
      await page.getByRole("button", { name: "Try Riso" }).click();
      await awake(tile);
      await shot("1-open");
      await tidy("the open website", tile);
      await tidy("your website", "[data-testid=your-website]");
      await page.keyboard.press("Escape");
      await shot("2-page", true);
    }),
  ]);
} finally {
  await browser.close();
  if (!listCovers("admin", server)) failed = true;
  await server.close();
}
process.exit(failed ? 1 : 0);
