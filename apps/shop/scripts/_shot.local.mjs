import { chromium } from "playwright";
const [,, outDir, size, ...pages] = process.argv;
const base = "http://localhost:5199";
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args:["--no-sandbox"] });
const ctx = size === "phone"
  ? await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 })
  : await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
for (const hash of pages) {
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("ERR", hash, e.message));
  await page.route("**/*", (r) => { const u = r.request().url(); return u.startsWith(base) || u.startsWith("data:") || u.startsWith("blob:") ? r.continue() : r.abort(); });
  await page.goto(`${base}/admin-fixture.html?page=${encodeURIComponent(hash)}`);
  await page.waitForTimeout(4000);
  await page.screenshot({ path: `${outDir}/${hash.replace(/\//g, "_")}-${size}.png`, fullPage: process.env.FULL === "1" });
  await page.close();
}
await browser.close();
