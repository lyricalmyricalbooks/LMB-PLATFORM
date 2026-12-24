// The welcome offer: who gets a code, that nobody gets two, and what the page counts.
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createRequire } from "node:module";
import { makeDb } from "./memoryDb.fakes.mjs";
const require = createRequire(import.meta.url);
const { sendWelcome, noteWelcomeUsed, welcomeFigures, sampleValues, welcomeKey } = require("./welcomeOfferJobs");

const NOW = Date.parse("2026-12-24T15:00:00Z");
const EMAIL = "ann@example.com";
const RECORD = { status: "confirmed", confirmedAt: new Date(NOW).toISOString() };
const WEBSITE = { "settings/website": { location: { street: "1 Main St", city: "Halifax" } } };
const ON = { enabled: true, offer: { type: "percentage", value: 10 }, days: 14 };

function shop({ offer = ON, seed = WEBSITE, mailFails = false } = {}) {
  const db = makeDb(seed), sent = [];
  const deps = {
    db, loadNotificationSettings: async () => ({ welcome_offer: offer }), footerAddress: (l) => l?.street || "", optOutId: (e) => `out-${e}`,
    compileEmailTemplate: (_id, _s, values) => ({ subject: `Here's your ${values.offer}`, html: `${values.code} ${values.expires}` }),
    sendEmail: async (m) => { if (mailFails) throw new Error("mail is down"); sent.push(m); }, siteLink: (p) => `https://shop.example${p}`, sign: () => "$",
    escapeHtml: String, language: async () => "en", secret: "",
  };
  return { db, sent, deps, join: (email = EMAIL, record = RECORD, now = NOW) => sendWelcome(deps, { email, record, unsubscribeUrl: "https://shop.example/stop", now }) };
}
const codes = (db) => [...db.store].filter(([k]) => k.startsWith("discounts/")).map(([, v]) => v);
beforeEach(() => { vi.spyOn(console, "error").mockImplementation(() => {}); });
afterEach(() => vi.restoreAllMocks());

test("one code for one mailbox, however the address is written", async () => {
  const app = shop();
  expect(await app.join()).toBe(true);
  expect(codes(app.db)[0].code).toMatch(/^HELLO-/);
  expect(app.sent[0].html).toContain("Use it by January 7.");
  expect(await app.join()).toBe(false);
  expect(await app.join("ann+again@example.com")).toBe(false);
  expect(app.sent).toHaveLength(1);
});

test("nothing goes while it's off, with no postal address, to someone who left the list, or from an old link", async () => {
  for (const app of [shop({ offer: { ...ON, enabled: false } }), shop({ offer: undefined, seed: {} }), shop({ seed: {} }), shop({ seed: { ...WEBSITE, [`marketing-optout/out-${EMAIL}`]: { at: "x" } } })]) {
    expect(await app.join()).toBe(false);
    expect(codes(app.db)).toHaveLength(0);
  }
  const app = shop();
  expect(await app.join(EMAIL, { ...RECORD, confirmedAt: "2026-11-01T00:00:00Z" })).toBe(false);
  expect(await app.join(EMAIL, { status: "pending" })).toBe(false);
});

test("someone who has bought before gets no code", async () => {
  const app = shop({ seed: { ...WEBSITE, "orders/o1": { customer: { email: EMAIL }, paymentStatus: "paid" } } });
  expect(await app.join()).toBe(false);
  expect(app.sent).toHaveLength(0);
});

test("when the email can't go, the code and their place are taken back, so the link works again", async () => {
  const app = shop({ mailFails: true });
  expect(await app.join()).toBe(false);
  expect(codes(app.db)).toHaveLength(0);
  expect(app.db.store.has(`welcomeOffers/${welcomeKey(EMAIL)}`)).toBe(false);
});

test("a paid first order with the code counts once; test orders and other codes don't", async () => {
  const app = shop();
  await app.join();
  const { codeId } = app.db.store.get(`welcomeOffers/${welcomeKey(EMAIL)}`);
  const order = { appliedDiscount: { id: codeId }, paymentStatus: "paid", total: 54, discount: 6 };
  const note = (over) => noteWelcomeUsed({ db: app.db, email: EMAIL, order: { ...order, ...over }, now: NOW });
  expect(await note({ isTest: true })).toBe(false);
  expect(await note({ appliedDiscount: { id: "other" } })).toBe(false);
  expect(await note({ paymentStatus: "unpaid" })).toBe(false);
  expect(await note()).toBe(true);
  expect(await note()).toBe(false);
  expect(await welcomeFigures(app.db, NOW)).toEqual({ sent: 1, orders: 1, sold: 5400, saved: 600 });
  expect(await welcomeFigures(app.db, NOW + 40 * 86400000)).toEqual({ sent: 0, orders: 0, sold: 0, saved: 0 });
});

test("a test email shows the choices on screen", () => {
  const deps = { siteLink: (p) => p, sign: () => "$", now: NOW };
  expect(sampleValues({ offer: { type: "fixed", value: 5 }, days: null }, deps)).toMatchObject({ offer: "$5 off", expires: "" });
  expect(sampleValues({ offer: { type: "freeship", value: 0 }, days: 7 }, deps)).toMatchObject({ offer: "free shipping", expires: "Use it by December 31." });
});
