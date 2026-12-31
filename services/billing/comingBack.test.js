// Shops whose plan waits, stops or starts again: a second shop's first bill, a bill Stripe gave up on, a shop that paid as
// it sold coming back monthly, a deletion pressed while its owner is paying, and a break begun on the 31st.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createBilling } from "./billing.js";
import { createClosingSweep, PAUSED_DAYS } from "./closing.js";
import { createPaymentWay } from "./paymentWay.js";
import { planSeasonalPause } from "./retention.js";
import { fakeBillingStores, fakeBillingStripe, fakePlatformEmail } from "./fakes.js";
import { fakeProjects } from "./closingFakes.js";
import { createStripeApi } from "../payments/stripeApi.js";
import { signatureHeader } from "../payments/stripeSignature.js";
import { platformSettings } from "../settings.js";
import { fakeAuditLog, fakeRegistry } from "../../setup/fakes.js";

const ACCOUNT = { accountId: "acct-moth", email: "owner@example.com", name: "Ada" };
const DAY = 86400_000;

function make() {
  let time = Date.parse("2026-10-01T00:00:00Z");
  const now = () => time;
  const stripe = fakeBillingStripe({ clock: () => Math.floor(time / 1000) });
  const stores = fakeBillingStores(), registry = fakeRegistry(), email = fakePlatformEmail(), auditLog = fakeAuditLog(), settings = platformSettings({});
  const api = createStripeApi({ fetch: stripe.fetch, keys: { test: "sk_test_fake", live: null } });
  const live = async () => ({ payAsYouSell: { on: true, basisPoints: 200 } });
  const billing = createBilling({ stripe: api, mode: "test", settings, ...stores, registry, auditLog, email, webhookSecrets: ["whsec_x"], live, now });
  const paymentWay = createPaymentWay({ stripe: api, mode: "test", settings, customers: stores.customers, subscriptions: stores.subscriptions, registry, auditLog, email, now, billing, live });
  const closing = createClosingSweep({ registry, auditLog, billing, email, projects: fakeProjects(), settings, eraser: { erase: async () => {}, eraseBackups: async () => {} }, now });
  let n = 0;
  const event = (type, object) => {
    const rawBody = JSON.stringify({ id: `evt_${++n}`, type, livemode: false, created: Math.floor(time / 1000), data: { object } });
    return billing.handleEvent({ headers: { "Stripe-Signature": signatureHeader("whsec_x", rawBody, time / 1000) }, rawBody });
  };
  const status = async (row, to, type = "updated") => { stripe.world.subscriptions.get(row.subscriptionId).status = to; await event(`customer.subscription.${type}`, stripe.subscription(row.subscriptionId)); };
  return {
    stripe, registry, email, billing, paymentWay, closing, event, status,
    tick: (days) => { time += days * DAY; }, row: (shopId) => stores.subscriptions.get(shopId), shop: (shopId) => registry.getShop(shopId),
    async start(shopId) {
      await registry.createShop(shopId, { shopId, pressName: shopId, plan: "both", status: "live", shared: true, ownerEmail: ACCOUNT.email });
      return billing.startTrial({ account: ACCOUNT, shopId, pressName: shopId });
    },
    async addCard(shopId, card) {
      const { url } = await billing.cardLink({ shopId, returnUrl: `${settings.platformUrl}/account/billing` });
      return event("checkout.session.completed", stripe.completeSetup(url.split("/").pop(), card));
    },
  };
}

test("a second shop whose first bill waited a day isn't closed: it waits for a card, and the card opens it", async () => {
  const w = make();
  await w.start("one");
  const two = await w.start("two");
  assert.equal(two.status, "incomplete");
  w.tick(1);
  await w.status(two, "incomplete_expired");
  await w.closing.sweep();
  assert.equal((await w.shop("two")).closing.stage, "paused");
  assert.equal((await w.row("two")).access, "paused");
  assert.deepEqual(w.email.list().filter((m) => m.shopId === "two" && m.kind === "shop-closed"), []);
  await w.addCard("two");
  const row = await w.row("two");
  assert.deepEqual([row.status, row.access, row.subscriptionId === two.subscriptionId], ["active", "open", false]);
  await w.closing.sweep();
  assert.equal((await w.shop("two")).closing ?? null, null);
});

test("a second shop whose first card is declined still isn't closed: another card opens it", async () => {
  const w = make();
  await w.start("one");
  await w.status(await w.start("two"), "incomplete_expired");
  w.stripe.world.payFails = { code: "card_declined" };
  await w.addCard("two", "pm_bad").catch(() => {});
  assert.equal((await w.row("two")).status, "incomplete");
  await w.status(await w.row("two"), "incomplete_expired");
  await w.closing.sweep();
  assert.deepEqual([(await w.row("two")).access, (await w.shop("two")).closing.stage], ["paused", "paused"]);
  w.stripe.world.payFails = null;
  await w.addCard("two", "pm_good");
  assert.equal((await w.row("two")).access, "open");
});

