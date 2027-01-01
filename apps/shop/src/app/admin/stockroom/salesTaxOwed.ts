// What a shop that collects sales tax still owes on a given day, from its own returns (salesTaxReturns.ts): for the balance
// sheet, the next 90 days and the tax pack. A return is what was charged less the tax paid on costs, so the old way (every
// dollar charged in a quarter not marked filed) said too much. Pure.
import type { BookkeepingOrder } from "../../../shared/bookkeeping";
import { homeProvince, salesTaxReturns, savedReturns, type OfficeReturn, type SavedReturn } from "./salesTaxReturns";
import { salesTaxSetupOf, type SalesTaxSetup } from "../../../shared/salesTaxSetup";
import { taxPeriodModel } from "./taxPeriods";
import type { InPersonTax } from "./inPersonTax";

type Row = Record<string, any>;
export type ShopSalesTax = { setup: SalesTaxSetup; home: string; services: boolean; /** Tax on till and fair sales (inPersonTax.ts). */ inPerson?: InPersonTax | null };

/** The shop's Sales tax answers in the shape the statements take, or null before it collects any. */
export function shopSalesTax(settings: Row | null | undefined, services: boolean, inPerson: InPersonTax | null): ShopSalesTax | null {
  const setup = salesTaxSetupOf(settings);
  return setup?.registered ? { setup, home: homeProvince(settings), services, inPerson } : null;
}

const day = (at: unknown) => String(at || "").slice(0, 10);

/** The filing notes as they stood at the end of `asOf`: a return sent or paid later was still owed that day. */
export function savedAsOf(taxCenter: Row | null, asOf: string): Record<string, SavedReturn> {
  return Object.fromEntries(Object.entries(savedReturns(taxCenter)).map(([key, s]) => {
    const payments = (s.payments || []).filter((p) => day(p.at) <= asOf);
    if (!s.filedAt || day(s.filedAt) <= asOf) return [key, { ...s, payments }];
    // Not sent yet that day, and already counted the way it went in, or an older balance sheet would change with today's rate.
    return [key, { payments, inPersonTax: s.inPersonTax ?? null }];
  }));
}

/** What is left to pay on a return (below zero: it comes back). A province or a state keeps what changed after it was sent. */
export const leftOn = (r: OfficeReturn): number =>
  (r.saved.filedAt && r.office.id === "ca-cra" ? r.saved.netCents ?? r.netCents : r.netCents) - r.paidCents;

export type TaxDue = { day: string; label: string; cents: number };
export type TaxPosition = { /** Still to send. */ owedCents: number; /** Refunds on their way, and a running return that so far comes back. */ backCents: number; /** Tax charged and not yet paid over, on top of the sales the records hold: till prices with tax in them are in there whole. */ heldCents: number; lines: { label: string; cents: number }[]; due: TaxDue[] };

export function taxPosition({ tax, orders, ledgerRows, states, taxCenter, currency, asOf }: {
  tax: ShopSalesTax; orders: BookkeepingOrder[]; ledgerRows: Row[]; states: Record<string, Row>; taxCenter: Row | null; currency: string; asOf: string;
}): TaxPosition {
  const saved = savedAsOf(taxCenter, asOf);
  const returns = salesTaxReturns({ ...tax, orders, ledgerRows, states, taxCenter: { ...(taxCenter || {}), salesTaxReturns: saved }, currency, now: Date.parse(`${asOf}T17:00:00Z`), until: asOf }, 60);
  if (!returns.length) return { owedCents: 0, backCents: 0, heldCents: 0, lines: [], due: [] };
  const start = returns.map((r) => r.period.start).sort()[0];
  const all = taxPeriodModel({ orders, ledgerRows, states, currency, period: { id: "held", label: "", start, end: asOf, open: false, quarter: false } });
  // Till and fair tax on top of the prices came in on top of the recorded sales; each return says how it was charged.
  const charged = all.taxCents + returns.reduce((n, r) => n + r.inPersonOnTopCents, 0);
  const paid = Object.values(saved).flatMap((s) => s.payments || []).reduce((n, p) => n + Math.round(Number(p.cents) || 0), 0);
  const many = new Set(returns.map((r) => r.office.id)).size > 1;
  const name = (r: OfficeReturn) => (many ? `${r.office.id === "ca-cra" ? r.office.tax : r.office.name} ${r.period.label}` : r.period.label);
  const open = returns.map((r) => ({ r, cents: leftOn(r) })).filter((x) => x.cents !== 0).sort((a, b) => a.r.period.due.localeCompare(b.r.period.due));
  const due = open.flatMap(({ r, cents }): TaxDue[] => {
    // A yearly return paid in parts leaves in parts; what is over leaves with the return.
    let covered = r.paidCents;
    const parts = r.saved.filedAt ? [] : (r.instalments || []).flatMap((p) => {
      const left = Math.max(0, p.cents - covered); covered = Math.max(0, covered - p.cents);
      return left ? [{ day: p.due, label: `Part of your ${name(r)} sales tax`, cents: left }] : [];
    });
    const rest = cents - parts.reduce((n, p) => n + p.cents, 0);
    return [...parts, ...(rest > 0 ? [{ day: r.period.due, label: `Sales tax for ${name(r)}`, cents: rest }] : [])];
  });
  return { owedCents: open.reduce((n, x) => n + Math.max(0, x.cents), 0), backCents: open.reduce((n, x) => n + Math.max(0, -x.cents), 0), heldCents: charged - paid, lines: open.map((x) => ({ label: name(x.r), cents: x.cents })), due };
}
