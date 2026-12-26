// The figures behind Analytics' charts (26 December 2026): sales over time beside the days compared with, why they moved,
// when people buy, what an order is made of, where it goes and who is new. Pure; AnalyticsPage.tsx draws them.
// Sales mean what Home means: what paid orders took, less anything given back. A signal never recorded is null.
import { countryCodeOf } from "../../../shared/addressRules";
import { cleanRegion, provinceFromPostal, regionsFor } from "../../../shared/postalRegion";
import { SHOP_TZ, addDays, orderDay } from "../../lib/shopDay";
import { parseSpeedKey } from "../../lib/pageSpeed";
import { bucketKey, bucketLabel, dayLabel, daysBetween, type Grain, type Range } from "../overview/overviewRange";
import { refundedAmount } from "../overview/overviewInsights";

const num = (v: unknown) => Number(v) || 0;
const cents = (n: number) => Math.round(n * 100) / 100;
const at = (o: any) => { const t = Date.parse(String(o?.createdAt || "")); return Number.isNaN(t) ? null : t; };
export const kept = (o: any) => Math.max(0, num(o?.total) - refundedAmount(o));
export const buyerOf = (o: any) => String(o?.customer?.email || "").trim().toLowerCase();
export const salesOf = (orders: any[]) => cents(orders.reduce((n, o) => n + kept(o), 0));

// ── The clock ───────────────────────────────────────────────────────────────────────────────────────────────────────
const clock = new Intl.DateTimeFormat("en-US", { timeZone: SHOP_TZ, weekday: "short", hour: "2-digit", hourCycle: "h23" });
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** The weekday (0 = Monday) and hour an order was placed, on the shop's own clock. */
export function shopHour(t: number): { day: number; hour: number } {
  const parts = clock.formatToParts(t);
  return { day: DAYS.indexOf(parts.find((p) => p.type === "weekday")?.value || "Mon"), hour: num(parts.find((p) => p.type === "hour")?.value) % 24 };
}
export const hourWords = (h: number) => (h % 24 === 0 ? "midnight" : h === 12 ? "noon" : h < 12 ? `${h} am` : `${h - 12} pm`);

// ── Sales over time ─────────────────────────────────────────────────────────────────────────────────────────────────
export type Figure = "sales" | "orders" | "visitors" | "rate";
export interface Point {
  key: string; label: string; /** The label under a chart, where it is shorter. */ short?: string;
  /** The first and last day in it, so a note can find its place. */
  from: string; to: string;
  /** Still filling up: the last week or month of a period that ends today. */
  open?: boolean;
  /** Hours of today that haven't come yet. */
  ahead?: boolean;
  cur: Record<Figure, number>; prev: Record<Figure, number>;
}
const none = (): Record<Figure, number> => ({ sales: 0, orders: 0, visitors: 0, rate: 0 });
const withRate = (f: Record<Figure, number>) => { f.sales = cents(f.sales); f.rate = f.visitors > 0 ? (f.orders / f.visitors) * 100 : 0; };

