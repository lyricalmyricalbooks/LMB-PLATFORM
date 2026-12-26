// Analytics › Your reports: one sentence ("Show me sales for each product in the last 90 days from new customers") worked
// out from the shop's own paid orders. Pure. The money is what people paid for the goods themselves: after discounts and
// refunds, before tax and delivery, so the same orders add up to the same total whichever way they are split.
import { isRealPaidOrder, orderDay, refundedAmount, type Book, type Order } from "../overview/overviewInsights";
import { sourceOf } from "../overview/overviewTraffic";
import { bucketKey, resolveRange, type Grain, type Preset } from "../overview/overviewRange";
import { daysOf, sourceWord } from "../analytics/analyticsModel";
import { countryName } from "../shippingCountries";
import { isOwnOrder } from "../../lib/ownerDevice";

export type Measure = "sales" | "orders" | "items" | "average";
export type By = "product" | "category" | "country" | "source" | "customer" | "discount" | "day" | "week" | "month";
export type Who = "everyone" | "new" | "back";
export type Period = Exclude<Preset, "custom" | "today">;
export interface Question { measure: Measure; by: By; period: Period; who: Who }
export interface SavedReport extends Question { id: string; name: string }

type Choice<T> = { id: T; /** In the sentence and the menu. */ words: string };
export const MEASURES: Array<Choice<Measure> & { title: string }> = [
  { id: "sales", words: "sales", title: "Sales" }, { id: "orders", words: "orders", title: "Orders" },
  { id: "items", words: "items sold", title: "Items sold" }, { id: "average", words: "the average order", title: "Average order" },
];
export const BYS: Array<Choice<By>> = [
  { id: "product", words: "product" }, { id: "category", words: "category" }, { id: "country", words: "country" },
  { id: "source", words: "place they came from" }, { id: "customer", words: "customer" }, { id: "discount", words: "discount" },
  { id: "day", words: "day" }, { id: "week", words: "week" }, { id: "month", words: "month" },
];
export const PERIODS: Array<Choice<Period>> = [
  { id: "7d", words: "the last 7 days" }, { id: "30d", words: "the last 30 days" }, { id: "90d", words: "the last 90 days" },
  { id: "mtd", words: "this month" }, { id: "lastMonth", words: "last month" }, { id: "ytd", words: "this year" }, { id: "365d", words: "the last 12 months" },
];
export const WHOS: Array<Choice<Who>> = [
  { id: "everyone", words: "everyone" }, { id: "new", words: "new customers" }, { id: "back", words: "people who came back" },
];
const has = <T,>(list: Array<{ id: T }>, id: unknown): id is T => list.some((c) => c.id === id);
export const wordsOf = <T,>(list: Array<Choice<T>>, id: T): string => list.find((c) => c.id === id)?.words ?? "";

export const FIRST: Question = { measure: "sales", by: "product", period: "90d", who: "everyone" };

/** Offered until the owner has saved one of their own. */
export const READY_MADE: SavedReport[] = [
  { id: "ready-new", name: "What new customers buy", measure: "sales", by: "product", period: "90d", who: "new" },
  { id: "ready-months", name: "Sales month by month", measure: "sales", by: "month", period: "365d", who: "everyone" },
  { id: "ready-countries", name: "Where orders go", measure: "orders", by: "country", period: "90d", who: "everyone" },
  { id: "ready-codes", name: "Discounts that worked", measure: "sales", by: "discount", period: "90d", who: "everyone" },
];

export const sameQuestion = (a: Question, b: Question) => a.measure === b.measure && a.by === b.by && a.period === b.period && a.who === b.who;

/** "Sales by product", "Average order by month". */
export const reportTitle = (q: Question) => `${MEASURES.find((m) => m.id === q.measure)?.title} by ${q.by === "source" ? "where they came from" : wordsOf(BYS, q.by)}`;
export const suggestedName = (q: Question) => `${reportTitle(q)}${q.who === "everyone" ? "" : `, ${wordsOf(WHOS, q.who)}`}`;

export interface ReportRow { key: string; label: string; value: number; /** Longest bar = 100. */ width: number }
export interface ReportAnswer { rows: ReportRow[]; total: number; /** Orders the answer is made of. */ orders: number }

const num = (v: unknown) => Number(v) || 0;
const emailOf = (o: Order) => String(o.customer?.email || "").trim().toLowerCase();
const lineMoney = (i: any) => Math.max(0, num(i?.quantity)) * num(i?.price);

