// Money in and out: what each bank line most likely is. Pure. A line of money in is looked for among the card payouts
// (reconcileModel.ts: same amount, a day before to five days after the payout's day); a line of money out among the
// expenses already in the books (same amount and currency, within four days), and failing that it is offered as a new
// expense under the category the shop's sorting rules give its words (taxRules.ts). Nothing here saves anything: the
// owner confirms each one, and a payout or an expense is offered to one bank line only. Since 24 December 2026 it also
// knows money moved between two of the shop's own accounts, open bills and invoices, and payments to makers.
import type { BankLine, BankMatch } from "./bankFeedApi";
import type { MoneyDueRow } from "./moneyDue";
import type { PayoutRow } from "./reconcileModel";
import { categoryFromRules, normalizeRuleText } from "./taxRules";
import { EXPENSE_CATEGORIES } from "./taxExpense";
import { savedReturns } from "./salesTaxReturns";
import { regionsFor } from "../../../shared/postalRegion";

type Row = Record<string, any>;

export type Suggestion =
  | { kind: "payout"; payoutId: string; date: string; sales: number }
  | { kind: "expense"; expenseId: string; desc: string; date: string; hasReceipt: boolean }
  | { kind: "new"; /** The sorting rules' category, or "" when no rule fits. */ cat: string }
  /** A payment to a tax office for a filed return (`cents` below zero: a refund it sent back). */
  | { kind: "taxReturn"; key: string; label: string; cents: number }
  /** The same amount, the other way, in another of the shop's accounts. */
  | { kind: "transfer"; other: BankLine }
  | { kind: "bill"; bill: MoneyDueRow }
  | { kind: "invoice"; invoice: MoneyDueRow }
  | { kind: "maker"; payment: MakerPayment }
  | { kind: "none" };
/** A payment to a maker already written down on Shares and royalties. `ref`: the title and the payment's id. */
export type MakerPayment = { ref: string; who: string; title: string; date: string; cents: number; currency: string };
export type SuggestedLine = { line: BankLine; suggestion: Suggestion };

const DAY = 86_400_000;
const dayNumber = (iso: string) => Math.round(Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) / DAY);
const PAYOUT_EARLY = 1, PAYOUT_LATE = 5, EXPENSE_DAYS = 4, TRANSFER_DAYS = 4, MAKER_DAYS = 6;
const dueCents = (r: MoneyDueRow) => Math.round(r.amount * 100);
const accountKey = (l: BankLine) => l.accountId || `${l.bankId}|${l.account}`;
/** The ids of costs that bank lines were already sorted as (a split line names several). */
export const costsUsed = (matches: BankMatch[]) => new Set(matches.filter((m) => ["expense", "added", "bill", "refund"].includes(m.kind) && m.ref).flatMap((m) => String(m.ref).split(",")));

/** Words two descriptions share ("canva" in "CANVA* 02913 SYDNEY" and "Canva subscription"); short words don't count. */
function sharesWord(a: string, b: string): boolean {
  const words = new Set(normalizeRuleText(a).split(" ").filter((w) => w.length >= 4));
  return normalizeRuleText(b).split(" ").some((w) => words.has(w));
}

/** Words a bank shows for a payment to or from a tax office (CRA, a province, a state's revenue department). */
const TAX_OFFICE = /RECEIVER GEN|CANADA REVENUE|\bCRA\b|REVENU QU|MINIST(ER|RY) OF FINANCE|DEP(ARTMEN)?T\.? (OF )?REV|\bDOR\b|COMPTROLLER|TAX COMM|FRANCHISE TAX|TAXATION|SALES TAX|\bGST\b|\bHST\b|\bPST\b/i;
export const looksLikeTaxOffice = (words: string) => TAX_OFFICE.test(words);

const OFFICE_NAMES: Record<string, string> = { "ca-cra": "Canada Revenue Agency", "ca-BC": "British Columbia", "ca-SK": "Saskatchewan", "ca-MB": "Manitoba", "ca-QC": "Revenu Québec" };
const US_NAMES = new Map(regionsFor("United States") || []);
/** "ca-cra:2026-01-01~2026-03-31" -> "Canada Revenue Agency, Jan to Mar 2026". */
export function returnLabel(key: string): string {
  const [office, period = ""] = key.split(":");
  const name = OFFICE_NAMES[office] || US_NAMES.get(office.replace(/^us-/, "")) || office;
  const [start, end] = period.split("~");
  const month = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleString("en", { month: "short", timeZone: "UTC" });
  return start && end ? `${name}, ${month(start)}${start.slice(0, 7) === end.slice(0, 7) ? "" : ` to ${month(end)}`} ${end.slice(0, 4)}` : name;
}

/**
 * Filed returns still owed (or a refund still to come), for the bank feed: money out of the same amount as what is left,
 * or a smaller one whose words name a tax office (a part payment), from the day it was filed to 120 days after; money in
 * of exactly the refund. Pure.
 */
