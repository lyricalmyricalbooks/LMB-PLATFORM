// Tags (products round two, step 11, 3 December 2026): private words on a product that shoppers never see, such as
// "summer", "staff pick" or "last chance". The owner filters the Products list by them, fills a collection with them
// ("Has the tag", collectionRules.ts) and aims a discount at them ("Products with a tag", shared/discountCovers.ts).
// Tags match without caring about case or spaces around them: "Summer" and "summer " are one tag. Pure.
import { tagKey } from "../../shared/discountCovers";

export { tagKey };

export const tagsOf = (book: any): string[] => (Array.isArray(book?.tags) ? book.tags : []).map((t: unknown) => String(t ?? "").trim()).filter(Boolean);

/** A list of tags with repeats taken out (the first spelling wins), at most 40 characters each. */
export function cleanTags(tags: unknown[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of tags) {
    const tag = String(t ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
    if (!tag || seen.has(tagKey(tag))) continue;
    seen.add(tagKey(tag)); out.push(tag);
  }
  return out;
}

/** Every tag the shop uses, A to Z, with how many products carry it. */
export function shopTags(books: any[]): { tag: string; count: number }[] {
  const byKey = new Map<string, { tag: string; count: number }>();
  for (const b of books) {
    for (const tag of cleanTags(tagsOf(b))) {
      const k = tagKey(tag);
      const had = byKey.get(k);
      if (had) had.count += 1; else byKey.set(k, { tag, count: 1 });
    }
  }
  return [...byKey.values()].sort((a, b) => a.tag.localeCompare(b.tag, undefined, { sensitivity: "base" }));
}

/** The product carries the tag. */
export const hasTag = (book: any, tag: string) => tagsOf(book).some((t) => tagKey(t) === tagKey(tag));

/** The product's tags with `tag` added (kept once) or taken out. */
export const withTag = (book: any, tag: string) => cleanTags([...tagsOf(book), tag]);
export const withoutTag = (book: any, tag: string) => tagsOf(book).filter((t) => tagKey(t) !== tagKey(tag));
