// "Products" on the shop page in Studio (option A of the shop page designs, 22 December 2026): the title, the category
// buttons, the filter bar, the cards and Show more, as an owner sees them. The data is `shopPieces`
// (features/site/shopPieces.ts); this module gives the pieces plain names, says what each may do, and moves them. The
// buttons, the filter bar and Show more keep their one older switch each, so the eye here writes that. Pure.
import { MAX_SHOP_PIECES, isBuiltInShopPiece, orderShopPieces, shopPieces, type AddedShopPiece, type ShopPiece } from "../../features/site/shopPieces";
import { resolveMainDesign } from "../../features/site/surfaceDesign";
import { writeDesignValue } from "../../features/site/designModel";
import { catalogPageSize } from "../../features/site/catalogPaging";
import { showShopFilterBar } from "../../features/site/shopFilterBar";
import { shopPageLayout, type ShopPageLayout } from "../../features/site/cardTypography";
import type { PieceActions, PieceLock } from "./productPieces";

const NAMES: Record<string, string> = {
  title: "Page title", categories: "Category buttons", filter: "Filter and sort", cards: "Product cards", more: "Show more button",
  text: "Short note", collapsible: "Fold-out note", divider: "Line",
};
export const shopPieceName = (type: string): string => NAMES[type] || "Piece";
/** The PIECE_SETTINGS entry behind a piece ("shopTitle"); the whole part is "shopMain". */
export const shopSettingsId = (type: string | null | undefined): string => (type && isBuiltInShopPiece(type) ? `shop${type[0].toUpperCase()}${type.slice(1)}` : type || "shopMain");

/** The shop page's settings as shoppers get them. `category`: seen on a category page. */
export const shopLook = (design: any, category = false): any => resolveMainDesign(design, true, category);
export const shopPieceList = (design: any): ShopPiece[] => shopPieces(shopLook(design));
export const writeShopPieces = (design: any, next: ShopPiece[] | undefined): any => writeDesignValue(design, "shopPieces", next, { surface: "storefront" });
const pieceIn = (list: ShopPiece[], id: string) => list.find(p => p.id === id);

export const filterShown = (look: any): boolean => look?.showCatalogControls ?? look?.catalogLayoutStyle === "modern";
export function shopPieceHidden(look: any, piece: ShopPiece): boolean {
  if (piece.type === "categories") return !showShopFilterBar(look) && !look?.showCategoryChips;
  if (piece.type === "filter") return !filterShown(look);
  if (piece.type === "more") return catalogPageSize(look) === 0;
  return piece.type !== "cards" && Boolean(piece.hidden);
}

/** The filter bar, the cards and Show more travel as one: a filter stays with what it filters. */
type Unit = ShopPiece[];
const together = (p: ShopPiece) => p.type === "filter" || p.type === "cards" || p.type === "more";
function units(list: ShopPiece[]): Unit[] {
  const out: Unit[] = [];
  for (const p of list) { const last = out[out.length - 1]; if (last && together(p) && together(last[0])) last.push(p); else out.push([p]); }
  return out;
}
const same = (a: ShopPiece[], b: ShopPiece[]) => a.length === b.length && a.every((p, i) => p.id === b[i].id);

export function moveShopPiece(list: ShopPiece[], id: string, by: 1 | -1): ShopPiece[] {
  const all = units(list), i = all.findIndex(u => u.some(p => p.id === id)), j = i + by;
  if (i < 0 || j < 0 || j >= all.length || all[i].length > 1) return list;
  const next = [...all];
  [next[i], next[j]] = [next[j], next[i]];
  const out = orderShopPieces(next.flat());
  return same(out, list) ? list : out;
}
/** Dropped on another piece on the page: it goes right before it, or as near as the page allows. */
export function moveShopPieceBefore(list: ShopPiece[], id: string, beforeId: string): ShopPiece[] {
  const moving = pieceIn(list, id);
  if (!moving || together(moving) || id === beforeId || !pieceIn(list, beforeId)) return list;
  const out = orderShopPieces(list.filter(p => p !== moving).flatMap(p => (p.id === beforeId ? [moving, p] : [p])));
  return same(out, list) ? list : out;
}
/** The rows of "Pieces, in order" after one was dragged. */
export function reorderShopPieces(list: ShopPiece[], ids: string[]): ShopPiece[] {
  const named = ids.map(id => pieceIn(list, id)).filter(Boolean) as ShopPiece[];
  const out = orderShopPieces([...named, ...list.filter(p => !named.includes(p))]);
  return same(out, list) ? list : out;
}

export function shopPieceActions(design: any, id: string): PieceActions | null {
  const list = shopPieceList(design), piece = pieceIn(list, id);
  if (!piece) return null;
  const locked: PieceLock[] = [...(isBuiltInShopPiece(piece.type) || list.length >= MAX_SHOP_PIECES ? ["duplicate"] as const : []),
    ...(isBuiltInShopPiece(piece.type) ? ["delete"] as const : []), ...(piece.type === "cards" ? ["hide"] as const : [])];
  return { up: moveShopPiece(list, id, -1) !== list, down: moveShopPiece(list, id, 1) !== list, hidden: shopPieceHidden(shopLook(design), piece), locked };
}

