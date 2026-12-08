import { test } from "node:test";
import assert from "node:assert/strict";
import { dailyPaidNoOrder } from "./paidNoOrder.js";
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
