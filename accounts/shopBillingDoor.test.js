// The billing hub's door from the shop's own admin (code plan 22.3): a pass from the shop's own project, the owner only,
// a pass from any other project refused before it's read, the two-step rule for paid plans with the account page to
// finish on, card pages that come back to the admin, CORS for the browser, and every call logged.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createAccounts } from "./accounts.js";
import { createShopBillingDoor, hubPage } from "./shopBillingDoor.js";
import { fakeAccountStores, fakeShopData } from "./fakes.js";
import { fakeSignupStores } from "../signup/fakes.js";
import { createBilling } from "../services/billing/billing.js";
import { fakeBillingStores, fakeBillingStripe, fakePlatformEmail } from "../services/billing/fakes.js";
import { createStripeApi } from "../services/payments/stripeApi.js";
import { platformSettings } from "../services/settings.js";
import { fakeAuditLog, fakeRegistry } from "../setup/fakes.js";
import { createBankFeed } from "../services/bankfeed/index.js";
import { fakePlaid } from "../services/bankfeed/fakes.js";

const SHOP = "moth-press";
const NOW = Date.parse("2026-11-03T12:00:00Z");

/** A pass shaped like Firebase's (header.payload.signature); the pretend verifier checks the project and "signature". */
const pass = (claims, signature = "signed") => [Buffer.from('{"alg":"RS256"}').toString("base64url"), Buffer.from(JSON.stringify(claims)).toString("base64url"), signature].join(".");
const OWNER = { aud: SHOP, uid: "shop-uid-1", email: "Owner@example.com", email_verified: true };

async function world({ exports = null, bankFeedEnv = null, shopData = null, withSignups = false } = {}) {
  const settings = platformSettings({});
  const registry = fakeRegistry();
  await registry.createShop(SHOP, { shopId: SHOP, projectId: SHOP, pressName: "Moth Press", plan: "both", status: "live", ownerEmail: "owner@example.com" });
  await registry.createShop("press-two", { shopId: "press-two", projectId: "press-two", plan: "shop", status: "live", ownerEmail: "two@example.com" });
  const auditLog = fakeAuditLog();
  const stripe = fakeBillingStripe({ clock: () => NOW / 1000 });
  const stores = fakeBillingStores();
  const billing = createBilling({ stripe: createStripeApi({ fetch: stripe.fetch, keys: { test: "sk_test_fake" } }), mode: "test", settings, ...stores, registry, auditLog, email: fakePlatformEmail(), now: () => NOW });
  await billing.startTrial({ account: { accountId: "acct-1", email: "owner@example.com" }, shopId: SHOP, pressName: "Moth Press", plan: "both" });
  const signupStores = fakeSignupStores();
  const accountStores = fakeAccountStores();
  const accounts = createAccounts({ accounts: signupStores.accounts, ...accountStores, registry, shopData: fakeShopData(), auditLog, email: fakePlatformEmail(), settings, now: () => new Date(NOW) });
  await accountStores.memberships.set(SHOP, "staff@example.com", { shopId: SHOP, email: "staff@example.com", role: "staff" });
  const checked = [];
  const verifierFor = (project) => async (token) => {
    checked.push(project);
    const [, payload, signature] = token.split(".");
    if (signature !== "signed") throw new Error("bad signature");
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (claims.aud !== project) throw new Error("wrong project");
    return claims;
  };
  const plaid = fakePlaid();
  const bankFeed = bankFeedEnv ? createBankFeed({ env: bankFeedEnv, fetch: plaid.fetch, registry, auditLog, now: () => new Date(NOW) }) : null;
  const door = createShopBillingDoor({ billing, exports, bankFeed, shopData, accounts, registry, auditLog, settings, verifierFor, now: () => new Date(NOW), log: () => {}, ...(withSignups ? { signups: signupStores.signups, proxyHops: 0 } : {}) });
  const ask = (claims, call, body = {}, { method = "POST", token } = {}) => door({ method, path: `/api/shop-billing/${call}`, body: { shopId: SHOP, ...body }, headers: { ...(claims || token ? { authorization: `Bearer ${token ?? pass(claims)}` } : {}), "x-forwarded-for": "198.51.100.7" } });
  const logged = () => [...registry.events.get(SHOP).values()].filter((e) => e.source === "shop-billing-door");
  return { ask, door, registry, stores, checked, logged, settings, bankFeed, plaid, signups: signupStores.signups };
}

