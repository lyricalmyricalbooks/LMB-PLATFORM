import assert from "node:assert/strict";
import { test } from "node:test";
import { fakeRegistry } from "../../setup/fakes.js";
import { createSitePictures } from "../../control-room/sitePictures.js";
import { changeWords } from "../../control-room/ui/websiteUi.js";
import { CHANGED_BY, differs, forgetSitePictures, keepSitePictures, KEPT } from "./sitePictures.js";

const jpeg = (words) => `data:image/jpeg;base64,${Buffer.from(words).toString("base64")}`;
const sign = (light) => light.toString(16).padStart(2, "0").repeat(160);
const pictures = (light) => ({ home: jpeg(`home ${light}`), phone: jpeg(`phone ${light}`), small: jpeg(`small ${light}`), sign: sign(light) });
const at = (day, hour = 9) => new Date(Date.UTC(2026, 10, day, hour)).toISOString();
const room = async () => {
  const registry = fakeRegistry();
  await registry.createShop("kestrel", { shopId: "kestrel", pressName: "Kestrel" });
  const row = async () => registry.getShop("kestrel");
  const keep = async (light, when) => keepSitePictures({ registry, row: await row(), pictures: pictures(light), at: when });
  return { registry, row, keep };
};

test("a new design keeps the one before it, and nearly the same picture takes its place", async () => {
  const { registry, row, keep } = await room();
  const first = await keep(200, at(1));
  await keep(200 - CHANGED_BY + 1, at(2)); // one more product on the page
  assert.deepEqual((await row()).sitePictures.past, []);
  assert.equal(await registry.readPicture("kestrel", first.kept), null);
  await keep(40, at(3));
  const kept = (await row()).sitePictures;
  assert.equal(kept.past.length, 1);
  assert.equal((await registry.readPicture("kestrel", `${kept.past[0].id}-small`)).src, jpeg(`small ${200 - CHANGED_BY + 1}`));
});

test("only so many are kept, and a second run at the same moment changes nothing", async () => {
  const { registry, row, keep } = await room();
  for (let i = 0; i < KEPT + 3; i += 1) await keep(i % 2 ? 20 : 220, at(1, i));
  const kept = (await row()).sitePictures;
  assert.equal(kept.past.length, KEPT - 1);
  assert.equal(await registry.readPicture("kestrel", at(1, 0).replace(/[^0-9]/g, "").slice(0, 14)), null);
  await keep(220, kept.at);
  assert.equal((await row()).sitePictures.past.length, KEPT - 1);
});

test("a picture that can't be kept never stops the shop's pages", async () => {
  const lines = [];
  const broken = { savePicture: async () => { throw new Error("full"); }, getShop: async () => null };
  assert.equal(await keepSitePictures({ registry: broken, row: { shopId: "kestrel" }, pictures: pictures(9), print: (line) => lines.push(line) }), null);
  assert.match(lines[0], /pages are out all the same/);
  assert.equal(await keepSitePictures({ registry: broken, row: { shopId: "kestrel" }, pictures: { ...pictures(9), home: "https://elsewhere.example/x.jpg" } }), null);
  assert.equal(differs("", sign(1)), Infinity);
});

test("the control room gets only what it doesn't have, admins only, and a deleted shop's pictures go", async () => {
  const { registry, row, keep } = await room();
  await keep(200, at(1));
  await keep(40, at(3));
  const claims = { uid: "uid-owner", email: "owner@example.com", email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: Date.parse(at(3)) / 1000 };
  const site = createSitePictures({ admins: ["owner@example.com"], registry, now: () => new Date(at(3)) });
  const { pictures: all, now } = await site.newest(claims);
  assert.equal(all[0].src, jpeg("small 40"));
  assert.deepEqual((await site.newest(claims, { have: now })).pictures, []);
  const past = await site.past(claims, { shopId: "kestrel" });
  assert.equal(past.home, jpeg("home 40"));
  assert.equal(past.past.length, 2);
  assert.equal((await site.past(claims, { shopId: "kestrel", id: past.past[1].id })).home, jpeg("home 200"));
  await assert.rejects(site.past(claims, { shopId: "kestrel", id: "20200101000000" }), /isn't kept/);
  await assert.rejects(site.newest({ ...claims, email: "someone@example.com" }));
  await forgetSitePictures({ registry, row: await row() });
  assert.equal(await registry.readPicture("kestrel", past.id), null);
  assert.equal((await row()).sitePictures, null);
});

test("what changed is said in plain words", () => {
  assert.equal(changeWords({ website: { starter: "a", style: "x" } }, null), "The first one kept");
  assert.equal(changeWords({ website: { starter: "b" } }, { website: { starter: "a" } }), "Changed its website");
  assert.equal(changeWords({ website: { starter: "a", style: "y" } }, { website: { starter: "a", style: "x" } }), "New colours");
  assert.equal(changeWords({}, {}), "New front page");
});
