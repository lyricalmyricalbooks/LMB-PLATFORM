// How fast the shop admin is for a shop with years of records (admin-fixture.html?busy=years: 300 products, 3,000 orders,
// 1,500 expenses). Builds the fixture the way the live admin is built, opens each page in Chromium and prints, in ms:
//
//   ready   until the page stops changing
//   work    the browser's busy time while it opened (style, layout and script together)
//   style   the part of that spent matching style rules
//   freeze  the longest single stretch the page could not answer a click
//   add     putting one more thing on the page and drawing it: high means a style rule makes the browser recheck everything
//   type    one letter typed in the page's search box, until it is drawn (blank: no search box)
//
//   node scripts/admin-speed-check.mjs                      # every page, desktop
//   ADMIN_PAGES=orders,catalog node scripts/admin-speed-check.mjs
//   SPEED_WIDTH=390 | SPEED_OUT=file.json | SPEED_BUSY=1 (the small busy shop) | SPEED_DIST=dir (use a build made before)
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { createGzip } from "node:zlib";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { build, loadConfigFromFile } from "vite";
import { PAGES } from "./page-budget-check.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png", ".woff2": "font/woff2", ".json": "application/json", ".wasm": "application/wasm" };

/** The admin fixture as a minified build; only its development sign-in door stays open. `chunks` (a Map) is filled with the
 *  source files in each script: file name -> paths. */
export async function buildFixture(out, pages = ["admin-fixture.html"], from = root, chunks = null) {
  const { config } = await loadConfigFromFile({ command: "build", mode: "production" }, path.join(from, "vite.config.ts"), from);
  const plugins = config.plugins.flat(Infinity).filter((p) => p && !["spa-fallback-base", "canonical-host", "preload-shop-chrome"].includes(p.name));
  const made = await build({ ...config, root: from, plugins, configFile: false, logLevel: "error", define: { "import.meta.env.DEV": "true" },
    build: { outDir: out, emptyOutDir: true, minify: process.env.SPEED_NAMES ? false : undefined, rolldownOptions: { input: pages.map((p) => path.join(from, p)) } } });
  if (chunks) for (const file of [made].flat().flatMap((m) => m.output)) if (file.type === "chunk") chunks.set(file.fileName, file.moduleIds);
  return out;
}

/** `app`: the page any address without its own file opens, as the live website does. */
export async function serve(dir, app) {
  const server = http.createServer((req, res) => {
    let file = path.join(dir, path.normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)));
    if (app && file.startsWith(dir) && !path.extname(file)) file = path.join(dir, app);
    if (!file.startsWith(dir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    // Compressed, as Firebase Hosting sends it.
    const zip = app && /\.(html|js|css|svg|json)$/.test(file);
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream", ...(zip ? { "content-encoding": "gzip" } : {}), ...(app && file.includes("/assets/") ? { "cache-control": "max-age=31536000" } : {}) });
    if (zip) fs.createReadStream(file).pipe(createGzip()).pipe(res); else fs.createReadStream(file).pipe(res);
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  return { base: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}

const WATCH = () => {
  window.__speed = { last: 0, longest: 0 };
  new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__speed.longest = Math.max(window.__speed.longest, e.duration); }).observe({ type: "longtask", buffered: true });
  new MutationObserver(() => { window.__speed.last = performance.now(); }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true });
};

export async function openPage(context, base, hash, busy) {
  const page = await context.newPage();
  page.cdp = await context.newCDPSession(page);
  await page.cdp.send("Performance.enable");
  const origin = new URL(base).origin;
  await page.route((u) => u.origin !== origin && u.protocol !== "data:" && u.protocol !== "blob:", (r) => r.abort());
  await page.addInitScript(WATCH);
  await page.goto(`${base}/admin-fixture.html?page=${encodeURIComponent(hash)}&busy=${busy}&alerts=1&ways=events,classes,giving,memberships,rentals`);
  await page.waitForSelector("main h1", { timeout: 60000 }).catch(() => {});
  await page.waitForFunction(() => performance.now() - window.__speed.last > 700, undefined, { timeout: 60000, polling: 100 }).catch(() => {});
  return page;
}