/** Show or hide a piece, through the one switch it has. */
export function toggleShopPiece(design: any, id: string): any {
  const list = shopPieceList(design), look = shopLook(design), piece = pieceIn(list, id);
  if (!piece || piece.type === "cards") return design;
  const set = (d: any, key: string, value: any) => writeDesignValue(d, key, value, "all");
  const show = shopPieceHidden(look, piece);
  if (piece.type === "filter") return set(design, "showCatalogControls", show);
  if (piece.type === "more") return set(design, "catalogPageSize", show ? 24 : 0);
  if (piece.type === "categories") {
    // Which of the two rows of buttons was showing is remembered, so showing them again brings the same one back.
    const was = piece.settings?.was;
    if (show) return was === "bar" || was === "both" ? set(was === "both" ? set(design, "showCategoryChips", true) : design, "showShopFilterBar", true) : set(design, "showCategoryChips", true);
    const now = showShopFilterBar(look) ? (look.showCategoryChips ? "both" : "bar") : "chips";
    const off = set(set(design, "showShopFilterBar", false), "showCategoryChips", false);
    return now === "chips" && !was ? off : writeShopPieces(off, list.map(p => (p === piece ? { ...p, settings: { ...p.settings, was: now } } : p)));
  }
  return writeShopPieces(design, list.map(p => (p === piece ? (({ hidden: _h, ...rest }) => (show ? rest : { ...rest, hidden: true }))(p) : p)));
}

const freshId = (list: ShopPiece[], type: string) => { let n = 1; while (list.some(p => p.id === `${type}-${n}`)) n++; return `${type}-${n}`; };
export const NEW_WORDS: Record<AddedShopPiece, Record<string, any>> = {
  text: { text: "Write a line or two for shoppers here.", box: true },
  collapsible: { heading: "Good to know", body: "Write the longer answer here." },
  divider: {},
};
/** A new piece goes right above the products, under the title and the buttons. */
export function addShopPiece(list: ShopPiece[], type: AddedShopPiece): { list: ShopPiece[]; id: string } {
  if (list.length >= MAX_SHOP_PIECES) return { list, id: "" };
  const id = freshId(list, type), at = list.findIndex(p => p.type === "filter");
  return { list: [...list.slice(0, at), { id, type, settings: { ...NEW_WORDS[type] } }, ...list.slice(at)], id };
}
export const updateShopPiece = (list: ShopPiece[], id: string, patch: Record<string, any>): ShopPiece[] =>
  list.map(p => (p.id === id ? { ...p, settings: { ...p.settings, ...patch } } : p));

export function applyShopPieceAction(design: any, id: string, action: string): any {
  const can = shopPieceActions(design, id), list = shopPieceList(design), piece = pieceIn(list, id);
  if (!can || !piece || can.locked.includes(action as PieceLock)) return design;
  const put = (next: ShopPiece[]) => (next === list ? design : writeShopPieces(design, next));
  if (action === "up" || action === "down") return put(moveShopPiece(list, id, action === "up" ? -1 : 1));
  if (action === "hide") return toggleShopPiece(design, id);
  if (action === "delete") return put(list.filter(p => p !== piece));
  if (action === "duplicate") return put(list.flatMap(p => (p === piece ? [p, { ...p, id: freshId(list, p.type), settings: { ...p.settings } }] : [p])));
  return design;
}

// ── layouts and cards ─────────────────────────────────────────────────────────────────────
export const SHOP_LAYOUTS: { id: ShopPageLayout; art: string; label: string }[] = [
  { id: "", art: "grid", label: "Grid" }, { id: "list", art: "list", label: "List" },
  { id: "staggered", art: "staggered", label: "Staggered" }, { id: "ruled", art: "ruled", label: "Lined" },
  { id: "wall", art: "wall", label: "Wall" }, { id: "band", art: "band", label: "Colour bands" },
  { id: "rows", art: "rows", label: "Big list" }, { id: "line", art: "line", label: "On a line" },
  { id: "halves", art: "halves", label: "Two halves" },
];
export const shopLayout = shopPageLayout;
export const productsInRow = (look: any): number => Math.max(2, Math.min(6, Number(look?.productColumnsDesktop ?? (look?.catalogLayoutStyle !== "modern" ? 3 : 4)) || 3));

export type PhotoShape = "square" | "tall" | "taken";
export const PHOTO_SHAPES: { id: PhotoShape; label: string; settings: Record<string, string> }[] = [
  { id: "square", label: "Square", settings: { imageAspectRatio: "1:1", catalogImageFit: "cover" } },
  { id: "tall", label: "Tall", settings: { imageAspectRatio: "3:4", catalogImageFit: "cover" } },
  // The frame keeps its shape and the whole photo fits inside it, never cropped.
  { id: "taken", label: "As taken", settings: { catalogImageFit: "contain" } },
];
export function photoShape(look: any): PhotoShape | null {
  if (look?.catalogImageFit === "contain") return "taken";
  const [w, h] = String(look?.imageAspectRatio || (look?.catalogLayoutStyle !== "modern" ? "1:1" : "3:4")).split(":").map(Number);
  return w === h ? "square" : w < h ? "tall" : null;
}

export type PricePlace = "below" | "beside";
export const PRICE_PLACES: { id: PricePlace; label: string }[] = [{ id: "below", label: "Below" }, { id: "beside", label: "Side by side" }];
/** Where the price sits now: the owner's choice, else where the card design draws it. */
export const pricePlace = (look: any): PricePlace =>
  look?.cardPriceLayout === "below" || look?.cardPriceLayout === "beside" ? look.cardPriceLayout : ["caption", "centred", "numbered"].includes(look?.cardDesign) ? "below" : "beside";
