// Sales tax returns (Sales tax + Tax centre plan, steps 4 to 9, 5 December 2026). Pure. From the shop's Sales tax answers
// (settings.taxes.setup) and a period's figures (taxPeriods.ts `taxPeriodModel`), each tax office gets its own return:
// the Canada Revenue Agency's GST/HST return (Regular or Quick Method, with the CRA's line numbers), a provincial one
// (PST, RST, QST) and one per US state with a permit. What the owner did about it (filed, confirmation number, payments,
// changes carried to a later return) is kept in the Tax centre at `salesTaxReturns[<office>:<period>]`.
// Sources: CRA RC4058 (Quick Method rates, 1% credit, return lines; page dated 21 July 2025), CRA RC4022 (due dates),
// the states' economic nexus pages (thresholds, 2026).
import { regionsFor } from "../../../shared/postalRegion";
import { CA_PROVINCIAL, taxOffices, type FilingFrequency, type SalesTaxSetup } from "../../../shared/salesTaxSetup";
import type { BookkeepingOrder } from "../../../shared/bookkeeping";
import { shopDayKey } from "../../lib/shopDay";
import { taxPeriodModel, type RateLine, type TaxPeriodModel } from "./taxPeriods";

type Row = Record<string, any>;

const pad = (n: number) => String(n).padStart(2, "0");
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const dayMs = (key: string) => Date.parse(`${key}T00:00:00Z`);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const addMonths = (y: number, m: number, n: number) => { const i = y * 12 + (m - 1) + n; return [Math.floor(i / 12), (i % 12) + 1] as const; };

// ── Periods ────────────────────────────────────────────────────────────────────────────────────────────────────────

export type ReturnPeriod = { id: string; label: string; start: string; end: string; due: string; open: boolean };

const STEP: Record<string, number> = { monthly: 1, quarterly: 3, yearly: 12, other: 3 };

/**
 * The filing periods for a frequency, newest first: the one running now and `count - 1` before it. Periods line up with
 * the month the owner said their period started (`anchor`, a date; January when blank). `us` puts the due date on the
 * 20th of the month after (most states); otherwise the CRA's: a month after the period ends, three for a yearly filer.
 */
export function returnPeriods(frequency: FilingFrequency | undefined, anchor: string | undefined, now: number, count = 6, us = false): ReturnPeriod[] {
  const step = STEP[frequency || "quarterly"] || 3;
  const today = shopDayKey(now);
  const anchorMonth = /^\d{4}-\d{2}/.test(anchor || "") ? Number(anchor!.slice(5, 7)) : 1;
  const ty = Number(today.slice(0, 4)), tm = Number(today.slice(5, 7));
  // Months since the anchor month, rounded down to a whole period.
  const since = ((ty * 12 + tm - 1) - (ty * 12 + anchorMonth - 1) + 1200) % 1200;
  let [y, m] = addMonths(ty, tm, -(since % step));
  const out: ReturnPeriod[] = [];
  for (let n = 0; n < count; n += 1) {
    const [ey, em] = addMonths(y, m, step - 1);
    const start = `${y}-${pad(m)}-01`;
    const end = `${ey}-${pad(em)}-${pad(lastDay(ey, em))}`;
    const [dy, dm] = addMonths(ey, em, us ? 1 : step === 12 ? 3 : 1);
    const due = us ? `${dy}-${pad(dm)}-20` : `${dy}-${pad(dm)}-${pad(lastDay(dy, dm))}`;
    const label = step === 12 ? (m === 1 ? String(y) : `${MONTHS[m - 1]} ${y} to ${MONTHS[em - 1]} ${ey}`)
      : step === 1 ? `${MONTHS[m - 1]} ${y}` : `${MONTHS[m - 1]} to ${MONTHS[em - 1]} ${ey}`;
    out.push({ id: `${start}~${end}`, label, start, end, due, open: today <= end });
    [y, m] = addMonths(y, m, -step);
  }
  return out;
}

// ── Splitting the tax by office ───────────────────────────────────────────────────────────────────────────────────