async function measure(context, base, hash, busy) {
  const page = await openPage(context, base, hash, busy);
  const m = Object.fromEntries((await page.cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value]));
  const seen = await page.evaluate(() => {
    const { last, longest } = window.__speed;
    const main = document.querySelector("main");
    const things = document.querySelectorAll("*").length;
    let add = 0;
    if (main) {
      const deep = [...main.querySelectorAll("div")].sort((a, b) => b.children.length - a.children.length)[0] || main;
      const start = performance.now();
      for (let i = 0; i < 10; i++) for (const at of [main, deep]) {
        const el = document.createElement("div"); el.className = "rp-card"; el.innerHTML = "<span></span>";
        at.appendChild(el); void el.offsetHeight; el.remove(); void main.offsetHeight;
      }
      add = (performance.now() - start) / 40;
    }
    return { ready: last, longest, things, add };
  });
  let type = null;
  const box = page.locator('main input[type="search"]:visible, main input[placeholder*="earch"]:visible').first();
  if (await box.count()) {
    await box.click({ timeout: 2000 }).catch(() => {});
    const times = [];
    for (const letter of "ada") {
      await page.evaluate(() => { window.__typed = new Promise((done) => addEventListener("beforeinput", () => { const t = performance.now(); requestAnimationFrame(() => setTimeout(() => done(performance.now() - t))); }, { once: true, capture: true })); });
      await page.keyboard.type(letter);
      times.push(await Promise.race([page.evaluate(() => window.__typed), new Promise((r) => setTimeout(r, 5000, null))]));
    }
    type = Math.max(...times.filter((t) => t !== null), 0);
  }
  await page.close();
  return { ready: seen.ready, work: m.TaskDuration * 1000, style: m.RecalcStyleDuration * 1000, layout: m.LayoutDuration * 1000, script: m.ScriptDuration * 1000, freeze: seen.longest, add: seen.add, type, things: seen.things };
}

async function main() {
  const out = process.env.SPEED_DIST || await buildFixture(fs.mkdtempSync(path.join(os.tmpdir(), "admin-speed-")));
  const site = await serve(path.resolve(out));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const width = Number(process.env.SPEED_WIDTH || 1440);
  const context = await browser.newContext({ viewport: { width, height: width < 600 ? 844 : 900 }, hasTouch: width < 600, isMobile: width < 600, reducedMotion: "reduce" });
  const found = {};
  try {
    const columns = ["ready", "work", "style", "layout", "script", "freeze", "add", "type", "things"];
    console.log("page".padEnd(26) + columns.map((c) => c.padStart(8)).join(""));
    await (await openPage(context, site.base, "overview", "1")).close(); // warm the browser's caches
    for (const hash of (process.env.ADMIN_PAGES?.split(",") || PAGES)) {
      const runs = [];
      for (let i = 0; i < Number(process.env.SPEED_RUNS || 2); i++) runs.push(await measure(context, site.base, hash, process.env.SPEED_BUSY || "years"));
      const best = Object.fromEntries(columns.map((c) => [c, runs.some((r) => r[c] !== null) ? Math.min(...runs.map((r) => r[c] ?? Infinity)) : null]));
      found[hash] = best;
      console.log(hash.padEnd(26) + columns.map((c) => (best[c] === null ? "" : c === "add" ? best[c].toFixed(1) : String(Math.round(best[c]))).padStart(8)).join(""));
    }
  } finally {
    await browser.close(); site.close();
    if (!process.env.SPEED_DIST) fs.rmSync(out, { recursive: true, force: true });
  }
  if (process.env.SPEED_OUT) fs.writeFileSync(process.env.SPEED_OUT, JSON.stringify(found, null, 1));
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main();
