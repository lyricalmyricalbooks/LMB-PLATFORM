// Tax & Bookkeeping's tax dates (round two, 24 December 2026): what a shop has to pay or send, and by which day. Drawn as
// one line on the Tax centre and used by the reminder email (functions/taxDateAlert.js), so both say the same day. Pure.
//
// Checked 24 December 2026 on the tax offices' own pages.
// Canada (canada.ca, "2027 Tax deadlines for Canadian businesses and self-employed individuals"): a person who works for
// themselves pays by April 30 and sends the return by June 15, and pays ahead on the 15th of March, June, September and
// December. A company pays two months after its year ends (three for most small Canadian companies) and sends its return
// within six. Slips for people you paid: the last day of February.
// US (IRS Publication 509 for 2027): April 15 for a person; the 15th of the third month for a partnership (Form 1065) or an
// S corporation (1120-S), of the fourth month for another corporation (1120); estimated tax on April 15, June 15, September
// 15 and January 15, and for a company on the 15th of the 4th, 6th, 9th and 12th months of its year. 1099s to people: January 31.
// Both: a date on a weekend or a public holiday moves to the next working day.
import { shopCalendarDay } from "./shopTimeZone";
import { returnPeriods, type ReturnPeriod } from "./returnPeriods";
import { taxOffices, type SalesTaxSetup } from "./salesTaxSetup";

type Row = Record<string, any>;
export type TaxCountry = "CA" | "US";
export type Runs = "me" | "partnership" | "company" | "other";

const pad = (n: number) => String(n).padStart(2, "0");
const key = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const at = (day: string) => Date.parse(`${day}T00:00:00Z`);
const move = (day: string, n: number) => new Date(at(day) + n * 86_400_000).toISOString().slice(0, 10);
const weekday = (day: string) => new Date(at(day)).getUTCDay();
const monthsOn = (y: number, m: number, n: number) => { const i = y * 12 + (m - 1) + n; return [Math.floor(i / 12), (i % 12) + 1] as const; };

/** The nth weekday (0 Sunday) of a month; -1 for the last one. */
function nth(y: number, m: number, day: number, n: number): string {
  if (n < 0) { let d = key(y, m, lastDay(y, m)); while (weekday(d) !== day) d = move(d, -1); return d; }
  let d = key(y, m, 1);
  while (weekday(d) !== day) d = move(d, 1);
  return move(d, (n - 1) * 7);
}

function easter(y: number): string {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  return key(y, Math.floor((h + l - 7 * m + 114) / 31), ((h + l - 7 * m + 114) % 31) + 1);
}

const HOLIDAYS = new Map<string, Set<string>>();
/** The public holidays that move a tax date, the days they are kept on. */
export function taxHolidays(country: TaxCountry, y: number): Set<string> {
  const id = `${country}${y}`;
  const kept = HOLIDAYS.get(id);
  if (kept) return kept;
  const out = new Set<string>();
  // The US keeps a Saturday holiday on the Friday and a Sunday one on the Monday; Canada keeps both on the next weekday.
  const fixed = (m: number, d: number) => {
    let day = key(y, m, d);
    if (country === "US") { if (weekday(day) === 6) day = move(day, -1); else if (weekday(day) === 0) day = move(day, 1); }
    else while (weekday(day) === 0 || weekday(day) === 6 || out.has(day)) day = move(day, 1);
    out.add(day);
  };
  if (country === "US") {
    for (const [m, d] of [[1, 1], [4, 16], [6, 19], [7, 4], [11, 11], [12, 25]]) fixed(m, d);
    for (const [m, n] of [[1, 3], [2, 3], [5, -1], [9, 1], [10, 2]]) out.add(nth(y, m, 1, n));
    out.add(nth(y, 11, 4, 4));
    // New Year's Day on a Saturday is kept on December 31.
    if (weekday(key(y + 1, 1, 1)) === 6) out.add(key(y, 12, 31));
  } else {
    fixed(1, 1);
    const sunday = easter(y);
    out.add(move(sunday, -2)); out.add(move(sunday, 1));
    let victoria = key(y, 5, 24);
    while (weekday(victoria) !== 1) victoria = move(victoria, -1);
    out.add(victoria);
    for (const [m, d] of [[7, 1], [9, 30], [11, 11], [12, 25], [12, 26]]) fixed(m, d);
    for (const [m, n] of [[8, 1], [9, 1], [10, 2]]) out.add(nth(y, m, 1, n));
  }
  HOLIDAYS.set(id, out);
  return out;
}

