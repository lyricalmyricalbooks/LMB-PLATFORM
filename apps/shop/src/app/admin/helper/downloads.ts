// Any list or report as a file, from the chat (functions/shopDo/downloads.js, file.download). Each one is made by the
// page's own code, so the file is the one the page gives. The card says what is in it before it is saved.
import { toCsv } from "@stockroom/csv.js";
import { downloadCsv } from "@stockroom/download.js";
import { adminApi } from "../api";
import { shopProfile } from "../../../lib/shopProfile";
import { DEFAULT_SHOP_NAME } from "../../../shared/shopIdentity";
import { orderDay } from "../../lib/shopDay";
import { buildRetentionCohorts, cohortsToCsv, computeMarginAnalytics, marginsToCsv } from "../analytics/analyticsCohorts";
import { catalogToCsv } from "../bulkPricing";
import { describeDiscount } from "../discountDescribe";
import { buildCustomers, consentOf, customersToCsv, withInPerson, withMovedCustomers, type StockroomBuyer } from "../customerInsights";
import { emailHash } from "../emailHash";
import { giftCardsCsv } from "../giftCardsAdmin";
import { buildInventory, inventoryToCsv, lowStockThreshold } from "../inventoryInsights";
import { csvRecords, exportOrdersCsv } from "../orderCsv";
import { getOrdersCached } from "../ordersCache";
import { reorderCsv } from "../reorderList";
import { mergeSales, salesCsv, stockroomSaleRows, websiteSaleRows } from "../salesList";
import { stockroomBridge, type StockroomSale } from "../stockroomBridge";
import { inMoneyPeriod } from "../stockroom/moneyPeriod";
import { loadMoneyRecords } from "../stockroom/moneyRecords";
import { categoriesCsv, ledgerCsvFile, sourcesOf, taxCenterModel } from "../stockroom/moneyReports";
import { balanceSheet, balanceSheetCsv, cashForecast, forecastCsv } from "../stockroom/moneyStatements";
import { drivesCsv, pricedDrives } from "../stockroom/mileage";
import { returnsCsv } from "../stockroom/salesTaxReturns";
import { stockValueCsv } from "../stockroom/stockValue";
import { stockroomApi } from "../stockroom/stockroomData";
import { downloadTaxPack, fileStart } from "../stockroom/taxPack";
import { yearReportCsv } from "../stockroom/yearReport";
import type { Finisher } from "./finish";
import { helperData } from "./data";
import { returnsNow, salesTaxNow } from "./finishMoney";
import { card, n, type Rec, type Row, stop, today } from "./stockroomFind";

type Made = { name: string; text: string; /** What a line is, for the card. */ rows: Row[] };
const shop = () => shopProfile.name || DEFAULT_SHOP_NAME;
const real = async (): Promise<Rec[]> => ((await getOrdersCached()) as Rec[]).filter((o) => o.isTest !== true && o.practiceOrder !== true);
/** How many lines a file has under its headings. */
const lines = (text: string) => Math.max(0, csvRecords(text.trim()).length - 1);
const counted = (name: string, text: string, one: string, many?: string, rows: Row[] = []): Made => {
  const count = lines(text);
  return count ? { name, text, rows: [["In it", n(count, one, many)], ...rows] } : stop(`There are no ${many || `${one}s`} to put in it.`);
};
const inPeriod = (day: string, period: string) => !period || (/-\d\d$/.test(period) ? day.startsWith(period) : inMoneyPeriod(day, period));
const tag = (period: string) => (period ? `-${period.toLowerCase()}` : "");

const books = async () => { const records = await loadMoneyRecords(), sources = sourcesOf(records); return { records, sources, input: { books: records.books as Rec[], states: sources.states, taxCenter: sources.taxCenter, fxRateCache: sources.fxRateCache, serviceSales: sources.serviceSales } }; };
const statement = async () => { const { records, sources } = await books(); return { records, sources, orders: (await getOrdersCached()) as never, today: today(), salesTax: await salesTaxNow(records) }; };

