// The Plan and billing page's own helpers (24 December 2026): a backup card tried once on a declined bill, receipts to a
// second address, bills sent to a bookkeeper, and a break with the owner's own words. Against a pretend Stripe.
import { TIERED_PRICES_ENV, fakeBillingStores, fakeBillingStripe, fakePlatformEmail } from "./fakes.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createBilling, pauseMessage } from "./billing.js";
import { planDocument, statusDocument } from "./shopPlan.js";
import { handleSampleBillingCall, sampleBillingPreset } from "./sampleBilling.js";
import { createStripeApi } from "../payments/stripeApi.js";
import { signatureHeader } from "../payments/stripeSignature.js";
import { platformSettings } from "../settings.js";
import { fakeAuditLog, fakeRegistry } from "../../setup/fakes.js";

const SECRET = "whsec_plan_page_test";
const NOW = 1_800_000_000_000;
const SHOP = "moth-press";
const BACK = "https://platform.example/account/billing?shop=moth-press";

async function make() {
  let clock = NOW;
  const stripe = fakeBillingStripe({ clock: () => clock / 1000 });
  const stores = fakeBillingStores();
  const registry = fakeRegistry();
  const email = fakePlatformEmail();
  const billing = createBilling({
    stripe: createStripeApi({ fetch: stripe.fetch, keys: { test: "sk_test_fake", live: null } }),
    mode: "test", settings: platformSettings(TIERED_PRICES_ENV), ...stores, registry, auditLog: fakeAuditLog(), email, webhookSecrets: [SECRET], now: () => clock,
  });
  let n = 0;
  const event = async (type, object, id = `evt_${(n += 1)}`) => {
    const rawBody = JSON.stringify({ id, type, livemode: false, data: { object } });
    return (await billing.handleEvent({ headers: { "Stripe-Signature": signatureHeader(SECRET, rawBody, clock / 1000) }, rawBody })).body.handled;
  };
  const card = async (id, backup = false) => {
    const { url } = await billing.cardLink({ shopId: SHOP, returnUrl: BACK, backup });
    const session = stripe.completeSetup(url.split("/").pop(), id);
    stripe.attach(session.customer, id); // Stripe keeps a card its page collected on the customer
    return event("checkout.session.completed", session);
  };
  await registry.createShop(SHOP, { shopId: SHOP, projectId: SHOP, plan: "both", ownerEmail: "owner@example.com" });
  const row = await billing.startTrial({ account: { accountId: "a1", email: "owner@example.com", name: "Ada" }, shopId: SHOP, pressName: "Moth Press", plan: "both" });
  const pays = () => stripe.requests.filter((r) => /\/pay$/.test(r.path));
  const saved = () => stores.subscriptions.rows.get(SHOP);
  return { billing, stripe, email, event, card, row, pays, saved, tick: (ms) => { clock += ms; }, kinds: () => email.list().map((m) => m.kind) };
}

test("a card added as a backup is kept, never pays by itself, and with no card yet it simply pays", async () => {
  const w = await make();
  assert.equal(await w.card("pm_first", true), "card added", "nothing to back up yet");
  assert.equal(await w.card("pm_second", true), "backup card added");
  assert.deepEqual((await w.billing.paymentMethods(SHOP)).cards.map((c) => [c.id, c.primary, c.backup]), [["pm_first", true, false], ["pm_second", false, true]]);
  assert.equal(w.kinds().filter((k) => k === "card-changed").length, 1, "the paying card didn't change");
  await assert.rejects(w.billing.setBackup({ shopId: SHOP, cardId: "pm_first" }), /already pays/);
  assert.deepEqual(await w.billing.setBackup({ shopId: SHOP, cardId: "" }), { changed: true });
  assert.equal(w.saved().backupCard, null);
  await w.billing.setBackup({ shopId: SHOP, cardId: "pm_second" });
  await w.billing.makePrimary({ shopId: SHOP, cardId: "pm_second" });
  assert.equal(w.saved().backupCard, null, "a card can't back itself up");
});

test("a declined bill is paid with the backup card, and the owner hears only about the receipt", async () => {
  const w = await make();
  await w.card("pm_first");
  await w.card("pm_second", true);
  const bill = w.stripe.addInvoice(w.row.subscriptionId, { status: "open", amount_due: 2900 });
  assert.equal(await w.event("invoice.payment_failed", bill), "paid with the backup card");
  assert.equal(w.pays().at(-1).params.payment_method, "pm_second");
  assert.equal(w.saved().paymentProblem ?? null, null);
  assert.ok(!w.kinds().includes("payment-failed"));
});

test("a backup that is declined too is tried once a bill, and the owner is told once", async () => {
  const w = await make();
  await w.card("pm_first");
  await w.card("pm_second", true);
  w.stripe.world.payFails = { code: "card_declined" };
  const bill = w.stripe.addInvoice(w.row.subscriptionId, { status: "open", amount_due: 2900 });
  assert.equal(await w.event("invoice.payment_failed", bill), "payment failed");
  assert.equal(await w.event("invoice.payment_failed", bill), "backup declined too");
  assert.equal(w.pays().length, 1);
  assert.equal(w.kinds().filter((k) => k === "payment-failed").length, 1);
  w.tick(3 * 86_400_000);
  assert.equal(await w.event("invoice.payment_failed", bill), "payment failed", "Stripe's own next try is news");
  assert.equal(w.pays().length, 1);
  assert.equal(w.kinds().filter((k) => k === "payment-failed").length, 2);
});

