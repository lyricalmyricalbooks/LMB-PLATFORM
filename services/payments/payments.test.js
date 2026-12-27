import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { formEncode, createStripeApi, StripeApiError, DEFAULT_STRIPE_API_VERSION, STRIPE_V2_API_VERSION } from "./stripeApi.js";
import { signatureHeader, verifySignature } from "./stripeSignature.js";
import { feeFor, feeForShop, readFeeSettings } from "./fees.js";
import { readServiceConfig } from "./config.js";
import { createPaymentService, shopWebhookUrl, SHOP_OP_NAMES } from "./service.js";
import { handlePayments } from "./http.js";
import { createPaymentsFromEnv, platformBillingStripe, setupClient } from "./index.js";
import { fakeAccounts, fakeDeliver, fakeStripeFetch } from "./fakes.js";
import { fakeAuditLog, fakeProfileFiles, fakeRegistry } from "../../setup/fakes.js";
import { connectPaymentsStep } from "../../setup/payments.js";
import { hashServiceKey } from "../email/http.js";
import { TEMPLATES } from "../email/templates.js";
import { platformSettings } from "../settings.js";

const SHOP = "moth-press";
const KEY = "shop-service-key-moth-press-0123456789abcdef";
const WHSEC_LIVE = "whsec_live_platform_test_only";
const WHSEC_TEST = "whsec_test_platform_test_only";
const NOW = Date.parse("2026-10-28T12:00:00Z");
const ENV = {
  STRIPE_PLATFORM_LIVE_KEY: "sk_live_platform_fake",
  STRIPE_PLATFORM_TEST_KEY: "sk_test_platform_fake",
  STRIPE_CONNECT_WEBHOOK_SECRET_LIVE: WHSEC_LIVE,
  STRIPE_CONNECT_WEBHOOK_SECRET_TEST: `whsec_old_rolled, ${WHSEC_TEST}`,
};

function shopRow(fields = {}) {
  return {
    shopId: SHOP, projectId: SHOP, pressName: "Moth Press", ownerEmail: "owner@example.com", region: "northamerica-northeast1",
    status: "live", serviceKeyHash: hashServiceKey(KEY), payments: { provider: "stripe", accountId: "acct_moth", mode: "live", chargesEnabled: true }, ...fields,
  };
}

// The email service's platform door: one email per idempotency key, like the real one's sent log.
function fakeEmail({ fail = false } = {}) {
  const sent = new Map();
  return {
    sent,
    fail,
    async sendPlatform(message) {
      if (this.fail) throw new Error("Resend is down");
      if (!sent.has(message.idempotencyKey)) sent.set(message.idempotencyKey, message);
      return { id: "email_1" };
    },
  };
}

async function world({ env = {}, row = shopRow(), deliverStatus = 200, email = null, answers = [], cardsNews = undefined } = {}) {
  const stripe = fakeStripeFetch(answers);
  const registry = fakeRegistry();
  if (row) await registry.createShop(row.shopId, row);
  const auditLog = fakeAuditLog();
  const accounts = fakeAccounts();
  const { deliver, delivered } = fakeDeliver(deliverStatus);
  const config = readServiceConfig({ ...ENV, ...env });
  const service = createPaymentService({ stripe: createStripeApi({ fetch: stripe.fetch, keys: config.keys }), registry, auditLog, accounts, deliver, config, email, ...(cardsNews ? { cardsNews } : {}), now: () => NOW });
  const call = (op, args = {}, mode = "live", headers = { "X-Shop-Id": SHOP, Authorization: `Bearer ${KEY}` }) => service.shopCall({ headers, body: { op, mode, args } });
  return { stripe, registry, auditLog, accounts, delivered, service, call };
}

const intentArgs = (fields = {}) => ({ params: { amount: 4000, currency: "cad", metadata: { order_id: "order1" }, ...fields }, idempotencyKey: "order1-card" });

// ── Stripe's REST API ─────────────────────────────────────────────────────────────────────────────────────────────

test("parameters are form-encoded the way Stripe reads them", () => {
  const text = formEncode({ amount: 100, metadata: { order_id: "o 1" }, expand: ["latest_charge"], line_items: [{ quantity: 2, price_data: { unit_amount: 50 } }], skip: undefined });
  assert.equal(decodeURIComponent(text), "amount=100&metadata[order_id]=o 1&expand[]=latest_charge&line_items[0][quantity]=2&line_items[0][price_data][unit_amount]=50");
});

test("each Stripe call carries the mode's key, the press's account and the idempotency key", async () => {
  const { fetch, requests } = fakeStripeFetch();
  const api = createStripeApi({ fetch, keys: { live: "sk_live_x", test: "sk_test_x" } });
  await api.call("test", "POST", "/v1/payment_intents", { params: { amount: 5 }, account: "acct_a", idempotencyKey: "k1" });
  await api.call("live", "GET", "/v1/accounts/acct_fake1", {}).catch(() => {});
  assert.deepEqual(requests[0].headers, { Authorization: "Bearer sk_test_x", "Stripe-Version": DEFAULT_STRIPE_API_VERSION, "Stripe-Account": "acct_a", "Idempotency-Key": "k1", "Content-Type": "application/x-www-form-urlencoded" });
  assert.equal(requests[1].headers.Authorization, "Bearer sk_live_x");
  assert.equal(requests[1].headers["Stripe-Account"], undefined);
});

test("every Stripe call pins the API version, from one setting; a wrong setting stops the service at start (plan 15.2)", async () => {
  const { fetch, requests } = fakeStripeFetch();
  const api = createStripeApi({ fetch, keys: { live: "sk_live_x", test: "sk_test_x" } });
  await api.call("test", "GET", "/v1/refunds", {});
  await api.call("live", "POST", "/v1/refunds", { params: { amount: 1 } }).catch(() => {});
  for (const request of requests) assert.equal(request.headers["Stripe-Version"], DEFAULT_STRIPE_API_VERSION);
  const set = createStripeApi({ fetch, keys: { test: "sk_test_x" }, apiVersion: "2026-01-01.fig" });
  await set.call("test", "GET", "/v1/refunds", {});
  assert.equal(requests.at(-1).headers["Stripe-Version"], "2026-01-01.fig");
  assert.equal(readServiceConfig({}).stripeApiVersion, DEFAULT_STRIPE_API_VERSION);
  assert.equal(readServiceConfig({ STRIPE_API_VERSION: "2026-01-01.fig" }).stripeApiVersion, "2026-01-01.fig");
  assert.throws(() => readServiceConfig({ STRIPE_API_VERSION: "latest" }), /STRIPE_API_VERSION must be a Stripe version name/);
  assert.throws(() => createStripeApi({ fetch, keys: {}, apiVersion: "" }), /not a Stripe version name/);
  // The billing client built from the same environment pins it too.
  const billing = platformBillingStripe({ env: { STRIPE_PLATFORM_TEST_KEY: "sk_test_x", STRIPE_API_VERSION: "2026-01-01.fig" }, fetch });
  await billing.call("test", "GET", "/v1/refunds", {});
  assert.equal(requests.at(-1).headers["Stripe-Version"], "2026-01-01.fig");
});

test("Stripe's refusals keep their type, code and status; a missing key or a dropped line is a plain refusal", async () => {
  const { fetch } = fakeStripeFetch([{ status: 402, body: { error: { type: "card_error", code: "card_declined", message: "Declined" } } }, "network"]);
  const api = createStripeApi({ fetch, keys: { live: "sk_live_x" } });
  await assert.rejects(api.call("live", "POST", "/v1/refunds", {}), (err) => err instanceof StripeApiError && err.code === "card_declined" && err.statusCode === 402);
  await assert.rejects(api.call("live", "GET", "/v1/refunds", {}), (err) => err.type === "api_connection_error");
  await assert.rejects(api.call("test", "GET", "/v1/refunds", {}), (err) => err.code === "platform_key_missing" && err.statusCode === 503);
});

test("Stripe's webhook signature is checked like Stripe does: right secret, unchanged body, recent time", () => {
  const body = '{"id":"evt_1"}';
  const t = Math.floor(NOW / 1000);
  const header = signatureHeader("whsec_a", body, t);
  assert.equal(verifySignature("whsec_a", body, header, { now: NOW }), true);
  assert.equal(verifySignature("whsec_b", body, header, { now: NOW }), false);
  assert.equal(verifySignature("whsec_a", body.replace("1", "2"), header, { now: NOW }), false);
  assert.equal(verifySignature("whsec_a", body, header, { now: NOW + 301_000 }), false);
  assert.equal(verifySignature("whsec_a", body, `t=${t},v1=bad,${header.split(",")[1]}`, { now: NOW }), true, "any v1 may match");
  assert.equal(verifySignature(["whsec_new", "whsec_a"], body, header, { now: NOW }), true, "rotating array accepts old or new secret");
  assert.equal(verifySignature(["whsec_new", "whsec_other"], body, header, { now: NOW }), false);
  assert.equal(verifySignature("whsec_a", body, undefined, { now: NOW }), false);
});