const CA_NAMES = new Map((regionsFor("Canada") || []).map(([code, name]) => [name.toLowerCase(), code]));
/** The shop's province code from its address (settings.location.state: a code or a name), for the Quick Method rate. */
export function homeProvince(settings: Row | null | undefined): string {
  const raw = String(settings?.location?.state || "").trim();
  if (/^[A-Za-z]{2}$/.test(raw)) return raw.toUpperCase();
  return CA_NAMES.get(raw.toLowerCase()) || "";
}
const US_NAMES = new Map((regionsFor("United States") || []).map(([code, name]) => [name.toLowerCase(), code]));
const PROVINCIAL_BY_NAME: Record<string, keyof typeof CA_PROVINCIAL> = { "pst bc": "BC", "pst sk": "SK", "rst mb": "MB", qst: "QC" };
const HST_RATE: Record<string, number> = { ON: 13, NS: 14, NB: 15, NL: 15, PE: 15 };

/** One rate line's tax split between offices: CRA's part (GST/HST) and a province's part. Names as taxBooks.ts gives them. */
export function splitRateLine(name: string): { cra: number; province?: keyof typeof CA_PROVINCIAL; rate: number } {
  const n = name.trim().toLowerCase();
  if (n === "gst") return { cra: 1, rate: 5 };
  const hst = /^hst ([a-z]{2})$/.exec(n);
  if (hst) return { cra: 1, rate: HST_RATE[hst[1].toUpperCase()] || 13 };
  if (PROVINCIAL_BY_NAME[n]) return { cra: 0, province: PROVINCIAL_BY_NAME[n], rate: CA_PROVINCIAL[PROVINCIAL_BY_NAME[n]].rate };
  const both = /^gst \+ (.+)$/.exec(n);
  if (both && PROVINCIAL_BY_NAME[both[1]] ) {
    const code = PROVINCIAL_BY_NAME[both[1]];
    const total = 5 + CA_PROVINCIAL[code].rate;
    return { cra: 5 / total, province: code, rate: total };
  }
  return { cra: 1, rate: 0 };
}

