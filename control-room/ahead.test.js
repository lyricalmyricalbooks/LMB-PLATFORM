import { test } from "node:test";
import assert from "node:assert/strict";
import { comingUp, createAhead, nextTurn } from "./ahead.js";
import { fakePlatformState } from "./fakes.js";
import { HELPER, controlRoomAdmins } from "./controlRoom.js";
import { todaySummary } from "./today.js";
import { buildTodo } from "./todo.js";
import { adminClaims, ADMIN_EMAIL, fakeClock, person } from "../walkthrough/world.js";

const NOW = Date.parse("2026-12-26T15:00:00Z");
const inDays = (n) => new Date(NOW + n * 86_400_000).toISOString();
const row = (shopId, more) => ({ shopId, pressName: shopId, status: "live", ...more });

test("every kind of thing ahead, soonest first; test shops, far-off and past things stay out", () => {
  const items = comingUp({
    nowMs: NOW,
    rows: [
      row("Alder", { billing: { status: "trialing", trialEnd: inDays(3), hasCard: false }, domains: [{ name: "alder.example", expiresAt: inDays(20) }, { name: "alder.shops.example", free: true, expiresAt: inDays(4) }] }),
      row("Birch", { billing: { status: "active", currentPeriodEnd: inDays(9), hasCard: true, seasonPause: { resumeAt: inDays(30) } }, reminder: { on: "2026-12-28", words: "Ask about the fair" } }),
      row("Cedar", { billing: { status: "active", access: "open", cancelAtPeriodEnd: true, currentPeriodEnd: inDays(12) } }),
      row("Dogwood", { billing: { access: "closed", status: "canceled", currentPeriodEnd: inDays(5) }, closing: { stage: "closed", deleteAfter: inDays(40) } }),
      row("Elm", { billing: { status: "trialing", trialEnd: inDays(200) } }),
      row("Test", { testShop: true, billing: { status: "trialing", trialEnd: inDays(2) } }),
    ],
    letters: [{ id: "l1", state: "waiting", subject: "News", when: { day: "2027-01-04", time: "9:00" } }, { id: "l2", state: "draft", when: { day: "2027-01-05" } }],
    people: [{ id: "p1", name: "Radio show", remindOn: "2027-01-02" }, { id: "p2", name: "Nobody yet" }],
    dates: [{ id: "d1", title: "File the HST return", on: "2027-01-31", every: "quarter" }],
  });
  assert.deepEqual(items.map((i) => i.id), ["reminder/Birch", "trial/Alder", "reach/p1", "letter/l1", "bill/Birch", "leaving/Cedar", "address/Alder/alder.example", "back/Birch", "own/d1", "delete/Dogwood"]);
  assert.match(items[1].words, /No card yet/);
});

test("a date that repeats: every month, every three months, every year, and the 31st in short months", () => {
  assert.equal(nextTurn({ on: "2027-01-31", every: "month" }), "2027-02-28");
  assert.equal(nextTurn({ on: "2027-02-28", every: "month", first: "2027-01-31" }), "2027-03-31");
  assert.equal(nextTurn({ on: "2026-11-30", every: "quarter" }), "2027-02-28");
  assert.equal(nextTurn({ on: "2028-02-29", every: "year" }), "2029-02-28");
});

test("your own dates: saved, changed, on Today when their day comes, moved on or gone when done", async () => {
  const clock = fakeClock("2026-12-26T15:00:00Z");
  const ahead = createAhead({ admins: controlRoomAdmins({ PLATFORM_ADMIN_EMAILS: ADMIN_EMAIL }), registry: { listShops: async () => [] }, state: fakePlatformState(), letters: async () => { throw new Error("away"); }, now: clock.date });
  const me = () => adminClaims(clock);
  const { date } = await ahead.save(me(), { title: "  File the   HST return ", on: "2026-12-26", every: "quarter" });
  assert.equal(date.title, "File the HST return");
  const { date: once } = await ahead.save(me(), { title: "Fair", on: "2026-12-25", note: "Bring cards" });
  await ahead.save(me(), { title: "Later", on: "2027-02-01" });
  const due = await ahead.due();
  assert.deepEqual(due.map((d) => d.title), ["File the HST return", "Fair"]);
  const { needs } = todaySummary({ rows: [], settings: {}, ownDates: due, now: clock.date() });
  const todo = buildTodo({ needs, now: clock.date() });
  assert.ok(JSON.stringify(todo).includes(`#ahead/${once.id}`));
  assert.equal((await ahead.done(me(), { id: date.id })).date.on, "2027-03-26");
  assert.equal((await ahead.done(me(), { id: once.id })).date, null);
  assert.deepEqual(await ahead.due(), []);
  const list = await ahead.list(me());
  assert.deepEqual([list.items.map((i) => i.title), list.missing], [["Later", "File the HST return"], ["your emails"]]);
  for (const bad of [{ title: "", on: "2027-01-01" }, { title: "x", on: "2027-02-30" }, { title: "x", on: "2027-01-01", every: "week" }]) await assert.rejects(ahead.save(me(), bad), { status: 400 });
  await assert.rejects(ahead.done(me(), { id: "gone" }), { status: 404 });
  await assert.rejects(ahead.list(person("uid-lou", "lou@example.com", "Lou")), (e) => [401, 403].includes(e.status));
});

