import { test } from "node:test";
import assert from "node:assert/strict";
import { readOldCollections } from "./oldCollections.js";

test("each collection comes with its products, and the ones that hold everything or nothing are left out", async () => {
  const site = {
    "https://moth.example/collections.json?limit=250": { collections: [
      { handle: "all", title: "All", products_count: 9 }, { handle: "Zines", title: "Zines &amp; comics", description: "<p>Small runs</p>", image: { src: "//cdn.example/z.jpg" }, products_count: 2 },
      { handle: "empty", title: "Empty", products_count: 0 }, { handle: "gone", title: "Gone" }, { handle: "../x", title: "Odd" }] },
    "https://moth.example/collections/Zines/products.json?limit=250&page=1": { products: [{ handle: "Fern" }, { handle: "moth" }, { handle: "moth" }] },
  };
  const out = await readOldCollections("moth.example", { getJson: async (url) => site[url] ?? null });
  assert.deepEqual(out, { ok: true, host: "moth.example", more: true, collections: [{ name: "Zines & comics", slug: "zines", description: "Small runs", photo: "https://cdn.example/z.jpg", oldPath: "/collections/Zines", products: ["/products/fern", "/products/moth"] }] });
});

test("a shop with no such list answers an empty one", async () => {
  assert.deepEqual((await readOldCollections("moth.example", { getJson: async () => null })).collections, []);
  assert.deepEqual((await readOldCollections("moth.example", { getJson: async () => { throw new Error("down"); } })).collections, []);
});
