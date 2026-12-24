import { hashServiceKey } from "../services/email/http.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { platformWorld } from "../walkthrough/world.js";
import { signatureHeader } from "../services/payments/stripeSignature.js";
import { offToken as tipsOffToken } from "../services/trial-tips/index.js";
import { assertTestMode, hostedWorld, proxyHopsOf } from "./world.js";
import { TEST_ENV, TEST_PROJECT, fakeOutside } from "./fakes.js";
import { pretendLiveKeyEnv } from "../services/payments/fakes.js";

const build = (env = TEST_ENV, outside = fakeOutside()) => ({ outside, world: hostedWorld({ env, fetch: outside.fetch, token: outside.token, log: () => {} }) });

test("the hosted door has every route the practice door has", () => {
  const practice = Object.keys(platformWorld().routes).sort();
  const hosted = Object.keys(build().world.routes);
  assert.ok(practice.length > 50, `found ${practice.length} practice routes`);
  assert.deepEqual(practice.filter((route) => !hosted.includes(route)), [], "routes missing from server/world.js");
  assert.deepEqual(hosted.filter((route) => !practice.includes(route)), [], "routes only the hosted door has: add them to walkthrough/world.js too");
});

test("building the hosted platform calls nothing outside, and needs no network until asked", () => {
  let calls = 0;
  let tokens = 0;
  hostedWorld({ env: TEST_ENV, fetch: async () => { calls += 1; throw new Error("no network"); }, token: async () => { tokens += 1; return "t"; }, log: () => {} });
  assert.equal(calls, 0);
  assert.equal(tokens, 0);
});

test("every signed-in route refuses a call without a sign-in, and each one is there (not 'nothing here')", async () => {
  const { world, outside } = build();
  for (const route of Object.keys(world.routes)) {
    const [method, path] = route.split(" ");
    const answer = await world.handle({ method, path, headers: {}, body: {}, rawBody: "{}" });
    assert.equal(answer.status, 401, `${route} answered ${answer.status}`);
  }
  assert.deepEqual(outside.other, []);
});

test("the plans answer from the live settings in the platform's database", async () => {
  const { world, outside } = build();
  await outside.firestore.fetch; // the pretend Firestore starts empty: the plain settings apply
  const answer = await world.handle({ method: "GET", path: "/api/plans", headers: { "x-forwarded-for": "203.0.113.9" }, ip: "10.0.0.1" });
  assert.equal(answer.status, 200);
  assert.equal(answer.body.ok, true);
  assert.deepEqual(answer.body.plans.map((p) => p.plan).sort(), ["both"]);
  assert.equal(answer.body.signupOpen, true);
  assert.equal(answer.body.openingAvailable, false);
  const configured = build({ ...TEST_ENV, SHARED_SHOPS_PROJECT: "lmb-test-shop", SHARED_SHOPS_DOMAIN: "shops.example" });
  const plans = await configured.world.handle({ method: "GET", path: "/api/plans", headers: {}, ip: "10.0.0.2" });
  assert.equal(plans.body.openingAvailable, true);
  // The fair-use counter is the real one, in the platform project, keyed by a hash.
  assert.equal(outside.firestore.paths(TEST_PROJECT, "throttle/").length, 1);
  assert.deepEqual(outside.other, []);
});

test("a real sign-in reaches the routes: the person's shops in the making, and a new device is remembered", async () => {
  const { world, outside } = build();
  const token = outside.signIn({ uid: "uid-owner", email: "owner@example.com" });
  const answer = await world.handle({ method: "GET", path: "/api/signup", headers: { authorization: `Bearer ${token}`, "x-device-id": "device-0123456789abcdef" } });
  assert.equal(answer.status, 200, JSON.stringify(answer.body));
  assert.deepEqual(answer.body.shops, []);
  assert.ok(outside.firestore.get(TEST_PROJECT, "devices/uid-owner"), "the device was written down");
  const forged = `${token.split(".").slice(0, 2).join(".")}.${"A".repeat(342)}`;
  assert.equal((await world.handle({ method: "GET", path: "/api/signup", headers: { authorization: `Bearer ${forged}` } })).status, 401);
  assert.deepEqual(outside.other, []);
});

