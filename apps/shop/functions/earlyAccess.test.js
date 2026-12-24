// Early access to a launch (earlyAccess.js) and the hold taken before payment (stockHolds.js): who may buy before
// everyone else, how many, and what waits for launch day.
import { describe, expect, test } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { checkLine, cleanPlan, earlyAction, earlyBuyers, earlyDesk, guestId, hintOf, passFor, passHolder, piecesOf } = require("./earlyAccess");
const { reserveStock } = require("./stockHolds");
const { earlyAccessOf, earlyAccessOpen } = require("./shared/launchDay");
const { optOutId } = require("./marketingOptOut");
const { newsletterGroups } = require("./newsletterGroups");

const KEY = "k".repeat(64), ROUND = "r1", LAUNCH = Date.parse("2027-01-15T15:00:00Z"), HOUR = 3600000;
const EARLY = LAUNCH - 24 * HOUR, DURING = EARLY + HOUR;
const vase = { title: "Tall vase", slug: "tall-vase", status: "published", comingSoon: true, launchAt: new Date(LAUNCH).toISOString(), early: { round: ROUND, minutes: 1440, keep: 20, max: 2 }, trackInventory: true, stockLevel: 60 };
const MAYA = "maya@example.com", ID = guestId("vase", optOutId(MAYA)), PASS = passFor(KEY, "vase", ROUND, optOutId(MAYA));
const guest = { bookId: "vase", round: ROUND, email: MAYA, name: "Maya Lind", mail: "sent", orders: {} };

/** Firestore for these paths: documents by path, equality and "in" filters, batches and transactions. */
function fakeDb(docs) {
  const store = new Map(Object.entries(docs));
  const merge = (a, b) => { const out = { ...a }; for (const [k, v] of Object.entries(b)) out[k] = v && typeof v === "object" && !Array.isArray(v) && out[k] && typeof out[k] === "object" ? merge(out[k], v) : v; return out; };
  const put = (path, d, o) => store.set(path, o?.merge && store.has(path) ? merge(store.get(path), d) : d);
  const patch = (path, d) => store.set(path, { ...store.get(path), ...d });
  const snap = (path) => ({ id: path.split("/").pop(), exists: store.has(path), data: () => store.get(path), ref: ref(path) });
  const ref = (path) => ({ path, get: async () => snap(path), set: async (d, o) => put(path, d, o), update: async (d) => patch(path, d) });
  const query = (coll, tests = [], max = 1e9) => ({
    where: (f, op, v) => query(coll, [...tests, (d) => (op === "in" ? v.includes(d[f]) : d[f] === v)], max),
    limit: (n) => query(coll, tests, n), select: () => query(coll, tests, max), orderBy: () => query(coll, tests, max), doc: (id) => ref(`${coll}/${id}`),
    get: async () => ({ docs: [...store.keys()].filter((p) => p.startsWith(`${coll}/`) && tests.every((t) => t(store.get(p)))).slice(0, max).map(snap) }),
  });
  return {
    store, collection: (c) => query(c), getAll: async (...refs) => refs.map((r) => snap(r.path)),
    batch: () => { const work = []; return { set: (r, d, o) => work.push(() => put(r.path, d, o)), update: (r, d) => work.push(() => patch(r.path, d)), commit: async () => work.forEach((w) => w()) }; },
    runTransaction: async (fn) => {
      const work = [];
      const out = await fn({ get: async (r) => { if (work.length) throw new Error("read after write"); return r.path ? snap(r.path) : r.get(); }, set: (r, d, o) => work.push(() => put(r.path, d, o)), update: (r, d) => work.push(() => patch(r.path, d)) });
      work.forEach((w) => w());
      return out;
    },
  };
}
const shop = (more = {}) => fakeDb({ "books/vase": vase, [`launchGuests/${ID}`]: guest, ...more });

