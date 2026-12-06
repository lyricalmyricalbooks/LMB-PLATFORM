export type FreeShippingProgress = {
  enabled: boolean;
  qualified: boolean;
  remaining: number;
  percent: number;
};

/** Computes free-shipping threshold progress bar values (0..100%). */
export function freeShippingProgress(
  subtotal: number,
  threshold: number | null | undefined,
): FreeShippingProgress {
  const limit = Number(threshold);
  if (!Number.isFinite(limit) || limit <= 0) {
    return { enabled: false, qualified: false, remaining: 0, percent: 0 };
  }
  const sub = Math.max(0, Number(subtotal) || 0);
  const remaining = Math.max(0, Math.round((limit - sub) * 100) / 100);
  const percent = Math.min(100, Math.max(0, Math.round((sub / limit) * 1000) / 10));
  return {
    enabled: true,
    qualified: remaining <= 0,
    remaining,
    percent,
  };
}

export type CoPurchaseMap = Record<string, Record<string, number>>;

function inStockCandidate(book: any): boolean {
  if (!book || !book.id) return false;
  if (book.status && book.status !== "published") return false;
  if (Array.isArray(book.variants) && book.variants.length > 0) {
    return book.variants.some((v: any) => v && (v.stock === undefined || v.stock === null || Number(v.stock) > 0 || v.backorder === true));
  }
  return book.stock === undefined || book.stock === null || Number(book.stock) > 0 || book.backorder === true;
}

/**
 * Ranks in-stock catalog items frequently bought together with `targetBookId`,
 * breaking ties by shared author/category and id.
 */
export function frequentlyBoughtTogether<T extends { id: string; categories?: string[]; authorName?: string; subtitle?: string }>(
  targetBookId: string,
  catalog: T[],
  coPurchaseCounts: CoPurchaseMap = {},
  limit = 3,
): T[] {
  const target = catalog.find((b) => b.id === targetBookId);
  const targetCats = new Set(target?.categories || []);
  const targetAuthor = String(target?.subtitle || target?.authorName || "").trim().toLowerCase();
  const counts = coPurchaseCounts[targetBookId] || {};

  return catalog
    .filter((b) => b.id !== targetBookId && inStockCandidate(b))
    .map((b) => {
      const co = Number(counts[b.id] || 0);
      const sharedCat = (b.categories || []).some((c) => targetCats.has(c)) ? 1 : 0;
      const author = String(b.subtitle || b.authorName || "").trim().toLowerCase();
      const sameAuthor = targetAuthor && author && author === targetAuthor ? 1 : 0;
      return { book: b, score: co * 100 + sameAuthor * 10 + sharedCat };
    })
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.book.id.localeCompare(b.book.id)))
    .slice(0, Math.max(0, limit))
    .map((x) => x.book);
}

/**
 * Picks in-stock upsell items not already in `cartItems`.
 * When the shopper is below `freeShipThreshold`, items that efficiently bridge `remaining` receive a ranking boost.
 */
export function cartUpsellPicks<T extends { id: string; price?: number; categories?: string[] }>(
  cartItems: Array<{ id: string }>,
  catalog: T[],
  coPurchaseCounts: CoPurchaseMap = {},
  freeShipRemaining = 0,
  limit = 3,
): T[] {
  const inCart = new Set((cartItems || []).map((i) => i.id));
  const rem = Math.max(0, Number(freeShipRemaining) || 0);

  return catalog
    .filter((b) => !inCart.has(b.id) && inStockCandidate(b))
    .map((b) => {
      let coScore = 0;
      for (const cid of inCart) {
        coScore += Number(coPurchaseCounts[cid]?.[b.id] || 0);
      }
      const price = Math.max(0, Number(b.price) || 0);
      const thresholdBoost = rem > 0 && price > 0 ? (price >= rem && price <= rem * 2 ? 50 : price < rem ? 20 : 0) : 0;
      return { book: b, score: coScore * 100 + thresholdBoost };
    })
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.book.id.localeCompare(b.book.id)))
    .slice(0, Math.max(0, limit))
    .map((x) => x.book);
}
