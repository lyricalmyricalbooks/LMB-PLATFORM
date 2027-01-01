import { normalizeCurrencyCode } from "@stockroom/money.js";
import { toCents } from "@stockroom/cents.js";
// Sales tax returns (Sales tax + Tax centre plan, steps 4 to 9, 5 December 2026). Pure. From the shop's Sales tax answers
// (settings.taxes.setup) and a period's figures (taxPeriods.ts `taxPeriodModel`), each tax office gets its own return:
// the Canada Revenue Agency's GST/HST return (Regular or Quick Method, with the CRA's line numbers), a provincial one
// (PST, RST, QST) and one per US state with a permit. What the owner did about it (filed, confirmation number, payments,
// changes carried to a later return) is kept in the Tax centre at `salesTaxReturns[<office>:<period>]`.
// Sources: CRA RC4058 (Quick Method rates, 1% credit, return lines; page dated 21 July 2025), CRA RC4022 (due dates),
// the states' economic nexus pages (thresholds, 2026).
import { regionsFor } from "../../../shared/postalRegion";
import { taxOffices, type SalesTaxSetup } from "../../../shared/salesTaxSetup";
import type { BookkeepingOrder } from "../../../shared/bookkeeping";
import { shopDayKey } from "../../lib/shopDay";
import { returnPeriods, type ReturnPeriod } from "../../../shared/returnPeriods";
export { returnPeriods, unfiledReturns, type ReturnPeriod } from "../../../shared/returnPeriods";
import { nextOpenDay } from "../../../shared/taxDates";
import type { NexusLine } from "../../../shared/usNexus";
import { nexusAmount } from "../../../shared/usNexus";
export { NEXUS_DEFAULT_CENTS, US_NEXUS_CENTS, US_NEXUS_ORDERS, nexusAmount, permitWatch, type NexusLine } from "../../../shared/usNexus";
import { taxPeriodModel, type TaxPeriodModel } from "./taxPeriods";
import { inPersonKept, inPersonToKeep, type InPersonTax, type SentInPerson } from "./inPersonTax";
import { splitRateLine, stateOfLine } from "./taxOffices";
export { HST_RATE, splitRateLine, stateOfLine } from "./taxOffices";

type Row = Record<string, any>;

const pad = (n: number) => String(n).padStart(2, "0");
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const dayMs = (key: string) => Date.parse(`${key}T00:00:00Z`);
const addMonths = (y: number, m: number, n: number) => { const i = y * 12 + (m - 1) + n; return [Math.floor(i / 12), (i % 12) + 1] as const; };

// ── Periods ────────────────────────────────────────────────────────────────────────────────────────────────────────

// ── Splitting the tax by office ───────────────────────────────────────────────────────────────────────────────────

const CA_NAMES = new Map((regionsFor("Canada") || []).map(([code, name]) => [name.toLowerCase(), code]));
/** The shop's province code from its address (settings.location.state: a code or a name), for the Quick Method rate. */
export function homeProvince(settings: Row | null | undefined): string {
  const raw = String(settings?.location?.state || "").trim();
  if (/^[A-Za-z]{2}$/.test(raw)) return raw.toUpperCase();
  return CA_NAMES.get(raw.toLowerCase()) || "";
}
// ── Quick Method (RC4058) ─────────────────────────────────────────────────────────────────────────────────────────

/** The rate's column by where the business is: 0 GST provinces, 1 Ontario, 2 Nova Scotia, 3 New Brunswick, Newfoundland, PEI. */
const quickColumn = (home: string) => ({ ON: 1, NS: 2, NB: 3, NL: 3, PE: 3 } as Record<string, number>)[home] ?? 0;
/** Remittance rates by the supply's rate, per column. Goods bought for resale, and services. */
export const QUICK_RATES = {
  goods: { 5: [1.8, 0, 0, 0], 13: [8.8, 4.4, 3.9, 3.3], 14: [9.6, 5.3, 4.7, 4.2], 15: [10.4, 6.1, 5.6, 5.0] },
  services: { 5: [3.6, 1.8, 1.6, 1.4], 13: [10.5, 8.8, 8.6, 8.4], 14: [11.3, 9.6, 9.4, 9.2], 15: [12.0, 10.4, 10.2, 10.0] },
} as const;
/** The credit on GST-only supplies for a goods business in an HST province (counted with line 106). */
const QUICK_GOODS_CREDIT = [0, 2.8, 3.4, 4.0];
export const QUICK_LIMIT_CENTS = 400_000_00;
const ONE_PERCENT_ON_CENTS = 30_000_00;

