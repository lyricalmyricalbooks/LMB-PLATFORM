// The helper's ready-made reports (next round, 22 December 2026): the restock list, orders that need you, the weekly
// note and which products a sale would suit. Worked out from the shop's own records with the rules the Reorder list,
// Alerts and Overview already use, so they agree with those pages and cost no AI. Pure: nothing here reads or changes.
import { addDays, bestSellers, change, dormantStock, isRealPaidOrder, splitRange, titleStock, toFulfil, totals, type Book, type Order } from "../overview/overviewInsights";
import { buildAdminAlerts } from "../adminAlerts";
import { addressIssues, fulfillmentMethod } from "../fulfillment";
import { weeksText, type ReorderRow } from "../reorderList";
import { isOwnOrder } from "../../lib/ownerDevice";
import { money } from "../overview/OverviewParts";
import { shopDate } from "../../../shared/preorder";

export type ReportRow = { title: string; detail?: string; figure?: string; /** A page, or `orders/<id>`. */ open?: string; /** Or what to ask the Helper, and the button's words. */ ask?: string; askLabel?: string };
/** What a report's button starts (chat.ts `start`). */
export type ReportDoes = "restock" | "sale" | "orders" | "week" | "seo" | "alts" | "search" | "whyNot" | "links" | "forward" | "ideas" | "intros";
export type ReportNext = { label: string; does: ReportDoes } | { label: string; open: string; /** The black button. */ first?: boolean };
/** One bar of how sales went (tiles.tsx Spark). `on`: what the figure beside it is about. */
export type SparkBar = { label: string; value: number; says: string; on?: boolean };
export type Report = { /** The answer itself, when it is a name and not a figure. */ headline?: string; /** How it went over time, beside the figure. */ spark?: SparkBar[]; /** Where it was read. */ from?: string; /** What the coloured tile says it is about (tiles.tsx). */ tone?: "mint" | "apricot" | "sky" | "lilac" | "white"; title: string; intro?: string; groups: { heading?: string; rows: ReportRow[]; /** Long rows: the group takes the whole width. */ long?: boolean }[]; /** What Copy puts on the clipboard. */ copy?: string; next?: ReportNext[] };

const SHOWN = 12;
const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const rest = (n: number, what: string): ReportRow[] => (n > 0 ? [{ title: `And ${n} more`, detail: what }] : []);

export function restockReport(rows: ReorderRow[], { reorderTab }: { reorderTab?: string } = {}): Report {
  const wanted = rows.filter((r) => r.suggested > 0);
  if (!wanted.length) return { title: "Nothing to restock", intro: "Everything you count is above its low point, at the pace it's selling.", groups: [] };
  return {
    tone: "sky", from: "your stock and what has sold",
    title: `${many(wanted.length, "product")} to restock`,
    intro: "Enough to cover about 12 weeks at the pace they're selling.",
    groups: [{ rows: [
      ...wanted.slice(0, SHOWN).map((r) => ({
        title: r.title,
        detail: `${r.onHand > 0 ? `${r.onHand} left` : "Sold out"}${r.weeksLeft !== null && r.onHand > 0 ? `, ${r.weeksLeft < 1 ? "under a week" : `about ${weeksText(r.weeksLeft)} ${r.weeksLeft < 2 ? "week" : "weeks"}`} at this pace` : ""}. ${r.sold30 ? `Sold ${r.sold30} in 30 days.` : "None sold in 30 days."}`,
        figure: `Order ${r.suggested}`,
      })),
      ...rest(wanted.length - SHOWN, "They're in the copied list too."),
    ] }],
    copy: wanted.map((r) => `${r.suggested} x ${r.title}`).join("\n"),
    ...(reorderTab ? { next: [{ label: "Open the reorder list", open: reorderTab }] } : {}),
  };
}

