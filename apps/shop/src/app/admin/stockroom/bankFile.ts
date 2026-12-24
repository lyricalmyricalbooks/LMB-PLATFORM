// Tax & Bookkeeping › Money in and out › Add a bank file: turns whatever a bank lets its customers download into plain
// lines (a day, an amount in cents, the bank's words). Pure. Reads a spreadsheet's rows (CSV, Excel, with or without
// headings, one amount column or two), OFX/QFX and QIF. What a file can't say for sure (is 03/04 March or April? is a
// card's charge written as a plus?) comes back as a question the window asks, with the best guess already picked.
import { parseCsv } from "../catalogImport";
import { readSpreadsheet, SPREADSHEET_ACCEPT, SpreadsheetError, decodeText } from "../spreadsheetFile";

export type FileLine = { date: string; cents: number; name: string };
export type BankFileRead = {
  lines: FileLine[];
  /** What the file itself says was in the account at the end of its last day. */ said: { date: string; cents: number } | null;
  /** Every date could be read both ways, so the owner is asked. */ askDays: boolean;
  /** The first number was read as the day (3/4 is 3 April). */ dayFirst: boolean;
  /** Money in and money out were swapped from how the file writes them. */ flipped: boolean;
  /** Rows that weren't a line: headings, totals, lines the bank hasn't settled. */ skipped: number;
  /** The currency the file names, or "". */ currency: string;
  /** The file is a credit card's own. */ card: boolean;
};
export type ReadOptions = { dayFirst?: boolean; flip?: boolean; /** The account it goes into is a credit card. */ card?: boolean; /** Dates start with the month where the shop is. */ monthFirstHome?: boolean; today?: string };

export const BANK_FILE_ACCEPT = `${SPREADSHEET_ACCEPT},.ofx,.qfx,.qbo,.qif`;
export const NOT_A_BANK_FILE = "No bank lines were found in this file. Download it from your bank as CSV, Excel, OFX or QFX and try again.";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => {
  const year = y < 100 ? 2000 + y : y;
  if (year < 1990 || year > 2100 || m < 1 || m > 12 || d < 1 || d > new Date(Date.UTC(year, m, 0)).getUTCDate()) return "";
  return `${year}-${pad(m)}-${pad(d)}`;
};

type DayParts = { iso: string } | { a: number; b: number; y: number };
/** A date as a bank writes it. `{ a, b, y }` when only the file as a whole can say which of a and b is the day. */
export function dayParts(raw: string): DayParts | null {
  const s = raw.trim().replace(/^'/, "").replace(/[ T]\d{1,2}:\d{2}.*$/, "");
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s) || /^(\d{4})(\d{2})(\d{2})$/.exec(s);
  if (m) { const d = iso(+m[1], +m[2], +m[3]); return d ? { iso: d } : null; }
  m = /^(\d{1,2})[-/. ]([a-zéû]{3,10})\.?[-/., ]+(\d{2,4})$/i.exec(s);
  if (m) { const at = MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()), d = at < 0 ? "" : iso(+m[3], at + 1, +m[1]); return d ? { iso: d } : null; }
  m = /^([a-z]{3,10})\.? (\d{1,2}),? (\d{4})$/i.exec(s);
  if (m) { const at = MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()), d = at < 0 ? "" : iso(+m[3], at + 1, +m[2]); return d ? { iso: d } : null; }
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/.exec(s);
  if (m && +m[1] <= 31 && +m[2] <= 31) return { a: +m[1], b: +m[2], y: +m[3] };
  return null;
}