// ── Settings and the fee ──────────────────────────────────────────────────────────────────────────────────────────

test("the platform fee is 0% by default and refunded with refunds", () => {
  assert.deepEqual(readFeeSettings({}), { basisPoints: 0, refunded: true });
  assert.deepEqual(readFeeSettings({ PLATFORM_FEE_BASIS_POINTS: "250", PLATFORM_FEE_REFUNDED: "false" }), { basisPoints: 250, refunded: false });
  for (const bad of [{ PLATFORM_FEE_BASIS_POINTS: "2.5" }, { PLATFORM_FEE_BASIS_POINTS: "-1" }, { PLATFORM_FEE_BASIS_POINTS: "10001" }, { PLATFORM_FEE_REFUNDED: "yes" }]) {
    assert.throws(() => readFeeSettings(bad), /must be/);
  }
});

test("a shop's own fee setting replaces the platform default, value by value", () => {
  const defaults = { basisPoints: 200, refunded: true };
  assert.deepEqual(feeForShop({}, defaults), defaults);
  assert.deepEqual(feeForShop({ platformFee: { basisPoints: 0 } }, defaults), { basisPoints: 0, refunded: true });
  assert.deepEqual(feeForShop({ platformFee: { refunded: false } }, defaults), { basisPoints: 200, refunded: false });
  assert.throws(() => feeForShop({ platformFee: { basisPoints: "lots" } }, defaults), /platformFee.basisPoints/);
});

test("the fee rounds down to the cent and never exceeds the payment", () => {
  assert.equal(feeFor(4000, { basisPoints: 250 }), 100);
  assert.equal(feeFor(999, { basisPoints: 250 }), 24);
  assert.equal(feeFor(100, { basisPoints: 10000 }), 100);
  assert.equal(feeFor(0, { basisPoints: 250 }), 0);
  assert.equal(feeFor(4000, { basisPoints: 0 }), 0);
});

test("a platform key in the wrong slot stops the service", () => {
  assert.throws(() => readServiceConfig({ STRIPE_PLATFORM_LIVE_KEY: "sk_test_x" }), /not a live secret key/);
  assert.throws(() => readServiceConfig({ STRIPE_PLATFORM_TEST_KEY: "sk_live_x" }), /not a test secret key/);
  assert.deepEqual(readServiceConfig(ENV).webhookSecrets.test, ["whsec_old_rolled", WHSEC_TEST]);
});

// ── Shop calls: who is asking ─────────────────────────────────────────────────────────────────────────────────────

test("only a shop with its own service key gets in, with one answer for every refusal", async () => {
  const { call, stripe } = await world();
  const answers = [
    await call("paymentIntents.create", intentArgs(), "live", { "X-Shop-Id": SHOP, Authorization: "Bearer wrong-key-wrong-key-wrong-key-wrong" }),
    await call("paymentIntents.create", intentArgs(), "live", { "X-Shop-Id": "other-press", Authorization: `Bearer ${KEY}` }),
    await call("paymentIntents.create", intentArgs(), "live", { Authorization: `Bearer ${KEY}` }),
    await call("paymentIntents.create", intentArgs(), "live", { "X-Shop-Id": SHOP }),
  ];
  for (const answer of answers) assert.deepEqual([answer.status, answer.body.error.code], [401, "unknown_shop"]);
  assert.equal(stripe.requests.length, 0);
});

test("a closed shop, one without a Stripe account, or a Square shop that never had one, is refused before Stripe is asked", async () => {
  const closure = { by: "admin@example.com", reason: "sold stolen cards", at: "2026-10-28T12:00:00Z" };
  for (const [row, status, code] of [[shopRow({ status: "abandoned" }), 403, "shop_closed"], [shopRow({ closure }), 403, "shop_closed"], [shopRow({ payments: undefined }), 409, "no_account"], [shopRow({ payments: { provider: "square", accountId: "L1" } }), 409, "no_account"]]) {
    const { call, stripe } = await world({ row });
    const answer = await call("paymentIntents.create", intentArgs());
    assert.deepEqual([answer.status, answer.body.error.code], [status, code]);
    assert.equal(stripe.requests.length, 0);
  }
});

test("a new press takes no real money until Stripe has checked them; test payments and lookups still work", async () => {
  const fresh = { provider: "stripe", accountId: "acct_moth", mode: "live" };
  const { call, stripe, registry } = await world({ row: shopRow({ payments: fresh }) });
  stripe.world.accounts.set("acct_moth", { id: "acct_moth", charges_enabled: false, payouts_enabled: false, details_submitted: true });
  for (const op of ["paymentIntents.create", "checkout.sessions.create"]) {
    const answer = await call(op, op === "paymentIntents.create" ? intentArgs() : { params: { mode: "payment" }, idempotencyKey: "order1-session" });
    assert.deepEqual([answer.status, answer.body.error.code], [403, "not_checked"], op);
  }
  assert.ok(!stripe.requests.some((r) => r.method === "POST"), "nothing was created at Stripe");
  assert.equal((await call("paymentIntents.create", intentArgs(), "test")).status, 200, "a test payment needs no check");

  // Stripe says yes (here without the account.updated event ever arriving): the next payment goes through, and the
  // answer is kept so Stripe isn't asked again.
  stripe.world.accounts.get("acct_moth").charges_enabled = true;
  assert.equal((await call("paymentIntents.create", intentArgs())).status, 200);
  assert.equal((await registry.getShop(SHOP)).payments.chargesEnabled, true);
  const asked = stripe.requests.filter((r) => r.method === "GET").length;
  assert.equal((await call("paymentIntents.create", intentArgs({ metadata: { order_id: "order2" } }))).status, 200);
  assert.equal(stripe.requests.filter((r) => r.method === "GET").length, asked);
});

// ── Shop calls: checkout ──────────────────────────────────────────────────────────────────────────────────────────

test("a card payment is made on the press's own account, with no fee by default and a shop-scoped idempotency key", async () => {
  const { call, stripe } = await world();
  const answer = await call("paymentIntents.create", intentArgs());
  assert.equal(answer.status, 200);
  assert.match(answer.body.id, /^pi_/);
  const [request] = stripe.requests;
  assert.equal(request.headers["Stripe-Account"], "acct_moth");
  assert.equal(request.headers["Idempotency-Key"], `${SHOP}/order1-card`);
  assert.equal(request.headers.Authorization, "Bearer sk_live_platform_fake");
  assert.equal(request.params.application_fee_amount, undefined);
});

test("with a fee set, the platform adds it to card payments and Checkout Sessions", async () => {
  const { call, stripe } = await world({ env: { PLATFORM_FEE_BASIS_POINTS: "250" } });
  await call("paymentIntents.create", intentArgs());
  await call("checkout.sessions.create", {
    params: { mode: "payment", client_reference_id: "order2", line_items: [{ quantity: 2, price_data: { currency: "cad", unit_amount: 1500, product_data: { name: "Book" } } }, { quantity: 1, price_data: { currency: "cad", unit_amount: 1000, product_data: { name: "Shipping" } } }] },
    idempotencyKey: "order2-session",
  });
  assert.equal(stripe.requests[0].params.application_fee_amount, "100");
  assert.equal(stripe.requests[1].params["payment_intent_data[application_fee_amount]"], "100");
});

test("a Checkout Session Stripe may discount later takes no fee, so the fee can never exceed what is charged", async () => {
  const { call, stripe } = await world({ env: { PLATFORM_FEE_BASIS_POINTS: "250" } });
  const line_items = [{ quantity: 1, price_data: { currency: "cad", unit_amount: 4000, product_data: { name: "Book" } } }];
  const coupon = await call("checkout.sessions.create", { params: { line_items, discounts: [{ coupon: "HALF" }] }, idempotencyKey: "a" });
  const codes = await call("checkout.sessions.create", { params: { line_items, allow_promotion_codes: true }, idempotencyKey: "b" });
  assert.deepEqual([coupon.status, codes.status], [200, 200]);
  assert.equal(stripe.requests[0].params["payment_intent_data[application_fee_amount]"], undefined);
  assert.equal(stripe.requests[1].params["payment_intent_data[application_fee_amount]"], undefined);
});

test("a shop's own fee setting wins over the platform default", async () => {
  const { call, stripe } = await world({ env: { PLATFORM_FEE_BASIS_POINTS: "250" }, row: shopRow({ platformFee: { basisPoints: 100 } }) });
  await call("paymentIntents.create", intentArgs());
  assert.equal(stripe.requests[0].params.application_fee_amount, "40");
});

