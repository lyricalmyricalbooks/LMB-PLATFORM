// The top of the Tax centre (redesign, 11 November 2026): sales tax for a period (this quarter, the last two, or the
// year so far). Pure. Website sales tax comes from the shop's own orders by the bookkeeping rules
// (src/shared/bookkeeping.ts: real paid orders only, each tax by its name in the books, refunds on their own day);
// fair, stockist and other stockroom sales come from the ledger, where no tax is recorded. Fair and till sales get theirs
// from the shop's own in-person tax (inPersonTax.ts), once it collects. Nothing is invented: a figure with no source says so.
import { bookkeepingLinesBetween, type BookkeepingOrder, type BookkeepingOrderLine } from "../../../shared/bookkeeping";
import { SHOP_TZ, shopDayKey } from "../../lib/shopDay";
import { MEMBERSHIP_SOURCE, OTHER_SALES, SERVICE_SOURCE } from "./serviceSales";
import { addTaxed, taxedMoney, type TaxedMoney } from "./taxOffices";
import { toCents } from "@stockroom/cents.js";
import { inPersonParts } from "@stockroom/bookkeeping-days.js";
import { inPersonRateFor, inPersonWords, needsItems, saleTaxOf, type InPersonTax } from "./inPersonTax";

type Row = Record<string, any>;

export type TaxPeriod = { id: string; label: string; start: string; end: string; open: boolean; quarter: boolean };

const pad = (n: number) => String(n).padStart(2, "0");
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const dayMs = (key: string) => Date.parse(`${key}T00:00:00Z`);

export function quarterOf(year: number, q: number, today: string): TaxPeriod {
  const first = (q - 1) * 3 + 1;
  const start = `${year}-${pad(first)}-01`;
  const end = `${year}-${pad(first + 2)}-${pad(lastDay(year, first + 2))}`;
  const open = today >= start && today <= end;
  return { id: `${year}-Q${q}`, label: `Q${q} ${year}`, start, end, open, quarter: true };
}

/** This quarter, the two before it and the year so far. */
export function taxPeriods(now = Date.now()): TaxPeriod[] {
  const today = shopDayKey(now);
  const year = Number(today.slice(0, 4));
  const q = Math.ceil(Number(today.slice(5, 7)) / 3);
  const back = (n: number) => { const i = year * 4 + (q - 1) - n; return quarterOf(Math.floor(i / 4), (i % 4) + 1, today); };
  return [back(0), back(1), back(2), { id: `${year}-ytd`, label: "Year to date", start: `${year}-01-01`, end: today, open: true, quarter: false }];
}

/** The period pills for a year: this year's are taxPeriods (open quarter, two before it, year to date); a past year's are
 * its four quarters, newest first, and the whole year; a year still to come (next year, offered from December) its
 * quarters in order from the first, and the whole year, so picking 2027 in 2026 shows 2027 and not this year. */
export function yearPeriods(year: string, now = Date.now()): TaxPeriod[] {
  const today = shopDayKey(now);
  const thisYear = today.slice(0, 4);
  if (year === thisYear) return taxPeriods(now);
  const y = Number(year);
  const whole: TaxPeriod = { id: `${y}-year`, label: `Whole of ${y}`, start: `${y}-01-01`, end: `${y}-12-31`, open: false, quarter: false };
  if (year > thisYear) return [1, 2, 3, 4].map((q) => quarterOf(y, q, today)).concat(whole);
  return [4, 3, 2, 1].map((q) => quarterOf(y, q, today)).concat(whole);
}

/** Quarters before this one, newest first (for Past filings). */
export function pastQuarters(count: number, now = Date.now()): TaxPeriod[] {
  const today = shopDayKey(now);
  const year = Number(today.slice(0, 4));
  const q = Math.ceil(Number(today.slice(5, 7)) / 3);
  return Array.from({ length: count }, (_, n) => { const i = year * 4 + (q - 1) - (n + 1); return quarterOf(Math.floor(i / 4), (i % 4) + 1, today); });
}

