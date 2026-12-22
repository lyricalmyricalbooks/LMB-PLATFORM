// Style › Checkout › One more thing on the thank-you page (off by default). The product offered is the owner's own
// pick: the first "Goes well with" choice of what was just bought that can still be added to the order.
import { paysWhatTheyWant } from "../../../shared/payWhatYouWant";
import { addableBooks, canAddToOrder } from "./AddToOrderBox";

function soldOut(book: any, variant?: any): boolean {
  const stock = variant ? variant.stock : book.stock;
  return book.trackInventory !== false && stock !== undefined && stock !== null && stock !== "" && Number(stock) <= 0;
}

/** The product to offer after this order, or null. `preview` is the Studio's sample order, which has no related picks. */
export function thanksOfferBook(order: any, books: any[], preview = false): any | null {
  if (!preview && !canAddToOrder(order)) return null;
  const items: any[] = order?.items || [];
  const bought = new Set(items.map((item) => String(item.id)));
  const addable = addableBooks(books, order).filter((b) => !bought.has(String(b.id)) && !b.isPreorder && !b.preorder && !paysWhatTheyWant(b))
    .flatMap((b) => {
      const variants = Array.isArray(b.variants) ? b.variants.filter((v: any) => v && !soldOut(b, v)) : [];
      if (b.variants?.length) return variants.length ? [{ ...b, variants }] : [];
      return soldOut(b) ? [] : [b];
    });
  const picks = items.flatMap((item) => books.find((b) => b.id === item.id)?.relatedBookIds || []).map(String);
  const picked = picks.map((id) => addable.find((b) => String(b.id) === id)).find(Boolean);
  return picked || (preview ? addable[0] || null : null);
}
