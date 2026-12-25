// Tax & Bookkeeping › Reports (round two, 24 December 2026, Julian's approved drawing): every report as one plain sheet, a
// title, a date line, columns and rows. The page draws it, Print prints it and Spreadsheet saves it, so the three always
// say the same. Figures come from the files the other money pages use; nothing here writes anything.
import { toCsv } from "@stockroom/csv.js";

import { documentFrame, documentPage, documentTable, docRaw } from "../../../shared/documentKit";
import { SHIPPING_ROW, yearFigures, type YearFigures } from "./yearReport";
import type { TaxSeasonInput } from "./taxSeason";
import type { BalanceSheet, Forecast } from "./moneyStatements";
import type { ChannelProfit } from "./overviewFigures";
import type { IncomeTaxReturn } from "./incomeTax";
import type { OfficeReturn } from "./salesTaxReturns";
import { sentOrNow } from "./salesTaxFigures";
import type { StockValueItem } from "./stockValue";
import { cardFeesForYear } from "./cardFees";
import { orderDay } from "../../lib/shopDay";
import type { PricedDrive } from "./mileage";
import { shortDay } from "./taxDateWords";

type Row = Record<string, any>;
export type SheetCol = { label: string; /** Amounts and counts, on the right. */ num?: boolean; /** Left out on a phone. */ wide?: boolean; /** On a phone, said under the row's words instead: "Sold CA$40.00". */ under?: string; /** A date or a line number: never split over two lines. */ short?: boolean; /** Only on a phone, in place of the ones left out. */ slim?: boolean };
export type SheetRow = { id: string; cells: string[]; note?: string; /** A total: "last" is the one the page is about. */ sum?: "" | "last"; /** The start of a part. */ head?: boolean; tone?: "bad" | "good" };
export type Sheet = { title: string; when: string; cols: SheetCol[]; rows: SheetRow[]; notes: string[]; /** Said in place of an empty table. */ empty?: string; /** The spreadsheet: the shown rows with plain numbers, or a fuller file. */ csv: string; file: string };
export type Money = (n: number) => string;

