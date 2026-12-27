// What shops get › Features (24 December 2026): one switch for every feature. A choice reaches the shops it covers, a
// shop's own choice wins, off and on again gives back who had it, and what customers already have is looked after.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createFlagDesk, firstFewOf, flagRoutes } from "./featureFlags.js";
import { fakePlatformState } from "./fakes.js";
import { FLAG_RECORD } from "../services/featureRollout.js";
import { FEATURES } from "./features.js";

const NOW = new Date("2026-12-24T23:00:00Z");
const ADMIN = { uid: "admin-1", email: "owner@example.com", email_verified: true, auth_time: Math.floor(NOW.getTime() / 1000), firebase: { sign_in_provider: "google.com" } };

function world({ docs = {}, own = { referrals: { on: true }, signupOpen: false, servicesShops: false, payAsYouSell: { on: false } } } = {}) {
  const rows = new Map([
    ["test-press", { shopId: "test-press", pressName: "Test Press", status: "live", testShop: true, plan: "both", bookingsBeta: true }],
    ["moth", { shopId: "moth", pressName: "Moth Books", status: "live", plan: "both", createdAt: "2026-11-02" }],
    ["fern", { shopId: "fern", pressName: "Fern Studio", status: "live", plan: "both", createdAt: "2026-11-01", bookingsBeta: true }],
    ["shelf", { shopId: "shelf", pressName: "Shelf", status: "live", plan: "stockroom", createdAt: "2026-12-01" }],
    ["making", { shopId: "making", status: "making", plan: "both" }],
  ]);
  const registry = { listShops: async () => structuredClone([...rows.values()]), getShop: async (id) => structuredClone(rows.get(id) ?? null), updateShop: async (id, fields) => void rows.set(id, { ...rows.get(id), ...fields }) };
  const store = new Map(Object.entries(docs));
  const broken = new Set();
  const shopData = {
    get: async (shopId, path) => store.get(`${shopId} ${path}`) ?? null,
    find: async (shopId, collection) => (store.get(`${shopId} ${collection}`) ?? []).map((data, i) => ({ id: String(i), data })),
    set: async (shopId, path, data, { fields } = {}) => {
      if (broken.has(shopId)) throw new Error("no answer");
      assert.ok(fields?.length, "only the fields named may change");
      store.set(`${shopId} ${path}`, { ...store.get(`${shopId} ${path}`), ...data });
    },
  };
  const bookings = {
    apply: async ({ shopId, on }) => { if (broken.has(shopId)) throw new Error("no answer"); rows.set(shopId, { ...rows.get(shopId), bookingsBeta: on }); return { changed: true }; },
    set: async (claims, change) => bookings.apply({ ...change, by: claims.email }),
  };
  const ways = {
    apply: async ({ shopId, way, on }) => { const has = new Set(rows.get(shopId).waysBeta ?? []); if (on) has.add(way); else has.delete(way); rows.set(shopId, { ...rows.get(shopId), waysBeta: [...has] }); return { changed: true }; },
    set: async (claims, change) => ways.apply({ ...change, by: claims.email }),
  };
  const controls = { saveSettings: async (claims, { values }) => { for (const [path, value] of Object.entries(values)) { const [a, b] = path.split("."); if (b) own[a] = { ...own[a], [b]: value }; else own[a] = value; } } };
  const platformState = fakePlatformState();
  const activity = { entries: [], record: async (e) => void activity.entries.push(e) };
  let forgot = 0;
  const desk = createFlagDesk({ admins: ["owner@example.com"], platformState, registry, shopData, activity, bookings, ways, controls, settings: async () => structuredClone(own), rollout: { forget: () => (forgot += 1) }, now: () => NOW });
  const pick = (page, id) => page.features.find((x) => x.id === id);
  return { rows, store, broken, desk, platformState, own, activity, pick, set: (ask) => desk.setFlag(ADMIN, ask), forgot: () => forgot };
}

