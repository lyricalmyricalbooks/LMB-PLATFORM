// The first still photo of a product, wherever its photos came from (the editor, an import, an old record). Pure.
const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const urlOf = (p: any) => text(p) || text(p?.url);

/** The first still photo of a product ("" when it has none). */
export function productPhoto(book: any): string {
  if (!book) return "";
  const photo = (book.photos || []).find((p: any) => urlOf(p) && !/^video/.test(text(p?.type)));
  return urlOf(photo) || text(book.coverImage) || text(book.photoUrl) || text(book.image)
    || text((book.variants || []).map((v: any) => text(v?.photoUrl) || text(v?.image)).find(Boolean));
}

