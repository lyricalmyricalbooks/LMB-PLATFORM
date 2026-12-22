// One way for the canvas and the outline to work with the pieces inside a page's main part, whichever page it is on:
// "Photos and buying" (productPieces.ts) or "Products" (shopPagePieces.ts). Pure.
import { resolveProductDesign } from "../../features/site/surfaceDesign";
import { SHOP_PART } from "../../features/site/pageParts";
import { applyPieceAction, detailsApart, findPiece, movePieceBefore, PHOTOS_PIECE, pieceActions, pieceList, pieceName, writePieces, type PieceActions } from "./productPieces";
import { applyShopPieceAction, moveShopPieceBefore, shopPieceActions, shopPieceList, shopPieceName, writeShopPieces } from "./shopPagePieces";

export type PartPieces = {
  /** Every id the page may name, the ones that are always there included. */
  ids: string[];
  has: (id: string) => boolean;
  name: (id: string) => string;
  actions: (id: string) => PieceActions | null;
  /** The design after an action (up, down, hide, duplicate, delete); the same design when it can't be done. */
  act: (id: string, action: string) => any;
  moveBefore: (id: string, beforeId: string) => any;
};

/** `surface`: the product template on screen. `books`: a bookshop's words. */
export function partPieces(design: any, type: string, surface: string, books = false): PartPieces {
  if (type === SHOP_PART.type) {
    const list = shopPieceList(design);
    return {
      ids: list.map(p => p.id), has: id => list.some(p => p.id === id),
      name: id => shopPieceName(list.find(p => p.id === id)?.type || ""),
      actions: id => shopPieceActions(design, id),
      act: (id, action) => applyShopPieceAction(design, id, action),
      moveBefore: (id, before) => { const next = moveShopPieceBefore(list, id, before); return next === list ? design : writeShopPieces(design, next); },
    };
  }
  const list = pieceList(design, surface), apart = detailsApart(resolveProductDesign(design, surface));
  const put = (next: typeof list) => (next === list ? design : writePieces(design, surface, next));
  return {
    ids: [...new Set([PHOTOS_PIECE, "details", ...list.map(b => b.id)])], has: id => id === PHOTOS_PIECE || Boolean(findPiece(list, id)),
    name: id => pieceName(id === PHOTOS_PIECE ? id : findPiece(list, id)?.type || PHOTOS_PIECE, books),
    actions: id => pieceActions(list, id, apart),
    act: (id, action) => { const piece = findPiece(list, id); return piece ? put(applyPieceAction(list, piece.id, action, apart)) : design; },
    moveBefore: (id, before) => put(movePieceBefore(list, id, before, apart)),
  };
}