test("the page starts with things as they are: every feature, the live shops, and nothing to put right", async () => {
  const w = world();
  const page = await w.desk.flags(ADMIN);
  assert.deepEqual(page.features.map((x) => x.id), FEATURES.map((x) => x.id));
  assert.deepEqual(page.shops.map((s) => s.name), ["Fern Studio", "Moth Books", "Shelf", "Test Press"], "real shops first, never one still being made");
  assert.deepEqual(w.pick(page, "newsletter"), { id: "newsletter", scope: "all", except: {} });
  assert.deepEqual(w.pick(page, "bookings"), { id: "bookings", scope: "test", except: { fern: true } }, "a shop that has Bookings already shows as having it");
  assert.deepEqual(w.pick(page, "events").except, { "test-press": false });
  assert.deepEqual(w.pick(page, "refer"), { id: "refer", on: true });
  assert.deepEqual([page.behind, page.last], [[], null]);
});

test("off for everyone: each shop is told, one that is unreachable is named, and told on the next try", async () => {
  const w = world();
  w.broken.add("moth");
  const page = await w.set({ id: "newsletter", on: false });
  assert.deepEqual(w.pick(page, "newsletter"), { id: "newsletter", scope: "off", except: {} });
  assert.deepEqual(w.store.get("fern platform/features").off, ["newsletter", "welcome"], "the welcome offer needs it, so it goes too");
  assert.deepEqual(w.store.get("fern settings/website").featuresOff, ["newsletter", "welcome"]);
  assert.equal(w.store.has("shelf settings/website"), false, "a plan with no website gets no website record");
  assert.deepEqual(page.problems, [{ shopId: "moth", name: "Moth Books", problem: "no answer" }]);
  assert.deepEqual(page.behind, [{ shopId: "moth", name: "Moth Books" }]);
  assert.ok(w.forgot() > 0, "the live reader is told at once");
  assert.equal(w.activity.entries.at(-1).what, "flag-changed");
  w.broken.clear();
  const again = await w.set({ again: true });
  assert.deepEqual([again.problems, again.behind], [[], []]);
  assert.equal(again.last.id, "newsletter", "trying again is not a change");
});

test("a feature shops only have when told starts with nobody, and one that is on is sent by name", async () => {
  const w = world();
  let page = await w.desk.flags(ADMIN);
  assert.deepEqual([w.pick(page, "trywebsites"), page.behind], [{ id: "trywebsites", scope: "off", except: {} }, []], "no shop is waiting to hear about it");
  page = await w.set({ id: "trywebsites", scope: "test" });
  assert.deepEqual([w.store.get("test-press platform/features"), w.rows.get("test-press").featuresOn, w.rows.get("test-press").featuresOff], [{ off: [], kept: [], on: ["trywebsites"] }, ["trywebsites"], []]);
  assert.equal(w.store.has("moth platform/features"), false, "a shop without it hears nothing");
  assert.deepEqual([page.problems, page.behind], [[], []]);
  page = await w.set({ id: "trywebsites", scope: "off" });
  assert.deepEqual([w.store.get("test-press platform/features").on, w.rows.get("test-press").featuresOn, page.behind], [[], [], []]);
});

test("on again gives it back to whoever had it, and Undo puts the last change back", async () => {
  const w = world();
  await w.set({ id: "blog", scope: "canary" });
  await w.set({ id: "blog", shopId: "shelf", on: false });
  await w.set({ id: "blog", on: false });
  let page = await w.set({ id: "blog", on: true });
  assert.deepEqual(w.pick(page, "blog"), { id: "blog", scope: "canary", except: { shelf: false } });
  page = await w.set({ undo: true });
  assert.equal(w.pick(page, "blog").scope, "off");
  page = await w.set({ undo: true });
  assert.equal(w.pick(page, "blog").scope, "canary", "Undo twice is where you were");
  await assert.rejects(world().set({ undo: true }), /nothing to undo/);
});

test("off twice still remembers who had it", async () => {
  const w = world();
  await w.set({ id: "blog", scope: "test" });
  await w.set({ id: "blog", on: false });
  await w.set({ id: "blog", on: false });
  assert.equal(w.pick(await w.set({ id: "blog", on: true }), "blog").scope, "test");
});