/** "$1,234.56", "(12.50)", "12.50-", "1.234,56", "12.50 DR" -> cents, or null when it isn't an amount. */
export function toCents(raw: string): number | null {
  let s = raw.trim().replace(/^'/, "").replace(/[\u2212\u2013]/g, "-").replace(/\s+/g, "");
  if (!s) return null;
  let sign = 1;
  if (/^\(.*\)$/.test(s)) { sign = -1; s = s.slice(1, -1); }
  if (/(DR|DB)$/i.test(s)) { sign = -1; s = s.slice(0, -2); } else if (/CR$/i.test(s)) s = s.slice(0, -2);
  s = s.replace(/CA\$|US\$|C\$|CAD|USD|EUR|GBP|[$€£¥]/gi, "");
  if (s.endsWith("-")) { sign = -sign; s = s.slice(0, -1); }
  if (/^[+-]/.test(s)) { if (s[0] === "-") sign = -sign; s = s.slice(1); }
  if (!/^\d[\d.,']*$|^[.,]\d+$/.test(s)) return null;
  // The last mark is the decimal one when one or two digits follow it (or more, when it's the only mark and a dot).
  const at = Math.max(s.lastIndexOf("."), s.lastIndexOf(","));
  const after = at < 0 ? 0 : s.length - at - 1;
  const marks = (s.match(/[.,]/g) || []).length;
  const decimal = at >= 0 && (after <= 2 || (s[at] === "." && marks === 1 && after !== 3) || (marks > 1 && new Set(s.match(/[.,]/g)).size === 2 && s.indexOf(s[at]) === at));
  const whole = (decimal ? s.slice(0, at) : s).replace(/[.,']/g, "") || "0";
  const part = decimal ? s.slice(at + 1) : "";
  const n = Number(`${whole}.${part || "0"}`);
  return Number.isFinite(n) ? Math.round(sign * n * 100) || 0 : null;
}

const key = (h: string) => h.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z$]+/g, " ").trim();
const HEAD = {
  date: /\b(date|fecha|datum)\b/, out: /\b(debit|debits|withdrawal|withdrawals|withdrawn|money out|paid out|retrait|retraits|charges?|out)\b/,
  in: /\b(credit|credits|deposit|deposits|deposited|money in|paid in|depot|depots|payments?|in)\b/,
  amount: /\b(amount|montant|importe|net|cad|usd|value)\b|cad\$|usd\$|^\$$/, balance: /\b(balance|solde|running bal|saldo)\b/,
  name: /\b(description|descriptions|details?|payee|name|merchant|memo|narrative|particulars|libelle|concepto|transaction)\b/,
  status: /\b(status|state|etat)\b/, currency: /^(currency|devise|moneda)$/, notName: /\b(type|date|number|id|card|account|amount|category|balance|cheque|check)\b/,
};
type Columns = { date: number; name: number[]; amount: number; out: number; in: number; balance: number; status: number; currency: number; head: number };

function fromHeadings(rows: string[][]): Columns | null {
  for (let r = 0; r < Math.min(rows.length, 25); r++) {
    const heads = rows[r].map(key);
    const all = (re: RegExp, but?: RegExp) => heads.flatMap((h, i) => (h && re.test(h) && !(but && but.test(h)) ? [i] : []));
    const dates = all(HEAD.date);
    if (!dates.length) continue;
    const balance = all(HEAD.balance)[0] ?? -1;
    // "Credit card number", "Payment type" and "Debit/Credit" (a word per row, not an amount) aren't money columns.
    const not = /\b(card|type|number|date|account|method|description)\b|debit credit|credit debit/;
    const out = all(HEAD.out, not).find((i) => i !== balance) ?? -1;
    const into = all(HEAD.in, not).find((i) => i !== balance && i !== out) ?? -1;
    const amounts = all(HEAD.amount, /\b(type|number|date|balance|foreign|original)\b/).filter((i) => i !== balance && i !== out && i !== into);
    // Two currency columns (CAD$, USD$): the one with figures in it.
    const amount = amounts.sort((a, b) => filled(rows, r, b) - filled(rows, r, a))[0] ?? -1;
    const two = out >= 0 && into >= 0;
    if (!two && amount < 0) continue;
    const names = all(HEAD.name, HEAD.notName);
    return { head: r, date: dates.find((i) => /transaction|trans|operation/.test(heads[i])) ?? dates[0], balance, status: all(HEAD.status)[0] ?? -1, currency: all(HEAD.currency)[0] ?? -1,
      name: names.length ? names : all(/\btype\b|\bcategory\b/), out: two ? out : -1, in: two ? into : -1, amount: two ? -1 : amount };
  }
  return null;
}
const filled = (rows: string[][], after: number, col: number) => rows.slice(after + 1).filter((x) => toCents(x[col] || "") !== null).length;

/** Several banks give no headings at all: the day, the words and one, two or three columns of money, in that order. */
function withoutHeadings(rows: string[][]): Columns | null {
  const wide = Math.max(...rows.map((r) => r.length));
  const good = rows.filter((r) => r.some((c) => dayParts(c)));
  if (!good.length || good.length < rows.length * 0.6) return null;
  const share = (test: (c: string) => boolean, i: number) => good.filter((r) => test((r[i] || "").trim())).length / good.length;
  const cols = Array.from({ length: wide }, (_, i) => i);
  const date = cols.find((i) => share((c) => !!dayParts(c), i) > 0.95);
  if (date === undefined) return null;
  const isMoney = (c: string) => toCents(c) !== null && (/[.,]\d{1,2}\)?-?$/.test(c) || /^-?\d{1,6}$/.test(c));
  const moneyCols = cols.filter((i) => i !== date && share((c) => c === "" || isMoney(c), i) > 0.98 && share(isMoney, i) > 0);
  const text = cols.filter((i) => i !== date && !moneyCols.includes(i) && share((c) => /[a-z]{2}/i.test(c), i) > 0.5);
  const full = moneyCols.filter((i) => share(isMoney, i) > 0.98);
  const part = moneyCols.filter((i) => !full.includes(i));
  const base = { head: -1, date, name: text, status: -1, currency: -1 };
  if (part.length >= 2) return { ...base, out: part[0], in: part[1], amount: -1, balance: full[0] ?? -1 };
  if (part.length === 1 && full.length >= 1) return { ...base, out: part[0] < full[0] ? part[0] : -1, in: -1, amount: part[0] < full[0] ? -1 : full[0], balance: part[0] < full[0] ? full[0] : -1 };
  return full.length ? { ...base, out: -1, in: -1, amount: full[0], balance: full[1] ?? -1 } : null;
}

/** Which of a and b is the day, for the file as a whole. */
function dayOrder(parts: DayParts[], opts: ReadOptions): { dayFirst: boolean; ask: boolean } {
  const open = parts.filter((p): p is { a: number; b: number; y: number } => "a" in p);
  if (!open.length) return { dayFirst: false, ask: false };
  if (open.some((p) => p.a > 12)) return { dayFirst: true, ask: false };
  if (open.some((p) => p.b > 12)) return { dayFirst: false, ask: false };
  if (open.every((p) => p.a === p.b)) return { dayFirst: false, ask: false };
  // A bank never lists days that haven't come yet.
  const late = (first: boolean) => open.some((p) => (first ? iso(p.y, p.b, p.a) : iso(p.y, p.a, p.b)) > (opts.today || "9999"));
  if (late(true) !== late(false)) return { dayFirst: !late(true), ask: false };
  return { dayFirst: opts.dayFirst ?? opts.monthFirstHome === false, ask: true };
}

export function readBankRows(rows: string[][], opts: ReadOptions = {}): BankFileRead {
  const cols = fromHeadings(rows) || withoutHeadings(rows);
  if (!cols) throw new SpreadsheetError(NOT_A_BANK_FILE);
  const body = rows.slice(cols.head + 1);
  const read = body.map((r) => ({ r, day: dayParts(r[cols.date] || "") }));
  const order = dayOrder(read.flatMap((x) => (x.day ? [x.day] : [])), opts);
  const dayFirst = order.ask ? opts.dayFirst ?? order.dayFirst : order.dayFirst;
  const found: Array<FileLine & { balance: number | null }> = [];
  let currency = "";
  for (const { r, day } of read) {
    if (!day || (cols.status >= 0 && /pending|en attente|authori[sz]ed/i.test(r[cols.status] || ""))) continue;
    const date = "iso" in day ? day.iso : dayFirst ? iso(day.y, day.b, day.a) : iso(day.y, day.a, day.b);
    let cents: number | null;
    if (cols.amount >= 0) cents = toCents(r[cols.amount] || "");
    else {
      const out = toCents(cols.out >= 0 ? r[cols.out] || "" : ""), into = toCents(cols.in >= 0 ? r[cols.in] || "" : "");
      // Money out is written as 12.50 by most banks and as -12.50 by a few: in its own column it is out either way.
      cents = out === null && into === null ? null : Math.abs(into || 0) - Math.abs(out || 0);
    }
    if (!date || !cents) continue;
    const words = [...new Set(cols.name.map((i) => (r[i] || "").replace(/\s+/g, " ").trim()).filter(Boolean))].join(" ");
    if (cols.currency >= 0 && !currency && /^[A-Z]{3}$/.test((r[cols.currency] || "").trim())) currency = r[cols.currency].trim();
    found.push({ date, cents, name: words || "Bank line", balance: cols.balance >= 0 ? toCents(r[cols.balance] || "") : null });
  }
  if (!found.length) throw new SpreadsheetError(NOT_A_BANK_FILE);
  // The file's own running balance says which end is the newest and whether its amounts are written the other way round.
  const check = runs(found);
  const card = opts.card === true, mostlyIn = found.filter((l) => l.cents > 0).length > found.length / 2;
  const guess = check?.sign === -1 ? !card : card && mostlyIn && cols.amount >= 0;
  const flipped = opts.flip ?? guess;
  const turn = (n: number, on: boolean) => (on ? -n : n) || 0;
  let said: BankFileRead["said"] = null;
  if (check) {
    const last = check.newestFirst ? found[0] : found[found.length - 1];
    // A card's balance is what is owed: it goes up as money goes out.
    said = { date: last.date, cents: turn(last.balance!, (check.sign === 1) === flipped) };
  }
  return { lines: found.map(({ balance: _b, ...l }) => ({ ...l, cents: turn(l.cents, flipped) })), said, askDays: order.ask, dayFirst, flipped, skipped: body.length - found.length, currency, card };
}

/** How the balance column follows the amounts: down or up the page, and in step (1) or against them (-1). */
function runs(l: Array<{ cents: number; balance: number | null }>): { newestFirst: boolean; sign: 1 | -1 } | null {
  if (l.length < 2 || l.some((x) => x.balance === null)) return null;
  const fits = (newestFirst: boolean, sign: number) => {
    let hit = 0;
    for (let i = 1; i < l.length; i++) {
      const [before, now] = newestFirst ? [l[i], l[i - 1]] : [l[i - 1], l[i]];
      if (now.balance! - before.balance! === sign * now.cents) hit += 1;
    }
    return hit / (l.length - 1);
  };
  const best = ([[false, 1], [true, 1], [false, -1], [true, -1]] as const).map(([newestFirst, sign]) => ({ newestFirst, sign, score: fits(newestFirst, sign) })).sort((x, y) => y.score - x.score)[0];
  return best.score >= 0.8 ? { newestFirst: best.newestFirst, sign: best.sign } : null;
}

/** OFX and QFX: the older form leaves tags open, the newer one is XML; both read tag by tag. */
export function readOfx(text: string): BankFileRead {
  const tag = (block: string, name: string) => (new RegExp(`<${name}>([^<\\r\\n]*)`, "i").exec(block)?.[1] || "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
  const ofxDay = (s: string) => dayParts(s.slice(0, 8));
  const lines: FileLine[] = [];
  let skipped = 0;
  for (const block of text.split(/<STMTTRN>/i).slice(1)) {
    const part = block.split(/<\/STMTTRN>|<\/BANKTRANLIST>/i)[0];
    const day = ofxDay(tag(part, "DTPOSTED")), cents = toCents(tag(part, "TRNAMT"));
    if (!day || !("iso" in day) || !cents) { skipped += 1; continue; }
    const name = tag(part, "NAME"), memo = tag(part, "MEMO");
    lines.push({ date: day.iso, cents, name: [name, memo && !name.includes(memo) ? memo : ""].filter(Boolean).join(" ") || "Bank line" });
  }
  if (!lines.length) throw new SpreadsheetError(NOT_A_BANK_FILE);
  const ledger = text.split(/<LEDGERBAL>/i)[1] || "";
  const day = ofxDay(tag(ledger, "DTASOF")), cents = toCents(tag(ledger, "BALAMT"));
  return { lines, said: day && "iso" in day && cents !== null ? { date: day.iso, cents } : null, askDays: false, dayFirst: false, flipped: false, skipped, currency: tag(text, "CURDEF").toUpperCase(), card: /<CREDITCARDMSGSRSV1>|<CCSTMTRS>/i.test(text) };
}

/** QIF: D the day, T the amount, P who, M a note, ^ the end of a line. Quicken writes 2026 as 12/23'26. */
export function readQif(text: string, opts: ReadOptions = {}): BankFileRead {
  const rows = text.split(/^\^\s*$/m).flatMap((block) => {
    const get = (c: string) => new RegExp(`^${c}(.*)$`, "m").exec(block)?.[1]?.trim() || "";
    const day = get("D").replace(/'\s*/, "/").replace(/\s+/g, "");
    return day ? [[day, get("P") || get("M"), get("T") || get("U")]] : [];
  });
  return { ...readBankRows([["Date", "Description", "Amount"], ...rows], opts), card: /^!Type:CCard/im.test(text) };
}

/** What a chosen file holds, kept so the owner's answers can read it again without the file. */
export type BankFile = { name: string; read: (opts: ReadOptions) => BankFileRead };
export async function openBankFile(file: File): Promise<BankFile> {
  if (file.size > 20 * 1024 * 1024) throw new SpreadsheetError("This file is very large. Download a few months at a time and add each one.");
  const start = decodeText(new Uint8Array(await file.slice(0, 4000).arrayBuffer()));
  if (/^%PDF/.test(start)) throw new SpreadsheetError("This is a PDF statement. Your bank also offers the same lines as CSV or Excel, often under Download or Export: add that file instead.");
  const whole = async () => decodeText(new Uint8Array(await file.arrayBuffer()));
  if (/<OFX>|OFXHEADER/i.test(start)) { const found = readOfx(await whole()); return { name: file.name, read: () => found }; }
  if (/^\s*!(Type|Account|Option)/i.test(start)) { const text = await whole(); return { name: file.name, read: (o) => readQif(text, o) }; }
  const rows = parseCsv((await readSpreadsheet(file)).text);
  return { name: file.name, read: (o) => readBankRows(rows, o) };
}