function taxReturnFor(line: BankLine, taxCenter: Row | null, used: Set<string>): Suggestion | null {
  const day = dayNumber(line.date);
  const office = looksLikeTaxOffice(line.name);
  let best: Suggestion | null = null, bestScore = -Infinity;
  for (const [key, saved] of Object.entries(savedReturns(taxCenter))) {
    if (!saved?.filedAt || typeof saved.netCents !== "number" || used.has(key)) continue;
    const paid = (saved.payments || []).reduce((t, p) => t + Math.round(Number(p.cents) || 0), 0);
    const left = saved.netCents - paid;
    const gap = day - dayNumber(saved.filedAt);
    if (gap < -2 || gap > 120) continue;
    let score = -Infinity;
    if (line.cents < 0 && left > 0) {
      const spent = -line.cents;
      if (spent === left) score = 20 + (office ? 10 : 0) - gap / 100;
      else if (office && spent < left) score = 5 - gap / 100;
    } else if (line.cents > 0 && left < 0 && line.cents === -left) score = 20 + (office ? 10 : 0) - gap / 100;
    if (score > bestScore) { bestScore = score; best = { kind: "taxReturn", key, label: returnLabel(key), cents: -line.cents }; }
  }
  return best;
}

export function suggestMatches({ lines, payouts, taxCenter, matches, currency, bills = [], invoices = [], makers = [] }: {
  lines: BankLine[]; payouts: PayoutRow[]; taxCenter: Row | null; matches: BankMatch[]; /** The payouts' currency. */ currency: string;
  /** Bills and invoices not paid yet (moneyDue.ts), and payments to makers already written down. */
  bills?: MoneyDueRow[]; invoices?: MoneyDueRow[]; makers?: MakerPayment[];
}): SuggestedLine[] {
  const usedPayouts = new Set(matches.filter((m) => m.kind === "payout").map((m) => m.ref));
  // A return a bank line was already matched to may still take a later part payment, so only this run's picks count.
  const usedReturns = new Set<string>();
  const usedExpenses = costsUsed(matches);
  const usedMakers = new Set(matches.filter((m) => m.kind === "maker").map((m) => m.ref));
  const usedDue = new Set<string>();
  /** A bill or an invoice for exactly this amount: one whose name the bank also shows first, then the one due soonest. */
  const dueFor = (list: MoneyDueRow[], line: BankLine) => {
    const same = list.filter((r) => !usedDue.has(`${r.kind}:${r.id}`) && dueCents(r) === Math.abs(line.cents) && r.code.toUpperCase() === line.currency.toUpperCase())
      .sort((a, b) => Number(sharesWord(line.name, b.who)) - Number(sharesWord(line.name, a.who)) || (a.dueDate || "9").localeCompare(b.dueDate || "9"));
    if (same[0]) usedDue.add(`${same[0].kind}:${same[0].id}`);
    return same[0] || null;
  };
  const expenses: Row[] = Array.isArray(taxCenter?.businessExpenses) ? taxCenter!.businessExpenses : [];
  // Oldest first, so the earlier of two same-amount lines takes the earlier payout.
  const ordered = [...lines].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const found = new Map<string, Suggestion>();
  /** Money that left one of the shop's accounts and reached another: both lines are one move. */
  const twoSides = (line: BankLine, day: number) => {
    const other = ordered.filter((o) => o.id !== line.id && !o.pending && !found.has(o.id) && o.cents === -line.cents && o.currency === line.currency && accountKey(o) !== accountKey(line) && Math.abs(dayNumber(o.date) - day) <= TRANSFER_DAYS)
      .sort((a, b) => Math.abs(dayNumber(a.date) - day) - Math.abs(dayNumber(b.date) - day))[0];
    if (!other) return false;
    found.set(line.id, { kind: "transfer", other }); found.set(other.id, { kind: "transfer", other: line });
    return true;
  };
  for (const line of ordered) {
    if (line.pending) { found.set(line.id, { kind: "none" }); continue; }
    if (found.has(line.id)) continue;
    const day = dayNumber(line.date);
    const tax = taxReturnFor(line, taxCenter, usedReturns);
    if (tax?.kind === "taxReturn") { usedReturns.add(tax.key); found.set(line.id, tax); continue; }
    if (line.cents > 0) {
      let best: PayoutRow | null = null, bestGap = Infinity;
      for (const p of payouts) {
        if (usedPayouts.has(p.payoutId) || p.netCents !== line.cents || line.currency.toUpperCase() !== currency.toUpperCase()) continue;
        // A payout still on its way has no day yet: the amount alone is enough.
        const gap = p.date ? day - dayNumber(p.date) : 0;
        if (gap < -PAYOUT_EARLY || gap > PAYOUT_LATE) continue;
        if (Math.abs(gap) < bestGap) { best = p; bestGap = Math.abs(gap); }
      }
      if (best) { usedPayouts.add(best.payoutId); found.set(line.id, { kind: "payout", payoutId: best.payoutId, date: best.date, sales: best.orders.length }); continue; }
      if (twoSides(line, day)) continue;
      const invoice = dueFor(invoices, line);
      found.set(line.id, invoice ? { kind: "invoice", invoice } : { kind: "none" });
      continue;
    }
    if (twoSides(line, day)) continue;
    const spent = -line.cents;
    let best: Row | null = null, bestScore = -Infinity;
    for (const e of expenses) {
      if (e == null || e.id == null || usedExpenses.has(String(e.id)) || e.voided) continue;
      const amount = Math.round(Number(e.origAmount ?? e.amount) * 100);
      if (amount !== spent || String(e.origCurrency || e.currency || "").toUpperCase() !== line.currency.toUpperCase()) continue;
      const gap = Math.abs(day - dayNumber(String(e.date || "")));
      if (!(gap <= EXPENSE_DAYS)) continue;
      const score = (sharesWord(line.name, `${e.desc || ""} ${e.vendor || ""}`) ? 10 : 0) - gap;
      if (score > bestScore) { best = e; bestScore = score; }
    }
    if (best) { usedExpenses.add(String(best.id)); found.set(line.id, { kind: "expense", expenseId: String(best.id), desc: String(best.desc || "Expense"), date: String(best.date || ""), hasReceipt: Boolean(best.receipt) }); continue; }
    const paid = makers.filter((m) => !usedMakers.has(m.ref) && m.cents === spent && m.currency === line.currency && Math.abs(day - dayNumber(m.date)) <= MAKER_DAYS)
      .sort((a, b) => Number(sharesWord(line.name, b.who)) - Number(sharesWord(line.name, a.who)))[0];
    if (paid) { usedMakers.add(paid.ref); found.set(line.id, { kind: "maker", payment: paid }); continue; }
    const bill = dueFor(bills, line);
    if (bill) found.set(line.id, { kind: "bill", bill });
    else found.set(line.id, { kind: "new", cat: categoryFromRules(taxCenter, line.name, EXPENSE_CATEGORIES) || "" });
  }
  // Shown newest first, like a bank statement.
  return [...lines].sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id)).map((line) => ({ line, suggestion: found.get(line.id) || { kind: "none" } }));
}