test("the control room opens only for a listed admin signed in with Google", async () => {
  const { world, outside } = build();
  const ask = (token) => world.handle({ method: "GET", path: "/api/control/jobs", headers: { authorization: `Bearer ${token}` } });
  assert.equal((await ask(outside.signIn({ uid: "uid-x", email: "owner@example.com", provider: "google.com" }))).status, 403);
  assert.equal((await ask(outside.signIn({ uid: "uid-a", email: "admin@example.com" }))).status, 403);
  const jobs = await ask(outside.signIn({ uid: "uid-a", email: "admin@example.com", provider: "google.com" }));
  assert.equal(jobs.status, 200, JSON.stringify(jobs.body));
  assert.ok(jobs.body.jobs.some((job) => job.name === "shop-checkup"));
  assert.equal(jobs.body.jobs.find((job) => job.name === "press-messages").canRun, true);
  assert.equal(jobs.body.jobs.find((job) => job.name === "shop-maker").canRun, false);
});

test("Stripe's billing events are checked by signature against the raw body", async () => {
  const { world, outside } = build();
  const rawBody = JSON.stringify({ id: "evt_1", type: "customer.created", livemode: false, data: { object: {} } });
  const unsigned = await world.handle({ method: "POST", path: "/api/billing/events", headers: {}, rawBody });
  assert.equal(unsigned.status, 400);
  const signed = await world.handle({ method: "POST", path: "/api/billing/events", headers: { "stripe-signature": signatureHeader("whsec_pretend_billing", rawBody, Math.floor(Date.now() / 1000)) }, rawBody });
  assert.equal(signed.status, 200, JSON.stringify(signed.body));
  assert.equal(outside.firestore.get(TEST_PROJECT, "billingEvents/evt_1").state, "done");
  assert.equal((await world.handle({ method: "GET", path: "/api/billing/events", headers: {} })).status, 405);
});

test("the payment and email services' doors are reached under /api", async () => {
  const { world } = build();
  assert.equal((await world.handle({ method: "GET", path: "/api/payments/shop", headers: {} })).status, 405);
  assert.equal((await world.handle({ method: "POST", path: "/api/payments/stripe/events", headers: {}, rawBody: "" })).status, 400);
  assert.equal((await world.handle({ method: "POST", path: "/api/email/shop", headers: { "x-shop-id": "moth-press" }, body: {} })).status, 401);
});