/** Alerts about one or more orders, then addresses to check and what is waiting to go out. One line for each order's most pressing thing. */
export function ordersReport(orders: Order[], now = Date.now()): Report {
  const byId = new Map(orders.map((o: any) => [String(o.id), o]));
  const seen = new Set<string>();
  const name = (o: any) => `Order ${o.orderId || o.id}`;
  const problems: ReportRow[] = [];
  const alerts = buildAdminAlerts(orders, null, now).filter((a) => (a.action === "order" || a.action === "orders") && a.id !== "ship-late");
  const order = { danger: 0, warning: 1, info: 2 };
  for (const alert of [...alerts].sort((a, b) => order[a.tone] - order[b.tone])) {
    for (const id of alert.orderIds) {
      const o = byId.get(String(id));
      if (!o || seen.has(String(id))) continue;
      seen.add(String(id));
      problems.push({ title: name(o), detail: STEP[alert.id] || alert.title, open: `orders/${id}` });
    }
  }
  const waiting = toFulfil(orders, now).filter((o: any) => !seen.has(String(o.id)));
  const address = waiting.filter((o: any) => fulfillmentMethod(o) !== "pickup" && addressIssues(o).length);
  for (const o of address as any[]) { seen.add(String(o.id)); problems.push({ title: name(o), detail: addressIssues(o)[0], open: `orders/${o.id}` }); }
  const send = waiting.filter((o: any) => !seen.has(String(o.id)));
  if (!problems.length && !send.length) return { title: "No orders need you", intro: "Everything paid has gone out, and nothing is stuck.", groups: [] };
  return {
    tone: "apricot", from: "your orders",
    title: `${many(problems.length + send.length, "order")} ${problems.length + send.length === 1 ? "needs" : "need"} you`,
    groups: [
      ...(problems.length ? [{ heading: "Sort out first", rows: [...problems.slice(0, SHOWN), ...rest(problems.length - SHOWN, "Open Orders to see them all.")] }] : []),
      ...(send.length ? [{ heading: "Paid and ready to send", rows: [
        ...send.slice(0, SHOWN).map((o: any) => ({ title: name(o), detail: `${o.ageDays < 1 ? "Paid today" : `Waiting ${many(o.ageDays, "day")}`}. Pack it, then add the tracking number.`, open: `orders/${o.id}` })),
        ...rest(send.length - SHOWN, "Open Orders to see them all."),
      ] }] : []),
    ],
    next: [{ label: "Open Orders", open: "orders" }],
  };
}

/** The next step for each kind of trouble, in place of the alert's longer words. */
const STEP: Record<string, string> = {
  mismatch: "The amount paid doesn't match the total. Compare the two before sending.",
  "payment-reconciliation": "The payment isn't confirmed yet. Check it before packing.",
  "review-held": "The payment looked risky. Look it over, then clear it or refund it.",
  "invoice-overdue": "The invoice is past due. Remind them, then record the payment.",
  "customer-request": "The customer asked to cancel or return. Answer before packing.",
  "paid-twice": "Paid twice. Give the second payment back.",
  "downloads-used-up": "They've used up their downloads. Reset the limit on the order.",
  "discount-over-limit": "A discount code went past its limit. Decide whether to honour it.",
  "unpaid-stripe": "A card payment was started but not confirmed. Check whether it went through.",
  dispute: "The buyer disputed the payment. Answer before the deadline.",
  "refund-failed": "The bank sent the refund back. Refund it again or contact the buyer.",
  "partial-refund": "Partly refunded. Check what still has to go out.",
  "inventory-conflict": "It was paid after the stock ran out. Contact the buyer.",
  "gift-card-conflict": "The gift card couldn't cover its part. Sort out the difference.",
  "gift-cards-not-issued": "The gift card was paid for but never made. Issue it from Gift cards.",
  oversold: "More were sold than you had. Restock or contact the buyer.",
  "manual-pending": "Still waiting for the transfer or cash. Confirm it or cancel.",
  "label-purchase-uncertain": "The label may already be paid for. Check before buying another.",
  "label-refund-rejected": "The label refund was turned down. Check whether the parcel went out.",
  "label-refund-stale": "The label refund has been waiting over 30 days.",
};

