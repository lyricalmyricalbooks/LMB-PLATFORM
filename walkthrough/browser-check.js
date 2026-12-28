// The walkthrough in a real browser (plan 9.11): starts it on a free port, opens the start page, then every walkthrough
// link on it, as the person that link signs in as, and fails on a page error, a console error, a failed call to the
// web door or a page that never shows its signed-in view. The demo's links (the shop and the stockroom) are left out: they need `npm run demo`, which
// has its own checks. Nothing leaves this computer: requests to any other address are refused (the fonts fall back).
//
//   node walkthrough/browser-check.js        (needs Playwright; CHROMIUM_PATH to use an installed Chromium,
//                                             WALKTHROUGH_SHOTS=<folder> to keep a screenshot of each page)
import { createRequire } from "node:module";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { SETUP_ADMIN_FOLDER, startWalkthrough } from "./server.js";
import { publicAccessibility } from "./publicAccessibility.js";
import { START_SECTIONS } from "./startPage.js";

/** What each page shows once it has loaded as its person: a selector that must become visible. */
export const SIGNED_IN_VIEW = Object.freeze({
  "/control/": "#view-shops",
  "/account/": "#view-shops #shops > *",
  "/account/billing": "main",
  "/signup/": "#details-form",
  // Its Google button waits for the terms tick; the whole path is walked in checkFrontDoor.
  "/join/": "#view-in",
  "/see-your-shop/": "form",
  "/waitlist/": "[data-start]",
  "/help/": "main",
  "/terms/": "main",
  "/trust/": "main",
  "/status/": "#status .parts",
});

async function loadPlaywright() {
  for (const from of [import.meta.url, pathToFileURL(`${process.cwd()}/`).href]) {
    try {
      return createRequire(from)("playwright");
    } catch {
      // Try the next place.
    }
  }
  throw new Error("Playwright isn't installed. Run: npm install --no-save playwright");
}

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

const viewFor = (path) => SIGNED_IN_VIEW[Object.keys(SIGNED_IN_VIEW).filter((key) => path.startsWith(key)).sort((a, b) => b.length - a.length)[0]] ?? "body";

/**
 * The front door end to end (code plan 18.4; design handoff "Colophon platform"), as a new person on a phone with
 * nobody signed in: email, a wrong code then the right one (read from the practice inbox), the three questions and the
 * terms, then "Setting up your store…" until the shop maker has made the store with a trial of both apps. Setup mode is
 * checked for a press still in setup. Returns the problems found.
 */
