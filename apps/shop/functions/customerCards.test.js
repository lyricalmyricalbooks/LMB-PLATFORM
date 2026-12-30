import { expect, test } from "vitest";
import { createRequire } from "node:module";
import { makeDb } from "./memoryDb.fakes.mjs";
const require = createRequire(import.meta.url);
const { cardEmailSection, cardFacts, cardHolder, cardKey, cardOf, liveCard, shopCardPage } = require("./customerCards");

const ON = { shopCard: { on: true } };
const website = (extra = {}) => ({ "settings/website": { ...ON, ...extra } });

test("the card is there only while the control room, the owner and customer accounts all have it on", async () => {
  expect(await liveCard(makeDb(website()))).toMatchObject({ on: true });
  for (const off of [{ featuresOff: ["shopcard"] }, { shopCard: { on: false } }, { design: { customerAccounts: false } }, { design: { storefront: { customerAccounts: false } } }, { featuresOff: ["accounts"] }]) expect(await liveCard(makeDb(website(off)))).toBeNull();
});

test("a customer gets one card, however often they ask, and its code finds them", async () => {
  const db = makeDb();
  const code = await cardOf(db, "maya@example.com", " Maya Lind ");
  expect(await cardOf(db, "maya@example.com", "Someone else")).toBe(code);
  expect(await cardOf(db, "ben@example.com", "Ben")).not.toBe(code);
  expect(await cardHolder(db, code.toLowerCase())).toEqual({ email: "maya@example.com", name: "Maya Lind" });
  expect(await cardHolder(db, "CARD-22222222222222222222")).toBeNull();
  expect(db.store.get(`shopCards/${cardKey("maya@example.com")}`)).toMatchObject({ scans: 0 });
});

test("the card shows their own next visit and plan, and only when the owner shows them", async () => {
  const visit = (start, status = "confirmed", email = "maya@example.com") => ({ start, status, customer: { email } });
  const db = makeDb({
    "bookings/1": visit("2027-01-09T19:00:00Z"), "bookings/2": visit("2027-01-06T19:00:00Z"), "bookings/3": visit("2027-01-05T19:00:00Z", "cancelled"), "bookings/4": visit("2027-01-05T12:00:00Z", "confirmed", "ben@example.com"),
    "memberships/1": { state: "ended", plan: { name: "Old" }, customer: { email: "maya@example.com" } }, "memberships/2": { state: "active", plan: { name: "Monthly" }, customer: { email: "maya@example.com" } },
  });
  const now = Date.parse("2027-01-04T12:00:00Z");
  expect(await cardFacts(db, { shows: { visit: true, plan: true } }, "maya@example.com", "Maya", now)).toEqual({ name: "Maya", visit: "2027-01-06T19:00:00Z", plan: "Monthly" });
  expect(await cardFacts(db, { shows: {} }, "maya@example.com", "Maya", now)).toEqual({ name: "Maya", visit: "", plan: "" });
});

test("the owner's page counts cards, this month's new ones and this month's scans", async () => {
  const db = makeDb({ "shopCards/a": { at: "2027-01-03T10:00:00Z" }, "shopCards/b": { at: "2026-12-30T10:00:00Z" }, "shopCardMonths/2027-01": { scans: 3, salesMinor: 9900 }, "shopCardMonths/2026-12": { scans: 8, salesMinor: 1 } });
  const ask = async (requireAdmin) => { const res = { status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } }; await shopCardPage({ db, requireAdmin, publicErrorMessage: () => "No.", today: () => "2027-01-04" })({}, res); return res; };
  expect((await ask(async () => ({}))).body).toEqual({ cards: 2, joined: 1, scans: 3, salesMinor: 9900, phones: null });
  expect((await ask(async (_q, res) => { res.status(403).json({}); return null; })).code).toBe(403);
});

test("order emails offer the card only when the owner wants that", async () => {
  const words = { say: (t) => t, siteLink: (p) => `https://shop.example${p}`, escapeHtml: (t) => t };
  expect(await cardEmailSection(makeDb(website()), words)).toContain("https://shop.example/account/card");
  expect(await cardEmailSection(makeDb(website({ shopCard: { on: true, inReceipts: false } })), words)).toBe("");
  expect(await cardEmailSection(makeDb(), words)).toBe("");
});
