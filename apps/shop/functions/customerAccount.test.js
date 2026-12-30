import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import crypto from "node:crypto";

const require = createRequire(import.meta.url);
const { customerAccountActions, openInvoices, ownCards } = require("./customerAccount");
const { applySaved, cleanAddresses, savedChanges } = require("./shared/customerLists");

/** A small in-memory Firestore: documents by path, equality queries, transactions and batches. */
function fakeDb(docs) {
  const snap = (path) => ({ id: path.split("/").pop(), exists: path in docs, data: () => docs[path] });
  const put = (path, data, options = {}) => {
    if (options.mergeFields) docs[path] = { ...(docs[path] || {}), ...Object.fromEntries(options.mergeFields.map((k) => [k, data[k]])) };
    else docs[path] = options.merge ? { ...(docs[path] || {}), ...data } : data;
  };
  const doc = (path) => ({ path, get: async () => snap(path), set: async (data, options) => put(path, data, options), collection: (name) => collection(`${path}/${name}`) });
  const collection = (name, tests = []) => ({
    doc: (id) => doc(`${name}/${id}`),
    where: (field, _op, value) => collection(name, [...tests, (d) => d[field] === value]),
    orderBy: () => collection(name, tests), limit: () => collection(name, tests),
    get: async () => ({ docs: Object.keys(docs).filter((p) => p.startsWith(`${name}/`) && p.split("/").length === name.split("/").length + 1 && tests.every((t) => t(docs[p]))).map(snap) }),
  });
  return {
    collection, getAll: async (...refs) => refs.map((r) => snap(r.path)),
    runTransaction: (work) => work({ get: async (ref) => snap(ref.path), set: (ref, data, options) => put(ref.path, data, options) }),
    batch: () => { const ops = []; return { set: (ref, data, options) => ops.push(() => put(ref.path, data, options)), commit: async () => ops.forEach((op) => op()) }; },
  };
}
const home = { name: "Maya Lind", phone: "", street: "18 Alder Lane", unit: "", city: "Halifax", state: "NS", zip: "B3H 2N4", country: "Canada" };
const work = { ...home, street: "5 Pier Road", unit: "200" };
const who = { uid: "u1", email: "Maya@Example.com", email_verified: true };
async function call(name, docs, body = {}, identity = who) {
  const actions = customerAccountActions({ db: fakeDb(docs), hitLimit: async () => true, LIMITS: { track: {} }, orderRequestIdentity: async () => identity, today: () => "2026-12-24" });
  const res = { status(code) { this.code = code; return this; }, json(data) { this.body = data; return this; } };
  await actions[name]({ body }, res);
  return res;
}

