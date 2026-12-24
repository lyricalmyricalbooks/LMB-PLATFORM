// Two ways to pay (code plan 6.19) against a pretend Stripe: switching to pay as you sell and back, the trial, a plan
// paused for want of a card, the stockroom alone refused, and the words the Plan & billing page shows.
import { TIERED_PRICES_ENV } from "./fakes.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createBilling, dateText } from "./billing.js";
import { createPaymentWay, payAsYouSellTerms, paymentWayRoutes, paymentWayView } from "./paymentWay.js";
import { fakeBillingStores, fakeBillingStripe, fakePlatformEmail } from "./fakes.js";
import { createStripeApi } from "../payments/stripeApi.js";
import { signatureHeader } from "../payments/stripeSignature.js";
import { fakeFeeLedgerStore } from "../payments/feeLedgerFakes.js";
import { liveSettings, platformSettings } from "../settings.js";
import { fakeAuditLog, fakeRegistry } from "../../setup/fakes.js";
import { activeTerms } from "../payments/payAsYouSell.js";

const SECRET = "whsec_billing_test";
const NOW = Date.parse("2026-10-28T12:00:00Z");
const DAY = 86400_000;
const ACCOUNT = { accountId: "acct-owner-1", email: "owner@example.com", name: "Ada" };
const SHOP = "moth-press";

async function make({ plan = "shop", live = { payAsYouSell: { on: true, basisPoints: 200 } } } = {}) {
  let clock = NOW;
  const stripe = fakeBillingStripe({ clock: () => Math.floor(clock / 1000) });
  const stores = fakeBillingStores();
  const registry = fakeRegistry();
  await registry.createShop(SHOP, { shopId: SHOP, plan, ownerEmail: ACCOUNT.email });
  const auditLog = fakeAuditLog();
  const email = fakePlatformEmail();
  const feeLedger = fakeFeeLedgerStore();
  const settings = platformSettings(TIERED_PRICES_ENV);
  const api = createStripeApi({ fetch: stripe.fetch, keys: { test: "sk_test_fake", live: null } });
  const deps = { stripe: api, mode: "test", settings, ...stores, registry, auditLog, email, now: () => clock };
  const billing = createBilling({ ...deps, webhookSecrets: [SECRET] });
  const ways = createPaymentWay({ ...deps, billing, feeLedger, live: async () => live });
  const event = (type, object) => {
    const rawBody = JSON.stringify({ id: `evt_${Math.random().toString(36).slice(2)}`, type, livemode: false, data: { object } });
    return billing.handleEvent({ headers: { "Stripe-Signature": signatureHeader(SECRET, rawBody, Math.floor(clock / 1000)) }, rawBody });
  };
  await billing.startTrial({ account: ACCOUNT, shopId: SHOP, pressName: "Moth Press", plan });
  const subId = () => stores.subscriptions.rows.get(SHOP).subscriptionId;
  return { stripe, stores, registry, email, billing, ways, event, feeLedger, settings, subId, tick: (ms) => { clock += ms; } };
}

const charged = (w) => w.stripe.requests.filter((r) => /\/v1\/invoices\/.+\/pay$/.test(r.path));

test("the terms: 2% and the plan's price as the cap; the stockroom alone is refused", async () => {
  const settings = platformSettings(TIERED_PRICES_ENV);
  const live = await liveSettings({ env: TIERED_PRICES_ENV });
  assert.deepEqual(live.payAsYouSell, { on: true, basisPoints: 200 });
  assert.deepEqual(payAsYouSellTerms({ plan: "shop", settings, live }), { basisPoints: 200, capMinor: 2900, currency: "CAD" });
  assert.deepEqual(payAsYouSellTerms({ plan: "both", settings, live }), { basisPoints: 200, capMinor: 3900, currency: "CAD" });
  assert.throws(() => payAsYouSellTerms({ plan: "stockroom", settings, live }), /stockroom on its own is paid monthly/);
  assert.throws(() => payAsYouSellTerms({ plan: "shop", settings, live: { payAsYouSell: { on: false, basisPoints: 200 } } }), /pays monthly/);
});

test("stockroom-only is refused in plain words and nothing changes", async () => {
  const w = await make({ plan: "stockroom" });
  await assert.rejects(w.ways.switchPaymentWay({ shopId: SHOP, to: "payAsYouSell" }), (err) => err.status === 400 && /stockroom on its own/.test(err.message));
  assert.equal(w.stores.subscriptions.rows.get(SHOP).cancelAtPeriodEnd, false);
  const view = paymentWayView(await w.ways.status(SHOP), w.settings);
  assert.deepEqual([view.lines, view.button, view.note], [["You pay $19 a month."], null, "The stockroom on its own is paid monthly."]);
});