describe("the rule on the product", () => {
  test("opens its own time before the launch, moves with the date, and ends at the launch", () => {
    expect(earlyAccessOf(vase)).toEqual({ round: ROUND, minutes: 1440, keep: 20, max: 2, at: EARLY });
    expect([EARLY - 1, EARLY, LAUNCH - 1, LAUNCH].map((t) => earlyAccessOpen(vase, t))).toEqual([false, true, true, false]);
    for (const off of [{ ...vase, early: null }, { ...vase, launchAt: "" }, { ...vase, comingSoon: false }, { ...vase, early: { minutes: 60 } }]) expect(earlyAccessOf(off)).toBe(null);
  });
  test("a pass is for one person, one product and one launch", () => {
    const at = { key: KEY, bookId: "vase", round: ROUND };
    expect(passHolder(PASS, at)).toBe(optOutId(MAYA));
    for (const bad of ["", "x", PASS.slice(0, -1) + (PASS.endsWith("0") ? "1" : "0"), `${optOutId("eve@example.com")}.${PASS.split(".")[1]}`]) expect(passHolder(bad, at)).toBe("");
    for (const other of [{ bookId: "bowl" }, { round: "r2" }, { key: "" }]) expect(passHolder(PASS, { ...at, ...other })).toBe("");
  });
});

describe("a line at checkout", () => {
  const check = (db, more = {}) => checkLine(db, { key: async () => KEY, bookId: "vase", book: vase, pass: PASS, email: "Maya@Example.com ", pieces: 1, optOutId, now: DURING, ...more });
  test("lets the guest in, and nobody else", async () => {
    expect(await check(shop())).toEqual({ guest: ID });
    expect(await check(shop(), { now: EARLY - 1 })).toBe(null);
    expect(await check(shop(), { pass: "" })).toBe(null);
    expect(await check(shop(), { pass: passFor("wrong", "vase", ROUND, optOutId(MAYA)) })).toBe(null);
    expect(await check(fakeDb({ "books/vase": vase }))).toBe(null); // taken off the list
    expect(await check(shop({ [`launchGuests/${ID}`]: { ...guest, round: "old" } }))).toBe(null);
  });
  test("a passed-on link, or too many, says why", async () => {
    expect((await check(shop(), { email: "eve@example.com" })).code).toBe("early_email");
    expect((await check(shop(), { pieces: 3 })).code).toBe("early_limit");
  });
});

describe("the hold before payment", () => {
  const line = (quantity, more = {}) => [{ id: "vase", quantity, earlyGuest: ID, ...more }];
  const hold = (db, orderId, items, more = {}) => reserveStock(db, orderId, items, DURING, optOutId(MAYA).slice(0, 32), { early: true, ...more });
  test("counts what the person really bought, not a checkout they left", async () => {
    const db = shop();
    await hold(db, "A", line(2));
    expect(db.store.get(`launchGuests/${ID}`).orders).toEqual({ A: 2 });
    db.store.set("orders/A", { paymentStatus: "unpaid", status: "pending_payment" });
    await hold(db, "B", line(2)); // came back to it: fine
    db.store.set("orders/B", { paymentStatus: "paid", status: "processing" });
    await expect(hold(db, "C", line(1))).rejects.toMatchObject({ code: "early_limit" });
    db.store.set("orders/B", { paymentStatus: "refunded", status: "refunded" });
    await hold(db, "D", line(2));
  });
  test("one paid leaves room for one more", async () => {
    const db = shop({ [`launchGuests/${ID}`]: { ...guest, orders: { A: 1 } }, "orders/A": { paymentStatus: "paid" } });
    await expect(hold(db, "B", line(2))).rejects.toThrow(/1 more/);
    await hold(db, "B", line(1));
  });
  test("the kept pieces wait for launch day, over every size and what others are paying for", async () => {
    const few = { ...vase, stockLevel: 22, early: { ...vase.early, max: 0 } };
    await expect(hold(shop({ "books/vase": few }), "A", line(3))).rejects.toMatchObject({ code: "early_gone", available: 2 });
    const held = { "stock-holds/vase": { holds: { X: { lines: { _: 2 }, expiresAt: DURING + HOUR, owner: "someone" } } } };
    await expect(hold(shop({ "books/vase": few, ...held }), "A", line(1))).rejects.toThrow(/launch day/);
    const sized = { ...few, variants: [{ id: "s", stock: 15 }, { id: "l", stock: 6 }] };
    await expect(hold(shop({ "books/vase": sized }), "A", line(2, { variantId: "s" }))).rejects.toMatchObject({ code: "early_gone" });
    await hold(shop({ "books/vase": sized }), "A", line(1, { variantId: "s" }));
    // Launch day: all of them are for sale again.
    await reserveStock(shop({ "books/vase": few }), "A", line(22), LAUNCH, "", { early: true });
  });
  test("a payment that already went through is never refused for the person's limit", async () => {
    const db = shop({ [`launchGuests/${ID}`]: { ...guest, orders: { A: 2 } }, "orders/A": { paymentStatus: "paid" } });
    await reserveStock(db, "B", line(2), DURING, "o");
  });
  test("everyone else's checkouts are untouched", async () => {
    const db = fakeDb({ "books/mug": { title: "Mug", trackInventory: true, stockLevel: 3 } });
    await hold(db, "A", [{ id: "mug", quantity: 3 }]);
    expect(db.store.get("stock-holds/mug").holds.A.lines).toEqual({ _: 3 });
  });
});

