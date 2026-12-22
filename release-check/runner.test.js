import { test } from "node:test";
import assert from "node:assert/strict";
import { refusal, runReleaseCheck, waiter } from "./runner.js";
import { BOOK, CHECKS } from "./checks.js";
import { fakeClock, fakeTestShop } from "./fakes.js";
import { fakeAuditLog, fakeRegistry } from "../setup/fakes.js";
import { TEST_SHOP } from "../setup/test-shop.js";
import { TEST_STOCK } from "../setup/test-catalogue.js";

const ID = TEST_SHOP.shopId;
const INBOX = "checks@example.com";

async function setup({ faults, row = {}, orders } = {}) {
  const registry = fakeRegistry();
  await registry.createShop(ID, { shopId: ID, testShop: true, testMode: true, status: "live", ...row });
  const auditLog = fakeAuditLog();
  const shop = fakeTestShop({ faults, orders });
  const clock = fakeClock();
  const lines = [];
  const run = () => runReleaseCheck({
    shopId: ID, version: "1.2.3", registry, auditLog, clients: shop.clients, inbox: INBOX,
    now: clock.now, wait: waiter({ now: clock.now, sleep: clock.sleep }), print: (line) => lines.push(line), runId: "run-1",
  });
  return { registry, auditLog, shop, run, lines };
}

