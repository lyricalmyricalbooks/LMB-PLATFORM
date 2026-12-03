// Limit per order (products round two, step 14): the most of one product, or of one size or colour, a shopper can buy
// in a single order. `maxPerOrder` on the product counts every size together; `maxPerOrder` on a size counts that size.
// The server refuses an order over either (functions/index.js priceOrder); the bag and the product page stop at it.

export type LimitLine = { id: string; variantId?: string | null; quantity: number };
export type LimitHit = { id: string; variantId: string | null; limit: number };

/** A whole number of 1 or more, else null (blank, 0 or nonsense means no limit). */
export function limitValue(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Math.floor(Number(value));
  return Number.isFinite(n) && n >= 1 ? n : null;
}

/** The product's own limit (all sizes together). */
export const productLimitOf = (book: any): number | null => limitValue(book?.maxPerOrder);

/** One size's own limit. */
export const sizeLimitOf = (variant: any): number | null => limitValue(variant?.maxPerOrder);

/**
 * The first limit the lines go over, or null. `bookOf(id)` gives the catalog product; lines for the same product
 * (other extras, other sizes) add up.
 */
export function orderLimitProblem(lines: LimitLine[], bookOf: (id: string) => any): LimitHit | null {
  const perProduct = new Map<string, number>();
  const perSize = new Map<string, number>();
  for (const line of lines) {
    const qty = Math.max(0, Math.floor(Number(line?.quantity) || 0));
    if (!line?.id || !qty) continue;
    perProduct.set(line.id, (perProduct.get(line.id) || 0) + qty);
    if (line.variantId) {
      const key = `${line.id}::${line.variantId}`;
      perSize.set(key, (perSize.get(key) || 0) + qty);
    }
  }
  for (const [key, qty] of perSize) {
    const [id, variantId] = key.split("::");
    const variant = (bookOf(id)?.variants || []).find((v: any) => v?.id === variantId);
    const limit = sizeLimitOf(variant);
    if (limit !== null && qty > limit) return { id, variantId, limit };
  }
  for (const [id, qty] of perProduct) {
    const limit = productLimitOf(bookOf(id));
    if (limit !== null && qty > limit) return { id, variantId: null, limit };
  }
  return null;
}

/**
 * How many more of this product (and size) fit under its limits, given copies already on other lines. Infinity when
 * nothing limits it. `others` are the bag's other lines (not the one being changed).
 */
export function limitRoom(others: LimitLine[], line: { id: string; variantId?: string | null; productLimit?: number | null; sizeLimit?: number | null }): number {
  let room = Infinity;
  const sameProduct = others.filter((o) => o?.id === line.id);
  if (line.productLimit) room = Math.min(room, line.productLimit - sameProduct.reduce((s, o) => s + (Number(o.quantity) || 0), 0));
  if (line.sizeLimit) {
    const sameSize = sameProduct.filter((o) => (o.variantId || null) === (line.variantId || null));
    room = Math.min(room, line.sizeLimit - sameSize.reduce((s, o) => s + (Number(o.quantity) || 0), 0));
  }
  return Math.max(0, room);
}

/** The limit that applies to one line on its own: the smaller of its size's and its product's. */
export function lineLimitOf(book: any, variant?: any): number | null {
  const a = productLimitOf(book);
  const b = sizeLimitOf(variant);
  return a === null ? b : b === null ? a : Math.min(a, b);
}
