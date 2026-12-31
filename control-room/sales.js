// How many orders each shop gets and what they come to (control room, December 2026): the bars on a shop's page, "18
// orders this week" on its card, and "First sale made" on the Getting started board. Two numbers a day, never who
// bought or what; the terms and the trust page say so (terms/terms.js "data", trust/trust.js "sales-count").
//
// Once a day, inside the daily look at every live shop (driftWatch.js sweep), the shop's own paid orders are counted by
// day and kept on its registry row:
//
//   row.sales = { at, days: { "2026-12-21": { orders: 3, cents: 7450 } }, fair: { ... the same }, firstOrderOn, lastOrderOn, earlier }
//
// `earlier` is how many orders came before those days, so "its 100th order" can be told (week.js); null for a shop that
// was already older than the first count, where nobody knows.
// `lastOrderOn` is the last day with an order, kept after that day has left the 84.
//
// The first count reads the last 84 days. After that only the days since just before the last count are read again, plus the
// day of an older order that was paid since (an e-Transfer or an invoice marked paid later), so a day costs a shop a
// handful of reads however much it sells. Practice orders, unpaid ones and orders brought over from
// an old shop never count (the same rule as the drift watch). Fair till checkouts count, one per sale number. The total
// is what shoppers paid, before any refund, in the shop's own currency.
//
//   countSales({ row, shopData, hist, nowMs }) -> the new `sales` for the row
//   salesOf(row, nowMs) -> { weeks: [{ orders, cents }] (12, oldest first), thisWeek, best, firstOrderOn, currency, at } | null
const DAY = 86_400_000;
export const SALES_WEEKS = 12;
export const SALES_DAYS = SALES_WEEKS * 7;
/** Days read again each time: an order placed the evening before may have been paid after the last count. */
const AGAIN_DAYS = 3;
const PAGE = 1000;
const FIELDS = ["paymentStatus", "isTest", "sandboxPayment", "source", "createdAt", "paidAt", "total"];

const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const startOf = (day) => Date.parse(`${day}T00:00:00Z`);
const toCents = (amount) => Math.round((Number(amount) || 0) * 100);
function add(days, day, orders, cents) {
  const was = days[day] ?? { orders: 0, cents: 0 };
  days[day] = { orders: was.orders + orders, cents: was.cents + cents };
}

/**
 * Every order since `from` (a day), a page at a time to the very last one: a count is whole or it fails, never cut short.
 * `by` is the moment looked at (made, or paid), `before` the day it stops at.
 */
export async function ordersSince(shopData, shopId, from, { by = "createdAt", before = null } = {}) {
  const seen = new Map();
  let since = `${from}T00:00:00.000Z`;
  for (;;) {
    const where = [[by, ">=", since], ...(before ? [[by, "<", `${before}T00:00:00.000Z`]] : [])];
    const found = await shopData.find(shopId, "orders", { where, orderBy: [[by, "asc"]], limit: PAGE, select: FIELDS });
    const had = seen.size;
    for (const { id, data } of found) seen.set(id, data);
    if (found.length < PAGE) return [...seen.values()];
    // A whole page of one moment would be read for ever.
    if (seen.size === had) throw new Error(`more than ${PAGE} orders at ${since}`);
    since = found.at(-1).data[by];
  }
}

/** A real sale: paid, not practice, not brought over from an old shop. */
export const realSale = (order) => order?.paymentStatus === "paid" && !order.isTest && !order.sandboxPayment && order.source !== "import";

/** It was paid once, whatever went back to the shopper since: a sale refunded the next day was still made. */
export const soldOnce = (order) => realSale(["refunded", "refund_pending"].includes(order?.paymentStatus) ? { ...order, paymentStatus: "paid" } : order);

/** Fair till checkouts by day, one order per sale number, voided ones left out. `hist` is salesChannels.js histOf's answer. */
export function fairByDay(hist, sinceDay) {
  const days = {};
  const seen = new Set();
  for (const [bookId, rows] of Object.entries(hist ?? {})) {
    for (const [i, h] of rows.entries()) {
      if (!h || h.chan !== "Book Fair" || h.voided || typeof h.date !== "string" || h.date < sinceDay) continue;
      const key = h.num ? `${h.date} ${h.num}` : `${bookId} ${i}`;
      add(days, h.date.slice(0, 10), seen.has(key) ? 0 : 1, toCents((Number(h.price) || 0) * (Number(h.qty) || 0)));
      seen.add(key);
    }
  }
  return days;
}

