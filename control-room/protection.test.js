import { test } from "node:test";
import assert from "node:assert/strict";

import { counted, gapWords, protectionSummary, sellerGaps } from "./protection.js";
import { PROTECTION_ROWS, protectionCount, protectionLine, renderProtectionList, renderProtectionTile } from "./ui/protectionUi.js";
import { weeklyBannedScan } from "./bannedScan.js";
import { TERMS_VERSION } from "../terms/terms.js";

test("seller gaps: a name, a street address with its town, and an email or phone", () => {
  assert.deepEqual(sellerGaps(null), ["name", "address", "contact"]);
  assert.deepEqual(sellerGaps({ info: { name: "Moth Press", email: "hi@example.com" }, location: { street: "1 Main St", city: "Toronto" } }), []);
  assert.deepEqual(sellerGaps({ info: { legalName: "Moth Inc." }, location: { city: "Toronto", phone: "555" } }), ["address"]);
  assert.deepEqual(sellerGaps({ info: { name: "  " } }), ["name", "address", "contact"]);
  assert.equal(gapWords(["address", "contact"]), "street address and email or phone");
  assert.equal(gapWords(["name", "address", "contact"]), "business name, street address and email or phone");
  assert.equal(gapWords([]), "");
});

const now = () => new Date("2026-12-10T12:00:00Z");
const rows = [
  { shopId: "a", pressName: "Ash Press", status: "live", termsAgreement: { version: TERMS_VERSION, at: "2026-12-08" }, sellerCheck: { at: "2026-12-07", missing: ["contact"] }, bannedScan: { flags: [{ title: "Replica watch" }, { title: "Vape kit" }] } },
  { shopId: "b", pressName: "Birch Goods", status: "live", paidNoOrder: { at: "2026-12-10T07:40:00Z", count: 1 } },
  { shopId: "c", pressName: "Cedar", status: "live", testShop: true },
  { shopId: "d", pressName: "Dune", status: "live", closure: { at: "x" } },
  { shopId: "e", pressName: "Elm", status: "setting-up" },
  { shopId: "f", pressName: "Fir", status: "live", termsAgreement: { version: TERMS_VERSION }, paidNoOrder: { at: "2026-12-01T07:40:00Z", count: 3 } },
];

test("only open, real, not-closing shops count", () => {
  assert.deepEqual(rows.filter(counted).map((r) => r.shopId), ["a", "b", "f"]);
});

test("the four lists: older terms, seller gaps, products by shop, and open problems", async () => {
  const signups = { b: { termsVersion: "2026-11-01", termsAcceptedAt: "2026-11-02" }, f: { termsVersion: TERMS_VERSION, termsAcceptedAt: "2026-12-08" } };
  const out = await protectionSummary({
    rows, now,
    signupOf: async (id) => signups[id] ?? null,
    incidents: { active: [{ id: "i1", title: "Checkout slow", severity: "major", state: "identified", openedAt: "2026-12-10T10:00:00Z" }] },
  });
  assert.deepEqual(out.olderTerms, [{ shopId: "b", pressName: "Birch Goods", agreed: "2026-11-01" }]);
  assert.deepEqual(out.sellerMissing.map((s) => [s.shopId, s.words]), [["a", "email or phone"]]);
  assert.deepEqual(out.products, [{ shopId: "a", pressName: "Ash Press", count: 2, titles: ["Replica watch", "Vape kit"] }]);
  assert.equal(out.productCount, 2);
  // The incident first, then the paid-no-order from today; Fir's is over two days old.
  assert.deepEqual(out.problems.map((p) => p.kind === "incident" ? p.id : p.shopId), ["i1", "b"]);
  // A signup that can't be read counts as not agreed, never as a crash.
  const broken = await protectionSummary({ rows: [rows[1]], now, signupOf: async () => { throw new Error("offline"); } });
  assert.equal(broken.olderTerms.length, 1);
});

