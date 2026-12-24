// Tax & Bookkeeping › Tax centre › Income tax (round two, 24 December 2026): the shop's year laid out in the lines of the
// form it goes on, from the same figures as the Overview (yearReport.ts `yearFigures`). Pure; IncomeTaxView.tsx draws it.
//
// The books and the return differ on purpose, and `bridge` lists every difference so the two always tie:
//   a big purchase counts whole on the day it was paid in the books, and by its yearly part on the return;
//   the sales tax a registered shop gets back is no cost; only half of meals count;
//   stock that is missing when it is counted is a cost; the car and the home are only on the return.
//
// Form lines checked 24 December 2026: T2125 (canada.ca, "Expenses section of form T2125") and the 2026 Schedule C (irs.gov,
// whose line letters changed for 2026). A company's and a US partnership's returns use other numbers, so theirs show none.
import { SHOP_COUNTRY, SHOP_CURRENCY } from "../moneySign";
import { incomeTaxSetupOf, type IncomeTaxSetup, type Runs, type TaxCountry } from "../../../shared/taxDates";
import { bigRows } from "./bigPurchases";
import { homeClaim, homeOf } from "./homeShare";
import { mileageYear } from "./mileage";
import { inMoneyPeriod } from "./moneyPeriod";
import { stockCountOf, stockDifference } from "./stockCount";
import { isExpenseAwaitingRate, type TaxSeasonInput } from "./taxSeason";
import { yearFigures } from "./yearReport";

type Row = Record<string, any>;
const cents = (n: number) => Math.round(n * 100) / 100;
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

export type FormLine = { id: string; code: string; label: string };
const CA: FormLine[] = [
  { id: "ads", code: "8521", label: "Advertising" }, { id: "meals", code: "8523", label: "Meals and entertainment" }, { id: "baddebts", code: "8590", label: "Bad debts" },
  { id: "insurance", code: "8690", label: "Insurance" }, { id: "bank", code: "8710", label: "Interest and bank charges" }, { id: "licences", code: "8760", label: "Licences and memberships" },
  { id: "office", code: "8810", label: "Office expenses" }, { id: "supplies", code: "8811", label: "Supplies" }, { id: "professional", code: "8860", label: "Professional fees" },
  { id: "management", code: "8871", label: "Management fees" }, { id: "rent", code: "8910", label: "Rent" }, { id: "repairs", code: "8960", label: "Repairs" },
  { id: "wages", code: "9060", label: "Wages" }, { id: "propertytax", code: "9180", label: "Property tax" }, { id: "travel", code: "9200", label: "Travel" },
  { id: "utilities", code: "9220", label: "Phone and utilities" }, { id: "fuel", code: "9224", label: "Fuel, not for the car" }, { id: "delivery", code: "9275", label: "Delivery and freight" },
  { id: "other", code: "9270", label: "Other expenses" },
];
const US: FormLine[] = [
  { id: "ads", code: "8", label: "Advertising" }, { id: "commissions", code: "10", label: "Commissions and fees" }, { id: "contract", code: "11", label: "Contract labor" },
  { id: "benefits", code: "14", label: "Employee benefits" }, { id: "insurance", code: "15", label: "Insurance" }, { id: "bank", code: "16c", label: "Interest" },
  { id: "professional", code: "17", label: "Legal and professional services" }, { id: "office", code: "18", label: "Office expense" }, { id: "rentgear", code: "20a", label: "Rent of vehicles and equipment" },
  { id: "rent", code: "20b", label: "Rent" }, { id: "repairs", code: "21", label: "Repairs" }, { id: "supplies", code: "22", label: "Supplies" },
  { id: "licences", code: "23", label: "Taxes and licenses" }, { id: "travel", code: "24a", label: "Travel" }, { id: "meals", code: "24b", label: "Meals" },
  { id: "utilities", code: "25", label: "Utilities" }, { id: "wages", code: "26", label: "Wages" }, { id: "other", code: "27b", label: "Other expenses" },
];
const FIXED: Record<TaxCountry, Record<"sales" | "goods" | "car" | "big" | "home", string>> = {
  CA: { sales: "8299", goods: "8518", car: "9281", big: "9936", home: "9945" },
  US: { sales: "1", goods: "4", car: "9", big: "13", home: "30" },
};
/** The lines a kind of cost can go on: the form's own, what it cost to make, and "Other expenses" last. */
export const costLinesOf = (country: TaxCountry): FormLine[] => [{ id: "goods", code: FIXED[country].goods, label: "Cost of what you sold" }, ...(country === "US" ? US : CA)];
/** Not a line: a kind of cost already inside what each product cost to make, so the return must not count it again. */
export const LEFT_OUT = "out";

