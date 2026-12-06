/** Builds a lightweight single-page re-prerender/refresh task when one product, page, or post changes. */
function buildSinglePageRefreshTask({ shopId, kind, slug, updatedAt = new Date().toISOString() }) {
  const cleanShop = String(shopId || "").trim();
  const cleanKind = String(kind || "").trim();
  const cleanSlug = String(slug || "").trim();
  if (!cleanShop || !cleanKind || !cleanSlug) {
    throw new Error("shopId, kind, and slug are required for single-page refresh.");
  }
  const route = cleanKind === "home" ? "/" : `/${cleanKind}/${encodeURIComponent(cleanSlug)}`;
  return {
    shopId: cleanShop,
    kind: cleanKind,
    slug: cleanSlug,
    route,
    updatedAt,
  };
}

/**
 * Patches a single book/product entry inside cached `storefront-data.json` payload
 * so prices, stock, and titles stay immediately consistent with Merchant Center & frontDoor.
 */
function patchStorefrontDataEntry(catalogData, book) {
  const data = catalogData && typeof catalogData === "object" ? { ...catalogData } : {};
  const list = Array.isArray(data.books) ? [...data.books] : [];
  if (!book || !book.id) return { ...data, books: list };

  const idx = list.findIndex((b) => b && b.id === book.id);
  const summary = {
    ...(idx >= 0 ? list[idx] : {}),
    id: book.id,
    title: book.title,
    slug: book.slug,
    price: book.price ?? book.retailPrice,
    salePrice: book.salePrice,
    isOnSale: book.isOnSale === true,
    stock: book.stock,
    status: book.status || "published",
    updatedAt: book.updatedAt || new Date().toISOString(),
  };

  if (idx >= 0) {
    list[idx] = summary;
  } else {
    list.push(summary);
  }
  return { ...data, books: list };
}

module.exports = { buildSinglePageRefreshTask, patchStorefrontDataEntry };
