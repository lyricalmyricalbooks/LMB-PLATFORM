// Wholesale rules (Customers › Trade accounts): what a shop that resells your products pays, and the smallest order it
// may place. Shared by the admin, the trade order page, checkout and the server's price builder, so all four agree.
// Pure: no Firebase, no DOM, no network. Compiled to functions/shared/tradeRules.js via `pnpm run build:shared`.
//
// A product with its own trade price (books/{id}/private/admin wholesalePrice) always pays that, whatever the amount:
// the owner set it for a reason. Every other product pays the shop-wide saving, which grows with how many are bought.
import { soldAmount } from "./soldByAmount";

export type TradeStep = { minQty: number; percentOff: number };
export type TradeRules = {
  /** Off the normal price from the first piece; 0 = only products with their own trade price cost less. */
  percentOff: number;
  /** More off from this many of one product, all its sizes together. Smallest amount first. */
  steps: TradeStep[];
  /** The smallest order in the shop's money, products only: the first time, then every time after. 0 = none. */
  minFirst: number;
  minNext: number;
  /** Shops can ask for a trade account from the website. */
  asks: boolean;
};

export const MAX_TRADE_PERCENT = 90;
export const MAX_TRADE_STEPS = 2;
/** One line holds at most this many (the server's own cap), so a step above it could never be reached. */
export const MAX_TRADE_QTY = 99;
export const MAX_TRADE_MINIMUM = 100_000;
export const MAX_PO_LENGTH = 40;

const whole = (v: unknown, most: number): number => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? Math.min(n, most) : 0; };
const cents = (v: unknown): number => { const n = Math.round(Number(v) * 100) / 100; return Number.isFinite(n) && n > 0 ? Math.min(n, MAX_TRADE_MINIMUM) : 0; };
const round2 = (n: number) => Math.round(n * 100) / 100;

/** The saved rules, tidied. A step that doesn't save more than the one before it is dropped. */
export function cleanTradeRules(raw: any): TradeRules {
  const percentOff = whole(raw?.percentOff, MAX_TRADE_PERCENT);
  const steps: TradeStep[] = [];
  const asked: TradeStep[] = (Array.isArray(raw?.steps) ? raw.steps : [])
    .map((s: any) => ({ minQty: whole(s?.minQty, MAX_TRADE_QTY), percentOff: whole(s?.percentOff, MAX_TRADE_PERCENT) }))
    .sort((a: TradeStep, b: TradeStep) => a.minQty - b.minQty);
  for (const step of asked) {
    const before = steps[steps.length - 1] || { minQty: 1, percentOff };
    if (step.minQty > before.minQty && step.percentOff > before.percentOff && steps.length < MAX_TRADE_STEPS) steps.push(step);
  }
  return { percentOff, steps, minFirst: cents(raw?.minFirst), minNext: cents(raw?.minNext), asks: raw?.asks === true };
}

/** Every price a shop can get, the first piece first: [{ minQty: 1, percentOff: 40 }, { minQty: 12, … }]. */
export const tradeLadder = (rules: TradeRules): TradeStep[] =>
  [...(rules.percentOff > 0 || rules.steps.length ? [{ minQty: 1, percentOff: rules.percentOff }] : []), ...rules.steps];

const percentAt = (rules: TradeRules, quantity: number): number =>
  rules.steps.reduce((percent, step) => (quantity >= step.minQty ? step.percentOff : percent), rules.percentOff);

/** The price before any sale: the size's own, else the product's. */
const regularPrice = (book: any, variant: any): number => Number(variant ? variant.price : book?.retailPrice);

type Priced = { book: any; variant?: any; /** The product's own trade price, 0 for none. */ own?: number; /** What anyone pays now. */ basePrice: number };

/**
 * What one costs a trade account, or null when that isn't lower than what anyone pays now. `quantity` counts every size of
 * the product in the order. A size pays the product's own trade share of its own price, as on the printed line sheet.
 */
export function tradeUnitPrice({ book, variant, own = 0, basePrice, quantity }: Priced & { quantity: number }, rules: TradeRules): number | null {
  const now = Number(basePrice), regular = regularPrice(book, variant);
  if (!Number.isFinite(now) || !(regular > 0)) return null;
  const retail = Number(book?.retailPrice);
  let price: number;
  if (Number(own) > 0 && retail > 0) price = variant ? round2(now * (Number(own) / retail)) : Number(own);
  else {
    // Sold by the metre or the gram: the quantity counts small steps, so only the everyday saving applies.
    const percent = percentAt(rules, soldAmount(book) ? 1 : quantity);
    if (!percent) return null;
    price = round2(regular * (1 - percent / 100));
  }
  return price > 0 && price < now ? price : null;
}

/** The prices to show beside a product: one entry per step that really costs less than the step before it. */
export function tradePriceSteps(line: Priced, rules: TradeRules): { minQty: number; price: number }[] {
  const out: { minQty: number; price: number }[] = [];
  for (const minQty of [1, ...rules.steps.map((s) => s.minQty)]) {
    const price = tradeUnitPrice({ ...line, quantity: minQty }, rules) ?? line.basePrice;
    if (!out.length || price < out[out.length - 1].price) out.push({ minQty, price });
  }
  return out;
}

/** The smallest order this shop may place now. */
export const tradeMinimum = (rules: TradeRules, first: boolean): number => (first ? rules.minFirst : rules.minNext);

/** How much more is needed to reach the smallest order; 0 when it is reached. */
export const tradeShort = (goods: number, minimum: number): number => Math.max(0, round2(minimum - goods));

/** An order that means this shop has bought before: paid or on terms, and not called off. */
export const countsAsTradeOrder = (order: any): boolean =>
  Boolean(order) && order.isTest !== true && order.status !== "cancelled" && ["paid", "partially_refunded"].includes(String(order.paymentStatus || ""));

/** How many of each product are in the order, all sizes together. */
export function piecesByProduct(items: any[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const item of Array.isArray(items) ? items : []) {
    if (!item || typeof item.id !== "string" || item.promoGift === true) continue;
    out.set(item.id, (out.get(item.id) || 0) + Math.max(1, Math.min(MAX_TRADE_QTY, Math.floor(Number(item.quantity) || 1))));
  }
  return out;
}

/** The number a shop gives its own order, on one line. */
export const cleanPoNumber = (value: unknown): string =>
  (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, MAX_PO_LENGTH) : "");
