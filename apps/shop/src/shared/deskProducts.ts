// The products a shop can sell at the bookings desk (Check out), and their sales tax. One copy for the dialog
// (admin/BookingCheckoutDialog.tsx) and the server (functions/bookings.js `deskCheckout`), so the total on the screen is
// the total the server asks for. Pure.
import { bundleComponents, isGiftCardProduct, saleActive, variantSalePrice } from "./promotions";
import { isMade, productKind } from "./productOptions";
import { soldAmount } from "./soldByAmount";
import { stillComingSoon } from "./launchDay";
import { isPhysicalItem } from "./localFulfillment";
import { chargesTax, productTaxGroup, taxPartsByKind, type KindRate } from "./taxByKind";
import { taxBookName, taxLinesFor, type TaxLine, type TaxRateLike } from "./taxBooks";
import { taxWhyLines, type TaxWhy } from "./taxShipping";

export type DeskProduct = {
  /** The product, and the size or edition when it has them: "tee|m". */
  key: string;
  bookId: string;
  variantId: string | null;
  title: string;
  variantName: string;
  priceMinor: number;
  /** Pieces left, or null when the shop doesn't count them (or sells on when they run out). */
  stock: number | null;
  kind: string;
  taxGroup: string;
  taxed: boolean;
};

export const deskKey = (bookId: string, variantId?: string | null): string => `${bookId}|${variantId || ""}`;
const whole = (value: unknown): number => Math.max(0, Math.floor(Number(value) || 0));
const minor = (price: unknown): number => (price === "" || price == null || !Number.isFinite(Number(price)) ? 0 : Math.max(0, Math.round(Number(price) * 100)));

/** A download by its switch or its format, read as at checkout: the size's own format, a name that says one, then the product's. */
function isDownload(book: any, variant: any): boolean {
  const named = /digital|ebook|e-book|epub|pdf|audiobook|paperback|hardcover|hardback|softcover/i.test(String(variant?.name || ""));
  const own = variant || book;
  return !isPhysicalItem({ digital: own.digital === true || own.isDigital === true, format: variant?.format || (named ? variant.name : book.format) || "" });
}

/**
 * One row for each thing that can be handed over at the desk, A to Z: published products with a price, one row a size.
 * Not here: drafts and archived ones, examples, Coming soon, downloads and gift cards (they are emailed), box sets, and
 * what is cut to a length or weight. Prices follow a sale that is on, like the shop's own.
 */
export function deskProducts(books: readonly any[], now: Date = new Date()): DeskProduct[] {
  const rows: DeskProduct[] = [];
  for (const book of books) {
    if (!book?.id || !book.title || (book.status && book.status !== "published") || book.isExample === true) continue;
    if (stillComingSoon(book, now.getTime()) || Date.parse(String(book.scheduleDate || "")) > now.getTime()) continue;
    if (isGiftCardProduct(book) || bundleComponents(book).length || soldAmount(book)) continue;
    const variants: any[] = Array.isArray(book.variants) ? book.variants.filter((v: any) => v?.id) : [];
    const counted = book.trackInventory === true && book.allowBackorder !== true;
    const add = (variant: any) => {
      if ((variant && !isMade(variant)) || isDownload(book, variant)) return;
      const priceMinor = minor(variant ? variantSalePrice(book, variant, now) ?? variant.price : saleActive(book, now) ? book.salePrice : book.retailPrice);
      if (!priceMinor) return;
      rows.push({
        key: deskKey(book.id, variant?.id), bookId: book.id, variantId: variant?.id || null,
        title: String(book.title), variantName: String(variant?.name || ""), priceMinor,
        stock: counted ? whole(variant ? variant.stockLevel ?? variant.stock : book.stockLevel) : null,
        kind: productKind(book), taxGroup: productTaxGroup(book), taxed: chargesTax(book),
      });
    };
    if (variants.length) variants.forEach(add);
    else add(null);
  }
  return rows.sort((a, b) => a.title.localeCompare(b.title));
}

/** The shop's tax rates and where the shop is: a product sold at the desk is taxed there. */
export type DeskRate = KindRate & TaxRateLike;
export type DeskTaxPlace<R extends DeskRate = DeskRate> = { rates: R[]; country?: string; state?: string } | null;
export type DeskProductTax = { taxMinor: number; taxLines: TaxLine[]; taxWhy: TaxWhy[] };

/**
 * The sales tax on products sold at the desk, added on top of their prices and worked out after their part of the
 * discount, each at its kind's own rate as at checkout. `match` picks the rate for a place.
 */
export function deskProductTax<R extends DeskRate>(
  lines: readonly { product: Pick<DeskProduct, "priceMinor" | "kind" | "taxGroup" | "taxed">; quantity: number }[],
  discountMinor: number,
  place: DeskTaxPlace<R>,
  match: (rates: R[], country: any, state: any) => R | null,
): DeskProductTax {
  const none = { taxMinor: 0, taxLines: [], taxWhy: [] };
  const full = lines.reduce((sum, l) => sum + l.product.priceMinor * l.quantity, 0);
  if (!place || !full) return none;
  const left = Math.max(0, full - discountMinor) / full;
  const taxed = lines.filter((l) => l.product.taxed).map((l) => ({ kind: l.product.kind, group: l.product.taxGroup, value: l.product.priceMinor * l.quantity * left }));
  const amount = taxed.reduce((sum, l) => sum + l.value, 0) / 100;
  if (!(amount > 0)) return none;
  const parts = taxPartsByKind(taxed, amount, place.rates, (rates) => match(rates, place.country, place.state));
  const taxLines = taxLinesFor(parts);
  return { taxMinor: taxLines.reduce((sum, l) => sum + l.cents, 0), taxLines, taxWhy: taxWhyLines(parts, [], taxBookName) };
}