test("a second shop nobody ever pays for closes after the usual pause, and its plan reads as ended", async () => {
  const w = make();
  await w.start("one");
  const two = await w.start("two");
  await w.status(two, "incomplete_expired");
  await w.closing.sweep();
  w.tick(PAUSED_DAYS);
  await w.closing.sweep();
  assert.equal((await w.shop("two")).closing.stage, "closed");
  assert.equal((await w.row("two")).access, "closed");
});

test("a closed shop started again and not paid for goes back to closed", async () => {
  const w = make();
  await w.start("moth");
  await w.closing.closeNow("moth");
  const again = await w.billing.reopen({ shopId: "moth" });
  await w.status(again, "incomplete_expired");
  assert.equal((await w.row("moth")).access, "closed");
});

test("a shop isn't deleted while its owner is paying to open it again", async () => {
  const w = make();
  await w.start("moth");
  await w.closing.closeNow("moth");
  for (let i = 0; i < 100; i += 1) { w.tick(1); await w.closing.sweep(); }
  const again = await w.billing.reopen({ shopId: "moth" });
  await assert.rejects(w.closing.deleteNow("moth"), /paying for it/);
  await w.status(again, "incomplete_expired");
  assert.equal((await w.closing.deleteNow("moth")).stage, "deleted");
});

test("a new card pays the bill Stripe had given up on, and the shop opens; a declined one is kept and nothing breaks", async () => {
  for (const declined of [false, true]) {
    const w = make();
    const trial = await w.start("moth");
    await w.addCard("moth");
    w.tick(14);
    await w.event("customer.subscription.updated", w.stripe.payMonth(trial.subscriptionId));
    w.tick(30);
    const bill = w.stripe.pastDue(trial.subscriptionId);
    await w.event("invoice.payment_failed", bill);
    await w.status(trial, "unpaid");
    assert.equal((await w.row("moth")).access, "paused");
    if (declined) w.stripe.world.payFails = { code: "card_declined" };
    await w.addCard("moth", "pm_new");
    const row = await w.row("moth");
    assert.equal(row.card.id, "pm_new");
    assert.deepEqual([row.access, w.stripe.world.invoices.get(bill.id).status, w.email.list().at(-1).kind], declined ? ["paused", "open", "card-changed"] : ["open", "paid", "shop-reopened"]);
  }
});

test("a shop that paid as it sold, closed and came back is on a monthly plan it can cancel", async () => {
  const w = make();
  const trial = await w.start("moth");
  await w.addCard("moth");
  await w.paymentWay.switchPaymentWay({ shopId: "moth", to: "payAsYouSell" });
  w.tick(14);
  await w.status(trial, "canceled", "deleted");
  // Selling with no subscription is the way it pays: asking to open it again starts nothing.
  assert.equal((await w.billing.reopen({ shopId: "moth" })).subscriptionId, trial.subscriptionId);
  await w.billing.cancel({ shopId: "moth" });
  w.tick(40);
  await w.billing.closeDroppedApps();
  await w.closing.sweep();
  assert.equal((await w.row("moth")).access, "closed");
  await w.billing.reopen({ shopId: "moth" });
  await w.addCard("moth", "pm_back");
  const page = await w.billing.status("moth");
  assert.deepEqual([page.access, page.paymentWay, page.cancelAtPeriodEnd], ["open", "monthly", false]);
  assert.equal((await w.shop("moth")).payAsYouSell ?? null, null);
  await w.billing.cancel({ shopId: "moth" });
  assert.equal(w.stripe.world.subscriptions.get((await w.row("moth")).subscriptionId).cancel_at_period_end, true);
});

test("a card kept as another shop's backup can't be removed", async () => {
  const w = make();
  await w.start("one");
  await w.addCard("one", "pm_main");
  await w.start("two");
  w.stripe.attach((await w.row("two")).customerId, "pm_backup");
  await w.billing.makePrimary({ shopId: "two", cardId: "pm_main" });
  await w.billing.setBackup({ shopId: "two", cardId: "pm_backup" });
  await assert.rejects(w.billing.removeCard({ shopId: "one", cardId: "pm_backup" }), /keeps it as a backup/);
});

test("a break begun on the last day of a month ends on a real day of the right month", () => {
  const back = (start, months) => planSeasonalPause({ status: "active", months, monthlyCents: 500, now: new Date(`${start}T15:00:00Z`) }).resumeAt.slice(0, 10);
  assert.deepEqual([back("2027-01-31", 1), back("2026-11-30", 3), back("2027-08-31", 1), back("2026-12-31", 2), back("2027-03-15", 2)], ["2027-02-28", "2027-02-28", "2027-09-30", "2027-02-28", "2027-05-15"]);
});
