// Tax & Bookkeeping › Money in and out: what is in each bank account, day by day, and whether it agrees with what the bank
// says. Pure. An account's balance is where it started plus its lines since (bankFiles.js keeps the start), so nothing here
// is typed twice; an account whose start isn't known yet has no balance, and says so instead of showing zero.
import type { AccountLine, BankAccount, BankView } from "./bankFeedApi";

type Row = Record<string, any>;
export type AccountView = BankAccount & {
  /** Its lines, newest first. */ lines: AccountLine[];
  /** What is in it now, in cents; null until the bank's figure is known. */ balance: number | null;
  /** The day `balance` is true for: its last line or the bank's own word, whichever is later. */ asOf: string;
  /** What the bank said less what the lines come to on that day. 0 agrees; null when nothing can be compared. */ off: number | null;
};

const DAY = 86_400_000;
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY);
const settled = (lines: AccountLine[]) => lines.filter((l) => !l.pending);

/** What was in the account at the end of `day`, or null when that isn't known. */
export function balanceOn(account: Pick<BankAccount, "start">, lines: AccountLine[], day: string): number | null {
  if (!account.start || day < account.start.date) return null;
  return settled(lines).reduce((t, l) => (l.date > account.start!.date && l.date <= day ? t + l.cents : t), account.start.cents);
}

export function accountViews(view: Pick<BankView, "accounts" | "lines">): AccountView[] {
  const by = new Map<string, AccountLine[]>();
  for (const l of view.lines) { const own = by.get(l.accountId); if (own) own.push(l); else by.set(l.accountId, [l]); }
  return view.accounts.map((a) => {
    const lines = (by.get(a.id) || []).slice().sort((x, y) => y.date.localeCompare(x.date) || x.id.localeCompare(y.id));
    const last = settled(lines)[0]?.date || "";
    const asOf = [last, a.said?.date || "", a.start?.date || ""].sort().at(-1)!;
    const at = a.said ? balanceOn(a, lines, a.said.date) : null;
    return { ...a, lines, asOf, balance: asOf ? balanceOn(a, lines, asOf) : null, off: a.said && at !== null ? a.said.cents - at : null };
  });
}

/** Everything in the accounts of one currency together (a card counts below zero). Null when none of them is known yet. */
export function totalIn(accounts: AccountView[], currency: string): { cents: number; asOf: string } | null {
  const own = accounts.filter((a) => a.currency === currency && a.balance !== null);
  return own.length ? { cents: own.reduce((t, a) => t + a.balance!, 0), asOf: own.map((a) => a.asOf).sort().at(-1)! } : null;
}

export type DayPoint = { day: string; cents: number };
/** The total at the end of each day from `from` to `to`. Starts later when no account goes back that far. */
export function balanceDays(accounts: AccountView[], currency: string, from: string, to: string): DayPoint[] {
  const own = accounts.filter((a) => a.currency === currency && a.start && a.balance !== null);
  if (!own.length) return [];
  // The line begins where every account is known, so an account added later never looks like money that arrived.
  const first = [from, own.map((a) => a.start!.date).sort().at(-1)!].sort().at(-1)!;
  if (first > to) return [];
  const moves = new Map<string, number>();
  for (const a of own) for (const l of settled(a.lines)) if (l.date > first && l.date <= to) moves.set(l.date, (moves.get(l.date) || 0) + l.cents);
  let sum = own.reduce((t, a) => t + (balanceOn(a, a.lines, first) || 0), 0);
  const out: DayPoint[] = [{ day: first, cents: sum }];
  for (let d = addDays(first, 1); d <= to; d = addDays(d, 1)) out.push({ day: d, cents: sum += moves.get(d) || 0 });
  return out;
}