test("a shop can never route money or set the fee itself", async () => {
  const { call, stripe } = await world();
  for (const params of [{ application_fee_amount: 1 }, { transfer_data: { destination: "acct_evil" } }, { on_behalf_of: "acct_evil" }, { payment_intent_data: { application_fee_amount: 0 } }]) {
    const answer = await call("checkout.sessions.create", { params: { ...params, line_items: [] }, idempotencyKey: "k" });
    assert.deepEqual([answer.status, answer.body.error.code], [400, "money_routing"], JSON.stringify(params));
  }
  assert.equal(stripe.requests.length, 0);
});

// ── Memberships (M1): subscription pages and a member's subscription ──────────────────────────────────────────────

const subscriptionPage = (fields = {}) => ({
  params: { mode: "subscription", customer_email: "reader@example.com", client_reference_id: "m1", line_items: [{ quantity: 1, price_data: { currency: "cad", unit_amount: 1500, recurring: { interval: "month" }, product_data: { name: "Friends of the press" } } }], ...fields },
  idempotencyKey: "membership-m1",
});

test("a subscription page takes the fee as a share of every invoice, never a one-off amount", async () => {
  const none = await world();
  assert.equal((await none.call("checkout.sessions.create", subscriptionPage())).status, 200);
  assert.equal(none.stripe.requests[0].params["subscription_data[application_fee_percent]"], undefined);
  assert.equal(none.stripe.requests[0].params["payment_intent_data[application_fee_amount]"], undefined);
  const fee = await world({ env: { PLATFORM_FEE_BASIS_POINTS: "250" } });
  assert.equal((await fee.call("checkout.sessions.create", subscriptionPage({ subscription_data: { trial_period_days: 14 } }))).status, 200);
  assert.equal(fee.stripe.requests[0].params["subscription_data[application_fee_percent]"], "2.5");
  assert.equal(fee.stripe.requests[0].params["subscription_data[trial_period_days]"], "14");
  assert.equal(fee.stripe.requests[0].params["payment_intent_data[application_fee_amount]"], undefined);
  // The shop can't set the share itself, or slip a one-off fee onto a subscription page.
  const own = await fee.call("checkout.sessions.create", subscriptionPage({ subscription_data: { application_fee_percent: 0 } }));
  assert.deepEqual([own.status, own.body.error.code], [400, "money_routing"]);
  assert.equal((await fee.call("checkout.sessions.create", subscriptionPage({ payment_intent_data: { description: "x" } }))).status, 400);
});

test("a member's subscription can be read, ended at the period's end, given a new card or ended now, and nothing else", async () => {
  const w = await world();
  w.stripe.world.subscriptions.set("sub_m1", { id: "sub_m1", object: "subscription", status: "active", cancel_at_period_end: false, account: "acct_moth", invoices: [{ id: "in_1", status: "paid" }] });
  w.stripe.world.subscriptions.set("sub_other", { id: "sub_other", object: "subscription", status: "active", account: "acct_someone_else" });
  assert.equal((await w.call("subscriptions.retrieve", { id: "sub_m1", params: { expand: ["default_payment_method"] } })).body.status, "active");
  assert.equal((await w.call("subscriptions.retrieve", { id: "sub_other" })).status, 404);
  assert.equal((await w.call("subscriptions.retrieve", { id: "sub_m1", params: { expand: ["customer"] } })).status, 400);
  assert.equal((await w.call("subscriptions.update", { id: "sub_m1", params: { cancel_at_period_end: true } })).body.cancel_at_period_end, true);
  assert.equal((await w.call("subscriptions.update", { id: "sub_m1", params: { default_payment_method: "pm_new" } })).body.default_payment_method, "pm_new");
  for (const params of [{ items: [{ price: "price_cheap" }] }, { cancel_at_period_end: "yes" }, { default_payment_method: "card_x" }, {}]) {
    assert.equal((await w.call("subscriptions.update", { id: "sub_m1", params })).status, 400, JSON.stringify(params));
  }
  assert.equal((await w.call("subscriptions.update", { id: "sub_m1", params: { metadata: "x" } })).status, 400);
  assert.equal((await w.call("subscriptions.update", { id: "sub_m1", params: { metadata: { membership: "m1" } } })).status, 200);
  assert.equal((await w.call("invoices.list", { params: { subscription: "sub_m1", limit: 10 } })).body.data.length, 1);
  assert.equal((await w.call("invoices.list", { params: { customer: "cus_1" } })).status, 400);
  assert.equal((await w.call("subscriptions.cancel", { id: "sub_m1" })).body.status, "canceled");
  assert.equal((await w.call("subscriptions.cancel", { id: "../accounts" })).status, 400);
});

test("creates and refunds need an idempotency key", async () => {
  const { call } = await world();
  assert.equal((await call("paymentIntents.create", { params: intentArgs().params })).status, 400);
  assert.equal((await call("refunds.create", { params: { payment_intent: "pi_1" } })).status, 400);
});

test("an account made in test mode never takes a live payment", async () => {
  const { call, stripe } = await world({ row: shopRow({ payments: { provider: "stripe", accountId: "acct_moth", mode: "test" } }) });
  const live = await call("paymentIntents.create", intentArgs(), "live");
  assert.deepEqual([live.status, live.body.error.code], [403, "test_only"]);
  const test = await call("paymentIntents.create", intentArgs(), "test");
  assert.equal(test.status, 200);
  assert.equal(stripe.requests.length, 1);
  assert.equal(stripe.requests[0].headers.Authorization, "Bearer sk_test_platform_fake");
  // A registry row from before modes were kept counts as test only.
  const old = await world({ row: shopRow({ payments: { provider: "stripe", accountId: "acct_moth" } }) });
  assert.equal((await old.call("paymentIntents.create", intentArgs(), "live")).status, 403);
});

// ── Shop calls: lookups, stopping an attempt, refunds ─────────────────────────────────────────────────────────────

test("lookups and stops reach only the shop's own account, with checked ids and parameters", async () => {
  const { call } = await world();
  const intent = (await call("paymentIntents.create", intentArgs())).body;
  const read = await call("paymentIntents.retrieve", { id: intent.id, params: { expand: ["latest_charge"] } });
  assert.equal(read.body.id, intent.id);
  assert.equal((await call("paymentIntents.retrieve", { id: intent.id, params: { expand: ["customer"] } })).status, 400);
  assert.equal((await call("paymentIntents.retrieve", { id: "../accounts/acct_x" })).status, 400);
  assert.equal((await call("paymentIntents.cancel", { id: intent.id })).body.status, "canceled");
  const session = (await call("checkout.sessions.create", { params: { client_reference_id: "o", line_items: [] }, idempotencyKey: "s" })).body;
  assert.equal((await call("checkout.sessions.expire", { id: session.id })).body.status, "expired");
  assert.equal((await call("disputes.list", { params: { payment_intent: intent.id, limit: 1 } })).status, 200);
  assert.equal((await call("refunds.list", { params: { payment_intent: intent.id, limit: 500 } })).status, 400);
  assert.equal((await call("customers.list", {})).status, 400);
});

test("a refund of a payment that carried no platform fee goes through without asking for the fee back", async () => {
  const noFee = { status: 400, body: { error: { type: "invalid_request_error", message: "The record ch_1 has no application fee to refund. Remove `refund_application_fee` from the request." } } };
  const w = await world({ answers: [noFee] });
  const answer = await w.call("refunds.create", { params: { payment_intent: "pi_1", amount: 2500 }, idempotencyKey: "booking-refund-b1" });
  assert.equal(answer.status, 200);
  assert.equal(w.stripe.requests.length, 2);
  assert.equal(w.stripe.requests[1].params.refund_application_fee, undefined);
  assert.notEqual(w.stripe.requests[1].headers["Idempotency-Key"], w.stripe.requests[0].headers["Idempotency-Key"]);
  // Any other refusal is not retried.
  const other = await world({ answers: [{ status: 400, body: { error: { type: "invalid_request_error", message: "Charge already refunded." } } }] });
  assert.equal((await other.call("refunds.create", { params: { payment_intent: "pi_1" }, idempotencyKey: "r9" })).status, 400);
  assert.equal(other.stripe.requests.length, 1);
});

test("a refund gives back the platform's fee in proportion by default, and keeps it when the setting is off", async () => {
  const on = await world();
  await on.call("refunds.create", { params: { payment_intent: "pi_1", amount: 1000, reason: "requested_by_customer", metadata: { order_id: "o" } }, idempotencyKey: "r1" });
  assert.equal(on.stripe.requests[0].params.refund_application_fee, "true");
  assert.equal(on.stripe.requests[0].headers["Stripe-Account"], "acct_moth");
  const off = await world({ row: shopRow({ platformFee: { refunded: false } }) });
  await off.call("refunds.create", { params: { payment_intent: "pi_1" }, idempotencyKey: "r1" });
  assert.equal(off.stripe.requests[0].params.refund_application_fee, undefined);
  assert.equal((await off.call("refunds.create", { params: { payment_intent: "pi_1", charge: "ch_1" }, idempotencyKey: "r2" })).status, 400);
  assert.equal((await off.call("refunds.create", { params: { payment_intent: "pi_1", refund_application_fee: false }, idempotencyKey: "r3" })).status, 400);
});

