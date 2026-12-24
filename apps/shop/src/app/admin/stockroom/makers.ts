// Tax & Bookkeeping › Shares and royalties (round two, 24 December 2026): each maker with everything of theirs in one row,
// so the page, the Overview's "Pay your makers" and the balance sheet say the same amount. The sums are the stockroom's own
// settle-up rules (authorMoney.ts); this file only adds a maker's products up and writes payments down. Pure: the saves are
// `mutate` steps for stockroomWriteApi.
import { calcArtistEarnings } from "@stockroom/earnings.js";
import { fmt, roundCents } from "@stockroom/money.js";

import { authorMoneyPlan, pastSettlements, recordSettlement, undoSettlement } from "./authorMoney";
import { makerKey } from "./makerView";
import type { StockroomRecords } from "./stockroomData";
import { SHOP_CURRENCY } from "../moneySign";

type Row = Record<string, any>;

export type ArtistRow = { bookId: string; artist: string; title: string; currency: string; sold: number; split: string; owed: number; direction: string; lastSettled: string; paid: { date: string; amount: number }[] };

/** One row per product with a share set, the most owed first (the Helper's answer reads these). */
export function artistRows(records: StockroomRecords): ArtistRow[] {
  const rows: ArtistRow[] = [];
  for (const book of records.books as Row[]) {
    const state = (records.states[book.id] || {}) as Row;
    const plan = authorMoneyPlan(book, state);
    if (!plan) continue;
    const past = pastSettlements(state);
    rows.push({
      bookId: book.id, artist: String(book.author || ""), title: String(book.title || book.id), currency: String(book.currency || SHOP_CURRENCY),
      // Copies sold since the last settle-up (the sales the plan holds), by the stockroom's own test.
      sold: ((state.hist || []) as Row[]).filter((h) => !h.voided && !h.gratuity && h.artistPending && h.qty > 0 && h.price > 0).reduce((n, h) => n + Number(h.qty), 0),
      split: splitWords(book),
      owed: plan.error ? 0 : plan.balance.amount, direction: plan.error ? "settled" : plan.balance.direction,
      lastSettled: String(past[0]?.date || ""),
      paid: past.filter((p) => p.settlement?.balance?.direction === "to-artist").map((p) => ({ date: String(p.date || ""), amount: Number(p.settlement.balance.amount) || 0 })),
    });
  }
  return rows.sort((a, b) => (a.direction === "to-artist" ? 0 : 1) - (b.direction === "to-artist" ? 0 : 1) || b.owed - a.owed);
}

const tiersOf = (book: Row): Row[] => (Array.isArray(book.profitTiers) ? book.profitTiers : []);
/** "60 / 40", the shop's part first, or "Tiered" when the share changes as it sells. */
function splitWords(book: Row): string {
  const tiers = tiersOf(book), pct = tiers.length === 1 ? Number(tiers[0]?.artistPct) : NaN;
  return Number.isFinite(pct) && pct > 0 && pct < 100 ? `${roundCents(100 - pct)} / ${pct}` : tiers.length > 1 ? "Tiered" : "";
}
/** Their share in words: "40%", or "30% up to CA$1,000 of sales, then 50%". */
export function shareWords(book: Row): string {
  const tiers = tiersOf(book), cur = String(book.currency || SHOP_CURRENCY);
  return tiers.map((t, i) => `${Number(t.artistPct) || 0}%${tiers.length > 1 ? (Number(t.revenueUpTo) > 0 ? ` up to ${fmt(Number(t.revenueUpTo), cur)} of sales` : /break/i.test(String(t.label || "")) && !i ? " until its making cost is back" : "") : ""}`).join(", then ");
}

