// The second and last cart reminder, end to end through the hourly job, and what is kept about each address.
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const { mayRemind, noteCartBought, cartFigures, reminderKey, dropOldCodes } = require("./cartReminderJobs");
const { cartOffer, offerWords, bodyWithoutOffer } = require("./shared/cartReminders");
const source = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "index.js"), "utf8");

// ── A small in-memory Firestore: enough for the triggers under test ──────────────────────────
function makeDb(seed = {}) {
  const store = new Map(Object.entries(seed));
  let auto = 0;
  const dig = (obj, field) => field.split('.').reduce((v, k) => (v == null ? undefined : v[k]), obj);
  const clone = v => (v === undefined ? v : JSON.parse(JSON.stringify(v, (k, x) => (x instanceof Date ? x.toISOString() : x))));
  const docRef = (coll, id) => {
    const key = `${coll}/${id}`;
    const ref = {
      id, path: key,
      async get() { const data = store.get(key); return { exists: data !== undefined, id, ref, data: () => clone(data), get: f => dig(data, f) }; },
      set(d, opts) { store.set(key, opts?.merge ? { ...(store.get(key) || {}), ...clone(d) } : clone(d)); return Promise.resolve(); },
      update(d) { if (!store.has(key)) return Promise.reject(new Error('NOT_FOUND')); store.set(key, { ...store.get(key), ...clone(d) }); return Promise.resolve(); },
      delete() { store.delete(key); return Promise.resolve(); },
    };
    return ref;
  };
  const query = (coll, filters = []) => ({
    where: (f, op, v) => query(coll, [...filters, [f, op, v]]),
    orderBy: () => query(coll, filters), limit: () => query(coll, filters),
    count() { return { get: async () => { const { size } = await this.get(); return { data: () => ({ count: size }) }; } }; },
    async get() {
      const docs = [];
      for (const [key, data] of store) {
        if (!key.startsWith(`${coll}/`) || key.slice(coll.length + 1).includes('/')) continue;
        const ok = filters.every(([f, op, v]) => {
          const x = dig(data, f);
          return op === '==' ? x === v : op === '<' ? x < v : op === '>' ? x > v : op === '>=' ? x >= v : op === 'in' ? v.includes(x) : op === 'array-contains' ? Array.isArray(x) && x.includes(v) : op === '!=' ? x !== v : true;
        });
        if (ok) { const id = key.slice(coll.length + 1); docs.push({ id, ref: docRef(coll, id), data: () => clone(data), get: f => dig(data, f), exists: true }); }
      }
      return { docs, empty: !docs.length, size: docs.length, forEach: fn => docs.forEach(fn) };
    },
  });
  const db = {
    store,
    collection: coll => ({ doc: id => docRef(coll, id || `auto${++auto}`), add: async d => { const r = docRef(coll, `auto${++auto}`); await r.set(d); return r; }, ...query(coll) }),
    async runTransaction(fn) { return fn({ get: r => r.get(), set: (r, d, o) => r.set(d, o), update: (r, d) => r.update(d), delete: r => r.delete() }); },
    batch() { const ops = []; return { delete: r => ops.push(() => r.delete()), update: (r, d) => ops.push(() => r.update(d)), set: (r, d, o) => ops.push(() => r.set(d, o)), commit: async () => { for (const op of ops) await op(); } }; },
  };
  return db;
}

function load({ db = makeDb(), users = {}, sendFails = false } = {}) {
  const sent = [];
  const resendKeys = [];
  const transports = [];
  const exportsOf = {};
  const admin = { initializeApp() {}, firestore: Object.assign(() => db, { FieldValue: { increment: n => n } }), auth: () => ({ getUserByEmail: async e => { if (users[e]) return users[e]; const err = new Error('no user'); err.code = 'auth/user-not-found'; throw err; } }), appCheck: () => ({ verifyToken: async () => ({}) }) };
  const capture = _name => (...args) => { const handler = args.at(-1); if (typeof handler === 'function') handler.__opts = args.length > 1 ? args[0] : {}; return handler; };
  const mockRequire = name => {
    if (name === 'firebase-admin') return admin;
    if (name === 'stripe') return class { constructor() { this.paymentIntents = {}; } };
    if (name === 'resend') return { Resend: class { constructor(key) { resendKeys.push(key); this.emails = { send: async () => ({ data: { id: 'r1' }, error: null }) }; } } };
    if (name === 'nodemailer') return { createTransport: opts => { transports.push(opts); return { sendMail: async () => ({ messageId: 'g1' }) }; } };
    if (name.startsWith('firebase-functions/v2/')) return new Proxy({}, { get: (_, prop) => capture(prop) });
    if (name === 'firebase-functions/params') return { defineSecret: n => ({ name: n, value: () => (n === 'RESEND_API_KEY' ? 're_fake' : 'fake') }) };
    return require(name);
  };
  const module = { exports: exportsOf };
  const patched = `${source}
module.exports.__t = { sendEmail, handlePrivacyRequest, compileEmailTemplate };
sendEmail = async (m) => { ${sendFails ? 'throw new Error("mail is down");' : ''} __sent.push(m); return { ok: true }; };
autoApproveShippingAddress = async () => {};`;
  vm.runInNewContext(patched, { module, exports: exportsOf, require: mockRequire, process, Buffer, console, setTimeout, clearTimeout, URL, AbortController, __sent: sent, fetch: async () => { throw new Error('no network'); } }, { filename: 'index.js' });
  return { sent, resendKeys, transports, exports: module.exports, db };
}