describe("a customer's account", () => {
  it("answers nobody without a proven email", async () => {
    for (const identity of [null, { uid: "u1", email: "maya@example.com" }]) {
      for (const name of ["handleAccountHome", "handleAccountSaved", "handleAccountAddresses", "handleAccountBirthday"]) expect((await call(name, {}, {}, identity)).code).toBe(403);
    }
  });

  it("shows their own usable gift cards, never ones they gave away or that ran out", async () => {
    const card = { recipientEmail: "maya@example.com", code: "AAAA-BBBB-CCCC-DDDD", last4: "DDDD", balanceMinor: 2500 };
    const { body } = await call("handleAccountHome", {
      "giftCards/a": card, "giftCards/b": { ...card, balanceMinor: 0 }, "giftCards/c": { ...card, expiresOn: "2020-01-01" }, "giftCards/d": { ...card, enabled: false },
      "giftCards/e": { ...card, recipientEmail: "friend@example.com", purchaserEmail: "maya@example.com" }, "giftCards/f": { ...card, isTest: true },
    });
    expect(body.giftCards).toEqual([{ code: card.code, last4: "DDDD", balanceMinor: 2500, expiresOn: "", from: "" }]);
  });

  it("shows Your deliveries only while they have one that hasn't stopped", async () => {
    // The small Firestore above matches whole field names, so the person sits under the dotted one.
    const repeat = (state, email = "maya@example.com") => ({ state, "customer.email": email });
    expect((await call("handleAccountHome", { "repeats/a": repeat("ended"), "repeats/b": repeat("active", "friend@example.com") })).body.deliveries).toBe(false);
    expect((await call("handleAccountHome", { "repeats/a": repeat("paused") })).body.deliveries).toBe(true);
  });

  it("shows points and unspent reward codes only while the shop runs points", async () => {
    const id = crypto.createHash("sha256").update("maya@example.com").digest("hex");
    const docs = {
      [`loyalty/${id}`]: { points: 40 },
      [`loyalty/${id}/entries/1`]: { kind: "reward", code: "THX-1", rewardMinor: 1000, expiry: "2027-01-30" },
      [`loyalty/${id}/entries/2`]: { kind: "reward", code: "THX-2", rewardMinor: 1000, expiry: "2027-01-30" },
      [`loyalty/${id}/entries/3`]: { kind: "reward", code: "THX-3", rewardMinor: 1000, expiry: "2026-01-30" },
      "discounts/1": { code: "THX-1", isActive: true, usageCount: 0 }, "discounts/2": { code: "THX-2", isActive: true, usageCount: 1 },
    };
    expect((await call("handleAccountHome", { ...docs })).body.points).toBeNull();
    const on = await call("handleAccountHome", { ...docs, "bookingSettings/main": { loyalty: { on: true } } });
    expect(on.body.points).toEqual({ balance: 40, toNext: 60, rewardMinor: 1000, rewards: [{ code: "THX-1", minor: 1000, until: "2027-01-30" }] });
    // The control room has points off: neither the points nor the birthday treat shows, and nothing is deleted.
    const off = await call("handleAccountHome", { ...docs, "bookingSettings/main": { loyalty: { on: true } }, "settings/website": { featuresOff: ["points"] }, "settings/notifications": { birthday_treat: { enabled: true, value: 5, days: 14 } } });
    expect([off.body.points, off.body.birthday]).toEqual([null, undefined]);
  });

  it("gives them a shop card only while the shop has one", async () => {
    const on = { "settings/website": { shopCard: { on: true } } };
    expect((await call("handleAccountHome", {})).body.card).toBeFalsy();
    expect((await call("handleAccountCard", {})).body).toEqual({ error: "off" });
    expect((await call("handleAccountHome", { ...on })).body.card).toMatchObject({ visit: "", plan: "" });
    const code = (await call("handleAccountCard", on)).body.code;
    expect(code).toMatch(/^CARD-/);
    expect((await call("handleAccountCard", on)).body.code).toBe(code);
    expect((await call("handleAccountCard", on, {}, null)).code).toBe(403);
  });

  it("asks for a birthday only while the shop gives a treat, and keeps a day and a month", async () => {
    const docs = { "customerLists/u1": { birthday: "01-09", saved: ["a"] } };
    expect((await call("handleAccountHome", { ...docs })).body.birthday).toBeUndefined();
    const on = await call("handleAccountHome", { ...docs, "settings/notifications": { birthday_treat: { enabled: true, value: 5, days: 14 } } });
    expect(on.body.birthday).toEqual({ day: "01-09", offer: "$5 off" });
    expect((await call("handleAccountBirthday", docs, { birthday: "02-29" })).body).toEqual({ birthday: "02-29" });
    expect(docs["customerLists/u1"]).toMatchObject({ birthday: "02-29", saved: ["a"], email: "maya@example.com" });
    expect((await call("handleAccountBirthday", docs, { birthday: "13-40" })).body).toEqual({ error: "invalid" });
    expect((await call("handleAccountBirthday", docs, { birthday: "" })).body).toEqual({ birthday: "" });
  });

  it("shows an approved trade account what is still to pay", async () => {
    const order = { stockistId: "maya@example.com", orderId: "1001", total: 90, invoice: { days: 30, dueAt: "2027-01-10", paidAt: null } };
    const docs = { "orders/a": order, "orders/b": { ...order, invoice: { ...order.invoice, paidAt: "2026-12-01" } }, "orders/c": { ...order, stockistId: "other@example.com" } };
    expect((await call("handleAccountHome", { ...docs })).body.trade).toBeNull();
    const { body } = await call("handleAccountHome", { ...docs, "stockists/maya@example.com": { status: "approved", name: "Corner Books", terms: 30 } });
    expect(body.trade.invoices.map((i) => i.id)).toEqual(["a"]);
  });

  it("starts from the one address they already had, and keeps the first as the default", async () => {
    const { name, phone, ...place } = home;
    const docs = { "customers/u1": { name, phone, defaultAddress: place } };
    expect((await call("handleAccountHome", docs)).body.addresses).toEqual([home]);
    expect((await call("handleAccountAddresses", docs, { addresses: [work, home] })).body.addresses).toEqual([work, home]);
    expect(docs["customers/u1"].defaultAddress).toMatchObject({ street: "5 Pier Road", unit: "200" });
    expect(docs["customers/u1"].name).toBe("Maya Lind");
    expect((await call("handleAccountHome", docs)).body.addresses).toHaveLength(2);
    expect((await call("handleAccountAddresses", docs, { addresses: [] })).body.addresses).toEqual([]);
    expect((await call("handleAccountHome", docs)).body.addresses).toEqual([]);
  });

  it("refuses an address a parcel can't reach instead of losing it", async () => {
    const docs = {};
    expect((await call("handleAccountAddresses", docs, { addresses: [home, { ...home, street: " " }] })).code).toBe(400);
    expect(docs).toEqual({});
  });

  it("saves from two devices without either undoing the other", async () => {
    const docs = { "customerLists/u1": { saved: ["a", "b"] } };
    expect((await call("handleAccountSaved", docs, { add: ["c"], remove: ["a"] })).body.saved).toEqual(["b", "c"]);
    expect((await call("handleAccountSaved", docs, { add: ["d"] })).body.saved).toEqual(["b", "c", "d"]);
    expect((await call("handleAccountSaved", docs, { add: ["../x", 5] })).body.saved).toEqual(["b", "c", "d"]);
  });
});

describe("the lists' rules", () => {
  it("works out one device's changes", () => {
    expect(savedChanges(["b", "c"], ["a", "b"])).toEqual({ add: ["c"], remove: ["a"] });
    expect(applySaved(null, { add: ["a", "a"] })).toEqual(["a"]);
  });
  it("keeps an address once and at most ten", () => {
    expect(cleanAddresses([home, { ...home, city: " halifax " }])).toHaveLength(1);
    expect(cleanAddresses(Array.from({ length: 14 }, (_, n) => ({ ...home, street: `${n} Road` })))).toHaveLength(10);
  });
  it("puts the card and the invoice that run out first at the top", () => {
    const card = { code: "A", balanceMinor: 1 };
    expect(ownCards([{ ...card, last4: "1" }, { ...card, last4: "2", expiresOn: "2999-01-01" }]).map((c) => c.last4)).toEqual(["2", "1"]);
    expect(openInvoices([{ id: "x", invoice: { dueAt: "2027-02-01" } }, { id: "y", invoice: { dueAt: "2027-01-01" } }, { id: "z", status: "cancelled", invoice: {} }]).map((i) => i.id)).toEqual(["y", "x"]);
  });
});
