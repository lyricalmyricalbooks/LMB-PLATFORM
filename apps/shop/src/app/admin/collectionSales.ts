// Collections › what sells: how many of each product were bought in the last 90 days, the products no collection holds,
// and the orders a hand-picked shelf can be put in with one press. Pure and tested.
import { addDays, isRealPaidOrder, orderDay } from "./overview/overviewInsights";
import { today } from "./discountState";
import { bookSoldOut } from "../features/site/catalogFilters";
import { cleanRules, matchesRules } from "../features/site/collectionRules";
import type { ShopCollection } from "./collections";

/** Copies bought of each product, by product id, in the last `days` days. */
export function soldLately(orders: readonly any[], now: string = today(), days = 90): Map<string, number> {
  const from = addDays(now, -(days - 1));
  const sold = new Map<string, number>();
  for (const o of orders) {
    if (!isRealPaidOrder(o) || orderDay(o.createdAt) < from) continue;
    for (const i of o.items || []) {
      const id = i && !i.promoGift ? String(i.id ?? i.bookId ?? "") : "";
      if (id) sold.set(id, (sold.get(id) || 0) + Math.max(1, Number(i.quantity) || 1));
    }
  }
  return sold;
}

/** The published products a shopper finds in a collection. */
export function shownIn(c: ShopCollection, books: readonly any[], categories: unknown[]): any[] {
  const rules = cleanRules(c.rules);
  const inIt = new Set(c.productIds);
  return books.filter((b) => b.status === "published" && (rules ? matchesRules(b, rules, categories) : inIt.has(b.id)));
}
export const soldFrom = (c: ShopCollection, books: readonly any[], categories: unknown[], sold: Map<string, number>) =>
  shownIn(c, books, categories).reduce((n, b) => n + (sold.get(b.id) || 0), 0);

/** Products on the website that no open collection holds, the ones that sell best first. */
export function inNoCollection(list: readonly ShopCollection[], books: readonly any[], categories: unknown[], sold: Map<string, number>): any[] {
  const held = new Set(list.filter((c) => !c.hidden).flatMap((c) => shownIn(c, books, categories).map((b) => b.id)));
  return books.filter((b) => b.status === "published" && !held.has(b.id)).sort((a, b) => (sold.get(b.id) || 0) - (sold.get(a.id) || 0));
}

export type ShelfOrder = "best" | "newest" | "soldOutLast";
const made = (b: any) => Date.parse(String(b?.publishedAt || b?.createdAt || "")) || 0;
/** The same products in another order; ties keep the owner's order. */
export function putInOrder(ids: readonly string[], by: ShelfOrder, books: readonly any[], sold: Map<string, number>): string[] {
  const book = new Map(books.map((b) => [b.id, b]));
  const rank = (id: string) => (by === "best" ? -(sold.get(id) || 0) : by === "newest" ? -made(book.get(id)) : bookSoldOut(book.get(id)) ? 1 : 0);
  return [...ids].sort((a, b) => rank(a) - rank(b));
}
