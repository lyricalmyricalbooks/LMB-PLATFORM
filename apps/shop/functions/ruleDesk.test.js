import { expect, test } from "vitest";
import { createRequire } from "node:module";
import { makeDb } from "./memoryDb.fakes.mjs";
import { harness } from "./shopHarness.fakes.mjs";
const require = createRequire(import.meta.url);
const { ruleDesk } = require("./ruleDesk");
const { buildOrderDigest } = require("./orderDigest");

const ON = { big: { on: true, amount: 100 }, first: { on: true, todo: "add a card" }, regular: { on: true, times: 2, group: "Regulars" }, abroad: { on: true }, soldOut: { on: true } };
const order = (extra = {}) => ({ orderId: "1158", paymentStatus: "paid", total: 240, items: [{ title: "Mug" }], customer: { name: "Ana", email: "Ana@example.com", address: { country: "France" } }, ...extra });
function desk(seed, over = {}) {
  const db = makeDb(seed), mail = [];
  return { db, mail, ...ruleDesk({ db, remove: () => undefined, home: () => "CA", today: () => "2027-01-04", countryName: (c) => c, now: () => new Date("2027-01-04T12:00:00Z"), emailBigOrder: async (id) => { mail.push(id); }, ...over }) };
}

test("with every rule off, a paid order is left alone", async () => {
  const d = desk({});
  expect(await d.orderPaid("o1", order())).toEqual([]);
  expect([...d.db.store.keys()]).toEqual([]);
});

test("a big first order from abroad is marked, held and gets its reminder, once", async () => {
  const d = desk({ "ruleBook/main": ON, "order-operations/o1": { notes: "keep", activity: [{ message: "Paid" }] } });
  expect(await d.orderPaid("o1", order())).toEqual(["big", "first", "abroad"]);
  const ops = d.db.store.get("order-operations/o1");
  expect(ops).toMatchObject({ notes: "keep", marks: ["Big order"], todo: { text: "Add a card" }, hold: "Going to France. Check it before it leaves." });
  expect(ops.activity).toHaveLength(4);
  expect(d.db.store.get("ruleBook/runs")).toEqual({ month: "2027-01", counts: { big: 1, first: 1, abroad: 1 } });
  expect(await d.orderPaid("o1", order())).toEqual([]);
  expect(d.mail).toEqual(["o1"]);
});

test("the second order puts a customer in the group and keeps what was written about them", async () => {
  const id = require("crypto").createHash("sha256").update("ana@example.com").digest("hex");
  const d = desk({ "ruleBook/main": { regular: ON.regular }, "orders/o0": order(), "orders/o1": order(), "orders/test": order({ isTest: true }), [`customerNotes/${id}`]: { email: "ana@example.com", note: "Likes blue", tags: ["Press"] } });
  expect(await d.orderPaid("o1", order())).toEqual(["regular"]);
  expect(d.db.store.get(`customerNotes/${id}`)).toMatchObject({ note: "Likes blue", tags: ["Press", "Regulars"] });
});

test("a hold the owner already set stays theirs, and a failed email doesn't undo the mark", async () => {
  const d = desk({ "ruleBook/main": ON, "order-operations/o1": { hold: "Waiting for Sam" } }, { emailBigOrder: async () => { throw new Error("mail down"); } });
  await d.orderPaid("o1", order());
  expect(d.db.store.get("order-operations/o1")).toMatchObject({ hold: "Waiting for Sam", marks: ["Big order"] });
});

test("a sold out product hides, then comes back when stock lands, even if the rule is off by then", async () => {
  const some = { status: "published", trackInventory: true, stockLevel: 1 }, none = { ...some, stockLevel: 0 };
  const d = desk({ "ruleBook/main": ON, "books/b1": none });
  const ref = d.db.collection("books").doc("b1");
  expect(await d.productSaved(ref, some, none)).toBe("hide");
  const hidden = d.db.store.get("books/b1");
  expect(hidden).toMatchObject({ status: "draft", hiddenSoldOut: "2027-01-04T12:00:00.000Z" });
  d.db.store.set("ruleBook/main", {});
  d.db.store.set("books/b1", { ...hidden, stockLevel: 6 });
  expect(await d.productSaved(ref, hidden, d.db.store.get("books/b1"))).toBe("show");
  expect(d.db.store.get("books/b1").status).toBe("published");
});

test("stock that landed while the rule was deciding keeps the product on the website", async () => {
  const some = { status: "published", trackInventory: true, stockLevel: 1 };
  const d = desk({ "ruleBook/main": ON, "books/b1": { ...some, stockLevel: 9 } });
  expect(await d.productSaved(d.db.collection("books").doc("b1"), some, { ...some, stockLevel: 0 })).toBeNull();
  expect(d.db.store.get("books/b1").status).toBe("published");
});

test("the 8am email waits as many days as the rule says", () => {
  const now = Date.parse("2027-01-10T12:00:00Z");
  const waiting = [{ ...order(), id: "o1", paidAt: "2027-01-06T12:00:00Z" }];
  expect(buildOrderDigest(waiting, new Map(), now, 5).unshipped).toHaveLength(0);
  expect(buildOrderDigest(waiting, new Map(), now, 4).unshipped).toHaveLength(1);
  expect(buildOrderDigest(waiting, new Map(), now).unshipped).toHaveLength(1);
});

test("in the real shop, paying an order runs the rules and the owner's email goes out", async () => {
  const paid = order({ customer: { name: "Ana", email: "ana@example.com", address: { country: "Canada" } } });
  const h = harness({ mail: true, docs: { settings: { website: {} }, ruleBook: { main: { big: ON.big } }, orders: { o1: paid } } });
  await h.on.onOrderUpdated({ data: { before: { data: () => ({ ...paid, paymentStatus: "unpaid" }) }, after: { data: () => paid } }, params: { orderId: "o1" } });
  expect(h.docs["order-operations"].o1.marks).toEqual(["Big order"]);
  expect(h.emails.map((m) => m.subject).filter((s) => /Big order/.test(s))).toHaveLength(1);
});

test("a product Colophon took down stays hidden when its stock comes back", async () => {
  const hidden = { status: "draft", hiddenSoldOut: "2027-01-01T00:00:00Z", trackInventory: true, stockLevel: 0 };
  const d = desk({ "ruleBook/main": ON, "books/b1": { ...hidden, stockLevel: 6 }, "platform/takenDown": { items: { b1: { at: "2027-01-02", why: "No" } } } });
  expect(await d.productSaved(d.db.collection("books").doc("b1"), hidden, { ...hidden, stockLevel: 6 })).toBeNull();
  expect(d.db.store.get("books/b1").status).toBe("draft");
});
