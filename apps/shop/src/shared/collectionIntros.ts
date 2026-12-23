// Which collections open with nothing said about them (platform search plan, stage 3, 23 December 2026), and what the AI
// may know to write an introduction: the products inside, in their own words. Pure.
import { livePlaces } from "./searchCheck";
import { pageBodyText, searchText } from "./searchWords";

export type IntroPick = { id: string; name: string; products: string };
/** Fewer products than this say too little about what holds them together. */
const ENOUGH_INSIDE = 2;
const NAMED = 12, ABOUT = 160;

export function introPicks(shop: { books: any[]; settings?: any }, inside: (collection: any, books: any[]) => any[], now = new Date().toISOString()): IntroPick[] {
  if (shop.settings?.shopKind === "services") return [];
  const live = shop.books.filter((b) => b?.status === "published");
  return livePlaces({ collections: shop.settings?.collections }, now).collections.filter((c) => !searchText(String(c.description || ""))).flatMap((c) => {
    const products = inside(c, live);
    if (products.length < ENOUGH_INSIDE) return [];
    return [{ id: String(c.id), name: String(c.name), products: products.slice(0, NAMED).map((b) => [searchText(String(b.title || "")), pageBodyText(String(b.description || "")).slice(0, ABOUT)].filter(Boolean).join(": ")).join("\n") }];
  });
}
