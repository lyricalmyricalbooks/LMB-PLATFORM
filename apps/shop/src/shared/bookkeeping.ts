// The bookkeeping file (plan 7.12): one month of orders as the lines a bookkeeper enters. Pure, shared, so Settings ›
// Backups & export ("Download for your bookkeeper") and the accounting link build the same numbers.
//
// - Order lines: one per order per day something happened to it: a "Sale" on the day it was paid, a "Refund" on the
//   day money went back. Day lines are those added up, so the two sheets always agree.
// - Day lines (`dailyBookkeeping`): sales before tax, shipping, discounts, gift cards sold and used, refunds, each tax
//   by its name in the books (taxBooks.ts), tips (Donations & tips: never taxed), card fees, net. Net = what the press
//   keeps: sales − discounts + shipping + taxes + tips + gift cards sold − gift cards used − card fees − refunds.
// - Payout lines: one per payout dated in the month, with its orders' total, fees, refunds and net (the payment
//   service's `net`, which already has refunds taken off; total − fees − refunds = net).
// Money is whole cents in the shop's currency (order amounts are stored in it; a refund in the shopper's currency is
// converted back with the order's exchange rate). Test, sandbox and practice orders (`practiceOrder`, or `practice`)
// are left out. Card fee and payout fields come from the payment service (plan 7.10, functions/orderMoney.js): `fee`
// and `net` in cents of the order's own currency (converted here like refunds), `payoutId`, `payoutDate`
// (YYYY-MM-DD); an order without them shows blanks there.
import type { TaxLine } from "./taxBooks";
import { dateFormat } from "./dateFormats";

type Money = number | string | null | undefined;
type Line = { price?: Money; quantity?: Money; giftCard?: boolean };
type PartialRefund = { amountMinor?: Money; currency?: string; status?: string; createdAt?: string };

/** The order fields the bookkeeping file reads. */
export type BookkeepingOrder = {
  id?: string;
  orderId?: string;
  createdAt?: string;
  paidAt?: string;
  updatedAt?: string;
  paymentStatus?: string;
  isTest?: boolean;
  sandboxPayment?: boolean;
  practice?: boolean;
  practiceOrder?: boolean;
  stripeCurrency?: string;
  items?: Line[];
  subtotal?: Money;
  discount?: Money;
  shipping?: Money;
  tax?: Money;
  tip?: Money;
  taxLines?: TaxLine[];
  /** The "Why this tax?" lines (taxShipping.ts): each tax's rate and place. */
  taxWhy?: { name?: string; rate?: number; place?: string; cents?: number }[];
  total?: Money;
  giftCardAmount?: Money;
  exchangeRate?: Money;
  checkoutCurrency?: string;
  refund?: { amount?: Money; currency?: string; createdAt?: string } | null;
  refundedAt?: string;
  refundedAmountMinor?: Money;
  partialRefunds?: PartialRefund[];
  fee?: Money;
  net?: Money;
  payoutId?: string | null;
  payoutDate?: string | number | null;
  [field: string]: unknown;
};

export type BookkeepingOptions = {
  /** The month, "YYYY-MM". */
  month: string;
  /** The shop's currency (default CAD). */
  currency?: string;
  /** Days are counted in this time zone (default UTC). */
  timeZone?: string;
};

/** One day of the month, everything in cents. `taxes` maps each tax's name in the books to its cents. */
export type BookkeepingDay = {
  date: string;
  salesCents: number;
  shippingCents: number;
  tipsCents: number;
  discountsCents: number;
  giftCardsSoldCents: number;
  giftCardsUsedCents: number;
  refundsCents: number;
  taxes: Record<string, number>;
  feesCents: number;
  netCents: number;
  currency: string;
};

/** One tax on an order with the rate and place it was charged at (both missing on orders placed before those were kept). */
export type TaxedPart = { name: string; rate?: number; place?: string; cents: number };

/** One sale or refund of one order. `feeCents`, `payoutId` and `payoutDate` are null when not recorded. */
export type BookkeepingOrderLine = Omit<BookkeepingDay, "feesCents"> & {
  orderId: string;
  kind: "Sale" | "Refund";
  totalCents: number;
  feeCents: number | null;
  payoutId: string | null;
  payoutDate: string | null;
  /** On a refund: the part of it that was tax, by the tax's name, in the share the order was given back. The tax returns
   *  take it off (stockroom/taxPeriods.ts); the bookkeeping file keeps `taxes` empty on a refund, as it always has. */
  taxBack?: Record<string, number>;
  /** On a refund: the part of it that was sales (after discounts, without delivery or tips), counted as a sale's own are. */
  salesBackCents?: number;
  /** On a refund: the part of it that was delivery. */
  shippingBackCents?: number;
  /** Each tax with its rate and place (on a refund, the part given back): what the tax returns are worked out from. */
  taxed?: TaxedPart[];
};

