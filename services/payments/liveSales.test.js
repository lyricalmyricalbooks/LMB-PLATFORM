// The Live page's line for each card payment (control-room/live.js): written once the shop has the event, for real
// payments and a test shop's practice ones, and never in the way of the event itself.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createPaymentService } from "./service.js";
import { readServiceConfig } from "./config.js";
import { createStripeApi } from "./stripeApi.js";
import { fakeAccounts, fakeDeliver, fakeStripeFetch } from "./fakes.js";
import { signatureHeader } from "./stripeSignature.js";
import { fakeLiveSales } from "../../control-room/liveFakes.js";
import { fakeLetters } from "../../control-room/lettersFakes.js";
import { fakeAuditLog, fakeRegistry } from "../../setup/fakes.js";

const NOW = Date.parse("2026-12-24T12:00:00Z");
const SECRETS = { live: "whsec_live_platform_test_only", test: "whsec_test_platform_test_only" };

async function pay({ mode = "live", testShop = false, type = "payment_intent.succeeded", status = 200, store = fakeLiveSales(), banks = fakeLetters(), object = {} } = {}) {
  const registry = fakeRegistry();
  await registry.createShop("moth", { shopId: "moth", pressName: "Moth", status: "live", plan: "shop", testShop, payments: { provider: "stripe", accountId: "acct_moth", mode, chargesEnabled: true } });
  const config = readServiceConfig({ STRIPE_PLATFORM_LIVE_KEY: "sk_live_platform_fake", STRIPE_PLATFORM_TEST_KEY: "sk_test_platform_fake", STRIPE_CONNECT_WEBHOOK_SECRET_LIVE: SECRETS.live, STRIPE_CONNECT_WEBHOOK_SECRET_TEST: SECRETS.test });
  const service = createPaymentService({ stripe: createStripeApi({ fetch: fakeStripeFetch().fetch, keys: config.keys }), registry, auditLog: fakeAuditLog(), accounts: fakeAccounts(), deliver: fakeDeliver(status).deliver, config, liveSales: store, bankDisputes: banks, now: () => NOW });
  const raw = JSON.stringify({ id: "evt_1", livemode: mode === "live", account: "acct_moth", type, created: Math.floor(NOW / 1000), data: { object: { id: "pi_1", object: "payment_intent", amount: 3400, amount_received: 3400, currency: "cad", receipt_email: "reader@example.com", ...object } } });
  const { error } = console;
  console.error = () => {};
  try {
    const send = () => service.stripeEvent({ "stripe-signature": signatureHeader(SECRETS[mode], raw, Math.floor(NOW / 1000)) }, raw);
    const answer = await send();
    await send();
    return { status: answer.status, lines: [...(store.sales?.values() ?? [])], banks: await banks.list() };
  } finally { console.error = error; }
}

test("a payment is one line, however often Stripe says it", async () => {
  const { status, lines } = await pay();
  assert.equal(status, 200);
  assert.deepEqual(lines, [{ id: "moth_pi_1", shopId: "moth", at: new Date(NOW).toISOString(), cents: 3400, currency: "CAD" }]);
});

test("a test shop's practice payment is marked; a real shop's own test payment isn't kept", async () => {
  assert.equal((await pay({ mode: "test", testShop: true })).lines[0].practice, true);
  assert.deepEqual((await pay({ mode: "test" })).lines, []);
});

test("other events, and a payment the shop didn't take yet, write nothing; a store that fails stops nothing", async () => {
  assert.deepEqual((await pay({ type: "payment_intent.created" })).lines, []);
  const refused = await pay({ status: 500 });
  assert.deepEqual([refused.status, refused.lines], [502, []]);
  assert.equal((await pay({ store: { add: async () => { throw new Error("away"); } } })).status, 200);
});

test("a payment a bank took back is one line for the control room, once the shop has the news (control-room/disputes.js)", async () => {
  const dispute = { type: "charge.dispute.created", object: { id: "dp_1", object: "dispute", status: "needs_response", reason: "fraudulent" } };
  const { banks, lines } = await pay(dispute);
  assert.deepEqual([banks.length, banks[0].id, banks[0].cents, banks[0].state], [1, "moth_dp_1", 3400, "answer"]);
  assert.deepEqual(lines, []);
  assert.deepEqual((await pay({ ...dispute, status: 500 })).banks, []);
  assert.equal((await pay({ ...dispute, banks: { update: async () => { throw new Error("away"); }, list: async () => [] } })).status, 200);
});
