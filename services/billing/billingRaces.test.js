// Things that happen at the same moment, stop halfway or happen twice (28 December 2026): two changes to one shop's
// billing record, a switch of payment way there and back in a day, a sign-up that stopped before its plan was saved, and
// the words an email or a new plan takes from the bill it is about.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createBilling } from "./billing.js";
import { createPaymentWay } from "./paymentWay.js";
import { feeInBill } from "./shopReferrals.js";
import { TIERED_PRICES_ENV, fakeBillingStores, fakeBillingStripe, fakePlatformEmail } from "./fakes.js";
import { createStripeApi } from "../payments/stripeApi.js";
import { signatureHeader } from "../payments/stripeSignature.js";
import { platformSettings } from "../settings.js";
import { fakeAuditLog, fakeRegistry } from "../../setup/fakes.js";

const SECRET = "whsec_races_test";
const DAY = 86_400_000;
const ACCOUNT = { accountId: "ada", email: "ada@example.com", name: "Ada" };
const SHOP = "moth-press";

async function make({ country = "CA", start = true } = {}) {
  const clock = { now: Date.parse("2026-10-28T12:00:00Z") };
  const stripe = fakeBillingStripe({ clock: () => Math.floor(clock.now / 1000) });
  const stores = fakeBillingStores();
  const registry = fakeRegistry();
  await registry.createShop(SHOP, { shopId: SHOP, plan: "shop", status: "live", ownerEmail: ACCOUNT.email });
  const email = fakePlatformEmail();
  const settings = platformSettings(TIERED_PRICES_ENV);
  const deps = {
    stripe: createStripeApi({ fetch: stripe.fetch, keys: { test: "sk_test_fake", live: null } }),
    mode: "test", settings, ...stores, registry, auditLog: fakeAuditLog(), email, now: () => clock.now, sleep: async () => {},
  };
  const billing = createBilling({ ...deps, webhookSecrets: [SECRET] });
  const ways = createPaymentWay({ ...deps, billing, live: async () => ({ payAsYouSell: { on: true, basisPoints: 200 } }) });
  let n = 0;
  const event = (type, object) => {
    const rawBody = JSON.stringify({ id: `evt_${(n += 1)}`, type, livemode: false, created: Math.floor(clock.now / 1000) + n, data: { object } });
    return billing.handleEvent({ headers: { "Stripe-Signature": signatureHeader(SECRET, rawBody, Math.floor(clock.now / 1000)) }, rawBody });
  };
  if (start) await billing.startTrial({ account: ACCOUNT, shopId: SHOP, pressName: "Moth Press", plan: "shop", country });
  const row = (shopId = SHOP) => stores.subscriptions.rows.get(shopId);
  const sub = () => stripe.world.subscriptions.get(row().subscriptionId);
  return { clock, stripe, stores, registry, email, billing, ways, event, row, sub };
}

test("a card added while Stripe's payment news arrives: both are kept, and the copies follow the newest record", async () => {
  const w = await make();
  const failed = { id: "in_1", object: "invoice", subscription: w.row().subscriptionId, amount_due: 2900, currency: "cad", attempt_count: 1 };
  const active = { ...w.stripe.subscription(w.row().subscriptionId), status: "past_due", default_payment_method: "pm_card_visa" };
  const answers = await Promise.all([w.event("invoice.payment_failed", failed), w.event("customer.subscription.updated", active), w.billing.setEmailLanguage({ shopId: SHOP, language: "fr" }).catch((error) => error)]);
  assert.deepEqual(answers.slice(0, 2).map((a) => a.status), [200, 200]);
  assert.equal(w.row().status, "past_due");
  assert.equal(w.row().hasCard, true);
  assert.equal(w.row().paymentProblem?.invoiceId, "in_1");
  assert.equal(w.row().language, "fr");
  const copy = (await w.registry.getShop(SHOP)).billing;
  assert.deepEqual([copy.status, copy.hasCard, copy.language], ["past_due", true, "fr"]);
});

test("switching how the shop pays while an event is handled keeps both", async () => {
  const w = await make();
  const cost = { id: "in_2", object: "invoice", subscription: w.row().subscriptionId, amount_paid: 100, currency: "cad" };
  await Promise.all([w.ways.switchPaymentWay({ shopId: SHOP, to: "payAsYouSell" }), w.event("invoice.paid", cost)]);
  assert.equal(w.row().paymentWay, "payAsYouSell");
  assert.equal(w.row().lastPaidInvoiceId, "in_2");
});

test("there, back and there again in one day: each switch reaches Stripe", async () => {
  const w = await make();
  for (const [to, cancels] of [["payAsYouSell", true], ["monthly", false], ["payAsYouSell", true], ["monthly", false]]) {
    await w.ways.switchPaymentWay({ shopId: SHOP, to });
    assert.equal(w.sub().cancel_at_period_end, cancels, to);
    assert.equal(w.row().cancelAtPeriodEnd, cancels, to);
  }
});

