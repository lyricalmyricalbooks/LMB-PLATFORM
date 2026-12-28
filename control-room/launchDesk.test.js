import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createLaunchDesk, launchDeskRoutes } from "./launchDesk.js";
import { EVIDENCE, SIGN_OFFS, TEST_CARD, evidenceFor, referenceOf } from "./launchEvidence.js";
import { JOURNEYS, launchChecks } from "./launch.js";
import { createPlatformControls } from "./platformControls.js";
import { accountInKey } from "../services/payments/config.js";
import { fakeActivity, fakePlatformState } from "./fakes.js";

const NOW = Date.parse("2027-01-20T15:00:00Z");
const OWNER = "owner@colophon.example";
const claimsOf = (email, at = NOW) => ({ uid: `u-${email}`, email, email_verified: true, auth_time: Math.floor(at / 1000), firebase: { sign_in_provider: "google.com" } });
const LIVE = { BILLING_MODE: "live", K_REVISION: "platform-00042-abc" };

/** The desk as the page uses it: every press carries the version the page showed. */
const onVersion = (desk, revision) => ({ ...desk, ...Object.fromEntries(["signOff", "journey", "takeBack"].map((name) => [name, (who, body) => desk[name](who, { revision, ...body })])) });

function setUp({ env = LIVE, shops = [], records = {}, testAccount = null, admins = [OWNER], failSets = 0 } = {}) {
  const clock = { at: NOW };
  const state = fakePlatformState();
  const activity = fakeActivity();
  const profiles = new Map(shops.map((shop) => [shop.shopId, shop.profile ?? null]));
  const registry = { listShops: async () => shops, getProfile: async (id) => structuredClone(profiles.get(id)), saveProfile: async (id, profile) => void profiles.set(id, structuredClone(profile)) };
  const sets = [];
  const recordsFor = async (id) => (records[id] ? { get: async () => structuredClone(records[id]), set: async (_id, data, options) => { if (failSets-- > 0) throw new Error("down"); sets.push([id, options]); Object.assign(records[id], structuredClone(data)); } } : null);
  const deps = { admins, state, registry, recordsFor, activity, env, testAccount, project: "lmb-platform-prod", now: () => new Date(clock.at) };
  const controls = createPlatformControls({ admins: [OWNER], settingsStore: state, env, activity, project: "lmb-platform-prod", now: deps.now });
  return { desk: onVersion(createLaunchDesk(deps), env.K_REVISION), controls, state, activity, profiles, records, sets, clock, me: claimsOf(OWNER) };
}
const refuses = (promise, status, words) => assert.rejects(promise, (error) => error.status === status && words.test(error.message), String(words));
async function tryAll(desk, me, numbers = { testers: 1, independent: 1, withinHour: 1 }) {
  for (const { id } of JOURNEYS) await desk.journey(me, { id, reference: "Session one", on: "2027-01-18", ...numbers });
}

test("the whole list can be signed off here, in order, and the Launch page then reads it as done", async () => {
  const { desk, controls, activity, me } = setUp();
  await desk.signOff(me, { id: "transactions", reference: "Refund check, 3 January" });
  await refuses(desk.signOff(me, { id: "owner", reference: "Ready" }), 409, /comes last/);
  await refuses(desk.signOff(me, { id: "journeys", reference: "All of them" }), 409, /0 of the 12/);
  await tryAll(desk, me);
  await desk.signOff(me, { id: "journeys", reference: "All twelve" });
  await desk.signOff(me, { id: "recovery", reference: "Drill" });
  await desk.signOff(me, { id: "reviews", reference: "Outside look" });
  await desk.signOff(me, { id: "monitoring", reference: "Calm week", startedOn: "2027-01-13", calm: true });
  await desk.signOff(me, { id: "owner", reference: "Ready to open" });
  const launch = await controls.launch(me);
  assert.deepEqual(Object.keys(launch.reviews).sort(), [...SIGN_OFFS].sort());
  assert.equal(launch.reviews.transactions.reference, "Refund-check-3-January");
  assert.equal(Object.keys(launch.journeys).length, 12);
  const checks = launchChecks(launch, []);
  for (const id of [...SIGN_OFFS, "coverage"]) assert.equal(checks.find((check) => check.id === id).ready, true, id);
  assert.equal(JSON.stringify(launch).includes(OWNER), false, "who signed stays on the server");
  const log = await activity.list();
  assert.equal(log.filter((entry) => entry.what === "launch-signed").length, 6);
  assert.equal(log.filter((entry) => entry.what === "launch-tried").length, 12);
  assert.ok(log.every((entry) => entry.by === OWNER));
});

