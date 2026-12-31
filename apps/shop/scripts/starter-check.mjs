// The starter websites, page by page, in a real browser (plan "Starters on par", step 9). Every starter in the demo
// shop (demo.html, sample products, nothing read or written) at desktop and phone width: home, the shop page, one
// product page, About, Contact and the missing page. A page fails on:
//   - a page error;
//   - sideways scroll (the page is wider than the screen);
//   - words left for the owner to replace ("Your headline", "Example …", "Say what …"), template braces, "undefined";
//   - a heading not drawn in the starter's own heading font, or body text not in its body font;
//   - a picture that didn't load;
//   - no main heading, or more than one (search engines and screen readers read it as the page's name);
//   - what a search needs (platform search plan, stage 4; `searchFaults` below): a title and a description, links that lead
//     somewhere and say where, a description on every photo, the first big photo loading at once, a picture and a card for
//     shared links, and the facts Google reads on a product page.
//
// Then the home and About pages in every colour version: words drawn over a photo are measured against the photo itself,
// where they really sit (4.5 to 1, or 3 to 1 for big words). WORDS_ON_PHOTOS=only runs just this part, off leaves it out; COLOURS=all
// adds all twelve shared colour themes, not only a light and a dark one (run it after changing colourThemes.ts).
//
//   node scripts/starter-check.mjs                    every starter (CI job `shop-speed` runs it)
//   STARTERS=aurel-editorial,starter-salon …          only these
//   CHROMIUM_PATH=/path/to/chrome …                   use an installed Chromium
//   STARTER_WORKERS=1 …                               starters checked at once (default 3, each in its own window)
//
// Then every screen a shopper can reach (the screen list, `src/app/admin/studio/starterScreens.ts`: the bag, checkout,
// search, menus, pop-ups, account…) for the starters in `FULLY_CHECKED_STARTERS`, at both widths, each from a fresh
// page so an open drawer or a full bag never leaks into the next screen. A screen fails when it can't be reached or
// shown, on a page error, sideways scroll, words to replace, a broken picture, or a pop-up wider than the screen.
// Screens the preview shop can't reach yet are listed with the plan part that reaches them.
//   SCREENS=all …                                      walk every starter's screens (a report: slow, ~2 min each)
//   SCREENS=off …                                      skip the screen walk (CI job `shop-speed`)
//   SCREENS=only …                                     only the screen walk of the fully checked starters (CI job `starter-screens`)
//   SCREEN_IDS=bag,search …                            only these screens (while fixing one)
//   STARTER_SHOTS=dir …                                save a picture of every screen (<starter>-<size>-<screen>.png)
//   STARTER_FONTS=1 …                                  let Google Fonts load too, for pictures with the real typefaces
import { chromium } from "playwright";
import { createServer } from "vite";
import { listCovers } from "./ciCoverage.mjs";
import { createRequire } from "node:module";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { buildFixture, serve } from "./admin-speed-check.mjs";
import { Frozen, limited, workThrough } from "./frozenPage.mjs";

const SHARED_COLOURS = ["butter", "nightsky"];

const LEFTOVER = [
  // Case kept: a leftover heading starts with "Your …"; "Complete your collection" (the bag's suggestion) is real words.
  /\bYour (headline|press|shop name|story|collection)\b/,
  /\bExample (product|item|title|text|heading)\b/i,
  /\bSay what (makes|you)\b/i,
  /\bTell shoppers\b/i,
  /\bIntroduce (your|this)\b/i,
  /\bLorem ipsum\b/i,
  /@example\.(com|org)\b/i,
  /\{\{|\}\}/,
  /\bundefined\b|\bNaN\b|\[object Object\]/,
];
const PAGES = [
  { name: "home", path: "/" },
  { name: "shop", path: "/collections/all" },
  { name: "product", path: null },
  { name: "about", path: "/page/about" },
  { name: "contact", path: "/page/contact" },
  { name: "missing", path: "/no-such-page" },
];
const SIZES = [{ tag: "desktop", width: 1440, height: 900 }, { tag: "phone", width: 390, height: 844 }];