test("one shop's own choice stays when who has it changes; Nobody means nobody", async () => {
  const w = world();
  await w.set({ id: "reviews", shopId: "moth", on: false });
  let page = await w.set({ id: "reviews", scope: "canary" });
  assert.deepEqual(w.pick(page, "reviews").except, { moth: false });
  assert.deepEqual(w.rows.get("moth").featuresOff, ["reviews"]);
  page = await w.set({ id: "reviews", shopId: "moth", on: true });
  assert.deepEqual(w.pick(page, "reviews").except, {}, "the same as everyone needs no line of its own");
  page = await w.set({ id: "reviews", scope: "off" });
  assert.deepEqual(w.pick(page, "reviews").except, {});
  await assert.rejects(w.set({ id: "reviews", shopId: "nobody", on: true }), /no live shop/);
});

test("Bookings: flipped in the shops themselves; a wider choice reaches every shop with a website", async () => {
  const w = world();
  let page = await w.set({ id: "bookings", scope: "all" });
  assert.deepEqual(w.pick(page, "bookings"), { id: "bookings", scope: "all", except: {} });
  assert.equal(w.rows.get("moth").bookingsBeta, true);
  assert.equal(w.rows.get("shelf").bookingsBeta, undefined, "no website, no Bookings");
  page = await w.set({ id: "bookings", scope: "test" });
  assert.deepEqual([w.rows.get("moth").bookingsBeta, w.rows.get("test-press").bookingsBeta], [false, true]);
  await w.set({ undo: true });
  assert.equal(w.rows.get("moth").bookingsBeta, true);
  await assert.rejects(w.set({ id: "bookings", shopId: "shelf", on: true }), /no website/);

  w.broken.add("moth");
  page = await w.set({ id: "bookings", on: false });
  assert.deepEqual(page.problems.map((p) => p.shopId), ["moth"]);
  assert.deepEqual(w.pick(page, "bookings").except, { moth: true }, "the page says what is true, not what was asked");
});

test("a shop that turned Bookings on for itself keeps it when the rollout changes, until Nobody", async () => {
  const w = world();
  let page = await w.set({ id: "bookings", scope: "canary" });
  page = await w.set({ id: "bookings", scope: "test" });
  assert.equal(w.pick(page, "bookings").except.fern, undefined, "First few covered it, so it was not a choice of its own any more");
  const x = world();
  await x.set({ id: "bookings", scope: "test" });
  assert.equal(x.rows.get("fern").bookingsBeta, true);
  await x.set({ id: "bookings", scope: "off" });
  assert.equal(x.rows.get("fern").bookingsBeta, false);
});

test("repeats and gift cards customers already have are kept open for the owner", async () => {
  const w = world({ docs: { "moth repeats": [{ state: "on" }] } });
  await w.set({ id: "repeats", on: false });
  assert.deepEqual(w.store.get("moth platform/features"), { off: ["repeats"], kept: ["repeats"] });
  assert.deepEqual(w.store.get("fern platform/features").kept, []);
});

test("the platform's own settings: saved with the others, and shops hear about Refer a shop", async () => {
  const w = world();
  let page = await w.set({ id: "payg", on: true });
  assert.equal(w.pick(page, "payg").on, true);
  assert.equal(w.own.payAsYouSell.on, true);
  page = await w.set({ id: "refer", on: false });
  assert.deepEqual(w.rows.get("moth").featuresOff, ["refer"]);
  page = await w.set({ undo: true });
  assert.equal(w.pick(page, "refer").on, true);
  assert.deepEqual(w.rows.get("moth").featuresOff, []);
});