const HOUR = 3600000;
const ago = (hours) => new Date(Date.now() - hours * HOUR).toISOString();
const EMAIL = "ann@example.com";
const KEY = `abandoned-cart-throttle/${reminderKey(EMAIL)}`;
const SHOP = {
  "settings/website": { location: { street: "1 Main St", city: "Halifax", state: "NS", country: "Canada" } },
  "books/b1": { title: "Stoneware mug", retailPrice: 20, status: "published" },
};
const words = (over) => ({ "settings/notifications": { abandoned_cart_step2: { enabled: true }, abandoned_cart_step3: { enabled: true, offer: { type: "percentage", value: 10 } }, ...over } });
const cart = (over = {}) => ({ email: EMAIL, recovered: false, createdAt: ago(74), updatedAt: ago(74), items: [{ id: "b1", qty: 1 }], ...over });
const run = (app) => app.exports.abandonedCartSweep({});
const codes = (db) => [...db.store].filter(([k]) => k.startsWith("discounts/")).map(([, v]) => v);

beforeEach(() => { for (const k of ["warn", "error", "log"]) vi.spyOn(console, k).mockImplementation(() => {}); });
afterEach(() => vi.restoreAllMocks());

test("the last reminder brings a code only they can use, once, in the link and in the email", async () => {
  const db = makeDb({ ...SHOP, ...words(), "abandoned-carts/c1": cart({ notified: true, recoveryStepSent: 2, notifiedAt: ago(40) }), [KEY]: { lastSentAt: ago(73), cartId: "c1", step2At: ago(40) } });
  const app = load({ db });
  await run(app);
  expect(app.sent).toHaveLength(1);
  const [made] = codes(db);
  expect(made).toMatchObject({ type: "percentage", value: 10, usageLimit: 1, onePerCustomer: true, allowedCustomerEmails: EMAIL, madeFor: "cart", method: "code" });
  expect(app.sent[0].subject).toBe("10% off, if you still want it");
  expect(app.sent[0].html).toContain(made.code);
  expect(app.sent[0].html).toContain(`cartId=c1&amp;discount=${made.code}`);
  expect(app.sent[0].html).toContain("Unsubscribe");
  expect(db.store.get("abandoned-carts/c1").recoveryStepSent).toBe(3);
  expect(db.store.get(KEY).step3At).toBeTruthy();
  await run(app);
  expect(app.sent).toHaveLength(1);
});

