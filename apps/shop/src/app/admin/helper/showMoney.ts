// The helper's answers about the shop's books (functions/shopDo/money.js, money.show): the pages' own figures, worked
// out and shown in the owner's browser. Nothing here goes back to the AI.
import { fmt } from "@stockroom/money.js";
import { SHOP_CURRENCY } from "../moneySign";
import { getOrdersCached } from "../ordersCache";
import { artistRows } from "../stockroom/makers";
import { distanceText, pricedDrives } from "../stockroom/mileage";
import { openBills, openInvoices, type MoneyDueRow } from "../stockroom/moneyDue";
import { inMoneyPeriod } from "../stockroom/moneyPeriod";
import { loadMoneyRecords } from "../stockroom/moneyRecords";
import { sourcesOf, taxCenterModel } from "../stockroom/moneyReports";
import { balanceSheet, cashForecast } from "../stockroom/moneyStatements";
import { stockValue } from "../stockroom/stockValue";
import { baseCurrencyOf } from "../stockroom/taxExpense";
import { yearFigures } from "../stockroom/yearReport";
import { returnsNow, salesTaxNow } from "./finishMoney";
import { dayText, matches, n, type Rec, type Row, showing, stop, today } from "./stockroomFind";
import { sentOrNow } from "../stockroom/salesTaxFigures";

const MOST = 8;
/** The first few, and how many are left. */
const few = (rows: Row[]): Row[] => (rows.length > MOST ? [...rows.slice(0, MOST), ["And", `${rows.length - MOST} more`]] : rows);
/** A row for each currency's total: amounts in different money are never added up. */
function totals(list: { amount: number; code: string }[]): string {
  const by = new Map<string, number>();
  for (const { amount, code } of list) by.set(code, (by.get(code) || 0) + amount);
  return [...by].map(([code, sum]) => fmt(sum, code)).join(" + ");
}
/** Rows are told apart by their names, so a second Acme becomes Acme (2). */
function named(rows: Row[]): Row[] {
  const seen = new Map<string, number>();
  return rows.map(([name, value]) => { const times = (seen.get(name) || 0) + 1; seen.set(name, times); return [times > 1 ? `${name} (${times})` : name, value]; });
}
const read = async () => { const records = await loadMoneyRecords(), sources = sourcesOf(records); return { records, sources, tc: (records.taxCenter || {}) as Rec, base: baseCurrencyOf(records.taxCenter as Rec) }; };
const orders = async () => (await getOrdersCached()) as Rec[];

