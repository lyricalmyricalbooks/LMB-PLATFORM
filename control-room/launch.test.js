// The Launch page's words: what is ready, and what each walkthrough step still waits for.
import { test } from "node:test";
import assert from "node:assert/strict";
import { JOURNEYS, journeyReport, WALK_STORE, googleSteps, launchChecks, launchSteps, launchSummary, readTicks, saveTicks, walkSteps } from "./launch.js";

const keys = (ready) => ["stripe", "connect-events", "billing-events", "email"].map((id) => ({ id, label: id, ready: ready.includes(id) }));
const launch = (over = {}) => ({ platformUrl: "https://platform.example", signupOpen: false, invites: true, shopMaking: true, keys: keys([]), ...over });

test("public readiness requires production checks, evidence, every test shop and public signup", () => {
  const all = launch({ keys: keys(["stripe", "connect-events", "billing-events", "email"]), signupOpen: true,
    mode: "live", livePayments: true, servicesOpen: true, countries: ["CA", "US"],
    journeys: Object.fromEntries(JOURNEYS.map(({ id }) => [id, { testers: 1, independent: 1, withinHour: 1 }])),
    reviews: Object.fromEntries(["transactions", "journeys", "recovery", "reviews", "monitoring", "owner"].map(id => [id, { reference: "review" }])) });
  const tests = ["books", "goods"].map(shopId => ({ shopId, status: "live", checkout: { ready: true, version: "v1", verifiedAt: "2026-12-12T00:00:00Z" } }));
  assert.equal(launchSummary(all, tests).missing, 0);
  for (const change of [{ signupOpen: false, invites: true }, { shopMaking: false }, { servicesOpen: false },
    { mode: "test" }, { livePayments: false }, { countries: ["CA"] }, { reviews: {} }]) {
    assert.ok(launchSummary({ ...all, ...change }, tests).missing > 0);
  }
  assert.equal(launchChecks(launch(), tests).find(c => c.id === "signup").ready, false);
  assert.equal(launchSummary(all, []).missing, 2);
  assert.equal(launchSummary(all, [...tests, { status: "creating" }]).missing, 2);
  assert.equal(launchSummary(all, [...tests, { status: "live", checkout: { ready: true, version: "v2" } }]).missing, 1);
  const pending = launchChecks(all, [...tests, { shopId: "studio", status: "live", checkout: { ready: false, action: "Connect checkout." } }]);
  assert.deepEqual(pending.filter(row => !row.ready).map(row => row.id), ["test-purchase"]);
  assert.match(pending.find(row => row.id === "test-purchase").action, /studio.*Connect checkout/);
  assert.match(launchChecks(all, tests).find(row => row.id === "test-purchase").proof, /books.*v1.*goods/);
});

test("each walkthrough step names only what it still waits for", () => {
  const needs = (l) => Object.fromEntries(walkSteps(l).map((s) => [s.id, s.needs]));
  const bare = needs(launch({ shopMaking: false }));
  assert.deepEqual(bare.join, ["Send email from your Google Workspace", "an invite for your test address (Sign-ups)", "the platform's Google access, so it can make a store"]);
  assert.deepEqual(bare.billing, ["Add your Stripe test key", "Let Stripe tell Colophon about plan payments"]);
  assert.deepEqual(bare.cards, ["Add your Stripe test key", "Let Stripe tell Colophon about shops' sales"]);
  const ready = needs(launch({ signupOpen: true, keys: keys(["stripe", "connect-events", "billing-events", "email"]) }));
  assert.ok(Object.values(ready).every((n) => n.length === 0));
  const steps = walkSteps(launch());
  assert.equal(steps[0].href, "https://platform.example/");
  assert.equal(steps.find((s) => s.id === "join").href, "https://platform.example/join/");
  assert.equal(new Set(steps.map((s) => s.id)).size, steps.length);
});

test("opening a shop's admin is an extra step with the exact boxes to fill in, green once Google says so", () => {
  const key = { id: "open-shops", label: "Open", optional: true, ready: false, project: "made-up-shops", secret: null };
  const { extras, required } = launchSteps(launch({ keys: [...keys(["stripe"]), key] }), []);
  const step = extras.find((s) => s.id === "open-shops");
  assert.deepEqual(step.how.filter((h) => h.copy).map((h) => h.copy), ["made-up-shops", "13"]);
  assert.match(step.action.href, /shared-system\.yml$/);
  assert.ok(!required.some((s) => s.id === "open-shops"), "never something that holds the launch up");
});

test("ticks survive a reload, and a blocked or broken store reads as none", () => {
  const box = new Map();
  const storage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) };
  saveTicks(storage, new Set(["front", "join"]));
  assert.deepEqual([...readTicks(storage)], ["front", "join"]);
  box.set(WALK_STORE, "{not json");
  assert.equal(readTicks(storage).size, 0);
  const blocked = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
  assert.equal(readTicks(blocked).size, 0);
  assert.doesNotThrow(() => saveTicks(blocked, new Set(["front"])));
  assert.equal(readTicks(null).size, 0);
});

test("the to-do list: the first unfinished step is next, every step has plain words and one button", () => {
  const withSecrets = launch({ project: "p", keys: keys(["stripe"]).map((k) => ({ ...k, secret: `${k.id}-secret`, events: k.id.endsWith("events") ? "https://platform.example/e" : null, getIt: "https://x.example" })) });
  const { required, next } = launchSteps(withSecrets, [{ status: "live" }]);
  assert.equal(next.id, "connect-events");
  assert.deepEqual(required.map((s) => s.done), [true, false, false, false, true, false]);
  for (const step of required) {
    assert.doesNotMatch(`${step.title} ${step.why}`, /secret|webhook|_[A-Z]|setting:/i, step.id);
    if (!step.signup) assert.ok(step.action?.href, step.id);
  }
  assert.ok(next.how.some((line) => line.copy === "https://platform.example/e"));
  assert.equal(launchSteps(launch({ keys: keys(["stripe", "connect-events", "billing-events", "email"]), signupOpen: true }), [{ status: "live" }]).next, null);
  const google = googleSteps({ items: [{ id: "a", done: false, title: "T", words: "W", setting: 'X: "yes"', href: "https://g.example" }] });
  assert.equal(google[0].how[0].copy, 'X: "yes"');
  assert.deepEqual(googleSteps(null), []);
});

test("coverage needs every cohort and applies both targets to people, not averages of percentages", () => {
  assert.equal(new Set(JOURNEYS.map(row => row.id)).size, 12);
  const journeys = Object.fromEntries(JOURNEYS.map(({ id }) => [id, { testers: 1, independent: 1, withinHour: 1 }]));
  const group = journeys["retail-US-fr-CA"] = { testers: 9, independent: 7, withinHour: 5 };
  assert.equal(journeyReport({ journeys }).ready, true);
  group.independent--;
  assert.equal(journeyReport({ journeys }).ready, false);
  group.independent++;
  group.withinHour--;
  assert.equal(journeyReport({ journeys }).ready, false);
  group.withinHour = 9;
  delete journeys["books-CA-en"];
  assert.equal(journeyReport({ journeys }).ready, false);
});
