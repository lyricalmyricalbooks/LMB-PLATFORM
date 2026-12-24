// Repeat deliveries: they start with a paid first order, each one is an ordinary unpaid order charged on the saved card,
// nobody is charged twice or for something that isn't there, and a shopper changes only their own.
import { describe, expect, test } from "vitest";
import { createRequire } from "module";
const { repeatActions, repeatLine, CARD_RETRY_DAYS } = createRequire(import.meta.url)("./repeatDeliveries");

function fakeDb() {
  const store = new Map();
  const snap = (k) => ({ id: k.split("/")[1], exists: store.has(k), data: () => structuredClone(store.get(k)) });
  const ref = (c, id) => ({
    id, async get() { return snap(`${c}/${id}`); },
    async set(data, o) { store.set(`${c}/${id}`, { ...(o?.merge ? store.get(`${c}/${id}`) : {}), ...structuredClone(data) }); },
  });
  const field = (o, p) => p.split(".").reduce((v, k) => v?.[k], o);
  const query = (c, f = [], n = 1000) => ({
    where: (...w) => query(c, [...f, w], n), limit: (m) => query(c, f, m),
    async get() { return { docs: [...store.keys()].filter((k) => k.startsWith(`${c}/`)).map(snap).filter((d) => f.every(([p, op, v]) => { const x = field(d.data(), p); return op === "<=" ? x != null && x <= v : x === v; })).slice(0, n) }; },
  });
  let queue = Promise.resolve();
  return {
    store, get: (k) => store.get(k),
    collection: (c) => ({ doc: (id) => ref(c, id), ...query(c) }),
    runTransaction(fn) { const run = queue.then(() => fn({ get: (r) => r.get(), set: (r, d, o) => r.set(d, o) })); queue = run.catch(() => {}); return run; },
  };
}
const res = () => { const out = { code: 200, body: null, status(c) { out.code = c; return out; }, json(b) { out.body = b; return out; }, set() {} }; return out; };
const declined = () => Object.assign(new Error("Your card was declined."), { type: "StripeCardError", statusCode: 402 });

const FIRST = {
  orderId: "A1", paymentStatus: "paid", paidAt: "2026-12-24T15:00:00Z", stripeMode: "test", stripePaymentIntentId: "pi_1",
  customer: { name: "Dana", email: "Dana@example.com", address: { street: "1 Hill Rd", city: "Halifax", state: "NS", zip: "B3H 1A1", country: "Canada" } },
  items: [{ id: "coffee", variantId: null, title: "House blend", quantity: 1, price: 16.2, repeat: { every: "1m", listPrice: 18 } }],
  shipping: 6, checkoutCurrency: "CAD", expectedCurrency: "cad", exchangeRate: 1,
};

function setup({ order = FIRST } = {}) {
  const db = fakeDb();
  db.store.set("orders/A1", structuredClone(order));
  db.store.set("books/coffee", { title: "House blend", repeat: { enabled: true, every: ["2w", "1m"], percentOff: 10 } });
  const t = { now: new Date("2026-12-24T16:00:00Z"), charge: null, stock: true, price: null, signedIn: { email: "dana@example.com" }, saved: null, card: { customer: "cus_1", paymentMethod: "pm_visa0001", brand: "visa", last4: "4242" } };
  const emails = [], charges = [], released = [], opened = [];
  const checkout = {
    async cardOfPayment() { return t.card; },
    async chargeSaved(params, key) { charges.push({ ...params, key }); if (t.charge) throw t.charge; return { id: `pi_r${charges.length}`, status: "succeeded" }; },
    async open(params) { opened.push(params); return { id: `cs_test_${opened.length}`, url: "https://pay.example" }; },
    async savedCard() { return t.saved; },
  };
  const desk = repeatActions({
    db, requireAdmin: async () => ({ email: "owner@example.com" }), identify: async () => t.signedIn, payments: { standaloneCheckout: async () => checkout },
    hitLimit: async () => true, siteLink: (p) => `https://shop.example${p}`, currency: () => "CAD", sendEmail: async (m) => { emails.push(m); },
    escapeHtml: String, risoLayout: (h) => h, risoButton: (h, l) => l, now: () => t.now, zone: () => "America/Halifax", newKey: () => "k".repeat(64),
    priceOrder: async (o, { paymentLink }) => {
      if (t.price) throw t.price;
      if (!paymentLink) return { shipping: t.alone ?? 6 };
      const items = paymentLink.lines.map((l) => ({ ...l, title: "House blend" }));
      const subtotal = items.reduce((n, l) => n + l.price * l.quantity, 0);
      return { items, subtotal, shipping: paymentLink.shipping, tax: 1, taxLines: [], total: Math.round((subtotal + paymentLink.shipping + 1) * 100) / 100, fulfillment: paymentLink.fulfillment || null };
    },
    reserveCheckout: async () => { if (!t.stock) throw new Error("Only 0 left."); }, releaseStock: async (_db, id) => { released.push(id); },
  });
  const ask = async (action, body = {}) => { const out = res(); await desk.handlePublic({ body: { action, id: "A1-1m", ...body } }, out); return out; };
  const admin = async (op, body = {}) => { const out = res(); await desk.handleAdmin({ body: { op, id: "A1-1m", ...body } }, out); return out; };
  const on = (day) => { t.now = new Date(`${day}T16:00:00Z`); };
  return { db, t, desk, emails, charges, released, opened, ask, admin, on, rec: () => db.get("repeats/A1-1m") };
}

