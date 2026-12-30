// Retakes the public website's pictures of every website to pick from: the same sample shops people open with "Look around".
// Run it after a starter's look changes and is live, then look at each picture before committing.
//
//   node site/website-pictures.js                                    all of them, from the live sample shops
//   node site/website-pictures.js starter-larder,juniper-catalogue   only these
//   DEMO=http://localhost:5310 node site/website-pictures.js         from another copy of the site
//
// Needs Playwright (npm install --no-save playwright). Writes waitlist/pictures/website-<id>.webp (1500 by 1055), and
// website-<id>-phone.webp (640 by 1477) for the ones shown on a phone.
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { STARTERS } from "../control-room/starterSites.js";
import { ON_A_PHONE } from "./pages/websiteList.js";

const site = process.env.DEMO || "https://lmb-platform-prod.web.app";
const only = (process.argv[2] || "").split(",").filter(Boolean);
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const press = await browser.newPage();

/** A PNG made into a WebP of exactly this size, by the browser. */
const webp = async (png, width, height) => Buffer.from(await press.evaluate(async ([data, w, h]) => {
  const image = new Image();
  image.src = `data:image/png;base64,${data}`;
  await image.decode();
  const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const pen = canvas.getContext("2d");
  pen.imageSmoothingQuality = "high";
  pen.drawImage(image, 0, 0, w, h);
  // A lighter copy when a busy photo would make the page slow to load.
  for (let quality = 0.8; ; quality -= 0.1) {
    const data64 = canvas.toDataURL("image/webp", quality).split(",")[1];
    if (data64.length * 0.75 < 125000 || quality < 0.45) return data64;
  }
}, [png.toString("base64"), width, height]), "base64");

async function take(id, style, { suffix, view, width, height }) {
  const page = await browser.newPage({ viewport: view, deviceScaleFactor: 2, reducedMotion: "reduce" });
  await page.goto(`${site}/demo/?starter=${id}&style=${style}&frame=1`);
  await page.waitForSelector("[data-fm-store] section", { timeout: 60000 });
  await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  await page.mouse.move(view.width / 2, view.height - 20); // off the shop's name, which changes colour under the mouse
  await page.waitForTimeout(1500);
  const file = await webp(await page.screenshot(), width, height);
  writeFileSync(new URL(`../waitlist/pictures/website-${id}${suffix}.webp`, import.meta.url), file);
  console.log(`website-${id}${suffix}.webp  ${Math.round(file.length / 1024)} KB`);
  await page.close();
}

for (const { id, styles } of STARTERS.filter((s) => !only.length || only.includes(s.id))) {
  await take(id, styles[0].id, { suffix: "", view: { width: 1440, height: 1013 }, width: 1500, height: 1055 });
  if (ON_A_PHONE.includes(id)) await take(id, styles[0].id, { suffix: "-phone", view: { width: 390, height: 900 }, width: 640, height: 1477 });
}
await browser.close();
