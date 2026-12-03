// The bag's "Complete your collection" card shows one book a day: the same book for every shopper on a
// Toronto calendar day, a different one the next day. Pure, so it can be tested without a browser.
import { shopDayKey } from "../../lib/shopDay";

const DAY = 86_400_000;

/** Whole days since 1970 for a Toronto day key ("2026-10-21"). */
const dayNumber = (key: string) => Math.floor(Date.parse(`${key}T00:00:00Z`) / DAY);

/**
 * "Goes well with" for the bag (products round two, step 12): the products the owner picked on the bag's products
 * (`relatedBookIds`, in the bag's order), else the ones sharing a hand-picked collection with them. Ids only; the
 * caller keeps the ones that can be added now.
 */
export function bagGoesWellWith(bagIds: string[], bookOf: (id: string) => any, collections: { productIds?: string[]; rules?: unknown }[] = []): string[] {
  const inBag = new Set(bagIds);
  const picked = bagIds.flatMap((id) => (Array.isArray(bookOf(id)?.relatedBookIds) ? bookOf(id).relatedBookIds : []));
  const mates = collections
    .filter((c) => !c?.rules && Array.isArray(c?.productIds) && c.productIds.some((id) => inBag.has(id)))
    .flatMap((c) => c.productIds || []);
  return [...new Set([...picked, ...mates].map(String))].filter((id) => !inBag.has(id));
}

/**
 * Today's book from `candidates` (books that can be added right now). The bag's "goes well with" products
 * (`preferred`, from bagGoesWellWith) come first, then books sharing a category with the bag. Candidates are
 * ordered by id first, so the pick does not depend on the order the catalog happened to load in.
 */
export function dailyBagSuggestion<T extends { id: string; categories?: string[] }>(
  candidates: T[],
  bagCategories: Set<string>,
  now: number = Date.now(),
  preferred: string[] = [],
): T | undefined {
  const wanted = new Set(preferred);
  const goesWell = candidates.filter((b) => wanted.has(b.id));
  const related = candidates.filter((b) => b.categories?.some((cat) => bagCategories.has(cat)));
  const pool = (goesWell.length ? goesWell : related.length ? related : candidates).slice().sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (!pool.length) return undefined;
  const n = dayNumber(shopDayKey(now));
  return pool[((n % pool.length) + pool.length) % pool.length];
}
