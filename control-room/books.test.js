// Colophon's own books (books.js): what came in and went out, costs that come back, and what is never added together.
import { test } from "node:test";
import assert from "node:assert/strict";
import { bookDay, campaignDays, comesBack, createBooks, paidOn, yearBooks } from "./books.js";
import { fakeLetters } from "./lettersFakes.js";
import { centsOf } from "./ui/booksPage.js";

const NOW = Date.parse("2026-12-26T12:00:00Z");
const admin = { uid: "a", email: "admin@example.com", email_verified: true, auth_time: NOW / 1000, firebase: { sign_in_provider: "google.com" } };
const bill = (extra) => ({ id: "in_1", number: "7", shopId: "fern", name: "Fern", currency: "CAD", status: "paid", date: "2026-11-30T23:00:00Z", paidAt: "2026-12-01T15:00:00Z", totalCents: 1130, taxCents: 130, refundedCents: 0, ...extra });

test("money in is paid bills without tax and less what was sent back, on the day they were paid", () => {
  const y = yearBooks({ year: 2026, currency: "CAD", nowMs: NOW, bills: [bill(), bill({ status: "open" }), bill({ refundedCents: 565 }), bill({ currency: "USD", totalCents: 500, taxCents: 0 }), bill({ paidAt: "2026-01-01T03:00:00Z" })] });
  assert.equal(y.in, 1500);
  assert.equal(y.tax, 195);
  assert.deepEqual(y.others, { USD: 500 });
  assert.equal(y.months[11].in, 1500, "the one paid on New Year's Eve in Toronto is last year's");
  assert.equal(bookDay("2026-01-01T03:00:00Z"), "2025-12-31");
});

test("a cost that comes back counts itself, until it stops; the 31st stays the last day", () => {
  assert.deepEqual(paidOn({ on: "2026-08-31", every: "month" }, "2026-12-26"), ["2026-08-31", "2026-09-30", "2026-10-31", "2026-11-30"]);
  assert.deepEqual(paidOn({ on: "2026-08-31", every: "month", until: "2026-10-01" }, "2026-12-26"), ["2026-08-31", "2026-09-30"]);
  assert.deepEqual(paidOn({ on: "2027-01-02", every: null }, "2026-12-26"), []);
  assert.equal(comesBack({ on: "2026-02-10", every: "year" }, "2026-12-26"), "2027-02-10");
  assert.equal(comesBack({ on: "2026-02-10", every: "year", until: "2026-05-01" }, "2026-12-26"), null);
});

test("fees, campaigns and typed costs come off, and each is one line of the spreadsheet", () => {
  const campaign = { title: "Fair flyer", spent: [{ id: "a", cents: 4000, on: "2026-10-05" }], perDayCents: 0, state: "stopped" };
  const y = yearBooks({ year: 2026, currency: "CAD", nowMs: NOW, bills: [bill()], fees: [{ on: "2026-12-01", currency: "CAD", cents: 63 }, { on: "2026-12-01", currency: "USD", cents: 40 }], costs: [{ id: "c", what: "Domain", kind: "hosting", cents: 200, on: "2026-11-01", every: "month", until: null }], campaigns: [campaign] });
  assert.deepEqual([y.in, y.out, y.left, y.fees, y.ads], [1000, 4463, -3463, 63, 4000]);
  assert.deepEqual(y.lines.map((l) => [l.on, l.kind]), [["2026-10-05", "ads"], ["2026-11-01", "hosting"], ["2026-12-01", "bill"], ["2026-12-01", "fees"], ["2026-12-01", "hosting"]]);
  const daily = campaignDays({ spent: [], perDayCents: 100, perDaySince: "2026-11-29", state: "running" }, 2026, NOW);
  assert.deepEqual(daily, [["2026-11-30", 200], ["2026-12-26", 2600]]);
});

test("the desk: only you, checked words and amounts, and a reading that fails is said", async () => {
  const store = fakeLetters();
  let n = 0;
  const books = createBooks({ admins: ["admin@example.com"], registry: { listShops: async () => [{ shopId: "fern", pressName: "Fern" }, { shopId: "test-press", testShop: true }] }, settings: { currency: "CAD" }, store,
    bills: async () => ({ bills: [bill({ name: undefined }), bill({ shopId: "test-press" })], more: false }), cardFees: async () => { throw new Error("no"); }, campaigns: async () => [], now: () => new Date(NOW), newId: () => `c${(n += 1)}` });
  const good = { what: "Insurance", kind: "papers", cents: 18500, on: "2025-02-10", every: "year" };
  const { id } = await books.save(admin, good);
  for (const wrong of [{ what: " " }, { kind: "fees" }, { kind: "other" }, { cents: 1.5 }, { on: "2026-02-30" }, { every: "week" }]) await assert.rejects(books.save(admin, { ...good, ...wrong }), { status: 400 });
  await assert.rejects(books.year({ ...admin, email: "x@example.com" }), { status: 403 });
  const now = await books.year(admin);
  assert.deepEqual([now.year, now.years, now.in, now.out, now.missing], [2026, [2026, 2025], 1000, 18500, ["Stripe’s card fees"]]);
  assert.equal((await books.year(admin, { year: 2025 })).out, 18500);
  assert.deepEqual((await books.renewals()).map((r) => [r.what, r.on]), [["Insurance", "2027-02-10"]]);
  await books.stop(admin, { id });
  assert.deepEqual(await books.renewals(), []);
  assert.equal((await books.year(admin)).out, 18500, "what it cost so far stays");
  await books.remove(admin, { id });
  assert.equal((await books.year(admin)).out, 0);
});

test("amounts as people type them", () => {
  assert.deepEqual(["25", "$1,299.50", "3.5", "abc", "", "-4"].map(centsOf), [2500, 129950, 350, null, null, null]);
});

test("last year's money can be opened when nothing was typed that year: a shop or a campaign was enough", async () => {
  const at = Date.parse("2027-01-03T12:00:00Z");
  const books = (rows, campaigns) => createBooks({ admins: ["admin@example.com"], registry: { listShops: async () => rows }, settings: { currency: "CAD" }, store: fakeLetters(), bills: async () => ({ bills: [bill()], more: false }), cardFees: async () => [], campaigns: async () => campaigns, now: () => new Date(at) });
  const who = { ...admin, auth_time: at / 1000 };
  const shops = books([{ shopId: "fern", createdAt: "2026-10-01T00:00:00Z" }, { shopId: "test-press", testShop: true, createdAt: "2025-01-01T00:00:00Z" }], []);
  assert.deepEqual((await shops.year(who)).years, [2027, 2026]);
  assert.deepEqual([(await shops.year(who, { year: 2026 })).year, (await shops.year(who, { year: 2026 })).in], [2026, 1000]);
  assert.deepEqual((await books([], [{ title: "Flyer", spent: [], days: {}, createdAt: "2026-11-01T00:00:00Z" }]).year(who)).years, [2027, 2026]);
  assert.deepEqual((await books([{ shopId: "x" }], []).year(who)).years, [2027]);
});