test("the shop can fetch a Stripe event again, but only from its own account", async () => {
  const { call, stripe } = await world();
  stripe.world.events.set("evt_mine", { id: "evt_mine", account: "acct_moth", type: "payment_intent.succeeded" });
  stripe.world.events.set("evt_theirs", { id: "evt_theirs", account: "acct_other", type: "payment_intent.succeeded" });
  assert.equal((await call("events.retrieve", { id: "evt_mine" })).body.type, "payment_intent.succeeded");
  assert.equal((await call("events.retrieve", { id: "evt_theirs" })).status, 404);
});

// ── Shop calls: the press's account ───────────────────────────────────────────────────────────────────────────────

test("account status tells the press what Stripe still needs, and the platform fee", async () => {
  const { call, stripe } = await world({ env: { PLATFORM_FEE_BASIS_POINTS: "150" } });
  stripe.world.accounts.set("acct_moth", { id: "acct_moth", charges_enabled: true, payouts_enabled: false, details_submitted: true, requirements: { currently_due: ["external_account"] } });
  const answer = await call("account.status");
  assert.deepEqual(answer.body, {
    accountId: "acct_moth", mode: "live", chargesEnabled: true, payoutsEnabled: false, detailsSubmitted: true, requirementsDue: 1, platformFee: { percent: 1.5, refundedWithRefunds: true },
    needs: [{ words: "your bank details", pastDue: false }], deadline: null, pastDue: false, disabledReason: null, payoutSchedule: null,
  });
});

test("account status says when Stripe pays the press, passing only values Stripe can send", async () => {
  const { call, stripe } = await world();
  const account = (schedule) => stripe.world.accounts.set("acct_moth", { id: "acct_moth", charges_enabled: true, payouts_enabled: true, details_submitted: true, settings: { payouts: { schedule } } });
  account({ interval: "daily", delay_days: 2 });
  assert.deepEqual((await call("account.status")).body.payoutSchedule, { interval: "daily", delayDays: 2, weeklyAnchor: null, monthlyAnchor: null });
  account({ interval: "weekly", delay_days: 7, weekly_anchor: "friday" });
  assert.deepEqual((await call("account.status")).body.payoutSchedule, { interval: "weekly", delayDays: 7, weeklyAnchor: "friday", monthlyAnchor: null });
  account({ interval: "monthly", delay_days: 7, monthly_anchor: 31 });
  assert.equal((await call("account.status")).body.payoutSchedule.monthlyAnchor, 31);
  account({ interval: "weekly", weekly_anchor: "<b>someday</b>", delay_days: "lots" });
  assert.deepEqual((await call("account.status")).body.payoutSchedule, { interval: "weekly", delayDays: null, weeklyAnchor: null, monthlyAnchor: null });
  account({ interval: "hourly" });
  assert.equal((await call("account.status")).body.payoutSchedule, null);
});

test("what Stripe needs is told in plain words, past due first, each once, with the deadline", async () => {
  const { call, stripe } = await world();
  const deadline = Math.floor(Date.parse("2026-11-12T17:00:00Z") / 1000);
  stripe.world.accounts.set("acct_moth", {
    id: "acct_moth", charges_enabled: true, payouts_enabled: false, details_submitted: true,
    requirements: { currently_due: ["individual.dob.day", "individual.dob.month", "external_account", "person_1AbC.verification.document", "company.verification.document", "something.new"], past_due: ["external_account"], current_deadline: deadline, disabled_reason: "requirements.past_due" },
  });
  const { body } = await call("account.status");
  assert.deepEqual(body.needs, [
    { words: "your bank details", pastDue: true },
    { words: "your date of birth", pastDue: false },
    { words: "a photo of your ID", pastDue: false },
    { words: "a document showing your business is registered", pastDue: false },
    { words: "a few more details", pastDue: false },
  ]);
  assert.equal(body.deadline, "2026-11-12T17:00:00.000Z");
  assert.equal(body.pastDue, true);
  assert.equal(body.disabledReason, "requirements.past_due");
});

test("Stripe's sign-up link only sends the press back to the shop's own addresses", async () => {
  const { call } = await world({ row: shopRow({ domains: [{ name: "shop.mothpress.example" }] }) });
  const ok = await call("account.onboardingLink", { returnUrl: `https://${SHOP}.web.app/admin/settings`, refreshUrl: "https://shop.mothpress.example/admin/settings?again=1" });
  assert.equal(ok.status, 200);
  assert.match(ok.body.url, /acct_moth/);
  for (const returnUrl of ["https://evil.example/admin", `http://${SHOP}.web.app/admin`, "not an address"]) {
    assert.equal((await call("account.onboardingLink", { returnUrl, refreshUrl: returnUrl })).status, 400, returnUrl);
  }
});

test("a shop reads its payments' fees and what each payout paid in, on its own account only (7.10)", async () => {
  const { call, stripe } = await world();
  stripe.world.balanceTransactions.push(
    { account: "acct_moth", payout: "po_1", id: "txn_1", type: "charge", fee: 146, net: 3854 },
    { account: "acct_moth", payout: "po_1", id: "txn_2", type: "refund", fee: 0, net: -1000 },
    { account: "acct_other", payout: "po_1", id: "txn_3", type: "charge", fee: 1, net: 1 },
  );
  const first = await call("balanceTransactions.list", { params: { payout: "po_1", limit: 1, expand: ["data.source"] } });
  assert.equal(first.status, 200);
  assert.deepEqual(first.body.data.map((t) => t.id), ["txn_1"]);
  assert.equal(first.body.has_more, true);
  const next = await call("balanceTransactions.list", { params: { payout: "po_1", limit: 100, starting_after: "txn_1" } });
  assert.deepEqual(next.body.data.map((t) => t.id), ["txn_2"], "another account's transactions never show");
  const sent = stripe.requests.find((r) => r.path === "/v1/balance_transactions");
  assert.equal(sent.headers["Stripe-Account"], "acct_moth");
  assert.deepEqual(sent.params["expand[]"], ["data.source"]);
  for (const params of [{}, { payout: "acct_x" }, { payout: "po_1", type: "charge" }, { payout: "po_1", expand: ["data.source.customer"] }, { payout: "po_1", starting_after: "ch_1" }, { payout: "po_1", limit: 1000 }]) {
    assert.equal((await call("balanceTransactions.list", { params })).status, 400, JSON.stringify(params));
  }
  // A charge's and refunds' balance transactions come with the lookups that already exist.
  assert.equal((await call("paymentIntents.retrieve", { id: "pi_x", params: { expand: ["latest_charge.balance_transaction"] } })).status, 404, "allowed, and Stripe answers");
  assert.equal((await call("refunds.list", { params: { payment_intent: "pi_x", limit: 100, expand: ["data.balance_transaction"] } })).status, 200);
  assert.equal((await call("refunds.list", { params: { payment_intent: "pi_x", expand: ["data.charge"] } })).status, 400);
  assert.equal((await call("disputes.list", { params: { payment_intent: "pi_x", expand: ["data.balance_transaction"] } })).status, 400);  // A booking's saved card (card on file): only the card behind the session's setup or payment intent.
  assert.equal((await call("checkout.sessions.retrieve", { id: "cs_x", params: { expand: ["setup_intent.payment_method"] } })).status, 404, "allowed, and Stripe answers");
  assert.equal((await call("checkout.sessions.retrieve", { id: "cs_x", params: { expand: ["customer"] } })).status, 400);
});

