// What each card of the link page shows right now, worked out from the shop's own products and services (pure). The owner's
// card only says which things; names, photos, prices, stock and free times always come from the shop, so an old card can't
// show an old price or lead to a page that is gone.
import { choicePhoto } from "../../../shared/productOptions";
import { FIRST_SERVICES, NEWEST_PRODUCTS, type LinkCard } from "../../../shared/linkPage";
import { productHref, productSlugOf } from "../../lib/productHref";
import { displayPrice, editionPrices } from "./displayPrice";
import { isLiveBook } from "./liveBook";
import { notForSale } from "./comingSoon";
import { smallPhotoUrl } from "./photoSources";
import { isGiftCardProduct } from "./promotions";
import type { BookingServiceView } from "./bookTimeRules";

export type ProductNow = { id: string; title: string; href: string; photo: any; price: number; from: boolean; left: number | null; soldOut: boolean; soon: boolean };

/** A product as the page shows it. `left` is only a number once stock is low (the shop's own low-stock line). */
export function productNow(book: any, lowAt = 5): ProductNow {
  const stock = Number(book.stockLevel ?? 999), soon = notForSale(book);
  return {
    id: book.id, title: String(book.title || ""), href: productHref(book.slug || book.id), photo: choicePhoto(book, null) ?? null,
    price: displayPrice(book), from: new Set(editionPrices(book)).size > 1, left: stock > 0 && stock !== 999 && stock <= lowAt ? stock : null, soldOut: !soon && stock <= 0, soon,
  };
}

/** The products card: the ones picked, in order, or the newest. Sold out, hidden and not-yet-on-sale products leave it, and
 *  the newest never repeat `above`, the product on the big card. */
export function cardProducts(card: Pick<LinkCard, "items">, books: any[], lowAt?: number, above?: string): ProductNow[] {
  const live = (books || []).filter((b) => b?.id && isLiveBook(b) && !isGiftCardProduct(b));
  const picked = card.items.length ? card.items.flatMap((id) => live.find((b) => b.id === id) ?? []) : live;
  const ready = picked.map((b) => productNow(b, lowAt)).filter((p) => !p.soldOut && !p.soon);
  return card.items.length ? ready : ready.filter((p) => p.id !== above).slice(0, NEWEST_PRODUCTS);
}

/** The services card: the ones picked, in order, or the first few. */
export function cardServices(card: Pick<LinkCard, "items">, services: BookingServiceView[]): BookingServiceView[] {
  return card.items.length ? card.items.flatMap((id) => services.find((s) => s.id === id) ?? []) : services.slice(0, FIRST_SERVICES);
}

/** The product a card's address opens: undefined = not a product's page, null = a product that is gone. */
export function linkedProduct(to: string, books: any[]): any | null | undefined {
  const slug = productSlugOf(to.split(/[?#]/)[0]);
  if (!slug) return undefined;
  return (books || []).find((b) => (b.slug === slug || b.id === slug) && isLiveBook(b)) ?? null;
}

/** The gift card product shoppers can buy, if the shop sells one. */
export const giftCardProduct = (books: any[]): any | null => (books || []).find((b) => isGiftCardProduct(b) && isLiveBook(b)) ?? null;

export const photoUrl = (photo: any, width: number): string => (typeof photo === "string" ? photo : smallPhotoUrl(photo, width));
