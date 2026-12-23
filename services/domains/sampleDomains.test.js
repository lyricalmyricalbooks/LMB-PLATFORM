import { test } from "node:test";
import assert from "node:assert/strict";
import { handleSampleDomainAction, isSampleDomain } from "./sampleDomains.js";

test("isSampleDomain is true only for testShop + .example", () => {
  assert.equal(isSampleDomain({ testShop: true }, "moth-press.example"), true);
  assert.equal(isSampleDomain({ testShop: false }, "moth-press.example"), false);
  assert.equal(isSampleDomain({ testShop: true }, "moth-press.com"), false);
});

test("a practice address works with the hosted server's clock, which counts milliseconds", async () => {
  let saved = null;
  const row = { shopId: "test-press", projectId: "lmb-test-shop", testShop: true };
  const answer = await handleSampleDomainAction({ action: "connect", shopId: "test-press", domain: "my-shop.example", row, registry: { updateShop: async (_id, fields) => { saved = fields; } }, now: () => Date.parse("2026-12-06T12:00:00Z") });
  assert.equal(answer.state, "waiting_dns");
  assert.equal(saved.sampleDomains[0].addedAt, "2026-12-06T12:00:00.000Z");
});

test("sample domain lifecycle progresses waiting_dns -> securing -> live -> makeMain -> remove", async () => {
  let row = { shopId: "test-press", projectId: "lmb-test-shop", testShop: true, freeAddress: "lmb-test-shop.web.app" };
  const registry = {
    async updateShop(id, fields) { if (id === "test-press") row = { ...row, ...fields }; },
  };
  const now = () => new Date("2026-12-06T12:00:00Z");

  const added = await handleSampleDomainAction({ action: "connect", shopId: "test-press", domain: "my-shop.example", row, registry, now });
  assert.equal(added.state, "waiting_dns");
  assert.ok(added.guide);
  assert.equal(added.records.length, 2);

  const look = () => handleSampleDomainAction({ action: "check", shopId: "test-press", domain: "my-shop.example", row, registry, now });
  assert.deepEqual((await look()).guide.lines.map((l) => l.status), ["in", "needed"]);
  assert.deepEqual((await look()).guide.lines.map((l) => l.status), ["in", "in"]);
  const check1 = await handleSampleDomainAction({ action: "check", shopId: "test-press", domain: "my-shop.example", row, registry, now });
  assert.equal(check1.state, "securing");

  const check2 = await handleSampleDomainAction({ action: "check", shopId: "test-press", domain: "my-shop.example", row, registry, now });
  assert.equal(check2.state, "live");
  assert.equal(check2.records.length, 0);
  assert.equal(row.sampleMainDomain, "my-shop.example", "it becomes the main address by itself");

  const mainRes = await handleSampleDomainAction({ action: "makeMain", shopId: "test-press", domain: "my-shop.example", row, registry, now });
  assert.equal(mainRes.main, "my-shop.example");

  const blockedRemove = await handleSampleDomainAction({ action: "remove", shopId: "test-press", domain: "my-shop.example", row, registry, now });
  assert.equal(blockedRemove.code, "is_main");

  await handleSampleDomainAction({ action: "makeMain", shopId: "test-press", domain: "lmb-test-shop.web.app", row, registry, now });
  const removed = await handleSampleDomainAction({ action: "remove", shopId: "test-press", domain: "my-shop.example", row, registry, now });
  assert.equal(removed.removed, "my-shop.example");
  assert.equal(removed.domains.some((d) => d.name === "my-shop.example"), false);
});
