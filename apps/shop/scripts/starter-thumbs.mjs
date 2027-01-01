// Pictures of every starter in each of its colours, for the website cards (Online store, setup, the control room). Real
// screenshots of the sample shop owners open from the card, never a drawing, so a card always shows what they get.
//
//   node scripts/starter-thumbs.mjs                   retake them all; a picture that still matches is left alone
//   STARTERS=aurel-editorial,starter-salon …          only these
//   node scripts/starter-thumbs.mjs --check           retake them all, write nothing, and fail on one that no longer
//                                                     matches (CI job `starter-pictures`; PICTURES_OUT=dir keeps the new ones)
//   PICTURES_SHARD=2/4 …                            only that part of them (CI splits them over machines)
//   CHROMIUM_PATH=/path/to/chrome …                   use an installed Chromium
//
// Writes public/starters/thumbs/<starter>-<style>.webp (1440×1800, double size: the home page's first two screens on a computer) and
// <starter>-<style>-phone.webp (780×1386, on a phone), and
// public/starters/phones/<starter>.webp (390×1000, its own colours, for Home). websiteChoice.test.ts fails when one is missing.
import { chromium } from "playwright";
import { createServer } from "vite";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
// The control room keeps every starter with its colours (its list is checked against the shop's in starterSites.test.js).
import { STARTERS } from "../../../control-room/starterSites.js";
import { listCovers } from "./ciCoverage.mjs";

const check = process.argv.includes("--check");
const out = fileURLToPath(new URL("../public/starters/", import.meta.url));
const [part, parts] = (process.env.PICTURES_SHARD || "1/1").split("/").map(Number);
const only = (process.env.STARTERS || "").split(",").filter(Boolean);
// A picture is out of date when more than this share of it changed. Two runs of the same page differ by about 0; one
// missing heading is about 0.005.
const CHANGED = Number(process.env.CHANGED || 0.003);
const SIZES = [
  { tag: "", view: { width: 1440, height: 900 }, scale: 1, tall: 1800, compare: 720 },
  { tag: "-phone", view: { width: 390, height: 693 }, scale: 2, tall: 693, compare: 390 },
  // Home's "Choose your website": the starter's own colours on a tall phone.
  { tag: "", folder: "phones", first: true, view: { width: 390, height: 1000 }, scale: 1, tall: 1000, compare: 390 },
];

