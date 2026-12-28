// Trying a card again and letting a bill go (shopEndings.js) against the pretend Stripe: what each does, what it refuses,
// that a double press never charges twice, and that a bill has to be the shop's own.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createBilling } from "./billing.js";
import { fakeBillingStores, fakeBillingStripe, fakePlatformEmail } from "./fakes.js";
import { createStripeApi } from "../payments/stripeApi.js";
import { platformSettings } from "../settings.js";
import { fakeAuditLog, fakeRegistry } from "../../setup/fakes.js";

async function make() {
  const clock = { now: 1_800_000_000_000 };
  const stripe = fakeBillingStripe({ clock: () => clock.now / 1000 });
  const stores = fakeBillingStores();
  const registry = fakeRegistry();
  const email = fakePlatformEmail();
  const billing = createBilling({
    stripe: createStripeApi({ fetch: stripe.fetch, keys: { test: "sk_test_fake", live: null } }),
    mode: "test", settings: platformSettings({}), ...stores, registry, auditLog: fakeAuditLog(), email, webhookSecrets: ["whsec_x"], now: () => clock.now, sleep: async () => {},
  });
  for (const shopId of ["fern-kiln", "moth-press"]) {
    await registry.createShop(shopId, { shopId, pressName: shopId, plan: "both", status: "live" });
    await billing.startTrial({ account: { accountId: "ada", email: "ada@example.com" }, shopId, pressName: shopId, country: "CA" });
  }
  const row = (shopId = "fern-kiln") => stores.subscriptions.rows.get(shopId);
  const bill = stripe.pastDue(row().subscriptionId);
  stores.subscriptions.rows.set("fern-kiln", { ...row(), status: "past_due", access: "open", paymentProblem: { kind: "declined", invoiceId: bill.id, amount: "$39.00" } });
  const pays = () => stripe.requests.filter((r) => r.path.endsWith("/pay")).length;
  const events = () => [...registry.events.get("fern-kiln").values()].map((e) => e.what);
  return { clock, stripe, stores, registry, billing, email, row, bill, pays, events };
}

test("the card once more: paid clears the problem, and a paid bill is never charged again", async () => {
  const w = await make();
  const done = await w.billing.tryCardAgain("fern-kiln", { invoiceId: w.bill.id });
  assert.deepEqual(done, { invoiceId: w.bill.id, paid: true, amount: "$39.00" });
  assert.deepEqual([w.row().status, w.row().paymentProblem], ["active", null]);
  await assert.rejects(w.billing.tryCardAgain("fern-kiln", { invoiceId: w.bill.id }), { status: 409, message: /has been paid/ });
  assert.equal(w.pays(), 1);
  assert.ok(w.events().includes("card-tried-again"));
});

test("two presses at once are one try; a decline says why in plain words and changes nothing", async () => {
  const w = await make();
  w.stripe.world.payFails = { code: "expired_card" };
  const [one, two] = await Promise.all([w.billing.tryCardAgain("fern-kiln", { invoiceId: w.bill.id }), w.billing.tryCardAgain("fern-kiln", { invoiceId: w.bill.id })]);
  assert.deepEqual([one.paid, one.why, two.paid], [false, "The card has run out.", false]);
  assert.equal(new Set(w.stripe.requests.filter((r) => r.path.endsWith("/pay")).map((r) => r.headers["Idempotency-Key"])).size, 1);
  assert.equal(w.row().status, "past_due");
  w.stripe.world.payFails = { code: "card_declined", declineCode: "insufficient_funds" };
  w.clock.now += 61_000;
  assert.equal((await w.billing.tryCardAgain("fern-kiln", { invoiceId: w.bill.id })).why, "There isn’t enough money on it.");
  // With a new card a minute later it is really tried, not answered from before.
  w.stripe.world.payFails = null;
  w.clock.now += 61_000;
  assert.equal((await w.billing.tryCardAgain("fern-kiln", { invoiceId: w.bill.id })).paid, true);
  // Stripe being down is not a decline.
  const x = await make();
  x.stripe.world.payFails = { status: 500, type: "api_error" };
  await assert.rejects(x.billing.tryCardAgain("fern-kiln", { invoiceId: x.bill.id }));
});

test("a bill let go: nothing is owed, the shop is up to date, and its owner hears once", async () => {
  const w = await make();
  const done = await w.billing.letBillGo("fern-kiln", { invoiceId: w.bill.id });
  assert.equal(done.amount, "$39.00");
  assert.deepEqual([w.stripe.world.invoices.get(w.bill.id).status, w.row().status, w.row().paymentProblem], ["void", "active", null]);
  assert.equal((await w.billing.letBillGo("fern-kiln", { invoiceId: w.bill.id })).already, true);
  assert.equal(w.email.list().filter((m) => m.kind === "bill-let-go").length, 1);
  assert.equal((await w.billing.invoices("fern-kiln")).find((i) => i.id === w.bill.id).owedCents, 0);
  assert.equal(w.pays(), 0, "no card is touched");
});

test("only this shop's own bills, and only ones still waiting", async () => {
  const w = await make();
  for (const what of ["tryCardAgain", "letBillGo"]) {
    await assert.rejects(w.billing[what]("moth-press", { invoiceId: w.bill.id }), { status: 404 }, what);
    for (const invoiceId of ["", null, "sub_1", "in_1/../x"]) await assert.rejects(w.billing[what]("fern-kiln", { invoiceId }), { status: 400 }, what);
  }
  assert.equal(w.stripe.world.invoices.get(w.bill.id).status, "open");
  assert.equal((await w.billing.invoices("fern-kiln")).find((i) => i.id === w.bill.id).owedCents, 3900);
  const paid = w.stripe.addInvoice(w.row().subscriptionId, { status: "paid", total: 500, amount_paid: 500 });
  await assert.rejects(w.billing.letBillGo("fern-kiln", { invoiceId: paid.id }), { status: 409, message: /send the money back/ });
});
