import test from "node:test";
import assert from "node:assert/strict";
import { createKlaviyoService } from "./index.js";
import { createKlaviyoClient } from "./client.js";

test("klaviyo service connects, tracks paid orders, and syncs subscribers", async () => {
  const calls = [];
  const fakeFetch = async (url, opts) => {
    calls.push({ url, method: opts.method, body: opts.body ? JSON.parse(opts.body) : null });
    return { ok: true, status: 202, json: async () => ({}) };
  };
  const db = new Map();
  const store = {
    get: async (id) => db.get(id) ?? null,
    put: async (id, v) => db.set(id, v),
    delete: async (id) => db.delete(id),
  };
  const svc = createKlaviyoService({ store, client: createKlaviyoClient({ fetch: fakeFetch }) });

  await svc.connectShop({ shopId: "s1", accessToken: "tok_123", listId: "list_abc" });
  const sub = await svc.syncSubscriber({ shopId: "s1", email: "reader@example.com", subscribed: true });
  assert.equal(sub.synced, true);
  const ord = await svc.onOrderPaid({
    shopId: "s1",
    order: { id: "ord_1", total: 42, currency: "CAD", customer: { email: "reader@example.com" }, items: [{ title: "Zine", quantity: 1 }] },
  });
  assert.equal(ord.tracked, true);
  assert.equal(calls.length, 2);
  assert.match(calls[0].url, /profile-subscription-bulk-create-jobs/);
  assert.match(calls[1].url, /\/events$/);

  await svc.disconnectShop("s1");
  const after = await svc.onOrderPaid({ shopId: "s1", order: { id: "ord_2", customer: { email: "reader@example.com" } } });
  assert.equal(after.skipped, true);
});