test("a switch that stopped before it was saved asks Stripe once more under the same key", async () => {
  const w = await make();
  const { update } = w.stores.subscriptions;
  w.stores.subscriptions.update = async () => { throw new Error("the store is down (pretend)"); };
  await assert.rejects(w.ways.switchPaymentWay({ shopId: SHOP, to: "payAsYouSell" }));
  w.stores.subscriptions.update = update;
  await w.ways.switchPaymentWay({ shopId: SHOP, to: "payAsYouSell" });
  const keys = w.stripe.requests.filter((r) => r.method === "POST" && r.params.cancel_at_period_end === "true").map((r) => r.headers["Idempotency-Key"]);
  assert.equal(keys.length, 2);
  assert.equal(new Set(keys).size, 1);
});

test("a US-dollar shop goes back to monthly in US dollars, and keeps the fee it starts on", async () => {
  const w = await make({ country: "US" });
  assert.equal(w.row().currency, "USD");
  const { feeCents } = w.row();
  await w.ways.switchPaymentWay({ shopId: SHOP, to: "payAsYouSell" });
  assert.equal(w.row().payAsYouSell.currency, "USD");
  w.clock.now += 14 * DAY;
  w.sub().status = "canceled";
  await w.event("customer.subscription.deleted", w.stripe.subscription(w.row().subscriptionId));
  await w.stores.subscriptions.update(SHOP, (row) => ({ ...row, feeCents: 1 }));
  w.clock.now += 3 * DAY;
  await w.ways.switchPaymentWay({ shopId: SHOP, to: "monthly" });
  assert.equal(w.stripe.world.prices.get(w.sub().price).currency.toLowerCase(), "usd");
  assert.equal(w.row().feeCents, feeCents, "today's fee, in US dollars");
  assert.equal(w.stripe.world.prices.get(w.sub().price).unit_amount, feeCents);
});

test("no 'your trial is ending' email to a shop that already cancelled or pays as it sells", async () => {
  for (const leave of [(w) => w.billing.cancel({ shopId: SHOP }), (w) => w.ways.switchPaymentWay({ shopId: SHOP, to: "payAsYouSell" })]) {
    const w = await make();
    await leave(w);
    assert.equal((await w.event("customer.subscription.trial_will_end", w.stripe.subscription(w.row().subscriptionId))).status, 200);
    assert.equal(w.email.list().filter((m) => m.kind === "trial-ending").length, 0);
  }
});

test("a receipt's dates are the plan's month, whatever line the bill starts with", async () => {
  const w = await make();
  const at = (day) => Date.parse(`${day}T12:00:00Z`) / 1000;
  await w.event("invoice.paid", {
    id: "in_3", object: "invoice", subscription: w.row().subscriptionId, amount_paid: 3114, currency: "cad",
    lines: { data: [{ amount: 214, period: { start: at("2026-12-01"), end: at("2026-12-01") } }, { amount: 2900, period: { start: at("2026-12-01"), end: at("2027-01-01") } }] },
  });
  const { from, to } = w.email.list().find((m) => m.kind === "bill-paid").data;
  assert.deepEqual([from, to], ["December 1, 2026", "January 1, 2027"]);
});

test("the shop helper's bill is a cost passed on, not the platform's fee a friend's month takes off", () => {
  assert.equal(feeInBill({ lines: { data: [{ amount: 2900 }, { amount: 700, metadata: { lmb_kind: "helper" } }] } }), 2900);
});

test("a sign-up that stops after Stripe answered: the next try finds the same trial, and the account's one trial is used", async () => {
  const w = await make({ start: false });
  const start = (shopId = SHOP) => w.billing.startTrial({ account: ACCOUNT, shopId, pressName: "Moth Press", plan: "shop" });
  const { update } = w.stores.subscriptions;
  w.stores.subscriptions.update = async () => { throw new Error("the store is down (pretend)"); };
  await assert.rejects(start());
  w.stores.subscriptions.update = update;
  assert.equal((await start()).status, "trialing");
  assert.equal(w.stripe.world.subscriptions.size, 1);
  assert.equal((await start("press-two")).status, "incomplete", "no second free trial");
});

test("a sign-up that stops before the trial is marked used is marked on the next ask, and gives no second trial meanwhile", async () => {
  const w = await make({ start: false });
  const start = (shopId = SHOP) => w.billing.startTrial({ account: ACCOUNT, shopId, pressName: "Moth Press", plan: "shop" });
  const { set } = w.stores.customers;
  w.stores.customers.set = async (id, row) => { if (row.trialUsedAt) throw new Error("the store is down (pretend)"); return set(id, row); };
  await assert.rejects(start());
  w.stores.customers.set = set;
  assert.equal((await start("press-two")).status, "incomplete");
  await start();
  assert.ok((await w.stores.customers.get("ada")).trialUsedAt);
});