async function checkFrontDoor(browser, walk, log) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, timezoneId: "America/Toronto" });
  await context.route("**/*", (route) => (route.request().url().startsWith(walk.url) ? route.continue() : route.abort()));
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  // The walkthrough's own strip sits over the buttons at the foot of these screens.
  await context.addInitScript(() => addEventListener("DOMContentLoaded", () => document.head.append(Object.assign(document.createElement("style"), { textContent: "#walkthrough-note { display: none }" }))));
  const errors = [];
  page.on("pageerror", (error) => errors.push(`page error: ${error.message}`));
  const address = "front-door@example.com";
  const step = async (what, work) => {
    if (errors.length) return;
    try { await work(); } catch (error) { errors.push(`${what}: ${error.message.split("\n")[0]}`); }
  };
  const visible = (selector) => page.locator(selector).waitFor({ state: "visible", timeout: 10_000 });
  // Pictures of each screen on a phone and a desktop (WALKTHROUGH_SHOTS=<folder>), and none may scroll sideways.
  const shot = async (name) => {
    for (const [size, viewport] of [["desktop", { width: 1440, height: 900 }], ["phone", { width: 390, height: 844 }]]) {
      await page.setViewportSize(viewport);
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) throw new Error(`${name} scrolls sideways (${size})`);
      if (process.env.WALKTHROUGH_SHOTS) { await page.waitForTimeout(350); await page.screenshot({ path: join(process.env.WALKTHROUGH_SHOTS, `join-${name}-${size}.png`), fullPage: size === "phone" }); }
    }
  };
  try {
    await step("front page", async () => {
      await page.goto(walk.url + "/waitlist/");
      await page.locator("[data-start]").first().waitFor();
      if (!/\$\d/.test(await page.locator("h1").textContent())) throw new Error("the headline lost its price");
      await page.keyboard.press("Tab");
      if (await page.evaluate(() => document.activeElement.className) !== "skip") throw new Error("the first stop isn't Skip to content");
      const menu = page.locator(".menu summary");
      if (await menu.isVisible()) {
        await menu.click();
        await visible(".menu nav");
        await page.keyboard.press("Escape");
        if (await page.locator(".menu nav").isVisible()) throw new Error("the menu stays open after Escape");
      }
    });
    await step("waitlist while sign-up is closed", async () => {
      const closed = async route => {
        const response = await route.fetch();
        await route.fulfill({ response, json: { ...await response.json(), signupOpen: false } });
      };
      await page.route("**/api/plans", closed);
      try {
        await page.goto(walk.url + "/waitlist/");
        await visible("#start-email");
        await page.fill("#start-email", "not an email");
        await page.click("#waitlist button");
        await visible("#start-error");
        await page.fill("#start-email", "later@example.com");
        await page.click("#waitlist button");
        await page.locator("#start-status", { hasText: "on the list" }).waitFor({ timeout: 10_000 });
      } finally {
        await page.unroute("**/api/plans", closed);
      }
    });
    await step("availability before sign-in", async () => {
      const paused = async route => {
        const response = await route.fetch();
        await route.fulfill({ response, json: { ...await response.json(), openingAvailable: false } });
      };
      await page.route("**/api/plans", paused);
      try {
        await page.goto(walk.url + "/join/");
        await visible("#in-sub:text-is('Save your answers now. Your free trial starts when your shop is made.')");
      } finally {
        await page.unroute("**/api/plans", paused);
      }
    });
    await step("the email screen", async () => {
      await page.goto(`${walk.url}/join/`);
      await visible("#email-form");
      await shot("in");
      await page.fill("#email-form input[name=email]", address);
      // Nothing is sent before the terms are ticked, and the page says so.
      await page.click("#email-form button[type=submit]");
      await visible("#agree-error");
      await page.check("#agree");
      await page.click("#country-change");
      await page.selectOption("#country", "CA");
      await page.click("#email-form button[type=submit]");
      await visible("#view-code");
      await shot("code");
    });
    await step("a wrong code", async () => {
      // "Send a new code" waits half a minute after a send, with the wait shown.
      await visible("#code-wait");
      if (await page.locator("#code-again").isVisible()) throw new Error("Send a new code shows before the wait is over");
      await page.fill("#code", "000000");
      await visible("#code-error");
    });
    await step("the right code", async () => {
      const code = walk.world.email.list().filter((m) => m.kind === "sign-in-code" && m.to === address).at(-1)?.data?.code;
      if (!code) throw new Error("no code email in the practice inbox");
      await page.fill("#code", code);
      await visible("#view-ask");
    });
    await step("what they sell, its name, and the shop made at once", async () => {
      const tile = (name) => page.locator(".tile", { hasText: name });
      if (!(await page.locator("#ask-go").isDisabled())) throw new Error("Continue works before anything is picked");
      if (!(await page.locator("header #sign-out").isVisible())) throw new Error("Sign out isn't in the header");
      await tile("Clothing").click();
      await tile("Books and prints").click();
      if (!(await page.isChecked("#books-tick"))) throw new Error("Books and prints doesn't start with the book tools");
      await tile("Something else").click();
      await page.fill("#other", "Candles");
      await shot("ask");
      // An old shop's products come along; one left unticked stays behind.
      await page.click("#to-bring");
      await visible("#view-bring");
      await shot("bring");
      await page.fill("#old", "hollowandpine.example");
      await page.click("#bring-go");
      await visible("#view-found");
      const rows = page.locator("#found-list label");
      const found = await rows.count();
      if (found < 5) throw new Error(`only ${found} products found`);
      await rows.first().click();
      await shot("found");
      await page.click("#found-go");
      await visible("#view-name");
      if (!(await page.locator("#coming").textContent()).startsWith(`${found - 1} products`)) throw new Error("the name step doesn't say what comes along");
      if (!(await page.locator("#name-go").isDisabled())) throw new Error("Go to my shop works with no name");
      await page.fill("#name", "Front Door Press");
      await shot("name");
      await page.waitForTimeout(1500);
      // The second device has no cookies or local storage from the first one.
      const second = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      try {
        await second.route("**/*", route => route.request().url().startsWith(walk.url) ? route.continue() : route.abort());
        const desktop = await second.newPage();
        await desktop.goto(walk.url + "/join/?as=" + encodeURIComponent(address));
        await desktop.locator("#view-name").waitFor({ timeout: 8000 });
        if (await desktop.inputValue("#name") !== "Front Door Press") throw new Error("Setup did not resume on the second device");
        if (await desktop.isChecked("#agree")) throw new Error("Consent travelled with the draft");
        // Without the terms ticked, nothing is made.
        await desktop.click("#name-go");
        await desktop.locator("#agree-error").waitFor({ timeout: 5000 });
        await desktop.locator("#view-name [data-to=ask]").click();
        if ((await desktop.locator(".tile[aria-pressed=true]").count()) !== 3 || await desktop.inputValue("#other") !== "Candles") throw new Error("the picks did not resume on the second device");
      } finally {
        await second.close();
      }
      await page.click("#name-go");
      await visible("#view-making");
      await shot("making");
      const [made] = await walk.world.frontDoorStores.presses.listByOwner(`uid-${address}`);
      // The shop maker runs in the walkthrough: once it is made, the page goes in by itself.
      const want = (await walk.world.stores.signups.get(made.shopId))?.openUrl || `https://${made.shopId}`;
      await page.route(`${want}**`, (route) => route.fulfill({ contentType: "text/html", body: "<p>the admin</p>" }));
      await page.waitForURL((url) => !url.pathname.startsWith("/join"), { timeout: 25_000 });
      await page.unroute(`${want}**`);
      const [saved] = await walk.world.frontDoorStores.presses.listByOwner(`uid-${address}`);
      if (saved?.status !== "open" || saved?.plan !== "both" || saved?.pressName !== "Front Door Press" || saved?.sells !== "books" || saved?.kinds !== "clothing,books,other" || saved?.otherSells !== "Candles" || saved?.country !== "CA") throw new Error(`saved ${JSON.stringify(saved)}`);
      // Nothing picks a look at sign-up: it is chosen on the new shop's Home (25 November 2026, Julian).
      if (saved?.look) throw new Error(`sign-up picked a look for the shop: ${saved.look}`);
      const row = await walk.world.stores.signups.get(saved.shopId);
      if (!row?.trialStartedAt || row?.plan !== "both") throw new Error(`the trial didn't start with both apps: ${JSON.stringify(row)}`);
    });

    await step("Email me a sign-in code from a shop's admin comes back here and goes straight into that admin (move 3)", async () => {
      const [saved] = await walk.world.frontDoorStores.presses.listByOwner(`uid-${address}`);
      const want = (await walk.world.stores.signups.get(saved.shopId))?.openUrl;
      if (!want) throw new Error("the shop has no way in yet");
      // The made-up shop's admin isn't served here: answer for it, so the check sees where the page went.
      await page.route(`${want}**`, (route) => route.fulfill({ contentType: "text/html", body: "<p>the admin</p>" }));
      await page.goto(`${walk.url}/join/?open=${saved.shopId}`);
      await page.waitForURL((url) => url.href.startsWith(want), { timeout: 10_000 });
      await page.unroute(`${want}**`);
    });
    await step("setup mode, for a press that set up before stores were made at sign-up (code plan 18.6)", async () => {
      const built = existsSync(join(ROOT, SETUP_ADMIN_FOLDER, "setup.html"));
      if (!built) {
        if (process.env.SETUP_ADMIN_REQUIRED) throw new Error("setup mode isn't built (cd apps/shop && pnpm run build:setup)");
        log("  (setup mode isn't built here, so its part of the front door check is left out)");
        return;
      }
      const presses = walk.world.frontDoorStores.presses;
      const [first] = await presses.listByOwner(`uid-${address}`);
      const pressId = "press-in-setup";
      // A press that set up before stores were made at sign-up has no look yet (the sign-up answers now carry one, PR #1042).
      await presses.create(pressId, { ...first, pressId, status: "setup", pressName: "Front Door Press", plan: "shop", country: "", shopId: "", shopStatus: "", openUrl: "", look: "", createdAt: "2099-01-01T00:00:00.000Z" });
      const record = () => presses.get(pressId);
      await page.goto(`${walk.url}/app/?press=${pressId}`);
      await visible(".rp-page-title");
      const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
      if (!(await page.locator(".rp-page-title").textContent())?.includes("Front Door Press")) throw new Error("the setup guide doesn't greet the press by name");
      if (!(await fits())) throw new Error("the setup guide scrolls sideways on a phone");
      // A page that needs the shop is an empty page offering Create my shop.
      await page.evaluate(() => { location.hash = "orders"; });
      await page.locator("text=Nothing here yet").first().waitFor({ state: "visible", timeout: 10_000 });
      // Settings › General saves to the setup record.
      await page.evaluate(() => { location.hash = "settings/general"; });
      await page.locator("form select").nth(1).selectOption("CA");
      await page.click("form button[type=submit]");
      for (let i = 0; i < 50; i += 1) {
        if ((await record())?.country === "CA") break;
        if (i === 49) throw new Error("General didn't save the country");
        await page.waitForTimeout(100);
      }
      // Your web address: a domain the press already has is kept, with where it was bought.
      await page.locator("[role=radio]", { hasText: "I already have a domain" }).click();
      await page.fill("input[placeholder='yourpress.com']", "mothpress.example");
      await page.locator("button", { hasText: "Use this domain" }).click();
      await page.locator("text=you press Allow there once").waitFor({ state: "visible", timeout: 10_000 });
      const kept = await record();
      if (kept?.domain !== "mothpress.example" || kept?.domainSeller !== "GoDaddy") throw new Error(`the domain wasn't kept: ${JSON.stringify([kept?.domain, kept?.domainSeller])}`);
      if (!(await fits())) throw new Error("Your web address scrolls sideways on a phone");
      // Design opens on Choose your website (every website as a picture): one opens on its own page, with the sample
      // shop working in it, and Use this website saves it.
      await page.evaluate(() => { location.hash = "settings/designer"; });
      await page.locator("ul[aria-label='All websites'] [data-open-website]").first().click();
      await page.getByRole("button", { name: "Use this website" }).click();
      await page.locator("text=Your website:").waitFor({ state: "visible", timeout: 10_000 });
      if (!(await record())?.look) throw new Error("the chosen website wasn't saved");
      if (!(await fits())) throw new Error("Design scrolls sideways on a phone");
      // Settings › Payments says cards go through the shop's own Stripe account.
      await page.evaluate(() => { location.hash = "settings/payments"; });
      await page.locator("text=Paid straight into your own Stripe account.").waitFor({ state: "visible", timeout: 10_000 });
      if (!(await fits())) throw new Error("Payments scrolls sideways on a phone");
      // Books previews a product file and keeps it for the shop, sent through the upload link (18.7).
      await page.evaluate(() => { location.hash = "catalog"; });
      await page.locator("input[type=file]").setInputFiles({ name: "my-zines.csv", mimeType: "text/csv", buffer: Buffer.from("Title,Price,Stock\nMoth Zine,8,20\nNight Zine,6,12\n") });
      await page.locator("ol[aria-label='Import preview'] li").nth(1).waitFor({ state: "visible", timeout: 10_000 });
      if (!(await fits())) throw new Error("the Books preview scrolls sideways on a phone");
      await page.locator("button", { hasText: /^Keep 2 .* for my shop$/ }).click();
      await page.locator("text=Kept for your shop").waitFor({ state: "visible", timeout: 10_000 });
      const withFile = await record();
      if (withFile?.stagedImport?.rows !== 2 || !walk.world.stagedFiles.files.has(withFile.stagedImportPath)) throw new Error("the product file wasn't kept");
    });
    await step("the picker for two presses: one in setup gets the questions again", async () => {
      const presses = walk.world.frontDoorStores.presses;
      const [first] = await presses.listByOwner(`uid-${address}`);
      await presses.create("press-second-one", { ...first, pressId: "press-second-one", status: "setup", pressName: "", sells: "", shopId: "", openUrl: "", createdAt: "2099-02-01T00:00:00.000Z" });
      await page.goto(`${walk.url}/join/`);
      await visible("#view-pick");
      await shot("pick");
      await page.locator("#pick-list button", { hasText: "Not named yet" }).click();
      await visible("main[data-at=ask], main[data-at=name]");
    });
    await step("a country that isn't open yet keeps its place on a calm page, not an error", async () => {
      if (await page.isVisible("#view-ask")) await page.click("#ask-skip");
      await page.fill("#name", "Later Press");
      await page.check("#agree");
      if (!(await page.isVisible("#country"))) await page.click("#country-change");
      await page.selectOption("#country", "GB");
      await page.click("#name-go");
      await visible("#view-later");
      if (!(await page.locator("#later-country").textContent())?.includes("United Kingdom")) throw new Error("the page doesn't name the country");
      if (await page.locator("#name-error").isVisible()) throw new Error("an error shows too");
      await shot("later");
      await page.click("#later-change");
      await visible("#view-name");
    });
    await step("Create my shop starts the plan and queues the shop (code plan 18.8)", async () => {
      if (!existsSync(join(ROOT, SETUP_ADMIN_FOLDER, "setup.html"))) return;
      const presses = walk.world.frontDoorStores.presses;
      const [first] = await presses.listByOwner(`uid-${address}`);
      await presses.create("press-opens-now", { ...first, pressId: "press-opens-now", status: "setup", pressName: "Opening Press", plan: "shop", country: "CA", shopId: "", openUrl: "", stagedImport: null, stagedImportPath: "" });
      await page.goto(`${walk.url}/app/?press=press-opens-now#settings/plan`);
      const open = page.locator("main button", { hasText: /^Create my shop$/ });
      await open.waitFor({ state: "visible", timeout: 10_000 });
      if (!(await open.isDisabled())) throw new Error("Create my shop works before the terms are ticked");
      await page.locator("main input[type=checkbox]").check();
      await open.click();
      await page.locator("text=Your shop is being made").waitFor({ state: "visible", timeout: 10_000 });
      const opened = await presses.get("press-opens-now");
      const queued = opened?.shopId ? await walk.world.stores.signups.get(opened.shopId) : null;
      if (opened?.status !== "opening" || queued?.pressId !== "press-opens-now") throw new Error(`the shop wasn't queued: ${JSON.stringify({ opened, queued })}`);
    });
  } finally {
    await context.close();
  }
  log(`${errors.length ? "✗" : "✓"} The front door, end to end on a phone (/join/)${errors.length ? `\n    ${errors.join("\n    ")}` : ""}`);
  return errors.map((error) => `/join/ flow: ${error}`);
}