test("the shop's owner, signed in to the shop's own admin, sees the plan, with CORS for the browser", async () => {
  const { ask, logged } = await world();
  const answer = await ask(OWNER, "status");
  assert.equal(answer.status, 200);
  assert.equal(answer.body.billing.status, "trialing");
  assert.equal(answer.body.changesNeedTwoStep, false, "a trial needs no second step");
  assert.equal(answer.body.accountPage, "https://platform.example/account/billing?shop=moth-press");
  assert.equal(answer.headers["Access-Control-Allow-Origin"], "*");
  assert.equal(answer.headers["Access-Control-Allow-Credentials"], undefined, "never with cookies");
  assert.deepEqual(logged().map((e) => [e.what, e.by, e.outcome]), [["billing-status", "owner@example.com", "done"]]);
  const preflight = await ask(null, "status", {}, { method: "OPTIONS" });
  assert.equal(preflight.status, 200);
  assert.match(preflight.headers["Access-Control-Allow-Headers"], /Authorization/);
});

test("a pass from any other project is refused before it is checked or read, even with the owner's address", async () => {
  const { ask, checked, logged } = await world();
  for (const aud of ["press-two", "someone-elses-project"]) {
    const answer = await ask({ ...OWNER, aud }, "status");
    assert.equal(answer.status, 403);
  }
  assert.deepEqual(checked, [], "no sign-in check was even started");
  assert.equal(logged().length, 0);
  // Right project, forged signature.
  assert.equal((await ask(null, "status", {}, { token: pass(OWNER, "forged") })).status, 401);
});

test("staff, an unconfirmed address and no sign-in are turned away; a shop that isn't ours too", async () => {
  const { ask, door, logged } = await world();
  assert.equal((await ask({ ...OWNER, email: "staff@example.com" }, "status")).status, 403);
  assert.equal((await ask({ ...OWNER, email_verified: false }, "status")).status, 403);
  assert.equal((await ask(null, "status")).status, 401);
  assert.equal((await door({ method: "POST", path: "/api/shop-billing/status", body: { shopId: "no-such-shop" }, headers: { authorization: `Bearer ${pass({ ...OWNER, aud: "no-such-shop" })}` } })).status, 403);
  assert.equal((await ask(OWNER, "not-a-call")).status, 404);
  assert.deepEqual(logged().map((e) => e.outcome), ["refused"]);
});

test("the card page comes back to the shop's own admin", async () => {
  const { ask, registry } = await world();
  const answer = await ask(OWNER, "card");
  assert.equal(answer.status, 200);
  assert.ok(answer.body.url);
  assert.equal(hubPage(await registry.getShop(SHOP)), "https://moth-press.web.app/admin#settings/billing");
});

test("on a paid plan, changes need the second step: the hub is told and given the account page to finish on", async () => {
  const { ask, registry, stores, logged } = await world();
  await registry.updateShop(SHOP, { billing: { status: "active" } });
  stores.subscriptions.rows.get(SHOP).status = "active";
  const status = await ask(OWNER, "status");
  assert.equal(status.body.changesNeedTwoStep, true);
  const refused = await ask(OWNER, "cancel");
  assert.equal(refused.status, 403);
  assert.equal(refused.body.twoStep, true);
  assert.equal(refused.body.accountPage, "https://platform.example/account/billing?shop=moth-press");
  assert.equal(stores.subscriptions.rows.get(SHOP).cancelAtPeriodEnd, false, "nothing changed");
  // Looking stays free; a pass with the second step goes through.
  assert.equal((await ask(OWNER, "invoices")).status, 200);
  assert.equal((await ask(OWNER, "change-plan", { plan: "both", preview: true })).status, 200);
  const done = await ask({ ...OWNER, firebase: { sign_in_second_factor: "totp" } }, "cancel");
  assert.equal(done.status, 200);
  assert.ok(logged().some((e) => e.what === "billing-cancel" && e.outcome === "refused: needs two-step sign-in"));
});