// ── A return ──────────────────────────────────────────────────────────────────────────────────────────────────────

export type ReturnLine = { id: string; label: string; line?: string; cents: number; hint?: string };
export type ReturnState = "upcoming" | "due" | "overdue" | "filed" | "paid" | "refund" | "nothing";
export type Payment = { at: string; cents: number };
export type SavedReturn = { filedAt?: string; confirmation?: string; netCents?: number; carried?: Record<string, number>; payments?: Payment[]; correctedAt?: string;
  /** How till and fair tax was counted when it was sent. null or missing: it wasn't. */ inPersonTax?: SentInPerson | null };

export type OfficeReturn = {
  key: string; office: { id: string; name: string; tax: string }; period: ReturnPeriod & { /** The day the rule names, before a weekend or holiday moved it. */ named?: string };
  lines: ReturnLine[]; netCents: number; salesCents: number; state: ReturnState; daysLeft: number;
  saved: SavedReturn; paidCents: number; changedCents: number; quick: boolean;
  /** Earlier returns' changes this one takes in (CRA only), by their key. */
  carriedFrom: Record<string, number>;
  /** How till and fair tax is counted on this one: the shop's own now, or what it was sent with. */ inPersonTax: InPersonTax | null; /** The items its till and fair sales were of. */ inPersonSold: string[];
  /** This office's part of that tax when it was charged on top of the prices, so it came in on top of the recorded sales. */ inPersonOnTopCents: number;
  /** Sent without the tax on till and fair sales: about how much that was. It is said, never added to a later return. */ missedInPersonCents?: number;
  /** A yearly CRA filer owing $3,000 or more last year pays a quarter of it each quarter (instalments). */
  instalments?: { due: string; cents: number }[];
};