/**
 * The new sign-up (join/start.js, the control room's "New way to start a shop"), the way a new person meets it once it is
 * on: signing in, what they sell, their old shop's products, a name, and their shop made. Then the making screen's moments
 * on a preview that makes nothing. Pictures of each screen on both sizes with WALKTHROUGH_SHOTS (new-start-*.png).
 */
async function checkNewStart(browser, walk, log) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: "reduce", timezoneId: "America/Toronto" });
  await context.route("**/*", (route) => (route.request().url().startsWith(walk.url) ? route.continue() : route.abort()));
  await context.route("**/api/plans", async (route) => { const response = await route.fetch(); await route.fulfill({ response, json: { ...await response.json(), newStart: true } }); });
  await context.addInitScript(() => addEventListener("DOMContentLoaded", () => document.head.append(Object.assign(document.createElement("style"), { textContent: "#walkthrough-note { display: none }" }))));
  const page = await context.newPage(), errors = [], address = "new-start@example.com";
  page.setDefaultTimeout(10_000);
  page.on("pageerror", (error) => errors.push(`page error: ${error.message}`));
  const visible = (selector) => page.locator(selector).first().waitFor({ state: "visible" });
  let last = "the first screen";
  const shot = async (name) => {
    last = name;
    for (const [size, viewport] of [["computer", { width: 1440, height: 900 }], ["phone", { width: 390, height: 844 }]]) {
      await page.setViewportSize(viewport);
      await page.waitForTimeout(400);
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) errors.push(`${name} scrolls sideways (${size})`);
      if (process.env.WALKTHROUGH_SHOTS) await page.screenshot({ path: join(process.env.WALKTHROUGH_SHOTS, `new-start-${name}-${size}.jpg`), type: "jpeg", quality: 60, fullPage: size === "phone" });
    }
  };
  const tile = (name) => page.locator(".tile", { hasText: name });
  try {
    await page.goto(`${walk.url}/join/`);
    await visible("#in-again");
    await shot("01-sign-in");
    await page.fill("#email-form input[name=email]", address);
    // The terms wait for the name step: nothing is asked here but an address.
    if (await page.locator("#agree").isVisible()) throw new Error("the terms show before anything has been answered");
    await page.click("#email-form button[type=submit]");
    await visible("#view-code");
    await shot("02-code");
    await page.fill("#code", walk.world.email.list().filter((m) => m.kind === "sign-in-code" && m.to === address).at(-1)?.data?.code ?? "");
    await visible("#view-ask");
    if (await page.locator("#to-bring").isVisible()) throw new Error("today's link to an old shop shows beside the new one");
    await shot("03-ask-nothing-picked");
    await tile("Home").first().click();
    await shot("04-ask-home");
    await page.click("#to-bring-new");
    await visible("#view-bring");
    await shot("05-old-shop");
    await page.fill("#old", "hollowandpine.example");
    await page.click("#bring-go");
    await visible("#view-found");
    await shot("06-found");
    await page.click("#found-go");
    await visible("#view-name");
    await page.fill("#name", "Fern & Kiln");
    await shot("07-name");
    const name = await page.locator("#name-go").textContent();
    if (name.trim() !== "Make my shop") throw new Error(`the last button says ${name}`);
    await page.click("#name-go");
    await visible("#agree-error");
    await shot("07-name-terms");
    await page.check("#agree");
    if (!(await page.locator("#country").isVisible())) await page.click("#country-change");
    await page.selectOption("#country", "CA");
    await page.click("#name-go");
    await visible("#view-making");
    const [made] = await walk.world.frontDoorStores.presses.listByOwner(`uid-${address}`);
    const want = (await walk.world.stores.signups.get(made.shopId))?.openUrl || `https://${made.shopId}`;
    await page.route(`${want}**`, (route) => route.fulfill({ contentType: "text/html", body: "<p>the admin</p>" }));
    await page.waitForURL((url) => !url.pathname.startsWith("/join"), { timeout: 25_000 });
    await page.unroute(`${want}**`);
    const [saved] = await walk.world.frontDoorStores.presses.listByOwner(`uid-${address}`);
    if (saved?.status !== "open" || saved?.pressName !== "Fern & Kiln" || !saved?.look) throw new Error(`the shop isn't as asked: ${JSON.stringify(saved)}`);
    // The making screen, which the made-up shop maker leaves too quickly to look at.
    for (const [how, name, wait] of [["hold", "08-making-started", 2200], ["hold", "09-making-nearly", 7000], ["slow", "10-making-slow", 500]]) {
      await page.goto(`${walk.url}/join/?preview=demo-press&start=new&making=${how}`);
      await visible("#view-ask:visible, #view-in:visible");
      if (await page.locator("#view-in").isVisible()) { await page.fill("#email-form input[name=email]", address); await page.click("#email-form button[type=submit]"); if (await page.locator("#view-code").isVisible().catch(() => false)) await page.fill("#code", "123456"); }
      await visible("#view-ask");
      await tile("Home").first().click();
      await page.click("#ask-go");
      await visible("#view-name");
      await page.fill("#name", "Fern & Kiln");
      if (await page.locator("#agree").isVisible()) await page.check("#agree");
      await page.click("#name-go");
      await visible("#view-making");
      await page.waitForTimeout(wait);
      await shot(name);
    }
    await page.goto(`${walk.url}/join/?lang=fr&preview=demo-press&start=new`);
    await visible("#view-ask");
    await shot("11-french");
  } catch (error) { errors.push(`after ${last}: ${error.message.split("\n")[0]}`); await shot("STOPPED").catch(() => {}); } finally { await context.close(); }
  log(`${errors.length ? "✗" : "✓"} The new way to start a shop, sign-up to a made shop${errors.length ? `\n    ${errors.join("\n    ")}` : ""}`);
  return errors.map((error) => `/join/ new start: ${error}`);
}

