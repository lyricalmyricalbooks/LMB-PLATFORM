// What the AI is told about a product before it writes for it (functions/aiWriter.js): only the shop's own facts. The admin's
// writing buttons and the Helper's weekly look on the server send the same. `details` are its labelled rows, which only
// the admin can name.
import { isBookKind, productKind, productOptions } from "./productOptions";
import { typeOfProduct } from "./productTypes";
import { bookCreators, searchText } from "./searchWords";

export function productAiFacts(book: Record<string, any>, details: { label: string; value: string }[] = []) {
  const list = (v: unknown) => (Array.isArray(v) ? v.map((x) => String(x ?? "").trim()).filter(Boolean) : []);
  if (!isBookKind(productKind(book))) return {
    kind: "product" as const,
    title: searchText(book.title || ""),
    type: typeOfProduct(book)?.name || "",
    choices: productOptions(book).map((option) => ({ label: option.name, values: option.values })),
    details,
    categories: list(book.categories),
    tags: list(book.tags),
    description: String(book.description || ""),
    preorder: book.preorder === true,
    comingSoon: book.comingSoon === true,
  };
  return {
    title: searchText(book.title || ""),
    author: searchText(book.authorName || "") || bookCreators(book).join(", "),
    format: searchText(book.edition || "") || searchText(book.format || ""),
    editions: list((book.variants || []).map((v: any) => v?.name)),
    categories: list(book.categories),
    tags: list(book.tags),
    publisher: searchText(book.publisher || ""),
    publishDate: String(book.publishDate || ""),
    pageCount: Number(book.pageCount) || 0,
    language: searchText(book.language || ""),
    description: String(book.description || ""),
    preorder: book.preorder === true,
    comingSoon: book.comingSoon === true,
  };
}
