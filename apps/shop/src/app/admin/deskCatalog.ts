// The products the bookings desk can add at Check out (BookingCheckoutDialog.tsx).
export type DeskProduct = {
  id: string;
  title: string;
  priceMinor: number;
  stock: number | null;
  taxable: boolean;
};

/** A to Z. An archived product (put away by the shop, or taken down by Colophon) is never offered, nor one without a price. */
export function deskCatalog(books: readonly any[]): DeskProduct[] {
  const rows: DeskProduct[] = [];
  for (const book of books) {
    if (book.active === false || book.archived === true || book.status === "archived") continue;
    const priceMinor = Math.max(0, Math.round(Number(book.price || 0) * 100));
    if (!book.title || priceMinor <= 0) continue;
    rows.push({
      id: book.id,
      title: String(book.title),
      priceMinor,
      stock: typeof book.stock === "number" ? book.stock : null,
      taxable: book.taxable !== false,
    });
  }
  return rows.sort((a, b) => a.title.localeCompare(b.title));
}
