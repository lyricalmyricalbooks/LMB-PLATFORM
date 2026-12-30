// Who uses each feature (24 December 2026): the Features page names these shops before one goes off.
import { test } from "node:test";
import assert from "node:assert/strict";
import { UNSEEN, createFeatureUse, featureUseRoutes, shopUse } from "./featureUse.js";
import { FEATURES } from "./features.js";

const NOW = new Date("2026-12-24T23:00:00Z");
const ADMIN = { uid: "a", email: "owner@example.com", email_verified: true, auth_time: Math.floor(NOW.getTime() / 1000), firebase: { sign_in_provider: "google.com" } };
const data = (docs) => ({
  get: async (shopId, path) => docs[path] ?? null,
  find: async (shopId, collection, { limit } = {}) => (docs[collection] ?? []).slice(0, limit).map((d, i) => ({ id: String(i), data: d })),
});
const row = { shopId: "moth", pressName: "Moth Books", status: "live", plan: "both" };
const stock = (docs) => ({ ready: async () => true, get: async (_, path) => (docs[path] ? { data: JSON.stringify(docs[path]) } : null) });

test("a shop with nothing in it uses nothing", async () => {
  assert.deepEqual(await shopUse(row, { shopData: data({}), today: NOW.toISOString() }), { used: [], counts: {} });
});

test("what a shop has made or switched on counts, and people with something running are counted without test ones", async () => {
  const { used, counts } = await shopUse({ ...row, bookingsBeta: true, domains: [{ host: "moth.example" }] }, {
    today: NOW.toISOString(),
    shopData: data({
      "settings/website": { referrals: { on: true }, checkoutQuestions: [{ id: "q" }], collections: [{ id: "c" }] },
      "settings/notifications": { welcome_offer: { enabled: true }, abandoned_cart: { enabled: true } },
      "firstWeek/start": { ways: { events: true } },
      memberships: [{ state: "active" }, { state: "pastDue" }, { state: "ended" }, { state: "active", mode: "test" }],
      giftCards: [{ balanceMinor: 500 }, { balanceMinor: 0 }, { balanceMinor: 900, enabled: false }],
      repeats: [{ state: "active" }, { state: "paused" }],
      bookingServices: [{ places: 1 }], bookings: [{ status: "confirmed" }, { status: "held" }],
      shopCards: [{ code: "CARD-A" }, { code: "CARD-B" }],
      books: [{ wallView: { on: true } }], discounts: [{ type: "set" }], "ruleBook/main": { hello: { on: true } },
    }),
    stockroomData: stock({ "settings/catalog": { _PRESS: {}, a: {} }, "settings/supplierOrders": { orders: [1] }, "books/_PRESS/data/expenses": [{}], "books/a/data/stores": [{}], "books/a/data/metadata": { invoices: [{}] } }),
  });
  assert.deepEqual(used.sort(), ["bookings", "bringback", "collections", "domains", "events", "friend", "giftcards", "invoices", "memberships", "pickthree", "questions", "repeats", "rules", "shopcard", "stockists", "suppliers", "tax", "wallview", "welcome"]);
  assert.deepEqual(counts, { bookings: 1, memberships: 2, repeats: 1, giftcards: 1, shopcard: 2, wallview: 1 });
});

test("every feature a shop can have is either looked for or listed as one no record shows", async () => {
  const source = await (await import("node:fs/promises")).readFile(new URL("./featureUse.js", import.meta.url), "utf8");
  for (const f of FEATURES.filter((x) => x.how !== "own")) assert.ok(UNSEEN.includes(f.id) || new RegExp(`(use|count)\\("${f.id}"|\\["${f.id}",|add\\("${f.id}"`).test(source), `${f.id} is not looked for`);
});

test("one shop that can't be read is named, not fatal; read again after ten minutes", async () => {
  let reads = 0, at = NOW;
  const registry = { listShops: async () => { reads += 1; return [row, { ...row, shopId: "fern", pressName: "Fern" }]; } };
  const good = data({ reviews: [{}] });
  const shopData = { get: async (id, path) => { if (id === "fern") throw new Error("down"); return good.get(id, path); }, find: good.find };
  const desk = createFeatureUse({ admins: ["owner@example.com"], registry, shopData, now: () => at });
  const view = await featureUseRoutes(desk)["GET /api/control/features/use"](ADMIN);
  assert.deepEqual([view.use, view.unread], [{ reviews: ["moth"] }, [{ shopId: "fern", name: "Fern" }]]);
  await desk.all(ADMIN);
  assert.equal(reads, 1);
  at = new Date(NOW.getTime() + 11 * 60_000);
  await desk.all(ADMIN);
  assert.equal(reads, 2);
  await assert.rejects(desk.all({ ...ADMIN, email: "x@example.com" }), /platform admins only/);
});

test("ads that haven't ended are counted from the platform's own ad records", async () => {
  const adsOf = async (shopId) => (shopId === "moth" ? [{ status: "on" }, { status: "paused" }, { status: "ended", stillRunning: true }, { status: "ended", stillRunning: false }] : []);
  assert.deepEqual(await shopUse(row, { shopData: data({}), adsOf, today: NOW.toISOString() }), { used: ["ads"], counts: { ads: 3 } });
  assert.deepEqual(await shopUse({ ...row, shopId: "fern" }, { shopData: data({}), adsOf, today: NOW.toISOString() }), { used: [], counts: {} });
});
