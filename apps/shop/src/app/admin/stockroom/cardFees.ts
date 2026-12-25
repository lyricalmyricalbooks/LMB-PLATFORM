// Tax centre › Card fees: what the card provider kept from the year's paid website orders (each order's `fee`, saved by
// the server from the provider's own figures, functions/orderMoney.js). The books count it by themselves: `cardFeeRows`.
import { orderDay } from "../../lib/shopDay";
import { SHOP_CURRENCY } from "../moneySign";
import { isMarketplaceOrder, soldOn } from "../../../shared/marketplaceSale";

type Row = Record<string, any>;
export type FeeLine = { currency: string; feeMinor: number; platformMinor: number; orders: number };
export type CardFeeYear = { lines: FeeLine[]; missing: number };

const PAID = new Set(["paid", "refunded", "partially_refunded", "refund_pending"]);

/** A real, paid website order: the ones whose card fee counts. */
const counts = (o: Row) => !!o && !o.isTest && !o.sandboxPayment && !o.practiceOrder && o.source !== "import" && PAID.has(String(o.paymentStatus || ""));
const currencyOf = (o: Row) => String(o.expectedCurrency || o.currency || SHOP_CURRENCY).toUpperCase();

/** The year's card fees from paid, real website orders. `missing`: paid card orders whose fee isn't known yet. Pure. */
export function cardFeesForYear(orders: Row[], year: string): CardFeeYear {
  const by = new Map<string, FeeLine>();
  let missing = 0;
  for (const o of orders || []) {
    // What a marketplace kept is its own line in the books (cardFeeRows), never a card fee.
    if (!counts(o) || isMarketplaceOrder(o)) continue;
    if (!orderDay(o.paidAt || o.createdAt).startsWith(`${year}-`)) continue;
    const fee = o.fee == null ? NaN : Number(o.fee);
    if (!Number.isFinite(fee)) { if (o.stripePaymentIntentId || o.stripeCheckoutSessionId) missing += 1; continue; }
    const currency = currencyOf(o);
    const line = by.get(currency) || { currency, feeMinor: 0, platformMinor: 0, orders: 0 };
    line.feeMinor += Math.round(fee);
    line.platformMinor += Math.round(Number(o.platformFee) || 0);
    line.orders += 1;
    by.set(currency, line);
  }
  return { lines: [...by.values()].sort((a, b) => a.currency.localeCompare(b.currency)), missing };
}

/** The id the old "Log as expense" button gave one year's fees in one currency (`withCardFees` sets those aside). */
export const cardFeeExpenseId = (year: string, currency: string) =>
  Number(`9${year}${[...currency].map((c) => String(c.charCodeAt(0) - 55).padStart(2, "0")).join("")}`);

/**
 * The card fees as cost lines of the books, one per month and currency, so profit always has them and nobody has to log
 * them (round two, 24 December 2026). They are worked out from the orders each time and never saved: moneyRecords.ts puts
 * them on the records and `withCardFees` lays them over the Tax centre's own costs. Dated the month's last order.
 */
export function cardFeeRows(orders: Row[]): Row[] {
  const by = new Map<string, { month: string; currency: string; day: string; minor: number; orders: number; place: string; name: string }>();
  for (const o of orders || []) {
    if (!counts(o) || o.fee == null || !Number.isFinite(Number(o.fee)) || !Number(o.fee)) continue;
    const day = orderDay(o.paidAt || o.createdAt);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
    const currency = currencyOf(o), place = isMarketplaceOrder(o) ? String(o.marketplace.place).replace(/[^a-z]/g, "") : "", key = `${day.slice(0, 7)}-${currency}${place ? `-${place}` : ""}`;
    const line = by.get(key) || { month: day.slice(0, 7), currency, day, minor: 0, orders: 0, place, name: soldOn(o) };
    line.minor += Math.round(Number(o.fee)); line.orders += 1;
    if (day > line.day) line.day = day;
    by.set(key, line);
  }
  return [...by.values()].filter((l) => l.minor !== 0).sort((a, b) => a.day.localeCompare(b.day)).map((l) => ({
    id: `card-fees-${l.month}-${l.currency}${l.place ? `-${l.place}` : ""}`, desc: `${l.place ? `${l.name} fees` : "Card fees"}, ${l.orders} ${l.place ? "" : "website "}order${l.orders === 1 ? "" : "s"}`, cat: "Sales Processing Fees", date: l.day,
    amount: l.minor / 100, origAmount: l.minor / 100, currency: l.currency, origCurrency: l.currency, ref: "", receiptExempt: true, auto: "cardFees", ...(l.place ? { place: l.place } : {}),
  }));
}

/** A cost line the books worked out by themselves: it can't be edited, and it never needs a receipt. */
export const isAutoLine = (line: { itemId?: unknown; id?: unknown }) => /^card-fees-\d{4}-\d{2}-/.test(String(line.itemId ?? line.id ?? ""));

/**
 * The Tax centre as the books read it: the owner's costs plus the card fees above. A yearly "Card processing fees" cost
 * logged with the old button steps aside in a year these lines cover, so no fee counts twice. A copy; the record that is
 * saved never changes. `value` turns an amount into the books' currency at its day's rate (null when there is none yet).
 */
export function withCardFees(taxCenter: Row, rows: Row[] | undefined, value: (amount: number, currency: string, date: string) => number | null): Row {
  if (!rows?.length) return taxCenter;
  const covered = new Set(rows.filter((r) => !r.place).map((r) => `${String(r.date).slice(0, 4)}-${r.currency}`));
  const old = new Set([...covered].map((k) => cardFeeExpenseId(k.slice(0, 4), k.slice(5))));
  const own = (Array.isArray(taxCenter.businessExpenses) ? taxCenter.businessExpenses : []).filter((e: Row) => !old.has(e?.id));
  const lines = rows.map((r) => { const base = value(r.amount, r.currency, r.date); return base === null ? { ...r, baseAmount: null, fxMissing: true } : { ...r, baseAmount: base }; });
  return { ...taxCenter, businessExpenses: [...own, ...lines] };
}