test("during the trial the switch is at once, the trial takes no fee, and when it ends nothing is charged and no card is asked", async () => {
  const w = await make();
  const before = paymentWayView(await w.ways.status(SHOP), w.settings);
  assert.deepEqual(before.lines, ["You pay $29 a month.", "Or pay 2% of your website sales, never more than $29 a month. Switching starts now."]);
  assert.deepEqual(before.button, { label: "Switch to pay as you sell", to: "payAsYouSell" });

  const after = await w.ways.switchPaymentWay({ shopId: SHOP, to: "payAsYouSell" });
  assert.equal(after.changed, true);
  assert.equal(after.paymentWay, "payAsYouSell");
  const trialEnd = new Date(NOW + 14 * DAY).toISOString();
  assert.deepEqual(w.registry.shops.get(SHOP).payAsYouSell, { basisPoints: 200, capMinor: 2900, currency: "CAD", from: trialEnd, until: null });
  assert.equal(w.stripe.world.subscriptions.get(w.subId()).cancel_at_period_end, true);
  const view = paymentWayView(after, w.settings);
  assert.deepEqual(view.lines, ["You pay 2% of your website sales, never more than $29 a month.", `Your free trial takes no fee. Fees start on ${dateText(trialEnd)}.`]);
  assert.deepEqual([view.button.label, view.note], ["Switch to monthly", "No card is needed to pay as you sell."]);
  // Asking again changes nothing.
  assert.equal((await w.ways.switchPaymentWay({ shopId: SHOP, to: "payAsYouSell" })).changed, false);

  // The trial ends: Stripe ends the subscription. The shop stays open, nothing is charged, and no ending or card email.
  w.tick(14 * DAY);
  const sub = w.stripe.world.subscriptions.get(w.subId());
  sub.status = "canceled";
  assert.equal((await w.event("customer.subscription.deleted", w.stripe.subscription(sub.id))).status, 200);
  assert.equal(w.stores.subscriptions.rows.get(SHOP).access, "open");
  assert.equal(w.registry.shops.get(SHOP).billing.access, "open");
  assert.equal((await w.billing.status(SHOP)).paymentWay, "payAsYouSell");
  assert.deepEqual(w.email.list(), []);
  assert.deepEqual(charged(w), []);
});

test("from monthly mid-month: pay as you sell starts when the paid month ends, and can be undone until then", async () => {
  const w = await make();
  // Past the trial, with a card: an active monthly plan.
  w.tick(20 * DAY);
  const sub = w.stripe.world.subscriptions.get(w.subId());
  Object.assign(sub, { status: "active", default_payment_method: "pm_card_visa", periodEnd: Math.floor((NOW + 44 * DAY) / 1000) });
  await w.event("customer.subscription.updated", w.stripe.subscription(sub.id));

  const switched = await w.ways.switchPaymentWay({ shopId: SHOP, to: "payAsYouSell" });
  assert.equal(switched.paymentWay, "monthly", "still monthly until the paid month ends");
  assert.equal(switched.paymentWayChosen, "payAsYouSell");
  assert.equal(w.registry.shops.get(SHOP).payAsYouSell.from, new Date(NOW + 44 * DAY).toISOString());
  assert.deepEqual(paymentWayView(switched, w.settings).lines, [`You pay $29 a month until ${dateText("2026-12-11T12:00:00.000Z")}.`, "From then you pay 2% of your website sales, never more than $29 a month."]);

  // Back to monthly before it starts: the subscription simply goes on.
  const back = await w.ways.switchPaymentWay({ shopId: SHOP, to: "monthly" });
  assert.equal(back.paymentWay, "monthly");
  assert.equal(w.stripe.world.subscriptions.get(sub.id).cancel_at_period_end, false);
  assert.equal(w.registry.shops.get(SHOP).payAsYouSell, null);
  assert.equal(w.stripe.world.subscriptions.size, 1);
});

