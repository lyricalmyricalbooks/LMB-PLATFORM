// Service sales (Bookings plan phase 4, 17 November 2026): what bookings brought in, as lines for Bookkeeping and the
// Tax centre. Pure. A booking counts on its visit day in the shop's time zone (as the Bookings Figures tab counts it),
// once the visit day has come, with what the shop kept: paid by card, gift card or at the shop, a missed-booking fee,
// less refunds (`moneyKept`). A tip is its own line: money in, but never a sale and never taxed. Held bookings and
// bookings that kept nothing are left out. A service that charges sales tax (`chargeTax`) has the tax inside its price;
// the tax in what was kept is the same share of the booking's tax (`taxIn`), and the ledger row's sale is net of it.
import { roundCents as round } from "@stockroom/money.js";
import { dayOf, moneyKept, taxIn, tipTaken } from "../../../shared/bookingTimes";
import { inMoneyPeriod } from "./moneyPeriod";

type Row = Record<string, any>;

export type ServiceSale = {
  /** The booking's id. */
  id: string;
  /** The visit day, YYYY-MM-DD in the shop's time zone. */
  date: string;
  serviceName: string;
  /** What the shop kept for the visit, in whole cents of `currency`. */
  keptMinor: number;
  /** A tip the client added by card, in whole cents. */
  tipMinor: number;
  /** The sales tax inside `keptMinor`, in whole cents (0 for a service without tax). */
  taxMinor: number;
  /** That tax by name (e.g. "HST ON"), adding up to `taxMinor`. */
  taxLines: { name: string; cents: number }[];
  currency: string;
  /**
   * "pack" for a pack of visits sold (its visits are then booked at no price, so they never count twice). "gift" for a
   * gift from the Support page (Donations & tips): `keptMinor` is what the giver paid, card fee covered included; money
   * in, but never a sale and never taxed.
   */
  kind?: "pack" | "gift" | OtherSale;
  /** Money given back, on the day it went back: `keptMinor`, `taxMinor` and `taxLines` are below zero. */
  refund?: boolean;
};

/** Money from another way of selling, each kept apart from bookings on the money pages. */
export type OtherSale = "membership" | "ticket" | "rental";

type BookingLike = {
  id: string; serviceName?: string; start?: string; status?: string; currency?: string;
  payment?: string; priceMinor?: number; depositMinor?: number; paid?: boolean; depositPaid?: boolean;
  refund?: { amountMinor?: number } | null; fee?: { amountMinor?: number } | null; rest?: { amountMinor?: number } | null;
  giftCard?: { amountMinor?: number; returned?: boolean } | null; tip?: { amountMinor?: number } | null;
  taxMinor?: number; taxLines?: { name?: string; cents?: number }[] | null;
};

/** The booking's tax lines scaled to `taxMinor` (the part in what was kept); any rounding left goes on the first. */
function keptTaxLines(b: { taxLines?: { name?: string; cents?: number }[] | null }, taxMinor: number): { name: string; cents: number }[] {
  if (!(taxMinor > 0)) return [];
  const lines = (Array.isArray(b.taxLines) ? b.taxLines : []).filter((l) => l && Number(l.cents) > 0);
  const whole = lines.reduce((sum, l) => sum + Number(l.cents), 0);
  if (!whole) return [{ name: "Sales tax", cents: taxMinor }];
  const out = lines.map((l) => ({ name: String(l.name || "Sales tax"), cents: Math.floor((Number(l.cents) * taxMinor) / whole) }));
  out[0].cents += taxMinor - out.reduce((sum, l) => sum + l.cents, 0);
  return out.filter((l) => l.cents > 0);
}

/** Every booking that brought money in by `today` (YYYY-MM-DD, the shop's day), oldest first. */
export function serviceSales(bookings: readonly BookingLike[], zone: string, today: string, currency: string): ServiceSale[] {
  const out: ServiceSale[] = [];
  for (const b of bookings) {
    if (!b || b.status === "held" || !b.start) continue;
    const ms = Date.parse(b.start);
    if (!Number.isFinite(ms)) continue;
    const date = dayOf(ms, zone);
    if (date > today) continue;
    const keptMinor = moneyKept(b);
    const tipMinor = b.status === "cancelled" ? 0 : tipTaken(b);
    if (keptMinor <= 0 && tipMinor <= 0) continue;
    const taxMinor = taxIn(b, keptMinor);
    out.push({ id: String(b.id), date, serviceName: String(b.serviceName || "Booking"), keptMinor, tipMinor, taxMinor, taxLines: keptTaxLines(b, taxMinor), currency: String(b.currency || currency).toUpperCase() });
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1));
}

