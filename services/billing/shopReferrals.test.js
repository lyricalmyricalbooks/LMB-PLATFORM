// Refer a shop (shopReferrals.js) against the pretend Stripe: who counts, what lands on which bill, the yearly most, the
// ways it could give twice or give wrongly, and what the owner and the control room see.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createBilling } from "./billing.js";
import { fakeBillingStores, fakeBillingStripe, fakePlatformEmail } from "./fakes.js";
import { createStripeApi } from "../payments/stripeApi.js";
import { signatureHeader } from "../payments/stripeSignature.js";
import { platformSettings } from "../settings.js";
import { fakeAuditLog, fakeRegistry } from "../../setup/fakes.js";
import { feeInBill } from "./shopReferrals.js";
import { settleOffer } from "./referralOffer.js";

const SECRET = "whsec_refer_test";
const DAY = 86_400_000;

async function make({ offer = null, presses = null, tax = false } = {}) {
  const clock = { now: 1_800_000_000_000 };
  const stripe = fakeBillingStripe({ clock: () => clock.now / 1000 });
  const stores = fakeBillingStores();
  const registry = fakeRegistry();
  const auditLog = fakeAuditLog();
  const settings = platformSettings({});
  const state = { offer };
  const billing = createBilling({
    stripe: createStripeApi({ fetch: stripe.fetch, keys: { test: "sk_test_fake", live: null } }),
    mode: "test", settings, ...stores, registry, auditLog, email: fakePlatformEmail(), webhookSecrets: [SECRET], now: () => clock.now, presses, tax,
    live: async () => ({ ...settings, referrals: { ...settings.referrals, ...(state.offer ?? {}) } }), sleep: async () => {},
  });
  let n = 0;
  const event = async (type, object) => {
    const rawBody = JSON.stringify({ id: `evt_${(n += 1)}`, type, livemode: false, created: clock.now / 1000 + n, data: { object } });
    const answer = await billing.handleEvent({ headers: { "Stripe-Signature": signatureHeader(SECRET, rawBody, clock.now / 1000) }, rawBody });
    assert.equal(answer.status, 200, JSON.stringify(answer.body));
  };
  const shop = async (shopId, { from = null, account = shopId, country = "CA", ...more } = {}) => {
    await registry.createShop(shopId, { shopId, pressName: `The ${shopId}`, plan: "both", status: "live", ...more });
    return billing.startTrial({ account: { accountId: account, email: `${account}@example.com` }, shopId, pressName: `The ${shopId}`, country, from });
  };
  const row = (shopId) => stores.subscriptions.rows.get(shopId);
  /** A month passes: Stripe makes the next bill, takes the payment and says so. */
  const month = async (shopId) => {
    clock.now += 30 * DAY;
    const invoice = stripe.billMonth(row(shopId).subscriptionId);
    await event("customer.subscription.updated", stripe.subscription(row(shopId).subscriptionId));
    await event("invoice.paid", invoice);
    return invoice;
  };
  const runningCost = (shopId, month, cents = 214) => billing.billRunningCosts({ month, costs: { [shopId]: cents } });
  const waiting = (shopId) => [...stripe.world.invoiceItems.values()].filter((item) => !item.invoice && item.metadata.lmb_kind === "free-month" && item.metadata.lmb_shop_id === shopId);
  return { clock, stripe, stores, registry, billing, event, shop, row, month, runningCost, waiting, state };
}

test("the new shop's first bill has no fee, and the inviting shop's month comes once a bill with money on it is paid", async () => {
  const w = await make();
  await w.shop("fern-kiln");
  await w.month("fern-kiln");
  await w.shop("harbour", { from: "fern-kiln" });
  const [welcome] = w.waiting("harbour");
  assert.deepEqual([welcome.amount, welcome.currency, welcome.description, welcome.subscription], [-500, "cad", "Free month, The fern-kiln / Mois gratuit, The fern-kiln", w.row("harbour").subscriptionId]);

  // Nothing but the fee, taken off: nothing was paid, so nobody has earned anything yet.
  assert.equal((await w.month("harbour")).total, 0);
  assert.equal(w.waiting("fern-kiln").length, 0);
  assert.equal(w.waiting("harbour").length, 0);

  // Their next bill is a real one.
  assert.equal((await w.month("harbour")).total, 500);
  assert.deepEqual(w.waiting("fern-kiln").map((i) => [i.amount, i.description]), [[-500, "Free month, The harbour / Mois gratuit, The harbour"]]);
  assert.equal((await w.month("fern-kiln")).total, 0);
  // Once each: later months are ordinary.
  assert.equal((await w.month("harbour")).total, 500);
  assert.equal((await w.month("fern-kiln")).total, 500);
});

test("the running cost is still billed, and a first bill with only that on it earns the inviting shop its month", async () => {
  const w = await make();
  await w.shop("fern-kiln");
  await w.shop("harbour", { from: "fern-kiln" });
  w.stripe.world.invoiceItems.set("ii_cost", { id: "ii_cost", customer: w.row("harbour").customerId, subscription: w.row("harbour").subscriptionId, amount: 214, description: "Running cost", metadata: { lmb_kind: "running-cost", lmb_shop_id: "harbour" } });
  assert.equal((await w.month("harbour")).total, 214);
  assert.equal(w.waiting("fern-kiln").length, 1);
});

