// Shops › This morning: what a shop's line says, when a shop counts as quiet, which emails are stuck, and that "Send them
// again" makes only those due, for the shop's own queue to send.
import { test } from "node:test";
import assert from "node:assert/strict";
import { MORNING_RECORD, createMorning, goneQuiet, isStuck, morningRoutes, stuckOf, troublesOf, usualGap } from "./morning.js";
import { fakePlatformState } from "./fakes.js";
import { fakeShopData } from "../accounts/fakes.js";
import { morningLine, renderMorning, sinceWords, usualWords } from "./ui/morningUi.js";

const NOW = Date.parse("2026-12-23T11:00:00Z");
const ago = (days) => new Date(NOW - days * 86_400_000).toISOString();
const ADMIN = { uid: "a", email: "admin@example.com", email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: Math.floor(NOW / 1000) };
const soldOn = (...days) => ({ at: ago(0.5), days: Object.fromEntries(days.map((d) => [ago(d).slice(0, 10), { orders: 1, cents: 100 }])), fair: {} });
const live = (shopId, more = {}) => ({ shopId, pressName: shopId, status: "live", plan: "both", billing: { access: "open" }, health: { checks: { backup: { ok: true, memo: { shopAt: ago(0.2), stockroomAt: ago(0.2) } } } }, ...more });

function world(rows) {
  const data = fakeShopData();
  const state = fakePlatformState();
  const log = [];
  const desk = createMorning({ admins: ["admin@example.com"], registry: { listShops: async () => rows, getShop: async (id) => rows.find((r) => r.shopId === id) ?? null }, shopData: data, state, activity: { record: async (e) => void log.push(e) }, now: () => new Date(NOW) });
  return { data, state, desk, log };
}

test("a shop is quiet only once it is well past its own usual gap", () => {
  const usual = usualGap({ sales: soldOn(9, 10, 12, 13, 15, 16, 18) });
  assert.equal(usual, 1.5);
  assert.equal(usualGap({ sales: soldOn(1, 2, 3) }), null, "a new shop has no usual yet");
  assert.equal(goneQuiet({ lastSale: ago(9), usual }, NOW), true);
  assert.equal(goneQuiet({ lastSale: ago(4), usual }, NOW), false, "never under five days");
  assert.equal(goneQuiet({ lastSale: ago(9), usual: 6 }, NOW), false, "it sells about once a week");
  assert.equal(goneQuiet({ lastSale: ago(9), usual, paused: true }, NOW), false);
});

test("an email is stuck after an hour or once the shop gave up, but not when the address is wrong or a week has passed", () => {
  assert.equal(isStuck({ status: "pending", createdAt: ago(0.02) }, NOW), false);
  assert.equal(isStuck({ status: "pending", createdAt: ago(0.1) }, NOW), true);
  assert.equal(isStuck({ status: "failed", createdAt: ago(2) }, NOW), true);
  assert.equal(isStuck({ status: "failed", createdAt: ago(8) }, NOW), false);
  assert.equal(isStuck({ status: "failed", createdAt: ago(2), lastError: "550 no such user" }, NOW), false);
  assert.deepEqual(stuckOf([{ status: "failed", kind: "shipped", createdAt: ago(2) }, { status: "pending", kind: "shipped", createdAt: ago(1) }], NOW), { n: 2, since: ago(2), kinds: { shipped: 2 }, gaveUp: 1 });
});

test("the look reads each open shop, keeps going past one it can't read, and leaves closed shops out", async () => {
  const { data, state, desk } = world([live("lantern", { sales: soldOn(9, 10, 12, 13, 15, 16, 18) }), live("broken"), live("gone", { closure: { at: ago(3) } }), live("late", { health: { checks: { backup: { ok: false, memo: { shopAt: ago(3), stockroomAt: ago(3) } } } } })]);
  await data.set("lantern", "orders/1", { paymentStatus: "paid", createdAt: ago(9) });
  await data.set("lantern", "orders/2", { paymentStatus: "unpaid", createdAt: ago(1) });
  await data.set("lantern", "orders/3", { paymentStatus: "paid", isTest: true, createdAt: ago(1) });
  await data.set("lantern", "emailLog/1", { status: "sent", at: ago(9) });
  await data.set("lantern", "emailLog/2", { status: "failed", at: ago(1) });
  const find = data.find;
  data.find = async (shopId, ...rest) => { if (shopId === "broken") throw new Error("no answer"); return find(shopId, ...rest); };
  assert.deepEqual(await desk.run(), { looked: 3, unread: 1, stuckEmails: 0 });
  const [lantern] = (await state.get(MORNING_RECORD)).shops.filter((s) => s.shopId === "lantern");
  assert.equal(lantern.lastSale, ago(9));
  assert.equal(lantern.lastEmail, ago(9));
  await state.set("phoneSpeed", { shops: { lantern: { seconds: 5.8 } } });
  const view = await desk.view(ADMIN);
  assert.deepEqual(view.troubles, [{ kind: "backup", shopId: "late" }, { kind: "quiet", shopId: "lantern" }, { kind: "slow", shopId: "lantern" }]);
  assert.deepEqual(view.shops.map((s) => s.shopId), ["late", "lantern", "broken"]);
  assert.match(morningLine(view), /^3 shops\. Two need a look\.$/);
  await assert.rejects(desk.view({ ...ADMIN, email: "owner@example.com" }), /./);
});

