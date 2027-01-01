// Every website, page by page, before and after a change (designer stage 13, 24 December 2026). Builds the sample shops
// twice, from the code this change started from and from the code as it is now, opens every page of every website on a
// computer and a phone and compares the two. It fails when a page got WORSE for shoppers:
//   - words that were easy to read no longer are, a link that worked goes nowhere, a page opens slower (the same rules
//     as the check before an owner publishes, publishCheck.ts);
//   - the page became wider than the screen, stopped opening, or lost half its photos or words.
// A page that only looks different is listed, not failed, with its two pictures side by side in PAGES_OUT, so whoever
// made the change can look: websites already in use must look the same unless the change says otherwise.
// Nothing is kept in the repository, so there is no list of pictures to keep up to date.
//
//   node scripts/pages-before-after.mjs                 against origin/main
//   PAGES_BASE=<commit> | STARTERS=a,b | PAGES_OUT=dir (default: a temporary folder) | PAGES_WORKERS=4
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { build } from "vite";
import { buildFixture, serve } from "./admin-speed-check.mjs";
import { Frozen, limited, workThrough } from "./frozenPage.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
const PAGES = [["home", "/"], ["shop", "/collections/all"], ["product", null], ["about", "/page/about"], ["contact", "/page/contact"], ["bag", "/cart"], ["account", "/account"], ["wishlist", "/wishlist"], ["tracking", "/track"], ["missing", "/no-such-page"]];
const SIZES = [["computer", 1440, 900], ["phone", 390, 844]];
const out = path.resolve(process.env.PAGES_OUT || fs.mkdtempSync(path.join(os.tmpdir(), "pages-shots-")));
const work = fs.mkdtempSync(path.join(os.tmpdir(), "pages-"));
fs.mkdirSync(out, { recursive: true });

