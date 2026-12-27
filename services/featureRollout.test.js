// Every rollout and emergency switch on the control room's Features & flags page must be read where it takes effect.
// Until 8 December 2026 the page saved its choices and nothing read them, so turning a feature on did nothing in any
// shop. Each id below names the files that read it and what that read looks like; a new flag or switch fails here until
// its readers are listed (the same guard as services/settingsWiring.test.js for Settings).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DEFAULT_FLAGS, DEFAULT_KILL_SWITCHES, FLAG_RECORD, RING_RECORD, createRollout, earlyRings, hasFlag, inScope, scopeOf } from "./featureRollout.js";
import { planRings } from "./release-runner/rings.js";
import { LISTED_FEATURES, NEW_FEATURES, flagIdOf } from "../control-room/features.js";
import { RINGS } from "../control-room/fleetRelease.js";

const ROOT = new URL("../", import.meta.url);
const source = (file) => readFileSync(new URL(file, ROOT), "utf8");

export const READERS = Object.freeze({
  // Flags: who gets the feature.
  bookings: [
    ["control-room/featureFlags.js", /desk\.set\(claims/],
    ["server/world.js", /createFlagDesk\(\{[^}]*bookings: bookingsBeta/],
    ["apps/shop/src/app/admin/bookingsApi.ts", /doc\(db, "platform", "features"\)[\s\S]*?\.bookings === true/],
  ],
  ...Object.fromEntries(["events", "classes", "digital", "giving", "memberships", "rentals"].map((way) => [way, [
    ["control-room/featureFlags.js", /desk\.set\(claims/],
    ["server/world.js", /createFlagDesk\(\{[^}]*ways: waysBeta/],
    ["shared/ways/ways.js", new RegExp(`id: "${way}"`)],
    ["apps/shop/src/shared/waysToSell.ts", /platform\/features/],
  ]])),
  // The features a shop is told about by id: what each one switches off there is apps/shop's featureSwitches.test.ts.
  ...Object.fromEntries(LISTED_FEATURES.map((feature) => [feature.id, [
    ["control-room/featureFlags.js", /LISTED_FEATURES\.filter/],
    ["apps/shop/src/shared/featureSwitches.ts", new RegExp(`\\b${feature.id}: \\{`)],
  ]])),
  // New ones the shop is told it has: a shop nobody told keeps things as they were.
  ...Object.fromEntries(NEW_FEATURES.map((feature) => [flagIdOf(feature), [
    ["control-room/featureFlags.js", /NEW_FEATURES\.filter/],
    ["apps/shop/src/shared/featureSwitches.ts", new RegExp(`NEW_FEATURES = \\[[^\\]]*"${feature.id}"`)],
    ["apps/shop/src/app/admin/overview/startWay.ts", new RegExp(`"${feature.id}"`)],
    ...(feature.id === "cardsmail" ? [["server/world.js", /rollout\.offered\("cards-work-email", row\)/], ["services/payments/service.js", /await cardsNews\(row\)/]] : []),
  ]])),
  "bank-feed": [["server/world.js", /offeredBy\("bank-feed"\)/], ["services/bankfeed/index.js", /await offered\(row\)/]],
  "receipt-mail": [["server/world.js", /offeredBy\("receipt-mail"\)/], ["services/receipts/index.js", /await offered\(row\)/]],
  "sms-reminders": [["server/world.js", /offeredBy\("sms-reminders"\)/], ["services/texts/index.js", /await offered\(row\)/]],
  "shop-helper": [["server/world.js", /offeredBy\("shop-helper"\)/], ["services/helper/index.js", /await offered\(row\)/]],
  "shop-helper-calls": [["server/world.js", /rollout\.paused\("shop-helper-calls"\)/], ["services/helper/index.js", /await paused\(\)/]],
  "custom-domains": [["server/world.js", /offeredBy\("custom-domains"\)/], ["services/domains/domains.js", /await ownDomainsOffered\(/], ["signup/shopMaker.js", /domains\.ownDomainsOpen\(shopId\)/]],
  // Emergency switches: what each one pauses.
  "plaid-sync": [["server/world.js", /rollout\.paused\("plaid-sync"\)/], ["services/bankfeed/index.js", /await pullsPaused\(\)/]],
  "bulk-email": [["server/world.js", /rollout\.paused\("bulk-email"\)/], ["services/email/index.js", /await bulkPaused\(\)/]],
  "shop-provisioning": [["server/world.js", /rollout\.paused\("shop-provisioning"\)/], ["signup/shopMaker.js", /await paused\(\)/]],
});

/** Release rings (Set ring) are read by the release runner. */
const RING_READERS = [["services/release-runner/run.js", /rings: \(\) => readRings\(/], ["services/release-runner/runner.js", /rings: \(await rings\(\)\)/]];

test("every flag and emergency switch on the page has its readers listed here", () => {
  assert.deepEqual(Object.keys(READERS).sort(), [...DEFAULT_FLAGS, ...DEFAULT_KILL_SWITCHES].map((f) => f.id).sort());
});

test("each listed reader really reads its flag or switch", () => {
  for (const [id, readers] of Object.entries(READERS)) {
    assert.ok(readers.length > 0, `${id} has no reader`);
    for (const [file, pattern] of readers) assert.match(source(file), pattern, `${file} no longer reads ${id}`);
  }
  for (const [file, pattern] of RING_READERS) assert.match(source(file), pattern, `${file} no longer reads the release rings`);
});

test("the page's routes are served by the desk that applies the rollout, not a save-only handler", () => {
  assert.match(source("server/world.js"), /\.\.\.flagRoutes\(flagDesk\)/);
  assert.doesNotMatch(source("control-room/routes.js"), /api\/control\/flags/);
});

test("a rollout covers: off none, test the test shops, canary those plus canary-ring shops, all every shop", () => {
  const test_ = { shopId: "test-press", testShop: true };
  const moth = { shopId: "moth" };
  const quill = { shopId: "quill" };
  const rings = { moth: { ring: "canary" }, quill: { ring: "pinned" } };
  const covered = (scope) => [test_, moth, quill].filter((r) => inScope(scope, r, rings)).map((r) => r.shopId);
  assert.deepEqual(covered("off"), []);
  assert.deepEqual(covered("test"), ["test-press"]);
  assert.deepEqual(covered("canary"), ["test-press", "moth"]);
  assert.deepEqual(covered("all"), ["test-press", "moth", "quill"]);
  assert.equal(inScope("all", null), false);
});

test("a shop has a feature by its own choice first, then the rollout, and only with what it needs", () => {
  const moth = { shopId: "moth" };
  assert.equal(hasFlag({}, "newsletter", moth), true, "listed features start on for every shop");
  assert.equal(hasFlag({ flags: { newsletter: { scope: "all", except: { moth: false } } } }, "newsletter", moth), false);
  assert.equal(hasFlag({ flags: { newsletter: { scope: "off", except: { moth: true } } } }, "newsletter", moth), true);
  assert.equal(hasFlag({ flags: { newsletter: { scope: "off" } } }, "welcome", moth), false, "a welcome offer needs the newsletter");
  assert.equal(hasFlag({ flags: { "bank-feed": { scope: "all" }, tax: { scope: "off" } } }, "bank-feed", moth), false, "bank lines need bookkeeping");
  assert.equal(hasFlag({ flags: { "sms-reminders": { scope: "all" } } }, "sms-reminders", moth), false, "texts need Bookings in that shop");
  assert.equal(hasFlag({ flags: { "sms-reminders": { scope: "all" } } }, "sms-reminders", { ...moth, bookingsBeta: true }), true);
  assert.equal(scopeOf({ flags: { "ways-to-sell": { scope: "all" } } }, "events"), "all", "the one choice there used to be still counts");
  assert.equal(scopeOf({ flags: { "ways-to-sell": { scope: "all" }, events: { scope: "off" } } }, "events"), "off");
});

test("First few shops: the test shops and the shops kept in the record, without a release ring", () => {
  const rings = earlyRings({ firstFew: ["moth"] }, { quill: { ring: "pinned" } });
  assert.equal(inScope("canary", { shopId: "moth" }, rings), true);
  assert.equal(inScope("canary", { shopId: "quill" }, rings), false);
});

test("the live reader uses defaults, sees a saved change once told to forget, and survives an unreadable record", async () => {
  const docs = new Map();
  let reads = 0;
  let broken = false;
  const platformState = { get: async (name) => { reads += 1; if (broken) throw new Error("down"); return docs.get(name) ?? null; } };
  let clock = 0;
  const rollout = createRollout({ platformState, now: () => clock });
  const moth = { shopId: "moth" };
  assert.equal(await rollout.offered("bank-feed", moth), false, "bank feed starts with the test shops only");
  assert.equal(await rollout.offered("custom-domains", moth), true, "own web addresses start open to all");
  assert.equal(await rollout.paused("bulk-email"), false);

  docs.set(FLAG_RECORD, { flags: { "bank-feed": { scope: "canary" } }, killSwitches: { "bulk-email": { paused: true } } });
  docs.set(RING_RECORD, { shops: { moth: { ring: "canary" } } });
  const before = reads;
  assert.equal(await rollout.offered("bank-feed", moth), false, "read once a minute");
  assert.equal(reads, before);
  rollout.forget();
  assert.equal(await rollout.offered("bank-feed", moth), true);
  assert.equal(await rollout.paused("bulk-email"), true);
  clock += 61_000;
  broken = true;
  assert.equal(await rollout.paused("bulk-email"), true, "keeps the last good read when the record can't be read");
  await assert.rejects(rollout.scope("nope"), /no feature flag/, "an unknown id is a bug");
});

test("Set ring reaches the release: pinned shops are held back, canary shops go first", () => {
  assert.deepEqual(RINGS, ["test", "canary", "general", "pinned"]);
  const rows = ["test-press", "alpha", "moth", "quill"].map((shopId) => ({ shopId, status: "live", projectId: shopId, ...(shopId === "test-press" ? { testShop: true, testMode: true } : {}) }));
  const plan = planRings(rows, { rings: { moth: { ring: "canary" }, quill: { ring: "pinned" }, "test-press": { ring: "pinned" } } });
  assert.deepEqual(plan.rings.map((ring) => ring.map((r) => r.shopId)), [["test-press"], ["moth", "alpha"]]);
  assert.match(plan.skipped.find((s) => s.shopId === "quill").reason, /pinned in the control room/);
  assert.deepEqual(planRings(rows).rings[1].map((r) => r.shopId), ["alpha", "moth", "quill"], "no rings: by shop id, as before");
});

test("the AI switch stays off until its record can be read, so a hiccup never spends money", async () => {
  let broken = true;
  const live = createRollout({ platformState: { get: async (id) => { if (broken) throw new Error("no answer"); return id === FLAG_RECORD ? { killSwitches: {} } : null; } } });
  assert.equal(await live.paused("shop-helper-calls"), true);
  assert.equal(await live.paused("bulk-email"), false);
  broken = false;
  assert.equal(await live.paused("shop-helper-calls"), false);
  // Once read, a later hiccup keeps the last answer.
  broken = true;
  live.forget();
  assert.equal(await live.paused("bulk-email"), false);
});