test("a sale at a fair later than the newest order counts, as a day", async () => {
  const { data, state, desk } = world([live("fair", { sales: { ...soldOn(), fair: { [ago(1).slice(0, 10)]: { orders: 4, cents: 100 } } } })]);
  await data.set("fair", "orders/1", { paymentStatus: "paid", createdAt: ago(6) });
  await desk.run();
  assert.equal((await state.get(MORNING_RECORD)).shops[0].lastSale, ago(1).slice(0, 10));
});

test("Send them again makes the stuck ones due and nothing else, writes it down, and says when there is nothing left", async () => {
  const { data, desk, log } = world([live("drift")]);
  await data.set("drift", "emailOutbox/a", { status: "failed", attempts: 8, gaveUpAt: ago(1), createdAt: ago(2), html: "<p>x</p>" });
  await data.set("drift", "emailOutbox/b", { status: "pending", attempts: 3, nextAttemptAt: ago(-1), createdAt: ago(1) });
  await data.set("drift", "emailOutbox/c", { status: "pending", attempts: 3, nextAttemptAt: ago(-1), createdAt: ago(1), leaseUntil: ago(-0.01) });
  await data.set("drift", "emailOutbox/d", { status: "failed", createdAt: ago(20) });
  await data.set("drift", "emailOutbox/e", { status: "sent", createdAt: ago(1) });
  await desk.run();
  assert.deepEqual(await desk.sendAgain(ADMIN, { shopId: "drift" }), { due: 2 });
  const at = new Date(NOW).toISOString();
  assert.deepEqual(await data.get("drift", "emailOutbox/a"), { status: "pending", attempts: 1, gaveUpAt: null, nextAttemptAt: at, createdAt: ago(2), html: "<p>x</p>" });
  assert.equal((await data.get("drift", "emailOutbox/b")).attempts, 3);
  assert.equal((await data.get("drift", "emailOutbox/c")).nextAttemptAt, ago(-1), "one being sent right now is left alone");
  assert.equal((await data.get("drift", "emailOutbox/d")).status, "failed");
  assert.equal(log[0].what, "emails-sent-again");
  assert.deepEqual((await desk.view(ADMIN)).troubles, []);
  await assert.rejects(desk.sendAgain(ADMIN, { shopId: "nobody" }), /no open shop/);
  assert.deepEqual(Object.keys(morningRoutes(desk)), ["GET /api/control/morning", "POST /api/control/morning/send-again"]);
});

test("emails and backups come before quiet and slow, and a test shop's backup is no trouble", () => {
  const shops = [{ shopId: "a", lastSale: ago(9), usual: 1 }, { shopId: "b", backupLate: true }, { shopId: "c", stuck: { n: 1 } }, { shopId: "t", testShop: true, backupLate: true }];
  assert.deepEqual(troublesOf(shops, { b: { seconds: 6 } }, NOW).map((t) => `${t.kind} ${t.shopId}`), ["emails c", "backup b", "quiet a", "slow b"]);
});

test("the words for when and how often", () => {
  const now = new Date("2026-12-23T15:00:00");
  assert.equal(sinceWords(new Date(now - 20 * 60_000).toISOString(), now), "20 minutes ago");
  assert.equal(sinceWords(new Date("2026-12-23T08:00:00").toISOString(), now), "This morning");
  assert.equal(sinceWords("2026-12-22", now), "Yesterday");
  assert.equal(sinceWords("2026-12-23", now), "Today");
  assert.equal(sinceWords(new Date("2026-12-14T10:00:00").toISOString(), now), "9 days ago");
  assert.deepEqual([1, 1.5, 4].map(usualWords), ["most days", "every day or two", "about every 4 days"]);
  assert.equal(typeof renderMorning, "function");
});
