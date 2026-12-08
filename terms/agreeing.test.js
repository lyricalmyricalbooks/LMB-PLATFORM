// Agreeing to the terms before a shop opens (legal protection plan, part 3): the standing read from both rows, the
// agreement recorded with who, when, from where and which words, the sign-up row moved on, and every refusal.
import { test } from "node:test";
import assert from "node:assert/strict";
import { AGREEMENTS_KEPT, termsCalls, termsStanding } from "./agreeing.js";
import { TERMS_VERSION } from "./terms.js";
import { fakeSignupStores } from "../signup/fakes.js";
import { fakeAuditLog, fakeRegistry } from "../setup/fakes.js";

const SHOP = "moth-press";
const AT = new Date("2026-12-08T15:00:00Z");

async function world({ signup = null, shop = {} } = {}) {
  const registry = fakeRegistry();
  await registry.createShop(SHOP, { shopId: SHOP, ...shop });
  const { signups } = fakeSignupStores();
  if (signup) await signups.set(SHOP, { shopId: SHOP, ...signup });
  const auditLog = fakeAuditLog();
  const calls = termsCalls({ signups, registry, auditLog, now: () => AT });
  const context = { payer: { email: "Owner@Example.com" }, network: "203.0.113.9" };
  return { registry, signups, auditLog, calls, context };
}

test("a shop that agreed at sign-up to today's words still gives the opening promise once", () => {
  const signup = { termsVersion: TERMS_VERSION, termsAcceptedAt: "2026-12-08T10:00:00Z" };
  assert.deepEqual(termsStanding({ signup, shop: {} }), { current: TERMS_VERSION, agreed: true, agreedAt: "2026-12-08T10:00:00Z", earlier: null, promised: false, needsAgreement: true });
  assert.equal(termsStanding({ signup, shop: { openingPromise: { at: "2026-12-08T11:00:00Z" } } }).needsAgreement, false);
});

test("older words, or none at all (a shop made without sign-up), need agreeing to again", () => {
  const old = termsStanding({ signup: { termsVersion: "2025-01-01", termsAcceptedAt: "2025-01-02T00:00:00Z" }, shop: { openingPromise: { at: "x" } } });
  assert.equal(old.agreed, false);
  assert.equal(old.earlier, "2025-01-01");
  assert.equal(old.needsAgreement, true);
  assert.deepEqual(termsStanding({}), { current: TERMS_VERSION, agreed: false, agreedAt: null, earlier: null, promised: false, needsAgreement: true });
  // An agreement from the admin to older words doesn't count either.
  assert.equal(termsStanding({ shop: { termsAgreement: { version: "2025-01-01", at: "x" }, openingPromise: { at: "x" } } }).agreed, false);
});

test("agreeing records who, when, from where and which words, moves the sign-up row on and writes the audit log", async () => {
  const { registry, signups, auditLog, calls, context } = await world({ signup: { termsVersion: "2025-01-01", termsAcceptedAt: "2025-01-02T00:00:00Z", ownerEmail: "owner@example.com" } });
  assert.equal((await calls.terms.run(SHOP)).terms.needsAgreement, true);
  const answer = await calls["agree-terms"].run(SHOP, { version: TERMS_VERSION, promise: true }, context);
  assert.deepEqual(answer.terms, { current: TERMS_VERSION, agreed: true, agreedAt: AT.toISOString(), earlier: null, promised: true, needsAgreement: false });
  const shop = await registry.getShop(SHOP);
  const record = { version: TERMS_VERSION, at: AT.toISOString(), by: "owner@example.com", from: "203.0.113.9", how: "admin" };
  assert.deepEqual(shop.termsAgreement, record);
  assert.deepEqual(shop.termsAgreements, [record]);
  assert.deepEqual(shop.openingPromise, { at: AT.toISOString(), by: "owner@example.com", from: "203.0.113.9" });
  const row = await signups.get(SHOP);
  assert.equal(row.termsVersion, TERMS_VERSION);
  assert.equal(row.termsAgreedBy, "admin");
  assert.deepEqual(row.termsEarlier, [{ termsVersion: "2025-01-01", termsAcceptedAt: "2025-01-02T00:00:00Z" }]);
  const logged = [...auditLog.entries.get(SHOP).values()];
  assert.equal(logged.length, 1);
  assert.equal(logged[0].kind, "terms-agreed");
  assert.equal(logged[0].version, TERMS_VERSION);
  assert.equal((await calls.terms.run(SHOP)).terms.needsAgreement, false);
});

