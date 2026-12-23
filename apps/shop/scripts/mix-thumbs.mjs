// The two pictures on Online store's Mix your own card: two websites the maker really makes, taken from the admin
// fixture's homeware shop. Run with the dev server on 5173: node scripts/mix-thumbs.mjs
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";

const base = process.env.BASE || "http://localhost:5173";
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
await page.goto(`${base}/admin-fixture.html?page=design&mix=1&draft=0`);
await page.getByRole("button", { name: "Start mixing" }).click({ timeout: 60000 });
await page.locator('.rp-mix-shot[data-ready] iframe').nth(2).waitFor({ timeout: 60000 });
await page.waitForTimeout(8000);
for (const [name, label] of [["four", "Four photos"], ["beside", "Side by side"]]) {
  const shot = page.getByTestId("mix-card").filter({ hasText: label }).locator(".rp-mix-shot");
  const box = await shot.boundingBox();
  await page.screenshot({ path: `/tmp/mix-${name}.png`, clip: { x: box.x, y: box.y, width: box.width, height: box.width * 10 / 9 } });
  execFileSync("python3", ["-c", `from PIL import Image; Image.open('/tmp/mix-${name}.png').convert('RGB').resize((432,480), Image.LANCZOS).save('public/starters/thumbs/mix-${name}.jpg', quality=84)`]);
  rmSync(`/tmp/mix-${name}.png`);
}
await browser.close();