test("the tips' and check-up's turn-off pages work with their phrases, and say so plainly without them", async () => {
  const { world, outside } = build();
  const bad = await world.handle({ method: "GET", path: "/tips/off", query: { shop: "moth-press", sig: "wrong" }, headers: {} });
  assert.equal(bad.status, 400);
  assert.match(bad.html, /didn't work/);
  const good = await world.handle({ method: "GET", path: "/tips/off", query: { shop: "moth-press", sig: tipsOffToken(TEST_ENV.TRIAL_TIPS_SECRET, "moth-press") }, headers: {} });
  assert.equal(good.status, 200);
  assert.equal(outside.firestore.get(TEST_PROJECT, "trialTips/moth-press").off, true);
  assert.equal((await world.handle({ method: "GET", path: "/checkup/off", query: { shop: "moth-press", sig: "x" }, headers: {} })).status, 400);

  const { world: bare } = build({ ...TEST_ENV, TRIAL_TIPS_SECRET: "", CHECKUP_SECRET: "too-short" });
  for (const path of ["/tips/off", "/checkup/off"]) {
    const page = await bare.handle({ method: "GET", path, query: {}, headers: {} });
    assert.equal(page.status, 503);
    assert.match(page.html, /switched on yet/);
  }
  assert.equal(bare.trialTips, null);
  assert.equal(bare.checkups, null);
});

test("an address no door has is 'nothing here'", async () => {
  const { world } = build();
  const answer = await world.handle({ method: "GET", path: "/api/nothing", headers: {} });
  assert.equal(answer.status, 404);
});

test("the hosted server bills in test mode only: live mode or a live key stops it before anything is built", () => {
  assert.throws(() => assertTestMode({ BILLING_MODE: "live" }), /test mode only/);
  assert.throws(() => assertTestMode(pretendLiveKeyEnv()), /live Stripe settings/);
  assert.doesNotThrow(() => assertTestMode({}));
  const outside = fakeOutside();
  assert.throws(() => hostedWorld({ env: { ...TEST_ENV, BILLING_MODE: "live" }, fetch: outside.fetch, token: outside.token }), /test mode only/);
  assert.throws(() => hostedWorld({ env: TEST_ENV, fetch: outside.fetch }), /token/);
});

test("liveModePreflight enforces required production prerequisites before allowing BILLING_MODE=live", async () => {
  const { liveModePreflight, assertTestMode } = await import("./world.js");
  const bad = liveModePreflight({ BILLING_MODE: "live" });
  assert.equal(bad.ok, false);
  assert.ok(bad.missing.includes("LIVE_MODE_APPROVED=true"));

  const goodEnv = {
    ...pretendLiveKeyEnv(),
    BILLING_MODE: "live",
    LIVE_MODE_APPROVED: "true",
    STRIPE_CONNECT_WEBHOOK_SECRET_LIVE: "whsec_live_fake_test_only",
    STRIPE_BILLING_WEBHOOK_SECRET: "whsec_billing_fake_test_only",
    SHARED_SHOPS_DOMAIN: "stores.example",
    GMAIL_SENDING: "on",
    PLATFORM_URL: "https://platform.example",
    SHARED_SHOPS_PROJECT: "lmb-test-shop",
  };
  assert.equal(liveModePreflight(goodEnv).ok, true);
  const noEvents = { ...goodEnv, STRIPE_BILLING_WEBHOOK_SECRET: "", STRIPE_CONNECT_WEBHOOK_SECRET_LIVE: "" };
  assert.equal(liveModePreflight(noEvents).missing.length, 2);
  assert.equal(liveModePreflight({ ...noEvents, PLATFORM_ROLE: "jobs" }).ok, true);
  assert.doesNotThrow(() => assertTestMode(goodEnv));
});

test("LIMIT_PROXY_HOPS is read as a small whole number", () => {
  assert.equal(proxyHopsOf({}), 0);
  assert.equal(proxyHopsOf({ LIMIT_PROXY_HOPS: "1" }), 1);
  assert.throws(() => proxyHopsOf({ LIMIT_PROXY_HOPS: "two" }), /whole number/);
});

test("making a shop answers plainly that it isn't switched on yet, and the press's place is kept", async () => {
  const { world, outside } = build();
  await world.platform.set("signups/moth-press", { shopId: "moth-press", accountId: "uid-owner", termsAcceptedAt: "2026-10-01T00:00:00.000Z", status: "queued", pressName: "Moth Press", plan: "both" });
  const row = await world.shopMaker.make("moth-press");
  assert.match(row.error ?? "", /isn't switched on yet/);
  assert.deepEqual(outside.other, []);
});

test("with the shared project named, making a shop runs the shared shop maker (docs/shared-system.md, step 6)", async () => {
  const env = { ...TEST_ENV, SHARED_SHOPS_PROJECT: "lmb-test-shop", SHARED_SHOPS_DOMAIN: "shops.example" };
  let calls = 0;
  hostedWorld({ env, fetch: async () => { calls += 1; throw new Error("no network"); }, token: async () => "t", log: () => {} });
  assert.equal(calls, 0, "building it still calls nothing outside");
  const { world, outside } = build(env);
  await world.platform.set("signups/moth-press", { shopId: "moth-press", accountId: "uid-owner", termsAcceptedAt: "2026-10-01T00:00:00.000Z", status: "queued", pressName: "Moth Press", plan: "both", ownerEmail: "owner@example.com" });
  const row = await world.shopMaker.make("moth-press");
  assert.doesNotMatch(row.error ?? "", /isn't switched on yet/);
  // The first thing it asks Google for is the shared project's web app, for the shop's profile.
  assert.match(String(outside.other[0]?.url ?? outside.other[0] ?? ""), /lmb-test-shop\/webApps/);
});

test("a shop's web addresses answer through the platform, with or without the shared system's settings", async () => {
  // A press's own domain waits on no setting (14 November 2026): the door answers, and refuses a call with no key.
  const off = build();
  const before = await off.world.handle({ method: "POST", path: "/api/domains/shop", headers: {}, body: { op: "domains.list" } });
  assert.equal(before.status, 401);

  const env = { ...TEST_ENV, SHARED_SHOPS_PROJECT: "lmb-test-shop", SHARED_SHOPS_DOMAIN: "shops.example" };
  const { world } = build(env);
  assert.ok(world.parts.domains, "the domain service is built");
  // A call without the shop's key is refused, the same way as an unknown shop.
  const refused = await world.handle({ method: "POST", path: "/api/domains/shop", headers: { "X-Shop-Id": "moth-press" }, body: { op: "domains.list" } });
  assert.equal(refused.status, 401);
  const key = "shared-server-key-0123456789abcdef0123456789";
  await world.registry.createShop("moth-press", { shopId: "moth-press", projectId: "lmb-test-shop", shared: true, status: "live", freeAddress: "moth-press.shops.example", serviceKeyHash: hashServiceKey(key) });
  const listed = await world.handle({ method: "POST", path: "/api/domains/shop", headers: { "X-Shop-Id": "moth-press", Authorization: `Bearer ${key}` }, body: { op: "domains.list" } });
  assert.equal(listed.status, 200, JSON.stringify(listed.body));
  assert.equal(listed.body.own, "moth-press.shops.example");
});

test("a shop's Stripe events and sent emails reach its control-room record (the delivery counts, plan 19.12)", async () => {
  const secret = "whsec_test_connect_pretend";
  const { world } = build({ ...TEST_ENV, STRIPE_CONNECT_WEBHOOK_SECRET_TEST: secret });
  await world.registry.createShop("moth-press", { shopId: "moth-press", pressName: "Moth Press", status: "live", plan: "shop", payments: { provider: "stripe", accountId: "acct_moth", mode: "test" } });
  await world.platform.set("emailSent/k1", { shopId: "moth-press", kind: "receipt", status: "sent", at: new Date().toISOString() });
  const raw = JSON.stringify({ id: "evt_1", livemode: false, account: "acct_moth", type: "checkout.session.completed", data: { object: {} } });
  const { error, warn } = console;
  console.error = () => {};
  console.warn = () => {};
  try {
    await world.payments.stripeEvent({ "stripe-signature": signatureHeader(secret, raw, Math.floor(Date.now() / 1000)) }, raw);
    await new Promise((resolve) => setTimeout(resolve, 20)); // the count is kept beside the forward, not before it
  } finally {
    Object.assign(console, { error, warn });
  }
  const admin = { uid: "uid-admin", email: "admin@example.com", email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: Math.floor(Date.now() / 1000) };
  const record = await world.room.shop(admin, { shopId: "moth-press" });
  assert.equal(record.delivery.payments.received, 1);
  assert.equal(record.delivery.email.sent, 1);
});

test("the app connection answers under /api/apps/v1 and refuses a call without an app's key (code plan 26.3)", async () => {
  const { world } = build();
  const answer = await world.handle({ method: "GET", path: "/api/apps/v1/shop", headers: {}, body: {}, rawBody: "" });
  assert.equal(answer.status, 401);
  assert.match(answer.body.message, /key/);
});

test("a shared-system shop reaches the app store at the address its server is given (Settings › Apps, plan 26.5)", async () => {
  const { sharedServerEnv } = await import("../services/release-runner/shared.js");
  const appsUrl = /^PLATFORM_APPS_URL="([^"]+)"$/m.exec(sharedServerEnv({ platformUrl: "https://platform.example" }))?.[1];
  assert.equal(appsUrl, "https://platform.example/api/apps");
  // The shop's server posts to `${PLATFORM_APPS_URL}/shop` (apps/shop/functions/appsLink.js).
  const path = `${new URL(appsUrl).pathname}/shop`;
  const env = { ...TEST_ENV, SHARED_SHOPS_PROJECT: "lmb-test-shop", SHARED_SHOPS_DOMAIN: "shops.example" };
  const { world } = build(env);
  const key = "shared-server-key-0123456789abcdef0123456789";
  await world.registry.createShop("moth-press", { shopId: "moth-press", projectId: "lmb-test-shop", shared: true, status: "live", serviceKeyHash: hashServiceKey(key) });
  const refused = await world.handle({ method: "POST", path, headers: { "X-Shop-Id": "moth-press" }, body: { op: "apps.store", args: {} } });
  assert.equal(refused.status, 401);
  const store = await world.handle({ method: "POST", path, headers: { "X-Shop-Id": "moth-press", Authorization: `Bearer ${key}` }, body: { op: "apps.store", args: {} } });
  assert.equal(store.status, 200, JSON.stringify(store.body));
  assert.ok(Array.isArray(store.body.apps), "the store lists its apps");
  const installed = await world.handle({ method: "POST", path, headers: { "X-Shop-Id": "moth-press", Authorization: `Bearer ${key}` }, body: { op: "apps.installed", args: {} } });
  assert.equal(installed.status, 200, JSON.stringify(installed.body));
});

test("a shared-system shop reaches the QuickBooks link at the address its server is given; hidden until it's switched on", async () => {
  const { sharedServerEnv } = await import("../services/release-runner/shared.js");
  const url = /^PLATFORM_ACCOUNTING_URL="([^"]+)"$/m.exec(sharedServerEnv({ platformUrl: "https://platform.example" }))?.[1];
  assert.equal(url, "https://platform.example/api/accounting");
  // The shop's server posts to `${PLATFORM_ACCOUNTING_URL}/shop` (apps/shop/functions/quickbooksLink.js).
  const path = `${new URL(url).pathname}/shop`;
  const { world } = build({ ...TEST_ENV, SHARED_SHOPS_PROJECT: "lmb-test-shop", SHARED_SHOPS_DOMAIN: "shops.example" });
  const key = "shared-server-key-0123456789abcdef0123456789";
  await world.registry.createShop("moth-press", { shopId: "moth-press", projectId: "lmb-test-shop", shared: true, status: "live", serviceKeyHash: hashServiceKey(key) });
  const refused = await world.handle({ method: "POST", path, headers: { "X-Shop-Id": "moth-press" }, body: { op: "accounting.status" } });
  assert.equal(refused.status, 401);
  const status = await world.handle({ method: "POST", path, headers: { "X-Shop-Id": "moth-press", Authorization: `Bearer ${key}` }, body: { op: "accounting.status" } });
  assert.equal(status.status, 200, JSON.stringify(status.body));
  assert.deepEqual(status.body, { enabled: false });
  const reconnect = await world.handle({ method: "GET", path: "/api/accounting/quickbooks/reconnect", headers: {}, query: {} });
  assert.equal(reconnect.status, 200);
  // The nightly warning job runs (nothing to warn about yet) instead of waiting paused.
  assert.deepEqual(await world.parts.accounting.service.nightly(), { warned: [] });
});

