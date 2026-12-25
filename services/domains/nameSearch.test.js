import { test } from "node:test";
import assert from "node:assert/strict";
import { createDomainService } from "./domains.js";
import { endingOf, nameIdeas, registryClient, searchNames } from "./nameSearch.js";
import { fakeHosting, fakeSellers } from "./fakes.js";
import { fakeAuditLog, fakeRegistry } from "../../setup/fakes.js";
import { hashServiceKey } from "../email/http.js";

const answers = (table) => async (url) => ({ status: table[decodeURIComponent(url.split("/domain/")[1])] ?? 404, get ok() { return this.status === 200; } });

test("ideas: the shop's country first, then .com, and no country ending a shop elsewhere can't have", () => {
  assert.deepEqual(nameIdeas("Fern & Kiln", { country: "CA" }).slice(0, 3), ["fernandkiln.ca", "fernandkiln.com", "fernandkiln.shop"]);
  assert.ok(nameIdeas("Fern & Kiln", { country: "CA" }).includes("fernkiln.com"));
  assert.ok(nameIdeas("Fern & Kiln", { country: "US" }).every((n) => !n.endsWith(".ca")));
  assert.ok(nameIdeas("Willow", { kind: "services" }).includes("willow.studio"));
  assert.equal(nameIdeas("https://www.FernAndKiln.ca/", { country: "US" })[0], "fernandkiln.ca", "a whole address is looked up as typed");
  assert.deepEqual(nameIdeas("Crêperie d'été", {})[0], "creperiedete.com");
  assert.deepEqual(nameIdeas("!", {}), []);
  assert.equal(endingOf("moth.co.uk"), "co.uk");
});

test("a registry's answer: 404 is free, 200 is taken, and a busy or broken one is never read as free", async () => {
  const ask = (fetch, resolveNs) => registryClient({ fetch, resolveNs }).ask("moth.com");
  assert.equal(await ask(async () => ({ status: 404 })), "free");
  assert.equal(await ask(async () => ({ status: 200, ok: true })), "taken");
  assert.equal(await ask(async () => ({ status: 429 })), "unknown");
  assert.equal(await ask(async () => { throw new Error("down"); }), "unknown");
  assert.equal(await ask(async () => ({ status: 429 }), async () => ["ns1.example"]), "taken", "its servers answer, so somebody has it");
});

test("an answer is remembered for ten minutes, unless a fresh one is asked for; 'unknown' never is", async () => {
  let calls = 0, status = 429, at = 0;
  const client = registryClient({ fetch: async () => (calls += 1, { status }), now: () => at });
  await client.ask("moth.com"); status = 404;
  assert.equal(await client.ask("moth.com"), "free");
  await client.ask("moth.com");
  assert.equal(calls, 2);
  await client.ask("moth.com", { fresh: true });
  at = 700_000;
  await client.ask("moth.com");
  assert.equal(calls, 4);
});

test("the list: free names first with the price of every year, then the taken one it wanted", async () => {
  const names = await searchNames({ query: "fern and kiln", country: "CA", registries: registryClient({ fetch: answers({ "fernandkiln.com": 200 }) }) });
  assert.deepEqual(names[0], { name: "fernandkiln.ca", state: "free", yearly: 9, currency: "USD", note: "For shops in Canada" });
  assert.deepEqual(names.at(-1), { name: "fernandkiln.com", state: "taken", yearly: 11, currency: "USD", note: "" });
  assert.equal(names.filter((n) => n.note === "The one everyone knows").length, 1); // said once
  assert.ok(names.length <= 7);
});

const SHOP = "moth-press", KEY = "shop-service-key-moth-press-0123456789abcdef";
async function world(registries) {
  const registry = fakeRegistry();
  await registry.createShop(SHOP, { shopId: SHOP, projectId: SHOP, status: "live", country: "CA", serviceKeyHash: hashServiceKey(KEY) });
  let at = Date.parse("2026-12-23T12:00:00Z");
  const service = createDomainService({ registry, auditLog: fakeAuditLog(), hosting: fakeHosting(), registries, sellers: fakeSellers(), platformDomain: "platform.example", now: () => at,
    envFiles: { read: async () => null }, profileFiles: { read: async () => null }, deploy: { deployed: async () => null } });
  const call = (op, args = {}) => service.shopCall({ headers: { "X-Shop-Id": SHOP, Authorization: `Bearer ${KEY}` }, body: { op, args } });
  return { registry, service, call, later: (ms) => { at += ms; } };
}

