import { test } from "node:test";
import assert from "node:assert/strict";
import { dailyPaidNoOrder, paymentMonitor } from "./paidNoOrder.js";
import { TEMPLATES } from "../email/templates.js";
import { platformSettings } from "../settings.js";

const NOW = "2026-12-08T12:00:00.000Z";
const now = () => new Date(NOW);

function world(rows, orders) {
  const updates = {};
  const sent = [];
  return {
    registry: { listShops: async () => rows, updateShop: async (id, patch) => void (updates[id] = { ...updates[id], ...patch }) },
    shopData: {
      find: async (shopId, collection, { where }) => {
        if (shopId === "broken") throw new Error("couldn't read");
        const [[field, op, value]] = where;
        assert.deepEqual([collection, field, op], ["orders", "reconciliationPending.checkedAt", ">="]);
        return (orders[shopId] ?? []).filter((o) => String(o.data.reconciliationPending?.checkedAt ?? "") >= value);
      },
    },
    email: { sendPlatform: async (m) => void sent.push(m) },
    updates, sent,
  };
}

test("lists cards paid while the order stays unpaid past an hour, keeps the count on the row, and emails one list", async () => {
  const w = world(
    [{ shopId: "kestrel", pressName: "Kestrel Books", status: "live" }, { shopId: "moth", status: "live" }, { shopId: "store", status: "live", plan: "stockroom" }, { shopId: "broken", status: "live" }, { shopId: "new", status: "making" }],
    {
      kestrel: [
        { id: "o1", data: { paymentStatus: "unpaid", total: 2500, currency: "cad", reconciliationPending: { checkedAt: "2026-12-08T09:00:00.000Z" } } },
        { id: "o2", data: { paymentStatus: "paid", reconciliationPending: { checkedAt: "2026-12-08T09:00:00.000Z" } } }, // settled since
        { id: "o3", data: { paymentStatus: "unpaid", reconciliationPending: { checkedAt: "2026-12-08T11:30:00.000Z" } } }, // under an hour: the shop's sweep may still settle it
        { id: "o4", data: { paymentStatus: "unpaid", reconciliationPending: { checkedAt: "2026-11-20T09:00:00.000Z" } } }, // older than a week
      ],
    },
  );
  const out = await dailyPaidNoOrder({ ...w, to: "owner@example.com", now });
  assert.deepEqual(out, { checked: 2, found: 1, problems: [{ shopId: "broken", problem: "couldn't read" }] });
  assert.equal(w.updates.kestrel.paidNoOrder.count, 1);
  assert.equal(w.updates.moth.paidNoOrder.count, 0);
  assert.equal(w.updates.store, undefined, "a stockroom-only shop takes no card orders");
  assert.equal(w.sent.length, 1);
  assert.equal(w.sent[0].idempotencyKey, "paid-no-order-2026-12-08");
  const mail = TEMPLATES["paid-no-order"](w.sent[0].data, { settings: platformSettings({}) });
  assert.match(mail.subject, /^1 paid card with no finished order/);
  assert.match(mail.text, /Kestrel Books \(kestrel\): order o1/);
});

test("nothing found, nothing sent; no shop data, nothing read", async () => {
  const w = world([{ shopId: "moth", status: "live" }], {});
  assert.equal((await dailyPaidNoOrder({ ...w, to: "owner@example.com", now })).found, 0);
  assert.equal(w.sent.length, 0);
  assert.equal((await dailyPaidNoOrder({ ...w, shopData: null, now })).checked, 0);
});

test("late orders beyond the first 50 records reach the alert without practice or customer data", async () => {
  const marked = { paymentStatus: "unpaid", reconciliationPending: { checkedAt: "2026-12-08T10:00:00.000Z" } };
  const orders = Array.from({ length: 160 }, (_, i) => ({ id: String(i), data: { ...marked, paymentStatus: i < 51 ? "paid" : "unpaid" } }));
  orders.push({ id: "practice", data: { ...marked, practiceOrder: true } }, { id: "test", data: { ...marked, isTest: true } });
  const w = world([{ shopId: "one", status: "live" }, { shopId: "demo", status: "live", testShop: true }], { one: orders });
  const find = w.shopData.find;
  w.shopData.find = async (id, collection, query) => {
    assert.equal(query.limit, undefined);
    assert.deepEqual(query.where[1], ["reconciliationPending.checkedAt", "<=", "2026-12-08T11:00:00.000Z"]);
    assert.ok(query.select.includes("paymentStatus") && !query.select.includes("customer"));
    return find(id, collection, query);
  };
  assert.deepEqual(await paymentMonitor({ ...w, to: "owner@example.com", now }), { ok: true, checked: 1, found: 109 });
  assert.equal(w.updates.one.paidNoOrder.orders.length, 10);
  assert.equal(w.sent[0].data.orders.length, 100);
  assert.equal(w.sent[0].data.more, 9);
});

test("a failed read or missing alert address prevents a green job without losing other shop results", async () => {
  const good = { shopId: "one", status: "live" };
  const data = { paymentStatus: "unpaid", reconciliationPending: { checkedAt: "2026-12-08T09:00:00.000Z" } };
  const w = world([{ shopId: "broken", status: "live" }, good], { one: [{ id: "o1", data }] });
  const run = await paymentMonitor({ ...w, to: "owner@example.com", now });
  assert.equal(run.ok, false);
  assert.equal(run.failed, 1);
  assert.equal(w.sent.length, 1);
  const one = world([good], { one: [{ id: "o1", data }] });
  assert.equal((await paymentMonitor({ ...one, now })).ok, false);
});