describe("starting", () => {
  test("a paid order starts one repeat for each rhythm, once", async () => {
    const s = setup({ order: { ...FIRST, items: [...FIRST.items, { id: "tea", title: "Tea", quantity: 2, price: 9, repeat: { every: "2w", listPrice: 10 } }, { id: "mug", title: "Mug", quantity: 1, price: 20 }] } });
    expect(await s.desk.begin("A1")).toEqual(["A1-1m", "A1-2w"]);
    expect(await s.desk.begin("A1")).toEqual([]);
    expect(s.rec()).toMatchObject({ state: "active", nextDay: "2027-01-24", dueDay: "2027-01-24", noticeDay: "2027-01-21", currency: "CAD", card: { last4: "4242" }, customer: { email: "dana@example.com" } });
    expect(s.db.get("repeats/A1-2w").nextDay).toBe("2027-01-07");
    expect(s.emails.map((e) => e.queue)).toEqual(["repeat-started", "repeat-started"]);
  });
  test("a heavy one-off in the bag doesn't raise the shipping of the next ones", async () => {
    const s = setup({ order: { ...FIRST, shipping: 30, items: [...FIRST.items, { id: "desk", title: "Desk", quantity: 1, price: 300 }] } });
    await s.desk.begin("A1");
    expect(s.rec().shipping).toBe(6);
  });
  test("an unpaid order, or a repeat's own order, starts nothing; a card that wasn't kept is told to the owner", async () => {
    expect(await setup({ order: { ...FIRST, paymentStatus: "unpaid" } }).desk.begin("A1")).toEqual([]);
    expect(await setup({ order: { ...FIRST, repeatId: "x-1m" } }).desk.begin("A1")).toEqual([]);
    const s = setup(); s.t.card = null;
    expect(await s.desk.begin("A1")).toEqual([]);
    expect(s.db.get("orders/A1").activity[0].message).toMatch(/didn't start/);
  });
});

describe("each delivery", () => {
  test("is an unpaid order with the agreed prices, charged once, and the next day follows", async () => {
    const s = setup(); await s.desk.begin("A1");
    s.on("2027-01-23"); expect((await s.desk.sweep()).sent).toBe(0);
    s.on("2027-01-24"); expect((await s.desk.sweep()).sent).toBe(1);
    expect(await s.desk.sweep()).toMatchObject({ sent: 0 });
    const order = s.db.get("orders/REP-A1-1m-2027-01-24");
    expect(order).toMatchObject({ paymentStatus: "unpaid", total: 23.2, expectedAmountMinor: 2320, expectedCurrency: "cad", stripePaymentIntentId: "pi_r1", repeatId: "A1-1m", repeatDelivery: { number: 2 } });
    expect(s.charges).toHaveLength(1);
    expect(s.charges[0]).toMatchObject({ amountMinor: 2320, metadata: { order_id: "REP-A1-1m-2027-01-24" } });
    expect(s.rec()).toMatchObject({ nextDay: "2027-02-24", count: 2, problem: null });
  });
  test("nobody is charged at night on the shop's clock", async () => {
    const s = setup(); await s.desk.begin("A1");
    s.t.now = new Date("2027-01-24T09:00:00Z");
    expect((await s.desk.sweep()).sent).toBe(0);
  });
  test("two runs at once send one", async () => {
    const s = setup(); await s.desk.begin("A1"); s.on("2027-01-24");
    expect((await Promise.all([s.desk.deliver("A1-1m"), s.desk.deliver("A1-1m")])).sort()).toEqual(["busy", "sent"]);
    expect(s.charges).toHaveLength(1);
  });
  test("no stock: no charge, and another look tomorrow", async () => {
    const s = setup(); await s.desk.begin("A1"); s.on("2027-01-24"); s.t.stock = false;
    expect(await s.desk.deliver("A1-1m")).toBe("held");
    expect(s.charges).toHaveLength(0);
    expect(s.rec()).toMatchObject({ state: "active", problem: { kind: "stock" }, dueDay: "2027-01-25" });
    s.on("2027-01-25"); s.t.stock = true;
    expect(await s.desk.deliver("A1-1m")).toBe("sent");
    expect(s.rec().nextDay).toBe("2027-02-24");
  });
  test("a refused card is tried again on later days with a new key, then pauses", async () => {
    const s = setup(); await s.desk.begin("A1"); s.on("2027-01-24"); s.t.charge = declined();
    const seen = [];
    for (let i = 0; i <= CARD_RETRY_DAYS.length; i += 1) {
      if (i) s.on(s.rec().dueDay);
      expect(await s.desk.deliver("A1-1m")).toBe("refused");
      seen.push(s.rec().dueDay);
    }
    expect(seen).toEqual(["2027-01-26", "2027-01-29", "2027-02-02", null]);
    expect(new Set(s.charges.map((c) => c.key)).size).toBe(4);
    expect(new Set(s.charges.map((c) => c.metadata.order_id)).size).toBe(1);
    expect(s.released).toHaveLength(4);
    expect(s.rec()).toMatchObject({ state: "paused", problem: { kind: "card" } });
    expect(s.emails.filter((e) => e.queue === "repeat-card")).toHaveLength(2);
    // A new card starts them again.
    s.t.charge = null;
    expect((await s.ask("repeatResume")).body.code).toBe("card");
    await s.ask("repeatCard");
    s.t.saved = { customer: "cus_1", paymentMethod: "pm_new00002", brand: "mastercard", last4: "4444" };
    await s.desk.sweep();
    expect(s.charges.at(-1).paymentMethod).toBe("pm_new00002");
    expect(s.rec()).toMatchObject({ state: "active", problem: null, card: { last4: "4444" } });
  });
  test("an unclear answer keeps the stock and asks again with the same key", async () => {
    const s = setup(); await s.desk.begin("A1"); s.on("2027-01-24"); s.t.charge = Object.assign(new Error("timeout"), { type: "StripeConnectionError" });
    expect(await s.desk.deliver("A1-1m")).toBe("unsure");
    expect(s.released).toEqual([]);
    expect((await s.ask("repeatSkip")).body.code).toBe("busy");
    s.t.charge = null;
    expect(await s.desk.deliver("A1-1m")).toBe("sent");
    expect(s.charges[0].key).toBe(s.charges[1].key);
  });
  test("a product that can't be sold any more is held, not charged", async () => {
    const s = setup(); await s.desk.begin("A1"); s.on("2027-01-24"); s.t.price = new Error("not available");
    expect(await s.desk.deliver("A1-1m")).toBe("held");
    expect(s.rec().problem).toMatchObject({ kind: "other" });
    expect(s.charges).toHaveLength(0);
  });
  test("the coming-up email goes once, three days before", async () => {
    const s = setup(); await s.desk.begin("A1"); s.on("2027-01-21");
    expect((await s.desk.sweep()).noticed).toBe(1);
    expect((await s.desk.sweep()).noticed).toBe(0);
    expect(s.emails.at(-1)).toMatchObject({ to: "dana@example.com", queue: "repeat-notice" });
  });
});

describe("changes", () => {
  test("skip, pause, start again, change and stop", async () => {
    const s = setup(); await s.desk.begin("A1");
    expect((await s.ask("repeatSkip")).body.delivery.nextDay).toBe("2027-02-24");
    expect((await s.ask("repeatPause")).body.delivery.state).toBe("paused");
    s.on("2027-02-24"); expect((await s.desk.sweep()).sent).toBe(0);
    expect((await s.ask("repeatResume")).body.delivery).toMatchObject({ state: "active", nextDay: "2027-02-25" });
    expect((await s.ask("repeatChange", { every: "2w", quantity: 3, day: "2027-03-01" })).body.delivery).toMatchObject({ every: "2w", nextDay: "2027-03-01", lines: [{ quantity: 3 }] });
    expect((await s.ask("repeatChange", { every: "3m" })).code).toBe(400);
    expect((await s.ask("repeatChange", { quantity: 0 })).code).toBe(400);
    expect((await s.ask("repeatChange", { day: "2027-02-24" })).code).toBe(400);
    expect((await s.ask("repeatChange", { address: { street: "2 Low Rd", city: "Truro", state: "NS", zip: "b2n 1a1", country: "France" } })).body.delivery.address).toMatchObject({ street: "2 Low Rd", zip: "B2N 1A1", country: "Canada" });
    expect((await s.ask("repeatStop")).body.delivery.state).toBe("ended");
    expect((await s.ask("repeatResume")).code).toBe(409);
    expect(s.charges).toHaveLength(0);
  });
  test("get it sooner sends one now and keeps the rhythm", async () => {
    const s = setup(); await s.desk.begin("A1"); s.on("2027-01-10");
    expect((await s.ask("repeatSooner")).body.delivery.nextDay).toBe("2027-02-24");
    expect(s.charges).toHaveLength(1);
  });
  test("a new quantity after a refused card makes a new order and closes the old one", async () => {
    const s = setup(); await s.desk.begin("A1"); s.on("2027-01-24"); s.t.charge = declined();
    await s.desk.deliver("A1-1m"); s.t.charge = null;
    await s.ask("repeatChange", { quantity: 2 });
    expect(s.db.get("orders/REP-A1-1m-2027-01-24").status).toBe("cancelled");
    expect(await s.desk.deliver("A1-1m", { force: true })).toBe("sent");
    expect(s.charges.at(-1)).toMatchObject({ amountMinor: 3940, metadata: { order_id: "REP-A1-1m-2027-01-24-1" } });
  });
  test("someone else's delivery, or no sign-in, gets nothing", async () => {
    const s = setup(); await s.desk.begin("A1");
    s.t.signedIn = { email: "eve@example.com" };
    expect((await s.ask("repeatStop")).code).toBe(404);
    expect((await s.ask("repeatsMine")).body.deliveries).toEqual([]);
    s.t.signedIn = null;
    expect((await s.ask("repeatsMine")).code).toBe(401);
    expect(s.rec().state).toBe("active");
  });
  test("no page is given the card's keys", async () => {
    const s = setup(); await s.desk.begin("A1");
    expect(JSON.stringify([(await s.ask("repeatsMine")).body, (await s.admin("list")).body])).not.toMatch(/cus_|pm_|cs_/);
    expect((await s.admin("list")).body.deliveries[0]).toMatchObject({ monthlyMinor: 2220, email: "dana@example.com" });
    expect((await s.admin("skip")).body.delivery.nextDay).toBe("2027-02-24");
  });
});

test("checkout's asked rhythm is checked against the product", () => {
  const product = { title: "Blend", repeat: { enabled: true, every: ["1m"], percentOff: 10 } };
  expect(repeatLine(null, product, false)).toBeNull();
  expect(repeatLine({ every: "1m", percentOff: 90 }, product, false)).toEqual({ every: "1m", percentOff: 10 });
  expect(repeatLine({ every: "2w" }, product, false).problem).toBeTruthy();
  expect(repeatLine("1m", product, true).problem).toBeTruthy();
  expect(repeatLine("1m", {}, false).problem).toBeTruthy();
});