const server = await createServer({ server: { port: 0, strictPort: false, hmr: false }, logLevel: "error" });
await server.listen();
const base = server.resolvedUrls.local[0].replace(/\/$/, "");
// Letter widths rounded to whole points differ between machines, enough to move a word to the next line: don't round them.
const browser = await chromium.launch({ args: ["--font-render-hinting=none", "--enable-font-subpixel-positioning"], ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
const contexts = await Promise.all(SIZES.map((s) => browser.newContext({ viewport: s.view, deviceScaleFactor: s.scale, reducedMotion: "reduce" })));
const table = await (await browser.newContext()).newPage();

async function take(starter, style, size) {
  const page = await contexts[SIZES.indexOf(size)].newPage();
  try {
    // Class times and "new this week" read today's date: a fixed one, so a picture never goes out of date by itself. Only
    // the date: Playwright's own clock also stops the animations that bring the words in.
    await page.addInitScript((now) => {
      const Real = Date;
      globalThis.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } static now0() { return Real.now(); } };
    }, Date.parse("2026-06-03T15:00:00Z"));
    await page.goto(`${base}/demo.html?starter=${starter}&style=${style}&frame=1`);
    await page.waitForSelector("[data-fm-store]", { timeout: 60000 });
    // The demo's router reads the address it was opened at: send it home.
    await page.evaluate(() => { history.pushState(null, "", "/?preview=true"); dispatchEvent(new PopStateEvent("popstate")); });
    await page.waitForSelector("[data-fm-store] section", { timeout: 60000 });
    await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
    // The page shows a stand-in typeface until Google's arrives: wait for each one it asks for, never picture the stand-in.
    const typefaces = () => page.evaluate(async () => {
      const asked = new Set([...document.querySelectorAll("[data-fm-store] *")].map((el) => { const c = getComputedStyle(el); return `${c.fontStyle} ${c.fontWeight} 16px ${c.fontFamily.split(",")[0]}`; }));
      for (const font of [...asked]) if (/16px (system-ui|-apple-system|ui-|serif|sans-serif|monospace|inherit)/.test(font) || (await document.fonts.load(font).catch(() => [])).length) asked.delete(font);
      await document.fonts.ready;
      return [...asked];
    });
    let missing = [];
    for (let i = 0; i < 40 && (missing = await typefaces()).length; i++) await page.waitForTimeout(500);
    if (missing.length) throw new Error(`${starter} ${style}: these typefaces never arrived: ${missing.join("; ")}`);
    // Photos load and parts appear as a shopper scrolls to them: walk down slowly, then back to the top.
    // Walk again while a part hasn't arrived: a busy machine can skip past one.
    const walk = () => page.evaluate(async (tall) => {
      const wait = (ms) => new Promise((done) => setTimeout(done, ms));
      for (let y = 0; y <= tall; y += 200) { scrollTo(0, y); await wait(150); }
      scrollTo(0, 0);
      await document.fonts?.ready;
      const near = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.top + scrollY < tall; };
      let ready = false;
      for (const end = Date.now0() + 4000; Date.now0() < end; await wait(200)) {
        const photos = [...document.images].filter(near).every((i) => i.complete);
        // Parts that slide in are at 0 until they start. Some stay half see-through on purpose, so only hidden ones count;
        // the two-in-a-row pictures below wait for the slide itself.
        const arrived = ![...document.querySelectorAll('[style*="opacity"]')].some((el) => near(el) && el.style.opacity !== "" && Number(el.style.opacity) < 0.1 && el.style.pointerEvents !== "none");
        if ((ready = photos && arrived)) break;
      }
      await Promise.all([...document.images].filter(near).map((i) => i.decode().catch(() => {})));
      return ready;
    }, size.tall);
    for (let i = 0; i < 3 && !(await walk()); i++);
    // A line of words that never stops moving is held at its start, or no two pictures would match.
    await page.evaluate(() => { for (const a of document.getAnimations()) if (a.effect?.getTiming().iterations === Infinity) { a.pause(); a.currentTime = 0; } });
    // The mouse rests in the top corner, where a boxed header has the shop's name: move it off the page, or the name
    // is sometimes pictured in the colour it takes under a mouse.
    await page.mouse.move(-10, -10);
    // The side menu is as tall as the screen and the picture is taller: carry its colour on down, or a dark colour shows
    // a white strip no shopper ever sees.
    await page.evaluate(() => { const h = document.querySelector('header[data-hdr-layout="rail"]'); if (h && getComputedStyle(h).position === "fixed") h.style.boxShadow = `0 ${innerHeight}px 0 0 ${getComputedStyle(h).backgroundColor}`; });
    // The picture is taken when two in a row are the same.
    const click = () => page.screenshot({ type: "png", fullPage: true, clip: { x: 0, y: 0, width: size.view.width, height: size.tall } });
    let shot = await click();
    for (let i = 0; i < 8; i++) {
      await page.waitForTimeout(400);
      const next = await click();
      if (next.equals(shot)) break;
      shot = next;
    }
    return await webp(shot);
  } finally { await page.close(); }
}

/** As WebP: at double size it weighs about what the old, half as sharp JPEG did. */
const webp = async (png) => Buffer.from(await table.evaluate(async (data) => {
  const img = new Image(); img.src = `data:image/png;base64,${data}`; await img.decode();
  const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
  c.getContext("2d").drawImage(img, 0, 0);
  return c.toDataURL("image/webp", 0.82).split(",")[1];
}, png.toString("base64")), "base64");

/** The share of the picture that changed, square by square (18 × 18 points), so one new word counts and grain doesn't.
 * Browser versions round a line of letters one point up or down, so a square also matches when it has moved by one. */
