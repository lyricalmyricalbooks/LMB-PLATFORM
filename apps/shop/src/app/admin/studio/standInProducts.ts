// A starter before the first product (26 December 2026): while a shop has fewer than four products of its own, the
// designer fills the rest of its rows with the samples the starter was drawn with. They ride along in the preview only:
// never saved, never published, and gone from "See it as a shopper". Pure.
import { shopKind } from "../../../shared/shopSells";
import { starterOf } from "./makeItYours";
import { starterSampleBooks } from "./presetContent";

/** With this many of their own, a shop's rows look like a shop, so the samples have gone. */
export const ENOUGH_OF_THEIR_OWN = 4;
const isExample = (b: any) => b?.isExample === true;
/** The products the owner made: not a starter's sample, and not one of the examples the Products page can add. */
export const ownProducts = (books: any[]): any[] => books.filter((b) => b && !b.sample && !isExample(b));

/** The starter's samples that still stand in, after one stepped back for each product the shop has (its own kind first). */
export function standInProducts(design: any, books: any[], sells?: string | null): any[] {
  const starter = starterOf(design)?.theme, own = ownProducts(books);
  if (!starter || shopKind(sells) === "services" || own.length >= ENOUGH_OF_THEIR_OWN || books.some(isExample)) return [];
  const slugs = new Set(books.flatMap((b) => [b?.slug, b?.id].filter(Boolean)));
  const left = starterSampleBooks(starter).filter((s) => !slugs.has(s.slug));
  for (const product of own) {
    const same = left.findIndex((s) => (s.categories || []).some((c: string) => (product.categories || []).includes(c)));
    left.splice(same < 0 ? 0 : same, 1);
  }
  // Older than anything a shop could hold, so "Newest first" keeps the owner's own in front.
  return left.map((s, i) => ({ ...s, sample: true, createdAt: new Date(Date.UTC(2000, 0, 60 - i)).toISOString() }));
}

/** The product whose page is open: the one asked for while it exists, else the first there is. */
export const shownProduct = (books: any[], slug: string): string => (books.some((b) => b.slug === slug) ? slug : books[0]?.slug || "");

/** The category a clicked row is waiting for, which the owner's product joins so it lands in that row. */
export function rowCategory(settings: any): string {
  return settings?.productSource === "category" ? String(settings.productCategory || "").trim() : "";
}