test("changing the words of a date on the 31st, while it stands on 28 February, keeps it on the 31st after", async () => {
  const clock = fakeClock("2027-01-31T15:00:00Z");
  const ahead = createAhead({ admins: controlRoomAdmins({ PLATFORM_ADMIN_EMAILS: ADMIN_EMAIL }), registry: { listShops: async () => [] }, state: fakePlatformState(), now: clock.date });
  const me = () => adminClaims(clock);
  const { date } = await ahead.save(me(), { title: "Tax", on: "2027-01-31", every: "month" });
  const { date: feb } = await ahead.done(me(), { id: date.id });
  assert.equal(feb.on, "2027-02-28");
  await ahead.save(me(), { id: feb.id, title: "Tax return", on: feb.on, every: feb.every });
  assert.equal((await ahead.done(me(), { id: feb.id })).date.on, "2027-03-31");
  // A new day picked is the new day.
  await ahead.save(me(), { id: feb.id, title: "Tax return", on: "2027-04-15", every: "month" });
  assert.equal((await ahead.done(me(), { id: feb.id })).date.on, "2027-05-15");
});

test("something with no day stands on Today's list until it's done, and can be given a day later", async () => {
  const clock = fakeClock("2026-12-26T15:00:00Z");
  const ahead = createAhead({ admins: controlRoomAdmins({ PLATFORM_ADMIN_EMAILS: ADMIN_EMAIL }), registry: { listShops: async () => [] }, state: fakePlatformState(), now: clock.date });
  const me = () => adminClaims(clock);
  const { date } = await ahead.save(me(), { title: "Call the printer", on: "" });
  assert.deepEqual((await ahead.due()).map((d) => [d.title, d.on]), [["Call the printer", ""]]);
  const list = await ahead.list(me());
  assert.deepEqual([list.items.some((i) => i.own === date.id), list.dates.length], [false, 1]);
  await assert.rejects(ahead.save(me(), { title: "Tax", on: "", every: "month" }), { status: 400 });
  await ahead.save(me(), { id: date.id, title: "Call the printer", on: "2027-01-20" });
  assert.deepEqual(await ahead.due(), []);
  const { date: again } = await ahead.save(me(), { title: "Tidy up", on: "" });
  await ahead.done(me(), { id: again.id });
  assert.deepEqual((await ahead.list(me())).dates.map((d) => d.title), ["Call the printer"]);
});

test("a privacy request says whose it is to an owner of Colophon, and never to a helper", async () => {
  const clock = fakeClock("2026-12-26T15:00:00Z");
  const ahead = createAhead({ admins: controlRoomAdmins({ PLATFORM_ADMIN_EMAILS: ADMIN_EMAIL }), registry: { listShops: async () => [] }, state: fakePlatformState(), privacy: async () => [{ id: "r1", on: "2027-01-04", what: "copy", who: "Wes" }], now: clock.date });
  const titleFor = async (claims) => (await ahead.list(claims)).items[0].title;
  assert.equal(await titleFor(adminClaims(clock)), "Answer a privacy request from Wes");
  assert.equal(await titleFor({ ...adminClaims(clock), [HELPER]: "super-admin" }), "Answer a privacy request from Wes");
  for (const role of ["support", "billing", "viewer"]) assert.ok(!JSON.stringify(await ahead.list({ ...adminClaims(clock), [HELPER]: role })).includes("Wes"), role);
});
