import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { PICTURES, pictureOf, initialOf, tintOf } from "./shopPicture.js";
import { STARTERS } from "./starterSites.js";

test("every starter and every style has a picture and a colour, its own style first", () => {
  assert.deepEqual(Object.keys(PICTURES).sort(), STARTERS.map((s) => s.id).sort());
  for (const starter of STARTERS) {
    assert.deepEqual(Object.keys(PICTURES[starter.id]).sort(), starter.styles.map((s) => s.id).sort(), starter.id);
    assert.equal(Object.keys(PICTURES[starter.id])[0], starter.styles[0].id, starter.id);
    for (const { id } of starter.styles) {
      assert.match(PICTURES[starter.id][id], /^#[0-9a-f]{6}$/);
      assert.ok(existsSync(new URL(`../apps/shop/public/starters/thumbs/${starter.id}-${id}.webp`, import.meta.url)), `${starter.id}-${id}`);
    }
  }
});

test("a shop's picture: its starter in its style, the starter's own style when none is kept, none for another look", () => {
  assert.deepEqual(pictureOf({ starter: "aurel-editorial", style: "night" }), { src: "/control/pictures/aurel-editorial-night.webp", paper: "#141311", ink: "#ffffff" });
  assert.equal(pictureOf({ starter: "aurel-editorial", style: null }).src, "/control/pictures/aurel-editorial-cobalt.webp");
  assert.equal(pictureOf({ starter: "aurel-editorial", style: "constructor" }).src, "/control/pictures/aurel-editorial-cobalt.webp");
  for (const website of [null, undefined, {}, { starter: "my-own" }, { starter: "constructor" }]) assert.equal(pictureOf(website), null);
});

test("a plain tile: the name's own first letter and a colour that stays the same", () => {
  assert.equal(initialOf("The Paper Bird"), "P");
  assert.equal(initialOf("éditions du quai"), "É");
  assert.equal(initialOf(""), "?");
  assert.equal(tintOf("Moth Press"), tintOf("Moth Press"));
});
