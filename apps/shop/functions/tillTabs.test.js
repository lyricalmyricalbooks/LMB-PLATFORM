import { expect, test } from "vitest";
import { createRequire } from "node:module";
import { makeDb } from "./memoryDb.fakes.mjs";
const require = createRequire(import.meta.url);
const { tillTabs } = require("./tillTabs");
const { giftCardId } = require("./giftCards");

const KEY = "pos-abc123-xyz789", CODE = "ABCD-EFGH-JKLM-7KQ2";
const card = (extra = {}) => ({ code: CODE, last4: "7KQ2", balanceMinor: 2500, enabled: true, holds: {}, history: [], source: "order", recipientEmail: "", purchaserEmail: "", ...extra });
const seed = () => ({
  "giftCards/credit1": card({ last4: "CRED", balanceMinor: 2000, source: "admin", orderId: "o1", purchaserEmail: "priya@example.com" }),
  "giftCards/present1": card({ last4: "PRES", recipientEmail: "priya@example.com", purchaserEmail: "sam@example.com" }),
  "giftCards/bought1": card({ last4: "MINE", recipientEmail: "priya@example.com", purchaserEmail: "priya@example.com" }),
  [`giftCards/${giftCardId(CODE)}`]: card(),
  "discounts/reward1": { code: "THANKS-AAAAAA", type: "fixed", value: 10, isActive: true, usageLimit: 1, usageCount: 0, allowedCustomerEmails: "priya@example.com", expiryDate: "2027-03-01" },
  "discounts/old111": { code: "THANKS-BBBBBB", type: "fixed", value: 10, isActive: true, usageLimit: 1, usageCount: 0, allowedCustomerEmails: "priya@example.com", expiryDate: "2026-12-01" },
});
function till(over = {}) {
  const db = makeDb(seed()), given = [];
  const { handleTill } = tillTabs({
    db, requireAdmin: async () => ({ email: "owner@example.com" }), shopTestMode: async () => false, today: () => "2027-01-04", publicErrorMessage: () => "Something went wrong.",
    givePoints: async (...a) => { given.push(a); return Math.floor(a[2] / 100); }, pointsOf: async () => ({ points: 84 }), now: () => new Date("2027-01-04T12:00:00Z"), ...over,
  });
  const ask = async (op, body = {}) => { const out = { code: 0 }; const res = { status: (c) => { out.code = c; return res; }, json: (b) => { out.body = b; return res; } }; await handleTill({ body: { op, key: KEY, email: "Priya@example.com", ...body } }, res); return out; };
  return { db, ask, given, left: (id) => db.store.get(`giftCards/${id}`).balanceMinor, used: () => db.store.get("discounts/reward1").usageCount };
}
const ALL = [{ kind: "credit", id: "credit1", minor: 2000 }, { kind: "card", id: giftCardId(CODE), minor: 1500 }, { kind: "reward", id: "reward1", minor: 1000 }];

test("looking someone up shows their credit, the presents they were sent and the rewards that still work", async () => {
  const { body } = await till().ask("look");
  expect(body).toEqual({
    credit: [{ id: "credit1", last4: "CRED", leftMinor: 2000 }], cards: [{ id: "present1", last4: "PRES", leftMinor: 2500 }],
    rewards: [{ id: "reward1", minor: 1000, until: "2027-03-01", birthday: false }], points: { points: 84 },
  });
  // A card they bought themselves may be meant for someone else, so it isn't offered.
  expect(JSON.stringify(body)).not.toContain("MINE");
});

test("a sale takes each part once, however often it is sent", async () => {
  const t = till();
  expect((await t.ask("spend", { parts: ALL })).code).toBe(200);
  expect((await t.ask("spend", { parts: ALL })).body.parts).toHaveLength(3);
  expect([t.left("credit1"), t.left(giftCardId(CODE)), t.used()]).toEqual([0, 1000, 1]);
  expect((await t.ask("spend", { parts: [ALL[0]] })).code).toBe(409);
});

test("undo gives everything back once, and refuses a sale that arrives after it", async () => {
  const t = till();
  await t.ask("spend", { parts: ALL });
  await t.ask("back"); await t.ask("back");
  expect([t.left("credit1"), t.left(giftCardId(CODE)), t.used()]).toEqual([2000, 2500, 0]);
  const late = till();
  await late.ask("back");
  expect((await late.ask("spend", { parts: ALL })).code).toBe(409);
  expect(late.left("credit1")).toBe(2000);
});

