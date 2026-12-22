// Delete for good, rehearsed on a practice shop (every check run). The real eraser and the real database client run
// against Google's own Firestore emulator: two made-up shops are filled with the same kinds of records in both
// databases, one is deleted, and the other must still hold exactly what it held. Sign-ins, files and the live database
// are pretend ones here, which record what they were asked to remove.
//
//   npx firebase-tools emulators:exec --only firestore --project lmb-test-shop "node services/billing/erase-rehearsal.mjs"
import assert from "node:assert/strict";
import { firestoreClient } from "../../clients/firestore.js";
import { tenantName } from "../../setup/shopTenant.js";
import { createShopEraser } from "./eraser.js";

const host = process.env.FIRESTORE_EMULATOR_HOST;
assert.ok(host, "Run this inside the Firestore emulator (see the top of the file).");
const PROJECT = "lmb-test-shop";
const local = (url, init) => fetch(String(url).replace("https://firestore.googleapis.com", `http://${host}`), init);
const client = (database, folder = "") => firestoreClient({ fetch: local, token: async () => "owner", projectId: PROJECT, database, folder });
const stores = {
  projectId: PROJECT,
  shopDb: (id) => client("(default)", `shops/${id}`),
  stockroomDb: (id) => client("stockroom", `shops/${id}`),
  records: { get: (id) => client("(default)").get(`shops/${id}`), remove: (id) => client("(default)").remove(`shops/${id}`) },
  stockroomRecords: { get: (id) => client("stockroom").get(`shops/${id}`), remove: (id) => client("stockroom").remove(`shops/${id}`) },
  liveRecords: { removeShop: async (id) => removed.live.push(id) },
  addresses: {
    get: (h) => client("(default)").get(`addresses/${h}`),
    remove: (h) => client("(default)").remove(`addresses/${h}`),
  },
};

const SHOPS = ["gone-press", "next-door"];
const removed = { live: [], tenants: [], files: [] };

/** A shop with what a real one keeps: records under records, and more records than one page holds. */
async function fill(id) {
  const root = client("(default)");
  await root.set(`shops/${id}`, { tenant: `t-${id}`, ownerEmail: `${id}@example.com` });
  await client("stockroom").set(`shops/${id}`, { tenant: `t-${id}` });
  await root.set(`addresses/${id}.shops.example`, { shopId: id });
  const shop = stores.shopDb(id);
  for (let i = 0; i < 320; i += 1) await shop.set(`orders/order-${i}`, { number: i });
  await shop.set("books/first", { title: "A book" });
  await shop.set("books/first/history/one", { was: "Draft" });
  // A record under a place that holds no record of its own: a query never shows it.
  await shop.set("threads/unmade/messages/one", { words: "Hello" });
  await stores.stockroomDb(id).set("lyrical/catalog/books/first", { stock: 3 });
}

async function held(id) {
  const out = [];
  const walk = async (db, label, path = "") => {
    for (const name of await db.collections(path)) {
      for (const doc of await db.list(path ? `${path}/${name}` : name)) {
        const data = await db.get(doc);
        if (data) out.push(`${label}:${doc}:${JSON.stringify(data)}`);
        await walk(db, label, doc);
      }
    }
  };
  await walk(stores.shopDb(id), "shop");
  await walk(stores.stockroomDb(id), "stockroom");
  for (const [label, value] of [["record", await stores.records.get(id)], ["stockroom-record", await stores.stockroomRecords.get(id)], ["address", await stores.addresses.get(`${id}.shops.example`)]]) {
    if (value) out.push(`${label}:${JSON.stringify(value)}`);
  }
  return out.sort();
}

const filesOf = (id) => [
  { bucket: "b", name: `shops/${id}/pictures/one.jpg`, size: 10, backup: false },
  { bucket: "b", name: `shops/${id}/backups/2026-12-01/all.json`, size: 20, backup: true },
];
const eraser = createShopEraser({
  storesOf: () => stores,
  sharedProject: PROJECT,
  tenants: { list: async () => SHOPS.map((id) => ({ name: `projects/${PROJECT}/tenants/t-${id}`, displayName: tenantName(id) })), remove: async (_p, t) => removed.tenants.push(t) },
  files: { list: async (id) => filesOf(id), remove: async (_id, files) => removed.files.push(...files.map((f) => f.name)) },
});

for (const id of SHOPS) await fill(id);
const row = { shopId: "gone-press", shared: true, tenant: "t-gone-press", freeAddress: "gone-press.shops.example" };
const neighbourBefore = await held("next-door");
assert.equal(neighbourBefore.length, 327, "the practice shop next door was filled");
assert.equal((await eraser.holds(row)).records >= 324, true, "what it holds is counted");

await eraser.erase(row);
await eraser.erase(row); // pressing again changes nothing
assert.deepEqual(await held("gone-press"), [], "nothing of the deleted shop is left");
assert.deepEqual(await held("next-door"), neighbourBefore, "the shop next door holds exactly what it held");
assert.deepEqual([...new Set(removed.tenants)], ["t-gone-press"]);
assert.deepEqual([...new Set(removed.live)], ["gone-press"]);
assert.ok(removed.files.every((name) => name.startsWith("shops/gone-press/") && !name.includes("/backups/")), "files, not yet backups");
await eraser.eraseBackups(row);
assert.ok(removed.files.includes("shops/gone-press/backups/2026-12-01/all.json"), "backups go later");
console.log(`Rehearsal passed: gone-press deleted, next-door untouched (${neighbourBefore.length} records).`);
