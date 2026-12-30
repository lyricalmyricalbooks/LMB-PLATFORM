// What every shop sells through Colophon, month by month (Money › Sales, 30 December 2026). The daily count (sales.js)
// keeps 84 days, so a year could never be looked back on; here each month keeps its two totals for good. Like the daily
// count: never who bought or what, and what shoppers paid before anything went back to them. Refunds are not kept: the
// terms name two totals a day (terms/terms.js "data"), so a third is the owner's to decide and shops' to be told of.
//
//   row.sales.months = { "2026-12": { orders, cents } }
//   row.sales.monthsFrom = "2026-01"                      the first month that was counted
//
// A month is added up again from its days for as long as all of it is among the 84, and then stands: no reads at all. Only
// the first count of a shop, and one after a long gap, reads its orders, once, from the start of the month it needs.
//
//   countMonths({ row, sales, shopData, hist, nowMs }) -> { months, monthsFrom }, to keep beside `sales`
//   shopSales({ rows, nowMs }) -> what the page draws, one part for each currency
import { adminOf } from "./controlRoom.js";
import { SALES_DAYS, fairByDay, soldOnce } from "./sales.js";

const DAY = 86_400_000;
/** Months read back the first time a shop is counted. */
export const MONTHS_BACK = 12;
/** Longer than this without a count, and its months are read again from the last one. */
const GAP_DAYS = 45;
const PAGE = 1000;
const MOST_PAGES = 60;
const FIELDS = ["paymentStatus", "isTest", "sandboxPayment", "source", "createdAt", "total"];

const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const monthOf = (day) => day.slice(0, 7);
const isDay = (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value);
export function monthsBefore(month, n) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 - n, 1)).toISOString().slice(0, 7);
}
const add = (days, day, cents) => { const was = days[day] ?? { orders: 0, cents: 0 }; days[day] = { orders: was.orders + 1, cents: was.cents + cents }; };

/** Every order since `from`, a page at a time. */
async function read(shopData, shopId, from) {
  const seen = new Map();
  let since = `${from}T00:00:00.000Z`;
  for (let page = 0; page < MOST_PAGES; page += 1) {
    const found = await shopData.find(shopId, "orders", { where: [["createdAt", ">=", since]], orderBy: [["createdAt", "asc"]], limit: PAGE, select: FIELDS });
    const before = seen.size;
    for (const { id, data } of found) seen.set(id, data);
    if (found.length < PAGE || seen.size === before) break;
    since = found.at(-1).data.createdAt;
  }
  return [...seen.values()];
}

export async function countMonths({ row, sales, shopData, hist = null, nowMs }) {
  const today = dayOf(nowMs);
  const oldest = dayOf(nowMs - (SALES_DAYS - 1) * DAY);
  const prev = row.sales?.months ? row.sales : null;
  const counted = Date.parse(row.sales?.at ?? "");
  const gap = prev && nowMs - counted > GAP_DAYS * DAY;
  let first;
  let lists = [sales.days, sales.fair];
  if (!prev || gap) {
    // Read once, whole months at a time: from the month the last count stopped in, or a year back.
    const opened = isDay(row.createdAt) ? monthOf(row.createdAt) : null;
    const year = monthsBefore(monthOf(today), MONTHS_BACK - 1);
    first = gap ? monthOf(dayOf(counted)) : opened && opened > year ? opened : year;
    const days = {};
    for (const order of await read(shopData, row.shopId, `${first}-01`)) if (soldOnce(order) && isDay(order.createdAt)) add(days, order.createdAt.slice(0, 10), Math.round((Number(order.total) || 0) * 100));
    lists = [days, hist ? fairByDay(hist, `${first}-01`) : sales.fair];
  } else first = oldest.endsWith("-01") ? monthOf(oldest) : monthsBefore(monthOf(oldest), -1); // the first month still whole among the days kept
  const months = { ...(prev?.months ?? {}) };
  for (let month = first; month <= monthOf(today); month = monthsBefore(month, -1)) {
    const total = { orders: 0, cents: 0 };
    for (const list of lists) for (const [day, { orders = 0, cents = 0 }] of Object.entries(list ?? {})) if (monthOf(day) === month) { total.orders += orders; total.cents += cents; }
    months[month] = total;
  }
  return { months, monthsFrom: prev?.monthsFrom ?? first };
}

/** One currency at a time, since money in two is never added up. The one most shops use comes first. */
export function shopSales({ rows, nowMs, months: span = 12 }) {
  const today = dayOf(nowMs);
  const now = monthOf(today);
  const last = monthsBefore(now, 1);
  const keys = Array.from({ length: span }, (_, i) => monthsBefore(now, span - 1 - i));
  // The same days of last month: the 31st is set beside its last day.
  const upTo = `${last}-${today.slice(8)}`;
  const parts = new Map();
  let waiting = 0;
  let countedAt = null;
  for (const row of rows) {
    if (row.testShop === true || row.status !== "live") continue;
    if (!row.sales?.months) {
      // A closed shop is never counted (driftWatch.js), so it isn't waiting for anything.
      if (!row.closure && row.billing?.access !== "closed") waiting += 1;
      continue;
    }
    if (!countedAt || row.sales.at > countedAt) countedAt = row.sales.at;
    const currency = String(row.currency ?? "CAD").toUpperCase();
    if (!parts.has(currency)) parts.set(currency, { currency, months: keys.map((month) => ({ month, orders: 0, cents: 0, shops: 0 })), before: { orders: 0, cents: 0 }, shops: [] });
    const part = parts.get(currency);
    const before = { orders: 0, cents: 0 };
    for (const list of [row.sales.days, row.sales.fair]) for (const [day, { orders = 0, cents = 0 }] of Object.entries(list ?? {})) if (monthOf(day) === last && day <= upTo) { before.orders += orders; before.cents += cents; }
    part.before.orders += before.orders;
    part.before.cents += before.cents;
    const mine = {};
    for (const month of part.months) {
      const found = row.sales.months[month.month];
      if (!found) continue;
      mine[month.month] = found;
      month.orders += found.orders; month.cents += found.cents;
      if (found.orders) month.shops += 1;
    }
    const nought = { orders: 0, cents: 0 };
    part.shops.push({ shopId: row.shopId, name: row.pressName ?? row.shopId, website: row.website ?? null, closed: Boolean(row.closure || row.billing?.access === "closed"), now: mine[now] ?? nought, last: mine[last] ?? nought, before, months: mine, from: row.sales.monthsFrom ?? null });
  }
  const list = [...parts.values()].map((part) => ({ ...part, shops: part.shops.sort((a, b) => b.now.cents - a.now.cents || b.last.cents - a.last.cents || a.name.localeCompare(b.name)) }));
  return { month: now, today, currencies: list.sort((a, b) => b.shops.length - a.shops.length || a.currency.localeCompare(b.currency)), waiting, countedAt };
}

export const shopSalesRoutes = ({ registry, admins, now = () => new Date() }) => ({
  "GET /api/control/shop-sales": async (claims) => { adminOf(claims, admins, now().getTime()); return shopSales({ rows: await registry.listShops(), nowMs: now().getTime() }); },
});