test("from pay as you sell to monthly: a new plan starts with the next billing month, free until then, card asked then", async () => {
  const w = await make();
  await w.ways.switchPaymentWay({ shopId: SHOP, to: "payAsYouSell" });
  w.tick(14 * DAY);
  const old = w.stripe.world.subscriptions.get(w.subId());
  old.status = "canceled";
  await w.event("customer.subscription.deleted", w.stripe.subscription(old.id));
  // Fees this month: $4.20 so far.
  const terms = w.registry.shops.get(SHOP).payAsYouSell;
  await w.feeLedger.update(SHOP, terms.from.slice(0, 10), () => ({ shopId: SHOP, capMinor: 2900, entries: { a: { key: "a", feeMinor: 420, state: "taken", refunds: {} } } }));
  w.tick(3 * DAY);
  const status = await w.ways.status(SHOP);
  assert.deepEqual(paymentWayView(status, w.settings).lines, ["You pay 2% of your website sales, never more than $29 a month.", `This month so far: $4.20. A new month starts on ${dateText("2026-12-11T12:00:00.000Z")}.`]);

  const switched = await w.ways.switchPaymentWay({ shopId: SHOP, to: "monthly" });
  assert.equal(switched.paymentWay, "payAsYouSell", "until this billing month ends");
  const next = w.stripe.requests.filter((r) => r.method === "POST" && r.path === "/v1/subscriptions").at(-1);
  assert.equal(next.params.trial_end, String(Date.parse("2026-12-11T12:00:00.000Z") / 1000));
  assert.equal(next.params["trial_settings[end_behavior][missing_payment_method]"], "pause");
  assert.equal(next.headers["Idempotency-Key"], "subscription-moth-press-2");
  assert.equal(w.registry.shops.get(SHOP).payAsYouSell.until, "2026-12-11T12:00:00.000Z");
  assert.deepEqual(paymentWayView(switched, w.settings).lines, [`You pay 2% of your website sales, never more than $29 a month until ${dateText("2026-12-11T12:00:00.000Z")}.`, "From then you pay $29 a month."]);
  assert.equal(paymentWayView(switched, w.settings).note, "We'll ask for a card then.");
  assert.equal((await w.ways.switchPaymentWay({ shopId: SHOP, to: "monthly" })).changed, false, "asking twice makes one plan");
  assert.equal(w.stripe.world.subscriptions.size, 2);
  assert.deepEqual(charged(w), []);

  // The month ends: monthly from now on.
  w.tick(30 * DAY);
  assert.equal((await w.ways.status(SHOP)).paymentWay, "monthly");
});

test("a plan paused for want of a card ends, and the shop opens on pay as you sell at once", async () => {
  const w = await make();
  w.tick(14 * DAY);
  await w.event("customer.subscription.paused", w.stripe.endTrial(w.subId()));
  assert.equal(w.stores.subscriptions.rows.get(SHOP).access, "paused");
  const switched = await w.ways.switchPaymentWay({ shopId: SHOP, to: "payAsYouSell" });
  assert.equal(switched.paymentWay, "payAsYouSell");
  assert.equal(switched.access, "open");
  assert.equal(w.stripe.world.subscriptions.get(w.subId()).status, "canceled");
  assert.equal(w.registry.shops.get(SHOP).payAsYouSell.from, new Date(NOW + 14 * DAY).toISOString());
  assert.deepEqual(charged(w), []);
});

test("a new choice is refused when the option is off", async () => {
  const off = await make({ live: { payAsYouSell: { on: false, basisPoints: 200 } } });
  await assert.rejects(off.ways.switchPaymentWay({ shopId: SHOP, to: "payAsYouSell" }), (err) => err.status === 409 && /pays monthly/.test(err.message));
  const view = paymentWayView(await off.ways.status(SHOP), off.settings);
  assert.deepEqual([view.lines, view.button, view.note], [["You pay $29 a month."], null, ""]);
  assert.equal(await off.ways.share(), 0);
});

test("turned off while a shop pays this way: it keeps its terms, can leave, and can't come back", async () => {
  const live = { payAsYouSell: { on: true, basisPoints: 200 } };
  const w = await make({ live });
  await w.ways.switchPaymentWay({ shopId: SHOP, to: "payAsYouSell" });
  const terms = w.registry.shops.get(SHOP).payAsYouSell;
  live.payAsYouSell.on = false;
  assert.equal((await w.ways.status(SHOP)).paymentWay, "payAsYouSell");
  assert.deepEqual(w.registry.shops.get(SHOP).payAsYouSell, terms);
  assert.equal(paymentWayView(await w.ways.status(SHOP), w.settings).button.to, "monthly");
  // Past the trial, so leaving waits for the end of the billing month: no way back is offered or taken meanwhile.
  w.tick(20 * DAY);
  w.stripe.world.subscriptions.get(w.subId()).status = "canceled";
  await w.event("customer.subscription.deleted", w.stripe.subscription(w.subId()));
  const leaving = await w.ways.switchPaymentWay({ shopId: SHOP, to: "monthly" });
  assert.equal(paymentWayView(leaving, w.settings).button, null);
  await assert.rejects(w.ways.switchPaymentWay({ shopId: SHOP, to: "payAsYouSell" }), { status: 409 });
});