/** See your own shop: the Websites page's box, the made-up shop's things, and Keep this shop into sign-up, on a phone. */
async function checkOwnShop(browser, walk, log) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.setDefaultTimeout(20_000);
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/*", (route) => route.request().url().startsWith(walk.url) ? route.continue() : route.abort());
  try {
    await page.goto(walk.url + "/websites");
    await page.fill("#see-address", "hollowandpine.example");
    await page.press("#see-address", "Enter");
    await page.waitForSelector(".sy-show");
    const kept = await page.evaluate(() => JSON.parse(localStorage.getItem("colophon-shop-look")));
    if (kept.name !== "Hollow & Pine" || kept.products.length < 5) throw new Error("the made-up shop wasn't read");
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error("too wide for a phone");
    await page.click("a[href*='keep=1'], button:has-text('Keep this shop')");
    await page.waitForURL("**/join/**");
    await page.waitForSelector(".fd-kept", { state: "attached" });
    // A shop with products but no photos is asked for a photo first, and keeps its products.
    await page.goto(walk.url + "/websites");
    await page.fill("#see-address", "plainshelf.example");
    await page.press("#see-address", "Enter");
    await page.waitForSelector("h1:has-text('Add a photo or two')");
    await page.click("button:has-text('Show me')");
    await page.waitForSelector(".sy-show");
    const plain = await page.evaluate(() => JSON.parse(localStorage.getItem("colophon-shop-look")));
    if (plain.name !== "Plain Shelf" || plain.products.length !== 3) throw new Error("the shop without photos lost its name or products");
  } catch (error) { errors.push(error.message.split("\n")[0]); } finally { await page.close(); }
  log(`${errors.length ? "✗" : "✓"} See your own shop, from the Websites page to sign-up${errors.length ? `\n    ${errors.join("\n    ")}` : ""}`);
  return errors.map((error) => `/see-your-shop/ flow: ${error}`);
}

async function checkAccount(browser, walk, log) {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
  const errors = [];
  page.setDefaultTimeout(5000);
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/*", (route) => route.request().url().startsWith(walk.url) ? route.continue() : route.abort());
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  try {
    await page.goto(walk.url + "/account/");
    await page.waitForSelector("#view-signin");
    await page.goto(walk.url + "/account/?as=long-address-for-the-account-board@example.com");
    await page.waitForSelector(".welcome .shopfront");
    check(!await page.isVisible("#another") && !await page.isVisible("#attention"), "unexpected empty account actions");
    check(await page.locator(".welcome a").getAttribute("href") === "../join/", "first shop must resume setup");
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "mobile account overflow");
    await page.click(".profile-menu summary");
    await page.keyboard.press("Escape");
    check(!await page.isVisible(".profile-menu a"), "account menu did not close");
    await page.click(".identity");
    await page.waitForSelector("#view-account");
    await page.click("#open-delete");
    await page.waitForSelector("#view-delete");
    check(await page.isDisabled("#delete-submit"), "delete must require confirmation");
    await page.click("#delete-back");
    await page.click("#account-recovery");
    await page.waitForSelector("#view-recovery");
    await page.click("#recovery-back");
    await page.click("#account-logout");
    await page.waitForSelector("#view-signin");
    await page.goto(walk.url + "/account/?as=admin@example.com#account");
    await page.waitForSelector("#view-account");
    check(await page.isDisabled("#account-security"), "two-step already enabled");

    await page.setViewportSize({ width: 1280, height: 850 });
    await page.route("**/api/recovery/mine", (route) => route.abort(), { times: 1 });
    await page.goto(walk.url + "/account/?as=owner@example.com");
    await page.waitForSelector("#recovery-alerts button");
    check(await page.isVisible(".cp-shop") && await page.isVisible("#another"), "alert failure blocked shops");
    await page.click("#recovery-alerts button");
    await page.waitForSelector("#recovery-alerts button", { state: "detached" });
    const shop = page.locator(".cp-shop").first();
    await page.setViewportSize({ width: 320, height: 800 });
    await page.waitForSelector("#day-cards .day-tile");
    const orders = await page.getAttribute("#day-actions a:first-child", "href");
    const studio = await page.getAttribute('#day-actions a[href$="#designer"]', "href");
    check(orders.endsWith("/#orders") && orders.split("#")[0] === studio.split("#")[0], "daily shortcuts lost the selected shop");
    await page.keyboard.press("Control+k");
    check(await page.locator("#task-query").evaluate(el => el === document.activeElement), "task keyboard shortcut failed");
    await page.fill("#task-query", "Stockroom");
    const stockMatches = await page.locator("#task-results strong").allTextContents();
    check(stockMatches.length > 0 && stockMatches.every(label => label === "Stockroom"), "unrelated Stockroom matches");
    await page.fill("#task-query", "switch");
    await page.press("#task-query", "ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await page.waitForSelector("#day-cards .day-tile");
    const picked = await page.locator("#day-shop").evaluate(el => el.selectedOptions[0].textContent);
    await page.fill("#task-query", "Studio");
    check(await page.locator("#task-results small").first().textContent() === picked, "selected shop was not first");
    await page.selectOption("#day-shop", { index: 0 });
    await page.waitForSelector("#day-cards .day-tile");
    await page.fill("#task-query", "absent-task-12345");
    check(await page.locator("#task-results button").count() === 0, "unexpected search match");
    await page.click("#task-clear");
    await page.fill("#task-query", "factures");
    await page.press("#task-query", "ArrowDown");
    check(await page.locator("#task-results button:first-child").first().evaluate(el => el === document.activeElement), "keyboard search failed");
    const selectedBusiness = await page.inputValue("#day-shop");
    await page.route("**/api/accounts/today", route => route.abort(), { times: 1 });
    await page.click("#owner-queue summary");
    await page.waitForSelector("#queue-list article div button");
    await page.waitForSelector("#queue-refresh:enabled");
    check(await page.locator("#queue-list article").count() >= 2, "missing shop in work list");
    check(await page.locator("#queue-list article div button").count() === 1, "report failure spread to other shops");
    await page.click("#queue-list article div button");
    await page.waitForSelector("#queue-list article div button", { state: "detached" });
    check(await page.inputValue("#day-shop") === selectedBusiness, "queue changed the selected business");
    await page.click("#owner-queue summary");
    const selectedName = await page.locator("#day-shop").evaluate(el => el.selectedOptions[0].textContent);
    await page.selectOption("#task-scope", selectedBusiness);
    await page.selectOption("#task-mode", "all");
    await page.fill("#task-query", "");
    const actions = await page.locator("#task-results small").allTextContents();
    check(actions.length > 0 && actions.every(name => name === selectedName), "actions escaped the selected business");
    await page.locator("#task-results .task-star").first().click();
    await page.selectOption("#task-mode", "saved");
    check(await page.locator("#task-results .task-star[aria-pressed=true]").count() === 1, "favourite not available");
    await page.locator("#task-results .task-star").first().click();
    check(await page.locator("#task-results button").count() === 0, "removed favourite still available");
    await page.selectOption("#task-mode", "recent");
    await page.selectOption("#task-scope", "");
    await page.fill("#task-query", "équipe");
    const teamResult = page.locator("#task-results button").first();
    check((await teamResult.innerText()).includes(await shop.locator("h3").innerText()), "task lost its shop");
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "mobile search overflow");
    await teamResult.click();
    await page.waitForSelector("#view-team");
    await page.click("#back");
    await page.waitForSelector("#task-results button");
    check((await page.innerText("#task-summary")).includes("Recently"), "missing recent action");
    await page.setViewportSize({ width: 1280, height: 850 });
    await shop.getByText("Billing", { exact: true }).click();
    await page.waitForSelector("#view-billing");
    const id = new URL(page.url()).searchParams.get("shop");
    await page.click("#nav-in > a:last-of-type");
    await page.waitForSelector("#view-help");
    check(id && await page.inputValue("#help-shop") === id, "billing lost its shop in help");
    await page.waitForSelector("#tickets .card");
    await page.locator("#tickets [data-ticket-mail]").first().click();
    await page.waitForSelector("#tickets [data-ticket-mail] + [role=status] p");
    await page.click('#nav-in > a[href="#account"]');
    await page.waitForSelector("#view-account");
    await page.goBack();
    await page.waitForSelector("#view-help");
    await page.goForward();
    await page.waitForSelector("#view-account");
    await page.goto(walk.url + "/account/?as=owner@example.com&supportLanguage=fr#get-help");
    await page.waitForSelector('#help-form[lang="fr-CA"]');
    check(await page.inputValue("#reply-language") === "fr", "lost French support preference");
    check((await page.getAttribute("#view-help #support-help-link", "href")).includes("/fr/help/"), "lost French help link");
    await page.fill("#help-form input", "Aide pour la livraison");
    await page.fill("#help-form textarea", "Comment ajouter une région de livraison?");
    const sent = page.waitForRequest(r => r.url().endsWith("/api/support/open"));
    await page.click("#help-form button");
    check((await sent).postDataJSON().language === "fr", "missing support language");
    await page.locator("#tickets").getByText("Aide pour la livraison", { exact: true }).first().waitFor();
    await page.selectOption("#reply-language", "en");
    await page.waitForSelector('#help-form[lang="en"]');
  } catch (error) {
    errors.push(error.message);
  } finally {
    await page.close();
  }
  log((errors.length ? "✗" : "✓") + " Account navigation, security, billing and support");
  for (const error of errors) log("    " + error);
  return errors.map((error) => "Account: " + error);
}

