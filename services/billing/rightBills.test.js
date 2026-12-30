// Bills that come out right in the corners (30 December 2026): sales tax on a second or reopened shop, no running
// costs for the time a shop was closed, texts of the free trial, and the small fee of a season's break.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fakeAuditLog, fakeRegistry } from "../../setup/fakes.js";
import { createStripeApi } from "../payments/stripeApi.js";
import { signatureHeader } from "../payments/stripeSignature.js";
import { platformSettings } from "../settings.js";
import { createBilling } from "./billing.js";
import { fakeBillingStores, fakeBillingStripe, fakePlatformEmail } from "./fakes.js";

const SECRET = "whsec_right_bills";
const ACCOUNT = { accountId: "acct-moth", email: "owner@example.com", name: "Moth Press" };
const RETURN = "https://platform.example/account/billing";

function world({ tax = false, start = "2026-10-01T00:00:00Z" } = {}) {
  let time = Date.parse(start);
  const stripe = fakeBillingStripe({ clock: () => Math.floor(time / 1000) });
  const stores = fakeBillingStores();
  const registry = fakeRegistry();
  const billing = createBilling({
    stripe: createStripeApi({ fetch: stripe.fetch, keys: { test: "sk_test_fake", live: null } }), mode: "test", settings: platformSettings({}),
    ...stores, registry, auditLog: fakeAuditLog(), email: fakePlatformEmail(), webhookSecrets: [SECRET], tax, now: () => time,
  });
  let events = 0;
  const event = async (type, object) => {
    const rawBody = JSON.stringify({ id: `evt_${++events}`, type, livemode: false, created: Math.floor(time / 1000), data: { object } });
    const answer = await billing.handleEvent({ headers: { "Stripe-Signature": signatureHeader(SECRET, rawBody, time / 1000) }, rawBody });
    assert.equal(answer.status, 200);
  };
  return {
    billing, stripe, event,
    at: (day) => { time = Date.parse(day); },
    row: (shopId) => stores.subscriptions.get(shopId),
    async start(shopId) {
      await registry.createShop(shopId, { shopId, pressName: shopId, plan: "both", status: "live", ownerEmail: ACCOUNT.email });
      return billing.startTrial({ account: ACCOUNT, shopId, pressName: shopId });
    },
    async addCard(shopId) {
      const { url } = await billing.cardLink({ shopId, returnUrl: RETURN });
      await event("checkout.session.completed", stripe.completeSetup(url.split("/").pop()));
    },
    taxed: (row) => stripe.world.subscriptions.get(row.subscriptionId).automatic_tax?.enabled === true,
    startAsked: () => stripe.requests.filter((r) => r.method === "POST" && r.path === "/v1/subscriptions").at(-1).params,
  };
}
const asksForTax = (params) => Object.keys(params).some((key) => key.startsWith("automatic_tax"));

test("a second shop is taxed from its first bill, and a reopened one on a saved card too", async () => {
  const w = world({ tax: true });
  const one = await w.start("one");
  assert.equal(asksForTax(w.startAsked()), false, "no address yet: asking would make Stripe refuse the start");
  await w.addCard("one");
  const two = await w.start("two");
  assert.equal(asksForTax(w.startAsked()), true);
  const [saved] = (await w.billing.paymentMethods("two")).cards;
  await w.billing.makePrimary({ shopId: "two", cardId: saved.id });
  assert.equal(w.taxed(two), true);

  await w.event("customer.subscription.updated", w.stripe.payMonth(one.subscriptionId));
  await w.billing.endPlan({ shopId: "one" });
  const again = await w.billing.reopen({ shopId: "one" });
  await w.billing.makePrimary({ shopId: "one", cardId: saved.id });
  assert.equal(w.taxed(again), true);
});

test("a saved card turns tax on for a plan that was started before the address was known", async () => {
  const w = world({ tax: true });
  const one = await w.start("one");
  await w.addCard("one");
  const two = await w.start("two");
  delete w.stripe.world.subscriptions.get(two.subscriptionId).automatic_tax;
  const [saved] = (await w.billing.paymentMethods("two")).cards;
  await w.billing.makePrimary({ shopId: "two", cardId: saved.id });
  assert.equal(w.taxed(two), true);
  assert.equal(w.taxed(one), true);
});

