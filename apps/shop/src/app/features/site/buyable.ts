import { catalogUnitPrice } from "../../CartContext";
import { comingSoonActive } from "./comingSoon";
import { bookAddOns } from "./promotions";

/**
 * The shopper has something to pick first (a size or colour, an extra, who a gift card is for), so a one-click "Add"
 * must send them to the product's page instead of picking for them.
 */
export function needsChoice(book: any): boolean {
  const made = (Array.isArray(book?.variants) ? book.variants : []).filter((v: any) => v?.notMade !== true);
  return made.length > 1 || book?.productType === "giftCard" || bookAddOns(book).length > 0;
}

/**
 * Which edition a one-click "Add" (wishlist, bag suggestion, bundle) should put
 * in the bag. A book with editions is bought as one of them — never as a bare
 * line at the book's own price — so pick the first edition in stock.
 * Mirrors the stock reading used by BookDetail and CartContext.
 */
export function quickAddChoice(book: any): { variant?: any; inStock: boolean; comingSoon?: boolean } {
  // Coming soon: shown, never added (the product page offers the "email me" signup instead).
  if (comingSoonActive(book)) return { inStock: false, comingSoon: true };
  const variants = (Array.isArray(book?.variants) ? book.variants : []).filter((v: any) => v?.notMade !== true);
  if (variants.length) {
    // In stock and with a price the server will charge (catalogUnitPrice refuses unpriced editions).
    const variant = variants.find((v: any) => (v?.stockLevel ?? v?.stock ?? 0) !== 0 && Number.isFinite(catalogUnitPrice(book, v)));
    return { variant, inStock: Boolean(variant) };
  }
  return { inStock: (book?.stockLevel ?? 999) !== 0 };
}