export type MakerProduct = {
  bookId: string; title: string; split: string; share: string; /** One plain percent, or null when it changes as it sells. */ percent: number | null;
  /** Of theirs, in all: what they earned, and what they already had (paid, or kept from sales they made). */ earned: number; had: number; sold: number;
  /** What a settle-up now would move: a minus means they owe the shop. */ owed: number;
  /** Shop money they hold from sales they made, their costs to pay back, and other money they owe. */ holds: number; costs: number; debt: number;
  planId: string; hasWork: boolean; /** Two settle-ups overlap: undo one first. */ clash: boolean;
};
export type MakerPaymentRow = { id: string; bookId: string; title: string; date: string; /** What changed hands; a minus was paid to the shop. */ moved: number;
  /** What counts as their pay for the year (paid-back costs left out). */ pay: number; method: string; notes: string; /** A settle-up of everything owed then; false for a plain amount. */ settled: boolean };
export type Maker = {
  /** One per maker and currency. */ id: string; /** makerView.ts makerKey; what their details and their page are kept under. */ key: string; name: string; currency: string;
  products: MakerProduct[]; earned: number; had: number; owed: number; clash: boolean; payments: MakerPaymentRow[];
};

/** Everyone who gets a share, whoever is owed the most first; then who is square, then who owes the shop. */
export function makerList(records: Pick<StockroomRecords, "books" | "states">): Maker[] {
  const by = new Map<string, Maker>();
  for (const book of records.books as Row[]) {
    const state = (records.states[book.id] || {}) as Row, plan = authorMoneyPlan(book, state);
    if (!plan) continue;
    const key = makerKey(book.author), currency = String(book.currency || SHOP_CURRENCY), title = String(book.title || book.id);
    // A share with nobody's name on it can't be anyone else's, so it stays a row of its own.
    const id = `${key || `?${book.id}`}|${currency}`;
    const m = by.get(id) || { id, key, name: String(book.author || "").trim().replace(/\s+/g, " "), currency, products: [], earned: 0, had: 0, owed: 0, clash: false, payments: [] };
    const sums = calcArtistEarnings(book, { hist: [], ...state }) as Row, tiers = tiersOf(book), b = plan.balance as Row, clash = !!plan.error;
    const earned = roundCents(Number(sums?.totalArtistEarned) || 0), had = roundCents(earned - (Number(sums?.owedToArtist) || 0));
    const owed = clash ? 0 : b.direction === "to-artist" ? b.amount : b.direction === "to-publisher" ? -b.amount : 0;
    m.products.push({
      bookId: book.id, title, split: splitWords(book), share: shareWords(book), percent: tiers.length === 1 ? Number(tiers[0].artistPct) || 0 : null, earned, had,
      sold: ((state.hist || []) as Row[]).filter((h) => !h.voided && !h.gratuity && h.qty > 0 && h.price > 0).reduce((n, h) => n + Number(h.qty), 0),
      owed, holds: Number(b.publisherHeld) || 0, costs: Number(b.expensesOwed) || 0, debt: Number(b.otherDebt) || 0, planId: plan.id, hasWork: plan.hasWork, clash,
    });
    m.earned = roundCents(m.earned + earned); m.had = roundCents(m.had + had); m.owed = roundCents(m.owed + owed); m.clash ||= clash;
    for (const p of (state.artistPayouts || []) as Row[]) {
      if (!p || p.voided) continue;
      const s = p.settlement?.balance, pay = Number(p.amount) || 0;
      m.payments.push({ id: String(p.id ?? ""), bookId: book.id, title, date: String(p.date || ""), pay, method: String(p.method || ""), notes: String(p.notes || ""), settled: !!p.settlement,
        moved: s ? (s.direction === "to-artist" ? Number(s.amount) || 0 : s.direction === "to-publisher" ? -(Number(s.amount) || 0) : 0) : pay });
    }
    by.set(id, m);
  }
  for (const m of by.values()) m.payments.sort((a, b) => b.date.localeCompare(a.date));
  const place = (m: Maker) => (m.owed > 0 ? 0 : m.owed === 0 ? 1 : 2);
  return [...by.values()].sort((a, b) => place(a) - place(b) || Math.abs(b.owed) - Math.abs(a.owed) || a.name.localeCompare(b.name));
}