export function savedReturns(taxCenter: Row | null | undefined): Record<string, SavedReturn> {
  const raw = taxCenter?.salesTaxReturns;
  return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const paidOf = (s: SavedReturn) => sum((s.payments || []).map((p) => Math.round(Number(p.cents) || 0)));

/**
 * The tax paid on costs in a period (the Log expense box "Sales tax on it"), in the home currency's cents. `bigOnly`:
 * only big purchases kept for years (`capital`), the only costs whose tax comes back under the Quick Method.
 */
export function taxPaidOnCosts(taxCenter: Row | null | undefined, start: string, end: string, bigOnly = false): number {
  return sum(costTaxRows(taxCenter, start, end).filter(({ cost }) => !bigOnly || cost.capital === true).map(row => row.taxCents));
}

/** One valuation for the tax return and its supporting receipt list. */
export function costTaxRows(tc: Row | null | undefined, start: string, end: string) {
  const rows: Row[] = Array.isArray(tc?.businessExpenses) ? tc!.businessExpenses : [];
  const home = normalizeCurrencyCode(tc?.settings?.baseCurrency, "CAD");
  return rows.flatMap(cost => {
    if (!cost || cost.deleted || cost.voided || cost.pendingAuth || cost.noTax || !cost.date ||
      cost.date < start || cost.date > end || !(Number(cost.taxPaid) > 0)) return [];
    const original = Number(cost.origAmount ?? cost.amount);
    const currency = normalizeCurrencyCode(cost.origCurrency || cost.currency, home);
    const rate = currency === home ? 1 : Number(cost.fxRate) > 0 ? Number(cost.fxRate)
      : original > 0 ? Number(cost.baseAmount) / original : 0;
    if (!(rate > 0) || !Number.isFinite(rate) || (currency !== home && cost.fxMissing)) return [];
    return [{ cost, cents: toCents(cost.baseAmount ?? original * rate), taxCents: toCents(Number(cost.taxPaid) * rate) }];
  });
}

/** Kinds of cost that never carry GST/HST (card fees, most rights payments abroad), so a missing tax there is fine. */
const NO_TAX_COSTS = new Set(["Sales Processing Fees", "Rights & Permissions"]);

/**
 * Costs in a period with no tax entered, where the receipt likely had some (the check for costs missing it, plan step
 * 4): in the home currency, above $5, in a kind of cost that is usually taxed. A Canadian shop that collects tax only.
 */
export function costsMissingTax(taxCenter: Row | null | undefined, start: string, end: string): { count: number; ids: string[] } {
  const rows: Row[] = Array.isArray(taxCenter?.businessExpenses) ? taxCenter!.businessExpenses : [];
  const home = String(taxCenter?.settings?.baseCurrency || "CAD").toUpperCase();
  const missing = rows.filter((e) => e && !e.deleted && !e.voided && e.date >= start && e.date <= end && !(Number(e.taxPaid) > 0) && e.noTax !== true
    && !NO_TAX_COSTS.has(String(e.cat || "")) && String(e.origCurrency || e.currency || home).toUpperCase() === home && Number(e.origAmount ?? e.amount) > 5);
  return { count: missing.length, ids: missing.map((e) => String(e.id)) };
}

type Inputs = {
  setup: SalesTaxSetup; home: string; services: boolean; orders: BookkeepingOrder[]; ledgerRows: Row[]; states: Record<string, Row>;
  taxCenter: Row | null; currency: string; now: number;
  /** Count nothing after this day (a balance sheet for a past date). */ until?: string;
  /** Tax on till and fair sales (inPersonTax.ts inPersonTaxInUse); left out, they have none. */ inPerson?: InPersonTax | null;
};

function stateFor(net: number, saved: SavedReturn, period: ReturnPeriod, today: string, nothing: boolean): ReturnState {
  if (saved.filedAt) {
    // A refund is settled once it is noted as received (a payment below zero, from the bank feed or by hand).
    if (net <= 0) return net < 0 && paidOf(saved) > net ? "refund" : "paid";
    return paidOf(saved) >= net ? "paid" : "filed";
  }
  if (period.open) return "upcoming";
  if (nothing && today <= period.due) return "nothing";
  return today > period.due ? "overdue" : "due";
}

function finish(key: string, office: OfficeReturn["office"], period: ReturnPeriod, lines: ReturnLine[], salesCents: number, quick: boolean, saved: SavedReturn, today: string, till: Pick<OfficeReturn, "inPersonTax" | "inPersonSold" | "inPersonOnTopCents">, carriedFrom: Record<string, number> = {}): OfficeReturn {
  const netCents = lines.find((l) => l.id === "net")?.cents ?? 0;
  const changedCents = saved.filedAt && typeof saved.netCents === "number" ? netCents - saved.netCents : 0;
  return {
    key, office, period, lines, netCents, salesCents, quick, saved, paidCents: paidOf(saved), changedCents, carriedFrom, ...till,
    state: stateFor(saved.filedAt && typeof saved.netCents === "number" ? saved.netCents : netCents, saved, period, today, netCents === 0 && salesCents === 0),
    daysLeft: Math.round((dayMs(period.due) - dayMs(today)) / 86_400_000),
  };
}

/** The CRA lines for one period. `carriedIn` are earlier filed returns' changes brought into this one (CA only). */
function craLines(model: TaxPeriodModel, input: Inputs, period: ReturnPeriod, yearBeforeCents: number, carriedIn: number): { lines: ReturnLine[]; salesCents: number } {
  const quick = input.setup.method === "quick";
  const rates = model.taxed.filter((r) => r.taxCents !== 0);
  const craTax = Math.round(sum(rates.map((r) => r.taxCents * splitRateLine(r.name).cra)));
  const costsTax = taxPaidOnCosts(input.taxCenter, period.start, period.end);
  // In Quebec the tax paid on costs is GST and QST together: only the GST part comes back from the CRA.
  const itc = input.home === "QC" ? Math.round(costsTax * 5 / 14.975) : costsTax;
  const add = Math.max(0, carriedIn);
  const take = Math.max(0, -carriedIn);
  if (!quick) {
    // What went back to shoppers is off both the sales and the tax. Delivery customers paid for is a sale here too.
    const sold = model.salesCents - model.salesBackCents + model.deliveryCents;
    const collected = craTax;
    const net = collected + add - itc - take;
    return {
      salesCents: sold,
      lines: [
        { id: "sales", label: "Sales and other money in", line: "101", cents: sold, hint: "Before tax. Every sale and delivery charge, taxed or not, less refunds." },
        { id: "collected", label: "GST/HST you charged", line: "103", cents: collected },
        ...(add ? [{ id: "add", label: "Changes added from an earlier return", line: "104", cents: add }] : []),
        { id: "itc", label: "GST/HST you paid on costs", line: "106", cents: itc, hint: "From the expenses where you entered the tax." },
        ...(take ? [{ id: "take", label: "Changes taken off from an earlier return", line: "107", cents: take }] : []),
        { id: "net", label: net < 0 ? "Refund owed to you" : "GST/HST to pay", line: "109", cents: net },
      ],
    };
  }
  // Quick Method: tax-included sales of each supply rate times the remittance rate for where the business is.
  const kind = input.services ? "services" : "goods";
  const col = quickColumn(input.home);
  let included = 0, collected = 0, credit0 = 0;
  for (const r of rates) {
    const split = splitRateLine(r.name);
    const supply = split.province ? 5 : split.rate;
    const table = QUICK_RATES[kind][supply as 5 | 13 | 14 | 15];
    if (!table || !split.cra) continue;
    const withTax = r.baseCents + Math.round(r.taxCents * split.cra);
    included += withTax;
    collected += withTax * table[col] / 100;
    if (kind === "goods" && supply === 5) credit0 += withTax * QUICK_GOODS_CREDIT[col] / 100;
  }
  // Under the Quick Method only the tax on big purchases kept for years comes back (equipment, a computer, a van).
  const bigCosts = taxPaidOnCosts(input.taxCenter, period.start, period.end, true);
  const bigItc = input.home === "QC" ? Math.round(bigCosts * 5 / 14.975) : bigCosts;
  const room = Math.max(0, ONE_PERCENT_ON_CENTS - yearBeforeCents);
  const onePercent = Math.round(Math.min(room, included) / 100);
  const c = Math.round(collected);
  const credits = Math.round(credit0);
  const net = c + add - credits - bigItc - onePercent - take;
  return {
    salesCents: included,
    lines: [
      { id: "sales", label: "Sales with the tax included", line: "101", cents: included, hint: "Quick Method counts sales with GST/HST in." },
      { id: "collected", label: "Your Quick Method share", line: "103", cents: c, hint: `${kind === "goods" ? "Goods" : "Services"} rate for where your business is.` },
      ...(add ? [{ id: "add", label: "Changes added from an earlier return", line: "104", cents: add }] : []),
      ...(credits || bigItc ? [{ id: "itc", label: credits && bigItc ? "Credit on GST-only sales and big purchases" : credits ? "Credit on GST-only sales" : "GST/HST you paid on big purchases", line: "106", cents: credits + bigItc, hint: bigItc ? "Big purchases kept for years are the only costs that count under the Quick Method." : undefined }] : []),
      { id: "credit", label: "1% credit on your first $30,000", line: "107", cents: onePercent + take, hint: take ? "Includes changes taken off from an earlier return." : "Each year, on the first $30,000 of sales." },
      { id: "net", label: net < 0 ? "Refund owed to you" : "GST/HST to pay", line: "109", cents: net },
    ],
  };
}

/**
 * What changed on earlier filed CRA returns, less what later returns already took in: a return can change again after its
 * first change was carried (another late receipt), and only the new part goes forward, even when that undoes the first.
 * `waiting` is what older returns not filed yet already show, so two open returns never both count it.
 */
function carriedInto(all: Record<string, SavedReturn>, changes: Record<string, number>, waiting: Record<string, number>, key: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, cents] of Object.entries(changes)) {
    if (k >= key || all[k]?.correctedAt) continue;
    const left = cents - sum(Object.values(all).map((s) => (s.filedAt && Number(s.carried?.[k])) || 0)) - (waiting[k] || 0);
    if (left) out[k] = left;
  }
  return out;
}