test("the QuickBooks link's stores keep each record in the platform's database, one use for a sign-in state", async () => {
  const { accountingStores, accountingEnv } = await import("../services/accounting/hosted.js");
  const { outside } = build();
  const { firestoreClient } = await import("../clients/firestore.js");
  const platform = firestoreClient({ fetch: outside.fetch, token: outside.token, projectId: TEST_PROJECT });
  const stores = accountingStores(platform);
  await stores.connections.set("moth-press", { mode: "test", realmId: "9130" });
  assert.deepEqual(await stores.connections.get("moth-press"), { mode: "test", realmId: "9130", shopId: "moth-press" });
  assert.deepEqual((await stores.connections.byRealm("test", "9130")).map((c) => c.shopId), ["moth-press"]);
  assert.deepEqual(await stores.connections.byRealm("live", "9130"), []);
  const state = "a".repeat(48);
  await stores.states.put(state, { shopId: "moth-press" });
  assert.deepEqual(await stores.states.take(state), { shopId: "moth-press" });
  assert.equal(await stores.states.take(state), null);
  await stores.sent.put("moth-press/9130/day/2026-11-11", { saleId: "7" });
  assert.deepEqual(await stores.sent.get("moth-press/9130/day/2026-11-11"), { saleId: "7" });
  assert.throws(() => stores.connections.get("../x"), /shop id/);
  assert.equal(accountingEnv({ PLATFORM_URL: "https://platform.example/" }).QUICKBOOKS_REDIRECT_URL, "https://platform.example/api/accounting/quickbooks/oauth");
});

