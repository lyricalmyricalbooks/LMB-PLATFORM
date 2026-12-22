// What Delete for good refuses (the deleting itself is rehearsed on the real database engine: erase-rehearsal.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createShopEraser } from "./eraser.js";
import { tenantName } from "../../setup/shopTenant.js";
import { shopFiles } from "../../clients/shopFiles.js";

const PROJECT = "lmb-test-shop";
const ROW = { shopId: "moth-press", shared: true, tenant: "t-1", freeAddress: "moth-press.shops.example" };

function make({ projectId = PROJECT, listName = tenantName("moth-press"), files = true } = {}) {
  const did = [];
  const db = { collections: async () => [], list: async () => [], removeMany: async () => did.push("records") };
  const store = { remove: async () => did.push("record") };
  const eraser = createShopEraser({
    storesOf: (row) => (row.shared ? { projectId, shopDb: () => db, stockroomDb: () => db, records: store, stockroomRecords: store, addresses: { get: async () => null, remove: async () => did.push("address") } } : null),
    sharedProject: PROJECT,
    tenants: { list: async () => [{ name: "projects/x/tenants/t-1", displayName: listName }], remove: async () => did.push("sign-ins") },
    files: files ? { list: async () => [], remove: async () => did.push("files") } : null,
  });
  return { eraser, did };
}

test("nothing is deleted for a test shop, a shop with its own project, one elsewhere or another shop's sign-in list", async () => {
  for (const [row, options, why] of [
    [{ ...ROW, testShop: true }, {}, /Test shops/],
    [{ ...ROW, shared: false }, {}, /project of its own/],
    [ROW, { projectId: "lmb-platform-prod" }, /somewhere else/],
    [ROW, { listName: "other-press-abc123" }, /sign-in list/],
    [ROW, { files: false }, /file storage/],
    [{ ...ROW, shopId: "../shops" }, {}, /isn't a shop/],
  ]) {
    const { eraser, did } = make(options);
    await assert.rejects(eraser.erase(row), why);
    assert.deepEqual(did, []);
  }
});

test("a file outside the shop's own folder is never deleted, whatever storage answers", async () => {
  const asked = [];
  const fetch = async (url) => {
    asked.push(url);
    return new Response(JSON.stringify({ items: [{ name: "shops/next-door/pictures/one.jpg", size: "1" }] }), { headers: { "content-type": "application/json" } });
  };
  const files = shopFiles({ fetch, token: async () => "t", buckets: ["b"] });
  await assert.rejects(files.list("moth-press"), /outside shops\/moth-press\//);
  await assert.rejects(files.remove("moth-press", [{ bucket: "b", name: "shops/next-door/one.jpg" }]), /isn't moth-press's file/);
  assert.equal(asked.length, 1);
});
