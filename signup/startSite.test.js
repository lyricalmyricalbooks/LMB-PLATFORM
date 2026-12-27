import test from "node:test";
import assert from "node:assert/strict";
import { STARTERS } from "../control-room/starterSites.js";
import { KINDS, SECOND } from "./kinds.js";
import { ANY, FITS, siteFor } from "./startSite.js";

const all = [...new Set([...Object.values(FITS), ...Object.values(ANY)].flat())];

test("every pick has a website that suits it, and each named one is real", () => {
  assert.deepEqual(Object.keys(FITS).sort(), [...KINDS.map((k) => k.id), ...Object.keys(SECOND)].sort());
  for (const id of all) assert.ok(STARTERS.some((s) => s.id === id), id);
});

test("the side a shop leads with decides, and only an offered website is given", () => {
  assert.equal(siteFor(["home"], all), "starter-homeware");
  assert.equal(siteFor(["beauty", "home"], all), "starter-salon");
  assert.equal(siteFor(["beauty", "home", "food"], all), "starter-homeware");
  assert.equal(siteFor([], all), ANY.products[0]);
  assert.equal(siteFor(["home"], ["aurel-editorial"]), "aurel-editorial");
  assert.equal(siteFor(["home"], ["another-one"]), "another-one");
  assert.equal(siteFor(["home"], []), "");
});
