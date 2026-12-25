// Bring people back › Left in the cart: who has a cart waiting, their next reminder, and what the reminders won back.
import { expect, test } from "vitest";
import { createRequire } from "node:module";
import { makeDb } from "./memoryDb.fakes.mjs";
const require = createRequire(import.meta.url);
const { nextReminder, cartsWaiting, cartsWonBack } = require("./cartsWaiting");
const { nextRecoveryStep } = require("./cartRecoveryCadence");
const { reminderKey } = require("./cartReminderJobs");

const HOUR = 3600000, NOW = Date.parse("2026-12-25T12:00:00Z");
const ago = (h) => new Date(NOW - h * HOUR).toISOString();
const optOutId = (e) => `opt-${e}`;
const all = { abandoned_cart: { enabled: true }, abandoned_cart_step2: { enabled: true, waitHours: 24 }, abandoned_cart_step3: { enabled: true, waitHours: 72 } };
const cart = (email, hours, more = {}) => ({ email, recovered: false, createdAt: ago(hours), updatedAt: ago(hours), items: [{ id: "mug", qty: 2, title: "Forged", price: 1 }], ...more });
const base = { "books/mug": { title: "Stoneware mug", retailPrice: 20, status: "published", photos: [{ url: "https://x.example/m.jpg" }] } };
const read = (store, over = {}) => cartsWaiting({ db: makeDb({ ...base, ...store }), settings: all, optOutId, now: NOW, ...over });

test("the next reminder is told by the same rules the job sends by", () => {
  const sentFirst = cart("a@example.com", 5, { notified: true, recoveryStepSent: 1, notifiedAt: ago(4) });
  const next = nextReminder(sentFirst, all, NOW);
  expect(next).toEqual({ step: 2, at: new Date(NOW + 19 * HOUR).toISOString() });
  expect(nextRecoveryStep(sentFirst, all, Date.parse(next.at) - 1)).toBe(null);
  expect(nextRecoveryStep(sentFirst, all, Date.parse(next.at))).toMatchObject({ step: 2 });
  expect(nextReminder(cart("a@example.com", 2), all, NOW)).toEqual({ step: 1, at: new Date(NOW).toISOString() });
  expect(nextReminder(cart("a@example.com", 90, { recoveryStepSent: 3, notifiedAt: ago(2) }), all, NOW)).toBe(null);
  expect(nextReminder({ ...sentFirst, notifySkipped: "throttled" }, all, NOW)).toBe(null);
  expect(nextReminder(sentFirst, { abandoned_cart: { enabled: true } }, NOW)).toBe(null);
});

test("each person once, newest first, worth what the catalog says", async () => {
  const rows = await read({
    "abandoned-carts/a": cart("ann@example.com", 30), "abandoned-carts/a2": cart("Ann@example.com", 3, { customer: { name: "Ann Lee" } }),
    "abandoned-carts/b": cart("ben@example.com", 20), "abandoned-carts/empty": cart("cy@example.com", 4, { items: [] }),
    "abandoned-carts/gone": cart("dee@example.com", 4, { items: [{ id: "deleted" }] }), "abandoned-carts/done": cart("eli@example.com", 4, { recovered: true }),
    "abandoned-carts/now": cart("flo@example.com", 0.2), "abandoned-carts/old": cart("gus@example.com", 24 * 9), "abandoned-carts/bad": cart("not an email", 4),
  });
  expect(rows.map((r) => [r.id, r.name, r.valueMinor])).toEqual([["a2", "Ann Lee", 4000], ["b", "", 4000]]);
  expect(rows[0].items).toEqual([{ id: "mug", title: "Stoneware mug", quantity: 2, price: 20, photo: "https://x.example/m.jpg" }]);
});

test("someone who bought since is left out; someone who said no, or had theirs, gets no next reminder", async () => {
  const rows = await read({
    "abandoned-carts/a": cart("ann@example.com", 5), "orders/o": { customer: { email: "ann@example.com" }, paymentStatus: "paid", createdAt: ago(1), paidAt: ago(1) },
    "abandoned-carts/b": cart("ben@example.com", 6), "marketing-optout/opt-ben@example.com": { at: ago(100) },
    "abandoned-carts/c": cart("cy@example.com", 7), [`abandoned-cart-throttle/${reminderKey("cy@example.com")}`]: { lastSentAt: ago(900), cartId: "older" },
  });
  expect(rows.map((r) => [r.id, r.next, r.why])).toEqual([["b", null, "no_email"], ["c", null, "had_theirs"]]);
  expect((await read({ "abandoned-carts/d": cart("dee@example.com", 5) }, { hasAddress: false }))[0]).toMatchObject({ next: null, why: "no_address" });
});

test("what the reminders won back in 90 days", async () => {
  const db = makeDb({
    "abandoned-cart-throttle/a": { lastSentAt: ago(50), boughtAt: ago(40), sold: 4250 }, "abandoned-cart-throttle/b": { lastSentAt: ago(50), boughtAt: ago(30) },
    "abandoned-cart-throttle/c": { lastSentAt: ago(24 * 100), boughtAt: ago(24 * 99), sold: 900 }, "abandoned-cart-throttle/_daily": { day: "2026-12-10", count: 4 },
  });
  expect(await cartsWonBack(db, NOW)).toEqual({ orders: 2, soldMinor: 4250 });
});
