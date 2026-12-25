// The top of the two sales pages (All sales and Sales records, 23 December 2026): takings along the period, where they
// came from and what sold best. Pure. Money is one currency, the one that took the most: two are never drawn as one bar.
import type { BoardTone } from "./riso/board";

export type TrendSale = {
  date: string; channel: string; amount: number; cur: string;
  /** What was in it; a website order can hold several. */
  lines: Array<{ id: string; title: string; qty: number }>;
  /** Who bought it, where that is known. */
  who?: string;
};
export type TrendBar = { key: string; amount: number };
export type Trend = { step: "day" | "week" | "month" | "year"; currency: string; bars: TrendBar[] };

const DAY_MS = 86_400_000;
const utc = (day: string) => Date.parse(`${day}T00:00:00Z`);
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const cents = (n: number) => Math.round(n * 100) / 100;

/** The currency that took the most ("" when nothing did). */
export function mainCurrency(sales: TrendSale[]): string {
  const by = new Map<string, number>();
  for (const s of sales) by.set(s.cur, (by.get(s.cur) || 0) + s.amount);
  return [...by].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])[0]?.[0] || "";
}

/**
 * Takings from the first day of the view to `today`, in as few bars as tell the story: days for a month, weeks (the last
 * one ending today) for a season, months for two years, then years.
 */
export function takingsTrend(sales: TrendSale[], today: string, from = ""): Trend | null {
  const currency = mainCurrency(sales);
  const dated = sales.filter((s) => s.cur === currency && /^\d{4}-\d\d-\d\d$/.test(s.date) && s.date <= today);
  if (!currency || !dated.length) return null;
  const first = from || dated.reduce((d, s) => (s.date < d ? s.date : d), today);
  const days = Math.round((utc(today) - utc(first)) / DAY_MS) + 1;
  const step = days <= 31 ? "day" : days <= 126 ? "week" : days <= 740 ? "month" : "year";
  const starts: string[] = [];
  if (step === "day") for (let i = Math.max(days, 7) - 1; i >= 0; i--) starts.push(iso(utc(today) - i * DAY_MS));
  else if (step === "week") for (let i = Math.ceil(days / 7) - 1; i >= 0; i--) starts.push(iso(utc(today) - (i * 7 + 6) * DAY_MS));
  else if (step === "year") for (let y = Number(first.slice(0, 4)); y <= Number(today.slice(0, 4)); y++) starts.push(`${y}-01-01`);
  else {
    const last = Number(today.slice(0, 4)) * 12 + Number(today.slice(5, 7)) - 1;
    for (let m = Number(first.slice(0, 4)) * 12 + Number(first.slice(5, 7)) - 1; m <= last; m++) starts.push(`${Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, "0")}-01`);
  }
  const bars = starts.map((start, i) => ({ key: start, amount: cents(dated.filter((s) => s.date >= start && (i === starts.length - 1 || s.date < starts[i + 1])).reduce((n, s) => n + s.amount, 0)) }));
  return { step, currency, bars };
}

/** Where the money came from, the biggest first. */
export function takingsByChannel(sales: TrendSale[], currency: string): Array<{ channel: string; amount: number }> {
  const by = new Map<string, number>();
  for (const s of sales) if (s.cur === currency) by.set(s.channel, (by.get(s.channel) || 0) + s.amount);
  return [...by].map(([channel, amount]) => ({ channel, amount: cents(amount) })).filter((c) => c.amount > 0).sort((a, b) => b.amount - a.amount);
}

/** What sold the most. A product on the website and in the stockroom keeps its own id in each, so they meet by title. */
export function bestSellers(sales: TrendSale[], count = 3): Array<{ id: string; title: string; qty: number }> {
  const by = new Map<string, { id: string; title: string; qty: number }>();
  for (const line of sales.flatMap((s) => s.lines)) {
    const key = line.title.trim().toLowerCase() || line.id;
    if (!key) continue;
    const entry = by.get(key) || { ...line, qty: 0 };
    entry.qty += line.qty;
    by.set(key, entry);
  }
  return [...by.values()].filter((b) => b.qty > 0).sort((a, b) => b.qty - a.qty || a.title.localeCompare(b.title)).slice(0, count);
}

/** One colour for each kind of place, the same on both sales pages. */
export function channelTile(channel: string): BoardTone {
  const c = channel.toLowerCase();
  if (/web|online/.test(c)) return "sky";
  if (/fair|market|event/.test(c)) return "apricot";
  if (/stockist|store|consign|invoice/.test(c)) return "lilac";
  return "mint";
}

/** One product's sales in these rows, matched by its name as the best sellers are: how many, where, and the newest ones. */
export function productSales(sales: TrendSale[], title: string) {
  const key = title.trim().toLowerCase();
  const rows = sales.flatMap((s) => {
    const qty = s.lines.filter((l) => (l.title.trim().toLowerCase() || l.id) === key).reduce((n, l) => n + l.qty, 0);
    return qty ? [{ date: s.date, channel: s.channel, qty, who: s.who || "", amount: s.lines.length === 1 ? s.amount : null, cur: s.cur }] : [];
  });
  const by = new Map<string, number>();
  for (const r of rows) by.set(r.channel, (by.get(r.channel) || 0) + r.qty);
  return {
    qty: rows.reduce((n, r) => n + r.qty, 0), sales: rows.length,
    places: [...by].map(([channel, qty]) => ({ channel, qty })).sort((a, b) => b.qty - a.qty),
    rows: rows.sort((a, b) => b.date.localeCompare(a.date)),
    /** The same rows with counts in place of money, for takingsTrend. */
    counts: rows.map((r) => ({ date: r.date, channel: r.channel, amount: r.qty, cur: "each", lines: [] })) as TrendSale[],
  };
}