test("card readers: a shop reaches only its own place and readers, with checked ids and parameters", async () => {
  const { stripe, call } = await world();
  const sent = () => stripe.requests.at(-1);
  const address = { line1: "12 Ink Lane", city: "Toronto", state: "ON", postal_code: "M6G3H1", country: "CA" };
  assert.notEqual((await call("terminal.locations.create", { params: { display_name: "Moth Press", address } })).status, 400);
  assert.equal(sent().path, "/v1/terminal/locations");
  assert.equal(sent().headers["Stripe-Account"], "acct_moth");
  assert.equal((await call("terminal.locations.create", { params: { display_name: "Moth Press", address: { ...address, phone: "1" } } })).status, 400);
  assert.equal((await call("terminal.locations.create", { params: { address } })).status, 400);
  assert.notEqual((await call("terminal.readers.create", { params: { registration_code: "simulated-wpe", label: "Front desk", location: "tml_1" } })).status, 400);
  assert.equal(sent().path, "/v1/terminal/readers");
  assert.equal((await call("terminal.readers.create", { params: { registration_code: "simulated-wpe", location: "acct_x" } })).status, 400);
  assert.equal((await call("terminal.readers.create", { params: { registration_code: "a b", location: "tml_1" } })).status, 400);
  assert.notEqual((await call("terminal.readers.list", { params: { location: "tml_1", limit: 10 } })).status, 400);
  assert.notEqual((await call("terminal.readers.processPaymentIntent", { id: "tmr_1", params: { payment_intent: "pi_1" } })).status, 400);
  assert.equal(sent().path, "/v1/terminal/readers/tmr_1/process_payment_intent");
  assert.equal((await call("terminal.readers.processPaymentIntent", { id: "tmr_1", params: { payment_intent: "pi_1", amount: 5 } })).status, 400);
  assert.equal((await call("terminal.readers.processPaymentIntent", { id: "../accounts", params: { payment_intent: "pi_1" } })).status, 400);
  assert.notEqual((await call("terminal.readers.cancelAction", { id: "tmr_1" })).status, 400);
  assert.notEqual((await call("terminal.readers.del", { id: "tmr_1" })).status, 400);
  assert.equal(sent().method, "DELETE");
  // The simulated reader's test card works in test mode only.
  assert.equal((await call("testHelpers.terminal.readers.presentPaymentMethod", { id: "tmr_1" })).status, 400);
  const before = stripe.requests.length;
  assert.notEqual((await call("testHelpers.terminal.readers.presentPaymentMethod", { id: "tmr_1" }, "test")).status, 400);
  assert.equal(stripe.requests.length, before + 1);
  assert.equal(sent().path, "/v1/test_helpers/terminal/readers/tmr_1/present_payment_method");
  // Tips on the reader (Services plan 2, A4): the amount the tip is on, and up to three choices on the place.
  assert.notEqual((await call("terminal.readers.processPaymentIntent", { id: "tmr_1", params: { payment_intent: "pi_1", process_config: { tipping: { amount_eligible: 4500 } } } })).status, 400);
  assert.equal((await call("terminal.readers.processPaymentIntent", { id: "tmr_1", params: { payment_intent: "pi_1", process_config: { tipping: { amount_eligible: 0 } } } })).status, 400);
  assert.equal((await call("terminal.readers.processPaymentIntent", { id: "tmr_1", params: { payment_intent: "pi_1", process_config: { skip_tipping: true } } })).status, 400);
  assert.notEqual((await call("terminal.configurations.create", { params: { tipping: { cad: { percentages: [15, 18, 20] } } } })).status, 400);
  assert.equal(sent().path, "/v1/terminal/configurations");
  assert.equal((await call("terminal.configurations.create", { params: { tipping: { cad: { percentages: [15, 18, 20, 25] } } } })).status, 400);
  assert.equal((await call("terminal.configurations.create", { params: { tipping: { cad: { percentages: [15] } }, offline: { enabled: true } } })).status, 400);
  assert.notEqual((await call("terminal.configurations.update", { id: "tmc_1", params: { tipping: { usd: { percentages: [10] } } } })).status, 400);
  assert.equal(sent().path, "/v1/terminal/configurations/tmc_1");
  assert.notEqual((await call("terminal.locations.update", { id: "tml_1", params: { configuration_overrides: "tmc_1" } })).status, 400);
  assert.equal(sent().path, "/v1/terminal/locations/tml_1");
  assert.equal((await call("terminal.locations.update", { id: "tml_1", params: { display_name: "Other" } })).status, 400);
});

test("a saved card's holder is made on the shop's own account, with an email and nothing unexpected", async () => {
  const { call } = await world();
  const made = await call("customers.create", { params: { email: "dana@example.com", name: "Dana", metadata: { order_id: "A1" } }, idempotencyKey: "c1" });
  assert.equal(made.status, 200);
  assert.match(made.body.id ?? made.body.result?.id, /^cus_/);
  for (const params of [{}, { email: "no" }, { email: "a@example.com", source: "tok_1" }, { email: "a@example.com", metadata: { x: 1 } }]) {
    assert.equal((await call("customers.create", { params, idempotencyKey: "c2" })).status, 400);
  }
});

test("a shop answers a bank on its own account only, with proof the bank can read", async () => {
  const { call, stripe } = await world();
  stripe.world.disputes.set("du_1", { id: "du_1", status: "needs_response", account: "acct_moth" });
  stripe.world.disputes.set("du_2", { id: "du_2", status: "needs_response", account: "acct_other" });
  assert.equal((await call("disputes.retrieve", { id: "du_1" })).body.status, "needs_response");
  assert.equal((await call("disputes.retrieve", { id: "du_2" })).status, 404);
  assert.equal((await call("disputes.close", { id: "du_2" })).status, 404);

  const file = (bytes, name = "parcel.png") => ({ params: { purpose: "dispute_evidence", file: { name, data: Buffer.from(bytes).toString("base64") } } });
  const png = [0x89, 0x50, 0x4e, 0x47, 1, 2, 3];
  const kept = await call("files.create", file(png));
  assert.equal(kept.status, 200);
  const sent = stripe.requests.at(-1);
  assert.deepEqual([sent.host, sent.path, sent.headers["Stripe-Account"], sent.headers["Content-Type"]], ["files.stripe.com", "/v1/files", "acct_moth", undefined]);
  assert.deepEqual([stripe.world.files[0].type, stripe.world.files[0].size, stripe.world.files[0].purpose], ["image/png", 7, "dispute_evidence"]);
  for (const wrong of [file([1, 2, 3, 4]), file(png, "../x"), { params: { purpose: "identity_document", file: file(png).params.file } }, file(Buffer.alloc(4_600_000, 0xff)), { params: { purpose: "dispute_evidence" } }]) {
    assert.equal((await call("files.create", wrong)).status, 400);
  }

  for (const params of [{ submit: true }, { evidence: {}, submit: true }, { evidence: { uncategorized_text: "x" } }, { evidence: { receipt: "x" }, submit: true }, { evidence: { surprise: "x" }, submit: true }, { evidence: { uncategorized_text: "x".repeat(150_001) }, submit: true }, { evidence: { uncategorized_text: "x" }, submit: true, metadata: {} }]) {
    assert.equal((await call("disputes.update", { id: "du_1", params })).status, 400, JSON.stringify(params).slice(0, 80));
  }
  assert.equal((await call("disputes.update", { id: "../refunds", params: { evidence: { uncategorized_text: "x" }, submit: true } })).status, 400);
  const answered = await call("disputes.update", { id: "du_1", params: { evidence: { uncategorized_text: "It arrived.", shipping_documentation: kept.body.id }, submit: true } });
  assert.equal(answered.body.status, "under_review");
  assert.equal(stripe.requests.at(-1).params["evidence[uncategorized_text]"], "It arrived.");
});

test("every call a shop can make is listed", () => {
  assert.deepEqual([...SHOP_OP_NAMES].sort(), [
    "account.onboardingLink", "account.paymentDomain", "account.status", "balanceTransactions.list", "checkout.sessions.create", "checkout.sessions.expire", "checkout.sessions.retrieve", "disputes.list",
    "events.retrieve", "paymentIntents.cancel", "paymentIntents.create", "paymentIntents.retrieve", "refunds.create", "refunds.list",
    // Answering a customer's bank
    "disputes.close", "disputes.retrieve", "disputes.update", "files.create",
    // Repeat deliveries: the holder of a saved card
    "customers.create",
    // Memberships (M1)
    "invoices.list", "subscriptions.cancel", "subscriptions.retrieve", "subscriptions.update",
    // Square shops (square.js, plan 2.2b)
    "account.connectLink", "square.checkout.create", "square.checkout.delete", "square.checkout.retrieve", "square.disputes.forPayment",
    "square.payments.cancel", "square.payments.retrieve", "square.refunds.create", "square.refunds.forPayment", "square.refunds.retrieve",
    "square.payouts.entries", "square.payouts.retrieve",
    // Switching between Stripe and Square (accountSlots.js)
    "account.switch",
    // Card readers (Services plan phase 3)
    "terminal.locations.create", "terminal.locations.list", "terminal.readers.cancelAction", "terminal.readers.create", "terminal.readers.del",
    "terminal.readers.list", "terminal.readers.processPaymentIntent", "terminal.readers.retrieve", "testHelpers.terminal.readers.presentPaymentMethod",
    // Square memberships and monthly gifts (Memberships M4)
    "square.subscriptions.cancel", "square.subscriptions.forCheckout", "square.subscriptions.invoices", "square.subscriptions.page",
    "square.subscriptions.pause", "square.subscriptions.resume", "square.subscriptions.retrieve", "square.subscriptions.undoCancel",
    // Square Terminals and tips on the reader (Services plan 2, A4)
    "square.terminal.pair", "square.terminal.readers", "square.terminal.checkout.create", "square.terminal.checkout.retrieve", "square.terminal.checkout.cancel",
    "terminal.locations.update", "terminal.configurations.create", "terminal.configurations.update",
  ].sort());
});