// The pages come from a finished build, as on the platform site: from the development server each page was 544 files, asked
// for again on every one of the thousands of pages opened (30 December 2026). The server only reads the lists below.
const work = mkdtempSync(path.join(tmpdir(), "starter-check-"));
const chunks = new Map();
const site = await serve(await buildFixture(work, ["demo.html"], undefined, chunks), "demo.html");
const base = site.base;
const opened = new Set(); // the scripts the pages asked for, so the list of files behind them can be checked at the end
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error" });
const { THEME_LIBRARY } = await server.ssrLoadModule("/src/app/admin/studio/themeLibrary.ts");
const { STARTER_INFO } = await server.ssrLoadModule("/src/demoShop/starterLibrary.ts");
const { screensFor, FULLY_CHECKED_STARTERS, EVERY_STARTER_SCREENS } = await server.ssrLoadModule("/src/app/admin/studio/starterScreens.ts");
// The sample order after paying is placed from an example address on purpose; anywhere else one is a leftover.
const { PREVIEW_ORDER_EMAIL } = await server.ssrLoadModule("/src/app/features/site/previewSampleCart.ts");
const { starterSampleBooks } = await server.ssrLoadModule("/src/app/admin/studio/presetContent.ts");
const shopWords = (await server.ssrLoadModule("/src/app/admin/studio/starterPages.ts")).starterShopWords();
const { getCopy } = await server.ssrLoadModule("/src/app/features/site/storeCopy.ts");
const only = (process.env.STARTERS || "").split(",").map((s) => s.trim()).filter(Boolean);
const photosOnly = process.env.WORDS_ON_PHOTOS === "only";
const screensOnly = process.env.SCREENS === "only";
const { stylesFor } = await server.ssrLoadModule("/src/app/admin/studio/starterStyles.ts");
const eligible = THEME_LIBRARY.filter((t) => t.content?.sampleBrand && (!only.length || only.includes(t.id)) && (!screensOnly || FULLY_CHECKED_STARTERS.includes(t.id) || EVERY_STARTER_SCREENS.length > 0));
// Start the longest walks first and distribute them evenly across machines.
function starterShard(items, full, spec) {
  if (spec === undefined) return items;
  if (!/^[1-9]\d*\/[1-9]\d*$/.test(spec)) throw new Error("Expected STARTER_SHARD=k/n");
  const [index, count] = spec.split("/").map(Number);
  if (index > count || count > items.length) throw new Error("Invalid STARTER_SHARD range");
  return [...items]
    .sort((a, b) => Number(full.includes(b.id)) - Number(full.includes(a.id)))
    .filter((_, i) => i % count === index - 1);
}
if (process.env.STARTER_SHARD !== undefined && (!screensOnly || process.env.A11Y_UPDATE)) {
  throw new Error("Starter shards require SCREENS=only and cannot update baselines");
}
const starters = starterShard(eligible, FULLY_CHECKED_STARTERS, process.env.STARTER_SHARD);
if (!starters.length) throw new Error("no starters to check");

