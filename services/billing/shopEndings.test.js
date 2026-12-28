// Trying a card again and letting a bill go (shopEndings.js) against the pretend Stripe: what each does, what it refuses,
// that a double press never charges twice, and that a bill has to be the shop's own.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createBilling } from "./billing.js";
import { endingsOf } from "./shopEndings.js";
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
  stores.subscriptions.rows.set("fern-kiln", { ...row(), hasCard: true, card: { id: "pm_fern", brand: "visa", last4: "4242" }, status: "past_due", access: "open", paymentProblem: { kind: "declined", invoiceId: bill.id, amount: "$39.00" } });
  const pays = () => stripe.requests.filter((r) => r.path.endsWith("/pay")).length;
  const events = () => [...registry.events.get("fern-kiln").values()].map((e) => e.what);
  return { clock, stripe, stores, registry, billing, email, row, bill, pays, events };
}

test("the card once more: paid clears the problem, and a paid bill is never charged again", async () => {
  const w = await make();
  const done = await w.billing.tryCardAgain("fern-kiln", { invoiceId: w.bill.id });
  assert.deepEqual(done, { invoiceId: w.bill.id, paid: true, amount: "$39.00" });
  assert.equal(w.row().status, "active");
  assert.equal(w.stripe.requests.find((r) => r.path.endsWith("/pay")).params.payment_method, "pm_fern", "this shop's own card, never another shop's");
  await assert.rejects(w.billing.tryCardAgain("fern-kiln", { invoiceId: w.bill.id }), { status: 409, message: /has been paid/ });
  assert.equal(w.pays(), 1);
  assert.ok(w.events().includes("card-tried-again-paid"));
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
  // With a new card, in the same minute even, it is really tried, not answered from before.
  w.stripe.world.payFails = null;
  w.stores.subscriptions.rows.set("fern-kiln", { ...w.row(), card: { id: "pm_new", brand: "visa", last4: "1111" } });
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

test("a shop with no card of its own is never paid for with another shop's", async () => {
  const w = await make();
  w.stores.subscriptions.rows.set("fern-kiln", { ...w.row(), hasCard: false, card: null });
  await assert.rejects(w.billing.tryCardAgain("fern-kiln", { invoiceId: w.bill.id }), { status: 409, message: /no card of its own/ });
  assert.equal(w.pays(), 0);
});

test("the bank wanting its owner to confirm is said, however Stripe files it", async () => {
  const w = await make();
  w.stripe.world.payFails = { status: 400, type: "invalid_request_error", code: "invoice_payment_intent_requires_action" };
  assert.match((await w.billing.tryCardAgain("fern-kiln", { invoiceId: w.bill.id })).why, /confirm it/);
});

test("a bill cancelled in Stripe with the rest cut short is finished by the next press", async () => {
  const w = await make();
  w.stripe.world.invoices.get(w.bill.id).status = "void";
  assert.equal((await w.billing.letBillGo("fern-kiln", { invoiceId: w.bill.id })).already, false);
  assert.equal(w.email.list().filter((m) => m.kind === "bill-let-go").length, 1);
  assert.equal(w.events().filter((e) => e === "bill-let-go").length, 1);
  assert.equal(w.row().paymentProblem, null);
  assert.equal((await w.billing.letBillGo("fern-kiln", { invoiceId: w.bill.id })).already, true);
  assert.equal(w.email.list().filter((m) => m.kind === "bill-let-go").length, 1);
});

test("the bill that starts a plan again can't be let go; the plan is ended instead", async () => {
  const w = await make();
  w.stores.subscriptions.rows.set("fern-kiln", { ...w.row(), status: "incomplete" });
  await assert.rejects(w.billing.letBillGo("fern-kiln", { invoiceId: w.bill.id }), { status: 409, message: /End its plan/ });
  assert.equal(w.stripe.world.invoices.get(w.bill.id).status, "open");
});

test("a free month that was on a cancelled bill comes again on the next one", async () => {
  const w = await make();
  w.stores.subscriptions.rows.set("fern-kiln", { ...w.row(), feeCredits: [{ id: "gift-1", kind: "gift", cents: 500, months: 1, name: "Colophon", at: "2027-01-01T00:00:00Z" }], feeCreditLines: [{ itemId: "ii_gift", cents: 500, at: "2027-01-01T00:00:00Z" }] });
  w.stripe.world.invoices.get(w.bill.id).lines = { data: [{ id: "il_1", amount: -500, parent: { type: "invoice_item_details", invoice_item_details: { invoice_item: "ii_gift" } } }] };
  await w.billing.letBillGo("fern-kiln", { invoiceId: w.bill.id });
  assert.equal(w.row().feeCreditLines.some((line) => line.itemId === "ii_gift"), false);
  assert.equal(w.row().feeCreditLines.length, 1, "on the next bill already");
});

test("what can be ended, and when: only paid time runs out, and paying as they sell ends with the month", () => {
  const can = (row) => endingsOf(row, { ended: (one) => one.status === "canceled", nowMs: Date.parse("2027-01-15T00:00:00Z") });
  assert.deepEqual(can({ status: "active" }), { period: true, today: true });
  assert.deepEqual(can({ status: "active", cancelAtPeriodEnd: true }), { period: false, today: true });
  for (const status of ["past_due", "paused", "unpaid", "incomplete"]) assert.deepEqual(can({ status }), { period: false, today: true }, status);
  assert.deepEqual(can({ status: "canceled" }), { period: false, today: false });
  const sells = { status: "canceled", paymentWay: "payAsYouSell", paymentWayFrom: "2027-01-01T00:00:00Z", payAsYouSell: { from: "2027-01-01T00:00:00Z" } };
  assert.deepEqual(can(sells), { period: true, today: false });
  assert.deepEqual(can({ ...sells, payAsYouSell: { ...sells.payAsYouSell, until: "2027-02-01T00:00:00Z" } }), { period: false, today: false });
  assert.deepEqual(can({ ...sells, status: "active", cancelAtPeriodEnd: true, paymentWayFrom: "2027-02-01T00:00:00Z" }), { period: false, today: false }, "part-way through the switch");
});
