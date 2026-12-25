// What a money drawer says beyond its own record: how a customer usually pays, the one thing to do next with a stockist,
// and starting words to write to either. Pure and tested; the pages draw it.
import { fmt, fmtD } from "@stockroom/money.js";
import type { Idea } from "../writePeople";
import type { InvoiceRow } from "./invoiceMake";
import type { QuoteRow } from "./quoteMake";
import type { RepeatRow } from "./recurringInvoices";
import { addMoney, type Owed, type Stockist, type StockistTitle } from "./stockists";

const DAY = 86_400_000;
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const dayNum = (d: string) => Date.parse(`${d.slice(0, 10)}T00:00:00Z`);
const localDay = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const daysApart = (from: string, to: string) => Math.round((dayNum(to) - dayNum(from)) / DAY);

export type PayHistory = { others: InvoiceRow[]; paid: Owed[]; paidCount: number; owed: Owed[]; owedCount: number;
  /** The middle one of how long they took to pay, in days; null until one paid invoice says when. */ usualDays: number | null };

/** The customer's other invoices, newest first, with what they paid, still owe and how long they usually take. */
export function payHistory(row: InvoiceRow, rows: InvoiceRow[]): PayHistory {
  const others = rows.filter((r) => r.id !== row.id && r.billedTo !== "—" && r.person === row.person && same(r.billedTo, row.billedTo) && r.status !== "cancelled");
  const paid: Owed[] = [], owed: Owed[] = [];
  const took: number[] = [];
  let paidCount = 0, owedCount = 0;
  for (const r of others) {
    if (r.status === "paid") { paidCount++; addMoney(paid, r.code, r.total); if (r.paidAt && r.date) { const n = daysApart(r.date, localDay(r.paidAt)); if (n >= 0) took.push(n); } }
    else if (r.status === "sent") { owedCount++; addMoney(owed, r.code, r.total); }
  }
  took.sort((a, b) => a - b);
  return { others, paid, paidCount, owed, owedCount, usualDays: took.length ? took[Math.floor((took.length - 1) / 2)] : null };
}

export type StockistNext =
  | { kind: "late"; invoiceId: string; title: string; words: string }
  | { kind: "bill" | "ask"; title: string; words: string }
  | { kind: "send"; bookId: string; title: string; words: string };

/** After this long with nothing reported sold, a shop is worth asking. */
export const QUIET_DAYS = 60;

const nearlyGone = (t: StockistTitle) => t.sold >= 2 && t.onShelf <= Math.max(1, Math.floor(t.sent * 0.2));

/** The one thing to do next with a stockist, the money first; null when there is nothing. */
export function stockistNext(s: Stockist, today: string): StockistNext | null {
  const late = [...s.overdue].sort((a, b) => (b.daysLate || 0) - (a.daysLate || 0))[0];
  if (late?.payable) return { kind: "late", invoiceId: late.id, title: `${late.num || "An invoice"} is ${late.daysLate || 0} ${late.daysLate === 1 ? "day" : "days"} late`, words: `${fmt(late.total, late.code)}${late.promisedUntil ? `, promised by ${fmtD(late.promisedUntil)}` : ""}` };
  const unbilled = s.ledger.filter((r) => r.type === "Sale" && r.status === "pending" && !r.voided && !r.invoiceNum).reduce((n, r) => n + r.qty, 0);
  if (s.owed.length && unbilled && !s.invoices.some((i) => i.payable)) return { kind: "bill", title: `${unbilled} sold and not billed yet`, words: `${s.owed.map((o) => fmt(o.amount, o.code)).join(" + ")} to ask for` };
  const gone = s.titles.filter(nearlyGone).sort((a, b) => b.sold - a.sold)[0];
  if (gone) return { kind: "send", bookId: gone.bookId, title: gone.onShelf ? `Only ${gone.onShelf} left of ${gone.bookTitle}` : `${gone.bookTitle} is sold out there`, words: `They sold ${gone.sold} of ${gone.sent}` };
  // Quiet since the last sale, or since the first delivery when nothing ever sold.
  const moves = s.ledger.filter((r) => !r.voided && r.date && (r.type === "Sale" || r.type === "Shipment"));
  const since = moves.find((r) => r.type === "Sale")?.date || moves[moves.length - 1]?.date;
  if (s.onShelf > 0 && since && daysApart(since, today) >= QUIET_DAYS) return { kind: "ask", title: `Nothing reported sold since ${fmtD(since)}`, words: `${s.onShelf} should still be on their shelf` };
  return null;
}

