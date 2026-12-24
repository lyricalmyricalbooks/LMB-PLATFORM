// Keeps the folder map in README.md honest: every listed folder exists and explains itself.
import { publicPages } from "./site/pages/index.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";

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

test("a test that asks a real AI never starts by itself (it costs real money)", () => {
  const paid = readdirSync(".github/workflows")
    .map((name) => ({ name, text: readFileSync(`.github/workflows/${name}`, "utf8") }))
    .filter(({ text }) => /scripts\/(ask|site)-test\.mjs/.test(text));
  assert.ok(paid.length >= 2, "found the Helper's two tests");
  for (const { name, text } of paid) {
    const starts = [...text.split(/^on:\n/m)[1].split(/^\S/m)[0].matchAll(/^ {2}(\w+):/gm)].map((m) => m[1]);
    assert.deepEqual(starts, ["workflow_dispatch"], `${name} may only be started by hand`);
  }
});
