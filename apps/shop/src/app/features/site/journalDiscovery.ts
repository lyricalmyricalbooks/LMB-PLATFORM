import { activeLanguageFromPath, localizedPath, shopLanguageOf } from "./shopLanguage";
import type { JournalPost } from "../../../shared/journalPosts";

const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function journalResults(posts: JournalPost[], lang: "en" | "fr", tag: string, query: string) {
  const terms = normalize(query.trim()).split(/\s+/);
  return posts.filter(post => {
    if (tag && !post.tags?.some(t => t.toLowerCase() === tag.toLowerCase())) return false;
    if (!query.trim()) return true;
    const tr = post.translations?.[lang];
    const text = normalize([tr?.title || post.title, tr?.excerpt || post.excerpt, post.authorName, ...(post.tags || [])].join(" "));
    return terms.every(term => text.includes(term));
  });
}

export function journalLinks(pathname: string, design: any) {
  const lang = activeLanguageFromPath(pathname, design);
  const local = (path: string) => localizedPath(path, lang, shopLanguageOf(design));
  const index = (tag = "") => {
    const path = tag ? "/journal/tag/" + encodeURIComponent(tag) : "/journal";
    return local(path);
  };
  return {
    index, local,
    article: (slug: string) => local("/journal/" + encodeURIComponent(slug)),
    back: (state: any) => index(typeof state?.journalTag === "string" ? state.journalTag : ""),
  };
}

/** Shorter names ("Bowl") are ordinary words in a post more often than the product. */
const NAME_ENOUGH = 8;
/** The products a post names in full, in the order it names them. */
export function namedProducts<T extends { title?: string }>(html: string, products: T[], most = 6): T[] {
  const flat = (value: string) => ` ${normalize(value.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ")).replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
  const text = flat(html);
  return products.map((product) => { const name = flat(String(product.title || "")); return { product, at: name.trim().length >= NAME_ENOUGH ? text.indexOf(name) : -1 }; })
    .filter(({ at }) => at >= 0).sort((a, b) => a.at - b.at).slice(0, most).map(({ product }) => product);
}
