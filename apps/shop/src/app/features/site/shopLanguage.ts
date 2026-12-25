// The language a page is being read in: the shop's own (design.language: "fr", or absent for English), or another one the
// shop offers (src/shared/shopLanguages.ts) when the address says so (languageAddress.ts).
// Quebec's Charter of the French Language asks a shop selling to Quebec to offer its pages in French.
import { LANGUAGE_LOCALES, primaryLanguage, type ShopLanguage } from "../../../shared/shopLanguages";
import { ADDRESS_LANGUAGE } from "./languageAddress";
export type { ShopLanguage } from "../../../shared/shopLanguages";

/** The language the shop is written in (Studio › Text & labels › Shop language). */
export const shopLanguageOf = (design: any): "en" | "fr" => primaryLanguage(design) as "en" | "fr";

/** What dates read in: a shop in English keeps Canada's order of day and month, as it always had. */
export const dateLocale = (lang: ShopLanguage): string => (lang === "en" ? "en-CA" : LANGUAGE_LOCALES[lang]);

/** The language this page's words are in. */
export const readingLanguage = (design: any): ShopLanguage => design?.__shopperLang ?? shopLanguageOf(design);

// The languages besides its own, noted when the shop's settings are read (useSiteData, the designer): the parts that
// offer the choice only have the design.
let others: ShopLanguage[] = [];
export function noteOtherLanguages(langs: ShopLanguage[]) { others = langs; }
/** Every language a shopper can choose, the shop's own first; just that one when there's no choice. */
export const offeredLanguages = (design: any): ShopLanguage[] => {
  const primary = shopLanguageOf(design);
  const more = others.length ? others : design?.bilingual === true ? (["en", "fr"] as ShopLanguage[]) : [];
  return [primary, ...more.filter((lang) => lang !== primary)];
};
export const isBilingual = (design: any): boolean => offeredLanguages(design).length > 1;

/** Other addresses of this page, one per language, for search engines. `pathname` is the router's, without a language. */
export function hreflangLinks(origin: string, pathname: string, design: any): Array<{ hreflang: string; href: string }> {
  const langs = offeredLanguages(design);
  if (langs.length < 2) return [];
  const base = String(origin || "").replace(/\/+$/, "");
  const page = pathname === "/" ? "" : pathname;
  const own = `${base}${page || "/"}`;
  return [...langs.map((lang, i) => ({ hreflang: LANGUAGE_LOCALES[lang], href: i ? `${base}/${lang}${page}` : own })), { hreflang: "x-default", href: own }];
}

/** Sets <html lang> so screen readers pronounce the words right and browsers don't offer to translate the page. */
export function noteShopLanguage(design: any) {
  try { document.documentElement.lang = LANGUAGE_LOCALES[design?.__shopperLang as ShopLanguage ?? ADDRESS_LANGUAGE ?? shopLanguageOf(design)]; } catch { /* no document */ }
}
