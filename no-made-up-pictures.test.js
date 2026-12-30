// Colophon's own screens use its flat bento drawings, never a made-up "photo" (Julian, 23 and 24 December 2026).
// Website starters and sample shops use real photographs. This stops a picture file slipping in anywhere else, and stops
// a screen or a test shop pointing at the older starters' generated pictures (apps/shop/public/starters/README.md).
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import { testShopDocs } from "./setup/test-catalogue.js";
import { testStudioDocs } from "./setup/test-studio-data.js";

const PICTURE_PLACES = [
  "apps/shop/public/starters/", // real photographs, plus the older starters kept for shops still showing them
  "apps/shop/public/samples/", // each file has its licence in LICENSE.md; drawn/ is our own
  "apps/shop/public/card-art/", // the shop card's own flat drawings and letters, as files because Google Wallet takes no svg
  "waitlist/pictures/", // pictures of real Colophon screens
  "site/mail/", "site/share.png", // email icons, and the card shown when Colophon is shared
  "apps/shop/docs/", // screenshots in the notes
  "apps/shop/src/imports/", "apps/stockroom/src/assets/", "apps/stockroom/android/store/", "apps/shop/scripts/favicon/", // came with the first copies
];
const APP_ICON = /(^|\/)(admin-icon|android-icon|app-icon|apple-touch-icon|favicon|icon|logo|maskable-icon|pwa)[a-z0-9-]*\.png$/;
const GENERATED = /\/starters\/(aurel|slow-season|catalogue|gallery|warehouse|larder|commission|salon|workshop|halden-row|kilnforth|tarnfell)\//;

const listed = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { encoding: "utf8", maxBuffer: 2 ** 26 })
  .split("\n").filter((file) => file && existsSync(file));

test("picture files live only where real photographs, screenshots and icons belong", () => {
  const strays = listed.filter((file) => /\.(png|jpe?g|webp|gif|avif)$/i.test(file)
    && !APP_ICON.test(file) && !PICTURE_PLACES.some((place) => file.startsWith(place)));
  assert.deepEqual(strays, [], "draw it with Colophon's flat blocks instead (riso/tileArt.tsx, riso/goodsArt.tsx, or an inline svg in the --cl-art colours)");
});

test("no screen, sample or test shop shows an older starter's generated pictures", () => {
  const code = listed.filter((file) => /\.(jsx?|mjs|tsx?|css|html)$/.test(file) && !/\.test\.[jt]sx?$/.test(file));
  assert.ok(code.length > 500, "found the code");
  assert.deepEqual(code.filter((file) => GENERATED.test(readFileSync(file, "utf8"))), []);
});

test("the test shops' pictures are our drawings or licensed photographs, and each one exists", () => {
  const words = JSON.stringify([testShopDocs("general"), testShopDocs("books"), testStudioDocs()]);
  const pictures = [...words.matchAll(/https:\/\/[^"]+\.(?:webp|png|jpe?g)/g)].map(([url]) => new URL(url).pathname);
  assert.ok(pictures.length >= 10, `only ${pictures.length} pictures`);
  for (const picture of pictures) {
    assert.match(picture, /^\/samples\//);
    assert.ok(existsSync(`apps/shop/public${picture}`), picture);
  }
});