test("a shared-system shop reaches Connect Google at its address; with the keys in, its deletion takes its own address off", async () => {
  const { sharedServerEnv } = await import("../services/release-runner/shared.js");
  const url = /^PLATFORM_GOOGLE_URL="([^"]+)"$/m.exec(sharedServerEnv({ platformUrl: "https://platform.example" }))?.[1];
  assert.equal(url, "https://platform.example/api/google");
  const path = `${new URL(url).pathname}/shop`;
  const shared = { ...TEST_ENV, SHARED_SHOPS_PROJECT: "lmb-test-shop", SHARED_SHOPS_DOMAIN: "shops.example" };
  const key = "shared-server-key-0123456789abcdef0123456789";
  const row = { shopId: "moth-press", projectId: "lmb-test-shop", shared: true, status: "live", serviceKeyHash: hashServiceKey(key) };

  // Without Google's keys: "coming soon", and no deletion hook of Google's.
  const off = build(shared).world;
  await off.registry.createShop("moth-press", row);
  const soon = await off.handle({ method: "POST", path, headers: { "X-Shop-Id": "moth-press", Authorization: `Bearer ${key}` }, body: { op: "google.status" } });
  assert.deepEqual(soon.body, { enabled: false });

  // With them (testing mode: the test shop only), the link is on and is the closing sweep's deletion hook.
  const keys = { GOOGLE_CLIENT_ID: "id.apps.googleusercontent.com", GOOGLE_CLIENT_SECRET: "made-up", GOOGLE_TOKEN_KEY: Buffer.alloc(32, 7).toString("base64") };
  const { world } = build({ ...shared, ...keys });
  assert.ok(world.googleLink, "the Google link is hosted");
  await world.registry.createShop("moth-press", { ...row, testShop: true });
  const refused = await world.handle({ method: "POST", path, headers: { "X-Shop-Id": "moth-press" }, body: { op: "google.status" } });
  assert.equal(refused.status, 401);
  const on = await world.handle({ method: "POST", path, headers: { "X-Shop-Id": "moth-press", Authorization: `Bearer ${key}` }, body: { op: "google.status" } });
  assert.equal(on.status, 200, JSON.stringify(on.body));
  assert.equal(on.body.enabled, true);
  assert.equal(world.googleLink.closingHooks.beforeDelete.length, 1);
  // Not due yet: the hook refuses and nothing comes off.
  assert.equal((await world.googleLink.closingHooks.beforeDelete[0]({ shopId: "moth-press" })).refused, true);
});