/** The control room when an answer fails, comes late or is typed over: what you see is always what you picked, and what you typed stays. */
async function checkRoom(browser, walk, log) {
  const problems = [];
  const FAILED = "Made-up trouble. Try again.";
  const room = async (name, place, work) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await context.route("**/*", (route) => (route.request().url().startsWith(walk.url) ? route.continue() : route.abort()));
    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(`page error: ${error.message}`));
    // when(path, body => { fail } | { wait } | { json } | undefined): how one of the room's calls answers this time.
    const when = (path, answer) => page.route((url) => url.pathname === `/api/control/${path}`, async (route) => {
      const said = answer(route.request().postDataJSON() ?? {}, route.request().method());
      if (said?.wait) await new Promise((done) => { setTimeout(done, said.wait); });
      if (said?.fail) return route.fulfill({ status: 500, json: { ok: false, message: FAILED } });
      return (said?.json ? route.fulfill({ json: said.json }) : route.fallback()).catch(() => {});
    });
    const settled = () => page.waitForFunction(() => !["", "Loading…"].includes(document.querySelector("#shop-count").textContent) && document.querySelector("#status").textContent.trim() !== "Loading…");
    const said = (words) => page.locator("#status", { hasText: words }).waitFor();
    const expect = (ok, words) => { if (!ok) errors.push(words); };
    try {
      await work({ page, when, said, expect, settled, open: () => page.goto(`${walk.url}/control/#${place}`) });
    } catch (error) { errors.push(error.message.split("\n")[0]); }
    log(`${errors.length ? "✗" : "✓"} Control room: ${name}${errors.length ? `\n    ${errors.join("\n    ")}` : ""}`);
    problems.push(...errors.map((error) => `control room, ${name}: ${error}`));
    await context.close();
  };

  await room("one failed answer leaves the rest of the room filled in", "support", async ({ page, when, open }) => {
    when("test-shop", () => ({ fail: true }));
    await open();
    await page.locator("#tickets .cr-mail-row").first().waitFor();
  });
  await room("a slow list never lands on the one picked after it", "repairs", async ({ page, when, open, expect }) => {
    await open();
    await page.locator("#repairs h2", { hasText: "to repair" }).waitFor();
    when("repairs", ({ status }) => (status === "fixed" ? { wait: 900 } : undefined));
    await page.locator("#repair-picks").getByRole("button", { name: "Repaired" }).click();
    await page.locator("#repair-picks").getByRole("button", { name: "To repair" }).click();
    await page.waitForTimeout(1500);
    expect(/to repair/.test(await page.locator("#repairs h2").first().textContent()), "To repair showed the repaired ones");
  });
  await room("saved answers that couldn't be read are never written over", "support", async ({ page, when, open, said, expect }) => {
    let written = false;
    when("saved-replies", (_, method) => { if (method === "POST") written = true; return { fail: true }; });
    await open();
    await page.locator("#tickets summary", { hasText: "Saved answers" }).click();
    await page.locator("#tickets").getByText("Save an answer").click();
    await said(FAILED);
    expect(!written && !(await page.locator(".rp-dialog-root").count()), "the list opened empty, ready to replace the saved ones");
  });
  await room("tags that couldn't be read are never written over", "shops", async ({ page, when, open, settled, said, expect }) => {
    let written = false;
    when("notes", ({ shopId }) => (shopId ? undefined : { fail: true }));
    when("tags", () => { written = true; return { fail: true }; });
    await open();
    await settled();
    await page.locator("#shop-view [data-view]:not([data-view=grid])").first().click();
    await page.locator("#shops tbody input[type=checkbox]").first().check();
    await page.locator("#bulk-bar").getByRole("button", { name: /tag/i }).click();
    await page.locator(".cr-ask input").fill("market");
    await page.locator(".cr-ask").getByRole("button", { name: "Add tag" }).click();
    await said(FAILED);
    expect(!written, "the shop's own tags were replaced");
  });
  await room("an invite that failed keeps the address, and the button works again", "signups", async ({ page, when, open, settled, said, expect }) => {
    await open();
    await settled();
    let fail = true;
    when("invite", ({ email }) => (fail ? { fail } : { json: { ok: true, email, sent: true } }));
    const send = page.locator("#invite-form button");
    await page.locator("#invite-form [name=email]").fill("new@press.example");
    await send.click();
    await said(FAILED);
    expect(await page.locator("#invite-form [name=email]").inputValue() === "new@press.example", "the address was lost");
    fail = false;
    await send.click();
    await said("Invite sent");
    await page.waitForTimeout(200);
    expect(await send.isEnabled(), "a second person can't be invited");
  });
  await room("a privacy breach is written down once, however often the button is pressed", "breaches", async ({ page, when, open, settled, expect }) => {
    await open();
    await settled();
    let times = 0;
    when("breaches/record", () => { times += 1; return { wait: 500, fail: true }; });
    await page.locator("#breach-form [name=foundOn]").fill("2026-12-20");
    await page.locator("#breach-form [name=what]").fill("A made-up entry");
    await page.locator("#breach-form [name=people]").fill("2");
    await page.locator("#breach-form [type=submit]").dblclick();
    await page.waitForTimeout(900);
    expect(times === 1, `sent ${times} times`);
    expect(await page.locator("#breach-form [type=submit]").isEnabled(), "the button stayed off after the failure");
  });
  await room("saving a shop's tags keeps the note being typed", "shop/moth-press", async ({ page, open, said, expect }) => {
    await open();
    const note = page.getByPlaceholder(/Something to remember/);
    await note.fill("Called on Tuesday");
    await page.getByRole("button", { name: "Save tags" }).click();
    await said("tags");
    await page.waitForTimeout(500);
    expect(await note.inputValue() === "Called on Tuesday", "the typed note was lost");
  });
  await room("a pick-list at the end of a row leaves room for the row's words", "shop/moth-press", async ({ page, open, expect }) => {
    await open();
    await page.locator("#shop-page").getByText("Setup", { exact: true }).click();
    const wide = await page.locator("#shop-page .cr-row-line:has(> .cr-row-pick) .cr-row-words").evaluate((node) => node.getBoundingClientRect().width);
    expect(wide > 80, `the words are ${wide} pixels wide`);
  });
  await room("every test shop's sample products go back after a yes", "test-lab", async ({ page, when, open, said }) => {
    when("test-shop/reset", () => ({ json: { ok: true } }));
    await open();
    await page.locator("#test-lab-reset-all").click();
    await page.getByRole("button", { name: "Start them again" }).click();
    await said("back as they started");
  });
  await room("a filter shows as many shops as it says, and a version shows its shops", "shops", async ({ page, open, settled, expect }) => {
    await open();
    await settled();
    await page.waitForTimeout(1500);
    await page.locator("#more-filters-btn").click();
    await page.getByRole("button", { name: "Custom domains" }).click();
    const shown = () => page.locator("#summary").textContent();
    await page.locator("[data-chip=all]").click();
    expect(!/Showing/.test(await shown()), "All still hid shops behind a saved view");
    await page.locator("[data-chip=look]").click();
    const says = await page.locator("[data-chip=look] .cr-chip-n").textContent();
    expect((await shown()).startsWith(`Showing ${says} of`), `Needs attention said ${says}, then: ${await shown()}`);
    await page.locator("[data-chip=all]").click();
    await page.evaluate(() => { location.hash = "updates"; });
    await page.locator("#fleet-release .cr-row-open").first().click();
    expect(await page.locator("#shops", { hasText: "No shop matches" }).count() === 0, "pressing a version found no shop");
  });
  await room("the keyboard stays in an open panel and Escape closes it; Back takes a question with it", "ideas", async ({ page, open, expect }) => {
    await open();
    await page.locator("[data-page=ideas] .cr-row-open").first().click();
    const panel = page.locator(".rp-dialog-root");
    const stops = await panel.locator("a[href], button, input, select, textarea, summary").count();
    for (let i = 0; i < stops + 2; i += 1) await page.keyboard.press("Tab");
    expect(await panel.evaluate((node) => node.contains(document.activeElement)), "Tab left the panel");
    await page.keyboard.press("Escape");
    expect(await panel.count() === 0, "Escape left the panel open");
    await page.evaluate(() => { location.hash = "shops"; });
    await page.locator("[data-page=shops] [data-invite]").click();
    await page.locator(".cr-ask").waitFor();
    await page.goBack();
    await page.waitForTimeout(200);
    expect(await page.locator(".cr-ask").count() === 0, "the question stayed over another page");
  });
  return problems;
}