/** The US state a rate line belongs to ("Sales tax Texas" → TX), or "". */
export function stateOfLine(name: string): string {
  const m = /^sales tax (.+)$/i.exec(name.trim());
  return m ? US_NAMES.get(m[1].toLowerCase()) || "" : "";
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
export type SavedReturn = { filedAt?: string; confirmation?: string; netCents?: number; carried?: Record<string, number>; payments?: Payment[]; correctedAt?: string };

export type OfficeReturn = {
  key: string; office: { id: string; name: string; tax: string }; period: ReturnPeriod;
  lines: ReturnLine[]; netCents: number; salesCents: number; state: ReturnState; daysLeft: number;
  saved: SavedReturn; paidCents: number; changedCents: number; quick: boolean;
  /** Earlier returns' changes this one takes in (CRA only), by their key. */
  carriedFrom: Record<string, number>;
};

export function savedReturns(taxCenter: Row | null | undefined): Record<string, SavedReturn> {
  const raw = taxCenter?.salesTaxReturns;
  return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const paidOf = (s: SavedReturn) => sum((s.payments || []).map((p) => Math.round(Number(p.cents) || 0)));

/** The tax paid on costs in a period (the Log expense box "Sales tax on it"), in the home currency's cents. */
export function taxPaidOnCosts(taxCenter: Row | null | undefined, start: string, end: string): number {
  const rows: Row[] = Array.isArray(taxCenter?.businessExpenses) ? taxCenter!.businessExpenses : [];
  return sum(rows.filter((e) => e && !e.deleted && e.date >= start && e.date <= end && Number(e.taxPaid) > 0)
    .map((e) => Math.round(Number(e.taxPaid) * (Number(e.fxRate) > 0 ? Number(e.fxRate) : 1) * 100)));
}

type Inputs = {
  setup: SalesTaxSetup; home: string; services: boolean; orders: BookkeepingOrder[]; ledgerRows: Row[]; states: Record<string, Row>;
  taxCenter: Row | null; currency: string; now: number;
};

function stateFor(net: number, saved: SavedReturn, period: ReturnPeriod, today: string, nothing: boolean): ReturnState {
  if (saved.filedAt) {
    if (net <= 0) return net < 0 ? "refund" : "paid";
    return paidOf(saved) >= net ? "paid" : "filed";
  }
  if (period.open) return "upcoming";
  if (nothing && today <= period.due) return "nothing";
  return today > period.due ? "overdue" : "due";
}

function finish(key: string, office: OfficeReturn["office"], period: ReturnPeriod, lines: ReturnLine[], salesCents: number, quick: boolean, saved: SavedReturn, today: string, carriedFrom: Record<string, number> = {}): OfficeReturn {
  const netCents = lines.find((l) => l.id === "net")?.cents ?? 0;
  const changedCents = saved.filedAt && typeof saved.netCents === "number" ? netCents - saved.netCents : 0;
  return {
    key, office, period, lines, netCents, salesCents, quick, saved, paidCents: paidOf(saved), changedCents, carriedFrom,
    state: stateFor(saved.filedAt && typeof saved.netCents === "number" ? saved.netCents : netCents, saved, period, today, netCents === 0 && salesCents === 0),
    daysLeft: Math.round((dayMs(period.due) - dayMs(today)) / 86_400_000),
  };
}

/** The CRA lines for one period. `carriedIn` are earlier filed returns' changes brought into this one (CA only). */
function craLines(model: TaxPeriodModel, input: Inputs, period: ReturnPeriod, yearBeforeCents: number, carriedIn: number): { lines: ReturnLine[]; salesCents: number } {
  const quick = input.setup.method === "quick";
  const rates = model.rates.filter((r) => r.taxCents > 0);
  const craTax = Math.round(sum(rates.map((r) => r.taxCents * splitRateLine(r.name).cra)));
  const costsTax = taxPaidOnCosts(input.taxCenter, period.start, period.end);
  // In Quebec the tax paid on costs is GST and QST together: only the GST part comes back from the CRA.
  const itc = input.home === "QC" ? Math.round(costsTax * 5 / 14.975) : costsTax;
  const add = Math.max(0, carriedIn);
  const take = Math.max(0, -carriedIn);
  if (!quick) {
    const collected = craTax;
    const net = collected + add - itc - take;
    return {
      salesCents: model.salesCents,
      lines: [
        { id: "sales", label: "Sales and other money in", line: "101", cents: model.salesCents, hint: "Before tax. Every sale, taxed or not." },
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
  for (const r of rates as RateLine[]) {
    const split = splitRateLine(r.name);
    const supply = split.province ? 5 : split.rate;
    const table = QUICK_RATES[kind][supply as 5 | 13 | 14 | 15];
    if (!table || !split.cra) continue;
    const withTax = r.netCents + Math.round(r.taxCents * split.cra);
    included += withTax;
    collected += withTax * table[col] / 100;
    if (kind === "goods" && supply === 5) credit0 += withTax * QUICK_GOODS_CREDIT[col] / 100;
  }
  const room = Math.max(0, ONE_PERCENT_ON_CENTS - yearBeforeCents);
  const onePercent = Math.round(Math.min(room, included) / 100);
  const c = Math.round(collected);
  const credits = Math.round(credit0);
  const net = c + add - credits - onePercent - take;
  return {
    salesCents: included,
    lines: [
      { id: "sales", label: "Sales with the tax included", line: "101", cents: included, hint: "Quick Method counts sales with GST/HST in." },
      { id: "collected", label: "Your Quick Method share", line: "103", cents: c, hint: `${kind === "goods" ? "Goods" : "Services"} rate for where your business is.` },
      ...(add ? [{ id: "add", label: "Changes added from an earlier return", line: "104", cents: add }] : []),
      ...(credits ? [{ id: "itc", label: "Credit on GST-only sales", line: "106", cents: credits }] : []),
      { id: "credit", label: "1% credit on your first $30,000", line: "107", cents: onePercent + take, hint: take ? "Includes changes taken off from an earlier return." : "Each year, on the first $30,000 of sales." },
      { id: "net", label: net < 0 ? "Refund owed to you" : "GST/HST to pay", line: "109", cents: net },
    ],
  };
}

/** Earlier filed CRA returns whose figures changed after filing and that no later return has carried yet. */
function carriedInto(all: Record<string, SavedReturn>, changes: Record<string, number>, key: string): Record<string, number> {
  const taken = new Set(Object.values(all).flatMap((s) => Object.keys(s.carried || {})));
  const out: Record<string, number> = {};
  for (const [k, cents] of Object.entries(changes)) if (cents && k < key && !taken.has(k) && !all[k]?.correctedAt) out[k] = cents;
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
  const modelFor = (p: { start: string; end: string; id: string }) =>
    taxPeriodModel({ orders: input.orders, ledgerRows: input.ledgerRows, states: input.states, period: { ...p, label: "", open: false, quarter: false }, currency: input.currency });

  for (const office of taxOffices(setup)) {
    const us = office.id.startsWith("us-");
    const permit = us ? (setup.permits || []).find((p) => `us-${p.code}` === office.id) : null;
    // Only the periods since the shop started collecting (the period start it gave, else the day it answered).
    const first = String(setup.periodStart || setup.doneAt || "").slice(0, 10);
    const periods = returnPeriods(us ? permit?.frequency : setup.frequency, setup.periodStart, now, count, us).filter((p) => !first || p.end >= first);
    if (office.id === "ca-cra") {
      // Oldest first, so a change found on an older filed return is carried into the next one not filed yet.
      const changes: Record<string, number> = {};
      const done: OfficeReturn[] = [];
      for (const period of [...periods].reverse()) {
        const key = `${office.id}:${period.id}`;
        const s = saved[key] || {};
        const model = modelFor(period);
        const yearStart = `${period.start.slice(0, 4)}-${(setup.periodStart || "").slice(5, 7) || "01"}-01`;
        const fiscalStart = yearStart <= period.start ? yearStart : `${Number(period.start.slice(0, 4)) - 1}${yearStart.slice(4)}`;
        const before = setup.method === "quick" && fiscalStart < period.start
          ? craLines(modelFor({ id: "before", start: fiscalStart, end: prevDay(period.start) }), { ...input, setup: { ...setup, method: "quick" } }, period, ONE_PERCENT_ON_CENTS, 0).salesCents : 0;
        const carried = s.filedAt ? s.carried || {} : carriedInto(saved, changes, key);
        const carriedIn = sum(Object.values(carried));
        const { lines, salesCents } = craLines(model, input, period, before, carriedIn);
        const r = finish(key, office, period, lines, salesCents, setup.method === "quick", s, today, carried);
        if (r.changedCents) changes[key] = r.changedCents;
        done.push(r);
      }
      out.push(...done.reverse());
      continue;
    }
    for (const period of periods) {
      const key = `${office.id}:${period.id}`;
      const model = modelFor(period);
      const mine = model.rates.filter((r) => r.taxCents > 0 && (us ? `us-${stateOfLine(r.name)}` === office.id : `ca-${splitRateLine(r.name).province}` === office.id));
      const tax = Math.round(sum(mine.map((r) => us ? r.taxCents : r.taxCents * (1 - splitRateLine(r.name).cra))));
      const sales = sum(mine.map((r) => r.netCents));
      const lines: ReturnLine[] = [
        { id: "sales", label: us ? "Taxable sales into the state" : "Taxable sales", cents: sales },
        { id: "collected", label: `${office.tax} you charged`, cents: tax },
        { id: "net", label: `${office.tax} to pay`, cents: tax },
      ];
      out.push(finish(key, office, period, lines, sales, false, saved[key] || {}, today));
    }
  }
  return out;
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
  const entry: SavedReturn = { ...(all[r.key] || {}), filedAt: at, confirmation: confirmation.trim().slice(0, 60), netCents: r.netCents, carried: r.carriedFrom };
  return { ...tc, salesTaxReturns: { ...all, [r.key]: entry } };
}

/** A payment (or part of one) toward a filed return. */
export function withPayment(taxCenter: Row | null, key: string, cents: number, at: string): Row {
  const tc: Row = taxCenter && typeof taxCenter === "object" ? taxCenter : {};
  const all = savedReturns(tc);
  const entry = all[key] || {};
  return { ...tc, salesTaxReturns: { ...all, [key]: { ...entry, payments: [...(entry.payments || []), { at, cents: Math.round(cents) }] } } };
}

/** "I sent a correction" for a province or state return that changed after filing: the new figure becomes the filed one. */
export function withCorrected(taxCenter: Row | null, r: OfficeReturn, at: string): Row {
  const tc: Row = taxCenter && typeof taxCenter === "object" ? taxCenter : {};
  const all = savedReturns(tc);
  return { ...tc, salesTaxReturns: { ...all, [r.key]: { ...(all[r.key] || {}), netCents: r.netCents, correctedAt: at } } };
}

/** "Mark as not filed": takes back a filing made by mistake (payments stay). */
export function withUnfiled(taxCenter: Row | null, key: string): Row {
  const tc: Row = taxCenter && typeof taxCenter === "object" ? taxCenter : {};
  const all = savedReturns(tc);
  const { filedAt: _f, confirmation: _c, netCents: _n, carried: _k, correctedAt: _x, ...rest } = all[key] || {};
  return { ...tc, salesTaxReturns: { ...all, [key]: rest } };
}

// ── Watches (plan step 8) ─────────────────────────────────────────────────────────────────────────────────────────

/** Sales over which a state asks an out-of-state seller to register (economic nexus, 2026); most states $100,000. */
export const US_NEXUS_CENTS: Record<string, number> = { AL: 250_000_00, CA: 500_000_00, MS: 250_000_00, NY: 500_000_00, TX: 500_000_00 };
export const NEXUS_DEFAULT_CENTS = 100_000_00;
export const SMALL_SUPPLIER_CENTS = 30_000_00;

const realPaid = (o: Row) => String(o?.paymentStatus || "").toLowerCase() === "paid" && !o.isTest && !o.sandboxPayment && !o.practice && !o.practiceOrder;
const orderDay = (o: Row) => String(o.paidAt || o.createdAt || "").slice(0, 10);
const orderNetCents = (o: Row) => Math.max(0, Math.round(((Number(o.subtotal) || 0) - (Number(o.discount) || 0)) * 100));

/**
 * Canada's small supplier watch for a shop that isn't registered: sales in the last four quarters against $30,000, and
 * whether one quarter alone went over (then tax is owed from that sale on). `quarterCents` are the last four quarters'
 * sales, oldest first, from taxPeriodModel.
 */
export function smallSupplierWatch(quarterCents: number[]) {
  const total = sum(quarterCents);
  return { cents: total, limit: SMALL_SUPPLIER_CENTS, over: total > SMALL_SUPPLIER_CENTS, oneQuarterOver: quarterCents.some((c) => c > SMALL_SUPPLIER_CENTS), near: total >= SMALL_SUPPLIER_CENTS * 0.75 };
}

export type NexusLine = { code: string; name: string; cents: number; limit: number; over: boolean; permit: boolean };

/**
 * The US permit watch: each state's sales (shipped there) this calendar year and last, against that state's limit.
 * States with a permit, or with no statewide sales tax, aren't watched. Lists states at three quarters of the limit or more.
 */
export function permitWatch(orders: Row[], setup: SalesTaxSetup | null | undefined, now: number, noTax: (code: string) => boolean): NexusLine[] {
  const year = shopDayKey(now).slice(0, 4);
  const last = String(Number(year) - 1);
  const permits = new Set((setup?.permits || []).map((p) => p.code));
  const by = new Map<string, Record<string, number>>();
  for (const o of orders || []) {
    if (!realPaid(o)) continue;
    const a = o?.customer?.address || {};
    if (!["us", "usa", "united states", "united states of america"].includes(String(a.country || "").trim().toLowerCase())) continue;
    const raw = String(a.state || "").trim();
    const code = /^[A-Za-z]{2}$/.test(raw) ? raw.toUpperCase() : US_NAMES.get(raw.toLowerCase()) || "";
    const y = orderDay(o).slice(0, 4);
    if (!code || (y !== year && y !== last)) continue;
    const m = by.get(code) || {};
    m[y] = (m[y] || 0) + orderNetCents(o);
    by.set(code, m);
  }
  const names = new Map(regionsFor("United States") || []);
  const out: NexusLine[] = [];
  for (const [code, m] of by) {
    if (permits.has(code) || noTax(code)) continue;
    const cents = Math.max(m[year] || 0, m[last] || 0);
    const limit = US_NEXUS_CENTS[code] || NEXUS_DEFAULT_CENTS;
    if (cents >= limit * 0.75) out.push({ code, name: names.get(code) || code, cents, limit, over: cents >= limit, permit: false });
  }
  return out.sort((a, b) => b.cents / b.limit - a.cents / a.limit);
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