/** Where each of the app's kinds of cost goes until the owner says otherwise. A kind with no entry waits to be picked. */
const USUAL: Record<string, string | Record<TaxCountry, string>> = {
  "Software & Subscriptions": "office", "Marketing & Advertising": "ads", "Printing & Production": "goods", "Editorial & Proofreading": { CA: "goods", US: "contract" },
  "Illustration & Photography": { CA: "goods", US: "contract" }, "Rights & Permissions": "other", "ISBN/Barcodes & Cataloging": "other",
  "Shipping & Postage": { CA: "delivery", US: "other" }, "Warehousing & Fulfillment": { CA: "delivery", US: "other" }, "Packaging Materials": { CA: "delivery", US: "supplies" },
  "Office Supplies": { CA: "supplies", US: "office" }, "Home Office": "home", Travel: "travel", "Meals & Entertainment": "meals", "Professional Services": "professional",
  "Sales Processing Fees": { CA: "bank", US: "commissions" }, "Books/Research & Reference": "other", "Events & Exhibitions": "ads", "Rent & Utilities": "rent", Insurance: "insurance",
  "Materials & Supplies": "goods", "Equipment & Tools": "supplies", "Bank Charges": { CA: "bank", US: "other" }, "Inventory Valuation Adjustment": "goods", Other: "other",
};
/** The line a kind of cost goes on, and whether anyone chose it: `known` false means it sits in Other until the owner picks. */
export function lineFor(cat: string, country: TaxCountry, picked: Record<string, string>, runs: Runs | ""): { line: string; known: boolean } {
  const own = picked[cat];
  if (own && (own === LEFT_OUT || costLinesOf(country).some((l) => l.id === own))) return { line: own, known: true };
  const usual = USUAL[cat], line = typeof usual === "string" ? usual : usual?.[country];
  if (!line) return { line: "other", known: false };
  // Part of a home is the owner's own claim; a company has none, so what it logged there is rent.
  return { line: line === "home" && runs === "company" ? "rent" : line, known: true };
}

export type ReturnRow = { id: string; code: string; label: string; note: string; /** Signed: money in above 0, a cost below. */ amount: number; parts: Array<{ name: string; amount: number }> };
export type BridgeRow = { id: string; label: string; amount: number };
export type IncomeTaxReturn = {
  form: string; numbered: boolean; rows: ReturnRow[]; /** Profit before the car, big purchases and the home. */ before: number; claims: ReturnRow[]; profit: number;
  booksProfit: number; bridge: BridgeRow[];
  /** Kinds of cost nobody gave a line, biggest first. */ unsorted: Array<{ cat: string; count: number; amount: number }>;
  /** Every kind of cost in the year with the line it is on. */ kinds: Array<{ cat: string; amount: number; line: string }>;
  waiting: number; /** The part of the home that would have made a loss. */ homeLeft: number; bigNoLoss: boolean; bigCount: number;
  stock: { counted: boolean; opening: number | null; made: number | null; closing: number | null; difference: number };
  /** Making costs logged on top of what the products cost to make, so they may count twice, until the owner picks their line. */ madeTwice: number;
};

