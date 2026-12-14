import test from "node:test";
import assert from "node:assert/strict";
import { STARTERS } from "../control-room/starterSites.js";
import { suggested, previewPath } from "./gallery.js";

test("each type gets three different suggestions drawn only from offered designs", () => {
  const first = (type, catalogue) => suggested(STARTERS, type, catalogue).slice(0, 3).map(s => s.id);
  const books = first("products", "books");
  const products = first("products", "clothing");
  const services = first("services", "");
  assert.equal(new Set([...books, ...products, ...services]).size, 9);
  assert.deepEqual(first("both", ""), services);
  assert.deepEqual(suggested([], "services"), []);
  assert.deepEqual(suggested([STARTERS[2]], "services"), [STARTERS[2]]);
});

test("preview passes only the selected starter, style and sample business", () => {
  const pick = { look: "starter-salon", lookStyle: "blush", name: "Private" };
  assert.equal(previewPath(pick, "both", "", "hair"), "/demo/?starter=starter-salon&style=blush&kind=both&sells=beauty");
  assert.match(previewPath(pick, "products", "books"), /sells=books$/);
});

test("only supported signup countries reach the preview", () => {
  const pick = { look: "juniper-catalogue", lookStyle: "blueprint" };
  for (const country of ["CA", "US", "", "AU"]) {
    const url = new URL(previewPath(pick, "products", "books", "", country), "https://example.org");
    assert.equal(url.searchParams.get("country"), country === "CA" || country === "US" ? country : null);
    assert.equal(url.searchParams.get("sells"), "books");
  }
});
