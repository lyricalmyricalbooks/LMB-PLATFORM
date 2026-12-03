// Shared by storefront navigation and build-time SEO. Keep membership identical.
export const catName = (cat) => (typeof cat === "string" ? cat : cat?.name || "");

/** Names a category answers to: its current name plus anything it was renamed from. */
export function categoryNames(cat) {
  if (typeof cat === "string") return [cat];
  return [cat?.name, ...(Array.isArray(cat?.aliases) ? cat.aliases : [])].filter(Boolean);
}

const catId = (cat, index) => (typeof cat === "object" && cat?.id) || `cat-${index}`;

/** Category objects with stable ids (plain-string categories get `cat-<index>`, as everywhere else). */
export function normalizeCategories(cats) {
  return (cats || []).map((c, i) => (typeof c === "string" ? { id: `cat-${i}`, name: c, description: "", showInNav: true } : { ...c, id: catId(c, i) }));
}

/** The parent id of a category, only when that parent exists and is itself top-level (one level deep). */
export function parentOf(cat, cats) {
  const list = normalizeCategories(cats);
  const rawParent = (c) => {
    const pid = typeof c === "object" ? c?.parentId : null;
    return pid && pid !== c?.id ? list.find((p) => p.id === pid) || null : null;
  };
  const parent = rawParent(cat);
  // A parent that itself points at an existing category isn't top-level (this also breaks cycles).
  return parent && !rawParent(parent) ? parent.id : null;
}

/** Sub-categories of `cat` (in list order). */
export function childCategories(cat, cats) {
  const id = typeof cat === "object" ? cat?.id : null;
  if (!id) return [];
  return normalizeCategories(cats).filter((c) => c.parentId === id && parentOf(c, cats) === id);
}

/**
 * True when a book is filed under the category by its current name or an earlier one.
 * Pass the full category list so a parent also matches books filed under its sub-categories.
 */
export function bookInCategory(book, cat, allCats = []) {
  // A collection (products round two, step 9) holds the products the owner put in it, nothing else.
  // A self-filling one (step 10) answers through `has`, which the shop page attaches from collectionRules.ts.
  if (cat && typeof cat === "object" && cat.collection) {
    if (cat.collection.rules) return typeof cat.collection.has === "function" && cat.collection.has(book);
    return !!book?.id && (cat.collection.productIds || []).includes(book.id);
  }
  const names = categoryNames(cat);
  if (names.includes("PUBLICATIONS")) return true;
  const tags = [...(book?.categories || []), ...(book?.genres || [])];
  if (tags.some((t) => names.includes(t))) return true;
  return childCategories(cat, allCats).some((c) => bookInCategory(book, c));
}


// ── Collections (products round two, step 9, 3 December 2026) ──
// Extra groups beside the categories ("Summer", "Gifts under $40", "Staff picks"), kept in settings/website.collections
// and written only by the admin's Collections page (adminApi.saveCollections). A product's category stays its main home;
// a collection is an extra page at /collections/<slug>, its products in the owner's order.

/** The address part for a name: the same rule as the category pages. */
export const slugOfName = (value) => String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

const text = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");

/** Every well-formed collection in a saved list, cleaned (no name or no id: left out). */
export function shopCollections(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const raw of list) {
    if (!raw || typeof raw !== "object") continue;
    const id = text(raw.id, 80), name = text(raw.name, 80);
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);
    const ids = Array.isArray(raw.productIds) ? raw.productIds.filter((x) => typeof x === "string" && x) : [];
    out.push({
      id, name,
      slug: slugOfName(raw.slug || name),
      description: text(raw.description, 2000),
      photoUrl: text(raw.photoUrl, 2000),
      seoTitle: text(raw.seoTitle, 120),
      seoDescription: text(raw.seoDescription, 320),
      productIds: [...new Set(ids)],
      hidden: raw.hidden === true,
      // Self-filling rules (step 10), checked by collectionRules.ts cleanRules; null for a hand-picked collection.
      rules: raw.rules && typeof raw.rules === "object" && Array.isArray(raw.rules.conditions) && raw.rules.conditions.length ? raw.rules : null,
    });
  }
  return out;
}

/** A collection in the shape the shop page draws a category in (heading, picture, description, its products). */
export function collectionAsCategory(col) {
  return {
    id: `collection-${col.id}`, name: col.name, description: col.description || "", imageUrl: col.photoUrl || "",
    showInNav: false, seoTitle: col.seoTitle || "", seoDescription: col.seoDescription || "",
    collection: { id: col.id, productIds: col.productIds || [], rules: col.rules || null },
  };
}

/** The shown collection a /collections/<slug> address opens, or null. */
export function collectionForSlug(slug, list) {
  if (!slug) return null;
  return shopCollections(list).find((c) => !c.hidden && c.slug === slug) || null;
}

/** The books of a collection that are in the list, in the collection's order. */
export function inCollectionOrder(books, col) {
  const at = new Map((col?.productIds || []).map((id, i) => [id, i]));
  return (books || []).filter((b) => at.has(b?.id)).sort((a, b) => at.get(a.id) - at.get(b.id));
}
