// The week (week.js): what the shops did Monday to Sunday, the moments worth a card, and the card itself: it goes to that
// shop only, once, and its picture is the only thing the public address gives out.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createWeek, momentsOf, weekOf, weekRoutes, weekWords } from "./week.js";
import { MESSAGES_DOC, cardPictureRoutes, createPressMessages } from "./messages.js";
import { fakePressMessages } from "./messagesFakes.js";
import { controlRoomAdmins } from "./controlRoom.js";
import { fakeAuditLog, fakeRegistry } from "../setup/fakes.js";
import { fakeShopData } from "../accounts/fakes.js";
import { fakePlatformEmail } from "../services/billing/fakes.js";
import { fakeVerifyIdToken } from "../signup/fakes.js";
import { createApi } from "../signup/api.js";
import { platformSettings } from "../services/settings.js";
import { weeklySummary } from "./weeklySummary.js";
import { TEMPLATES } from "../services/email/templates.js";

const NOW = Date.parse("2026-12-23T15:00:00Z"); // a Wednesday: last week is 14 to 20 December
const row = (shopId, more = {}) => ({ shopId, pressName: shopId[0].toUpperCase() + shopId.slice(1), status: "live", plan: "both", currency: "CAD", ownerEmail: `${shopId}@example.com`, createdAt: "2026-10-01T09:00:00Z", liveAt: "2026-10-03T09:00:00Z", ...more });
const days = (list) => Object.fromEntries(list.map(([day, orders, cents = orders * 1000]) => [day, { orders, cents }]));

const SHOPS = [
  row("wabash", { sales: { days: days([["2026-12-01", 40], ["2026-12-09", 8], ["2026-12-19", 12]]), fair: days([["2026-12-20", 2]]), firstOrderOn: "2026-10-09", earlier: 45 } }),
  row("lisgar", { createdAt: "2026-12-02T09:00:00Z", liveAt: "2026-12-05T09:00:00Z", currency: "USD", sales: { days: days([["2026-12-17", 1, 2500]]), fair: {}, firstOrderOn: "2026-12-17", earlier: 0 } }),
  row("tilbrook", { domains: [{ name: "tilbrook.example", state: "live", addedAt: "2026-12-16T10:00:00Z" }, { name: "free.example", state: "live", free: true, addedAt: "2026-12-16T10:00:00Z" }] }),
  row("oldest", { createdAt: "2025-12-10T09:00:00Z", liveAt: "2025-12-15T09:00:00Z" }),
  row("tester", { testShop: true, sales: { days: days([["2026-12-17", 90]]), fair: {}, firstOrderOn: "2026-12-17", earlier: 0 } }),
];

test("last week is Monday to Sunday, without test shops, with the money kept apart by currency", () => {
  const week = weekOf({ rows: SHOPS, nowMs: NOW });
  assert.deepEqual([week.from, week.to, week.orders, week.before, week.sold], ["2026-12-14", "2026-12-20", 15, 8, 2]);
  assert.deepEqual(week.totals, { CAD: 14000, USD: 2500 });
  assert.equal(week.bars.length, 9);
  assert.equal(week.bars.at(-1), 15);
  assert.equal(week.best, false, "the week of 1 December was bigger");
  assert.deepEqual([week.top.shopId, week.top.orders], ["wabash", 14]);
  const before = weekOf({ rows: SHOPS, nowMs: NOW, back: 1 });
  assert.deepEqual([before.from, before.orders], ["2026-12-07", 8]);
  // On a Monday, the week that ended the day before.
  assert.equal(weekOf({ rows: SHOPS, nowMs: Date.parse("2026-12-21T09:00:00Z") }).to, "2026-12-20");
});

test("the moments: a first sale, a round number, a year, an own address, each with its own name", () => {
  const { moments } = weekOf({ rows: SHOPS, nowMs: NOW });
  assert.deepEqual(moments.map((m) => [m.id, m.title]), [
    ["lisgar/first/1", "First sale"], ["wabash/orders/100", "100 orders"], ["oldest/year/1", "One year open"], ["tilbrook/address/tilbrook.example", "Its own web address"],
  ]);
  assert.equal(moments[0].story, "Thursday brought the first order, 12 days after opening.");
  assert.equal(moments[1].story, "The 100th order came in on Saturday.");
});

test("no round number is claimed for a shop whose earlier orders nobody counted", () => {
  const unknown = { ...SHOPS[0], sales: { ...SHOPS[0].sales, earlier: null } };
  const week = { from: "2026-12-14", to: "2026-12-20" };
  assert.deepEqual(momentsOf(unknown, { ...week, weeks: [week] }), []);
});

test("a quiet week and no shops at all say so without breaking", () => {
  const none = weekOf({ rows: [], nowMs: NOW });
  assert.deepEqual([none.orders, none.top, none.moments.length, none.best], [0, null, 0, false]);
  assert.equal(weekWords(none).words, "No orders last week.");
});

test("the Monday email says the week and its moments, and links to the page", async () => {
  const registry = fakeRegistry();
  for (const shop of SHOPS) await registry.createShop(shop.shopId, shop);
  const email = fakePlatformEmail();
  const settings = platformSettings({});
  await weeklySummary({ registry, email, settings, to: "owner@example.com", now: () => new Date("2026-12-21T12:00:00Z") });
  const { data } = email.list()[0];
  assert.match(data.week.words, /^15 orders across 2 shops, 7 more than the week before\. CA\$140 and US\$25 in all\. Shop of the week: Wabash, with 14 orders\.$/);
  const { subject, text } = TEMPLATES["weekly-summary"](data, { settings });
  assert.equal(subject, "Your shops had 15 orders last week");
  assert.match(text, /Wabash: 100 orders\. The 100th order came in on Saturday\./);
});