test("a new shop: gets what the page says, keeps the Bookings it was made with, unless nobody has it", async () => {
  const w = world();
  await w.set({ id: "events", scope: "all" });
  await w.set({ id: "blog", on: false });
  w.rows.set("owl", { shopId: "owl", status: "live", plan: "both", createdAt: "2026-12-24", bookingsBeta: true });
  assert.deepEqual(await w.desk.applyToNewShop("owl"), { shopId: "owl", turnedOn: ["events"], problems: [] });
  assert.deepEqual([w.rows.get("owl").waysBeta, w.rows.get("owl").bookingsBeta, w.rows.get("owl").featuresOff], [["events"], true, ["blog"]]);
  assert.deepEqual((await w.desk.applyToNewShop("owl")).turnedOn, [], "safe to repeat");
  assert.deepEqual((await w.desk.applyToNewShop("making")).turnedOn, [], "never before the shop is live");
  await w.set({ id: "bookings", on: false });
  w.rows.set("wren", { shopId: "wren", status: "live", plan: "both", bookingsBeta: true });
  await w.desk.applyToNewShop("wren");
  assert.equal(w.rows.get("wren").bookingsBeta, false);
});

test("First few shops: the oldest five, and a shop stays one of them", () => {
  const rows = ["a", "b", "c", "d", "e", "f"].map((shopId, i) => ({ shopId, createdAt: `2026-11-0${6 - i}` }));
  assert.deepEqual(firstFewOf({}, [...rows, { shopId: "t", testShop: true, createdAt: "2026-01-01" }]), ["f", "e", "d", "c", "b"]);
  assert.deepEqual(firstFewOf({ firstFew: ["a", "gone"] }, rows), ["a", "f", "e", "d", "c"]);
});

test("emergency switches save and are logged; a stranger can't change anything", async () => {
  const w = world();
  const page = await w.set({ id: "bulk-email", paused: true });
  assert.equal(page.killSwitches.find((k) => k.id === "bulk-email").paused, true);
  assert.equal(page.last, null, "an emergency switch isn't a feature");
  assert.equal(w.activity.entries.length, 1);
  await assert.rejects(w.desk.setFlag({ ...ADMIN, email: "someone@example.com" }, { id: "bulk-email", paused: false }), /platform admins only/);
  await assert.rejects(w.set({ id: "bookings", scope: "most" }), /off, test, canary or all/);
  await assert.rejects(w.set({ id: "ways-to-sell", scope: "all" }), /no feature with that id/);
  assert.deepEqual((await w.platformState.get(FLAG_RECORD)).killSwitches["bulk-email"].paused, true);
  assert.deepEqual(Object.keys(flagRoutes(w.desk)).sort(), ["GET /api/control/flags", "POST /api/control/flags/set"]);
});

test("a new feature starts off everywhere, and no shop has to be told about it", async () => {
  const w = world();
  const page = await w.desk.flags(ADMIN);
  assert.deepEqual([w.pick(page, "newstart"), page.behind], [{ id: "newstart", scope: "off", except: {} }, []]);
  await w.set({ id: "blog", on: false });
  assert.equal("on" in w.store.get("moth platform/features"), false);
});

test("turning the new start on tells each shop what it has, its parts with it; off takes it all back", async () => {
  const w = world();
  await w.set({ id: "newstart", scope: "test" });
  assert.deepEqual(w.store.get("test-press platform/features").on, ["newstart", "startsite", "drawings", "firstweek", "cardsmail"]);
  assert.equal(w.store.has("moth platform/features"), false);
  await w.set({ id: "drawings", on: false });
  assert.deepEqual(w.rows.get("test-press").featuresOn, ["newstart", "startsite", "firstweek", "cardsmail"]);
  const page = await w.set({ id: "newstart", on: false });
  assert.deepEqual([w.store.get("test-press platform/features").on, page.behind], [[], []]);
});

test("a shop made while the new start is on for every shop is told at once", async () => {
  const w = world();
  await w.set({ id: "newstart", on: true });
  w.rows.set("fresh", { shopId: "fresh", pressName: "Fresh", status: "live", plan: "both", createdAt: "2026-12-27" });
  assert.deepEqual((await w.desk.applyToNewShop("fresh")).problems, []);
  assert.ok(w.store.get("fresh platform/features").on.includes("newstart"));
});