test("the nine checks are numbered in order", () => {
  assert.deepEqual(CHECKS.map((c) => c.number), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
});

test("a healthy test shop passes all nine checks, and the run is logged in the registry and the audit log", async () => {
  const { registry, auditLog, shop, run } = await setup();
  const result = await run();
  assert.equal(result.ok, true, result.error);
  assert.deepEqual(result.results.map((r) => r.status), Array(9).fill("passed"));
  // The book test shop takes no bookings: check 9 says so and books nothing.
  assert.equal(result.results[8].detail.skipped, "this test shop takes no bookings");
  assert.ok(!shop.world.calls.some((c) => c.startsWith("bookFree")));
  const { world } = shop;
  // The sale moved both counts, and the refund put both back.
  assert.equal(world.books[BOOK].stockLevel, TEST_STOCK);
  assert.equal(world.stockroom.onHand[BOOK], TEST_STOCK);
  assert.equal(result.results[3].detail.stockroom, TEST_STOCK - 1, "check 4 saw the stockroom count drop");
  // The stockroom was opened as the test owner and closed at the end, with the browser.
  assert.ok(world.calls.includes("openStockroom:owner@example.com"));
  assert.equal(world.stockroom.open, false);
  assert.equal(world.browserClosed, true);
  const [entry] = await registry.readReleaseChecks(ID);
  assert.equal(entry.ok, true);
  assert.equal(entry.version, "1.2.3");
  assert.equal(entry.orderId, "TEST-1");
  assert.deepEqual([...auditLog.entries.get(ID).values()].map((e) => e.kind), ["release-check"]);
});

test("the stockroom is opened before buying when it hasn't published a count yet, and kept open", async () => {
  const { shop, run } = await setup();
  await run();
  const { calls } = shop.world;
  assert.ok(calls.indexOf("openStockroom:owner@example.com") < calls.indexOf("buy"));
  assert.equal(calls.filter((c) => c.startsWith("openStockroom")).length, 1);
});

for (const [fault, failedCheck, words] of [
  ["pages-broken", 1, /shows no price/],
  ["no-payment-event", 3, /the order showing as paid didn't happen within 60 seconds/],
  ["live-payment", 3, /not paid in test mode/],
  ["no-import", 4, /the stockroom bringing the order in didn't happen within 300 seconds/],
  ["no-email", 5, /the order email being sent didn't happen/],
  ["admin-hidden", 6, /didn't list the new order/],
  ["no-refund-event", 7, /the order showing as refunded didn't happen/],
]) {
  test(`a failure stops the check at check ${failedCheck} (${fault}); later checks are not run and the run is logged`, async () => {
    const { registry, auditLog, shop, run } = await setup({ faults: [fault] });
    const result = await run();
    assert.equal(result.ok, false);
    assert.equal(result.failedCheck, failedCheck);
    assert.match(result.error, words);
    assert.deepEqual(result.results.map((r) => r.status), [...Array(failedCheck - 1).fill("passed"), "failed", ...Array(9 - failedCheck).fill("not-run")]);
    assert.equal(shop.world.browserClosed, true, "the browser is closed after a failure too");
    const [entry] = await registry.readReleaseChecks(ID);
    assert.equal(entry.failedCheck, failedCheck);
    assert.equal(auditLog.entries.get(ID).size, 1);
  });
}

test("a press's shop, a shop not in test mode or not live is refused before anything is opened or bought", async () => {
  for (const [row, words] of [[{ testShop: false }, /not the platform's test shop/], [{ testMode: false }, /not in test mode/], [{ status: "creating" }, /not live yet/]]) {
    const { registry, shop, run } = await setup({ row });
    const result = await run();
    assert.equal(result.refused, true);
    assert.match(result.error, words);
    assert.deepEqual(shop.world.calls, []);
    assert.deepEqual(await registry.readReleaseChecks(ID), []);
  }
  assert.match(refusal(null), /no such shop/);
});

test("clean-up removes only test orders paid in test mode and older than seven days", async () => {
  const orders = {
    old: { isTest: true, sandboxPayment: true, createdAt: "2026-10-01T00:00:00Z" },
    recent: { isTest: true, sandboxPayment: true, createdAt: "2026-10-27T00:00:00Z" },
    real: { isTest: false, sandboxPayment: false, createdAt: "2026-09-01T00:00:00Z" },
    oddTest: { isTest: true, createdAt: "2026-09-01T00:00:00Z" },
  };
  const { shop, run } = await setup({ orders });
  const result = await run();
  assert.equal(result.ok, true, result.error);
  assert.deepEqual(result.results[7].detail, { removed: 1 });
  assert.deepEqual(Object.keys(shop.world.orders).sort(), ["TEST-1", "oddTest", "real", "recent"]);
});

test("a sold-out, hidden or missing test item is put back before the checks, logged, and every check still runs", async () => {
  for (const [why, change] of [
    ["was sold out", (books) => { books[BOOK].stockLevel = 0; }],
    ['was "draft"', (books) => { books[BOOK].status = "draft"; }],
    ["was missing", (books) => { delete books[BOOK]; }],
  ]) {
    const { registry, shop, run, lines } = await setup();
    change(shop.world.books);
    const result = await run();
    assert.equal(result.ok, true, `${why}: ${result.error}`);
    assert.deepEqual(result.results.map((r) => r.status), Array(9).fill("passed"), why);
    assert.equal(shop.world.calls.filter((c) => c.startsWith("putBook:")).length, 1, why);
    assert.equal(shop.world.books[BOOK].status, "published");
    assert.equal(shop.world.books[BOOK].stockLevel, TEST_STOCK, "bought once and refunded, from the starter count");
    assert.ok(lines.some((line) => line.startsWith(`Before the checks: the test item ${BOOK} ${why}`)), why);
    assert.match(result.restored, new RegExp(why));
    const [entry] = await registry.readReleaseChecks(ID);
    assert.match(entry.restored, new RegExp(why));
  }
});

test("a healthy test item is left alone", async () => {
  const { shop, run, lines } = await setup();
  const result = await run();
  assert.equal(result.restored, undefined);
  assert.ok(!shop.world.calls.some((c) => c.startsWith("putBook:")));
  assert.ok(!lines.some((line) => line.startsWith("Before the checks")));
});

test("without a way to put the item back, a sold-out test book still stops check 2 before anything is bought", async () => {
  const { shop, run } = await setup();
  delete shop.clients.shopData.putBook;
  shop.world.books[BOOK].stockLevel = 0;
  const result = await run();
  assert.equal(result.failedCheck, 2);
  assert.match(result.error, /sold out; reset the test shop.s sample data/);
  assert.ok(!shop.world.calls.includes("buy"));
});

test("when putting the item back fails, the run says so and the checks report as before", async () => {
  const { shop, run, lines } = await setup();
  shop.clients.shopData.putBook = async () => { throw new Error("permission denied"); };
  shop.world.books[BOOK].stockLevel = 0;
  const result = await run();
  assert.ok(lines.includes("Before the checks: permission denied."));
  assert.equal(result.failedCheck, 2);
});

test("the waiter asks until the answer comes, then stops", async () => {
  const clock = fakeClock();
  let asked = 0;
  const wait = waiter({ now: clock.now, sleep: clock.sleep, everyMs: 1000 });
  assert.equal(await wait("x", async () => (++asked >= 3 ? "yes" : null), { timeoutMs: 10_000 }), "yes");
  assert.equal(asked, 3);
  await assert.rejects(wait("the thing", async () => null, { timeoutMs: 2000 }), /the thing didn't happen within 2 seconds/);
});

test("the inbox address is required", async () => {
  const { registry, auditLog, shop } = await setup();
  await assert.rejects(runReleaseCheck({ shopId: ID, registry, auditLog, clients: shop.clients, inbox: "" }), /test inbox/);
});

test("the walk through every admin page lists what is broken without stopping the release", async () => {
  const healthy = await (await setup()).run();
  assert.deepEqual(healthy.results[5].detail.adminPagesToFix, []);
  const { run } = await setup({ faults: ["admin-pages-broken"] });
  const result = await run();
  assert.equal(result.ok, true, "a broken admin page is reported, not a reason to stop");
  assert.deepEqual(result.results[5].detail.adminPagesToFix, ["#settings/google on a laptop: shows an error"]);
});

test("while the test shop can't take a card, the purchase checks wait and the stockroom, admin walk and clean-up still run", async () => {
  const { registry, shop, run, lines } = await setup({ faults: ["no-card-key"] });
  const result = await run();
  assert.equal(result.ok, true, result.error);
  assert.match(result.waiting, /no payments connected/);
  assert.deepEqual(result.results.map((r) => r.status), ["passed", "passed", "waiting", "waiting", "waiting", "passed", "waiting", "passed", "passed"]);
  assert.ok(shop.world.calls.includes("openStockroom:owner@example.com"), "the stockroom still opens as the test owner");
  assert.ok(!shop.world.calls.includes("buy"), "nothing is bought");
  assert.ok(lines.some((line) => /test purchase waits/.test(line)));
  assert.ok(lines.includes("2. Buy a book with Stripe's test card: passed without a purchase (card payments wait)"));
  const [entry] = await registry.readReleaseChecks(ID);
  assert.match(entry.waiting, /no payments connected/);
});

test("card payments wait until the profile names the platform's Stripe test publishable key", async () => {
  const { cardPaymentsWaiting } = await import("./checks.js");
  const stripe = (extra) => ({ payments: { provider: "stripe", mode: "platform", stripe: { accountId: "acct_1", ...extra } } });
  assert.match(cardPaymentsWaiting({}), /no payments connected/);
  assert.match(cardPaymentsWaiting(stripe({})), /no Stripe test publishable key/);
  assert.equal(cardPaymentsWaiting(stripe({ testPublishableKey: "pk_test_abcdefghijklmnop" })), null);
  assert.equal(cardPaymentsWaiting({ payments: { provider: "square", mode: "platform" } }), null);
});

// Check 9 alone on the services test shop (its product checks run on the general sample, as the book shop's above).
async function bookingCheck(faults = []) {
  const registry = fakeRegistry();
  await registry.createShop(ID, { shopId: ID, testShop: true, testMode: true, status: "live", publishes: "hair" });
  const shop = fakeTestShop({ faults });
  const clock = fakeClock();
  const result = await runReleaseCheck({
    shopId: ID, registry, auditLog: fakeAuditLog(), clients: { ...shop.clients, profile: {} }, inbox: INBOX,
    now: clock.now, wait: waiter({ now: clock.now, sleep: clock.sleep }), checks: CHECKS.filter((c) => c.number === 9),
  });
  return { shop, result };
}

test("the services test shop books a free time as a client and cancels it, even while card payments wait (make bookings real)", async () => {
  const { shop, result } = await bookingCheck();
  assert.equal(result.ok, true, result.error);
  const [nine] = result.results;
  assert.equal(nine.status, "passed");
  assert.equal(nine.detail.bookingId, "BOOK-1");
  assert.ok(shop.world.calls.includes("bookFree:Test Consultation"));
  assert.equal(shop.world.bookings["BOOK-1"].status, "cancelled");
  assert.equal(shop.world.bookings["BOOK-1"].customer.email, INBOX);
  // The free sample service wasn't there, so it was put back first, as the sample data has it.
  assert.ok(shop.world.calls.indexOf("putBookingService:test-consultation") < shop.world.calls.indexOf("bookFree:Test Consultation"));
  assert.equal(shop.world.bookingServices["test-consultation"].payment, "free");
  assert.match(nine.detail.putBack, /put back/);
});

for (const [fault, words] of [
  ["booking-page-broken", /finished without a booking/],
  ["booking-not-saved", /the booking being saved didn't happen/],
  ["cancel-ignored", /the booking showing as cancelled didn't happen/],
]) {
  test(`a services test shop fails check 9 when ${fault}`, async () => {
    const { result } = await bookingCheck([fault]);
    assert.equal(result.ok, false);
    assert.equal(result.failedCheck, 9);
    assert.match(result.error, words);
  });
}