test("a shared-system shop reaches social channels at the address its server is given; off until it's switched on", async () => {
  const { sharedServerEnv } = await import("../services/release-runner/shared.js");
  const url = /^PLATFORM_SOCIAL_URL="([^"]+)"$/m.exec(sharedServerEnv({ platformUrl: "https://platform.example" }))?.[1];
  assert.equal(url, "https://platform.example/api/social");
  // The shop's server posts to `${PLATFORM_SOCIAL_URL}/shop` (apps/shop/functions/socialLink.js).
  const path = `${new URL(url).pathname}/shop`;
  const { world } = build({ ...TEST_ENV, SHARED_SHOPS_PROJECT: "lmb-test-shop", SHARED_SHOPS_DOMAIN: "shops.example" });
  const key = "shared-server-key-0123456789abcdef0123456789";
  await world.registry.createShop("moth-press", { shopId: "moth-press", projectId: "lmb-test-shop", shared: true, status: "live", serviceKeyHash: hashServiceKey(key) });
  const refused = await world.handle({ method: "POST", path, headers: { "X-Shop-Id": "moth-press" }, body: { op: "social.status" } });
  assert.equal(refused.status, 401);
  const status = await world.handle({ method: "POST", path, headers: { "X-Shop-Id": "moth-press", Authorization: `Bearer ${key}` }, body: { op: "social.status" } });
  assert.equal(status.status, 200, JSON.stringify(status.body));
  assert.equal(status.body.enabled, false);
  // Off: posting is refused, and a network's sign-in answer without a state goes nowhere.
  const post = await world.handle({ method: "POST", path, headers: { "X-Shop-Id": "moth-press", Authorization: `Bearer ${key}` }, body: { op: "social.publish", args: {} } });
  assert.notEqual(post.status, 200);
  assert.ok(world.social, "the social service is hosted");
});

test("the social stores keep each record in the platform's database: one use for a sign-in state, one claim per post", async () => {
  const { socialStores, socialEnv } = await import("../services/social/hosted.js");
  const { outside } = build();
  const { firestoreClient } = await import("../clients/firestore.js");
  const platform = firestoreClient({ fetch: outside.fetch, token: outside.token, projectId: TEST_PROJECT });
  const stores = socialStores(platform);
  await stores.connections.set("moth-press", "meta", { accountName: "Moth Press" });
  await stores.connections.set("moth-press", "pinterest", { accountName: "mothpress" });
  await stores.connections.set("other-press", "meta", { accountName: "Other" });
  assert.deepEqual(await stores.connections.get("moth-press", "meta"), { accountName: "Moth Press", shopId: "moth-press", network: "meta" });
  assert.deepEqual((await stores.connections.listFor("moth-press")).map((c) => c.network).sort(), ["meta", "pinterest"]);
  assert.throws(() => stores.connections.get("moth-press", "myspace"), /network/);
  assert.throws(() => stores.connections.get("../x", "meta"), /shop id/);
  const state = "b".repeat(48);
  await stores.states.put(state, { shopId: "moth-press", network: "meta" });
  assert.deepEqual(await stores.states.take(state), { shopId: "moth-press", network: "meta" });
  assert.equal(await stores.states.take(state), null);
  const key = "moth-press/post1/fb:123";
  const first = await stores.sent.claim(key, { state: "sending", at: "2026-11-12T10:00:00.000Z" }, { staleBefore: "2026-11-12T09:50:00.000Z" });
  assert.equal(first.claimed, true);
  const again = await stores.sent.claim(key, { state: "sending", at: "2026-11-12T10:01:00.000Z" }, { staleBefore: "2026-11-12T09:51:00.000Z" });
  assert.equal(again.claimed, false, "a post being sent isn't claimed twice");
  const stale = await stores.sent.claim(key, { state: "sending", at: "2026-11-12T10:20:00.000Z" }, { staleBefore: "2026-11-12T10:10:00.000Z" });
  assert.equal(stale.claimed, true, "a claim that died half-way can be tried again");
  await stores.sent.put(key, { state: "posted", at: "2026-11-12T10:21:00.000Z" });
  assert.equal((await stores.sent.claim(key, { state: "sending", at: "2026-11-13T00:00:00.000Z" }, { staleBefore: "2026-11-12T23:50:00.000Z" })).claimed, false, "never posted twice");
  assert.equal(socialEnv({ PLATFORM_URL: "https://platform.example/" }).SOCIAL_REDIRECT_BASE, "https://platform.example/api/social");
});

