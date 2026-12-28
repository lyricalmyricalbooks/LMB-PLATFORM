import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DEFAULT_STEPS, TIPS, TIP_DAYS, createTrialTips, dueTip, offToken, trialStart } from "./index.js";
import { fakeGuide, fakePlatformEmail, fakeTipStore } from "./fakes.js";
import { fakeAuditLog, fakeRegistry } from "../../setup/fakes.js";
import { platformSettings } from "../settings.js";
import { START_NUDGE_WORDS } from "./startNudges.js";

const SECRET = "a-test-secret-of-enough-length";
const START = "2026-11-01T09:00:00.000Z";
const at = (day, hour = 9) => new Date(Date.parse(START) + day * 86_400_000 + (hour - 9) * 3_600_000);
const ALL = ["logo", "look", "add-books", "shipping", "payments", "address", "practice", "open"];

// `env` sets the platform settings (START_NUDGES); `start` adds to the shop's firstWeek/start document (its run's markers).
function world({ progress = { steps: ALL, done: [] }, row = {}, guideDoc, env = {}, start = {}, live = null } = {}) {
  const registry = fakeRegistry();
  const shop = { shopId: "moth-press", pressName: "Moth Press", ownerEmail: "owner@example.com", status: "ready", createdAt: START, billing: { status: "trialing", access: "open" }, ...row };
  registry.shops.set(shop.shopId, shop);
  registry.profiles.set(shop.shopId, { siteUrl: "https://moth-press.web.app", apps: { shop: true, stockroom: false } });
  const auditLog = fakeAuditLog();
  const guide = fakeGuide({ "moth-press": guideDoc === undefined ? { sellingToday: "starting", progress, ...start } : guideDoc });
  // The setup tips' own tests run with the nudges held; the nudge tests below name their mode.
  const cfg = platformSettings({ START_NUDGES: "hold", ...env });
  const email = fakePlatformEmail(cfg);
  const store = fakeTipStore();
  let clock = at(0);
  const tips = createTrialTips({ registry, auditLog, guide, email, store, settings: cfg, live, secret: SECRET, now: () => clock });
  const runOn = async (day, hour) => { clock = at(day, hour); return tips.run(); };
  return { registry, auditLog, guide, email, store, tips, runOn };
}

