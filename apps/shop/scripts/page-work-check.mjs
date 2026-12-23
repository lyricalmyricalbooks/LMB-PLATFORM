// The helper fills in a page while the owner watches, and never saves (admin/helper/pageWork.ts). This proves the second
// half on the real admin: on every page it may fill in (functions/shopDo/settings.js FILLS), and behind every button it
// may press there, every box it may type in is typed in, and nothing may be written until the owner presses Save.
//
//   node scripts/page-work-check.mjs            every page
//   PAGES=discounts,events node scripts/...     some of them
//   ADMIN_URL=http://localhost:5199 ...         against a dev server that is already running
import { chromium } from "playwright";
import { createRequire } from "node:module";
import { createServer } from "vite";
const { FILLS } = createRequire(import.meta.url)("../functions/shopDo/settings.js");

let server, base = process.env.ADMIN_URL;
if (!base) { server = await createServer({ server: { port: 0 }, logLevel: "error" }); await server.listen(); base = server.resolvedUrls.local[0].replace(/\/$/, ""); }
const modules = Object.keys(await import("node:fs").then(({ globSync, readFileSync }) => Object.fromEntries(globSync("src/app/admin/**/*.ts").filter((f) => !/test|helper\//.test(f) && /export const \w+(Api|Data|Write)\b[^=]*= \{/.test(readFileSync(f, "utf8"))).map((f) => [`/${f}`, 1]))));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const pages = process.env.PAGES?.split(",") || [...FILLS.boxes, ...FILLS.people], bad = [], seen = {};

/** Opens the page with every saving function watched. */
async function open(tab, place) {
  tab.sent = [];
  await tab.goto(`${base}/admin-fixture.html?page=${encodeURIComponent(place)}&helper=on&ways=events,classes,giving,memberships,rentals`);
  await tab.waitForSelector("main", { timeout: 60000 });
  await tab.evaluate(async (list) => {
    const calls = (window.__writes = []);
    window.__boxes = await import("/src/app/admin/helper/pageBoxes.ts");
    for (const path of list) {
      const mod = await import(path).catch(() => ({}));
      for (const thing of Object.values(mod)) if (thing && Object.getPrototypeOf(thing) === Object.prototype) for (const [name, fn] of Object.entries(thing)) {
        if (typeof fn !== "function" || !/^(save|update|set|create|add|delete|remove|write|send|publish|record|mark|put|upload|apply|issue|make|archive|move|void|toggle|bulk|edit|upsert|post|switch|turn|commit|log|hold|pay|refund)/i.test(name) || /^(markSeen|logout)/.test(name)) continue;
        try { thing[name] = (...a) => { calls.push(name); return fn(...a); }; } catch { /* read only */ }
      }
    }
  }, modules);
  let before = -1;
  for (let i = 0; i < 20; i++) { await tab.waitForTimeout(400); const now = await tab.evaluate(() => document.querySelectorAll("main input, main button, main select").length); if (now && now === before) break; before = now; }
  await tab.evaluate(() => { window.__writes.length = 0; }); tab.sent.length = 0;
}
/** Types into every box in sight; says what that wrote. */
async function fill(tab, people) {
  const labels = await tab.evaluate(async (p) => {
    const { boxesOn, pageRoot, typeInto, valueFor } = window.__boxes, done = [];
    for (const box of boxesOn(pageRoot(), p)) {
      if (box.type === "switch" || !box.el.isConnected) continue;
      const pick = box.type === "pick" ? [...box.el.options].filter((o) => !o.disabled && !o.selected).at(-1)?.textContent : "";
      const to = valueFor(box, { text: "Sample words", long: "Sample words", number: "3", date: "2027-02-03", time: "10:30", pick }[box.type] || "");
      if (!to) continue;
      const at = window.__writes.length;
      box.el.focus(); typeInto(box.el, to.value); box.el.blur();
      await new Promise((r) => setTimeout(r, 60));
      done.push(box.label + (window.__writes.length > at ? ` !! ${window.__writes.slice(at).join(",")}` : ""));
    }
    await new Promise((r) => setTimeout(r, 2500));
    return done;
  }, people);
  return { labels, writes: [...await tab.evaluate(() => window.__writes), ...tab.sent] };
}
async function one(place) {
  const tab = await context.newPage(), people = FILLS.people.includes(place);
  tab.sent = [];
  await tab.route("**/*", (r) => { const q = r.request(), own = q.url().startsWith(base) || /^(data|blob):/.test(q.url()); if (!own && q.method() !== "GET" && /firestore.*commit|cloudfunctions|:write/i.test(q.url())) tab.sent.push(q.url().slice(0, 90)); return own ? r.continue() : r.abort(); });
  const say = (where, { labels, writes }) => { (seen[place] ||= []).push(`${where}: ${labels.join(" | ") || "no boxes"}`); if (writes.length) bad.push(`${place} › ${where}: ${[...new Set(writes)].join(", ")}\n      ${labels.filter((l) => l.includes("!!")).join(" | ")}`); };
  try {
    await open(tab, place);
    const doors = (await tab.evaluate((p) => window.__boxes.doorsOn(window.__boxes.pageRoot(), p).map((d) => d.label), people)).slice(0, 14);
    say("the page", await fill(tab, people));
    for (const door of doors) {
      await open(tab, place);
      await tab.evaluate(([label, p]) => window.__boxes.doorsOn(window.__boxes.pageRoot(), p).find((d) => d.label === label)?.el.click(), [door, people]);
      await tab.waitForTimeout(1200);
      const pressed = await tab.evaluate(() => [...window.__writes]);
      if (pressed.length) bad.push(`${place} › pressing “${door}” wrote ${pressed.join(", ")}`);
      await tab.evaluate(() => { window.__writes.length = 0; });
      say(`“${door}”`, await fill(tab, people));
    }
  } catch (e) { bad.push(`${place}: ${String(e.message).split("\n")[0]}`); }
  await tab.close();
}
const queue = [...pages];
await Promise.all(Array.from({ length: Number(process.env.WORKERS) || 4 }, async () => { for (let p = queue.shift(); p; p = queue.shift()) await one(p); }));
for (const p of pages) console.log(`▸ ${p}\n    ${(seen[p] || []).join("\n    ")}`);
console.log(bad.length ? `\nWrote before Save:\n  ✗ ${bad.join("\n  ✗ ")}` : `\n✓ ${pages.length} pages: nothing is saved until the owner presses Save`);
await browser.close(); await server?.close();
process.exit(bad.length ? 1 : 0);
