// One copy for the shop and the server (functions/shared/discountCovers.js is generated from this file): which products a
// discount covers. "products" covers the ticked products, "categories" the products in a ticked category (the names are
// already widened by expandDiscountCategories), "tags" the products carrying one of the ticked tags (products round two,
// step 11, 3 December 2026; tags are private words, matched without caring about case or spaces), anything else every
// product. Pure.

/** A tag as it is compared: trimmed, lower case. */
export const tagKey = (tag: unknown) => String(tag ?? "").trim().toLowerCase();

/** The discount picks its products by tag. */
export const coversByTag = (discount: any) => discount?.appliesTo === "tags";

/** True when the discount's saving reaches product `id` (its catalog record `book`, if known). */
export function discountCovers(discount: any, id: string, book: any): boolean {
  const appliesTo = discount?.appliesTo;
  if (appliesTo === "products") return (discount.selectedProducts || []).includes(id);
  if (appliesTo === "categories") {
    const selected: string[] = discount.selectedCategories || [];
    return (Array.isArray(book?.categories) ? book.categories : []).some((c: string) => selected.includes(c));
  }
  if (appliesTo === "tags") {
    const wanted = new Set((Array.isArray(discount.selectedTags) ? discount.selectedTags : []).map(tagKey).filter(Boolean));
    return (Array.isArray(book?.tags) ? book.tags : []).some((t: unknown) => wanted.has(tagKey(t)));
  }
  return true;
}
