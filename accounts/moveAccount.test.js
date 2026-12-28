// Moving an account to a new address (moveAccount.js): everything the old address held is the new one's, the old one is
// let out, nothing else is touched, a shop that can't be checked stops it all, and a move cut short is finished by the next.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createAccountMove } from "./moveAccount.js";
import { fakeAccountStores, fakeShopData } from "./fakes.js";
import { fakeSignupStores } from "../signup/fakes.js";
import { fakeRegistry } from "../setup/fakes.js";

const [OLD, NEW] = ["ada@moth.example", "ada.new@moth.example"];
const recordStore = (rows) => ({
  rows, get: async (id) => structuredClone(rows.get(id) ?? null),
  set: async (id, data, options) => void rows.set(id, options?.fields ? { ...rows.get(id), ...Object.fromEntries(options.fields.map((f) => [f, data[f]])) } : data),
});

async function world() {
  const registry = fakeRegistry();
  const shopData = fakeShopData();
  const { memberships } = fakeAccountStores();
  const { signups } = fakeSignupStores();
  const own = (email) => ({ tenant: "t1", ownerEmail: email, status: "live", served: "kept" });
  const stores = { records: recordStore(new Map([["moth", own(OLD)]])), stockroomRecords: recordStore(new Map([["moth", own(OLD)]])), liveRecords: recordStore(new Map([["moth", { tenant: "t1", ownerEmail: OLD }]])) };
  await registry.createShop("moth", { shopId: "moth", pressName: "Moth Press", ownerEmail: "Ada@Moth.example", status: "live", shared: true, tenant: "t1", projectId: "lmb-test-shop" });
  await registry.createShop("fern", { shopId: "fern", pressName: "Fern", ownerEmail: "bea@fern.example", status: "live" });
  await signups.set("moth", { shopId: "moth", ownerEmail: OLD, accountId: "uid-old", language: "fr" });
  for (const [shop, email, role] of [["moth", OLD, "owner"], ["fern", OLD, "staff"], ["moth", "sam@example.com", "staff"]]) {
    await memberships.set(shop, email, { shopId: shop, email, role, title: "kept" });
    await shopData.set(shop, `members/${email}`, { role });
  }
  const billed = [];
  const billing = { moveOwner: async (shopId, to) => void billed.push([shopId, to]), letGoOfCard: async (id) => void billed.push(["card", id]) };
  const make = (over = {}) => createAccountMove({ registry, shopData, memberships, signups, billing, storesOf: (row) => (row.shared ? stores : null), now: () => new Date("2026-12-28T12:00:00Z"), ...over });
  const ask = { from: OLD, to: "Ada.New@Moth.example", fromAccountId: "uid-old", toAccountId: "uid-new", shops: ["moth"] };
  return { registry, shopData, memberships, signups, stores, billed, make, ask };
}

async function assertMoved(w) {
  assert.equal((await w.registry.getShop("moth")).ownerEmail, NEW);
  for (const store of Object.values(w.stores)) assert.equal(store.rows.get("moth").ownerEmail, NEW);
  assert.equal(w.stores.records.rows.get("moth").served, "kept", "only the owner's address is written");
  assert.deepEqual(w.stores.liveRecords.rows.get("moth"), { tenant: "t1", ownerEmail: NEW });
  assert.equal((await w.shopData.get("moth", `members/${NEW}`)).role, "owner");
  assert.equal(await w.shopData.get("moth", `members/${OLD}`), null);
  assert.equal((await w.shopData.get("moth", "members/sam@example.com")).role, "staff", "the team stays");
  const { ownerEmail, accountId, language } = await w.signups.get("moth");
  assert.deepEqual({ ownerEmail, accountId, language }, { ownerEmail: NEW, accountId: "uid-new", language: "fr" });
  assert.deepEqual((await w.memberships.listByEmail(OLD)), []);
  assert.deepEqual((await w.memberships.listByEmail(NEW)).map((m) => [m.shopId, m.role, m.title]).sort(), [["fern", "staff", "kept"], ["moth", "owner", "kept"]]);
  assert.equal((await w.shopData.get("fern", `members/${NEW}`)).role, "staff", "somebody else's shop: the same role, never owner");
  assert.equal(await w.shopData.get("fern", `members/${OLD}`), null);
  assert.equal((await w.registry.getShop("fern")).ownerEmail, "bea@fern.example");
}

test("the shops, the bill, the team places and the shop's own records go to the new address; the old one is let out", async () => {
  const w = await world();
  assert.deepEqual(await w.make()(w.ask), { moved: ["moth"], teams: ["fern"], places: 3 });
  await assertMoved(w);
  assert.deepEqual(w.billed, [["moth", { from: OLD, to: NEW, accountId: "uid-new" }], ["card", "uid-old"]]);
});

test("cut short after any write, the same move again finishes it", async () => {
  // Every write is numbered; the move is stopped at each one in turn, then run again.
  const writes = (w, stopAt) => {
    let n = 0;
    const counted = (target, names) => new Proxy(target, { get: (on, name) => (names.includes(name) ? async (...args) => { n += 1; if (n === stopAt) throw new Error("the line dropped"); return on[name](...args); } : on[name]) });
    const stores = Object.fromEntries(Object.entries(w.stores).map(([k, s]) => [k, counted(s, ["set"])]));
    return { move: w.make({ registry: counted(w.registry, ["updateShop"]), shopData: counted(w.shopData, ["set", "remove"]), memberships: counted(w.memberships, ["set", "remove"]), signups: counted(w.signups, ["set"]), storesOf: (row) => (row.shared ? stores : null) }), count: () => n };
  };
  const whole = await world();
  const run = writes(whole, 0);
  await run.move(whole.ask);
  assert.ok(run.count() >= 12, `${run.count()} writes`);
  for (let stopAt = 1; stopAt <= run.count(); stopAt += 1) {
    const w = await world();
    await assert.rejects(writes(w, stopAt).move(w.ask), /the line dropped/);
    await w.make()(w.ask);
    await assertMoved(w);
  }
});

test("a shop whose own record can't be trusted stops the move before anything is written", async () => {
  for (const spoil of [(rows) => rows.delete("moth"), (rows) => rows.set("moth", { tenant: "t2", ownerEmail: OLD }), (rows) => rows.set("moth", { tenant: "t1", ownerEmail: "eve@example.com" })]) {
    const w = await world();
    spoil(w.stores.records.rows);
    await assert.rejects(w.make()(w.ask), { status: 409, message: /nothing was moved/ });
    assert.equal(await w.shopData.get("moth", `members/${NEW}`), null);
    assert.equal(w.billed.length, 0);
  }
});

test("a shop sold to somebody else since is left alone, and two addresses that are the same move nothing", async () => {
  const w = await world();
  await w.registry.updateShop("moth", { ownerEmail: "buyer@example.com" });
  assert.deepEqual((await w.make()(w.ask)).moved, []);
  assert.equal((await w.registry.getShop("moth")).ownerEmail, "buyer@example.com");
  await assert.rejects(w.make()({ ...w.ask, to: " ADA@moth.example" }), { status: 409 });
  await assert.rejects(w.make()({ ...w.ask, toAccountId: null }), { status: 409 });
});