test("the weekly scan records the seller gaps, and keeps last week's when settings can't be read", async () => {
  const saved = new Map([["s1", { shopId: "s1", status: "live", sellerCheck: { at: "old", missing: ["name"] } }]]);
  const registry = { listShops: async () => [...saved.values()], updateShop: async (id, patch) => saved.set(id, { ...saved.get(id), ...patch }) };
  const settings = { info: { name: "Moth" }, location: { city: "Toronto" } };
  await weeklyBannedScan({ registry, shopData: { find: async () => [], get: async (_id, path) => (path === "settings/website" ? settings : null) }, now });
  assert.deepEqual(saved.get("s1").sellerCheck, { at: now().toISOString(), missing: ["address", "contact"] });
  await weeklyBannedScan({ registry, shopData: { find: async () => [], get: async () => { throw new Error("offline"); } }, now });
  assert.deepEqual(saved.get("s1").sellerCheck.missing, ["address", "contact"]);
});

// A tiny stand-in for the page's `el`, enough to read what the tile draws.
function el(tag, props = {}, ...kids) {
  const node = { tag, ...props, kids: kids.filter(Boolean), listeners: {}, addEventListener(type, fn) { this.listeners[type] = fn; } };
  return node;
}
const text = (node) => (node?.textContent ?? "") + (node?.kids ?? []).map(text).join(" ");

test("the tile shows four counts, each opening its list; empty lists say so", async () => {
  const data = { olderTerms: [{ shopId: "b", pressName: "Birch", agreed: "2026-11-01" }], sellerMissing: [], products: [{ shopId: "a", pressName: "Ash", count: 2, titles: ["Replica watch"] }], productCount: 2, problems: [] };
  assert.deepEqual(PROTECTION_ROWS.map((r) => protectionCount(data, r.key)), [1, 0, 2, 0]);
  const opened = [];
  const [sum, list] = renderProtectionTile({ el, data, onOpen: (k) => opened.push(k) });
  assert.equal(sum.textContent, "Each count opens its list.");
  assert.equal(list.kids.length, 4);
  list.kids[2].kids[0].listeners.click();
  assert.deepEqual(opened, ["products"]);
  assert.equal(renderProtectionTile({ el, data: { olderTerms: [], sellerMissing: [], products: [], problems: [], productCount: 0 }, onOpen() {} })[0].textContent, "All clear.");
  assert.match(text(renderProtectionList({ el, data, key: "sellerMissing" })[0]), /says who sells/);
  const shops = [];
  const [ul] = renderProtectionList({ el, data, key: "olderTerms", when: (x) => x, openShop: (id) => shops.push(id) });
  ul.kids[0].kids[1].listeners.click();
  assert.deepEqual(shops, ["b"]);
  assert.equal(protectionLine("olderTerms", { agreed: null }), "Hasn't agreed to the terms yet");
  assert.match(protectionLine("problems", { kind: "paid", count: 2, at: "d" }, (x) => x), /2 cards charged/);
});

test("failed scans stay visible until a newer successful check", async () => {
  const shop = { status: "live", shopId: "east", paymentCheckFailedAt: "2026-12-10T10:00:00Z" };
  const get = async () => (await protectionSummary({ rows: [shop], now })).problems;
  assert.match(protectionLine("problems", (await get())[0]), /failed/);
  shop.paidNoOrder = { count: 0, at: "2026-12-10T11:00:00Z" };
  assert.deepEqual(await get(), []);
});

test("a shop whose plan ended is not on the lists of things to fix, but a card it took without an order is", async () => {
  const ended = { shopId: "g", pressName: "Gorse", status: "live", billing: { access: "closed" }, sellerCheck: { missing: ["contact"] }, bannedScan: { flags: [{ title: "Vape kit" }] }, paidNoOrder: { at: "2026-12-10T07:40:00Z", count: 1 } };
  const out = await protectionSummary({ rows: [ended], now });
  assert.deepEqual([out.olderTerms, out.sellerMissing, out.products], [[], [], []]);
  assert.deepEqual(out.problems.map((p) => p.shopId), ["g"]);
});