test("a name the press is off to buy is looked for until it exists, then connecting clears it", async () => {
  const table = {};
  const t = await world(registryClient({ fetch: async (url) => answers(table)(url) }));
  assert.equal((await t.call("domains.list")).body.finds, true);
  assert.deepEqual((await t.call("domains.watchFor", { domain: "MothPress.com" })).body, { name: "mothpress.com", bought: false });
  assert.deepEqual((await t.call("domains.list")).body.wanted, { name: "mothpress.com", bought: false });
  table["mothpress.com"] = 200;
  await t.service.checkAll();
  assert.deepEqual((await t.call("domains.list")).body.wanted, { name: "mothpress.com", bought: true });
  await t.call("domains.connect", { domain: "mothpress.com" });
  assert.equal((await t.call("domains.list")).body.wanted, undefined);
});

test("we stop looking after a month or when asked, and one shop can't flood the registries", async () => {
  let asked = 0;
  const t = await world({ ask: async () => (asked += 1, "free") });
  await t.call("domains.watchFor", { domain: "mothpress.com" });
  t.later(31 * 86_400_000);
  await t.service.checkAll();
  assert.equal(asked, 1);
  assert.equal((await t.call("domains.stopWatching")).body.wanted, undefined);
  for (let i = 0; i < 40; i += 1) assert.equal((await t.call("domains.find", { query: `moth ${i}` })).status, 200);
  assert.equal((await t.call("domains.find", { query: "one more" })).status, 429);
  t.later(700_000);
  assert.equal((await t.call("domains.find", { query: "one more" })).status, 200);
  assert.equal((await t.call("domains.find", { query: " " })).status, 400);
});

test("without the registries there is no Find a name", async () => {
  const t = await world(null);
  assert.equal((await t.call("domains.list")).body.finds, undefined);
  assert.equal((await t.call("domains.find", { query: "moth" })).body.error.code, "not_available");
});

test("connecting a name nobody owns is stopped at once, unless the owner says it is theirs", async () => {
  const asked = [];
  const t = await world({ ask: async (n) => (asked.push(n), n === "mothpres.com" ? "free" : "unknown") });
  const no = await t.call("domains.connect", { domain: "shop.mothpres.com" });
  assert.equal(no.status, 409);
  assert.equal(no.body.error.code, "not_registered");
  assert.equal((await t.registry.getShop(SHOP)).domains, undefined, "nothing was started");
  assert.equal((await t.call("domains.connect", { domain: "shop.mothpres.com", sure: true })).status, 200);
  assert.equal((await t.call("domains.connect", { domain: "shop.mothpres.com" })).status, 200, "one it has already carries on");
  assert.equal((await t.call("domains.connect", { domain: "moth.qc.ca" })).status, 200);
  assert.deepEqual(asked, ["mothpres.com"], "only asked where the registry's answer is certain");
});

test("a different address takes an unfinished one's place, www too, but never one that works or before the new one can be taken", async () => {
  const t = await world({ ask: async () => "taken" });
  const names = async () => (await t.registry.getShop(SHOP)).domains.map((d) => d.name).sort();
  await t.call("domains.connect", { domain: "mothpres.com" });
  assert.equal((await t.call("domains.connect", { domain: "nonsense", instead: "mothpres.com" })).status, 400);
  assert.deepEqual(await names(), ["mothpres.com", "www.mothpres.com"]);
  await t.call("domains.connect", { domain: "mothpress.com", instead: "mothpres.com" });
  assert.deepEqual(await names(), ["mothpress.com", "www.mothpress.com"]);
  const row = await t.registry.getShop(SHOP);
  await t.registry.updateShop(SHOP, { domains: row.domains.map((d) => ({ ...d, state: "live" })) });
  await t.call("domains.connect", { domain: "shop.moth.com", instead: "mothpress.com" });
  assert.deepEqual(await names(), ["mothpress.com", "shop.moth.com", "www.mothpress.com"]);
});