/**
 * Every return the shop owes, newest period first per office. CRA returns carry earlier filed returns' changes forward
 * (line 104 or 107); a province or a state's return says to send a correction instead.
 */
export function salesTaxReturns(input: Inputs, count = 6): OfficeReturn[] {
  const { setup, now } = input;
  if (!setup?.registered) return [];
  const today = shopDayKey(now);
  const saved = savedReturns(input.taxCenter);
  const out: OfficeReturn[] = [];
  const cut = <P extends { end: string }>(p: P): P => (input.until && p.end > input.until ? { ...p, end: input.until } : p);
  // A return that went in keeps the in-person tax it was sent with, or none, so nothing already sent changes by itself.
  // (A balance sheet for a day before it went in has no `filedAt`, but still says how it was sent: salesTaxOwed.ts.)
  const wasSent = (s: SavedReturn) => !!s.filedAt || s.inPersonTax !== undefined;
  const tillTaxOf = (s: SavedReturn): InPersonTax | null => (wasSent(s) ? inPersonKept(s.inPersonTax, input.inPerson?.items) : input.inPerson || null);
  const modelFor = (whole: { start: string; end: string; id: string }, inPerson: InPersonTax | null) => {
    const p = cut(whole);
    return taxPeriodModel({ inPerson, orders: input.orders, ledgerRows: input.ledgerRows, states: input.states, period: { ...p, label: "", open: false, quarter: false }, currency: input.currency });
  };

  type Share = (r: { name: string; taxCents: number }) => number;
  const till = (inPersonTax: InPersonTax | null, model: TaxPeriodModel, share: Share) => ({ inPersonTax, inPersonSold: model.inPersonSold,
    inPersonOnTopCents: inPersonTax && !inPersonTax.rule.included ? Math.round(sum(model.inPersonTaxed.map(share))) : 0 });
  const missed = (s: SavedReturn, more: (now: InPersonTax) => number) => {
    if (!s.filedAt || s.inPersonTax || !input.inPerson) return {};
    const cents = more(input.inPerson);
    return cents > 0 ? { missedInPersonCents: cents } : {};
  };

  for (const office of taxOffices(setup)) {
    const us = office.id.startsWith("us-");
    const permit = us ? (setup.permits || []).find((p) => `us-${p.code}` === office.id) : null;
    // Only the periods since the shop started collecting (the period start it gave, else the day it answered).
    const first = String(setup.periodStart || setup.doneAt || "").slice(0, 10);
    const periods = returnPeriods(us ? permit?.frequency : setup.frequency, setup.periodStart, now, count, us).filter((p) => !first || p.end >= first)
      // Due on a weekend or a holiday means the next working day (shared/taxDates.ts, as the dates line says it).
      .map((p) => ({ ...p, named: p.due, due: nextOpenDay(p.due, setup.country === "US" ? "US" : "CA") }));
    if (office.id === "ca-cra") {
      // Oldest first, so a change found on an older filed return is carried into the next one not filed yet.
      const changes: Record<string, number> = {}, waiting: Record<string, number> = {};
      const done: OfficeReturn[] = [];
      const craShare: Share = (t) => t.taxCents * splitRateLine(t.name).cra;
      // Each earlier part of the year as its own return counted it (sent without till tax, those sales weren't in it).
      // Parts counted alike are added up as one, and sales from before the shop collected carry no till tax.
      const since = returnPeriods(setup.frequency, setup.periodStart, now, count + 12).filter((p) => !first || p.end >= first).reverse();
      const soldBefore = (start: string, period: ReturnPeriod) => {
        const parts: { start: string; end: string; how: string; tax: InPersonTax | null }[] = [{ start, end: start, how: "none", tax: null }];
        for (const p of since) {
          if (p.start < start || p.start >= period.start) continue;
          const s = saved[`${office.id}:${p.id}`] || {}, tax = tillTaxOf(s), how = !tax ? "none" : wasSent(s) ? JSON.stringify(s.inPersonTax) : "now", last = parts[parts.length - 1];
          if (last.how === how) continue;
          if (p.start > start) last.end = prevDay(p.start); else parts.pop();
          parts.push({ start: p.start, end: p.start, how, tax });
        }
        parts[parts.length - 1].end = prevDay(period.start);
        return sum(parts.map((p) => craLines(modelFor({ id: "before", start: p.start, end: p.end }, p.tax), input, period, ONE_PERCENT_ON_CENTS, 0).salesCents));
      };
      for (const period of [...periods].reverse()) {
        const key = `${office.id}:${period.id}`;
        const s = saved[key] || {};
        const tax = tillTaxOf(s), model = modelFor(period, tax);
        const yearStart = `${period.start.slice(0, 4)}-${(setup.periodStart || "").slice(5, 7) || "01"}-01`;
        const fiscalStart = yearStart <= period.start ? yearStart : `${Number(period.start.slice(0, 4)) - 1}${yearStart.slice(4)}`;
        const before = setup.method === "quick" && fiscalStart < period.start ? soldBefore(fiscalStart, period) : 0;
        const carried = s.filedAt ? s.carried || {} : carriedInto(saved, changes, waiting, key);
        if (!s.filedAt) for (const [k, cents] of Object.entries(carried)) waiting[k] = (waiting[k] || 0) + cents;
        const carriedIn = sum(Object.values(carried));
        const { lines, salesCents } = craLines(model, input, cut(period), before, carriedIn);
        const r = { ...finish(key, office, period, lines, salesCents, setup.method === "quick", s, today, till(tax, model, craShare), carried),
          ...missed(s, (now) => { const net = (m: TaxPeriodModel) => craLines(m, input, cut(period), before, 0).lines.find((l) => l.id === "net")!.cents; return net(modelFor(period, now)) - net(model); }) };
        if (s.filedAt) changes[key] = r.changedCents;
        const lastYear = done[done.length - 1];
        if (setup.frequency === "yearly" && r.period.open && lastYear) r.instalments = instalmentsFor(r.period, lastYear.saved.netCents ?? lastYear.netCents);
        done.push(r);
      }
      out.push(...done.reverse());
      continue;
    }
    for (const period of periods) {
      const key = `${office.id}:${period.id}`;
      const s = saved[key] || {}, inPerson = tillTaxOf(s), model = modelFor(period, inPerson);
      const ours = (r: { name: string }) => (us ? `us-${stateOfLine(r.name)}` === office.id : `ca-${splitRateLine(r.name).province}` === office.id);
      const share = (r: { name: string; taxCents: number }) => (!ours(r) ? 0 : us ? r.taxCents : r.taxCents * (1 - splitRateLine(r.name).cra));
      const mine = model.taxed.filter((r) => r.taxCents !== 0 && ours(r));
      const tax = Math.round(sum(mine.map(share)));
      const sales = sum(mine.map((r) => r.baseCents));
      const lines: ReturnLine[] = [
        { id: "sales", label: us ? "Taxable sales into the state" : "Taxable sales", cents: sales },
        { id: "collected", label: `${office.tax} you charged`, cents: tax },
        { id: "net", label: `${office.tax} to pay`, cents: tax },
      ];
      out.push({ ...finish(key, office, period, lines, sales, false, s, today, till(inPerson, model, share)), ...missed(s, (now) => Math.round(sum(modelFor(period, now).inPersonTaxed.map(share)))) });
    }
  }
  return out;
}