test("signing or trying again, and taking something back, asks for the go-ahead again", async () => {
  const { desk, state, controls, me } = setUp();
  await tryAll(desk, me);
  for (const id of ["transactions", "journeys", "recovery", "reviews"]) await desk.signOff(me, { id, reference: "done" });
  await desk.signOff(me, { id: "monitoring", reference: "week", startedOn: "2027-01-10", calm: true });
  await desk.signOff(me, { id: "owner", reference: "ready" });
  await desk.takeBack(me, { journey: "books-CA-en" });
  let launch = await controls.launch(me);
  assert.equal(launch.journeys["books-CA-en"], undefined);
  assert.equal(launch.reviews.journeys, undefined, "the sign-off made on it goes too");
  assert.equal(launch.reviews.owner, undefined);
  assert.ok(launch.reviews.transactions, "the others stay");
  await desk.takeBack(me, { id: "transactions" });
  assert.equal((await state.get(EVIDENCE)).transactions, undefined);
  await refuses(desk.takeBack(me, { id: "transactions" }), 409, /nothing to take back/);
  await refuses(desk.takeBack(me, { id: "journeys" }), 409, /nothing to take back/);
  launch = await controls.launch(me);
  assert.equal(Object.keys(launch.journeys).length, 11, "what was tried stays");
});

test("nothing is signed on practice payments, by someone else, or without the facts", async () => {
  const practice = setUp({ env: { K_REVISION: "x" } });
  await refuses(practice.desk.signOff(practice.me, { id: "recovery", reference: "Drill" }), 409, /practice payments/);
  const nameless = setUp({ env: { BILLING_MODE: "live" } });
  await refuses(nameless.desk.signOff(nameless.me, { id: "recovery", reference: "Drill" }), 409, /nothing was signed/);
  const { desk, state, me } = setUp();
  await assert.rejects(desk.signOff(claimsOf("else@shop.example"), { id: "recovery", reference: "Drill" }), (error) => error.status === 403);
  await assert.rejects(desk.testCard(claimsOf("else@shop.example"), { key: "x" }), (error) => error.status === 403);
  const helper = setUp({ admins: new Map([["help@colophon.example", "support"]]) });
  await assert.rejects(helper.desk.signOff(claimsOf("help@colophon.example"), { id: "recovery", reference: "Drill" }), (error) => error.status === 403);
  await refuses(desk.signOff(me, { id: "signup", reference: "x" }), 400, /on the list/);
  await refuses(desk.signOff(me, { id: "recovery", reference: " … " }), 400, /few words/);
  await refuses(desk.signOff(me, { id: "monitoring", reference: "week", startedOn: "2027-01-14", calm: true }), 400, /seven full days/);
  await refuses(desk.signOff(me, { id: "monitoring", reference: "week", startedOn: "soon", calm: true }), 400, /Choose the day/);
  await refuses(desk.signOff(me, { id: "monitoring", reference: "week", startedOn: "2027-01-01" }), 400, /no serious trouble/);
  const good = { id: "books-CA-en", reference: "Session", on: "2027-01-18", testers: 2, independent: 2, withinHour: 1 };
  await refuses(desk.journey(me, { ...good, id: "books-FR-en" }), 400, /which kind/);
  await refuses(desk.journey(me, { ...good, testers: 0, independent: 0, withinHour: 0 }), 400, /at least one/);
  await refuses(desk.journey(me, { ...good, independent: 3 }), 400, /No more people/);
  await refuses(desk.journey(me, { ...good, testers: "2" }), 400, /how many/);
  await refuses(desk.journey(me, { ...good, on: "2027-01-25" }), 400, /today or earlier/);
  assert.equal(await state.get(EVIDENCE), null, "nothing was kept");
  await desk.journey(me, { ...good, on: "2027-01-20" });
  assert.ok(Date.parse((await state.get(EVIDENCE)).journeys.cases["books-CA-en"].verifiedAt) <= NOW, "today is never in the future");
});

test("too few testers getting through alone holds the journeys sign-off back", async () => {
  const { desk, me } = setUp();
  await tryAll(desk, me, { testers: 2, independent: 1, withinHour: 2 });
  await refuses(desk.signOff(me, { id: "journeys", reference: "All" }), 409, /Nine in ten/);
});

test("a new version starts again and keeps the last one's sign-offs beside it", async () => {
  const first = setUp();
  await first.desk.signOff(first.me, { id: "recovery", reference: "Drill" });
  const deps = { admins: [OWNER], state: first.state, registry: null, env: { ...LIVE, K_REVISION: "platform-00043-def" }, project: "lmb-platform-prod", now: () => new Date(NOW) };
  const next = onVersion(createLaunchDesk(deps), deps.env.K_REVISION);
  const page = createPlatformControls({ admins: [OWNER], settingsStore: first.state, env: deps.env, project: deps.project, now: deps.now });
  const before = await page.launch(first.me);
  assert.deepEqual([before.reviews, before.signedBefore], [{}, true]);
  await refuses(next.takeBack(first.me, { id: "recovery" }), 409, /nothing to take back/);
  await next.signOff(first.me, { id: "reviews", reference: "Outside look" });
  const kept = await first.state.get(EVIDENCE);
  assert.equal(kept.revision, "platform-00043-def");
  assert.equal(kept.recovery, undefined);
  assert.equal(kept.previous.recovery.reference, "Drill");
  await refuses(next.signOff(first.me, { id: "recovery", reference: "Drill", revision: LIVE.K_REVISION }), 409, /updated since you opened/);
  assert.equal((await first.state.get(EVIDENCE)).recovery, undefined, "a page left open signs nothing");
  const third = onVersion(createLaunchDesk({ ...deps, env: { ...LIVE, K_REVISION: "platform-00044-ghi" } }), "platform-00044-ghi");
  await third.signOff(first.me, { id: "reviews", reference: "Again" });
  assert.equal((await first.state.get(EVIDENCE)).previous.previous, undefined, "only the last version is kept");
});

