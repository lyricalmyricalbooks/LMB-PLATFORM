// A stockist's own page: the owner gives and closes it, the server works out every amount itself, a count waits for the
// owner, and only the card company says it was paid.
import { beforeEach, describe, expect, test } from "vitest";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { stockistPageActions, stockistNews } = require("./stockistPages");

const BOOKS = [
  { id: "a", title: "Low Tide", currency: "CAD", listPrice: 24 },
  { id: "b", title: "Night Buses", currency: "CAD", listPrice: 18 },
  { id: "z", title: "Not theirs", currency: "CAD", listPrice: 10 },
];
let store; let states; let n; let owner; let paid; let closed; let made; let told; let ready; let clock;
const ref = (id) => ({ id, create: async (d) => { store.set(id, d); }, get: async () => ({ exists: store.has(id), id, data: () => store.get(id) }), set: async (d) => store.set(id, { ...store.get(id), ...d }), delete: async () => { store.delete(id); } });
const db = {
  collection: () => ({ doc: ref, limit: () => ({ get: async () => ({ docs: [...store.keys()].map((id) => ({ id, data: () => store.get(id), ref: ref(id) })) }) }) }),
  runTransaction: async (run) => run({ get: (r) => r.get(), set: (r, d) => { store.set(r.id, { ...store.get(r.id), ...d }); } }),
};
const cardLinks = {
  ready: async () => ready,
  make: async (link, by, extra) => { if (!ready) return { problem: "no" }; made.push({ ...link, ...extra }); return { token: `link${made.length}` }; },
  read: async (t) => ({ paidAt: paid.has(t) ? "2026-12-23T10:00:00Z" : null }),
  close: async (t) => { closed.push(t); return { paidAt: paid.has(t) ? "2026-12-23T10:00:00Z" : null }; },
  open: async (t) => (paid.has(t) ? null : `https://card.example/${t}`),
};
const actions = () => stockistPageActions({
  db, LIMITS: { status: {} }, hitLimit: async () => true, siteLink: (p) => `https://moth.example${p}`, currency: () => "CAD", shopName: async () => "Moth Press", cardLinks,
  requireAdmin: async (_req, res) => { if (!owner) res.status(403).json({}); return owner; },
  readCatalogue: async () => BOOKS, readRecords: async (ids) => ({ states: Object.fromEntries(ids.map((id) => [id, states[id]])), missing: [] }),
  tellOwner: async (news) => { told.push(news); }, now: () => new Date(clock), randomToken: () => String(++n).repeat(48),
});
async function run(which, body) {
  const res = { code: 200, body: null, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  await actions()[which]({ body }, res);
  return res;
}
const admin = (op, extra = {}) => run("handleStockistPages", { op, name: "Corner Books", ...extra });
const page = (op, extra = {}) => run("handleStockistPage", { token: "1".repeat(48), op, ...extra });
const counted = { left: { a: 2, b: 2 }, had: { a: 6, b: 5 }, due: [{ currency: "CAD", due: 90 }] };
const shelf = (outstanding, name = "Corner Books") => ({ stores: [{ id: 1, name, rate: 40, outstanding, contact: "Dana", email: "dana@example.com" }] });
beforeEach(() => {
  store = new Map(); states = { a: shelf(6), b: shelf(5), z: shelf(9, "Harbour Gifts") };
  n = 0; owner = { email: "owner@example.com" }; paid = new Set(); closed = []; made = []; told = []; ready = true; clock = Date.parse("2026-12-23T09:40:00Z");
});

describe("a stockist's own page", () => {
  test("only someone who runs the shop can give, list or close one", async () => {
    owner = null;
    for (const op of ["list", "open", "close", "take", "done", "clear", "moreDone"]) expect((await admin(op)).code).toBe(403);
    expect(store.size).toBe(0);
  });

  test("shows that shop's shelf and nothing about anyone", async () => {
    await admin("open", { bookIds: ["a", "b", "z"] });
    const seen = (await page("view")).body;
    expect(seen).toMatchObject({ name: "Corner Books", shop: "Moth Press", canPay: true, count: null });
    expect(seen.titles.map((t) => [t.title, t.had, t.price, t.rate])).toEqual([["Low Tide", 6, 24, 40], ["Night Buses", 5, 18, 40]]);
    expect(JSON.stringify(seen)).not.toMatch(/dana|Harbour|Not theirs/i);
    expect((await run("handleStockistPage", { token: "../orders" })).code).toBe(404);
  });

  test("a count is worked out on the server, waits for the owner, and opens a card page for the server's amount", async () => {
    await admin("open", { bookIds: ["a", "b"] });
    const sent = (await page("count", { ...counted, pay: true })).body;
    expect(sent.url).toBe("https://card.example/link1");
    expect(made).toEqual([expect.objectContaining({ amount: 90, currency: "CAD", returnPath: `/track?stockist=${"1".repeat(48)}` })]);
    expect(sent.count).toMatchObject({ copies: 7, paid: false, totals: [{ currency: "CAD", sales: 150, keep: 60, due: 90 }] });
    expect(told).toHaveLength(1);
    paid.add("link1");
    expect((await admin("list")).body.pages[0].count).toMatchObject({ copies: 7, paid: true });
  });

  test("an amount, a number or a shelf that isn't true any more is refused, and nothing is kept", async () => {
    await admin("open", { bookIds: ["a", "b"] });
    expect((await page("count", { ...counted, due: [{ currency: "CAD", due: 1 }], pay: true })).body.code).toBe("changed");
    for (const left of [{ a: 7, b: 2 }, { a: -1, b: 2 }, { a: 1.5, b: 2 }, { a: 2 }]) expect((await page("count", { ...counted, left })).code).toBe(400);
    states.a = shelf(5);
    expect((await page("count", counted)).body.code).toBe("changed");
    expect(made).toEqual([]);
    expect((await admin("list")).body.pages[0].count).toBeNull();
  });

  test("a second press doesn't send it twice; counting again replaces an unpaid count but never a paid one", async () => {
    await admin("open", { bookIds: ["a", "b"] });
    const first = (await page("count", { ...counted, pay: true })).body.count;
    expect((await page("count", { ...counted, pay: true })).code).toBe(409);
    const second = (await page("count", { ...counted, replaces: first.id, pay: true })).body.count;
    expect(second.id).toBeGreaterThan(first.id);
    expect(closed).toEqual(["link1"]);
    paid.add("link2");
    expect((await page("count", { ...counted, replaces: second.id })).code).toBe(409);
    expect((await admin("clear", { id: second.id })).code).toBe(409);
    expect((await admin("close")).code).toBe(409);
  });

  test("once the owner starts adding it, it can't change or be paid, and the answer stays the same", async () => {
    await admin("open", { bookIds: ["a", "b"] });
    const { id } = (await page("count", counted)).body.count;
    expect((await page("pay", { id })).body.url).toBe("https://card.example/link1");
    expect((await admin("take", { id })).body).toEqual({ paid: false });
    expect(closed).toEqual(["link1"]);
    paid.add("link1");
    expect((await admin("take", { id })).body).toEqual({ paid: false });
    expect((await page("pay", { id })).code).toBe(409);
    expect((await page("count", { ...counted, replaces: id })).code).toBe(409);
    await admin("done", { id });
    expect((await page("view")).body.count).toBeNull();
    expect((await admin("take", { id })).code).toBe(409);
  });

  test("nothing sold needs no answer, and no price means no amount and no card", async () => {
    await admin("open", { bookIds: ["a", "b"] });
    expect((await page("count", { left: { a: 6, b: 5 }, had: counted.had, due: [] })).body.count).toBeNull();
    expect((await admin("list")).body.pages[0].countedAt).toBe("2026-12-23T09:40:00.000Z");
    expect(told).toEqual([]);
    BOOKS[1].listPrice = 0;
    try {
      const sent = (await page("count", { ...counted, due: [{ currency: "CAD", due: 57.6 }], pay: true })).body;
      expect(sent).toMatchObject({ url: "", code: "cant_pay", count: { payable: false } });
    } finally { BOOKS[1].listPrice = 18; }
  });

  test("asking for more keeps to their own titles, and a new link carries what is waiting", async () => {
    await admin("open", { bookIds: ["a", "b"] });
    expect((await page("more", { want: { a: 4, z: 9, b: 0 } })).body.more.lines).toEqual([{ title: "Low Tide", qty: 4 }]);
    expect((await page("more", { want: { z: 9 } })).code).toBe(400);
    await admin("open", { bookIds: ["a", "b"] });
    expect((await page("view")).code).toBe(404);
    const [only] = (await admin("list", { shops: [{ name: "corner books", bookIds: ["a"] }] })).body.pages;
    expect(only.more.lines).toEqual([{ bookId: "a", title: "Low Tide", qty: 4 }]);
    expect(store.get("2".repeat(48)).bookIds).toEqual(["a"]);
    await admin("moreDone", { at: only.more.at });
    expect((await admin("list")).body.pages[0].more).toBeNull();
  });

  test("the owner's email can't be made to carry a page of its own", () => {
    const { subject, html } = stockistNews({ name: "A\r\nBcc: x <b>", count: { copies: 1, unpriced: false, totals: [{ due: 9, currency: "CAD" }], lines: [{ sold: 1, title: "<img>" }] } }, { link: "https://moth.example/admin", money: (a, c) => `${c} ${a}` });
    expect(subject).not.toMatch(/[\r\n]/);
    expect(html).not.toMatch(/<b>|<img>/);
    expect(html).toContain("CAD 9");
  });
});
