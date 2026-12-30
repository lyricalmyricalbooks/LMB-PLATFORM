// Moving an account to a new address (moveAccount.js): everything the old address held is the new one's, the old one is
// let out, nothing else is touched, a shop that can't be checked stops it all, and a move cut short is finished by the next.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createAccountMove } from "./moveAccount.js";
import { fakeAccountStores, fakeShopData } from "./fakes.js";
import { createAccounts } from "./accounts.js";
import { fakeFrontDoorStores, fakeSignupStores } from "../signup/fakes.js";
import { platformSettings } from "../services/settings.js";
import { fakeRegistry } from "../setup/fakes.js";
import { fakeStockroomData } from "../services/billing/closingFakes.js";
import { staffMoved } from "./moveDesk.js";
import { fakeSupportStore } from "../services/support/fakes.js";
import { fakeAppStore } from "../services/apps/fakes.js";
import { moveInvites } from "./moveInvites.js";
import { catalogMoved, ownersMoved } from "./moveBooks.js";

const [OLD, NEW] = ["ada@moth.example", "ada.new@moth.example"];
const recordStore = (rows) => ({
  rows, get: async (id) => structuredClone(rows.get(id) ?? null),
  set: async (id, data, options) => void rows.set(id, options?.fields ? { ...rows.get(id), ...Object.fromEntries(options.fields.map((f) => [f, data[f]])) } : data),
});

async function world() {
  const registry = fakeRegistry();
  const shopData = fakeShopData();
  const { memberships } = fakeAccountStores();
  const { signups, accounts } = fakeSignupStores();
  const { presses } = fakeFrontDoorStores();
  // As sign-up leaves it: the owner is on their own account's list, with no place on the team.
  await accounts.set("uid-old", { accountId: "uid-old", email: OLD, name: "Ada", shops: { moth: "owner" } });
  await signups.set("later", { shopId: "later", ownerEmail: OLD, accountId: "uid-old", status: "waiting" });
  await presses.set("p1", { pressId: "p1", ownerUid: "uid-old", ownerEmail: OLD, status: "setup" });
  const own = (email) => ({ tenant: "t1", ownerEmail: email, status: "live", served: "kept" });
  const stores = { records: recordStore(new Map([["moth", own(OLD)]])), stockroomRecords: recordStore(new Map([["moth", own(OLD)]])), liveRecords: recordStore(new Map([["moth", { tenant: "t1", ownerEmail: OLD }]])) };
  await registry.createShop("moth", { shopId: "moth", pressName: "Moth Press", ownerEmail: "Ada@Moth.example", status: "live", shared: true, tenant: "t1", projectId: "lmb-test-shop" });
  await registry.createShop("fern", { shopId: "fern", pressName: "Fern", ownerEmail: "bea@fern.example", status: "live" });
  await signups.set("moth", { shopId: "moth", ownerEmail: OLD, accountId: "uid-old", language: "fr" });
  for (const [shop, email, role] of [["fern", OLD, "staff"], ["moth", "sam@example.com", "staff"]]) {
    await memberships.set(shop, email, { shopId: shop, email, role, title: "kept" });
    await shopData.set(shop, `members/${email}`, { role });
  }
  await shopData.set("moth", `members/${OLD}`, { role: "owner" });
  const billed = [];
  const billing = { moveOwner: async (shopId, to) => void billed.push([shopId, to]), letGoOfCard: async (id) => void billed.push(["card", id]) };
  const make = (over = {}) => createAccountMove({ registry, shopData, accounts, memberships, signups, presses, billing, storesOf: (row) => (row.shared ? stores : null), now: () => new Date("2026-12-28T12:00:00Z"), ...over });
  const ask = { from: OLD, to: "Ada.New@Moth.example", fromAccountId: "uid-old", toAccountId: "uid-new", shops: ["moth"] };
  return { registry, shopData, accounts, presses, memberships, signups, stores, billed, make, ask };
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
  assert.deepEqual((await w.memberships.listByEmail(NEW)).map((m) => [m.shopId, m.role, m.title]).sort(), [["fern", "staff", "kept"]]);
  assert.ok((await w.memberships.listByEmail(NEW)).every((m) => m.accountId === "uid-new"), "the place names the new sign-in, never the lost one");
  assert.equal((await w.shopData.get("fern", `members/${NEW}`)).role, "staff", "somebody else's shop: the same role, never owner");
  assert.equal(await w.shopData.get("fern", `members/${OLD}`), null);
  assert.equal((await w.registry.getShop("fern")).ownerEmail, "bea@fern.example");
  // What each of them sees on their own page (accounts.js), and what was still being set up.
  const seen = createAccounts({ accounts: w.accounts, memberships: w.memberships, invites: fakeAccountStores().invites, registry: w.registry, shopData: w.shopData, settings: platformSettings({}) });
  const shops = async (uid, email) => (await seen.myShops({ uid, email, email_verified: true })).shops.map((s) => [s.shopId, s.role]).sort();
  assert.deepEqual(await shops("uid-new", NEW), [["fern", "staff"], ["moth", "owner"]]);
  assert.deepEqual(await shops("uid-old", OLD), []);
  assert.deepEqual([(await w.signups.get("later")).ownerEmail, (await w.signups.get("later")).accountId], [NEW, "uid-new"]);
  assert.deepEqual([(await w.presses.get("p1")).ownerUid, (await w.presses.get("p1")).ownerEmail], ["uid-new", NEW]);
}