/** The CRA's instalment threshold: a yearly filer whose net tax last year was $3,000 or more pays by quarters. */
export const INSTALMENT_CENTS = 3_000_00;

/** Four quarter payments of last year's net tax, each due a month after a quarter of the year ends. */
export function instalmentsFor(period: ReturnPeriod, lastYearNetCents: number): { due: string; cents: number }[] {
  if (!(lastYearNetCents >= INSTALMENT_CENTS)) return [];
  const y = Number(period.start.slice(0, 4)), m = Number(period.start.slice(5, 7));
  const each = Math.round(lastYearNetCents / 4);
  return [3, 6, 9, 12].map((n) => {
    const [dy, dm] = addMonths(y, m, n);
    return { due: nextOpenDay(`${dy}-${pad(dm)}-${pad(lastDay(dy, dm))}`, "CA"), cents: each };
  });
}

const prevDay = (key: string) => new Date(dayMs(key) - 86_400_000).toISOString().slice(0, 10);

/** The return in words, one line each, for Copy. `numbers` adds the CRA line numbers. */
export function returnText(r: OfficeReturn, numbers: boolean, money: (cents: number) => string): string {
  return [
    `${r.office.name} · ${r.office.tax} · ${r.period.label}`,
    ...r.lines.map((l) => `${numbers && l.line ? `Line ${l.line}  ` : ""}${l.label}: ${money(Math.abs(l.cents))}`),
  ].join("\n");
}

