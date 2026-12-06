// Collections (products round two, step 9, 3 December 2026): extra groups of products beside the categories, such as
// "Summer", "Gifts under $40" or "Staff picks". A product's category stays its main home (its address and breadcrumb);
// a collection is an extra page at /collections/<slug> holding the products the owner put in it, in their order.
// Saved in settings/website.collections (adminApi.saveCollections, the only writer). Pure.
import { normalizeCategories, shopCollections, slugOfName, type ShopCollection } from "../features/site/categoryMembership.mjs";

export type { ShopCollection };
export { shopCollections };

/** Addresses a collection can never take: the "everything" page. */
const RESERVED = new Set(["all"]);

/** The addresses already taken by categories (their names and old names) and the other collections. */
export function takenSlugs(list: ShopCollection[], categories: unknown[], exceptId?: string): Set<string> {
  const taken = new Set<string>(RESERVED);
  for (const c of normalizeCategories(categories as any[])) {
    for (const n of [c.name, ...(Array.isArray(c.aliases) ? c.aliases : [])]) if (n) taken.add(slugOfName(n));
  }
  for (const c of list) if (c.id !== exceptId) taken.add(c.slug);
  return taken;
}

/** A free address from a name: "summer", then "summer-2", "summer-3"… */
export function freeSlug(name: string, taken: Set<string>): string {
  const base = slugOfName(name) || "collection";
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
}

/** What is wrong with a collection before it can be saved, in plain words; "" when it's fine. */
export function collectionProblem(col: Pick<ShopCollection, "id" | "name" | "slug">, list: ShopCollection[], categories: unknown[]): string {
  if (!col.name.trim()) return "Give the collection a name.";
  const slug = slugOfName(col.slug || col.name);
  if (!slug) return "Use at least one letter or number in the web address.";
  if (RESERVED.has(slug)) return "That web address is your page of everything. Pick another.";
  const categoryHas = normalizeCategories(categories as any[]).some((c) => [c.name, ...(c.aliases || [])].some((n) => n && slugOfName(n) === slug));
  if (categoryHas) return "A category already uses that web address. Pick another name or address.";
  if (list.some((c) => c.id !== col.id && c.slug === slug)) return "Another collection already uses that web address.";
  return "";
}

/** A new, empty collection with a free address. */
export function newCollection(name: string, list: ShopCollection[], categories: unknown[], id: string): ShopCollection {
  const clean = name.trim().slice(0, 80);
  return {
    id, name: clean, slug: freeSlug(clean, takenSlugs(list, categories)), description: "", photoUrl: "",
    seoTitle: "", seoDescription: "", productIds: [], hidden: false, rules: null,
  };
}

/** Moves one entry of a list from one place to another (drag to order, or the up and down buttons). */
export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || from >= items.length) return items;
  const next = [...items];
  const [it] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(to, next.length)), 0, it);
  return next;
}

/** The collections a product is in, in the list's order. */
export const collectionsOfProduct = (list: ShopCollection[], productId: string) => list.filter((c) => c.productIds.includes(productId));

/**
 * Puts a product in exactly the collections `ids` (the product editor's picker): added at the end of a new one,
 * taken out of the rest, its place kept in the ones it stays in.
 */
export function setProductCollections(list: ShopCollection[], productId: string, ids: string[]): ShopCollection[] {
  const want = new Set(ids);
  return list.map((c) => {
    const has = c.productIds.includes(productId);
    if (want.has(c.id) === has) return c;
    return { ...c, productIds: has ? c.productIds.filter((p) => p !== productId) : [...c.productIds, productId] };
  });
}

/** Adds products to one collection (the bulk bar's "Add to collection"); the ones already in it stay where they are. */
export function addToCollection(list: ShopCollection[], collectionId: string, productIds: string[]): { list: ShopCollection[]; added: number } {
  let added = 0;
  const next = list.map((c) => {
    if (c.id !== collectionId) return c;
    const fresh = [...new Set(productIds)].filter((p) => p && !c.productIds.includes(p));
    added = fresh.length;
    return fresh.length ? { ...c, productIds: [...c.productIds, ...fresh] } : c;
  });
  return { list: next, added };
}

/** Drops products that no longer exist (a deleted product leaves no gap in a collection). */
export const withoutMissing = (col: ShopCollection, books: { id?: string }[]) => {
  const ids = new Set(books.map((b) => b.id));
  return col.productIds.filter((p) => ids.has(p));
};

/** "3 products" / "1 product" / "No products yet". */
export const productCount = (n: number, word = "product") => (n === 0 ? `No ${word}s yet` : `${n} ${word}${n === 1 ? "" : "s"}`);