const FILES: Record<string, (period: string) => Promise<Made>> = {
  async orders(period) {
    const list = (await real()).filter((o) => inPeriod(orderDay(o.createdAt), period));
    return counted(`orders${tag(period) || `-${today()}`}.csv`, list.length ? exportOrdersCsv(list, { paidOnly: false }) : "", "order", undefined, [["Unpaid and cancelled", "Included"]]);
  },
  async sales(period) {
    const answer = await stockroomBridge.ask<{ rows: StockroomSale[] } | { refused: true }>({ what: "sales", since: "" });
    const byHand = answer && "rows" in answer ? stockroomSaleRows(answer.rows) : null;
    const rows = mergeSales(websiteSaleRows((await getOrdersCached()) as never, ""), byHand || []).filter((r) => inPeriod(String(r.date || ""), period));
    return counted(`sales${tag(period) || `-${today()}`}.csv`, rows.length ? salesCsv(rows, { period: period || "All time", channel: "Everywhere" }) : "", "sale", undefined, byHand ? [] : [["Careful", "Your stockroom couldn’t be read, so only website sales are in it"]]);
  },
  async customers() {
    const [orders, notes, consent, buyers] = await Promise.all([real(), adminApi.listCustomerNotes(), adminApi.getMarketingConsent(),
      Promise.all([import("../stockroom/customers"), stockroomApi.load()]).then(([m, records]) => m.buildCustomers(records).customers as StockroomBuyer[], () => [])]);
    const rows = withInPerson(withMovedCustomers(buildCustomers(orders), notes as never), buyers), hashes = new Map(await Promise.all(rows.map(async (c) => [c.key, await emailHash(c.key)] as const)));
    const noted = new Map((notes as Rec[]).map((x) => [x.id, x]));
    return counted(`customers-${today()}.csv`, rows.length ? customersToCsv(rows, (c) => consentOf(c.email, consent.subscribed, consent.optedOutHashes, hashes.get(c.key)), (c) => noted.get(hashes.get(c.key))?.tags || []) : "", "customer", undefined, [["Newsletter", "It says who said yes to it"]]);
  },
  async products() { const list = await adminApi.getAllBooks(); return counted(`products-${today()}.csv`, list.length ? catalogToCsv(list) : "", "line"); },
  async stock() {
    const [list, orders, settings] = await Promise.all([adminApi.getAllBooks(), real(), adminApi.getSettings()]);
    const rows = buildInventory(list, orders.filter((o) => o.paymentStatus === "paid"), lowStockThreshold(settings)).filter((r) => !r.archived && !r.draft);
    return counted(`stock-${today()}.csv`, rows.length ? inventoryToCsv(rows) : "", "line");
  },
  async reorder() { const rows = await helperData.reorder(); return counted(`reorder-${today()}.csv`, rows.length ? reorderCsv(rows) : "", "thing to reorder", "things to reorder"); },
  async codes() {
    const [all, products] = await Promise.all([adminApi.getDiscounts() as Promise<Rec[]>, adminApi.getAllBooks()]), list = all.filter((d) => d.code);
    return counted(`discount-codes-${today()}.csv`, list.length ? toCsv([["Code", "What it gives", "Used", "Uses allowed", "Ends", "On"], ...list.map((d) => [
      d.code, describeDiscount(d, products), Number(d.usageCount) || 0, d.usageLimit || "", String(d.expiryDate || "").slice(0, 10), d.isActive === false ? "No" : "Yes"])]) : "", "code");
  },
  async gift_cards() { const list = await adminApi.getGiftCards(); return counted(`gift-cards-${today()}.csv`, list.length ? giftCardsCsv(list) : "", "gift card", undefined, [["The codes", "Only their last 4 characters"]]); },
  async product_profit() { const [orders, list] = await Promise.all([real(), adminApi.getAllBooks()]); return counted(`profit-by-product-${today()}.csv`, marginsToCsv(computeMarginAnalytics(orders, Object.fromEntries(list.map((b: Rec) => [b.id, b])))), "line"); },
  async came_back() { return counted(`who-came-back-${today()}.csv`, cohortsToCsv(buildRetentionCohorts(await real())), "month"); },
  async profit(year) { const { input } = await books(), f = yearReportCsv(input as never, year); return { ...f, rows: [["In it", "Sales, costs and profit"], ...(f.waiting ? [["Careful", `${n(f.waiting, "cost")} waiting for an exchange rate ${f.waiting === 1 ? "isn’t" : "aren’t"} counted yet`] as Row] : [])] }; },
  async ledger(year) { const { sources } = await books(), m = taxCenterModel(sources, year), f = ledgerCsvFile(m.rows, m.baseCurrency); return counted(f.name, m.rows.length ? f.text : "", "sale or cost", "sales or costs"); },
  async costs(year) { const { sources } = await books(), m = taxCenterModel(sources, year); return counted(`Expenses_by_category_${year}.csv`, m.categories.list.length ? categoriesCsv(m.categories.list) : "", "kind of cost", "kinds of cost"); },
  async drives(year) {
    const { sources } = await books(), list = pricedDrives((sources.taxCenter || {}) as Rec).filter((d) => inMoneyPeriod(d.date, year));
    if (!list.length) return stop(`You have no drives written down in ${year}.`);
    return { ...drivesCsv(list, year, taxCenterModel(sources, year).baseCurrency), rows: [["In it", n(list.length, "drive")]] };
  },
  async tax_returns() {
    const now = await returnsNow(24);
    if (!now) return stop("You don't collect sales tax yet. Set it up under Settings, Sales tax.");
    const done = now.all.filter((r) => r.state !== "upcoming");
    return done.length ? { name: `Sales_tax_returns_${today()}.csv`, text: returnsCsv(done), rows: [["In it", n(done.length, "return")]] } : stop("No return is finished yet.");
  },
  async balance() { const s = balanceSheet(await statement(), today()); return { name: `${fileStart(shop())}_Balance_sheet_${s.asOf}.csv`, text: balanceSheetCsv(s, shop()), rows: [["In it", "What you own and owe today"]] }; },
  async cash_ahead() { const f = cashForecast(await statement()); return { name: `${fileStart(shop())}_Cash_forecast_${f.start}.csv`, text: forecastCsv(f, shop()), rows: [["In it", "Money in and out, week by week"]] }; },
  async stock_value() {
    const { records, sources } = await books();
    return { name: `${fileStart(shop())}_Inventory_Valuation_${today()}.csv`, text: stockValueCsv(records.books as Rec[], records.states as Rec, sources.fxRateCache, (sources.taxCenter as Rec)?.businessExpenses || [], shop(), today()), rows: [["In it", "What each item cost you and is worth"]] };
  },
};

export const downloadFile: Finisher = card({
  busy: "Making it…",
  async check({ what, period }) {
    if (what === "tax_pack") {
      const count = (await books()).sources;
      const model = taxCenterModel(count, period);
      return { yes: "Download the tax pack", rows: [["In it", `Profit and loss, balance sheet, ${n(model.rows.length, "sale or cost", "sales and costs")}, sales tax and your receipts`], ["Comes as", "One folder, zipped"]] };
    }
    const { rows } = await FILES[what](period);
    return { yes: "Download it", rows: [...rows, ["Opens in", "Excel, Numbers or Google Sheets"]] };
  },
  async run({ what, period }) {
    if (what === "tax_pack") {
      const orders = await getOrdersCached().then((o) => o as Rec[], () => null);
      const [records, settings] = await Promise.all([loadMoneyRecords(), adminApi.getSettings()]);
      return (await downloadTaxPack({ records, orders, year: period, today: today(), pressName: shop(), settings: settings as Rec, salesTax: await salesTaxNow(records) })).text;
    }
    const { name, text } = await FILES[what](period);
    downloadCsv(text, name);
    return `Downloaded: ${name}.`;
  },
});
export { FILES };
