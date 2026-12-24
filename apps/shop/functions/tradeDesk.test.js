import { expect, test } from "vitest";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const { tradeActions, tradePricer } = require("./tradeDesk");

const ME = "shop@boutique.example";
function desk({ docs = {}, who = { email: "Shop@Boutique.example", email_verified: true }, admin = true, sendFails = false } = {}) {
  const store = new Map(Object.entries(docs));
  const sent = [];
  const snap = (path) => ({ id: path.split("/").pop(), exists: store.has(path), data: () => store.get(path) });
  const col = (path) => {
    const query = (filters) => ({
      where: (f, _op, v) => query([...filters, [f, v]]), limit: () => query(filters),
      get: async () => ({ docs: [...store.keys()].filter((k) => k.startsWith(`${path}/`) && !k.slice(path.length + 1).includes("/") && filters.every(([f, v]) => store.get(k)[f] === v)).map(snap) }),
    });
    return { ...query([]), doc: (id) => ref(`${path}/${id}`) };
  };
  const ref = (path) => ({ path, get: async () => snap(path), set: async (v, o) => { store.set(path, o?.merge ? { ...store.get(path), ...v } : v); }, collection: (name) => col(`${path}/${name}`) });
  const db = { collection: col, runTransaction: async (work) => work({ get: async (r) => snap(r.path), set: (r, v, o) => store.set(r.path, o?.merge ? { ...store.get(r.path), ...v } : v) }) };
  const actions = tradeActions({
    db, LIMITS: {}, hitLimit: async () => true, orderRequestIdentity: async () => who, siteLink: (p) => `https://shop.example${p}`, shopName: () => "Moth",
    requireAdmin: async () => { if (!admin) throw new Error("no"); }, sendEmail: async (m) => { if (sendFails) throw new Error("mail down"); sent.push(m); }, claimEmailSend: async () => true, ownerEmail: () => "owner@example.com",
    emailBrand: async () => ({ shopName: "Moth" }), escapeHtml: (v) => String(v).replace(/</g, "&lt;"), risoLayout: (h) => h, risoButton: (url, words) => `<a href="${url}">${words}</a>`, now: () => new Date("2027-01-04T12:00:00Z"),
  });
  const call = async (name, body = {}) => { const out = { code: 200 }; const res = { status: (c) => { out.code = c; return res; }, json: (v) => { out.value = v; return res; } }; await actions[name]({ body }, res); return out; };
  return { store, sent, db, call };
}
const RULES = { percentOff: 40, steps: [{ minQty: 12, percentOff: 45 }], minFirst: 250, minNext: 100, asks: true };
const shelf = { "tradeRules/main": RULES, "books/a": { status: "published" }, "books/b": { status: "draft" }, "books/a/private/admin": { wholesalePrice: 12 }, "books/b/private/admin": { wholesalePrice: 5 }, [`stockists/${ME}`]: { status: "approved", name: "Boutique", terms: 30 } };

test("an approved shop gets its own prices and the smallest order it may place now", async () => {
  const first = desk({ docs: shelf });
  expect((await first.call("handleTradeSheet")).value).toEqual({ state: "approved", name: "Boutique", terms: 30, percentOff: 40, steps: [{ minQty: 12, percentOff: 45 }], minimum: 250, own: { a: 12 } });
  const again = desk({ docs: { ...shelf, "orders/o1": { stockistId: ME, paymentStatus: "paid" } } });
  expect((await again.call("handleTradeSheet", { ids: ["a", "../x", 7] })).value).toMatchObject({ minimum: 100, own: { a: 12 } });
  const calledOff = desk({ docs: { ...shelf, "orders/o1": { stockistId: ME, paymentStatus: "paid", status: "cancelled" } } });
  expect((await calledOff.call("handleTradeSheet")).value.minimum).toBe(250);
});

test("nobody else sees a trade price", async () => {
  for (const status of ["paused", "asked", undefined]) {
    const d = desk({ docs: { ...shelf, [`stockists/${ME}`]: status ? { status } : undefined } });
    if (!status) d.store.delete(`stockists/${ME}`);
    expect((await d.call("handleTradeSheet")).value).toEqual({ state: status === "asked" ? "asked" : "none", asks: true });
  }
  expect((await desk({ docs: shelf, who: { email: ME, email_verified: false } }).call("handleTradeSheet")).code).toBe(401);
  expect((await desk({ docs: shelf, who: null }).call("handleTradeSheet")).code).toBe(401);
});