/** The last day with an order in these lists, or null. */
const lastDay = (...lists) => lists.flatMap((list) => Object.entries(list ?? {})).filter(([, d]) => d?.orders > 0).map(([day]) => day).sort().at(-1) ?? null;
/** The last day a shop is known to have sold, however long ago, or null. `sales` is the row's. */
export const lastOrderOf = (sales) => lastDay(sales?.days, sales?.fair) ?? sales?.lastOrderOn ?? null;

export async function countSales({ row, shopData, hist = null, nowMs }) {
  const oldest = dayOf(nowMs - (SALES_DAYS - 1) * DAY);
  const before = row.sales ?? null;
  const counted = Date.parse(before?.at ?? "");
  // Everything again after a gap, otherwise only the last few days.
  const from = Number.isFinite(counted) ? dayOf(Math.max(startOf(oldest), startOf(dayOf(counted)) - AGAIN_DAYS * DAY)) : oldest;
  const days = Object.fromEntries(Object.entries(before?.days ?? {}).filter(([day]) => day >= oldest && day < from));
  const count = (orders) => { for (const data of orders) if (soldOnce(data)) add(days, String(data.createdAt).slice(0, 10), 1, toCents(data.total)); };
  count(await ordersSince(shopData, row.shopId, from));
  // An older order paid since the last count belongs to the day it was made: that whole day is added up again.
  if (from > oldest) {
    const late = new Set((await ordersSince(shopData, row.shopId, from, { by: "paidAt" })).map((data) => String(data.createdAt ?? "").slice(0, 10)).filter((day) => day >= oldest && day < from));
    for (const day of late) {
      delete days[day];
      count(await ordersSince(shopData, row.shopId, day, { before: dayOf(startOf(day) + DAY) }));
    }
  }
  const fair = hist ? fairByDay(hist, oldest) : before?.fair ?? {};
  // Days that fall out of the window join `earlier`, whichever list they were on.
  const gone = (list) => Object.entries(list ?? {}).reduce((sum, [day, { orders = 0 }]) => sum + (day < oldest ? orders : 0), 0);
  const young = Date.parse(row.createdAt ?? "") >= startOf(oldest);
  const earlier = before && before.earlier !== undefined ? (before.earlier === null ? null : before.earlier + gone(before.days) + gone(before.fair)) : young ? 0 : null;
  // Kept once known. A shop older than the first count may have sold before it, so its first day isn't guessed.
  let firstOrderOn = before?.firstOrderOn ?? null;
  const earliest = [...Object.keys(days), ...Object.keys(fair)].sort()[0] ?? null;
  if (!firstOrderOn && earliest && young) firstOrderOn = earliest;
  return { at: new Date(nowMs).toISOString(), days, fair, firstOrderOn, lastOrderOn: lastDay(days, fair) ?? lastOrderOf(before), earlier };
}

/** The last 12 weeks, oldest first, each seven days ending today. Null before the first count. */
export function salesOf(row, nowMs) {
  if (!row?.sales?.at) return null;
  const weeks = Array.from({ length: SALES_WEEKS }, () => ({ orders: 0, cents: 0 }));
  const today = startOf(dayOf(nowMs));
  for (const list of [row.sales.days, row.sales.fair]) {
    for (const [day, { orders = 0, cents = 0 }] of Object.entries(list ?? {})) {
      const back = Math.floor((today - startOf(day)) / DAY / 7);
      if (back < 0 || back >= SALES_WEEKS) continue;
      const week = weeks[SALES_WEEKS - 1 - back];
      week.orders += orders;
      week.cents += cents;
    }
  }
  const thisWeek = weeks.at(-1);
  const earlier = weeks.slice(0, -1).map((week) => week.orders);
  return {
    weeks, thisWeek,
    // "Its best week so far": more orders than every week before it, once there is a week to compare with.
    best: thisWeek.orders > 1 && earlier.some(Boolean) && thisWeek.orders > Math.max(...earlier),
    firstOrderOn: row.sales.firstOrderOn ?? null, currency: row.currency ?? "CAD", at: row.sales.at,
  };
}