/** A pack of visits as the admin's `packs` op lists it (bookingsApi PackRow). */
type PackLike = {
  id: string; serviceName?: string; visits?: number; status?: string; priceMinor?: number; currency?: string;
  paidAt?: string | null; refundMinor?: number; taxMinor?: number; taxLines?: { name?: string; cents?: number }[] | null;
};

/**
 * Every pack of visits sold by `today`, as sales on the day it was paid: what the shop kept (the price less any refund
 * on closing it), with the sales tax in that part when the pack was taxed. The visits booked with it carry no price.
 */
export function packSales(packs: readonly PackLike[], zone: string, today: string, currency: string): ServiceSale[] {
  const out: ServiceSale[] = [];
  for (const p of packs) {
    if (!p || !p.paidAt) continue;
    const ms = Date.parse(p.paidAt);
    if (!Number.isFinite(ms)) continue;
    const date = dayOf(ms, zone);
    if (date > today) continue;
    const keptMinor = Math.max(0, Math.round(Number(p.priceMinor) || 0) - Math.round(Number(p.refundMinor) || 0));
    if (keptMinor <= 0) continue;
    const taxMinor = taxIn(p, keptMinor);
    const visits = Math.round(Number(p.visits) || 0);
    const name = `${String(p.serviceName || "Visits")}${visits > 0 ? `, pack of ${visits}` : ", pack"}`;
    out.push({ id: `pack-${p.id}`, date, serviceName: name, keptMinor, tipMinor: 0, taxMinor, taxLines: keptTaxLines(p, taxMinor), currency: String(p.currency || currency).toUpperCase(), kind: "pack" });
  }
  return out;
}

/** A gift as the Donations admin's `list` op gives it (givingApi AdminGift). */
type GiftLike = { id: string; status?: string; chargedMinor?: number; amountMinor?: number; currency?: string; paidAt?: string; test?: boolean };

/**
 * Every gift from the Support page paid by `today`, on the shop day it was paid: what the giver paid (the card fee they
 * covered included). Refunded gifts (always refunded whole) and test gifts are left out. The giver's name never goes
 * into the books.
 */
export function giftSales(gifts: readonly GiftLike[], zone: string, today: string, currency: string): ServiceSale[] {
  const out: ServiceSale[] = [];
  for (const g of gifts) {
    if (!g || g.status !== "paid" || g.test || !g.paidAt) continue;
    const ms = Date.parse(g.paidAt);
    if (!Number.isFinite(ms)) continue;
    const date = dayOf(ms, zone);
    if (date > today) continue;
    const keptMinor = Math.round(Number(g.chargedMinor) || Number(g.amountMinor) || 0);
    if (keptMinor <= 0) continue;
    out.push({ id: `gift-${g.id}`, date, serviceName: "Gift", keptMinor, tipMinor: 0, taxMinor: 0, taxLines: [], currency: String(g.currency || currency).toUpperCase(), kind: "gift" });
  }
  return out;
}

/** A membership payment as the Members admin's `payments` op gives it (membersApi MemberPayment). */
type MemberPaymentLike = { id: string; membershipId?: string; plan?: string; amountMinor?: number; currency?: string; paidAt?: string; test?: boolean; taxMinor?: number; taxLines?: { name?: string; cents?: number }[] | null };

/**
 * Every membership payment paid by `today`, on the shop day it was paid: what the member paid that period. Test
 * memberships are left out; the member's name never goes into the books. The tax charged with it is in `taxMinor`.
 */