/** When a quarter's return is due (the last day of the month after it ends), and how far the quarter is. */
export function dueOf(period: TaxPeriod, now = Date.now()) {
  const today = shopDayKey(now);
  const endY = Number(period.end.slice(0, 4));
  const endM = Number(period.end.slice(5, 7));
  const y = endM === 12 ? endY + 1 : endY;
  const m = endM === 12 ? 1 : endM + 1;
  const due = `${y}-${pad(m)}-${pad(lastDay(y, m))}`;
  const daysLeft = Math.round((dayMs(due) - dayMs(today)) / 86_400_000);
  const length = Math.round((dayMs(period.end) - dayMs(period.start)) / 86_400_000) + 1;
  const gone = Math.round((dayMs(today < period.end ? today : period.end) - dayMs(period.start)) / 86_400_000) + 1;
  const through = Math.max(0, Math.min(100, Math.round((gone / length) * 100)));
  return { due, daysLeft, through };
}

/** The website's sale and refund lines in the period (whole cents, the shop's currency). */
export function websiteLines(orders: BookkeepingOrder[], period: TaxPeriod, currency: string): BookkeepingOrderLine[] {
  return bookkeepingLinesBetween(orders, { start: period.start, end: period.end, currency, timeZone: SHOP_TZ });
}

export type Channel = "fairs" | "stockists" | "other";
export const CHANNEL_WORDS: Record<Channel, string> = { fairs: "Fairs and markets", stockists: "Stockists", other: "Other sales" };

/** Where a stockroom sale happened; null for website sales, which come from the orders instead. */
export function channelOf(entry: Row | undefined): Channel | null {
  const chan = String(entry?.chan || "").toLowerCase();
  if (chan.startsWith("website")) return null;
  if (entry?.consignmentLink || chan === "consignment" || chan === "sold through") return "stockists";
  if (/fair|market|pos|in person|event/.test(chan)) return "fairs";
  return "other";
}

/** Each stockroom sale entry by the ledger row's own key for it (tax-ledger.js `saleKey`), to read its channel. An order
 *  number is optional and can repeat, so it names a sale only when the sale has nothing better. */
function entriesByKey(states: Record<string, Row>) {
  const map = new Map<string, Row>();
  for (const [bookId, state] of Object.entries(states || {})) {
    for (const h of Array.isArray(state?.hist) ? state.hist : []) {
      const key = h && (h.sheetsId || h.id || h.num);
      if (key) map.set(`${bookId}:${key}`, h);
    }
  }
  return map;
}

export type RateLine = { id: string; name: string; note: string; netCents: number; taxCents: number; orders: number };
export type ChannelLine = { id: string; name: string; salesCents: number; taxCents: number | null; sales: number };
export type CheckLine = { id: string; text: string; done: boolean };

/**
 * One period's figures. `ledgerRows` are the stockroom ledger's rows (any year: they are filtered by date here),
 * money in the ledger's base currency, which the shop's orders share. `inPerson`: how tax is counted on till and fair
 * sales; left out, they have none recorded. A stockist's sales never do: the store charges and sends its own.
 */
