// "Any three for $60" on the shop (improvements plan item 41): which offers are on, what is on each shelf, and what the
// bag says about them. The rule itself is shared/pickSet.ts; checkout's server figure is the one charged.
import { discountableItems, pickAutomaticDiscount } from "./discountMath";
import { canBeInSet, inSetEdition, pickSets, setSize, setUnits } from "../../../shared/pickSet";
import { isLiveBook } from "../../../shared/liveBook";
import { lineLimitOf } from "../../../shared/orderLimit";
import { backorderable, catalogUnitPrice } from "../../CartContext";
import { notForSale } from "./comingSoon";
import { isGiftCardProduct } from "./promotions";

export type SetEdition = { variant: any | null; price: number; most: number };
export type ShelfItem = { book: any; editions: SetEdition[] };

/** The set offers any shopper can use, as the server lists them (`automaticDiscounts`). */
export const liveSets = (offers: any[] | null | undefined): any[] =>
  (offers || []).filter((o) => o?.type === "set" && !o.restricted && Number(o.value) > 0);

// The product page's own reading (BookDetail), so the shelf and the page never disagree.
const stockOf = (book: any, variant: any): number =>
  backorderable(book, variant) ? Infinity : Number(variant ? (variant.stockLevel ?? variant.stock ?? 0) : (book.stockLevel ?? 999)) || 0;

/** What is on the shelf right now, in the owner's order. Sold out, unreleased and hidden products leave it by themselves. */
export function setShelf(offer: any, books: any[]): ShelfItem[] {
  const byId = new Map((books || []).map((b) => [b.id, b]));
  return ((offer?.selectedProducts || []) as string[]).flatMap((id) => {
    const book = byId.get(id);
    if (!book || !isLiveBook(book) || notForSale(book) || !canBeInSet(book)) return [];
    const variants: any[] = Array.isArray(book.variants) && book.variants.length ? book.variants.filter((v: any) => v?.notMade !== true) : [null];
    const editions = variants.flatMap((variant) => {
      if (variant && !inSetEdition(book, variant.id)) return [];
      const price = catalogUnitPrice(book, variant || undefined);
      const most = Math.min(stockOf(book, variant), lineLimitOf(book, variant) ?? Infinity);
      return Number.isFinite(price) && price > 0 && most > 0 ? [{ variant, price, most }] : [];
    });
    return editions.length ? [{ book, editions }] : [];
  });
}

/** How many sit side by side on a computer, so the last row is as full as it can be. */
export function shelfColumns(count: number): number {
  if (count <= 6) return Math.max(count, 4);
  return [6, 5, 4].reduce((best, n) => (((count - 1) % n) + 1) / n > (((count - 1) % best) + 1) / best ? n : best);
}

export type BagSet = { offer: any; saving: number; missing: number };

/** What the bag says about sets: the saving once a set is full, else the offer it is closest to filling. Null when neither. */
export function bagSet(offers: any[] | null, cart: any[], booksById: Map<string, any>): BagSet | null {
  const sets = liveSets(offers);
  if (!sets.length || !cart.length) return null;
  const books = Object.fromEntries(booksById);
  const lines = discountableItems(cart.map((line) => ({ ...line, giftCard: isGiftCardProduct(booksById.get(line.id)) })));
  // The same pick checkout makes, so a bigger offer elsewhere never shows this one's saving as well.
  const best = pickAutomaticDiscount((offers || []).filter((o) => !o.restricted), lines, books);
  if (best?.discount.type === "set") return { offer: best.discount, saving: best.amount, missing: 0 };
  if (best && !best.freeShipping) return null;
  const started = sets.flatMap((offer) => {
    const pick = pickSets(offer, setUnits(offer, lines, (id) => books[id]));
    return pick.missing > 0 && pick.missing < setSize(offer) ? [{ offer, saving: 0, missing: pick.missing }] : [];
  });
  return started.sort((a, b) => a.missing - b.missing)[0] || null;
}

/** The set offer this product is on the shelf of, for the line on its page. */
export const setFor = (offers: any[] | null, book: any): any | null =>
  (book && canBeInSet(book) && liveSets(offers).find((o) => (o.selectedProducts || []).includes(book.id))) || null;

/** A made-up offer from the shop's own products, so Studio can show the page before there is one. */
export function sampleSet(books: any[], title: string): any | null {
  const ids = (books || []).map((b) => b.id);
  const shelf = setShelf({ selectedProducts: ids }, books).slice(0, 6);
  if (!shelf.length) return null;
  const prices = shelf.map((s) => s.editions[0].price).sort((a, b) => a - b);
  const three = [0, 1, 2].reduce((sum, i) => sum + prices[Math.min(i, prices.length - 1)], 0);
  return { id: "sample-set", type: "set", title, buyQuantity: 3, value: Math.max(1, Math.floor(three * 0.88)), appliesTo: "products", selectedProducts: shelf.map((s) => s.book.id) };
}
