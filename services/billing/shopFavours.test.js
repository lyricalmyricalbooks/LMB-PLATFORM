// A longer trial, free months and money back (shopFavours.js) against the pretend Stripe: what each does, what it
// refuses, that a second press does nothing twice, and that the owner gets one plain email.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createBilling } from "./billing.js";
import { fakeBillingStores, fakeBillingStripe, fakePlatformEmail } from "./fakes.js";
import { createStripeApi } from "../payments/stripeApi.js";
import { platformSettings } from "../settings.js";
import { fakeAuditLog, fakeRegistry } from "../../setup/fakes.js";

const DAY = 86_400_000;
async function make(shops = ["fern-kiln"]) {
  const clock = { now: 1_800_000_000_000 };
  const stripe = fakeBillingStripe({ clock: () => clock.now / 1000 });
  const stores = fakeBillingStores();
  const registry = fakeRegistry();
  const email = fakePlatformEmail();
  const billing = createBilling({
    stripe: createStripeApi({ fetch: stripe.fetch, keys: { test: "sk_test_fake", live: null } }),
    mode: "test", settings: platformSettings({}), ...stores, registry, auditLog: fakeAuditLog(), email, webhookSecrets: ["whsec_x"], now: () => clock.now, sleep: async () => {},
  });
  for (const shopId of shops) {
    await registry.createShop(shopId, { shopId, pressName: `The ${shopId}`, plan: "both", status: "live" });
    // One person, one Stripe customer, for every shop here.
    await billing.startTrial({ account: { accountId: "ada", email: "ada@example.com" }, shopId, pressName: `The ${shopId}`, country: "CA" });
  }
  const row = (shopId = "fern-kiln") => stores.subscriptions.rows.get(shopId);
  const paying = (shopId = "fern-kiln") => { stripe.payMonth(row(shopId).subscriptionId); stores.subscriptions.rows.set(shopId, { ...row(shopId), status: "active" }); };
  const mails = (kind) => email.list().filter((m) => m.kind === kind);
  return { clock, stripe, stores, registry, billing, row, paying, mails };
}

test("a longer trial moves its end from the day it was, tells the owner once, and stops at 90 days", async () => {
  const w = await make();
  const before = Date.parse(w.row().trialEnd);
  const [one, two] = await Promise.all([w.billing.extendTrial("fern-kiln", 14), w.billing.extendTrial("fern-kiln", 14)]);
  assert.equal(Date.parse(one.trialEnd), before + 14 * DAY);
  assert.equal(two.trialEnd, one.trialEnd, "pressed twice at once is one longer trial");
  assert.equal(w.mails("trial-longer").length, 1);
  assert.equal(w.row().status, "trialing");
  await assert.rejects(w.billing.extendTrial("fern-kiln", 80), { status: 409 });
  for (const days of [0, 91, 2.5, "7"]) await assert.rejects(w.billing.extendTrial("fern-kiln", days), { status: 400 });
  w.paying();
  await assert.rejects(w.billing.extendTrial("fern-kiln", 7), { status: 409 });
});

test("free months come off the next bills one at a time, never below the running cost", async () => {
  const w = await make();
  w.paying();
  const given = await w.billing.giveMonths("fern-kiln", 2);
  assert.deepEqual([given.cents, given.worth], [1000, "$10.00"]);
  const id = w.row().subscriptionId;
  assert.equal(w.stripe.billMonth(id).total, 0);
  await w.billing.closeDroppedApps();
  assert.equal(w.stripe.billMonth(id).total, 0);
  await w.billing.closeDroppedApps();
  assert.equal(w.stripe.billMonth(id).total, 500);
  // Given again later: it adds, it isn't taken for the same gift.
  await w.billing.giveMonths("fern-kiln", 1);
  assert.equal(w.stripe.billMonth(id).total, 0);
  assert.equal(w.mails("free-months").length, 2);
  await assert.rejects(w.billing.giveMonths("fern-kiln", 13), { status: 400 });
  await w.billing.cancel({ shopId: "fern-kiln" });
  await assert.rejects(w.billing.giveMonths("fern-kiln", 1), { status: 409 });
});