// Only the build above answers. The browser itself refuses every other address: page.route() would do it too, but it also
// switches off the browser's memory of files it has. STARTER_FONTS=1 also lets Google Fonts load, so pictures for a
// side-by-side sheet show the real typefaces (the check judges fonts by the family the page asks for, not by the download).
const reach = ["127.0.0.1", ...(process.env.STARTER_FONTS === "1" ? ["fonts.googleapis.com", "fonts.gstatic.com"] : [])];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: [`--host-resolver-rules=MAP * ~NOTFOUND , ${reach.map((h) => `EXCLUDE ${h}`).join(" , ")}`] });
/** A window of its own at one size. Reduced motion: sections that fade in on scroll are on screen at once. */
async function openWindow(size) {
  const context = limited(await browser.newContext({ viewport: { width: size.width, height: size.height }, reducedMotion: "reduce", locale: "en-CA" }));
  context.on("request", (r) => { const url = new URL(r.url()); if (url.origin === base) opened.add(url.pathname.slice(1)); });
  return context;
}
// How long a press or a pop-up may take before it counts as broken. This check asks whether it works, not how fast (that is
// speed-check.mjs): with several windows open the right button was found and its press still took over 5 seconds.
const PATIENCE = 20000;
const problems = [];
const pending = new Set();
// Accessibility of every screen the walk opens (starter playbook part 3): axe-core, WCAG 2.1 A and AA, like a11y-check.mjs,
// but on the opened bag, menus and pop-ups too. Known problems sit in the baseline (`<starter> <size> <screen> <rule>`:
// nodes); more fails. A11Y_UPDATE=1 writes the counts found (only to lower them, or for a starter joining the walk).
const AXE = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const A11Y_BASELINE = new URL("./starter-screens-a11y-baseline.json", import.meta.url);
const a11yKnown = existsSync(A11Y_BASELINE) ? JSON.parse(readFileSync(A11Y_BASELINE, "utf8")) : {};
const a11yFound = {};
const family = (css) => (css || "").split(",")[0].trim().replace(/^["']|["']$/g, "").toLowerCase();

/** What stops or slows a search engine on the page as it opens, before any scroll. Runs inside the page. */
function searchFaults(name) {
  const faults = [];
  const meta = (key) => document.querySelector(`meta[name="${key}"],meta[property="${key}"]`)?.getAttribute("content")?.trim() || "";
  const shown = (el) => { const s = getComputedStyle(el); return s.display !== "none" && s.visibility !== "hidden" && el.getClientRects().length > 0; };
  const label = (el) => `"${(el.innerText || el.getAttribute("aria-label") || el.outerHTML).trim().replace(/\s+/g, " ").slice(0, 60)}"`;
  if (!document.title.trim()) faults.push("no title");
  if (name === "missing") return /noindex/.test(meta("robots")) ? faults : [...faults, "a missing page asks to be listed"];
  if (meta("description").length < 20) faults.push("no description");
  if (!meta("og:title") || !meta("og:description")) faults.push("a shared link has no words");
  if ((name === "home" || name === "product") && !meta("og:image")) faults.push("a shared link has no picture");
  for (const link of [...document.querySelectorAll("a")].filter(shown)) {
    const to = (link.getAttribute("href") || "").trim();
    if (!to || to === "#" || /^javascript:/i.test(to)) faults.push(`a link leads nowhere: ${label(link)}`);
    const named = link.innerText.trim() || link.getAttribute("aria-label") || link.getAttribute("title") || [...link.querySelectorAll("img[alt],svg[aria-label],[role=img][aria-label]")].some((i) => (i.getAttribute("alt") || i.getAttribute("aria-label") || "").trim());
    if (!named && !link.closest("[aria-hidden=true]")) faults.push(`a link doesn't say where it leads: ${label(link)}`);
  }
  for (const img of document.images) if (!img.hasAttribute("alt")) faults.push(`a photo has no description: ${(img.currentSrc || img.src).split("/").pop()}`);
  const seen = [...document.querySelectorAll("main img")].map((el) => { const r = el.getBoundingClientRect(); return { el, area: Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) }; }).sort((a, b) => b.area - a.area)[0];
  if (seen && seen.area > innerWidth * innerHeight * 0.2 && seen.el.loading === "lazy") faults.push(`the first big photo waits to load: ${(seen.el.currentSrc || seen.el.src).split("/").pop()}`);
  if (name === "product") {
    const types = [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap((s) => { try { const d = JSON.parse(s.textContent); return (d["@graph"] || [d]).flatMap((n) => n["@type"] || []); } catch { return ["broken"]; } });
    if (types.includes("broken")) faults.push("the facts for Google can't be read");
    if (!types.some((t) => /^Product/.test(t))) faults.push("no product facts for Google");
  }
  return [...new Set(faults)];
}

async function checkStarter(starter) {
  const heading = family(starter.global?.headingFont);
  // The Website font (`font`) wins over Body font on the shop, as in resolveTypography.
  const body = family(starter.global?.font || starter.font || starter.global?.bodyFont);
  const sells = (starter.content?.sampleProducts || []).length > 0;
  for (const size of screensOnly || photosOnly ? [] : SIZES) {
    const context = await openWindow(size);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    // A starter made only for services opens its demo as a services shop, which sells nothing: when it has sample
    // products (Salon, Workshop), check it as Both so its shop and product pages are walked too.
    const servicesOnly = !(STARTER_INFO[starter.id]?.kinds || ["products"]).includes("products");
    await page.goto(`${base}/demo.html?starter=${starter.id}&frame=1${sells && servicesOnly ? "&kind=both" : ""}`);
    await page.waitForSelector("header", { timeout: 60000 });
    let productPath = null;
    for (const p of PAGES) {
      if (p.name === "product" && !sells) continue; // a services starter has nothing for sale
      const path = p.path ?? productPath;
      const where = `${starter.id} ${size.tag} ${p.name}`;
      if (!path) { problems.push(`${where}: no product link on the shop page`); continue; }
      errors.length = 0;
      await page.evaluate((to) => { history.pushState(null, "", to); dispatchEvent(new PopStateEvent("popstate")); scrollTo(0, 0); }, path);
      // The walk starts on the missing page, which stays up until the page asked for has its code.
      if (p.name !== "missing") await page.locator('[data-store-region="notFoundPanel"]').waitFor({ state: "hidden", timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(1500);
      // A product's facts come with its page's code and the product: on a busy machine that outlasts the clock above.
      // Facts that never come are still a fault.
      if (p.name === "product") await page.waitForFunction(() => [...document.querySelectorAll('script[type="application/ld+json"]')].some((el) => /"@type":\s*"Product/.test(el.textContent)), null, { timeout: 15000 }).catch(() => {});
      for (const fault of await page.evaluate(searchFaults, p.name)) problems.push(`${where}: search: ${fault}`);
      // Scroll to the end so pictures that wait for the screen load, then come back.
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += innerHeight * 0.8) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); }
        scrollTo(0, 0);
      });
      await page.waitForTimeout(800);
      const seen = await page.evaluate(() => {
        const main = document.querySelector("main") || document.body;
        const shown = (el) => { const s = getComputedStyle(el); return s.display !== "none" && s.visibility !== "hidden" && el.getClientRects().length > 0; };
        const headings = [...main.querySelectorAll("h1,h2")].filter(shown).filter((h) => h.innerText.trim());
        const paragraphs = [...main.querySelectorAll("p")].filter(shown).filter((p) => p.innerText.trim().length > 30);
        return {
          wide: document.documentElement.scrollWidth - innerWidth,
          text: document.body.innerText,
          mainHeadings: [...document.querySelectorAll("h1")].filter(shown).map((h) => h.innerText.trim().replace(/\s+/g, " ").slice(0, 40)),
          // Small headings set to "Plain, like the text" (Page content › Those headings) are meant to be in the text's font.
          headingFonts: headings.filter((h) => !h.closest('[data-heads="plain"]')).map((h) => [h.innerText.trim().slice(0, 40), getComputedStyle(h).fontFamily]),
          bodyFonts: [...paragraphs, ...headings.filter((h) => h.closest('[data-heads="plain"]'))].map((p) => [p.innerText.trim().slice(0, 40), getComputedStyle(p).fontFamily]),
          broken: [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.currentSrc && !i.currentSrc.startsWith("data:") && new URL(i.currentSrc).origin === location.origin).map((i) => i.currentSrc),
          product: [...document.querySelectorAll('main a[href*="/products/"], main a[href*="/books/"]')].map((a) => new URL(a.href).pathname)[0] || null,
        };
      });
      if (p.name === "shop") productPath = seen.product;
      for (const e of errors) problems.push(`${where}: page error: ${e}`);
      if (seen.wide > 1) problems.push(`${where}: ${seen.wide}px wider than the screen`);
      for (const re of LEFTOVER) { const m = re.exec(seen.text); if (m) problems.push(`${where}: words to replace: "${seen.text.slice(Math.max(0, m.index - 30), m.index + 40).replace(/\s+/g, " ")}"`); }
      for (const [words, css] of seen.headingFonts) if (heading && family(css) !== heading) problems.push(`${where}: heading "${words}" in ${family(css)}, not ${heading}`);
      for (const [words, css] of seen.bodyFonts) if (body && family(css) !== body && family(css) !== heading) problems.push(`${where}: text "${words}" in ${family(css)}, not ${body}`);
      for (const src of seen.broken) problems.push(`${where}: picture didn't load: ${src}`);
      if (seen.mainHeadings.length !== 1) problems.push(`${where}: ${seen.mainHeadings.length ? `${seen.mainHeadings.length} main headings (${seen.mainHeadings.map((h) => `"${h}"`).join(", ")})` : "no main heading"}, needs exactly one`);
    }
    await context.close();
  }
  if (!screensOnly && process.env.WORDS_ON_PHOTOS !== "off") await wordsOnPhotos(starter);
  // The fully checked starters walk every screen; the others walk the screens every starter must pass (EVERY_STARTER_SCREENS).
  const walk = !photosOnly && (process.env.SCREENS === "all" || (process.env.SCREENS !== "off" && (FULLY_CHECKED_STARTERS.includes(starter.id) || EVERY_STARTER_SCREENS.length > 0)));
  if (walk) await walkScreens(starter, sells);
  console.log(`${starter.id}: checked${walk ? ", every screen" : ""}`);
}

// A few starters at once, each in its own browser window (the waits below are most of the time, not the machine).
const workers = Math.max(1, Number(process.env.STARTER_WORKERS) || 3);
const queue = [...starters], frozen = new Set();
await Promise.all(Array.from({ length: Math.min(workers, queue.length) }, () => workThrough(queue, (starter) => starter.id, checkStarter, frozen)));

await browser.close();
if (!listCovers("starters", [...opened].flatMap((file) => chunks.get(file) || []))) problems.push("CI would skip this check for a file it loads (listed above)");
await server.close();
site.close();
rmSync(work, { recursive: true, force: true });
if (pending.size && problems.length) console.log(`Screens not reachable in the preview shop yet:\n${[...pending].map((p) => `- ${p}`).join("\n")}`);
if (process.env.A11Y_UPDATE) {
  const merged = { ...a11yKnown };
  for (const key of Object.keys(merged)) if (only.length ? only.some((id) => key.startsWith(`${id} `)) : true) delete merged[key];
  Object.assign(merged, a11yFound);
  writeFileSync(A11Y_BASELINE, `${JSON.stringify(Object.fromEntries(Object.entries(merged).sort()), null, 2)}\n`);
  console.log(`Wrote ${Object.keys(a11yFound).length} known accessibility problems to the baseline.`);
}
if (problems.length) {
  console.log(`\n${problems.length} problem${problems.length === 1 ? "" : "s"} on the starter websites:`);
  for (const p of [...new Set(problems)].sort()) console.log(`- ${p}`);
  process.exit(1);
}
console.log(`Starters OK: ${starters.length} starters × ${PAGES.length} pages × desktop and phone.`);
if (pending.size) console.log(`Screens not reachable in the preview shop yet:\n${[...pending].map((p) => `- ${p}`).join("\n")}`);

// Words over photos, measured. Each piece of text that sits on a picture is hidden, the picture behind it is
// photographed, and the words' colour is compared with the parts of it that are hardest to read against (the worst tenth
// of the box is left out: a twig or a highlight behind one letter doesn't make a line unreadable).
async function wordsOnPhotos(starter) {
  // Its own colours, then a light and a dark one of the twelve every starter comes in: those leave words on a picture as
  // they are, so two stand for all of them here. COLOURS=all measures every one (about 15 minutes for every starter).
  const styles = stylesFor(starter.id).filter((s) => !s.shared || process.env.COLOURS === "all" || SHARED_COLOURS.includes(s.id)).map((s) => s.id);
  await Promise.all(SIZES.map(async (size) => {
    const context = await openWindow(size);
    // Four colours at once: opening all sixteen together left a page waiting past its limit.
    const waiting = styles.length ? [...styles] : [""];
    const inTurn = async (measure) => { for (let style = waiting.shift(); style !== undefined; style = waiting.shift()) await measure(style); };
    await Promise.all(Array.from({ length: 4 }, () => inTurn(async (style) => {
      const page = await context.newPage();
      await page.goto(`${base}/demo.html?starter=${starter.id}&frame=1${style ? `&style=${style}` : ""}`);
      await page.waitForSelector("header", { timeout: 60000 });
      for (const path of ["/", "/page/about"]) {
        const before = await page.evaluate(() => document.querySelector("main")?.innerText || "");
        await page.evaluate((to) => { history.pushState(null, "", to); dispatchEvent(new PopStateEvent("popstate")); scrollTo(0, 0); }, path);
        // The old page stays up until the new one's code is in; measuring it then would mix the two.
        await page.waitForFunction((old) => { const now = document.querySelector("main")?.innerText || ""; return now.trim() && now !== old; }, before, { timeout: 15000 }).catch(() => {});
        await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
        await page.evaluate(async () => {
          for (let y = 0; y < document.body.scrollHeight; y += innerHeight * 0.8) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); }
          scrollTo(0, 0);
        });
        // Every picture drawn, and done fading in, before it is measured. The scroll above can pass a picture lower down so
        // quickly on a busy machine that it never starts loading, and its words were then measured against an empty box.
        await page.evaluate(() => Promise.race([Promise.all([...document.images].map((i) => { i.loading = "eager"; return i.decode().catch(() => {}); })), new Promise((r) => setTimeout(r, 15000))]));
        await page.waitForTimeout(900);
        const words = await page.evaluate(() => {
          const pictures = [...document.querySelectorAll("main img, main video")].map((el) => ({ el, r: el.getBoundingClientRect() })).filter(({ r }) => r.width > 40 && r.height > 40);
          const out = [];
          const walker = document.createTreeWalker(document.querySelector("main") || document.body, NodeFilter.SHOW_TEXT);
          for (let n = walker.nextNode(); n; n = walker.nextNode()) {
            if (!n.data.trim()) continue;
            const el = n.parentElement, cs = getComputedStyle(el);
            if (cs.visibility === "hidden" || el.closest(".sr-only,[aria-hidden=true],script,style")) continue;
            const range = document.createRange(); range.selectNodeContents(n);
            const r = range.getBoundingClientRect();
            if (r.width < 4 || r.height < 4) continue;
            const x = r.left + r.width / 2, y = r.top + r.height / 2;
            const on = pictures.find((p) => x > p.r.left && x < p.r.right && y > p.r.top && y < p.r.bottom);
            if (!on) continue;
            // Clipped or see-through words (a caption that shows on hover) aren't on screen at rest.
            let seen = true; for (let e = el; e; e = e.parentElement) if (Number(getComputedStyle(e).opacity) < 0.5) seen = false;
            if (!seen) continue;
            // A solid box between the words and the picture: that pair of colours is the theme checks' job.
            let solid = false;
            for (let e = el; e && !e.contains(on.el); e = e.parentElement) { const c = getComputedStyle(e).backgroundColor.match(/[\d.]+/g)?.map(Number) || []; if (c.length === 3 || c[3] >= 0.95) solid = true; }
            if (solid) continue;
            const px = parseFloat(cs.fontSize), big = px >= 24 || (px >= 18.66 && Number(cs.fontWeight) >= 700);
            const words = n.data.trim().replace(/\s+/g, " ").slice(0, 40);
            const c = cs.color.match(/[\d.]+/g).map(Number);
            out.push({ words, colour: c, big, x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height });
          }
          // No fading either: words halfway through a slow colour change would be measured against themselves.
          document.documentElement.insertAdjacentHTML("beforeend", "<style id=no-words>main *{transition:none!important;color:transparent!important;text-shadow:none!important;-webkit-text-fill-color:transparent!important}</style>");
          return out;
        });
        const measure = async () => page.evaluate(async ({ shot, words }) => {
          const img = new Image(); img.src = `data:image/png;base64,${shot}`; await img.decode();
          const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
          const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0);
          const lum = (rgb) => { const [r, gr, b] = rgb.map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * gr + 0.0722 * b; };
          return words.map((w) => {
            const x = Math.max(0, Math.round(w.x)), y = Math.max(0, Math.round(w.y));
            const width = Math.min(Math.round(w.w), c.width - x), height = Math.min(Math.round(w.h), c.height - y);
            if (width < 2 || height < 2) return null; // off the screen (a sliding row's next card)
            const d = g.getImageData(x, y, width, height).data, a = w.colour[3] ?? 1, all = [];
            const step = Math.max(1, Math.floor(d.length / 4 / 4000));
            for (let i = 0; i < d.length; i += 4 * step) {
              const under = [d[i], d[i + 1], d[i + 2]];
              const [hi, lo] = [lum(w.colour.slice(0, 3).map((v, k) => v * a + under[k] * (1 - a))), lum(under)].sort((m, n) => n - m);
              all.push((hi + 0.05) / (lo + 0.05));
            }
            return all.sort((m, n) => m - n)[Math.floor(all.length * 0.1)];
          });
        }, { shot: (await page.screenshot({ fullPage: true })).toString("base64"), words });
        const needed = (w) => (w.big ? 3 : 4.5);
        // A busy machine can leave a loaded photo out of a screenshot, and its words then sit on the empty box. A word that
        // really is hard to read is so in every picture, so a low one is photographed again (up to twice) and its best kept.
        let ratios = words.length ? await measure() : [];
        for (let again = 0; again < 2 && ratios.some((n, i) => n !== null && n < needed(words[i])); again++) {
          await page.waitForTimeout(1500);
          const next = await measure();
          ratios = ratios.map((n, i) => (n === null || next[i] === null ? n : Math.max(n, next[i])));
        }
        words.forEach((w, i) => {
          const needs = needed(w);
          if (ratios[i] !== null && ratios[i] < needs) problems.push(`${starter.id}${style ? `/${style}` : ""} ${size.tag} ${path}: "${w.words}" is hard to read over its photo (${ratios[i].toFixed(1)} to 1, needs ${needs})`);
        });
        await page.evaluate(() => document.getElementById("no-words")?.remove());
      }
      await page.close();
    })));
    await context.close();
  }));
}

