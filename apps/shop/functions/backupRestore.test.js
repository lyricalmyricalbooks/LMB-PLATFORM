// Shops bring back products, customers or orders from a nightly backup themselves (legal plan part 6): only what is
// gone by default, stock counts never go back, existing orders are never touched, and the old copies are saved first.
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import zlib from "node:zlib";

const require = createRequire(import.meta.url);
const { keepStock, planRestore, restoreFromBackup } = require("./backupRestore.js");

const DAY = "2026-12-05";
const gz = (docs) => zlib.gzipSync(Buffer.from(docs.map((d) => JSON.stringify(d)).join("\n") + "\n"));

function world({ files = {}, docs = {} }) {
  const saved = {};
  const store = new Map(Object.entries(docs));
  const audit = [];
  const bucket = {
    file: (name) => ({
      exists: async () => [name in files || name === `backups/${DAY}/json/manifest.json`],
      download: async () => [files[name]],
      save: async (body) => { saved[name] = body; },
    }),
  };
  const ref = (path) => ({ path });
  const db = {
    doc: ref,
    getAll: async (...refs) => refs.map((r) => ({ exists: store.has(r.path), data: () => structuredClone(store.get(r.path)) })),
    batch: () => { const ops = []; return { set: (r, data) => ops.push([r.path, data]), commit: async () => { for (const [p, d] of ops) store.set(p, d); } }; },
    collection: (name) => ({ add: async (entry) => { expect(name).toBe("audit-log"); audit.push(entry); } }),
  };
  return { bucket, db, store, saved, audit };
}
const types = { Timestamp: class {}, GeoPoint: class {}, ref: (p) => p };

describe("planRestore", () => {
  it("brings back what is gone, replaces only on request, and keeps today's stock", () => {
    const docs = [
      { path: "books/a", data: { title: "A", price: 10, stockLevel: 9, variants: [{ id: "s", price: 10, stockLevel: 3 }] } },
      { path: "books/b", data: { title: "B" } },
      { path: "books/c", data: { title: "C" } },
    ];
    const current = new Map([
      ["books/a", { title: "A (renamed)", price: 12, stockLevel: 2, variants: [{ id: "s", price: 12, stockLevel: 1 }] }],
      ["books/b", null],
      ["books/c", { title: "C" }],
    ]);
    const missing = planRestore(docs, current, { part: "products", mode: "missing" });
    expect(missing.back.map((d) => d.path)).toEqual(["books/b"]);
    expect(missing.replace).toEqual([]);
    expect(missing.same).toBe(2);
    const replace = planRestore(docs, current, { part: "products", mode: "replace" });
    expect(replace.replace[0].data).toEqual({ title: "A", price: 10, stockLevel: 2, variants: [{ id: "s", price: 10, stockLevel: 1 }] });
    expect(replace.replace[0].before.title).toBe("A (renamed)");
  });

  it("never replaces an order that still exists, even when asked", () => {
    const plan = planRestore([{ path: "orders/o1", data: { paymentStatus: "unpaid" } }], new Map([["orders/o1", { paymentStatus: "paid" }]]), { part: "orders", mode: "replace" });
    expect(plan.replace).toEqual([]);
    expect(plan.back).toEqual([]);
  });

  it("a product only in the backup keeps its old stock count; one with stock removed today has none", () => {
    expect(keepStock({ stockLevel: 5 }, null)).toEqual({ stockLevel: 5 });
    expect(keepStock({ stockLevel: 5, title: "x" }, { title: "y" })).toEqual({ title: "x" });
  });
});

describe("restoreFromBackup", () => {
  const files = {
    [`backups/${DAY}/json/books.ndjson.gz`]: gz([{ path: "books/a", data: { title: "A", stockLevel: 4 } }, { path: "books/b", data: { title: "B", stockLevel: 1 } }]),
    [`backups/${DAY}/json/_group_private.ndjson.gz`]: gz([{ path: "books/b/private/cost", data: { cost: 3 } }, { path: "authors/x/private/y", data: {} }]),
    [`backups/${DAY}/json/orders.ndjson.gz`]: gz([{ path: "orders/o1", data: { paymentStatus: "unpaid" } }, { path: "orders/o2", data: { paymentStatus: "paid" } }]),
  };

  it("previews without writing, then applies, saves the old copies and writes one audit line", async () => {
    const w = world({ files, docs: { "books/a": { title: "A now", stockLevel: 7 } } });
    const preview = await restoreFromBackup({ ...w, types, day: DAY, part: "products", mode: "replace" });
    expect(preview).toEqual({ status: 200, body: { preview: { inBackup: 3, back: 2, replace: 1, same: 0 } } });
    expect(w.store.size).toBe(1);

    const done = await restoreFromBackup({ ...w, types, day: DAY, part: "products", mode: "replace", apply: true, by: "owner@example.com", now: () => new Date("2026-12-08T12:00:00Z") });
    expect(done.body.restored).toEqual({ inBackup: 3, back: 2, replace: 1, same: 0 });
    expect(w.store.get("books/a")).toEqual({ title: "A", stockLevel: 7 });
    expect(w.store.get("books/b/private/cost")).toEqual({ cost: 3 });
    expect(w.store.has("authors/x/private/y")).toBe(false);
    const savedName = Object.keys(w.saved)[0];
    expect(savedName).toMatch(/^restores\/2026-12-08T12-00-00-000Z-products\/before\.ndjson\.gz$/);
    expect(zlib.gunzipSync(w.saved[savedName]).toString()).toContain("A now");
    expect(w.audit).toHaveLength(1);
    expect(w.audit[0].message).toMatch(/Brought back 2 products from the 2026-12-05 backup, and put 1 product back/);
  });

  it("orders: only gone ones come back", async () => {
    const w = world({ files, docs: { "orders/o1": { paymentStatus: "paid" } } });
    const done = await restoreFromBackup({ ...w, types, day: DAY, part: "orders", mode: "replace", apply: true });
    expect(done.body.restored).toMatchObject({ back: 1, replace: 0 });
    expect(w.store.get("orders/o1")).toEqual({ paymentStatus: "paid" });
    expect(w.store.get("orders/o2")).toEqual({ paymentStatus: "paid" });
  });

  it("refuses a bad day, part or mode, and a day with no usable copy", async () => {
    const w = world({ files });
    expect((await restoreFromBackup({ ...w, types, day: "x", part: "products" })).status).toBe(400);
    expect((await restoreFromBackup({ ...w, types, day: DAY, part: "books" })).status).toBe(400);
    expect((await restoreFromBackup({ ...w, types, day: DAY, part: "orders", mode: "all" })).status).toBe(400);
    expect((await restoreFromBackup({ ...w, types, day: "2026-01-01", part: "orders" })).status).toBe(404);
  });
});