export type BookkeepingPayout = {
  payoutId: string;
  date: string;
  orders: number;
  totalCents: number;
  feesCents: number;
  refundsCents: number;
  netCents: number;
  currency: string;
};

/** The name older orders' tax goes under (they were placed before taxes had names). */
export const UNNAMED_TAX = "Sales tax";

const PAID = new Set(["paid", "refunded", "refund_pending"]);
const cents = (value: Money) => Math.round((Number(value) || 0) * 100);
const whole = (value: Money) => (value === null || value === undefined || value === "" || !Number.isFinite(Number(value)) ? null : Math.round(Number(value)));

const knownDays = new Map<string, string>();

/** "YYYY-MM-DD" of a moment in a time zone ("" when it isn't a date). Accepts ISO text, "YYYY-MM-DD", seconds or ms. */
export function dayOf(value: unknown, timeZone = "UTC"): string {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const ms = typeof value === "number" ? (value < 1e12 ? value * 1000 : value) : typeof value === "string" ? Date.parse(value) : NaN;
  if (!Number.isFinite(ms)) return "";
  // The money pages ask for the same orders' days once per tax period, so each answer is kept.
  const key = `${timeZone}|${ms}`;
  const known = knownDays.get(key);
  if (known) return known;
  const parts = dateFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(ms));
  const part = (type: string) => parts.find((p) => p.type === type)?.value || "";
  const day = `${part("year")}-${part("month")}-${part("day")}`;
  if (knownDays.size >= 50_000) knownDays.clear();
  knownDays.set(key, day);
  return day;
}

/** Real money only: no test, sandbox or practice orders, and only orders that were paid. */
export function countsForBooks(order: BookkeepingOrder): boolean {
  return order.isTest !== true && order.sandboxPayment !== true && order.practice !== true && order.practiceOrder !== true && PAID.has(String(order.paymentStatus || ""));
}

function taxesOf(order: BookkeepingOrder): Record<string, number> {
  const out: Record<string, number> = {};
  const lines = Array.isArray(order.taxLines) ? order.taxLines : null;
  if (lines?.length) {
    for (const line of lines) if (line && line.name) out[line.name] = (out[line.name] || 0) + (whole(line.cents) || 0);
  } else if (cents(order.tax)) {
    out[UNNAMED_TAX] = cents(order.tax);
  }
  return out;
}

/** `taxesOf` with each tax's rate and place. The cents are `taxesOf`'s: a cent the "Why" lines rounded away is put back. */
function taxedOf(order: BookkeepingOrder): TaxedPart[] {
  const why = Array.isArray(order.taxWhy) ? order.taxWhy : [];
  return Object.entries(taxesOf(order)).flatMap(([name, total]) => {
    const parts = new Map<string, TaxedPart>();
    for (const w of why) {
      if (!w || w.name !== name || !whole(w.cents)) continue;
      const rate = Number(w.rate) || 0, place = String(w.place || ""), key = `${rate}|${place}`;
      const seen = parts.get(key) || { name, ...(rate ? { rate } : {}), ...(place ? { place } : {}), cents: 0 };
      seen.cents += whole(w.cents) || 0;
      parts.set(key, seen);
    }
    const list = [...parts.values()];
    if (!list.length) return [{ name, cents: total }];
    list.reduce((big, p) => (p.cents > big.cents ? p : big)).cents += total - list.reduce((sum, p) => sum + p.cents, 0);
    return list;
  });
}