test("money back: part, then the rest, never more than was paid, and only on this shop's paid bill", async () => {
  const w = await make(["fern-kiln", "harbour"]);
  const bill = w.stripe.addInvoice(w.row().subscriptionId, { total: 714, amount_paid: 714 });
  await assert.rejects(w.billing.refundBill("fern-kiln", { invoiceId: bill.id, cents: 715 }), { status: 400 });
  // The same person pays for both shops; the bill still belongs to one.
  await assert.rejects(w.billing.refundBill("harbour", { invoiceId: bill.id }), { status: 404 });
  const part = await w.billing.refundBill("fern-kiln", { invoiceId: bill.id, cents: 200 });
  assert.deepEqual([part.amount, part.leftCents], ["$2.00", 514]);
  assert.deepEqual((await w.billing.invoicePage("fern-kiln")).invoices.map((i) => [i.back, i.canGoBackCents]), [["$2.00", 514]]);
  const rest = await w.billing.refundBill("fern-kiln", { invoiceId: bill.id });
  assert.equal(rest.leftCents, 0);
  await assert.rejects(w.billing.refundBill("fern-kiln", { invoiceId: bill.id }), { status: 409 });
  const open = w.stripe.addInvoice(w.row().subscriptionId, { total: 714, amount_paid: 0, status: "open" });
  await assert.rejects(w.billing.refundBill("fern-kiln", { invoiceId: open.id }), { status: 409 });
  await assert.rejects(w.billing.refundBill("fern-kiln", { invoiceId: "../x" }), { status: 400 });
  assert.deepEqual(w.mails("money-back").map((m) => [m.data.amount, m.data.whole]), [["$2.00", false], ["$5.14", false]]);
});

test("pressed twice at once, money goes back once", async () => {
  const w = await make();
  const bill = w.stripe.addInvoice(w.row().subscriptionId, { total: 714, amount_paid: 714 });
  await Promise.allSettled([w.billing.refundBill("fern-kiln", { invoiceId: bill.id }), w.billing.refundBill("fern-kiln", { invoiceId: bill.id })]);
  assert.equal(w.stripe.world.creditNotes.size, 1);
  assert.equal(w.mails("money-back").length, 1);
});

test("a moved account: the bill, its emails and the card go with the shops, and the old account can't charge it again", async () => {
  const w = await make(["fern-kiln", "moth-press"]);
  const ada = await w.stores.customers.get("ada");
  await w.stores.subscriptions.set("fern-kiln", { ...w.row(), billingEmail: "ada@example.com" });
  await w.stores.subscriptions.set("moth-press", { ...w.row("moth-press"), billingEmail: "books@moth.example" });
  const to = { from: "ada@example.com", to: "new@example.com", accountId: "ada-2" };
  assert.deepEqual(await w.billing.moveOwner("fern-kiln", to), { moved: true });
  assert.deepEqual(await w.billing.letGoOfCard("ada"), { letGo: false }, "the other shop still pays with it");
  assert.deepEqual(await w.billing.moveOwner("moth-press", to), { moved: true });
  assert.deepEqual(await w.billing.moveOwner("moth-press", to), { moved: false }, "again changes nothing");
  assert.deepEqual([w.row().accountId, w.row().billingEmail, w.row("moth-press").accountId, w.row("moth-press").billingEmail], ["ada-2", "new@example.com", "ada-2", "books@moth.example"]);
  assert.equal(w.row().customerId, ada.customerId, "the same card and dates");
  assert.equal(await w.billing.paidBy("fern-kiln", { email: "new@example.com" }), true);
  assert.equal(await w.billing.paidBy("fern-kiln", { accountId: "ada", email: "ada@example.com" }), false);
  assert.deepEqual(await w.billing.letGoOfCard("ada"), { letGo: true });
  const old = await w.stores.customers.get("ada");
  assert.equal(old.customerId, null);
  assert.ok(old.trialUsedAt && (await w.stores.customers.get("ada-2")).trialUsedAt, "no second free trial, on either");
  assert.deepEqual(await w.billing.moveOwner("no-bill", to), { moved: false });
  await w.registry.createShop("late-shop", { shopId: "late-shop", pressName: "Late", plan: "both", status: "live" });
  await w.billing.startTrial({ account: { accountId: "ada", email: "ada@example.com" }, shopId: "late-shop", pressName: "Late", country: "CA" });
  assert.notEqual(w.row("late-shop").customerId, ada.customerId, "a card of its own");
  assert.notEqual(w.row("late-shop").status, "trialing", "and no second free trial");
  // A bill somebody else pays stays theirs.
  assert.deepEqual(await w.billing.moveOwner("late-shop", { from: "x@example.com", to: "y@example.com", accountId: "y", fromAccountId: "x" }), { moved: false });
  assert.equal(w.row("late-shop").accountId, "ada");
});