describe("the owner's side", () => {
  const order = (email, name, total) => ({ customer: { email, name }, total, paymentStatus: "paid", createdAt: "2026-12-01T00:00:00.000Z" });
  const world = (docs = {}, now = EARLY - 10 * 60000) => {
    const db = fakeDb({ "books/vase": { ...vase, early: null }, "orders/1": order(MAYA, "Maya Lind", 400), "orders/2": order("tom@example.com", "Tom Okafor", 400), "orders/3": order("new@example.com", "New", 10), ...docs });
    const groups = newsletterGroups({ db, optOutId, currency: () => "CAD", now: () => now });
    return { db, desk: earlyDesk({ db, optOutId, groups, reachable: async () => new Set([MAYA]), optedOut: async () => new Set(), waiting: async () => [{ email: "last@example.com" }, { email: "first@example.com" }], now: () => now }) };
  };
  const choice = { on: true, who: "best", minutes: 1440, keep: 20, max: 2 };
  const books = async (db) => (await db.collection("books").where("comingSoon", "==", true).get()).docs;

  test("best customers get in, and only those who said yes to email are written to", async () => {
    const { db, desk } = world();
    expect(await desk.save("vase", choice)).toEqual({ saved: true });
    const { early } = db.store.get("books/vase");
    expect(early).toEqual({ round: expect.any(String), minutes: 1440, keep: 20, max: 2 }); // nothing about who
    expect(db.store.get("launches/vase").plan).toMatchObject({ who: "best", expected: { mailed: 1, others: 1, names: ["Maya Lind"] } });
    expect(await desk.open(await books(db))).toBe(1);
    expect(await desk.open(await books(db))).toBe(0);
    expect(db.store.get(`launchGuests/${ID}`)).toMatchObject({ round: early.round, mail: "waiting", name: "Maya Lind" });
    expect(db.store.get(`launchGuests/${guestId("vase", optOutId("tom@example.com"))}`).mail).toBe("none");
  });
  test("the first to join are the oldest names", async () => {
    const { desk } = world();
    expect((await desk.peopleFor({ who: "first", first: 1 }, "vase")).map((p) => p.email)).toEqual(["first@example.com"]);
    expect(await desk.peopleFor({ who: "group", groupId: "gone" }, "vase")).toEqual([]);
  });
  test("once it has opened, who gets in is settled; a new launch starts from nothing", async () => {
    const { db, desk } = world();
    await desk.save("vase", choice);
    await desk.open(await books(db));
    await desk.save("vase", { ...choice, who: "list", keep: 5 });
    expect(db.store.get("launches/vase").plan).toMatchObject({ who: "best", keep: 5 });
    await desk.save("vase", { on: false });
    expect(db.store.get("books/vase").early).toBe(null);
    expect(db.store.get("launches/vase").plan.who).toBe("best");
    await desk.save("vase", { on: false, reset: true });
    expect(db.store.get("launches/vase").plan).toBe(null);
  });
  test("says what is missing", () => {
    expect(cleanPlan(choice, { ...vase, launchAt: "" }, EARLY)).toMatch(/date/);
    expect(cleanPlan(choice, { ...vase, comingSoon: false }, EARLY)).toMatch(/on sale already/);
    expect(cleanPlan({ ...choice, who: "group" }, vase, EARLY)).toMatch(/group/);
    expect(cleanPlan({ ...choice, minutes: 0 }, vase, EARLY)).toMatch(/early/);
    expect([piecesOf(vase), piecesOf({}), piecesOf({ trackInventory: true, variants: [{ stock: 2 }, { stock: 3, notMade: true }] })]).toEqual([60, null, 2]);
  });
  test("each invitation goes once, only while it's open, and waits when the hour is full", async () => {
    const go = async (now, more = {}) => {
      const { db, desk } = world({ "books/vase": vase, [`launchGuests/${ID}`]: { ...guest, mail: "waiting" } }, now);
      const sent = [];
      const run = async () => desk.invite(await books(db), { enabled: true, claim: async () => true, send: async (g) => { sent.push(g.email); }, deadline: Infinity, ...more });
      await run(); await run();
      return { sent, mail: db.store.get(`launchGuests/${ID}`).mail };
    };
    expect(await go(DURING)).toEqual({ sent: [MAYA], mail: "sent" });
    expect(await go(EARLY - 1)).toEqual({ sent: [], mail: "waiting" });
    expect(await go(LAUNCH)).toEqual({ sent: [], mail: "waiting" });
    expect(await go(DURING, { claim: async () => false })).toEqual({ sent: [], mail: "waiting" });
    expect(await go(DURING, { enabled: false })).toEqual({ sent: [], mail: "off" });
  });
});