export function membershipSales(payments: readonly MemberPaymentLike[], zone: string, today: string, currency: string): ServiceSale[] {
  const out: ServiceSale[] = [];
  const seen = new Set<string>();
  for (const p of payments) {
    if (!p || !p.id || p.test || !p.paidAt || seen.has(p.id)) continue;
    const ms = Date.parse(p.paidAt);
    if (!Number.isFinite(ms)) continue;
    const date = dayOf(ms, zone);
    if (date > today) continue;
    const keptMinor = Math.round(Number(p.amountMinor) || 0);
    if (keptMinor <= 0) continue;
    seen.add(p.id);
    const taxMinor = taxIn({ priceMinor: keptMinor, taxMinor: p.taxMinor }, keptMinor);
    out.push({ id: `member-${p.id}`, date, serviceName: p.plan || "Membership", keptMinor, tipMinor: 0, taxMinor, taxLines: keptTaxLines(p, taxMinor), currency: String(p.currency || currency).toUpperCase(), kind: "membership" });
  }
  return out;
}

/** One order of tickets or one rental (or a fee on it) as the Events and Rentals admins' `payments` op gives it. */
export type WayPayment = { id: string; name?: string; chargedMinor?: number; refundedMinor?: number; taxMinor?: number; taxLines?: { name?: string; cents?: number }[] | null; currency?: string; paidAt?: string; test?: boolean; refunds?: { at?: string; amountMinor?: number }[] | null };

/**
 * Tickets and rentals paid by `today`: the whole sale on the shop day it was paid, and each refund as its own line below
 * zero on the day the money went back, with its share of the tax (as website orders do), so a period already reported
 * never changes. A full refund gives back exactly the tax charged. A refund without a day of its own counts on the day
 * paid. Test orders are left out; the buyer's name never goes into the books.
 */
export function waySales(kind: "ticket" | "rental", payments: readonly WayPayment[], zone: string, today: string, currency: string): ServiceSale[] {
  const out: ServiceSale[] = [];
  for (const p of payments) {
    if (!p || !p.id || p.test || !p.paidAt) continue;
    const ms = Date.parse(p.paidAt);
    if (!Number.isFinite(ms)) continue;
    const date = dayOf(ms, zone);
    if (date > today) continue;
    const chargedMinor = Math.round(Number(p.chargedMinor) || 0);
    if (chargedMinor <= 0) continue;
    const taxAt = (keptMinor: number) => {
      const taxMinor = taxIn({ priceMinor: chargedMinor, taxMinor: p.taxMinor }, keptMinor);
      return { taxMinor, taxLines: keptTaxLines(p, taxMinor) };
    };
    const common = { serviceName: p.name || (kind === "ticket" ? "Tickets" : "Rental"), tipMinor: 0, currency: String(p.currency || currency).toUpperCase(), kind };
    out.push({ ...common, id: `${kind}-${p.id}`, date, keptMinor: chargedMinor, ...taxAt(chargedMinor) });

    const dated = (p.refunds || []).map((r) => ({ ms: Date.parse(r?.at || ""), minor: Math.round(Number(r?.amountMinor) || 0) }))
      .filter((r) => r.minor > 0).map((r) => ({ minor: r.minor, date: Number.isFinite(r.ms) ? dayOf(r.ms, zone) : date }));
    const undated = Math.round(Number(p.refundedMinor) || 0) - dated.reduce((sum, r) => sum + r.minor, 0);
    let left = chargedMinor;
    for (const [i, r] of [...(undated > 0 ? [{ minor: undated, date }] : []), ...dated].entries()) {
      const back = Math.min(left, r.minor);
      if (back <= 0 || r.date > today) continue;
      const before = taxAt(left), after = taxAt(left - back);
      left -= back;
      const taxLines = before.taxLines.map((l) => ({ name: l.name, cents: (after.taxLines.find((x) => x.name === l.name)?.cents || 0) - l.cents })).filter((l) => l.cents);
      out.push({ ...common, id: `${kind}-${p.id}-refund${i + 1}`, date: r.date, keptMinor: -back, taxMinor: after.taxMinor - before.taxMinor, taxLines, refund: true });
    }
  }
  return out;
}

/** Bookings and packs together, oldest first (the order `serviceSales` keeps). */
export function withPackSales(sales: readonly ServiceSale[], packs: readonly ServiceSale[]): ServiceSale[] {
  return [...sales, ...packs].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1));
}

/** Booking ledger rows look like this (`sourceType`). */
export const SERVICE_SOURCE = "booking";
export const TIP_SOURCE = "bookingTip";
/** A gift from the Support page: money in, kept apart from sales (never in gross sales, sales figures or tax). */
export const GIFT_SOURCE = "gift";
/** A membership payment: a sale of its own kind, shown apart from shop sales and bookings (counted in gross sales). */
export const MEMBERSHIP_SOURCE = "membership";
/** Every way of selling with its own line on the money pages, beside shop sales and bookings. `source` is the ledger row's
 *  `sourceType` and the sale's `kind`; `one` is the row's type and what follows its name. */