/** What the return is called, in the words the owner sees. */
export function formName(country: TaxCountry, runs: Runs | ""): { form: string; numbered: (year: string) => boolean } {
  if (runs === "company") return { form: "your company's return", numbered: () => false };
  if (runs === "other") return { form: "your return", numbered: () => false };
  if (country === "CA") return { form: "form T2125", numbered: () => true };
  if (runs === "partnership") return { form: "Form 1065", numbered: () => false };
  return { form: "Schedule C", numbered: (year) => Number(year) >= 2026 };
}

type CostRow = { cat: string; spent: number; taxBack: number; big: boolean };
/** The year's costs as `yearFigures` counts them, with the sales tax that comes back on each. */
function costRows(input: TaxSeasonInput, year: string, taxComesBack: boolean): CostRow[] {
  const all: Row[] = [...input.books.flatMap((b) => (Array.isArray(input.states[b.id]?.expenses) ? input.states[b.id].expenses : []) as Row[]), ...((input.taxCenter?.businessExpenses || []) as Row[])];
  const rows: CostRow[] = [];
  for (const e of all) {
    if (e.voided || !inMoneyPeriod(e.date, year)) continue;
    const spent = isExpenseAwaitingRate(e) ? 0 : num(e.baseAmount || e.amountCAD || e.amount);
    const amount = num(e.origAmount ?? e.amount);
    rows.push({ cat: String(e.cat || "").trim() || "Other", spent, big: e.capital === true, taxBack: taxComesBack && amount > 0 ? Math.min(spent, (num(e.taxPaid) / amount) * spent) : 0 });
  }
  return rows;
}