/** The same shape from the books, for a shop with no bank lines: what came in less what went out since `from`. */
export function ledgerDays(rows: Row[], from: string, to: string): DayPoint[] {
  if (from > to) return [];
  const moves = new Map<string, number>();
  for (const r of rows) {
    if (r.voided || r.affectsCashFlow === false || r.type === "Transfer") continue;
    const d = String(r.date || "").slice(0, 10);
    moves.set(d, (moves.get(d) || 0) + (r.isIncome ? 1 : -1) * Math.round((Number(r.baseAmount) || 0) * 100));
  }
  let sum = 0;
  const out: DayPoint[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push({ day: d, cents: sum += moves.get(d) || 0 });
  return out;
}

const lastDay = (month: string) => { const [y, m] = month.split("-").map(Number); return `${month}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`; };
/** The month an account's difference is laid at: the line that explains it, else the last month the bank's figure closes. */
function suspectMonth(a: AccountView): string {
  const clue = cluesFor(a, null)[0];
  if (clue && (clue.kind === "twice" || clue.kind === "line")) return clue.line.date.slice(0, 7);
  const month = a.said!.date.slice(0, 7);
  return lastDay(month) <= a.said!.date ? month : addDays(`${month}-01`, -1).slice(0, 7);
}
/**
 * What the bank says about one month: its lines still to sort, and whether the accounts agree. An account speaks for a month
 * when the bank's own figure was given on its last day or later. A difference counts against one month only, never the whole
 * year; `agrees` is null when nothing can be said.
 */
export function bankMonth(accounts: AccountView[]): (month: string) => { toSort: number; agrees: boolean | null } {
  const compared = accounts.filter((a) => a.off !== null), suspects = new Set(compared.filter((a) => a.off).map(suspectMonth));
  return (month) => {
    const end = lastDay(month);
    const toSort = accounts.reduce((t, a) => t + a.lines.filter((l) => l.state === "waiting" && !l.pending && l.date.startsWith(month)).length, 0);
    if (suspects.has(month)) return { toSort, agrees: false };
    const speak = compared.filter((a) => a.said!.date >= end && a.start!.date <= end);
    return { toSort, agrees: speak.length && speak.every((a) => a.off === 0) ? true : null };
  };
}

export type Clue =
  /** One line is exactly the difference: likely brought in by mistake. */ | { kind: "line"; line: AccountLine }
  /** The same line twice on one day. */ | { kind: "twice"; line: AccountLine }
  /** A cost in the books for exactly the difference that never shows at the bank. */ | { kind: "cost"; id: string; desc: string; date: string }
  /** No lines for a long stretch: a file may be missing. */ | { kind: "gap"; from: string; to: string };

const words = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();

/** Where an account's difference may come from, the likeliest first, up to three. */
export function cluesFor(account: AccountView, taxCenter: Row | null): Clue[] {
  if (!account.off || !account.said) return [];
  const upTo = settled(account.lines).filter((l) => l.date <= account.said!.date && (!account.start || l.date > account.start.date));
  const clues: Clue[] = [];
  const seen = new Map<string, AccountLine>();
  for (const l of upTo) {
    const key = `${l.date}|${l.cents}|${words(l.name)}`;
    if (seen.has(key) && l.cents === -account.off) clues.push({ kind: "twice", line: l });
    seen.set(key, l);
  }
  if (!clues.length) for (const l of upTo) if (l.cents === -account.off) clues.push({ kind: "line", line: l });
  if (account.off < 0) {
    const used = new Set(account.lines.flatMap((l) => (l.ref ? l.ref.split(",") : [])));
    for (const e of (Array.isArray(taxCenter?.businessExpenses) ? taxCenter!.businessExpenses : []) as Row[]) {
      if (e?.voided || used.has(String(e.id)) || Math.round(Number(e.origAmount ?? e.amount) * 100) !== -account.off) continue;
      if (e.date && e.date <= account.said.date && (!account.start || e.date > account.start.date)) clues.push({ kind: "cost", id: String(e.id), desc: String(e.desc || "A cost"), date: String(e.date) });
    }
  }
  const days = [...new Set(upTo.map((l) => l.date))].sort();
  let widest: Clue | null = null, most = 20;
  for (let i = 1; i < days.length; i += 1) { const n = daysBetween(days[i - 1], days[i]); if (n > most) { most = n; widest = { kind: "gap", from: days[i - 1], to: days[i] }; } }
  if (widest) clues.push(widest);
  return clues.slice(0, 3);
}