/** The day itself, or the next working day when it falls on a weekend or a public holiday. */
export function nextOpenDay(day: string, country: TaxCountry): string {
  let d = day;
  while (weekday(d) === 0 || weekday(d) === 6 || taxHolidays(country, Number(d.slice(0, 4))).has(d)) d = move(d, 1);
  return d;
}

/** What the owner said about themselves on the Tax centre's Income tax tab (`taxCenter.incomeTax`). */
export type IncomeTaxSetup = {
  runs: Runs | ""; /** Their own words for "Something else". */ runsName: string; /** When they said so: earlier dates are never called late. */ since: string;
  /** The month a company's year ends, 1 to 12. */ yearEnd: number; /** Pays income tax in parts during the year. */ ahead: boolean;
  /** The form line they picked for a kind of cost. */ lines: Record<string, string>;
  /** What is paid or sent, by the date's id, and when they ticked it. */ done: Record<string, string>;
};
export function incomeTaxSetupOf(taxCenter: Row | null | undefined): IncomeTaxSetup {
  const s: Row = taxCenter?.incomeTax && typeof taxCenter.incomeTax === "object" ? taxCenter.incomeTax : {};
  const words = (v: unknown) => Object.fromEntries(Object.entries(v && typeof v === "object" ? v : {}).filter(([, x]) => typeof x === "string" && x)) as Record<string, string>;
  const month = Math.round(Number(s.yearEnd));
  return { runs: ["me", "partnership", "company", "other"].includes(s.runs) ? s.runs : "", runsName: String(s.runsName || ""), since: String(s.since || "").slice(0, 10),
    yearEnd: month >= 1 && month <= 12 ? month : 12, ahead: s.ahead === true, lines: words(s.lines), done: words(s.done) };
}

export type TaxDate = {
  /** The same for one date however often it is worked out: the tick and the reminder hang on it. */ id: string;
  /** The working day it is due. */ due: string; /** The day the rule names, when a weekend or holiday moved it. */ named: string;
  kind: "pay" | "send" | "ahead" | "slips" | "sales"; title: string; detail: string; /** The day has gone by. */ late: boolean; daysLeft: number;
  /** A sales tax return's key (`<office>:<period>`). */ returnKey?: string;
};

type Named = Omit<TaxDate, "due" | "late" | "daysLeft">;

/** The income tax dates whose tax year ends in `y`. */
function incomeDates(country: TaxCountry, s: IncomeTaxSetup, y: number): Named[] {
  const out: Named[] = [];
  const add = (id: string, named: string, kind: TaxDate["kind"], title: string, detail = "") => out.push({ id: `income:${y}:${id}`, named, kind, title, detail });
  if (s.runs === "company") {
    const label = s.yearEnd === 12 ? String(y) : `${y} year-end`;
    const month = (n: number) => monthsOn(y, s.yearEnd, n);
    const end = (n: number) => { const [yy, mm] = month(n); return key(yy, mm, lastDay(yy, mm)); };
    const mid = (n: number) => { const [yy, mm] = month(n); return key(yy, mm, 15); };
    if (country === "CA") {
      add("pay", end(2), "pay", `Pay your company's ${label} income tax`, "Most small Canadian companies have a month longer.");
      add("send", end(6), "send", `Send your company's ${label} return`, "Form T2.");
      if (s.ahead) [-9, -6, -3, 0].forEach((n, i) => add(`ahead${i + 1}`, end(n), "ahead", `Pay income tax ahead, part ${i + 1} of 4`, "Some companies pay each month instead."));
    } else {
      add("send-s", mid(3), "send", `Send your ${label} return if you are an S corporation`, "Form 1120-S.");
      add("pay", mid(4), "pay", `Pay your company's ${label} income tax and send its return`, "Form 1120, for any other corporation.");
      if (s.ahead) [-8, -6, -3, 0].forEach((n, i) => add(`ahead${i + 1}`, mid(n), "ahead", `Pay income tax ahead, part ${i + 1} of 4`));
    }
    return out;
  }
  if (s.runs !== "me" && s.runs !== "partnership") return out;
  const each = s.runs === "partnership" ? "Each partner pays and sends their own." : "";
  if (country === "CA") {
    add("pay", key(y + 1, 4, 30), "pay", `Pay your ${y} income tax`, each);
    add("send", key(y + 1, 6, 15), "send", `Send your ${y} income tax return`, each);
    if (s.ahead) [3, 6, 9, 12].forEach((m, i) => add(`ahead${i + 1}`, key(y, m, 15), "ahead", `Pay ${y} income tax ahead, part ${i + 1} of 4`));
  } else {
    if (s.runs === "partnership") add("send", key(y + 1, 3, 15), "send", `Send the partnership's ${y} return`, "Form 1065, and a Schedule K-1 to each partner.");
    add("pay", key(y + 1, 4, 15), "pay", `Pay your ${y} income tax and send the return`, each);
    if (s.ahead) [[y, 4], [y, 6], [y, 9], [y + 1, 1]].forEach(([yy, m], i) => add(`ahead${i + 1}`, key(yy, m, 15), "ahead", `Pay ${y} income tax ahead, part ${i + 1} of 4`));
  }
  return out;
}

