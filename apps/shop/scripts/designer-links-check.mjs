// The admin and the designer lead to each other (src/app/admin/connections.ts), used in a real browser: an admin page opens
// its exact setting in the designer, the designer leads back, and Exit returns to the page it was opened from. Made-up data
// through admin-fixture.html; nothing reaches Firestore and nothing uses AI.
//
// It is an admin check, not one of studio-e2e.mjs's: it loads the whole admin, and CI's list for the designer's own checks
// (.github/scripts/affected.mjs) leaves the rest of the admin out.
//
//   node scripts/designer-links-check.mjs
//   LINK_SHOTS=dir node scripts/designer-links-check.mjs   # also save a picture of each step
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { createServer } from "vite";
import { listCovers } from "./ciCoverage.mjs";

const shots = process.env.LINK_SHOTS || "";
if (shots) mkdirSync(shots, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: "error" });
await server.listen();
const base = server.resolvedUrls.local[0].replace(/\/$/, "");
const origin = new URL(base).origin;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
let failed = false;

async function check(name, start, steps) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const crashes = [];
  page.on("pageerror", (e) => crashes.push(e.message));
  await page.route("**/*", (r) => { const u = r.request().url(); return u.startsWith(origin) || u.startsWith("data:") || u.startsWith("blob:") ? r.continue() : r.abort(); });
  try {
    await page.goto(`${base}/admin-fixture.html?designer=1&page=${encodeURIComponent(start)}`);
    await steps(page);
    if (crashes.length) throw new Error(`the page crashed: ${crashes.join(" | ")}`);
    console.log(`✓ ${name}`);
  } catch (error) {
    failed = true;
    console.log(`✗ ${name}: ${error?.message || error}`);
  }
  await context.close();
}

const shot = (page, name) => shots && page.screenshot({ path: `${shots}/${name}.png` });
const backAt = (page, place) => page.waitForFunction((hash) => location.hash === hash, `#${place}`, { timeout: 15000 });

try {
  await check("a page opens its exact setting in the designer, which leads back to the page it came from", "settings/shipping", async (page) => {
    const list = page.locator("[data-on-your-website='settings/shipping']");
    await list.waitFor({ timeout: 60000 });
    await list.scrollIntoViewIfNeeded();
    await shot(page, "on-your-website");
    await list.getByRole("button", { name: /^Free shipping bar/ }).click();
    await page.locator("[data-style-topic=freeShip]").waitFor({ timeout: 60000 });
    const kept = page.locator("[data-kept-in='settings/shipping']");
    await kept.waitFor({ timeout: 10000 });
    await shot(page, "kept-in-shipping");
    await kept.getByRole("button", { name: "Open Shipping" }).click();
    await page.getByRole("button", { name: /Back to designer/ }).click({ timeout: 15000 });
    await page.locator("[data-style-topic=freeShip]").waitFor({ timeout: 30000 });
    await page.getByRole("button", { name: "Exit" }).click();
    await list.waitFor({ timeout: 15000 });
    await backAt(page, "settings/shipping");
  });
  await check("the top search hands its words to the designer's Find, and Exit goes back to where they were typed", "orders", async (page) => {
    await page.getByRole("combobox", { name: /^Search/ }).first().fill("sale badge", { timeout: 60000 });
    await page.getByText("Look for “sale badge” in the designer").click({ timeout: 15000 });
    const box = page.getByRole("combobox", { name: /^Find a setting/ });
    await box.waitFor({ timeout: 60000 });
    if (await box.inputValue() !== "sale badge") throw new Error("Find opened without the words");
    await page.getByRole("listbox", { name: "Results" }).getByRole("option").first().click();
    await page.getByRole("button", { name: "Exit" }).click();
    await backAt(page, "orders");
  });
  await check("a product opens its price in the designer, which opens that product and is one press away again", "catalog", async (page) => {
    await page.getByText("Night Pages").first().click({ timeout: 60000 });
    const list = page.locator("[data-on-your-website=product]");
    await list.waitFor({ timeout: 30000 });
    await list.scrollIntoViewIfNeeded();
    await shot(page, "product");
    await list.getByRole("button", { name: "How its price shows" }).click();
    await page.getByRole("button", { name: "Open this book" }).click({ timeout: 60000 });
    await page.getByRole("heading", { name: "Night Pages" }).waitFor({ timeout: 15000 });
    await page.getByRole("button", { name: /Back to designer/ }).click({ timeout: 15000 });
    await page.locator("[data-style-topic=price]").waitFor({ timeout: 30000 });
    await shot(page, "product-price");
    await page.getByRole("button", { name: "Exit" }).click();
    await list.waitFor({ timeout: 15000 });
  });
  await check("an order opens the thank-you and tracking pages its shopper saw, and Exit returns to that order", "orders/o1", async (page) => {
    const list = page.locator("[data-on-your-website=order]");
    await list.waitFor({ timeout: 60000 });
    await list.getByRole("button", { name: "Thank-you page after paying" }).click();
    await page.getByRole("button", { name: "Open Orders" }).waitFor({ timeout: 60000 });
    if (await page.getByRole("button", { name: "After paying", pressed: true }).count() + await page.getByRole("tab", { name: "After paying", selected: true }).count() + await page.getByRole("radio", { name: "After paying", checked: true }).count() !== 1) throw new Error("the page before paying opened");
    await shot(page, "order-thanks");
    await page.getByRole("button", { name: "Exit" }).click();
    await backAt(page, "orders/o1");
    await list.getByRole("button", { name: "Order tracking page" }).click();
    await page.getByText("Where shoppers follow an order").waitFor({ timeout: 60000 });
    await shot(page, "order-tracking");
  });
} finally {
  await browser.close();
  if (!listCovers("admin", server)) failed = true;
  await server.close();
}
process.exit(failed ? 1 : 0);