test.each([
  ["more than is on the card", [{ kind: "credit", id: "credit1", minor: 2001 }], {}],
  ["someone else's credit", [{ kind: "credit", id: "credit1", minor: 100 }], { email: "sam@example.com" }],
  ["a present passed off as credit", [{ kind: "credit", id: "present1", minor: 100 }], {}],
  ["someone else's reward", [{ kind: "reward", id: "reward1", minor: 1000 }], { email: "sam@example.com" }],
  ["a reward with nobody named", [{ kind: "reward", id: "reward1", minor: 1000 }], { email: "" }],
  ["a reward that has run out", [{ kind: "reward", id: "old111", minor: 1000 }], {}],
  ["more than the reward is worth", [{ kind: "reward", id: "reward1", minor: 1001 }], {}],
  ["part of a cent", [{ kind: "credit", id: "credit1", minor: 10.5 }], {}],
  ["the same card twice", [ALL[0], ALL[0]], {}],
  ["a card that doesn't exist, beside one that does", [ALL[0], { kind: "card", id: "nothing1", minor: 5 }], {}],
])("refuses %s, and takes nothing", async (_, parts, extra) => {
  const t = till(), out = await t.ask("spend", { parts, ...extra });
  expect(out.code).toBeGreaterThanOrEqual(400);
  expect(out.body.refused).toBe(true);
  expect([t.left("credit1"), t.used()]).toEqual([2000, 0]);
});

test("money another checkout is holding can't be spent at the till", async () => {
  const t = till();
  t.db.store.get("giftCards/credit1").holds = { o9: { minor: 1500, expiresAt: Date.parse("2027-01-04T12:10:00Z") } };
  expect((await t.ask("look")).body.credit[0].leftMinor).toBe(500);
  expect((await t.ask("spend", { parts: [ALL[0]] })).code).toBe(409);
  expect((await t.ask("spend", { parts: [{ ...ALL[0], minor: 500 }] })).code).toBe(200);
  expect(t.db.store.get("giftCards/credit1").holds.o9.minor).toBe(1500);
});

test("a finished sale gives points on what was paid, and can't be undone after", async () => {
  const t = till();
  await t.ask("spend", { parts: ALL });
  expect((await t.ask("sold", { paidMinor: 1700, num: "POS-1", name: "Priya Shah", soldBy: "Mia", day: "2027-01-04" })).body).toEqual({ ok: true, points: 17 });
  expect(t.given).toEqual([["priya@example.com", KEY, 1700, "Priya Shah"]]);
  expect(t.db.store.get(`tillTabs/${KEY}`)).toMatchObject({ state: "sold", soldBy: "Mia", paidMinor: 1700, parts: [{ kind: "credit" }, { kind: "card" }, { kind: "reward" }] });
  expect((await t.ask("back")).code).toBe(409);
  expect(t.left("credit1")).toBe(0);
});

test("a gift card is found by its code however it is typed", async () => {
  const t = till();
  expect((await t.ask("card", { code: "abcd efgh jklm 7kq2" })).body).toEqual({ id: giftCardId(CODE), last4: "7KQ2", leftMinor: 2500 });
  expect((await t.ask("card", { code: "ZZZZ-ZZZZ-ZZZZ-ZZZZ" })).code).toBe(404);
});

test("only the owner and staff get an answer", async () => {
  const t = till({ requireAdmin: async (_, res) => { res.status(403).json({ error: "Admin access required" }); return null; } });
  expect((await t.ask("spend", { parts: ALL })).code).toBe(403);
  expect(t.left("credit1")).toBe(2000);
});

test("a scanned shop card finds its person, and counts once when the sale is done", async () => {
  const { cardKey, cardOf } = require("./customerCards");
  const t = till(), code = await cardOf(t.db, "priya@example.com", "Priya Shah");
  const { body } = await t.ask("person", { code });
  expect(body).toMatchObject({ email: "priya@example.com", name: "Priya Shah", can: { credit: [{ id: "credit1" }] } });
  expect((await t.ask("person", { code: "CARD-22222222222222222222" })).code).toBe(404);
  const sale = { paidMinor: 1700, num: "POS-1", name: "Priya Shah", day: "2027-01-04", scanned: true };
  await t.ask("sold", sale); await t.ask("sold", sale);
  expect(t.db.store.get("shopCardMonths/2027-01")).toEqual({ scans: 1, salesMinor: 1700 });
  expect(t.db.store.get(`shopCards/${cardKey("priya@example.com")}`)).toMatchObject({ scans: 1 });
  // Found by name instead: the sale is theirs, and no scan is counted.
  await t.ask("sold", { ...sale, key: "pos-def456-xyz789", scanned: undefined });
  expect(t.db.store.get("shopCardMonths/2027-01").scans).toBe(1);
});