test("a billing refusal reaches the hub in plain words, and the hub's own calls go through", async () => {
  const { ask } = await world();
  const refused = await ask(OWNER, "payment-methods/primary", { cardId: "pm_nope" });
  assert.equal(refused.status, 404);
  assert.match(refused.body.message, /isn't saved on your account/);
  const failed = await ask(OWNER, "details/save", { email: "books@moth.example", taxNumber: "123456789RT0001" });
  assert.equal(failed.status, 200);
});

test("Download all your data from the shop's Plan page: the owner's once-a-day copy, emailed to the owner", async () => {
  const asked = [];
  const exports = { async forOwner(claims, { shopId }) { asked.push([claims.uid, claims.email, shopId]); return { shopId, emailedTo: "owner@example.com", expiresAt: "2026-11-10T12:00:00.000Z", extra: "not passed on" }; } };
  const { ask, logged } = await world({ exports });
  assert.equal((await ask({ ...OWNER, email: "staff@example.com" }, "download")).status, 403);
  assert.deepEqual(asked, [], "staff are turned away before a copy is asked for");
  const answer = await ask(OWNER, "download");
  assert.equal(answer.status, 200);
  assert.deepEqual(answer.body, { ok: true, emailedTo: "owner@example.com", expiresAt: "2026-11-10T12:00:00.000Z" });
  assert.deepEqual(asked, [["shop-uid-1", "Owner@example.com", SHOP]]);
  assert.deepEqual(logged().map((e) => [e.what, e.outcome]), [["billing-download", "refused"], ["billing-download", "done"]]);
  // A copy whose email couldn't go keeps its own words (a 502 from services/export), with a code to quote.
  const { ControlError } = await import("../control-room/controlRoom.js");
  const failing = await world({ exports: { async forOwner() { throw new ControlError(502, "The copy of the shop's data couldn't be made just now. Nothing was sent; try again in a few minutes."); } } });
  const failed = await failing.ask(OWNER, "download");
  assert.equal(failed.status, 502);
  assert.match(failed.body.message, /^The copy of the shop's data couldn't be made just now/);
  assert.ok(failed.body.ref);
  // A door with no export service has no download call.
  assert.equal((await (await world()).ask(OWNER, "download")).status, 404);
});

test("the bank feed add-on: shown once the platform has opened it, added by the owner only, and turning it off disconnects the banks", async () => {
  // Not opened yet: no add-on on the Plan page and no call to add one.
  const closed = await world({ bankFeedEnv: {} });
  assert.equal((await closed.ask(OWNER, "status")).body.billing.addOns, undefined);
  assert.equal((await closed.ask(OWNER, "add-on", { addOn: "bank-feed", on: true })).status, 409);

  const env = { BANK_FEED: "on", PLAID_CLIENT_ID: "plaid-client", PLAID_SECRET: "plaid-sandbox-secret", BANK_FEED_TOKEN_KEY: Buffer.alloc(32, 7).toString("base64") };
  const { ask, bankFeed, plaid, registry, logged } = await world({ bankFeedEnv: env });
  assert.deepEqual((await ask(OWNER, "status")).body.billing.addOns, { bankFeed: { on: false, price: "CA$4", extraPrice: "CA$1.50", included: 2, banks: 0 } });
  assert.equal((await ask({ ...OWNER, email: "staff@example.com" }, "add-on", { addOn: "bank-feed", on: true })).status, 403, "staff can't add it");
  assert.equal((await ask(OWNER, "add-on", { addOn: "everything", on: true })).status, 400);
  const added = await ask(OWNER, "add-on", { addOn: "bank-feed", on: true });
  assert.deepEqual([added.status, added.body.addOns.bankFeed.on], [200, true]);
  assert.equal((await registry.getShop(SHOP)).bankFeed.on, true);

  // A bank is connected (through the shop's server), then the owner turns the add-on off.
  const key = "moth-press-service-key-0123456789abcdef";
  const { hashServiceKey } = await import("../services/email/http.js");
  await registry.updateShop(SHOP, { serviceKeyHash: hashServiceKey(key) });
  await bankFeed.shopCall({ headers: { "X-Shop-Id": SHOP, Authorization: `Bearer ${key}` }, body: { op: "bank.connect", args: { publicToken: "public-sandbox-1", bankName: "Bank" } } });
  assert.equal((await ask(OWNER, "status")).body.billing.addOns.bankFeed.banks, 1);
  const off = await ask(OWNER, "add-on", { addOn: "bank-feed", on: false });
  assert.deepEqual([off.body.addOns.bankFeed.on, off.body.addOns.bankFeed.banks, plaid.banks.size], [false, 0, 0]);
  assert.ok(logged().some((e) => e.what === "billing-add-on" && e.outcome === "done"));
});

test("a test shop with no real plan behaves like a new shop in its own currency, persists changes, and passes open-bookings through", async () => {
  const docs = new Map();
  const shopData = { set: async (id, path, data) => void docs.set(`${id}:${path}`, data) };
  const { door, registry } = await world({ shopData });
  await registry.createShop("test-press-us", { shopId: "test-press-us", projectId: "lmb-test-shop", pressName: "Test Press US", plan: "both", status: "live", ownerEmail: "owner@example.com", testShop: true, currency: "USD" });
  const owner = { ...OWNER, aud: "lmb-test-shop" };
  const ask = (call, body = {}) => door({ method: "POST", path: `/api/shop-billing/${call}`, body: { shopId: "test-press-us", ...body }, headers: { authorization: `Bearer ${pass(owner)}` } });
  const status = await ask("status");
  assert.equal(status.status, 200);
  assert.equal(status.body.billing.status, "trialing");
  assert.equal(status.body.billing.hasCard, false);
  assert.equal(status.body.billing.currency, "USD");
  assert.equal(status.body.changesNeedTwoStep, false);
  assert.ok((await ask("costs")).body.costs.measured);
  assert.match((await ask("upcoming")).body.bill.total, /^US\$/);
  const card = await ask("card");
  assert.equal(card.status, 200);
  assert.equal(card.body.added, true);
  assert.equal((await ask("status")).body.billing.hasCard, true);
  const closed = await ask("close");
  assert.equal(closed.status, 200);
  assert.equal(closed.body.closed, true);
  assert.equal(docs.get("test-press-us:platform/status").access, "closed");
  const reopened = await ask("reopen");
  assert.equal(reopened.status, 200);
  assert.equal(reopened.body.opened, true);
  assert.equal(docs.get("test-press-us:platform/status").access, "open");
});

test("a test shop with requireTwoStep=true enforces two-step sign-in on mutating calls", async () => {
  const { door, registry } = await world();
  await registry.createShop("test-press-us", {
    shopId: "test-press-us", projectId: "lmb-test-shop", pressName: "Test Press US", plan: "both", status: "live",
    ownerEmail: "owner@example.com", testShop: true, currency: "USD", sampleBilling: { status: "active", access: "open", requireTwoStep: true },
  });
  const owner = { ...OWNER, aud: "lmb-test-shop" };
  const ask = (call, body = {}, claims = owner) => door({ method: "POST", path: `/api/shop-billing/${call}`, body: { shopId: "test-press-us", ...body }, headers: { authorization: `Bearer ${pass(claims)}` } });
  const status = await ask("status");
  assert.equal(status.status, 200);
  assert.equal(status.body.changesNeedTwoStep, true);

  const blocked = await ask("cancel");
  assert.equal(blocked.status, 403);
  assert.equal(blocked.body.twoStep, true);

  const with2fa = { ...owner, firebase: { sign_in_second_factor: "totp" } };
  const allowed = await ask("cancel", {}, with2fa);
  assert.equal(allowed.status, 200);
  assert.equal(allowed.body.cancelAtPeriodEnd, true);
});

test("a press's own shop never gets the sample, even with no plan", async () => {
  const { door } = await world();
  const two = { aud: "press-two", uid: "uid-2", email: "two@example.com", email_verified: true };
  const answer = await door({ method: "POST", path: "/api/shop-billing/status", body: { shopId: "press-two" }, headers: { authorization: `Bearer ${pass(two)}` } });
  assert.equal(answer.status, 200);
  assert.equal(answer.body.billing, null);
});

test("the owner agrees to the terms before opening from the admin; staff can't, and the address is kept", async () => {
  const { TERMS_VERSION } = await import("../terms/terms.js");
  const { ask, registry } = await world({ withSignups: true });
  const before = await ask(OWNER, "terms");
  assert.equal(before.status, 200);
  assert.equal(before.body.terms.needsAgreement, true);
  const staff = await ask({ ...OWNER, email: "staff@example.com" }, "agree-terms", { version: TERMS_VERSION, promise: true });
  assert.equal(staff.status, 403);
  const agreed = await ask(OWNER, "agree-terms", { version: TERMS_VERSION, promise: true });
  assert.equal(agreed.status, 200);
  assert.equal(agreed.body.terms.needsAgreement, false);
  const row = await registry.getShop(SHOP);
  assert.equal(row.termsAgreement.by, "owner@example.com");
  assert.equal(row.termsAgreement.from, "198.51.100.7");
  const old = await ask(OWNER, "agree-terms", { version: "2025-01-01", promise: true });
  assert.equal(old.status, 409);
  assert.match(old.body.message, /changed since this page opened/);
});

test("without the sign-up rows the door has no terms calls", async () => {
  const { ask } = await world();
  assert.equal((await ask(OWNER, "terms")).status, 404);
});
