// Browser checks for the Design studio, against the local fixture (studio-fixture.html):
// the real Studio UI with an in-memory adminApi — no sign-in, no Firestore writes.
//   node scripts/studio-e2e.mjs            (starts its own Vite dev server)
//   STUDIO_URL=http://localhost:5173 node scripts/studio-e2e.mjs
//   CHROMIUM_PATH=/path/to/chrome …        (use an already installed Chromium)
//   STUDIO_WORKERS=1 …                     (checks run at once, each in its own window; default 4)
//   STUDIO_SHOTS=dir …                     (save a screenshot per check)
//   STUDIO_SHARD=2/4 …                     (CI: run every fourth check, starting with the second; the checks are
//                                           independent, each opens its own page, so shards can run on separate machines)
import { chromium } from "playwright";
import { createServer } from "vite";
import { listCovers } from "./ciCoverage.mjs";
import { walkStarter } from "./starterWalk.mjs";
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

let server;
let base = process.env.STUDIO_URL;
if (!base) {
  // Find every package the app uses before the first check: on a machine with no Vite cache (CI), a package first met
  // in the middle of a check (a lazily loaded editor) makes Vite rebuild and reload the page under the check.
  server = await createServer({ server: { port: 0, strictPort: false }, logLevel: "error",
    optimizeDeps: { entries: ["studio-fixture.html", "index.html", "src/**/*.{ts,tsx}", "!src/**/*.test.{ts,tsx}", "!src/**/*.bench.ts"] } });
  await server.listen();
  base = server.resolvedUrls.local[0].replace(/\/$/, "");
}
const shots = process.env.STUDIO_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });

// Warm-up visit: lets the dev server finish bundling dependencies (it reloads the page once when
// it discovers a new one), so no check runs against a half-reloaded page.
{
  const warm = await browser.newPage();
  await warm.goto(`${base}/studio-fixture.html`).catch(() => {});
  await warm.waitForSelector("[data-studio-editor]", { timeout: 60000 }).catch(() => {});
  await warm.waitForTimeout(2000);
  await warm.close();
}

const results = [];
const [shardNo, shardCount] = (process.env.STUDIO_SHARD || "1/1").split("/").map(Number);
if (!(shardCount >= 1 && shardNo >= 1 && shardNo <= shardCount)) throw new Error(`STUDIO_SHARD must look like 2/3, not ${process.env.STUDIO_SHARD}`);
let checkNo = 0;
// check() only lists a check; they run at the end, STUDIO_WORKERS at once (default 4), each in its own browser window.
// The long ones start first so no machine ends on a single slow check. A check that fails beside others gets one more
// go on its own at the end: only a check that also fails alone is a failure.
const queue = [];
const LONG = /^(every part's|walk through \S+: |Check every page|every Show on page)/;
// Studio opens in Essentials (plan 1.27). Checks start in Page, as they were written for, unless they name a
// workspace; FIRST_VISIT opens Studio exactly as a new press sees it.
const FIRST_VISIT = "first-visit";
function startAt(query) {
  if (query === FIRST_VISIT) return "";
  if (query.includes("tab=")) return query;
  if (query.includes("yours=1")) return query; // opens on the page itself
  if (query.endsWith("#designer")) return query; // no panel open, as an owner sees it
  if (query.startsWith("#designer")) return query + (query.includes("?") ? "&" : "?") + "tab=sections";
  return query + "#designer?tab=sections";
}
/** Every change saves itself a moment later (there is no Save draft button): wait for it, like an owner would. */
async function savedByItself(page) {
  await page.waitForTimeout(250);
  await page.locator("[data-studio-status]:not([data-studio-status=\"unsaved\"])").waitFor({ timeout: 10000 });
}
async function check(name, viewport, run, query = "", prepare = null) {
  // STUDIO_ONLY="words" runs only the checks whose name contains those words, "a|b" either (local iteration).
  if (process.env.STUDIO_ONLY && !process.env.STUDIO_ONLY.split("|").some(words => name.includes(words))) return;
  if (checkNo++ % shardCount !== shardNo - 1) return;
  queue.push({ name, viewport, run, query, prepare });
}
async function runCheck({ name, viewport, run, query, prepare }) {
  const started = Date.now();
  // { touch: true } makes a phone with a finger (taps, no hover), for the phone editing checks.
  const page = await browser.newPage(viewport.touch ? { viewport: { width: viewport.width, height: viewport.height }, hasTouch: true, isMobile: true } : { viewport });
  // The preview is the real storefront, which asks the shop's database and a currency service for data. The checks
  // run on the fixture's own data, so those calls are refused at once: an answer arriving late (or real shop data
  // arriving at all) redrew the preview under a running check on CI.
  await page.route(/^https:\/\/(firestore\.googleapis\.com|open\.er-api\.com)\//, route => route.abort());
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  try {
    // A new shop's one-time welcome is answered as it comes, except in the check about it.
    if (!name.includes("welcome")) await page.addLocatorHandler(page.locator("[data-studio-welcome]"), box => box.getByRole("button", { name: "Look around first" }).click().catch(() => {}));
    if (prepare) await prepare(page);
    await page.goto(`${base}/studio-fixture.html${startAt(query)}`);
    await page.waitForSelector("[data-studio-editor]", { timeout: 30000 });
    await run(page);
    if (errors.length) throw new Error(`page errors: ${errors.join(" | ")}`);
    // Any Studio button that opened nothing during the check (openTarget's reportDeadStudioLink) fails it.
    await page.waitForTimeout(100);
    const dead = await page.evaluate(() => window.__studioDeadLinks || []).catch(() => []);
    if (dead.length) throw new Error(`buttons opened nothing: ${dead.join(", ")}`);
    return { name, ok: true, ms: Date.now() - started };
  } catch (error) {
    // Keep Playwright's "waiting for <locator>" line so a CI failure names the element it waited for.
    const lines = String(error?.message || error).split("\n");
    const waited = lines.find(l => /waiting for/.test(l));
    return { name, ok: false, ms: Date.now() - started, error: [lines[0], waited?.trim()].filter(Boolean).join(" · ") };
  } finally {
    if (shots) await page.screenshot({ path: join(shots, name.replace(/\W+/g, "-") + ".png") }).catch(() => {});
    await page.close();
  }
}
const expectText = async (page, text, timeout = 5000) => page.getByText(text).first().waitFor({ timeout });
// On a phone the "Preview connected" line is hidden (the page gets the screen), so wait for it in the page instead.
const previewReady = async (page, timeout = 30000) => page.locator(".studio-preview-status", { hasText: "Preview connected" }).waitFor({ state: "attached", timeout });
const calls = page => page.evaluate(() => window.__studioFixture.calls);
const mod = process.platform === "darwin" ? "Meta" : "Control";
const desktop = { width: 1440, height: 900 };
/** For a check about Publish meeting unsaved work: a draft saves by itself 1.2 s after an edit (AUTOSAVE_MS), so on a slow
 * machine that save met the other tab first and its own question covered Publish. This keeps the edit unsaved. */
const holdAutosave = page => page.addInitScript(() => {
  const real = window.setTimeout;
  window.setTimeout = (run, ms, ...rest) => real(run, ms === 1200 ? 600000 : ms, ...rest);
});

// Where the workspaces open from. On a computer (page fills the screen, 23 December 2026) the top bar has Parts, Add and
// Look and the rest wait in the ⋯ menu; a phone has the same, with the three at the bottom. Checks name them by their old names.
const isPhone = page => page.viewportSize().width < 768;
const barButton = (page, name) => page.locator("[data-studio-nav]").getByRole("button", { name, exact: true });
/** Look › More choices › one of its rows. */
const lookRow = async (page, id) => {
  const more = page.locator("[data-studio-look=looks] [data-studio-more-toggle]");
  if (await more.getAttribute("aria-pressed") !== "true") await more.click();
  await page.locator(`[data-look-row=${id}]`).click();
};
const rail = (page, name) => {
  const inBar = { Page: "Parts", Style: "Look" }[name];
  // Pressing the open one closes the panel, so a check that wants a place open presses it only when it isn't.
  if (inBar) {
    const button = barButton(page, inBar), pressed = () => button.getAttribute("aria-pressed");
    return { getAttribute: pressed, click: async () => {
      if (await pressed() !== "true") await button.click();
      // Look opens on the ready looks; the settings these checks want are behind its last row.
      if (name === "Style" && await page.locator("[data-studio-look]").count()) await lookRow(page, "every");
    } };
  }
  return {
    getAttribute: () => page.locator("#studio-left").getAttribute("data-workspace", { timeout: 500 }).then(open => String(open === { Pages: "pages", "Text & labels": "text", Media: "media" }[name]), () => "false"),
    click: async () => {
      await page.getByRole("button", { name: "Designer menu" }).click();
      await page.getByRole("menuitem", { name, exact: true }).click();
    },
  };
};
// "Add here" sits on the edge of the picked part, so a long part is scrolled until that edge is in view.
const addBeside = async (page, where = "below") => {
  const add = page.frameLocator("iframe").first().getByRole("button", { name: `Add a part ${where}` });
  await page.mouse.move(1000, 500);
  for (let i = 0; i < 30 && !await add.isVisible(); i++) { await page.mouse.wheel(0, where === "above" ? -400 : 400); await page.waitForTimeout(150); }
  return add;
};
const openNow = (page, name) => page.locator(`[data-studio-nav] button[aria-pressed="true"]`, { hasText: name }).waitFor({ timeout: 5000 });
// Tablet preview is in the ⋯ menu; the phone button switches between the phone and the computer.
const showDevice = async (page, name) => {
  const phone = page.getByRole("button", { name: "Phone preview" });
  if (isPhone(page)) return page.getByRole("button", { name: `${name} preview` }).click();
  if (name === "Phone") { if (await phone.getAttribute("aria-pressed") !== "true") await phone.click(); return; }
  if (name === "Computer" && await phone.getAttribute("aria-pressed") === "true") return phone.click();
  await page.getByRole("button", { name: "Designer menu" }).click();
  await page.getByRole("menuitem", { name: name === "Tablet" ? "Tablet preview" : "Back to the computer size" }).click();
};
// Inside a category, the arrow in the path goes back to every setting.
// The path shows one step back at a time: a setting's list, then every setting.
const crumbBack = page => page.locator("[data-studio-breadcrumb] .studio-crumb button:visible");
const settingsHome = async page => { for (let i = 0; i < 4 && await crumbBack(page).count(); i++) await crumbBack(page).last().click(); };
// Links and buttons work like on the shop: the eye on a computer, "Try the links" on a phone.
const seeAsShopper = page => page.getByRole("button", { name: isPhone(page) ? "Try the links" : "See it as a shopper" });
const openView = async (page, home, view) => {
  if (await rail(page, home).getAttribute("aria-pressed") !== "true") await rail(page, home).click();
  await page.locator("[data-studio-workspace-switch]").getByRole("button", { name: view, exact: true }).click();
};
// The settings of what is picked, and the way out of them: up one step when the piece is inside a part, else Parts.
const pill = page => page.locator("[data-studio-settings-back]");
const settingsBack = page => {
  const open = page.locator("#studio-left .studio-inspector");
  return {
    waitFor: o => open.first().waitFor(o), count: () => open.count(),
    click: async () => { await open.first().waitFor({ timeout: 8000 }); return await pill(page).count() ? pill(page).first().click() : barButton(page, "Parts").click(); },
  };
};
// A picked part has two pages: Basics, and More choices with its topics. A topic opens on its own page, with one way back.
const openMore = async (page, topic) => {
  const settings = page.locator(".studio-inspector").first(), row = settings.locator(`[data-studio-more-group="${topic}"]`);
  await settings.locator("[data-studio-more-toggle], [data-studio-more-group]").first().waitFor({ timeout: 8000 });
  if (await settings.locator(`.studio-topic[data-studio-more-group="${topic}"]`).count()) return;
  if (await settings.locator(".studio-topic[data-studio-more-group]").count()) await settings.locator("[data-studio-settings-back]").click();
  const toggle = settings.locator("[data-studio-more-toggle]");
  if (await toggle.count() && await toggle.getAttribute("aria-expanded") !== "true") await toggle.click();
  await row.locator("> .studio-topic-row").click({ timeout: 5000 });
  await settings.locator(`.studio-topic[data-studio-more-group="${topic}"]`).waitFor({ timeout: 5000 });
};
// Every setting of a part can be found by its name.
const findSetting = async (page, words) => {
  const settings = page.locator(".studio-inspector").first(), toggle = settings.locator("[data-studio-more-toggle]");
  if (await toggle.count() && await toggle.getAttribute("aria-expanded") !== "true") await toggle.click();
  await settings.getByRole("textbox", { name: "Search this part's settings" }).fill(words);
};
// The size menus wait behind ⋯ › Screen width and zoom.
const pageRow = (page, id) => page.locator(`[data-page-row=${id}]`).click();
const showSizeTools = async page => {
  await page.getByRole("button", { name: "Designer menu" }).click();
  await page.getByRole("menuitem", { name: "Screen width and zoom" }).click();
};
// Search, filters and the time check wait behind the list's own menu.
const showListTools = async page => {
  await page.getByRole("button", { name: "Section tools" }).click();
  await page.getByRole("menuitem", { name: "Find or filter sections" }).click();
};
const showList = async (page) => {
  if (!isPhone(page) && await barButton(page, "Parts").getAttribute("aria-pressed") !== "true") await barButton(page, "Parts").click();
  await page.locator(".studio-sidebar .studio-panel-context").first().waitFor({ timeout: 5000 });
};

// Add, in the top bar; a phone has it under the page's list.
const everything = page => page.locator("[data-studio-library] [data-library-view=all]").click();
// The sheet opens on what suits the page; Everything lists every part.
const openAdd = async page => {
  await (isPhone(page) ? page.getByRole("button", { name: "Add a part", exact: true }) : barButton(page, "Add")).click();
  await everything(page);
};

await check("the page fills the screen until something is picked; Look holds the first steps: name, logo, colours and fonts first", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const panel0 = page.locator("#studio-left"), width = () => page.locator("#studio-canvas").evaluate(el => el.getBoundingClientRect().width);
  if (await panel0.count()) throw new Error("a panel is open before the owner clicked anything");
  const whole = await width();
  if (whole < 1400) throw new Error(`the page has ${whole}px of a 1440px screen`);
  await barButton(page, "Parts").click();
  await panel0.waitFor({ timeout: 5000 });
  if (await page.getByRole("button", { name: "Add a part", exact: true }).count() !== 1) throw new Error("there should be one Add under the list");
  await panel0.getByRole("button", { name: "Close", exact: true }).click();
  await panel0.waitFor({ state: "detached", timeout: 5000 });
  if (await width() !== whole) throw new Error("the page did not get its room back");
  await openView(page, "Style", "First steps");
  const panel = page.locator('[data-studio-panel="essentials"]');
  await panel.waitFor({ timeout: 10000 });
  // The shop's name here is the same word as Text & labels › Site name.
  const name = panel.locator('[data-copy-key="siteName"]').locator("input, textarea").first();
  await name.fill("Harbour Press");
  const frame = page.frameLocator('iframe[title="Live preview"]');
  await frame.getByText("Harbour").first().waitFor({ timeout: 10000 });
}, FIRST_VISIT);

await check("preview connects with the unsaved design", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe").first();
  await frame.getByText("Night Pages").first().waitFor({ timeout: 15000 });
});

await check("add section, undo, redo, and the draft saves by itself", desktop, async page => {
  await openAdd(page);
  await page.locator("[data-library-type=NewsletterSection] .studio-library-card").first().click();
  await expectText(page, "Home · 1 section");
  await page.keyboard.press(`${mod}+z`);
  await expectText(page, "Home · 0 sections");
  await page.keyboard.press(`${mod}+Shift+z`);
  await expectText(page, "Home · 1 section");
  await savedByItself(page);
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const save = (await calls(page)).findLast(c => c.method === "saveDesign");
  if (save.args[1]?.publish) throw new Error("saving by itself published the design");
  if (!save.args[0].design.heroPage.sections.some(s => s.type === "NewsletterSection")) throw new Error("saved draft is missing the new section");
});

await check("device switch keeps the real viewport width", desktop, async page => {
  await showDevice(page, "Tablet");
  // The frame keeps the device's real CSS width (the preview is scaled to fit, never squeezed),
  // so the storefront inside switches to the matching breakpoint.
  const frameWidth = () => page.evaluate(() => document.querySelector(".studio-preview-frame")?.style.width);
  await page.waitForFunction(() => document.querySelector(".studio-preview-frame")?.style.width === "820px", null, { timeout: 5000 })
    .catch(async () => { throw new Error(`tablet frame is ${await frameWidth()}`); });
  await showDevice(page, "Phone");
  await page.waitForFunction(() => document.querySelector(".studio-preview-frame")?.style.width === "390px", null, { timeout: 5000 })
    .catch(async () => { throw new Error(`phone frame is ${await frameWidth()}`); });
});

await check("desktop preview fits the canvas and zoom can show it at full size", desktop, async page => {
  const scale = () => page.evaluate(() => Number(document.querySelector(".studio-preview-frame")?.getAttribute("data-scale")));
  if (!(await scale() < 1)) throw new Error("the 1200px desktop preview was not scaled to fit the canvas");
  await showSizeTools(page);
  await page.getByLabel("Preview zoom").selectOption("100");
  await page.waitForFunction(() => document.querySelector(".studio-preview-frame")?.getAttribute("data-scale") === "1.000");
});

await check("page picker searches pages, collections and books, and keeps the workspace", desktop, async page => {
  await rail(page, "Style").click();
  await page.getByRole("button", { name: "Page to edit" }).click();
  await page.getByRole("combobox", { name: "Find a page, collection or book" }).fill("paper");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelector("[aria-label='Page to edit']")?.textContent?.includes("Paper Weather"));
  const pressed = await rail(page, "Style").getAttribute("aria-pressed");
  if (pressed !== "true") throw new Error("switching page left Style");
  await page.waitForFunction(() => document.querySelector("iframe")?.contentWindow?.location.href.includes("/books/paper-weather"));
});

await check("find anything opens a setting", desktop, async page => {
  await page.keyboard.press(`${mod}+k`);
  const search = page.getByRole("dialog").getByRole("combobox");
  await search.fill("announcement");
  await page.getByRole("option").first().waitFor({ state: "attached", timeout: 5000 });
  await page.keyboard.press("Enter");
  await page.getByRole("dialog").waitFor({ state: "detached", timeout: 5000 });
});

await check("find anything opens an element setting at the size being previewed", desktop, async page => {
  await showDevice(page, "Phone");
  await page.waitForFunction(() => document.querySelector(".studio-preview-frame")?.style.width === "390px", null, { timeout: 5000 });
  await page.keyboard.press(`${mod}+k`);
  await page.getByRole("dialog").getByRole("combobox").fill("newsletter button padding top");
  await page.getByRole("option").first().waitFor({ state: "attached", timeout: 5000 });
  await page.keyboard.press("Enter");
  await page.locator('[data-style-key="regions.newsletterButtonMobilePaddingTop"]').first().waitFor({ state: "attached", timeout: 8000 });
  const width = await page.evaluate(() => document.querySelector(".studio-preview-frame")?.style.width);
  if (width !== "390px") throw new Error(`the preview left phone size (${width})`);
  // From desktop, a search that names "phone" opens the phone setting and the phone preview.
  await showDevice(page, "Computer");
  await page.waitForFunction(() => document.querySelector(".studio-preview-frame")?.style.width === "1200px", null, { timeout: 5000 });
  // Content width: a column wider than the 1200px preview screen widens the screen so the change shows.
  await page.keyboard.press(`${mod}+k`);
  await page.getByRole("dialog").getByRole("combobox").fill("content width");
  await page.getByRole("option").first().waitFor({ state: "attached", timeout: 5000 });
  await page.keyboard.press("Enter");
  const widthSlider = page.locator('[data-style-key="containerWidth"] input[type="range"]').first();
  await widthSlider.waitFor({ state: "attached", timeout: 8000 });
  await widthSlider.evaluate((el) => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    set.call(el, "1400"); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await page.waitForFunction(() => document.querySelector(".studio-preview-frame")?.style.width === "1920px" || document.querySelector(".studio-preview-frame")?.style.width === "1440px", null, { timeout: 5000 });
  await showSizeTools(page);
  await page.getByLabel("Desktop preview screen width").selectOption("1200");
  await page.waitForFunction(() => document.querySelector(".studio-preview-frame")?.style.width === "1200px", null, { timeout: 5000 });
  if (!(await page.locator("[data-width-note]").first().textContent())?.includes("fills the 1200px")) throw new Error("Content width did not explain that the column fills the preview screen");
  await page.keyboard.press(`${mod}+k`);
  await page.getByRole("dialog").getByRole("combobox").fill("newsletter button phone padding top");
  await page.getByRole("option").first().waitFor({ state: "attached", timeout: 5000 });
  await page.keyboard.press("Enter");
  await page.locator('[data-style-key="regions.newsletterButtonMobilePaddingTop"]').first().waitFor({ state: "attached", timeout: 8000 });
  await page.waitForFunction(() => document.querySelector(".studio-preview-frame")?.style.width === "390px", null, { timeout: 5000 });
});

await check("find anything offers commands for the selected section, recent picks and > commands", desktop, async page => {
  await openAdd(page);
  await page.locator("[data-library-type=NewsletterSection] .studio-library-card").first().click();
  await settingsBack(page).waitFor({ timeout: 5000 });
  await page.keyboard.press(`${mod}+k`);
  const dialog = page.getByRole("dialog");
  await dialog.getByText("For what you selected").waitFor({ timeout: 5000 });
  await dialog.getByRole("combobox").fill("hide");
  await dialog.getByRole("option", { name: /Hide this section/ }).first().click();
  await dialog.waitFor({ state: "detached", timeout: 5000 });
  await page.keyboard.press(`${mod}+k`);
  await page.getByRole("dialog").getByRole("option", { name: /Show this section/ }).first().waitFor({ timeout: 5000 });
  await page.getByRole("dialog").getByRole("combobox").fill("> phone");
  const options = page.getByRole("dialog").getByRole("option");
  await options.first().waitFor({ timeout: 5000 });
  const kinds = await options.evaluateAll(rows => rows.map(r => r.dataset.kind));
  if (kinds.some(k => !/^(action|area)$/.test(k))) throw new Error(`> showed non-commands: ${kinds.join(", ")}`);
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelector(".studio-preview-frame")?.style.width === "390px", null, { timeout: 5000 });
  await page.keyboard.press(`${mod}+k`);
  await page.getByRole("dialog").getByText("Recent").waitFor({ timeout: 5000 });
});

await check("clicking a section in the preview opens its settings", desktop, async page => {
  await openAdd(page);
  await page.locator("[data-library-type=NewsletterSection] .studio-library-card").first().click();
  await settingsBack(page).click();
  // Closing settings brings the list back into the left panel.
  await page.locator(".studio-sidebar .studio-panel-context").first().waitFor({ timeout: 5000 });
  await expectText(page, "Preview connected", 30000);
  // Studio sends its click-to-edit maps shortly after the preview connects.
  await page.waitForTimeout(1500);
  const frame = page.frameLocator("iframe").first();
  await frame.locator("[data-fm-section]").first().click({ position: { x: 8, y: 8 }, timeout: 15000 });
  await settingsBack(page).waitFor({ timeout: 8000 });
});

await check("clicking words on the page opens that part's own box for them, and types", desktop, async page => {
  await previewReady(page);
  const frame = page.frameLocator("iframe").first();
  const title = frame.locator("[data-fm-section] [data-theme-field=title]").first();
  const owner = await title.evaluate(el => el.closest("[data-fm-section]").getAttribute("data-fm-section"));
  // Another part is open first, on its Colours and type: its panel used to stay up when words elsewhere were clicked.
  const other = frame.locator(`[data-fm-section]:not([data-fm-section="${owner}"])`).filter({ has: page.locator("[data-theme-field=title]") }).first();
  await other.click({ position: { x: 6, y: 6 }, timeout: 15000 });
  await openMore(page, "letters");
  await title.scrollIntoViewIfNeeded();
  await title.click();
  const box = page.locator('[data-section-field="title"]').first();
  await box.waitFor({ timeout: 5000 });
  await page.waitForFunction(() => { const r = document.querySelector('[data-section-field="title"]')?.getBoundingClientRect(); return r && r.top >= 0 && r.bottom <= innerHeight; }, null, { timeout: 5000 });
  await page.waitForTimeout(200);
  await frame.locator("[data-theme-field=title][contenteditable=true],[data-theme-field=title][contenteditable=plaintext-only]").first().waitFor({ timeout: 5000 });
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Typed on the page");
  await frame.getByRole("button", { name: "Done", exact: true }).first().click();
  await page.waitForFunction(() => /Typed on the page/.test(document.querySelector('[data-section-field="title"]')?.querySelector("input,textarea,[contenteditable]")?.value ?? document.querySelector('[data-section-field="title"]')?.textContent ?? ""), null, { timeout: 8000 });
}, "?starter=aurel-editorial");

await check("a right click on the page opens a short menu for that spot: its words, its look, and side lists that work by mouse and by keys", desktop, async page => {
  await previewReady(page);
  const frame = page.frameLocator("iframe").first(), menu = page.locator("[data-studio-page-menu]"), item = name => menu.getByRole("menuitem", { name });
  const title = frame.locator("[data-fm-section] [data-theme-field=title]").first();
  await title.scrollIntoViewIfNeeded();
  await title.click({ button: "right" });
  await item("Edit the words").waitFor({ timeout: 5000 });
  if (await page.locator("#studio-left").count()) throw new Error("a right click opened a panel as well");
  // A side list opens under the pointer and stays on the screen.
  await item("Copy").hover();
  await item("Duplicate").waitFor({ timeout: 5000 });
  const side = await menu.locator(".studio-page-menu-side").boundingBox();
  if (side.y + side.height > 900 || side.x + side.width > 1440) throw new Error("the side list runs off the screen");
  await page.keyboard.press("Escape");
  await menu.waitFor({ state: "detached", timeout: 5000 });
  // By keys: down to Move, into its list, and the part moves.
  const order = () => frame.locator("main [data-fm-section]").evaluateAll(all => all.map(n => n.getAttribute("data-fm-section")));
  const before = await order();
  await title.click({ button: "right" });
  await item(/^Move$/).waitFor({ timeout: 5000 });
  for (let i = 0; i < 12 && !await item(/^Move$/).evaluate(el => el === document.activeElement); i++) await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowRight");
  await item("Down").waitFor({ timeout: 5000 });
  await page.keyboard.press("Enter");
  await menu.waitFor({ state: "detached", timeout: 5000 });
  await page.waitForTimeout(800);
  if ((await order()).join() === before.join()) throw new Error("Move › Down did not move the part");
  await title.scrollIntoViewIfNeeded();
  await title.click({ button: "right" });
  await item("Edit the words").click();
  await frame.locator("[data-theme-field=title][contenteditable]").first().waitFor({ timeout: 5000 });
  await frame.getByRole("toolbar", { name: "Edit preview text" }).getByRole("button", { name: "Done" }).click();
  await title.click({ button: "right" });
  await item("Colours").click();
  await page.locator("#studio-left [data-studio-colours]").waitFor({ timeout: 5000 });
}, "?starter=aurel-editorial#designer");

await check("one click types where it landed with only the short panel for those words, the bar sets how words look, and it all saves by itself", desktop, async page => {
  await previewReady(page);
  const frame = page.frameLocator("iframe").first();
  const title = frame.locator("[data-fm-section] [data-theme-field=title]").first();
  await title.scrollIntoViewIfNeeded();
  const before = (await title.innerText()).trim();
  const plain = await title.evaluate(el => ({ size: el.getBoundingClientRect().height, weight: getComputedStyle(el).fontWeight, color: getComputedStyle(el).color }));
  await title.click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type(" today");
  if (await page.locator("#studio-left .studio-inspector").count() && !await page.locator("#studio-left [data-studio-piece=words]").count()) throw new Error("the whole part's panel opened while typing");
  const bar = frame.getByRole("toolbar", { name: "Edit preview text" });
  const over = await bar.evaluate(el => { const b = el.getBoundingClientRect(), t = document.querySelector("[contenteditable]").getBoundingClientRect(); return b.bottom > t.top && b.top < t.bottom; });
  if (over) throw new Error("the bar covers the words being typed");
  await bar.getByRole("button", { name: "Bigger" }).click();
  await bar.getByRole("button", { name: "Accent colour" }).click();
  await page.waitForTimeout(300);
  const styled = await title.evaluate(el => ({ zoom: getComputedStyle(el).zoom, color: getComputedStyle(el).color }));
  if (Number(styled.zoom) <= 1 || styled.color === plain.color) throw new Error(`the look didn't show while typing: ${JSON.stringify(styled)}`);
  await page.keyboard.type("!");
  await bar.getByRole("button", { name: "Done" }).click();
  await savedByItself(page);
  if (!/today!$/.test((await title.innerText()).trim())) throw new Error(`the page shows "${await title.innerText()}"`);
  const saved = JSON.stringify((await calls(page)).filter(c => c.method === "saveDesign").pop().args[0].design);
  if (!saved.includes('"wordStyles":{"title":{"size":"L","color":"accent"}}')) throw new Error("the look of the words wasn't saved");
  // One visit to the words is one step back.
  await page.getByRole("button", { name: /^Undo/ }).first().click();
  await page.waitForTimeout(600);
  const back = (await title.innerText()).trim();
  if (back !== before) throw new Error(`one Undo gave "${back}", not "${before}"`);
  // Escape leaves the words as they were.
  await title.click();
  await page.keyboard.type("zzz");
  await page.waitForTimeout(400);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
  if ((await title.innerText()).trim() !== before) throw new Error("Escape kept what was typed");
  // Pressing Publish with the caret still in the words keeps them.
  await title.click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type(" now");
  await page.locator("[data-studio-publish]").click();
  await page.getByRole("button", { name: "Publish now" }).waitFor({ timeout: 5000 });
  if (!/now$/.test((await title.innerText()).trim())) throw new Error("Publish lost the words being typed");
}, "?starter=aurel-editorial");

await check("a slow preview never clears what the owner selected", desktop, async page => {
  await openAdd(page);
  await page.locator("[data-library-type=NewsletterSection] .studio-library-card").first().click();
  await settingsBack(page).waitFor({ timeout: 5000 });
  await expectText(page, "Preview connected", 30000);
  await page.waitForTimeout(1500);
  if (!(await settingsBack(page).count())) throw new Error("the section was deselected when the preview connected");
}, "", page => page.route(/preview=true/, async route => { await new Promise(r => setTimeout(r, 5000)); await route.continue(); }));

await check("page structure lists the header, follows the pointer and opens the bag", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const panel = page.locator(".studio-structure");
  const header = panel.locator("[data-studio-header-open]");
  const frame = page.frameLocator("iframe").first();
  await frame.locator("footer").first().waitFor({ timeout: 15000 }); // drawn to the bottom
  await panel.locator(".studio-structure-row").first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(1000); // the list reads the page again once it settles
  await header.hover();
  await frame.locator("[data-studio-overlay]", { hasText: "Header" }).first().waitFor({ state: "visible", timeout: 5000 });
  await panel.locator("summary", { hasText: "Pop-ups" }).click();
  await panel.getByRole("button", { name: /^Open in preview/ }).first().click();
  await frame.locator("[role=dialog][data-studio-label='Cart drawer']").waitFor({ state: "visible", timeout: 8000 });
  await page.locator("[data-studio-element-inspector][aria-label='Shopping bag settings']").waitFor({ timeout: 8000 });
});

await check("Back returns to where you were after a Find jump, and the path shows the workspace", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const crumbs = () => page.locator("[data-studio-breadcrumb] .studio-crumbs").innerText().then(t => t.replace(/\s+/g, " ").trim());
  const pressed = name => rail(page, name).getAttribute("aria-pressed");
  const back = page.locator("[data-studio-back]");
  const onThePage = () => page.waitForFunction(() => !document.querySelector("[data-studio-breadcrumb]") && document.querySelector(".studio-panel-context strong")?.textContent === "Home page", null, { timeout: 5000 });
  // The page's own list is where everything starts: no path and no Back there.
  await onThePage();
  await page.waitForTimeout(1000);
  await page.keyboard.press(`${mod}+k`);
  await page.getByRole("dialog").getByRole("combobox").fill("announcement");
  // The announcement bar itself comes first; one of its settings is a jump to the full list.
  await page.locator('[role=option][data-kind="style"]').first().click();
  await page.getByRole("dialog").waitFor({ state: "detached", timeout: 5000 });
  // Find opens the Header & announcement bar settings: the path names them, and Back returns to the page.
  await page.waitForFunction(() => /^Every setting › Header & announcement bar/.test((document.querySelector("[data-studio-breadcrumb] .studio-crumbs")?.textContent || "").replace(/\s+/g, " ").trim()), null, { timeout: 5000 })
    .catch(async () => { throw new Error(`the path does not name the part Find opened: ${await crumbs()}`); });
  if (await back.isDisabled()) throw new Error("Back stayed disabled after a Find jump");
  await page.waitForTimeout(900);
  await back.click();
  await onThePage().catch(() => { throw new Error("Back did not return to the page"); });
  if ((await pressed("Page")) !== "true") throw new Error("Back did not keep Parts open");
  // A rail change is a jump too; Alt+Left (from the keyboard) returns from it, and the path names the workspace.
  await page.waitForTimeout(900);
  await rail(page, "Style").click();
  await openNow(page, "Look");
  if (await page.locator("[data-studio-breadcrumb]").count()) throw new Error("a path shows above a heading that says the same");
  await page.waitForTimeout(900);
  await page.keyboard.press("Alt+ArrowLeft");
  await onThePage().catch(() => { throw new Error("Alt+Left did not go back"); });
  if ((await pressed("Page")) !== "true") throw new Error("Alt+Left did not reopen Parts");
});

await check("a page part opened by clicking the preview has one way back, up to the page", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe").first();
  await page.waitForTimeout(1000);
  await frame.locator("header [data-studio-label='Header bag']").first().click({ timeout: 15000 });
  await page.locator("[data-studio-element-inspector]").waitFor({ timeout: 8000 });
  if (await page.locator("[data-studio-breadcrumb]").isVisible()) throw new Error("a second way back shows above the part's settings");
  const back = pill(page);
  if (await back.count() !== 1 || (await back.textContent()) !== "Header and menu") throw new Error(`the way back reads ${await back.allTextContents()}, not Header and menu`);
  await back.click();
  await page.locator("#studio-left h2", { hasText: "Header and menu" }).waitFor({ timeout: 5000 });
  if (await back.count()) throw new Error("a whole part has nothing above it to go back to");
  await barButton(page, "Parts").click();
  await page.locator(".studio-sidebar .studio-panel-context").first().waitFor({ timeout: 5000 });
  if (await page.locator("[data-studio-element-inspector]").count()) throw new Error("the part's settings stayed open");
});

await check("Style lists the shop top to bottom, and the Where-is-it map jumps to a part", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await rail(page, "Style").click();
  await page.getByText("Where is it on the shop?").first().waitFor({ timeout: 5000 });
  const titles = await page.locator(".studio-settings-heading h3").allTextContents();
  const want = ["Top of every page", "Shop and product pages", "Bag, checkout & accounts", "Custom pages & features", "Bottom of every page", "Pop-ups & notices"];
  if (JSON.stringify(titles.slice(0, want.length)) !== JSON.stringify(want)) throw new Error(`headings are ${titles.join(" | ")}`);
  const footerCards = await page.locator("section[aria-labelledby=studio-heading-bottom] .studio-category-card strong").allTextContents();
  if (!footerCards.includes("Footer & social links")) throw new Error(`Bottom of every page holds ${footerCards.join(", ")}`);
  const topCards = await page.locator("section[aria-labelledby=studio-heading-top] .studio-category-card strong").allTextContents();
  if (!topCards.includes("Logo & wordmark")) throw new Error(`Top of every page holds ${topCards.join(", ")}`);
  await page.getByText("Where is it on the shop?").click();
  await page.getByRole("button", { name: "Jump to Bottom of every page" }).click();
  await page.waitForFunction(() => {
    const heading = document.getElementById("studio-heading-bottom");
    const scroller = document.querySelector(".studio-sidebar .flex-1");
    if (!heading || !scroller) return false;
    const h = heading.getBoundingClientRect(), s = scroller.getBoundingClientRect();
    return h.top >= s.top - 2 && h.top < s.top + s.height / 2;
  }, null, { timeout: 5000 });
});

await check("a row in the page list is one button that opens the part's settings, with no doubled shortcuts", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const panel = page.locator(".studio-structure");
  await panel.locator("[data-studio-footer-open]").waitFor({ timeout: 15000 });
  if (await panel.getByRole("button", { name: /^(Words for|Style settings for) / }).count()) throw new Error("the list still has Words and Style buttons beside a part");
  await panel.locator("[data-studio-footer-open]").click();
  await page.locator("[data-studio-element-inspector]").waitFor({ timeout: 5000 });
});

await check("a page part opens in the inspector with its words, and an edit shows in the preview", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  // A list part opens on its words; the header's Search has a word that shows on the page.
  await openFooterPanel(page, "small");
  const inspector = page.locator("[data-studio-element-inspector]");
  await inspector.locator("[data-copy-key=footerCopyright]").waitFor({ timeout: 5000 });
  await settingsBack(page).click();
  await openMore(page, "colours");
  await settingsBack(page).click(); // from the topic to the footer, then to the list
  await settingsBack(page).click();
  await page.locator("[data-studio-header-open]").click();
  await page.locator("[data-piece-row=search] .studio-tree-label").click();
  const fields = inspector.locator(".studio-copy-field textarea");
  let edited = null;
  for (let i = 0; i < await fields.count(); i++) {
    const value = await fields.nth(i).inputValue();
    if (value.length >= 3 && !value.includes("{") && await page.frameLocator("iframe").first().locator("header").getByText(value, { exact: true }).count()) { edited = { i, value }; break; }
  }
  if (!edited) throw new Error("no plain word to edit in the Search words");
  await fields.nth(edited.i).fill(edited.value + " Zq");
  const frame = page.frameLocator("iframe").first();
  await frame.getByText(edited.value + " Zq").first().waitFor({ state: "attached", timeout: 8000 });
  await page.getByRole("button", { name: "Undo (Ctrl+Z)" }).click();
  if ((await fields.nth(edited.i).inputValue()) !== edited.value) throw new Error("Undo did not restore the word");
  await page.keyboard.press("Escape");
  // Escape closes the panel, and the page has the screen again.
  await page.locator("#studio-left").waitFor({ state: "detached", timeout: 5000 });
});

await check("More choices holds a section's look, spacing and phone settings, and they save", desktop, async page => {
  await openAdd(page);
  await page.locator("[data-library-type=NewsletterSection] .studio-library-card").first().click();
  await page.locator("[data-studio-more-toggle]").waitFor({ timeout: 5000 });
  if (await page.locator("[data-studio-more-group]").count()) throw new Error("More choices is open before it is asked for");
  await openMore(page, "layout");
  await openMore(page, "phones");
  await page.getByRole("switch", { name: "Hide on tablets", exact: true }).waitFor({ timeout: 5000 });
  await openMore(page, "background");
  await page.locator("[data-section-style-key=bgColor] input:not([type=color])").fill("#112233");
  await savedByItself(page);
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const saved = (await calls(page)).filter(c => c.method === "saveDesign").pop();
  const section = saved.args[0].design.heroPage.sections.find(s => s.type === "NewsletterSection");
  if (section?.settings?.bgColor !== "#112233") throw new Error(`saved bgColor is ${section?.settings?.bgColor}`);
  await page.getByRole("button", { name: "Reset Solid colour" }).click();
  if (await page.getByRole("button", { name: "Reset Solid colour" }).count()) throw new Error("Reset did not clear the colour");
});

await check("your own colours: two clicks on any part, they show on the page as you choose, and stay readable", desktop, async page => {
  await previewReady(page);
  const frame = page.frameLocator("iframe").first();
  const part = frame.locator("[data-fm-section]").filter({ has: page.locator("[data-theme-field=title]") }).nth(1);
  await part.scrollIntoViewIfNeeded();
  await part.click({ position: { x: 6, y: 6 } });
  await page.locator("[data-scheme-tile=yours]").click();
  const code = page.locator(".studio-colour-code input");
  await code.fill("#24423a"); await code.press("Enter");
  const has = (rgb, prop) => part.evaluate((el, [c, p]) => [el, ...el.querySelectorAll("*")].some(x => getComputedStyle(x)[p] === c), [rgb, prop]);
  const shows = async (rgb, prop) => { for (let i = 0; i < 20 && !await has(rgb, prop); i++) await page.waitForTimeout(150); return has(rgb, prop); };
  if (!await shows("rgb(36, 66, 58)", "backgroundColor")) throw new Error("the page didn't take the background");
  await page.locator(".studio-colour-row", { hasText: "Words" }).locator(".studio-colour-line").click();
  await code.fill("#2b4a42"); await code.press("Enter");
  await page.locator(".studio-colour-low").waitFor({ timeout: 4000 });
  await code.fill("#f3ead7"); await code.press("Enter");
  await page.locator(".studio-colour-ok").waitFor({ timeout: 4000 });
  if (!await shows("rgb(243, 234, 215)", "color")) throw new Error("the words didn't take the colour");
  await savedByItself(page);
  const saved = (await calls(page)).filter(c => c.method === "saveDesign").pop();
  if (!saved.args[0].design.heroPage.sections.some(s => s.settings?.colorSchemeId === "scheme-yours" && s.settings.ownColours?.background === "#24423a")) throw new Error("the colours weren't saved");
}, "?starter=starter-gallery&starterPages=1");

await check("before you publish: words made hard to read are said, Show me goes there, and once fixed it says all is well", desktop, async page => {
  await previewReady(page);
  const part = page.frameLocator("iframe").first().locator("[data-fm-section]").filter({ has: page.locator("[data-theme-field=title]") }).nth(1);
  await part.scrollIntoViewIfNeeded();
  await part.click({ position: { x: 6, y: 6 } });
  await page.locator("[data-scheme-tile=yours]").click();
  const code = page.locator(".studio-colour-code input"), result = page.locator("[data-publish-check]:not([data-publish-check=looking])");
  const words = async colour => { await page.locator(".studio-colour-row", { hasText: "Words" }).locator(".studio-colour-line").click(); await code.fill(colour); await code.press("Enter"); };
  await code.fill("#24423a"); await code.press("Enter");
  await words("#2b4a42");
  await savedByItself(page);
  const publish = page.getByRole("button", { name: "Publish", exact: true });
  await publish.click();
  await page.locator("[data-publish-check=looking]").waitFor({ timeout: 5000 });
  await result.waitFor({ timeout: 60000 });
  if (shots) await page.screenshot({ path: `${shots}/publish-check.png` });
  const said = await result.textContent();
  if (!/hard to read on your home page\./.test(said)) throw new Error(`it said "${said}"`);
  await result.getByRole("button", { name: "Show me" }).first().click();
  await page.locator("[data-publish-check]").waitFor({ state: "detached", timeout: 5000 });
  await page.locator(".studio-colour-row, .studio-inspector, [data-studio-element-inspector]").first().waitFor({ timeout: 5000 });
  if (shots) await page.screenshot({ path: `${shots}/publish-check-shown.png` });
  await part.click({ position: { x: 6, y: 6 } });
  await page.locator("[data-scheme-tile=yours]").click();
  await words("#f3ead7");
  await savedByItself(page);
  await publish.click();
  await result.waitFor({ timeout: 60000 });
  if (shots) await page.screenshot({ path: `${shots}/publish-check-ok.png` });
  if (/hard to read/.test(await result.textContent())) throw new Error(`after the fix it still says "${await result.textContent()}"`);
}, "?starter=starter-gallery&starterPages=1");

await check("click a thing, change that thing: a button and a photo open their own short panel, with More choices under it", desktop, async page => {
  await previewReady(page);
  const frame = page.frameLocator("iframe").first();
  const part = frame.locator("[data-fm-section]").filter({ has: page.locator("img") }).filter({ hasText: "About Osler" }).first();
  await part.scrollIntoViewIfNeeded();
  await part.getByText("About Osler", { exact: true }).click();
  const panel = page.locator("[data-studio-piece=button]");
  await panel.waitFor({ timeout: 6000 });
  await panel.getByRole("button", { name: "Filled" }).click();
  await panel.locator("[data-piece-tile=yours]").click();
  const code = page.locator(".studio-colour-code input");
  await code.fill("#7a2e1f"); await code.press("Enter");
  const filled = () => part.evaluate(el => [...el.querySelectorAll("*")].some(x => getComputedStyle(x).backgroundColor === "rgb(122, 46, 31)"));
  for (let i = 0; i < 20 && !await filled(); i++) await page.waitForTimeout(150);
  if (!await filled()) throw new Error("the button didn't take its own colour");
  if (await page.locator("[data-studio-more-group]").count()) throw new Error("More choices opened by itself");
  await page.locator("[data-studio-more-toggle]").first().waitFor({ timeout: 4000 });
  await part.locator("img").first().click();
  const photo = page.locator(".studio-photo-panel");
  await photo.waitFor({ timeout: 6000 });
  await photo.getByText("What it shows").waitFor({ timeout: 4000 });
  await photo.locator("[data-photo-more]").click();
  await page.locator("[data-studio-more-group=words]").waitFor({ timeout: 5000 });
}, "?starter=starter-gallery&starterPages=1");

await check("only on phones: words get their own size and a photo its own picture, and computers keep theirs", desktop, async page => {
  await previewReady(page);
  const frame = page.frameLocator("iframe").first();
  const words = frame.locator("[data-section-id] h1,[data-section-id] h2").first(), img = frame.locator("[data-section-id] img").first();
  const zoom = () => words.evaluate(e => getComputedStyle(e).zoom), shown = () => img.evaluate(e => e.currentSrc);
  const until = async (read, want, problem) => { for (let i = 0; i < 40; i++) { if (want(await read())) return; await page.waitForTimeout(150); } throw new Error(`${problem} (${await read()})`); };
  await words.click();
  await page.getByRole("group", { name: "On phones" }).getByRole("button", { name: "Another size" }).click();
  await page.locator("[data-phone-size]").getByText("Large", { exact: true }).click();
  await until(zoom, z => z === "1.3", "the words didn't grow on phones");
  await page.keyboard.press("Escape");
  const before = await shown();
  await img.click({ force: true });
  const panel = page.locator(".studio-photo-panel");
  await panel.getByRole("button", { name: "Phones", exact: true }).click();
  await panel.locator(".studio-photo-grid button[aria-pressed=false]").nth(2).click();
  await until(shown, src => src !== before, "phones didn't get their own photo");
  if (process.env.STUDIO_SHOTS) await page.screenshot({ path: `${process.env.STUDIO_SHOTS}/photo-only-on-phones.png` });
  await panel.getByRole("button", { name: "Computers", exact: true }).click();
  await until(shown, src => src === before, "the computer's photo changed too");
  await until(zoom, z => z === "1", "the words grew on computers too");
  await panel.getByRole("button", { name: "Phones", exact: true }).click();
  await panel.getByRole("button", { name: "Use the same photo as computers" }).click();
  await until(shown, src => src === before, "phones kept their own photo");
}, "?starter=starter-gallery&starterPages=1");

await check("Finishing touches: an edge, a photo shape, a photo that hangs over the next part, motion and How close, each undone to how it was", desktop, async page => {
  await previewReady(page);
  const shot = n => process.env.STUDIO_SHOTS && page.screenshot({ path: `${process.env.STUDIO_SHOTS}/finishing-${n}.png` });
  await openAdd(page);
  await page.locator("[data-library-type=ImageWithTextSection] .studio-library-card").first().click();
  const touches = page.locator("[data-studio-finish]");
  await touches.waitFor({ timeout: 8000 });
  if (await touches.locator("[data-finish]").count()) throw new Error("Finishing touches opened by itself");
  await touches.locator(".studio-finish-head").click();
  const frame = page.frameLocator("iframe").first();
  const part = frame.locator("[data-section-id]").filter({ has: page.locator("[data-photo-frame=tall]") }).first();
  await part.waitFor({ timeout: 8000 });
  await part.scrollIntoViewIfNeeded();
  const style = (sel, key) => part.evaluate((el, [q, k]) => getComputedStyle(q ? el.querySelector(q) : el)[k], [sel, key]);
  const until = async (read, want, problem) => { for (let i = 0; i < 40; i++) { if (want(await read())) return; await page.waitForTimeout(150); } throw new Error(`${problem} (${await read()})`); };
  const pick = (group, name) => touches.locator(`[data-finish=${group}]`).getByRole("button", { name, exact: true }).click();
  const was = await style("[data-photo-frame]", "borderRadius");
  await page.locator('[data-studio-colours] [data-scheme-tile="scheme-inverse"]').click();
  for (const name of ["Slope", "Wave", "Curve"]) {
    await pick("edge", name);
    await until(() => style("", "maskImage"), v => /svg/.test(v), `${name} cut no edge`);
    await shot(name.toLowerCase());
  }
  if (!(parseFloat(await style("", "marginBottom")) < -20)) throw new Error("the next part didn't move up under the edge");
  // The last part of a page has nothing of its own kind to hang over, so the choice comes with a part below it.
  if (await touches.locator("[data-finish=hang]").count()) throw new Error("the page's last part offers to hang over the next one");
  await page.frameLocator("iframe").first().getByRole("button", { name: /up/i }).first().click();
  await touches.locator("[data-finish=hang]").waitFor({ timeout: 6000 });
  await pick("frame", "Arch");
  await until(() => style("[data-photo-frame]", "borderTopLeftRadius"), v => v === "999px", "the photo didn't become an arch");
  await shot("arch");
  if (await touches.locator("[data-finish=hang]").count()) {
    await pick("hang", "More");
    await until(() => style("[data-photo-frame]", "marginBottom"), v => v === "-120px", "the photo doesn't hang over the next part");
    if (/svg/.test(await style("", "maskImage"))) throw new Error("the edge still cuts the photo that hangs over");
    const over = await part.evaluate(el => el.querySelector("[data-photo-frame]").getBoundingClientRect().bottom - el.getBoundingClientRect().bottom);
    if (Math.abs(over - 120) > 2) throw new Error(`the photo hangs ${over}px past its part, not 120`);
    await shot("hangs");
  } else throw new Error("no choice to let the photo hang over the next part");
  await pick("over", "A little");
  await until(() => style("", "marginTop"), v => v === "-48px", "the part doesn't sit over the one above");
  await pick("over", "No");
  await pick("enter", "Rise");
  await pick("point", "Closer");
  await until(() => touches.locator(".studio-finish-head small").innerText(), v => /arch photo/i.test(v) && /motion/.test(v), "the closed row doesn't say what is on");
  await part.locator("[data-photo-frame] img").click();
  const close = page.locator("[data-photo-close] input");
  await close.waitFor({ timeout: 6000 });
  await close.fill("160");
  await until(() => style("[data-photo-frame] img", "transform"), v => /1\.6/.test(v), "the photo didn't come closer");
  await shot("closer");
  await part.locator("h2").first().click();
  await page.keyboard.press("Escape");
  for (let i = 0; i < 12 && await style("[data-photo-frame]", "borderRadius") !== was; i++) { await page.getByRole("button", { name: /^Undo/ }).first().click(); await page.waitForTimeout(250); }
  await until(() => style("[data-photo-frame]", "borderRadius"), v => v === was, "Undo didn't bring the photo's own shape back");
}, "?starter=starter-gallery&starterPages=1");

await check("built by hand, a salon: Add starts with bookings, its own services show, a photo place in the page asks for a photo, and the header lies on the opening photo", desktop, async page => {
  await previewReady(page);
  const shot = n => process.env.STUDIO_SHOTS && page.screenshot({ path: `${process.env.STUDIO_SHOTS}/by-hand-${n}.png` });
  const until = async (read, want, problem) => { for (let i = 0; i < 40; i++) { if (want(await read())) return; await page.waitForTimeout(150); } throw new Error(`${problem} (${await read()})`); };
  const frame = page.frameLocator("iframe").first(), left = page.locator("#studio-left");
  await openAdd(page);
  await until(() => page.locator("[data-library-kind]").first().getAttribute("data-library-kind"), v => v === "bookings", "a shop that takes bookings isn't offered its bookings first");
  await page.locator("[data-library-type=ServiceMenuSection] .studio-library-card").first().click();
  await frame.locator(".fm-bk").first().waitFor({ timeout: 10000 });
  if (await frame.getByText("Studio visit").count()) throw new Error("a salon is shown a studio visit instead of its own trade");
  // The home page's opening photo: first a header on it, then a layout that wants a second photo.
  const opening = frame.locator("[data-section=homepage]").first();
  const paper = () => frame.locator("[data-fm-header]").first().getAttribute("data-hdr-ink");
  await showList(page);
  await openHeaderPanel(page);
  const over = page.getByRole("group", { name: "On your opening photo" });
  if (await over.count()) {
    await over.getByRole("button", { name: "On it, light", exact: true }).click();
    await until(paper, v => v === "light", "the header didn't lie on the opening photo");
    await shot("header");
    await over.getByRole("button", { name: "Above it", exact: true }).click();
    await until(paper, v => !v, "the header stayed on the opening photo");
  } else throw new Error("no choice to put the header on the opening photo");
  await opening.locator("h1, h2").first().click();
  await left.getByRole("button", { name: "Opening", exact: true }).click();
  await left.getByRole("button", { name: /^Show all/ }).first().click();
  await left.locator('[data-design="PhotoOpeningSection~pair"]').click();
  await frame.locator("[data-photo-slot]").first().click();
  await left.getByText("Drop a photo here").waitFor({ timeout: 8000 });
  await shot("slot");
  await left.locator("button:has(img)").nth(1).click();
  await until(() => frame.locator("[data-photo-slot]").count(), n => n === 0, "the chosen photo didn't fill its place");
}, "?starter=mix-your-own/calm&sells=hair&starterPages=1&goods=starter-salon&bookings=1");

await check("built by hand, a clothing shop: a dot on a photo is dragged to its place, and Undo puts it back", desktop, async page => {
  await previewReady(page);
  const until = async (read, want, problem) => { for (let i = 0; i < 40; i++) { if (want(await read())) return; await page.waitForTimeout(150); } throw new Error(`${problem} (${await read()})`); };
  const frame = page.frameLocator("iframe").first();
  await openAdd(page);
  await page.getByRole("textbox", { name: "Find a part" }).fill("photo and its products");
  await page.getByRole("dialog").getByText("Photo and its products", { exact: true }).click();
  const dot = frame.locator("[data-dot]").first();
  await dot.waitFor({ timeout: 10000 });
  await dot.scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  const at = () => dot.evaluate(el => `${el.style.left} ${el.style.top}`), was = await at();
  const b = await dot.boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 40, y + 30, { steps: 4 }); await page.mouse.move(x + 90, y + 60, { steps: 4 }); await page.mouse.up();
  await until(at, v => v !== was, "the dot didn't move");
  const now = await at();
  await page.waitForTimeout(800);
  if (await at() !== now) throw new Error("the dot jumped back after it was dropped");
  await page.getByRole("button", { name: /^Undo/ }).first().click();
  await until(at, v => v === was, "Undo didn't put the dot back");
}, "?starter=mix-your-own/crisp&sells=clothing&starterPages=1&goods=starter-wardrobe");

await check("link and book pickers save the same strings as typed links", desktop, async page => {
  await openAdd(page);
  await page.locator("[data-library-type=ImageWithTextSection] .studio-library-card").first().click();
  await openMore(page, "words");
  await page.getByRole("button", { name: "Choose link: Button goes to" }).click();
  await page.getByRole("combobox", { name: "Find a page, category or book" }).fill("about");
  await page.keyboard.press("Enter");
  await page.locator("[data-picker-kind=link]", { hasText: "About" }).first().waitFor({ timeout: 5000 });
  await page.getByRole("button", { name: "Choose link: Button goes to" }).click();
  if ((await page.getByLabel("Button goes to (address)").inputValue()) !== "/page/about") throw new Error("the picked page did not fill the link");
  await page.keyboard.press("Escape");
  await openAdd(page);
  await page.locator("[data-library-type=ProductShowcaseGridSection] .studio-library-card").first().click();
  await page.getByLabel("Which books").selectOption("manual");
  await page.getByRole("button", { name: /^Add a book: / }).click();
  await page.getByRole("combobox", { name: "Find a book to add" }).fill("paper");
  await page.keyboard.press("Enter");
  await savedByItself(page);
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const saved = (await calls(page)).filter(c => c.method === "saveDesign").pop();
  const sections = saved.args[0].design.heroPage.sections;
  const banner = sections.find(s => s.type === "ImageWithTextSection");
  if (banner?.settings?.ctaUrl !== "/page/about") throw new Error(`saved ctaUrl is ${banner?.settings?.ctaUrl}`);
  const grid = sections.find(s => s.type === "ProductShowcaseGridSection");
  if (grid?.settings?.productSource !== "manual" || grid?.settings?.manualSlugs !== "paper-weather") throw new Error(`saved grid source ${grid?.settings?.productSource} / ${grid?.settings?.manualSlugs}`);
  // The preview shows only the picked book.
  const frame = page.frameLocator("iframe").first();
  await frame.locator("[data-fm-section] .fm-card-title", { hasText: "Paper Weather" }).first().waitFor({ timeout: 15000 });
  // Paper Weather is also in the grid before the pick reaches the preview, so wait for the unpicked book to leave.
  await frame.locator("[data-fm-section] .fm-card-title", { hasText: "Night Pages" }).first().waitFor({ state: "detached", timeout: 15000 })
    .catch(() => { throw new Error("the grid still shows a book that was not picked"); });
});

await check("right-click a section to move it to another page, and Undo brings it back", desktop, async page => {
  await openAdd(page);
  await page.locator("[data-library-type=NewsletterSection] .studio-library-card").first().click();
  await expectText(page, "Home · 1 section");
  await showList(page);
  await page.locator(".studio-outline .studio-tree-row").first().click({ button: "right" });
  await page.getByRole("menuitem", { name: "Move to another page…" }).click();
  const dialog = page.getByRole("dialog", { name: /Move section to another page/ });
  await dialog.getByLabel("Page").selectOption({ label: "About" });
  await dialog.getByRole("button", { name: "Move", exact: true }).click();
  await expectText(page, "Home · 0 sections");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expectText(page, "Home · 1 section");
});

await check("pick several sections and hide them together", desktop, async page => {
  for (let i = 0; i < 2; i++) {
    await openAdd(page);
    await page.locator("[data-library-type=NewsletterSection] .studio-library-card").first().click();
  }
  await expectText(page, "Home · 2 sections");
  await showList(page);
  const labels = page.locator(".studio-outline .studio-tree-row > .studio-tree-label");
  await labels.nth(0).click({ modifiers: [mod] });
  await labels.nth(1).click({ modifiers: [mod] });
  const bar = page.getByRole("toolbar", { name: "Selected sections" });
  await bar.getByText("2 selected").waitFor({ timeout: 5000 });
  await bar.getByRole("button", { name: "Hide" }).click();
  await page.waitForFunction(() => document.querySelectorAll(".studio-outline .studio-tree-row[data-hidden=true]").length === 2);
});

await check("Style › Show on page selects that part, opening the bag when needed", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await rail(page, "Style").click();
  await page.getByText("Where is it on the shop?").first().waitFor({ timeout: 5000 });
  await page.getByRole("button", { name: "Show Header & announcement bar on the page" }).click();
  await page.locator("[data-studio-element-inspector]").waitFor({ timeout: 10000 });
  await rail(page, "Style").click();
  await page.getByRole("button", { name: "Show Cart drawer (shopping bag) on the page" }).click();
  const frame = page.frameLocator("iframe").first();
  await frame.locator("[role=dialog][data-studio-label='Cart drawer']").waitFor({ state: "visible", timeout: 10000 });
  await page.locator("[data-studio-element-inspector][aria-label='Shopping bag settings']").waitFor({ timeout: 10000 });
});

await check("every Show on page button selects its part or opens its settings, never a dead end", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const openHome = async () => {
    await rail(page, "Style").click();
    await settingsHome(page);
    await page.getByText("Where is it on the shop?").first().waitFor({ timeout: 5000 });
  };
  await openHome();
  const names = await page.getByRole("button", { name: /^Show .+ on the page$/ }).evaluateAll(els => els.map(e => e.getAttribute("aria-label")));
  // These parts always render on their page in the fixture, so they must open in the inspector.
  const mustSelect = ["Header & announcement bar", "Customer accounts", "Badges & shop labels", "Custom pages", "Checkout"];
  const outcomes = [];
  for (const name of names) {
    await openHome();
    await page.getByRole("button", { name, exact: true }).click();
    const title = name.replace(/^Show /, "").replace(/ on the page$/, "");
    const outcome = await Promise.race([
      page.locator("[data-studio-element-inspector]").waitFor({ timeout: 12000 }).then(() => "selected"),
      page.getByText(`${title} isn't showing on this page right now`).waitFor({ timeout: 12000 }).then(() => "settings"),
    ]).catch(() => "nothing");
    outcomes.push(`${title}: ${outcome}`);
    if (outcome === "nothing") throw new Error(`Show on page did nothing for ${title}`);
    if (mustSelect.some(m => title.startsWith(m)) && outcome !== "selected") throw new Error(`${title} opened its settings instead of the part`);
    if (outcome === "selected") await settingsBack(page).click().catch(() => {});
  }
  console.log("    " + outcomes.join(" · "));
});

await check("Show on page works when that custom page is already open", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.getByRole("button", { name: "Page to edit" }).click();
  await page.locator('[data-page-card="page:about"]').click();
  await expectText(page, "Preview connected", 30000);
  await rail(page, "Style").click();
  await page.getByRole("button", { name: /^Show Custom pages/ }).click();
  await page.locator("[data-studio-element-inspector]").waitFor({ timeout: 12000 });
  const picked = await page.getByRole("button", { name: "Page to edit" }).textContent();
  if (!/About/.test(picked || "")) throw new Error(`Page to edit changed to ${picked}`);
});

await check("Text & labels: a group is a list of things, a thing opens on its own page, and Find anything opens the word where it lives", desktop, async page => {
  await rail(page, "Text & labels").click();
  await page.getByRole("button", { name: /^Checkout/ }).first().click();
  const list = title => page.locator(`[data-words-list="${title}"]`);
  await list("Pay button").waitFor({ timeout: 5000 });
  if (await page.locator("[data-copy-key]").count()) throw new Error("the words show before a thing is picked");
  await list("Gift cards").click();
  const topic = page.locator("[data-words-topic]");
  await topic.locator("[data-copy-key]").first().waitFor({ timeout: 5000 });
  // Words only a screen reader says stay folded until asked for.
  const before = await topic.locator("[data-copy-key]").count();
  await topic.locator("[data-read-aloud] > button").click();
  if (!(await topic.locator("[data-copy-key]").count() > before)) throw new Error("Read aloud opened no words");
  // The path's group name goes back to the list of things.
  await page.locator("[data-studio-breadcrumb]").getByRole("button", { name: "Checkout", exact: true }).click();
  await list("Pay button").waitFor({ timeout: 5000 });
  await barButton(page, "Find").click();
  await page.getByRole("combobox", { name: "Find a setting, text, page, section or action" }).fill("Wishlist empty message");
  await page.waitForTimeout(500);
  await page.keyboard.press("Enter");
  await page.locator('[data-words-topic="Wishlist"] [data-copy-key="wishlistEmpty"]').waitFor({ timeout: 5000 });
});

await check("Every setting: a group is a list of things, a thing opens on its own page, a switch opens its own settings, and Back goes up one step", desktop, async page => {
  await openStyleCategory(page, "Cart drawer (shopping bag)");
  const rows = page.locator("[data-style-list]"), panel = page.locator("#studio-left");
  if (await rows.count() < 8) throw new Error("the bag's settings are not a list of things");
  if (await page.locator("[data-style-key]").count()) throw new Error("the list already shows settings");
  await rows.filter({ hasText: "Free shipping bar" }).click();
  await panel.getByRole("heading", { name: "Free shipping bar" }).waitFor({ timeout: 5000 });
  const inner = page.locator(".studio-topic-inner"), bar = panel.getByRole("switch").first();
  if (await bar.getAttribute("aria-checked") !== "true") await bar.click();
  await inner.waitFor({ timeout: 5000 });
  await bar.click();
  await inner.waitFor({ state: "detached", timeout: 5000 });
  await crumbBack(page).click();
  await rows.first().waitFor({ timeout: 5000 });
  await crumbBack(page).click();
  await page.locator(".studio-category-card").first().waitFor({ timeout: 5000 });
});

await check("Every setting: one element is picked from bands, and its colours open on their own page", desktop, async page => {
  await rail(page, "Style").click();
  await page.locator(".studio-advanced-toggle").first().click();
  await page.locator(".studio-category-card").filter({ has: page.locator("strong", { hasText: /^Search$/ }) }).click();
  await page.locator(".studio-topics-band", { hasText: "Before typing" }).waitFor({ timeout: 5000 });
  await page.locator(".studio-region-row", { hasText: "Popular searches" }).click();
  await page.locator('[data-style-list]', { hasText: "Colours" }).click();
  await page.locator('[data-style-key^="regions."]').first().waitFor({ timeout: 5000 });
  if (await page.locator('[data-style-key^="regions."]').count() > 3) throw new Error("the colours page shows other settings too");
});

await check("Every setting on a phone fits the screen", { width: 390, height: 844 }, async page => {
  for (const name of ["Book cards in the shop grid", "Checkout page"]) {
    await settingsHome(page);
    await page.locator(".studio-category-card").filter({ has: page.locator("strong", { hasText: name }) }).first().click();
    const rows = page.locator("[data-style-list]");
    for (let i = 0; i < await rows.count(); i++) {
      await rows.nth(i).click();
      await page.locator("[data-style-topic]").waitFor({ timeout: 5000 });
      const wide = await page.locator("#studio-left").evaluate(el => [...el.querySelectorAll("*")].filter(x => x.getBoundingClientRect().right > innerWidth + 1).length);
      if (wide) throw new Error(`${wide} things run off the screen in ${name}, row ${i + 1}`);
      await crumbBack(page).last().click();
      await rows.first().waitFor({ timeout: 5000 });
    }
  }
}, "#designer?tab=style");

await check("a page's own settings: words and switches first, a row for each of the rest, and unsaved words stay while a row is open", desktop, async page => {
  await rail(page, "Pages").click();
  await page.getByRole("button", { name: "Edit About" }).click();
  await page.getByLabel("Page title").fill("About the press");
  await pageRow(page, "address");
  await page.getByRole("radio", { name: "Footer only" }).check();
  await pill(page).click();
  await page.locator("[data-page-row=address]", { hasText: "Footer only" }).waitFor({ timeout: 5000 });
  await page.getByRole("button", { name: "Save page" }).click();
  await expectText(page, "Page saved");
  const saved = (await calls(page)).filter(c => c.method === "updatePage").pop()?.args[1];
  if (saved?.title !== "About the press" || saved.showInNav !== false || saved.showInFooter !== true) throw new Error(`saved ${JSON.stringify(saved)}`);
});

await check("Text & labels on a phone fits the screen", { width: 390, height: 844 }, async page => {
  const { width } = await page.locator("#studio-left").boundingBox();
  if (width > 390) throw new Error(`the panel is ${width} wide on a 390 screen`);
}, "#designer?tab=text");

await check("page-only overrides are listed and can follow all pages", desktop, async page => {
  await rail(page, "Style").click();
  await page.getByRole("button", { name: "Page to edit" }).click();
  await page.getByRole("combobox", { name: "Find a page, collection or book" }).fill("shop page");
  await page.keyboard.press("Enter");
  const card = page.locator("[data-studio-page-overrides]");
  await card.locator("summary").click();
  const count = async () => Number(await card.locator(".studio-overrides-count").textContent());
  const before = await count();
  if (!(before > 0)) throw new Error("no page overrides listed for the live catalog page");
  await card.getByRole("button", { name: "Use the all-pages value" }).first().click();
  await page.waitForFunction(n => Number(document.querySelector("[data-studio-page-overrides] .studio-overrides-count")?.textContent) === n - 1, before);
}, "?live=1");

await check("deleting a section is instant and Undo brings it back", desktop, async page => {
  await openAdd(page);
  await page.locator("[data-library-type=NewsletterSection] .studio-library-card").first().click();
  await expectText(page, "Home · 1 section");
  await page.frameLocator("iframe").first().locator("[role=toolbar]").getByRole("button", { name: "Delete", exact: true }).click({ timeout: 15000 });
  await expectText(page, "Home · 0 sections");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expectText(page, "Home · 1 section");
  const title = await page.getByRole("button", { name: "Undo (Ctrl+Z)" }).getAttribute("title");
  if (!/Undo: Add Newsletter/.test(title || "")) throw new Error(`undo button says "${title}"`);
});

await check("? opens the keyboard shortcuts", desktop, async page => {
  await page.locator("body").press("?");
  await page.getByRole("dialog", { name: "Keyboard shortcuts" }).waitFor({ timeout: 5000 });
});

await check("a Studio link opens the right page and tool", desktop, async page => {
  await page.waitForFunction(() => document.querySelector("[aria-label='Page to edit']")?.textContent?.includes("Paper Weather"));
  const pressed = await rail(page, "Style").getAttribute("aria-pressed");
  if (pressed !== "true") throw new Error("the link did not open Style");
}, "#designer?b=paper-weather&tab=style");

await check("Media lists a library image and opens its details", desktop, async page => {
  await rail(page, "Photos").click();
  const card = page.locator("[data-media-id='m-riso-print']");
  await card.waitFor({ timeout: 10000 });
  const thumbLoaded = await card.locator("img").evaluate(img => img.complete && img.naturalWidth > 0);
  if (!thumbLoaded) throw new Error("the fixture image thumbnail did not load");
  await page.getByRole("button", { name: /^No description/ }).click();
  await card.waitFor({ timeout: 5000 });
  await card.click();
  await expectText(page, "Where it's used");
  await expectText(page, "Not used anywhere yet");
  await page.getByRole("table", { name: "Sizes shoppers download" }).waitFor({ timeout: 5000 });
  await page.getByLabel("Picture description").fill("Red dot on yellow paper");
  await page.getByRole("button", { name: "Save description" }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveMedia" && c.args[0].alt === "Red dot on yellow paper"));
});

await check("Media › Free photos: search public-domain photos, add one, and it lands in the library with its title as the description", desktop, async page => {
  await rail(page, "Photos").click();
  await page.locator("[data-free-photos]").click();
  await page.getByText("Search for what the photo should show.").waitFor({ timeout: 5000 });
  await page.getByLabel("Search free photos").fill("bread");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  const first = page.locator("[data-free-photo]").first();
  await first.waitFor({ timeout: 5000 });
  if ((await page.locator("[data-free-photo]").count()) !== 3) throw new Error("expected the three sample photos");
  await page.getByRole("button", { name: "Add Bread on a board to your library" }).click();
  await expectText(page, "Where it's used");
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveMedia" && c.args[0].alt === "Bread on a board"));
  const asked = (await calls(page)).filter(c => c.method === "photoSearch").map(c => c.args[0]);
  if (asked[0]?.q !== "bread" || asked[1]?.op !== "fetch") throw new Error(`asked ${JSON.stringify(asked)}`);
});

await check("Media › Edit photo: turn, crop square and brighten a picture, then save it as a copy and over the original", desktop, async page => {
  await rail(page, "Photos").click();
  await page.locator("[data-media-id='m-riso-print']").first().click();
  await page.locator("[data-photo-edit]").click();
  const preview = page.locator("[data-photo-preview] canvas");
  await preview.waitFor({ timeout: 10000 });
  const save = page.locator("[data-photo-save]");
  if (!(await save.isDisabled())) throw new Error("Save changes should wait for a change");
  await page.getByRole("button", { name: "Right" }).click();
  await page.locator("[data-crop-shape='square']").click();
  await page.locator("[data-photo-slider='brightness']").fill("20");
  await page.waitForFunction(() => { const c = document.querySelector("[data-photo-preview] canvas"); return c && c.width === c.height; });
  await page.locator("[data-photo-copy]").click();
  await expectText(page, "Edited copy added to your library.");
  await expectText(page, "Where it's used");
  await page.locator("[data-photo-edit]").click();
  await preview.waitFor({ timeout: 10000 });
  await page.locator("[data-crop-shape='other']").click();
  const ratio = page.locator(".studio-photo-ratio");
  await ratio.getByLabel("Width").fill("5");
  await ratio.getByLabel("Height").fill("2");
  await page.locator("[data-photo-save]").click();
  await page.locator("[data-photo-edit]").waitFor({ timeout: 10000 });
  const saves = (await calls(page)).filter(c => c.method === "saveMedia").map(c => c.args[0]);
  if (saves.length < 2) throw new Error(`expected two saved pictures, got ${saves.length}`);
});

await check("an image field picks from the library; the preview gets srcset", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openAdd(page);
  await page.locator("[data-library-type=ImageBannerSection] .studio-library-card").first().click();
  await openMore(page, "words"); // it arrives with a photo on it, so the box for another waits under More choices
  await page.locator("[data-media-choose='imageUrl']").click();
  const dialog = page.getByRole("dialog", { name: /Choose an image/ });
  await dialog.locator("[data-media-id='m-riso-print']").click();
  await dialog.waitFor({ state: "detached", timeout: 5000 });
  const frame = page.frameLocator("iframe").first();
  await frame.locator("img[srcset*='480w']").first().waitFor({ state: "attached", timeout: 15000 });
});

await check("Media explains a library whose rules aren't deployed", desktop, async page => {
  await rail(page, "Photos").click();
  await expectText(page, "The media library isn't switched on yet");
}, "?media=denied");

await check("Motion: blocks set to appear as you scroll get the motion CSS, and Play it on the page replays it", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openAdd(page);
  await page.locator("[data-library-type=CompositionSection] .studio-library-card").first().click();
  await openMore(page, "move");
  await page.locator("[data-section-style-key=revealBlocks] select").selectOption("fade-up");
  const frame = page.frames().find(f => /preview=true/.test(f.url()));
  if (!frame) throw new Error("no preview frame");
  await frame.waitForFunction(() => [...document.querySelectorAll("style")].some(s => s.textContent.includes('[data-motion="armed"] [data-fm-block]{opacity:0')), null, { timeout: 10000 });
  const sectionId = await frame.evaluate(() => document.querySelector("[data-motion-watch]")?.parentElement?.getAttribute("data-fm-section"));
  if (!sectionId) throw new Error("the section has no motion watcher");
  // Replay: the section is armed (blocks hidden) and then shown again.
  await frame.evaluate(id => { window.__motionSeen = []; const el = document.querySelector(`[data-fm-section="${id}"]`); new MutationObserver(() => window.__motionSeen.push(el.getAttribute("data-motion"))).observe(el, { attributes: true, attributeFilter: ["data-motion"] }); }, sectionId);
  await page.locator("[data-studio-panel='motion-preview']").getByRole("button", { name: "Play it on the page" }).click();
  await frame.waitForFunction(() => (window.__motionSeen || []).includes("armed") && window.__motionSeen.at(-1) === "shown", null, { timeout: 5000 });
  await frame.waitForFunction(id => getComputedStyle(document.querySelector(`[data-fm-section="${id}"] [data-fm-block]`)).opacity === "1", sectionId, { timeout: 5000 });
});

await check("Arrange on page: a Flexible composition block moves on the grid by keyboard and by dragging, and Undo restores it", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openAdd(page);
  await page.locator("[data-library-type=CompositionSection] .studio-library-card").first().click();
  const card = page.locator("[data-studio-panel='grid-arrange']");
  await card.waitFor({ timeout: 5000 });
  await card.getByRole("button", { name: "Arrange on page" }).click();
  const frame = page.frames().find(f => /preview=true/.test(f.url()));
  if (!frame) throw new Error("no preview frame");
  const box = frame.locator("[data-studio-grid] [data-grid-block]").first();
  await box.waitFor({ timeout: 10000 });
  const lastDesign = async () => {
    await savedByItself(page);
    await page.waitForTimeout(400);
    return (await calls(page)).filter(c => c.method === "saveDesign").pop().args[0].design;
  };
  const composition = d => d.heroPage.sections.filter(s => s.type === "CompositionSection").pop();
  // Keyboard: Shift + Right makes the block one column wider (a new composition's group starts eight wide).
  await box.focus();
  await page.keyboard.press("Shift+ArrowRight");
  await page.waitForFunction(() => document.querySelector("button[aria-label^='Undo']")?.getAttribute("title")?.includes("Resize block on grid"), null, { timeout: 5000 });
  let saved = await lastDesign();
  const first = composition(saved).settings.items[0];
  if (first.grid?.desktop?.span !== 9) throw new Error(`keyboard resize saved ${JSON.stringify(first.grid)}`);
  // Mouse: drag the resize corner left by about a third of the grid (four fewer columns).
  const handle = frame.locator("[data-studio-grid] [data-grid-block] [data-grid-resize]").first();
  await handle.waitFor({ timeout: 5000 });
  const hb = await handle.boundingBox();
  const gb = await frame.locator("[data-studio-grid]").boundingBox();
  if (!hb || !gb) throw new Error("no handle box");
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await page.mouse.down();
  await page.mouse.move(hb.x - gb.width / 3, hb.y + hb.height / 2, { steps: 8 });
  await page.mouse.up();
  await page.waitForFunction(() => document.querySelector("button[aria-label^='Undo']")?.getAttribute("title")?.includes("Place block on grid"), null, { timeout: 5000 });
  saved = await lastDesign();
  const dragged = composition(saved).settings.items[0].grid.desktop.span;
  if (!(dragged >= 4 && dragged <= 6)) throw new Error(`drag saved span ${dragged}`);
  // Undo twice brings back the original placement.
  await page.getByRole("button", { name: /^Undo/ }).click();
  await page.getByRole("button", { name: /^Undo/ }).click();
  saved = await lastDesign();
  if (composition(saved)?.settings.items[0].grid?.desktop?.span !== 8) throw new Error("Undo did not restore the placement");
  await card.getByRole("button", { name: "Stop arranging" }).click();
  await frame.locator("[data-studio-grid]").waitFor({ state: "detached", timeout: 5000 });
});

await check("Brand kit: a logo's colour becomes a palette, the canvas previews it, Apply is one undoable change", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const lastDesign = async () => {
    await savedByItself(page);
    await page.waitForTimeout(400);
    return (await calls(page)).filter(c => c.method === "saveDesign").pop().args[0].design;
  };
  await page.getByRole("button", { name: "Designer menu" }).click();
  await page.getByRole("menuitem", { name: "Brand kit…" }).click();
  const kit = page.locator("[data-studio-brand-kit]");
  await kit.waitFor({ timeout: 5000 });
  // A red square on white, drawn in the page and handed to the file input like a real upload.
  const b64 = await page.evaluate(() => {
    const c = document.createElement("canvas"); c.width = c.height = 40;
    const x = c.getContext("2d"); x.fillStyle = "#ffffff"; x.fillRect(0, 0, 40, 40); x.fillStyle = "#e8402a"; x.fillRect(8, 8, 24, 24);
    return c.toDataURL("image/png").split(",")[1];
  });
  await kit.locator('input[aria-label="Upload your logo"]').setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: Buffer.from(b64, "base64") });
  await kit.getByText("Colours found").waitFor({ timeout: 15000 });
  await kit.getByRole("button", { name: "Next" }).click();
  await kit.locator("[data-palette='logo-light']").click();
  const frame = page.frames().find(f => /preview=true/.test(f.url()));
  if (!frame) throw new Error("no preview frame");
  await frame.waitForFunction(() => /250, 248, 244/.test(document.querySelector("header[data-fm-header]")?.getAttribute("style") || ""), null, { timeout: 10000 });
  await kit.getByRole("button", { name: "Next" }).click();
  await kit.locator("[data-personality='bold']").click();
  await kit.getByRole("button", { name: "Next" }).click();
  await kit.locator("[data-home='keep']").click();
  await kit.getByRole("button", { name: "Next" }).click();
  await kit.locator("[data-brand-summary]").getByText(/Anton headings/).waitFor({ timeout: 5000 });
  const homeBefore = await page.evaluate(() => { const f = window.__studioFixture.settings; return ((f.draftDesign || f.design || {}).heroPage?.sections || []).length; });
  await kit.getByRole("button", { name: "Apply brand kit" }).click();
  await page.waitForFunction(() => document.querySelector("button[aria-label^='Undo']")?.getAttribute("title")?.includes("Apply brand kit"), null, { timeout: 5000 });
  let saved = await lastDesign();
  if (saved.backgroundColor !== "#faf8f4" || saved.headingFont !== "Anton" || !/^#e8402a$/i.test(saved.primaryColor)) {
    throw new Error(`brand kit saved ${JSON.stringify({ bg: saved.backgroundColor, font: saved.headingFont, accent: saved.primaryColor })}`);
  }
  if (!String(saved.logoUrl || "").includes("example.invalid")) throw new Error("the uploaded logo was not set");
  if ((saved.heroPage?.sections || []).length !== homeBefore) throw new Error("Keep my Home page changed Home");
  if (!(saved.colorSchemes || []).some(s => s.id === "brand-accent")) throw new Error("no Brand colour scheme");
  await page.getByRole("button", { name: /^Undo/ }).first().click();
  saved = await lastDesign();
  if (saved.backgroundColor === "#faf8f4") throw new Error("Undo did not take the brand kit back");
});

await check("Block position moves the selected placement and Undo restores it", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openAdd(page);
  await page.locator("[data-library-type=CompositionSection] .studio-library-card").first().click();
  await page.locator(".studio-section-blocks-add").getByRole("button", { name: /^Add / }).click();
  await page.locator("[data-studio-block-picker] [data-block-choice='new:image']").click();
  await openMore(page, "order");
  const position = page.locator(".studio-inspector").getByRole("combobox", { name: "Block position" });
  await position.waitFor({ timeout: 8000 });
  const initial = await position.inputValue();
  if (Number(initial) < 1) throw new Error("Expected a new block after the starter blocks");
  await position.selectOption("0");
  await page.waitForFunction(() => document.querySelector("[data-studio-more-group=order] select")?.value === "0", null, { timeout: 5000 });
  await page.locator("button[aria-label^='Undo']").first().click();
  await page.waitForFunction(was => document.querySelector("[data-studio-more-group=order] select")?.value === was, initial, { timeout: 5000 });
  if (await position.inputValue() !== initial) throw new Error("Undo did not restore the block position");
});

await check("Block picker: pointing at a block tries it on the page, clicking adds it, and Undo removes it", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openAdd(page);
  await page.locator("[data-library-type=CompositionSection] .studio-library-card").first().click();
  await page.locator(".studio-section-blocks-add").getByRole("button", { name: /^Add / }).click();
  const picker = page.locator("[data-studio-block-picker]");
  await picker.getByText(/Adding to/).waitFor({ timeout: 5000 });
  await picker.locator("[data-block-choice='new:image']").hover();
  const frame = page.frameLocator("iframe").first();
  await frame.locator("[data-fm-block='__studio-block-candidate']").first().waitFor({ state: "attached", timeout: 10000 });
  await picker.getByText("Showing Picture on the page").waitFor({ timeout: 5000 });
  await picker.locator("[data-block-choice='new:image']").click();
  await page.waitForFunction(() => document.querySelector("button[aria-label^='Undo']")?.getAttribute("title")?.includes("Add Picture"), null, { timeout: 5000 });
  await frame.locator("[data-fm-block='__studio-block-candidate']").waitFor({ state: "detached", timeout: 10000 });
  const lastDesign = async () => {
    await savedByItself(page);
    await page.waitForTimeout(400);
    return (await calls(page)).filter(c => c.method === "saveDesign").pop().args[0].design;
  };
  const composition = d => d.heroPage.sections.filter(s => s.type === "CompositionSection").pop();
  let saved = await lastDesign();
  const items = composition(saved).settings.items;
  if (items[items.length - 1]?.type !== "image") throw new Error(`no picture block added: ${JSON.stringify(items.map(b => b.type))}`);
  if (JSON.stringify(saved).includes("__studio-block-candidate")) throw new Error("the try-on block leaked into the saved draft");
  await page.getByRole("button", { name: /^Undo/ }).click();
  saved = await lastDesign();
  if (composition(saved).settings.items.length !== items.length - 1) throw new Error("Undo did not remove the added block");
  // Closing the picker without adding takes the try-on block and its "not added yet" label off the page.
  await page.locator(".studio-section-blocks-add").getByRole("button", { name: /^Add / }).click();
  await picker.locator("[data-block-choice='new:button']").hover();
  await frame.locator("[data-fm-block='__studio-block-candidate']").first().waitFor({ state: "attached", timeout: 10000 });
  await frame.getByText("Preview · not added yet").first().waitFor({ timeout: 5000 });
  await picker.getByRole("button", { name: "Back to sections" }).click();
  await frame.locator("[data-fm-block='__studio-block-candidate']").waitFor({ state: "detached", timeout: 10000 });
  await page.waitForTimeout(500);
  if (await frame.getByText("Preview · not added yet").count()) throw new Error("the preview still labels the closed try-on block");
});

await check("Copy block in one section and paste it into another section of the same kind", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const addComposition = async () => {
    await openAdd(page);
    await page.locator("[data-library-type=CompositionSection] .studio-library-card").first().click();
    await page.locator("[data-studio-section-blocks]").waitFor({ timeout: 5000 });
  };
  await addComposition();
  await page.locator(".studio-section-blocks-add").getByRole("button", { name: /^Add / }).click();
  await page.locator("[data-studio-block-picker] [data-block-choice='new:text']").click();
  await openMore(page, "reuse");
  await page.locator("[data-studio-panel='block-clipboard']").getByRole("button", { name: "Copy block" }).click();
  await expectText(page, "Block copied");
  await rail(page, "Page").click();
  await addComposition();
  await page.locator("[data-studio-section-blocks]").getByRole("button", { name: "Paste copied block" }).click();
  await page.waitForFunction(() => document.querySelector("button[aria-label^='Undo']")?.getAttribute("title")?.includes("Paste block"), null, { timeout: 5000 });
  await savedByItself(page);
  await page.waitForTimeout(400);
  const sections = (await calls(page)).filter(c => c.method === "saveDesign").pop().args[0].design.heroPage.sections.filter(s => s.type === "CompositionSection");
  if (sections.length !== 2) throw new Error(`expected two compositions, got ${sections.length}`);
  const copied = sections[0].settings.items.find(b => b.title === "New heading");
  const pasted = sections[1].settings.items.find(b => b.title === "New heading");
  if (!copied || !pasted) throw new Error("the copied block was not pasted");
  if (copied.id === pasted.id) throw new Error("the pasted block kept the original's id");
});

await check("Add a page: finished pages as pictures; one click adds a draft with its parts, which is then put online", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await rail(page, "Pages").click();
  await page.locator("[data-new-page]").click();
  const gallery = page.locator("[data-studio-add-page]");
  await gallery.locator('[data-finished-page="shipping"] iframe').waitFor({ timeout: 45000 });
  await gallery.locator('[data-finished-page="shipping"]').click();
  await expectText(page, "Your Shipping and returns page is ready");
  await gallery.waitFor({ state: "detached", timeout: 5000 });
  const shown = page.frameLocator('iframe[title="Live preview"]');
  await shown.locator(".fm-table").getByText("Nearby countries").waitFor({ timeout: 15000 });
  const made = (await calls(page)).filter(c => c.method === "createPage").pop()?.args[0];
  if (made?.status !== "draft" || made.slug !== "shipping-returns" || !made.sample) throw new Error(`the page was added as ${JSON.stringify(made)}`);
  const parts = (await savedDraft(page))["page:shipping-returns"]?.sections?.map(x => x.type).join();
  if (parts !== "PageContentSection,TableSection,FAQSection") throw new Error(`its parts are ${parts}`);
  // The table starts where the page's own words do.
  const lefts = await shown.locator("h1, .fm-table-side, h2.fm-plain-head").evaluateAll(els => els.map(el => Math.round(el.getBoundingClientRect().left)));
  if (Math.abs(lefts[0] - lefts[1]) > 1) throw new Error(`the page's parts don't line up: ${lefts}`);
  if (process.env.STUDIO_SHOTS) await page.screenshot({ path: `${process.env.STUDIO_SHOTS}/finished-page.png` });
  await page.locator("[data-page-offline]").getByRole("button", { name: "Put it online" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Put it online" }).click();
  await expectText(page, "is online");
  const patch = (await calls(page)).filter(c => c.method === "updatePage").pop()?.args[1];
  if (patch?.status !== "published") throw new Error(`put online with ${JSON.stringify(patch)}`);
  await page.locator("[data-page-offline]").waitFor({ state: "detached", timeout: 5000 });
});

await check("blog: a new post saves with its date, the blog page lists it, and the post shows its date", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await rail(page, "Pages").click();
  const blog = page.locator("[data-studio-blog]");
  await blog.getByRole("button", { name: "New post" }).click();
  await page.getByPlaceholder("e.g. Spring titles are here").fill("Spring titles");
  await page.locator(".studio-page-body .ql-editor").fill("Three new books arrive this spring.");
  await page.getByLabel(/Published/).check();
  await pageRow(page, "date");
  await page.getByLabel("Date", { exact: true }).fill("2026-11-30");
  await page.getByRole("button", { name: "Create post" }).click();
  await expectText(page, "Page saved");
  const made = (await calls(page)).filter(c => c.method === "createPage").pop()?.args[0];
  if (made?.kind !== "post" || made.publishedOn !== "2026-11-30" || made.showInNav !== false) throw new Error(`post saved as ${JSON.stringify(made)}`);
  const frame = () => page.frames().find(f => /preview=true/.test(f.url()));
  await page.waitForFunction(() => document.querySelector("iframe")?.contentWindow?.location.href.includes("/page/spring-titles"), null, { timeout: 8000 });
  await frame().waitForSelector("[data-post-date] time[datetime='2026-11-30']", { timeout: 10000 });
  await pill(page).click();
  await page.getByRole("button", { name: "All pages" }).click();
  await blog.getByRole("button", { name: "Make a blog page" }).click();
  await page.getByRole("switch", { name: /List your blog posts on this page/ }).waitFor({ timeout: 5000 });
  if (!(await page.getByRole("switch", { name: /List your blog posts on this page/ }).isChecked())) throw new Error("the Journal starter does not list posts");
  await page.getByLabel(/Published/).check();
  await page.getByRole("button", { name: "Create page" }).click();
  await expectText(page, "Page saved");
  await page.waitForFunction(() => document.querySelector("iframe")?.contentWindow?.location.href.includes("/page/journal"), null, { timeout: 8000 });
  await frame().waitForSelector("[data-post-list] [data-blog-post='/page/spring-titles']", { timeout: 10000 });
});

await check("blog page: tag buttons show, a post shows its author and tags, a dated-ahead post is marked Scheduled", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  // The preview frame may be swapped while it loads: look for the part in whichever frame is there now.
  const seen = async (path, selector) => {
    for (let i = 0; i < 60; i++) {
      const f = page.frames().find(x => x.url().includes(path));
      if (f && await f.$(selector).catch(() => null)) return f;
      await page.waitForTimeout(250);
    }
    throw new Error(`${selector} never showed on ${path}`);
  };
  await page.frames().find(f => /preview=true/.test(f.url())).evaluate(() => { location.assign("/page/journal?preview=true"); });
  const journal = await seen("/page/journal", "[data-blog-tags] a");
  const tags = await journal.$$eval("[data-blog-tags] a", els => els.map(e => e.textContent.trim().toLowerCase()));
  if (tags.join() !== "all posts,events,new books,notes") throw new Error(`tag buttons read ${tags}`);
  await journal.evaluate(() => { location.assign("/page/spring-titles?preview=true"); });
  const post = await seen("/page/spring-titles", "[data-post-author]");
  const line = await post.$eval("[data-post-date]", el => el.textContent);
  if (!/By Mara Lin/.test(line) || !/New books/.test(line)) throw new Error(`post line reads ${line}`);
  await rail(page, "Pages").click();
  const row = page.locator("[data-studio-post='winter-fair']");
  if (!/Scheduled/.test(await row.textContent())) throw new Error("the dated-ahead post is not marked Scheduled");
}, "?blog=1");

await check("shop language: French loads on demand, fills the draft's words, and English takes them out again", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await rail(page, "Text & labels").click();
  const pick = page.locator("#studio-shop-language");
  await pick.selectOption("fr");
  await expectText(page, "French words added to the draft");
  if ((await pick.inputValue()) !== "fr") throw new Error("the language picker didn't move to French");
  await pick.selectOption("en");
  await expectText(page, "French words taken out of the draft");
});

await check("blog comments: a post that takes comments shows the form, a sent comment thanks the reader and saves nothing, and the switch saves", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const seen = async (path, selector) => {
    for (let i = 0; i < 60; i++) {
      const f = page.frames().find(x => x.url().includes(path));
      if (f && await f.$(selector).catch(() => null)) return f;
      await page.waitForTimeout(250);
    }
    throw new Error(`${selector} never showed on ${path}`);
  };
  await page.frames().find(f => /preview=true/.test(f.url())).evaluate(() => { location.assign("/page/open-studio?preview=true"); });
  const closed = await seen("/page/open-studio", "[data-post-date]");
  if (await closed.$("[data-post-comments]")) throw new Error("a post with comments off shows the comment form");
  await closed.evaluate(() => { location.assign("/page/spring-titles?preview=true"); });
  const post = await seen("/page/spring-titles", "[data-post-comments] form");
  // Clicks in the preview act like a reader's instead of opening settings.
  await seeAsShopper(page).click();
  await post.locator("[data-post-comments] button[type=submit]").click();
  await post.waitForSelector("[data-post-comments] [role=alert]", { timeout: 5000 });
  await post.locator("[data-post-comments] input[autocomplete=name]").fill("Ruth");
  await post.locator("[data-post-comments] textarea").fill("Can't wait for the novel.");
  await post.locator("[data-post-comments] button[type=submit]").click();
  await post.waitForSelector("[data-comment-sent]", { timeout: 5000 });
  await page.getByRole("button", { name: "Back to editing" }).click();
  await rail(page, "Pages").click();
  await page.getByRole("button", { name: "Edit Open studio on Saturday" }).click();
  const sw = page.getByRole("switch", { name: /Let readers comment/ });
  if (await sw.getAttribute("aria-checked") !== "true") await sw.click();
  await page.getByRole("button", { name: "Save post" }).click();
  await expectText(page, "Page saved");
  const saved = (await calls(page)).filter(c => c.method === "updatePage").pop();
  if (!saved || saved.args[1]?.commentsOn !== true) throw new Error(`the switch saved ${JSON.stringify(saved?.args)}`);
}, "?blog=1");

await check("an app's website block: Add section › Apps lists it, the preview shows its card, the settings pick the app", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openAdd(page);
  const library = page.locator("[data-studio-library]");
  await library.locator("[data-library-view=apps]").click();
  await library.locator('[data-library-design="AppBlockSection~app_0123456789abcdef"] button').first().click();
  const frame = page.frameLocator("iframe").first();
  const card = frame.locator("[data-app-block-preview]");
  await card.waitFor({ timeout: 15000 });
  if (!(await card.textContent())?.includes("Kind Words shows its reviews here on your live shop.")) throw new Error(`the card read ${await card.textContent()}`);
  if (await frame.locator("[data-app-block-frame]").count()) throw new Error("the preview loaded the app's own page");
  await page.getByText("Reviews (Kind Words)").first().waitFor({ timeout: 5000 });
}, "?apps=1");

await check("without an app that offers a block, Add section has no Apps kind", desktop, async page => {
  await openAdd(page);
  const library = page.locator("[data-studio-library]");
  await library.locator("[data-library-kind]").first().waitFor({ timeout: 5000 });
  if (await library.locator('[data-library-kind="apps"]').count()) throw new Error("an empty Apps group showed");
  if (await library.locator('[data-library-type="AppBlockSection"]').count()) throw new Error("the plain app block card showed");
});

await check("a form: the Custom order design shows its questions, asks again for a blank one, then thanks without sending", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openAdd(page);
  const library = page.locator("[data-studio-library]");
  await library.locator('[data-library-design="FormSection~order"] button').first().click();
  const frame = page.frameLocator("iframe").first();
  const form = frame.locator("[data-form-section]").last();
  await form.getByText("How many?").waitFor({ timeout: 15000 });
  await form.getByText("Other", { exact: true }).waitFor({ timeout: 5000 });
  await seeAsShopper(page).click();
  await form.getByLabel(/Your name/).fill("Ada");
  await form.getByLabel(/^Email/).fill("ada@example.com");
  await form.getByRole("button", { name: "Send" }).click();
  await form.getByText("Please answer this one.").first().waitFor({ timeout: 5000 });
  await form.getByLabel(/What would you like/).fill("A blue tote");
  await form.getByLabel(/How many/).fill("3");
  await form.getByRole("radio", { name: "Other" }).check();
  await form.getByLabel("Budget: Other").fill("About $50");
  await form.getByRole("button", { name: "Send" }).click();
  await form.getByRole("status").waitFor({ timeout: 5000 });
  if (await page.evaluate(() => window.__studioFixture.calls.some(c => /contact/i.test(c.method)))) throw new Error("the preview sent a message");
});

await check("a password page: Pages › About › Ask for a password needs a password, then saves it with the page", desktop, async page => {
  await rail(page, "Pages").click();
  await page.getByRole("button", { name: "Edit About" }).click();
  await pageRow(page, "readers");
  await page.getByRole("radio", { name: "People with the password" }).check();
  await page.getByRole("button", { name: "Save page" }).click();
  await expectText(page, "Give the page a password of at least 4 letters or numbers.");
  await page.locator("[data-page-password] input[type=text]").fill("trade2027");
  await page.getByRole("button", { name: "Save page" }).click();
  await expectText(page, "Page saved");
  const saved = (await calls(page)).filter(c => c.method === "updatePage").pop();
  if (saved?.args[1]?.status !== "password" || saved.args[1].password !== "trade2027") throw new Error(`saved ${JSON.stringify(saved?.args?.[1])}`);
});

await check("reusable list: FAQ questions saved as a list show in a second FAQ section, and both save linked", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  for (let i = 0; i < 2; i++) {
    await openAdd(page);
    await page.locator("[data-library-type=FAQSection] .studio-library-card").first().click();
  }
  await showList(page);
  const label = n => page.locator(".studio-outline .studio-tree-label").filter({ hasText: /FAQ|QUESTIONS/i }).nth(n);
  await label(0).click();
  await openMore(page, "reuse");
  await page.locator("[data-studio-list-save]").click();
  await page.getByLabel("Name").fill("Shipping questions");
  await page.getByRole("button", { name: "Save list" }).click();
  await expectText(page, "Reusable list: Shipping questions");
  await showList(page);
  await label(1).click();
  await openMore(page, "reuse");
  await page.getByLabel("Show a saved list here").selectOption({ label: "Shipping questions (3)" });
  await expectText(page, "Shown in 1 other place too");
  await savedByItself(page);
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const design = await page.evaluate(() => window.__studioFixture.calls.filter(c => c.method === "saveDesign").pop().args[0].design);
  const faqs = design.heroPage.sections.filter(s => s.type === "FAQSection");
  if (design.sharedLists?.length !== 1) throw new Error(`expected one list, got ${design.sharedLists?.length}`);
  if (!faqs.every(s => s.settings.sharedListId === design.sharedLists[0].id)) throw new Error("both FAQ sections should show the list");
});

await check("Header and footer colour schemes reach the preview", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await rail(page, "Style").click();
  await page.getByRole("button", { name: /^Colour schemes/ }).first().click();
  for (const part of ["header", "footer"]) {
    const select = page.locator(`[data-style-key="elementSchemes.${part}"] select`);
    await select.waitFor({ timeout: 5000 });
    const value = await select.locator("option").nth(1).getAttribute("value");
    await select.selectOption(value);
  }
  const frame = page.frames().find(f => /preview=true/.test(f.url()));
  if (!frame) throw new Error("no preview frame");
  await frame.waitForFunction(() => {
    const header = document.querySelector("header[data-fm-header]");
    const footer = document.querySelector("footer[data-fm-footer]");
    return header && footer && header.getAttribute("style")?.includes("var(--bg-color)") && getComputedStyle(header).getPropertyValue("--bg-color").trim()
      && footer.getAttribute("style")?.includes("var(--bg-color)");
  }, null, { timeout: 10000 });
});

await check("Design scales: a heading scale reaches the preview and a section's spacing step saves", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await rail(page, "Style").click();
  await page.getByRole("button", { name: /^Design scales/ }).first().click();
  const preview = page.locator("[data-studio-scale-preview]");
  await preview.getByText(/Choose a heading size scale/).waitFor({ timeout: 5000 });
  await openStyleField(page, "typeScale");
  await page.locator('[data-style-key="typeScale"] select').selectOption("perfect-fourth");
  await preview.getByText(/Page title \(h1\)/).waitFor({ timeout: 5000 });
  const frame = page.frames().find(f => /preview=true/.test(f.url()));
  if (!frame) throw new Error("no preview frame");
  await frame.waitForFunction(() => {
    const root = document.querySelector("[data-fm-store]");
    return root && getComputedStyle(root).getPropertyValue("--fm-step-4").includes("clamp(");
  }, null, { timeout: 10000 });
  // A section picks a spacing step on its Layout tab.
  await rail(page, "Page").click();
  await openAdd(page);
  await page.locator("[data-library-type=NewsletterSection] .studio-library-card").first().click();
  await openMore(page, "layout");
  await page.locator("[data-section-style-key=spacingStep] select").selectOption("l");
  await savedByItself(page);
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const saved = (await calls(page)).filter(c => c.method === "saveDesign").pop().args[0].design;
  if (saved.typeScale !== "perfect-fourth") throw new Error("the type scale was not saved");
  if (saved.heroPage.sections.find(s => s.type === "NewsletterSection")?.settings?.spacingStep !== "l") throw new Error("the spacing step was not saved");
});

await check("a new colour scheme reaches a section in the preview, and deleting it warns", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await rail(page, "Style").click();
  await page.getByRole("button", { name: /^Colour schemes/ }).first().click();
  const editor = page.locator("[data-studio-schemes]");
  await editor.getByRole("button", { name: "Add colour scheme" }).click();
  const scheme = editor.locator(".studio-scheme").last();
  const id = await scheme.getAttribute("data-scheme-id");
  await scheme.getByLabel("Scheme name").fill("Zine pink");
  await scheme.locator("[data-scheme-role=background] input:not([type=color])").fill("#ffdde1");
  await scheme.getByText(/Text on background \d/).waitFor({ timeout: 5000 });
  // Give a new section that scheme from its Style tab.
  await rail(page, "Page").click();
  await openAdd(page);
  // (Page also lists the built-in "Newsletter …" parts, so pick from the Add section dialog.)
  await page.locator("[data-library-type=NewsletterSection] .studio-library-card").first().click();
  await openMore(page, "background");
  await page.locator("[data-section-style-key=colorSchemeId] select").selectOption({ label: "Zine pink" });
  const preview = () => page.frames().find(f => /preview=true/.test(f.url()));
  const frame = preview();
  if (!frame) throw new Error("no preview frame");
  await frame.waitForFunction(schemeId => {
    const el = document.querySelector(`[data-fm-section][data-scheme="${schemeId}"]`);
    return el && getComputedStyle(el).getPropertyValue("--bg-color").trim() === "#ffdde1";
  }, id, { timeout: 10000 });
  await savedByItself(page);
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const saved = (await calls(page)).filter(c => c.method === "saveDesign").pop().args[0].design;
  if (!saved.colorSchemes?.some(s => s.id === id && s.name === "Zine pink" && s.v === 2)) throw new Error("saved draft is missing the new scheme");
  if (saved.heroPage.sections.find(s => s.type === "NewsletterSection")?.settings?.colorSchemeId !== id) throw new Error("the section did not save its scheme");
  // Deleting a scheme in use asks first; the section then falls back to the theme colours.
  await rail(page, "Style").click();
  // Look opens on the ready looks again; Every setting lists everything from the top.
  await page.getByRole("button", { name: /^Colour schemes/ }).first().click();
  const again = page.locator(`[data-studio-schemes] .studio-scheme[data-scheme-id="${id}"]`);
  await again.getByText("Used by 1 section").waitFor({ timeout: 5000 });
  await again.locator(".studio-scheme-head").click();
  await again.getByRole("button", { name: "Delete" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete colour scheme?" });
  await dialog.waitFor({ timeout: 5000 });
  await dialog.getByRole("button", { name: "Delete scheme" }).click();
  await frame.waitForFunction(() => document.querySelector("[data-fm-section]") && !document.querySelector("[data-fm-section][data-scheme]"), null, { timeout: 10000 });
});

await check("the wishlist page shows the one shop header and footer, listed in Page", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe").first();
  await frame.locator("header[data-section=navigation] [data-studio-label='Category bar']").first().waitFor({ state: "attached", timeout: 15000 });
  await frame.locator("footer[data-studio-label='Footer']").waitFor({ state: "attached", timeout: 5000 });
  // The wishlist's own title bar sits under the shop header as a plain row, not a second <header>.
  if (await frame.locator("header [data-store-region=wishlistHeader], header[data-store-region=wishlistHeader]").count()) throw new Error("the wishlist bar is still a header");
  await page.locator("[data-studio-header-open]").click();
  await page.locator("[data-piece-row=logo]").waitFor({ timeout: 15000 });
}, "#designer?t=wishlistPage");

await check("a Newsletter in the Pop-up group opens as a pop-up in the preview and saves to overlaySections", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const panel = page.locator(".studio-structure");
  await panel.locator("summary", { hasText: "Pop-ups" }).click();
  await panel.getByRole("button", { name: /^Pop-up sections/ }).click();
  await page.getByRole("region", { name: /^Every page · Pop-up/ }).waitFor({ timeout: 5000 });
  await openAdd(page);
  await page.locator("[data-library-type=NewsletterSection] .studio-library-card").first().click();
  const frame = page.frameLocator("iframe").first();
  await frame.locator("[role=dialog][data-studio-label='Pop-up'] [data-fm-section]").first().waitFor({ state: "visible", timeout: 10000 });
  await savedByItself(page);
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const save = (await calls(page)).findLast(c => c.method === "saveDesign");
  if (!save.args[0].design.overlaySections?.some(s => s.type === "NewsletterSection")) throw new Error("the pop-up section was not saved to overlaySections");
  if (save.args[0].design.heroPage?.sections?.some(s => s.type === "NewsletterSection")) throw new Error("the pop-up section also landed on the page");
});

await check("two announcement messages take turns in the preview", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await rail(page, "Style").click();
  await page.getByRole("button", { name: /^Header & announcement bar/ }).first().click();
  await page.locator("[data-style-list=announcement]").click();
  const editor = page.locator("[data-studio-panel=announcements]");
  await editor.getByRole("button", { name: "Add message" }).click();
  await editor.getByLabel("Message 1", { exact: true }).fill("First message");
  await editor.getByRole("button", { name: "Add message" }).click();
  await editor.getByLabel("Message 2", { exact: true }).fill("Second message");
  const frame = page.frameLocator("iframe").first();
  const bar = frame.locator("[data-studio-label='Announcement bar']").first();
  await bar.getByText("First message").first().waitFor({ timeout: 10000 });
  await bar.getByText("Second message").first().waitFor({ timeout: 10000 });
});

/** Page › Header and menu, then one of its rows (or straight to the pieces). */
async function openHeaderPanel(page, piece = "") {
  await page.locator("[data-studio-header-open]").click();
  await page.locator("[data-header-layout-choice]").first().waitFor({ timeout: 10000 });
  if (piece) await page.locator(`[data-piece-row=${piece}] .studio-tree-label`).click();
}
/** Page › Footer, then one of its rows (or straight to the pieces). */
async function openFooterPanel(page, piece = "") {
  await page.locator("[data-studio-footer-open]").click();
  await page.locator("[data-footer-layout-choice]").first().waitFor({ timeout: 10000 });
  if (piece) await page.locator(`[data-piece-row=${piece}] .studio-tree-label`).click();
}
const savedDraft = async page => {
  await savedByItself(page);
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  return (await calls(page)).filter(c => c.method === "saveDesign").pop().args[0].design;
};

await check("Header and menu: each layout redraws the header and keeps the same links", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openHeaderPanel(page);
  const preview = page.frames().find(f => /preview=true/.test(f.url()));
  const linksOf = () => preview.evaluate(() => [...document.querySelectorAll("header [data-studio-label='Category bar'] a, header [data-studio-label='Category bar'] > button, header [data-studio-label='Category bar'] [aria-haspopup]")].filter(e => !e.closest("[data-hdr-fixed]")).map(e => e.textContent.trim().toLowerCase()).filter(t => t && t !== "search").join("|"));
  let links = "";
  for (const [tile, layout] of [["bar", "modern"], ["middle", "split"], ["rows", "centered"], ["name", "classic"], ["side", "rail"], ["own", "own"], ["button", "minimal"]]) {
    await page.locator(`[data-header-layout-choice=${tile}]`).click();
    await preview.waitForFunction(l => document.querySelector("[data-fm-header]")?.dataset.hdrLayout === l, layout, { timeout: 10000 });
    await page.locator(`[data-header-layout-choice=${tile}][aria-pressed=true]`).waitFor({ timeout: 5000 });
    if (tile === "button") continue; // its links sit behind the Menu button
    await page.waitForTimeout(400);
    const now = await linksOf();
    if (tile === "bar") links = now; else if (now !== links) throw new Error(`${tile} draws "${now}", One bar drew "${links}"`);
  }
  if (!links) throw new Error("no links in the header");
});

await check("Header and menu: the six shaped headers draw every link, and each one's own setting changes it", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openHeaderPanel(page);
  const preview = page.frames().find(f => /preview=true/.test(f.url()));
  const shown = () => preview.evaluate(() => [...new Set([...document.querySelectorAll("header .fm-hx-links a, header .fm-hx-links button")].map(e => e.textContent.trim().toLowerCase()).filter(Boolean))]);
  const look = (selector, prop) => preview.evaluate(([s, k]) => { const e = document.querySelector(s); return e ? getComputedStyle(e)[k] : ""; }, [selector, prop]);
  const until = (read, before, why) => (async () => { for (let i = 0; i < 40; i++) { if (await read() !== before) return; await page.waitForTimeout(150); } throw new Error(why); })();
  for (const [tile, pills, choice, read] of [
    ["giant", "name-width", "50", () => look("header .fm-hx-giant p", "fontSize")],
    ["boxes", "category-colours", "off", () => preview.evaluate(() => [...document.querySelectorAll("header .fm-hx-links a, header .fm-hx-links button")].map(e => getComputedStyle(e).backgroundColor).join())],
    ["islands"], ["dock", "bar-look", "plain", () => look("header .fm-hx-dock", "backgroundColor")],
    ["tabs"], ["notice"]]) {
    await page.locator(`[data-header-layout-choice=${tile}]`).click();
    await preview.waitForFunction(l => document.querySelector("[data-fm-header]")?.dataset.hdrLayout === l, tile, { timeout: 10000 });
    await page.locator(`[data-header-layout-choice=${tile}][aria-pressed=true]`).waitFor({ timeout: 5000 });
    await page.waitForTimeout(400);
    if (shots) await page.screenshot({ path: `${shots}/header-${tile}.png` });
    const links = await shown();
    if (!links.some(l => l.includes("about"))) throw new Error(`${tile} lost a link: ${links.join(", ")}`);
    const ask = page.locator("[data-header-needs-categories] button");
    if (await ask.count()) { await ask.click(); await until(async () => (await shown()).length, links.length, `${tile}: the categories didn't come into the menu`); await page.waitForTimeout(300); }
    if (!pills) continue;
    const before = await read();
    await page.locator(`[data-studio-pills=${pills}] [data-pill="${choice}"]`).click();
    await until(read, before, `${tile}: "${pills}" changed nothing`);
  }
  await page.locator("[data-studio-panel] input, [data-studio-element-inspector] input, [data-studio-element-inspector] textarea").first().waitFor({ timeout: 5000 });
  const design = await savedDraft(page);
  if ((design.storefront?.headerLayout ?? design.headerLayout) !== "notice") throw new Error("the picked header was not saved");
});

await check("Header and menu: search shows as a word, an icon or a box, hides from its eye, and a piece can be added and taken out", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openHeaderPanel(page);
  const frame = page.frameLocator("iframe").first();
  await page.locator("[data-header-layout-choice=bar]").click();
  await page.locator("[data-piece-row=search] .studio-tree-label").click();
  await page.locator("[data-studio-pills=search] [data-pill=box]").click();
  await frame.locator("header .fm-hdr-searchbox").first().waitFor({ timeout: 10000 });
  await page.locator("[data-studio-pills=search] [data-pill=word]").click();
  await frame.locator("header [data-studio-copy=navSearch]").first().waitFor({ timeout: 10000 });
  await settingsBack(page).click();
  await page.getByRole("button", { name: "Hide Search" }).click();
  await frame.locator("header [data-studio-label='Header search']").first().waitFor({ state: "detached", timeout: 10000 });
  await page.getByRole("button", { name: "Add a piece" }).click();
  await page.locator("[data-add-piece=button]").click();
  await frame.locator("[data-header-button]").waitFor({ timeout: 10000 });
  await settingsBack(page).click();
  await page.getByRole("button", { name: "Take out Button" }).click();
  await frame.locator("[data-header-button]").waitFor({ state: "detached", timeout: 10000 });
});

await check("Header and menu: clicking the bag in the header opens the bag's own settings, one step from the header", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.frameLocator("iframe").first().locator("header [data-studio-label='Header bag']").first().click();
  await page.locator("[data-studio-element-inspector] h2", { hasText: /^Bag$/ }).waitFor({ timeout: 8000 });
  await settingsBack(page).click();
  await page.locator("[data-header-layout-choice]").first().waitFor({ timeout: 5000 });
});

await check("Header and menu: a menu link is renamed, moved with the keyboard, taken out and put back, and it saves", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openHeaderPanel(page, "links");
  const frame = page.frameLocator("iframe").first();
  const rows = () => page.locator("[data-studio-panel='menus:header-links'] [data-depth='0'] .studio-tree-label strong").allInnerTexts();
  const about = page.locator("[data-menu-link^='page:']", { hasText: "About" }).first();
  await about.locator(".studio-tree-label").click();
  await page.locator("[data-menu-word]").fill("Our story");
  await frame.locator("header").getByText(/our story/i).first().waitFor({ state: "attached", timeout: 10000 });
  await settingsBack(page).click();
  const before = await rows();
  const at = before.indexOf("Our story");
  if (at < 1) throw new Error(`the list reads ${before.join(", ")}`);
  await page.getByRole("button", { name: "Move Our story" }).focus();
  await page.keyboard.press("Space"); await page.waitForTimeout(250);
  await page.keyboard.press("ArrowUp"); await page.waitForTimeout(250);
  await page.keyboard.press("Space"); await page.waitForTimeout(400);
  if ((await rows()).indexOf("Our story") >= at) throw new Error(`the link did not move: ${(await rows()).join(", ")}`);
  await page.locator("[data-menu-link^='page:']", { hasText: "Our story" }).first().locator(".studio-tree-label").click();
  await page.getByRole("button", { name: "Take it out of the menu" }).click();
  if ((await rows()).includes("Our story")) throw new Error("the link is still in the list");
  await page.getByRole("button", { name: "Add a link" }).click();
  await page.locator("[data-add-piece^='page:']", { hasText: /About|Our story/ }).click();
  await settingsBack(page).click();
  const design = await savedDraft(page);
  if (design.navOneList !== true || !design.navOrder?.includes("shop") && design.storefront?.navShopLink !== "off" && !design.navOrder?.length) throw new Error(`the menu's list was not saved: ${JSON.stringify([design.navOneList, design.navOrder])}`);
  if (!Object.values(design.navLinkOverrides || {}).some(o => o.label === "Our story" && !o.hidden)) throw new Error(`the new word was not saved: ${JSON.stringify(design.navLinkOverrides)}`);
});

await check("a header link with links under it can open as wide columns with a picture card", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openHeaderPanel(page, "links");
  await page.getByRole("button", { name: "Add a link", exact: true }).click();
  await page.locator("[data-add-piece=own]").click();
  await page.getByRole("button", { name: "Add a link under it" }).click();
  await settingsBack(page).click();
  await page.locator("[data-studio-pills=mega] [data-pill=columns]").click();
  await page.getByLabel("Words on the picture").fill("New this month");
  const item = (await savedDraft(page)).menus?.header?.at(-1);
  if (!item?.mega || item.featuredTitle !== "New this month" || item.children?.length !== 1) throw new Error(`mega menu not saved: ${JSON.stringify(item)}`);
});

await check("Header and menu: in Your own a piece is dragged to another place, or put there with a button, and it saves", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openHeaderPanel(page);
  await page.locator("[data-header-layout-choice=own]").click();
  const preview = page.frames().find(f => /preview=true/.test(f.url()));
  const inSpot = (spot, what, why) => preview.waitForFunction(([s, w]) => !!document.querySelector(`header [data-hdr-spot="${s}"] ${w}`), [spot, what], { timeout: 10000 }).catch(() => { throw new Error(why); });
  const piece = page.locator("[data-board-piece=bag]"), left = page.locator("[data-board-spot=left]");
  await piece.scrollIntoViewIfNeeded();
  const from = await piece.boundingBox(), to = await left.boundingBox();
  await page.mouse.move(from.x + 12, from.y + 12); await page.mouse.down();
  await page.mouse.move(from.x, from.y + 4, { steps: 4 }); await page.mouse.move(to.x + to.width / 2, from.y, { steps: 12 });
  await page.waitForTimeout(150); await page.mouse.up();
  await page.locator("[data-board-spot=left] [data-board-piece=bag]").waitFor({ timeout: 5000 });
  await inSpot("left", "[data-studio-label='Header bag']", "the bag didn't move to the left of the header");
  if (process.env.STUDIO_SHOTS) await page.screenshot({ path: `${process.env.STUDIO_SHOTS}/own-header.png` });
  // A press opens the piece, where the same choice is a row of buttons.
  await page.locator("[data-board-piece=logo]").click();
  await page.locator("[data-studio-pills=spot] [data-pill=middle]").click();
  await inSpot("middle", ".fm-logo, [data-studio-label*='ogo'], [data-studio-copy=siteName]", "the logo didn't move to the middle");
  const places = (await savedDraft(page)).headerPlaces;
  if (places?.left.at(-1) !== "bag" || !places.middle.includes("logo")) throw new Error(`the places were not saved: ${JSON.stringify(places)}`);
});

await check("Header and menu: the phone beside the page follows every change, opens its menu, and stays hidden once closed", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openHeaderPanel(page);
  await page.locator("[data-header-layout-choice=bar]").click();
  await page.locator("[data-piece-row=links] .studio-tree-label").click();
  const beside = page.locator("[data-studio-phone-beside]"), phone = page.frameLocator('iframe[title="The page on a phone"]');
  await beside.locator("[data-loading]").waitFor({ state: "detached", timeout: 30000 });
  await page.locator("[data-studio-pills=phone-links] [data-pill=icon]").click();
  await page.locator("[data-studio-phone-beside=menu]").waitFor({ timeout: 5000 });
  await phone.locator("details[data-ga-menu=phone][open]").first().waitFor({ timeout: 10000 });
  await page.locator("[data-studio-pills=phone-panel] [data-pill=full]").click();
  await phone.locator(".fm-menu-panel").waitFor({ timeout: 10000 });
  // Typing in the panel keeps the keyboard, and the open menu says the new word.
  await page.locator("[data-menu-link^='page:']", { hasText: "About" }).first().locator(".studio-tree-label").click();
  await page.locator("[data-menu-word]").click();
  await page.keyboard.type("Our story", { delay: 40 });
  await phone.locator(".fm-menu-panel").getByText("Our story").waitFor({ timeout: 10000 });
  if (await page.locator("[data-menu-word]").inputValue() !== "Our story") throw new Error("the phone took the keyboard while the owner was typing");
  await beside.getByRole("button", { name: "Page", exact: true }).click();
  await phone.locator(".fm-menu-panel").waitFor({ state: "detached", timeout: 10000 });
  await beside.getByRole("button", { name: "Hide the phone" }).click();
  await beside.waitFor({ state: "detached", timeout: 5000 });
  await page.getByRole("button", { name: "See it on a phone" }).click();
  await beside.waitFor({ timeout: 5000 });
});

await check("Header and menu: a menu opens with photos, and a link gets its own picture", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openHeaderPanel(page, "links");
  await page.getByRole("button", { name: "Add a link", exact: true }).click();
  await page.locator("[data-add-piece=own]").click();
  await page.locator("[data-menu-word]").fill("Gifts");
  await page.getByRole("button", { name: "Add a link under it" }).click();
  await page.locator("[data-menu-word]").fill("For the desk");
  await settingsBack(page).click();
  await page.locator("[data-studio-pills=mega] [data-pill=photos]").click();
  const frame = page.frameLocator("iframe").first();
  await frame.locator("header button[aria-haspopup]", { hasText: /gifts/i }).first().hover();
  await frame.locator("[data-nav-photos]").getByText(/for the desk/i).waitFor({ timeout: 10000 });
  if (process.env.STUDIO_SHOTS) await page.screenshot({ path: `${process.env.STUDIO_SHOTS}/photo-menu.png` });
  await page.locator("#studio-left [data-menu-link]", { hasText: "For the desk" }).locator(".studio-tree-label").click();
  await page.locator("[data-studio-link-picture]").waitFor({ timeout: 5000 });
  const item = (await savedDraft(page)).menus?.header?.at(-1);
  if (item?.photos !== true || item.mega) throw new Error(`the photo menu was not saved: ${JSON.stringify(item)}`);
});

await check("Footer: a piece of the bottom line moves to the middle, and the phone beside shows the footer", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openFooterPanel(page, "small");
  await page.locator("[data-studio-pills=footer-spot] [data-pill=middle]").click();
  await page.frameLocator("iframe").first().locator("footer [data-footer-spot=middle] .fm-footer-copy").waitFor({ timeout: 10000 });
  await page.waitForFunction(() => { const w = document.querySelector('iframe[title="The page on a phone"]')?.contentWindow; return !!w && w.scrollY > 100 && w.document.querySelector("footer").getBoundingClientRect().top < w.innerHeight; }, null, { timeout: 30000 })
    .catch(() => { throw new Error("the phone doesn't show the footer"); });
  if ((await savedDraft(page)).footerPlaces?.small !== "middle") throw new Error("the place was not saved");
});

await check("Footer: each of the six layouts redraws the footer and keeps the same links", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openFooterPanel(page);
  const preview = page.frames().find(f => /preview=true/.test(f.url()));
  const linksOf = () => preview.evaluate(() => [...document.querySelectorAll("footer .fm-footer-groups a, footer [data-studio-label='Footer link groups'] a")].map(e => e.textContent.trim()).filter((t, i, all) => t && all.indexOf(t) === i).join("|"));
  await preview.waitForSelector("footer a");
  const links = await linksOf();
  if (!links) throw new Error("no links in the footer");
  for (const tile of ["wordmark", "line", "centred", "contact", "card", "columns"]) {
    await page.locator(`[data-footer-layout-choice=${tile}]`).click();
    await page.locator(`[data-footer-layout-choice=${tile}][aria-pressed=true]`).waitFor({ timeout: 5000 });
    await preview.waitForFunction(t => (document.querySelector("footer")?.dataset.footerDesign || "columns") === t, tile, { timeout: 10000 });
    const now = await linksOf();
    if (now !== links) throw new Error(`${tile} draws "${now}", it was "${links}"`);
    if (tile === "wordmark") {
      const [name, room] = await preview.evaluate(() => { const g = document.querySelector(".fm-footer-giant"); return [g.firstElementChild.getBoundingClientRect().width, g.clientWidth]; });
      if (name > room + 1 || name < room * 0.9) throw new Error(`the big name is ${name} wide in ${room}`);
    }
  }
  await page.locator("[data-piece-row=brand]").waitFor({ timeout: 5000 });
});

await check("Footer: the six shaped footers keep every link, and each one's own setting changes it", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openFooterPanel(page);
  const preview = page.frames().find(f => /preview=true/.test(f.url())), own = page.locator("[data-footer-own]");
  const read = (selector, prop) => preview.evaluate(([s, k]) => { const e = document.querySelector(s); return e ? k ? getComputedStyle(e)[k] : e.textContent : ""; }, [selector, prop]);
  const until = async (get, before, why) => { for (let i = 0; i < 40; i++) { if (await get() !== before) return; await page.waitForTimeout(150); } throw new Error(why); };
  const pick = async tile => {
    await page.locator(`[data-footer-layout-choice=${tile}]`).click();
    await page.locator(`[data-footer-layout-choice=${tile}][aria-pressed=true]`).waitFor({ timeout: 5000 });
    await preview.waitForFunction(t => document.querySelector("footer")?.dataset.footerShape === t, tile, { timeout: 10000 });
    if (shots) { await page.waitForTimeout(500); await page.screenshot({ path: `${shots}/footer-${tile}.png` }); }
    const words = (await read("footer")).toLowerCase();
    for (const link of ["about", "contact"]) if (!words.includes(link)) throw new Error(`${tile} lost the link "${link}"`);
    if (await preview.evaluate(() => document.querySelector("footer").scrollWidth > innerWidth + 1)) throw new Error(`${tile} is wider than the page`);
  };
  for (const tile of ["boxes", "tiles", "ticket"]) await pick(tile);
  if (!await read("footer .fm-footer-signup")) throw new Error("the ticket has no sign-up");
  await pick("picture");
  const left = () => preview.evaluate(() => document.querySelector("footer .fm-fx-pic").getBoundingClientRect().left);
  const before = await left();
  await own.locator("[data-studio-pills=picture-side] [data-pill=right]").click();
  await until(left, before, "the picture stayed on the left");
  await own.locator("[data-copy-key=footerInviteHeading] :is(input,textarea)").fill("Come and see us");
  await preview.locator("footer").getByText("Come and see us").waitFor({ timeout: 10000 });
  await pick("moving");
  await own.locator("[data-copy-key=footerMovingLine] :is(input,textarea)").fill("Made slowly");
  await until(() => read("footer .fm-fx-line .sr-only"), "Your Press", "the line kept the name");
  await pick("links");
  await page.locator("[data-piece-row=links] .studio-tree-label").click();
  await page.getByRole("button", { name: /^About/ }).first().click();
  await page.locator("[data-footer-note]").fill("Who we are");
  await preview.locator("footer .fm-fx-row small").getByText("Who we are").waitFor({ timeout: 10000 });
  await page.locator("[data-studio-pills=link-strong] [data-pill=strong]").click();
  await preview.locator("footer .fm-fx-row[data-strong]").waitFor({ timeout: 10000 });
  const design = await savedDraft(page);
  if ((design.storefront?.footerDesign ?? design.footerDesign) !== "links") throw new Error("the picked footer was not saved");
  await settingsBack(page).click();
  await settingsBack(page).click();
  await pick("moving");
  // Last, because a click on the page also opens the settings of what was clicked.
  await preview.locator("footer .fm-fx-pause").click();
  if (await read("footer .fm-fx-run", "animationPlayState") !== "paused") throw new Error("the line can't be stopped");
});

await check("Footer: opening hours are added, typed and taken out, and the sign-up moves into the footer", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openFooterPanel(page);
  const footer = page.frameLocator("iframe").first().locator("footer");
  await page.getByRole("button", { name: "Add a piece" }).click();
  await page.locator("[data-add-piece=hours]").click();
  await page.locator("[data-copy-key=footerHours] textarea").fill("Tue to Fri 10 to 6\nSaturday 11 to 4");
  await footer.getByText("11 to 4").waitFor({ state: "attached", timeout: 10000 });
  await settingsBack(page).click();
  await page.getByRole("button", { name: "Take out Opening hours" }).click();
  await footer.getByText("11 to 4").waitFor({ state: "detached", timeout: 10000 });
  await page.locator("[data-piece-row=signup] .studio-tree-label").click();
  await page.locator("[data-studio-pills=signup] [data-pill=in]").click();
  await footer.locator(".fm-footer-signup").waitFor({ state: "attached", timeout: 10000 });
  await settingsBack(page).click();
  if (await page.locator("[data-piece-row=brand]").count()) throw new Error("the name is still listed while the sign-up has its place");
});

await check("Footer: a link is renamed, dragged with the keyboard, taken out and put back in a new group, and it saves", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openFooterPanel(page, "links");
  const footer = page.frameLocator("iframe").first().locator("footer");
  const rows = () => page.locator("[data-studio-panel='menus:links'] .studio-tree-label strong").allInnerTexts();
  await page.locator("[data-footer-link]", { hasText: "About" }).first().locator(".studio-tree-label").click();
  await page.locator("[data-footer-word]").fill("Our story");
  await footer.getByText("Our story").first().waitFor({ state: "attached", timeout: 10000 });
  await settingsBack(page).click();
  const at = (await rows()).indexOf("Our story");
  await page.getByRole("button", { name: "Move Our story" }).focus();
  await page.keyboard.press("Space"); await page.waitForTimeout(250);
  await page.keyboard.press("ArrowUp"); await page.waitForTimeout(250);
  await page.keyboard.press("Space"); await page.waitForTimeout(400);
  if ((await rows()).indexOf("Our story") >= at) throw new Error(`the link did not move: ${(await rows()).join(", ")}`);
  await page.locator("[data-footer-link]", { hasText: "Our story" }).first().locator(".studio-tree-label").click();
  await page.getByRole("button", { name: "Take it out of the footer" }).click();
  if ((await rows()).includes("Our story")) throw new Error("the link is still in the list");
  await page.getByRole("button", { name: "Add a group" }).click();
  await page.locator("[data-footer-heading]").last().fill("Visit");
  await page.getByRole("button", { name: "Add a link", exact: true }).click();
  await page.locator("[data-add-piece]", { hasText: "Our story" }).click();
  await footer.getByText("Visit", { exact: true }).waitFor({ state: "attached", timeout: 10000 });
  const design = await savedDraft(page);
  const group = design.footerGroups?.at(-1);
  if (group?.heading !== "Visit") throw new Error(`the group was not saved: ${JSON.stringify(design.footerGroups)}`);
  if (!design.menus?.footer?.some(i => i.label === "Our story" && i.footerGroup === group.id && !i.hidden)) throw new Error(`the link was not saved: ${JSON.stringify(design.menus?.footer)}`);
});

await check("Footer: clicking a link in the footer opens the footer's links, one step from the footer", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.frameLocator("iframe").first().locator("footer [data-studio-label^='Footer link'], footer [data-studio-label='Footer navigation groups']").first().click();
  await page.locator("[data-studio-panel='menus:links']").waitFor({ timeout: 8000 });
  await settingsBack(page).click();
  await page.locator("[data-footer-layout-choice]").first().waitFor({ timeout: 5000 });
});

await check("Add shows the shop's own page in its pictures, and a part arrives as pictured, marked as a sample", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openAdd(page);
  const library = page.locator("[data-studio-library]");
  // Until a picture is ready its drawing holds no photo: a sample one looked like someone else's shop.
  if (await library.locator(".studio-section-thumb image").count()) throw new Error("the drawings show sample photos");
  await library.getByRole("textbox", { name: "Find a part" }).fill("praise");
  const item = library.locator("[data-library-type=PraiseQuotesSection]");
  await item.scrollIntoViewIfNeeded();
  await item.locator("[data-picture=real] iframe").waitFor({ timeout: 20000 });
  if (await page.getByRole("button", { name: "Undo (Ctrl+Z)" }).isEnabled()) throw new Error("looking at the pictures changed the page");
  const pictured = await item.locator("iframe").evaluate(async f => {
    for (let i = 0; i < 50 && !f.contentDocument?.querySelector("[data-fm-section]"); i++) await new Promise(r => setTimeout(r, 100));
    return { heading: f.contentDocument.querySelector("[data-fm-section] :is(h1,h2,h3,blockquote,p)")?.textContent?.trim(), scripts: f.contentDocument.querySelectorAll("script").length };
  });
  if (!pictured.heading || pictured.scripts) throw new Error(`the picture holds ${JSON.stringify(pictured)}`);
  await item.locator(".studio-library-card").click();
  await library.waitFor({ state: "detached", timeout: 5000 });
  await page.frameLocator('iframe[title="Live preview"]').getByText(pictured.heading.slice(0, 40)).first().waitFor({ timeout: 10000 });
  await savedByItself(page);
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const save = (await calls(page)).findLast(c => c.method === "saveDesign");
  const part = save.args[0].design.heroPage.sections.find(s => s.type === "PraiseQuotesSection");
  if (!part) throw new Error("the part was not added");
  if (!part.sample && !part.settings?.sample) throw new Error("the part isn't marked as a sample to replace");
});

await check("Add groups the parts by what they do, and a layout adds its own settings", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await barButton(page, "Add").click();
  const library = page.locator("[data-studio-library]");
  await library.locator("[data-library-view=opening], [data-library-view=hero], [data-library-view=openings]").first().click();
  if (await library.locator("[data-library-kind]").count() !== 1) throw new Error("the kind filter left other kinds showing");
  await library.locator("[data-library-design='HeroSection~short'] .studio-library-card").click();
  await savedByItself(page);
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const hero = (await calls(page)).findLast(c => c.method === "saveDesign").args[0].design.heroPage.sections.find(s => s.type === "HeroSection");
  if (hero?.settings?.height !== "small" || hero?.settings?.align !== "left") throw new Error(`design settings not added: ${JSON.stringify(hero?.settings)}`);
});

await check("Add a section below on the canvas opens Add section at that spot", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openAdd(page);
  await page.locator("[data-library-type=NewsletterSection] .studio-library-card").click();
  await (await addBeside(page, "below")).click({ timeout: 10000 });
  await page.locator("[data-studio-library]").getByText(/^It goes under “/).waitFor({ timeout: 5000 });
});

await check("Layout and Colours in a section's settings change it, and its bar on the page holds only what the panel doesn't", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openAdd(page);
  await page.locator("[data-library-type=HeroSection] .studio-library-card").first().click();
  const frame = page.frameLocator("iframe").first();
  // From the list, not a click on the page: once its photo has loaded, that click opens Choose a photo instead.
  await showList(page);
  await page.locator(".studio-tree-section .studio-tree-label").first().click();
  // The bar is drawn once Studio has answered the click, which takes a moment on a busy machine.
  await frame.locator("[role=toolbar]").getByRole("button", { name: "Opening" }).waitFor({ timeout: 10000 });
  if (!await (await addBeside(page)).isVisible()) throw new Error("no way to add a part under this one");
  // Only the section's own bar: when the click lands on its photo, the photo brings a small bar of its own.
  const bar = await frame.locator("[role=toolbar]:not([data-studio-photo-bar]) button").evaluateAll(bs => bs.filter(b => b.offsetParent).map(b => b.getAttribute("aria-label") || b.textContent.trim()));
  if (bar.join(", ") !== "Opening, Move up, Move down, Duplicate, Hide, Delete, More") throw new Error(`the bar reads ${bar.join(", ")}`);
  await page.locator("[data-studio-design-switch]").getByRole("button", { name: /^Show all/ }).click();
  await page.locator("[data-studio-design-switch] [data-design^=SplitOpeningSection]").first().click();
  await expectText(page, "Your words and photos came along", 10000);
  await openMore(page, "background");
  await page.locator("[data-section-style-key=colorSchemeId] select").selectOption({ label: "Paper (light)" });
  await savedByItself(page);
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const sections = (await calls(page)).findLast(c => c.method === "saveDesign").args[0].design.heroPage.sections;
  const split = sections.find(s => s.type === "SplitOpeningSection");
  if (!split) throw new Error(`layout not changed: ${sections.map(s => s.type).join(", ")}`);
  if (!split.settings?.colorSchemeId) throw new Error(`colours not set: ${JSON.stringify(split.settings)}`);
});

// The bar of the primetime plan (24 December 2026): whichever layout an owner tries, on a computer and on a phone, their
// photo and headline are there, the headline stays inside the part and reads against what is behind it.
await check("Every opening layout keeps the photo and headline, readable on a computer and a phone", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await showList(page);
  await page.locator(".studio-tree-section .studio-tree-label").filter({ hasText: "Opening" }).first().click();
  const layouts = page.locator("[data-studio-design-switch]"), frame = page.frameLocator('iframe[title="Live preview"]');
  await layouts.getByRole("button", { name: /^Show all/ }).click();
  const ids = await layouts.locator("[data-design]").evaluateAll(tiles => tiles.map(t => t.dataset.design));
  if (ids.length < 9) throw new Error(`only ${ids.length} layouts: ${ids.join(", ")}`);
  const wrong = [];
  for (const device of ["computer", "phone"]) {
    if (device === "phone") await page.getByRole("button", { name: "Phone preview" }).click();
    for (const id of ids) {
      const tile = layouts.locator(`[data-design="${id}"]`);
      if (await tile.getAttribute("aria-pressed") !== "true") await tile.click();
      const title = frame.locator("[data-fm-section]").first().locator("h1, h2").first();
      const seen = await title.waitFor({ timeout: 8000 }).then(() => true, () => false);
      if (!seen) { wrong.push(`${id} on a ${device}: no headline`); continue; }
      await title.evaluate(el => new Promise(done => { el.scrollIntoView({ block: "center", behavior: "instant" }); setTimeout(done, 500); }));
      const at = await title.evaluate(el => {
        const part = el.closest("[data-fm-section]"), p = part.getBoundingClientRect(), t = el.getBoundingClientRect();
        const photo = [...part.querySelectorAll("img")].reduce((sum, i) => { const r = i.getBoundingClientRect(); return i.complete && i.naturalWidth ? sum + r.width * r.height : sum; }, 0);
        return { inside: t.top >= p.top - 1 && t.bottom <= p.bottom + 1 && t.left >= p.left - 1 && t.right <= p.right + 1, wide: el.scrollWidth <= el.clientWidth + 1, photo: photo / (p.width * p.height), text: el.textContent, color: getComputedStyle(el).color };
      });
      if (!/Good things/.test(at.text)) wrong.push(`${id} on a ${device}: headline reads "${at.text}"`);
      if (!at.inside || !at.wide) wrong.push(`${id} on a ${device}: the headline runs out of the part`);
      if (!/~(words|drawing)$/.test(id) && at.photo < 0.2) wrong.push(`${id} on a ${device}: the photo is missing or tiny (${at.photo.toFixed(2)})`);
      const shot = (await title.screenshot({ animations: "disabled" })).toString("base64");
      const contrast = await page.evaluate(async ([png, color]) => {
        const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
        const canvas = new OffscreenCanvas(image.width, image.height), ctx = canvas.getContext("2d"); ctx.drawImage(image, 0, 0);
        const light = ([r, g, b]) => { const [x, y, z] = [r, g, b].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * x + 0.7152 * y + 0.0722 * z; };
        const own = color.match(/[\d.]+/g).slice(0, 3).map(Number), px = ctx.getImageData(0, 0, image.width, image.height).data, behind = [];
        for (let i = 0; i < px.length; i += 16) { const c = [px[i], px[i + 1], px[i + 2]]; if (Math.hypot(...c.map((v, n) => v - own[n])) > 60) behind.push(light(c)); }
        if (behind.length < 50) return 1; // the words can't be told from what is behind them
        // Nearly all of what is behind the words, not its average: one bright patch hides a letter.
        behind.sort((a, b) => a - b); const mine = light(own), worst = behind[Math.floor(behind.length * (mine > 0.4 ? 0.9 : 0.1))];
        return (Math.max(mine, worst) + 0.05) / (Math.min(mine, worst) + 0.05);
      }, [shot, at.color]);
      if (contrast < 3) wrong.push(`${id} on a ${device}: the headline is hard to read (${contrast.toFixed(1)} to 1)`);
      else console.log(`  ${device} ${id}: ${contrast.toFixed(1)}`);
      if (process.env.STUDIO_SHOTS) await page.screenshot({ path: `${process.env.STUDIO_SHOTS}/layout-${device}-${id}.png` });
    }
  }
  if (wrong.length) throw new Error(wrong.join("\n"));
}, "?starter=starter-warehouse&starterPages=1#designer?tab=sections");

await check("+ Add section between two sections opens Add section at that spot", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  for (const type of ["HeroSection", "NewsletterSection"]) {
    await openAdd(page);
    await page.locator(`[data-library-type=${type}] .studio-library-card`).first().click();
  }
  const frame = page.frameLocator("iframe").first();
  const first = frame.locator("[data-fm-section]").first();
  await first.waitFor({ timeout: 10000 });
  // Studio glides to the section just added; wait until the page is still, because the page's own scroll hides the line.
  await first.evaluate(() => new Promise(done => {
    let last = -1, still = 0;
    const tick = () => { still = scrollY === last ? still + 1 : 0; last = scrollY; still > 10 ? done() : requestAnimationFrame(tick); };
    tick();
  }));
  await first.evaluate(n => new Promise(done => {
    window.scrollBy({ top: n.getBoundingClientRect().bottom - innerHeight / 2, behavior: "instant" });
    requestAnimationFrame(() => requestAnimationFrame(done));
  }));
  const box = await first.boundingBox();
  // Near the right edge: the chosen section's toolbar sits over the left of this edge and has its own Above.
  await page.mouse.move(box.x + box.width * 0.9, box.y + box.height / 2);
  await page.mouse.move(box.x + box.width * 0.9, box.y + box.height - 5, { steps: 4 });
  await frame.locator("[data-studio-gap-add]").click({ timeout: 5000 });
  await page.locator("[data-studio-library]").getByText("It goes under “").waitFor({ timeout: 5000 });
});

await check("a starter's photo on the page: Move and Describe save to that photo", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe").first();
  const photo = frame.locator("[data-fm-section] img[src='/starters/tobin/clear/duo-a.webp']").first();
  await photo.click({ timeout: 15000 });
  await frame.getByRole("button", { name: "Move the photo" }).click({ timeout: 5000 });
  const layer = await frame.locator("[data-studio-focus]").boundingBox();
  await page.mouse.click(layer.x + layer.width * 0.25, layer.y + layer.height * 0.75);
  await expectText(page, "always shows", 5000);
  await frame.getByRole("button", { name: "Photo description" }).click();
  const ask = page.getByRole("dialog", { name: "Describe this photo" });
  await ask.getByRole("textbox").fill("A blue leather shoulder bag");
  await ask.getByRole("button", { name: "Save description" }).click();
  await savedByItself(page);
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const sections = (await calls(page)).findLast(c => c.method === "saveDesign").args[0].design.heroPage.sections;
  const split = sections.find(s => s.settings?.imageUrl === "/starters/tobin/clear/duo-a.webp");
  if (split?.settings?.imageUrl__focalX !== 25 || split?.settings?.imageUrl__focalY !== 75) throw new Error(`focus not saved: ${JSON.stringify(split?.settings)}`);
  if (split.settings.imageAlt !== "A blue leather shoulder bag") throw new Error(`description not saved: ${split.settings.imageAlt}`);
}, "?starter=aurel-editorial");

await check("a Promo strip goes under the header on every page with Add it there instead", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openAdd(page);
  const item = page.locator("[data-library-type=PromoStripSection]");
  await item.getByText("Best under the header (every page)").waitFor({ timeout: 5000 });
  await item.getByRole("button", { name: "Add it there instead" }).click();
  await showList(page);
  await page.getByRole("region", { name: "Every page · Under the header" }).waitFor({ timeout: 5000 });
  const frame = page.frameLocator("iframe").first();
  await frame.getByText("One line of news").first().waitFor({ timeout: 10000 });
});

await check("a section title on book pages connects to a custom book field", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openAdd(page);
  await page.locator("[data-library-type=TextContentSection] .studio-library-card").click();
  await openMore(page, "words");
  await page.getByLabel("Connect Title to a detail", { exact: true }).selectOption({ label: "Series" });
  await page.locator("[data-connected-field='book.custom.series']").getByText("Connected to Book › Series").waitFor({ timeout: 5000 });
  const frame = page.frameLocator("iframe").first();
  await frame.getByText("The Night Series").first().waitFor({ timeout: 10000 });
  await savedByItself(page);
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const save = (await calls(page)).findLast(c => c.method === "saveDesign");
  const sec = save.args[0].design.productPage.sections.find(s => s.type === "TextContentSection");
  if (sec?.settings?.title?.$dyn !== "book.custom.series") throw new Error(`not connected: ${JSON.stringify(sec?.settings?.title)}`);
}, "#designer?t=productPage");

await check("a new book page template gets its own sections and is listed in the page picker", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const card = page.locator("[data-studio-panel=template]");
  await card.locator("summary").click();
  await card.getByRole("button", { name: "New template from this one" }).click();
  await page.getByRole("dialog").getByLabel("Name (e.g. Poetry)").fill("Poetry");
  await page.getByRole("dialog").getByRole("button", { name: "Create template" }).click();
  await card.locator("summary", { hasText: "Poetry" }).click();
  await card.getByLabel("Book page template to edit").waitFor({ timeout: 5000 });
  if ((await card.getByLabel("Book page template to edit").inputValue()) !== "productPage~poetry") throw new Error("did not switch to the new template");
  await openAdd(page);
  await page.locator("[data-library-type=PromoStripSection] .studio-library-card").click();
  const frame = page.frameLocator("iframe").first();
  await frame.getByText("One line of news").first().waitFor({ timeout: 10000 });
  await savedByItself(page);
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const design = (await calls(page)).findLast(c => c.method === "saveDesign").args[0].design;
  if (!design.alternateTemplates?.productPage?.some(t => t.id === "poetry")) throw new Error("template not registered");
  if (!design["productPage~poetry"]?.sections?.some(s => s.type === "PromoStripSection")) throw new Error("section not on the template");
  if (design.productPage?.sections?.some(s => s.type === "PromoStripSection")) throw new Error("section leaked onto the default template");
}, "#designer?t=productPage");

await check("product details you define: the Details tab shows them in the shop's words", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe").first();
  // Night Pages answers "Made in Canada: yes" and its series; both fields are marked for the Details tab.
  await seeAsShopper(page).click();
  const detailsTab = frame.getByRole("tab", { name: /details/i }).first();
  await detailsTab.waitFor({ timeout: 15000 });
  await detailsTab.click();
  await frame.locator('[data-detail-field="field:made_here"]').first().waitFor({ timeout: 15000 });
  const made = (await frame.locator('[data-detail-field="field:made_here"]').first().textContent())?.trim();
  if (made !== "Yes") throw new Error(`yes or no detail reads "${made}"`);
  if (!(await frame.locator('[data-detail-field="field:series"]').first().textContent())?.includes("The Night Series")) throw new Error("series detail missing");
  if (shots) await frame.locator('[data-detail-field="field:made_here"]').first().screenshot({ path: `${shots}/product-detail-row.png` }).catch(() => {});
}, "#designer?t=productPage");

await check("a category gives every product in it a product page layout", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const card = page.locator("[data-studio-panel=template]");
  await card.locator("summary").click();
  await card.getByRole("button", { name: "New template from this one" }).click();
  await page.getByRole("dialog").getByLabel("Name (e.g. Poetry)").fill("Poetry");
  await page.getByRole("dialog").getByRole("button", { name: "Create template" }).click();
  await card.locator("summary", { hasText: "Poetry" }).click();
  await card.getByLabel("Book page template to edit").waitFor({ timeout: 5000 });
  await openView(page, "Pages", "Menus");
  await page.locator(".studio-category-row").first().getByRole("button", { name: /^Edit / }).click();
  const dialog = page.getByRole("dialog");
  await dialog.locator("[data-category-product-layout]").selectOption("poetry");
  if (shots) await dialog.screenshot({ path: `${shots}/category-product-layout.png` });
  await dialog.getByRole("button", { name: "Apply category details" }).click();
  await savedByItself(page);
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const design = (await calls(page)).findLast(c => c.method === "saveDesign").args[0].design;
  if (!(design.categories || []).some(c => c && c.productTemplateId === "poetry")) throw new Error(`no category layout saved: ${JSON.stringify(design.categories)}`);
}, "#designer?t=productPage");

// Product page as parts (22 December 2026): "Photos and buying" and its pieces, with sections anywhere around it.
const productDesign = async page => {
  await page.evaluate(() => { window.__studioFixture.calls.length = 0; });
  await savedByItself(page);
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  return (await calls(page)).filter(c => c.method === "saveDesign").at(-1).args[0].design;
};
const previewFrame = page => { const f = page.frames().find(x => /preview=true/.test(x.url())); if (!f) throw new Error("no preview frame"); return f; };
const openPhotosAndBuying = async page => {
  await expectText(page, "Preview connected", 30000);
  await page.locator(".studio-tree-label", { hasText: "Photos and buying" }).click();
  await page.locator(".studio-layout-tiles").waitFor({ timeout: 8000 });
};

await check("Photos and buying: pieces move, hide and get added, and Add to bag still adds to the bag", desktop, async page => {
  await openPhotosAndBuying(page);
  await page.getByRole("button", { name: "Hide Category label", exact: true }).click();
  await page.locator(".studio-piece-add").click();
  await page.locator("[data-add-piece=collapsible]").click();
  await page.locator(".studio-inspector h2", { hasText: "Fold-out note" }).waitFor({ timeout: 5000 });
  await settingsBack(page).click();
  await page.locator("[data-piece-row=price] .studio-tree-label").click();
  const frame = previewFrame(page), bar = page.frameLocator("iframe").first().locator("[role=toolbar]");
  await bar.getByRole("button", { name: "Move up" }).click({ timeout: 8000 });
  await frame.waitForFunction(() => {
    const card = document.querySelector(".fm-pdp-card");
    if (!card) return false;
    const price = card.querySelector(".fm-pdp-price"), title = card.querySelector(".fm-pdp-title");
    return !!price && !!title && !!card.querySelector("details.fm-pdp-collapsible") && !card.querySelector(".fm-pdp-tag")
      && !!(price.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING);
  }, undefined, { timeout: 15000 });
  const saved = (await productDesign(page)).productPage?.productInfoBlocks || [];
  if (!saved.some(b => b.type === "collapsible") || !saved.find(b => b.type === "tag")?.hidden) throw new Error(`pieces not saved: ${JSON.stringify(saved)}`);
  // Commerce safety: the moved buy box still buys.
  await seeAsShopper(page).click();
  await frame.evaluate(() => localStorage.removeItem("fm_cart"));
  await frame.locator(".fm-pdp-card [data-section=buttons]").click();
  await frame.waitForFunction(() => (JSON.parse(localStorage.getItem("fm_cart") || "[]")).length === 1, undefined, { timeout: 10000 });
}, "#designer?t=productPage");

await check("Photos and buying: each of the four layouts puts the photos where it says", desktop, async page => {
  await openPhotosAndBuying(page);
  const frame = previewFrame(page);
  const where = { right: "photo.left > card.left + 100", top: "photo.bottom <= card.top + 4", column: "photo.right <= card.left + 4", left: "photo.right <= card.left + 4" };
  for (const [layout, test] of Object.entries(where)) {
    await page.locator(`[data-layout=${layout}]`).click();
    await page.locator(`[data-layout=${layout}][aria-pressed=true]`).waitFor({ timeout: 5000 });
    await frame.waitForFunction(rule => {
      const photo = document.querySelector(".fm-pdp-photos")?.getBoundingClientRect(), card = document.querySelector(".fm-pdp-title")?.getBoundingClientRect();
      return !!photo && !!card && { "photo.left > card.left + 100": photo.left > card.left + 100, "photo.bottom <= card.top + 4": photo.bottom <= card.top + 4, "photo.right <= card.left + 4": photo.right <= card.left + 4 }[rule];
    }, test, { timeout: 8000 }).catch(() => { throw new Error(`${layout}: the photos are in the wrong place`); });
    if (shots) await page.screenshot({ path: `${shots}/product-layout-${layout}.png` });
  }
}, "#designer?t=productPage");

await check("a piece clicked on the page opens its settings; the title and Add to bag can't be hidden or removed", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe").first(), bar = frame.locator("[role=toolbar]");
  await frame.locator('[data-fm-block="price"] .fm-pdp-price').first().click({ timeout: 15000 });
  await page.locator(".studio-inspector h2").first().waitFor({ timeout: 8000 });
  await page.locator(".studio-inspector h2", { hasText: "Price and stock" }).waitFor({ timeout: 8000 });
  if (!(await bar.getByRole("button").evaluateAll(bs => bs.map(b => b.getAttribute("aria-label") || b.textContent))).includes("Hide")) throw new Error("the price can't be hidden from its bar");
  await settingsBack(page).click();
  await page.locator("[data-piece-row=buy] .studio-tree-label").click();
  await page.locator(".studio-inspector h2", { hasText: "Add to bag" }).waitFor({ timeout: 5000 });
  await page.waitForTimeout(400);
  const buy = (await bar.getByRole("button").evaluateAll(bs => bs.map(b => b.getAttribute("aria-label") || b.textContent))).join(", ");
  if (/Hide|Delete|Duplicate/.test(buy)) throw new Error(`Add to bag's bar offers ${buy}`);
}, "#designer?t=productPage");

await check("sections go below, between and above the product page's own parts, and You may also like hides and comes back", desktop, async page => {
  await openPhotosAndBuying(page);
  await (await addBeside(page, "below")).click({ timeout: 10000 });
  await everything(page);
  await page.locator("[data-library-type=PromoStripSection] .studio-library-card").click();
  const frame = previewFrame(page);
  const order = () => frame.evaluate(() => [...document.querySelectorAll("[data-section-id]")].map(n => n.getAttribute("data-section-id")));
  await frame.getByText("One line of news").first().waitFor({ timeout: 10000 });
  let list = (await productDesign(page)).productPage.sections;
  if (list[0].type !== "ProductMainSection" || list[1].type !== "PromoStripSection") throw new Error(`not right below: ${list.map(s => s.type)}`);
  const id = list[1].id;
  // Above the product part, from the row's own menu.
  await showList(page);
  const row = page.locator(".studio-tree-row", { hasText: "Message strip" }).first();
  await row.locator("summary").click();
  await row.getByRole("menuitem", { name: "Move up" }).click();
  await frame.waitForFunction(x => document.querySelector("[data-section-id]") && [...document.querySelectorAll("[data-section-id]")].findIndex(n => n.getAttribute("data-section-id") === x) < [...document.querySelectorAll("[data-section-id]")].findIndex(n => n.getAttribute("data-section-id") === "pdp-main"), id, { timeout: 8000 })
    .catch(async () => { throw new Error(`not above: ${await order()}`); });
  if (shots) await page.screenshot({ path: `${shots}/product-section-above.png` });
  const like = page.locator(".studio-tree-row", { hasText: "You may also like" });
  await like.hover();
  await like.getByRole("button", { name: "Hide section" }).click();
  if ((await productDesign(page)).productPage.sections.find(s => s.type === "ProductRelatedSection").visible !== false) throw new Error("You may also like is not hidden");
  await like.hover();
  await like.getByRole("button", { name: "Show section" }).click();
  list = (await productDesign(page)).productPage.sections;
  if (list.find(s => s.type === "ProductRelatedSection").visible === false || list[0].id !== id) throw new Error(`saved wrong: ${JSON.stringify(list.map(s => [s.type, s.visible]))}`);
}, "#designer?t=productPage");

// Shop page as parts (22 December 2026): "Products" and its pieces, with sections above and below it.
const openProducts = async page => {
  await expectText(page, "Preview connected", 30000);
  await page.locator(".studio-tree-label", { hasText: "Products" }).first().click();
  await page.locator("[data-shop-layout-choice]").first().waitFor({ timeout: 8000 });
};
const canvasBar = page => page.frameLocator("iframe").first().locator("[role=toolbar]");

await check("Products on the shop page: pieces move, hide and get added, cards change, and it all saves", desktop, async page => {
  await openProducts(page);
  await page.locator("[data-studio-pills=row] [data-pill='2']").click();
  await page.locator(".studio-piece-add").click();
  await page.locator("[data-add-piece=text]").click();
  await page.locator(".studio-inspector h2", { hasText: "Short note" }).waitFor({ timeout: 5000 });
  const frame = previewFrame(page);
  await frame.locator("p.fm-shop-note").waitFor({ timeout: 10000 });
  await canvasBar(page).getByRole("button", { name: "Move down" }).click({ timeout: 8000 });
  await frame.waitForFunction(() => {
    const note = document.querySelector("p.fm-shop-note"), card = document.querySelector(".fm-card");
    return !!note && !!card && !!(card.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING);
  }, undefined, { timeout: 10000 }).catch(() => { throw new Error("the note did not go below the products"); });
  await settingsBack(page).click();
  await page.locator("[data-piece-row=cards] .studio-tree-label").click();
  // Bigger photos: the choice is on the cards too, because that is what an owner clicks first.
  await page.locator("[data-studio-pills=row] [data-pill='2'][aria-pressed=true]").waitFor({ timeout: 5000 });
  await page.locator("[data-studio-pills=price] [data-pill=below]").click();
  await page.locator("[data-studio-pills=shape] [data-pill=square]").click();
  await settingsBack(page).click();
  const eye = page.locator("[data-piece-row=filter]").getByRole("button", { name: /^(Hide|Show) Filter and sort$/ });
  await page.locator("[data-piece-row=filter]").hover();
  const showing = /^Hide/.test(await eye.getAttribute("aria-label"));
  await eye.click();
  const design = await productDesign(page), pieces = design.shopPieces || design.storefront?.shopPieces || [];
  if (pieces.at(-1)?.type !== "text") throw new Error(`note not saved last: ${JSON.stringify(pieces)}`);
  const look = { ...design, ...(design.storefront || {}) };
  if (look.cardPriceLayout !== "below" || look.imageAspectRatio !== "1:1" || Number(look.productColumnsDesktop) !== 2 || look.showCatalogControls !== !showing)
    throw new Error(`cards not saved: ${JSON.stringify([look.cardPriceLayout, look.imageAspectRatio, look.productColumnsDesktop, look.showCatalogControls])}`);
}, "#designer?t=storefront");

await check("the bar that follows a shopper leaves room below the page, so its last line can be read", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = previewFrame(page), end = () => frame.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  await frame.locator("footer").first().waitFor({ timeout: 15000 });
  await frame.locator(".fm-pdp-card, .fm-pdp-buy").first().waitFor({ timeout: 15000 });
  // The page may still be growing: scroll until the bar is there, then to the new end.
  for (let i = 0; i < 20 && !(await frame.locator(".fm-pdp-sticky").count()); i++) { await end(); await page.waitForTimeout(400); }
  await frame.locator(".fm-pdp-sticky").waitFor({ timeout: 2000 });
  await frame.waitForFunction(() => {
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" });
    const bar = document.querySelector(".fm-pdp-sticky").getBoundingClientRect(), foot = [...document.querySelectorAll("footer")].at(-1).getBoundingClientRect();
    return bar.height > 40 && foot.bottom <= bar.top + 1;
  }, undefined, { timeout: 5000 }).catch(() => { throw new Error("the bar covers the end of the page"); });
  if (shots) await page.screenshot({ path: `${shots}/room-for-bar.png` });
}, "?starter=starter-warehouse&starterPages=1#designer?tab=sections&t=productPage");

await check("Products on the shop page: each of the four layouts draws the cards its own way", desktop, async page => {
  await openProducts(page);
  const frame = previewFrame(page);
  for (const layout of ["list", "staggered", "ruled", "grid"]) {
    await page.locator(`[data-shop-layout-choice=${layout}]`).click();
    await page.locator(`[data-shop-layout-choice=${layout}][aria-pressed=true]`).waitFor({ timeout: 5000 });
    await frame.waitForFunction(kind => {
      const [a, b] = [...document.querySelectorAll(".fm-card")].slice(0, 2).map(n => n.getBoundingClientRect());
      if (!a || !b) return false;
      if (kind === "list") return b.top >= a.bottom - 2;
      if (kind === "staggered") return b.left > a.left && b.top > a.top + 8;
      return b.left > a.left && Math.abs(b.top - a.top) < 4;
    }, layout, { timeout: 8000 }).catch(() => { throw new Error(`${layout}: the cards are in the wrong place`); });
    if (shots) await page.screenshot({ path: `${shots}/shop-layout-${layout}.png` });
  }
  // A list keeps photos small: the cards say so and lead out, instead of showing nothing about size.
  await page.locator("[data-shop-layout-choice=list]").click();
  await page.locator("[data-piece-row=cards] .studio-tree-label").click();
  await page.getByText("Photos stay small in a list.").waitFor({ timeout: 5000 });
  await page.getByRole("button", { name: "Show a grid" }).click();
  await page.locator("[data-studio-pills=row]").waitFor({ timeout: 5000 });
}, "#designer?t=storefront");

await check("a section goes above the products and shows on the shop page, on category pages, or on both", desktop, async page => {
  await openProducts(page);
  await (await addBeside(page, "above")).click({ timeout: 10000 });
  await everything(page);
  await page.locator("[data-library-type=PromoStripSection] .studio-library-card").click();
  await previewFrame(page).getByText("One line of news").first().waitFor({ timeout: 10000 });
  let list = (await productDesign(page)).storefront.sections;
  if (list.map(s => s.type).join() !== "PromoStripSection,ShopMainSection" || list[0].settings.showOn) throw new Error(`saved wrong: ${JSON.stringify(list)}`);
  await page.locator("[data-studio-pills=showOn] [data-pill=all]").click();
  list = (await productDesign(page)).storefront.sections;
  if (list[0].settings.showOn !== "all") throw new Error("not on category pages too");
}, "#designer?t=storefront");

await check("a category page shares the shop page's design; what is added there shows there", desktop, async page => {
  await openProducts(page);
  await (await addBeside(page, "below")).click({ timeout: 10000 });
  await everything(page);
  await page.locator("[data-library-type=PromoStripSection] .studio-library-card").click();
  await previewFrame(page).getByText("One line of news").first().waitFor({ timeout: 10000 });
  const design = await productDesign(page), list = design.storefront.sections;
  if (list.map(s => `${s.type}:${s.settings?.showOn || ""}`).join() !== "ShopMainSection:,PromoStripSection:all" || design.collectionPage?.sections) throw new Error(`saved wrong: ${JSON.stringify([list, design.collectionPage])}`);
  // Moved to the shop page only, it leaves this page and Studio says so.
  await page.locator("[data-studio-pills=showOn] [data-pill=shop]").click();
  await expectText(page, "It now shows only on the shop page");
}, "#designer?t=collectionPage");

await check("Version history compares a version with the draft and takes one section back", desktop, async page => {
  await openAdd(page);
  await page.locator("[data-library-type=NewsletterSection] .studio-library-card").first().click();
  await expectText(page, "Home · 1 section");
  await page.getByRole("button", { name: "Designer menu" }).click();
  await page.getByRole("menuitem", { name: "Version history" }).click();
  const dialog = page.getByRole("dialog", { name: "Version history" });
  await dialog.waitFor({ timeout: 5000 });
  // A named checkpoint of the current draft.
  await dialog.getByRole("button", { name: "Save checkpoint…" }).click();
  await page.getByRole("dialog", { name: "Save checkpoint" }).getByRole("textbox").fill("Before the newsletter");
  await page.getByRole("dialog", { name: "Save checkpoint" }).getByRole("button", { name: "Save checkpoint" }).click();
  await dialog.getByText("Before the newsletter").waitFor({ timeout: 5000 });
  if (!(await calls(page)).some(c => c.method === "saveThemeCheckpoint" && c.args[0] === "Before the newsletter")) throw new Error("checkpoint not saved");
  // Compare the published version with the draft: the new section is listed, in Studio's words.
  await dialog.locator('[data-version-id="v-published"]').getByRole("button", { name: "Compare" }).click();
  const compare = page.getByRole("dialog", { name: /^Compare/ });
  const item = compare.locator('[data-diff-id^="section:"]').first();
  await item.waitFor({ timeout: 5000 });
  if (!/Newsletter/.test(await item.textContent()) || !/Added/.test(await item.textContent())) throw new Error(`diff item reads "${await item.textContent()}"`);
  await item.getByRole("button", { name: "Use this version's" }).click();
  await compare.getByText("No differences").waitFor({ timeout: 5000 });
  await compare.getByRole("button", { name: "Close dialog" }).click();
  await expectText(page, "Home · 0 sections");
  // The restore is one undoable draft change.
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expectText(page, "Home · 1 section");
});

await check("a save in another tab shows a live banner, and both sets of changes can be kept", desktop, async page => {
  await openAdd(page);
  await page.locator("[data-library-type=NewsletterSection] .studio-library-card").first().click();
  await expectText(page, "Home · 1 section");
  // Another tab saves a different Home page section list and a new accent colour.
  await page.evaluate(() => {
    const f = window.__studioFixture;
    f.remoteSave({ ...JSON.parse(JSON.stringify(f.settings.draftDesign)), accentColor: "#123456", heroPage: { sections: [{ id: "theirs", type: "RichTextSection", settings: {} }] } });
  });
  const banner = page.locator("[data-studio-incoming]");
  await banner.waitFor({ timeout: 5000 });
  if (!/You both changed/.test(await banner.textContent())) throw new Error(`banner reads "${await banner.textContent()}"`);
  await banner.getByRole("button", { name: "Bring in theirs, keep mine" }).click();
  await banner.waitFor({ state: "detached", timeout: 5000 });
  await expectText(page, "Home · 1 section");
  await savedByItself(page);
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const save = (await calls(page)).findLast(c => c.method === "saveDesign");
  if (save.args[0].design.accentColor !== "#123456") throw new Error("their accent colour was lost");
  const kept = (save.args[0].design.heroPage.sections || []).map(x => x.type);
  if (kept.length !== 1 || kept[0] !== "NewsletterSection") throw new Error(`Home sections saved as ${kept.join(", ")}`);
});

await check("a save conflict keeps both tabs' other changes, and a conflict during Publish publishes nothing", desktop, async page => {
  await openAdd(page);
  await page.locator("[data-library-type=NewsletterSection] .studio-library-card").first().click();
  await expectText(page, "Home · 1 section");
  // Another tab saves a new accent colour and its own Home sections; this tab never hears about it (no live sync).
  await page.evaluate(() => {
    const f = window.__studioFixture;
    const watchers = f.watchers; f.watchers = [];
    f.remoteSave({ ...JSON.parse(JSON.stringify(f.settings.draftDesign)), accentColor: "#123456", heroPage: { sections: [{ id: "theirs", type: "RichTextSection", settings: {} }] } });
    f.watchers = watchers;
  });
  // Publish meets a real conflict (both changed Home): the dialog asks, and Keep mine publishes nothing by itself.
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await page.getByRole("button", { name: "Publish now" }).click();
  await expectText(page, "Saved in another tab or device");
  await page.getByRole("button", { name: "Keep mine, then review" }).click();
  await expectText(page, "Nothing is published yet");
  if ((await calls(page)).some(c => c.method === "saveDesign")) throw new Error("a conflicted Publish still wrote something");
  // Reviewed: Publish again goes out with their accent colour and my Home section.
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await page.getByRole("button", { name: "Publish now" }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const publish = (await calls(page)).findLast(c => c.method === "saveDesign");
  if (!publish.args[1].publish) throw new Error("expected a publish");
  if (publish.args[0].design.accentColor !== "#123456") throw new Error("their accent colour was lost");
  const kept = (publish.args[0].design.heroPage.sections || []).map(x => x.type);
  if (kept.join() !== "NewsletterSection") throw new Error(`Home sections published as ${kept.join(", ")}`);
}, "", holdAutosave);

await check("The website check looks at the previewed page, shows a finding and opens its part", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  // A known problem inside a built-in part (a nameless 12×12 button in the footer), so the check doesn't depend on
  // what the shop's live content happens to contain.
  await page.frames().find(f => f !== page.mainFrame()).evaluate(() => {
    const footer = document.querySelector("footer") || document.body;
    const part = document.createElement("div");
    part.setAttribute("data-studio-target", "style:footer|copy:Footer");
    part.setAttribute("data-studio-label", "Footer");
    part.innerHTML = '<button type="button" data-e2e-health style="width:12px;height:12px;padding:0;border:0"></button>';
    footer.appendChild(part);
  });
  await page.getByRole("button", { name: "Designer menu" }).click();
  await page.getByRole("menuitem", { name: "Website check" }).click();
  // On a computer Health opens in the Workbench docked under the preview (3.0 phase 1), not a dialog.
  const dialog = page.locator("[data-studio-workbench]");
  await dialog.getByText("Checking Home at desktop size").waitFor({ timeout: 5000 });
  const finding = dialog.locator('[data-health-id^="noname:"]').first();
  await finding.waitFor({ timeout: 5000 });
  // Show me closes Health, scrolls the preview to it and offers the way back.
  await finding.getByRole("button", { name: "Show me" }).click();
  await page.getByRole("button", { name: "Back to the check" }).click();
  await dialog.locator("[data-health-id]").first().waitFor({ timeout: 5000 });
  await dialog.locator('[data-health-id^="noname:"]').first().getByRole("button", { name: "Edit this part" }).click();
  await page.locator("[data-studio-element-inspector], [data-studio-panel='section-inspector'], .studio-inspector").first().waitFor({ timeout: 5000 });
  if (await page.locator(".studio-sidebar .studio-panel-context").isVisible()) throw new Error("Edit this part opened nothing");
  // Publish checks the pages that changed, and says nothing of what the live website already had.
  await page.keyboard.press("Escape");
  await showList(page);
  await openAdd(page);
  await page.locator("[data-library-type=NewsletterSection] .studio-library-card").first().click();
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await page.locator("[data-publish-check='looking']").waitFor({ timeout: 5000 });
  await page.locator("[data-publish-check]:not([data-publish-check='looking'])").waitFor({ timeout: 40000 });
});

await check("Check every page: audits each kind of page in a hidden preview, Stop works, Open this page switches the canvas", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.getByRole("button", { name: "Designer menu" }).click();
  await page.getByRole("menuitem", { name: "Website check" }).click();
  const wb = page.locator("[data-studio-workbench]");
  const panel = wb.locator("[data-studio-site-health-panel]");
  await panel.waitFor({ timeout: 5000 });
  // Stop ends a run part-way and removes the hidden page.
  await panel.getByRole("button", { name: "Check every page" }).click();
  await panel.getByRole("button", { name: "Stop" }).click();
  await panel.getByRole("button", { name: /^Check every page/ }).waitFor({ timeout: 15000 });
  await page.waitForFunction(() => !document.querySelector("iframe[data-studio-site-health]"), null, { timeout: 5000 });
  // A full run lists Home, a book page and a custom page, each with its own count.
  await panel.getByRole("button", { name: /^Check every page/ }).click();
  await panel.getByText(/Checking \d+ of \d+/).waitFor({ timeout: 5000 });
  await panel.locator("[data-site-health-summary]").waitFor({ timeout: 5000 });
  await panel.getByRole("button", { name: "Stop" }).waitFor({ state: "detached", timeout: 240000 });
  for (const id of ["home", "book:default", "wishlist", "404"]) await panel.locator(`[data-site-page="${id}"]`).waitFor({ timeout: 2000 });
  if (!(await panel.locator('[data-site-page^="page:"]').count())) throw new Error("no custom page was checked");
  const summary = await panel.locator("[data-site-health-summary]").textContent();
  if (!/pages? checked/.test(summary)) throw new Error(`summary reads "${summary}"`);
  if (await page.locator("iframe[data-studio-site-health]").count()) throw new Error("a hidden page was left behind");
  if (!(await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith("studio-site-health-v1:"))))) throw new Error("the run wasn't remembered");
  // Nothing was written while checking.
  if ((await calls(page)).some(c => c.method === "saveDesign")) throw new Error("checking every page wrote the design");
  // Open this page shows the book page on the canvas.
  const book = panel.locator('[data-site-page="book:default"]');
  // Open the row directly: an open <details> has open="" (falsy), so toggling on the attribute would close it.
  await book.locator("details").evaluate(d => { d.open = true; });
  await book.getByRole("button", { name: "Open this page" }).click();
  await page.waitForFunction(() => /\/books\//.test(document.querySelector('iframe[title="Live preview"]')?.contentWindow.location.pathname || ""), null, { timeout: 10000 });
});

await check("Check every page scrolls through so sections that fade in lower down are checked; Open this page on the current page re-checks it", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.evaluate(() => {
    const f = window.__studioFixture;
    const draft = JSON.parse(JSON.stringify(f.settings.draftDesign || f.settings.design || {}));
    const filler = Array.from({ length: 5 }, (_, i) => ({ id: `filler${i}`, type: "RichTextSection", settings: { html: "<p>Filler</p>".repeat(12) } }));
    f.remoteSave({ ...draft, showHero: true, heroPage: { sections: [...filler, { id: "lowest", type: "RichTextSection", settings: { animation: "fade-up", html: '<p><a href="#">Go nowhere</a></p>' } }] } });
  });
  await page.frameLocator('iframe[title="Live preview"]').getByText("Go nowhere").first().waitFor({ state: "attached", timeout: 15000 });
  await page.getByRole("button", { name: "Designer menu" }).click();
  await page.getByRole("menuitem", { name: "Website check" }).click();
  const panel = page.locator("[data-studio-site-health-panel]");
  await panel.getByRole("button", { name: "Check every page" }).click();
  await panel.getByRole("button", { name: "Stop" }).waitFor({ state: "detached", timeout: 240000 });
  await panel.locator('[data-site-page="home"] [data-site-finding="nowhere:s:lowest"]').waitFor({ state: "attached", timeout: 2000 });
  // The canvas already shows Home: Open this page checks it again straight away instead of waiting for a reload.
  const stamp = page.locator("[data-studio-workbench] .studio-health > .studio-health-bar span").first();
  const before = await stamp.textContent();
  await page.waitForTimeout(1100);
  await panel.locator('[data-site-page="home"]').getByRole("button", { name: "Open this page" }).click();
  await page.waitForFunction(([sel, old]) => document.querySelector(sel)?.textContent !== old, ["[data-studio-workbench] .studio-health > .studio-health-bar span", before], { timeout: 5000 });
});

await check("Rewrite with AI: a section title is rewritten as one undoable change, and a Text & labels {placeholder} is kept", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  // The fixture answers AI requests itself (setAiTransport), so nothing reaches Google.
  await page.evaluate(() => {
    window.__studioFixture.aiAnswer = body => body.task === "rewrite"
      ? { status: 200, data: { result: { text: body.input.text.includes("{year}") ? "Copyright {year}, {name}" : "Letters from the press" } } }
      : undefined;
  });
  await openAdd(page);
  await page.locator("[data-library-type=NewsletterSection] .studio-library-card").first().click();
  await openMore(page, "words");
  const rewrite = page.getByRole("button", { name: "Rewrite Title with AI" });
  await rewrite.click();
  await page.getByRole("button", { name: "Friendlier" }).click();
  const frame = page.frameLocator('iframe[title="Live preview"]');
  await frame.getByText("Letters from the press").first().waitFor({ timeout: 10000 });
  const asked = (await calls(page)).find(c => c.method === "aiWrite").args[0];
  if (asked.task !== "rewrite" || asked.input.how !== "friendlier" || !/Newsletter/.test(asked.input.where)) throw new Error(`asked ${JSON.stringify(asked)}`);
  await page.getByRole("button", { name: "Undo" }).first().click();
  await frame.getByText("Letters from the press").first().waitFor({ state: "detached", timeout: 10000 });
  // Text & labels: the {year} and {name} placeholders survive, and an answer that drops one changes nothing.
  await rail(page, "Text & labels").click();
  await page.getByRole("button", { name: /^Footer/ }).first().click();
  const field = page.locator('[data-copy-key="footerCopyright"]');
  await page.locator('[data-words-list="Bottom row"]').click();
  await field.getByRole("button", { name: /^Rewrite .* with AI$/ }).click();
  await field.getByRole("button", { name: "Improve" }).click();
  await page.waitForFunction(() => document.querySelector('[data-copy-key="footerCopyright"] input, [data-copy-key="footerCopyright"] textarea')?.value === "Copyright {year}, {name}", null, { timeout: 10000 });
  await page.evaluate(() => { window.__studioFixture.aiAnswer = () => ({ status: 200, data: { result: { text: "No placeholder here" } } }); });
  await field.getByRole("button", { name: /^Rewrite .* with AI$/ }).click();
  await field.getByRole("button", { name: "Shorter" }).click();
  await expectText(page, "dropped a {placeholder}");
  const value = await field.locator("input, textarea").first().inputValue();
  if (value !== "Copyright {year}, {name}") throw new Error(`the field changed to "${value}"`);
});

await check("Rewrite with AI on rich text: the toast's Undo puts the old words back even after the editor tidies the HTML", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.evaluate(() => {
    window.__studioFixture.aiAnswer = body => body.task === "rewrite"
      ? { status: 200, data: { result: { text: "<p><b>Our</b> story, told <a href=\"/page/about\">here</a>.</p>" } } }
      : undefined;
  });
  await openAdd(page);
  await page.locator("[data-library-type=TextContentSection] .studio-library-card").first().click();
  await openMore(page, "words");
  await page.getByRole("button", { name: "Rewrite Content with AI" }).click();
  await page.getByRole("button", { name: "Improve" }).click();
  const frame = page.frameLocator('iframe[title="Live preview"]');
  await frame.getByText("story, told").first().waitFor({ timeout: 10000 });
  await page.waitForTimeout(400);
  await page.getByRole("button", { name: "Undo" }).first().click();
  await frame.getByText("story, told").first().waitFor({ state: "detached", timeout: 10000 });
  await frame.getByText("Write two or three sentences here").first().waitFor({ timeout: 10000 });
});

await check("Draft a section with AI: the draft shows as a picture before it is added, Add to page saves one section with its blocks, and a missing key points at the AI settings", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openAdd(page);
  // No key yet: the fixture answers like the real server does.
  const draft = page.locator("[data-studio-ai-draft]");
  await page.locator("[data-library-view=ai]").click();
  await draft.getByRole("combobox", { name: "Kind of section to draft" }).selectOption("FAQSection");
  await draft.getByRole("textbox", { name: "What should the section say" }).fill("Shipping and pre-orders");
  await draft.getByRole("button", { name: "Draft it" }).click();
  await draft.getByRole("link", { name: "Open AI settings" }).waitFor({ timeout: 5000 });
  await page.evaluate(() => {
    window.__studioFixture.aiAnswer = body => body.task === "sectionDraft"
      ? { status: 200, data: { result: { title: "Shipping, simply", subtitle: "", items: [{ question: "Where do you ship?", answer: "Canada and abroad." }, { question: "When do pre-orders ship?", answer: "On release day." }] } } }
      : undefined;
  });
  await draft.getByRole("button", { name: "Draft it" }).click();
  const shown = page.frameLocator("[data-library-draft] iframe");
  await shown.getByText("Shipping, simply").first().waitFor({ timeout: 20000 });
  if ((await calls(page)).some(c => c.method === "saveDesign")) throw new Error("a draft was saved before Add to page");
  await draft.getByRole("button", { name: "Add to page" }).click();
  await savedByItself(page);
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const saved = (await calls(page)).filter(c => c.method === "saveDesign").pop().args[0].design;
  const faqs = (saved.heroPage?.sections || []).filter(x => x.type === "FAQSection" && x.settings.title === "Shipping, simply");
  if (faqs.length !== 1) throw new Error(`expected one drafted FAQ, got ${faqs.length}`);
  if ((faqs[0].settings.items || []).map(b => b.question).join("|") !== "Where do you ship?|When do pre-orders ship?") throw new Error(`items ${JSON.stringify(faqs[0].settings.items)}`);
  if ((faqs[0].settings.items || []).some(b => !b.id)) throw new Error("drafted blocks have no ids");
});

await check("Draft with AI: Show 3 versions offers three to pick from, and A whole page adds every drafted section in one undoable step", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.evaluate(() => {
    const titles = ["Winter sale", "Gifts we'd keep", "Half off, this week"];
    window.__studioFixture.aiAnswer = body => body.task === "sectionDraft"
      ? { status: 200, data: { result: { eyebrow: "", title: titles[body.input.angle] || "Other", subtitle: "Until Sunday.", ctaText: "Shop" } } }
      : body.task === "pageDraft"
        ? { status: 200, data: { result: { sections: [
          { type: "HeroSection", eyebrow: "", title: "About the studio", subtitle: "Two people, one kiln.", ctaText: "Shop" },
          { type: "FAQSection", title: "Asked often", subtitle: "", items: [{ question: "Do you ship?", answer: "Across Canada." }] },
        ] } } }
        : undefined;
  });
  await openAdd(page);
  const draft = page.locator("[data-studio-ai-draft]");
  await page.locator("[data-library-view=ai]").click();
  await draft.getByRole("textbox", { name: "What should the section say" }).fill("Our winter sale");
  await draft.getByRole("button", { name: "Show 3 versions" }).click();
  const shown = page.frameLocator("[data-library-draft] iframe").first();
  await shown.getByText("Winter sale").first().waitFor({ timeout: 20000 });
  await draft.locator("[data-ai-version='3']").click();
  await shown.getByText("Half off, this week").first().waitFor({ timeout: 20000 });
  if (await shown.getByText("Winter sale").count()) throw new Error("the first version stayed on the page after picking the third");
  await draft.locator("[data-ai-draft-mode='page']").click();
  await draft.getByRole("textbox", { name: "What is the page for" }).fill("An about page for a pottery studio");
  await draft.getByRole("button", { name: "Draft the page" }).click();
  await shown.getByText("About the studio").first().waitFor({ timeout: 20000 });
  await page.frameLocator("[data-library-draft] iframe").nth(1).getByText("Asked often").first().waitFor({ timeout: 20000 });
  await draft.getByRole("button", { name: "Add to page" }).click();
  await expectText(page, "Added the 2 sections the AI drafted");
  await savedByItself(page);
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const saved = (await calls(page)).filter(c => c.method === "saveDesign").pop().args[0].design;
  const list = saved.heroPage?.sections || [];
  const hero = list.findIndex(x => x.settings?.title === "About the studio");
  if (hero < 0 || list[hero + 1]?.settings?.title !== "Asked often") throw new Error(`the page's sections were not added together, in order: ${JSON.stringify(list.map(x => x.settings?.title))}`);
});

await check("Workbench: W opens it, Changes jumps back through edits, To-dos' Show me opens Style, G then T switches workspace", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const wb = page.locator("[data-studio-workbench]");
  // It stays out of the way until asked for: the to-do pill in the top bar, or W.
  if (await wb.isVisible().catch(() => false)) throw new Error("the Workbench is open before it is asked for");
  await page.keyboard.press("w");
  await wb.waitFor({ timeout: 5000 });
  // Three named edits: add three sections.
  for (let i = 0; i < 3; i++) {
    await openAdd(page);
    await page.locator("[data-library-type=NewsletterSection] .studio-library-card").first().click();
    await page.keyboard.press("Escape");
  }
  await showList(page);
  const count = async () => page.evaluate(() => document.querySelectorAll(".studio-tree-section").length);
  await wb.getByRole("tab", { name: /Changes/ }).click();
  const steps = wb.locator(".studio-workbench-steps li");
  if ((await steps.count()) < 4) throw new Error(`expected at least 4 rows in Changes, got ${await steps.count()}`);
  const current = wb.locator('.studio-workbench-steps li[data-state="current"]');
  const before = await count();
  // Jump back two steps in one click.
  const rows = await steps.count();
  await steps.nth(rows - 3).getByRole("button").click();
  await wb.locator('.studio-workbench-steps li[data-state="future"]').nth(1).waitFor({ timeout: 5000 });
  if ((await current.count()) !== 1) throw new Error("no current step after the jump");
  const after = await count();
  if (after !== before - 2) throw new Error(`jumping back two steps left ${after} sections (was ${before})`);
  await wb.getByText("Different from the live shop").waitFor({ timeout: 5000 });
  // W closes and reopens the Workbench (plain keys work when no field has focus).
  await page.evaluate(() => (document.activeElement)?.blur?.());
  await page.keyboard.press("w");
  await page.locator("[data-studio-workbench]").waitFor({ state: "detached", timeout: 5000 });
  await page.keyboard.press("w");
  await page.locator('[data-studio-workbench][data-open="true"]').waitFor({ timeout: 5000 });
  // To-dos: Show me on the logo item opens Style at Logo & wordmark.
  await wb.getByRole("tab", { name: /To-dos/ }).click();
  await wb.getByText(/of \d+ done/).waitFor({ timeout: 5000 });
  const themeRow = wb.locator(['logo', 'colors', 'fonts', 'share'].map(id => `[data-setup-id="${id}"][data-done="false"]`).join(", ")).first();
  if (!(await themeRow.count())) throw new Error("expected an open Style item in To-dos");
  await themeRow.getByRole("button", { name: "Show me" }).click();
  await openNow(page, "Look");
  // G then L goes to Page; G then T back to Style.
  await page.evaluate(() => (document.activeElement)?.blur?.());
  await page.keyboard.press("g"); await page.keyboard.press("l");
  await openNow(page, "Parts");
  await page.keyboard.press("g"); await page.keyboard.press("t");
  await openNow(page, "Look");
});

await check("⋯ › Share a preview link creates a private link of the draft and turns it off", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.getByRole("button", { name: "Designer menu" }).click();
  await page.getByRole("menuitem", { name: "Share a preview link…" }).click();
  const share = page.getByRole("dialog", { name: /Share a preview/ });
  await share.getByRole("button", { name: "Create link" }).click();
  const link = await share.locator("[data-share-link] input").inputValue();
  if (!/\?themePreview=fixtureToken/.test(link)) throw new Error(`share link reads "${link}"`);
  if (!(await calls(page)).some(c => c.method === "createPreviewLink" && c.args[1] === 7)) throw new Error("no 7-day link was created");
  await share.locator("[data-preview-link]").first().getByRole("button", { name: "Turn off" }).click();
  await page.getByRole("dialog", { name: "Turn off this preview link?" }).getByRole("button", { name: "Turn off link" }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "revokePreviewLink"));
});

await check("Look: See your schemes opens the schemes themselves, ready to change", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await barButton(page, "Look").click();
  await lookRow(page, "colours");
  await page.getByRole("button", { name: "See your schemes" }).click();
  const schemes = page.locator("[data-studio-schemes]");
  await schemes.locator("[data-scheme-id] .studio-scheme-head").first().click({ timeout: 5000 });
  await schemes.locator("[data-scheme-role=background]").first().waitFor({ timeout: 5000 });
  if (process.env.STUDIO_SHOTS) await page.screenshot({ path: `${process.env.STUDIO_SHOTS}/see-your-schemes.png` });
});

await check("Look shows the starter's own colour versions, a hidden one isn't offered, and one click puts it on the shop", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await barButton(page, "Look").click();
  const colours = page.locator("[data-studio-look=looks]");
  await colours.waitFor();
  const ids = await colours.locator("[data-look]").evaluateAll(els => els.map(e => e.getAttribute("data-look")));
  if (ids.join() !== "cobalt,night,oxblood") throw new Error(`the colours offered are ${ids.join()} (Pink is hidden)`);
  await lookRow(page, "colours");
  if (await page.locator("[data-site-palette]").count()) throw new Error("the separate palettes still show for a starter website");
  await page.getByRole("region", { name: "Colours" }).getByRole("button", { name: "Look", exact: true }).click();
  await page.locator("[data-studio-look=looks] [data-studio-basics]").click();
  await colours.locator("[data-look='night']").click();
  await colours.locator("[data-look='night'][aria-checked=true]").waitFor({ timeout: 5000 });
  await page.locator("[data-studio-status]:not([data-studio-status=\"live\"])").waitFor({ timeout: 5000 });
  const f = page.frames().find(fr => fr !== page.mainFrame() && fr.url().includes("preview=true"));
  await page.waitForTimeout(1500);
  const bg = await f.evaluate(() => getComputedStyle(document.querySelector("[data-fm-store]") || document.body).backgroundColor);
  if (bg !== "rgb(20, 19, 17)") throw new Error(`the preview isn't in the Black colours (${bg})`);
  // The colour themes every starter comes in wait behind one button.
  await page.locator("[data-more-colours]").click();
  const more = page.locator(".studio-look-more");
  if (await more.locator("[data-look]").count() !== 12) throw new Error("the twelve shared colour themes aren't all offered");
  await more.locator("[data-look=nightsky]").click();
  await more.locator("[data-look=nightsky][aria-checked=true]").waitFor({ timeout: 5000 });
  await page.waitForTimeout(1500);
  const themed = await f.evaluate(() => getComputedStyle(document.querySelector("[data-fm-store]") || document.body).backgroundColor);
  if (themed === bg) throw new Error("a shared colour theme didn't reach the preview");
}, "?starter=aurel-editorial&hiddenStyles=aurel-editorial/sand#designer");

await check("a new version of the shop's starter: told once, previewed in the canvas only, and Update keeps the owner's change", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.locator("[data-studio-look-update]").waitFor({ timeout: 5000 });
  await page.locator("[data-studio-look-update]").getByRole("button", { name: "See what's new" }).click();
  // It opens Version history › Compare with the starter.
  await page.getByRole("dialog", { name: "Compare with the starter" }).waitFor({ timeout: 5000 });
  const panel = page.locator("[data-look-update]");
  await panel.waitFor({ timeout: 5000 });
  if (!(await panel.textContent()).includes("A new version of Aurel Pink is ready")) throw new Error("the update doesn't name the starter in its style");
  if (await page.locator("[data-studio-look-update]").count()) throw new Error("the message stayed up after opening Compare with the starter");
  // Preview it closes the window so the canvas shows the new version; the draft doesn't change.
  await panel.locator("[data-look-update-preview]").click();
  await page.locator("[data-studio-theme-preview]").waitFor({ timeout: 3000 });
  if (await page.getByRole("dialog", { name: "Compare with the starter" }).count()) throw new Error("the window stayed over the preview");
  if (await page.locator("[data-studio-status=\"unsaved\"]").count() || (await calls(page)).some(c => c.method === "saveDesign")) throw new Error("previewing the new version changed the draft");
  await page.locator("[data-studio-theme-preview]").getByRole("button", { name: "Stop preview" }).click();
  await page.getByRole("button", { name: "Designer menu" }).click();
  await page.getByRole("menuitem", { name: "Version history" }).click();
  await page.locator("[data-history-starter]").click();
  await panel.getByRole("button", { name: "Update Aurel Pink" }).click();
  await expectText(page, "“Aurel Pink” updated in the draft; your 1 change stayed on top");
  if (await page.locator("[data-look-update]").count()) throw new Error("the update is still offered after taking it");
  // That the corners themselves stay is checked in starterVersions.test.ts.
}, "?olderStarter=aurel-editorial/sand#designer");

// Every starter on every kind of shop (next starters plan, phase 1): a starter listed in lookGallery.ts STARTER_SITES is
// opened in the draft (`?starter=`) as a bookshop, a clothing shop and a salon, at desktop and phone. Its look must load, nothing may scroll
// sideways, the shop name must stay clear of the header's buttons, and a shop that sells no books must not show the
// books menu. A new starter is checked here by being listed, with nothing to add.
const STARTERS = JSON.parse(/export const STARTER_SITES = (\[[^\]]*\])/.exec(readFileSync(new URL("../src/app/admin/lookGallery.ts", import.meta.url), "utf8"))[1]);
for (const starter of STARTERS) for (const sells of ["books", "clothing", "hair"]) {
  await check(`starter ${starter} as a ${sells} shop: styled, no sideways scroll, name clear of the buttons, the right menu`, desktop, async page => {
    await expectText(page, "Preview connected", 30000);
    const frame = page.frameLocator("iframe").first();
    // A starter may use the classic header (Warehouse): its masthead row stands in for the one-bar header's row.
    // The six shaped headers (HeaderShapes.tsx) set out rows of their own in `.fm-hx`.
    await frame.locator(".fm-hdr-row, .fm-ref-masthead, .fm-hx").first().waitFor({ timeout: 10000 });
    await page.waitForTimeout(1500);
    const look = async (where) => {
      const f = page.frames().find(fr => fr !== page.mainFrame() && fr.url().includes("preview=true"));
      if (!f) throw new Error("the preview isn't open");
      const seen = await f.evaluate(() => {
        const row = document.querySelector(".fm-hdr-row") || document.querySelector(".fm-ref-masthead")?.parentElement || document.querySelector(".fm-hx");
        const logo = row?.querySelector('a[href="/"]');
        const box = (el) => el.getBoundingClientRect();
        const l = logo ? box(logo) : null;
        const clash = l ? [...row.querySelectorAll("button")].filter(b => !logo.contains(b)).map(box)
          .some(b => b.width > 0 && b.left < l.right - 1 && b.right > l.left + 1 && b.top < l.bottom && b.bottom > l.top) : false;
        return {
          styled: getComputedStyle(document.body).fontFamily !== "\"Times New Roman\"" && document.styleSheets.length > 3,
          sideways: document.documentElement.scrollWidth > innerWidth + 1,
          clash,
          nav: [...document.querySelectorAll("header a, nav a, .fm-hdr-row a")].map(a => a.textContent.trim().toUpperCase()),
        };
      });
      if (!seen.styled) throw new Error(`${where}: the starter's look didn't load`);
      if (seen.sideways) throw new Error(`${where}: the page scrolls sideways`);
      if (seen.clash) throw new Error(`${where}: the shop name sits under the header's buttons`);
      return seen;
    };
    const wide = await look("desktop");
    if (sells !== "books" && wide.nav.some(t => ["PUBLICATIONS", "ZINES", "OUT OF PRINT"].includes(t))) throw new Error(`a ${sells} shop shows the books menu (${wide.nav.join(", ")})`);
    await showDevice(page, "Phone");
    await page.waitForTimeout(1500);
    await look("phone");
  }, `?starter=${starter}&sells=${sells}#designer`);
}

// And gone through the way its owner does (starterWalk.mjs): click, type, move, undo, save, come back, publish, and the page
// being edited looks as shoppers see it. Then how it opens for a shop with nothing to sell yet, a few things, or services.
for (const starter of STARTERS) {
  const own = `?starter=${starter}&goods=${starter}&starterPages=1`;
  const go = (query, how) => async page => {
    await previewReady(page);
    const { faults, typed } = await walkStarter(page, { base, query, ...how });
    if (process.env.STUDIO_WALK_SAY) console.log(`  ${starter} ${query}: ${typed} lines typed, ${faults.length} faults\n${faults.map(f => `    · ${f}`).join("\n")}`);
    if (faults.length) throw new Error(`${faults.length} faults: ${faults.join(" | ")}`);
  };
  await check(`walk through ${starter}: every part can be clicked, typed in, moved and undone, it's all there after coming back, and shoppers get what the designer shows`, desktop, go(own), `${own}#designer`);
  await check(`walk through ${starter} on a phone: words in every part can be changed`, { width: 390, height: 844, touch: true }, go(own, { quick: true }), `${own}#designer`);
  for (const [shop, query] of [["an empty shop", "&empty=1"], ["two products", "&own=2"], ["services", "&sells=hair&bookings=1"]])
    await check(`walk through ${starter} with ${shop}: no holes in the page shoppers get`, desktop, go(`?starter=${starter}&starterPages=1${query}`, { edit: false }), `?starter=${starter}&starterPages=1${query}#designer`);
}

await check("Version history › Compare with the starter keeps the owner's own changes apart, and Use the starter's puts one back", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const essentials = page.locator('[data-studio-panel="essentials"]');
  await essentials.locator('[data-style-key="headingFont"] select').selectOption("Oswald");
  await page.getByRole("button", { name: "Designer menu" }).click();
  await page.getByRole("menuitem", { name: "Version history" }).click();
  await page.locator("[data-history-starter]").click();
  const own = page.locator("[data-own-edits]");
  await own.getByText("Your changes to Aurel").waitFor({ timeout: 5000 });
  await own.getByText("1 setting is yours").waitFor({ timeout: 5000 });
  await own.getByText("Show your changes (1)").click();
  const item = own.locator("[data-own-edit-list] li", { hasText: "Heading font" });
  if (!/Oswald/.test(await item.innerText())) throw new Error("the change doesn't show the owner's font");
  await item.getByRole("button", { name: /^Use the starter's / }).click();
  await expectText(page, "is the starter's again");
  await own.getByText("Nothing changed yet").waitFor({ timeout: 5000 });
}, "?starter=aurel-editorial#designer?tab=essentials");

await check("the hero's Height control (found by the theme check) changes the hero in the preview", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openAdd(page);
  await page.locator("[data-library-type=HeroSection] .studio-library-card").first().click();
  await openMore(page, "details");
  const height = page.getByLabel("Height", { exact: true });
  await height.waitFor({ timeout: 5000 });
  if (await height.inputValue() !== "") throw new Error("Height doesn't start at Full screen");
  const preview = page.frames().find(f => /preview=true/.test(f.url()));
  await preview.waitForSelector("section.h-screen", { timeout: 10000 });
  await height.selectOption("small");
  await preview.waitForSelector("section.min-h-\\[320px\\]", { timeout: 10000 });
});

await check("Plan changes: a look planned from the Publish question lies on the calendar, in the shop's time", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openAdd(page);
  await page.locator("[data-library-type=NewsletterSection] .studio-library-card").first().click();
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await page.getByRole("button", { name: "Choose a time" }).click();
  const plan = page.locator("[data-studio-plan=calendar]");
  await plan.locator("[data-scheduler-health='never']").waitFor({ timeout: 5000 });
  await plan.getByRole("button", { name: "Ends by itself" }).click();
  await plan.getByLabel("Name, for you").fill("Holiday look");
  await plan.getByLabel("Starts").fill("2031-03-02T09:00");
  await plan.getByLabel("Ends", { exact: true }).fill("2031-03-09T18:30");
  await plan.getByRole("button", { name: "Plan it" }).click();
  await plan.locator("[data-schedule-id]").first().waitFor({ timeout: 5000 });
  const add = (await calls(page)).find(c => c.method === "addThemeSchedule");
  if (add?.args[0].startAt !== "2031-03-02T14:00:00.000Z" || add?.args[0].endAt !== "2031-03-09T22:30:00.000Z") throw new Error(`saved ${JSON.stringify(add?.args[0])}`);
  if ((await calls(page)).some(c => c.method === "saveDesign" && c.args[1]?.publish)) throw new Error("planning published the draft");
  // The calendar turned to that month, with the look across its week, and the first day shows it from nine.
  await plan.getByRole("heading", { name: "March 2031" }).waitFor();
  if (await plan.locator(".studio-plan-bar").count() !== 2) throw new Error("the look doesn't lie across both its weeks");
  await plan.locator("[data-plan-day='2031-03-05']").click();
  await plan.getByText("Shoppers see Holiday look").waitFor();
  await plan.locator("[data-plan-shot][data-drawn]").waitFor({ timeout: 20000 });
  if (shots) await page.screenshot({ path: `${shots}/plan-changes.png` });
  await plan.locator("[data-plan-day='2031-03-12']").click();
  await plan.getByText("Shoppers see your website as it is now").waitFor();
  await plan.locator("[data-plan-day='2031-03-05']").click();
  await plan.getByRole("button", { name: "Look around" }).click();
  await page.locator("[data-studio-theme-preview]", { hasText: "Holiday look" }).waitFor();
  await page.getByRole("button", { name: "Back to the calendar" }).click();
  await plan.getByRole("heading", { name: "March 2031" }).waitFor();
  await plan.locator("[data-schedule-id]").first().getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("dialog", { name: /^Cancel “/ }).getByRole("button", { name: "Cancel this plan" }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "cancelThemeSchedule"));
});

await check("Plan changes: dragging across days plans a look for them", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.locator(".studio-tools-menu").first().click();
  await page.getByText("Plan changes…").click();
  const plan = page.locator("[data-studio-plan=calendar]");
  await plan.getByRole("button", { name: "Month after" }).click();
  const all = plan.locator("[data-plan-day]:not([data-out])"), a = await all.nth(9).boundingBox(), b = await all.nth(11).boundingBox();
  const [from, to] = [await all.nth(9).getAttribute("data-plan-day"), await all.nth(11).getAttribute("data-plan-day")];
  await page.mouse.move(a.x + 40, a.y + 60); await page.mouse.down(); await page.mouse.move(b.x + 40, b.y + 60, { steps: 8 }); await page.mouse.up();
  const starts = await plan.getByLabel("Starts").inputValue(), ends = await plan.getByLabel("Ends", { exact: true }).inputValue();
  if (starts !== `${from}T09:00` || ends !== `${to}T23:59`) throw new Error(`${starts} to ${ends}, dragged ${from} to ${to}`);
});

await check("Try it first: half the shoppers get the draft, the numbers name the better look, and a yes gives it to everyone", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.evaluate(() => { const f = window.__studioFixture; f.settings.design ??= JSON.parse(JSON.stringify(f.settings.draftDesign || {})); });
  await openAdd(page);
  await page.locator("[data-library-type=NewsletterSection] .studio-library-card").first().click();
  await page.locator(".studio-tools-menu").first().click();
  await page.getByText("Plan changes…").click();
  const plan = page.locator("[data-studio-plan]");
  await plan.getByRole("button", { name: "Try it first" }).click();
  await plan.locator("[data-tryout=new] [data-plan-shot][data-drawn]").nth(1).waitFor({ timeout: 30000 });
  await plan.getByRole("button", { name: "Start trying it" }).click();
  await plan.locator("[data-tryout=running]").waitFor();
  await plan.getByText("Too early to tell").waitFor();
  await page.evaluate(() => Object.assign(window.__studioFixture.tryouts[0], { startedAt: new Date(Date.now() - 16 * 864e5).toISOString(), seenA: 812, seenB: 798, boughtA: 18, boughtB: 47 }));
  await plan.getByRole("button", { name: "Calendar", exact: true }).click();
  await plan.getByRole("button", { name: "Try it first" }).click();
  await plan.getByText("The new look sells more").waitFor();
  if (shots) await page.screenshot({ path: `${shots}/try-it-first.png` });
  await plan.getByRole("button", { name: "Use the new look" }).click();
  await page.getByRole("dialog", { name: /Give everyone/ }).getByRole("button", { name: "Use the new look" }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "tryouts.finish" && c.args[1] === "new"));
  await plan.locator("[data-tryout=new]").waitFor();
});

await check("Pages shows the page being edited in the canvas, with unsaved words", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await rail(page, "Pages").click();
  await page.getByRole("button", { name: "Edit About" }).click();
  await page.waitForFunction(() => document.querySelector("iframe")?.contentWindow?.location.href.includes("/page/about"), null, { timeout: 5000 });
  await expectText(page, "Preview connected", 30000);
  await page.locator(".studio-page-body .ql-editor").click();
  await page.keyboard.type(" Unsaved canvas words");
  await page.frameLocator("iframe").first().getByText("Unsaved canvas words").first().waitFor({ timeout: 10000 });
});

await check("Pages: a deleted page comes back whole with Undo, under the same id", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await rail(page, "Pages").click();
  const before = await page.evaluate(() => JSON.parse(JSON.stringify(window.__studioFixture.pages.find(p => p.slug === "about"))));
  await page.getByRole("button", { name: "Delete About" }).click();
  await page.getByRole("button", { name: "Delete page", exact: true }).click();
  const toast = page.locator("[data-studio-toast]", { hasText: "Page deleted" });
  await toast.waitFor({ timeout: 5000 });
  if (await page.evaluate(() => window.__studioFixture.pages.some(p => p.slug === "about"))) throw new Error("the page wasn't deleted");
  await toast.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: "Edit About" }).waitFor({ timeout: 5000 });
  const back = await page.evaluate(() => window.__studioFixture.pages.find(p => p.slug === "about"));
  for (const key of ["id", "title", "body", "status"]) if (JSON.stringify(back[key]) !== JSON.stringify(before[key])) throw new Error(`${key} came back as ${JSON.stringify(back[key])}`);
});

await check("a page that loads after the draft changed still shows the unsaved draft", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.evaluate(() => {
    const f = window.__studioFixture;
    const draft = JSON.parse(JSON.stringify(f.settings.draftDesign || f.settings.design || {}));
    f.remoteSave({ ...draft, copy: { ...(draft.copy || {}), trackTitle: "Where is my parcel" } });
  });
  await page.getByRole("button", { name: "Page to edit" }).click();
  await page.getByRole("combobox", { name: "Find a page, collection or book" }).fill("Order tracking");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelector("iframe")?.contentWindow?.location.href.includes("/track"), null, { timeout: 5000 });
  await page.frameLocator("iframe").first().getByText("Where is my parcel").first().waitFor({ timeout: 15000 });
});

await check("a single click on header words types in them, and doesn't open the search", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe").first();
  await frame.locator("header [data-studio-copy='navSearch']").first().click({ timeout: 15000 });
  await frame.locator("header [contenteditable]").first().waitFor({ timeout: 8000 });
  if (await frame.locator("[role=dialog]").count()) throw new Error("the click opened the search instead of the words");
});

await check("Pop-ups opens the cookie banner in the preview even after it was answered", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe").first();
  if (await frame.getByText("your call.").count()) throw new Error("the answered cookie banner showed before Studio asked for it");
  const panel = page.locator(".studio-structure");
  await panel.locator("summary", { hasText: "Pop-ups" }).click();
  await panel.locator(".studio-structure-row", { hasText: "Cookie banner" }).getByRole("button", { name: /^Open in preview/ }).click();
  await frame.getByText("your call.").first().waitFor({ timeout: 8000 });
  // Answering it in the preview never changes this browser's real answer.
  await frame.getByRole("button", { name: /accept/i }).first().click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("lm:cookie-consent") || "null")?.decidedAt);
  if (saved !== "2026-01-01T00:00:00.000Z") throw new Error(`the preview changed the saved cookie answer (${saved})`);
}, "", page => page.addInitScript(() => {
  try { localStorage.setItem("lm:cookie-consent", JSON.stringify({ necessary: true, analytics: false, marketing: false, decidedAt: "2026-01-01T00:00:00.000Z" })); } catch { /* blocked */ }
}));

await check("Pop-ups lists the phone menu only while its full-screen switch is on (off in the live design)", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const panel = page.locator(".studio-structure");
  await panel.locator("summary", { hasText: "Pop-ups" }).click();
  await panel.locator(".studio-structure-row", { hasText: "Cookie banner" }).first().waitFor({ timeout: 8000 });
  if (await panel.locator(".studio-structure-row", { hasText: "Phone menu" }).count()) throw new Error("Phone menu was offered while the design has no full-screen phone menu");
});

await check("a full-page link inside the preview moves Studio to that page", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.frames().find(f => f !== page.mainFrame()).evaluate(() => { location.assign("/page/about?preview=true"); });
  await page.waitForFunction(() => document.querySelector("[aria-label='Page to edit']")?.textContent?.includes("About"), null, { timeout: 15000 });
});

await check("a custom page takes uploaded and pasted pictures, with size, position and description", desktop, async page => {
  await rail(page, "Pages").click();
  await page.getByRole("button", { name: "Edit About" }).click();
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR4nGP4z8DAwMDAxMDAwAAAGQAD/7+5zQAAAABJRU5ErkJggg==", "base64");
  await page.locator('input[aria-label="Upload pictures"]').setInputFiles({ name: "spread.png", mimeType: "image/png", buffer: png });
  const tools = page.getByRole("group", { name: "Selected picture" });
  await tools.waitFor({ timeout: 10000 });
  await tools.getByRole("button", { name: "Medium" }).click();
  await tools.getByRole("button", { name: "Line up centre" }).click();
  await tools.getByLabel("Picture description").pressSequentially("Open book spread");
  if (await tools.getByLabel("Picture description").inputValue() !== "Open book spread") throw new Error("typing a description closed the picture tools");
  // A pasted picture is uploaded too, never kept as data: text.
  await page.locator(".studio-page-body .ql-editor").click();
  await page.evaluate(b64 => {
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const data = new DataTransfer();
    data.items.add(new File([bytes], "pasted.png", { type: "image/png" }));
    document.querySelector(".studio-page-body .ql-editor").dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  }, png.toString("base64"));
  await page.waitForFunction(() => document.querySelectorAll(".studio-page-body .ql-editor img").length === 2, null, { timeout: 10000 });
  await expectText(page, "2 pictures");
  await page.getByRole("button", { name: "Save page" }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "updatePage"), null, { timeout: 10000 });
  const body = (await calls(page)).find(c => c.method === "updatePage").args[1].body;
  if (/src="data:/.test(body)) throw new Error("a picture was saved inline as data: text");
  const placed = body.match(/<p class="ql-align-center"><img [^>]*alt="Open book spread"[^>]*><\/p>/)?.[0] || "";
  if (!/src="https:\/\/example\.invalid\//.test(placed) || !placed.includes('alt="Open book spread"') || !placed.includes('width="50%"')) throw new Error(`saved body ${body}`);
  if (!body.startsWith("<p>We publish books.</p>")) throw new Error(`the picture's position moved the text: ${body}`);
  if ((body.match(/<img /g) || []).length !== 2) throw new Error(`expected two pictures in ${body}`);
});

await check("Rewrite with AI on a custom page keeps its picture and centring, with its own Undo", desktop, async page => {
  await rail(page, "Pages").click();
  await page.getByRole("button", { name: "Edit About" }).click();
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR4nGP4z8DAwMDAxMDAwAAAGQAD/7+5zQAAAABJRU5ErkJggg==", "base64");
  await page.locator('input[aria-label="Upload pictures"]').setInputFiles({ name: "spread.png", mimeType: "image/png", buffer: png });
  const tools = page.getByRole("group", { name: "Selected picture" });
  await tools.waitFor({ timeout: 10000 });
  await tools.getByRole("button", { name: "Line up centre" }).click();
  // The fixture's AI rewrites only the words it is sent; the picture never goes to it.
  await page.evaluate(() => {
    window.__studioFixture.aiAnswer = body => body.task === "rewrite"
      ? { status: 200, data: { result: { text: body.input.text.replace("We publish books.", "We print and publish books.") } } }
      : undefined;
  });
  const editor = page.locator(".studio-page-body .ql-editor");
  const rewrite = async how => {
    await page.getByRole("button", { name: "Rewrite Page text with AI" }).click();
    await page.getByRole("button", { name: how }).click();
  };
  await rewrite("Improve");
  await page.waitForFunction(() => document.querySelector(".studio-page-body .ql-editor")?.textContent.includes("We print and publish books."), null, { timeout: 10000 });
  const asked = (await calls(page)).filter(c => c.method === "aiWrite").pop().args[0];
  if (/<img|https?:|data:/.test(asked.input.text) || !asked.input.text.includes("[[keep-1]]") || asked.input.where !== "Pages › About") throw new Error(`sent to the AI: ${JSON.stringify(asked.input)}`);
  if (await editor.locator("p.ql-align-center img").count() !== 1) throw new Error(`the centred picture was lost: ${await editor.innerHTML()}`);
  // The toast's Undo puts the old words back (page edits aren't in Studio's history).
  await page.getByRole("status").filter({ hasText: "Rewrote" }).getByRole("button", { name: "Undo" }).click();
  await page.waitForFunction(() => !document.querySelector(".studio-page-body .ql-editor")?.textContent.includes("We print"), null, { timeout: 10000 });
  if (await editor.locator("p.ql-align-center img").count() !== 1) throw new Error("Undo lost the picture");
  // An answer that drops the picture changes nothing.
  await page.evaluate(() => { window.__studioFixture.aiAnswer = () => ({ status: 200, data: { result: { text: "<p>Only words now.</p>" } } }); });
  await rewrite("Shorter");
  await expectText(page, "moved or dropped a picture");
  if ((await editor.textContent()).includes("Only words now")) throw new Error("an answer without the picture replaced the page");
  await page.evaluate(() => {
    window.__studioFixture.aiAnswer = body => ({ status: 200, data: { result: { text: body.input.text.replace("We publish books.", "We print and publish books.") } } });
  });
  await rewrite("Improve");
  await page.waitForFunction(() => document.querySelector(".studio-page-body .ql-editor")?.textContent.includes("We print and publish books."), null, { timeout: 10000 });
  await page.getByRole("button", { name: "Save page" }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "updatePage"), null, { timeout: 10000 });
  const body = (await calls(page)).find(c => c.method === "updatePage").args[1].body;
  if (!body.startsWith("<p>We print and publish books.</p>") || !/<p class="ql-align-center"><img [^>]*src="https:\/\/example\.invalid\//.test(body)) throw new Error(`saved body ${body}`);
});

await check("a custom page's search listing fills in from the page", desktop, async page => {
  await rail(page, "Pages").click();
  await page.getByRole("button", { name: "Edit About" }).click();
  await pageRow(page, "google");
  await page.getByRole("button", { name: "Auto-fill from page" }).click();
  if (await page.getByLabel("Title on Google").inputValue() !== "About") throw new Error("search title wasn't filled from the page title");
  const preview = page.getByLabel("Search result preview");
  if (!/About — /.test(await preview.innerText()) || !(await preview.innerText()).includes("We publish books.")) throw new Error(`search preview: ${await preview.innerText()}`);
  await expectText(page, "with the shop name");
  if (await page.getByLabel("Description on Google").inputValue() !== "We publish books.") throw new Error("description wasn't filled from the page text");
  if ((await calls(page)).some(c => c.method === "updatePage")) throw new Error("auto-fill saved before Save page");
  await pill(page).click();
  await page.getByRole("button", { name: "All pages" }).click();
  await page.getByRole("button", { name: "Discard changes" }).click();
  // Find anything › "Fill in missing search listings" runs the same fill.
  await page.keyboard.press(`${mod}+k`);
  await page.getByRole("dialog").getByRole("combobox").fill("fill in missing search");
  await page.getByRole("dialog").getByRole("option", { name: /Fill in missing search listings/ }).first().click();
  await page.getByRole("button", { name: /^Fill in \d+ pages?$/ }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "updatePage"), null, { timeout: 10000 });
  const about = (await calls(page)).find(c => c.method === "updatePage" && c.args[0] === "p1")?.args[1];
  if (about?.seoTitle !== "About" || about?.metaDescription !== "We publish books.") throw new Error(`saved ${JSON.stringify(about)}`);
  if ("body" in about) throw new Error("bulk fill rewrote the page body");
  await page.getByRole("button", { name: /Fill in missing search listings/ }).waitFor({ state: "detached", timeout: 5000 });
});

// Style helpers: open a category card on the Style home, then set one control.
const openStyleCategory = async (page, title) => {
  await rail(page, "Style").click();
  await settingsHome(page);
  await page.getByText("Where is it on the shop?").first().waitFor({ timeout: 5000 });
  await page.getByRole("button", { name: new RegExp("^" + title.replace(/[.*+?^${}()|[\]\\&]/g, "\\$&")) }).first().click();
};
const styleControl = (page, key, tag) => page.locator(`[data-style-key="${key}"] ${tag}`).first();
// A setting with a few choices: a drop-down, or the choices side by side or as pictures.
const choice = (page, key) => {
  const list = page.locator(`[data-style-key="${key}"] select`), tile = v => page.locator(`[data-style-key="${key}"] button[data-value="${v}"]`).first();
  const ready = () => page.locator(`[data-style-key="${key}"] :is(select, button[data-value])`).first().waitFor({ timeout: 8000 });
  return {
    value: async () => { await ready(); return await list.count() ? list.first().inputValue() : (await page.locator(`[data-style-key="${key}"] button[data-value][aria-pressed=true]`).first().getAttribute("data-value")); },
    pick: async v => { await ready(); return await list.count() ? list.first().selectOption(v) : tile(v).click(); },
  };
};
// Search Style for a control by its label and wait for its field.
const findStyleField = async (page, label, key) => {
  await rail(page, "Style").click();
  await settingsHome(page);
  await page.getByLabel("Search style settings").fill(label);
  await page.locator(`[data-style-key="${key}"]`).first().waitFor({ timeout: 5000 });
};
const openStyleField = (page, key) => openListWith(page, `[data-style-key="${key}"]`);
const openListWith = async (page, field) => {
  if (await page.locator(field).count()) return;
  // The field sits on the page of the thing it changes: each is opened in turn, and left again by the path above it.
  const lists = page.locator("[data-style-list]");
  if (!await lists.count()) { await crumbBack(page).last().click({ timeout: 5000 }); await lists.first().waitFor({ timeout: 5000 }); }
  for (let i = 0, n = await lists.count(); i < n && !(await page.locator(field).count()); i++) {
    if (!await lists.count()) { await crumbBack(page).last().click({ timeout: 5000 }); await lists.first().waitFor({ timeout: 5000 }); }
    await lists.nth(i).click({ timeout: 5000 });
  }
  await page.locator(field).first().waitFor({ timeout: 5000 });
};

await check("a coming-soon page: Pop-ups opens it over a private or an open shop, in your shop's look with an opening date and a Tell me box that never sends from the preview", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe").first();
  const panel = page.locator(".studio-structure");
  await panel.locator("summary", { hasText: "Pop-ups" }).click();
  await panel.locator(".studio-structure-row", { hasText: "Coming-soon page" }).getByRole("button", { name: /^Open in preview/ }).click();
  await frame.getByText("construction.").first().waitFor({ timeout: 10000 });
  await findStyleField(page, "Coming-soon page look", "underConstructionLook");
  await choice(page, "underConstructionLook").pick("shop");
  await findStyleField(page, "Tell me when you open", "underConstructionSignup");
  await page.locator('[data-style-key="underConstructionSignup"] [role=switch]').first().click();
  await findStyleField(page, "Opening date on the coming-soon page", "underConstructionDate");
  await styleControl(page, "underConstructionDate", "input").fill("12 January");
  const wall = frame.locator("[data-soon-look='shop']");
  await wall.getByText("Opening 12 January").waitFor({ timeout: 10000 });
  await wall.getByText("Opening soon").first().waitFor({ timeout: 5000 });
  // Editing mode catches clicks in the preview: try the box as a shopper would.
  await seeAsShopper(page).click();
  await wall.locator("#fm-soon-email").fill("reader@example.com");
  await wall.getByRole("button", { name: "Tell me" }).click();
  await wall.getByText("Check your inbox to confirm").waitFor({ timeout: 5000 });
});

await check("full width and the shop filter bar: off until switched on, then the shop runs to the edges with All · categories · In stock (no numbers)", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const preview = () => page.frames().find(f => /preview=true/.test(f.url()));
  const frame = page.frameLocator("iframe").first();
  await frame.locator("[data-studio-label='Product grid']").first().waitFor({ timeout: 15000 });
  if (await frame.locator(".fm-filter-bar").count()) throw new Error("the filter bar shows before it is switched on");
  const toggle = async (label, key) => { await findStyleField(page, label, key); await page.locator(`[data-style-key="${key}"] [role=switch]`).first().click(); };
  await toggle("full screen width", "fullWidth");
  await preview().waitForFunction(() => { const m = document.querySelector("main"); return !!m && getComputedStyle(m).maxWidth === "100%"; }, null, { timeout: 10000 });
  await toggle("shop filter bar beside", "showShopFilterBar");
  await findStyleField(page, "Heading (leave empty", "catalogHeading");
  await styleControl(page, "catalogHeading", "input").fill("Publications");
  await findStyleField(page, "Heading case", "catalogHeadingCase");
  await choice(page, "catalogHeadingCase").pick("none");
  const bar = frame.locator(".fm-filter-bar");
  await bar.waitFor({ timeout: 10000 });
  const words = (await bar.locator("button").allInnerTexts()).join(" ");
  if (/\d/.test(words)) throw new Error(`the filter bar shows numbers: ${words}`);
  if (!/in stock/i.test(words)) throw new Error(`no In stock button: ${words}`);
  await preview().waitForFunction(() => { const h = document.querySelector(".fm-catalog-heading"); return !!h && getComputedStyle(h).textTransform === "none"; }, null, { timeout: 10000 });
});

// Settings by thing (24 December 2026): what is about "Sold out" is in one place, and a picture is a choice.
await check("Product cards: More choices lists what an owner sees, a topic holds all of it, and its pictures change the design", desktop, async page => {
  await openProducts(page);
  await page.locator("[data-piece-row=cards] .studio-tree-label").click();
  await openMore(page, "soldOut");
  const topic = page.locator(".studio-topic[data-studio-more-group=soldOut]");
  for (const name of ["Style", "Corner", "Badge colour", "Grey out the photo"]) await topic.getByText(name, { exact: true }).first().waitFor({ timeout: 4000 });
  await choice(page, "soldOutBadgeStyle").pick("band");
  await savedByItself(page);
  if ((await calls(page)).findLast(c => c.method === "saveDesign").args[0].design.soldOutBadgeStyle !== "band") throw new Error("the picked picture was not saved");
  // Off: only the switch is left, and what it opens waits.
  await topic.getByRole("switch").first().click();
  await topic.locator("[data-choice=soldOutBadgeStyle]").waitFor({ state: "detached", timeout: 4000 });
  await settingsBack(page).click();
  await page.locator("[data-studio-more-group=soldOut] .studio-topic-changed").waitFor({ timeout: 4000 });
  // Nothing is cut off in any topic.
  const topics = await page.locator("[data-studio-more-group]").evaluateAll(all => all.map(e => e.dataset.studioMoreGroup));
  for (const id of topics) {
    await openMore(page, id);
    const cut = await page.locator(".studio-inspector").first().evaluate(el => [...el.querySelectorAll("label,strong,h2,h3,button,.studio-choice-list-box > span")].filter(x => x.offsetParent && x.clientWidth > 4 && x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).overflowX !== "visible").map(x => x.textContent));
    if (cut.length) throw new Error(`cut off in ${id}: ${cut.join(", ")}`);
  }
}, "#designer?t=storefront");

// Nothing may be sold out in the shop today, so the page shows a product that way while it is styled, and only then.
await check("Sold out, sale tags and countdowns: the page shows a sample while they are styled, and never keeps it", desktop, async page => {
  await openProducts(page);
  const frame = page.frameLocator("iframe").first(), soldOut = frame.locator(".fm-soldout"), note = page.locator("[data-studio-sample]");
  await page.locator("[data-piece-row=cards] .studio-tree-label").click();
  const real = await soldOut.count();
  await openMore(page, "soldOut");
  await page.locator("[data-studio-sample=soldOut]").waitFor({ timeout: 4000 });
  await soldOut.nth(real).waitFor({ state: "attached", timeout: 6000 });
  await note.getByRole("button", { name: "Hide", exact: true }).click();
  await soldOut.nth(real).waitFor({ state: "detached", timeout: 6000 });
  await note.getByRole("button", { name: "Show example" }).click();
  await soldOut.nth(real).waitFor({ state: "attached", timeout: 6000 });
  // Leaving the topic puts the real products back, and nothing of it was an edit.
  await settingsBack(page).click();
  await soldOut.nth(real).waitFor({ state: "detached", timeout: 6000 });
  if ((await calls(page)).some(c => c.method === "saveDesign")) throw new Error("showing a sample saved something");
}, "#designer?t=storefront");

await check("Product page pieces only some products have: opening one shows it on the page, and Basics is never empty", desktop, async page => {
  await openPhotosAndBuying(page);
  const frame = page.frameLocator("iframe").first();
  const pick = async id => {
    await page.locator(".studio-piece-sometimes").evaluate(el => { el.open = true; });
    await page.locator(`[data-piece-row=${id}] .studio-tree-label`).click();
  };
  for (const [id, shows] of [["addOns", ".fm-pdp-addons"], ["giftCard", ".fm-pdp-giftcard"], ["backInStock", ".fm-pdp-alert-input"]]) {
    await pick(id);
    await frame.locator(shows).first().waitFor({ timeout: 6000 });
    if (!await page.locator(".studio-inspector-body .studio-element-first :is(input, textarea), .studio-inspector-body [data-style-key]").count()) throw new Error(`Basics of ${id} is empty`);
    await settingsBack(page).click();
    await frame.locator(shows).first().waitFor({ state: "detached", timeout: 6000 });
  }
}, "#designer?t=productPage");

await check("the default shop header follows the link colour, sticker pills and the category limit", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe").first();
  const bar = frame.locator("header [data-studio-label='Category bar']");
  await bar.waitFor({ timeout: 15000 });
  await openView(page, "Pages", "Menus");
  // Shop categories says how many the Reference header shows.
  await page.locator("[data-reference-limit='1']").waitFor({ timeout: 5000 });
  const before = await bar.locator(":scope > button, :scope > a").count();
  await openStyleCategory(page, "Shop page masthead & covers");
  await openStyleField(page, "catalogLayoutStyle");
  if (await choice(page, "catalogLayoutStyle").value() !== "reference") throw new Error("Layout control does not show the Reference layout the shop uses");
  await openStyleField(page, "referenceCategoryLimit");
  await styleControl(page, "referenceCategoryLimit", "input[type=range]").fill("4");
  await bar.locator(":scope > button, :scope > a").nth(before).waitFor({ timeout: 10000 });
  await openStyleCategory(page, "Navigation links");
  await openStyleField(page, "navLinkColor");
  await styleControl(page, "navLinkColor", "input:not([type=color])").fill("#ff0000");
  await page.frames().find(f => /preview=true/.test(f.url())).waitForFunction(() => {
    const b = document.querySelector("header [data-studio-label='Category bar'] > button, header [data-studio-label='Category bar'] > a");
    return b && getComputedStyle(b).color === "rgb(255, 0, 0)";
  }, undefined, { timeout: 10000 });
  await findStyleField(page, "Nav link style", "navStyle");
  await choice(page, "navStyle").pick("stickers");
  await bar.locator(".fm-sticker-pill").first().waitFor({ timeout: 10000 });
});

await check("Header layout picks the shop header on its own, and empty follows the shop page layout", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe").first();
  const classic = frame.locator("header .fm-ref-masthead");
  const modern = frame.locator("header .fm-hdr-row");
  await frame.locator("header").first().waitFor({ timeout: 15000 });
  const startsClassic = await classic.count() > 0;
  await findStyleField(page, "Header layout on the shop pages", "headerLayout");
  const control = choice(page, "headerLayout");
  if (await control.value() !== "") throw new Error("Header layout doesn't start empty (following the shop page layout)");
  await control.pick("modern");
  await modern.waitFor({ timeout: 10000 });
  if (await classic.count()) throw new Error("Modern still draws the classic masthead");
  await control.pick("classic");
  await classic.waitFor({ timeout: 10000 });
  if (await modern.count()) throw new Error("Classic still draws the modern bar");
  // Back to empty: the header the shop drew before.
  await control.pick("");
  await (startsClassic ? classic : modern).waitFor({ timeout: 10000 });
  // The shop page layout itself never moved.
  await findStyleField(page, "Layout (the shop page grid", "catalogLayoutStyle");
  if (await choice(page, "catalogLayoutStyle").value() !== (startsClassic ? "reference" : "modern")) throw new Error("Header layout changed the shop page layout");
});

await check("Style switches start in the state the shop shows", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openStyleCategory(page, "Badges & shop labels");
  await openStyleField(page, "showSaleBadge");
  const sale = page.locator('[data-style-key="showSaleBadge"]').getByRole("switch");
  if (await sale.getAttribute("aria-checked") !== "true") throw new Error("Sale badge switch shows Off while the shop draws the badge");
  await findStyleField(page, "Line above card title", "catalogCardRuleWidth");
  if (await styleControl(page, "catalogCardRuleWidth", "input[type=range]").inputValue() !== "2") throw new Error("Line above card title shows 0 while the shop draws 2px");
});

await check("a yes-or-no detail marked as a badge shows on shop cards and turns off in Style", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe").first();
  // Night Pages answers yes to "Made in Canada", which is marked Show as a badge.
  const badge = frame.locator('[data-detail-badge="made_here"]').first();
  await badge.waitFor({ timeout: 15000 });
  if ((await badge.textContent())?.trim() !== "Made in Canada") throw new Error(`badge reads "${await badge.textContent()}"`);
  if (shots) await badge.screenshot({ path: `${shots}/detail-badge-card.png` }).catch(() => {});
  await openStyleCategory(page, "Badges & shop labels");
  await openStyleField(page, "showDetailBadges");
  const toggle = page.locator('[data-style-key="showDetailBadges"]').getByRole("switch");
  if (await toggle.getAttribute("aria-checked") !== "true") throw new Error("the switch shows Off while the shop draws the badge");
  await toggle.click();
  await frame.locator('[data-detail-badge="made_here"]').first().waitFor({ state: "detached", timeout: 10000 });
}, "#designer?t=storefront");

await check("a yes-or-no detail marked as a badge shows beside the product page's category tag", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe").first();
  const badge = frame.locator('.fm-pdp-badge[data-detail-badge="made_here"]').first();
  await badge.waitFor({ timeout: 15000 });
  if ((await badge.textContent())?.trim() !== "Made in Canada") throw new Error("product page badge missing");
}, "#designer?t=productPage");

await check("the bag's own background wins over the checkout background", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openStyleCategory(page, "Checkout");
  await openStyleField(page, "checkoutBgColor");
  await styleControl(page, "checkoutBgColor", "input:not([type=color])").fill("#000000");
  await settingsHome(page);
  await page.getByRole("button", { name: "Show Cart drawer (shopping bag) on the page" }).click();
  const frame = page.frames().find(f => /preview=true/.test(f.url()));
  await frame.waitForSelector(".fm-bag", { timeout: 10000 });
  // Show on page opens the bag's own panel once the preview lists it (StudioEditor showOnPage), which can land after
  // the bag is drawn: wait for that panel, then use its Style tab, so the panel never switches under the check.
  await settingsBack(page).waitFor({ timeout: 10000 });
  await findSetting(page, "cartDrawerBg");
  await openStyleField(page, "cartDrawerBg");
  await styleControl(page, "cartDrawerBg", "input:not([type=color])").fill("#ff0000");
  await frame.waitForFunction(() => getComputedStyle(document.querySelector(".fm-bag")).backgroundColor === "rgb(255, 0, 0)", undefined, { timeout: 10000 });
});

await check("the checkout preview shows a sample book so its look can be edited, and saves no bag", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frames().find(f => /preview=true/.test(f.url()));
  await frame.waitForFunction(() => location.pathname.endsWith("/checkout") && !!document.querySelector("[data-fm-checkout] form"), undefined, { timeout: 20000 });
  const bag = await frame.evaluate(() => JSON.parse(localStorage.getItem("fm_cart") || "[]"));
  if (bag.length) throw new Error(`the preview put the sample book in the bag: ${JSON.stringify(bag)}`);
}, "#designer?t=cartPage");

await check("Escape cancels a spacing drag even when Studio had the keyboard focus", desktop, async page => {
  await openAdd(page);
  await page.locator("[data-library-type=NewsletterSection] .studio-library-card").first().click();
  await expectText(page, "Preview connected", 30000);
  await page.waitForTimeout(1500);
  await showList(page);
  await page.locator(".studio-outline .studio-tree-label").first().click();
  const frame = page.frameLocator("iframe").first();
  await openMore(page, "layout");
  await page.getByRole("button", { name: "Drag the spacing on the page" }).click();
  const handle = frame.locator('[role=slider][data-spacing-key="paddingBottom"]').first();
  await handle.waitFor({ timeout: 5000 });
  await savedByItself(page);
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const saved = () => page.evaluate(() => window.__studioFixture.calls.filter(c => c.method === "saveDesign").pop().args[0].design.heroPage.sections[0].settings.paddingBottom);
  const start = await saved();
  const box = await handle.boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(x, y - i * 4);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await page.waitForTimeout(800);
  if (await page.locator("[data-studio-status=\"unsaved\"]").count()) throw new Error("Escape did not cancel the drag: the padding change was kept");
  if (await saved() !== start) throw new Error("the cancelled drag was saved");
});

await check("a sticky add-to-bag bar off a book page is marked as showing only on book pages", desktop, async page => {
  await openAdd(page);
  await page.locator("[data-library-type=StickyAddToBagSection] .studio-library-card").first().click();
  await showList(page);
  await page.locator(".studio-outline").getByText("Shows only on book pages").first().waitFor({ timeout: 5000 });
});

await check("adding a section to a custom page makes its text a movable Page content section", desktop, async page => {
  await page.getByRole("button", { name: "Page to edit" }).click();
  await page.getByRole("combobox", { name: /Find a page/ }).fill("About");
  await page.keyboard.press("Enter");
  await page.locator("[data-studio-panel=page-content]").waitFor({ timeout: 10000 });
  await openAdd(page);
  await page.locator("[data-library-type=NewsletterSection] .studio-library-card").first().click();
  await showList(page);
  const rows = page.locator(".studio-outline");
  await rows.getByText("Page content", { exact: true }).waitFor({ timeout: 5000 });
  await rows.getByText("Email sign-up", { exact: false }).first().waitFor({ timeout: 5000 });
  if (await page.locator("[data-studio-panel=page-content]").count()) throw new Error("the fixed-text card is still shown");
});

await check("Schedule preview reveals a future section without changing its draft dates", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openAdd(page);
  await page.locator("[data-library-type=NewsletterSection] .studio-library-card").first().click();
  const inspector = page.locator(".studio-inspector");
  await openMore(page, "visibility");
  const from = inspector.getByLabel("Show from", { exact: true });
  if (!await from.isVisible()) await inspector.getByText("Schedule", { exact: true }).first().click({ timeout: 4000 });
  await from.fill("2098-01-01T09:00", { timeout: 5000 });
  await from.blur();
  const section = page.frameLocator("iframe").first().locator("[data-fm-section]").first();
  await section.waitFor({ state: "detached", timeout: 8000 });
  await showList(page);
  await showListTools(page);
  await page.locator(".studio-time-check summary").click();
  await page.getByRole("button", { name: "Just after", exact: true }).click({ timeout: 5000 });
  await section.waitFor({ state: "visible", timeout: 8000 });
  await page.getByRole("button", { name: "Just before", exact: true }).click();
  await section.waitFor({ state: "detached", timeout: 8000 });
  await page.locator(".studio-time-check input").fill("2098-01-01T10:00");
  await page.getByRole("button", { name: "Preview this time" }).click();
  await section.waitFor({ state: "visible", timeout: 8000 });
  await page.getByRole("button", { name: "Back to now" }).click();
  await section.waitFor({ state: "detached", timeout: 8000 });
  await page.locator(".studio-outline .studio-tree-label").first().click();
  await openMore(page, "visibility");
  if (await from.inputValue() !== "2098-01-01T09:00") throw new Error("Preview changed the draft");
});

await check("Outline filters isolate hidden sections and clear old bulk selections", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  for (let i = 0; i < 2; i++) {
    await openAdd(page);
    await page.locator("[data-library-type=NewsletterSection] .studio-library-card").first().click();
  }
  await showList(page);
  const outline = page.locator(".studio-outline");
  await outline.getByRole("button", { name: "Hide section" }).first().click();
  await outline.locator(".studio-tree-label").last().click({ modifiers: ["Control"] });
  await outline.getByRole("toolbar").waitFor({ timeout: 5000 });
  await showListTools(page);
  const filter = outline.getByRole("combobox", { name: "Filter sections" });
  await filter.selectOption("hidden");
  await outline.getByRole("toolbar").waitFor({ state: "detached", timeout: 5000 });
  if (await outline.locator(".studio-tree-section").count() !== 1) throw new Error("Expected one hidden section");
  await outline.getByRole("button", { name: "Show section" }).click();
  await outline.locator(".studio-tree-section").waitFor({ state: "detached", timeout: 5000 });
  await outline.getByRole("button", { name: "Clear search" }).click();
  if (await outline.locator(".studio-tree-section").count() !== 2) throw new Error("Both sections should return");
});

await check("mode button names what it does, and the settings keep their open group and can move a section", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const toBrowse = seeAsShopper(page);
  await toBrowse.click();
  const toEdit = page.getByRole("button", { name: "Back to editing" });
  if ((await toEdit.getAttribute("aria-pressed")) !== "true") throw new Error("the mode button is not marked pressed in Browse mode");
  await toEdit.click();
  await seeAsShopper(page).waitFor({ timeout: 5000 });
  for (let i = 0; i < 2; i++) {
    await openAdd(page);
    await page.locator("[data-library-type=NewsletterSection] .studio-library-card").first().click();
  }
  const labels = page.locator(".studio-outline .studio-tree-label");
  await showList(page);
  await labels.first().click();
  await openMore(page, "order");
  // Click section padding so the newsletter's inline text editor cannot intercept the selection.
  const preview = page.frameLocator("iframe").first().locator("[data-fm-section]");
  const moved = await preview.nth(1).getAttribute("data-fm-section");
  await preview.nth(1).click({ position: { x: 8, y: 8 }, timeout: 10000 });
  await page.waitForFunction(() => document.querySelector("[data-studio-more-group=order] select")?.value === "1", null, { timeout: 5000 })
    .catch(() => { throw new Error("the open group closed when another section of the same kind was picked"); });
  await page.frameLocator("iframe").first().locator("[role=toolbar]").getByRole("button", { name: "Move up", exact: true }).click();
  await page.waitForFunction(() => document.querySelector("[data-studio-more-group=order] select")?.value === "0", null, { timeout: 5000 });
  const position = page.locator(".studio-inspector").getByRole("combobox", { name: "Section position" });
  if (!moved) throw new Error("Missing section identifier");
  const selectedSection = page.frameLocator("iframe").first().locator(`[data-fm-section="${moved}"]`);
  await selectedSection.and(preview.first()).waitFor({ timeout: 10000 });
  await position.selectOption("1");
  await selectedSection.and(preview.nth(1)).waitFor({ timeout: 10000 });
  await position.selectOption("0");
  await selectedSection.and(preview.first()).waitFor({ timeout: 10000 });
  // Clicking the rail tab you are on goes back to its list.
  await rail(page, "Page").click();
  await page.locator(".studio-outline .studio-tree-label").first().waitFor({ timeout: 5000 });
  if (await page.locator(".studio-inspector").count()) throw new Error("clicking the active rail tab left the settings open");
});

await check("View website opens the shop in a new tab with the draft and says whether it is saved", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openAdd(page);
  await page.locator("[data-library-type=NewsletterSection] .studio-library-card").first().click();
  await expectText(page, "Home · 1 section");
  await page.getByRole("button", { name: "Designer menu" }).click();
  const [tab] = await Promise.all([page.context().waitForEvent("page"), page.getByRole("menuitem", { name: "View website" }).click()]);
  if (!/[?&]preview=true/.test(tab.url())) throw new Error(`View website opened ${tab.url()}`);
  await tab.locator('[data-draft-preview-banner]').waitFor({ timeout: 30000 });
  // The newsletter section exists only in the draft, so seeing it proves the tab shows the draft.
  const added = await page.evaluate(() => document.querySelector("iframe")?.contentDocument?.querySelector("[data-fm-section]")?.getAttribute("data-fm-section"));
  if (!added) throw new Error("the canvas has no section to look for");
  await tab.locator(`[data-fm-section="${added}"]`).waitFor({ timeout: 15000 });
  await savedByItself(page);
  await tab.locator('[data-draft-preview-banner="draft"]').waitFor({ timeout: 15000 });
  if (shots) await tab.screenshot({ path: join(shots, "View-website-tab.png") }).catch(() => {});
  await tab.close();
});

// Every part listed in Page: its row, its Style / Words shortcuts and every link button in the inspector
// must open a settings panel, and a Style element panel must hold at least one control.
// `part`/`parts`: this check tries every parts-th row starting at row `part` (counted from 0), so one page's buttons
// are split over several checks, and so over several CI machines (the book page alone took 4½ minutes as one check).
async function checkPartButtons(page, part = 0, parts = 1) {
  const dead = [];
  const openLayout = async () => {
    await rail(page, "Page").click();
    await page.locator(".studio-structure").waitFor({ timeout: 8000 });
    for (const d of await page.locator(".studio-structure details.studio-structure-group").all()) await d.evaluate(el => { el.open = true; });
  };
  let clicked = 0;
  const landed = async (what) => {
    clicked++;
    await page.waitForTimeout(1500);
    const result = await page.evaluate(() => {
      const links = window.__studioDeadLinks || []; window.__studioDeadLinks = [];
      const focus = document.querySelector('[data-studio-panel="style-focus"]');
      const count = focus ? Number((focus.textContent.match(/(\d+) settings for this element/) || [])[1] ?? -1) : -1;
      return { links, emptyFocus: count === 0 };
    });
    if (result.links.length) dead.push(`${what} (${result.links.join(", ")})`);
    if (result.emptyFocus) dead.push(`${what} (Style opened with no settings)`);
  };
  await openLayout();
  const rows = await page.locator(".studio-structure-row").count();
  for (let i = part; i < rows; i += parts) {
    await openLayout();
    const row = page.locator(".studio-structure-row").nth(i);
    if (!await row.count()) break;
    const label = ((await row.locator(".studio-tree-label").innerText().catch(() => "")) || "").split("\n")[0].trim();
    const shortcuts = await row.locator(".studio-structure-actions button").allTextContents();
    for (const name of shortcuts) {
      await openLayout();
      await page.locator(".studio-structure-row").nth(i).locator(".studio-structure-actions button", { hasText: name }).click();
      await landed(`${label} › ${name}`);
    }
    await openLayout();
    await page.locator(".studio-structure-row").nth(i).locator(".studio-tree-label").click();
    await landed(label);
    const inspector = page.locator("[data-studio-element-inspector]");
    if (!await inspector.isVisible().catch(() => false)) continue;
    const buttons = await inspector.locator(".studio-element-links button").allTextContents();
    for (const name of buttons) {
      await openLayout();
      await page.locator(".studio-structure-row").nth(i).locator(".studio-tree-label").click();
      await inspector.waitFor({ timeout: 5000 });
      await inspector.locator(".studio-element-links button", { hasText: name }).first().click();
      await landed(`${label} › ${name}`);
    }
  }
  // The header and the footer are one button each (their own checks try their pieces), so a page lists its own sections only.
  if (rows < 4 || clicked < 10 / parts) throw new Error(`Page listed only ${rows} parts (${clicked} buttons tried)`);
  console.log(`  checked ${clicked} buttons on ${Math.ceil((rows - part) / parts)} of ${rows} parts`);
  if (dead.length) throw new Error(`buttons that open nothing: ${dead.join(" · ")}`);
}

// Split in parts (one check each, so they land on different CI shards): Home has ~20 parts, the book page ~30.
for (let part = 0; part < 2; part++) {
  await check(`every part's Style, Words and inspector buttons open real settings (Home, part ${part + 1} of 2)`, desktop, async page => {
    await expectText(page, "Preview connected", 30000);
    await page.waitForTimeout(1500);
    await checkPartButtons(page, part, 2);
  }, "?live=1");
}

// The product page lists a handful of sections; its many small parts live inside the pieces of "Photos and buying". Part 1
// tries the list, parts 2 and 3 share out the pieces and everything under their "Smaller parts".
async function checkPieceButtons(page, part, parts) {
  const pieces = page.locator("[data-piece-row]:not([data-piece-row=divider])");
  const openList = async () => {
    await rail(page, "Page").click();
    await page.locator(".studio-structure").waitFor({ timeout: 8000 });
    await page.locator(".studio-tree-label", { hasText: "Photos and buying" }).click();
    await page.locator(".studio-layout-tiles").waitFor({ timeout: 8000 });
    for (const d of await page.locator(".studio-piece-sometimes").all()) await d.evaluate(el => { el.open = true; });
  };
  const openPiece = async i => { await openList(); await pieces.nth(i).locator(".studio-tree-label").click(); await page.locator("[data-studio-element-inspector] .studio-back-pill", { hasText: "Photos and buying" }).waitFor({ timeout: 8000 }); };
  const more = async () => {
    const toggle = page.locator("[data-studio-more-toggle]");
    if (await toggle.getAttribute("aria-expanded") !== "true") await toggle.click();
  };
  const dead = [];
  let clicked = 0;
  // Every panel names what was picked and holds at least one setting, straight away or in its groups.
  const landed = async (what, name) => {
    clicked++;
    await page.waitForTimeout(400);
    const panel = page.locator("[data-studio-element-inspector]");
    const title = (await panel.locator("h2").first().innerText({ timeout: 5000 }).catch(() => "")).trim();
    if (title !== name) dead.push(`${what} (opened "${title}")`);
    if (await panel.locator("[data-studio-more-toggle]").count()) await more();
    if (!await panel.locator(".studio-inspector-body input, .studio-inspector-body textarea, .studio-inspector-body select, [data-studio-more-group]").count()) dead.push(`${what} (no settings)`);
    const links = await page.evaluate(() => { const l = window.__studioDeadLinks || []; window.__studioDeadLinks = []; return l; });
    if (links.length) dead.push(`${what} (${links.join(", ")})`);
  };
  await openList();
  const count = await pieces.count();
  for (let i = part; i < count; i += parts) {
    await openList();
    const name = (await pieces.nth(i).locator(".studio-tree-label strong").innerText()).trim();
    await openPiece(i);
    await landed(name, name);
    const inside = page.locator('[data-studio-more-group="inside"]');
    if (!await inside.count()) continue;
    await openMore(page, "inside");
    const smaller = (await inside.locator(".studio-piece-link").allInnerTexts()).map(t => t.trim());
    for (let j = 0; j < smaller.length; j++) {
      if (j) { await openPiece(i); await more(); if (!await inside.locator(".studio-piece-link").count()) await openMore(page, "inside"); }
      await inside.locator(".studio-piece-link").nth(j).click();
      await landed(`${name} › ${smaller[j]}`, smaller[j]);
    }
  }
  if (count < 8 || clicked < Math.floor(count / parts)) throw new Error(`Photos and buying listed only ${count} pieces (${clicked} buttons tried)`);
  console.log(`  opened ${clicked} pieces and smaller parts, from ${count} pieces`);
  if (dead.length) throw new Error(`pieces that open the wrong thing: ${dead.join(" · ")}`);
}

for (let part = 0; part < 3; part++) {
  await check(`every part's Style, Words and inspector buttons open real settings (book page, part ${part + 1} of 3)`, desktop, async page => {
    await expectText(page, "Preview connected", 30000);
    const frame = page.frames().find(f => /preview=true/.test(f.url()));
    const slug = await frame.evaluate(() => window.__studioPreviewState?.books?.[0]?.slug);
    await frame.goto(new URL(`/books/${slug}?preview=true`, frame.url()).href);
    await page.waitForTimeout(3000);
    if (part) await checkPieceButtons(page, part - 1, 2); else await checkPartButtons(page);
  }, "?live=1");
}

await check("phone-sized editor loads without errors", { width: 390, height: 844 }, async page => {
  await page.waitForTimeout(1500);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 1) throw new Error(`editor scrolls sideways by ${overflow}px`);
});

// A phone used to open on the computer preview: a 1200px page drawn 390px wide, too small to read or tap.
await check("a phone opens on the phone preview", { width: 390, height: 844 }, async page => {
  await previewReady(page);
  const width = await page.frameLocator("iframe").first().locator("body").evaluate(() => innerWidth);
  if (width !== 390) throw new Error(`a phone did not open on the page at its own size (${width}px wide)`);
}, FIRST_VISIT);

// At night Publish and the chosen preview size were dark words on a dark button: nobody could read them.
await check("in night mode Publish and the chosen preview size can be read", desktop, async page => {
  await showDevice(page, "Phone");
  const low = await page.evaluate(() => {
    const lum = c => { const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const ratio = el => { const s = getComputedStyle(el), a = lum(s.color), b = lum(s.backgroundColor); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
    const top = document.querySelector(".studio-topbar");
    const marks = [[...top.querySelectorAll("button")].find(b => b.textContent.trim() === "Publish"), top.querySelector('[aria-label="Phone preview"]')];
    return marks.map(el => el ? `${el.getAttribute("aria-label") || el.textContent.trim()} ${ratio(el).toFixed(1)}` : "missing 0").filter(t => Number(t.split(" ").pop()) < 4.5);
  });
  if (low.length) throw new Error(`hard to read at night: ${low.join(", ")}`);
}, "?night=1");

// Navigation at night: the chosen menu tab had light words on a pale tint, and Shop categories stayed a day-coloured panel.
await check("in night mode Shop categories is a night panel", desktop, async page => {
  const bad = await page.evaluate(() => {
    const lum = c => { const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const out = [];
    const panel = document.querySelector(".studio-categories");
    let el = panel; while (el && getComputedStyle(el).backgroundColor === "rgba(0, 0, 0, 0)") el = el.parentElement;
    if (!panel || lum(getComputedStyle(el).backgroundColor) > 0.2) out.push("Shop categories is a light panel at night");
    return out;
  });
  if (bad.length) throw new Error(bad.join("; "));
}, "?night=1#designer?tab=menus");

// One bar at the top (page name, undo, Publish) and the tools at the bottom, under the thumb.
await check("on a phone there is one bar at the top and the tools at the bottom, all full-size, with View website in the ⋯ menu", { width: 390, height: 844 }, async page => {
  const bar = await page.evaluate(() => {
    const top = document.querySelector(".studio-topbar");
    const shown = [...top.querySelectorAll("button")].filter(b => b.getBoundingClientRect().width > 0);
    return { height: Math.round(top.getBoundingClientRect().height), small: shown.filter(b => b.getBoundingClientRect().height < 44 || b.getBoundingClientRect().width < 44).map(b => b.getAttribute("aria-label") || b.textContent.trim()),
      unnamed: shown.filter(b => !(b.getAttribute("aria-label") || b.textContent.trim())).length };
  });
  if (bar.height > 60) throw new Error(`the phone top bar is ${bar.height}px tall`);
  const tools = await page.locator("[data-studio-nav] button").evaluateAll(list => list.map(b => ({ name: b.textContent.trim(), top: b.getBoundingClientRect().top })));
  if (["Parts", "Add", "Look"].some(name => !tools.find(t => t.name === name && t.top > 760))) throw new Error(`the tools aren't along the bottom: ${JSON.stringify(tools)}`);
  if (bar.small.length) throw new Error(`small tap targets in the top bar: ${bar.small.join(", ")}`);
  if (bar.unnamed) throw new Error(`${bar.unnamed} top bar buttons have no name`);
  await page.getByRole("button", { name: "Designer menu" }).click();
  await page.getByRole("menuitem", { name: "View website" }).waitFor({ timeout: 5000 });
}, "#designer");

// A calmer Studio (round three, phase 4): one slim bar, the path in the left panel, a four-stop tour for a first visit,
// and on a phone the shop stays in sight while Sections slides up over it.
await check("calmer Studio: slim top bar, one page name in the left panel, a four-stop tour that is remembered", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const bar = await page.evaluate(() => {
    const top = document.querySelector(".studio-topbar");
    return { height: Math.round(top.getBoundingClientRect().height), words: top.textContent, crumbsInPanel: !!document.querySelector("#studio-left [data-studio-breadcrumb], [data-panel-id=studio-left] [data-studio-breadcrumb], .studio-left-col [data-studio-breadcrumb]") };
  });
  if (bar.height > 64) throw new Error(`the top bar is ${bar.height}px tall`);
  if (/View website|Design studio|Switch to Browse/.test(bar.words)) throw new Error(`the top bar still holds moved buttons: ${bar.words}`);
  if (bar.crumbsInPanel) throw new Error("the page list still has a path above its name");
  await page.locator(".studio-topbar [data-studio-mode-switch]").waitFor({ timeout: 5000 });
  const tour = page.locator("[data-studio-tour]");
  await tour.waitFor({ timeout: 5000 });
  for (let stop = 1; stop <= 4; stop++) {
    if ((await tour.getAttribute("data-studio-tour")) !== String(stop)) throw new Error(`expected tour stop ${stop}`);
    await tour.getByRole("button", { name: stop === 4 ? "Done" : "Next" }).click();
  }
  if (await tour.count()) throw new Error("the tour stayed open after Done");
  await page.reload();
  await expectText(page, "Preview connected", 30000);
  await page.waitForTimeout(1200);
  if (await page.locator("[data-studio-tour]").count()) throw new Error("the tour came back after it was finished");
  await page.getByRole("button", { name: "Designer menu" }).click();
  await page.getByRole("menuitem", { name: "Take the tour" }).click();
  await page.locator("[data-studio-tour='1']").waitFor({ timeout: 5000 });
}, "?tour=1#designer?tab=sections");

await check("on a phone Parts and Look slide up under the page, which stays in sight, and closing gives the page back", { width: 390, height: 844, touch: true }, async page => {
  await previewReady(page);
  for (const name of ["Parts", "Look"]) {
    await barButton(page, name).tap();
    await page.waitForTimeout(500);
    const seen = await page.evaluate(() => {
      const frame = document.querySelector(".studio-preview-frame").getBoundingClientRect(), sheet = document.querySelector(".studio-left-col").getBoundingClientRect();
      return { shown: Math.round(Math.min(frame.bottom, sheet.top) - frame.top), sheet: Math.round(sheet.height), bottom: Math.round(sheet.bottom) };
    });
    if (seen.shown < 280 || seen.sheet < 300 || seen.bottom > 844) throw new Error(`${name} hides the page (${JSON.stringify(seen)})`);
    await page.getByRole("button", { name: "Close", exact: true }).first().tap();
    await page.waitForTimeout(300);
    if (await page.locator(".studio-left-col").count()) throw new Error(`${name} stayed open`);
  }
  await page.locator(".studio-picker-trigger").tap();
  await page.locator(".studio-all-pages").getByRole("button", { name: /Shop page/ }).first().tap();
  await page.waitForFunction(() => /Shop page/.test(document.querySelector(".studio-picker-trigger")?.textContent || ""), null, { timeout: 5000 });
}, "#designer");
await check("Look: one click puts colours and fonts on the whole shop, one by one changes just those, and Undo takes it back", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await barButton(page, "Look").click();
  const look = id => page.locator(`[data-look="${id}"]`);
  // The shop's own look isn't one of the ready ones, so it is shown first as theirs.
  if (await look("yours").getAttribute("aria-checked") !== "true") throw new Error("the look the shop wears isn't shown as in use");
  // Each look is a real picture of this page.
  await page.waitForFunction(() => document.querySelectorAll(".studio-look-shot .studio-page-picture").length >= 3, null, { timeout: 25000 }).catch(() => { throw new Error("the looks show no picture of the page"); });
  await look("newsprint").click();
  await page.locator('[data-look="newsprint"][aria-checked="true"]').waitFor({ timeout: 5000 });
  const worn = (color, font) => page.waitForFunction(([c, f]) => {
    const doc = document.querySelector('iframe[title="Live preview"]')?.contentDocument;
    return !!doc && [...doc.querySelectorAll("body .min-h-screen")].some(el => getComputedStyle(el).backgroundColor === c) && (!f || doc.documentElement.outerHTML.includes(f));
  }, [color, font], { timeout: 10000 });
  await worn("rgb(244, 241, 234)", "Playfair Display").catch(() => { throw new Error("the page did not take the Newsprint look"); });
  await lookRow(page, "fonts");
  await page.locator('[data-site-fonts="clean"]').click();
  await page.locator('[data-site-fonts="clean"][aria-checked="true"]').waitFor({ timeout: 5000 });
  await page.keyboard.press(`${mod}+z`);
  await page.locator('[data-site-fonts="bookish"][aria-checked="true"]').waitFor({ timeout: 5000 });
  await page.keyboard.press("Escape");
  await page.keyboard.press(`${mod}+z`);
  await page.locator("[data-studio-look=looks] [data-studio-basics]").click();
  await page.locator('[data-look="yours"][aria-checked="true"]').waitFor({ timeout: 5000 });
  await lookRow(page, "colours");
  await page.locator('[data-site-palette="sage"]').click();
  await page.locator('[data-site-palette="sage"][aria-checked="true"]').waitFor({ timeout: 5000 });
  await page.getByRole("region", { name: "Colours" }).getByRole("button", { name: "Look", exact: true }).click();
  await lookRow(page, "buttons");
  await page.locator("[data-studio-look=buttons]").getByRole("button", { name: "Pill", exact: true }).click();
  await page.locator("[data-studio-look=buttons]").getByRole("button", { name: "Pill", exact: true, pressed: true }).waitFor({ timeout: 5000 });
  await page.getByRole("region", { name: "Buttons" }).getByRole("button", { name: "Look", exact: true }).click();
  await lookRow(page, "every");
  await page.getByRole("textbox", { name: "Search style settings" }).waitFor({ timeout: 5000 });
  await page.locator("[data-studio-workspace-switch]").getByRole("button", { name: "Looks", exact: true }).click();
  await look("yours").waitFor({ timeout: 5000 });
});

await check("Look: a shop's own font file, one corner and photo shape everywhere, and a part changed by hand matches the rest again", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const shot = (page, name) => process.env.STUDIO_SHOTS ? page.screenshot({ path: `${process.env.STUDIO_SHOTS}/${name}.png` }) : undefined;
  // Any real font file will do; the browser's own tools bring one.
  const viewer = join(dirname(createRequire(import.meta.url).resolve("playwright-core/package.json")), "lib/vite/traceViewer");
  const font = process.env.STUDIO_FONT || join(viewer, readdirSync(viewer).find(f => f.endsWith(".ttf")));
  const inPage = (fn, arg, why) => page.waitForFunction(([code, a]) => {
    const doc = document.querySelector('iframe[title="Live preview"]')?.contentDocument;
    return !!doc && new Function("doc", "arg", `return (${code})(doc, arg)`)(doc, a);
  }, [fn.toString(), arg], { timeout: 10000 }).catch(() => { throw new Error(why); });
  await barButton(page, "Look").click();
  await lookRow(page, "fonts");
  const own = page.locator(".studio-own-fonts");
  await own.locator("input[type=file]").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hello") });
  await own.getByRole("alert").filter({ hasText: "isn't a font file" }).waitFor({ timeout: 5000 });
  await own.locator("input[type=file]").setInputFiles(font);
  const card = own.locator("[data-own-font]");
  await card.waitFor({ timeout: 10000 });
  const name = await card.getAttribute("data-own-font");
  await card.getByRole("button", { name: "Headings", exact: true }).click();
  await inPage((doc, n) => [...doc.body.querySelectorAll("*")].some(h => doc.defaultView.getComputedStyle(h).fontFamily.includes(n)) && [...doc.fonts].some(f => f.family.includes(n) && f.status === "loaded"), name, "the page's headings aren't drawn with the shop's own font");
  await shot(page, "own-font");
  // Every font list has it, by name.
  if (await page.locator('[data-style-key="bodyFont"] option').filter({ hasText: name }).count() !== 1) throw new Error("the font lists don't offer the shop's own font");
  await card.getByRole("button", { name: `Remove ${name}` }).click();
  await card.waitFor({ state: "detached", timeout: 5000 });
  await inPage((doc, n) => ![...doc.body.querySelectorAll("*")].some(h => doc.defaultView.getComputedStyle(h).fontFamily.includes(n)), name, "a removed font is still on the page");
  await page.getByRole("region", { name: "Fonts" }).getByRole("button", { name: "Look", exact: true }).click();

  await lookRow(page, "shapes");
  const shapes = page.locator("[data-studio-look=shapes]");
  await shapes.getByRole("button", { name: "Round", exact: true }).click();
  await inPage(doc => doc.defaultView.getComputedStyle(doc.querySelector("[data-fm-store]")).getPropertyValue("--rp-card-radius").trim() === "20px", null, "the corners didn't reach the page");
  await shapes.locator('[data-photo-shape="1:1"]').click();
  await shapes.locator('[data-photo-shape="1:1"][aria-pressed="true"]').waitFor({ timeout: 5000 });
  await inPage(doc => { const photo = doc.querySelector(".fm-card .fm-photo-frame, .fm-card img, .fm-card [style*='aspect-ratio']"); const box = photo?.closest("[style*='aspect-ratio']")?.getBoundingClientRect(); return !!box && Math.abs(box.width - box.height) < 2; }, null, "the product photos on the page aren't square");
  await shot(page, "corners-and-photos");
  await page.keyboard.press("Escape");

  // Space: one press lines the whole page up on the same edges, and Off gives each part its own space back.
  await lookRow(page, "space");
  const spaces = page.locator("[data-studio-look=space]");
  const side = doc => doc.defaultView.getComputedStyle(doc.querySelector("[data-fm-store]")).getPropertyValue("--page-side").trim();
  await spaces.locator('[data-page-space="calm"]').click();
  await spaces.locator('[data-page-space="calm"][aria-checked="true"]').waitFor({ timeout: 5000 });
  await inPage(side, null, "the calm spaces didn't reach the page");
  await inPage(doc => { const row = doc.querySelector("[data-fm-header] :is(.fm-hdr-row, .fm-hdr-in)"); return !!row && doc.defaultView.getComputedStyle(row).paddingLeft === doc.defaultView.getComputedStyle(doc.querySelector("[data-fm-store]")).getPropertyValue("--page-side").trim(); }, null, "the header doesn't start at the page's side");
  await shot(page, "space-calm");
  await spaces.locator('[data-page-space="off"]').click();
  await inPage(doc => !doc.defaultView.getComputedStyle(doc.querySelector("[data-fm-store]")).getPropertyValue("--page-side").trim(), null, "Off left the shared spaces on the page");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");

  // One part in its own colours: it says so, and one press puts it back.
  await openAdd(page);
  await page.locator("[data-library-type=NewsletterSection] .studio-library-card").first().click();
  await page.locator('[data-scheme-tile="yours"]').click();
  await page.locator("[data-match-rest]").waitFor({ timeout: 5000 });
  await shot(page, "match-the-rest");
  await barButton(page, "Look").click();
  await lookRow(page, "own");
  await page.locator("[data-own-part]").first().waitFor({ timeout: 5000 });
  await shot(page, "own-look-list");
  await page.locator("[data-own-part]").first().getByRole("button", { name: /^Match the rest/ }).click();
  await expectText(page, "Every part follows the website's look now.", 5000);
});

// The wall (29 December 2026): an extra layout for a products part, for the shop page, a product page and "goes with". Each is
// picked here the way an owner picks it, beside the older layouts, and picking an older one again loses none of the words.
await check("One big wall: a products part turns into a wall and back, and its first product, its words and its bar each change", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await showList(page);
  await page.locator(".studio-tree-section .studio-tree-label").filter({ hasText: "Good things, side by side" }).first().click();
  const designs = page.locator("[data-studio-design-switch]"), frame = page.frameLocator("iframe").first();
  const wall = frame.locator("[data-fm-section] .fm-wall"), words = frame.locator("[data-fm-section]").getByText("Good things, side by side").first();
  await wall.waitFor({ timeout: 10000 });
  await designs.getByRole("button", { name: "Edge to edge", exact: true }).click();
  await wall.waitFor({ state: "detached", timeout: 8000 });
  await words.waitFor({ timeout: 8000 });
  await designs.getByRole("button", { name: "One big wall", exact: true }).click();
  await wall.waitFor({ timeout: 8000 });
  await words.waitFor({ timeout: 8000 });
  await page.locator(".studio-inspector").first().getByRole("button", { name: "More choices", exact: true }).click();
  await page.locator(".studio-inspector").first().getByRole("button", { name: /^How it's set out/ }).click();
  const settings = page.locator(".studio-inspector").first(), widths = () => wall.locator(":scope > *").evaluateAll(cells => cells.map(c => Math.round(c.getBoundingClientRect().width)));
  const before = await widths();
  if (before[0] < before[1] * 1.8) throw new Error(`the first product isn't large: ${before.slice(0, 2).join(" and ")}px`);
  await settings.getByRole("switch", { name: "The first product large" }).click();
  await page.waitForTimeout(900);
  const even = await widths();
  if (Math.abs(even[0] - even[1]) > 4) throw new Error(`the first product is still large: ${even.slice(0, 2).join(" and ")}px`);
  const bar = frame.locator("[data-fm-section]").first().locator(".fm-wall-bar");
  await bar.waitFor({ timeout: 5000 });
  await settings.getByRole("switch", { name: "A row of your categories above it" }).click();
  await bar.waitFor({ state: "detached", timeout: 8000 });
}, "?starter=starter-mural&goods=starter-mural");

await check("The wall's settings: Find opens each one where it lives", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  for (const [words, key] of [["Height of a cell", "wallCellHeight"], ["Colour of the thin line under the header", "headerLineColor"], ["Big name at the very bottom", "footerNameLast"], ["Related row: look", "relatedLook"], ["Wall: the first product large", "shopWallLarge"]]) await findAnywhere(page, words, key);
}, "?starter=starter-mural&goods=starter-mural");

// Four more ways to build a page (29 December 2026): colour bands, one big list, everything on one line and two halves. In each
// starter its own products part is turned into an older design and back, and one of its own settings changes the page.
const heightsDiffer = part => part.locator(".fm-stand-item img").evaluateAll(all => { const h = all.map(i => Math.round(i.getBoundingClientRect().height)); return Math.max(...h) - Math.min(...h) > 4; });
for (const own of [
  { id: "spectrum", row: "Your first category", part: ".fm-band", design: "One band of colour", change: s => s.getByLabel("Colour band: height").selectOption("short"), changed: p => p.first().getAttribute("data-tall").then(v => v === "short") },
  { id: "roster", row: "", part: ".fm-rows", design: "One big list", change: s => s.getByRole("switch", { name: "Show prices" }).click(), changed: p => p.locator(".fm-card-price-wrap").filter({ hasText: /\d/ }).count().then(n => n === 0) },
  { id: "tableau", row: "Side by side", part: ".fm-line", design: "All on one line", change: s => s.getByLabel("On a line: how tall the products stand").selectOption("even"), changed: p => heightsDiffer(p).then(d => !d) },
  { id: "duo", row: "Things to take home", part: ".fm-hv", design: "Half photo, half list", change: s => s.getByRole("button", { name: "Right", exact: true }).or(s.getByRole("radio", { name: "Right", exact: true })).first().click(), changed: p => p.first().getAttribute("data-side").then(v => v === "right") },
]) await check(`${own.design}: a products part turns into an older design and back, and a setting of its own changes the page`, desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await showList(page);
  await page.locator(".studio-tree-section .studio-tree-label").filter({ hasText: own.row || "Products" }).first().click();
  const designs = page.locator("[data-studio-design-switch]"), part = page.frameLocator("iframe").first().locator(`[data-fm-section] ${own.part}`);
  const until = async (test, what) => { for (let i = 0; i < 40; i++) { if (await test().catch(() => false)) return; await page.waitForTimeout(200); } throw new Error(what); };
  await part.first().waitFor({ timeout: 10000 });
  const before = await part.count();
  await designs.getByRole("button", { name: "Edge to edge", exact: true }).click();
  await until(async () => await part.count() === before - 1, "the older design never came");
  const back = designs.getByRole("button", { name: own.design, exact: true });
  if (!await back.count()) await designs.getByRole("button", { name: /^Show all/ }).click();
  await back.click();
  await until(async () => await part.count() === before, "the new design didn't come back");
  const settings = page.locator(".studio-inspector").first();
  await settings.getByRole("button", { name: "More choices", exact: true }).click();
  await settings.getByRole("button", { name: /^How it's set out/ }).click();
  if (await own.changed(part)) throw new Error("the page is already changed, so this proves nothing");
  await own.change(settings);
  await until(() => own.changed(part), "its own setting changed nothing on the page");
  if (process.env.STUDIO_SHOTS) await page.screenshot({ path: `${process.env.STUDIO_SHOTS}/own-part-${own.id}.png` });
}, `?starter=starter-${own.id}&goods=starter-${own.id}`);

await check("The four new designs' settings: Find opens each one where it lives", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  for (const [words, key] of [["Category colours: the second", "bandColor2"], ["the floor products stand on", "roomFloorColor"], ["Big list: size of the names", "rowNameSize"], ["Big list: where the photos stand", "rowPhotos"], ["A coloured dot for each category", "headerDots"], ["Checkout design", "checkoutLook"], ["Bag design", "cartDrawerDesign"], ["Price inside the Add to bag button", "pdpButtonPrice"]]) await findAnywhere(page, words, key);
}, "?starter=starter-spectrum&goods=starter-spectrum");

// ── Built-in pages: a short panel with layouts, a look and colours of their own (pagePart.ts, 24 December 2026) ──
const openPage = async (page, id) => {
  await expectText(page, "Preview connected", 30000);
  await page.getByRole("button", { name: "Page to edit" }).click();
  await page.locator(`[data-page-card="${id}"]`).click();
  await expectText(page, "Preview connected", 30000);
};

await check("Edge to edge header: \"Home page only\" keeps the big name off the other pages, and \"Every page\" brings it back", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe").first(), big = frame.locator("header .fm-hx-giant p"), pick = which => page.locator(`[data-studio-pills=name-pages] [data-pill=${which}]`).click();
  await openHeaderPanel(page);
  await page.locator("[data-header-layout-choice=giant]").click();
  await big.waitFor({ timeout: 10000 });
  await pick("home");
  await openPage(page, "page:about");
  await big.waitFor({ state: "detached", timeout: 10000 });
  await showList(page);
  await openHeaderPanel(page);
  if (shots) await page.screenshot({ path: `${shots}/header-name-pages.png` });
  await pick("all");
  await big.waitFor({ timeout: 10000 });
});
const partButton = async (page, name) => { await showList(page); await page.getByRole("button", { name, exact: true }).first().click(); };

await check("a built-in page: photo beside it, its own look and colours, one at a time and undone; the look goes to every page like it", desktop, async page => {
  await openPage(page, "accountPage");
  await partButton(page, "Account page");
  const site = page.frameLocator('iframe[title="Live preview"]');
  await page.locator("[data-page-choice=left]").click();
  await site.locator(".fm-beside[data-side=left] img").waitFor({ timeout: 10000 });
  await page.locator("[data-page-look=soft]").click();
  await page.locator("[data-scheme-tile=yours]").click();
  await page.locator("[data-own-colours]").waitFor({ timeout: 5000 });
  if (shots) await page.screenshot({ path: `${shots}/page-panel.png` });
  await page.locator("[data-look-everywhere]").click();
  await expectText(page, "now share this look", 5000);
  // Clicking the page's own photo opens the photos, and the way back is the page.
  await site.locator(".fm-beside-photo img").click();
  await page.locator('[data-studio-panel="choose-photo"]').waitFor({ timeout: 8000 });
  await page.locator("[data-studio-settings-back]").click();
  await page.locator("[data-page-choice=plain]").click();
  await site.locator(".fm-beside").waitFor({ state: "detached", timeout: 10000 });
});

await check("a page that lists things: a photo on top comes into view, and a smaller part leads to the page's panel", desktop, async page => {
  await openPage(page, "eventsPage");
  await partButton(page, "Events page");
  await page.locator("[data-page-choice=top]").click();
  const photo = page.frameLocator('iframe[title="Live preview"]').locator(".fm-page-top img");
  await photo.waitFor({ timeout: 10000 });
  await page.waitForFunction(() => { const d = document.querySelector('iframe[title="Live preview"]').contentDocument, r = d.querySelector(".fm-page-top").getBoundingClientRect(); return r.height > 150 && r.top >= 0 && r.top < d.defaultView.innerHeight - 100; }, null, { timeout: 8000 });
  await page.frameLocator('iframe[title="Live preview"]').getByRole("heading", { name: /what.s on/i }).first().click();
  await page.locator("[data-page-panel]").click();
  await page.locator("[data-page-choice=top][aria-pressed=true]").waitFor({ timeout: 5000 });
}, "?events=1");

await check("the blog: its list and each post in pictures, sample posts until there is one, and one shop header", desktop, async page => {
  await openPage(page, "journalPage");
  await partButton(page, "Blog page");
  const site = page.frameLocator('iframe[title="Live preview"]'), tiles = name => page.getByRole("group", { name }).locator("[data-page-choice]");
  await site.locator(".fm-journal-post").first().waitFor({ timeout: 10000 });
  if (await site.locator("[data-fm-header]").count() !== 1 || await site.locator("[data-fm-footer]").count() !== 1) throw new Error("the blog draws the shop's header or footer twice");
  await tiles("The list").nth(1).click();
  await site.locator(".fm-journal-list[data-look=list]").waitFor({ timeout: 8000 });
  await tiles("Each post").nth(2).click();
  await site.locator("[data-look=beside] .fm-journal-body").waitFor({ timeout: 15000 });
  // The panel stays open while the page changes, and the list is one click away.
  await page.locator("[data-page-choice=beside][aria-pressed=true]").waitFor({ timeout: 8000 });
  if (shots) await page.screenshot({ path: `${shots}/blog-post.png` });
  await tiles("The list").nth(2).click();
  await site.locator(".fm-journal-list[data-look=lead]").waitFor({ timeout: 15000 });
});

await check("a page the owner wrote: a photo beside it, colours of its own, and its words one click away", desktop, async page => {
  await openPage(page, "page:about");
  await partButton(page, "Page");
  const site = page.frameLocator('iframe[title="Live preview"]');
  await page.locator("[data-page-choice=right]").click();
  await site.locator(".fm-beside[data-side=right] img").waitFor({ timeout: 10000 });
  await page.locator("[data-page-choice=top]").click();
  await site.locator(".fm-page-top img").waitFor({ timeout: 10000 });
  await page.locator("[data-scheme-tile=yours]").click();
  await page.locator("[data-own-colours]").waitFor({ timeout: 5000 });
  if (shots) await page.screenshot({ path: `${shots}/own-page.png` });
  await page.locator("[data-write-page]").click();
  await page.locator('input[value="About"]').first().waitFor({ timeout: 8000 });
});

await check("the bag: opens from the list of parts, moves to the left and takes colours of its own", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await showList(page);
  await page.locator("summary", { hasText: "Pop-ups" }).click();
  await page.getByRole("button", { name: "Shopping bag", exact: true }).click();
  await page.locator("[data-page-choice=left]").click({ timeout: 10000 });
  await page.locator("[data-scheme-tile=yours]").click();
  await page.locator("[data-own-colours]").waitFor({ timeout: 5000 });
  if (shots) await page.screenshot({ path: `${shots}/bag-panel.png` });
});

await check("Find says where a thing is when it isn't in the designer, and opens it", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.keyboard.press("Control+k");
  const box = page.getByRole("combobox", { name: /^Find a setting/ }), list = page.getByRole("listbox", { name: "Results" });
  await box.fill("vacation");
  await list.getByText("In the rest of your shop").waitFor({ timeout: 6000 });
  if (shots) await page.screenshot({ path: `${shots}/find-outside.png` });
  await box.fill("sort products");
  await list.getByText("Most likely").waitFor({ timeout: 6000 });
  if (!/Order of products/.test(await list.getByRole("option").first().textContent())) throw new Error("sorting products isn't answered first");
  await box.fill("change my phone number");
  const row = list.getByRole("option").first();
  await row.getByText("Your phone number").waitFor({ timeout: 6000 });
  await row.click();
  await page.waitForFunction(() => window.__studioOpened === "spot/phone", null, { timeout: 6000 });
});

// The admin and the designer, both ways (admin/connections.ts), in the real admin with the designer inside it.
await check("Empty bag settings and words show the bag empty, and the products come back after", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await showList(page);
  await page.locator("summary", { hasText: "Pop-ups" }).click();
  await page.getByRole("button", { name: "Shopping bag", exact: true }).click();
  const bag = page.frameLocator("iframe").first().locator("[role=dialog][data-studio-label='Cart drawer']"), empty = bag.locator(".fm-bag-empty");
  await bag.waitFor({ state: "visible", timeout: 10000 });
  if (await empty.count()) throw new Error("the bag started empty");
  await openMore(page, "list-empty");
  await empty.waitFor({ timeout: 6000 });
  if (shots) await page.screenshot({ path: `${shots}/bag-empty-settings.png` });
  const picks = bag.locator(".fm-bag-empty-link"), before = await picks.count();
  if (!before) throw new Error("the empty bag suggests nothing");
  await page.locator("[data-studio-sample=emptyBag]").getByRole("button", { name: "Hide", exact: true }).click();
  await empty.waitFor({ state: "detached", timeout: 6000 });
  await page.locator("[data-studio-sample=off]").getByRole("button", { name: "Show example" }).click();
  await empty.waitFor({ timeout: 6000 });
  await settingsBack(page).click();
  await empty.waitFor({ state: "detached", timeout: 6000 });
  // Its words, from the full list: the bag opens empty beside them, and closes on the way out.
  await rail(page, "Text & labels").click();
  await page.getByRole("button", { name: /^Cart/ }).first().click();
  await page.locator('[data-words-list="Empty bag"]').click();
  await empty.waitFor({ timeout: 8000 });
  if (shots) await page.screenshot({ path: `${shots}/bag-empty-words.png` });
  // Hiding the example there shows the products again, in a bag that stays open.
  await page.locator("[data-studio-sample=emptyBag]").getByRole("button", { name: "Hide", exact: true }).click();
  await empty.waitFor({ state: "detached", timeout: 6000 });
  await page.waitForTimeout(700);
  if (!await bag.isVisible()) throw new Error("hiding the empty example closed the bag");
  if ((await calls(page)).some(c => c.method === "saveDesign")) throw new Error("showing the empty bag saved something");
});

await check("All pages: every page as a picture of itself, what isn't published yet, and one click opens it", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.getByRole("button", { name: "Page to edit" }).click();
  const board = page.locator("[data-studio-all-pages]");
  await board.locator('[data-page-card="heroPage"] iframe').waitFor({ timeout: 20000 });
  await board.locator('[data-page-card="storefront"] iframe').waitFor({ timeout: 20000 });
  if (await board.locator('[data-page-card="heroPage"]').getAttribute("aria-current") !== "page") throw new Error("the open page isn't marked");
  const status = await board.locator('[data-page-card="heroPage"] small').textContent();
  if (status !== "Published") throw new Error(`an unchanged page says ${status}`);
  await board.locator("[data-every-page]").waitFor();
  await board.locator('[data-page-card="storefront"]').click();
  await board.waitFor({ state: "detached", timeout: 5000 });
  await page.waitForFunction(() => document.querySelector('iframe[title="Live preview"]')?.contentWindow?.location.href.includes("catalog=true"), null, { timeout: 5000 });
  await openAdd(page);
  await page.locator("[data-library-type=NewsletterSection] .studio-library-card").first().click();
  await page.getByRole("button", { name: "Page to edit" }).click();
  await board.locator('[data-page-card="storefront"] small', { hasText: "Changes not published" }).waitFor({ timeout: 5000 });
  if (await board.locator('[data-page-card="heroPage"] small').textContent() !== "Published") throw new Error("a change on one page marked another");
  await page.keyboard.press("Escape");
  await board.waitFor({ state: "detached", timeout: 5000 });
  await page.getByRole("button", { name: "Page to edit" }).click();
  await board.locator("[data-add-page]").click();
  const add = page.locator("[data-studio-add-page]");
  await add.locator('[data-finished-page="about"]').waitFor({ timeout: 5000 });
  // Escape goes back one step; Blank page opens the plain form.
  await page.keyboard.press("Escape");
  await board.locator("[data-add-page]").click();
  await add.locator('[data-finished-page="blank"]').click();
  await page.locator(".studio-page-body .ql-editor").waitFor({ timeout: 5000 });
});

await check("Whole website: a part is dragged to another page, a look shows on every page, and a click opens the part", desktop, async page => {
  await previewReady(page);
  await page.getByRole("button", { name: "Page to edit" }).click();
  await page.getByRole("button", { name: "Whole website", exact: true }).click();
  const on = id => page.locator(`[data-whole-page="${id}"]`), home = on("heroPage"), about = on("page:about");
  await home.locator("[data-whole-part]").nth(1).waitFor({ timeout: 30000 });
  await about.locator("[data-whole-part]").first().waitFor({ timeout: 30000 });
  const part = home.locator("[data-whole-part]").nth(1), id = await part.getAttribute("data-whole-part");
  const from = await part.boundingBox(), to = await about.locator("[data-whole-part]").first().boundingBox();
  const drag = async () => {
    await page.mouse.move(from.x + 30, from.y + 20); await page.mouse.down();
    await page.mouse.move(from.x + 50, from.y + 30, { steps: 4 }); await page.mouse.move(to.x + 60, to.y + 3, { steps: 12 });
    await about.locator("[data-whole-line]").waitFor({ timeout: 5000 });
  };
  await drag(); await page.keyboard.press("Escape"); await page.mouse.up();
  if (!await home.locator(`[data-whole-part="${id}"]`).count()) throw new Error("Escape didn't call the drag off");
  await drag(); await page.mouse.up();
  await about.locator(`[data-whole-part="${id}"]`).waitFor({ timeout: 15000 });
  await home.locator(`[data-whole-part="${id}"]`).waitFor({ state: "detached", timeout: 15000 });
  const saved = await savedDraft(page), ids = d => (d?.sections || []).map(s => s.id);
  if (ids(saved.heroPage).includes(id) || ids(saved["page:about"] || saved.pageSections?.about)[0] !== id) throw new Error("the part wasn't saved at the top of the other page");
  const paper = () => about.locator("iframe").last().evaluate(f => {
    // The colour painted behind the page's first part.
    for (let el = f.contentDocument.querySelector("[data-fm-section]"); el; el = el.parentElement) { const c = f.contentWindow.getComputedStyle(el).backgroundColor; if (c !== "rgba(0, 0, 0, 0)") return c; }
  });
  const was = await paper();
  await page.getByRole("button", { name: "Colours and fonts" }).click();
  await page.locator("[data-look=night]").click();
  for (let i = 0; i < 80 && await paper() !== "rgb(19, 19, 19)"; i++) await page.waitForTimeout(150);
  if (was === "rgb(19, 19, 19)" || await paper() !== "rgb(19, 19, 19)") throw new Error("the look didn't reach the other page");
  // Home is drawn after the shop page in the same hidden frame, and must still be Home.
  const first = home.locator("[data-whole-part]").first(), firstId = await first.getAttribute("data-whole-part");
  if (!ids(saved.heroPage).includes(firstId)) throw new Error("Home's picture shows another page");
  if (process.env.STUDIO_SHOTS) await page.screenshot({ path: `${process.env.STUDIO_SHOTS}/whole-website.png` });
  await first.click();
  await page.locator("[data-studio-all-pages]").waitFor({ state: "detached", timeout: 5000 });
  await page.locator(".studio-inspector").first().waitFor({ timeout: 5000 });
}, "?starter=starter-gallery&starterPages=1#designer");

// The five jobs from the owners' try-out sheet (23 December 2026): the places where the first try went wrong.
await check("Five jobs: a headline at the bottom of the first screen shows without scrolling", desktop, async page => {
  await previewReady(page);
  const frame = await previewFrame(page);
  await frame.waitForFunction(() => {
    const h = [...document.querySelectorAll("h1,h2")].find(n => n.textContent.trim() && n.getBoundingClientRect().top < innerHeight && n.getBoundingClientRect().height > 20);
    for (let n = h; n; n = n.parentElement) if (Number(getComputedStyle(n).opacity) < 1) return false;
    return !!h;
  }, undefined, { timeout: 8000 }).catch(() => { throw new Error("the headline is in view but can't be seen"); });
}, "?starter=starter-gallery&starterPages=1#designer");

await check("Five jobs: a web address typed without https works in the menu", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openHeaderPanel(page, "links");
  await page.getByRole("button", { name: "Add a link" }).click();
  await page.getByText("Your own link").first().click();
  await page.locator("[data-menu-word]").fill("Instagram");
  await page.locator(".studio-field-picker-input").first().fill("instagram.com/myshop");
  await page.locator("[data-menu-word]").focus();
  await page.frameLocator("iframe").first().locator('header a[href="https://instagram.com/myshop"]').first().waitFor({ state: "attached", timeout: 10000 });
});

await check("Five jobs: Add on a product page leads to a shipping note beside the price", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openAdd(page);
  await page.locator("[data-library-small]").click();
  await page.locator("[data-add-piece=text]").click();
  await page.locator(".studio-inspector h2", { hasText: "Short note" }).waitFor({ timeout: 5000 });
  await page.locator(".studio-inspector textarea").first().fill("Every order ships within two days.");
  await page.frameLocator("iframe").first().getByText("Every order ships within two days.").first().waitFor({ timeout: 10000 });
}, "#designer?t=productPage");

await check("Shoppable photo: dots open a product card with Add to bag", desktop, async page => {
  await openAdd(page);
  await page.getByRole("dialog").getByText("Photo and its products", { exact: true }).click();
  await expectText(page, "Home · 1 section");
  const frame = page.frameLocator("iframe").first();
  const dot = frame.locator("[data-shop-dot]").first();
  await dot.waitFor({ timeout: 15000 });
  if (await frame.locator("[data-shop-dot]").count() !== 2) throw new Error("a new Shoppable photo should start with two dots");
  // Browse mode: clicks in the preview act like a shopper's instead of opening settings.
  await seeAsShopper(page).click();
  await dot.click();
  await frame.locator(".fm-shop-dot-card").first().waitFor({ timeout: 5000 });
  if ((await dot.getAttribute("aria-expanded")) !== "true") throw new Error("the dot does not say its card is open");
  // Measured inside the shop (the preview is scaled to fit Studio): every dot is a 44px tap target.
  const size = await dot.evaluate((el) => [el.offsetWidth, el.offsetHeight]);
  if (size[0] < 44 || size[1] < 44) throw new Error(`a dot is smaller than a finger (${size.join("×")})`);
  await dot.click();
  await frame.locator(".fm-shop-dot-card").waitFor({ state: "detached", timeout: 5000 });
}, "#designer?tab=sections");

await check("Lookbook: looks in a row become a slider", desktop, async page => {
  await openAdd(page);
  await page.locator("[data-library-type=LookbookSection] .studio-library-card").first().click();
  await expectText(page, "Home · 1 section");
  const frame = page.frameLocator("iframe").first();
  await frame.locator('[data-lookbook-layout="row"] figure').first().waitFor({ timeout: 15000 });
  if (await frame.locator('[data-lookbook-layout="row"] figure').count() !== 3) throw new Error("a new Lookbook should start with three looks");
  // Browse mode: clicks in the preview act like a shopper's instead of opening settings.
  await seeAsShopper(page).click();
  await frame.locator("[data-shop-dot]").first().click();
  await frame.locator(".fm-shop-dot-card").first().waitFor({ timeout: 5000 });
}, "#designer?tab=sections");

await check("a computer opens on the computer preview", desktop, async page => {
  const pressed = await page.getByRole("button", { name: "Phone preview" }).getAttribute("aria-pressed");
  if (pressed !== "false") throw new Error("a computer did not open on the computer preview");
}, FIRST_VISIT);

await check("editing on a phone: a tap on words types in them, a tap on a part slides its settings up with the part in view", { width: 390, height: 844, touch: true }, async page => {
  await previewReady(page);
  const frame = page.frameLocator("iframe").first();
  const title = frame.locator("[data-fm-section] [data-theme-field=title]").first();
  await title.scrollIntoViewIfNeeded();
  await title.tap();
  await frame.locator("[contenteditable=true],[contenteditable=plaintext-only]").first().waitFor({ timeout: 5000 });
  if (await page.locator(".studio-left-col").count()) throw new Error("the tap on words opened the settings");
  // The page tells the designer that typing began, so the tools go a moment after the words open.
  await page.locator("[data-studio-nav]").waitFor({ state: "hidden", timeout: 5000 }).catch(() => { throw new Error("the tools stay under the typing bar"); });
  const bar = await frame.getByRole("toolbar", { name: "Edit preview text" }).evaluate(el => { const r = el.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.top > innerHeight / 2; });
  if (!bar) throw new Error("the bar isn't along the bottom of the page");
  await page.keyboard.press("Escape");
  await frame.getByRole("button", { name: "Edit", exact: true }).first().tap();
  await page.locator(".studio-left-col .studio-inspector").waitFor({ timeout: 5000 });
  await page.waitForTimeout(800);
  const view = await frame.locator("[data-studio-selected], [data-fm-section]").first().evaluate(el => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, height: innerHeight }; });
  if (view.bottom < 60 || view.top > view.height - 60) throw new Error(`the part is out of sight above its settings (${JSON.stringify(view)})`);
  if (await page.getByRole("button", { name: /^Close/ }).count() !== 1) throw new Error("the settings have more than one way to close them");
}, "?starter=aurel-editorial#designer");

// A shop that sells clothing or candles used to read "Book cards", "Book page" and "author" all through Studio.
// `?sells=clothing` opens the fixture as such a shop; {tokens} keep their spelling because the shop fills them in.
const bookWordsShown = page => page.evaluate(() => {
  const word = /(?<![-\w{])(books?|authors?|editions?)\b/i;
  const found = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) if (word.test(n.nodeValue) && !n.parentElement.closest("script,style,textarea")) found.add(n.nodeValue.trim().slice(0, 80));
  for (const el of document.querySelectorAll("[aria-label],[title]")) for (const a of ["aria-label", "title"]) if (word.test(el.getAttribute(a) || "")) found.add(el.getAttribute(a).slice(0, 80));
  return [...found];
});
const noBookWords = async (page, where) => {
  await page.waitForTimeout(800);
  const found = await bookWordsShown(page);
  if (found.length) throw new Error(`${where} still says book to a shop that doesn't sell books: ${found.slice(0, 6).join(" | ")}`);
};
await check("a shop that doesn't sell books reads its own words on the product page layout", desktop, async page => {
  await expectText(page, "Product page");
  await noBookWords(page, "Page");
}, "?sells=clothing#designer?t=productPage&tab=sections");

await check("a shop that doesn't sell books reads its own words in Style", desktop, async page => {
  await page.getByLabel("Search style settings").fill("product");
  await expectText(page, "Product cards in the shop grid");
  await noBookWords(page, "Style");
}, "?sells=clothing#designer?tab=style");

await check("a shop that doesn't sell books reads its own words in Text & labels", desktop, async page => {
  await page.getByPlaceholder("Search any label or message…").fill("product");
  await expectText(page, "Product page title with maker");
  await noBookWords(page, "Text & labels");
}, "?sells=clothing#designer?tab=text");

await check("a shop that doesn't sell books reads its own words in First steps and Menus", desktop, async page => {
  await noBookWords(page, "First steps");
  await openView(page, "Pages", "Menus");
  await page.locator(".studio-category-row", { hasText: /\d+ products?/ }).first().waitFor({ timeout: 5000 });
  await noBookWords(page, "Menus");
}, "?sells=clothing#designer?tab=essentials");

await check("a shop that doesn't sell books: Find and Reset to default use its own words", desktop, async page => {
  await page.getByPlaceholder("Search any label or message…").fill("empty typing line");
  const field = page.locator('[data-copy-key="searchPlaceholder"]');
  const input = field.locator("input, textarea");
  await input.fill("Look for anything");
  // Wider letters, as on a computer without the designer's font: a long name wraps before the AI button, never under it.
  await page.addStyleTag({ content: "#studio-left .studio-row-name { letter-spacing: 1.4px; }" });
  await field.getByRole("button", { name: /^Reset to default/ }).click();
  const value = await input.inputValue();
  if (value !== "Products, makers, collections…") throw new Error(`Reset gave "${value}", not the shop's own starter words`);
  await barButton(page, "Find").click();
  await page.locator("[data-place]").first().waitFor({ timeout: 5000 });
  await noBookWords(page, "Find's list of places");
  await page.getByRole("combobox", { name: "Find a setting, text, page, section or action" }).fill("night");
  await page.waitForTimeout(600);
  await noBookWords(page, "Find");
}, "?sells=clothing#designer?tab=text");

await check("a books shop still reads book words in Style", desktop, async page => {
  await page.getByLabel("Search style settings").fill("book");
  await expectText(page, "Book cards in the shop grid");
}, "#designer?tab=style");

await check("the settings search understands plain words, puts the best settings first and offers words to try when nothing fits", desktop, async page => {
  const box = page.getByLabel("Search style settings");
  await box.fill("make the price bigger");
  await page.locator('.studio-found [data-style-key="cardPriceSize"], .studio-found [data-style-key*="riceSize"]').first().waitFor({ timeout: 8000 });
  await box.fill("button colour");
  await page.locator(".studio-found-links").getByRole("button", { name: /^Buttons/ }).click({ timeout: 8000 });
  await page.locator('[data-studio-panel="style:buttons"]').waitFor({ timeout: 5000 });
  await settingsHome(page);
  await box.fill("qqqzzz");
  await page.locator(".studio-found-tries button").first().click({ timeout: 8000 });
  await page.locator(".studio-found").first().waitFor({ timeout: 8000 });
  await page.getByRole("button", { name: "Clear search" }).click();
  await page.getByText("Where is it on the shop?").first().waitFor({ timeout: 5000 });
}, "#designer?tab=style");

await check("a starter shop's Style controls count only the owner's changes, and reset to the starter's value", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  if (await page.locator(".studio-row-undo").count()) throw new Error("a fresh Larder shop shows changed controls");
  await page.getByLabel("Search style settings").fill("heading font");
  const field = page.locator('[data-style-key="headingFont"]').first();
  const font = field.locator("select");
  const larder = await font.inputValue();
  await font.selectOption("Oswald");
  await field.locator(".studio-row-name[data-changed]").waitFor({ timeout: 5000 });
  await field.getByRole("button", { name: /^Use Larder's value/ }).click();
  await page.waitForTimeout(300);
  if (await font.inputValue() !== larder) throw new Error(`reset gave ${await font.inputValue()}, not Larder's ${larder}`);
}, "?starter=starter-larder#designer?tab=style");

await check("a control whose switch is off says so once, and Turn it on shows it", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.getByLabel("Search style settings").fill("announcement");
  // Every starter opens with the bar on, so turn it off first.
  await page.getByRole("switch", { name: "Show announcement bar" }).first().click();
  await page.waitForTimeout(400);
  const notes = page.locator('[data-needs="showAnnouncement"]:visible');
  if (await notes.count() !== 1) throw new Error(`expected one note for the announcement bar, saw ${await notes.count()}`);
  await notes.getByRole("button", { name: "Turn on Show announcement bar" }).click();
  await page.waitForTimeout(400);
  if (await page.locator('[data-needs="showAnnouncement"]').count()) throw new Error("the note stayed after turning the bar on");
}, "?starter=starter-larder#designer?tab=style");

await check("the Book a time page opens in the designer with sample services, click-to-edit parts and its header link", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe").first();
  // Sample services stand in for the shop's own, so every step can be designed before a booking exists.
  await frame.locator("[data-store-region=bookingsService]").first().waitFor({ timeout: 15000 });
  await frame.locator("header[data-section=navigation] [data-header-bookings]").first().waitFor({ state: "attached", timeout: 5000 });
  await frame.locator("footer a[href$='/book'], footer a[href*='/book?']").first().waitFor({ state: "attached", timeout: 5000 });
  // Clicking a part opens its settings; in Browse mode, choosing a service shows its sample times. Nothing reaches a server.
  await frame.locator("[data-store-region=bookingsService]").nth(1).click();
  await expectText(page, "Service card");
  await seeAsShopper(page).click();
  await frame.locator("[data-store-region=bookingsService]").nth(1).click();
  // The menu opens the service's own page first (Booking menu plan, part 3).
  await frame.locator(".fm-svcp-book > .fm-track-btn").click();
  await frame.locator("[data-store-region=bookingsTimes] .fm-book-time").first().waitFor({ timeout: 10000 });
}, "?bookings=1#designer?t=bookingsPage&tab=sections");

await check("the Events page opens in the designer with sample events, its header link, and sample tickets after a free order", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe").first();
  // Sample events stand in for the shop's own, so the list, an event and the tickets page can be designed before one exists.
  await frame.locator("[data-store-region=eventsCard]").first().waitFor({ timeout: 15000 });
  await frame.locator("header[data-section=navigation] [data-header-events]").first().waitFor({ state: "attached", timeout: 5000 });
  await frame.locator("footer a[href$='/events'], footer a[href*='/events?']").first().waitFor({ state: "attached", timeout: 5000 });
  await frame.locator("[data-store-region=eventsCard]").first().click();
  await expectText(page, "Event card");
  // In Browse mode: open the free sample event, take one seat, and the sample tickets show. Nothing reaches a server.
  await seeAsShopper(page).click();
  await frame.locator("[data-store-region=eventsCard]").nth(1).click();
  await frame.locator("[data-store-region=eventsTickets] .fm-evt-step").nth(1).click({ timeout: 10000 });
  // The free sample talk lets members book first, so its form says until when (Memberships M2c).
  await frame.locator("[data-store-region=eventsForm] .fm-track-notice[role=status]").first().waitFor({ timeout: 5000 });
  if (process.env.STUDIO_SHOTS) await page.screenshot({ path: `${process.env.STUDIO_SHOTS}/events-members-first.png` });
  await frame.locator("#evt-name").fill("Ada Reader");
  await frame.locator("#evt-email").fill("ada@example.com");
  await frame.locator("[data-store-region=eventsForm] button[type=submit]").click();
  await frame.locator("[data-store-region=eventsCodes] .fm-evt-code").first().waitFor({ timeout: 10000 });
  if (process.env.STUDIO_SHOTS) await page.screenshot({ path: `${process.env.STUDIO_SHOTS}/events-tickets.png` });
}, "?events=1#designer?t=eventsPage&tab=sections");

await check("the Classes page opens in the designer with a sample week, its header and footer links, and Sign up leads to Book a time", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe").first();
  // A sample week stands in for the shop's own classes, so the timetable can be designed before a class exists.
  await frame.locator("[data-store-region=classesSession]").first().waitFor({ timeout: 15000 });
  await frame.locator("header[data-section=navigation] [data-header-classes]").first().waitFor({ state: "attached", timeout: 5000 });
  await frame.locator("footer a[href$='/classes'], footer a[href*='/classes?']").first().waitFor({ state: "attached", timeout: 5000 });
  await frame.locator("[data-store-region=classesSession]").first().click();
  await expectText(page, "Class: time, places and Sign up");
  if (process.env.STUDIO_SHOTS) await page.screenshot({ path: `${process.env.STUDIO_SHOTS}/classes-timetable.png` });
  // In Browse mode: the next week loads, and Sign up hands over to the Book a time page. Nothing reaches a server.
  await seeAsShopper(page).click();
  await frame.locator("[data-store-region=classesWeek] a.fm-cls-arrow").last().click();
  await frame.locator("[data-store-region=classesWeek] a.fm-cls-arrow").first().waitFor({ timeout: 10000 });
  await frame.locator("[data-store-region=classesSession] a.fm-track-btn").first().click();
  await frame.locator("[data-store-region=bookingsIntro], [data-store-region=bookingsTimes], [data-store-region=bookingsServices]").first().waitFor({ timeout: 10000 });
}, "?classes=1#designer?t=classesPage&tab=sections");

await check("the Support page opens in the designer with sample amounts, its header and footer links, and a sample gift reaches the thank-you", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe").first();
  // Sample amounts stand in for the shop's own, so the page can be designed before Donations & tips is on.
  await frame.locator("[data-store-region=supportAmounts] button[aria-pressed]").first().waitFor({ timeout: 15000 });
  await frame.locator("header[data-section=navigation] [data-header-support]").first().waitFor({ state: "attached", timeout: 5000 });
  await frame.locator("footer a[href$='/support'], footer a[href*='/support?']").first().waitFor({ state: "attached", timeout: 5000 });
  // In Browse mode: a gift goes through to the thank-you. Nothing reaches a server and no card page opens.
  await seeAsShopper(page).click();
  await frame.locator("[data-store-region=supportForm] input[autocomplete=name]").fill("Ada Reader");
  await frame.locator("[data-store-region=supportForm] input[type=email]").fill("ada@example.com");
  await page.waitForTimeout(3200);
  await frame.locator("[data-store-region=supportForm] button[type=submit]").click();
  await frame.locator("[data-store-region=supportThanks]").first().waitFor({ timeout: 10000 });
  if (process.env.STUDIO_SHOTS) await page.screenshot({ path: `${process.env.STUDIO_SHOTS}/support-thanks.png` });
}, "?support=1#designer?t=supportPage&tab=sections");

await check("the Membership page opens in the designer with sample plans and its footer link", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe").first();
  // Sample plans stand in for the shop's own, so the page can be designed before Memberships is on.
  await frame.locator("[data-store-region=membershipPlans] .fm-mbr-plan").nth(1).waitFor({ timeout: 15000 });
  await frame.locator("footer a[href$='/membership'], footer a[href*='/membership?']").first().waitFor({ state: "attached", timeout: 5000 });
  await frame.locator("[data-store-region=membershipPlans]").first().click();
  if (process.env.STUDIO_SHOTS) await page.screenshot({ path: `${process.env.STUDIO_SHOTS}/membership-page.png` });
  // On a phone the plans stack into one column.
  await showDevice(page, "Phone");
  await frame.locator("[data-store-region=membershipPlans] .fm-mbr-plan").first().waitFor({ timeout: 10000 });
  if (process.env.STUDIO_SHOTS) await page.screenshot({ path: `${process.env.STUDIO_SHOTS}/membership-phone.png` });
}, "?membership=1#designer?t=membershipPage&tab=sections");

await check("the Rentals page opens in the designer with sample items and its footer link", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe").first();
  // Sample items stand in for the shop's own, so the page can be designed before Rentals is on.
  await frame.locator("[data-store-region=rentalsItems] .fm-rnt-item").nth(1).waitFor({ timeout: 15000 });
  await frame.locator("footer a[href$='/rentals'], footer a[href*='/rentals?']").first().waitFor({ state: "attached", timeout: 5000 });
  if (process.env.STUDIO_SHOTS) await page.screenshot({ path: `${process.env.STUDIO_SHOTS}/rentals-page.png` });
}, "?rentals=1#designer?t=rentalsPage&tab=sections");

await check("the Pick a set page opens in the designer with a sample shelf and its footer link", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe").first();
  // The shop's own products stand in for an offer, so the page can be designed before there is one.
  await frame.locator("[data-store-region=setsShelf] .fm-sets-item").first().waitFor({ timeout: 15000 });
  await frame.locator("footer a[href$='/sets'], footer a[href*='/sets?']").first().waitFor({ state: "attached", timeout: 5000 });
  if (process.env.STUDIO_SHOTS) await page.screenshot({ path: `${process.env.STUDIO_SHOTS}/sets-page.png` });
}, "?sets=1#designer?t=setsPage&tab=sections");

await check("the Book a time form offers Text me reminders, which needs a phone number first", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe").first();
  await frame.locator("[data-store-region=bookingsService]").first().waitFor({ timeout: 15000 });
  await seeAsShopper(page).click();
  await frame.locator("[data-store-region=bookingsService]").nth(1).click();
  // The menu opens the service's own page first (Booking menu plan, part 3).
  await frame.locator(".fm-svcp-book > .fm-track-btn").click();
  await frame.locator("[data-store-region=bookingsTimes] .fm-book-time").first().click({ timeout: 10000 });
  await frame.locator("[data-store-region=bookingsTimes] button.fm-track-btn:not([disabled])").first().click();
  // The region holds the reminders box and, when promo texts are on, a separate "Text me offers" box.
  const box = frame.locator("[data-store-region=bookingsTexts] #bt-text-ok");
  const promo = frame.locator("[data-store-region=bookingsTexts] #bt-promo-ok");
  await box.waitFor({ timeout: 10000 });
  if (!(await box.isDisabled())) throw new Error("the tick box works before a phone number is given");
  if ((await promo.count()) && !(await promo.isDisabled())) throw new Error("the offers tick box works before a phone number is given");
  await frame.locator("#bt-phone").fill("416 555 0199");
  await box.check();
  if (!(await box.isChecked())) throw new Error("the tick box didn't tick");
  if ((await promo.count()) && (await promo.isChecked())) throw new Error("ticking reminders also said yes to offers");
  if (process.env.STUDIO_SHOTS) await frame.locator("[data-store-region=bookingsForm]").screenshot({ path: `${process.env.STUDIO_SHOTS}/booking-texts.png` });
}, "?bookings=1#designer?t=bookingsPage&tab=sections");

await check("ticking an add-on on the Book a time page lengthens the visit and shows it in the summary", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe").first();
  await frame.locator("[data-store-region=bookingsService]").first().waitFor({ timeout: 15000 });
  await seeAsShopper(page).click();
  // The sample one-to-one session has two add-ons.
  await frame.locator("[data-store-region=bookingsService]").nth(1).click();
  // The menu opens the service's own page first (Booking menu plan, part 3).
  await frame.locator(".fm-svcp-book > .fm-track-btn").click();
  const extras = frame.locator("[data-store-region=bookingsExtras]");
  await extras.waitFor({ timeout: 10000 });
  await extras.locator("input[type=checkbox]").first().check();
  await extras.getByText("1 hr 30 min").waitFor({ timeout: 5000 });
  await frame.locator("[data-store-region=bookingsTimes] .fm-book-time").first().click({ timeout: 10000 });
  if (process.env.STUDIO_SHOTS) await frame.locator("[data-store-region=bookingsTimes]").screenshot({ path: `${process.env.STUDIO_SHOTS}/booking-extras.png` });
  await frame.locator("[data-store-region=bookingsTimes] button.fm-track-btn:not([disabled])").first().click();
  await frame.locator("[data-store-region=bookingsSummary]").getByText("Longer session").waitFor({ timeout: 10000 });
  if (process.env.STUDIO_SHOTS) await frame.locator("[data-store-region=bookingsSummary]").screenshot({ path: `${process.env.STUDIO_SHOTS}/booking-extras-summary.png` });
}, "?bookings=1#designer?t=bookingsPage&tab=sections");

await check("each person's own price and length show on the Book a time page and follow the person picked", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe").first();
  await frame.locator("[data-store-region=bookingsService]").first().waitFor({ timeout: 15000 });
  await seeAsShopper(page).click();
  // The sample one-to-one session: Ana has her own (75 minutes, more money), anyone free keeps the hour.
  await frame.locator("[data-store-region=bookingsService]").nth(1).click();
  // The menu opens the service's own page first (Booking menu plan, part 3).
  await frame.locator(".fm-svcp-book > .fm-track-btn").click();
  const people = frame.locator(".fm-book-people");
  await people.waitFor({ timeout: 10000 });
  const ana = people.locator("button", { hasText: "Ana" });
  await ana.locator(".fm-book-person-rate", { hasText: "1 hr 15 min" }).waitFor({ timeout: 5000 });
  await people.locator("button", { hasText: "1 hr" }).first().waitFor({ timeout: 5000 });
  await ana.click();
  if (await ana.getAttribute("aria-pressed") !== "true") throw new Error("Ana isn't picked");
  if (process.env.STUDIO_SHOTS) await people.screenshot({ path: `${process.env.STUDIO_SHOTS}/booking-person-prices.png` });
}, "?bookings=1#designer?t=bookingsPage&tab=sections");

await check("a booked client can sign the form before the first visit, ask to hear of an earlier time, and take one from its link", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe").first();
  await frame.locator("[data-store-region=bookingsService]").first().waitFor({ timeout: 15000 });
  await seeAsShopper(page).click();
  await frame.locator("[data-store-region=bookingsService]").nth(1).click();
  // The menu opens the service's own page first (Booking menu plan, part 3).
  await frame.locator(".fm-svcp-book > .fm-track-btn").click();
  await frame.locator("[data-store-region=bookingsTimes] .fm-book-time").first().click({ timeout: 10000 });
  await frame.locator("[data-store-region=bookingsTimes] button.fm-track-btn:not([disabled])").first().click();
  await frame.locator("#bt-name").fill("Sample Client");
  await frame.locator("#bt-email").fill("client@example.com");
  // The sample session asks one required question.
  await frame.locator("form textarea").first().fill("Prints");
  await frame.locator("form button[type=submit]").first().click();
  const tick = frame.locator("[data-store-region=bookingsEarlier] input[type=checkbox]");
  await tick.waitFor({ timeout: 15000 });
  await tick.check();
  if (!(await tick.isChecked())) throw new Error("the earlier-time tick didn't stay on");
  // The form before the first visit: the name and the tick are needed, then it shows as signed.
  const form = frame.locator("[data-store-region=bookingsIntake]");
  await form.getByRole("button", { name: "Sign" }).click();
  await form.getByText("Type your name to sign.").waitFor({ timeout: 5000 });
  await form.locator("#bt-f-name").fill("Sample Client");
  await form.getByText("I've read this and agree").click();
  if (process.env.STUDIO_SHOTS) await form.screenshot({ path: `${process.env.STUDIO_SHOTS}/booking-form.png` });
  await form.getByRole("button", { name: "Sign" }).click();
  // The sample asks for two forms (plan 4, 3.1): the waiver comes next, with no questions, then both are signed.
  await form.getByRole("heading", { name: "Waiver" }).waitFor({ timeout: 10000 });
  await form.locator("#bt-f-name").fill("Sample Client");
  await form.getByText("I've read this and agree").click();
  await form.getByRole("button", { name: "Sign" }).click();
  await frame.getByText(/^Form signed /).waitFor({ timeout: 10000 });
  if (process.env.STUDIO_SHOTS) await frame.locator("[data-store-region=bookingsEarlier]").screenshot({ path: `${process.env.STUDIO_SHOTS}/booking-earlier-tick.png` });
  // The link in the email: the earlier time, the booking it replaces, one button.
  await frame.locator("body").evaluate(() => { history.pushState({}, "", `/book?earlier=sample-booking&ekey=${"a".repeat(48)}`); dispatchEvent(new PopStateEvent("popstate")); });
  const offer = frame.locator("[data-store-region=bookingsEarlierOffer]");
  await offer.getByRole("button", { name: "Take the earlier time" }).waitFor({ timeout: 10000 });
  if (process.env.STUDIO_SHOTS) await offer.screenshot({ path: `${process.env.STUDIO_SHOTS}/booking-earlier-offer.png` });
  await offer.getByRole("button", { name: "Take the earlier time" }).click();
  await offer.getByText(/Your booking is now/).waitFor({ timeout: 10000 });
}, "?bookings=1#designer?t=bookingsPage&tab=sections");

await check("a Book a time section added to the home page shows sample services that link to the booking page", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openAdd(page);
  await page.locator("[data-library-type=BookTimeSection] .studio-library-card").first().click();
  await expectText(page, "Home · 1 section");
  const frame = page.frameLocator("iframe").first();
  const cards = frame.locator(".fm-booktime-grid > li");
  await cards.first().waitFor({ timeout: 15000 });
  if (await cards.count() !== 3) throw new Error(`expected 3 sample services, saw ${await cards.count()}`);
  const href = await cards.first().locator("a").getAttribute("href");
  if (!/\/book\?service=sample-visit/.test(href || "")) throw new Error(`the Book button points at ${href}`);
  if (process.env.STUDIO_SHOTS) await frame.locator(".fm-booktime-grid").locator("xpath=ancestor::section[1]").screenshot({ path: `${process.env.STUDIO_SHOTS}/booktime-section.png` });
}, "?bookings=1");

await check("the four services sections (price list, team, big Book button, hours) draw sample answers that link to booking", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const picks = [["ServiceMenuSection", "menu"], ["BookingTeamSection", "team"], ["BookCallSection", "call"], ["BookingHoursSection", "hours"]];
  for (const [label] of picks) {
    await openAdd(page);
    await page.locator(`[data-library-type=${label}] .studio-library-card`).first().click();
  }
  await expectText(page, "Home · 4 sections");
  const frame = page.frameLocator("iframe").first();
  const menu = frame.locator(".fm-svc-menu li");
  await menu.first().waitFor({ timeout: 15000 });
  if (await menu.count() < 2) throw new Error(`the price list shows ${await menu.count()} services`);
  const book = await menu.first().locator("a").getAttribute("href");
  if (!/\/book\?service=sample-/.test(book || "")) throw new Error(`the price list's Book link points at ${book}`);
  const team = frame.locator(".fm-svc-team li a");
  await team.first().waitFor({ timeout: 10000 });
  if (!/\/book\?with=/.test((await team.first().getAttribute("href")) || "")) throw new Error("the team card does not book with that person");
  const big = await frame.locator(".fm-svc-call a").first().getAttribute("href");
  if (!/\/book(\?preview=true)?$/.test(big || "")) throw new Error(`the big Book button points at ${big}`);
  const days = frame.locator(".fm-svc-hours dt");
  await days.first().waitFor({ timeout: 10000 });
  if (await days.count() !== 7) throw new Error(`the hours list shows ${await days.count()} days`);
  if (process.env.STUDIO_SHOTS) for (const [, part] of picks) await frame.locator(`.fm-svc-${part}`).first().screenshot({ path: `${process.env.STUDIO_SHOTS}/services-${part}.png` });
}, "?bookings=1");

await check("the Client reviews section shows sample reviews of visits with stars and the owner's reply", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openAdd(page);
  await page.locator("[data-library-type=ClientReviewsSection] .studio-library-card").first().click();
  await expectText(page, "Home · 1 section");
  const frame = page.frameLocator("iframe").first();
  const cards = frame.locator(".fm-svc-reviews li");
  await cards.first().waitFor({ timeout: 15000 });
  if (await cards.count() !== 3) throw new Error(`expected 3 sample reviews, saw ${await cards.count()}`);
  const stars = await cards.first().locator("[role=img]").getAttribute("aria-label");
  if (!/5 out of 5/.test(stars || "")) throw new Error(`the stars read "${stars}"`);
  await frame.getByText("Our reply").first().waitFor({ timeout: 5000 });
  if (process.env.STUDIO_SHOTS) await frame.locator(".fm-svc-reviews").first().screenshot({ path: `${process.env.STUDIO_SHOTS}/services-reviews.png` });
});

// The four steps (round three phase 3), opened from Essentials: a style, a font pair and
// a homepage shape each change the draft at once (one Undo each), and the end lists the four things left.
await check("Make it yours: the four steps in Essentials change the real preview, each undoable, and end on four things left", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.locator("[data-open-make-it-yours]").click();
  const panel = page.locator("[data-studio-make-it-yours]");
  await panel.waitFor({ timeout: 8000 });
  await panel.getByRole("button", { name: "Next", exact: true }).click();
  await panel.locator("[data-make-colour=night]").click();
  const f = page.frames().find(fr => fr !== page.mainFrame() && fr.url().includes("preview=true"));
  await page.waitForTimeout(1500);
  const bg = await f.evaluate(() => getComputedStyle(document.querySelector("[data-fm-store]") || document.body).backgroundColor);
  if (bg !== "rgb(20, 19, 17)") throw new Error(`the preview isn't in the Black colours (${bg})`);
  if ((await panel.locator("[data-make-colour=night]").getAttribute("aria-checked")) !== "true") throw new Error("Black isn't marked as chosen");
  await panel.getByRole("button", { name: "Next", exact: true }).click();
  await panel.locator("[data-make-fonts=clean]").click();
  await page.waitForTimeout(1200);
  const font = await f.evaluate(() => getComputedStyle(document.querySelector("h1, h2") || document.body).fontFamily);
  if (!/Space Grotesk/.test(font)) throw new Error(`the heading font didn't change (${font})`);
  await page.keyboard.press(process.platform === "darwin" ? "Meta+z" : "Control+z");
  await page.waitForTimeout(600);
  if ((await panel.locator("[data-make-fonts=starter]").getAttribute("aria-checked")) !== "true") throw new Error("Undo didn't bring the starter's own fonts back");
  await panel.getByRole("button", { name: "Next", exact: true }).click();
  await panel.locator("[data-make-home=short]").click();
  if ((await panel.locator("[data-make-home=short]").getAttribute("aria-checked")) !== "true") throw new Error("the short homepage isn't marked as chosen");
  await panel.getByRole("button", { name: "Finish" }).click();
  await panel.locator("[data-make-next-item=photos]").waitFor({ timeout: 3000 });
  if (await panel.locator("[data-make-next-item]").count() !== 4) throw new Error("the end doesn't list four things");
  if (process.env.STUDIO_SHOTS) await page.screenshot({ path: `${process.env.STUDIO_SHOTS}/make-it-yours.png` });
}, "?starter=aurel-editorial&sells=clothing#designer?tab=essentials&yours=1");

// Starters on a real shop, part 4: the end of Make it yours lists what is still the starter's sample; Show me opens the
// section with its Sample words menu, and Keep makes it the owner's own (one undoable change).
await check("Make it yours lists what is still sample; Show me opens it and Keep makes it yours", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.locator("[data-open-make-it-yours]").click();
  const panel = page.locator("[data-studio-make-it-yours]");
  await panel.waitFor({ timeout: 8000 });
  for (let i = 0; i < 3; i++) await panel.getByRole("button", { name: "Next", exact: true }).click();
  await panel.getByRole("button", { name: "Finish" }).click();
  const items = panel.locator("[data-make-sample-item]");
  await items.first().waitFor({ timeout: 3000 });
  const before = await items.count();
  if (before < 2) throw new Error(`only ${before} sample item(s) listed`);
  await items.first().getByRole("button", { name: "Show me" }).click();
  const sample = page.locator(".studio-inspector-head").getByRole("button", { name: /^Sample words/ });
  await sample.waitFor({ timeout: 4000 });
  if (process.env.STUDIO_SHOTS) await page.screenshot({ path: `${process.env.STUDIO_SHOTS}/sample-bar.png` });
  await sample.click();
  await page.getByRole("menuitem", { name: "Keep these words and pictures" }).click();
  await sample.waitFor({ state: "detached", timeout: 3000 });
}, "?starter=starter-larder#designer?tab=essentials&yours=1");

// Make it yours (designer step 4): the green prompt walks through the page itself, name first, and types where the owner
// types; then Publish shows the page shoppers have beside the one they will get.
await check("The green prompt: each Next goes to the place on the page, and what is done is ticked off", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const prompt = page.locator("[data-studio-yours]"), next = prompt.getByRole("button"), f = page.frameLocator('iframe[title="Live preview"]');
  const asks = async id => { await page.locator(`[data-studio-yours="${id}"]`).waitFor({ timeout: 6000 }); };
  const typing = () => f.locator("[contenteditable]:focus").waitFor({ timeout: 6000 });
  await asks("name");
  if (await page.locator("[data-studio-make-it-yours]").count()) throw new Error("the four steps opened over the page");
  await next.click(); await typing();
  await prompt.waitFor({ state: "detached", timeout: 3000 });
  await page.keyboard.type("Harbour Press"); await page.keyboard.press("Enter");
  await asks("headline");
  if ((await f.locator("header .fm-logo").first().textContent()).trim() !== "Harbour Press") throw new Error("the header doesn't say the new name");
  await next.click(); await typing();
  await page.keyboard.type("Pots for every day"); await f.getByRole("button", { name: "Done", exact: true }).click(); // Enter starts a second line here
  await asks("photo");
  await next.click();
  await page.locator("[data-photo-panel], .studio-inspector").first().getByText("Drop a photo here").waitFor({ timeout: 5000 });
  await page.keyboard.press("Escape");
  // Left for later, so the next thing is asked for instead.
  await asks("story");
  await next.click(); await typing();
  await page.keyboard.type("Two of us, one kiln"); await page.keyboard.press("Enter");
  await asks("look");
  await next.click();
  await page.locator(".studio-look").waitFor({ timeout: 5000 });
  await page.keyboard.press("Escape");
  await asks("photo");
  if (!/5 of 6 done/.test(await prompt.innerText())) throw new Error(`the prompt reads "${await prompt.innerText()}"`);
  await page.locator("[data-studio-publish]:visible").first().click();
  const review = page.locator("[data-publish-review]");
  await review.locator('[data-publish-shot="live"] iframe').waitFor({ timeout: 20000 });
  await review.locator('[data-publish-shot="draft"] iframe').waitFor({ timeout: 20000 });
  if (!/Your shop name/.test(await review.locator("[data-publish-count]").innerText())) throw new Error("Publish doesn't say the name changed");
  if (!/^Still the sample: opening photo/.test((await review.locator("[data-publish-samples] p").innerText()).trim())) throw new Error("Publish doesn't name the photo as sample");
  if (process.env.STUDIO_SHOTS) await page.screenshot({ path: `${process.env.STUDIO_SHOTS}/publish.png` });
  await page.getByRole("button", { name: "Publish now" }).click();
  await page.locator('[data-studio-status="live"]').waitFor({ timeout: 8000 });
  if (await prompt.count()) throw new Error("the prompt stayed after publishing");
}, "?starter=starter-gallery&starterPages=1&fresh=1#designer?yours=1");

await check("The green prompt types on the tile when the opening is made of tiles", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const next = page.locator("[data-studio-yours]").getByRole("button"), f = page.frameLocator('iframe[title="Live preview"]');
  await page.locator('[data-studio-yours="name"]').waitFor({ timeout: 6000 });
  await next.click(); await f.locator("[contenteditable]:focus").waitFor({ timeout: 6000 });
  await page.keyboard.type("Harbour Soap"); await page.keyboard.press("Enter");
  await page.locator('[data-studio-yours="headline"]').waitFor({ timeout: 6000 });
  await next.click(); await f.locator(".fm-tile-words [contenteditable]:focus, .fm-tile-title:focus").first().waitFor({ timeout: 6000 });
  await page.keyboard.type("Soap by post"); await f.getByRole("button", { name: "Done", exact: true }).click(); // Enter starts a second line here
  await page.locator('[data-studio-yours="photo"]').waitFor({ timeout: 6000 });
  await f.locator(".fm-tile-title", { hasText: "Soap by post" }).waitFor({ timeout: 5000 });
  if (process.env.STUDIO_SHOTS) await page.screenshot({ path: `${process.env.STUDIO_SHOTS}/yours-tile.png` });
}, "?starter=starter-ritual&starterPages=1&fresh=1#designer?yours=1");

// Ask the Helper (23 December 2026): a change said in words shows on the page at once and is in no draft until Keep it;
// each has its own Undo, Before shows the page as it was, and one yes in the chat publishes. The answers are the fixture's.
const helperChat = page => page.locator("[data-studio-helper]");
const askHelper = async (page, words) => { const box = helperChat(page).locator(".hp-input"); await box.fill(words); await box.press("Enter"); };
const pageColour = async page => (await previewFrame(page)).evaluate(() => [...document.querySelectorAll("style")].map(s => /--bg-color:\s*(#\w+)/.exec(s.textContent)?.[1]).find(Boolean));
await check("Ask the Helper changes the page, waits for Keep it, and publishes on one yes", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const until = async (test, what) => { for (let i = 0; i < 40; i++) { if (test(await pageColour(page))) return; await page.waitForTimeout(150); } throw new Error(what); };
  // "Preview connected" can come a moment before the page has its colours. Read then, there is none to go back to.
  await until(Boolean, "the page never got its colours");
  const start = await pageColour(page);
  await page.locator("[data-studio-ask-helper]").click();
  await page.waitForFunction(() => document.activeElement?.closest("[data-studio-helper]") && document.activeElement.matches(".hp-input"), null, { timeout: 5000 });
  await askHelper(page, "Make it warmer");
  await helperChat(page).locator("[data-helper-changes]").waitFor({ timeout: 8000 });
  await until(c => c !== start, "the page didn't change");
  await page.waitForTimeout(2500);
  if ((await calls(page)).some(c => c.method === "saveDesign")) throw new Error("the waiting change was saved into the draft");
  const compare = page.locator("[data-studio-before-after]");
  await compare.getByRole("button", { name: "Before" }).click();
  await until(c => c === start, "Before doesn't show the page as it was");
  await compare.getByRole("button", { name: "After" }).click();
  await helperChat(page).getByRole("button", { name: /^Undo:/ }).click();
  await until(c => c === start, "Undo didn't put the page back");
  await askHelper(page, "Make it warmer");
  await helperChat(page).getByRole("button", { name: "Keep it" }).click();
  await helperChat(page).locator("[data-helper-kept]").waitFor();
  await until(c => c !== start, "keeping it lost the change");
  await page.locator("button[aria-label^=Undo]").first().click();
  await until(c => c === start, "the designer's own Undo didn't take it back in one step");
  await askHelper(page, "Make it warmer and publish it");
  await helperChat(page).locator("[data-helper-publish]").getByRole("button", { name: "Yes, publish" }).click();
  await helperChat(page).locator("[data-helper-published]").waitFor({ timeout: 8000 });
  const live = await page.evaluate(() => window.__studioFixture.settings.design?.backgroundColor);
  if (live?.toLowerCase() !== "#f8e9d6") throw new Error(`shoppers don't see it (${live})`);
}, "?helper=1#designer?tab=sections");

// "Make the designer faster, it's laggy" (25 December 2026).
await check("The page moves while a slider is dragged, not only once it is let go", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const f = await previewFrame(page), shop = page.frameLocator('iframe[title="Live preview"]');
  const part = shop.locator("[data-fm-section]").filter({ has: page.locator("[data-theme-field=title]") }).nth(1);
  await part.scrollIntoViewIfNeeded(); await part.click({ position: { x: 8, y: 8 } });
  await page.locator("#studio-left [data-studio-more-toggle]").first().click();
  await page.locator("#studio-left [data-studio-more-group]").filter({ hasText: /spac/i }).first().locator("> .studio-topic-row").click();
  const slider = page.locator("#studio-left input[type=range]").first();
  await slider.scrollIntoViewIfNeeded();
  const track = await slider.boundingBox(), y = track.y + track.height / 2;
  const heights = () => f.evaluate(() => [...document.querySelectorAll("[data-fm-section]")].map(el => el.offsetHeight).join());
  const seen = new Set();
  await page.mouse.move(track.x + 10, y); await page.mouse.down();
  for (let i = 1; i <= 30; i++) { await page.mouse.move(track.x + 10 + i * (track.width - 20) / 30, y); await page.waitForTimeout(40); seen.add(await heights()); }
  await page.mouse.up();
  if (seen.size < 4) throw new Error(`the page changed ${seen.size - 1} times during the drag`);
}, "?starter=starter-gallery&starterPages=1#designer");

await check("Another page opens in the shop that is already loaded, and Home is Home after the shop page", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const f = await previewFrame(page);
  await f.locator("[data-fm-section]").first().waitFor();
  await f.evaluate(() => { window.__sameShop = true; });
  const at = () => page.evaluate(() => { const w = document.querySelector('iframe[title="Live preview"]').contentWindow; return { same: w.__sameShop === true, path: w.location.pathname, parts: w.document.querySelectorAll("[data-fm-section]").length }; });
  const open = async (id, path) => {
    await page.getByRole("button", { name: "Page to edit" }).click();
    await page.locator(`[data-page-card="${id}"]`).click();
    await page.waitForFunction(p => new RegExp(p).test(document.querySelector('iframe[title="Live preview"]').contentWindow.location.pathname), path, { timeout: 10000 });
    await page.waitForTimeout(600);
  };
  const home = await at();
  await open("productPage", "/books/"); await open("storefront", "/$"); await open("heroPage", "/$");
  const back = await at();
  if (!back.same) throw new Error("the shop was loaded again");
  if (back.parts !== home.parts) throw new Error(`Home shows ${back.parts} parts, it had ${home.parts}`);
}, "?starter=starter-gallery&starterPages=1#designer");

/** Finds one setting by its name with Find and opens it where it lives. */
const findAnywhere = async (page, words, key) => {
  await barButton(page, "Find").click();
  await page.getByRole("combobox", { name: "Find a setting, text, page, section or action" }).fill(words);
  await page.waitForTimeout(600);
  await page.keyboard.press("Enter");
  const field = page.locator(`[data-style-key="${key}"]`).first();
  await field.waitFor({ timeout: 5000 });
  return field;
};
await check("a setting the layout decides says so, and one button brings it back", desktop, async page => {
  await previewReady(page);
  const field = await findAnywhere(page, "Category tag style", "pdpTagStyle");
  const note = field.locator("[data-quiet-note]");
  await note.getByText("The category tag is off").waitFor({ timeout: 5000 });
  await note.getByRole("button", { name: "Show the tag" }).click();
  await note.waitFor({ state: "detached", timeout: 5000 });
}, "?starter=starter-denim&goods=starter-denim#designer");

await check("the buttons' style reaches the buttons on the page, and the shop page's title keeps clear of the menu", desktop, async page => {
  await previewReady(page);
  const frame = page.frameLocator("iframe").first(), shop = frame.locator(".fm-po-btn").first();
  await shop.waitFor({ timeout: 10000 });
  const fill = () => shop.evaluate(el => getComputedStyle(el).backgroundColor);
  if (await fill() === "rgba(0, 0, 0, 0)") throw new Error("the button was not filled to begin with");
  const field = await findAnywhere(page, "Button style", "buttonStyle");
  if (await field.locator("select").count()) await field.locator("select").first().selectOption("outline");
  else await field.getByText("Outline").first().click();
  for (let i = 0; await fill() !== "rgba(0, 0, 0, 0)"; i++) { if (i > 20) throw new Error("the page's button stayed filled"); await page.waitForTimeout(250); }
  await page.locator("iframe").first().evaluate(el => { el.contentWindow.location.href = "/?catalog=true&preview=true"; });
  await frame.locator("h1").first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(1500);
  const gap = await frame.locator("[data-fm-header]").evaluate(h => { const t = [...document.querySelectorAll("main h1")].find(e => e.offsetWidth); return t ? t.getBoundingClientRect().top - h.getBoundingClientRect().bottom : null; });
  if (gap === null || gap < 0) throw new Error(`the title is under the menu (${gap})`);
}, "?starter=starter-denim&goods=starter-denim#designer");

/** Every place in Find opens something with its own panel, dialog or screen, in view. */
const openEveryPlace = async (page, half) => {
  await previewReady(page);
  const find = async () => { await page.keyboard.press(`${mod}+k`); await page.locator("[data-place]").first().waitFor({ timeout: 5000 }); };
  await find();
  const places = await page.locator("[data-place]").evaluateAll(els => els.map(e => ({ go: e.dataset.place, name: e.textContent })));
  if (places.length < 35) throw new Error(`Find lists only ${places.length} places`);
  await page.keyboard.press("Escape");
  for (const { go, name } of places.filter((p, i) => i % 2 === half && p.go !== "action:preview-tab")) {
    await find();
    await page.locator(`[data-place="${go}"]`).click();
    const seen = () => page.evaluate(() => {
      const shown = e => e && e.getBoundingClientRect().width > 100 && e.contains(document.elementFromPoint(e.getBoundingClientRect().x + e.getBoundingClientRect().width / 2, e.getBoundingClientRect().y + 30));
      return [...document.querySelectorAll("#studio-left, [role=dialog], [data-page-card], .studio-plan-body, .studio-workbench")].filter(shown).map(e => e.innerText).join(" ");
    });
    for (let i = 0; ; i++) {
      if ((await seen()).trim().length > 20) break;
      if (i > 24) throw new Error(`“${name}” opened nothing (${go})`);
      await page.waitForTimeout(250);
    }
    const dead = await page.evaluate(() => window.__studioDeadLinks || []);
    if (dead.length) throw new Error(`“${name}” opened nothing (${dead.join(", ")})`);
    if (await page.locator("[role=dialog]").count()) { await page.keyboard.press("Escape"); await page.locator("[role=dialog]").first().waitFor({ state: "detached", timeout: 5000 }); }
  }
};
await check("Find lists every place, and each one opens (first half)", desktop, page => openEveryPlace(page, 0), "?starter=starter-denim&goods=starter-denim#designer");
await check("Find lists every place, and each one opens (second half)", desktop, page => openEveryPlace(page, 1), "?starter=starter-denim&goods=starter-denim#designer");

/** Clicks right on some words of the page, wherever a card's own link lies over them. */
const clickWords = async (page, words, button = "left") => {
  const at = page.frameLocator("iframe").first().getByText(words, { exact: true }).first();
  await at.waitFor({ timeout: 10000 });
  await at.scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  const box = await at.boundingBox();
  await page.mouse.click(box.x + 8, box.y + box.height / 2, { button });
};
const panelTitle = async (page, title) => page.locator(".studio-inspector:visible h2", { hasText: title }).first().waitFor({ timeout: 8000 });
const openedPlace = async (page, place) => {
  for (let i = 0; await page.evaluate(() => window.__studioOpened) !== place; i++) { if (i > 20) throw new Error(`it opened ${await page.evaluate(() => window.__studioOpened)}, not ${place}`); await page.waitForTimeout(250); }
};
await check("a product clicked on the page has a way to its name, price and photos", desktop, async page => {
  await previewReady(page);
  await clickWords(page, "Quilted jacket");
  const row = page.locator("[data-studio-product]");
  await row.getByText("Quilted jacket").waitFor({ timeout: 8000 });
  await row.click();
  await openedPlace(page, "products/starter-sample-2");
  // Other parts have no product to change.
  await clickWords(page, "New this month");
  await row.waitFor({ state: "detached", timeout: 5000 }).catch(() => { throw new Error("the product stayed on a panel that is about a heading"); });
  await openPage(page, "productPage");
  await clickWords(page, "About this product");
  await panelTitle(page, "Price and stock");
  if (await page.getByText("How often, short", { exact: false }).count()) throw new Error("a word inside the description brought up the words for repeat deliveries");
  await row.getByText("Straight jean").waitFor({ timeout: 5000 });
}, "?starter=starter-denim&goods=starter-denim&sells=clothing#designer");
await check("a click on words outside a section opens their part, with those words first", desktop, async page => {
  await previewReady(page);
  await openPage(page, "cartPage");
  await clickWords(page, "Checkout");
  await panelTitle(page, "Checkout heading");
  await clickWords(page, "Ship to");
  await panelTitle(page, "Checkout form");
  const first = await page.locator(".studio-inspector [data-words-clicked] input, .studio-inspector [data-words-clicked] textarea").first().inputValue();
  if (first !== "Ship to") throw new Error(`the panel starts with “${first}”`);
  await openPage(page, "productPage");
  await clickWords(page, "Customer Reviews");
  await panelTitle(page, "Reviews");
  await page.locator(".studio-inspector [data-element-group=words]").locator("input, textarea").first().waitFor({ timeout: 5000 });
  // A page that opens on its own layout and colours answers the click too, also on the label of a box (the click lands on the box).
  await openPage(page, "accountPage");
  await clickWords(page, "Email address");
  await panelTitle(page, "Account page");
  const box = await page.locator(".studio-inspector [data-words-clicked] input, .studio-inspector [data-words-clicked] textarea").first().inputValue();
  if (box !== "Email address") throw new Error(`the account page's panel starts with “${box}”`);
}, "?starter=starter-denim&goods=starter-denim&sells=clothing#designer");
await check("a button for something kept in Settings goes there", desktop, async page => {
  await previewReady(page);
  await barButton(page, "Find").click();
  await page.locator("[data-place]", { hasText: "Social" }).first().click();
  await page.locator("[data-settings-link]").first().click();
  await openedPlace(page, "settings/general#gs-social");
}, "?starter=starter-denim&goods=starter-denim&sells=clothing#designer");

await check("the website check calls no working link and no filled part broken", desktop, async page => {
  await previewReady(page);
  await page.getByRole("button", { name: "Designer menu" }).click();
  await page.getByRole("menuitem", { name: "Website check" }).click();
  const list = page.locator("[data-studio-workbench] .studio-health");
  await list.locator("[data-health-fine] summary").click();
  await list.getByText("Every part has something in it.").waitFor({ timeout: 5000 });
  if (/\/collections\/all/.test(await list.innerText())) throw new Error("the page with every product is called missing");
}, "?starter=starter-denim&goods=starter-denim&sells=clothing#designer");

await check("a part's own photos and products come right after its layout", desktop, async page => {
  await previewReady(page);
  const open = async name => {
    if (!await page.locator(".studio-outline").first().isVisible()) await page.getByRole("button", { name: "Parts", exact: true }).first().click();
    await page.locator(".studio-outline strong").getByText(name, { exact: true }).first().click();
    await page.locator(".studio-inspector h2").getByText(name, { exact: true }).waitFor({ timeout: 5000 });
  };
  const top = async spot => (await page.locator(".studio-inspector-body").locator(spot).first().boundingBox()).y;
  await open("Photos");
  if (await top("[data-studio-section-blocks]") > await top("h3:text-is('Colours')")) throw new Error("the photos sit below the colours");
  if (await page.locator("[data-studio-section-blocks] img.studio-block-photo").count() < 2) throw new Error("the photos have no picture in the list");
  const now = await page.locator("[data-studio-design-switch] [aria-pressed=true]").innerText();
  if (!/Large photos that touch/.test(now)) throw new Error(`the layout in use is called "${now}"`);
  await page.locator("[data-studio-section-blocks] .studio-tree-label").last().click();
  await page.locator(".studio-photo-field-ways").first().waitFor({ timeout: 5000 });
  if (await page.locator(".studio-inspector-body").evaluate(el => el.scrollTop)) throw new Error("a photo opens halfway down its settings");
  await open("Products");
  if (await top("select, [role=combobox]") > await top("h3:text-is('Colours')")) throw new Error("which products sits below the colours");
}, "?starter=starter-denim&goods=starter-denim&sells=clothing#designer");

await check("a right click changes layout, colours and spacing on the spot, and opens any list of settings", desktop, async page => {
  await previewReady(page);
  const frame = page.frameLocator("iframe").first(), menu = page.locator("[data-studio-page-menu]"), item = name => menu.getByRole("menuitem", { name, exact: true });
  const pick = name => menu.getByRole("menuitemradio", { name, exact: true });
  const products = frame.locator("[data-fm-section]").filter({ hasText: "New this month" }).first();
  const right = async words => { await clickWords(page, words, "right"); await menu.waitFor({ timeout: 5000 }); };
  const panelShut = async () => { if (await page.locator("#studio-left").count()) throw new Error("picking from the menu opened a panel"); };
  const ground = () => products.evaluate(n => [n, ...n.querySelectorAll("*")].map(x => getComputedStyle(x).backgroundColor).slice(0, 6).join());
  const before = await ground();
  await right("New this month");
  await item("Colours").hover(); await pick("Bold").click();
  await page.waitForTimeout(900);
  if (await ground() === before) throw new Error("Colours › Bold changed nothing on the page");
  await panelShut();
  const tall = () => products.evaluate(n => n.getBoundingClientRect().height), was = await tall();
  await right("New this month");
  await item("Space around it").hover(); await pick("Airy").click();
  await page.waitForTimeout(900);
  if (await tall() <= was) throw new Error("Space › Airy changed nothing on the page");
  await right("New this month");
  await item("Layout").hover();
  await pick("Cards").waitFor({ timeout: 5000 });
  if (await menu.getByRole("menuitemradio", { checked: true }).count() !== 1) throw new Error("the layout in use isn't marked");
  await pick("Cards").click();
  await page.getByText(/Now showing “Cards”/).first().waitFor({ timeout: 5000 });
  await right("New this month");
  await item("More choices").hover(); await item("Letters").click();
  await page.locator(".studio-inspector h2").getByText("Letters", { exact: true }).waitFor({ timeout: 5000 });
  // A product's own page is one step away; the header has its own lists.
  await right("Quilted jacket");
  await item("Edit this product").waitFor({ timeout: 5000 });
  await page.keyboard.press("Escape");
  await frame.locator("header").first().click({ button: "right", position: { x: 5, y: 20 } });
  await item("Change the header").hover(); await item("Menu links").click();
  await page.locator(".studio-inspector h2").getByText("Menu links", { exact: true }).waitFor({ timeout: 5000 });
  await page.waitForTimeout(1000); // the page glides up to the header
  // The same menu for a left click. The phone view beside the header closes, the page grows, and the part clicked stays in sight.
  await products.click({ position: { x: 12, y: 12 } });
  await frame.locator("[data-studio-overlay] button[aria-label=More]").click();
  await item("Layout").waitFor({ timeout: 5000 });
}, "?starter=starter-denim&goods=starter-denim&sells=clothing#designer");

await check("a part's buttons take its own style, corners and capitals whatever the website does, and plain-page settings say when a page is made of parts", desktop, async page => {
  await previewReady(page);
  const frame = page.frameLocator("iframe").first(), menu = page.locator("[data-studio-page-menu]"), button = frame.getByRole("button", { name: "Shop all" }).or(frame.getByRole("link", { name: "Shop all" })).first();
  await frame.locator("main [data-fm-section]").first().click({ button: "right", position: { x: 20, y: 400 } });
  await menu.getByRole("menuitem", { name: "More choices", exact: true }).hover();
  await menu.getByRole("menuitem", { name: "Buttons", exact: true }).click();
  const letters = () => button.evaluate(b => getComputedStyle(b).textTransform);
  for (const [name, want] of [["CAPITALS", "uppercase"], ["As typed", "none"]]) {
    await page.locator('[data-section-style-key="btnUppercase"]').getByText(name, { exact: true }).click();
    await page.waitForTimeout(800);
    if (await letters() !== want) throw new Error(`Capitals › ${name}: the button's letters are ${await letters()}`);
  }
  await page.locator('[data-section-style-key="btnStyle"] select').selectOption("outline");
  await page.locator('[data-section-style-key="btnRadius"] input').first().press("End");
  await page.waitForTimeout(800);
  const drawn = await button.evaluate(b => { const c = getComputedStyle(b); return [c.backgroundColor, c.borderTopStyle, c.borderRadius].join(" "); });
  if (drawn !== "rgba(0, 0, 0, 0) solid 40px") throw new Error(`Buttons › Outline with round corners is drawn as ${drawn}`);
  await page.locator('[data-section-style-key="btnMagnetic"]').getByRole("switch").click();
  await page.waitForTimeout(800);
  const box = await button.boundingBox();
  await page.mouse.move(box.x + 20, box.y + box.height / 2, { steps: 4 }); // clear of the round corner
  await page.waitForTimeout(400);
  const leaned = await button.evaluate(b => getComputedStyle(b).translate);
  if (!/^-\d/.test(leaned)) throw new Error(`Buttons › Follows the mouse: the button stays at ${leaned}`);
  // Solid here, Outline for the whole website: this part's button stays filled, the others don't.
  await page.locator('[data-section-style-key="btnStyle"] select').selectOption("solid");
  await page.waitForTimeout(600);
  if (shots) await page.screenshot({ path: `${shots}/solid-part-before.png` });
  await page.getByRole("button", { name: "Look", exact: true }).click();
  await lookRow(page, "buttons");
  await page.locator("[data-studio-look=buttons]").getByRole("button", { name: "Outline", exact: true }).click();
  await page.waitForTimeout(900);
  if (shots) await page.screenshot({ path: `${shots}/solid-part.png` });
  const kept = await button.evaluate(b => getComputedStyle(b).backgroundColor);
  if (/rgba\(0, 0, 0, 0\)|transparent/.test(kept)) throw new Error(`Buttons › Solid: the website's Outline still empties this part's button (${kept})`);
  await page.getByRole("region", { name: "Buttons" }).getByRole("button", { name: "Look", exact: true }).click();
  await openPage(page, "page:about");
  await openStyleCategory(page, "Custom pages");
  await openStyleField(page, "pageTitleSize");
  const said = await page.locator("[data-quiet-note=page-of-parts]").filter({ visible: true }).count();
  if (said !== 1) throw new Error(`A page made of parts: the note is shown ${said} times, not once`);
}, "?starter=starter-homeware&goods=starter-homeware#designer");

await check("the thank-you page shows in the designer: by its own switch, by Find, and when a setting or word of it is opened", desktop, async page => {
  await previewReady(page);
  const frame = page.frameLocator("iframe").first(), form = frame.getByText("Ship to", { exact: true }).first();
  const find = async words => {
    await page.getByRole("button", { name: "Find", exact: true }).click();
    await page.getByRole("combobox", { name: /^Find a setting/ }).fill(words);
    await page.waitForTimeout(700);
    await page.keyboard.press("Enter");
  };
  // Words of the thank-you page, opened from Home, turn to it too.
  await find("Thank-you: track order button");
  await frame.getByRole("link", { name: "Track your order" }).waitFor({ timeout: 15000 });
  await page.getByRole("button", { name: "Parts", exact: true }).click();
  await page.getByRole("button", { name: "Before paying" }).click();
  await form.waitFor({ timeout: 15000 });
  await find("thank-you page");
  await frame.getByRole("link", { name: "Track your order" }).waitFor({ timeout: 15000 });
  await page.getByRole("button", { name: "After paying", pressed: true }).waitFor({ timeout: 5000 });
  await frame.getByText(/Order #[A-Z0-9]{4}-\d{6}-/).waitFor({ timeout: 5000 });
  await page.getByRole("button", { name: "Before paying" }).click();
  await form.waitFor({ timeout: 15000 });
  await find("one more thing");
  await page.locator('[data-style-key="showThanksOffer"]').getByRole("switch").click();
  await frame.getByText("Goes well with your order").waitFor({ timeout: 15000 });
  await find("checkout words");
  await page.getByRole("button", { name: /^Pay button/ }).first().click();
  await form.waitFor({ timeout: 15000 });
}, "?starter=starter-homeware&goods=starter-homeware#designer");

await check("Find answers an owner's own words: it offers the part to add, and turns the page to where a setting shows", desktop, async page => {
  await previewReady(page);
  const frame = page.frameLocator("iframe").first(), box = page.getByRole("combobox", { name: /^Find a setting/ });
  const find = async words => {
    await page.getByRole("button", { name: "Find", exact: true }).click();
    await box.fill(words);
    await page.waitForTimeout(700);
  };
  await find("add a video");
  await page.getByRole("option", { name: "Video", exact: true, selected: true }).waitFor({ timeout: 5000 });
  await page.keyboard.press("Enter");
  const add = page.getByRole("textbox", { name: "Find a part" });
  await add.waitFor({ timeout: 10000 });
  if (await add.inputValue() !== "Video") throw new Error("Add did not open with the part asked for");
  if (!await add.evaluate(el => el === document.activeElement)) throw new Error("Add did not start in its search box");
  await page.getByRole("button", { name: /^Video, centred/ }).first().waitFor({ timeout: 15000 });
  await page.keyboard.press("Escape");
  await find("description link colour");
  await page.keyboard.press("Enter");
  await frame.getByRole("button", { name: /add to bag/i }).first().waitFor({ timeout: 20000 });
  await find("wishlist title");
  await page.keyboard.press("Enter");
  await page.locator('[data-copy-key="wishlistTitle"] textarea').fill("Things I like");
  await frame.getByText("Things I like").first().waitFor({ timeout: 20000 });
}, "?starter=starter-homeware&goods=starter-homeware#designer");

await check("every page after paying shows in the designer, and a word only one of them has turns the page to it", desktop, async page => {
  await previewReady(page);
  const frame = page.frameLocator("iframe").first(), stands = page.getByRole("combobox", { name: "The payment is" });
  const find = async words => {
    await page.getByRole("button", { name: "Find", exact: true }).click();
    await page.getByRole("combobox", { name: /^Find a setting/ }).fill(words);
    await page.waitForTimeout(700);
    await page.keyboard.press("Enter");
  };
  const shows = async (words, value) => {
    await frame.getByText(words).first().waitFor({ timeout: 15000 });
    if (value && await stands.count() && await stands.inputValue() !== value) throw new Error(`The list says ${await stands.inputValue()}, not ${value}`);
  };
  await find("payment still processing page");
  await shows("Your bank payment is processing", "processing");
  // From one to the next without loading the shop again.
  await frame.locator("body").evaluate(() => { window.__sameShop = true; });
  for (const [value, words] of [["later", "Your order is pending verification"], ["checking", "Your payment is being confirmed"], ["slow", "Your payment went through"],
    ["unsure", "We haven’t been able to confirm"], ["again", "Your earlier payment for this order"], ["paid", "A confirmation will be sent"]]) {
    await stands.selectOption(value);
    await shows(words, value);
  }
  if (!await frame.locator("body").evaluate(() => window.__sameShop)) throw new Error("Turning from one page after paying to another loaded the shop again");
  await find("Manual payment heading");
  await shows("Payment instructions");
  const word = page.locator('[data-copy-key="coPaymentInstructions"]').getByRole("textbox").first();
  await word.fill("How to pay us");
  await shows("How to pay us");
  await page.locator('[data-copy-key="coPending"]').getByRole("textbox").first().waitFor();
  await find("Thank-you note (bank payment processing)");
  await shows("Your bank payment is processing");
  await find("checkout words");
  await page.getByRole("button", { name: /^Pay button/ }).first().click();
  await frame.getByText("Ship to", { exact: true }).first().waitFor({ timeout: 15000 });
}, "?starter=starter-homeware&goods=starter-homeware#designer");

await check("checkout with something wrong shows in the designer: a card that didn't go through, empty boxes, a refused code, an empty bag", desktop, async page => {
  await previewReady(page);
  const frame = page.frameLocator("iframe").first(), sees = page.getByRole("combobox", { name: "Shoppers see" });
  const find = async words => {
    await page.getByRole("button", { name: "Find", exact: true }).click();
    await page.getByRole("combobox", { name: /^Find a setting/ }).fill(words);
    await page.waitForTimeout(700);
    await page.keyboard.press("Enter");
  };
  const inView = async words => {
    const at = frame.getByText(words).filter({ visible: true }).first();
    await at.waitFor({ timeout: 15000 });
    await page.waitForTimeout(400);
    const [box, canvas] = [await at.boundingBox(), await page.locator("iframe").first().boundingBox()];
    if (!box || box.y < canvas.y || box.y + box.height > canvas.y + canvas.height) throw new Error(`"${words}" is on the page but out of sight`);
  };
  await find("card didn't go through");
  await inView("We couldn’t confirm your payment");
  if (await sees.inputValue() !== "coCardPaymentError") throw new Error(`The list says ${await sees.inputValue()}`);
  await frame.locator("body").evaluate(() => { window.__sameShop = true; });
  await sees.selectOption("missing");
  await inView("Enter your full name.");
  await sees.selectOption("coDiscountExpired");
  await inView("INVALID OR EXPIRED CODE");
  if (await frame.getByText("We updated your bag").count()) throw new Error("The designer's sample line was read as a bag to correct");
  await sees.selectOption("empty");
  await inView("Your bag is empty");
  await sees.selectOption("");
  await frame.getByText("Ship to", { exact: true }).first().waitFor({ timeout: 15000 });
  if (!await frame.locator("body").evaluate(() => window.__sameShop)) throw new Error("Turning from one to another loaded the shop again");
  // Its own words turn the page to it, and what is typed shows there at once.
  await find("Card payment error");
  await inView("We couldn’t confirm your payment");
  await page.locator('[data-copy-key="coCardPaymentError"]').getByRole("textbox").first().fill("Your card said no. Try another one.");
  await inView("Your card said no. Try another one.");
  await find("Email address looks wrong");
  await inView("Check your email address");
  await find("Field error — postal code empty");
  await inView("Enter your postal or ZIP code.");
  await find("Missing shipping details message");
  await inView("Some details need fixing");
  // An everyday word turns it back to the form, though its list also holds a message or two.
  await find("Low-stock line in order summary");
  await page.waitForTimeout(1500);
  if (await sees.count() && await sees.inputValue()) throw new Error(`An order summary word turned checkout to ${await sees.inputValue()}`);
  if (await frame.getByText("Some details need fixing").count()) throw new Error("An order summary word left the message up");
  if (await frame.getByText(/member/i).filter({ visible: true }).count()) throw new Error("An order summary word shows a membership message");
  await find("Empty cart heading");
  await inView("Your bag is empty");
  // Under it, four of the shop's own products, with their own words and switch.
  const starts = frame.locator('[data-store-region="checkoutEmptyPicks"]');
  await starts.locator("li").first().waitFor({ timeout: 15000 });
  if (await starts.locator("li").count() !== 4) throw new Error("The empty bag page does not offer four products");
  await find("Empty cart products heading");
  await page.locator('[data-copy-key="coEmptyPicksHeading"]').getByRole("textbox").first().fill("Good places to begin");
  await inView("Good places to begin");
  await find("Four products when the bag is empty");
  await page.locator('[data-style-key="checkoutEmptyProducts"]').getByRole("switch").first().click();
  await starts.waitFor({ state: "detached", timeout: 15000 });
  await inView("Your bag is empty");
  // A refused code shows even in a shop that keeps its discount box off: a shared link can still bring one.
  await find("Discount code box at checkout");
  await page.locator('[data-style-key="showCheckoutDiscountBox"]').getByRole("switch").first().click();
  await find("Discount error — specific products only");
  await inView("This code only applies to specific products");
}, "?starter=starter-homeware&goods=starter-homeware#designer");

// A new shop's samples (26 December 2026): click one, add your own, undo it; shoppers never see a sample.
for (const [where, viewport] of [["computer", { width: 1440, height: 900 }], ["phone", { width: 390, height: 844, touch: true }]])
  await check(`a new shop's samples make way for its own products (${where})`, viewport, async page => {
    const frame = page.frameLocator("[data-studio-editor] iframe").first(), calls = name => page.evaluate(n => window.__studioFixture.calls.filter(c => c.method === n).length, name);
    const sample = frame.locator(".fm-card:has([data-studio-sample])").first();
    await sample.waitFor({ timeout: 20000 });
    await sample.scrollIntoViewIfNeeded();
    await sample.click({ position: { x: 60, y: 90 } });
    const box = page.locator("[data-studio-add-here]");
    await box.waitFor();
    await box.getByRole("button", { name: "Put it in my shop" }).click();
    if (!/photo/i.test(await box.getByRole("alert").innerText())) throw new Error("it didn't ask for a photo first");
    await box.locator(".studio-addhere-photo input").setInputFiles({ name: "wool-hat.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64") });
    if (await box.getByLabel("Name").inputValue() !== "Wool hat") throw new Error("the name wasn't taken from the photo");
    await box.getByLabel("Price").fill("30");
    await box.getByRole("button", { name: "Put it in my shop" }).click();
    await page.getByText("Wool hat is in your shop").waitFor({ timeout: 10000 });
    await frame.locator(".fm-card").filter({ hasText: "Wool hat" }).first().waitFor({ timeout: 10000 });
    if (await calls("createBook") !== 1) throw new Error("it was not saved once");
    await page.getByRole("button", { name: "Undo", exact: true }).last().click();
    await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "deleteBook"));
    if (where === "phone") return;
    await page.locator("[data-studio-editor]").getByRole("button", { name: /shopper/i }).first().click();
    await frame.locator("html[data-studio-mode=browse]").waitFor({ state: "attached" });
    await page.waitForTimeout(800);
    if (await frame.locator(".fm-card:not([data-wrapped])").count()) throw new Error("a shopper would see the samples");
  }, "?starter=starter-denim&sells=clothing&empty=1#designer");

// The first visit (30 December 2026): a welcome once, a place for the first product, and opening-day words for shoppers.
for (const [where, viewport] of [["computer", { width: 1440, height: 900 }], ["phone", { width: 390, height: 844, touch: true }]])
  await check(`a new shop's welcome, first product and opening day (${where})`, viewport, async page => {
    const frame = page.frameLocator("[data-studio-editor] iframe").first(), welcome = page.locator("[data-studio-welcome]");
    await welcome.waitFor({ timeout: 20000 });
    await welcome.getByRole("button", { name: "Add your first product" }).click();
    const box = page.locator("[data-studio-add-here]");
    await box.waitFor();
    await box.getByRole("button", { name: "Close" }).click();
    if (await welcome.count()) throw new Error("the welcome came back");
    const place = frame.locator("[data-studio-first-card]");
    await place.scrollIntoViewIfNeeded();
    await frame.locator("[data-studio-sample-line]").first().waitFor({ state: "attached" });
    if (await frame.locator("[data-studio-sample-line]").count() !== 1) throw new Error("the samples are not explained once");
    await place.click({ position: { x: 60, y: 90 } });
    await box.waitFor();
    await box.getByRole("button", { name: "Close" }).click();
    if (where === "phone") return;
    await page.locator("[data-studio-editor]").getByRole("button", { name: /shopper/i }).first().click();
    await frame.getByRole("heading", { name: /opens soon/ }).first().waitFor({ timeout: 10000 });
    if (!await frame.locator("[data-wrapped]").count()) throw new Error("no wrapped things for shoppers");
    if (await frame.locator("[data-wrapped]:not([inert])").count()) throw new Error("a wrapped thing can be pressed");
    await frame.getByRole("link", { name: "Tell me when" }).first().click();
    const tell = frame.getByRole("dialog");
    await tell.getByRole("textbox").fill("reader@example.com");
    await tell.getByRole("button", { name: "Tell me when" }).click();
    await tell.getByRole("status").waitFor();
    await tell.getByRole("button", { name: "Close" }).click();
    await page.getByRole("button", { name: "Back to editing" }).click();
    await page.reload();
    await place.waitFor({ timeout: 20000 });
    if (await welcome.count()) throw new Error("the welcome shows a second time");
  }, "?starter=starter-homeware&sells=other&empty=1#designer");

// The same for a salon's price list, its classes and its team (28 December 2026).
for (const [where, viewport] of [["computer", { width: 1440, height: 900 }], ["phone", { width: 390, height: 844, touch: true }]])
  await check(`a new shop's sample prices make way for its own services (${where})`, viewport, async page => {
    const frame = page.frameLocator("[data-studio-editor] iframe").first(), calls = name => page.evaluate(n => window.__studioFixture.calls.filter(c => c.method === n), name);
    const sample = frame.locator("[data-service-id]:has([data-studio-sample])").first();
    await sample.waitFor({ timeout: 20000 });
    await sample.scrollIntoViewIfNeeded();
    await sample.click({ position: { x: 30, y: 20 } });
    const box = page.locator("[data-studio-add-here=service]");
    await box.getByLabel("Name").fill("Fringe trim");
    await box.getByRole("button", { name: "Put it in my shop" }).click();
    if (!/price/i.test(await box.getByRole("alert").innerText())) throw new Error("it didn't ask for a price");
    await box.getByLabel("Price").fill("25");
    await box.getByRole("button", { name: "Put it in my shop" }).click();
    await page.getByText("Fringe trim is in your shop").waitFor({ timeout: 10000 });
    const own = frame.locator("[data-service-id]").filter({ hasText: "Fringe trim" }).first();
    await own.waitFor({ timeout: 10000 });
    if (await own.locator("[data-studio-sample]").count()) throw new Error("the shop's own service was marked Sample");
    const [saved] = await calls("bookings.saveService");
    if (saved.args[0].service.group !== "Visits" || (await calls("bookings.setLive"))[0]?.args[0].live !== true) throw new Error("it wasn't put in its group and opened for booking");
    if (where !== "phone") {
      await page.locator("[data-studio-editor]").getByRole("button", { name: /shopper/i }).first().click();
      await frame.locator("html[data-studio-mode=browse]").waitFor({ state: "attached" });
      await page.waitForTimeout(1200);
      const seen = await frame.locator("[data-service-id], [data-person-id]").allInnerTexts();
      if (seen.length !== 1 || !/Fringe trim/.test(seen[0])) throw new Error(`a shopper would see ${seen.join(" / ")}`);
    }
    await page.getByRole("button", { name: "Undo", exact: true }).last().click();
    await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "bookings.deleteService") && window.__studioFixture.calls.some(c => c.method === "bookings.setLive" && c.args[0].live === false));
  }, "?starter=starter-salon&sells=hair&empty=1&bookings=1&closed=bookings#designer");

// On a page without a price list, "Add your first" still asks for a service. The open booking page follows "See it as a
// shopper" when only whether the shop takes bookings differs.
await check("a new shop's sample prices: Publish adds a service from any page, and the booking page follows the shopper view", desktop, async page => {
  const frame = page.frameLocator("[data-studio-editor] iframe").first();
  await frame.locator("[data-service-id]").first().waitFor({ timeout: 20000 });
  await openPage(page, "page:about");
  await frame.locator("[data-service-id]").first().waitFor({ state: "detached" });
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await page.locator("[data-publish-services] button").click();
  const box = page.locator("[data-studio-add-here=service]");
  // Four services of its own and still closed: only what the shopper view says about booking changes, not the list.
  for (const name of ["Fringe trim", "Dry cut", "Wash", "Braids"]) {
    if (name !== "Fringe trim") await frame.locator("[data-service-id]:has([data-studio-sample])").first().click({ position: { x: 30, y: 20 } });
    await box.getByLabel("Name").fill(name);
    await box.getByLabel("Price").fill("25");
    await box.getByLabel(/book it online/).uncheck();
    await box.getByRole("button", { name: "Put it in my shop" }).click();
    await page.getByText(`${name} is in your shop`).waitFor({ timeout: 10000 });
    if (name === "Fringe trim") await openPage(page, "heroPage");
  }
  await openPage(page, "bookingsPage");
  await frame.getByText("Braids").first().waitFor({ timeout: 10000 });
  await page.locator("[data-studio-editor]").getByRole("button", { name: /shopper/i }).first().click();
  await frame.getByText("Bookings aren't open right now").waitFor({ timeout: 10000 });
  await page.getByRole("button", { name: "Back to editing" }).click();
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expectText(page, "Shoppers won’t see the sample people. Online booking is off, so your own 4 services stay hidden too.", 10000);
}, "?starter=starter-salon&sells=hair&empty=1&bookings=1&closed=bookings#designer");

// Connected main-app feature gating checks (27 December 2026):
await check("feature gating: default shop hides Bookings pages, sections, header pieces, and redirects stale booking deep links", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.getByRole("button", { name: "Page to edit" }).click();
  const board = page.locator("[data-studio-all-pages]");
  await board.waitFor({ timeout: 10000 });
  if (await board.locator('[data-page-card="bookingsPage"]').count()) throw new Error("bookingsPage showed when Bookings is off");
  await board.getByRole("button", { name: "Close" }).click().catch(() => page.keyboard.press("Escape"));
  await board.waitFor({ state: "detached", timeout: 5000 });
  await openAdd(page);
  await page.getByLabel("Find a part").fill("book");
  if (await page.locator("[data-library-type=ServiceMenuSection], [data-library-type=BookTimeSection]").count()) throw new Error("booking sections showed when Bookings is off");
  await page.getByLabel("Find a part").fill("service");
  if (await page.locator("[data-library-type=ServiceMenuSection]").count()) throw new Error("ServiceMenuSection showed when Bookings is off");
  await page.keyboard.press("Escape");
  await showList(page);
  await openHeaderPanel(page);
  await page.locator(".studio-piece-add").click();
  if (await page.locator(".studio-piece-choices").getByText("Book a time").count()) throw new Error("Book a time header piece showed when Bookings is off");
  // Stale deep link redirects cleanly to Home with notice.
  const baseUrl = page.url().split("#")[0];
  await page.goto(`${baseUrl}#designer?t=bookingsPage`);
  await page.reload();
  await expectText(page, "Preview connected", 30000);
  await expectText(page, "That feature is off, so we opened your Home page.", 10000);
  await page.getByRole("button", { name: "Page to edit" }).click();
  await page.locator('[data-page-card="heroPage"][aria-current="page"]').waitFor({ timeout: 8000 });
});

await check("feature gating: turn-on ways show only in quiet All pages footer and Find anything", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.getByRole("button", { name: "Page to edit" }).click();
  const board = page.locator("[data-studio-all-pages]");
  await board.waitFor({ timeout: 10000 });
  if (await board.locator('[data-page-card="eventsPage"]').count()) throw new Error("eventsPage showed as an active card before owner turned it on");
  const footer = board.locator("[data-all-pages-more]");
  await footer.waitFor({ timeout: 5000 });
  if (!/Events & tickets/.test(await footer.innerText())) throw new Error(`quiet footer did not mention Events & tickets: ${await footer.innerText()}`);
  await page.keyboard.press("Escape");
  await board.waitFor({ state: "detached", timeout: 5000 });
  await barButton(page, "Find").click();
  await page.getByRole("combobox", { name: "Find a setting, text, page, section or action" }).fill("events");
  await page.getByText("Turn on Events & tickets").first().waitFor({ timeout: 5000 });
}, "?waysAllowed=events");

await check("feature gating: Classes unlocks Classes page and class photos without unlocking Bookings", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.getByRole("button", { name: "Page to edit" }).click();
  const board = page.locator("[data-studio-all-pages]");
  await board.waitFor({ timeout: 10000 });
  await board.locator('[data-page-card="classesPage"]').waitFor({ timeout: 5000 });
  if (await board.locator('[data-page-card="bookingsPage"]').count()) throw new Error("bookingsPage unlocked when only Classes is on");
  await page.keyboard.press("Escape");
  await board.waitFor({ state: "detached", timeout: 5000 });
  await openAdd(page);
  await page.getByLabel("Find a part").fill("class");
  await page.locator('[data-library-design="BookTimeSection~photos"]').waitFor({ timeout: 5000 });
  await page.getByLabel("Find a part").fill("service");
  if (await page.locator("[data-library-type=ServiceMenuSection]").count()) throw new Error("ServiceMenuSection unlocked when only Classes is on");
}, "?classes=1");

await check("feature gating: turning a feature off live hides its section in preview without deleting draft data", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openAdd(page);
  await page.locator("[data-library-type=BookTimeSection] .studio-library-card").first().click();
  const frame = page.frameLocator("iframe").first();
  await frame.locator(".fm-booktime-grid").waitFor({ timeout: 15000 });
  await page.evaluate(() => window.__studioSetFeatures({ bookings: false, bookingsLive: false }));
  await frame.locator(".fm-booktime-grid").waitFor({ state: "detached", timeout: 10000 });
  await showList(page);
  const offRow = page.locator('.studio-tree-row[data-feature-off="true"]').first();
  await offRow.waitFor({ timeout: 8000 });
  await offRow.locator(".studio-feature-off-pill").waitFor({ timeout: 5000 });
  await offRow.click();
  await page.locator("[data-studio-feature-off-banner]").waitFor({ timeout: 8000 });
  await page.evaluate(() => window.__studioSetFeatures({ bookings: true, bookingsLive: true }));
  await frame.locator(".fm-booktime-grid").waitFor({ timeout: 15000 });
}, "?bookings=1");

await check("designer bridge: feature page readiness strip and section manage link open the matching admin screen", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.getByRole("button", { name: "Page to edit" }).click();
  await page.locator('[data-page-card="bookingsPage"]').click();
  const bar = page.locator("[data-studio-feature-bar]");
  await bar.waitFor({ timeout: 10000 });
  const barText = await bar.innerText();
  if (!/Live on your shop/.test(barText)) throw new Error(`Expected live readiness label, got: ${barText}`);
  await bar.getByRole("button", { name: /Open Bookings/ }).click();
  const opened = await page.evaluate(() => window.__studioOpened);
  if (opened !== "bookings") throw new Error(`Expected __studioOpened === "bookings", got: ${opened}`);
  // Design-ahead state when the feature is switched on without live content yet.
  await page.evaluate(() => window.__studioSetFeatures({ bookingsLive: false }));
  await page.waitForFunction(() => /Ready to design/.test(document.querySelector("[data-studio-feature-bar]")?.textContent || ""), null, { timeout: 8000 });
  await page.evaluate(() => window.__studioSetFeatures({ bookingsLive: true }));
  await openAdd(page);
  await page.locator("[data-library-type=BookTimeSection] .studio-library-card").first().click();
  const manage = page.locator("[data-studio-manage-link]");
  await manage.waitFor({ timeout: 10000 });
  if (!/Manage in Bookings/.test(await manage.innerText())) throw new Error(`Unexpected manage link text: ${await manage.innerText()}`);
}, "?bookings=1");

await check("designer bridge: inline Turn on in All pages footer unlocks Events live without leaving the designer", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.getByRole("button", { name: "Page to edit" }).click();
  const board = page.locator("[data-studio-all-pages]");
  await board.waitFor({ timeout: 10000 });
  const chip = board.locator('[data-all-pages-more] [data-turn-on="events"]');
  await chip.waitFor({ timeout: 5000 });
  await chip.click();
  await expectText(page, "Events & tickets is now on.", 8000);
  await board.locator('[data-page-card="eventsPage"]').waitFor({ timeout: 8000 });
}, "?waysAllowed=events");

const workers = Math.max(1, Number(process.env.STUDIO_WORKERS) || 4);
queue.sort((a, b) => LONG.test(b.name) - LONG.test(a.name));
const again = [];
await Promise.all(Array.from({ length: workers }, async () => {
  for (let next; (next = queue.shift());) {
    const result = await runCheck(next);
    if (result.ok || workers === 1) results.push(result);
    else again.push([next, result]);
  }
}));
for (const [next, first] of again) {
  console.log(`↻ ${next.name} failed beside other checks (${first.error}); trying it alone`);
  results.push(await runCheck(next));
}

await browser.close();
const covered = listCovers("studio", server);
await server?.close();
for (const r of results) console.log(`${r.ok ? "✓" : "✗"} ${r.name} (${Math.round(r.ms / 1000)}s)${r.ok ? "" : ` — ${r.error}`}`);
const failed = results.filter(r => !r.ok).length;
const shardNote = shardCount > 1 ? ` (shard ${shardNo} of ${shardCount}: ${results.length} of ${checkNo} checks)` : "";
console.log(`\n${results.length - failed} passed, ${failed} failed${shardNote}`);
// A shard that ran nothing means the split went wrong, not that everything passed.
if (!results.length) { console.error("No Studio checks ran."); process.exit(1); }
process.exit(failed || !covered ? 1 : 0);
