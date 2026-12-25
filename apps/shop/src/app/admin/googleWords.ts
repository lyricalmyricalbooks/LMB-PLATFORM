// Marketing › Search › Write it: which pages can be written there and then, and what each one shows on Google now. Pure.
// Products, pages and blog posts keep their own Google words; the other kinds are written where they are edited.
import { bookMetadata, missingSeo, autoBookSeo, pageBodyText, searchText } from "../../shared/searchWords";
import type { CheckItem, ProblemId } from "../../shared/searchCheck";
import type { GoogleWords, WordsPage } from "./SearchWords";

const WORDS: ProblemId[] = ["noDescription", "shortDescription", "longDescription", "longTitle", "sameTitle"];
type Shop = { books: any[]; pages: any[] };

/** The page needs better words, and they can be written here. */
export const canWrite = (item: CheckItem) => (item.kind === "product" || item.kind === "page" || item.kind === "post") && item.problems.some((p) => WORDS.includes(p.id));

export function wordsPage(item: CheckItem, shop: Shop, site: { name: string; host: string; products: string }): WordsPage | null {
  const product = item.kind === "product";
  const row = (product ? shop.books : shop.pages).find((x) => String(x.id) === item.id);
  if (!row) return null;
  const saved = { title: searchText(String((product ? row.metaTitle : row.seoTitle) || "")), description: searchText(String(row.metaDescription || "")) };
  const about = pageBodyText(String((product ? row.description : row.body) || ""));
  const made: any = product ? autoBookSeo(row, site.name) : missingSeo({ ...row, seoTitle: "", metaDescription: "" });
  const meta = product ? bookMetadata({ ...row, metaTitle: "", metaDescription: "" }) : null;
  return {
    item, saved, about,
    shown: { title: meta?.title || searchText(String(row.title || "")), description: meta?.description || "" },
    ready: { title: String((product ? made.metaTitle : made.seoTitle) || ""), description: String(made.metaDescription || "") },
    url: [site.host, product ? site.products : "page", String(row.slug || "")].filter(Boolean).join(" › "),
  };
}

/** Another page whose Google title is the same, by name. */
export function sameTitleAs(page: WordsPage, title: string, shop: Shop): string {
  const key = title.toLocaleLowerCase();
  const mine = (kind: string, id: unknown) => (page.item.kind === "product") === (kind === "product") && String(id) === page.item.id;
  const book = shop.books.find((b) => (b.status || "published") === "published" && !mine("product", b.id) && bookMetadata(b).title.toLocaleLowerCase() === key);
  if (book) return String(book.title);
  const other = shop.pages.find((p) => p.status === "published" && !mine("page", p.id) && (searchText(p.seoTitle) || searchText(p.title)).toLocaleLowerCase() === key);
  return other ? String(other.title) : "";
}

/** What is saved for these words: a product and a page name their title differently. */
export const wordsPatch = (item: CheckItem, words: GoogleWords) => (item.kind === "product" ? { metaTitle: words.title, metaDescription: words.description } : { seoTitle: words.title, metaDescription: words.description });