/** The saved part after "I filed it": what was filed, its confirmation number and the earlier changes it took in. */
export function withFiled(taxCenter: Row | null, r: OfficeReturn, confirmation: string, at: string): Row {
  const tc: Row = taxCenter && typeof taxCenter === "object" ? taxCenter : {};
  const all = savedReturns(tc);
  const entry: SavedReturn = { ...(all[r.key] || {}), filedAt: at, confirmation: confirmation.trim().slice(0, 60), netCents: r.netCents, carried: r.carriedFrom, inPersonTax: inPersonToKeep(r.inPersonTax, r.inPersonSold) };
  return { ...tc, salesTaxReturns: { ...all, [r.key]: entry } };
}

/** A payment (or part of one) toward a filed return. */
export function withPayment(taxCenter: Row | null, key: string, cents: number, at: string, /** The bank line it came from: the same one never counts twice. */ lineId?: string): Row {
  const tc: Row = taxCenter && typeof taxCenter === "object" ? taxCenter : {};
  const all = savedReturns(tc);
  const entry = all[key] || {};
  if (lineId && (entry.payments || []).some((p) => (p as Row).lineId === lineId)) return tc;
  return { ...tc, salesTaxReturns: { ...all, [key]: { ...entry, payments: [...(entry.payments || []), { at, cents: Math.round(cents), ...(lineId ? { lineId } : {}) }] } } };
}