test("launch day knows who already bought", async () => {
  const db = shop({ [`launchGuests/${ID}`]: { ...guest, orders: { A: 1 } }, "orders/A": { paymentStatus: "paid" }, "launchGuests/vase__x": { ...guest, email: "tom@example.com", orders: { B: 1 } }, "orders/B": { paymentStatus: "unpaid" } });
  expect([...(await earlyBuyers(db, "vase", ROUND))]).toEqual([MAYA]);
  expect((await earlyBuyers(db, "vase", "")).size).toBe(0);
});

test("the product page is told only about the visitor themselves", async () => {
  const open = { ...vase, launchAt: new Date(Date.now() + HOUR).toISOString() };
  const db = shop({ "books/vase": open, [`launchGuests/${ID}`]: { ...guest, orders: { A: 1 } }, "orders/A": { paymentStatus: "paid" } });
  const ask = async (body, identity = null) => {
    let out;
    await earlyAction({ db, key: async () => KEY, identityOf: async () => identity, allowed: async () => true, optOutId })({ body: { bookId: "vase", ...body } }, { status: () => ({ json: (d) => { out = d; } }) });
    return out;
  };
  const yes = { early: true, pass: PASS, name: "Maya", email: "m…@example.com", max: 2, bought: 1 };
  expect(await ask({ pass: PASS })).toEqual(yes);
  expect(await ask({}, { email: MAYA, email_verified: true })).toEqual(yes);
  expect(await ask({}, { email: MAYA, email_verified: false })).toEqual({ early: false });
  expect(await ask({}, { email: "eve@example.com", email_verified: true })).toEqual({ early: false });
  expect(await ask({ pass: "nope" })).toEqual({ early: false });
  expect(hintOf("")).toBe("");
});