/** How much of each dollar of goods the shop kept, after the order's discount and anything given back. */
export function keptShare(o: Order): number {
  const goods = (o.items || []).reduce((sum: number, i: any) => sum + lineMoney(i), 0);
  if (goods <= 0) return 0;
  const refunded = refundedAmount(o);
  const paid = num(o.total) + num(o.giftCardAmount);
  const back = refunded <= 0 ? 0 : paid > 0 ? Math.min(1, refunded / paid) : 1;
  return (Math.max(0, goods - num(o.discount)) / goods) * (1 - back);
}

const TIMES: By[] = ["day", "week", "month"];
export const isTime = (by: By): by is Grain => TIMES.includes(by);

const dayWords = (key: string, options: Intl.DateTimeFormatOptions) => new Date(`${key}T12:00:00Z`).toLocaleDateString("en-CA", { ...options, timeZone: "UTC" });
export const bucketWords = (key: string, grain: Grain) => grain === "month" ? dayWords(key, { month: "long", year: "numeric" })
  : grain === "week" ? `Week of ${dayWords(key, { month: "short", day: "numeric" })}` : dayWords(key, { weekday: "short", month: "short", day: "numeric" });

/** A category as it reads in a list: some shops keep theirs in capitals for the menu. */
const tidy = (name: string) => (name.length > 3 && name === name.toUpperCase() ? name[0] + name.slice(1).toLowerCase() : name);

const discountOf = (o: Order): [string, string] | null => {
  const d = (o as any).appliedDiscount, code = String(d?.code || "").trim();
  if (code) return [code.toUpperCase(), code.toUpperCase()];
  const title = String(d?.title || "").trim();
  if (title) return [`auto:${title.toLowerCase()}`, title];
  return num(o.discount) > 0 ? ["other", "Other money off"] : null;
};

type Group = { label: string; sales: number; items: number; orders: Set<Order> };
/** The paid orders a question is about, split into its rows. */
function split(q: Question, orders: Order[], books: Book[], now: number): { groups: Map<string, Group>; all: Omit<Group, "label"> } {
  const range = resolveRange(q.period, { now });
  const paid = orders.filter((o) => isRealPaidOrder(o) && !isOwnOrder(o as any));
  const inside: Order[] = [], before = new Set<string>();
  for (const o of paid) {
    const day = orderDay(o.createdAt);
    if (day >= range.startKey && day <= range.endKey) inside.push(o);
    else if (day && day < range.startKey) before.add(emailOf(o));
  }
  const current = q.who === "everyone" ? inside : inside.filter((o) => { const e = emailOf(o); return !!e && before.has(e) === (q.who === "back"); });

  const byId = new Map(books.map((b) => [String(b.id), b]));
  const groups = new Map<string, Group>();
  const all = { sales: 0, items: 0, orders: new Set<Order>() };
  if (isTime(q.by)) for (const day of daysOf(range)) { const key = bucketKey(day, q.by); if (!groups.has(key)) groups.set(key, { label: bucketWords(key, q.by), sales: 0, items: 0, orders: new Set() }); }

  for (const o of current) {
    const share = keptShare(o);
    const whole = orderGroup(q.by, o);
    if (whole === null) continue; // Split by discount: an order without one has no row.
    all.orders.add(o);
    for (const i of (o.items || []) as any[]) {
      const quantity = Math.max(0, num(i.quantity)), money = lineMoney(i) * share;
      if (!quantity) continue;
      all.sales += money; all.items += quantity;
      for (const [key, label] of whole ? [whole] : lineGroups(q.by, i, byId)) {
        const row = groups.get(key) || { label, sales: 0, items: 0, orders: new Set<Order>() };
        row.sales += money; row.items += quantity; row.orders.add(o);
        groups.set(key, row);
      }
    }
  }
  return { groups, all };
}

/** The orders behind one row of an answer, newest first. */
export function ordersBehind(q: Question, key: string, orders: Order[], books: Book[], now = Date.now()): Order[] {
  return [...(split(q, orders, books, now).groups.get(key)?.orders || [])].sort((a, b) => (orderDay(a.createdAt) < orderDay(b.createdAt) ? 1 : -1));
}

