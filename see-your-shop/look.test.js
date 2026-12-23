import { publicPages } from "../site/pages/index.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LOOK_DAYS, LOOK_KEY, cleanLook, forgetLook, guessCatalogue, lookPreview, orderedStarters, readLook, saveLook, typedAddress } from "./look.js";

const memory = () => { const m = new Map(); return { setItem: (k, v) => m.set(k, String(v)), getItem: (k) => m.get(k) ?? null, removeItem: (k) => m.delete(k) }; };
const LOOK = { name: "Hollow & Pine", address: "hollowandpine.example", count: 2, products: [{ title: "Oak chair", price: 420, photos: ["https://hollowandpine.example/a.jpg", "javascript:alert(1)", "http://plain.example/b.jpg"] }, { title: "" }] };

test("the shop is kept for 30 days, only safe pictures, and forgotten when asked", () => {
  const s = memory();
  assert.equal(saveLook(s, LOOK, 1000), true);
  const back = readLook(s, 1000 + (LOOK_DAYS - 1) * 86_400_000);
  assert.deepEqual(back.products.map((p) => p.photos), [["https://hollowandpine.example/a.jpg"]]);
  assert.equal(readLook(s, 1000 + (LOOK_DAYS + 1) * 86_400_000), null);
  forgetLook(s);
  assert.equal(readLook(s, 1000), null);
  assert.equal(saveLook(null, LOOK), false, "blocked storage says so");
  assert.equal(cleanLook({ name: "<b></b>" })?.name.includes("<"), false);
  assert.equal(cleanLook({ name: " " }), null);
});

test("the preview reads the same key", () => {
  assert.ok(readFileSync(new URL("../apps/shop/src/demoShop/ownShop.ts", import.meta.url), "utf8").includes(`LOOK_KEY = "${LOOK_KEY}"`));
});

test("typed addresses are tidied, and anything else is refused", () => {
  assert.equal(typedAddress(" https://Shop.com/ "), "Shop.com");
  assert.equal(typedAddress("shop.com/store?x=1"), "shop.com/store?x=1");
  for (const bad of ["", "my shop", "shop", "owner@example.com", "javascript:alert(1)", "http://"]) assert.equal(typedAddress(bad), "", bad);
});

test("the websites that suit come first and none is lost", () => {
  const all = ["starter-larder", "aurel-editorial", "starter-gallery", "juniper-catalogue", "starter-warehouse"].map((id) => ({ id }));
  assert.deepEqual(orderedStarters(all, "books").slice(0, 3).map((s) => s.id), ["juniper-catalogue", "aurel-editorial", "starter-gallery"]);
  assert.equal(orderedStarters(all, "food")[0].id, "starter-larder");
  assert.equal(orderedStarters(all, "").length, all.length);
  assert.equal(guessCatalogue([{ type: "Poetry", title: "Moths" }, { type: "", title: "A novel" }]), "books");
  assert.equal(guessCatalogue([{ type: "Chairs", title: "Oak chair" }]), "");
  assert.equal(lookPreview({ starter: "starter-gallery", style: "linen", country: "US", french: true }), "/demo/?own=1&embed=1&starter=starter-gallery&style=linen&country=US&lang=fr");
});

test("the Websites pages hand the address over after the #, never in the address's query", () => {
  const pages = publicPages();
  for (const file of ["/waitlist/websites.html", "/fr/websites/index.html"]) {
    assert.match(pages[file], /<form class="fld" id="see"/, file);
    assert.match(pages[file], /src="\/waitlist\/seeShop\.js"/, file);
  }
  assert.match(readFileSync(new URL("../waitlist/seeShop.js", import.meta.url), "utf8"), /#a=\$\{encodeURIComponent\(address\)\}/);
});