export function taxPeriodModel({ orders, ledgerRows, states, period, currency, inPerson: inPersonTax }: {
  orders: BookkeepingOrder[]; ledgerRows: Row[]; states: Record<string, Row>; period: TaxPeriod; currency: string; inPerson?: InPersonTax | null;
}) {
  const lines = websiteLines(orders, period, currency);
  const sales = lines.filter((l) => l.kind === "Sale");
  const refunds = lines.filter((l) => l.kind === "Refund");
  const net = (l: BookkeepingOrderLine) => l.salesCents - l.discountsCents;

  const byName = new Map<string, RateLine>();
  let noTax: RateLine | null = null;
  for (const l of sales) {
    const names = Object.entries(l.taxes).filter(([, c]) => c);
    if (!names.length) {
      noTax ||= { id: "none", name: "No tax charged", note: "Website", netCents: 0, taxCents: 0, orders: 0 };
      noTax.netCents += net(l); noTax.orders += 1;
      continue;
    }
    names.forEach(([name, cents], i) => {
      const r = byName.get(name) || { id: `tax:${name}`, name, note: "Website", netCents: 0, taxCents: 0, orders: 0 };
      // An order with two taxes (GST and PST) counts its sales once, under its first tax.
      if (i === 0) r.netCents += net(l);
      r.taxCents += cents; r.orders += 1;
      byName.set(name, r);
    });
  }

  // A refund gives its tax back too (its share of the order's own tax), in the period the money went back.
  let taxBackCents = 0, salesBackCents = 0, deliveryCents = 0;
  // What each tax was charged on, for the returns (the rows above count a sale once, under its first tax).
  const taxed = new Map<string, TaxedMoney>();
  for (const l of sales) {
    deliveryCents += l.shippingCents;
    addTaxed(taxed, taxedMoney(l.taxed || [], net(l) + l.shippingCents));
  }
  for (const l of refunds) {
    const back = l.salesBackCents || 0, taxes = Object.entries(l.taxBack || {});
    salesBackCents += back;
    deliveryCents -= l.shippingBackCents || 0;
    addTaxed(taxed, taxedMoney(l.taxed || [], back + (l.shippingBackCents || 0)), -1);
    if (!taxes.length) {
      noTax ||= { id: "none", name: "No tax charged", note: "Website", netCents: 0, taxCents: 0, orders: 0 };
      noTax.netCents -= back;
    }
    taxes.forEach(([name, cents], i) => {
      const r = byName.get(name) || { id: `tax:${name}`, name, note: "Website", netCents: 0, taxCents: 0, orders: 0 };
      if (i === 0) r.netCents -= back;
      r.taxCents -= cents; taxBackCents += cents;
      byName.set(name, r);
    });
  }

  const entries = entriesByKey(states);
  const channels: Record<Channel, ChannelLine> = {
    fairs: { id: "fairs", name: CHANNEL_WORDS.fairs, salesCents: 0, taxCents: null, sales: 0 },
    stockists: { id: "stockists", name: CHANNEL_WORDS.stockists, salesCents: 0, taxCents: null, sales: 0 },
    other: { id: "other", name: CHANNEL_WORDS.other, salesCents: 0, taxCents: null, sales: 0 },
  };
  const faceToFace: { date: string; amount: number; tax: ReturnType<typeof saleTaxOf> & object | null }[] = [];
  const sold = new Set<string>();
  let elsewhere = 0, unmatched = 0;
  for (const r of ledgerRows) {
    if (r.sourceType !== "sale" || r.voided || !r.date || r.date < period.start || r.date > period.end) continue;
    const channel = channelOf(entries.get(`${r.sourceId}:${r.saleKey ?? r.itemId}`));
    if (!channel) continue;
    if (channel === "fairs" && inPersonTax) {
      const tax = saleTaxOf(inPersonTax, r);
      if (tax === "elsewhere") elsewhere += 1;
      else {
        sold.add(String(r.sourceId));
        if (needsItems(inPersonTax.rule) && !inPersonTax.items?.[String(r.sourceId)] && toCents(r.baseAmount)) unmatched += 1;
        if (tax) { faceToFace.push({ date: r.date, amount: Number(r.baseAmount) || 0, tax }); channels.fairs.sales += 1; continue; }
      }
    }
    channels[channel].salesCents += toCents(r.baseAmount);
    channels[channel].sales += 1;
  }
  // Till and fair sales with tax: before tax in the sales, the tax under its own rate.
  const faced = inPersonParts(faceToFace), facedRates = new Map<string, RateLine>(), facedTaxed = new Map<string, TaxedMoney>();
  const untaxedFairs = { salesCents: channels.fairs.salesCents, sales: channels.fairs.sales - faceToFace.length };
  for (const p of faced) {
    channels.fairs.salesCents += p.salesCents;
    channels.fairs.taxCents = (channels.fairs.taxCents || 0) + p.taxCents;
    const rate = facedRates.get(p.name) || { id: `fairs-tax:${p.name}`, name: p.name, note: CHANNEL_WORDS.fairs, netCents: 0, taxCents: 0, orders: 0 };
    rate.netCents += p.salesCents; rate.taxCents += p.taxCents; rate.orders += p.count;
    facedRates.set(p.name, rate);
    for (const into of [taxed, facedTaxed]) addTaxed(into, [{ name: p.name, taxCents: p.taxCents, baseCents: p.salesCents }]);
  }
  const inPersonTaxCents = channels.fairs.taxCents || 0;
  const inPerson = Object.values(channels).filter((c) => c.sales);
  // Bookings, memberships, tickets and rentals (serviceSales.ts): what was kept, net of the sales tax charged on it.
  const ways = [{ source: SERVICE_SOURCE, id: "bookings", name: "Bookings", taxId: "booking-tax" }, ...OTHER_SALES.map((o) => ({ source: o.source, id: o.id, name: o.name, taxId: `${o.id}-tax` }))]
    .map((way) => {
      const line: ChannelLine = { id: way.id, name: way.name, salesCents: 0, taxCents: 0, sales: 0 };
      const taxedRates = new Map<string, RateLine>();
      let untaxed: RateLine | null = null, seen = false;
      for (const r of ledgerRows) {
        if (r.sourceType !== way.source || r.voided || !r.date || r.date < period.start || r.date > period.end) continue;
        const netCents = toCents(r.baseAmount);
        // A refund is a line of its own below zero: it takes its sale and tax off here, and is never counted as a sale.
        const one = r.refund ? 0 : 1, sign = r.refund ? -1 : 1;
        seen = true;
        line.salesCents += netCents; line.sales += one;
        const names = Object.entries((r.taxes || {}) as Record<string, number>).filter(([, c]) => c);
        if (!names.length) {
          untaxed ||= { id: `chan:${way.id}`, name: way.name, note: "No tax charged", netCents: 0, taxCents: 0, orders: 0 };
          untaxed.netCents += netCents; untaxed.orders += one;
          continue;
        }
        addTaxed(taxed, taxedMoney(names.map(([name, cents]) => ({ name, cents: sign * cents })), sign * netCents), sign);
        names.forEach(([name, cents], i) => {
          const rate = taxedRates.get(name) || { id: `${way.taxId}:${name}`, name, note: way.name, netCents: 0, taxCents: 0, orders: 0 };
          if (i === 0) rate.netCents += netCents;
          rate.taxCents += cents; rate.orders += one;
          line.taxCents = (line.taxCents || 0) + cents;
          taxedRates.set(name, rate);
        });
      }
      return { source: way.source, line, seen, rates: [...[...taxedRates.values()].sort((a, b) => b.taxCents - a.taxCents), ...(untaxed ? [untaxed as RateLine] : [])], untaxed: (untaxed as RateLine | null)?.orders || 0 };
    }).filter((way) => way.seen);
  const waysSum = (f: (line: ChannelLine) => number) => ways.reduce((sum, way) => sum + f(way.line), 0);

  const websiteTaxCents = sales.reduce((sum, l) => sum + Object.values(l.taxes).reduce((a, b) => a + b, 0), 0) - taxBackCents;
  const taxCents = websiteTaxCents + inPersonTaxCents + waysSum((l) => l.taxCents || 0);
  const refundsCents = refunds.reduce((sum, l) => sum + l.refundsCents, 0);
  const fees = sales.filter((l) => l.feeCents !== null);
  const feesCents = fees.reduce((sum, l) => sum + (l.feeCents || 0), 0);
  const unpaidOut = sales.filter((l) => !l.payoutId).length;
  const salesCents = sales.reduce((sum, l) => sum + net(l), 0) + inPerson.reduce((sum, c) => sum + c.salesCents, 0) + waysSum((l) => l.salesCents);
  const salesCount = sales.length + inPerson.reduce((sum, c) => sum + c.sales, 0) + waysSum((l) => l.sales);

  const rates = [...byName.values()].sort((a, b) => b.taxCents - a.taxCents);
  if (noTax) rates.push(noTax);
  rates.push(...[...facedRates.values()].sort((a, b) => b.taxCents - a.taxCents));
  const noneRecorded = inPerson.map((c) => (c.id === "fairs" ? { ...c, ...untaxedFairs } : c)).filter((c) => c.sales);
  for (const c of noneRecorded) rates.push({ id: `chan:${c.id}`, name: c.name, note: c.id === "fairs" && inPersonTax ? "No tax on them" : "No tax recorded", netCents: c.salesCents, taxCents: 0, orders: c.sales });
  for (const way of ways) rates.push(...way.rates);

  const website: ChannelLine = { id: "website", name: "Website", salesCents: sales.reduce((s, l) => s + net(l), 0), taxCents: websiteTaxCents, sales: sales.length };
  const checks: CheckLine[] = [
    noTax?.orders
      ? { id: "no-tax", text: `${noTax.orders} website ${noTax.orders === 1 ? "sale has" : "sales have"} no tax`, done: false }
      : { id: "no-tax", text: "Every website sale has tax", done: true },
    refunds.length
      ? { id: "refunds", text: `The tax on ${refunds.length} ${refunds.length === 1 ? "refund" : "refunds"} is taken off`, done: true }
      : { id: "refunds", text: "No refunds to account for", done: true },
    unpaidOut
      ? { id: "payouts", text: `${unpaidOut} ${unpaidOut === 1 ? "payment is" : "payments are"} not in a payout yet`, done: false }
      : { id: "payouts", text: "Fees matched to payouts", done: true },
  ];
  const sale = (n: number) => `${n} till or fair ${n === 1 ? "sale" : "sales"}`;
  if (faceToFace.length) checks.push({ id: "in-person-tax", text: `${sale(faceToFace.length)} counted with ${inPersonWords(inPersonTax!.rule)}, ${inPersonTax!.rule.included ? "in the prices" : "on top"}`, done: true });
  if (unmatched) checks.push({ id: "in-person-match", text: `${sale(unmatched)} ${unmatched === 1 ? "is" : "are"} of items not matched to a product on your website, so ${inPersonRateFor(inPersonTax!.rule) ? "the full rate is used" : "no tax is counted"}`, done: false });
  if (elsewhere) checks.push({ id: "in-person-abroad", text: `${sale(elsewhere)} in another currency ${elsewhere === 1 ? "has" : "have"} no tax counted`, done: false });
  if (!inPersonTax) { if (inPerson.length) checks.push({ id: "in-person", text: "Fair and stockist sales have no tax recorded", done: false }); }
  else if (channels.stockists.sales || channels.other.sales) checks.push({ id: "in-person", text: `${[channels.stockists.sales && "Stockist sales", channels.other.sales && "Other sales"].filter(Boolean).join(" and ").replace("and Other", "and other")} have no tax recorded`, done: false });
  const members = ways.find((way) => way.source === MEMBERSHIP_SOURCE);
  if (members?.untaxed) checks.push({ id: "memberships", text: members.untaxed === members.line.sales ? "Membership payments have no tax charged on them" : `${members.untaxed} membership ${members.untaxed === 1 ? "payment has" : "payments have"} no tax charged`, done: false });

  return {
    taxCents, taxBackCents, salesBackCents, salesCents, deliveryCents, taxed: [...taxed.values()], salesCount, refundsCents, refunds: refunds.length,
    feesCents, feesKnown: fees.length > 0, unpaidOut,
    /** Till and fair sales by day and rate, and the tax on them by office name (salesTaxReturns.ts). */ inPersonDays: faced, inPersonTaxed: [...facedTaxed.values()], /** The items those sales were of. */ inPersonSold: [...sold],
    rates, channels: [website, ...inPerson, ...ways.map((way) => way.line)], checks,
  };
}