test("who doesn't count: your own second shop, someone already here, an unknown, closing or unfinished shop, a made-up id", async () => {
  const w = await make();
  await w.shop("fern-kiln", { account: "ada" });
  await w.shop("fern-two", { account: "ada", from: "fern-kiln" });
  await w.shop("old-hand", { account: "bo" });
  await w.shop("old-hand-two", { account: "bo", from: "fern-kiln" });
  await w.shop("closing-one", { closing: { stage: "closed" } });
  await w.shop("half-made", { status: "making" });
  await w.shop("a-one", { from: "closing-one" });
  await w.shop("a-two", { from: "half-made" });
  await w.shop("a-three", { from: "nobody-here" });
  await w.shop("a-four", { from: "../settings" });
  await w.shop("a-five", { from: "a-five" });
  for (const id of ["fern-two", "old-hand-two", "a-one", "a-two", "a-three", "a-four", "a-five"]) assert.equal(w.row(id).referredBy, undefined, id);
  assert.equal(w.stripe.world.invoiceItems.size, 0);
});

test("two friends: one free month a bill, never a bill below its running cost", async () => {
  const w = await make();
  await w.shop("fern-kiln");
  for (const id of ["friend-a", "friend-b"]) { await w.shop(id, { from: "fern-kiln" }); await w.month(id); await w.month(id); }
  assert.equal(w.waiting("fern-kiln").length, 1);
  assert.equal((await w.month("fern-kiln")).total, 0);
  // The second follows by itself, named for the second friend.
  assert.deepEqual(w.waiting("fern-kiln").map((i) => i.metadata.lmb_credit), ["reward-friend-b"]);
  assert.equal((await w.month("fern-kiln")).total, 0);
  assert.equal((await w.month("fern-kiln")).total, 500);
});

test("the most in a year stops the inviting shop's months, not the new shop's", async () => {
  const w = await make({ offer: { yearlyCap: 1 } });
  await w.shop("fern-kiln");
  for (const id of ["friend-a", "friend-b"]) { await w.shop(id, { from: "fern-kiln" }); await w.month(id); await w.month(id); }
  assert.equal(w.row("fern-kiln").feeCredits.length, 1);
  assert.equal(w.row("friend-b").feeCredits.length, 1);
  const { shops } = await w.billing.referrals("fern-kiln");
  assert.deepEqual(shops.map((s) => s.state).sort(), ["most", "paid"]);
});

test("two months, or a set amount: spread over bills, each at most that shop's fee", async () => {
  const w = await make({ offer: { months: 2 } });
  await w.shop("fern-kiln");
  await w.shop("harbour", { from: "fern-kiln" });
  assert.deepEqual([(await w.month("harbour")).total, (await w.month("harbour")).total, (await w.month("harbour")).total], [0, 0, 500]);
  const x = await make({ offer: { cents: 700 } });
  await x.shop("fern-kiln");
  await x.shop("harbour", { from: "fern-kiln" });
  assert.deepEqual([(await x.month("harbour")).total, (await x.month("harbour")).total, (await x.month("harbour")).total], [0, 300, 500]);
});

test("a hiccup never gives twice: a line Stripe has but the record doesn't is found, and the sweep repeats safely", async () => {
  const w = await make();
  await w.shop("fern-kiln");
  await w.shop("harbour", { from: "fern-kiln" });
  const row = w.row("harbour");
  w.stores.subscriptions.rows.set("harbour", { ...row, feeCreditLines: [] });
  w.clock.now += 2 * DAY;
  await w.billing.closeDroppedApps();
  await w.billing.closeDroppedApps();
  assert.equal(w.waiting("harbour").length, 1);
  assert.equal(w.row("harbour").feeCreditLines.length, 1);
});

test("Stripe refusing the line leaves the trial started, and the next sweep places it", async () => {
  const w = await make();
  await w.shop("fern-kiln");
  w.stripe.world.failOnce = /POST \/v1\/invoiceitems/;
  assert.equal((await w.shop("harbour", { from: "fern-kiln" })).status, "trialing");
  assert.equal(w.waiting("harbour").length, 0);
  // Stripe keeps a refused request's key, as it keeps a good one's, for a day.
  assert.equal(w.row("harbour").feeCredits.length, 1);
  assert.equal(w.row("harbour").feeCreditLines, undefined);
});

test("a free month waits while there is no fee to take it off: a cancelled plan, a season's break, an ended one", async () => {
  const w = await make();
  await w.shop("fern-kiln");
  await w.month("fern-kiln");
  await w.billing.cancel({ shopId: "fern-kiln" });
  await w.shop("harbour", { from: "fern-kiln" });
  await w.month("harbour"); await w.month("harbour");
  assert.equal(w.waiting("fern-kiln").length, 0);
  assert.equal((await w.billing.referrals("fern-kiln")).left, "$5.00");
  await w.billing.keep({ shopId: "fern-kiln" });
  await w.billing.closeDroppedApps();
  assert.equal(w.waiting("fern-kiln").length, 1);
});

