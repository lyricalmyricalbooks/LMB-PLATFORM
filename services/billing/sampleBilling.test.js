// The test shops' sample billing (sampleBilling.js): new-shop trial parity, interactive billing and website closing
// without touching Stripe, in the shop's own currency, and a plan/status copy only for a test shop.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SAMPLE_BILLING_PRESETS,
  SAMPLE_READS,
  handleSampleBillingCall,
  sampleBillingAnswer,
  sampleBillingPreset,
  testShopPlanDocument,
  testShopStatusDocument,
} from "./sampleBilling.js";
import { platformSettings } from "../settings.js";

const settings = platformSettings({ PLATFORM_URL: "https://platform.example" });
const now = new Date("2026-11-17T01:00:00Z");
const CA = { shopId: "test-press", pressName: "Test Press", ownerEmail: "owner@example.com", testShop: true };
const US = { shopId: "test-press-us", pressName: "Test Press US", ownerEmail: "owner@example.com", testShop: true, currency: "USD" };
const ask = (call, row = CA) => sampleBillingAnswer(call, row, { settings, now, email: "owner@example.com", share: 200 });

function makeStores(initialRow = CA) {
  let row = structuredClone(initialRow);
  const docs = new Map();
  const registry = {
    async getShop(id) { return id === row.shopId ? row : null; },
    async updateShop(id, fields) { if (id === row.shopId) row = { ...row, ...fields }; },
  };
  const shopData = {
    async get(id, path) { return docs.get(`${id}:${path}`) ?? null; },
    async set(id, path, data) { docs.set(`${id}:${path}`, data); },
  };
  const stockroomData = {
    async ready() { return true; },
    async set(id, path, data) { docs.set(`stockroom:${id}:${path}`, data); },
  };
  const call = (name, body = {}) => handleSampleBillingCall({
    call: name,
    body,
    row,
    settings,
    share: 200,
    now,
    email: "owner@example.com",
    returnUrl: "https://lmb-test-shop.web.app/admin#settings/billing",
    registry,
    shopData,
    stockroomData,
  });
  return { call, docs, getRow: () => row };
}

test("every read answers; download and open-bookings pass through; read-only helper still refuses mutations", () => {
  for (const call of SAMPLE_READS) assert.ok(ask(call));
  assert.equal(ask("download"), undefined);
  assert.equal(ask("open-bookings"), undefined);
  for (const call of ["card", "pay-now", "cancel", "details/save", "payment-methods/remove", "cost-alert", "add-on", "close", "reopen"]) {
    assert.throws(() => ask(call), (error) => error.status === 409);
  }
});

test("a new test shop starts on a 14-day free trial with no card yet, payment-way view, and bank feed off", () => {
  const { billing } = ask("status");
  assert.equal(billing.status, "trialing");
  assert.equal(billing.access, "open");
  assert.equal(billing.trialDaysLeft, 14);
  assert.equal(billing.hasCard, false);
  assert.equal(billing.card, null);
  assert.equal(billing.nextPaymentAt, null);
  assert.equal(billing.addOns.bankFeed.on, false);
  assert.equal(ask("payment-methods").cards.length, 0);
  assert.equal(ask("invoices").invoices.length, 0);
  assert.ok(ask("upcoming").bill.date === billing.trialEnd);

  const way = ask("payment-way");
  assert.equal(way.view.way, "monthly");
  assert.equal(way.view.button.to, "payAsYouSell");
  // Off in the control room: a test shop hides it like a real one.
  const off = sampleBillingAnswer("payment-way", CA, { settings, now });
  assert.deepEqual([off.view.button, off.view.note, off.view.lines.length], [null, "", 1]);
});

test("the US test shop is all in US dollars with no tax line", () => {
  assert.match(ask("status", US).billing.price, /^US\$/);
  const bill = ask("upcoming", US).bill;
  assert.match(bill.total, /^US\$/);
  assert.equal(bill.tax, "");
  assert.equal(ask("details", US).details.address.country, "US");
});

test("the running costs so far and the month's estimate are measured and add up", () => {
  const { costs } = ask("costs");
  assert.equal(costs.measured, true);
  assert.equal(costs.groups.reduce((s, g) => s + g.cents, 0), costs.soFar.cents);
  assert.ok(costs.monthEnd.cents >= costs.soFar.cents);
  assert.equal(costs.trend.filter((t) => t.cents !== null).length, 4);
});

test("the plan and status copies: trial with no card, hub address, only for a test shop", () => {
  const doc = testShopPlanDocument(CA, { platformUrl: "https://platform.example", now });
  assert.equal(doc.state, "trial");
  assert.equal(doc.access, "open");
  assert.equal(doc.hub, "https://platform.example/api/shop-billing/");
  assert.equal(doc.shopId, "test-press");
  assert.equal(doc.hasCard, false);
  assert.deepEqual(testShopStatusDocument(doc), { access: "open", updatedAt: doc.updatedAt });
  assert.throws(() => testShopPlanDocument({ shopId: "moth-press" }, { platformUrl: "https://platform.example", now }));
});

