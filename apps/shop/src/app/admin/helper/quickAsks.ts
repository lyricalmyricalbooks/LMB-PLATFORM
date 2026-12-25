// Everyday questions answered from the shop's own records, at once and with no AI (25 December 2026, part 3 of "Make the
// Helper super useful"). Only a whole sentence it knows counts: anything more, or a product it can't tell, goes to the
// AI as before. Pure: chat.ts reads the records and shows the report.
import { addDays, bestSellers, splitRange, totals, type Book, type Order } from "../overview/overviewInsights";
import { trackedStockRows } from "../stockRules";
import { isOwnOrder } from "../../lib/ownerDevice";
import { money } from "../overview/OverviewParts";
import { shopDate } from "../../../shared/preorder";
import type { HelperNotice } from "../shopHelper";
import { bestDay, daySpans, monthSpans, sparkOf, type Report, type ReportRow } from "./reports";

export type Span = "today" | "yesterday" | "this week" | "last week" | "this month" | "last month" | "in the last 30 days";
export type QuickAsk = { kind: "sales" | "best"; span: Span } | { kind: "left"; name: string } | { kind: "needs" };

const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
/** The ask in plain letters, without a greeting in front or a thank you behind. */
export const plain = (words: string) => words.toLowerCase().replace(/[’']/g, "").replace(/[^\p{L}\p{N}\s-]/gu, " ").replace(/\s+/g, " ").trim()
  .replace(/^((hey|hi|hello|ok|okay|so|and|good morning|please|quick question|helper) )+/, "").replace(/^(can|could|would) you (please )?(tell|show) me /, "").replace(/^tell me /, "")
  .replace(/( (please|thanks|thank you|right now|now|at the moment|currently|so far))+$/, "");

const SPAN = "(today|yesterday|this week|last week|this month|last month|the week|the month)";
const spanOf = (said: string | undefined, usual: Span): Span => (!said ? usual : said === "the week" ? "this week" : said === "the month" ? "this month" : (said as Span));
const SALES = [
  new RegExp(`^(?:what (?:did|have) (?:i|we) (?:sell|sold|make|made)|how much (?:did|have) (?:i|we) (?:sell|sold|make|made)|how many (?:orders|sales) (?:did|have) (?:i|we) (?:get|got|had|have)|how (?:are|were) (?:my |our )?sales(?: doing| going)?|(?:show me )?(?:my |our )?sales|(?:show me )?(?:my |our )?orders) ${SPAN}$`),
  new RegExp(`^how (?:am i|are we) doing ${SPAN}$`), new RegExp(`^hows? (?:is )?${SPAN} (?:going|looking|been)$`), new RegExp(`^how did (yesterday|last month) go$`), new RegExp(`^how was (yesterday|last month)$`), /^any sales (today|yesterday)$/,
];
const BEST = new RegExp(`^(?:show me )?(?:(?:what|which) (?:is|are|was|were) )?(?:whats )?(?:my |our |the )?(?:best|top) (?:sellers?|selling products?|products?)(?: (?:of )?${SPAN})?$`);
const BEST_TOO = new RegExp(`^(?:whats|(?:what|which)(?: products?)?(?: is| are| was| were)?) (?:selling|sells|sold)(?: the)? (?:best|most)(?: ${SPAN})?$`);
const LEFT = [/^how many are left of (.{2,60})$/, /^how many (.{2,60}?) (?:do (?:i|we) have|have (?:i|we) got|are|is there|are there)(?: left| in stock| on hand)?(?: in stock)?$/, /^how many (.{2,60}?) (?:left|in stock)$/, /^(?:is|are) (?:the |my |our )?(.{2,60}?) (?:in stock|sold out|out of stock)$/, /^(?:do (?:i|we) have) (?:any |enough )?(.{2,60}?) left$/];
const NEEDS = /^(?:(?:what|does anything|is there anything that|anything that) needs? (?:me|my attention|doing)|what (?:should|do) i (?:need to )?do (?:today|first|next)|whats (?:next|on today|waiting for me|on my list)|what is waiting for me|(?:is there )?anything (?:i should know|for me)(?: today)?|what needs (?:me|my attention|doing) today)$/;
/** Not things on a shelf: questions about these belong to another answer. */
const NOT_GOODS = /\b(orders?|sales?|customers?|people|visitors?|bookings?|subscribers?|reviews?|messages?|tickets?|members?|days?|products?|things?|items?|returns?|emails?|appointments?|spots?|places?|seats?|gift cards?|points)\b/;

export function quickAsk(words: string): QuickAsk | null {
  const said = plain(words);
  if (NEEDS.test(said)) return { kind: "needs" };
  for (const like of SALES) { const m = like.exec(said); if (m) return { kind: "sales", span: spanOf(m[1], "today") }; }
  const best = BEST.exec(said) || BEST_TOO.exec(said);
  if (best) return { kind: "best", span: spanOf(best[1], "in the last 30 days") };
  for (const like of LEFT) { const m = like.exec(said); if (m) return NOT_GOODS.test(m[1]) ? null : { kind: "left", name: m[1] }; }
  return null;
}

/** The days it covers, and as many days before it to compare with. */
export function spanDays(span: Span, now = new Date()) {
  const today = shopDate(now), monday = addDays(today, -((new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7)), first = `${today.slice(0, 7)}-01`;
  const lastEnd = addDays(first, -1), lastFirst = `${lastEnd.slice(0, 7)}-01`, beforeEnd = addDays(lastFirst, -1);
  const [startKey, endKey, prevStartKey, prevEndKey] = ({
    today: [today, today, addDays(today, -7), addDays(today, -7)], yesterday: [addDays(today, -1), addDays(today, -1), addDays(today, -8), addDays(today, -8)],
    "this week": [monday, today, addDays(monday, -7), addDays(today, -7)], "last week": [addDays(monday, -7), addDays(monday, -1), addDays(monday, -14), addDays(monday, -8)],
    // The same day of last month, or its last day when it was shorter.
    "this month": [first, today, lastFirst, [`${lastEnd.slice(0, 7)}-${today.slice(8)}`, lastEnd].sort()[0]], "last month": [lastFirst, lastEnd, `${beforeEnd.slice(0, 7)}-01`, beforeEnd],
    "in the last 30 days": [addDays(today, -29), today, addDays(today, -59), addDays(today, -30)],
  } as Record<Span, string[]>)[span];
  return { startKey, endKey, prevStartKey, prevEndKey };
}
const BEFORE: Record<Span, string> = { today: "the same day last week", yesterday: "the same day a week before", "this week": "the same days last week", "last week": "the week before", "this month": "the same days last month", "last month": "the month before", "in the last 30 days": "in the 30 days before" };
const ofSpan = (orders: Order[], span: Span, now: Date) => splitRange(orders.filter((o) => !isOwnOrder(o as any)), spanDays(span, now));
const WEBSITE = "From your website's orders. What you sold in person is on All sales.";

/** `counter`: the shop also sells in person, which these orders don't hold. */
export function salesReport(orders: Order[], span: Span, { now = new Date(), counter = false } = {}): Report {
  const real = orders.filter((o) => !isOwnOrder(o as any)), days = spanDays(span, now), { current, previous } = ofSpan(orders, span, now), t = totals(current), before = totals(previous);
  const versus = previous.length ? `${money(before.net)} from ${many(before.orders, "order")} ${BEFORE[span]}` : `Nothing sold ${BEFORE[span]}`;
  const top = bestSellers(current, 3);
  return {
    tone: "mint", title: `Sales ${span}`, ...(counter ? {} : { from: "your website’s orders" }),
    spark: span === "in the last 30 days" ? undefined : / week$/.test(span) ? bestDay(sparkOf(real, daySpans(days.startKey, 7))) : sparkOf(real, / month$/.test(span) ? monthSpans(days.endKey) : daySpans(addDays(days.endKey, -6), 7, days.endKey)),
    groups: [
      { rows: [{ title: current.length ? many(t.orders, "order") : span === "today" ? "No orders yet" : "No orders", detail: `${versus}${counter ? `. ${WEBSITE}` : ""}`, figure: money(t.net) }] },
      ...(top.length ? [{ heading: "What sold", rows: top.map((b) => ({ title: b.title, figure: `${b.units} sold`, open: `products/${b.id}` })) }] : []),
    ],
    next: [{ label: counter ? "Open All sales" : "Open Analytics", open: counter ? "sales" : "analytics" }],
  };
}

export function bestReport(orders: Order[], span: Span, { now = new Date(), counter = false } = {}): Report {
  const { current } = ofSpan(orders, span, now), all = bestSellers(current, 500).sort((a, b) => b.units - a.units || b.revenue - a.revenue), rows = all.slice(0, 5);
  if (!rows.length) return { title: `Nothing sold ${span}`, intro: counter ? WEBSITE : undefined, groups: [] };
  return { tone: "mint", title: `Best sellers ${span}`, ...(rows.length > 1 ? { headline: rows[0].title } : {}), ...(counter ? {} : { from: "your website’s orders" }), intro: counter ? WEBSITE : undefined, groups: [{ rows: rows.map((b) => ({ title: b.title, figure: `${b.units} sold`, open: `products/${b.id}` })) }], next: [{ label: "Open Analytics", open: "analytics" }] };
}

const wordsOf = (s: unknown) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f’']/g, "").split(/[^\p{L}\p{N}]+/u).filter((w) => w && !["the", "a", "an", "of", "my", "our", "copies", "copy", "and"].includes(w)).map((w) => (w.length > 3 ? w.replace(/(?<=ss|sh|ch|x)es$|(?<!s)s$/, "") : w));
/** The products an owner's words name: the one called exactly that, else each whose name or size holds every word. */
export function named(books: Book[], name: string) {
  const want = wordsOf(name);
  if (!want.length) return [];
  const live = books.filter((b: any) => b.status !== "archived");
  const same = live.filter((b) => wordsOf(b.title).join(" ") === want.join(" "));
  return same.length ? same : live.filter((b) => { const has = new Set(wordsOf(b.title)); return want.every((w) => has.has(w)); });
}

/** What is left of what they named, or null when it can't be told: then the AI is asked. */
export function leftReport(books: Book[], name: string): Report | null {
  const found = named(books, name);
  if (!found.length || found.length > 8) return null;
  const rows = trackedStockRows(books), of = (b: Book) => rows.filter((r) => r.bookId === b.id), sum = (list: { stock: number }[]) => list.reduce((n, r) => n + r.stock, 0);
  const says = (n: number) => (n > 0 ? `${n} left` : "Sold out");
  if (found.length === 1) {
    const [b] = found, mine = of(b), title = String(b.title || "Untitled");
    if (!mine.length) return { tone: "sky", title, from: "your products", intro: "You don't count this one, so it never sells out.", groups: [], next: [{ label: "Open the product", open: `products/${b.id}` }] };
    const sizes: ReportRow[] = mine.length > 1 ? mine.map((r: any) => ({ title: String((b as any).variants?.find((v: any) => String(v.id) === String(r.variantId))?.name || "Other"), figure: says(r.stock) })) : [];
    return { tone: "sky", title, from: "your stock", groups: [{ rows: [{ title: b.status === "published" ? "In your shop" : "Not in your shop yet", figure: says(sum(mine)) }] }, ...(sizes.length ? [{ heading: "Each one", rows: sizes }] : [])], next: [{ label: "Open the product", open: `products/${b.id}` }] };
  }
  return { tone: "sky", title: `${found.length} products match`, from: "your stock", groups: [{ rows: found.map((b) => ({ title: String(b.title || "Untitled"), figure: of(b).length ? says(sum(of(b))) : "Not counted", open: `products/${b.id}` })) }] };
}

/** The morning list, asked for. Each row opens its page, or asks for a report that costs nothing. */
export function needsReport(items: HelperNotice[]): Report {
  const left = items.filter((n) => !n.done);
  if (!left.length) return { title: "Nothing needs you", intro: "No late orders, no unread messages, and nothing is running low.", groups: [] };
  const ASKS = { week: "How was my week?", search: "What should I do for Google this week?" } as const;
  return {
    tone: "apricot", from: "your orders, messages and stock", title: `${many(left.length, "thing")} ${left.length === 1 ? "needs" : "need"} you`, ...(left.length > 1 ? { intro: "The most pressing first." } : {}),
    groups: [{ long: true, rows: left.slice(0, 10).map((n): ReportRow => ({ title: n.title, detail: n.why, ...(n.tab ? { open: n.tab } : n.report ? { ask: ASKS[n.report], askLabel: "Show me" } : n.routine === "slow-stock" ? { ask: "Plan a sale", askLabel: "Show me" } : {}) })) }],
  };
}

/** What a later ask is told of it: product names and counts only. */
export const reportSaid = (r: Report) => [r.title, r.intro, ...r.groups.flatMap((g) => g.rows.map((x) => [x.title, x.figure || x.detail].filter(Boolean).join(": ")))].filter(Boolean).join("; ");