test("the page's two calls check the owner and answer the section's words", async () => {
  const w = await make();
  const asked = [];
  const routes = paymentWayRoutes({ paymentWay: w.ways, settings: w.settings, ownerOnly: async (claims, shopId) => { asked.push([claims.email, shopId]); if (claims.email !== ACCOUNT.email) throw Object.assign(new Error("Only the shop's owner can do that."), { status: 403 }); } });
  const read = await routes["POST /api/billing/payment-way"]({ email: ACCOUNT.email }, { body: { shopId: SHOP } });
  assert.equal(read.view.id, "payment-way");
  const switched = await routes["POST /api/billing/payment-way/switch"]({ email: ACCOUNT.email }, { body: { shopId: SHOP, to: "payAsYouSell" } });
  assert.equal(switched.changed, true);
  assert.equal(switched.view.button.label, "Switch to monthly");
  await assert.rejects(routes["POST /api/billing/payment-way/switch"]({ email: "someone@example.com" }, { body: { shopId: SHOP, to: "monthly" } }), /owner/);
  assert.equal(asked.length, 3);
  await assert.rejects(w.ways.switchPaymentWay({ shopId: SHOP, to: "yearly" }), /monthly or pay as you sell/);
});

test("a press paying as they sell can add the stockroom (the cap follows the price) but not keep the stockroom alone", async () => {
  const w = await make();
  await w.ways.switchPaymentWay({ shopId: SHOP, to: "payAsYouSell" });
  w.tick(14 * DAY);
  const sub = w.stripe.world.subscriptions.get(w.subId());
  sub.status = "canceled";
  await w.event("customer.subscription.deleted", w.stripe.subscription(sub.id));
  const cap = w.registry.shops.get(SHOP).payAsYouSell.capMinor;
  assert.equal(cap, 2900);

  await assert.rejects(w.billing.changePlan({ shopId: SHOP, plan: "stockroom" }), (error) => error.status === 409 && /switch to paying monthly first/.test(error.message));
  assert.equal(w.registry.shops.get(SHOP).plan, "shop", "nothing changed");

  const requests = w.stripe.requests.length;
  const after = await w.billing.changePlan({ shopId: SHOP, plan: "both" });
  assert.equal(after.changed, true);
  assert.equal(w.stripe.requests.length, requests, "no subscription runs, so Stripe isn't asked");
  assert.equal(w.registry.shops.get(SHOP).plan, "both", "the stockroom opens at once");
  assert.equal(w.registry.shops.get(SHOP).payAsYouSell.capMinor, 3900, "the cap follows the price");
  assert.equal(w.registry.shops.get(SHOP).payAsYouSell.basisPoints, 200, "the share of each sale stays as chosen");
  assert.equal(w.stores.subscriptions.rows.get(SHOP).access, "open");

  // Monthly is chosen; until it starts the pay-as-you-sell terms still apply, so dropping the stockroom brings the cap back.
  await w.ways.switchPaymentWay({ shopId: SHOP, to: "monthly" });
  assert.ok(w.registry.shops.get(SHOP).payAsYouSell.until, "pay as you sell runs to the end of this month");
  await w.billing.changePlan({ shopId: SHOP, plan: "shop" });
  assert.equal(w.registry.shops.get(SHOP).payAsYouSell.capMinor, 2900, "the cap follows the price down again");
});