test("days 2, 4, 7, 21 and 60, one tip each, for the next step not done", async () => {
  assert.deepEqual(TIP_DAYS, [2, 4, 7, 21, 60]);
  const w = world();
  for (let day = 0; day <= 70; day++) await w.runOn(day);
  assert.deepEqual(w.email.sent.map((m) => m.idempotencyKey.match(/day-(\d+)/)[1]).map(Number), [2, 4, 7, 21, 60]);
  assert.deepEqual(w.email.sent.map((m) => m.data.subject), [TIPS.logo, TIPS.look, TIPS["add-books"], TIPS.shipping, TIPS.payments].map((t) => t.subject));
  const first = w.email.sent[0];
  assert.equal(first.to, "owner@example.com");
  assert.equal(first.kind, "trial-tip");
  assert.match(first.parts.subject, /^Moth Press: Put your logo/);
  assert.match(first.parts.html, /https:\/\/moth-press\.web\.app\/admin#designer/);
  assert.match(first.parts.text, /Turn them off here: https:\/\/platform\.example\/tips\/off\?shop=moth-press&sig=/);
  // Recorded in the registry and the shop's audit log.
  assert.equal(w.registry.events.get("moth-press").get("trial-tip-day-2").step, "logo");
  assert.equal(w.auditLog.entries.get("moth-press").get("trial-tip-day-60").step, "payments");
});

test("a done step is skipped, and nothing goes once every step is done", async () => {
  const w = world({ progress: { steps: ALL, done: ["logo", "look"] } });
  await w.runOn(2);
  assert.equal(w.email.sent[0].data.subject, TIPS["add-books"].subject);
  w.guide.docs.set("moth-press", { progress: { steps: ALL, done: ALL } });
  const { sent, skipped } = await w.runOn(4);
  assert.equal(sent.length, 0);
  assert.equal(skipped[0].why, "all-done");
});

test("never twice: a re-run the same day, or the next, sends nothing new", async () => {
  const w = world();
  await w.runOn(2);
  await w.runOn(2, 15);
  await w.runOn(3);
  assert.equal(w.email.sent.length, 1);
  assert.equal(dueTip({ day: 2, progress: { steps: ALL, done: [] }, record: { sent: { 2: { step: "logo" } } }, now: at(2) }).why, "already-sent");
});

test("at most one email every two days; a missed run sends the next day, never later", async () => {
  // The day-2 tip went late (day 3), so day 4 is too soon and day 5 sends day 4's tip.
  const w = world();
  await w.runOn(3);
  assert.equal(w.email.sent.length, 1);
  assert.deepEqual((await w.runOn(4)).skipped[0].why, "too-soon");
  await w.runOn(5);
  assert.equal(w.email.sent.length, 2);
  assert.match(w.email.sent[1].idempotencyKey, /day-4$/);
  // A shop first seen on day 9 gets no day-7 tip.
  const late = world();
  assert.equal((await late.runOn(9)).skipped[0].why, "not-a-tip-day");
  assert.equal(late.email.sent.length, 0);
});

test("turned-off tips stop; the off link must be the platform's own; billing emails never pass through here", async () => {
  const w = world();
  assert.deepEqual(await w.tips.turnOff("moth-press", "forged"), { ok: false });
  assert.equal((await w.tips.handleOff(`/tips/off?shop=moth-press&sig=${offToken("another-secret-entirely", "moth-press")}`)).status, 400);
  const page = await w.tips.handleOff(`/tips/off?shop=moth-press&sig=${offToken(SECRET, "moth-press")}`);
  assert.equal(page.status, 200);
  assert.match(page.html, /plan and payments still come/);
  assert.ok([...w.registry.events.get("moth-press").keys()].some((k) => k.startsWith("trial-tips-off-")));
  for (const day of TIP_DAYS) await w.runOn(day);
  assert.equal(w.email.sent.length, 0);
  // The sweep sends only setup tips (Get started nudges go out under the same email kind); the billing emails
  // (trial-ending, card-needed…) are sent by services/billing. Audit kinds such as "start-nudge" are not emails.
  const source = readFileSync(new URL("./index.js", import.meta.url), "utf8");
  assert.deepEqual([...new Set([...source.matchAll(/sendPlatform\(\{\s*kind: "([a-z-]+)"/g)].map((m) => m[1]))], ["trial-tip"]);
});

test("an owner who never opened the admin gets the general order; a stockroom-only or test shop and a closed one get none", async () => {
  const fresh = world({ guideDoc: { sellingToday: null } });
  await fresh.runOn(2);
  assert.equal(fresh.email.sent[0].data.subject, TIPS[DEFAULT_STEPS[0]].subject);
  for (const [why, opts] of [
    ["no-guide", { guideDoc: null }],
    ["not-a-trial-shop", { row: { testShop: true } }],
    ["not-a-trial-shop", { row: { status: "closed" } }],
    ["not-a-trial-shop", { row: { closure: { by: "admin@example.com", reason: "abuse", at: "2026-11-01T00:00:00Z" } } }],
    ["paused", { row: { billing: { status: "paused", access: "paused" } } }],
  ]) {
    const w = world(opts);
    const { skipped } = await w.runOn(2);
    assert.equal(skipped[0].why, why);
    assert.equal(w.email.sent.length, 0);
  }
});

test("the trial starts at the first trial end minus the trial's length, else when the shop was made", () => {
  assert.equal(trialStart({ billing: { trialEnd: "2026-11-15T09:00:00.000Z" } }, 14), "2026-11-01T09:00:00.000Z");
  assert.equal(trialStart({ createdAt: START }, 14), START);
  // A campaign's 60 days, or a trial made longer: day 1 is still the day after the shop was made.
  assert.equal(trialStart({ billing: { trialStart: "2026-11-01T09:00:00.000Z", trialEnd: "2026-12-31T09:00:00.000Z" } }, 14), "2026-11-01T09:00:00.000Z");
  assert.throws(() => createTrialTips({ secret: "short" }), /signing secret/);
});

test("every step of the shop's setup guide has a tip, in plain words naming no rival", () => {
  const source = readFileSync(new URL("../../apps/shop/src/app/admin/firstWeek.ts", import.meta.url), "utf8");
  const steps = [...source.match(/export type StepId =([^;]+);/)[1].matchAll(/"([a-z-]+)"/g)].map((m) => m[1]);
  assert.deepEqual(Object.keys(TIPS).sort(), [...steps].sort());
  const words = JSON.stringify(TIPS).toLowerCase();
  for (const bad of ["shopify", "big cartel", "squarespace", "etsy", "wix", "woocommerce", "firebase", "api", "webhook", "dns", "deploy", "secret"]) {
    assert.ok(!new RegExp(`\\b${bad}\\b`).test(words), bad);
  }
});

// Get started nudges (plan 17.14; one a day at most while not open since the sign-up plan's move 5).
const STARTED = { welcome: { at: "t", firstRun: true } };
const keysSent = (w) => w.email.sent.map((m) => m.idempotencyKey);

test("the nudges are on by default, in place of the setup tips: one email a day at most", () => {
  assert.equal(platformSettings({}).startNudges, "instead");
});

test("hold sends no Get started nudge: the setup tips go out exactly as before", async () => {
  const w = world({ env: { START_NUDGES: "hold" }, start: STARTED });
  for (let day = 0; day <= 8; day++) await w.runOn(day);
  assert.deepEqual(keysSent(w), ["trial-tip-moth-press-day-2", "trial-tip-moth-press-day-4", "trial-tip-moth-press-day-7"]);
});

test("instead: day 1 names the next step and how close the press is, and each later stage gets its own day", async () => {
  const w = world({ env: { START_NUDGES: "instead" }, start: STARTED });
  await w.runOn(1);
  assert.deepEqual(keysSent(w), ["start-nudge-moth-press-bring"]);
  assert.equal(w.email.sent[0].data.subject, "2 steps from open. Next: add your first book");
  assert.equal(w.email.sent[0].data.link, "https://moth-press.web.app/admin#overview");
  assert.equal(w.registry.events.get("moth-press").get("start-nudge-bring").step, "bring");
  // Still stuck on the same step: no repeat, and day 2's setup tip goes out on its own day.
  await w.runOn(2);
  assert.deepEqual(keysSent(w), ["start-nudge-moth-press-bring", "trial-tip-moth-press-day-2"]);
  // The press adds a book: day 3 names the next step.
  w.guide.docs.set("moth-press", { ...w.guide.docs.get("moth-press"), bring: { at: "t" } });
  await w.runOn(3);
  assert.equal(keysSent(w)[2], "start-nudge-moth-press-final");
});

test("instead: a nudge on a tip day takes that day's slot, so the press gets one email that day", async () => {
  const w = world({ env: { START_NUDGES: "instead" }, start: STARTED });
  await w.runOn(2);
  assert.deepEqual(keysSent(w), ["start-nudge-moth-press-bring"]);
});

test("beside: the nudge goes with that day's setup tip, and is never sent twice", async () => {
  const w = world({ env: { START_NUDGES: "beside" }, start: STARTED });
  await w.runOn(2);
  assert.deepEqual(keysSent(w), ["start-nudge-moth-press-bring", "trial-tip-moth-press-day-2"]);
  await w.runOn(3);
  assert.equal(w.email.sent.length, 2);
});

test("an open shop and a finished run get no nudge", async () => {
  const open = world({ env: { START_NUDGES: "instead" }, start: { ...STARTED, finalCheck: { at: "t", opened: true } } });
  for (let day = 1; day <= 10; day++) await open.runOn(day);
  assert.ok(!keysSent(open).some((k) => k.startsWith("start-nudge")));
});

test("turned-off tips stop the Get started nudges as well", async () => {
  const w = world({ env: { START_NUDGES: "instead" }, start: STARTED });
  await w.store.set("moth-press", { off: true, offAt: "t" });
  for (const day of [1, 2, 3, 4, 5]) await w.runOn(day);
  assert.equal(w.email.sent.length, 0);
});

test("a shop with no owner email is skipped with its reason, and sends nothing", async () => {
  const w = world({ env: { START_NUDGES: "instead" }, start: STARTED, row: { ownerEmail: "" } });
  const { skipped } = await w.runOn(1);
  assert.ok(skipped.some((s) => s.why === "no-shop-admin" && s.nudge === "bring"));
  assert.equal(w.email.sent.length, 0);
});

test("a finished run gets no nudge, and a bad START_NUDGES value is refused when the settings are read", async () => {
  const done = { ...STARTED, bring: { at: "t" }, finalCheck: { at: "t", opened: true } };
  const w = world({ env: { START_NUDGES: "instead" }, start: done });
  for (let day = 1; day <= 4; day++) await w.runOn(day);
  assert.ok(!keysSent(w).some((k) => k.startsWith("start-nudge")));
  assert.throws(() => platformSettings({ START_NUDGES: "maybe" }), /START_NUDGES must be one of hold, beside, instead/);
});

test("a shop that sells no books gets its tips and nudges in its own words; a books shop's are unchanged (plan 12.18)", async () => {
  const { TIPS, tipWords, nudgeWords } = await import("./index.js");
  const { START_NUDGE_WORDS } = await import("./startNudges.js");
  for (const sells of [null, "books", "zines"]) {
    assert.equal(tipWords("add-books", sells), TIPS["add-books"]);
    assert.equal(nudgeWords("payments", sells), START_NUDGE_WORDS.payments);
  }
  const bookWords = /\b(books?|presses|press's|your press|copies|editions?)\b/i;
  for (const step of Object.keys(TIPS)) {
    const tip = tipWords(step, "clothing");
    for (const text of [tip.subject, ...tip.paragraphs, tip.action]) assert.doesNotMatch(text, bookWords, `${step}: ${text}`);
  }
  for (const stage of Object.keys(START_NUDGE_WORDS)) {
    const nudge = nudgeWords(stage, "jewelry");
    for (const text of [nudge.subject, ...nudge.paragraphs, nudge.action]) assert.doesNotMatch(text, bookWords, `${stage}: ${text}`);
  }
  assert.equal(tipWords("look", "clothing").subject, "Make your shop look like yours");
  // The web address tip names the shop's free address when it has one.
  assert.match(tipWords("address", "books", { freeAddress: "moth-press.shops.example" }).paragraphs[0], /free address is moth-press\.shops\.example\. Share it/);
  assert.equal(tipWords("address", "books"), TIPS.address);
  assert.equal(tipWords("add-books", "clothing").subject, "Add your first product");
});

test("the tips count days by the free trial length the control room set", async () => {
  // A 30-day trial set in the control room: the plan's trial ends on day 30, so day 2 is still day 2.
  const row = { billing: { status: "trialing", access: "open", trialEnd: at(30).toISOString() } };
  const w = world({ row, live: async () => ({ trialDays: 30 }) });
  for (let day = 0; day <= 3; day++) await w.runOn(day);
  assert.deepEqual(w.email.sent.map((m) => m.idempotencyKey.match(/day-(\d+)/)[1]).map(Number), [2]);
  // The settings can't be read: the server's own length stands and the run still finishes.
  const quiet = world({ live: async () => { throw new Error("no answer"); } });
  for (let day = 0; day <= 3; day++) await quiet.runOn(day);
  assert.equal(quiet.email.sent.length, 1);
});
