// Bank disputes across shops (disputes.js): what is kept from Stripe's news, in which order, and what the page and Today say.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createDisputes, disputeOf, saveDispute, soonDue } from "./disputes.js";
import { fakeLetters } from "./lettersFakes.js";
import { timeLeft } from "./ui/disputesPage.js";

const NOW = Date.parse("2026-12-26T12:00:00Z");
const secs = (days) => Math.floor((NOW + days * 86_400_000) / 1000);
const news = (status, { id = "dp_1", created = secs(0), due = secs(9), amount = 4200 } = {}) => ({ type: "charge.dispute.updated", created, data: { object: { id, status, amount, currency: "cad", reason: "fraudulent", created: secs(-2), evidence_details: { due_by: due }, evidence: { customer_name: "Ann Shopper", customer_email_address: "ann@example.com" } } } });
const admin = { uid: "a", email: "admin@example.com", email_verified: true, auth_time: NOW / 1000, firebase: { sign_in_provider: "google.com" } };

test("a line holds the shop, the amount, the reason and the day, and nothing about the shopper", () => {
  const row = disputeOf({ shopId: "kestrel", event: news("needs_response") });
  assert.deepEqual([row.id, row.cents, row.currency, row.state, row.reason], ["kestrel_dp_1", 4200, "CAD", "answer", "fraudulent"]);
  assert.doesNotMatch(JSON.stringify(row), /ann/i);
  assert.equal(disputeOf({ shopId: "kestrel", event: news("something_new") }), null);
  assert.equal(disputeOf({ shopId: "kestrel", event: news("warning_needs_response") }).asking, true);
});

test("older news never replaces newer, and a decided one stays decided", async () => {
  const store = fakeLetters();
  const save = (event) => saveDispute(store, disputeOf({ shopId: "k", event }));
  await save(news("under_review", { created: secs(-1) }));
  await save(news("needs_response", { created: secs(-2) }));
  assert.equal((await store.get("k_dp_1")).state, "waiting");
  await save(news("lost", { created: secs(0) }));
  await save(news("under_review", { created: secs(1) }));
  assert.equal((await store.get("k_dp_1")).state, "lost");
});

test("the page counts what is open, held and decided, flags a shop with many, and leaves test shops out", async () => {
  const store = fakeLetters();
  const put = (shopId, event, practice) => saveDispute(store, disputeOf({ shopId, event, practice }));
  await put("k", news("needs_response", { id: "dp_1", due: secs(2) }));
  await put("k", news("under_review", { id: "dp_2", amount: 800 }));
  await put("k", news("lost", { id: "dp_3" }));
  await put("k", news("warning_under_review", { id: "dp_4", amount: 9999 }));
  await put("test", news("needs_response", { id: "dp_5", due: secs(1) }), true);
  const desk = createDisputes({ admins: ["admin@example.com"], store, now: () => new Date(NOW), registry: { listShops: async () => [{ shopId: "k", pressName: "Kestrel" }], getShop: async () => ({ pressName: "Kestrel" }) } });
  const view = await desk.read(admin);
  assert.deepEqual([view.open, view.soon, view.heldCents, view.year], [3, 1, { CAD: 5000 }, { won: 0, lost: 1 }]);
  assert.deepEqual(view.shops.map((s) => [s.shopId, s.count, s.often]), [["k", 4, true]]);
  assert.equal(view.items.length, 5);
  assert.equal(view.items[0].closedAt, null);
  assert.deepEqual((await desk.toAnswer()).map((d) => [d.name, d.soon]), [["Kestrel", true]]);
  await assert.rejects(() => desk.read({ uid: "x", email: "x@example.com", email_verified: true }), (e) => [401, 403].includes(e.status));
});

test("a deadline that passed isn't on Today, and says so on the page", () => {
  const row = { state: "answer", dueAt: new Date(NOW - 1000).toISOString() };
  assert.equal(soonDue(row, NOW), false);
  assert.deepEqual(timeLeft(row.dueAt, NOW), ["bad", "Too late to answer"]);
  assert.equal(timeLeft(new Date(NOW + 9 * 86_400_000).toISOString(), NOW)[1], "9 days left");
});