/** Refunds of an order as [day, cents in the shop's currency]. */
function refundsOf(order: BookkeepingOrder, currency: string, timeZone: string): [string, number][] {
  const rate = Number(order.exchangeRate) > 0 ? Number(order.exchangeRate) : 1;
  const toShop = (minor: number, cur: unknown) => (String(cur || currency).toUpperCase() === currency ? minor : Math.round(minor / rate));
  const charged = String(order.checkoutCurrency || currency);
  const out: [string, number][] = [];
  let recorded = 0;
  for (const r of Array.isArray(order.partialRefunds) ? order.partialRefunds : []) {
    if (!r || ["failed", "canceled"].includes(String(r.status || ""))) continue;
    const minor = whole(r.amountMinor) || 0;
    recorded += minor;
    out.push([dayOf(r.createdAt, timeZone), toShop(minor, r.currency || charged)]);
  }
  // The rest of the refunded total (a full refund, or a partial one only the running total knows) on its own day.
  const full = order.paymentStatus === "refunded" || order.paymentStatus === "refund_pending";
  const fullMinor = full && order.refund ? cents(order.refund.amount) : 0;
  const fullCurrency = full && order.refund ? order.refund.currency || charged : charged;
  const totalMinor = Math.max(whole(order.refundedAmountMinor) || 0, fullMinor, recorded);
  const rest = totalMinor - recorded;
  if (rest > 0) {
    const when = order.refund?.createdAt || order.refundedAt || order.updatedAt;
    const cur = whole(order.refundedAmountMinor) ? charged : fullCurrency;
    out.push([dayOf(when, timeZone), toShop(rest, cur)]);
  }
  return out.filter(([day, amount]) => day && amount);
}

/** A fee or net from the payment service (cents of the order's currency) in the shop's currency; null when missing. */
function serviceCents(order: BookkeepingOrder, value: Money, currency: string): number | null {
  const amount = whole(value);
  if (amount === null) return null;
  const own = String(order.stripeCurrency || order.checkoutCurrency || currency).toUpperCase();
  const rate = Number(order.exchangeRate) > 0 ? Number(order.exchangeRate) : 1;
  return own === currency ? amount : Math.round(amount / rate);
}

const giftCardsSold = (order: BookkeepingOrder) => (Array.isArray(order.items) ? order.items : [])
  .filter((item) => item && item.giftCard === true)
  .reduce((sum, item) => sum + cents((Number(item.price) || 0) * (Number(item.quantity) || 0)), 0);

/** Sheet 2: each sale and refund in the month, oldest first. */
export function bookkeepingOrderLines(orders: BookkeepingOrder[], options: BookkeepingOptions): BookkeepingOrderLine[] {
  return orderLines(orders, options, (day) => day.slice(0, 7) === options.month);
}

/** The same lines for any run of days (both ends included), read in one go however many months it covers. */
export function bookkeepingLinesBetween(orders: BookkeepingOrder[], options: Omit<BookkeepingOptions, "month"> & { start: string; end: string }): BookkeepingOrderLine[] {
  return orderLines(orders, options, (day) => day >= options.start && day <= options.end);
}