const difference = (a, b, width) => table.evaluate(async ([one, two, width]) => {
  const read = async (data) => {
    const img = new Image(); img.src = `data:image/webp;base64,${data}`; await img.decode();
    const c = document.createElement("canvas"); c.width = width; c.height = Math.round(img.height * width / img.width);
    const g = c.getContext("2d"); g.drawImage(img, 0, 0, c.width, c.height);
    return g.getImageData(0, 0, c.width, c.height);
  };
  const [p, q] = [await read(one), await read(two)];
  if (p.width !== q.width || p.height !== q.height) return 1;
  const S = 18; let changed = 0, squares = 0;
  const same = (x, y, dx, dy) => {
    if (x + dx < 0 || y + dy < 0 || x + dx + S > p.width || y + dy + S > p.height) return false;
    const sum = [0, 0, 0];
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const at = ((y + j) * p.width + x + i) * 4, to = ((y + dy + j) * p.width + x + dx + i) * 4;
      for (let k = 0; k < 3; k++) sum[k] += p.data[at + k] - q.data[to + k];
    }
    return Math.max(...sum.map(Math.abs)) / (S * S) <= 12;
  };
  for (let y = 0; y + S <= p.height; y += S) for (let x = 0; x + S <= p.width; x += S) {
    squares++;
    if (![0, -1, 1].some((dy) => [0, -1, 1].some((dx) => same(x, y, dx, dy)))) changed++;
  }
  return changed / squares;
}, [a.toString("base64"), b.toString("base64"), width]);

if (process.env.PICTURES_OUT) for (const f of ["thumbs", "phones"]) mkdirSync(`${process.env.PICTURES_OUT}/${f}`, { recursive: true });
// The colour themes every starter comes in are pictured with the starter's own. The check looks at its
// own four: a theme draws the same page, and starterVersions.test.ts says when a theme's colours change.
const jobs = STARTERS.filter((s) => !only.length || only.includes(s.id)).flatMap((s) => s.styles.filter((style) => !(check && style.shared)).flatMap((style) => SIZES.filter((size) => !size.first || style === s.styles[0]).map((size) => [s.id, style.id, size])))
  .filter((_, i) => i % parts === part - 1);
const old = [];
await Promise.all(Array.from({ length: Number(process.env.WORKERS || 3) }, async () => {
  for (let job; (job = jobs.shift());) {
    const [starter, style, size] = job, name = size.folder ? `${size.folder}/${starter}.webp` : `thumbs/${starter}-${style}${size.tag}.webp`;
    // A slow machine gets a second go before it counts as a failure.
    const again = () => take(starter, style, size);
    let shot = await again().catch(again);
    const stored = existsSync(out + name) ? readFileSync(out + name) : null;
    let changed = stored ? await difference(stored, shot, size.compare) : 1;
    // Changed: look twice more, so a part that came in late is never mistaken for a new design.
    for (let i = 0; stored && changed > CHANGED && i < 2; i++) { shot = await again(); changed = await difference(stored, shot, size.compare); }
    if (process.env.PICTURES_VERBOSE) console.log(name, changed.toFixed(4));
    if (changed <= CHANGED) continue;
    old.push(name);
    if (!check) writeFileSync(out + name, shot);
    else if (process.env.PICTURES_OUT) writeFileSync(`${process.env.PICTURES_OUT}/${name}`, shot);
    console.log(check ? "no longer matches" : "new picture", name, `${Math.round(changed * 100)}%`);
  }
}));
const covered = !check || listCovers("starters", server);
await browser.close();
await server.close();
if (check && old.length) {
  const ids = STARTERS.map((s) => s.id).filter((id) => old.some((n) => n.includes(`/${id}-`) || n.endsWith(`/${id}.webp`)));
  console.error(`\n${old.length} picture${old.length === 1 ? "" : "s"} no longer show the website owners get. Retake and commit them:\n  STARTERS=${ids.join(",")} node scripts/starter-thumbs.mjs`);
  process.exit(1);
}
console.log(old.length ? `${old.length} new pictures.` : "Every picture matches its website.");
process.exit(covered ? 0 : 1);
