// The pieces of the shop page's "Products" part, in order (Studio, stage two of "change it from the inside", 22 December
// 2026): the page title, the category buttons, the filter and sort bar, the product cards and the Show more button, plus
// the owner's own short notes, fold-out notes and lines. The list is `shopPieces` on the `storefront` surface, so the shop
// page and every category page share it. No list = DEFAULT_SHOP_PIECES, which is exactly the page as it always was.
//
// Filters belong to what they filter: the filter bar, the cards and Show more always stay together in that order, and the
// title and the category buttons always come before them. Only notes and lines go below the products.
//
// Whether the category buttons, the filter bar and Show more show at all is still decided by their own older settings
// (showCategoryChips / showShopFilterBar, showCatalogControls, catalogPageSize), so there is one switch for each, not two.
// Pure and storefront-safe.

export type BuiltInShopPiece = "title" | "categories" | "filter" | "cards" | "more";
export type AddedShopPiece = "text" | "collapsible" | "divider";
export type ShopPieceType = BuiltInShopPiece | AddedShopPiece;
export type ShopPiece = { id: string; type: ShopPieceType; hidden?: boolean; settings?: Record<string, any> };

export const DEFAULT_SHOP_PIECES: ShopPiece[] = [
  { id: "title", type: "title" }, { id: "categories", type: "categories" }, { id: "filter", type: "filter" },
  { id: "cards", type: "cards" }, { id: "more", type: "more" },
];
/** Always together and always in this order. */
const TOGETHER: ShopPieceType[] = ["filter", "cards", "more"];
/** Always above the products. */
const ABOVE: ShopPieceType[] = ["title", "categories"];
const BUILT_IN = new Set<string>(DEFAULT_SHOP_PIECES.map(p => p.type));
const ADDED = new Set<string>(["text", "collapsible", "divider"]);

export const isBuiltInShopPiece = (type: string): type is BuiltInShopPiece => BUILT_IN.has(type);
export const MAX_SHOP_PIECES = 30;

/** Any list put into an order the page can have: see the note at the top. The very same list comes back when it is fine. */
export function orderShopPieces(list: ShopPiece[]): ShopPiece[] {
  const find = (type: ShopPieceType) => list.find(p => p.type === type) || DEFAULT_SHOP_PIECES.find(p => p.type === type)!;
  const at = list.findIndex(p => p.type === "cards");
  const cut = at < 0 ? list.length : at;
  const loose = (p: ShopPiece) => !TOGETHER.includes(p.type);
  const before = list.slice(0, cut).filter(loose);
  const after = list.slice(cut).filter(loose);
  // A title or the buttons dropped below the products land right above them; one missing from the list goes to its usual place.
  const late = after.filter(p => ABOVE.includes(p.type));
  let top = [...before, ...late];
  if (!top.some(p => p.type === "title")) top = [find("title"), ...top];
  if (!top.some(p => p.type === "categories")) {
    const i = top.findIndex(p => p.type === "title") + 1;
    top = [...top.slice(0, i), find("categories"), ...top.slice(i)];
  }
  const out = [...top, ...TOGETHER.map(find), ...after.filter(p => !ABOVE.includes(p.type))];
  return out.length === list.length && out.every((p, i) => p === list[i]) ? list : out;
}

/** The pieces to draw: unknown types and second copies dropped, every built-in piece present, only the title can be hidden here. */
export function shopPieces(design: any): ShopPiece[] {
  const saved = design?.shopPieces;
  if (!Array.isArray(saved) || !saved.length) return DEFAULT_SHOP_PIECES;
  const seen = new Set<string>();
  const out: ShopPiece[] = [];
  for (const raw of saved.slice(0, MAX_SHOP_PIECES)) {
    if (!raw || typeof raw !== "object" || !(BUILT_IN.has(raw.type) || ADDED.has(raw.type))) continue;
    if (BUILT_IN.has(raw.type)) { if (seen.has(raw.type)) continue; seen.add(raw.type); }
    const hides = raw.hidden && (raw.type === "title" || ADDED.has(raw.type));
    out.push({
      id: BUILT_IN.has(raw.type) ? raw.type : typeof raw.id === "string" && raw.id ? raw.id : `${raw.type}-${out.length}`, type: raw.type,
      ...(hides ? { hidden: true } : {}), ...(raw.settings && typeof raw.settings === "object" ? { settings: raw.settings } : {}),
    });
  }
  return orderShopPieces(out);
}