/** `taxComesBack`: the shop charges sales tax the regular way, so the tax on its costs comes back on that return (Canada). */
export function incomeTaxReturn(input: TaxSeasonInput, year: string, { country = SHOP_COUNTRY as TaxCountry, setup = incomeTaxSetupOf(input.taxCenter), taxComesBack = false, sharesWord = "Makers' shares" }: {
  country?: TaxCountry; setup?: IncomeTaxSetup; taxComesBack?: boolean; sharesWord?: string;
} = {}): IncomeTaxReturn {
  const books = yearFigures(input, year);
  const runs = setup.runs || "me";
  const { form, numbered } = formName(country, runs);
  const costs = costRows(input, year, taxComesBack);
  const byLine = new Map<string, Map<string, number>>();
  const put = (line: string, name: string, amount: number) => { const parts = byLine.get(line) || new Map<string, number>(); parts.set(name, (parts.get(name) || 0) + amount); byLine.set(line, parts); };
  const unsorted = new Map<string, { cat: string; count: number; amount: number }>(), kinds = new Map<string, { cat: string; amount: number; line: string }>();
  let taxBack = 0, halfMeals = 0, bigPrice = 0, homeLogged = 0, leftOut = 0, maybeTwice = 0;
  for (const c of costs) {
    if (c.big) { bigPrice += c.spent; continue; }
    const { line, known } = lineFor(c.cat, country, setup.lines, runs);
    const net = c.spent - c.taxBack;
    taxBack += c.taxBack;
    if (!known) { const u = unsorted.get(c.cat) || { cat: c.cat, count: 0, amount: 0 }; u.count += 1; u.amount += net; unsorted.set(c.cat, u); }
    const k = kinds.get(c.cat) || { cat: c.cat, amount: 0, line }; k.amount += net; kinds.set(c.cat, k);
    if (line === "home") { homeLogged += net; continue; }
    if (line === LEFT_OUT) { leftOut += net; continue; }
    if (line === "goods" && !setup.lines[c.cat]) maybeTwice += net;
    if (line === "meals") halfMeals += net / 2;
    put(line, c.cat, line === "meals" ? net / 2 : net);
  }
  const loggedMaking = [...(byLine.get("goods") || new Map<string, number>()).values()].reduce((n, a) => n + a, 0);
  if (books.shares) put("other", sharesWord, books.shares);
  const difference = stockDifference(input.taxCenter, year);
  const goods = books.cogs + loggedMaking + difference;
  const count = stockCountOf(input.taxCenter, year), start = stockCountOf(input.taxCenter, String(Number(year) - 1));
  const closing = count ? count.value : null, opening = count?.opening ?? start?.value ?? null;

  const code = (c: string) => (numbered(year) ? c : "");
  const fixed = FIXED[country];
  const rows: ReturnRow[] = [{ id: "sales", code: code(fixed.sales), label: "Everything you sold", note: books.shipping > 0 ? "With the delivery customers paid" : "", amount: cents(books.revenue), parts: [] }];
  const made = closing !== null && opening !== null ? cents(goods + closing - opening) : null;
  if (Math.abs(goods) >= 0.005) rows.push({ id: "goods", code: code(fixed.goods), label: "Cost of what you sold", amount: cents(-goods), note: made !== null ? "Opening stock, plus what you made, less closing stock" : "What each sale cost you to make",
    parts: [{ name: "What your sales cost to make", amount: cents(books.cogs) }, ...[...(byLine.get("goods") || [])].map(([name, amount]) => ({ name, amount: cents(amount) })), ...(difference ? [{ name: difference > 0 ? "Stock missing at the count" : "Stock found at the count", amount: difference }] : [])].filter((p) => p.amount) });
  for (const l of country === "US" ? US : CA) {
    const parts = [...(byLine.get(l.id) || [])].map(([name, amount]) => ({ name, amount: cents(amount) })).filter((p) => p.amount).sort((a, b) => b.amount - a.amount);
    const total = [...(byLine.get(l.id) || new Map<string, number>()).values()].reduce((n, a) => n + a, 0);
    if (Math.abs(total) < 0.005) continue;
    const names = parts.map((p) => p.name);
    rows.push({ id: l.id, code: code(l.code), label: l.label, amount: cents(-total), parts, note: l.id === "meals" ? "Half of what you spent" : names.length === 1 && names[0] === l.label ? "" : names.length > 3 ? `${names.slice(0, 2).join(", ")} and ${names.length - 2} more` : names.join(", ") });
  }
  const before = cents(rows.reduce((n, r) => n + r.amount, 0));

  const claims: ReturnRow[] = [];
  const car = mileageYear(input.taxCenter || null, year, SHOP_CURRENCY);
  if (car.deduction > 0) claims.push({ id: "car", code: code(fixed.car), label: "Your car", amount: -car.deduction, parts: [], note: car.share !== null ? `${Math.round(car.share * 100)}% of its costs` : `${car.drives.length} ${car.drives.length === 1 ? "drive" : "drives"}` });
  const big = bigRows(input.taxCenter || null, year);
  const bigNames = big.rows.filter((r) => r.claim > 0).map((r) => r.desc);
  if (big.claim > 0) claims.push({ id: "big", code: code(fixed.big), label: "Big purchases", amount: -big.claim, parts: big.rows.filter((r) => r.claim > 0).map((r) => ({ name: r.desc, amount: r.claim })),
    note: `This year's part of ${bigNames.length > 2 ? `${bigNames.length} things` : bigNames.join(" and ")}` });
  const beforeHome = cents(before + claims.reduce((n, r) => n + r.amount, 0));
  const h = runs === "company" ? null : homeOf(input.taxCenter || null, year), home = h ? homeClaim(h) : null;
  const homeAll = cents((home?.claim || 0) + homeLogged);
  // The home can bring the profit down to nothing, never below.
  const homeCan = cents(Math.min(homeAll, Math.max(0, beforeHome)));
  if (homeAll > 0) claims.push({ id: "home", code: code(fixed.home), label: "Part of your home", amount: homeCan ? -homeCan : 0, parts: [...(home ? [{ name: "Its share of the home's costs", amount: home.claim }] : []), ...(homeLogged ? [{ name: "Home office costs you logged", amount: cents(homeLogged) }] : [])],
    note: homeCan < homeAll ? "It can't make a loss" : h ? home!.words : "Home office costs you logged" });
  const profit = cents(beforeHome - homeCan);

  const bridge: BridgeRow[] = [
    { id: "bigprice", label: "Big purchases, added back at their full price", amount: cents(bigPrice) }, { id: "tax", label: "Sales tax you get back on costs", amount: cents(taxBack) },
    { id: "meals", label: "The half of meals that doesn't count", amount: cents(halfMeals) }, { id: "homelogged", label: "Home office costs, moved to your home's share", amount: cents(homeLogged) },
    { id: "out", label: "Costs already in what your products cost to make", amount: cents(leftOut) },
    { id: "stock", label: difference > 0 ? "Stock missing at the count" : "Stock found at the count", amount: cents(-difference) },
    ...claims.map((c) => ({ id: c.id, label: c.label, amount: c.amount })),
  ].filter((b) => Math.abs(b.amount) >= 0.005);
  return {
    form, numbered: numbered(year), rows, before, claims, profit, booksProfit: cents(books.profit), bridge,
    unsorted: [...unsorted.values()].map((u) => ({ ...u, amount: cents(u.amount) })).sort((a, b) => b.amount - a.amount),
    kinds: [...kinds.values()].map((k) => ({ ...k, amount: cents(k.amount) })).sort((a, b) => b.amount - a.amount),
    waiting: books.fxWaitingCount, homeLeft: cents(homeAll - homeCan), bigCount: bigNames.length,
    bigNoLoss: country === "CA" && beforeHome < 0 && big.rows.some((r) => r.claim > 0 && r.big.way === "once"),
    stock: { counted: !!count, opening, made, closing, difference }, madeTwice: books.cogs > 0 ? cents(maybeTwice) : 0,
  };
}