const MINUS = "−";
const signed = (money: Money, n: number) => (n < 0 ? `${MINUS}${money(-n)}` : money(n));
const plain = (n: number) => n.toFixed(2);
const csvOf = (rows: Array<Array<string | number>>) => toCsv(rows, { bom: true, eol: "\r\n" });
const months = (year: string) => Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`);
const MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const longDay = (day: string) => `${MONTH[Number(day.slice(5, 7)) - 1]} ${Number(day.slice(8, 10))}, ${day.slice(0, 4)}`;
/** "January 1 to December 24, 2026", or the whole of a year that is over. */
export const spanWords = (year: string, today: string) => (year === today.slice(0, 4) ? `January 1 to ${longDay(today)}` : `January 1 to December 31, ${year}`);

/** "+24%", or words where a percent would say nothing. A cost is compared as a size, so spending more reads as +. */
export function changeWords(now: number, before: number): string {
  if (Math.abs(before) < 0.005) return Math.abs(now) < 0.005 ? "" : "New";
  if (now < 0 !== before < 0) return now > before ? "Better" : "Worse";
  const pct = Math.round(((Math.abs(now) - Math.abs(before)) / Math.abs(before)) * 100);
  return pct === 0 ? "Same" : pct > 999 ? "Far more" : `${pct > 0 ? "+" : MINUS}${Math.abs(pct)}%`;
}

type PlLine = { id: string; label: string; of: (f: YearFigures) => number; sum?: "" | "last" };
const plLines = (sharesWord: string): PlLine[] => [
  { id: "sold", label: "Sold", of: (f) => f.revenue },
  { id: "shares", label: sharesWord, of: (f) => -f.shares },
  { id: "making", label: "Making what you sold", of: (f) => -f.cogs },
  { id: "left", label: "Left after making it", of: (f) => f.revenue - f.shares - f.cogs, sum: "" },
  { id: "running", label: "Running costs", of: (f) => -(f.opex - f.fees) },
  { id: "fees", label: "Card fees", of: (f) => -f.fees },
  { id: "profit", label: "Profit", of: (f) => f.profit, sum: "last" },
];
export type PlView = "year" | "months" | "products";

/** Profit and loss: this year beside the one before, or month by month, or product by product. */
export function profitSheet(input: TaxSeasonInput, year: string, today: string, view: PlView, money: Money, sharesWord: string): Sheet {
  const f = yearFigures(input, year), last = String(Number(year) - 1), base = { title: "Profit and loss", when: spanWords(year, today) };
  const waiting = f.fxWaitingCount ? [`${f.fxWaitingCount} ${f.fxWaitingCount === 1 ? "cost is" : "costs are"} waiting for an exchange rate and ${f.fxWaitingCount === 1 ? "isn’t" : "aren’t"} counted yet.`] : [];
  if (view === "months") {
    const rows = months(year).filter((m) => m <= today.slice(0, 7)).map((m) => ({ m, f: yearFigures(input, m) }));
    const cells = (x: YearFigures) => [x.revenue, -(x.shares + x.cogs), -x.opex, x.profit];
    // The months before the shop's first sale or cost of the year say nothing.
    while (rows.length > 1 && !cells(rows[0].f).some((n) => n)) rows.shift();
    const cols: SheetCol[] = [{ label: "Month" }, { label: "Sold", num: true, wide: true, under: "Sold" }, { label: f.shares ? "Making and shares" : "Making it", num: true, wide: true }, { label: "Costs and fees", num: true, wide: true }, { label: "Profit", num: true }];
    const any = rows.some((r) => cells(r.f).some((n) => n));
    return { ...base, cols, notes: waiting, empty: any ? undefined : `Nothing sold or spent in ${year}`, file: `Profit_by_month_${year}.csv`,
      rows: [...rows.map((r) => ({ id: r.m, cells: [MONTH[Number(r.m.slice(5)) - 1], ...cells(r.f).map((n) => signed(money, n))], tone: r.f.profit < -0.005 ? "bad" as const : undefined })), { id: "all", sum: "last", cells: ["The year", ...cells(f).map((n) => signed(money, n))] }],
      csv: csvOf([cols.map((c) => c.label), ...rows.map((r) => [r.m, ...cells(r.f).map(plain)]), [year, ...cells(f).map(plain)]]) };
  }
  if (view === "products") {
    const shown = f.bookStats.filter((b) => b.units || b.revenue || b.shares).sort((a, b) => b.net - a.net);
    const cols: SheetCol[] = [{ label: "Product" }, { label: "Sold", num: true, wide: true, under: "Sold" }, { label: "Money in", num: true, wide: true }, { label: f.shares ? "Making and shares" : "Making it", num: true, wide: true }, { label: "Left", num: true }];
    return { ...base, cols, notes: ["Running costs belong to the whole shop, so they aren’t taken off here."], empty: shown.length ? undefined : `Nothing sold in ${year}`, file: `Profit_by_product_${year}.csv`,
      rows: [...shown.map((b, i) => ({ id: `${b.title}:${i}`, cells: [b.title === SHIPPING_ROW ? "Delivery customers paid for" : b.title, b.units ? String(b.units) : "", money(b.revenue), signed(money, -(b.cogs + b.shares)), signed(money, b.net)], tone: b.net < -0.005 ? "bad" as const : undefined })),
        { id: "all", sum: "last", cells: ["All of it", shown.reduce((n, b) => n + (b.title === SHIPPING_ROW ? 0 : b.units), 0).toLocaleString("en-US"), money(f.revenue), signed(money, -(f.cogs + f.shares)), signed(money, f.revenue - f.cogs - f.shares)] }],
      csv: csvOf([["Product", "Sold", "Money in", "Cost each", "Making it", "Maker's share", "Left"], ...shown.map((b) => [b.title, b.units, plain(b.revenue), plain(b.unitCost), plain(b.cogs), plain(b.shares), plain(b.net)])]) };
  }
  const before = yearFigures(input, last);
  const lines = plLines(sharesWord).filter((l) => l.id !== "shares" || f.shares || before.shares);
  const compare = lines.some((l) => Math.abs(l.of(before)) > 0.005), any = compare || lines.some((l) => Math.abs(l.of(f)) > 0.005);
  const cols: SheetCol[] = [{ label: "" }, { label: year, num: true }, ...(compare ? [{ label: last, num: true, wide: true }, { label: "Change", num: true }] : [])];
  return { ...base, cols, notes: [...waiting, ...(compare && year === today.slice(0, 4) ? [`${last} is the whole year, and ${year} isn’t over yet.`] : [])], empty: any ? undefined : `Nothing sold or spent in ${year}`, file: `Profit_and_loss_${year}.csv`,
    rows: lines.map((l) => ({ id: l.id, sum: l.sum, cells: [l.label, signed(money, l.of(f)), ...(compare ? [signed(money, l.of(before)), changeWords(l.of(f), l.of(before))] : [])] })),
    csv: csvOf([["Profit and loss", year, ...(compare ? [last] : [])], ...lines.map((l) => [l.label, plain(l.of(f)), ...(compare ? [plain(l.of(before))] : [])])]) };
}

/** The accountant's copy: two years as the owner's page last saved them (bookkeeperReports.ts). */
export function savedProfitSheet(pl: Array<{ year: string; revenue: number; cogs: number; opex: number; shares: number; profit: number }>, day: string, money: Money): Sheet {
  type Pl = (typeof pl)[number];
  const lines = ([["sold", "Sold", (p: Pl) => p.revenue], ["shares", "Makers’ shares", (p: Pl) => -p.shares], ["making", "Making what was sold", (p: Pl) => -p.cogs], ["costs", "Running costs and card fees", (p: Pl) => -p.opex], ["profit", "Profit", (p: Pl) => p.profit]] as const)
    .filter(([id]) => id !== "shares" || pl.some((p) => p.shares));
  return { title: "Profit and loss", when: `Up to ${longDay(day)}`, notes: [], file: `Profit_and_loss_${day}.csv`, cols: [{ label: "" }, ...pl.map((p) => ({ label: p.year, num: true }))],
    rows: lines.map(([id, label, of]) => ({ id, sum: id === "profit" ? "last" as const : undefined, cells: [label, ...pl.map((p) => signed(money, of(p)))] })),
    csv: csvOf([["Profit and loss", ...pl.map((p) => p.year)], ...lines.map(([, label, of]) => [label, ...pl.map((p) => plain(of(p)))])]) };
}

/** What the shop owns and owes on a day. */
export function worthSheet(s: BalanceSheet, money: Money, csv: string): Sheet {
  const part = (id: string, label: string, lines: BalanceSheet["assets"], total: string, amount: number): SheetRow[] => [
    { id, head: true, cells: [label, ""] }, ...lines.map((l) => ({ id: `${id}:${l.id}`, cells: [l.label, signed(money, l.amount)], note: l.note })), { id: `${id}:all`, sum: "" as const, cells: [total, signed(money, amount)] }];
  return { title: "What you own and owe", when: `On ${longDay(s.asOf)}`, cols: [{ label: "" }, { label: s.currency, num: true }], notes: s.notes, csv, file: `Own_and_owe_${s.asOf}.csv`,
    rows: [...part("own", "What you own", s.assets, "All you own", s.totalAssets), ...part("owe", "What you owe", s.liabilities, "All you owe", s.totalLiabilities), { id: "equity", sum: "last", cells: ["Your share of the business", signed(money, s.equity)] }] };
}

const FROM: Record<string, string> = { invoice: "Invoice", repeat: "Repeating invoice", bill: "Bill", recurring: "Repeating cost", pending: "Expected cost", tax: "Sales tax" };
/** Money with a date in the next 90 days. The bars above it are the page's own. */
export function cashSheet(f: Forecast, money: Money, csv: string): Sheet {
  const items = f.items.filter((it) => it.source !== "sales");
  return { title: "Cash, next 90 days", when: `${longDay(f.start)} to ${longDay(f.end)}`, notes: f.notes, csv, file: `Cash_ahead_${f.start}.csv`,
    cols: [{ label: "When", short: true }, { label: "What" }, { label: "Amount", num: true }],
    rows: items.map((it, i) => ({ id: `${i}:${it.date}`, cells: [it.late ? "Late" : shortDay(it.date, f.start.slice(0, 4)), it.label, `${it.kind === "in" ? "+" : MINUS}${money(it.amount)}`], note: it.label.startsWith(FROM[it.source] || "?") ? undefined : FROM[it.source], tone: it.kind === "in" ? "good" : undefined })) };
}

export function whereSheet(list: ChannelProfit[], year: string, today: string, money: Money): Sheet {
  const sold = list.reduce((n, c) => n + c.sold, 0), kept = list.reduce((n, c) => n + c.kept, 0);
  return { title: "Profit by where you sold", when: spanWords(year, today), empty: list.length ? undefined : `Nothing sold in ${year}`, file: `Profit_by_place_${year}.csv`,
    cols: [{ label: "Where" }, { label: "Sold", num: true, wide: true, under: "Sold" }, { label: "You keep", num: true }, { label: "Of every 100", num: true, wide: true }],
    rows: [...list.map((c) => ({ id: c.name, cells: [c.name, money(c.sold), signed(money, c.kept), String(c.per100)], tone: c.kept < 0 ? "bad" as const : undefined })), { id: "all", sum: "last", cells: ["Everywhere", money(sold), signed(money, kept), sold ? String(Math.round((kept / sold) * 100)) : ""] }],
    notes: ["After making it, makers’ shares and card fees. Running costs belong to the whole shop, so they aren’t taken off here."],
    csv: csvOf([["Where", "Sold", "You keep", "Of every 100"], ...list.map((c) => [c.name, plain(c.sold), plain(c.kept), c.per100])]) };
}

const RETURN_WORDS: Record<OfficeReturn["state"], string> = { upcoming: "Not over yet", due: "To send", overdue: "Late", filed: "Sent, not paid", paid: "Done", refund: "Refund on its way", nothing: "Nothing to send" };
/** The year's sales tax returns, one line each; the spreadsheet has every line of every return. */
export function returnsSheet(all: OfficeReturn[], year: string, money: Money, csv: (list: OfficeReturn[]) => string): Sheet {
  const list = all.filter((r) => r.period.end.startsWith(year) || r.period.start.startsWith(year)), many = new Set(list.map((r) => r.office.id)).size > 1;
  return { title: "Sales tax returns", when: `Every return for ${year}`, notes: [], empty: list.length ? undefined : `No returns in ${year}`, file: `Sales_tax_returns_${year}.csv`, csv: csv(list),
    cols: [{ label: "Return" }, { label: "Due", wide: true }, { label: "How it stands" }, { label: "Amount", num: true }],
    rows: list.map((r) => { const n = sentOrNow(r) / 100;
      return { id: r.key, cells: [r.period.label, shortDay(r.period.due, year), RETURN_WORDS[r.state], n < 0 ? `${money(-n)} back` : money(n)], note: many ? r.office.name : undefined, tone: r.state === "overdue" ? "bad" as const : undefined }; }) };
}

export function incomeSheet(r: IncomeTaxReturn, year: string, today: string, money: Money): Sheet {
  const code = (c: string) => (r.numbered ? [c] : []);
  const line = (x: IncomeTaxReturn["rows"][number]): SheetRow => ({ id: x.id, cells: [...code(x.code), x.label, signed(money, x.amount)], note: x.note || undefined });
  const all = [...r.rows, ...r.claims], any = r.rows.some((x) => x.amount) || r.claims.length > 0;
  return { title: "Income tax lines", when: `${spanWords(year, today)}${r.form ? `, laid out like ${r.form}` : ""}`, notes: [], empty: any ? undefined : `Nothing sold or spent in ${year}`, file: `Income_tax_lines_${year}.csv`,
    cols: [...(r.numbered ? [{ label: "Line", short: true }] : []), { label: "What" }, { label: "Amount", num: true }],
    rows: [...r.rows.map(line), ...(r.claims.length ? [{ id: "before", sum: "" as const, cells: [...code(""), "Profit before these", signed(money, r.before)] }] : []), ...r.claims.map(line), { id: "profit", sum: "last", cells: [...code(""), "Profit for your return", signed(money, r.profit)] }],
    csv: csvOf([[...(r.numbered ? ["Line"] : []), "What", "Amount", "Note"], ...all.map((x) => [...code(x.code), x.label, plain(x.amount), x.note]), [...code(""), "Profit for your return", plain(r.profit), ""]]) };
}

/** What is unsold and what it cost, dearest first. Values are in the shop's own currency. */
export function stockSheet(items: StockValueItem[], today: string, counted: number | null, year: string, money: Money, csv: string): Sheet {
  const held = items.filter((i) => i.totalUnsold > 0).sort((a, b) => b.totalCostCAD - a.totalCostCAD), noRate = held.filter((i) => !i.fxRate).length;
  const cost = held.reduce((n, i) => n + (i.fxRate ? i.totalCostCAD : 0), 0), units = held.reduce((n, i) => n + i.totalUnsold, 0);
  return { title: "Stock at year end", when: `As it stands on ${longDay(today)}`, csv, file: `Stock_value_${today}.csv`, empty: held.length ? undefined : "Nothing unsold",
    cols: [{ label: "Product" }, { label: "Left", num: true }, { label: "Cost each", num: true, wide: true }, { label: "What it cost", num: true }, { label: "Would sell for", num: true, wide: true }],
    rows: [...held.map((i) => ({ id: i.id, cells: [i.title, String(i.totalUnsold), i.fxRate ? money(i.unitCost * i.fxRate) : "", i.fxRate ? money(i.totalCostCAD) : "Needs a rate", i.fxRate ? money(i.totalRetailCAD) : ""], note: i.stockConsigned ? `${i.stockConsigned} at stockists` : undefined })),
      { id: "all", sum: "last", cells: ["All of it", String(units), "", money(cost), money(held.reduce((n, i) => n + (i.fxRate ? i.totalRetailCAD : 0), 0))] }],
    notes: [counted === null ? `Count your stock on December 31 in the Tax centre: your ${year} return uses that count.` : `You counted ${money(counted)} for December 31, ${year}. Your return uses that.`,
      ...(noRate ? [`${noRate} ${noRate === 1 ? "product has" : "products have"} no exchange rate yet and ${noRate === 1 ? "isn’t" : "aren’t"} in the totals.`] : [])] };
}

export function ledgerSheet(rows: Row[], year: string, today: string, money: Money, csv: string, file: string): Sheet {
  const live = rows.filter((r) => !r.voided), of = (r: Row) => Number(r.baseAmount) || 0;
  const total = (into: boolean) => live.filter((r) => !!r.isIncome === into).reduce((n, r) => n + of(r), 0);
  return { title: "Full ledger", when: spanWords(year, today), notes: [], csv, file, empty: live.length ? undefined : `Nothing sold or spent in ${year}`,
    cols: [{ label: "Date", short: true }, { label: "What" }, { label: "In", num: true, wide: true }, { label: "Out", num: true, wide: true }, { label: "In or out", num: true, slim: true }],
    rows: [{ id: "all", sum: "last", cells: ["", `${live.length} ${live.length === 1 ? "line" : "lines"}`, money(total(true)), money(total(false)), signed(money, total(true) - total(false))] },
      ...live.map((r, i) => ({ id: `${i}`, cells: [shortDay(String(r.date), year), String(r.desc || r.cat || "").replace(/ \(Qty: (\d+)\)$/, (_, n: string) => (n === "1" ? "" : ` × ${n}`)), r.isIncome ? money(of(r)) : "", r.isIncome ? "" : money(of(r)), r.isIncome ? `+${money(of(r))}` : signed(money, -of(r))], note: r.isIncome ? undefined : String(r.cat || "") || undefined }))] };
}

export function costsSheet(list: Array<{ name: string; count: number; spent: number; total: number; rate: number }>, year: string, today: string, money: Money, csv: string): Sheet {
  const shown = list.filter((c) => c.spent > 0).sort((a, b) => b.spent - a.spent);
  return { title: "Costs by category", when: spanWords(year, today), notes: [], csv, file: `Costs_by_category_${year}.csv`, empty: shown.length ? undefined : `No costs in ${year}`,
    cols: [{ label: "Category" }, { label: "Costs", num: true, wide: true }, { label: "Spent", num: true, wide: true }, { label: "You can claim", num: true }],
    rows: [...shown.map((c) => ({ id: c.name, cells: [c.name, String(c.count), money(c.spent), money(c.total)], note: c.rate < 1 ? `${Math.round(c.rate * 100)}% of it counts` : undefined })),
      { id: "all", sum: "last", cells: ["All of it", String(shown.reduce((n, c) => n + c.count, 0)), money(shown.reduce((n, c) => n + c.spent, 0)), money(shown.reduce((n, c) => n + c.total, 0))] }] };
}

/** Card fees month by month, each currency on lines of its own. */
export function feesSheet(orders: Row[], year: string, today: string, moneyIn: (n: number, currency: string) => string): Sheet {
  const all = cardFeesForYear(orders, year), many = all.lines.length > 1;
  const byMonth = new Map<string, Row[]>();
  for (const o of orders) { const m = orderDay(o.paidAt || o.createdAt).slice(0, 7); if (m.startsWith(year)) byMonth.set(m, [...(byMonth.get(m) || []), o]); }
  const rows = months(year).flatMap((m) => cardFeesForYear(byMonth.get(m) || [], year).lines.map((l) => ({ m, l })));
  const cells = (first: string, l: { orders: number; feeMinor: number; currency: string }) => [first, String(l.orders), moneyIn(l.feeMinor / 100, l.currency)];
  return { title: "Card fees", when: spanWords(year, today), file: `Card_fees_${year}.csv`, empty: rows.length ? undefined : `No card fees in ${year}`,
    cols: [{ label: "Month" }, { label: "Orders", num: true }, { label: "Fees", num: true }],
    rows: [...rows.map(({ m, l }) => ({ id: `${m}:${l.currency}`, cells: cells(MONTH[Number(m.slice(5)) - 1], l) })), ...all.lines.map((l) => ({ id: `all:${l.currency}`, sum: "last" as const, cells: cells(many ? `The year in ${l.currency}` : "The year", l) }))],
    notes: ["They already count in your profit. There is nothing to log.", ...(all.missing ? [`${all.missing} paid ${all.missing === 1 ? "order’s fee isn’t" : "orders’ fees aren’t"} known yet. They fill in once the payout arrives.`] : [])],
    csv: csvOf([["Month", "Currency", "Orders", "Fees"], ...rows.map(({ m, l }) => [m, l.currency, l.orders, plain(l.feeMinor / 100)])]) };
}

export function drivesSheet(d: { drives: PricedDrive[]; distance: number; deduction: number; unit: string; method: string; share: number | null }, year: string, today: string, money: Money, csv: string): Sheet {
  const far = (n: number, unit: string) => `${Math.round(n * 10) / 10} ${unit}`, byCar = d.method === "share";
  return { title: "Drive log", when: spanWords(year, today), csv, file: `Drive_log_${year}.csv`, empty: d.drives.length ? undefined : `No drives in ${year}`,
    cols: [{ label: "Date", short: true }, { label: "Drive" }, { label: "Distance", num: true }, ...(byCar ? [] : [{ label: "To claim", num: true }])],
    rows: [...d.drives.map((x, i) => ({ id: `${i}`, cells: [shortDay(x.date, year), `${x.from ? `${x.from} to ${x.to}` : x.to}${x.roundTrip ? " and back" : ""}`, far(x.total, x.unit), ...(byCar ? [] : [x.rate ? money(x.deduction) : ""])], note: x.purpose || undefined })),
      { id: "all", sum: "last", cells: ["", `${d.drives.length} ${d.drives.length === 1 ? "drive" : "drives"}`, far(d.distance, d.unit), ...(byCar ? [] : [money(d.deduction)])] }],
    notes: byCar && d.share !== null ? [`${Math.round(d.share * 100)}% of your car’s year was for the shop: ${money(d.deduction)} to claim.`] : [] };
}

/** The sheet as a printed page, in the look of the shop's other documents. */
export function sheetPage(s: Sheet, press: string): string {
  const strong = (t: string) => docRaw(`<strong>${t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!))}</strong>`);
  const words = wordsColumn(s), printed = (_: unknown, i: number) => !s.cols[i]?.slim;
  const rows = s.rows.map((r) => r.cells.map((c, i) => (r.sum !== undefined || r.head ? strong(c) : r.note && i === words ? `${c} (${r.note})` : c)).filter(printed));
  return documentPage(s.title, documentFrame({ press: { name: press }, title: s.title, details: [{ label: "For", value: s.when }], body: documentTable(s.cols.filter(printed).map((c) => ({ label: c.label, align: c.num ? "right" as const : undefined })), rows), footer: s.notes.join(" ") }));
}
/** The column that carries a row's note, on screen as in print: the second when the first is a date or a line number. */
export const wordsColumn = (s: Sheet): number => (/^(Date|When|Line)$/.test(s.cols[0]?.label || "") ? 1 : 0);
