// A maker's private page: the owner opens and closes it, a link shows only that maker's own books, and a closed or
// wrong link shows nothing.
import { beforeEach, describe, expect, test } from "vitest";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { makerPageActions } = require("./makerPages");

const share = [{ revenueUpTo: null, artistPct: 50 }];
const BOOKS = [
  { id: "a", title: "The Quiet Field", author: "Rosa Field", currency: "CAD", profitTiers: share },
  { id: "z", title: "Somebody Else's", author: "Sam Other", currency: "CAD", profitTiers: share },
];
let store; let asked; let n; let owner; let allowed;
const ref = (id) => ({ id, create: async (d) => { store.set(id, d); }, get: async () => ({ exists: store.has(id), id, data: () => store.get(id) }), set: async (d) => store.set(id, { ...store.get(id), ...d }), delete: async () => { store.delete(id); } });
const db = { collection: () => ({ doc: ref, limit: () => ({ get: async () => ({ docs: [...store.keys()].map((id) => ({ id, data: () => store.get(id), ref: ref(id) })) }) }) }) };
function actions() {
  return makerPageActions({
    db, LIMITS: { status: {} }, hitLimit: async () => allowed, siteLink: (p) => `https://moth.example${p}`, currency: () => "CAD", shopName: async () => "Moth Press",
    requireOwner: async (_req, res) => { if (!owner) res.status(403).json({ code: "owner_only" }); return owner; },
    readCatalogue: async () => BOOKS,
    readRecords: async (ids) => { asked.push(ids); return { states: { a: { hist: [{ num: "1", date: "2026-03-04", qty: 2, price: 20, buyer: "Dana" }] } }, missing: [] }; },
    today: () => "2026-12-23", randomToken: () => String(++n).repeat(48),
  });
}
async function run(which, body) {
  const res = { code: 200, body: null, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  await actions()[which]({ body }, res);
  return res;
}
beforeEach(() => { store = new Map(); asked = []; n = 0; owner = { email: "owner@example.com" }; allowed = true; });

describe("a maker's private page", () => {
  test("only the owner can open, list or close one", async () => {
    owner = null;
    for (const op of ["list", "open", "payday", "close"]) expect((await run("handleMakerPages", { op, name: "Rosa Field" })).code).toBe(403);
    expect(store.size).toBe(0);
  });

  test("the link shows that maker's books and nobody else's", async () => {
    const { page } = (await run("handleMakerPages", { op: "open", name: "rosa field" })).body;
    expect(page.url).toBe(`https://moth.example/track?maker=${"1".repeat(48)}`);
    const seen = await run("handleMakerPageView", { token: "1".repeat(48) });
    expect(asked).toEqual([["a"]]);
    expect(seen.body).toMatchObject({ name: "Rosa Field", shop: "Moth Press", copies: 2, owed: [{ currency: "CAD", amount: 20 }] });
    expect(JSON.stringify(seen.body)).not.toMatch(/Dana|Somebody/);
  });

  test("a new link ends the old one and keeps the payday; closing ends them all", async () => {
    await run("handleMakerPages", { op: "open", name: "Rosa Field" });
    await run("handleMakerPages", { op: "payday", name: "Rosa Field", payday: "2027-01-15" });
    expect((await run("handleMakerPages", { op: "open", name: "Rosa Field" })).body.page.payday).toBe("2027-01-15");
    expect((await run("handleMakerPageView", { token: "1".repeat(48) })).code).toBe(404);
    expect((await run("handleMakerPageView", { token: "2".repeat(48) })).body.payday).toBe("2027-01-15");
    await run("handleMakerPages", { op: "close", name: "Rosa Field" });
    expect((await run("handleMakerPageView", { token: "2".repeat(48) })).code).toBe(404);
  });

  test("a payday that has passed isn't shown, and a made-up date is refused", async () => {
    await run("handleMakerPages", { op: "open", name: "Rosa Field" });
    expect((await run("handleMakerPages", { op: "payday", name: "Rosa Field", payday: "soon" })).code).toBe(400);
    await run("handleMakerPages", { op: "payday", name: "Rosa Field", payday: "2026-12-01" });
    expect((await run("handleMakerPageView", { token: "1".repeat(48) })).body.payday).toBe("");
  });

  test("someone without a share has no page, a guess finds nothing, and guessing is limited", async () => {
    expect((await run("handleMakerPages", { op: "open", name: "Nobody" })).code).toBe(404);
    expect((await run("handleMakerPageView", { token: "../orders" })).code).toBe(404);
    allowed = false;
    expect((await run("handleMakerPageView", { token: "1".repeat(48) })).code).toBe(429);
  });
});