const base = git("merge-base", process.env.PAGES_BASE || "origin/main", "HEAD");
const old = path.join(work, "old");
git("worktree", "add", "--detach", old, base);
const oldShop = path.join(old, path.relative(git("rev-parse", "--show-toplevel"), fs.realpathSync(root)));
let browser, sites = [];
const worse = [], different = [], unread = [];
try {
  // The libraries of each side are its own: with one copy for both, a library update always looked the same (31 December 2026).
  const lock = (dir) => fs.readFileSync(path.join(dir, "pnpm-lock.yaml"), "utf8");
  if (lock(oldShop) === lock(root)) fs.symlinkSync(fs.realpathSync(path.join(root, "node_modules")), path.join(oldShop, "node_modules"));
  else execFileSync("pnpm", ["install", "--frozen-lockfile", "--ignore-scripts"], { cwd: oldShop, stdio: ["ignore", "ignore", "inherit"], shell: process.platform === "win32" });
  // One after the other: each build uses every core.
  const before = await buildFixture(path.join(work, "before"), ["demo.html"], oldShop), after = await buildFixture(path.join(work, "after"), ["demo.html"]);
  // The rules an owner's own publish check uses, as one script for both sides, so a changed rule never looks like a changed page.
  await build({ root, configFile: false, logLevel: "error", build: { outDir: path.join(work, "rules"), lib: { entry: path.join(root, "src/app/admin/studio/publishCheck.ts"), name: "PublishCheck", formats: ["iife"], fileName: () => "rules.js" } } });
  const rules = fs.readFileSync(path.join(work, "rules/rules.js"), "utf8");
  sites = [await serve(before, "demo.html"), await serve(after, "demo.html")];
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });

  const only = (process.env.STARTERS || "").split(",").filter(Boolean);
  const list = JSON.parse(/export const STARTER_SITES = (\[[^\]]*\])/.exec(fs.readFileSync(path.join(root, "src/app/admin/lookGallery.ts"), "utf8"))[1]).filter((id) => !only.length || only.includes(id));

  // A website the older code never had: asked for it, that code shows its first website instead, so there is no "before".
  const known = new Set(JSON.parse(/export const STARTER_SITES = (\[[^\]]*\])/.exec(fs.readFileSync(path.join(oldShop, "src/app/admin/lookGallery.ts"), "utf8"))[1]));

  const open = async (site, id, width, height) => {
    const context = limited(await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce", locale: "en-CA", timezoneId: "America/Vancouver" }));
    const page = await context.newPage();
    page.failed = [];
    page.on("pageerror", (e) => page.failed.push(e.message));
    await page.clock.setFixedTime(new Date("2026-06-10T18:00:00Z"));
    await page.route((u) => /^https?:$/.test(u.protocol) && u.origin !== site.base, (r) => r.abort());
    await page.goto(`${site.base}/demo.html?starter=${id}&frame=1&kind=both`);
    await page.waitForSelector("header", { timeout: 60000 });
    await page.addScriptTag({ content: rules });
    return page;
  };
  const look = async (page, to) => {
    page.failed.length = 0;
    // A bag that opens over the page stays open here, and its words would count as the next page's: close it first.
    await page.keyboard.press("Escape");
    await page.evaluate((path) => { history.pushState(null, "", path); dispatchEvent(new PopStateEvent("popstate")); scrollTo(0, 0); }, to);
    await page.waitForTimeout(500);
    // Down and back, so photos that wait for the screen arrive; then until nothing has moved for a moment.
    await page.evaluate(async () => {
      const step = (y) => { scrollTo({ top: y, behavior: "instant" }); return new Promise((r) => setTimeout(r, 40)); };
      let at = 0;
      for (; at < document.body.scrollHeight; at += innerHeight * 0.8) await step(at);
      // Back up the same way: a bar that follows a button only notices when the button passes by.
      for (; at > 0; at -= innerHeight * 0.8) await step(at);
      await step(0);
      // A part that fades in may have been passed too fast to notice.
      for (const el of document.querySelectorAll("[style*=opacity]")) if (Number(el.style.opacity) < 1 && (Number(el.style.opacity) < 0.02 || /translate|scale/.test(el.style.transform))) { el.style.opacity = "1"; el.style.transform = "none"; }
      const photos = () => [...document.images].filter((i) => i.currentSrc || i.getAttribute("src"));
      for (const i of photos()) i.loading = "eager";
      await Promise.race([Promise.all(photos().map((i) => i.decode().catch(() => {}))), new Promise((r) => setTimeout(r, 8000))]);
      let last = "", same = 0;
      for (let i = 0; i < 40 && same < 3; i++) { await new Promise((r) => setTimeout(r, 120)); const now = `${document.body.scrollHeight}|${document.body.innerText.length}|${[...document.images].filter((x) => !x.complete).length}`; same = now === last ? same + 1 : 0; last = now; }
    });
    const seen = await page.evaluate(() => ({
      findings: window.PublishCheck.publishFindings(document, window, { base: "/", device: innerWidth < 600 ? "mobile" : "desktop" }).map(({ title, detail }) => ({ title, detail })),
      photos: [...document.images].filter((i) => i.naturalWidth > 0 && i.getBoundingClientRect().width > 60 && i.getBoundingClientRect().height > 60).length,
      words: (document.querySelector("main") || document.body).innerText.trim().length,
      product: [...document.querySelectorAll('main a[href*="/products/"], main a[href*="/books/"]')].map((a) => new URL(a.href).pathname)[0] || null,
    }));
    return { ...seen, errors: [...page.failed], shot: await page.screenshot({ fullPage: true, animations: "disabled" }) };
  };

  const jobs = list.flatMap((id) => SIZES.map((size) => [id, size])), total = jobs.length;
  let compared = 0;
  const frozen = new Set();
  await Promise.all(Array.from({ length: Number(process.env.PAGES_WORKERS || 4) }, async () => {
    const compare = await browser.newPage();
    await workThrough(jobs, ([id, [tag]]) => `${id} on a ${tag}`, async (job) => {
      const [id, [tag, width, height]] = job;
      const [a, b] = await Promise.all(sites.map((s) => (s === sites[0] && !known.has(id) ? Promise.reject(new Error("new")) : open(s, id, width, height)).catch((e) => { if (e instanceof Frozen) throw e; return { error: e }; })));
      if (b.error) { worse.push(`${id} on a ${tag}: it doesn't open: ${String(b.error.message).split("\n")[0]}`); await a.context?.().close(); return; }
      if (a.error) { unread.push(`${id} on a ${tag}: new, nothing to compare with`); await b.context().close(); return; }
      let product = null;
      for (const [name, fixed] of PAGES) {
        const to = fixed ?? product; if (!to) continue;
        let [was, now] = await Promise.all([look(a, to), look(b, to)]);
        if (name === "shop") product = now.product && now.product === was.product ? now.product : null;
        compared++;
        // A hard-to-read word is not new when the same two colours were already hard to read there: only the words changed.
        const colours = (f) => f.detail?.match(/#\w+ text on #\w+/)?.[0];
        const marks = (f) => [f.title, colours(f)].filter(Boolean);
        const where = `${id}, ${name} on a ${tag}`, had = new Set(was.findings.flatMap(marks));
        const worseNow = () => [...now.findings.filter((f) => !marks(f).some((m) => had.has(m))).map((f) => f.title), ...now.errors.filter((e) => !was.errors.includes(e)).map((e) => `page error: ${e}`),
          ...(was.photos > 1 && now.photos < was.photos / 2 ? [`${was.photos} photos became ${now.photos}`] : []), ...(was.words > 80 && now.words < was.words / 2 ? ["half its words are gone"] : [])];
        // Looked at again before anything is said: a photo or a word can be late once.
        const same = () => Buffer.compare(was.shot, now.shot) === 0;
        for (let again = 0; again < 2 && (!same() || worseNow().length); again++) {
          [was, now] = await Promise.all([look(a, to), look(b, to)]); for (const m of was.findings.flatMap(marks)) had.add(m);
        }
        worse.push(...worseNow().map((x) => `${where}: ${x}`));
        if (same()) continue;
        // How much of the page looks different, ignoring what the eye can't see; and the two side by side.
        const { part, both } = await compare.evaluate(async ([x, y]) => {
          const load = async (d) => createImageBitmap(await (await fetch(`data:image/png;base64,${d}`)).blob());
          const [p, q] = [await load(x), await load(y)], w = Math.max(p.width, q.width), h = Math.max(p.height, q.height);
          const pixels = (img) => { const c = new OffscreenCanvas(w, h), g = c.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0); return g.getImageData(0, 0, w, h).data; };
          const [m, n] = [pixels(p), pixels(q)]; let off = 0;
          for (let i = 0; i < m.length; i += 4) if (Math.abs(m[i] - n[i]) + Math.abs(m[i + 1] - n[i + 1]) + Math.abs(m[i + 2] - n[i + 2]) > 48) off++;
          const c = new OffscreenCanvas(w * 2 + 40, h), g = c.getContext("2d"); g.fillStyle = "#d33"; g.fillRect(0, 0, c.width, h); g.drawImage(p, 0, 0); g.drawImage(q, w + 40, 0);
          const small = new OffscreenCanvas(Math.round(c.width / 2), Math.round(h / 2)); small.getContext("2d").drawImage(c, 0, 0, small.width, small.height);
          const bytes = new Uint8Array(await (await small.convertToBlob({ type: "image/jpeg", quality: 0.8 })).arrayBuffer()); let s = ""; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
          return { part: off / (w * h), both: btoa(s) };
        }, [was.shot.toString("base64"), now.shot.toString("base64")]);
        if (part < 0.0005) continue;
        fs.writeFileSync(path.join(out, `${id}-${name}-${tag}.jpg`), Buffer.from(both, "base64"));
        different.push(`${where}: ${part < 0.01 ? "under 1" : Math.round(part * 100)}% looks different`);
      }
      await a.context().close(); await b.context().close();
    }, frozen);
    await compare.close();
  }));
  if (!compared && !unread.length) worse.push(`nothing was compared (${total} websites asked for)`);
  const say = [`Every website before and after: ${compared} pages compared.`,
    different.length ? `\n${different.length} look different (before on the left, after on the right, in ${out}):\n${[...new Set(different)].sort().map((x) => `- ${x}`).join("\n")}` : "\nEvery page looks the same.",
    unread.length ? `\n${unread.join("\n")}` : "", worse.length ? `\n${worse.length} got worse for shoppers:\n${[...new Set(worse)].sort().map((x) => `- ${x}`).join("\n")}` : ""].filter(Boolean).join("\n");
  console.log(say);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${say}\n`);
} finally {
  await browser?.close().catch(() => {}); for (const s of sites) s.close();
  git("worktree", "remove", "--force", old);
  fs.rmSync(work, { recursive: true, force: true });
}
process.exit(worse.length ? 1 : 0);