export const OTHER_SALES: { source: OtherSale; id: string; name: string; one: string }[] = [
  { source: MEMBERSHIP_SOURCE, id: "memberships", name: "Memberships", one: "Membership" },
  { source: "ticket", id: "tickets", name: "Event tickets", one: "Tickets" },
  { source: "rental", id: "rentals", name: "Rentals", one: "Rental" },
];

/**
 * The ledger rows for a year ('all' or 'YYYY'), shaped like the stockroom's own sale rows. A sale row's amount is what
 * was kept less the sales tax in it; the tax rides along as `taxAmount` and `taxes` ({ name: cents }). Amounts in another
 * currency than the books' are left out (a shop's bookings are always in its own currency).
 */
export function serviceLedgerRows(sales: readonly ServiceSale[] | undefined, year: string, baseCurrency: string): Row[] {
  const rows: Row[] = [];
  for (const s of sales || []) {
    if (!inMoneyPeriod(s.date, year)) continue;
    if (s.currency !== String(baseCurrency).toUpperCase()) continue;
    const common = { date: s.date, cat: "Income", ref: s.id.slice(-6).toUpperCase(), origCurrency: s.currency, voided: false, hasRateError: false, isIncome: true, sourceId: "bookings" };
    if (s.kind === "gift") {
      const amount = s.keptMinor / 100;
      rows.push({ ...common, sourceId: "giving", type: "Gift", desc: "Gift (Support page)", origAmount: amount, baseAmount: amount, qty: 0, sourceType: GIFT_SOURCE, itemId: s.id });
      continue;
    }
    const other = OTHER_SALES.find((o) => o.source === s.kind);
    if (other) {
      const amount = (s.keptMinor - s.taxMinor) / 100;
      rows.push({ ...common, sourceId: other.id, type: other.one, desc: `${s.refund ? "Refund, " : ""}${s.serviceName} (${other.one.toLowerCase()})`, origAmount: amount, baseAmount: amount, qty: s.refund ? 0 : 1, ...(s.refund ? { refund: true } : {}), sourceType: other.source, itemId: s.id, taxAmount: s.taxMinor / 100, taxes: Object.fromEntries(s.taxLines.map((l) => [l.name, l.cents])) });
      continue;
    }
    if (s.keptMinor > 0) {
      const tax = s.taxMinor || 0;
      const amount = (s.keptMinor - tax) / 100;
      const taxes = Object.fromEntries((s.taxLines || []).map((l) => [l.name, l.cents]));
      rows.push({ ...common, type: "Sale", desc: s.kind === "pack" ? s.serviceName : `${s.serviceName} (booking)`, origAmount: amount, baseAmount: amount, qty: 1, sourceType: SERVICE_SOURCE, itemId: s.id, taxAmount: tax / 100, taxes });
    }
    if (s.tipMinor > 0) {
      const amount = s.tipMinor / 100;
      rows.push({ ...common, type: "Tip", desc: `Tip (${s.serviceName})`, origAmount: amount, baseAmount: amount, qty: 0, sourceType: TIP_SOURCE, itemId: `${s.id}-tip` });
    }
  }
  return rows;
}

/** Service sales of a year in the books' currency: count, kept (net of tax), tax, tips, gifts and membership payments (whole currency units). */
export function serviceYear(sales: readonly ServiceSale[] | undefined, year: string, baseCurrency: string) {
  let count = 0, kept = 0, tax = 0, tips = 0, gifts = 0, memberships = 0;
  for (const r of serviceLedgerRows(sales, year, baseCurrency)) {
    if (r.sourceType === SERVICE_SOURCE) { count += 1; kept += r.baseAmount; tax += r.taxAmount || 0; }
    else if (r.sourceType === GIFT_SOURCE) gifts += r.baseAmount;
    else if (r.sourceType === MEMBERSHIP_SOURCE) memberships += r.baseAmount;
    else tips += r.baseAmount;
  }
  return { count, kept: round(kept), tax: round(tax), tips: round(tips), gifts: round(gifts), memberships: round(memberships) };
}
