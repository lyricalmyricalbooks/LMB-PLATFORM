// The trade order page's plain rules, shared with checkout: which products a shop can order in bulk, and what a bag costs
// it. The prices themselves are src/shared/tradeRules.ts, the same rules the server charges by.
import { catalogUnitPrice, type CartItem } from "../../../CartContext";
import type { TradePrices } from "../../../lib/tradeSheet";
import { minSteps, soldAmount } from "../../../../shared/soldByAmount";
import { MAX_TRADE_QTY, cleanTradeRules, piecesByProduct, tradePriceSteps, tradeShort, tradeUnitPrice } from "../../../../shared/tradeRules";
import { notForSale } from "../comingSoon";
import { lineIsDigital } from "../digitalLine";
import { isLiveBook } from "../liveBook";
import { paysWhatTheyWant } from "../../../../shared/payWhatYouWant";
import { addOnSelection, isGiftCardProduct } from "../promotions";
import { choicePhoto } from "../../../../shared/productOptions";

export type TradeRow = {
  key: string; id: string; variantId?: string; title: string; variantName: string; book: any; variant?: any; photo?: any;
  /** What anyone pays now, and the trade price at each step. */
  shopPrice: number; steps: { minQty: number; price: number }[]; soldOut: boolean;
};

const round2 = (n: number) => Math.round(n * 100) / 100;
export const rowKey = (id: string, variantId?: string | null) => `${id}|${variantId || ""}`;

/** Nothing to choose first: an extra that must be filled in is bought on the product's own page. */
function plain(book: any): boolean {
  try { addOnSelection(book, []); return true; } catch { return false; }
}

/** One row per size of every product a shop can order in bulk, in the shop's own order. */
export function tradeRows(books: any[], prices: TradePrices): TradeRow[] {
  const rules = cleanTradeRules(prices), rows: TradeRow[] = [];
  for (const book of books || []) {
    if (!isLiveBook(book) || notForSale(book) || isGiftCardProduct(book) || !plain(book)) continue;
    const variants = (Array.isArray(book.variants) ? book.variants : []).filter((v: any) => v && v.notMade !== true);
    for (const variant of variants.length ? variants : [undefined]) {
      const shopPrice = catalogUnitPrice(book, variant);
      if (!(shopPrice > 0) || paysWhatTheyWant(book, variant) || lineIsDigital({ id: book.id, variantId: variant?.id }, book)) continue;
      const stock = Number(variant ? (variant.stock ?? variant.stockLevel) : book.stockLevel);
      rows.push({
        key: rowKey(book.id, variant?.id), id: book.id, variantId: variant?.id, title: String(book.title || ""), variantName: String(variant?.name || ""), book, variant,
        photo: choicePhoto(book, variant) || book.photos?.[0], shopPrice,
        steps: tradePriceSteps({ book, variant, own: prices.own[book.id] || 0, basePrice: shopPrice }, rules),
        soldOut: book.trackInventory === true && book.allowBackorder !== true && Number.isFinite(stock) && stock < Math.max(1, minSteps(soldAmount(book) || null)),
      });
    }
  }
  return rows;
}

/** The step a row is on when the order holds `pieces` of its product (0 = none yet, so no step is lit). */
export const stepAt = (row: TradeRow, pieces: number): number => (pieces > 0 ? row.steps.reduce((on, step, n) => (pieces >= step.minQty ? n : on), 0) : -1);

export type TradeSum = { cart: CartItem[]; pieces: Map<string, number>; count: number; goods: number; saved: number; short: number };

/**
 * The bag at the shop's trade prices, as the server will price it. `goods` is what counts towards the smallest order
 * (gift cards don't); `saved` is what buying more of one thing took off.
 */
export function tradeSum(cart: CartItem[], bookOf: (id: string) => any, prices: TradePrices): TradeSum {
  const rules = cleanTradeRules(prices), pieces = piecesByProduct(cart);
  let goods = 0, saved = 0, count = 0;
  const lines = cart.map((item) => {
    const book = bookOf(item.id);
    if (item.giftCard) return item;
    count += item.amount ? 1 : item.quantity;
    const variant = item.variantId ? (book?.variants || []).find((v: any) => v.id === item.variantId) : undefined;
    const extras = (item.addOns || []).reduce((sum, a) => sum + a.price, 0), basePrice = item.price - extras;
    const line = { book, variant, own: prices.own[item.id] || 0, basePrice };
    const now = !book || item.repeat ? null : tradeUnitPrice({ ...line, quantity: pieces.get(item.id) || 1 }, rules);
    const price = now === null ? item.price : round2(now + extras);
    if (now !== null) saved += Math.max(0, (tradeUnitPrice({ ...line, quantity: 1 }, rules) ?? basePrice) - now) * item.quantity;
    goods += price * item.quantity;
    return price === item.price ? item : { ...item, price };
  });
  return { cart: lines, pieces, count, goods: round2(goods), saved: round2(saved), short: tradeShort(round2(goods), prices.minimum) };
}

export const MOST_ON_A_LINE = MAX_TRADE_QTY;
