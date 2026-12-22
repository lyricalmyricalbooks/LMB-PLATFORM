// Features & flags (8 December 2026): a rollout change reaches the shops. Bookings and Ways to sell are switched on in
// every shop the rollout covers (new shops too), and narrowing it turns off only what the rollout itself turned on.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createFlagDesk, flagRoutes } from "./featureFlags.js";
import { fakePlatformState } from "./fakes.js";
import { FLAG_RECORD, RING_RECORD } from "../services/featureRollout.js";

const NOW = new Date("2026-12-08T05:00:00Z");
const ADMIN = { uid: "admin-1", email: "owner@example.com", email_verified: true, auth_time: Math.floor(NOW.getTime() / 1000), firebase: { sign_in_provider: "google.com" } };
const WAYS = [{ id: "events", built: true }, { id: "classes", built: true }, { id: "rentals", built: false }];

function world() {
  const rows = new Map([
    ["test-press", { shopId: "test-press", status: "live", testShop: true }],
    ["test-goods", { shopId: "test-goods", status: "live", testShop: true }],
    ["moth", { shopId: "moth", status: "live" }],
    ["fern", { shopId: "fern", status: "live" }],
    ["making", { shopId: "making", status: "making" }],
  ]);
  const registry = { listShops: async () => [...rows.values()], getShop: async (id) => rows.get(id) ?? null };
  const bookingsOn = new Map();
  const waysOn = new Map();
  const calls = [];
  const flip = (map, key, on) => { const changed = (map.get(key) === true) !== on; map.set(key, on); return changed; };
  const bookings = {
    set: async (claims, { shopId, on }) => { calls.push(["bookings.set", shopId, on, claims.email]); if (shopId === "fern" && on) throw new Error("The shop's records aren't ready yet."); return { shopId, on, changed: flip(bookingsOn, shopId, on) }; },
    apply: async ({ shopId, on, by }) => { calls.push(["bookings.apply", shopId, on, by]); return { shopId, on, changed: flip(bookingsOn, shopId, on) }; },
  };
  const ways = {
    set: async (claims, { shopId, way, on }) => { calls.push(["ways.set", shopId, way, on]); return { changed: flip(waysOn, `${shopId}/${way}`, on) }; },
    apply: async ({ shopId, way, on, by }) => { calls.push(["ways.apply", shopId, way, on, by]); return { changed: flip(waysOn, `${shopId}/${way}`, on) }; },
  };
  const platformState = fakePlatformState();
  const activity = { entries: [], record: async (e) => void activity.entries.push(e) };
  let forgot = 0;
  const desk = createFlagDesk({ admins: ["owner@example.com"], platformState, registry, activity, bookings, ways, wayList: WAYS, rollout: { forget: () => (forgot += 1) }, now: () => NOW });
  return { rows, desk, platformState, bookingsOn, waysOn, calls, activity, forgot: () => forgot };
}

test("a rollout switches Bookings on in every shop it covers, reports what it couldn't, and is logged", async () => {
  const w = world();
  await w.platformState.set(RING_RECORD, { shops: { moth: { ring: "canary" } } });
  const out = await w.desk.setFlag(ADMIN, { id: "bookings", scope: "canary" });
  assert.deepEqual(out.turnedOn.sort(), ["moth", "test-goods", "test-press"]);
  assert.deepEqual(out.problems, []);
  assert.equal(w.bookingsOn.get("fern"), undefined, "fern isn't in the canary ring");
  assert.equal(w.bookingsOn.has("making"), false, "a shop not live yet is left for the shop maker");
  assert.ok(w.calls.every(([kind, , , who]) => kind !== "bookings.set" || who === "owner@example.com"), "each change carries the admin's own sign-in");
  assert.equal(out.flags.find((f) => f.id === "bookings").scope, "canary");
  assert.equal(w.forgot(), 1, "the live reader is told at once");
  assert.equal(w.activity.entries.at(-1).what, "flag-changed");

  const all = await w.desk.setFlag(ADMIN, { id: "bookings", scope: "all" });
  assert.deepEqual(all.problems.map((p) => p.shopId), ["fern"]);
  assert.match(all.problems[0].problem, /records aren't ready/);
  assert.equal((await w.platformState.get(FLAG_RECORD)).flags.bookings.lastApply.problems, 1);
});

test("narrowing a rollout turns off only the shops the rollout turned on", async () => {
  const w = world();
  w.bookingsOn.set("moth", true); // turned on by hand in Shops › moth (or by its owner) before the rollout
  await w.desk.setFlag(ADMIN, { id: "bookings", scope: "all" });
  assert.equal(w.bookingsOn.get("test-press"), true);
  const off = await w.desk.setFlag(ADMIN, { id: "bookings", scope: "off" });
  assert.deepEqual(off.turnedOff.sort(), ["test-goods", "test-press"]);
  assert.equal(w.bookingsOn.get("moth"), true, "a shop turned on by hand keeps it");
  assert.deepEqual((await w.platformState.get(FLAG_RECORD)).flags.bookings.applied, []);
});

test("Ways to sell: every built way in each covered shop; an unbuilt one is never switched", async () => {
  const w = world();
  const out = await w.desk.setFlag(ADMIN, { id: "ways-to-sell", scope: "test" });
  assert.deepEqual(out.turnedOn.sort(), ["test-goods", "test-press"]);
  assert.deepEqual([...w.waysOn.keys()].sort(), ["test-goods/classes", "test-goods/events", "test-press/classes", "test-press/events"]);
});

test("a new shop gets every per-shop feature its rollout covers, remembered so narrowing can undo it", async () => {
  const w = world();
  await w.desk.setFlag(ADMIN, { id: "bookings", scope: "all" });
  await w.desk.setFlag(ADMIN, { id: "ways-to-sell", scope: "test" });
  w.rows.set("owl", { shopId: "owl", status: "live" });
  const made = await w.desk.applyToNewShop("owl");
  assert.deepEqual(made, { shopId: "owl", turnedOn: ["bookings"], problems: [] });
  assert.ok(w.calls.some(([kind, shopId, , by]) => kind === "bookings.apply" && shopId === "owl" && by === "rollout"));
  assert.ok((await w.platformState.get(FLAG_RECORD)).flags.bookings.applied.includes("owl"));
  assert.deepEqual((await w.desk.applyToNewShop("owl")).turnedOn, [], "safe to repeat");
  assert.deepEqual((await w.desk.applyToNewShop("making")).turnedOn, [], "never before the shop is live");
});

test("emergency switches save and are logged; a stranger can't change anything", async () => {
  const w = world();
  const out = await w.desk.setFlag(ADMIN, { id: "bulk-email", paused: true });
  assert.equal(out.killSwitches.find((k) => k.id === "bulk-email").paused, true);
  await assert.rejects(w.desk.setFlag({ ...ADMIN, email: "someone@example.com" }, { id: "bulk-email", paused: false }), /platform admins only/);
  await assert.rejects(w.desk.setFlag(ADMIN, { id: "bookings", scope: "most" }), /off, test, canary or all/);
  assert.deepEqual(Object.keys(flagRoutes(w.desk)).sort(), ["GET /api/control/flags", "POST /api/control/flags/set"]);
});