test("a shared-system shop reaches its receipts at the address its server is given (receipts by email, beta)", async () => {
  const { sharedServerEnv } = await import("../services/release-runner/shared.js");
  const receiptsUrl = /^PLATFORM_RECEIPTS_URL="([^"]+)"$/m.exec(sharedServerEnv({ platformUrl: "https://platform.example" }))?.[1];
  assert.equal(receiptsUrl, "https://platform.example/api/receipts");
  // The shop's server posts to `${PLATFORM_RECEIPTS_URL}/shop` (apps/shop/functions/receiptInbox.js).
  const path = `${new URL(receiptsUrl).pathname}/shop`;
  const { world } = build();
  const key = "shared-server-key-0123456789abcdef0123456789";
  await world.registry.createShop("moth-press", { shopId: "moth-press", status: "live", serviceKeyHash: hashServiceKey(key) });
  const refused = await world.handle({ method: "POST", path, headers: { "X-Shop-Id": "moth-press" }, body: { op: "receipts.status", args: {} } });
  assert.equal(refused.status, 401);
  // RECEIPT_MAIL isn't on in the test settings: the door answers, and says it isn't open yet.
  const status = await world.handle({ method: "POST", path, headers: { "X-Shop-Id": "moth-press", Authorization: `Bearer ${key}` }, body: { op: "receipts.status", args: {} } });
  assert.equal(status.status, 200, JSON.stringify(status.body));
  assert.deepEqual([status.body.available, status.body.on, status.body.address], [false, false, ""]);
});

test("internal budget-notice endpoint requires bearer secret and forwards valid notice", async () => {
  const { world } = build({ BUDGET_NOTICE_SECRET: "budget-secret-0123456789" });
  const unauth = await world.handle({ method: "POST", path: "/api/internal/budget-notice", headers: {}, body: {} });
  assert.equal(unauth.status, 401);

  const payload = Buffer.from(JSON.stringify({ budgetDisplayName: "shop:moth-press", costAmount: 15, budgetAmount: 10, currencyCode: "CAD", costIntervalStart: "2026-12-01T00:00:00Z" })).toString("base64");
  const ok = await world.handle({
    method: "POST",
    path: "/api/internal/budget-notice",
    headers: { authorization: "Bearer budget-secret-0123456789" },
    body: { message: { attributes: { budgetId: "b1" }, data: payload } },
  });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.ok, true);
});

test("csp-report endpoint accepts POST reports and returns 204", async () => {
  const { world } = build();
  const res = await world.handle({
    method: "POST",
    path: "/api/internal/csp-report",
    headers: {},
    body: { "csp-report": { "violated-directive": "script-src", "blocked-uri": "https://evil.example/x.js" } },
  });
  assert.equal(res.status, 204);
});

test("configured private imports issue a scoped URL and keep and remove the owner's file", async () => {
  const outside = fakeOutside();
  const calls = [];
  const fetch = async (url, init) => {
    if (url.endsWith(":signBlob")) return Response.json({ signedBlob: "YWJj" });
    if (url.startsWith("https://storage.googleapis.com/")) {
      calls.push({ url, method: init.method });
      return Response.json({ size: "8" });
    }
    return outside.fetch(url, init);
  };
  const world = hostedWorld({ env: { ...TEST_ENV, IMPORT_BUCKET: "private-imports", IMPORT_SIGNER_ACCOUNT: "signer@example.com" },
    fetch, token: outside.token, log: () => {} });
  const post = (uid, path, body = {}) => world.handle({ method: "POST", path: "/api/press" + path,
    headers: { authorization: "Bearer " + outside.signIn({ uid, email: uid + "@example.com" }) }, body, rawBody: JSON.stringify(body) });
  const start = await post("owner", "");
  assert.equal(start.status, 200);
  const pressId = start.body.press.pressId;
  const offer = await post("owner", "/import", { pressId, size: 8 });
  assert.equal(offer.status, 200, JSON.stringify(offer.body));
  assert.ok(offer.body.upload.url.includes("/private-imports/press-imports/" + pressId + "/"));
  const file = { pressId, name: "sample.csv", rows: 1 };
  assert.equal((await post("another", "/import/kept", file)).status, 404);
  assert.equal(calls.length, 0);
  const kept = await post("owner", "/import/kept", file);
  assert.equal(kept.body.press.stagedImport.name, "sample.csv");
  assert.equal((await post("owner", "/import/remove", { pressId })).status, 200);
  assert.deepEqual(calls.map(c => c.method), ["GET", "DELETE"]);
  assert.equal(calls[0].url.split("?")[0], calls[1].url);
});

