import { sellsBooks } from "./shopSells";

export type EditionSummary = {
  badges: string[];
  label: string;
  remaining: number | null;
  soldOut: boolean;
};

/**
 * Returns bookshop-gated special-edition metadata (signed, numbered, edition run size,
 * first edition, print method), or null for non-bookshops / standard editions.
 */
export function editionSummary(book: any, variant: any = null, sells: unknown = "books"): EditionSummary | null {
  if (!sellsBooks(sells as any) || !book) return null;
  const src = variant ? { ...book, ...variant } : book;
  const badges: string[] = [];

  if (src.firstEdition === true) badges.push("First Edition");
  if (src.signed === true) badges.push("Signed");
  const editionSize = Math.max(0, Math.floor(Number(src.editionSize) || 0));
  const soldCount = Math.max(0, Math.floor(Number(src.editionSoldCount) || 0));
  if (src.numbered === true && editionSize > 0) {
    badges.push(`Numbered Edition of ${editionSize}`);
  } else if (src.numbered === true) {
    badges.push("Numbered");
  } else if (editionSize > 0) {
    badges.push(`Limited Run of ${editionSize}`);
  }
  if (typeof src.printMethod === "string" && src.printMethod.trim()) {
    badges.push(src.printMethod.trim());
  }

  if (!badges.length) return null;
  const remaining = editionSize > 0 ? Math.max(0, editionSize - soldCount) : null;
  return {
    badges,
    label: badges.join(" · "),
    remaining,
    soldOut: remaining !== null && remaining <= 0,
  };
}

/** Returns the next sequential copy number (1..editionSize), or null when exhausted/unbounded. */
export function nextEditionNumber(editionSize: number, soldCount: number): number | null {
  const size = Math.floor(Number(editionSize) || 0);
  const sold = Math.max(0, Math.floor(Number(soldCount) || 0));
  if (size <= 0 || sold >= size) return null;
  return sold + 1;
}