function orderLines(orders: BookkeepingOrder[], options: Omit<BookkeepingOptions, "month">, wanted: (day: string) => boolean): BookkeepingOrderLine[] {
  const currency = String(options.currency || "CAD").toUpperCase();
  const timeZone = options.timeZone || "UTC";
  const out: BookkeepingOrderLine[] = [];
  for (const order of orders) {
    if (!countsForBooks(order)) continue;
    const orderId = String(order.orderId || order.id || "");
    const payoutId = order.payoutId ? String(order.payoutId) : null;
    const paidDay = dayOf(order.paidAt || order.createdAt, timeZone);
    if (paidDay && wanted(paidDay)) {
      const payoutDate = order.payoutDate != null && order.payoutDate !== "" ? dayOf(order.payoutDate, timeZone) || null : null;
      const soldCards = giftCardsSold(order);
      const totalCents = cents(order.total);
      const feeCents = serviceCents(order, order.fee, currency);
      out.push({
        date: paidDay, orderId, kind: "Sale",
        salesCents: cents(order.subtotal) - soldCards,
        shippingCents: cents(order.shipping),
        tipsCents: cents(order.tip),
        discountsCents: cents(order.discount),
        giftCardsSoldCents: soldCards,
        giftCardsUsedCents: cents(order.giftCardAmount),
        refundsCents: 0,
        taxes: taxesOf(order), taxed: taxedOf(order),
        totalCents, feeCents,
        // The service's `net` already has refunds off; refunds are their own lines here, so net is total − fee.
        netCents: totalCents - (feeCents || 0),
        payoutId, payoutDate, currency,
      });
    }
    // Allocate against the cumulative refund before filtering by date. Two
    // partial refunds, even in different years, must reverse each tax only once.
    const paid = cents(order.total) + cents(order.giftCardAmount);
    const sold = cents(order.subtotal) - giftCardsSold(order) - cents(order.discount);
    const taxes = taxesOf(order), taxed = taxedOf(order);
    let returned = 0;
    for (const [day, amount] of refundsOf(order, currency, timeZone).sort(([a], [b]) => a.localeCompare(b))) {
      const before = returned;
      returned = Math.min(paid, returned + amount);
      if (!wanted(day)) continue;
      const reversed = (part: number) => paid > 0
        ? Math.round(part * returned / paid) - Math.round(part * before / paid) : 0;
      const taxBack = Object.fromEntries(Object.entries(taxes).map(([name, tax]) => [name, reversed(tax)]).filter(([, tax]) => tax));
      const salesBackCents = reversed(sold), shippingBackCents = reversed(cents(order.shipping));
      const backParts = taxed.map((p) => ({ ...p, cents: reversed(p.cents) })).filter((p) => p.cents);
      out.push({
        date: day, orderId, kind: "Refund",
        salesCents: 0, shippingCents: 0, tipsCents: 0, discountsCents: 0, giftCardsSoldCents: 0, giftCardsUsedCents: 0,
        refundsCents: amount, taxes: {}, totalCents: 0, feeCents: null, netCents: -amount,
        payoutId: null, payoutDate: null, currency, salesBackCents, shippingBackCents, taxed: backParts, ...(Object.keys(taxBack).length ? { taxBack } : {}),
      });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.orderId.localeCompare(b.orderId) || a.kind.localeCompare(b.kind));
}

/** Sheet 1: one line per day of the month that had a sale or refund, oldest first. */
export function dailyBookkeeping(orders: BookkeepingOrder[], options: BookkeepingOptions): BookkeepingDay[] {
  const days = new Map<string, BookkeepingDay>();
  for (const line of bookkeepingOrderLines(orders, options)) {
    const day = days.get(line.date) || {
      date: line.date, salesCents: 0, shippingCents: 0, tipsCents: 0, discountsCents: 0, giftCardsSoldCents: 0, giftCardsUsedCents: 0,
      refundsCents: 0, taxes: {}, feesCents: 0, netCents: 0, currency: line.currency,
    };
    day.salesCents += line.salesCents;
    day.shippingCents += line.shippingCents;
    day.tipsCents += line.tipsCents;
    day.discountsCents += line.discountsCents;
    day.giftCardsSoldCents += line.giftCardsSoldCents;
    day.giftCardsUsedCents += line.giftCardsUsedCents;
    day.refundsCents += line.refundsCents;
    for (const [name, amount] of Object.entries(line.taxes)) day.taxes[name] = (day.taxes[name] || 0) + amount;
    day.feesCents += line.feeCents || 0;
    day.netCents += line.netCents;
    days.set(line.date, day);
  }
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** Sheet 3: each payout dated in the month, with the total, fees and net of the orders it paid out. */
export function bookkeepingPayouts(orders: BookkeepingOrder[], options: BookkeepingOptions): BookkeepingPayout[] {
  const currency = String(options.currency || "CAD").toUpperCase();
  const timeZone = options.timeZone || "UTC";
  const payouts = new Map<string, BookkeepingPayout>();
  for (const order of orders) {
    if (!countsForBooks(order) || !order.payoutId) continue;
    const date = order.payoutDate != null && order.payoutDate !== "" ? dayOf(order.payoutDate, timeZone) : "";
    if (date.slice(0, 7) !== options.month) continue;
    const id = String(order.payoutId);
    const payout = payouts.get(id) || { payoutId: id, date, orders: 0, totalCents: 0, feesCents: 0, refundsCents: 0, netCents: 0, currency };
    const totalCents = cents(order.total);
    const feeCents = serviceCents(order, order.fee, currency) || 0;
    const netCents = serviceCents(order, order.net, currency) ?? totalCents - feeCents;
    payout.orders += 1;
    payout.totalCents += totalCents;
    payout.feesCents += feeCents;
    payout.refundsCents += totalCents - feeCents - netCents;
    payout.netCents += netCents;
    payouts.set(id, payout);
  }
  return [...payouts.values()].sort((a, b) => a.date.localeCompare(b.date) || a.payoutId.localeCompare(b.payoutId));
}

/** Every tax name used in these lines, A to Z (the sheets' tax columns). */
export function taxNamesOf(lines: { taxes: Record<string, number> }[]): string[] {
  return [...new Set(lines.flatMap((line) => Object.keys(line.taxes)))].sort((a, b) => a.localeCompare(b));
}