export async function checkWalkthrough({ log = console.log, shots = process.env.WALKTHROUGH_SHOTS } = {}) {
  const { chromium } = await loadPlaywright();
  if (shots) mkdirSync(shots, { recursive: true });
  const walk = await startWalkthrough({ sweepEveryMs: 50 });
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const problems = [];
  try {
    const context = await browser.newContext();
    await context.route("**/*", (route) => (route.request().url().startsWith(walk.url) ? route.continue() : route.abort()));
    const links = [{ name: "Start page", href: "/" }, ...START_SECTIONS.flatMap((section) => section.links).filter((item) => !item.demo)];
    const seen = new Set();
    for (const item of links) {
      const path = item.href.replace(/#.*/, "");
      if (seen.has(path)) continue;
      seen.add(path);
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (error) => errors.push(`page error: ${error.message}`));
      page.on("console", (message) => {
        // A refused outside address (fonts, the QR code library) is expected here.
        if (message.type() === "error" && !/net::ERR_FAILED|Failed to load resource/.test(message.text())) errors.push(`console: ${message.text()}`);
      });
      // Every call to the platform's web door must succeed: a page can hide a failed panel behind a quiet message.
      page.on("response", (answer) => {
        if (answer.url().startsWith(`${walk.url}/api/`) && answer.status() >= 400) errors.push(`${answer.request().method()} ${answer.url().slice(walk.url.length)} answered ${answer.status()} as ${(answer.request().headers().authorization ?? "").slice(7, 90)}`);
      });
      const response = await page.goto(`${walk.url}${path}`, { waitUntil: "load" });
      if (!response || response.status() !== 200) errors.push(`answered ${response?.status()}`);
      // Pages still showing a sign-in button once they've settled sign in as their person.
      await page.waitForTimeout(500);
      const signIn = page.locator("button", { hasText: /Continue with Google|Sign in with Google/ }).first();
      if (await signIn.isVisible().catch(() => false)) await signIn.click({ timeout: 2000 }).catch(() => {});
      try {
        await page.locator(viewFor(path)).first().waitFor({ state: "visible", timeout: 10_000 });
      } catch {
        errors.push(`never showed ${viewFor(path)}`);
      }
      if (path.startsWith("/signup/") && !errors.length) {
        const name = page.locator("#details-form [name=pressName]");
        const address = page.locator("#address");
        await name.fill("Demo Amber Books");
        await page.locator("#address-text", { hasText: "demo-amber-books.web.app" }).waitFor();
        await name.fill("");
        await page.locator("#address-change").click();
        if (await address.inputValue()) errors.push("clearing the name kept the previous address");
        await name.fill("Demo Maple Press");
        await page.locator("#address-text", { hasText: "demo-maple-press.web.app" }).waitFor();
        if (await address.inputValue() !== "demo-maple-press") errors.push("wrong address for the new name");
        await address.fill("custom-press");
        await name.fill("Renamed Press");
        if (await address.inputValue() !== "custom-press") errors.push("renaming overwrote a custom address");
        await page.locator("#skip").press("Enter");
        if (!await page.locator("#publishes input:focus").count()) errors.push("Skip missed the next question");
        await page.getByRole("radio", { name: "Zines", exact: true }).check();
        if (await page.locator("#summary-sells").textContent() !== "Zines") errors.push("missing product in summary");
        await page.locator("#skip-publishes").press("Enter");
        if (await page.locator("#summary-sells").textContent() !== "Your shop") errors.push("skipped product still in summary");
        if (!await page.locator("[name=termsAccepted]:focus").count()) errors.push("Skip missed the terms");
      }
      if (path === "/control/") {
        // The room opens on its first answer and says "Loading…" while the rest fills in (app.js load), so what it says is
        // read once that is over. A room that never gets there is still a problem, in its own words.
        await page.waitForFunction(() => document.querySelector("#status").textContent.trim() !== "Loading…", null, { timeout: 15_000 }).catch(() => {});
        const said = (await page.locator("#status").textContent())?.trim();
        if (said) errors.push(`the control room said: ${said}`);
        if (!(await page.locator("#test-shop a").count())) errors.push("the test shop card has no links");
      }
      await page.waitForTimeout(300);
      if (shots) await page.screenshot({ path: `${shots}/${path.replace(/[^\w]+/g, "-").replace(/^-|-$/g, "") || "start"}.png`, fullPage: true });
      log(`${errors.length ? "✗" : "✓"} ${item.name} (${path})${errors.length ? `\n    ${errors.join("\n    ")}` : ""}`);
      problems.push(...errors.map((error) => `${path}: ${error}`));
      await page.close();
    }
    problems.push(...(await checkRoom(browser, walk, log)));
    problems.push(...(await checkAccount(browser, walk, log)));
    problems.push(...(await checkOwnShop(browser, walk, log)));
    problems.push(...(await checkFrontDoor(browser, walk, log)));
    problems.push(...(await checkNewStart(browser, walk, log)));
    if (process.env.SETUP_ADMIN_REQUIRED) problems.push(...await publicAccessibility(browser, log));
  } finally {
    await browser.close();
    await walk.close();
  }
  return problems;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const problems = await checkWalkthrough();
  if (problems.length) {
    console.error(`\n${problems.length} problem${problems.length === 1 ? "" : "s"} on the walkthrough.`);
    process.exit(1);
  }
  console.log("\nEvery walkthrough page opened as its person with no error.");
}