export type TaxPeriodModel = ReturnType<typeof taxPeriodModel>;

/** Past filings saved in the Tax centre (`taxCenter.filings`, by quarter id). */
export function filingsOf(taxCenter: Row | null | undefined): Record<string, { filedAt: string; taxCents: number }> {
  const raw = taxCenter?.filings;
  return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
}

/** The period's report as spreadsheet rows. */
export function taxReportRows(model: TaxPeriodModel, period: TaxPeriod, currency: string): string[][] {
  const m = (c: number) => (c / 100).toFixed(2);
  return [
    ["Tax report", period.label, `${period.start} to ${period.end}`, currency],
    [],
    ["Rate or channel", "Note", "Net sales", "Tax", "Orders"],
    ...model.rates.map((r) => [r.name, r.note, m(r.netCents), m(r.taxCents), String(r.orders)]),
    ["Total", "", "", m(model.taxCents), ""],
    [],
    ["Sales in period", m(model.salesCents)],
    ["Refunds", m(model.refundsCents)],
    ["Card and platform fees", model.feesKnown ? m(model.feesCents) : "Not recorded"],
  ];
}

/** Tax & Bookkeeping's picker as a tax period: one quarter, or the whole year (this year: the year so far). Pure. */
export function pickedTaxPeriod(year: string, quarter: string, now = Date.now()): TaxPeriod {
  const today = shopDayKey(now);
  const y = Number(year);
  if (/^Q[1-4]$/.test(quarter)) return quarterOf(y, Number(quarter.slice(1)), today);
  if (year === today.slice(0, 4)) return { id: `${y}-ytd`, label: "Year to date", start: `${y}-01-01`, end: today, open: true, quarter: false };
  return { id: `${y}-year`, label: `Whole of ${y}`, start: `${y}-01-01`, end: `${y}-12-31`, open: year > today.slice(0, 4), quarter: false };
}