test("interactive billing mutations persist on sampleBilling and sync platform/plan + platform/status", async () => {
  const w = makeStores();

  const card1 = await w.call("card");
  assert.equal(card1.added, true);
  assert.equal(card1.url, "https://lmb-test-shop.web.app/admin#settings/billing?card=added");
  assert.equal((await w.call("status")).billing.hasCard, true);
  assert.equal((await w.call("payment-methods")).cards.length, 1);
  assert.equal(w.docs.get("test-press:platform/plan").hasCard, true);

  await w.call("card");
  assert.equal((await w.call("payment-methods")).cards.length, 2);
  await w.call("payment-methods/primary", { cardId: "pm_sample_mc" });
  assert.equal((await w.call("status")).billing.card.last4, "4444");
  await w.call("payment-methods/remove", { cardId: "pm_sample_visa" });
  assert.equal((await w.call("payment-methods")).cards.length, 1);

  await w.call("details/save", {
    name: "Test Press Ltd",
    email: "billing@example.com",
    address: { line1: "2 Example Ave", line2: "", city: "Montreal", state: "QC", postalCode: "H2X 1Y4", country: "CA" },
    taxNumber: "123456789 RT 0001",
  });
  const savedDetails = (await w.call("details")).details;
  assert.equal(savedDetails.name, "Test Press Ltd");
  assert.equal(savedDetails.address.city, "Montreal");
  assert.equal(savedDetails.taxNumber, "123456789 RT 0001");

  await w.call("cost-alert", { cents: 5000 });
  assert.equal((await w.call("status")).billing.usage.alert.cents, 5000);

  await w.call("email-language", { language: "fr" });
  assert.deepEqual((await w.call("status")).billing.emailLanguage, { choice: "fr", sends: ["fr"] });

  const addon = await w.call("add-on", { addOn: "bank-feed", on: true });
  assert.equal(addon.addOns.bankFeed.on, true);
  assert.equal((await w.call("status")).billing.addOns.bankFeed.on, true);

  const switched = await w.call("payment-way/switch", { to: "payAsYouSell" });
  assert.equal(switched.changed, true);
  assert.equal(switched.view.way, "payAsYouSell");
  assert.equal(w.docs.get("test-press:platform/plan").paymentWay, "payAsYouSell");
});

test("closing a test shop during its free trial closes immediately and reopening opens it again", async () => {
  const w = makeStores();

  const closed = await w.call("close");
  assert.deepEqual(closed, { closed: true, closesAt: null });
  assert.equal((await w.call("status")).billing.access, "closed");
  assert.equal(w.docs.get("test-press:platform/status").access, "closed");
  assert.equal(w.docs.get("test-press:platform/plan").state, "closed");
  assert.equal(w.docs.get("test-press:platform/plan").access, "closed");
  assert.equal(w.docs.get("test-press:platform/plan").closing.stage, "closed");
  assert.equal(w.docs.get("stockroom:test-press:platform/plan").access, "closed");

  const reopened = await w.call("reopen");
  assert.deepEqual(reopened, { opened: true });
  assert.equal((await w.call("status")).billing.access, "open");
  assert.equal(w.docs.get("test-press:platform/status").access, "open");
  assert.equal(w.docs.get("test-press:platform/plan").state, "trial");
  assert.equal(w.docs.get("test-press:platform/plan").access, "open");
});

test("closing while paying as you sell schedules end-of-period cancel and keep undoes it", async () => {
  const w = makeStores();
  await w.call("payment-way/switch", { to: "payAsYouSell" });

  const closing = await w.call("close");
  assert.equal(closing.closed, false);
  assert.ok(closing.closesAt);
  assert.equal((await w.call("status")).billing.cancelAtPeriodEnd, true);
  assert.equal(w.docs.get("test-press:platform/status").access, "open");

  const kept = await w.call("keep");
  assert.equal(kept.cancelAtPeriodEnd, false);
  assert.equal((await w.call("status")).billing.cancelAtPeriodEnd, false);
});

test("billing presets cover all 8 lifecycle states, invoices, alerts, pay-now recovery, and card unpause", async () => {
  for (const id of SAMPLE_BILLING_PRESETS) {
    const sampleBilling = sampleBillingPreset(id, CA, { settings, now, email: "owner@example.com" });
    const row = { ...CA, sampleBilling };
    const { billing } = ask("status", row);
    assert.ok(billing.status, `${id} has a status`);
    const planDoc = testShopPlanDocument(row, { platformUrl: "https://platform.example", now, settings });
    if (id === "payment-declined") {
      assert.equal(planDoc.state, "payment-problem");
      assert.ok(planDoc.headsUp);
      assert.ok(planDoc.storageNote);
      assert.equal(billing.canPayNow, true);
      assert.equal(billing.paymentProblem.kind, "declined");
      assert.ok(billing.cardRunsOut);
    }
    if (id === "active-paid") {
      assert.equal(ask("invoices", row).invoices.length, 3);
      assert.ok(ask("invoices", row).invoices[0].paper);
    }
    if (id === "paused") assert.equal(planDoc.state, "paused");
    if (id === "closed") assert.equal(planDoc.state, "closed");
  }

  // pay-now recovers a payment-declined shop and records a new paid invoice
  const declined = makeStores({ ...CA, sampleBilling: sampleBillingPreset("payment-declined", CA, { settings, now, email: "owner@example.com" }) });
  const paid = await declined.call("pay-now");
  assert.equal(paid.paid, true);
  assert.equal((await declined.call("status")).billing.status, "active");
  assert.equal((await declined.call("status")).billing.canPayNow, false);
  assert.equal((await declined.call("invoices")).invoices.length, 4);

  // adding a card unpauses a paused shop
  const paused = makeStores({ ...CA, sampleBilling: sampleBillingPreset("paused", CA, { settings, now, email: "owner@example.com" }) });
  await paused.call("card");
  assert.equal((await paused.call("status")).billing.access, "open");
  assert.equal(paused.docs.get("test-press:platform/status").access, "open");
});