test("with tax off nothing asks for it", async () => {
  const w = world();
  await w.start("one");
  await w.addCard("one");
  const two = await w.start("two");
  const [saved] = (await w.billing.paymentMethods("two")).cards;
  await w.billing.makePrimary({ shopId: "two", cardId: saved.id });
  assert.equal(asksForTax(w.startAsked()), false);
  assert.equal(w.taxed(two), false);
});

test("a shop that comes back pays running costs from that day, not for its closed time or its old trial", async () => {
  const w = world({ start: "2026-12-01T00:00:00Z" });
  await w.start("fern");
  w.at("2026-12-13T00:00:00Z");
  await w.billing.endPlan({ shopId: "fern" });
  w.at("2026-12-16T12:00:00Z");
  await w.billing.reopen({ shopId: "fern" });
  await w.addCard("fern");
  w.at("2027-01-03T12:00:00Z");
  assert.deepEqual((await w.billing.billRunningCosts({ month: "2026-12", costs: { fern: 1000 } })).billed, [{ shopId: "fern", cents: 500 }]);

  const long = world();
  await long.start("moth");
  long.at("2026-10-15T00:00:00Z");
  await long.billing.endPlan({ shopId: "moth" });
  long.at("2027-02-10T00:00:00Z");
  await long.billing.reopen({ shopId: "moth" });
  await long.addCard("moth");
  long.at("2027-02-11T12:00:00Z");
  assert.deepEqual((await long.billing.billRunningCosts({ month: "2027-01", costs: { moth: 300 } })).billed, [{ shopId: "moth", cents: 0 }]);
  long.at("2027-04-02T12:00:00Z");
  assert.deepEqual((await long.billing.billRunningCosts({ month: "2027-03", costs: { moth: 300 } })).billed, [{ shopId: "moth", cents: 300 }], "a whole month back is paid in full");
});

test("the days a shop paid for before it closed are still billed when it comes back", async () => {
  const w = world({ start: "2026-10-01T00:00:00Z" });
  const fern = await w.start("fern");
  await w.addCard("fern");
  w.at("2026-11-20T00:00:00Z");
  await w.event("customer.subscription.updated", w.stripe.payMonth(fern.subscriptionId));
  w.at("2026-12-20T00:00:00Z");
  await w.billing.endPlan({ shopId: "fern" });
  w.at("2027-01-01T00:00:00Z");
  await w.billing.reopen({ shopId: "fern" });
  await w.addCard("fern");
  w.at("2027-01-03T12:00:00Z");
  // 19 of December's 31 days.
  assert.deepEqual((await w.billing.billRunningCosts({ month: "2026-12", costs: { fern: 3100 } })).billed, [{ shopId: "fern", cents: 1900 }]);
});

test("a brand-new second shop, with no trial, pays its whole measured month", async () => {
  const w = world({ start: "2026-12-01T00:00:00Z" });
  await w.start("one");
  await w.addCard("one");
  const two = await w.start("two");
  assert.equal(two.trialEnd ?? null, null);
  assert.equal(two.paidFrom, null);
});

test("texts sent in the free trial stay free when it ends partway through the month", async () => {
  const w = world({ start: "2026-11-10T00:00:00Z" });
  const moth = await w.start("moth");
  await w.addCard("moth");
  w.at(moth.trialEnd);
  await w.event("customer.subscription.updated", w.stripe.endTrial(moth.subscriptionId));
  w.at("2026-12-01T08:00:00Z");
  const cents = (_currency, parts) => parts * 2;
  assert.deepEqual((await w.billing.billTexts({ month: "2026-11", texts: { moth: { texts: 40, parts: 50, freeParts: 30 } }, cents })).billed, [{ shopId: "moth", cents: 40 }]);
});

test("the owner's estimate on a season's break shows the small fee they are billed", async () => {
  const w = world();
  const moth = await w.start("moth");
  await w.addCard("moth");
  await w.event("customer.subscription.updated", w.stripe.payMonth(moth.subscriptionId));
  await w.billing.pause({ shopId: "moth", months: 3 });
  const bill = w.stripe.billMonth(moth.subscriptionId);
  const { estimate } = await w.billing.costTracker({ shopId: "moth", meters: { get: async () => null } });
  assert.equal(bill.total, (await w.row("moth")).seasonPause.feeCents);
  assert.deepEqual(estimate.fee, { cents: bill.total, text: "$1.00" });
});