const monthWords = (key: string, year = false) => new Date(`${key}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", year: year ? "numeric" : undefined, timeZone: "UTC" });

/**
 * One point for each day, week or month of the period, with the same place in the period compared with. A single day is
 * drawn hour by hour (visitors are only counted by the day, so they have no hours).
 */
export function salesSeries({ cur, prev, range, grain, visitsOn, now = Date.now() }: {
  cur: any[]; prev: any[]; range: Range; grain: Grain; visitsOn: ((day: string) => number) | null; now?: number;
}): { points: Point[]; hourly: boolean } {
  if (range.days === 1) {
    const points: Point[] = Array.from({ length: 24 }, (_, h) => ({ key: String(h), label: hourWords(h), from: range.startKey, to: range.endKey, cur: none(), prev: none() }));
    const put = (orders: any[], side: "cur" | "prev") => orders.forEach((o) => { const t = at(o); if (t === null) return; const f = points[shopHour(t).hour][side]; f.orders += 1; f.sales += kept(o); });
    put(cur, "cur"); put(prev, "prev");
    const today = orderDay(new Date(now).toISOString()) === range.endKey, here = shopHour(now).hour;
    points.forEach((p, h) => { withRate(p.cur); withRate(p.prev); if (today && h > here) p.ahead = true; });
    return { points, hourly: true };
  }
  const by = new Map<string, Point>();
  const place = new Map<string, Point>();
  const span = daysBetween(range.prevStartKey, range.prevEndKey);
  for (let i = 0; i < range.days; i++) {
    const day = addDays(range.startKey, i), key = bucketKey(day, grain);
    let p = by.get(key);
    if (!p) by.set(key, p = { key, label: grain === "week" ? `Week of ${dayLabel(key, false)}` : grain === "month" ? monthWords(key, true) : bucketLabel(key, grain), short: grain === "month" ? monthWords(key) : grain === "week" ? dayLabel(key, false) : undefined, from: day, to: day, cur: none(), prev: none() });
    p.to = day;
    place.set(`c${day}`, p);
    if (visitsOn) p.cur.visitors += visitsOn(day);
    if (i <= span) {
      const was = addDays(range.prevStartKey, i);
      place.set(`p${was}`, p);
      if (visitsOn) p.prev.visitors += visitsOn(was);
    }
  }
  const put = (orders: any[], side: "cur" | "prev") => orders.forEach((o) => { const f = place.get(`${side[0]}${orderDay(o.createdAt)}`)?.[side]; if (f) { f.orders += 1; f.sales += kept(o); } });
  put(cur, "cur"); put(prev, "prev");
  const points = [...by.values()];
  points.forEach((p) => { withRate(p.cur); withRate(p.prev); });
  const last = points[points.length - 1];
  if (last && grain !== "day" && range.endKey === orderDay(new Date(now).toISOString())) {
    const full = grain === "week" ? addDays(last.key, 6) : addDays(`${addDays(last.key, 32).slice(0, 7)}-01`, -1);
    if (last.to < full) last.open = true;
  }
  return { points, hourly: false };
}

// ── Why sales moved ─────────────────────────────────────────────────────────────────────────────────────────────────
export type Cause = { key: "visitors" | "buying" | "orders" | "size"; /** What it added or took away. */ amount: number; from: number; to: number };
export interface Why { delta: number; causes: Cause[]; /** The one that mattered most. */ lead: Cause }
type Side = { sales: number; orders: number; visitors: number | null };
/**
 * Sales are visitors × the share who bought × what an order comes to. The change is shared between the three so the parts
 * add up to it exactly (each part's logarithm). Without visitor figures it is orders × what an order comes to. Null when
 * either side sold nothing: there is no "why" to work out.
 */
export function whySales(cur: Side, prev: Side): Why | null {
  if (cur.sales <= 0 || prev.sales <= 0 || !cur.orders || !prev.orders) return null;
  const delta = cents(cur.sales - prev.sales);
  // Fewer visitors than orders is a counter that wasn't running, not a shop where everyone buys twice.
  const seen = (cur.visitors || 0) >= cur.orders && (prev.visitors || 0) >= prev.orders;
  const pairs: Array<Omit<Cause, "amount">> = [
    ...(seen ? [
      { key: "visitors" as const, from: prev.visitors!, to: cur.visitors! },
      { key: "buying" as const, from: (prev.orders / prev.visitors!) * 100, to: (cur.orders / cur.visitors!) * 100 },
    ] : [{ key: "orders" as const, from: prev.orders, to: cur.orders }]),
    { key: "size", from: prev.sales / prev.orders, to: cur.sales / cur.orders },
  ];
  const scale = delta === 0 ? cur.sales : (cur.sales - prev.sales) / Math.log(cur.sales / prev.sales);
  const causes = pairs.map((p) => ({ ...p, amount: cents(scale * Math.log(p.to / p.from)) }));
  const same = [...causes].sort((a, b) => (delta >= 0 ? b.amount - a.amount : a.amount - b.amount));
  return { delta, causes, lead: same[0] };
}

// ── When people buy ─────────────────────────────────────────────────────────────────────────────────────────────────
export const BLOCK = 3;
export interface BusyTimes { /** [Monday…Sunday][midnight, 3 am, …]: orders. */ grid: number[][]; max: number; total: number; best: { day: number; block: number; orders: number } | null; byDay: number[] }
export function busyTimes(orders: any[]): BusyTimes {
  const grid = DAYS.map(() => Array.from({ length: 24 / BLOCK }, () => 0));
  let total = 0;
  for (const o of orders) { const t = at(o); if (t === null) continue; const { day, hour } = shopHour(t); grid[day][Math.floor(hour / BLOCK)] += 1; total += 1; }
  let best: BusyTimes["best"] = null;
  grid.forEach((row, day) => row.forEach((n, block) => { if (n > (best?.orders || 0)) best = { day, block, orders: n }; }));
  return { grid, max: best ? (best as { orders: number }).orders : 0, total, best, byDay: grid.map((row) => row.reduce((n, x) => n + x, 0)) };
}
export const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const blockWords = (block: number) => `${hourWords(block * BLOCK)} to ${hourWords(block * BLOCK + BLOCK)}`;
/** "Thursday, noon to 3 pm", only once there are enough orders for one time to stand out. */
export const busiestWords = (b: BusyTimes) => (b.best && b.total >= 12 && b.best.orders >= 3 ? `${DAY_NAMES[b.best.day]}, ${blockWords(b.best.block)}` : null);

// ── What an order is made of ────────────────────────────────────────────────────────────────────────────────────────
export type Step = { key: "goods" | "discounts" | "shipping" | "tax" | "cards" | "other" | "back"; amount: number };
/** Goods, less discounts, plus delivery and tax, less gift cards and money given back: adds up to `total` exactly. */
export function salesSteps(orders: any[]): { steps: Step[]; total: number } {
  const s = { goods: 0, discounts: 0, shipping: 0, tax: 0, cards: 0, other: 0, back: 0 };
  for (const o of orders) {
    const shipping = num(o.shipping), discount = num(o.discount), card = num(o.giftCardAmount);
    let tax = num(o.tax);
    const goods = num(o.subtotal) || (o.items || []).reduce((n: number, i: any) => n + num(i.price) * num(i.quantity), 0);
    let rest = num(o.total) - (goods - discount + shipping + tax - card);
    // Prices that already had the tax in them: it isn't on top, so it isn't a step of its own.
    if (tax > 0 && Math.abs(rest + tax) < 0.02) { rest += tax; tax = 0; }
    s.goods += goods; s.discounts -= discount; s.shipping += shipping; s.tax += tax; s.cards -= card; s.other += rest;
    s.back -= num(o.total) - kept(o);
  }
  const steps = (Object.entries(s) as Array<[Step["key"], number]>).map(([key, n]) => ({ key, amount: cents(n) })).filter((x) => x.key === "goods" || Math.abs(x.amount) >= 0.5);
  return { steps, total: salesOf(orders) };
}

export interface Band { from: number; to: number | null; count: number }
/** Orders by size, in five to seven even steps; the last one has no top. Null with too few orders to show a shape. */
export function orderSizes(orders: any[]): { bands: Band[]; middle: number; typical: Band } | null {
  const sizes = orders.map(kept).filter((n) => n > 0).sort((a, b) => a - b);
  if (sizes.length < 5) return null;
  const high = sizes[Math.floor((sizes.length - 1) * 0.92)];
  const step = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2500, 5000, 10000, 50000].find((n) => high / n <= 6) || 100000;
  const count = Math.max(3, Math.ceil(high / step));
  const bands: Band[] = Array.from({ length: count }, (_, i) => ({ from: i * step, to: (i + 1) * step, count: 0 }));
  if (sizes[sizes.length - 1] >= count * step) bands.push({ from: count * step, to: null, count: 0 });
  sizes.forEach((n) => { bands[Math.min(bands.length - 1, Math.floor(n / step))].count += 1; });
  const m = sizes.length / 2;
  return { bands, middle: cents(sizes.length % 2 ? sizes[Math.floor(m)] : (sizes[m - 1] + sizes[m]) / 2), typical: [...bands].sort((a, b) => b.count - a.count)[0] };
}

const PAY_WORDS: Record<string, string> = { stripe: "Card", card: "Card", square: "Card", paypal: "PayPal", free: "Nothing to pay", cash: "Cash", "e-transfer": "Bank transfer", etransfer: "Bank transfer", interac: "Bank transfer", "bank transfer": "Bank transfer", invoice: "Invoice", membership: "Membership" };
export interface Share { key: string; label: string; orders: number; sales: number }
export function payMethods(orders: any[]): Share[] {
  const by = new Map<string, Share>();
  for (const o of orders) {
    const raw = String(o.paymentMethod || "").trim();
    // Website orders from before the method was kept were all paid by card.
    const label = PAY_WORDS[raw.toLowerCase()] || raw || "Card";
    const row = by.get(label) || { key: label, label, orders: 0, sales: 0 };
    row.orders += 1; row.sales = cents(row.sales + kept(o)); by.set(label, row);
  }
  return [...by.values()].sort((a, b) => b.orders - a.orders || b.sales - a.sales);
}

// ── Where orders go ─────────────────────────────────────────────────────────────────────────────────────────────────
export interface Place extends Share { /** What the map's square says. */ code: string }
export interface Places { /** The shop's own provinces or states that ordered. */ home: Place[]; /** Every other country. */ abroad: Place[]; /** Paid orders with an address. */ known: number }
export function placesOf(orders: any[], country: string): Places {
  const home = new Map<string, Place>(), abroad = new Map<string, Place>();
  const regions = regionsFor(country) || [];
  const name = new Map(regions), code = new Map(regions.flatMap(([c, n]) => [[c.toLowerCase(), c], [n.toLowerCase(), c]]));
  const words = typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames("en", { type: "region" }) : null;
  let known = 0;
  const seen = new Map<string, string>();
  const isoOf = (where: string) => { let c = seen.get(where); if (c === undefined) seen.set(where, c = countryCodeOf(where) || where); return c; };
  const add = (map: Map<string, Place>, key: string, label: string, o: any) => {
    const row = map.get(key) || { key, code: key, label, orders: 0, sales: 0 };
    row.orders += 1; row.sales = cents(row.sales + kept(o)); map.set(key, row); known += 1;
  };
  for (const o of orders) {
    const a = o.customer?.address || o.shippingAddress || {};
    const where = String(a.country || "").trim();
    if (!where && !a.state && !a.zip) continue;
    const iso = where ? isoOf(where) : country;
    if (iso === country) {
      const c = code.get(cleanRegion(a.state).toLowerCase()) || provinceFromPostal(country, String(a.zip || a.postalCode || ""));
      if (c && name.has(c)) add(home, c, name.get(c)!, o);
    } else {
      let label = where;
      try { label = (/^[A-Z]{2}$/.test(iso) && words?.of(iso)) || where; } catch { /* keep what was typed */ }
      add(abroad, iso, label, o);
    }
  }
  const sort = (m: Map<string, Place>) => [...m.values()].sort((a, b) => b.orders - a.orders || b.sales - a.sales);
  return { home: sort(home), abroad: sort(abroad), known };
}

// ── Who buys ────────────────────────────────────────────────────────────────────────────────────────────────────────
export interface Mix { key: string; label: string; fresh: number; back: number }
/** Orders in each step of the chart from people buying for the first time and from people who had bought before. */
export function newAndBack(everyPaid: any[], cur: any[], points: Point[]): { rows: Mix[]; fresh: number; back: number; freshSales: number; backSales: number } {
  const first = new Map<string, number>();
  for (const o of everyPaid) { const e = buyerOf(o), t = at(o); if (!e || t === null) continue; const had = first.get(e); if (had === undefined || t < had) first.set(e, t); }
  const rows = points.map((p) => ({ key: p.key, label: p.label, fresh: 0, back: 0 }));
  const one = points.length > 1 && points[0].from === points[1].from; // hour by hour
  const out = { rows, fresh: 0, back: 0, freshSales: 0, backSales: 0 };
  for (const o of cur) {
    const e = buyerOf(o), t = at(o); if (!e || t === null) continue;
    const isNew = first.get(e) === t, day = orderDay(o.createdAt);
    const i = one ? shopHour(t).hour : points.findIndex((p) => day >= p.from && day <= p.to);
    if (rows[i]) rows[i][isNew ? "fresh" : "back"] += 1;
    out[isNew ? "fresh" : "back"] += 1;
    out[isNew ? "freshSales" : "backSales"] = cents(out[isNew ? "freshSales" : "backSales"] + kept(o));
  }
  return out;
}

export interface Buyer { email: string; name: string; orders: number; sales: number }
export function topBuyers(orders: any[], limit = 5): Buyer[] {
  const by = new Map<string, Buyer>();
  for (const o of orders) {
    const email = buyerOf(o); if (!email) continue;
    const row = by.get(email) || { email, name: "", orders: 0, sales: 0 };
    row.name ||= String(o.customer?.name || "").trim();
    row.orders += 1; row.sales = cents(row.sales + kept(o)); by.set(email, row);
  }
  return [...by.values()].map((b) => ({ ...b, name: b.name || b.email })).sort((a, b) => b.sales - a.sales).slice(0, limit);
}

export interface Couple { key: string; a: { id: string; title: string }; b: { id: string; title: string }; times: number }
/** Two products in the same order, at least twice. */
export function boughtTogether(orders: any[], limit = 4): Couple[] {
  const by = new Map<string, Couple>();
  for (const o of orders) {
    const items = [...new Map<string, { id: string; title: string }>((o.items || []).filter((i: any) => i?.id && !i.promoGift && i.giftCard !== true).map((i: any) => [String(i.id), { id: String(i.id), title: String(i.title || i.name || "Untitled") }])).values()]
      .sort((x, y) => (x.id < y.id ? -1 : 1)).slice(0, 20);
    items.forEach((a, i) => items.slice(i + 1).forEach((b) => { const key = `${a.id}\u0000${b.id}`, had = by.get(key); if (had) had.times += 1; else by.set(key, { key, a, b, times: 1 }); }));
  }
  return [...by.values()].filter((c) => c.times > 1).sort((a, b) => b.times - a.times || a.a.title.localeCompare(b.a.title)).slice(0, limit);
}

// ── What the shop's own counter keeps ───────────────────────────────────────────────────────────────────────────────
const sum = (rows: any[], field: string) => {
  const out: Record<string, number> = {};
  let any = false;
  for (const d of rows) if (d?.[field] && typeof d[field] === "object") for (const [k, n] of Object.entries(d[field])) { any = true; out[k] = (out[k] || 0) + num(n); }
  return any ? out : null;
};

export interface Inside { steps: Array<{ key: string; label: string; count: number }>; fields: number; declined: number; failed: number }
const INSIDE: Array<[string, string]> = [["email", "Gave their email"], ["address", "Gave an address"], ["delivery", "Picked delivery"], ["pay", "Pressed pay"]];
/** How far people got inside checkout, and what went wrong at the end. */
export function checkoutInside(rows: any[]): Inside | null {
  const c = sum(rows, "checkout");
  return c && { steps: INSIDE.map(([key, label]) => ({ key, label, count: c[key] || 0 })), fields: c.fields || 0, declined: c.declined || 0, failed: c.failed || 0 };
}

export interface Speed { device: "phone" | "computer"; visits: number; /** Share of visits where the page came up quickly, in %. */ quick: number; slow: number }
export function pageSpeed(rows: any[]): Speed[] | null {
  const v = sum(rows, "vitals"); if (!v) return null;
  const by = { phone: { all: 0, g: 0, p: 0 }, computer: { all: 0, g: 0, p: 0 } };
  for (const [key, n] of Object.entries(v)) { const k = parseSpeedKey(key); if (!k || k.lcp === "n") continue; const d = by[k.device]; d.all += n; if (k.lcp === "g") d.g += n; if (k.lcp === "p") d.p += n; }
  const out = (["phone", "computer"] as const).filter((d) => by[d].all > 0).map((device) => ({ device, visits: by[device].all, quick: (by[device].g / by[device].all) * 100, slow: (by[device].p / by[device].all) * 100 }));
  return out.length ? out : null;
}

export interface Wanted { id: string; title: string; count: number }
const named = (map: Record<string, number> | null, books: any[]): Wanted[] | null => {
  if (!map) return null;
  const title = new Map(books.map((b) => [String(b.id), String(b.title || "Untitled")]));
  return Object.entries(map).filter(([id, n]) => n > 0 && title.has(id)).map(([id, count]) => ({ id, title: title.get(id)!, count })).sort((a, b) => b.count - a.count || a.title.localeCompare(b.title));
};
/** Opened while it could not be bought, and put on a list for later. */
export const cantBuy = (rows: any[], books: any[]) => named(sum(rows, "unbuyableViews"), books);
export const savedForLater = (rows: any[], books: any[]) => named(sum(rows, "wishlistAdds"), books);

export interface ProductRow { id: string; title: string; views: number; sold: number; sales: number; adds: number; before: number }
/** Every product looked at or sold in the period: money first, then looks. */
export function productRows({ cur, prev, rows, books }: { cur: any[]; prev: any[]; rows: any[]; books: any[] }): ProductRow[] {
  const by = new Map<string, ProductRow>();
  const title = new Map(books.map((b) => [String(b.id), String(b.title || "Untitled")]));
  const get = (id: string, name?: string) => { let r = by.get(id); if (!r) by.set(id, r = { id, title: title.get(id) || name || "Removed product", views: 0, sold: 0, sales: 0, adds: 0, before: 0 }); return r; };
  Object.entries(sum(rows, "bookViews") || {}).forEach(([id, n]) => { if (n > 0) get(id).views = n; });
  Object.entries(sum(rows, "bookAdds") || {}).forEach(([id, n]) => { if (n > 0) get(id).adds = n; });
  for (const o of cur) for (const i of o.items || []) if (i?.id && num(i.quantity) > 0) { const r = get(String(i.id), i.title || i.name); r.sold += num(i.quantity); r.sales = cents(r.sales + num(i.quantity) * num(i.price)); }
  for (const o of prev) for (const i of o.items || []) if (i?.id && by.has(String(i.id))) by.get(String(i.id))!.before += num(i.quantity);
  return [...by.values()].sort((a, b) => b.sales - a.sales || b.views - a.views || a.title.localeCompare(b.title));
}