/** "I sent a correction" for a province or state return that changed after filing: the new figure becomes the filed one. */
export function withCorrected(taxCenter: Row | null, r: OfficeReturn, at: string): Row {
  const tc: Row = taxCenter && typeof taxCenter === "object" ? taxCenter : {};
  const all = savedReturns(tc);
  return { ...tc, salesTaxReturns: { ...all, [r.key]: { ...(all[r.key] || {}), netCents: r.netCents, correctedAt: at, ...(r.inPersonTax ? { inPersonTax: inPersonToKeep(r.inPersonTax, r.inPersonSold) } : {}) } } };
}

/** "Mark as not filed": takes back a filing made by mistake (payments stay). */
export function withUnfiled(taxCenter: Row | null, key: string): Row {
  const tc: Row = taxCenter && typeof taxCenter === "object" ? taxCenter : {};
  const all = savedReturns(tc);
  const { filedAt: _f, confirmation: _c, netCents: _n, carried: _k, correctedAt: _x, inPersonTax: _i, ...rest } = all[key] || {};
  return { ...tc, salesTaxReturns: { ...all, [key]: rest } };
}

// ── Watches (plan step 8) ─────────────────────────────────────────────────────────────────────────────────────────

export const SMALL_SUPPLIER_CENTS = 30_000_00;

/**
 * Canada's small supplier watch for a shop that isn't registered: sales in the last four quarters against $30,000, and
 * whether one quarter alone went over (then tax is owed from that sale on). `quarterCents` are the last four quarters'
 * sales, oldest first, from taxPeriodModel.
 */
export function smallSupplierWatch(quarterCents: number[]) {
  const total = sum(quarterCents);
  return { cents: total, limit: SMALL_SUPPLIER_CENTS, over: total > SMALL_SUPPLIER_CENTS, oneQuarterOver: quarterCents.some((c) => c > SMALL_SUPPLIER_CENTS), near: total >= SMALL_SUPPLIER_CENTS * 0.75 };
}