// The screen walk. Kept below the page checks so the shared helpers above stay as they were.
async function walkScreens(starter, sells) {
  const info = STARTER_INFO[starter.id]?.kinds || ["products"];
  // Each kind of shop that can pick the starter: a product starter also opens for shops that sell and take bookings
  // (Both), a services starter for Both when it has sample products.
  const kinds = info.includes("products") ? ["products", "both"] : sells ? ["services", "both"] : ["services"];
  // Every kind at once, each in its own windows: Larder's walk took 9 minutes one after the other.
  await Promise.all(kinds.map((kind) => walkKind(starter, kind)));
}

async function walkKind(starter, kind) {
  const query = kind === "products" ? "" : `&kind=${kind}`;
  const shots = process.env.STARTER_SHOTS;
  if (shots) (await import("node:fs")).mkdirSync(shots, { recursive: true });
  const escape = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Desktop and phone at once, each in its own window (the screen walk is mostly waiting).
  await Promise.all(SIZES.map(async (size) => {
    const context = await openWindow(size);
    const found = {}; // special pages, found once per size from the shop page
    const ids = (process.env.SCREEN_IDS || "").split(",").filter(Boolean);
    for (const screen of screensFor(kind, size.tag, starter.global || {}, starter.content?.sections || {}, starter.content?.sampleProducts || []).filter((s) => !ids.length || ids.includes(s.id)).filter((s) => process.env.SCREENS === "all" || FULLY_CHECKED_STARTERS.includes(starter.id) || EVERY_STARTER_SCREENS.includes(s.id))) {
      const where = `${starter.id}${kind === "products" ? "" : ` (${kind})`} ${size.tag} ${screen.id} (${screen.name})`;
      if (screen.pending) { pending.add(`${screen.name}: ${screen.pending}`); continue; }
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      let opened = null; // the panel the last clicked button opens (aria-controls)
      const target = (t) => {
        if ("label" in t) {
          const names = [...new Set([starter, { copy: shopWords[starter.id] }, {}].map((d) => getCopy(d, t.label)))].filter(Boolean).map(escape);
          // The words may sit beside others in the button (the search box's hint, a "Bag" caption beside the icon).
          const name = new RegExp(`(^|\\W)(${names.join("|")})(\\W|$)`, "i");
          return page.getByRole("button", { name }).or(page.getByRole("link", { name })).filter({ visible: true }).first();
        }
        if ("region" in t) return page.locator(`[data-store-region="${t.region}"]`).filter({ visible: true }).first();
        if ("opened" in t && opened) return page.locator(`[id="${opened}"]`).filter({ visible: true }).first();
        if ("dialog" in t || "opened" in t) return page.locator('[role="dialog"], dialog[open]').filter({ visible: true }).last();
        return page.locator(t.css).filter({ visible: true }).first();
      };
      const go = async (to) => {
        await page.evaluate((t) => { history.pushState(null, "", t); dispatchEvent(new PopStateEvent("popstate")); scrollTo(0, 0); }, to);
        // A page's first visit loads its code first; until then the old page stays on screen.
        await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
        // The walk starts on the missing page (demo.html is no page of the shop). On a busy machine the page asked for can
        // take longer than the clock below, and a menu opened in between closes when it arrives: wait until it has.
        if (!screen.whenPage && to !== "/no-such-page") await page.locator('[data-store-region="notFoundPanel"]').waitFor({ state: "hidden", timeout: 20000 }).catch(() => {});
        // A product page shows its details once its code and the product are in; wait for them, not only the clock.
        if (/\/(products|books)\//.test(to)) await page.waitForSelector("main .fm-pdp-meta", { timeout: 15000 }).catch(() => {});
        await page.waitForTimeout(1200);
      };
      const special = async (name) => {
        if (found[name] !== undefined) return found[name];
        // A sample product with photos per colour, or one opened on a colour missing a size (sizes and colours step 10).
        // The sample launching soon and the one with a limit per order (products round two, step 17).
        const which = { "product-colour-photos": (b) => b.photos.some((ph) => ph.choice), "product-not-made": (b) => b.variants?.some((v) => v.notMade), "product-launch": (b) => !!b.launchAt, "product-limit": (b) => !!b.maxPerOrder }[name];
        if (which) {
          const books = starterSampleBooks(starter);
          const book = books.find(which);
          if (!book) return (found[name] = null);
          let search = "";
          if (name === "product-not-made") {
            const gap = book.variants.find((v) => v.notMade);
            const colour = Object.entries(gap.options).find(([option]) => !/^size$/i.test(option));
            const open = book.variants.find((v) => !v.notMade && colour && v.options[colour[0]] === colour[1]);
            if (open) search = `?variant=${open.id}`;
          }
          await go("/collections/all");
          const path = await page.evaluate((slug) => [...document.querySelectorAll("main a[href]")].map((a) => new URL(a.href).pathname).find((p) => p.endsWith(`/${slug}`)) || null, book.slug);
          return (found[name] = `${path || `/products/${book.slug}`}${search}`);
        }
        await go("/collections/all");
        // Sold-out products sit last and cards load as the shopper scrolls, so a slow machine may not have drawn the
        // sold-out card yet: look again further down before saying there is none.
        const look = () => page.evaluate((n) => {
          const links = [...document.querySelectorAll("main a[href]")].map((a) => ({ a, path: new URL(a.href).pathname }));
          if (n === "product") return links.find((l) => /\/(products|books)\//.test(l.path))?.path || null;
          // A product's card: the largest box around its link that holds no other product.
          const card = (a) => { let el = a; while (el.parentElement && el.parentElement !== document.body && el.parentElement.querySelectorAll('a[href*="/products/"], a[href*="/books/"]').length === el.querySelectorAll('a[href*="/products/"], a[href*="/books/"]').length) el = el.parentElement; return el; };
          if (n === "product-sold-out") return links.find((l) => /\/(products|books)\//.test(l.path) && /sold out/i.test(card(l.a).textContent || ""))?.path || null;
          if (n === "product-options") return links.find((l) => /\/(products|books)\//.test(l.path) && /choose options/i.test(`${l.a.getAttribute("aria-label") || ""} ${l.a.textContent}`))?.path || null;
          return links.find((l) => /^\/collections\/(?!all\b)/.test(l.path))?.path || null;
        }, name);
        found[name] = await look();
        for (let i = 0; !found[name] && name === "product-sold-out" && i < 8; i++) {
          await page.evaluate(() => scrollBy(0, innerHeight));
          await page.waitForTimeout(700);
          found[name] = await look();
        }
        if (name === "product-sold-out") await page.evaluate(() => scrollTo(0, 0));
        // No quick add on the cards (Gallery): open each product until one asks for a choice (colour, size, glaze…).
        if (!found[name] && name === "product-options") {
          const paths = await page.evaluate(() => [...new Set([...document.querySelectorAll("main a[href]")].map((a) => new URL(a.href).pathname).filter((p) => /\/(products|books)\//.test(p)))]);
          for (const path of paths.slice(0, 8)) {
            await go(path);
            if (await page.locator('main :is(.fm-pdp-chip, [role="group"] button[aria-pressed])').count()) { found[name] = path; break; }
          }
        }
        return found[name];
      };
      // A category is a link on some shop pages and a chip ("Bread (2)") on others: the second chip, after "All".
      const openCategory = async () => {
        await go("/collections/all");
        // The chips come in with the catalog, which can land after the page itself on a busy machine (CI ran three
        // starters at once and sometimes counted none): wait for two of them, as long as any other step may wait.
        await page.waitForFunction(() => {
          const shown = (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
          // Or the header itself shows them: a colour for each, or a tab for each.
          if (document.querySelectorAll(".fm-hdr-dots a, .fm-hx-tabs a[href*='/collections/']:not([href$='/all'])").length >= 2) return true;
          const buttons = [...document.querySelectorAll("main button")].filter(shown);
          return buttons.filter((b) => /\(\d+\)\s*$/.test(b.textContent || "")).length >= 2 || buttons.filter((b) => b.classList.contains("fm-cat-chip") || b.closest(".fm-filter-bar, .fm-wall-bar")).length >= 2;
        }, null, { timeout: 10000 }).catch(() => {});
        // Chips without counts (Category chips as plain words) carry the fm-cat-chip class.
        const counted = page.locator("main button").filter({ hasText: /\(\d+\)\s*$/ }).filter({ visible: true });
        // The shop filter bar has none either.
        const plain = page.locator("main button.fm-cat-chip").filter({ visible: true });
        const chips = (await counted.count()) >= 2 ? counted : (await plain.count()) >= 2 ? plain : page.locator("main .fm-filter-bar button, main .fm-wall-bar button, .fm-hdr-dots a, .fm-hx-tabs a[href*='/collections/']:not([href$='/all'])").filter({ visible: true }); // the last: a colour for each category, in the header
        if (await chips.count() < 2) return false;
        await chips.nth(1).click();
        await page.waitForTimeout(900);
        return true;
      };
      let problem = null;
      try {
        await page.goto(`${base}/demo.html?starter=${starter.id}&frame=1${query}`);
        await page.waitForSelector("header", { timeout: 60000 });
        await page.waitForTimeout(800);
        for (const step of screen.steps) {
          if ("go" in step) {
            if (step.go === "category" && await openCategory()) continue;
            const path = step.go.startsWith("/") ? step.go : await special(step.go);
            if (!path) { problem = `no ${step.go} on the shop page`; break; }
            await go(path);
            if (screen.whenPage && step.go.split("?")[0] === screen.whenPage && await page.locator('[data-store-region="notFoundPanel"]').isVisible()) { problem = "skip"; break; }
          } else if ("click" in step) {
            let button = target(step.click);
            // A phone header with only the bag and the menu keeps this button in its menu.
            if (step.inMenu && !(await button.waitFor({ state: "visible", timeout: 5000 }).then(() => true, () => false))) {
              await page.locator('header [aria-haspopup="dialog"]').filter({ visible: true }).first().click({ timeout: PATIENCE });
              await page.waitForTimeout(900);
              button = target(step.click);
            }
            opened = await button.getAttribute("aria-controls", { timeout: PATIENCE });
            await button.click({ timeout: PATIENCE });
            await page.waitForTimeout(900);
          } else if ("hover" in step) {
            await target(step.hover).hover({ timeout: PATIENCE });
            await page.waitForTimeout(600);
          } else if ("fill" in step) {
            const box = target(step.fill);
            const field = (await box.evaluate((el) => /^(INPUT|TEXTAREA)$/.test(el.tagName), null, { timeout: PATIENCE })) ? box : box.locator("input,textarea").first();
            await field.fill(step.text, { timeout: PATIENCE });
            await page.waitForTimeout(1200);
          } else if ("open" in step) {
            // Asked the way Studio asks (previewBridge.ts): the note it leaves is read by a pop-up that mounts, or mounts
            // again, after the ask. Without it a slow machine lost the ask and the pop-up never showed.
            await page.evaluate((overlay) => { window.__studioOpenOverlay = overlay; window.dispatchEvent(new CustomEvent("fm:studio-open-overlay", { detail: { overlay } })); }, step.open);
            await page.waitForTimeout(900);
          } else if ("press" in step) {
            await page.keyboard.press(step.press);
            await page.waitForTimeout(500);
          }
        }
        if (!problem) await target(screen.shows).waitFor({ state: "visible", timeout: PATIENCE }).catch(() => { problem = "not shown after its steps"; });
        // A screen that fades in (the order-confirmed card, pop-ups) is visible while still see-through, and the
        // contrast check then reads it half-faded on slow machines: wait until it and its parents stop changing.
        if (!problem) await target(screen.shows).evaluate(async (el) => {
          const chain = () => { const out = []; for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e); out.push(`${cs.opacity} ${cs.transform}`); }
            // And what is in it: product cards fade in one after another inside a page that is already still.
            for (const e of el.querySelectorAll("*")) out.push(getComputedStyle(e).opacity);
            return out.join("|"); };
          // Only animations that end: a looping one (Warehouse's scrolling announcement bar) never finishes, and
          // Playwright's timeout here covers finding the element, not this wait. Never more than 4 seconds either way.
          const ending = document.getAnimations().filter((a) => a.effect?.getComputedTiming?.().iterations !== Infinity);
          await Promise.race([Promise.all(ending.map((a) => a.finished.catch(() => {}))), new Promise((r) => setTimeout(r, 4000))]);
          let before = chain();
          for (let i = 0; i < 20; i++) { await new Promise((r) => setTimeout(r, 150)); const now = chain(); if (now === before) return; before = now; }
        }, null, { timeout: 8000 }).catch(() => {});
      } catch (e) {
        if (e instanceof Frozen) throw e;
        problem = `couldn't reach it: ${String(e.message || e).split("\n")[0]}`;
      }
      if (problem === "skip") { await page.close(); continue; }
      if (problem) problems.push(`${where}: ${problem}`);
      else {
        const seen = await page.evaluate(() => {
          const dialogs = [...document.querySelectorAll('[role="dialog"], dialog[open]')].filter((d) => d.getClientRects().length);
          return {
            wide: document.documentElement.scrollWidth - innerWidth,
            text: document.body.innerText,
            overflow: dialogs.map((d) => d.getBoundingClientRect()).filter((r) => r.width > 0 && (r.left < -1 || r.right > innerWidth + 1)).length,
            broken: [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.currentSrc && !i.currentSrc.startsWith("data:") && new URL(i.currentSrc).origin === location.origin).map((i) => i.currentSrc),
          };
        });
        if (seen.wide > 1) problems.push(`${where}: ${seen.wide}px wider than the screen`);
        if (seen.overflow) problems.push(`${where}: a pop-up runs off the screen`);
        if (screen.id === "order-confirmed") seen.text = seen.text.replaceAll(PREVIEW_ORDER_EMAIL, "");
        for (const re of LEFTOVER) { const m = re.exec(seen.text); if (m) problems.push(`${where}: words to replace: "${seen.text.slice(Math.max(0, m.index - 30), m.index + 40).replace(/\s+/g, " ")}"`); }
        for (const src of seen.broken) problems.push(`${where}: picture didn't load: ${src}`);
        if (shots) await page.screenshot({ path: `${shots}/${starter.id}${kind === "products" ? "" : `-${kind}`}-${size.tag}-${screen.id}.png` });
        // A message ("Removed from your bag") stays six seconds and then fades out wherever the check happens to be: on a slow
        // machine its words were read half gone. Hold it at full strength, as a shopper reads it.
        await page.addStyleTag({ content: "[data-rht-toaster] *{animation:none!important;opacity:1!important}" });
        // The same for a colour that is changing: "Added" fades back to the button's own colour 2.5 seconds after the press, and
        // a reading inside that third of a second got a colour nobody chose. Colours are read once they have arrived.
        await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important}" });
        await page.addScriptTag({ path: AXE });
        // `.fm-band-word`: the giant word behind a colour band is a picture of a word (hidden from readers, said in a heading beside it).
        const violations = await page.evaluate(async () => (await window.axe.run({ exclude: [".fm-band-word"] }, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] }, resultTypes: ["violations"] }))
          .violations.map((v) => ({ id: v.id, help: v.help, nodes: v.nodes.length, sample: v.nodes[0]?.target?.join(" ") || "" })));
        const a11yWhere = `${starter.id}${kind === "products" ? "" : ` (${kind})`} ${size.tag} ${screen.id}`;
        for (const v of violations) {
          const key = `${a11yWhere} ${v.id}`;
          a11yFound[key] = v.nodes;
          if (v.nodes > (a11yKnown[key] || 0)) problems.push(`${where}: accessibility: ${v.help} (${v.nodes} × e.g. ${v.sample}; known ${a11yKnown[key] || 0})`);
        }
        // Keyboard: a pop-up closes on Escape (a shopper without a mouse is never stuck in a drawer or menu).
        if ("dialog" in screen.shows) {
          await page.keyboard.press("Escape");
          // Drawers slide out on a spring (the phone bag's takes most of a second, longer on a busy machine), and stay
          // "visible" while they move: wait for every pop-up to be gone, up to 3 seconds, instead of a fixed pause.
          const open = page.locator('[role="dialog"], dialog[open]').filter({ visible: true });
          await page.waitForFunction(() => ![...document.querySelectorAll('[role="dialog"], dialog[open]')].some((d) => d.getClientRects().length && getComputedStyle(d).visibility !== "hidden"), null, { timeout: 3000 }).catch(() => {});
          const stillOpen = await open.count();
          if (stillOpen) problems.push(`${where}: Escape doesn't close the pop-up`);
        }
      }
      for (const e of errors) problems.push(`${where}: page error: ${e}`);
      await page.close();
    }
    await context.close();
  }));
}