/** The day the rule names for the slips of people paid in `year`: the last day of February, or January 31 in the US. */
const slipsNamed = (country: TaxCountry, year: number) => (country === "US" ? key(year + 1, 1, 31) : key(year + 1, 2, lastDay(year + 1, 2)));
/** The working day those slips are due. */
export const slipsDue = (country: TaxCountry, year: number): string => nextOpenDay(slipsNamed(country, year), country);

/**
 * Everything still to do in the next twelve months, soonest first, with what is late at the front. `slips`: the shop paid
 * makers, so year-end slips are due. A return ticked or filed is left out.
 */
export function taxDates({ country, taxCenter, salesTax, slips = false, now }: {
  country: TaxCountry; taxCenter: Row | null | undefined; salesTax?: SalesTaxSetup | null; slips?: boolean; now: number;
}): TaxDate[] {
  const today = shopCalendarDay(now), y = Number(today.slice(0, 4));
  const s = incomeTaxSetupOf(taxCenter);
  const list: Named[] = [y - 2, y - 1, y, y + 1].flatMap((n) => incomeDates(country, s, n));
  if (slips) for (const n of [y - 1, y]) list.push({ id: `slips:${n}`, named: slipsNamed(country, n), kind: "slips", title: `Year-end slips for the people you paid in ${n}`, detail: "" });
  if (salesTax?.registered) {
    const saved: Row = taxCenter?.salesTaxReturns && typeof taxCenter.salesTaxReturns === "object" ? taxCenter.salesTaxReturns : {};
    const first = String(salesTax.periodStart || salesTax.doneAt || "").slice(0, 10);
    for (const office of taxOffices(salesTax)) {
      const us = office.id.startsWith("us-");
      const permit: { frequency?: any } | null | undefined = us ? (salesTax.permits || []).find((p) => `us-${p.code}` === office.id) : null;
      const periods: ReturnPeriod[] = returnPeriods(us ? permit?.frequency : salesTax.frequency, salesTax.periodStart, now, 6, us);
      for (const p of periods) {
        const id = `${office.id}:${p.id}`;
        if ((first && p.end < first) || saved[id]?.filedAt) continue;
        const tax = /^[A-Z][a-z]/.test(office.tax) ? office.tax.toLowerCase() : office.tax;
        list.push({ id: `sales:${id}`, named: p.due, kind: "sales", title: `Send ${p.label} ${tax}`, detail: office.id === "ca-cra" ? "" : `To ${office.name}.`, returnKey: id });
      }
    }
  }
  const until = move(today, 366), old = move(today, -200);
  return list.flatMap((d): TaxDate[] => {
    const due = nextOpenDay(d.named, country);
    if (s.done[d.id] || due > until || due < old) return [];
    // An income tax date from before the owner told us what they run was never on this list, so it isn't called late.
    if (due < today && d.kind !== "sales" && (!s.since || due < s.since)) return [];
    if (due < today && d.kind === "slips") return [];
    return [{ ...d, due, late: due < today, daysLeft: Math.round((at(due) - at(today)) / 86_400_000) }];
  }).sort((a, b) => a.due.localeCompare(b.due) || a.id.localeCompare(b.id));
}

/** The next day money leaves for income tax, for the tax pot; null when nothing is known. */
export const nextIncomePayment = (dates: TaxDate[]): TaxDate | null => dates.find((d) => (d.kind === "pay" || d.kind === "ahead") && !d.late) || null;