const MOVES = /TRANSFER|TRANSF|TFR|XFER|VIREMENT|PAYMENT|PYMT|\bTRF\b/i;
/**
 * The lines "Accept all" covers: nothing in the books changes, a line is only tied to what is already there. Money between
 * two accounts counts when the bank calls it a transfer or a payment; the same amount alone could be chance. Pure.
 */
export const sureMatches = (rows: SuggestedLine[]): BankMatch[] => rows.flatMap(({ line, suggestion: s }): BankMatch[] =>
  s.kind === "payout" ? [{ lineId: line.id, kind: "payout", ref: s.payoutId }]
    : s.kind === "expense" ? [{ lineId: line.id, kind: "expense", ref: s.expenseId }]
      : s.kind === "maker" ? [{ lineId: line.id, kind: "maker", ref: s.payment.ref }]
        : s.kind === "transfer" && (MOVES.test(line.name) || MOVES.test(s.other.name)) ? [{ lineId: line.id, kind: "transfer", ref: "" }] : []);

/** Payments to makers written down in the shop's records, as bank lines would show them. Pure. */
export function makerPayments(books: Row[], states: Record<string, Row | undefined>, codeOf: (book: Row) => string): MakerPayment[] {
  return books.flatMap((b) => ((states[b.id]?.artistPayouts || []) as Row[]).filter((p) => p && !p.voided && Number(p.amount) > 0).map((p) => ({
    ref: `${b.id}:${p.id}`.slice(0, 120), who: String(b.author || b.title || ""), title: String(b.title || b.id), date: String(p.date || "").slice(0, 10),
    cents: Math.round(Number(p.amount) * 100), currency: codeOf(b),
  })));
}

/** What a sorted line was called, for the account's list. Pure. */
export function sortedWords(kind: string, ref: string | undefined, look: { cost?: (id: string) => string | undefined }): string {
  switch (kind) {
    case "payout": return "Card payout";
    case "expense": case "added": case "bill": { const names = (ref || "").split(",").map((id) => look.cost?.(id)).filter(Boolean); return names.length ? `${kind === "bill" ? "Bill: " : ""}${names.join(", ")}` : kind === "bill" ? "A bill" : "A cost"; }
    case "refund": return "Refund of a cost";
    case "taxReturn": return "Sales tax";
    case "invoice": return "An invoice, paid";
    case "maker": return "Paid a maker";
    case "transfer": return "Between your accounts";
    case "personal": return "Personal";
    case "own": return "Your own money";
    case "skipped": return "Left out";
    case "other": return ref || "Something else";
    default: return "To sort";
  }
}

/** A bank's words tidied for an expense's description: "CANVA* 02913 SYDNEY" stays readable, runs of spaces go. Pure. */
export const lineWords = (name: string) => name.replace(/\s+/g, " ").trim().slice(0, 120) || "Bank payment";
