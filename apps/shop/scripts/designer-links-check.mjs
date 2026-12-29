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
    const orders = page.getByRole("button", { name: "Open Orders" });
    const thanks = page.getByText("A sample order", { exact: true });
    await thanks.waitFor({ timeout: 60000 });
    await orders.click();
    await page.getByRole("button", { name: /Back to designer/ }).click({ timeout: 15000 });
    await thanks.waitFor({ timeout: 30000 });
    await shot(page, "order-thanks");
    await page.getByRole("button", { name: "Exit" }).click();
    await backAt(page, "orders/o1");
    await list.getByRole("button", { name: "Order tracking page" }).click();
    await page.getByText("Where shoppers follow an order").waitFor({ timeout: 60000 });
    await shot(page, "order-tracking");
  });
  await check("a collection opens its own page in the designer, which lists it, opens it and comes back", "collections", async (page) => {
    await page.getByRole("button", { name: /^Staff picks/ }).first().click({ timeout: 60000 });
    const list = page.locator("[data-on-your-website=collection]");
    await list.waitFor({ timeout: 30000 });
    await list.scrollIntoViewIfNeeded();
    await shot(page, "collection");
    await list.getByRole("button", { name: "This collection’s page" }).click();
    const open = page.getByRole("button", { name: "Open this collection" });
    await open.waitFor({ timeout: 60000 });
    await page.frameLocator("iframe").first().getByRole("heading", { name: "Staff picks" }).waitFor({ timeout: 60000 });
    await shot(page, "collection-page");
    // Its name is not the shop page's title, so clicking it says where the name is kept.
    await page.frameLocator("iframe").first().getByRole("heading", { name: "Staff picks" }).click();
    await page.locator("[data-kept-in=page-name]").waitFor({ timeout: 15000 });
    if (await page.locator("[data-style-key=catalogHeading]").count()) throw new Error("the shop page's title is offered on a collection's page");
    await shot(page, "collection-title");
    await open.click();
    await page.getByRole("heading", { name: "Staff picks" }).waitFor({ timeout: 15000 });
    // Renamed there, which moves its page too: the designer knows the new name and goes to the new page.
    await page.getByLabel("Name", { exact: true }).fill("Shop favourites");
    await page.getByRole("button", { name: /^Save/ }).first().click();
    await page.getByRole("heading", { name: "Shop favourites" }).waitFor({ timeout: 15000 });
    await page.getByRole("button", { name: /Back to designer/ }).click({ timeout: 15000 });
    // Back on that collection's page, with the part that was open.
    await page.locator("[data-studio-pieces]").waitFor({ timeout: 30000 });
    await page.frameLocator("iframe").first().getByRole("heading", { name: "Shop favourites" }).waitFor({ timeout: 30000 });
    await page.getByRole("button", { name: "Exit" }).click();
    await list.waitFor({ timeout: 15000 });
  });
  await check("a blog post opens on its words from Online store and from its comments, and leads to its comments", "design", async (page) => {
    const posts = page.getByTestId("design-posts");
    await posts.waitFor({ timeout: 60000 });
    await posts.scrollIntoViewIfNeeded();
    await shot(page, "blog-posts");
    if (await page.getByRole("button", { name: "Open How we bind a book in the designer" }).count()) throw new Error("the post is listed among the pages too");
    await posts.getByRole("button", { name: /^Open the post How we bind a book/ }).click();
    const title = page.getByLabel("Post title");
    await title.waitFor({ timeout: 60000 });
    if (await title.inputValue() !== "How we bind a book") throw new Error("another post opened");
    await page.frameLocator("iframe").first().getByRole("heading", { name: "How we bind a book" }).waitFor({ timeout: 60000 });
    const read = page.getByRole("button", { name: "Read the comments" });
    await read.scrollIntoViewIfNeeded();
    await shot(page, "post-words");
    await read.click();
    const comment = page.locator("[data-blog-comment=c1]");
    await comment.waitFor({ timeout: 30000 });
    await comment.scrollIntoViewIfNeeded();
    await shot(page, "blog-comments");
    await page.getByRole("button", { name: /Back to designer/ }).click({ timeout: 15000 });
    await title.waitFor({ timeout: 30000 });
    // A new address typed and not saved: the way back is still the post as it was saved.
    await page.locator("[data-page-row=address]").click();
    await page.getByLabel("Web address", { exact: true }).fill("not-saved");
    await page.locator("[data-page-topic=address]").waitFor();
    await page.locator(".studio-page-top .studio-back-pill, .studio-page-top button").first().click();
    await read.click();
    await page.getByRole("button", { name: "Leave", exact: true }).click();
    await comment.waitFor({ timeout: 30000 });
    await page.getByRole("button", { name: /Back to designer/ }).click({ timeout: 15000 });
    await title.waitFor({ timeout: 30000 });
    await page.getByRole("button", { name: "Exit" }).click();
    await posts.waitFor({ timeout: 15000 });
    await page.goto(`${base}/admin-fixture.html?designer=1&page=reviews`);
    await comment.getByRole("button", { name: /^Open the post/ }).click({ timeout: 60000 });
    await title.waitFor({ timeout: 60000 });
    await page.getByRole("button", { name: "Exit" }).click();
    await comment.waitFor({ timeout: 15000 });
  });
  await check("a menu opens from Online store, its links open what they lead to, and a page and a collection know their menus", "design", async (page) => {
    const menus = page.getByTestId("design-menus");
    await menus.waitFor({ timeout: 60000 });
    await menus.scrollIntoViewIfNeeded();
    await shot(page, "menus-online-store");
    await menus.getByRole("button", { name: "Open Menu at the top in the designer" }).click();
    const add = page.getByRole("button", { name: "Add a link", exact: true });
    await add.waitFor({ timeout: 60000 });
    await shot(page, "menu-links");
    // The shop's own collection can join the menu, and its link opens it.
    await add.click();
    await page.locator("[data-add-piece='collection:col-staff']").click();
    const leads = page.locator("[data-link-leads]");
    await leads.waitFor();
    if (!(await page.locator(".studio-field-picker-summary").innerText()).includes("Staff picks")) throw new Error("the collection's link does not say it leads to Staff picks");
    await shot(page, "menu-link");
    await leads.click();
    await page.getByRole("heading", { name: "Staff picks" }).waitFor({ timeout: 30000 });
    await page.getByRole("button", { name: /Back to designer/ }).click({ timeout: 15000 });
    // Back on that very link.
    await leads.waitFor({ timeout: 30000 });
    if (await page.locator("[data-menu-word]").inputValue() !== "Staff picks") throw new Error("the way back opened another link");
    // A page's own link: from the menu to the page, and from the page back to its link.
    await page.locator(".studio-inspector-top button").first().click();
    await page.locator(".studio-tree-label").filter({ hasText: "About" }).first().click();
    await leads.getByText("Open this page").click();
    await page.locator("[data-page-row=address]").click();
    const mine = page.locator("[data-page-menus]");
    await mine.scrollIntoViewIfNeeded();
    await shot(page, "page-menus");
    await mine.getByRole("button", { name: /Menu at the top/ }).click();
    await leads.getByText("Open this page").waitFor({ timeout: 15000 });
    await page.getByRole("button", { name: "Exit" }).click();
    await menus.waitFor({ timeout: 15000 });
    // The live website has no link to it yet, so the collection offers one.
    await page.goto(`${base}/admin-fixture.html?designer=1&page=collections`);
    await page.getByRole("button", { name: /Staff picks/ }).first().click({ timeout: 60000 });
    const card = page.locator("[data-on-your-website=collection]");
    await card.waitFor({ timeout: 15000 });
    await card.scrollIntoViewIfNeeded();
    await shot(page, "collection-menus");
    await card.getByRole("button", { name: "Put it in the menu at the top" }).click();
    // The collection it came from is offered first, under the owner's own link.
    const offer = page.locator("[data-add-piece]");
    await offer.first().waitFor({ timeout: 60000 });
    if (await offer.nth(1).getAttribute("data-add-piece") !== "collection:col-staff") throw new Error("the collection is not the first link offered");
    await shot(page, "menu-add");
  });
  await check("the top search finds a page, a blog post and a collection by name and opens each", "orders", async (page) => {
    const box = page.getByRole("combobox", { name: /^Search/ }).first();
    const pick = async (words, option) => { await box.fill(words, { timeout: 60000 }); const row = page.getByRole("option", { name: option }).first(); await row.waitFor({ timeout: 15000 }); await shot(page, `search-${words}`); await row.click(); };
    await pick("about", /^About/);
    await page.frameLocator("iframe").first().getByRole("heading", { name: "About" }).first().waitFor({ timeout: 60000 });
    await page.getByRole("button", { name: "Exit" }).click();
    await backAt(page, "orders");
    await pick("bind", /^How we bind a book/);
    await page.getByLabel("Post title").waitFor({ timeout: 60000 });
    await page.getByRole("button", { name: "Exit" }).click();
    await backAt(page, "orders");
    await pick("staff", /^Staff picks/);
    await page.getByRole("heading", { name: "Staff picks" }).waitFor({ timeout: 30000 });
  });
} finally {
  await browser.close();
  if (!listCovers("admin", server)) failed = true;
  await server.close();
}
process.exit(failed ? 1 : 0);