test("references are short and safe to keep, and evidence of another project never counts", () => {
  assert.equal(referenceOf("  Vérifié: remboursement — 3 janv.  "), "Ve-rifie-remboursement-3-janv");
  assert.equal(referenceOf("!!!"), null);
  assert.equal(referenceOf("a".repeat(90)).length, 60);
  const counts = evidenceFor({ project: "another", revision: "r", owner: { reference: "x", verifiedAt: "2027-01-01T00:00:00Z" } }, { project: "lmb-platform-prod", revision: "r", nowMs: NOW });
  assert.deepEqual(counts, { reviews: {}, journeys: {}, signedBefore: true });
});

const account = "1JaBcDeFgHiJkLmN";
const testKey = `${"pk"}_test_5${account}0123456789`;
const shopRow = (shopId, more = {}) => ({ shopId, pressName: `Shop ${shopId}`, testShop: true, testMode: true, ...more });
const base = { ...JSON.parse(readFileSync(new URL("../profile/examples/test-shop.json", import.meta.url), "utf8")), payments: { provider: "stripe", mode: "platform", stripe: { accountId: "acct_test123" } } };

test("the test card key goes on every test shop that can use it, in both copies, and nowhere else", async () => {
  const shops = [
    { ...shopRow("one"), profile: base },
    { ...shopRow("two"), profile: { ...base, payments: { provider: "square", mode: "platform" } } },
    { ...shopRow("real", { testShop: false }), profile: base },
  ];
  const records = { one: { tenant: "t", profile: structuredClone(base), server: { A: "1" } } };
  const { desk, profiles, state, activity, sets, me } = setUp({ env: {}, shops, records, testAccount: accountInKey(`${"sk"}_test_5${account}zzzzzzzz`) });
  assert.deepEqual(await desk.testCard(me, { key: ` ${testKey} ` }), { done: ["Shop one"], later: ["Shop two"] });
  assert.equal(profiles.get("one").payments.stripe.testPublishableKey, testKey);
  assert.equal(records.one.profile.payments.stripe.testPublishableKey, testKey);
  assert.equal(records.one.server.A, "1");
  assert.deepEqual(sets, [["one", { fields: ["profile"] }]]);
  assert.equal(profiles.get("real").payments.stripe.testPublishableKey, undefined);
  assert.equal(profiles.get("two").payments.stripe, undefined);
  assert.equal((await state.get(TEST_CARD)).key, testKey);
  await desk.testCard(me, { key: testKey });
  assert.equal(sets.length, 1, "pressing again writes nothing new");
  await refuses(desk.testCard(me, { key: `${"pk"}_test_under_score_12345` }), 400, /starts with pk_test_/);
  const [entry] = await activity.list();
  assert.equal(entry.what, "test-card-key");
  assert.equal(JSON.stringify(entry).includes(testKey), false);
});

test("a press cut short between a shop's two copies is still asked for, and the next one finishes", async () => {
  const records = { one: { profile: structuredClone(base) } };
  const { desk, profiles, me } = setUp({ env: {}, shops: [{ ...shopRow("one"), profile: base }], records, failSets: 1 });
  await assert.rejects(desk.testCard(me, { key: testKey }), /down/);
  assert.equal(profiles.get("one").payments.stripe.testPublishableKey, undefined, "the page goes by this copy");
  await desk.testCard(me, { key: testKey });
  assert.deepEqual([profiles.get("one"), records.one.profile].map((p) => p.payments.stripe.testPublishableKey), [testKey, testKey]);
});

test("a secret, a live, a made-up or another account's key is refused, and nothing is kept", async () => {
  const { desk, state, me } = setUp({ env: {}, testAccount: accountInKey(`${"sk"}_test_5${account}zzzzzzzz`) });
  await refuses(desk.testCard(me, { key: `${"sk"}_test_5${account}0123456789` }), 400, /secret key/);
  await refuses(desk.testCard(me, { key: `${"pk"}_live_5${account}0123456789` }), 400, /real payments/);
  await refuses(desk.testCard(me, { key: "hello" }), 400, /starts with pk_test_/);
  await refuses(desk.testCard(me, { key: `${"pk"}_test_51OtherAccount990123456789` }), 400, /another Stripe account/);
  assert.equal(await state.get(TEST_CARD), null);
});

test("four routes, all changes", () => {
  assert.deepEqual(Object.keys(launchDeskRoutes({})), ["sign-off", "journey", "take-back", "test-card"].map((path) => `POST /api/control/launch/${path}`));
});
