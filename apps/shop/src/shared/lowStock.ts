// Running low, size by size (products round two, step 16): one product may set its own low point (`lowStockAt`),
// else the shop's line (Inventory › "Low-stock at or below", default 5) applies. Each size or colour is checked on its
// own against it. The admin (catalog, Inventory, the editor, Alerts) and the server's 8am email use this rule.

/** A product's own low point: a whole number of 0 or more, else null (blank = the shop's line). */
export function ownLowPoint(book: any): number | null {
  const raw = book?.lowStockAt;
  if (raw === null || raw === undefined || raw === "") return null;
  const n = Math.floor(Number(raw));
  return Number.isFinite(n) && n >= 0 && n <= 100000 ? n : null;
}

/** The low point that applies to a product: its own, else the shop's line. */
export const lowLineFor = (book: any, shopLine: number): number => ownLowPoint(book) ?? shopLine;