test("with no offer the last reminder says nothing about one and makes no code", async () => {
  const db = makeDb({ ...SHOP, ...words({ abandoned_cart_step3: { enabled: true, offer: null } }), "abandoned-carts/c1": cart({ notified: true, recoveryStepSent: 2, notifiedAt: ago(40) }), [KEY]: { lastSentAt: ago(73), cartId: "c1", step2At: ago(40) } });
  const app = load({ db });
  await run(app);
  expect(app.sent[0].subject).toBe("Your cart is still here");
  expect(app.sent[0].html).not.toMatch(/code|\{\{/i);
  expect(codes(db)).toEqual([]);
});

test("a cart reminded before the second one existed still gets it, and a different cart doesn't", async () => {
  const seed = { ...SHOP, ...words(), "abandoned-carts/c1": cart({ updatedAt: ago(30), createdAt: ago(30), notified: true, notifiedAt: ago(29) }), [KEY]: { lastSentAt: ago(29) } };
  const app = load({ db: makeDb(seed) });
  await run(app);
  expect(app.sent.map((m) => m.subject)).toEqual(["Still thinking it over?"]);
  const other = load({ db: makeDb({ ...seed, "abandoned-carts/c1": cart({ updatedAt: ago(30) }) }) });
  await run(other);
  expect(other.sent).toEqual([]);
  expect(other.db.store.get("abandoned-carts/c1").notifySkipped).toBe("throttled");
});

test("nothing more goes once they've ordered, emptied the cart or unsubscribed", async () => {
  const seed = { ...SHOP, ...words(), "abandoned-carts/c1": cart({ updatedAt: ago(30), createdAt: ago(30), notified: true, notifiedAt: ago(29), recoveryStepSent: 1 }), [KEY]: { lastSentAt: ago(29), cartId: "c1" } };
  const bought = load({ db: makeDb({ ...seed, "orders/o1": { customer: { email: EMAIL }, paymentStatus: "paid", paidAt: ago(3) } }) });
  await run(bought);
  expect(bought.sent).toEqual([]);
  expect(bought.db.store.get("abandoned-carts/c1").recovered).toBe(true);
  const emptied = load({ db: makeDb({ ...seed, "abandoned-carts/c1": { ...seed["abandoned-carts/c1"], items: [] } }) });
  await run(emptied);
  expect(emptied.sent).toEqual([]);
  const out = load({ db: makeDb({ ...seed, [`marketing-optout/${require("./marketingOptOut").optOutId(EMAIL)}`]: { at: ago(1) } }) });
  await run(out);
  expect(out.sent).toEqual([]);
});

test("a failed send hands back the claim and the code", async () => {
  const record = { lastSentAt: ago(73), cartId: "c1", step2At: ago(40) };
  const db = makeDb({ ...SHOP, ...words(), "abandoned-carts/c1": cart({ notified: true, recoveryStepSent: 2, notifiedAt: ago(40) }), [KEY]: record });
  const app = load({ db, sendFails: true });
  await run(app);
  expect(db.store.get(KEY)).toEqual(record);
  expect(codes(db)).toEqual([]);
  expect(db.store.get("abandoned-carts/c1").recoveryStepSent).toBe(2);
});

test("one set of reminders per address, ever", () => {
  const sent = { lastSentAt: ago(30), cartId: "c1" };
  const at = (over) => mayRemind({ record: sent, cart: { notified: true }, cartId: "c1", step: 2, ...over });
  expect(at({ record: null, step: 1 })).toBe(true);
  expect(at({})).toBe(true);
  expect(at({ step: 1 })).toBe(false);
  expect(at({ cartId: "c2" })).toBe(false);
  expect(at({ record: { ...sent, step2At: ago(2) } })).toBe(false);
  expect(at({ record: { ...sent, boughtAt: ago(2) } })).toBe(false);
});

test("the latest reminder gets the credit for an order, once, within two weeks", async () => {
  const db = makeDb({ [KEY]: { lastSentAt: ago(80), step2At: ago(40) } });
  const paid = { paymentStatus: "paid" };
  expect(await noteCartBought({ db, email: EMAIL, order: { ...paid, isTest: true } })).toBe(false);
  expect(await noteCartBought({ db, email: "ANN@example.com", order: paid })).toBe(true);
  expect(db.store.get(KEY).bought).toBe(2);
  expect(await noteCartBought({ db, email: EMAIL, order: paid })).toBe(false);
  expect(await noteCartBought({ db: makeDb({ [KEY]: { lastSentAt: ago(24 * 20) } }), email: EMAIL, order: paid })).toBe(false);
});

test("the figures count each reminder by itself", async () => {
  const at = ago(5);
  const db = makeDb({
    "abandoned-cart-throttle/_daily": { day: "2026-12-10", count: 4 },
    "abandoned-cart-throttle/a": { lastSentAt: at, bought: 1 }, "abandoned-cart-throttle/b": { lastSentAt: at, step2At: at, bought: 2 },
    "abandoned-cart-throttle/c": { lastSentAt: at, started: 2, step2At: at, step3At: at },
  });
  expect(await cartFigures(db)).toEqual([{ sent: 2, bought: 1 }, { sent: 2, bought: 1 }, { sent: 1, bought: 0 }]);
});

test("old codes nobody used are cleared away; used ones stay", async () => {
  const db = makeDb({
    "discounts/old": { madeFor: "cart", expiryDate: "2026-01-02", usageCount: 0 }, "discounts/used": { madeFor: "cart", expiryDate: "2026-01-02", usageCount: 1 },
    "discounts/mine": { code: "SPRING", expiryDate: "2026-01-02" }, "discounts/new": { madeFor: "cart", expiryDate: "2099-01-02", usageCount: 0 },
  });
  expect(await dropOldCodes(db, "cart")).toBe(1);
  expect([...db.store.keys()]).toEqual(["discounts/used", "discounts/mine", "discounts/new"]);
});

test("offers in words, and one that makes no sense is none", () => {
  expect(cartOffer({ offer: { type: "percentage", value: 140 } })).toBeNull();
  // Nothing picked yet is the 10% the page shows; "no offer" is saved as null.
  expect([cartOffer({}), cartOffer({ offer: null })]).toEqual([{ type: "percentage", value: 10 }, null]);
  expect(cartOffer({ offer: { type: "fixed", value: "7.5" } })).toEqual({ type: "fixed", value: 7.5 });
  expect(offerWords({ type: "fixed", value: 7.5 }, "$")).toBe("$7.50 off");
  expect(offerWords({ type: "percentage", value: 12.5 }, "$", true)).toBe("12,5 % de rabais");
  expect(offerWords({ type: "freeship", value: 0 })).toBe("Free shipping");
  expect(bodyWithoutOffer("Hi.\n\nYour code:\n{{code}}\n\n{{items_table}}")).toBe("Hi.\n\n{{items_table}}");
});
