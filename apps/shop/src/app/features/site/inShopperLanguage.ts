// The shop as read in another language (siteLanguage.ts): its products, pages and website words where the owner wrote them,
// the built-in words everywhere else. Done once, where the shop's data is read, so every page, the bag and checkout agree.
import { inLanguage, otherLanguages, primaryLanguage, withWebsiteWords, type ShopLanguage, type WebsiteWords } from "../../../shared/shopLanguages";
import { ADDRESS_LANGUAGE } from "./languageAddress";
import { leaveLanguage } from "./siteLanguage";
import { ownersOwnWords } from "./ownersWords";
import { resolveProductRoutes } from "./productRoutes";

/** The website's settings in `lang`. */
export function settingsIn(settings: any, lang: ShopLanguage, words: WebsiteWords | null): any {
  const design = settings?.design || {};
  const primary = primaryLanguage(design);
  const translated = withWebsiteWords(design, words);
  const copy = ownersOwnWords(design, lang, words);
  const next = {
    ...withWebsiteWords({ info: settings?.info, announcements: settings?.announcements, policies: settings?.policies }, words),
    design: { ...copy.flat(translated), copy: copy.copy, language: lang, __shopperLang: lang, __primaryLang: primary },
  };
  return { ...settings, ...Object.fromEntries(Object.entries(next).filter(([, value]) => value !== undefined)) };
}

/** Products in `lang`. Their addresses are worked out first: a product keeps one address, whatever its name reads. */
export const booksIn = (books: any[], lang: ShopLanguage): any[] => {
  if (!books.some((book) => book?.translations?.[lang])) return books;
  return resolveProductRoutes(books).map((book: any) => inLanguage(book, lang));
};

/** `readWords` gets settings/words-<lang>. The data comes back as it was in the shop's own language. */
export async function inShopperLanguage(data: [any[], any, any], readWords: (lang: ShopLanguage) => Promise<WebsiteWords | null>, lang = ADDRESS_LANGUAGE): Promise<[any[], any, any]> {
  const [books, settings, pages] = data;
  if (!lang) return data;
  if (!otherLanguages(settings).includes(lang)) { leaveLanguage(); return data; }
  const words = await readWords(lang).catch(() => null);
  return [booksIn(books, lang), settingsIn(settings, lang, words), Array.isArray(pages) ? pages.map((page: any) => inLanguage(page, lang)) : pages];
}