test("a shop's own address is registered for Apple Pay and Google Pay on its account, once; any other is refused", async () => {
  const { stripe, call, service, registry } = await world({ row: shopRow({ domains: [{ name: "shop.mothpress.example" }] }) });
  const first = await call("account.paymentDomain", { domain: "Shop.MothPress.example" });
  assert.equal(first.status, 200);
  assert.equal(first.body.apple_pay.status, "active");
  const again = await service.registerPaymentDomain(SHOP, "shop.mothpress.example");
  assert.equal(again.id, first.body.id);
  assert.equal(stripe.world.paymentDomains.length, 1, "never added twice");
  assert.equal(stripe.world.paymentDomains[0].validated, 1, "the second time checks it again");
  assert.equal(stripe.world.paymentDomains[0].account, "acct_moth");
  assert.ok([...registry.events.get(SHOP).values()].some((e) => e.kind === "payments.payment-domain"));
  for (const domain of ["evil.example", "", 42]) assert.equal((await call("account.paymentDomain", { domain })).status, 400, String(domain));
  assert.equal((await call("account.paymentDomain", { domain: `${SHOP}.web.app` })).status, 200, "the shop's own Firebase address counts");
  await assert.rejects(service.registerPaymentDomain("nobody", "shop.mothpress.example"), /isn't in the registry/);
});

// ── The one Stripe events address ─────────────────────────────────────────────────────────────────────────────────

const signed = (event, secret = WHSEC_LIVE) => {
  const raw = JSON.stringify(event);
  return { headers: { "stripe-signature": signatureHeader(secret, raw, Math.floor(NOW / 1000)) }, raw };
};

test("a signed event for a press's account is passed on, untouched, to that shop", async () => {
  const { service, delivered } = await world();
  const { headers, raw } = signed({ id: "evt_1", livemode: true, account: "acct_moth", type: "checkout.session.completed", data: { object: {} } });
  assert.deepEqual(await service.stripeEvent(headers, raw), { status: 200, body: { forwarded: SHOP } });
  assert.deepEqual(delivered, [{ shopId: SHOP, rawBody: raw }]);
});

test("unsigned, mis-signed and wrong-mode events are refused; others are answered and dropped", async () => {
  const { service, delivered } = await world({ row: shopRow({ payments: { provider: "stripe", accountId: "acct_moth", mode: "test" } }) });
  const event = { id: "evt_2", livemode: true, account: "acct_moth", type: "payment_intent.succeeded" };
  assert.equal((await service.stripeEvent({}, JSON.stringify(event))).status, 400);
  assert.equal((await service.stripeEvent(signed(event, "whsec_someone_else").headers, signed(event).raw)).status, 400);
  assert.equal((await service.stripeEvent(signed({ ...event, livemode: false }).headers, signed({ ...event, livemode: false }).raw)).status, 400, "live secret, test event");
  assert.deepEqual((await service.stripeEvent(signed({ ...event, account: undefined }).headers, signed({ ...event, account: undefined }).raw)).body, { ignored: "not a connected account" });
  assert.deepEqual((await service.stripeEvent(signed({ ...event, account: "acct_nobody" }).headers, signed({ ...event, account: "acct_nobody" }).raw)).body, { ignored: "no shop has this account" });
  assert.deepEqual((await service.stripeEvent(signed(event).headers, signed(event).raw)).body, { ignored: "live event for a test-only shop" });
  const testEvent = { ...event, livemode: false };
  assert.equal((await service.stripeEvent(signed(testEvent, WHSEC_TEST).headers, signed(testEvent, WHSEC_TEST).raw)).status, 200);
  assert.equal(delivered.length, 1, "only the test event reached the test-only shop");
});

test("when the shop doesn't take an event, Stripe is told to send it again", async () => {
  const { service } = await world({ deliverStatus: 500 });
  const { headers, raw } = signed({ id: "evt_3", livemode: true, account: "acct_moth", type: "payment_intent.succeeded" });
  assert.equal((await service.stripeEvent(headers, raw)).status, 502);
});

test("the account's state is kept in the registry and logged once, in the registry and the shop's audit log", async () => {
  const { service, registry, auditLog } = await world();
  const event = { id: "evt_4", livemode: true, account: "acct_moth", type: "account.updated", data: { object: { id: "acct_moth", charges_enabled: true, payouts_enabled: true, details_submitted: true } } };
  await service.stripeEvent(signed(event).headers, signed(event).raw);
  await service.stripeEvent(signed({ ...event, id: "evt_5" }).headers, signed({ ...event, id: "evt_5" }).raw);
  const payments = (await registry.getShop(SHOP)).payments;
  assert.deepEqual({ ...payments, stateAt: undefined }, { provider: "stripe", accountId: "acct_moth", mode: "live", chargesEnabled: true, payoutsEnabled: true, detailsSubmitted: true, pastDue: false, stateAt: undefined });
  assert.deepEqual([...registry.events.get(SHOP).keys()], ["payments-account-evt_4"], "an unchanged state is not logged again");
  assert.equal(auditLog.entries.get(SHOP).get("payments-account-evt_4").kind, "payments.account-updated");
});

test("account.updated says when Stripe still asks for something, so a shop isn't told it is only being checked", async () => {
  const { service, registry } = await world();
  const event = (id, due) => ({ id, livemode: true, account: "acct_moth", type: "account.updated", data: { object: { id: "acct_moth", charges_enabled: false, details_submitted: true, requirements: { currently_due: due } } } });
  await service.stripeEvent(signed(event("evt_a1", ["external_account"])).headers, signed(event("evt_a1", ["external_account"])).raw);
  assert.equal((await registry.getShop(SHOP)).payments.asks, true);
  await service.stripeEvent(signed(event("evt_a2", [])).headers, signed(event("evt_a2", [])).raw);
  assert.equal((await registry.getShop(SHOP)).payments.asks, false);
});

test("account.updated keeps the merchant category Stripe holds, so the control room can check it", async () => {
  const { service, registry } = await world();
  const event = { id: "evt_mcc", livemode: true, account: "acct_moth", type: "account.updated", data: { object: { id: "acct_moth", charges_enabled: true, business_profile: { mcc: "5651" } } } };
  await service.stripeEvent(signed(event).headers, signed(event).raw);
  assert.equal((await registry.getShop(SHOP)).payments.mcc, "5651");
  // An event without a category leaves the kept one alone.
  const later = { ...event, id: "evt_mcc2", data: { object: { id: "acct_moth", charges_enabled: false } } };
  await service.stripeEvent(signed(later).headers, signed(later).raw);
  assert.equal((await registry.getShop(SHOP)).payments.mcc, "5651");
});

test("account.updated keeps when Stripe pays the press, and an unchanged schedule isn't logged again", async () => {
  const { service, registry } = await world();
  const send = async (id, object) => {
    const event = { id, livemode: true, account: "acct_moth", type: "account.updated", data: { object: { id: "acct_moth", charges_enabled: true, payouts_enabled: true, details_submitted: true, ...object } } };
    await service.stripeEvent(signed(event).headers, signed(event).raw);
  };
  await send("evt_pay1", { settings: { payouts: { schedule: { interval: "weekly", delay_days: 7, weekly_anchor: "friday" } } } });
  assert.deepEqual((await registry.getShop(SHOP)).payments.payoutSchedule, { interval: "weekly", delayDays: 7, weeklyAnchor: "friday", monthlyAnchor: null });
  await send("evt_pay2", { settings: { payouts: { schedule: { interval: "weekly", delay_days: 7, weekly_anchor: "friday" } } } });
  await send("evt_pay3", {});
  assert.deepEqual([...registry.events.get(SHOP).keys()], ["payments-account-evt_pay1"], "the same schedule, or none, changes nothing");
  assert.equal((await registry.getShop(SHOP)).payments.payoutSchedule.weeklyAnchor, "friday");
});

test("the press hears once when Stripe changes when it pays them, never for the first schedule", async () => {
  const email = fakeEmail();
  const { service } = await world({ email });
  const send = async (id, schedule) => {
    const event = { id, livemode: true, account: "acct_moth", type: "account.updated", data: { object: { id: "acct_moth", charges_enabled: true, payouts_enabled: true, details_submitted: true, settings: { payouts: { schedule } } } } };
    await service.stripeEvent(signed(event).headers, signed(event).raw);
  };
  await send("evt_s1", { interval: "daily", delay_days: 2 });
  assert.equal(email.sent.size, 0, "the first schedule Stripe tells us about isn't a change");
  await send("evt_s2", { interval: "daily", delay_days: 2 });
  assert.equal(email.sent.size, 0, "the same schedule again sends nothing");
  await send("evt_s3", { interval: "weekly", delay_days: 7, weekly_anchor: "friday" });
  const [sent] = email.sent.values();
  assert.equal(sent.kind, "payout-schedule-changed");
  assert.equal(sent.idempotencyKey, `payout-schedule-changed/${SHOP}/evt_s3`);
  assert.deepEqual([sent.data.before.interval, sent.data.after.weeklyAnchor], ["daily", "friday"]);
  assert.match(sent.data.link, /#settings\/payments/);
  const parts = TEMPLATES["payout-schedule-changed"](sent.data, { settings: platformSettings({}) });
  assert.match(parts.text, /Stripe now sends your card sales to your bank every Friday, instead of every day, about 2 days after each sale\./);
});

test("an older account.updated arriving late never turns cards back on after Stripe paused them", async () => {
  const email = fakeEmail();
  const { service, registry } = await world({ email });
  const send = (id, created, object) => {
    const event = { id, created, livemode: true, account: "acct_moth", type: "account.updated", data: { object: { id: "acct_moth", details_submitted: true, ...object } } };
    return service.stripeEvent(signed(event).headers, signed(event).raw);
  };
  const paused = { charges_enabled: false, payouts_enabled: false, requirements: { past_due: ["external_account"] } };
  const open = { charges_enabled: true, payouts_enabled: true, requirements: { past_due: [] } };
  assert.equal((await send("evt_new", 200, paused)).status, 200);
  assert.equal((await send("evt_old", 100, open)).status, 200);
  let payments = (await registry.getShop(SHOP)).payments;
  assert.deepEqual([payments.chargesEnabled, payments.pastDue, payments.accountEventCreated], [false, true, 200]);
  assert.equal(email.sent.size, 1);

  // The same state again, newer: nothing logged, but it becomes the line an older event must beat.
  await send("evt_same", 300, paused);
  await send("evt_between", 250, open);
  payments = (await registry.getShop(SHOP)).payments;
  assert.deepEqual([payments.chargesEnabled, payments.accountEventCreated], [false, 300]);

  // A newer event that opens cards again is taken.
  await send("evt_fixed", 400, open);
  payments = (await registry.getShop(SHOP)).payments;
  assert.deepEqual([payments.chargesEnabled, payments.pastDue, payments.accountEventCreated], [true, false, 400]);
});

test("a requirement past its deadline emails the owner once, with the admin's address, never Stripe's link", async () => {
  const email = fakeEmail();
  const { service, registry, auditLog } = await world({ email, row: shopRow({ siteUrl: "https://shop.mothpress.example/" }) });
  const account = (requirements, extra = {}) => ({ id: "acct_moth", charges_enabled: true, payouts_enabled: false, details_submitted: true, requirements, ...extra });
  const send = (id, object) => {
    const event = { id, livemode: true, account: "acct_moth", type: "account.updated", data: { object } };
    return service.stripeEvent(signed(event).headers, signed(event).raw);
  };

  // Due, not yet past due: nothing is sent.
  assert.equal((await send("evt_d1", account({ currently_due: ["external_account"], past_due: [] }))).status, 200);
  assert.equal(email.sent.size, 0);
  assert.equal((await registry.getShop(SHOP)).payments.pastDue, false);

  // Past due: one email; the same state again (a new event, or Stripe resending this one) sends nothing more.
  const pastDue = account({ currently_due: ["external_account"], past_due: ["external_account"] });
  assert.equal((await send("evt_d2", pastDue)).status, 200);
  assert.equal((await send("evt_d3", pastDue)).status, 200);
  assert.equal((await send("evt_d2", pastDue)).status, 200);
  assert.equal(email.sent.size, 1);
  const [message] = email.sent.values();
  assert.equal(message.kind, "payments-past-due");
  assert.equal(message.to, "owner@example.com");
  assert.deepEqual(message.data, { pressName: "Moth Press", provider: "Stripe", needs: ["your bank details"], link: "https://shop.mothpress.example/admin#settings/payments/methods" });
  const payments = (await registry.getShop(SHOP)).payments;
  assert.equal(payments.pastDue, true);
  assert.equal(payments.pastDueSince, new Date(NOW).toISOString());
  assert.equal(payments.pastDueEmailedAt, new Date(NOW).toISOString());
  assert.equal(auditLog.entries.get(SHOP).get(`payments-past-due-emailed-acct_moth-${payments.pastDueSince}`).kind, "payments.past-due-emailed");

  // Done: the flags go, so a later past-due requirement emails again.
  await send("evt_d4", account({ currently_due: [], past_due: [] }, { payouts_enabled: true }));
  const done = (await registry.getShop(SHOP)).payments;
  assert.equal(done.pastDue, false);
  assert.equal(done.pastDueSince, undefined);
  assert.equal(done.pastDueEmailedAt, undefined);
  assert.equal(done.payoutsEnabled, true);
});

test("when the past-due email can't be sent, Stripe is told to send the event again, and the retry sends it", async () => {
  const email = fakeEmail({ fail: true });
  const { service, registry, delivered } = await world({ email });
  const event = { id: "evt_p1", livemode: true, account: "acct_moth", type: "account.updated", data: { object: { id: "acct_moth", charges_enabled: false, payouts_enabled: false, details_submitted: true, requirements: { past_due: ["tos_acceptance.date"] } } } };
  assert.equal((await service.stripeEvent(signed(event).headers, signed(event).raw)).status, 502);
  assert.equal(delivered.length, 0);
  assert.equal((await registry.getShop(SHOP)).payments.pastDueEmailedAt, undefined);
  email.fail = false;
  assert.equal((await service.stripeEvent(signed(event).headers, signed(event).raw)).status, 200);
  assert.deepEqual([...email.sent.values()].map((m) => m.data.needs), [["your agreement to Stripe's terms"]]);
  assert.ok((await registry.getShop(SHOP)).payments.pastDueEmailedAt);
});

test("a press disconnecting their Stripe account is recorded", async () => {
  const { service, registry } = await world();
  const event = { id: "evt_6", livemode: true, account: "acct_moth", type: "account.application.deauthorized", data: { object: {} } };
  await service.stripeEvent(signed(event).headers, signed(event).raw);
  assert.equal((await registry.getShop(SHOP)).payments.disconnectedAt, new Date(NOW).toISOString());
});

test("events go to the shop's own webhook address", () => {
  assert.equal(shopWebhookUrl(shopRow()), `https://northamerica-northeast1-${SHOP}.cloudfunctions.net/stripeWebhook`);
  assert.equal(shopWebhookUrl({ projectId: "x" }), null);
  // In the shared system the events go to the one shared server, which learns the shop from ?shop=.
  assert.equal(shopWebhookUrl({ shopId: "press-a", projectId: "lmb-test-shop", shared: true, region: "northamerica-northeast1" }),
    "https://northamerica-northeast1-lmb-test-shop.cloudfunctions.net/stripeWebhook?shop=press-a");
});

// ── The shop maker's step 13 ──────────────────────────────────────────────────────────────────────────────────────

test("setup's step 13 makes one Standard account through the service, saved with its mode and logged", async () => {
  const { service, registry, auditLog, stripe, accounts } = await world({ row: shopRow({ payments: undefined }) });
  const shop = { shopId: SHOP, pressName: "Moth Press", ownerEmail: "owner@example.com", country: "CA", currency: "CAD", testMode: false, plan: "shop" };
  const profileFiles = fakeProfileFiles();
  await registry.saveProfile(SHOP, { ...JSON.parse(readFileSync("profile/examples/test-shop.json", "utf8")), shopId: SHOP });
  const step = connectPaymentsStep({ registry, providers: { stripe: setupClient(service) }, profileFiles, config: { stripePublishableKeys: { live: "pk_live_platformExample" } } });
  assert.equal(await step.check({ shop }), false);
  await step.act({ shop });
  assert.equal(await step.check({ shop }), true);
  const { payments } = await registry.getShop(SHOP);
  // The category it was filed under is kept, for the control room's check against what the shop sells.
  assert.deepEqual(payments, { provider: "stripe", accountId: "acct_fake1", mode: "live", mcc: "5942" });
  assert.deepEqual((await registry.getProfile(SHOP)).payments, { provider: "stripe", mode: "platform", stripe: { accountId: "acct_fake1", publishableKey: "pk_live_platformExample" } });
  const create = stripe.requests.find((r) => r.path === "/v2/core/accounts");
  // Stripe's newer account call (Stripe takes new connected accounts on a new Connect platform only there), as JSON.
  assert.equal(stripe.requests.some((r) => r.path === "/v1/accounts"), false);
  assert.equal(create.headers["Content-Type"], "application/json");
  assert.equal(create.headers["Stripe-Version"], STRIPE_V2_API_VERSION);
  // Standard's behaviour: the full Dashboard, Stripe collects fees from the press and covers losses.
  assert.equal(create.params.dashboard, "full");
  assert.deepEqual(create.params.defaults.responsibilities, { fees_collector: "stripe", losses_collector: "stripe" });
  assert.deepEqual(create.params.configuration.merchant, { mcc: "5942", capabilities: { card_payments: { requested: true } } });
  // Filled in so Stripe asks the press less.
  assert.equal(create.params.identity.country, "ca");
  assert.equal(create.params.display_name, "Moth Press");
  assert.equal(create.params.contact_email, "owner@example.com");
  assert.deepEqual(create.params.defaults.profile, { business_url: `https://${SHOP}.web.app`, doing_business_as: "Moth Press", product_description: "Books and printed matter" });
  assert.equal(create.params.defaults.currency, "cad");
  assert.deepEqual(create.params.metadata, { lmb_shop_id: SHOP });
  assert.equal(create.headers["Idempotency-Key"], `lmb-account-v2-${SHOP}-live`);
  assert.equal(create.headers["Stripe-Account"], undefined);
  assert.ok(auditLog.entries.get(SHOP).has("payments-account-created-acct_fake1"));
  // A lost answer and a retry: the same idempotency key gets the same account back.
  accounts.rows.clear();
  assert.equal((await service.createAccount(SHOP, shop)).accountId, "acct_fake1");
});

test("an account is only made for a shop in the registry, for its own owner; test mode makes a test account", async () => {
  const { service } = await world({ row: shopRow({ payments: undefined }) });
  await assert.rejects(service.createAccount("other-press", { ownerEmail: "owner@example.com" }), /isn't in the registry/);
  await assert.rejects(service.createAccount(SHOP, { ownerEmail: "someone@example.com" }), /another owner/);
  assert.equal((await service.createAccount(SHOP, { pressName: "M", ownerEmail: "OWNER@example.com", country: "CA", currency: "CAD", testMode: true })).mode, "test");
});

test("the account says what the shop sells: a book shop stays Book Stores, a clothing shop is filed as clothing (plan 12.18)", async () => {
  for (const [sells, mcc, description] of [[undefined, "5942", "Books and printed matter"], ["zines", "5942", "Books and printed matter"], ["clothing", "5651", "Clothing"], ["jewelry", "5944", "Jewellery"], ["other", "5999", "Handmade and specialty goods"]]) {
    const { service, stripe } = await world({ row: shopRow({ payments: undefined }) });
    await service.createAccount(SHOP, { pressName: "M", ownerEmail: "owner@example.com", country: "CA", currency: "CAD", sells });
    const create = stripe.requests.find((r) => r.path === "/v2/core/accounts");
    assert.equal(create.params.configuration.merchant.mcc, mcc, String(sells));
    assert.equal(create.params.defaults.profile.product_description, description);
  }
});

test("an account Stripe no longer has is not found, so setup stops for a person", async () => {
  const { service, accounts } = await world();
  await accounts.set(SHOP, { provider: "stripe", accountId: "acct_gone", mode: "live" });
  assert.equal(await service.findAccount(SHOP), null);
});

// ── The web doors ─────────────────────────────────────────────────────────────────────────────────────────────────

test("the web doors route shop calls and Stripe events", async () => {
  const stripe = fakeStripeFetch();
  const registry = fakeRegistry();
  await registry.createShop(SHOP, shopRow());
  const service = createPaymentsFromEnv({ env: ENV, fetch: stripe.fetch, registry, auditLog: fakeAuditLog(), accounts: fakeAccounts(), now: () => NOW });
  const headers = { "x-shop-id": SHOP, authorization: `Bearer ${KEY}` };
  assert.equal((await handlePayments({ method: "GET", path: "/shop" }, { service })).status, 405);
  assert.equal((await handlePayments({ method: "POST", path: "/nope" }, { service })).status, 404);
  assert.equal((await handlePayments({ method: "POST", path: "/shop", headers, body: { op: "paymentIntents.create", mode: "live", args: intentArgs() } }, { service })).status, 200);
  assert.equal((await handlePayments({ method: "POST", path: "/stripe/events", headers: {} }, { service })).status, 400);
  const { headers: eventHeaders, raw } = signed({ id: "evt_7", livemode: true, account: "acct_nobody", type: "x" });
  assert.equal((await handlePayments({ method: "POST", path: "/stripe/events/", headers: eventHeaders, rawBody: Buffer.from(raw) }, { service })).status, 200);
});

// ── The platform key stays here ───────────────────────────────────────────────────────────────────────────────────

test("no code outside services/payments reads the Stripe platform key", () => {
  const hits = [];
  const skip = new Set(["node_modules", ".git", ".claude", "dist", "payments"]);
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      if (skip.has(name) && !(name === "payments" && !dir.endsWith("services"))) continue;
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(c|m)?(j|t)sx?$/.test(name) && readFileSync(path, "utf8").includes("STRIPE_PLATFORM_")) hits.push(path);
    }
  };
  walk(".");
  assert.deepEqual(hits, []);
});

