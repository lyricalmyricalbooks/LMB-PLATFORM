import { TIERED_PRICES_ENV } from "./fakes.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { cardEnds, createBilling, noteDrops, planOpening } from "./billing.js";
import { readBillingConfig } from "./index.js";
import { fakeBillingStores, fakeBillingStripe, fakePlatformEmail } from "./fakes.js";
import { createStripeApi } from "../payments/stripeApi.js";
import { signatureHeader } from "../payments/stripeSignature.js";
import { platformSettings } from "../settings.js";
import { TEMPLATES } from "../email/templates.js";
import { TEMPLATES_FR } from "../email/templatesFr.js";
import { fakeAuditLog, fakeRegistry } from "../../setup/fakes.js";

const SECRET = "whsec_billing_test";
const START = 1_800_000_000_000;
const DAY = 86400_000;
const ACCOUNT = { accountId: "acct-owner-1", email: "owner@example.com", name: "Ada" };
const SHOP = "moth-press";

function make({ tax = false, plan = "both", deleteApp = null } = {}) {
  let clock = START;
  const stripe = fakeBillingStripe({ clock: () => Math.floor(clock / 1000) });
  const stores = fakeBillingStores();
  const registry = fakeRegistry();
  const auditLog = fakeAuditLog();
  const email = fakePlatformEmail();
  const closed = [];
  const billing = createBilling({
    stripe: createStripeApi({ fetch: stripe.fetch, keys: { test: "sk_test_fake", live: null } }),
    mode: "test", settings: platformSettings(TIERED_PRICES_ENV), ...stores, registry, auditLog, email, webhookSecrets: [SECRET], tax,
    closeApp: async (entry) => void closed.push(entry), deleteApp, now: () => clock,
  });
  const event = (type, object, id = `evt_${Math.random().toString(36).slice(2)}`) => {
    const rawBody = JSON.stringify({ id, type, livemode: false, data: { object } });
    return billing.handleEvent({ headers: { "Stripe-Signature": signatureHeader(SECRET, rawBody, clock / 1000) }, rawBody });
  };
  const start = async () => {
    await registry.createShop(SHOP, { shopId: SHOP, pressName: "Moth Press", plan, status: "live" });
    return billing.startTrial({ account: ACCOUNT, shopId: SHOP, pressName: "Moth Press", plan });
  };
  /** A card is added through Stripe's page, and the trial turns into a paid month. */
  const payMonth = async (row) => {
    const { url } = await billing.cardLink({ shopId: SHOP, returnUrl: "https://platform.example/account/billing" });
    await event("checkout.session.completed", stripe.completeSetup(url.split("/").pop()));
    await event("customer.subscription.updated", stripe.payMonth(row.subscriptionId));
  };
  return { stripe, stores, registry, auditLog, email, billing, event, start, payMonth, closed, now: () => clock, tick: (days) => { clock += days * DAY; } };
}

const lastPrice = (w) => w.stripe.requests.filter((r) => r.method === "POST" && /^\/v1\/subscriptions\/sub_\w+$/.test(r.path) && r.params["items[0][price]"]).at(-1).params["items[0][price]"];

test("a season's break closes the shop to orders at a fifth of the fee, and it comes back by itself", async () => {
  const w = make();
  const row = await w.start();
  await w.payMonth(row);
  const before = await w.stores.subscriptions.get(SHOP);
  assert.equal((await w.billing.status(SHOP)).pauseOffer.months.length, 3);

  await w.billing.pause({ shopId: SHOP, months: 2 });
  const paused = await w.stores.subscriptions.get(SHOP);
  assert.equal(paused.access, "paused");
  assert.equal(paused.seasonPause.feeCents, Math.round(before.feeCents * 0.2));
  assert.notEqual(lastPrice(w), before.priceId);
  assert.equal((await w.registry.getShop(SHOP)).billing.seasonPause.months, 2);
  assert.equal((await w.billing.status(SHOP)).pauseOffer, null);
  await assert.rejects(w.billing.changePlan({ shopId: SHOP, plan: "shop" }), /taking a break/);

  // Stripe still calls the plan active: its events don't open the shop.
  await w.event("customer.subscription.updated", w.stripe.payMonth(row.subscriptionId));
  assert.equal((await w.stores.subscriptions.get(SHOP)).access, "paused");

  w.tick(65);
  await w.billing.closeDroppedApps();
  const back = await w.stores.subscriptions.get(SHOP);
  assert.deepEqual([back.access, back.seasonPause, lastPrice(w)], ["open", null, before.priceId]);
  const kinds = w.email.list().map((m) => m.kind);
  assert.ok(kinds.includes("season-pause-started") && kinds.includes("season-pause-ended"));
});

test("opening early, cancelling while paused, and who may not pause", async () => {
  const w = make();
  const row = await w.start();
  await assert.rejects(w.billing.pause({ shopId: SHOP, months: 1 }), /paid monthly/);
  await w.payMonth(row);
  await assert.rejects(w.billing.pause({ shopId: SHOP, months: 6 }), /1, 2, or 3/);
  await w.billing.pause({ shopId: SHOP, months: 1 });
  await w.billing.resume({ shopId: SHOP });
  assert.equal((await w.stores.subscriptions.get(SHOP)).access, "open");
  w.tick(1);
  await w.billing.pause({ shopId: SHOP, months: 3 });
  await w.billing.cancel({ shopId: SHOP });
  const left = await w.stores.subscriptions.get(SHOP);
  assert.deepEqual([left.seasonPause, left.cancelAtPeriodEnd], [null, true]);
});