/** Monday to Sunday before today, and the week before that. */
export function lastWeek(now = new Date()) {
  const today = shopDate(now);
  const weekday = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7;
  const startKey = addDays(today, -weekday - 7);
  return { startKey, endKey: addDays(startKey, 6), prevStartKey: addDays(startKey, -7), prevEndKey: addDays(startKey, -1) };
}

/** Sales by day or by month, for the bars beside a figure. None when there is too little to compare. */
export function sparkOf(orders: Order[], spans: { startKey: string; endKey: string; label: string; name: string; on?: boolean }[]): SparkBar[] | undefined {
  const bars = spans.map(({ startKey, endKey, label, name, on }) => {
    const value = totals(splitRange(orders, { startKey, endKey, prevStartKey: startKey, prevEndKey: startKey }).current).net;
    return { label, value, says: `${name} ${money(value)}`, ...(on ? { on } : {}) };
  });
  return bars.filter((b) => b.value > 0).length > 1 && bars.every((b) => b.value >= 0) ? bars : undefined;
}
const inWords = (key: string, how: Intl.DateTimeFormatOptions) => new Date(`${key}T12:00:00Z`).toLocaleDateString(undefined, { ...how, timeZone: "UTC" });
/** `days` days from a first one. `on`: the one the figure is about. */
export const daySpans = (first: string, days: number, on?: string) => Array.from({ length: days }, (_, i) => addDays(first, i)).map((key) => ({ startKey: key, endKey: key, label: inWords(key, { weekday: "narrow" }), name: inWords(key, { weekday: "long" }), on: key === on }));
/** A whole week has no day of its own: its best one stands out. */
export const bestDay = (bars?: SparkBar[]) => { const most = Math.max(...(bars || []).map((b) => b.value)); return bars?.map((b) => (b.value === most ? { ...b, on: true } : b)); };
/** The six months up to the one this day is in. */
export const monthSpans = (day: string) => Array.from({ length: 6 }, (_, i) => { const d = new Date(`${day.slice(0, 7)}-15T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - 5 + i); return d.toISOString().slice(0, 7); })
  .map((m, i) => { const startKey = `${m}-01`; return { startKey, endKey: addDays(`${addDays(startKey, 31).slice(0, 7)}-01`, -1), label: inWords(startKey, { month: "narrow" }), name: inWords(startKey, { month: "long" }), on: i === 5 }; });

const dayWords = (key: string) => new Date(`${key}T12:00:00Z`).toLocaleDateString(undefined, { day: "numeric", month: "short", timeZone: "UTC" });
/** Products with stock and no sale for 90 days. One added since then has had no chance yet. */
export const stalled = (orders: Order[], books: Book[], now = Date.now()) => {
  const old = new Set(books.filter((b: any) => b.status === "published" && b.productType !== "giftCard" && now - Date.parse(b.createdAt?.toDate?.() ?? b.createdAt ?? "") > 90 * 86_400_000).map((b) => b.id));
  return dormantStock(titleStock(orders.filter(isRealPaidOrder), books, now)).filter((r) => old.has(r.id));
};

export function weekReport({ orders, books, reorder, now = new Date() }: { orders: Order[]; books: Book[]; reorder: ReorderRow[]; now?: Date }): Report {
  const week = lastWeek(now);
  const { current, previous } = splitRange(orders.filter((o) => !isOwnOrder(o as any)), week);
  const t = totals(current), before = totals(previous);
  const moved = change(t.net, before.net);
  const versus = !previous.length ? "" : moved === null || Math.abs(moved) < 1 ? "About the same as the week before" : `${moved > 0 ? "Up" : "Down"} ${Math.round(Math.abs(moved))}% on the week before (${money(before.net)})`;
  const slow = stalled(orders, books, now.getTime());
  const low = reorder.filter((r) => r.suggested > 0);
  const send = toFulfil(orders, now.getTime());
  const next: ReportNext[] = [
    ...(send.length ? [{ label: "See orders to send", does: "orders" as const }] : []),
    ...(low.length ? [{ label: "See the restock list", does: "restock" as const }] : []),
    ...(slow.length ? [{ label: "Plan a sale", does: "sale" as const }] : []),
  ].slice(0, 2);
  return {
    spark: bestDay(sparkOf(orders.filter((o) => !isOwnOrder(o as any)), daySpans(week.startKey, 7))), from: "your website’s orders and your stock",
    title: `Your week, ${dayWords(week.startKey)} to ${dayWords(week.endKey)}`,
    groups: [
      { rows: current.length
        ? [{ title: many(t.orders, "order"), detail: versus || undefined, figure: money(t.net) }]
        : [{ title: "No sales last week", detail: previous.length ? `${many(before.orders, "order")} the week before` : undefined }] },
      ...(current.length ? [{ heading: "What sold", rows: bestSellers(current, 3).map((b) => ({ title: b.title, figure: `${b.units} sold`, open: `products/${b.id}` })) }] : []),
      ...(slow.length ? [{ heading: "What stalled", rows: [...slow.slice(0, 3).map((r) => ({ title: r.title, detail: r.lastSaleDays === null ? "No sales yet" : `Last sold ${r.lastSaleDays} days ago`, figure: `${r.stock} in stock`, open: `products/${r.id}` })), ...rest(slow.length - 3, "With no sale in 90 days.")] }] : []),
      ...(low.length || send.length ? [{ heading: "Needs you", rows: [
        ...(send.length ? [{ title: `${many(send.length, "order")} to send`, detail: send[0].ageDays >= 1 ? `The oldest has waited ${many(send[0].ageDays, "day")}` : undefined, open: "orders" }] : []),
        ...(low.length ? [{ title: `${many(low.length, "product")} to restock`, detail: low.slice(0, 3).map((r) => r.title).join(", ") }] : []),
      ] }] : []),
    ],
    ...(next.length ? { next } : {}),
  };
}

const PICKS = 5;
/**
 * A sale on what isn't selling: the products with the most sitting in stock, a discount that grows with the wait, from
 * the coming Friday to the Sunday nine days after. Null when nothing has stalled. shopActions checks it and leaves out
 * anything the owner said never to put on sale.
 */
export function salePlan(orders: Order[], books: Book[], now = new Date()) {
  const free = new Set(books.filter((b: any) => !b.isOnSale && (Number(b.retailPrice) > 0 || (b.variants || []).some((v: any) => Number(v?.price) > 0))).map((b) => b.id));
  const picks = stalled(orders, books, now.getTime()).filter((r) => free.has(r.id)).slice(0, PICKS);
  if (!picks.length) return null;
  const percentOff = picks.every((r) => r.lastSaleDays === null || r.lastSaleDays >= 180) ? 30 : 20;
  const today = shopDate(now);
  const start = addDays(today, (5 - new Date(`${today}T12:00:00Z`).getUTCDay() + 7) % 7);
  const units = picks.reduce((n, r) => n + r.stock, 0);
  return {
    request: { action: "sale.start", productIds: picks.map((r) => r.id), percentOff, startsAt: start, endsAt: addDays(start, 9) },
    why: `${picks.length === 1 ? `${picks[0].title} hasn't` : `These ${picks.length} haven't`} sold in 90 days or more, and you have ${units} in stock. I'd take ${percentOff}% off from ${dayWords(start)} to ${dayWords(addDays(start, 9))}, two weekends. Nothing starts until you say yes.`,
  };
}

/** The lines read off a price list as the file Bring in products takes, so the owner checks them in the same window. */
export function priceListCsv(lines: { name: string; sku: string; price: string; description: string }[]): string {
  const cell = (v: string) => `"${(/^[=+\-@]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
  return [["Title", "Item code", "Price", "Description"], ...lines.map((l) => [l.name, l.sku, l.price, l.description])].map((row) => row.map(cell).join(",")).join("\n");
}