test("Stripe's newer calls send JSON with their own version, and keep Stripe's refusal", async () => {
  const requests = [];
  const fetch = async (url, init) => {
    requests.push({ url, ...init });
    return { ok: false, status: 400, json: async () => ({ error: { type: "invalid_request_error", code: "mcc_invalid", message: "MCC is invalid" } }) };
  };
  const api = createStripeApi({ fetch, keys: { test: "sk_test_x" } });
  await assert.rejects(api.callV2("test", "POST", "/v2/core/accounts", { body: { display_name: "M" }, idempotencyKey: "k" }), (err) => err instanceof StripeApiError && err.code === "mcc_invalid" && err.statusCode === 400);
  assert.equal(requests[0].url, "https://api.stripe.com/v2/core/accounts");
  assert.deepEqual(requests[0].headers, { Authorization: "Bearer sk_test_x", "Stripe-Version": STRIPE_V2_API_VERSION, "Idempotency-Key": "k", "Content-Type": "application/json" });
  assert.equal(requests[0].body, JSON.stringify({ display_name: "M" }));
  await assert.rejects(api.callV2("test", "POST", "/v1/accounts", {}), /v2 addresses/);
  await assert.rejects(api.callV2("live", "POST", "/v2/core/accounts", {}), /no Stripe live key/);
});