const VIEWS: Record<string, (args: Rec) => Promise<Row[]>> = {
  async year({ period }) {
    const { records, sources, base } = await read();
    const f = yearFigures({ books: records.books as Rec[], states: sources.states, taxCenter: sources.taxCenter, fxRateCache: sources.fxRateCache, serviceSales: sources.serviceSales } as never, period), left = (v: number) => fmt(v, base);
    return [["Sales", left(f.revenue)], ...(f.services ? [["From bookings", left(f.services)] as Row] : []), ["What those items cost you", left(f.cogs)], ["Running costs", left(f.opex)], ...(f.shares ? [["Makers' shares", left(f.shares)] as Row] : []), [f.profit < 0 ? "Loss" : "Profit", left(Math.abs(f.profit))],
      ...(f.missingReceiptsCount ? [["No receipt yet", n(f.missingReceiptsCount, "cost")] as Row] : []), ...(f.fxWaitingCount ? [["Not counted yet", `${n(f.fxWaitingCount, "cost")} waiting for an exchange rate`] as Row] : [])];
  },
  async costs({ period, words, cat }) {
    const { sources } = await read(), model = taxCenterModel(sources, period.slice(0, 4)), base = model.baseCurrency;
    let rows = (model.rows as Rec[]).filter((r) => !r.isIncome && inMoneyPeriod(r.date, period) && (!cat || r.cat === cat));
    if (words) rows = matches(rows, words, (r) => `${r.desc} ${r.vendor || ""}`);
    if (!rows.length) return [["Costs", "None written down"]];
    const sum = rows.reduce((total, r) => total + (Number(r.baseAmount) || 0), 0), head: Row[] = [["In all", `${fmt(sum, base)}, ${n(rows.length, "cost")}`]];
    if (words || cat) return [...head, ...named(few(rows.map((r): Row => [String(r.desc || "Cost"), `${fmt(Number(r.baseAmount) || 0, base)}, ${dayText(String(r.date || ""))}`])))];
    const by = new Map<string, number>();
    for (const r of rows) by.set(r.cat || "Other", (by.get(r.cat || "Other") || 0) + (Number(r.baseAmount) || 0));
    return [...head, ...few([...by].sort((a, b) => b[1] - a[1]).map(([name, v]): Row => [name, fmt(v, base)]))];
  },
  async worth() {
    const { records, sources } = await read(), s = balanceSheet({ records, sources, orders: (await orders()) as never, today: today(), salesTax: await salesTaxNow(records) }, today()), say = (v: number) => fmt(v, s.currency);
    return named([...s.assets.filter((l) => l.amount).map((l): Row => [l.label, say(l.amount)]), ["You own in all", say(s.totalAssets)], ...s.liabilities.filter((l) => l.amount).map((l): Row => [l.label, say(l.amount)]), ["You owe in all", say(s.totalLiabilities)], ["Left over, yours", say(s.equity)], ["How cash is counted", "From your records, not read from your bank"]]);
  },
  async ahead() {
    const { records, sources } = await read(), f = cashForecast({ records, sources, orders: (await orders()) as never, today: today(), salesTax: await salesTaxNow(records) }), say = (v: number) => fmt(v, f.currency), soon = f.items.filter((i) => i.source !== "sales");
    return named([["Today", say(f.startCash)], ["Lowest", `${say(f.lowest.balance)}, week of ${dayText(f.lowest.week)}`], ["In 90 days", say(f.endCash)], ["Usual sales", `${say(f.weeklySales)} a week`],
      ...few(soon.map((i): Row => [i.label, `${i.kind === "in" ? "In" : "Out"} ${say(i.amount)}, ${i.late ? "late" : dayText(i.date)}`])), ["How cash is counted", "From your records, not read from your bank"]]);
  },
  async due() {
    const { records } = await read(), owed = openInvoices(records, today()), bills = openBills(records, today());
    const line = (r: MoneyDueRow): Row => [`${r.who}${r.ref ? ` ${r.ref}` : ""}`, `${fmt(r.amount, r.code)}${r.dueDate ? `, ${r.late ? "was due" : "due"} ${dayText(r.dueDate)}` : ""}`], soonest = (a: MoneyDueRow, b: MoneyDueRow) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999");
    return named([["Owed to you", owed.length ? `${totals(owed)}, ${n(owed.length, "invoice")}` : "Nothing"], ...few([...owed].sort(soonest).map(line)), ["You have to pay", bills.length ? `${totals(bills)}, ${n(bills.length, "bill")}` : "Nothing"], ...few([...bills].sort(soonest).map(line))]);
  },
  async repeating() {
    const { sources } = await read(), { recurring, recurringSummary: s, baseCurrency } = taxCenterModel(sources, "all"), live = recurring.filter((r) => r.status !== "ended");
    if (!live.length) return [["Repeating costs", "None"]];
    return named([["In all", `${fmt(s.monthlyBase, baseCurrency)} a month, ${fmt(s.annualBase, baseCurrency)} a year`], ...few([...live].sort((a, b) => b.perMonth - a.perMonth).map((r): Row => [r.desc, `${fmt(r.amount, r.currency)}, ${r.every.toLowerCase()}${r.status === "paused" ? ", paused" : r.next ? `, next ${dayText(r.next)}` : ""}`]))]);
  },
  async trips({ period }) {
    const { sources, tc } = await read(), model = taxCenterModel(sources, period.slice(0, 4)), base = model.baseCurrency, drives = pricedDrives(tc).filter((d) => inMoneyPeriod(d.date, period)), spent = new Map<string, number>();
    for (const r of model.rows as Rec[]) if (!r.isIncome && r.trip && inMoneyPeriod(r.date, period)) spent.set(r.trip, (spent.get(r.trip) || 0) + (Number(r.baseAmount) || 0));
    for (const t of (tc.trips || []) as Rec[]) if (t.startDate && inMoneyPeriod(t.startDate, period) && !spent.has(t.name)) spent.set(t.name, 0);
    const far = new Map<string, number>();
    for (const d of drives) far.set(d.unit, (far.get(d.unit) || 0) + d.total);
    return [...few([...spent].sort((a, b) => b[1] - a[1]).map(([name, v]): Row => [name, v ? fmt(v, base) : "No costs yet"])), ...(spent.size ? [] : [["Trips", "None"] as Row]),
      ["Drives", drives.length ? `${n(drives.length, "drive")}, ${[...far].map(([unit, v]) => distanceText(v, unit as never)).join(" + ")}` : "None"], ...(drives.length ? [["Worth in your books", fmt(drives.reduce((sum, d) => sum + d.deduction, 0), base)] as Row] : [])];
  },
  async tax() {
    const now = await returnsNow();
    if (!now) return stop("You don't collect sales tax yet. Set it up under Settings, Sales tax.");
    const WORDS: Record<string, string> = { upcoming: "still open", due: "ready to file", overdue: "late", filed: "filed, not paid", paid: "filed and paid", refund: "filed", nothing: "filed, nothing to pay" };
    const list = [...now.all].sort((a, b) => b.period.end.localeCompare(a.period.end));
    return list.length ? named(few(list.map((r): Row => [`${r.office.tax}, ${r.period.label}`, `${sentOrNow(r) < 0 ? "Comes back to you: " : ""}${fmt(Math.abs(sentOrNow(r)) / 100, now.currency)}, ${WORDS[r.state]}${["upcoming", "due", "overdue"].includes(r.state) ? `, due ${dayText(r.period.due)}` : ""}`]))) : [["Returns", "None yet"]];
  },
  async shares() {
    const { records } = await read(), rows = artistRows(records), owing = rows.filter((r) => r.owed > 0 && r.direction !== "settled"), yours = owing.filter((r) => r.direction === "to-artist");
    if (!rows.length) return [["Shares", "None of your titles has one"]];
    return named([["You owe in all", yours.length ? totals(yours.map((r) => ({ amount: r.owed, code: r.currency }))) : "Nothing"], ...few(owing.map((r): Row => [`${r.artist || "The author"}, ${r.title}`, `${fmt(r.owed, r.currency)}${r.direction === "to-publisher" ? ", they owe you" : ""}`]))]);
  },
  async sort_out() {
    const { records, sources } = await read(), year = today().slice(0, 4), missing = yearFigures({ books: records.books as Rec[], states: sources.states, taxCenter: sources.taxCenter, fxRateCache: sources.fxRateCache } as never, year).missingReceiptsCount, gaps = ((taxCenterModel(sources, year).gaps as Rec).gaps || []) as Rec[], late = openBills(records, today()).filter((b) => b.late), tax = ((await returnsNow())?.all || []).filter((r) => r.state === "due" || r.state === "overdue");
    const rows: Row[] = [...(tax.length ? [["Sales tax", `${n(tax.length, "return")} to file`] as Row] : []), ...(late.length ? [["Late bills", `${n(late.length, "bill")}, ${totals(late)}`] as Row] : []), ...(missing ? [["No receipt yet", `${n(missing, "cost")} this year`] as Row] : []), ...few(gaps.map((g, i): Row => [i ? `Worth a look (${i + 1})` : "Worth a look", String(g.title)]))];
    return rows.length ? rows : [["Your books", "Nothing needs you"]];
  },
  async stock() {
    const { records, sources } = await read(), { items, totals: t } = stockValue(records.books as Rec[], records.states as Rec, sources.fxRateCache), say = (v: number) => fmt(v, SHOP_CURRENCY), costless = items.filter((i) => i.totalUnsold && !i.unitCost).length;
    return named([["What it cost you", say(t.totalAssetValueCostCAD)], ["At your prices", say(t.totalAssetValueRetailCAD)], ["Items", t.totalUnsoldUnits.toLocaleString()], ...(costless ? [["No cost written down", n(costless, "product")] as Row] : []), ...few(items.filter((i) => i.totalCostCAD).sort((a, b) => b.totalCostCAD - a.totalCostCAD).map((i): Row => [i.title, `${say(i.totalCostCAD)}, ${n(i.totalUnsold, "item")}`]))]);
  },
};

export const showMoney = showing((args) => VIEWS[args.about](args));
export { VIEWS };