/** What the shop owes its makers, per currency, the shop's own first. */
export function owedTotals(makers: Maker[]): { currency: string; amount: number }[] {
  const by = new Map<string, number>();
  for (const m of makers) if (m.owed > 0) by.set(m.currency, roundCents((by.get(m.currency) || 0) + m.owed));
  return [...by].map(([currency, amount]) => ({ currency, amount })).sort((a, b) => Number(b.currency === SHOP_CURRENCY) - Number(a.currency === SHOP_CURRENCY) || b.amount - a.amount);
}

/** "CA$2,210 paid of CA$3,278 earned", or how much of what they were paid ahead is earned back. */
export function progressWords(m: Pick<Maker, "earned" | "had" | "currency">): { text: string; part: number } {
  const whole = (n: number) => fmt(Math.round(n), m.currency).replace(/\.00$/, "");
  if (m.had > m.earned + 0.005) return { text: `${whole(m.earned)} earned of ${whole(m.had)} paid ahead`, part: m.had > 0 ? m.earned / m.had : 0 };
  return m.earned > 0 ? { text: `${whole(m.had)} paid of ${whole(m.earned)} earned`, part: m.had / m.earned } : { text: "Nothing sold yet", part: 0 };
}

export const PAY_WAYS = ["Bank transfer", "e-Transfer", "Cheque", "Cash", "Card or payment app", "Something else"] as const;

/** One save step for each product with something to settle: a maker's payment is written on every product it covers. */
export function paySteps(maker: Maker, books: Row[], opts: { date: string; method: string; notes: string }): { bookId: string; title: string; step: (state: Row) => Row }[] {
  return maker.products.filter((p) => p.hasWork && !p.clash).flatMap((p) => {
    const book = books.find((b) => b.id === p.bookId);
    return book ? [{ bookId: p.bookId, title: p.title, step: recordSettlement(book, p.planId, opts) }] : [];
  });
}

const realDay = (day: string) => /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(`${day}T12:00:00Z`)) && new Date(`${day}T12:00:00Z`).toISOString().slice(0, 10) === day;

/** A plain amount paid to a maker (part of what is owed, or money ahead of sales), shared over what each product is owed. */
export function amountSteps(maker: Maker, books: Row[], amount: number, opts: { id: string; date: string; method: string; notes: string }): { bookId: string; title: string; step: (state: Row) => Row }[] {
  const owed = maker.products.filter((p) => p.owed > 0 && !p.clash).sort((a, b) => b.owed - a.owed);
  const parts = new Map<string, number>();
  let left = roundCents(amount);
  for (const p of owed) { const n = Math.min(left, p.owed); if (n > 0) parts.set(p.bookId, n); left = roundCents(left - n); }
  const first = owed[0] || maker.products[0];
  if (left > 0 && first) parts.set(first.bookId, roundCents((parts.get(first.bookId) || 0) + left));
  return [...parts].flatMap(([bookId, n]) => {
    const book = books.find((b) => b.id === bookId);
    return book ? [{ bookId, title: String(book.title || bookId), step: payAmount(book, { ...opts, id: `${opts.id}-${bookId}`, amount: n }) }] : [];
  });
}
/** One payment that isn't a settle-up: it counts as paid, and a later sale or settle-up takes it into account. */
export function payAmount(book: Row, { id, date, amount, method, notes }: { id: string; date: string; amount: number; method: string; notes: string }) {
  return (state: Row): Row => {
    if (!realDay(date)) throw new Error("Pick a real date.");
    if (!(amount > 0)) throw new Error("Write how much you paid.");
    const list = (state.artistPayouts ||= []) as Row[];
    // The same press twice, or saved again after the line dropped, writes it once.
    if (!list.some((p) => String(p.id) === id)) list.push({ id, date, amount: roundCents(amount), method, notes, cur: String(book.currency || SHOP_CURRENCY), recordedAt: Date.now() });
    return state;
  };
}
/** Takes back any recorded payment: a settle-up opens again what it cleared, a plain amount just comes off. */
export function undoPayment(id: string) {
  return (state: Row): Row => {
    const p = ((state.artistPayouts || []) as Row[]).find((x) => String(x.id) === id && !x.voided);
    if (!p) throw new Error("That payment is no longer there.");
    if (p.settlement) return undoSettlement(id)(state);
    p.voided = true; p.voidedAt = new Date().toISOString();
    return state;
  };
}

