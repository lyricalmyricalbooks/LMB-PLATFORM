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
    websites: ["moth", "own"], checkout: ["wasp"], emails: ["fern"], backups: ["kestrel"], addresses: ["own"], jobs: ["b"],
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
  assert.deepEqual(fresh.strips.filter((s) => s.id !== "emails").map((s) => s.level), ["none", "none", "none", "none", "none", "none", "none"]);
  assert.equal(runningView({ rows: [shop("moth")], jobs: [job("a")], now: NOW }).line, "Everything is running.");
});

test("only a platform admin reads it, and jobs or emails that can't be read never break the page", async () => {
  const desk = createThirtyDays({ admins: ["admin@example.com"], registry: { listShops: async () => [shop("moth")] }, platformState: fakePlatformState(), now: () => NOW,
    jobs: { jobsStatus: async () => { throw new Error("offline"); } }, delivery: async () => { throw new Error("offline"); } });
  await assert.rejects(desk.view({ uid: "x", email: "someone@example.com", email_verified: true }), { status: 403 });
  const view = await desk.view({ uid: "a", email: "admin@example.com", email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: Math.floor(NOW.getTime() / 1000) });
  assert.deepEqual(["jobs", "errors", "making"].map((id) => view.strips.find((s) => s.id === id).words), ["Couldn’t be read", "Couldn’t be read", "Couldn’t be read"]);
});

test("web addresses, errors and new shops: one broken address is one thing to look at, not two", () => {
  const saved = { "2026-12-19": { websites: [], jobs: ["shop-maker"] }, "2026-12-20": { websites: [], jobs: ["search-watch"], addresses: ["own"] } };
  const own = (id, more = {}) => shop(id, {}, { domains: [{ name: `${id}.example`, ...more }], mainDomain: `${id}.example` });
  const errors = [{ id: "e1", days: { "2026-12-20": 5, "2026-12-22": 1 } }, { id: "e2", days: { "2026-12-22": 1 } }];
  const view = runningView({ rows: [own("own", { brokeAt: "x" }), own("moth")], jobs: [job("a")], errors, opening: { healthy: true, stuckSignups: [] }, saved, now: NOW });
  const tile = Object.fromEntries(view.strips.map((s) => [s.id, s]));
  assert.deepEqual([tile.websites.words, tile.websites.go, tile.websites.level], ["own is down", "shop/own", "bad"]);
  assert.deepEqual([tile.addresses.words, tile.addresses.level, tile.addresses.days.slice(-4).map((d) => d.state)], ["All but one open", "warn", ["none", "bad", "none", "bad"]]);
  assert.deepEqual([tile.errors.words, tile.errors.level, tile.errors.days.slice(-4).map((d) => d.state)], ["2 today, all small", "good", ["none", "bad", "good", "good"]]);
  assert.deepEqual([tile.making.words, tile.making.level, tile.making.days.slice(-4).map((d) => d.state)], ["Can be made right now", "good", ["bad", "good", "none", "good"]]);
  assert.equal(view.line, "One web address is down. The rest is running.");
  const bad = runningView({ rows: [shop("moth")], jobs: [job("a")], errors: [{ id: "e1", days: { "2026-12-22": 4 } }], opening: { healthy: false, stuckSignups: [{ shopId: "x" }] }, now: NOW });
  assert.deepEqual(bad.strips.filter((s) => s.level === "bad").map((s) => s.words), ["1 keeps happening today", "1 sign-up is stuck"]);
  assert.equal(bad.line, "2 things need a look. The rest is running.");
  const off = runningView({ rows: [shop("moth")], opening: { healthy: false, stuckSignups: [] }, now: NOW }).strips.at(-1);
  assert.deepEqual([off.words, off.level, off.days.at(-1).state], ["Not switched on yet", "none", "none"], "switched off is a choice, not trouble");
});

test("a day a sign-up got stuck stays red after it's fixed, and errors sit on the day they happened late in the evening too", async () => {
  const state = fakePlatformState();
  await recordDay({ rows: [shop("moth")], jobs: [job("shop-maker")], stuck: [{ shopId: "fern" }], state, now: NOW });
  await recordDay({ rows: [shop("moth")], jobs: [job("shop-maker")], stuck: [], state, now: NOW });
  const { days: saved } = state.docs.get(THIRTY_DAYS);
  const making = runningView({ rows: [shop("moth")], jobs: [job("shop-maker")], opening: { healthy: true, stuckSignups: [] }, saved, now: NOW }).strips.at(-1);
  assert.deepEqual([making.level, making.days.at(-1).state, making.days.at(-1).who], ["good", "bad", "1 sign-up got stuck"]);
  // 9 PM in Toronto on the 28th is already the 29th by the errors' book.
  const errors = [{ id: "e1", days: { "2026-12-26": 1, "2026-12-28": 4 } }];
  const late = runningView({ rows: [shop("moth")], errors, now: new Date("2026-12-29T02:00:00Z") }).strips.find((s) => s.id === "errors");
  assert.deepEqual(late.days.slice(-3).map((d) => [d.day, d.state]), [["2026-12-26", "good"], ["2026-12-27", "good"], ["2026-12-28", "bad"]]);
});

test("emails are never green while sending isn't switched on, and the tile leads to the step that switches it on", () => {
  const emailsOf = (more) => runningView({ rows: [shop("moth")], jobs: [job("a")], emails: { sent: 0 }, now: NOW, ...more }).strips.find((s) => s.id === "emails");
  const off = emailsOf({ sending: false });
  assert.deepEqual([off.words, off.level, off.go, off.days.at(-1).state], ["Not switched on yet", "warn", "email-setup", "none"]);
  assert.deepEqual([emailsOf({}).words, emailsOf({}).level], ["0 sent this week", "good"]);
  assert.equal(runningView({ rows: [shop("moth")], jobs: [job("a")], sending: false, now: NOW }).line, "Everything is running, but emails aren’t switched on yet.");
});