export function answerReport(q: Question, orders: Order[], books: Book[], now = Date.now()): ReportAnswer {
  const { groups, all } = split(q, orders, books, now);
  const valueOf = (g: { sales: number; items: number; orders: Set<Order> }) => q.measure === "sales" ? g.sales : q.measure === "orders" ? g.orders.size : q.measure === "items" ? g.items : g.orders.size ? g.sales / g.orders.size : 0;
  const rows = [...groups].map(([key, g]) => ({ key, label: g.label, value: Math.round(valueOf(g) * 100) / 100 }));
  // Days and months read newest first; everything else, biggest first.
  rows.sort(isTime(q.by) ? (a, b) => (a.key < b.key ? 1 : -1) : (a, b) => b.value - a.value || a.label.localeCompare(b.label));
  const top = Math.max(0, ...rows.map((r) => r.value));
  return {
    rows: all.orders.size ? rows.map((r) => ({ ...r, width: top > 0 ? Math.max(r.value > 0 ? 2 : 0, (r.value / top) * 100) : 0 })) : [],
    total: Math.round(valueOf(all) * 100) / 100, orders: all.orders.size,
  };
}

/** The one row a whole order belongs to; undefined when its lines decide, null when it has none. */
function orderGroup(by: By, o: Order): [string, string] | null | undefined {
  if (isTime(by)) { const key = bucketKey(orderDay(o.createdAt), by); return [key, bucketWords(key, by)]; }
  if (by === "country") {
    const raw = String(o.customer?.address?.country || (o as any).shippingAddress?.country || "").trim();
    const name = raw ? countryName(raw) : "Not given";
    return [name.toLowerCase(), name];
  }
  if (by === "source") { const key = sourceOf(o); return [key, sourceWord(key)]; }
  if (by === "customer") {
    const email = emailOf(o), name = String(o.customer?.name || "").trim();
    return email ? [email, name || email] : ["", "No email given"];
  }
  if (by === "discount") return discountOf(o);
  return undefined;
}

function lineGroups(by: By, i: any, byId: Map<string, Book>): Array<[string, string]> {
  const id = String(i.id || ""), title = String(i.title || i.name || "").trim() || "Untitled";
  if (by === "product") return [[id || title.toLowerCase(), title]];
  const book: any = byId.get(id);
  const named: string[] = [...new Set<string>((book?.categories?.length ? book.categories : book?.genres || []).map((c: unknown) => String(c).trim()).filter(Boolean))];
  return named.length ? named.map((c) => [c.toLowerCase(), tidy(c)]) : [["", "No category"]];
}

/** What a saved report says about itself in the list: "$846 this month", "9 discounts". */
export function reportLine(q: Question, a: ReportAnswer, money: (n: number) => string): string {
  if (!a.orders) return "Nothing yet";
  return `${showValue(q.measure, a.total, money)} ${wordsOf(PERIODS, q.period).replace(/^the last/, "in")}`;
}

export const showValue = (measure: Measure, value: number, money: (n: number) => string): string =>
  measure === "sales" || measure === "average" ? money(value) : measure === "orders" ? `${value.toLocaleString("en-CA")} ${value === 1 ? "order" : "orders"}` : `${value.toLocaleString("en-CA")} sold`;

// A name could be read as a sum by a spreadsheet, so anything that starts like one gets a quote mark in front.
const cell = (v: unknown) => (typeof v === "number" ? String(v) : `"${String(v ?? "").replace(/"/g, '""').replace(/^([=+\-@\t\r])/, "'$1")}"`);
export function reportCsv(q: Question, a: ReportAnswer, currency: string): string {
  const title = MEASURES.find((m) => m.id === q.measure)?.title ?? "";
  const by = wordsOf(BYS, q.by);
  return [
    [`${reportTitle(q)}, ${wordsOf(PERIODS, q.period)}, ${wordsOf(WHOS, q.who)}`],
    [by[0].toUpperCase() + by.slice(1), q.measure === "sales" || q.measure === "average" ? `${title} (${currency})` : title],
    ...a.rows.map((r) => [r.label, r.value]),
    ["Total", a.total],
  ].map((line) => line.map(cell).join(",")).join("\n");
}

const MAX_REPORTS = 40;
/** Reads what was saved; anything unreadable, or asked with a word that no longer exists, is left out. */
export function readReports(raw: unknown): SavedReport[] {
  try {
    const list = JSON.parse(String(raw ?? "[]"));
    if (!Array.isArray(list)) return [];
    return list.filter((r) => r && typeof r.id === "string" && typeof r.name === "string" && has(MEASURES, r.measure) && has(BYS, r.by) && has(PERIODS, r.period) && has(WHOS, r.who))
      .slice(0, MAX_REPORTS).map(({ id, name, measure, by, period, who }) => ({ id, name: name.slice(0, 80), measure, by, period, who }));
  } catch { return []; }
}