test("account export needs both configured storage and outbound mail, with the default signer supported", async () => {
  for (const [settings, expected] of [[{}, false], [{ EXPORT_BUCKET: "exports", GMAIL_SENDING: "off" }, false],
    [{ EXPORT_BUCKET: "exports", GMAIL_SENDING: "on" }, true]]) {
    const { world, outside } = build({ ...TEST_ENV, ...settings });
    const token = outside.signIn({ uid: "uid-user", email: "owner@example.com" });
    const res = await world.handle({ method: "GET", path: "/api/accounts/shops", headers: { authorization: "Bearer " + token } });
    assert.equal(res.status, 200);
    assert.equal(res.body.exportAvailable, expected);
  }
});

test("a shared-system shop reaches its ads at the address its server is given; hidden until a place is named, and its Google sign-in waits for its ads", async () => {
  const { sharedServerEnv } = await import("../services/release-runner/shared.js");
  const url = /^PLATFORM_ADS_URL="([^"]+)"$/m.exec(sharedServerEnv({ platformUrl: "https://platform.example" }))?.[1];
  assert.equal(url, "https://platform.example/api/ads");
  const key = "shared-server-key-0123456789abcdef0123456789";
  const google = { GOOGLE_CLIENT_ID: "id.apps.googleusercontent.com", GOOGLE_CLIENT_SECRET: "made-up", GOOGLE_TOKEN_KEY: Buffer.alloc(32, 7).toString("base64"), GOOGLE_LATER_EXTRAS: "on", GOOGLE_ADS_ACCESS: "basic" };
  for (const [ADS_PLACES, enabled, places] of [["", false, []], ["google", true, ["google"]]]) {
    const { world } = build({ ...TEST_ENV, ...google, ADS_PLACES });
    await world.registry.createShop("moth-press", { shopId: "moth-press", projectId: "lmb-test-shop", shared: true, status: "live", serviceKeyHash: hashServiceKey(key) });
    const status = await world.handle({ method: "POST", path: `${new URL(url).pathname}/shop`, headers: { "X-Shop-Id": "moth-press", Authorization: `Bearer ${key}` }, body: { op: "ads.status" } });
    assert.deepEqual([status.status, status.body.enabled, status.body.places?.map((p) => p.place)], [200, enabled, places], JSON.stringify(status.body));
    assert.ok(world.ads.closingHooks.onPause.length && world.ads.closingHooks.onClose.length);
    assert.deepEqual((await world.ads.service.sweep()).ads, 0);
  }
});

test("a shared-system shop reaches the marketplaces at the address its server is given, and none is on offer until one is named", async () => {
  const { sharedServerEnv } = await import("../services/release-runner/shared.js");
  const url = /^PLATFORM_MARKETPLACES_URL="([^"]+)"$/m.exec(sharedServerEnv({ platformUrl: "https://platform.example" }))?.[1];
  assert.equal(url, "https://platform.example/api/marketplaces");
  const key = "shared-server-key-0123456789abcdef0123456789";
  for (const [MARKETPLACE_PLACES, enabled, places] of [["", false, []], ["ebay", true, ["ebay"]]]) {
    const { world } = build({ ...TEST_ENV, SOCIAL_ENABLED: "true", EBAY_APP_ID: "made-up", EBAY_CERT_ID: "made-up", EBAY_RUNAME: "Made_Up-Name", EBAY_NOTICE_TOKEN: "n".repeat(40), SOCIAL_TOKEN_KEY: Buffer.alloc(32, 7).toString("base64"), MARKETPLACE_PLACES });
    await world.registry.createShop("moth-press", { shopId: "moth-press", projectId: "lmb-test-shop", shared: true, status: "live", serviceKeyHash: hashServiceKey(key) });
    const status = await world.handle({ method: "POST", path: `${new URL(url).pathname}/shop`, headers: { "X-Shop-Id": "moth-press", Authorization: `Bearer ${key}` }, body: { op: "market.status" } });
    assert.deepEqual([status.status, status.body.enabled, status.body.places?.map((p) => p.place)], [200, enabled, places], JSON.stringify(status.body));
  }
});