async function world() {
  let clock = NOW;
  const now = () => new Date(clock);
  const registry = fakeRegistry();
  const auditLog = fakeAuditLog();
  const shopData = fakeShopData();
  for (const shop of SHOPS) {
    await registry.createShop(shop.shopId, structuredClone(shop));
    await registry.saveProfile(shop.shopId, { siteUrl: `https://${shop.shopId}.example` });
  }
  const PICTURE = "data:image/jpeg;base64,/9j/4AAQ";
  await registry.savePicture("wabash", "look-1", { home: PICTURE, phone: PICTURE });
  await registry.updateShop("wabash", { sitePictures: { id: "look-1" } });
  const store = fakePressMessages();
  const email = fakePlatformEmail();
  const admins = controlRoomAdmins({ PLATFORM_ADMIN_EMAILS: "admin@example.com" });
  const messages = createPressMessages({ store, registry, auditLog, shopData, email, admins, now });
  const week = createWeek({ admins, registry, store, messages, platformUrl: "https://platform.example", now });
  const api = createApi({ signup: {}, verifyIdToken: fakeVerifyIdToken, settings: platformSettings({}), routes: weekRoutes(week), publicRoutes: cardPictureRoutes(messages) });
  const as = (address) => ({ uid: `uid-${address}`, email: address, email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: Math.floor(clock / 1000) });
  const ask = (path, body, who = "admin@example.com") => api({ method: "POST", path, body, headers: { Authorization: `Bearer ${JSON.stringify(as(who))}` } });
  return { registry, store, shopData, email, messages, api, ask, PICTURE, tick: (ms) => void (clock += ms) };
}

test("a card goes to its own shop once: on Home, by email with the picture, and marked as sent on the page", async () => {
  const w = await world();
  const send = () => w.ask("/api/control/week/card", { id: "wabash/orders/100", line: "Lovely to see." });
  assert.equal((await send()).body.emailed, true);
  assert.equal((await send()).status, 200);
  assert.equal(w.email.sent.size, 1);
  assert.equal(w.store.rows.size, 1);
  const sent = w.email.list()[0];
  assert.deepEqual([sent.kind, sent.to, sent.data.moment, sent.data.n], ["shop-card", "wabash@example.com", "orders", 100]);
  const [card] = w.shopData.docs.get(`wabash ${MESSAGES_DOC}`).messages;
  assert.deepEqual([card.card.kind, card.card.title, card.card.line, card.card.picture], ["congrats", "100 orders", "Lovely to see.", w.PICTURE]);
  assert.equal(w.shopData.docs.has(`lisgar ${MESSAGES_DOC}`), false, "no other shop has it");
  const read = await w.ask("/api/control/week", {});
  assert.ok(read.body.moments.find((m) => m.id === "wabash/orders/100").sentAt);
  assert.equal(read.body.moments.find((m) => m.id === "lisgar/first/1").sentAt, null);
  // The email's picture, for anyone with its address, and nothing else.
  const path = new URL(sent.data.picture);
  const picture = await w.api({ method: "GET", path: `${path.pathname}${path.search}`, headers: {} });
  assert.deepEqual([picture.status, picture.image], [200, { type: "image/jpeg", base64: "/9j/4AAQ" }]);
  assert.equal((await w.api({ method: "GET", path: "/api/card-picture?id=card-00000000000000000000", headers: {} })).status, 404);
  assert.equal((await w.api({ method: "GET", path: "/api/card-picture", headers: {} })).status, 404);
});

test("only a platform admin reads the week or sends a card, and only for a moment that is really there", async () => {
  const w = await world();
  assert.equal((await w.ask("/api/control/week", {}, "someone@example.com")).status, 403);
  assert.equal((await w.ask("/api/control/week/card", { id: "wabash/orders/100" }, "someone@example.com")).status, 403);
  assert.equal((await w.ask("/api/control/week/card", { id: "wabash/orders/5000" })).status, 404);
  assert.equal(w.email.sent.size, 0);
});

test("a shop deleted for good takes its picture off the card", async () => {
  const w = await world();
  await w.ask("/api/control/week/card", { id: "wabash/orders/100" });
  await w.registry.updateShop("wabash", { closing: { stage: "deleted" } });
  await w.messages.sweep();
  assert.equal([...w.store.rows.values()][0].card.picture, null);
});

test("what the page says over the figure", async () => {
  const { weekChange, weekTitle } = await import("./ui/weekUi.js");
  const bars = [1, 2, 9];
  assert.equal(weekTitle({ orders: 9, best: true, whole: true, bars, before: 2 }), "Your shops sold more than ever");
  assert.equal(weekTitle({ orders: 9, best: true, whole: false, bars, before: 2 }), "The best of the last 3 weeks");
  assert.equal(weekTitle({ orders: 0, best: false, bars, before: 2 }), "No orders this week");
  assert.equal(weekChange({ orders: 1, before: 3 }), "order, 2 fewer than the week before");
});

test("a shop whose plan ended isn't congratulated on a year open", () => {
  const ended = { ...SHOPS.find((r) => r.shopId === "oldest"), billing: { status: "canceled", access: "closed" } };
  assert.deepEqual(weekOf({ rows: [ended], nowMs: NOW }).moments, []);
});
