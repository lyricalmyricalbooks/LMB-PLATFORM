// Draws the PNG copies of Colophon's drawings that emails use (artwork.js), into site/mail/. Run it after adding a
// drawing: node control-room/artwork.make.mjs. It never removes one, because emails already sent point at them.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { ARTWORK, TINTS, artFile, artSvg } from "./artwork.js";

const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 160, height: 120 }, deviceScaleFactor: 2 });
for (const { id } of ARTWORK) {
  for (const tint of Object.keys(TINTS)) {
    await page.setContent(`<style>body{margin:0}svg{display:block}</style>${artSvg(id, tint)}`);
    await page.screenshot({ path: fileURLToPath(new URL(`../site/mail/${artFile(id, tint)}`, import.meta.url)), omitBackground: true });
  }
}
await browser.close();
console.log(`${ARTWORK.length} drawings in ${Object.keys(TINTS).length} colours`);