test("the shops, the bill, the team places and the shop's own records go to the new address; the old one is let out", async () => {
  const w = await world();
  assert.deepEqual(await w.make()(w.ask), { moved: ["moth"], teams: ["fern"] });
  await assertMoved(w);
  const to = { from: OLD, to: NEW, accountId: "uid-new", fromAccountId: "uid-old" };
  assert.deepEqual(w.billed, [["moth", to], ["later", to], ["card", "uid-old"]]);
});

test("cut short after any write, the same move again finishes it", async () => {
  // Every write is numbered; the move is stopped at each one in turn, then run again.
  const writes = (w, stopAt) => {
    let n = 0;
    const counted = (target, names) => new Proxy(target, { get: (on, name) => (names.includes(name) ? async (...args) => { n += 1; if (n === stopAt) throw new Error("the line dropped"); return on[name](...args); } : on[name]) });
    const stores = Object.fromEntries(Object.entries(w.stores).map(([k, s]) => [k, counted(s, ["set"])]));
    return { move: w.make({ registry: counted(w.registry, ["updateShop"]), shopData: counted(w.shopData, ["set", "remove"]), memberships: counted(w.memberships, ["set", "remove"]), signups: counted(w.signups, ["set"]), accounts: counted(w.accounts, ["set"]), presses: counted(w.presses, ["update"]), storesOf: (row) => (row.shared ? stores : null) }), count: () => n };
  };
  const whole = await world();
  const run = writes(whole, 0);
  await run.move(whole.ask);
  assert.ok(run.count() >= 14, `${run.count()} writes`);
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

test("a deleted shop and one still being made don't hold the others up, and change only on the platform", async () => {
  const w = await world();
  await w.registry.createShop("gone", { shopId: "gone", pressName: "Gone", ownerEmail: OLD, status: "deleted", shared: true, tenant: "t9", projectId: "lmb-test-shop" });
  await w.registry.createShop("soon", { shopId: "soon", pressName: "Soon", ownerEmail: OLD, status: "creating", shared: true });
  assert.deepEqual((await w.make()({ ...w.ask, shops: ["gone", "soon", "moth"] })).moved, ["gone", "soon", "moth"]);
  await assertMovedShop(w, "gone");
  await assertMovedShop(w, "soon");
  assert.equal((await w.registry.getShop("moth")).ownerEmail, NEW);
});
async function assertMovedShop(w, shopId) {
  assert.equal((await w.registry.getShop(shopId)).ownerEmail, NEW);
  assert.equal(await w.shopData.get(shopId, `members/${NEW}`), null, "nothing is written into a shop that isn't there");
}

test("the new address never ends up with less than it had", async () => {
  const w = await world();
  // Its own shop, where the old address helped; and somebody else's, where both had a place.
  await w.registry.createShop("mine", { shopId: "mine", pressName: "Mine", ownerEmail: NEW, status: "live" });
  await w.registry.createShop("both", { shopId: "both", pressName: "Both", ownerEmail: "cy@example.com", status: "live" });
  await w.registry.createShop("co", { shopId: "co", pressName: "Co", ownerEmail: "cy@example.com", status: "live" });
  await w.registry.createShop("more", { shopId: "more", pressName: "More", ownerEmail: "cy@example.com", status: "live" });
  for (const [shopId, email, role] of [["mine", OLD, "staff"], ["both", OLD, "author"], ["both", NEW, "staff"], ["co", OLD, "owner"], ["co", NEW, "staff"], ["more", OLD, "staff"], ["more", NEW, "bookkeeper"]]) {
    await w.memberships.set(shopId, email, { shopId, email, role });
    await w.shopData.set(shopId, `members/${email}`, { role });
  }
  await w.make()(w.ask);
  assert.equal(await w.memberships.get("mine", NEW), null, "the owner has no place on their own team to be less than the owner");
  assert.equal((await w.memberships.get("both", NEW)).role, "staff");
  assert.equal((await w.memberships.get("co", NEW)).role, "owner");
  assert.equal((await w.shopData.get("co", `members/${NEW}`)).role, "owner");
  assert.equal((await w.shopData.get("more", `members/${NEW}`)).role, "staff", "the bigger of the two");
  for (const shopId of ["mine", "both", "co", "more"]) assert.deepEqual([await w.memberships.get(shopId, OLD), await w.shopData.get(shopId, `members/${OLD}`)], [null, null]);
});

test("help given for today only still ends today, and somebody taken off a team isn't put back", async () => {
  const w = await world();
  const until = "2026-12-29T05:00:00.000Z";
  // As the shop's database answers: a time comes back as words, and has to go back as a time.
  await w.shopData.set("fern", `members/${OLD}`, { role: "fairHelper", name: "Ada", until, lastSignInAt: "2026-12-28T09:00:00Z" });
  await w.registry.createShop("left", { shopId: "left", pressName: "Left", ownerEmail: "cy@example.com", status: "live" });
  await w.memberships.set("left", OLD, { shopId: "left", email: OLD, role: "staff" });
  await w.make()(w.ask);
  const moved = await w.shopData.get("fern", `members/${NEW}`);
  assert.ok(moved.until instanceof Date);
  assert.equal(moved.until.toISOString(), until);
  assert.deepEqual([moved.role, moved.name, moved.lastSignInAt], ["fairHelper", "Ada", undefined]);
  assert.equal((await w.memberships.get("fern", NEW)).role, "fairHelper", "the shop's own list is the truth");
  assert.deepEqual([await w.shopData.get("left", `members/${NEW}`), await w.memberships.get("left", NEW), await w.memberships.get("left", OLD)], [null, null, null]);
});

test("an author's books go with them: the stockroom shows them to the new address and its rules stop trusting the old one", async () => {
  const w = await world();
  const stockroomData = fakeStockroomData();
  await w.shopData.set("fern", `members/${OLD}`, { role: "author" });
  await w.memberships.set("fern", OLD, { shopId: "fern", email: OLD, role: "author" });
  const catalog = { b1: { title: "Moths", authorEmail: "Ada@Moth.example " }, b2: { title: "Wasps", authorEmail: "bo@example.com" }, b3: { title: "Bees" }, _meta: { x: 1 } };
  await stockroomData.set("fern", "settings/catalog", { data: JSON.stringify(catalog), ts: 1, kept: true });
  await stockroomData.set("fern", "settings/bookOwners", { b1: OLD, b2: "bo@example.com", authorEmails: { "ada@moth,example": true, "bo@example,com": true } });
  await stockroomData.set("moth", "settings/catalog", { data: JSON.stringify({ m1: { authorEmail: OLD } }), ts: 1 });
  const move = w.make({ stockroomData });
  await move(w.ask);
  const after = await stockroomData.get("fern", "settings/catalog");
  assert.deepEqual(JSON.parse(after.data), { ...catalog, b1: { title: "Moths", authorEmail: NEW } });
  assert.deepEqual([after.kept, after.ts], [true, Date.parse("2026-12-28T12:00:00Z")]);
  assert.deepEqual(await stockroomData.get("fern", "settings/bookOwners"), { b1: NEW, b2: "bo@example.com", authorEmails: { "ada,new@moth,example": true, "bo@example,com": true } });
  assert.equal(JSON.parse((await stockroomData.get("moth", "settings/catalog")).data).m1.authorEmail, NEW, "their own shop's books too");
  // Cut short before the platform's own row was taken off: the next try finishes, and changes nothing twice.
  await w.memberships.set("fern", OLD, { shopId: "fern", email: OLD, role: "author" });
  await move(w.ask);
  assert.deepEqual(await stockroomData.get("fern", "settings/catalog"), after);
});

test("a stockroom that isn't there, has no books of theirs, or can't be read is left alone", async () => {
  assert.equal(catalogMoved(null, OLD, NEW, 1), null);
  assert.equal(catalogMoved({ data: "{" + OLD }, OLD, NEW, 1), null);
  assert.equal(catalogMoved({ data: JSON.stringify({ a: { note: OLD } }) }, OLD, NEW, 1), null);
  assert.equal(ownersMoved(null, OLD, NEW), null);
  assert.equal(ownersMoved({ b: "bo@example.com", authorEmails: { "bo@example,com": true } }, OLD, NEW), null);
  assert.deepEqual(ownersMoved({ authorEmails: { "ada@moth,example": true } }, OLD, NEW), {}, "a name left behind on the list goes");
  const w = await world();
  await w.make({ stockroomData: fakeStockroomData({ isReady: () => false }) })(w.ask);
  await assertMoved(w);
});

test("a shop whose stockroom still uses the older store has its books moved there too", async () => {
  const w = await world();
  const kept = { "moth bookOwners": { m1: OLD, authorEmails: { "ada@moth,example": true } }, "moth catalog": { data: JSON.stringify({ m1: { title: "Moths", authorEmail: OLD } }), ts: 1 } };
  const liveSettings = { change: async (shopId, key, fn) => { const next = fn(kept[`${shopId} ${key}`] ?? null); if (next) kept[`${shopId} ${key}`] = next; } };
  // Its Firestore is there and has no catalogue in it yet, as a new shop's is.
  await w.make({ stockroomData: fakeStockroomData(), storesOf: (row) => (row.shared ? { ...w.stores, liveSettings } : null) })(w.ask);
  assert.deepEqual(kept["moth bookOwners"], { m1: NEW, authorEmails: { "ada,new@moth,example": true } });
  assert.equal(JSON.parse(kept["moth catalog"].data).m1.authorEmail, NEW);
});

test("somebody who already helped in the shop they get back becomes its owner, not still its helper", async () => {
  const w = await world();
  await w.memberships.set("moth", NEW, { shopId: "moth", email: NEW, role: "author" });
  await w.shopData.set("moth", `members/${NEW}`, { role: "author" });
  await w.make()(w.ask);
  await assertMoved(w);
  assert.equal(await w.memberships.get("moth", NEW), null);
});

test("somebody who takes bookings keeps them: their place at the desk, their shifts and their daily list go to the new address", async () => {
  const w = await world();
  const people = [{ id: "s1", name: "Ada", email: "Ada@moth.example", active: true }, { id: "s2", name: "Bo", email: "bo@example.com", active: true }];
  await w.shopData.set("fern", "bookingSettings/main", { staff: people, hours: { mon: 1 } });
  await w.shopData.set("fern", "timeClock/c1", { email: OLD, day: "2026-12-28", open: true });
  await w.shopData.set("fern", "rota/r1", { email: OLD, day: "2026-12-29" });
  await w.shopData.set("fern", "rota/r2", { email: "bo@example.com", day: "2026-12-29" });
  await w.shopData.set("fern", "timeOff/t1", { email: OLD, status: "waiting" });
  await w.make()(w.ask);
  assert.deepEqual(await w.shopData.get("fern", "bookingSettings/main"), { staff: [{ ...people[0], email: NEW }, people[1]], hours: { mon: 1 } });
  assert.deepEqual(await w.shopData.get("fern", "timeClock/c1"), { email: NEW, day: "2026-12-28", open: true });
  assert.deepEqual([(await w.shopData.get("fern", "rota/r1")).email, (await w.shopData.get("fern", "rota/r2")).email, (await w.shopData.get("fern", "timeOff/t1")).email], [NEW, "bo@example.com", NEW]);
  assert.equal(staffMoved(undefined, OLD, NEW), null);
  assert.equal(staffMoved([people[1]], OLD, NEW), null);
  assert.deepEqual(staffMoved([{ id: "a", email: OLD }, { id: "b", email: NEW }], OLD, NEW).map((p) => p.email), ["", NEW], "never two people at one address, and no list to the lost one");
});

test("a shop on a server of its own is refused before anything moves, because its owner is written into that server", async () => {
  const w = await world();
  await w.registry.updateShop("moth", { shared: false });
  await assert.rejects(w.make({ needsRecord: true })(w.ask), (error) => error.nothingMoved === true && /server of its own/.test(error.message));
  assert.equal(await w.shopData.get("moth", `members/${NEW}`), null);
  // Somebody else's shop on a server of its own is only a team place, and that moves as before.
  await w.make({ needsRecord: true })({ ...w.ask, shops: [] });
  assert.equal((await w.memberships.get("fern", NEW)).role, "staff");
});

test("a shop that changes while it is being moved leaves a move to finish, never one that can be called off", async () => {
  const w = await world();
  let reads = 0;
  const records = { ...w.stores.records, get: async (id) => { reads += 1; const doc = await w.stores.records.get(id); return reads === 2 ? { ...doc, tenant: "another" } : doc; } };
  await assert.rejects(w.make({ storesOf: () => ({ ...w.stores, records }) })(w.ask), (error) => error.nothingMoved === undefined && /changed while/.test(error.message));
  assert.equal((await w.shopData.get("moth", `members/${NEW}`)).role, "owner", "something was written, so it isn't called nothing");
  await w.make()(w.ask);
  await assertMoved(w);
});

test("help that has run out is never carried over, and never takes the place of help that hasn't", async () => {
  const w = await world();
  await w.shopData.set("fern", `members/${OLD}`, { role: "fairHelper", until: "2026-12-20T05:00:00.000Z" });
  await w.shopData.set("fern", `members/${NEW}`, { role: "provider" });
  await w.memberships.set("fern", NEW, { shopId: "fern", email: NEW, role: "provider" });
  await w.make()(w.ask);
  assert.deepEqual(await w.shopData.get("fern", `members/${NEW}`), { role: "provider" });
  assert.equal((await w.memberships.get("fern", NEW)).role, "provider");
  assert.deepEqual([await w.shopData.get("fern", `members/${OLD}`), await w.memberships.get("fern", OLD)], [null, null]);
});

test("a shop whose stockroom's live database can't be reached is refused before anything moves", async () => {
  const w = await world();
  const { liveRecords: _live, ...stores } = w.stores;
  await assert.rejects(w.make({ needsRecord: true, storesOf: () => stores })(w.ask), (error) => error.nothingMoved === true && /can’t be reached/.test(error.message));
  assert.equal((await w.registry.getShop("moth")).ownerEmail, "Ada@Moth.example");
});

test("conversations with support and registered apps go with them, so no answer and no secret is left with the lost address", async () => {
  const w = await world();
  const support = fakeSupportStore();
  const apps = fakeAppStore();
  await support.put("t1", { id: "t1", email: OLD, subject: "Help", messages: [{ from: "press", by: OLD, body: "Hi" }], revision: 3 });
  await support.put("t2", { id: "t2", email: "bo@example.com", messages: [] });
  await apps.put("app_1", { appId: "app_1", makerEmail: OLD, makerAccountId: "uid-old", name: "Labels" });
  // Answered at the very moment it moves: the answer is kept.
  const save = support.saveRevision;
  let first = true;
  support.saveRevision = async (id, ticket, expected) => {
    if (first) { first = false; await save(id, { ...(await support.get(id)), answered: true, revision: 4 }, 3); }
    return save(id, ticket, expected);
  };
  await w.make({ support, apps })(w.ask);
  const moved = await support.get("t1");
  assert.deepEqual([moved.email, moved.answered, moved.messages[0].by, moved.revision], [NEW, true, OLD, 5]);
  assert.deepEqual([(await support.listByEmail(OLD)).length, (await support.get("t2")).email], [0, "bo@example.com"]);
  const app = await apps.get("app_1");
  assert.deepEqual([app.makerEmail, app.makerAccountId, app.name], [NEW, "uid-new", "Labels"]);
});

test("a deleted shop, or one still being made, on a server of its own never holds the rest of the move back", async () => {
  const w = await world();
  await w.registry.createShop("gone", { shopId: "gone", pressName: "Gone", ownerEmail: OLD, status: "deleted" });
  await w.registry.createShop("soon", { shopId: "soon", pressName: "Soon", ownerEmail: OLD, status: "creating" });
  await w.make({ needsRecord: true })({ ...w.ask, shops: ["gone", "soon", "moth"] });
  await assertShopsMoved(w, ["gone", "soon", "moth"]);
});
async function assertShopsMoved(w, shops) {
  for (const shopId of shops) assert.equal((await w.registry.getShop(shopId)).ownerEmail, NEW, shopId);
  assert.equal(await w.shopData.get("soon", `members/${NEW}`), null, "nothing is written into a shop that isn't there yet");
}

test("an author whose books are where the live database can't be reached is refused first; any other place on that team isn't", async () => {
  const w = await world();
  const make = () => w.make({ needsRecord: true, stockroomData: fakeStockroomData() });
  await w.memberships.set("fern", OLD, { shopId: "fern", email: OLD, role: "author" });
  await assert.rejects(make()(w.ask), (error) => error.nothingMoved === true && /books are in it/.test(error.message));
  assert.equal((await w.registry.getShop("moth")).ownerEmail, "Ada@Moth.example");
  await w.memberships.set("fern", OLD, { shopId: "fern", email: OLD, role: "staff", title: "kept" });
  await make()(w.ask);
  await assertMoved(w);
});

test("a place that stays is kept over help for today only, whichever address had it", async () => {
  const today = { role: "fairHelper", until: "2026-12-29T05:00:00.000Z" };
  for (const [had, already] of [[today, { role: "provider" }], [{ role: "provider" }, today]]) {
    const w = await world();
    await w.shopData.set("fern", `members/${OLD}`, had);
    await w.shopData.set("fern", `members/${NEW}`, already);
    await w.memberships.set("fern", NEW, { shopId: "fern", email: NEW, role: already.role });
    await w.make()(w.ask);
    const kept = await w.shopData.get("fern", `members/${NEW}`);
    assert.deepEqual([kept.role, kept.until, (await w.memberships.get("fern", NEW)).role], ["provider", undefined, "provider"]);
  }
});

const INVITE = { shopId: "fern", email: OLD, role: "bookkeeper", invitedBy: "bea@fern.example", createdAt: "2026-12-27T10:00:00.000Z", expiresAt: "2099-01-03T10:00:00.000Z", tokenHash: "x" };
async function inviteWorld(rows) {
  const registry = fakeRegistry();
  for (const [shopId, ownerEmail] of [["fern", "bea@fern.example"], ["moth", NEW]]) await registry.createShop(shopId, { shopId, pressName: shopId, ownerEmail, status: "live" });
  const { memberships, invites } = fakeAccountStores();
  for (const row of rows) await invites.set(row.id, { ...INVITE, ...row });
  const [sent, logged] = [[], []];
  let n = 0;
  const at = "2026-12-28T12:00:00.000Z";
  const make = (over = {}) => moveInvites({ registry, memberships, invites, token: () => `secret-${n += 1}`, log: async (shopId, what, detail) => void logged.push([shopId, what, detail.email]), sendInvite: async (one) => void sent.push(one), ...over });
  const run = async (over) => { await make(over).stop({ from: OLD, at }); return make(over).again({ from: OLD, to: NEW, at }); };
  const open = async (email) => (await invites.listByEmail(email)).filter((i) => !i.cancelledAt && !i.acceptedAt);
  return { registry, memberships, invites, sent, logged, run, open, make, at };
}

test("an invite waiting at the lost address stops working there and is offered to the new one, once", async () => {
  const w = await inviteWorld([{ id: "a" }]);
  assert.deepEqual(await w.run(), { again: ["fern"], failed: [], cancelled: [] });
  assert.equal((await w.invites.get("a")).cancelledBy, "address-lost");
  const [again] = await w.open(NEW);
  assert.deepEqual([again.role, again.invitedBy, again.expiresAt, again.insteadOf], ["bookkeeper", "bea@fern.example", INVITE.expiresAt, "a"], "the same place, for no longer than before");
  assert.equal(w.sent.length, 1);
  assert.equal(w.sent[0].invite.email, NEW);
  assert.ok(!JSON.stringify([...w.invites.rows.values()]).includes(w.sent[0].secret), "the link's secret is only in the email");
  assert.deepEqual(w.logged, [["fern", "invite-cancelled", OLD], ["fern", "invite-sent", NEW]], "the shop's own record says so");
  assert.deepEqual(await w.run(), { again: [], failed: [], cancelled: [] }, "a second run finds nothing left");
  assert.equal(w.sent.length, 1);
});

test("invites that are used, over, or not needed at the new address are never sent again", async () => {
  const w = await inviteWorld([
    { id: "used", acceptedAt: "2026-12-27T11:00:00.000Z" }, { id: "over", expiresAt: "2026-12-28T11:00:00.000Z" }, { id: "taken", cancelledAt: "2026-12-27T11:00:00.000Z", cancelledBy: "bea@fern.example" },
    { id: "mine", shopId: "moth" }, { id: "left", invitedBy: "gone@fern.example" }, { id: "nowhere", shopId: "erased" },
  ]);
  assert.deepEqual((await w.run()).cancelled.sort(), ["erased", "fern", "moth"], "their own shop, a sender who no longer owns it, a shop that isn't there");
  assert.equal((await w.invites.get("used")).cancelledAt, undefined);
  assert.equal((await w.invites.get("taken")).cancelledBy, "bea@fern.example");
  const team = await inviteWorld([{ id: "a" }]);
  await team.memberships.set("fern", NEW, { shopId: "fern", email: NEW, role: "staff" });
  assert.deepEqual((await team.run()).cancelled, ["fern"]);
  const asked = await inviteWorld([{ id: "a" }, { id: "b", email: NEW, role: "owner" }]);
  assert.deepEqual((await asked.run()).cancelled, ["fern"]);
  assert.equal((await asked.open(NEW))[0].id, "b", "the invite they already had stays");
  assert.equal(w.sent.length + team.sent.length + asked.sent.length, 0);
});

test("an invite email that fails is said out loud, and a try cut short is finished by the next", async () => {
  const w = await inviteWorld([{ id: "a" }]);
  assert.deepEqual(await w.run({ sendInvite: async () => { throw new Error("no mail"); } }), { again: [], failed: ["fern"], cancelled: [] });
  assert.equal((await w.open(OLD)).length, 0);
  assert.equal((await w.open(NEW)).length, 1, "still good if the email did arrive, and the owner can send another");
  assert.deepEqual(await w.run(), { again: [], failed: [], cancelled: [] });

  // Stopped after the old ones were cancelled, and once more after the new invite was written but not sent.
  const cut = await inviteWorld([{ id: "a" }]);
  await cut.make().stop({ from: OLD, at: cut.at });
  await cut.invites.set("half", { ...INVITE, id: "half", email: NEW, insteadOf: "a" });
  assert.deepEqual(await cut.run(), { again: ["fern"], failed: [], cancelled: [] });
  assert.ok((await cut.invites.get("half")).cancelledAt, "its link was never sent, so nobody could open it");
  assert.equal((await cut.open(NEW)).length, 1);
});

test("a move stops the lost address's invites first, clears its calendars in every shop, and offers the invites again last", async () => {
  const w = await world();
  const order = [];
  const calendars = { forgetAccount: async (shopId, email) => void order.push(["calendar", shopId, email]) };
  const invites = {
    stop: async ({ from }) => void order.push(["stop", from, (await w.registry.getShop("moth")).ownerEmail]),
    again: async (ask) => { order.push(["again", ask.from, ask.to, (await w.memberships.get("fern", NEW))?.role]); return { again: ["oak"], failed: [], cancelled: [] }; },
  };
  const result = await w.make({ calendars, invites })(w.ask);
  assert.deepEqual(order, [["stop", OLD, "Ada@Moth.example"], ["calendar", "moth", OLD], ["calendar", "fern", OLD], ["again", OLD, NEW, "staff"]]);
  assert.deepEqual(result.invited, { again: ["oak"], failed: [], cancelled: [] });
  // The calendar can't be reached: the place on the team is still in the old name, so the next try finds it again.
  const stuck = await world();
  await assert.rejects(stuck.make({ calendars: { forgetAccount: async () => { throw new Error("not now"); } } })(stuck.ask));
  assert.ok(await stuck.shopData.get("moth", `members/${OLD}`));
  await stuck.make({ calendars })(stuck.ask);
  assert.equal(await stuck.shopData.get("moth", `members/${OLD}`), null);
});
