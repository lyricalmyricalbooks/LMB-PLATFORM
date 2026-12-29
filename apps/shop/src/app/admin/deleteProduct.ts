// Deleting a product without losing the people who still have its link (Marketing › SEO, 29 December 2026): the old address
// leads somewhere useful from the moment the product is gone. The products page asks where (DeleteProductDialog.tsx); the
// Helper's own card uses the first collection the product was in.
import { featureOn } from "../../shared/featureSwitches";
import { productHref } from "../lib/productHref";
import { adminApi } from "./api";
import { isLiveBook } from "../features/site/liveBook";
import { afterGone, placeAfter } from "./searchFinding";

/** Someone can have its link: a draft or a product still to come was never on the website. */
export const hadAnAddress = (book: any) => !!(book?.slug || book?.id) && isLiveBook(book);
export const oldAddress = (book: any) => productHref(encodeURIComponent(book.slug || book.id));

/** Every address that opened it: by its name or its number, under /books/ and /products/ (both open every product). */
export const everyAddress = (book: any): string[] => [oldAddress(book), ...[book.slug, book.id].filter(Boolean).flatMap((x) => ["books", "products"].map((base) => `/${base}/${encodeURIComponent(x)}`))];

/** Where its old address would go by itself, or null when the shop has nothing close (or the control room has this off). */
export async function placeFor(book: any, books: any[]) {
  if (!hadAnAddress(book)) return null;
  const settings: any = await adminApi.getSettings();
  return featureOn(settings, "searchfind") ? placeAfter(book, { books, pages: [] }, settings) : null;
}

/** Deletes it, then sends its old address on. "" when all went well; otherwise what the owner should know. */
export async function deleteProductAndSend(book: any, to: string): Promise<string> {
  await adminApi.deleteBook(book.id);
  if (!to) return "";
  try {
    const { list, problem } = afterGone(await adminApi.getRedirects(), everyAddress(book), to);
    if (problem) return problem;
    await adminApi.saveRedirects(list);
    return "";
  } catch { return "It's deleted, but its old link couldn't be sent on. You can do that at Marketing, SEO."; }
}