/** The return as text, one line each in the form's order: what Copy all puts on the clipboard. */
export function returnAsText(r: IncomeTaxReturn, year: string, money: (n: number) => string): string {
  const line = (x: { code: string; label: string; amount: number }) => `${x.code ? `${x.code}\t` : ""}${x.label}\t${money(Math.abs(x.amount))}`;
  const tab = r.numbered ? "\t" : "";
  const stock = r.stock.made !== null && r.numbered ? (r.rows.find((x) => x.id === "goods")?.code === "8518"
    ? [["8300", "Opening stock", r.stock.opening!], ["8320", "What you made or bought", r.stock.made], ["8500", "Closing stock", r.stock.closing!]] as const
    : [["35", "Opening stock", r.stock.opening!], ["36", "What you made or bought", r.stock.made], ["41", "Closing stock", r.stock.closing!]] as const).map(([c, label, amount]) => line({ code: c, label, amount })) : [];
  return [`Business income, ${year}`, ...r.rows.flatMap((x) => (x.id === "goods" ? [...stock, line(x)] : [line(x)])), `${tab}Profit before the car, big purchases and home\t${money(r.before)}`, ...r.claims.map(line), `${tab}Profit for your return\t${money(r.profit)}`].join("\n");
}

const setupIn = (tc: Row | null): Row => (tc?.incomeTax && typeof tc.incomeTax === "object" ? tc.incomeTax : {});
/** Saves what they run (or how they pay). `today` starts the list of dates, so nothing earlier is called late. */
export const withRuns = (tc: Row | null, change: Partial<Pick<IncomeTaxSetup, "runs" | "runsName" | "yearEnd" | "ahead">>, today: string): Row => ({ ...(tc || {}), incomeTax: { ...setupIn(tc), ...change, since: today } });
export function withLines(tc: Row | null, lines: Record<string, string>): Row {
  const kept = Object.fromEntries(Object.entries({ ...(setupIn(tc).lines || {}), ...lines }).filter(([, v]) => v));
  return { ...(tc || {}), incomeTax: { ...setupIn(tc), lines: kept } };
}
/** Ticks a tax date as paid or sent, or takes the tick back (`at` empty). */
export function withDateDone(tc: Row | null, id: string, at: string): Row {
  const { [id]: _was, ...rest } = (setupIn(tc).done || {}) as Record<string, string>;
  return { ...(tc || {}), incomeTax: { ...setupIn(tc), done: at ? { ...rest, [id]: at } : rest } };
}