test("a line left waiting on a plan that ended moves to the plan started after it", async () => {
  const w = await make();
  await w.shop("fern-kiln");
  await w.shop("harbour", { from: "fern-kiln" });
  await w.billing.endPlan({ shopId: "harbour" });
  await w.billing.startTrial({ account: { accountId: "harbour", email: "harbour@example.com" }, shopId: "harbour", pressName: "The harbour", from: "fern-kiln" });
  await w.billing.closeDroppedApps();
  const lines = w.waiting("harbour");
  assert.deepEqual(lines.map((i) => i.subscription), [w.row("harbour").subscriptionId]);
  assert.equal(w.row("harbour").feeCredits.length, 1);
});

test("a shop billed in US dollars gets its own fee off, in US dollars", async () => {
  const w = await make();
  await w.shop("fern-kiln");
  await w.shop("harbour", { from: "fern-kiln", country: "US" });
  assert.deepEqual(w.waiting("harbour").map((i) => i.currency), ["usd"]);
  await w.month("harbour"); await w.month("harbour");
  assert.deepEqual(w.waiting("fern-kiln").map((i) => i.currency), ["cad"]);
});

test("with tax on, the free month is taxed like the fee it takes off", async () => {
  const w = await make({ tax: true });
  await w.shop("fern-kiln");
  await w.shop("harbour", { from: "fern-kiln" });
  assert.deepEqual(w.waiting("harbour").map((i) => [i.tax_behavior, i.tax_code]), [["exclusive", "txcd_10103001"]]);
});

test("the owner's page: the link, the next bill with the free month on it, and each friend's step", async () => {
  const presses = { listByInvite: async () => [{ status: "setup", pressName: "", createdAt: "2027-01-20T00:00:00.000Z" }, { status: "open", pressName: "Gone in" }] };
  const w = await make({ presses });
  await w.shop("fern-kiln");
  await w.shop("on-trial", { from: "fern-kiln" });
  await w.shop("harbour", { from: "fern-kiln" });
  await w.month("harbour"); await w.month("harbour");
  const page = await w.billing.referrals("fern-kiln");
  assert.equal(page.link, "https://platform.example/from/fern-kiln");
  assert.deepEqual(page.offer, { months: 1, amount: "" });
  assert.deepEqual(page.bill.lines.map((l) => [l.kind, l.amount]), [["fee", "$5.00"], ["free-month", "-$5.00"]]);
  assert.equal(page.bill.total, "$0.00");
  assert.deepEqual(Object.fromEntries(page.shops.map((s) => [s.name, [s.step, s.state]])), { "": [1, "opened"], "The on-trial": [2, "trial"], "The harbour": [3, "paid"] });
  // Nothing about a friend but its name, its step and when: no email, no money, no shop id.
  assert.deepEqual([...new Set(page.shops.flatMap(Object.keys))].sort(), ["invitedAt", "name", "state", "step", "until"]);
});

test("the invite itself says only the shop's name and the offer; a shop that isn't open has none", async () => {
  const w = await make();
  await w.shop("fern-kiln");
  await w.shop("closing-one", { closing: { stage: "closed" } });
  assert.deepEqual(await w.billing.referralInvite("fern-kiln"), { name: "The fern-kiln", offer: { months: 1, cents: 0 } });
  for (const id of ["closing-one", "nobody", "", null, "a/b"]) assert.equal(await w.billing.referralInvite(id), null);
});

test("the control room's pairs: what each cost and what its fees have brought since", async () => {
  const w = await make();
  await w.shop("fern-kiln");
  await w.shop("on-trial", { from: "fern-kiln" });
  await w.shop("harbour", { from: "fern-kiln" });
  await w.month("harbour"); await w.month("harbour"); await w.month("harbour");
  const pairs = Object.fromEntries((await w.billing.referralPairs()).map((p) => [p.shopId, p]));
  assert.deepEqual([pairs.harbour.from, pairs.harbour.state, pairs.harbour.costs, pairs.harbour.paid], ["The fern-kiln", "paying", { CAD: 1000 }, { CAD: 1000 }]);
  assert.deepEqual([pairs["on-trial"].state, pairs["on-trial"].costs, pairs["on-trial"].paid], ["trial", {}, { CAD: 0 }]);
});

test("the fee in a bill leaves out costs passed on; a broken offer falls back to the normal one", () => {
  assert.equal(feeInBill({ lines: { data: [{ amount: 500, metadata: {} }, { amount: 214, metadata: { lmb_kind: "running-cost" } }, { amount: -300, metadata: { lmb_kind: "free-month" } }] } }), 200);
  assert.deepEqual(settleOffer({ months: 0, cents: -1, yearlyCap: "x" }), { months: 1, cents: 0, yearlyCap: 12 });
});