test("after a switch to pay as you sell the plan isn't shown as cancelled, and Keep can't bring back the monthly bill on top of the fees", async () => {
  const w = await make();
  await w.ways.switchPaymentWay({ shopId: SHOP, to: "payAsYouSell" });
  assert.equal(w.stripe.world.subscriptions.get(w.subId()).cancel_at_period_end, true, "Stripe's cancel is the switch");
  const status = await w.billing.status(SHOP);
  assert.equal(status.cancelAtPeriodEnd, false, "no Cancelled badge and no Keep my plan button");
  assert.equal(w.registry.shops.get(SHOP).billing.cancelAtPeriodEnd, false, "the control room doesn't count it as leaving");
  await assert.rejects(w.billing.keep({ shopId: SHOP }), (error) => error.status === 409 && /switch under How you pay/.test(error.message));
  assert.equal(w.stripe.world.subscriptions.get(w.subId()).cancel_at_period_end, true, "Stripe still ends the monthly plan");
  assert.equal(w.stores.subscriptions.rows.get(SHOP).paymentWay, "payAsYouSell");
});

test("a press paying as they sell can cancel: fees stop when the billing month ends, Keep undoes it until then, and the shop closes after", async () => {
  const w = await make();
  await w.ways.switchPaymentWay({ shopId: SHOP, to: "payAsYouSell" });
  w.tick(14 * DAY);
  const sub = w.stripe.world.subscriptions.get(w.subId());
  sub.status = "canceled";
  await w.event("customer.subscription.deleted", w.stripe.subscription(sub.id));
  w.tick(3 * DAY);
  const monthEnd = "2026-12-11T12:00:00.000Z";
  assert.equal((await w.billing.status(SHOP)).cancelEndsAt, monthEnd, "the page says when a cancel would close the shop");

  const cancelled = await w.billing.cancel({ shopId: SHOP, reason: "price" });
  assert.equal(cancelled.payAsYouSell.until, monthEnd);
  assert.equal(w.registry.shops.get(SHOP).payAsYouSell.until, monthEnd, "services/payments stops taking fees then");
  assert.equal(activeTerms(w.registry.shops.get(SHOP), Date.parse(monthEnd)), null);
  const status = await w.billing.status(SHOP);
  assert.deepEqual([status.cancelAtPeriodEnd, status.cancelEndsAt, status.access], [true, monthEnd, "open"]);
  assert.deepEqual([w.registry.shops.get(SHOP).billing.cancelAtPeriodEnd, w.registry.shops.get(SHOP).billing.endsAt], [true, monthEnd]);
  assert.deepEqual(w.email.list().map((m) => [m.kind, m.data.date]), [["subscription-cancelled", dateText(monthEnd)]]);
  assert.equal((await w.billing.cancel({ shopId: SHOP })).payAsYouSell.until, monthEnd, "asking twice changes nothing");

  // Changed their mind: Keep takes the end date away, and nothing in Stripe starts a monthly bill.
  const requests = w.stripe.requests.length;
  const kept = await w.billing.keep({ shopId: SHOP });
  assert.equal(kept.payAsYouSell.until, null);
  assert.equal(kept.leaving.keptAt, new Date(NOW + 17 * DAY).toISOString());
  assert.equal(w.registry.shops.get(SHOP).payAsYouSell.until, null);
  assert.equal(w.stripe.requests.length, requests);
  assert.equal((await w.billing.status(SHOP)).cancelAtPeriodEnd, false);

  // Cancelled again; the month ends and the daily sweep closes the shop, so the closing sweep takes over.
  await w.billing.cancel({ shopId: SHOP });
  w.tick(30 * DAY);
  await w.billing.closeDroppedApps();
  assert.equal(w.stores.subscriptions.rows.get(SHOP).access, "closed");
  assert.equal(w.registry.shops.get(SHOP).billing.access, "closed");
  assert.equal(activeTerms(w.registry.shops.get(SHOP), NOW + 47 * DAY), null, "no fee is ever taken again");
  assert.deepEqual(charged(w), []);
});

test("cancelling pay as you sell during the trial ends it with the trial: no fee is ever taken", async () => {
  const w = await make();
  await w.ways.switchPaymentWay({ shopId: SHOP, to: "payAsYouSell" });
  const trialEnd = new Date(NOW + 14 * DAY).toISOString();
  await w.billing.cancel({ shopId: SHOP });
  assert.equal(w.registry.shops.get(SHOP).payAsYouSell.until, trialEnd);
  assert.equal(activeTerms(w.registry.shops.get(SHOP), Date.parse(trialEnd)), null);
  // Stripe ends the trial's plan that day: the shop closes, as any cancelled plan does.
  w.tick(14 * DAY);
  const sub = w.stripe.world.subscriptions.get(w.subId());
  sub.status = "canceled";
  await w.event("customer.subscription.deleted", w.stripe.subscription(sub.id));
  assert.equal(w.stores.subscriptions.rows.get(SHOP).access, "closed");
});
