// The 30-day strips behind the scenes (thirtyDays.js): what counts as trouble, one small record a day, honest gaps.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fakePlatformState } from "./fakes.js";
import { DAYS_KEPT, THIRTY_DAYS, createThirtyDays, recordDay, runningView, troubleNow } from "./thirtyDays.js";

const NOW = new Date("2026-12-22T15:00:00Z");
const shop = (shopId, checks = {}, more = {}) => ({ shopId, pressName: shopId, status: "live", health: { checkedAt: NOW.toISOString(), checks: { pages: { ok: true }, checkout: { ok: true }, backup: { ok: true }, ...checks } }, ...more });
const job = (name, more = {}) => ({ name, lastRun: { ok: true }, late: false, never: false, ...more });

test("trouble is a page that's down, a checkout, a stopped newsletter, a stale copy or a late job; never a test or closed shop", () => {
  const rows = [
    shop("moth", { pages: { ok: false } }), shop("wasp", { checkout: { ok: false } }), shop("kestrel", { backup: { ok: false } }), shop("fern", {}, { newsletterPaused: { at: "x" } }),
    shop("own", {}, { domains: [{ name: "own.example", brokeAt: "x" }], mainDomain: "own.example" }),
    shop("tester", { pages: { ok: false } }, { testShop: true }), shop("shut", { pages: { ok: false } }, { closure: { at: "x" } }),
  ];
  assert.deepEqual(troubleNow({ rows, jobs: [job("a"), job("b", { late: true }), job("c", { never: true, lastRun: null, late: true })] }), {
    websites: ["moth", "own"], checkout: ["wasp"], emails: ["fern"], backups: ["kestrel"], jobs: ["b"],
  });
  assert.equal("jobs" in troubleNow({ rows }), false, "jobs that couldn't be read are not called fine");
});

test("a day keeps the trouble it had after it's fixed, and is only written when there's news", async () => {
  const state = fakePlatformState();
  assert.equal((await recordDay({ rows: [shop("moth", { pages: { ok: false } })], jobs: [job("a")], state, now: NOW })).written, true);
  assert.equal((await recordDay({ rows: [shop("moth")], jobs: [job("a")], state, now: NOW })).written, false, "fixed: nothing new to say");
  const { day } = await recordDay({ rows: [shop("moth"), shop("wasp", { pages: { ok: false } })], state, now: NOW });
  assert.deepEqual(state.docs.get(THIRTY_DAYS).days[day].websites, ["moth", "wasp"]);
  assert.deepEqual(state.docs.get(THIRTY_DAYS).days[day].jobs, [], "what was read earlier today stays");
});

test("only the last thirty days are kept", async () => {
  const state = fakePlatformState();
  for (let i = 40; i >= 0; i -= 1) await recordDay({ rows: [shop("moth")], jobs: [], state, now: new Date(NOW.getTime() - i * 86_400_000) });
  assert.equal(Object.keys(state.docs.get(THIRTY_DAYS).days).length, DAYS_KEPT);
});

test("the strips: thirty squares each, a missing day is 'not looked at', and today shows trouble before it's written down", () => {
  const saved = { "2026-12-20": { websites: ["moth"], checkout: [], emails: [], backups: [], jobs: [] } };
  const view = runningView({ rows: [shop("moth"), shop("wasp", { pages: { ok: false } })], jobs: [job("a")], emails: { sent: 1204 }, saved, now: NOW });
  const [websites, checkout, emails] = view.strips;
  assert.ok(view.strips.every((s) => s.days.length === DAYS_KEPT));
  assert.deepEqual(websites.days.slice(-3).map((d) => d.state), ["bad", "none", "bad"]);
  assert.deepEqual([websites.words, websites.level], ["wasp is down", "bad"]);
  assert.deepEqual([checkout.words, checkout.level, checkout.days.at(-1).state], ["Open right now", "good", "good"]);
  assert.equal(emails.words, "1,204 sent this week");
  assert.equal(view.line, "One website is down. The rest is running.");
});

test("before the first check nothing is called fine, and all well says so in one line", () => {
  const fresh = runningView({ rows: [{ shopId: "moth", status: "live" }], now: NOW });
  assert.equal(fresh.line, "The first check hasn’t run yet.");
  assert.deepEqual(fresh.strips.filter((s) => s.id !== "emails").map((s) => s.level), ["none", "none", "none", "none"]);
  assert.equal(runningView({ rows: [shop("moth")], jobs: [job("a")], now: NOW }).line, "Everything is running.");
});

test("only a platform admin reads it, and jobs or emails that can't be read never break the page", async () => {
  const desk = createThirtyDays({ admins: ["admin@example.com"], registry: { listShops: async () => [shop("moth")] }, platformState: fakePlatformState(), now: () => NOW,
    jobs: { jobsStatus: async () => { throw new Error("offline"); } }, delivery: async () => { throw new Error("offline"); } });
  await assert.rejects(desk.view({ uid: "x", email: "someone@example.com", email_verified: true }), { status: 403 });
  const view = await desk.view({ uid: "a", email: "admin@example.com", email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: Math.floor(NOW.getTime() / 1000) });
  assert.equal(view.strips.at(-1).words, "Couldn’t be read");
});