test("a shop asks once, the owner hears once, and asking never changes an account", async () => {
  const d = desk({ docs: { "tradeRules/main": RULES } });
  expect((await d.call("handleTradeAsk", { name: "  " })).code).toBe(400);
  expect((await d.call("handleTradeAsk", { name: "Bou<tique", note: "We sell pots" })).value).toEqual({ state: "asked" });
  await d.call("handleTradeAsk", { name: "Other" });
  expect(d.store.get(`stockists/${ME}`)).toEqual({ name: "Bou<tique", note: "We sell pots", status: "asked", terms: 0, createdAt: "2027-01-04T12:00:00.000Z" });
  expect(d.sent).toHaveLength(1);
  expect(d.sent[0]).toMatchObject({ to: "owner@example.com", queue: "trade-ask" });
  expect(d.sent[0].html).toContain("Bou&lt;tique");
  const paused = desk({ docs: { "tradeRules/main": RULES, [`stockists/${ME}`]: { status: "paused" } } });
  await paused.call("handleTradeAsk", { name: "Me again" });
  expect(paused.store.get(`stockists/${ME}`)).toEqual({ status: "paused" });
  const shut = desk({ docs: { "tradeRules/main": { ...RULES, asks: false } } });
  expect((await shut.call("handleTradeAsk", { name: "Boutique" })).code).toBe(409);
});

test("saying yes emails the shop once, and only an approved one", async () => {
  const d = desk({ docs: shelf });
  expect((await d.call("handleTradeWelcome", { email: ME })).value).toEqual({ sent: true });
  expect((await d.call("handleTradeWelcome", { email: ME })).value).toEqual({ sent: false });
  expect(d.sent).toHaveLength(1);
  expect(d.sent[0].html).toContain("/account/trade");
  expect((await d.call("handleTradeWelcome", { email: "x@example.com" })).code).toBe(404);
  expect((await desk({ docs: shelf, admin: false }).call("handleTradeWelcome", { email: ME })).code).toBe(403);
  const down = desk({ docs: shelf, sendFails: true });
  expect((await down.call("handleTradeWelcome", { email: ME })).code).toBe(500);
  expect(down.store.get(`stockists/${ME}`).toldAt).toBeNull();
});

test("a line is priced by all the pieces of its product, and a small order says how much is missing", async () => {
  const { db } = desk({ docs: shelf });
  const order = { items: [{ id: "c", variantId: "s", quantity: 6 }, { id: "c", variantId: "l", quantity: 6 }, { id: "d", quantity: 6 }] };
  const trade = await tradePricer(db, { id: ME }, order, "o9", async () => 0);
  const book = { retailPrice: 20 };
  expect(await trade.price({ id: "c", book, variant: { price: 20 }, basePrice: 20 })).toBe(11);
  expect(await trade.price({ id: "d", book, variant: null, basePrice: 20 })).toBe(12);
  expect(await trade.minimum(212.35)).toEqual({ minimum: 250, short: 37.65 });
  expect(await trade.minimum(250)).toBeNull();
});

test("the page's actions are wired up", () => {
  const index = readFileSync(new URL("./index.js", import.meta.url), "utf8");
  for (const line of ["tradeSheet: handleTradeSheet", "tradeAsk: handleTradeAsk", "tradeWelcome: handleTradeWelcome"]) expect(index).toContain(line);
});

test("Trade accounts switched off in Extra features: nobody gets a trade price or can ask, and the account is kept", async () => {
  const d = desk({ docs: { ...shelf, "settings/website": { extras: { trade: false } } } });
  expect((await d.call("handleTradeSheet")).value).toEqual({ state: "none", asks: false });
  d.store.delete(`stockists/${ME}`);
  expect((await d.call("handleTradeAsk", { name: "Boutique" })).code).toBe(409);
  const kept = desk({ docs: { ...shelf, "settings/website": { extras: { trade: true } } } });
  expect((await kept.call("handleTradeSheet")).value.state).toBe("approved");
});
