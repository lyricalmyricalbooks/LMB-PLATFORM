// "Get found on Google" in the chat (approved 22 December 2026; every kind of page since the platform search plan, 23
// December 2026): the few pages whose Google words would help most (shared/seoPlan.ts), and what only the owner can do.
// What the AI writes becomes an ordinary change to say yes to, line by line (functions/shopDo/search.js "search.words").
// Pure: nothing here reads, asks or changes.
import { has, seoPlan as planFor, SEO_AT_ONCE, type SeoPlan, type SeoShop } from "../../../shared/seoPlan";
import type { CheckItem, CheckKind } from "../../../shared/searchCheck";
import { bookInCategory, shopCollections } from "../../features/site/categoryMembership.mjs";
import { collectionCategoryFor, orderCollection } from "../../features/site/collectionRules";
import type { Report, ReportRow } from "./reports";

export { SEO_AT_ONCE, seoItem, seoKey, type SeoPick, type SeoPlan, type SeoShop } from "../../../shared/seoPlan";
/** Told to the window when new Google words are in, or put back. */
export const SEARCH_WORDS_CHANGED = "colophon:search-words";
const LISTED = 4;

/** A collection's live products, found as the shop page finds them. */
export const insideCollection = (settings: any) => (c: any, inShop: any[]): any[] => {
  const [col] = shopCollections([c]);
  return col ? orderCollection(inShop.filter((b) => bookInCategory(b, collectionCategoryFor(col, settings?.design?.categories))), col) : [];
};
/** With every collection's products found that way. */
export const seoPlan = (shop: SeoShop, ...rest: Parameters<typeof planFor> extends [any, ...infer R] ? R : never) => planFor({
  ...shop, inside: insideCollection(shop.settings),
}, ...rest);

const WHERE: Partial<Record<CheckKind, string>> = { collection: "collections", service: "bookings", event: "events", page: "studio/pages", post: "studio/pages" };
/** What only the owner can do, each line opening its page; the free fill-in and everything else is Marketing › Search. */
export function seoReport({ check, more, thin }: SeoPlan): Report {
  const row = (item: CheckItem, detail: string): ReportRow => ({ title: item.title, detail, open: item.kind === "product" ? `products/${item.id}` : WHERE[item.kind] || "searchCheck" });
  const noPhoto = check.items.filter((i) => has(i, "noPhoto"));
  const words = [...thin, ...check.items.filter((i) => i.kind === "event" && has(i, "noDescription"))].filter((i) => !has(i, "noPhoto"));
  const rest = Math.max(0, noPhoto.length - LISTED) + Math.max(0, words.length - LISTED);
  const rows: ReportRow[] = [
    ...noPhoto.slice(0, LISTED).map((i) => row(i, "Add a photo.")),
    ...words.slice(0, LISTED).map((i) => row(i, i.kind === "home" ? "Say what your shop is about in Settings, then I can write this." : i.kind === "event" ? "Say what happens at it: that is what Google shows." : "Say a little more about it, then I can write its Google words.")),
    ...(rest ? [{ title: `${rest} more`, detail: "They need a photo or a few words too.", open: "searchCheck" }] : []),
  ];
  return {
    title: `${check.ready} of ${check.checked} ${check.checked === 1 ? "page" : "pages"} ready for Google`,
    groups: rows.length ? [{ heading: "Only you can do these", rows }] : [],
    next: [...(more ? [{ label: `Write ${more === 1 ? "the last one" : `the next ${Math.min(more, SEO_AT_ONCE)}`}`, does: "seo" as const }] : []), ...(check.counts.photoAlt ? [{ label: `Describe ${check.counts.photoAlt === 1 ? "the photo" : `${check.counts.photoAlt} photos`} with no words`, does: "alts" as const }] : []), { label: "Open Search", open: "searchCheck" }],
  };
}