/** Sold there in each of the last `count` months, oldest first. */
export function stockistMonths(s: Stockist, today: string, count = 6): Array<{ month: string; qty: number }> {
  const last = Number(today.slice(0, 4)) * 12 + Number(today.slice(5, 7)) - 1;
  return Array.from({ length: count }, (_, i) => {
    const m = last - count + 1 + i, month = `${Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, "0")}`;
    return { month, qty: s.ledger.filter((r) => r.type === "Sale" && !r.voided && r.date.startsWith(month)).reduce((n, r) => n + r.qty, 0) };
  });
}

/** Honest starting words for a stockist, signed with the shop's name. */
export function stockistIdeas(s: Stockist, shopName: string): Idea[] {
  const hi = `Hi ${s.contact || s.name},`, bye = `Thank you,\n${shopName}`;
  const shelf = s.titles.filter((t) => t.onShelf > 0).map((t) => `${t.bookTitle}: ${t.onShelf}`).join("\n");
  return [
    ...(shelf ? [{ label: "Ask what sold", subject: "How many have sold?", body: `${hi}\n\nCould you count what is left on your shelf and tell me what has sold? By my records you still have:\n\n${shelf}\n\n${bye}` }] : []),
    { label: "Offer more", subject: "Would you like more?", body: `${hi}\n\nAre you running low on anything? Tell me what you would like more of and I will send it over.\n\n${bye}` },
    { label: "Something new", subject: "Something new for your shop", body: `${hi}\n\nI have something new I think would do well with you: …\n\nWould you like a few to try?\n\n${bye}` },
  ];
}

/** A second email about a quote that has had no answer: short, and it doesn't send the lines again. */
export function quoteFollowUp(r: QuoteRow, shopName: string, today: string): Idea {
  const until = r.validUntil && r.validUntil >= today ? ` It is good until ${fmtD(r.validUntil)}.` : "";
  return {
    label: "Follow up", subject: `Our quote ${r.num}`.trim(),
    body: `Hi ${r.quote.storeContact || r.billedTo},\n\nDid you get a chance to look at our quote${r.num ? ` ${r.num}` : ""} for ${fmt(r.total, r.code)}?${until}\n\nReply to say yes, or tell me if you would like anything changed.\n\nThank you,\n${shopName}`,
  };
}

/** Days since the quote last went out, by email or by hand; null when that was never noted. */
export function daysSinceSent(r: QuoteRow, now: number): number | null {
  const emails = (Array.isArray(r.quote.emails) ? r.quote.emails : []) as Array<{ at?: number }>;
  const at = Math.max(Number(r.quote.sentAt) || 0, ...emails.map((e) => Number(e?.at) || 0)) || (r.date ? dayNum(r.date) : 0);
  return at > 0 ? Math.max(0, Math.floor((now - at) / DAY)) : null;
}

export type MadeInvoice = { date: string; num: string; invoice: InvoiceRow | null };
/** The invoices a repeating one has made, newest first, each with how it stands now (null once it was deleted). */
export function madeInvoices(r: RepeatRow, rows: InvoiceRow[]): MadeInvoice[] {
  const made = (Array.isArray(r.pattern.made) ? r.pattern.made : []) as Array<{ date?: unknown; num?: unknown; invoiceId?: unknown }>;
  return made.map((m) => ({ date: String(m?.date || ""), num: String(m?.num || ""), invoice: rows.find((i) => m?.invoiceId && i.id === String(m.invoiceId)) || null })).reverse();
}
