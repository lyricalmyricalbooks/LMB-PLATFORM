// How a launch went (Products › Launches, 24 December 2026): what sold by the end of the first day, who bought it, and who is
// still waiting. Worked out from the shop's own paid orders each time a launch is opened, never kept apart from them. Only the
// first day's total is kept on the launch (`launches/{bookId}.firstDay`), for the list of launches.
//
// The first day is the 24 hours after it went on sale, plus everything bought in early access before it. Test, sandbox and
// practice orders never count, nor do free gifts. Money is what the pieces cost, before discounts and postage, as the product's
// own report counts it (src/app/admin/productReport.ts).
"use strict";
const { piecesOf } = require("./earlyAccess");

const HOUR = 3600000, DAY = 24 * HOUR;
const RESULT_FIELDS = ["items", "customer", "email", "paymentStatus", "createdAt", "isTest", "sandboxPayment", "practiceOrder", "practice"];
const HOURS = 12;
const lower = (v) => String(v || "").trim().toLowerCase();
const cents = (n) => Math.round(n * 100) / 100;
const timeOf = (v) => (v && typeof v.toMillis === "function" ? v.toMillis() : Date.parse(String(v || "")) || 0);
const counts = (o) => !!o && !o.isTest && !o.sandboxPayment && !o.practiceOrder && !o.practice && ["paid", "partially_refunded"].includes(String(o.paymentStatus || ""));

/** This product's sales since `from`: [{ email, at, early, pieces, money }], one per order. Pure. */
function salesOf(orders, bookId, from) {
  const out = [];
  for (const o of orders) {
    const at = timeOf(o?.createdAt);
    if (!counts(o) || at < from) continue;
    const lines = (o.items || []).filter((i) => i && i.id === bookId && i.promoGift !== true);
    if (!lines.length) continue;
    const pieces = lines.reduce((n, i) => n + Math.max(0, Number(i.quantity) || 0), 0);
    out.push({ email: lower(o.customer?.email || o.email), at, early: lines.some((i) => !!i.earlyGuest), pieces, money: lines.reduce((n, i) => n + Math.max(0, Number(i.quantity) || 0) * (Number(i.price) || 0), 0) });
  }
  return out;
}

/** People in these sales, once each (an order with no address is somebody of its own), and what they spent. */
const group = (sales) => ({ people: new Set(sales.map((s, i) => s.email || `#${i}`)).size, money: cents(sales.reduce((n, s) => n + s.money, 0)) });

/**
 * One launch's results. `list`: the addresses that were waiting. `early`: what early access was set to, or null. Pure.
 * { over, money, pieces, orders, left, early: { who, first, name, of, people, money } | null, list: { of, people, money }, others: { people, money }, hours: [n], waiting }
 */
function resultsOf({ bookId, book, launchedAt, early, list, orders, now }) {
  const start = Date.parse(launchedAt);
  const opened = early ? Math.min(start, Date.parse(early.openedAt) || start) : start;
  const sales = salesOf(orders, bookId, opened);
  const first = sales.filter((s) => s.at < start + DAY);
  const waited = new Set(list.map(lower));
  const before = first.filter((s) => s.early), rest = first.filter((s) => !s.early);
  const fromList = rest.filter((s) => waited.has(s.email)), others = rest.filter((s) => !waited.has(s.email));
  // Hour by hour from the moment it opened to everyone: half a day, or as long as orders kept coming.
  const hours = new Array(24).fill(0);
  for (const s of rest) if (s.at >= start) hours[Math.floor((s.at - start) / HOUR)] += 1;
  const lastHour = hours.reduce((last, n, i) => (n ? i + 1 : last), 0);
  const bought = new Set(sales.map((s) => s.email));
  const reach = early?.expected;
  return {
    over: now >= start + DAY,
    money: cents(first.reduce((n, s) => n + s.money, 0)), pieces: first.reduce((n, s) => n + s.pieces, 0), orders: first.length, left: piecesOf(book),
    early: early ? { who: early.who, first: early.first || 0, of: reach ? reach.mailed + reach.others : 0, ...group(before) } : null,
    list: { of: waited.size, ...group(fromList) }, others: group(others),
    hours: hours.slice(0, Math.max(HOURS, lastHour)), waiting: [...waited].filter((email) => !bought.has(email)).length,
  };
}

/** Who joined this list and hasn't bought, however long ago it went on sale: addresses, in order. Pure. */
function stillWaiting({ bookId, launchedAt, early, list, orders }) {
  const start = Date.parse(launchedAt);
  const bought = new Set(salesOf(orders, bookId, early ? Math.min(start, Date.parse(early.openedAt) || start) : start).map((s) => s.email));
  return [...new Set(list.map(lower))].filter((email) => email && !bought.has(email)).sort();
}

module.exports = { DAY, RESULT_FIELDS, counts, resultsOf, salesOf, stillWaiting };