/** Sets who made some products and their part of each sale; `percent` 0 ends the share. The rest of the catalogue is kept. */
export function withShares(ids: string[], name: string, percent: number) {
  return (current: unknown): Row => {
    const catalog = { ...((current as Row) || {}) };
    if (percent && !name.trim()) throw new Error("Write their name.");
    if (!(percent >= 0 && percent <= 100)) throw new Error("Their share is between 1 and 100%.");
    for (const id of ids) {
      if (!catalog[id]) throw new Error("One of these is no longer in the stockroom.");
      catalog[id] = { ...catalog[id], author: name.trim() || catalog[id].author || "", profitTiers: percent ? [{ revenueUpTo: null, artistPct: percent }] : [] };
    }
    return catalog;
  };
}

/** The email server keeps 4,000 letters, so a long list says less about each product, then counts the rest. */
const LONGEST = 3600;
/** What a maker is sent: the one amount, then every product with its sums. In plain words, with nothing about buyers. */
export function makerStatement(m: Maker, { shop, day, paid }: { shop: string; /** "December 24, 2026" */ day: string; /** How it was paid, once it is; "" when nobody said. */ paid?: string }): string {
  const money = (n: number) => fmt(n, m.currency), sum = money(Math.abs(m.owed));
  const head = [`Hi ${m.name || "there"},`, "", `Here is your statement${shop ? ` from ${shop}` : ""}, ${day}.`, "", paid !== undefined
    ? m.owed < 0 ? `You paid us ${sum}${paid ? ` by ${paid}` : ""}. Thank you.` : `We paid you ${sum}${paid ? ` by ${paid}` : ""}.`
    : m.owed > 0 ? `We owe you ${sum}.` : m.owed < 0 ? (aheadOnly(m) ? `You have been paid ${sum} ahead. Your next sales earn it back.` : `You owe us ${sum}.`) : "Nothing is owed either way."];
  const full = m.products.map((p) => ["", p.title, `Sold so far: ${p.sold}`, `Your share (${p.share}): ${money(p.earned)}`, `Already paid to you or kept by you: ${money(p.had)}`,
    ...(p.costs > 0 ? [`Costs of yours we pay back: ${money(p.costs)}`] : []), ...(p.holds > 0 ? [`Our part of sales you made yourself: ${money(p.holds)}`] : []), ...(p.debt > 0 ? [`Other money you owe us: ${money(p.debt)}`] : [])].join("\n"));
  const end = ["", "If something looks wrong, reply to this email."];
  const whole = [...head, ...full, ...end].join("\n");
  if (whole.length <= LONGEST) return whole;
  const short = m.products.map((p) => `${p.title}: ${p.sold} sold, your share ${money(p.earned)}, already yours ${money(p.had)}`), kept: string[] = [];
  let room = LONGEST - [...head, ...end].join("\n").length - 60;
  for (const l of short) { if (l.length + 1 > room) break; kept.push(l); room -= l.length + 1; }
  return [...head, "", ...kept, ...(kept.length < short.length ? [`And ${short.length - kept.length} more. Ask us for the full list.`] : []), ...end].join("\n");
}
/** They owe the shop only because they were paid before it sold: nothing to collect. */
export const aheadOnly = (m: Pick<Maker, "products" | "owed">): boolean => m.owed < 0 && m.products.every((p) => p.holds <= 0 && p.debt <= 0);
