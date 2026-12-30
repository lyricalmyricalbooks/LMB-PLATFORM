// A shop's name and the language Colophon writes to it in (shopBasics.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { platformWorld } from "../walkthrough/world.js";
import { cleanShopName } from "./shopBasics.js";

const START = "2026-12-30T12:00:00.000Z";
const claims = (email, uid = email) => ({ uid, email, email_verified: true, auth_time: Math.floor(Date.parse(START) / 1000), firebase: { sign_in_provider: "google.com" } });
const admin = claims("admin@example.com");

async function world({ plan = false } = {}) {
  const w = platformWorld({ start: START });
  await w.registry.createShop("moth", { shopId: "moth", pressName: "Moht Press", ownerEmail: "ana@example.com", status: "live", website: { starter: "a" } });
  if (plan) await w.billing.startTrial({ account: { accountId: "ana", email: "ana@example.com" }, shopId: "moth", pressName: "Moht Press" });
  w.save = (body, who = admin) => w.ask(who, "POST", "/api/control/shop-basics", { shopId: "moth", ...body });
  return w;
}

test("a name is put right in the control room, on the plan and in the shop's record, once", async () => {
  const w = await world({ plan: true });
  await w.stores.signups.set("moth", { shopId: "moth", pressName: "Moht Press", ownerEmail: "ana@example.com" });
  const first = await w.save({ name: "  Moth   Press " });
  assert.equal(first.status, 200);
  assert.deepEqual([first.body.name, first.body.changed], ["Moth Press", true]);
  assert.equal((await w.save({ name: "Moth Press" })).body.changed, false);
  assert.equal((await w.registry.getShop("moth")).pressName, "Moth Press");
  assert.equal((await w.subscriptions.get("moth")).pressName, "Moth Press");
  assert.equal((await w.stores.signups.get("moth")).pressName, "Moth Press");
});

test("the language goes on the plan when there is one, and on the shop when there isn't", async () => {
  const paying = await world({ plan: true });
  await paying.save({ language: "fr" });
  assert.equal((await paying.subscriptions.get("moth")).language, "fr");
  assert.equal((await paying.registry.getShop("moth")).pressName, "Moht Press");
  const free = await world();
  await free.save({ language: "fr" });
  assert.equal((await free.registry.getShop("moth")).language, "fr");
  await free.save({ language: "auto" });
  assert.equal((await free.registry.getShop("moth")).language, null);
});

test("what can't be a name or a language is refused, and so is anybody but the owner", async () => {
  const w = await world();
  for (const bad of [{ name: "  " }, { name: "<>" }, { name: "a".repeat(81) }, { name: 5 }, { language: "de" }]) assert.equal((await w.save(bad)).status, 400);
  assert.equal((await w.save({ shopId: "nobody", name: "X" })).status, 404);
  assert.ok([401, 403].includes((await w.save({ name: "X" }, claims("ana@example.com"))).status));
  await w.registry.updateShop("moth", { status: "closed" });
  assert.equal((await w.save({ name: "X" })).status, 409);
  await w.registry.updateShop("moth", { status: "live" });
  await w.stores.signups.set("moth", { shopId: "moth", pressName: "Moht Press", status: "making", done: ["project"] });
  assert.equal((await w.save({ name: "Moth Press" })).status, 409, "the shop maker is writing that record now");
  assert.equal((await w.registry.getShop("moth")).pressName, "Moht Press");
  assert.equal(cleanShopName('Moth\n"Press" <b>'), "Moth Press b");
});
