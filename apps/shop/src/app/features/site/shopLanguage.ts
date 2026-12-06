// The language a shop's pages are written in (design.language: "fr", or absent for English),
// plus optional bilingual mode (design.bilingual: true) offering both EN and FR side-by-side.
// Quebec's Charter of the French Language asks a shop selling to Quebec to offer its pages in French.
export type ShopLanguage = "en" | "fr";

export const shopLanguageOf = (design: any): ShopLanguage => (design?.language === "fr" ? "fr" : "en");

export const isBilingual = (design: any): boolean => design?.bilingual === true;

/** Strips a leading `/fr` or `/en` language prefix from a storefront pathname. */
export function stripLanguagePrefix(pathname: string): string {
  const clean = String(pathname || "/");
  const stripped = clean.replace(/^\/(?:fr|en)(?=\/|$)/i, "");
  return stripped || "/";
}

/** Active language for the current URL, respecting bilingual prefixes (`/fr/...`, `/en/...`). */
export function activeLanguageFromPath(pathname: string, design: any): ShopLanguage {
  const primary = shopLanguageOf(design);
  if (!isBilingual(design)) return primary;
  const m = String(pathname || "").match(/^\/(fr|en)(?=\/|$)/i);
  if (m) return m[1].toLowerCase() as ShopLanguage;
  return primary;
}

/** Builds a storefront path for `lang`, omitting the prefix when `lang === primary`. */
export function localizedPath(path: string, lang: ShopLanguage, primary: ShopLanguage = "en"): string {
  const base = stripLanguagePrefix(path.startsWith("/") ? path : `/${path}`);
  if (lang === primary) return base;
  return base === "/" ? `/${lang}` : `/${lang}${base}`;
}

/** Reads a translated field (`record.translations[lang][field]`) with fallback to `record[field]`. */
export function localizedField<T = string>(record: any, field: string, lang: ShopLanguage): T | undefined {
  const translated = record?.translations?.[lang]?.[field];
  if (typeof translated === "string" ? translated.trim() !== "" : translated !== undefined && translated !== null) {
    return translated as T;
  }
  return record?.[field] as T | undefined;
}

/** Alternate `hreflang` link descriptors for bilingual shops. */
export function hreflangLinks(origin: string, pathname: string, design: any): Array<{ hreflang: string; href: string }> {
  if (!isBilingual(design)) return [];
  const baseOrigin = String(origin || "").replace(/\/+$/, "");
  const primary = shopLanguageOf(design);
  const bare = stripLanguagePrefix(pathname);
  return [
    { hreflang: "en-CA", href: `${baseOrigin}${localizedPath(bare, "en", primary)}` },
    { hreflang: "fr-CA", href: `${baseOrigin}${localizedPath(bare, "fr", primary)}` },
    { hreflang: "x-default", href: `${baseOrigin}${bare}` },
  ];
}

/** Sets <html lang> so screen readers pronounce the words right and browsers don't offer to translate French pages. */
export function noteShopLanguage(design: any, pathname?: string) {
  try {
    const lang = pathname ? activeLanguageFromPath(pathname, design) : shopLanguageOf(design);
    document.documentElement.lang = lang === "fr" ? "fr-CA" : "en";
  } catch { /* no document */ }
}
