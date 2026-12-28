// What one customer's page says about them, worked out from their orders, bookings, in-person sales and messages. Pure.
// Money is paid website orders after refunds, like the Customers list (customerInsights.ts).
import { shopDayKey } from "../../lib/shopDay";
import { refundedAmount } from "../overview/overviewInsights";
import { orderContents, orderProgress } from "../orderBoard";
import type { Booking } from "../bookingsApi";
import { firstName } from "../customerBoard";
import { copiesOf, type CustomerRow } from "../customerInsights";
import { hasReplied, isUnread, type ContactMessage } from "../messageState";

const DAY = 86_400_000;
const when = (v: unknown): number => {
  const d = v as { toDate?: () => Date } | string | number | null | undefined;
  const at = typeof d === "object" && d?.toDate ? d.toDate().getTime() : Date.parse(String(d ?? "")) || Number(d);
  return Number.isFinite(at) ? at : 0;
};
const paid = (o: any) => o?.paymentStatus === "paid";
const kept = (o: any) => Math.max(0, (Number(o?.total) || 0) - refundedAmount(o));

export type MonthSpent = { key: string; at: number; spent: number; orders: number };
/** What they spent in each of the last twelve months, this one last, on the shop's own calendar. */
export function spentByMonth(orders: readonly any[], now = Date.now()): MonthSpent[] {
  const [year, month] = shopDayKey(now).split("-").map(Number);
  return Array.from({ length: 12 }, (_, i) => {
    // The middle of the month, so its name reads the same on any computer's clock.
    const at = Date.UTC(year, month - 12 + i, 15, 12), key = new Date(at).toISOString().slice(0, 7);
    const mine = orders.filter((o) => paid(o) && when(o.createdAt) > 0 && shopDayKey(when(o.createdAt)).startsWith(key));
    return { key, at, spent: mine.reduce((n, o) => n + kept(o), 0), orders: mine.length };
  });
}

/** The usual number of days between their orders (the middle gap), or null before there are three orders on different days. */
export function usualGap(orders: readonly any[]): number | null {
  const days = [...new Set(orders.filter(paid).map((o) => (when(o.createdAt) > 0 ? Date.parse(shopDayKey(when(o.createdAt))) / DAY : 0)))].filter(Boolean).sort((a, b) => a - b);
  if (days.length < 3) return null;
  const gaps = days.slice(1).map((d, i) => d - days[i]).sort((a, b) => a - b);
  const mid = gaps.length >> 1;
  return gaps.length % 2 ? gaps[mid] : Math.round((gaps[mid - 1] + gaps[mid]) / 2);
}
/** "Every week or so", "About every 6 weeks", "About every 4 months". */
export function gapWords(days: number): string {
  if (days <= 4) return "Every few days";
  if (days <= 10) return "Every week or so";
  if (days < 60) return `About every ${Math.round(days / 7)} weeks`;
  if (days < 335) return `About every ${Math.round(days / 30.4)} months`;
  const years = Math.max(1, Math.round(days / 365));
  return years === 1 ? "About once a year" : `About every ${years} years`;
}

export type Bought = { key: string; id?: unknown; title: string; copies: number; lastAt: number };
/** What they buy, most copies first, then the newest. Free gifts and refunded orders don't count. */
export function whatTheyBuy(orders: readonly any[]): Bought[] {
  const by = new Map<string, Bought>();
  for (const o of orders) {
    if (!paid(o)) continue;
    for (const i of o.items || []) {
      if (!i || i.promoGift) continue;
      const id = i.id ?? i.bookId, title = String(i.title || i.name || "").trim();
      const key = String(id || title);
      if (!key) continue;
      const row = by.get(key) || { key, id, title, copies: 0, lastAt: 0 };
      row.copies += Math.max(1, Number(i.quantity) || 1);
      row.lastAt = Math.max(row.lastAt, when(o.createdAt));
      by.set(key, row);
    }
  }
  return [...by.values()].sort((a, b) => b.copies - a.copies || b.lastAt - a.lastAt);
}

/** Everything that happened, the newest first. */
export type Happened =
  | { kind: "order"; key: string; at: number; order: any; title: string; note: string; amount: number; refunded: boolean }
  | { kind: "booking"; key: string; at: number; booking: Booking; title: string; coming: boolean }
  | { kind: "message"; key: string; at: number; message: ContactMessage; title: string; words: string; waiting: boolean }
  | { kind: "reply"; key: string; at: number; words: string };
export function happened(c: Pick<CustomerRow, "orders" | "bookings">, messages: readonly ContactMessage[], now = Date.now()): Happened[] {
  const list: Happened[] = [];
  for (const o of c.orders) {
    const copies = copiesOf(o);
    list.push({
      kind: "order", key: `o-${o.id}`, at: when(o.createdAt), order: o, title: orderContents(o) || `${copies} ${copies === 1 ? "item" : "items"}`,
      note: orderProgress(o).text, amount: Number(o.total) || 0, refunded: o.paymentStatus === "refunded",
    });
  }
  for (const b of (c.bookings || []) as Booking[]) list.push({ kind: "booking", key: `b-${b.id}`, at: Date.parse(b.start) || 0, booking: b, title: b.serviceName, coming: b.status !== "cancelled" && Date.parse(b.end) > now });
  for (const m of messages) {
    list.push({ kind: "message", key: `m-${m.id}`, at: when(m.createdAt), message: m, title: m.subject || m.form || "Message from your website", words: m.message, waiting: m.status !== "archived" && isUnread(m) && !hasReplied(m) });
    (m.replies || []).forEach((r, i) => list.push({ kind: "reply", key: `r-${m.id}-${i}`, at: when(r.at), words: r.body }));
  }
  return list.sort((a, b) => b.at - a.at);
}