test("agreeing again keeps the first opening promise and adds to the list, which stays short", async () => {
  const earlierPromise = { at: "2026-12-01T00:00:00Z", by: "owner@example.com", from: null };
  const list = Array.from({ length: AGREEMENTS_KEPT }, (_, n) => ({ version: "2025-01-01", at: `2026-11-${String(1 + (n % 28)).padStart(2, "0")}T00:00:00Z`, by: "owner@example.com", from: null, how: "admin" }));
  const { registry, calls, context } = await world({ shop: { openingPromise: earlierPromise, termsAgreements: list } });
  await calls["agree-terms"].run(SHOP, { version: TERMS_VERSION, promise: true }, context);
  const shop = await registry.getShop(SHOP);
  assert.deepEqual(shop.openingPromise, earlierPromise);
  assert.equal(shop.termsAgreements.length, AGREEMENTS_KEPT);
  assert.equal(shop.termsAgreements[0].version, TERMS_VERSION);
});

test("a shop with no sign-up row (a test shop) agrees on its registry row alone", async () => {
  const { registry, signups, calls, context } = await world();
  await calls["agree-terms"].run(SHOP, { version: TERMS_VERSION, promise: true }, context);
  assert.equal((await registry.getShop(SHOP)).termsAgreement.version, TERMS_VERSION);
  assert.equal(await signups.get(SHOP), null);
});

test("older words, a missing tick or an unknown shop are refused, and nothing is written", async () => {
  const { registry, calls, context } = await world();
  await assert.rejects(calls["agree-terms"].run(SHOP, { version: "2025-01-01", promise: true }, context), { status: 409, message: /changed since this page opened/ });
  await assert.rejects(calls["agree-terms"].run(SHOP, { version: TERMS_VERSION }, context), { status: 400, message: /Tick the box/ });
  await assert.rejects(calls["agree-terms"].run("no-such-shop", { version: TERMS_VERSION, promise: true }, context), { status: 404 });
  assert.equal((await registry.getShop(SHOP)).termsAgreement, undefined);
});

test("the control room's proof lists every agreement, newest first: sign-up, older words and the admin", async () => {
  const { agreementProof } = await import("./agreeing.js");
  const proof = agreementProof({
    signup: { ownerEmail: "owner@example.com", termsVersion: TERMS_VERSION, termsAcceptedAt: "2026-12-08T15:00:00Z", termsAgreedBy: "admin", termsEarlier: [{ termsVersion: "2025-01-01", termsAcceptedAt: "2025-01-02T00:00:00Z" }] },
    shop: { termsAgreement: { version: TERMS_VERSION, at: "2026-12-08T15:00:00Z" }, termsAgreements: [{ version: TERMS_VERSION, at: "2026-12-08T15:00:00Z", by: "owner@example.com", from: "203.0.113.9", how: "admin" }], openingPromise: { at: "2026-12-08T15:00:00Z", by: "owner@example.com" } },
  });
  assert.equal(proof.needsAgreement, false);
  assert.deepEqual(proof.entries.map((e) => [e.how, e.version]), [["admin", TERMS_VERSION], ["signup", "2025-01-01"]]);
  assert.equal(proof.promise.by, "owner@example.com");
  const atSignup = agreementProof({ signup: { ownerEmail: "owner@example.com", termsVersion: TERMS_VERSION, termsAcceptedAt: "2026-12-08T10:00:00Z" } });
  assert.deepEqual(atSignup.entries, [{ version: TERMS_VERSION, at: "2026-12-08T10:00:00Z", by: "owner@example.com", from: null, how: "signup" }]);
  assert.equal(atSignup.needsAgreement, true);
});