test("receipts also go to the second address, until it's taken off", async () => {
  const w = await make();
  await w.card("pm_first");
  const save = (copyTo) => w.billing.saveBillingDetails({ shopId: SHOP, name: "Moth Press", email: "owner@example.com", copyTo });
  await assert.rejects(save("not an address"), /second email address/);
  await save("Books@Example.com");
  assert.equal((await w.billing.billingDetails(SHOP)).copyTo, "books@example.com");
  await save(undefined);
  await w.event("invoice.paid", w.stripe.addInvoice(w.row.subscriptionId, { amount_paid: 2900 }));
  const receipts = () => w.email.list().filter((m) => m.kind === "bill-paid").map((m) => m.to);
  assert.deepEqual(receipts(), ["owner@example.com", "books@example.com"]);
  await save("");
  await w.event("invoice.paid", w.stripe.addInvoice(w.row.subscriptionId, { amount_paid: 2900 }));
  assert.equal(receipts().length, 3);
});

test("bills go to a bookkeeper: only this shop's own, and only a few emails a day", async () => {
  const w = await make();
  const bill = w.stripe.addInvoice(w.row.subscriptionId, { total: 2900, amount_paid: 2900 });
  const send = (invoiceIds, email = "books@example.com") => w.billing.sendBills({ shopId: SHOP, email, invoiceIds });
  await assert.rejects(send([bill.id], "nobody"), /email address/);
  await assert.rejects(send([]), /at least one/);
  await assert.rejects(send(["in_someone_else"]), /aren't here/);
  assert.deepEqual(await send([bill.id]), { sent: 1, to: "books@example.com" });
  const sent = w.email.list().at(-1);
  assert.deepEqual([sent.kind, sent.to, sent.data.bills[0].amount], ["bills-for-bookkeeper", "books@example.com", "$29.00"]);
  assert.match(sent.data.bills[0].url, /^https:/);
  assert.equal((await w.billing.billingDetails(SHOP)).bookkeeper, "books@example.com");
  for (let i = 0; i < 4; i += 1) await send([bill.id]);
  await assert.rejects(send([bill.id]), /tomorrow/);
});

test("a break carries the owner's words to the public page, and nothing about money", () => {
  assert.equal(pauseMessage("  Back   in\nMarch "), "Back in March");
  assert.equal(pauseMessage("x".repeat(500)).length, 240);
  const at = "2027-01-15T00:00:00.000Z";
  const row = { shopId: SHOP, plan: "both", status: "active", access: "paused", seasonPause: { resumeAt: "2027-03-15T00:00:00.000Z", message: "Back in March", feeCents: 100 } };
  assert.deepEqual(statusDocument(planDocument(row, { link: "x", at })), { access: "paused", updatedAt: at, pause: { backOn: "2027-03-15T00:00:00.000Z", message: "Back in March" } });
  assert.deepEqual(statusDocument(planDocument({ ...row, seasonPause: null }, { link: "x", at })), { access: "paused", updatedAt: at });
});

test("a test shop's sample billing does all of it too", async () => {
  const settings = { currency: "CAD", trialDays: 14, platformUrl: "https://platform.example" };
  const now = new Date("2027-01-15T12:00:00.000Z");
  let row = { shopId: "test-press", testShop: true, pressName: "Test Press", country: "CA", ownerEmail: "owner@example.com" };
  row.sampleBilling = sampleBillingPreset("active-paid", row, { settings, now });
  const docs = new Map();
  const registry = { updateShop: async (_id, fields) => { row = { ...row, ...fields }; } };
  const shopData = { set: async (_id, path, doc) => void docs.set(path, doc) };
  const call = (name, body = {}) => handleSampleBillingCall({ call: name, body, row, settings, now, returnUrl: "https://shop.example/admin", registry, shopData });
  assert.match((await call("card", { backup: true })).url, /card=backup/);
  assert.deepEqual((await call("payment-methods")).cards.map((c) => [c.primary, c.backup]), [[true, false], [false, true]]);
  const { invoices } = await call("invoices");
  assert.deepEqual(invoices[0].paper.lines.map((l) => l.kind), ["fee", "running-cost"]);
  assert.deepEqual(await call("bills/send", { email: "books@example.com", invoiceIds: [invoices[0].id] }), { sent: 1, to: "books@example.com", sample: true });
  assert.equal((await call("details")).details.bookkeeper, "books@example.com");
  assert.deepEqual((await call("status")).billing.pauseOffer, { months: [1, 2, 3], price: "$1.00", less: "$4.00" });
  await call("pause", { months: 2, message: "Back in March" });
  assert.equal(docs.get("platform/status").pause.message, "Back in March");
  assert.equal((await call("status")).billing.pauseOffer, null);
  await call("resume");
  assert.equal(docs.get("platform/status").access, "open");
});
