// A bank or card file, or a list of costs, as lines the owner can write down ("2026-12-20, Canva, 16.99"). Pure. Only
// money going out; transfers and card payments are moves between the owner's own accounts, never costs.
import { parseCsv, parseMoney } from "../catalogImport";
import { isBareMoney } from "../fileKind";

export type FileCosts = { lines: string[]; cameIn: number; moved: number; unread: number; later: number; /** Days like 03/04 that read either way, taken as month first. */ monthFirst: boolean };

const key = (h: string) => String(h ?? "").toLowerCase().replace(/[^a-z0-9$]+/g, " ").trim();
const DATE = ["date", "transaction date", "posted date", "posting date", "date posted"];
const WORDS = ["description", "description 1", "details", "merchant", "vendor", "payee", "what", "name", "item", "memo", "narrative", "for", "supplier", "transaction", "transaction details", "description 2"];
const OUT = ["debit", "withdrawal", "withdrawals", "money out", "paid out", "debit amount"];
const IN = ["credit", "deposit", "deposits", "money in", "paid in", "credit amount"];
const AMOUNT = ["amount", "cost", "total", "cad$", "cad", "usd$", "usd", "amount cad", "amount usd", "price"];
const MOVED = /\b(transfers?|tfr|trf|payment (- )?thank you|(credit ?card|visa|mastercard|amex|loan|mortgage) (payment|pmt)|(payment|pmt) (to )?(visa|mastercard|amex|loan)|atm|cash (withdrawal|advance)|owner'?s? draw)\b/i;

const iso = (y: number, m: number, d: number) => {
  const at = new Date(Date.UTC(y, m - 1, d));
  return at.getUTCMonth() === m - 1 && at.getUTCDate() === d ? at.toISOString().slice(0, 10) : "";
};
const NUMERIC = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/;
function dayOf(raw: string, dayFirst: boolean) {
  const v = raw.trim(), full = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(v), n = NUMERIC.exec(v);
  if (full) return iso(Number(full[1]), Number(full[2]), Number(full[3]));
  if (n) { const a = Number(n[1]), b = Number(n[2]), y = Number(n[3]) + (n[3].length === 2 ? 2000 : 0); return dayFirst ? iso(y, b, a) : iso(y, a, b); }
  const t = /[a-z]{3}/i.test(v) ? new Date(v) : null;
  return t && !Number.isNaN(t.getTime()) ? iso(t.getFullYear(), t.getMonth() + 1, t.getDate()) : "";
}
/** "(8.00)", "-$8.00" and "8.00-" are all money taken off. */
function amountOf(raw: string) {
  const v = String(raw ?? "").trim(), off = /^\(.*\)$|^-|-$/.test(v), n = parseMoney(v.replace(/[()\s-]/g, "").replace(/^[A-Z]{3}/i, ""));
  return v && Number.isFinite(n) ? (off ? -n : n) : NaN;
}

export function fileCosts(text: string, today: string): FileCosts {
  const table = parseCsv(text), out: FileCosts = { lines: [], cameIn: 0, moved: 0, unread: 0, later: 0, monthFirst: false };
  if (!table.length) return out;
  const bare = isBareMoney(table[0]), heads = bare ? [] : table[0].map(key), rows = bare ? table : table.slice(1);
  const at = (names: string[]) => { for (const n of names) { const i = heads.indexOf(n); if (i >= 0) return i; } return -1; };
  // With no headings a bank writes: day, words, money out, money in, balance.
  const col = bare ? { date: 0, out: 2, in: 3, amount: -1 } : { date: at(DATE), out: at(OUT), in: at(IN), amount: at(AMOUNT) };
  const words = bare ? [1] : WORDS.map((n) => heads.indexOf(n)).filter((i) => i >= 0).slice(0, 2);
  const cell = (row: string[], i: number) => (i >= 0 ? String(row[i] ?? "").trim() : "");
  const numeric = rows.map((r) => NUMERIC.exec(cell(r, col.date))).filter((n): n is RegExpExecArray => !!n);
  const dayFirst = numeric.some((n) => Number(n[1]) > 12);
  out.monthFirst = !!numeric.length && !dayFirst && !numeric.some((n) => Number(n[2]) > 12);
  // One amount column with both signs: a bank writes money out as less than nothing, a card writes what was bought as
  // more. Whichever there is most of is the spending. A list of costs writes every cost plainly.
  const amounts = col.out < 0 ? rows.map((r) => amountOf(cell(r, col.amount))) : [], below = amounts.filter((n) => n < 0).length;
  const signed = below > 0 && below >= amounts.filter((n) => n > 0).length;
  for (const row of rows) {
    if (!row.some((c) => String(c ?? "").trim())) continue;
    // "$1,208.50" written without quotes splits in two: a line longer than its headings is never guessed at.
    if (!bare && row.slice(heads.length).some((c) => String(c ?? "").trim())) { out.unread++; continue; }
    const day = dayOf(cell(row, col.date), dayFirst), what = words.map((i) => cell(row, i)).filter(Boolean).join(" ").replace(/[,;"\s]+/g, " ").trim().slice(0, 200);
    let paid: number;
    if (col.out >= 0) { paid = Math.abs(amountOf(cell(row, col.out))); if (!(paid > 0)) paid = amountOf(cell(row, col.in)) ? -1 : NaN; }
    else { const n = amountOf(cell(row, col.amount)); paid = signed ? -n : n; }
    if (!day || !what || Number.isNaN(paid) || paid === 0) { out.unread++; continue; }
    if (paid < 0) { out.cameIn++; continue; }
    if (MOVED.test(what)) { out.moved++; continue; }
    if (day > today) { out.later++; continue; }
    out.lines.push(`${day}, ${what}, ${paid.toFixed(2)}`);
  }
  return out;
}