/**
 * Overview › Needs you rows for sales tax (plan step 8): returns due or late, returns filed but not paid, and states
 * whose limit was passed without a permit. Pure; amounts are in the shop's currency, money out below 0.
 */
/** "Sales tax" mid-sentence reads "sales tax"; "GST/HST" keeps its capitals. */
const taxWord = (tax: string) => (/^[A-Z][a-z]/.test(tax) ? tax.toLowerCase() : tax);

export function salesTaxNeeds(returns: OfficeReturn[], watch: NexusLine[], money: (cents: number) => string): Array<{ id: string; title: string; detail: string; amount: number | null }> {
  const out: Array<{ id: string; title: string; detail: string; amount: number | null }> = [];
  const day = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  // One row per tax office, so three late months of one state never push everything else down the list.
  const byOffice = new Map<string, OfficeReturn[]>();
  for (const r of returns) if (r.state === "due" || r.state === "overdue") byOffice.set(r.office.id, [...(byOffice.get(r.office.id) || []), r]);
  for (const [id, list] of byOffice) {
    const oldest = [...list].sort((a, b) => a.period.due.localeCompare(b.period.due))[0];
    const late = list.filter((r) => r.state === "overdue").length;
    const net = sum(list.map((r) => r.netCents));
    const title = list.length === 1 ? `${oldest.office.name} ${taxWord(oldest.office.tax)} return, ${oldest.period.label}`
      : `${oldest.office.name}: ${list.length} ${taxWord(oldest.office.tax)} returns to file`;
    const detail = late ? list.length === 1 ? `Late · was due ${day(oldest.period.due)}` : `${late === list.length ? "All late" : `${late} late`} · the oldest was due ${day(oldest.period.due)}` : `Due ${day(oldest.period.due)}`;
    out.push({ id: `return:${id}`, title, detail, amount: net ? -net / 100 : null });
  }
  for (const r of returns) {
    // What was sent, not what today's records add up to, so this row and the Tax centre always name the same sum.
    const owed = (r.saved?.netCents ?? r.netCents) - r.paidCents;
    if (r.state === "filed" && owed > 0) out.push({ id: `return:${r.key}`, title: `Pay the ${r.office.name} return, ${r.period.label}`,
      detail: "Filed · not paid yet", amount: -owed / 100 });
  }
  for (const l of watch.filter((x) => x.over)) out.push({ id: `permit:${l.code}`, title: `${l.name}: you may need a sales tax permit`,
    detail: `${nexusAmount(l, money)} shipped there in a year`, amount: null });
  return out;
}

/** The Quick Method's limit: a shop over $400,000 of sales (tax in) in a year must move to the Regular method. */
export function quickMethodOver(yearSalesWithTaxCents: number) {
  return yearSalesWithTaxCents > QUICK_LIMIT_CENTS;
}

const STATE_WORD: Record<ReturnState, string> = { upcoming: "Not due yet", nothing: "Nothing to file", due: "Due", overdue: "Late", filed: "Filed", paid: "Paid", refund: "Refund owed" };

/**
 * Reports › Sales tax returns (plan step 10): every return as a spreadsheet for the shop or its accountant. One row per
 * line of each return, with the return's due date, state, filing and payments on every row so any row reads alone.
 */
export function returnsCsv(returns: OfficeReturn[]): string {
  const cell = (c: string) => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c);
  const amount = (cents: number) => (cents / 100).toFixed(2);
  const head = ["Tax office", "Tax", "Period", "From", "To", "Due", "State", "Line number", "Line", "Amount", "Filed on", "Confirmation", "Paid", "Changed since filed"];
  const rows = returns.flatMap((r) => r.lines.map((l) => [
    r.office.name, r.office.tax, r.period.label, r.period.start, r.period.end, r.period.due, STATE_WORD[r.state],
    l.line || "", l.label, amount(l.cents), (r.saved.filedAt || "").slice(0, 10), r.saved.confirmation || "",
    amount(r.paidCents), r.changedCents ? amount(r.changedCents) : "",
  ]));
  return [head, ...rows].map((row) => row.map(cell).join(",")).join("\n");
}
