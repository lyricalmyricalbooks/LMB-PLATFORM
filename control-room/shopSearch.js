// The Shops list's search (code plan 9.3, tags 19.13), shared by the page (app.js) and its tests. Plain browser
// JavaScript with no imports, so the page can load it as it is.

/**
 * True when every word typed is found in the press's name, shop id, owner's name or email, a web address or one of its tags. A
 * test shop also answers to "book test shop" or "general test shop" (the Shops list and the find bar).
 */
export function shopMatches(shop, typed, tags = []) {
  const words = String(typed ?? "").trim().toLowerCase();
  if (!words) return true;
  const testWords = shop?.testShop === true ? (shop?.sells?.books === false ? "general test shop" : "book test shop") : "";
  const fields = [shop?.pressName, shop?.shopId, shop?.ownerName, shop?.ownerEmail, testWords, ...(shop?.addresses ?? []), ...(tags ?? [])].map((v) => String(v ?? "").toLowerCase());
  return fields.some((field) => field.includes(words)) || words.split(/\s+/).every((word) => fields.some((field) => field.includes(word)));
}

// A malformed bookmark must not stop the rest of the room from opening.
export function routeId(hash) {
  try { return decodeURIComponent(hash.slice(1)); } catch { return ""; }
}

export function shopRoute(hash, role, shops, loaded) {
  const id = routeId(hash);
  if (role !== "admin" || !id.startsWith("shop/")) return null;
  if (!loaded) return { waiting: true };
  const shopId = id.slice(5);
  return { shopId, shop: shops.find(s => s.shopId === shopId) ?? null };
}

export const MIN_NUMBER = 6;
/** The number as shops keep it: capitals, no "#" or spaces. "" when it can't be an order number. */
export function orderNumber(typed) {
  const number = String(typed ?? "").replace(/^\s*(?:order\s*)?#*\s*/i, "").replace(/\s+/g, "").toUpperCase();
  return /^[A-Z0-9-]{6,40}$/.test(number) && /\d/.test(number) ? number : "";
}