export type WorthDoing = {
  what: "answer" | "order" | "visit" | "back" | "news" | "thanks" | "none";
  title: string; note: string; button?: string; /** What the button opens. */ id?: string;
};
/** The one thing worth doing for this customer now: someone waiting first, then a sale to win back, then being kind. */
export function worthDoing(c: CustomerRow, messages: readonly ContactMessage[], extra: { hasNote: boolean; now?: number }): WorthDoing {
  const now = extra.now ?? Date.now();
  const name = firstName(c);
  const asked = happened({ orders: [], bookings: [] }, messages, now).filter((h) => h.kind === "message" && h.waiting).pop();
  if (asked?.kind === "message") return { what: "answer", title: `${name} is waiting for an answer`, note: asked.title, button: "Read and answer", id: asked.message.id };
  const toSend = c.orders.filter((o) => orderProgress(o).strong).sort((a, b) => when(a.createdAt) - when(b.createdAt))[0];
  if (toSend) return { what: "order", title: orderProgress(toSend).text, note: orderContents(toSend), button: "Open the order", id: toSend.id };
  const next = ((c.bookings || []) as Booking[]).filter((b) => b.status === "confirmed" && Date.parse(b.end) > now).sort((a, b) => a.start.localeCompare(b.start))[0];
  if (next) return { what: "visit", title: `${name} is coming in`, note: next.serviceName, id: next.id };
  const gap = usualGap(c.orders);
  const quiet = c.lastOrderAt ? Math.floor((now - c.lastOrderAt) / DAY) : 0;
  if (c.orderCount > 0 && (quiet > 180 || (gap && quiet > Math.max(45, gap * 2)))) {
    return { what: "back", title: `${name} hasn't ordered for a while`, note: gap ? `Usually ${gapWords(gap).replace(/^./, (x) => x.toLowerCase())}, now ${quiet} days` : `Last order ${quiet} days ago`, button: "Write to them" };
  }
  if (c.orderCount === 1 && quiet <= 30) return { what: "thanks", title: "This was their first order", note: "A short thank you often brings people back.", button: "Say thank you" };
  if (!extra.hasNote && c.orderCount >= 3) return { what: "none", title: "One of your regulars", note: "Note what they like, so anyone in the shop can look after them." };
  return { what: "none", title: "Nothing waiting", note: c.orderCount ? "Their orders are done and every message is answered." : "They haven't ordered here yet." };
}

/** A letter ready to send from the owner's own email app. */
export function letterTo(c: Pick<CustomerRow, "email" | "name">, why: WorthDoing["what"], shop: string, item = ""): string {
  const hi = c.name.trim() ? `Hi ${firstName(c)},` : "Hello,";
  const [subject, body] = why === "back" ? [`It's been a while`, `${hi}\n\nIt's been a while since your last order${item ? ` (${item})` : ""}, and I wanted to say hello. There are some new things in the shop I think you'd like.\n\n`]
    : why === "thanks" ? [`Thank you for your first order`, `${hi}\n\nThank you for your first order with us${item ? `. I hope you enjoy ${item}` : ""}. If anything isn't right, just reply to this email.\n\n`]
    : ["", ""];
  const to = encodeURIComponent(c.email).replace(/%40/g, "@");
  if (!subject) return `mailto:${to}`;
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`${body}${shop}`)}`;
}

const ordinal = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th"}`;
/** How many paid orders they have and what those come to; beside one of them, which one it is ("Their 3rd order"). */
export function briefOf(orders: readonly any[], order?: any): { count: number; spent: number; place: string } {
  const theirs = orders.filter((o) => paid(o) && o.isTest !== true).sort((a, b) => when(a.createdAt) - when(b.createdAt));
  const at = order ? theirs.findIndex((o) => o.id === order.id) : -1;
  return {
    count: theirs.length, spent: theirs.reduce((n, o) => n + kept(o), 0),
    place: at < 0 ? "" : at === 0 ? "Their first order" : `Their ${ordinal(at + 1)} order`,
  };
}

/** Where their last parcel went, as an address label reads. */
export function lastAddress(orders: readonly any[]): string[] {
  const newest = [...orders].sort((a, b) => when(b?.createdAt) - when(a?.createdAt));
  const a = newest.map((o) => o?.shippingAddress || o?.customer?.address).find((x) => x?.street && x?.city);
  if (!a) return [];
  const t = (v: unknown) => String(v || "").trim();
  return [[t(a.street), t(a.unit)].filter(Boolean).join(", "), [t(a.city), t(a.state), t(a.zip || a.postalCode)].filter(Boolean).join(" "), t(a.country)].filter(Boolean);
}
/** Their phone number: the one kept with the note, else a booking's, else an order's, else a message's. */
export function phoneOf(c: Pick<CustomerRow, "orders" | "bookings">, messages: readonly ContactMessage[], kept = ""): string {
  return [kept, ...((c.bookings || []) as Booking[]).map((b) => b.customer?.phone), ...c.orders.map((o) => o?.customer?.phone || o?.shippingAddress?.phone), ...messages.map((m) => m.phone)]
    .map((p) => String(p || "").trim()).find(Boolean) || "";
}