test("an owner who waited for Stripe hears once when cards work, and only while the new start is on for their shop", async () => {
  const email = fakeEmail();
  const asked = [];
  const { service, registry } = await world({ email, cardsNews: async (row) => { asked.push(row.shopId); return true; } });
  const send = async (id, object) => {
    const event = { id, livemode: true, account: "acct_moth", type: "account.updated", data: { object: { id: "acct_moth", ...object } } };
    return service.stripeEvent(signed(event).headers, signed(event).raw);
  };
  await send("evt_c1", { details_submitted: false, charges_enabled: false });
  assert.deepEqual([email.sent.size, asked.length], [0, 0], "nothing to wait for yet");
  await send("evt_c2", { details_submitted: true, charges_enabled: false });
  assert.ok((await registry.getShop(SHOP)).payments.cardsWaitingSince);
  assert.equal(email.sent.size, 0);
  await send("evt_c3", { details_submitted: true, charges_enabled: true, payouts_enabled: true });
  const [sent] = email.sent.values();
  assert.deepEqual([sent.kind, sent.idempotencyKey], ["cards-work", `cards-work/${SHOP}/acct_moth`]);
  assert.match(sent.data.link, /\/admin#overview$/);
  const payments = (await registry.getShop(SHOP)).payments;
  assert.ok(payments.cardsEmailedAt && !payments.cardsWaitingSince);
  // Paused and back later: not news about opening any more.
  await send("evt_c4", { details_submitted: true, charges_enabled: false });
  await send("evt_c5", { details_submitted: true, charges_enabled: true });
  assert.equal(email.sent.size, 1);
});

test("with the cards-work email off, or cards on straight away, nothing is written down or sent", async () => {
  const email = fakeEmail();
  const off = await world({ email });
  const go = async (service, id, object) => { const event = { id, livemode: true, account: "acct_moth", type: "account.updated", data: { object: { id: "acct_moth", details_submitted: true, ...object } } }; await service.stripeEvent(signed(event).headers, signed(event).raw); };
  await go(off.service, "evt_d1", { charges_enabled: false });
  await go(off.service, "evt_d2", { charges_enabled: true });
  assert.equal("cardsWaitingSince" in (await off.registry.getShop(SHOP)).payments, false);
  const on = await world({ email, cardsNews: async () => true });
  await go(on.service, "evt_d3", { charges_enabled: true });
  assert.equal(email.sent.size, 0);
});
