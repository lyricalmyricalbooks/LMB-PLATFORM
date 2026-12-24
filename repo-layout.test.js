// Keeps the folder map in README.md honest: every listed folder exists and explains itself.
import { publicPages } from "./site/pages/index.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const readme = readFileSync("README.md", "utf8");
const folders = [...readme.matchAll(/^\| `([^`]+)\/` \|/gm)].map((m) => m[1]);

test("README lists the platform folders", () => {
  assert.ok(folders.length >= 7, `found ${folders.length}`);
});

for (const folder of folders) {
  test(`${folder} has a README or is docs`, () => {
    const file = folder === "docs" ? "docs/decisions.md" : `${folder}/README.md`;
    assert.ok(existsSync(file), `${file} is missing`);
  });
}

test("the public website never names a rival platform", () => {
  const page = Object.values(publicPages({ helper: true, demo: true })).join(" ").toLowerCase();
  for (const rival of ["big cartel", "bigcartel", "shopify", "squarespace", "etsy", "wix", "woocommerce"]) {
    assert.ok(!page.includes(rival), `the public website names ${rival}`);
  }
});
