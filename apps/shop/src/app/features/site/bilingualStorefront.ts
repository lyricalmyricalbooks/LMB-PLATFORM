import { shopLanguageOf, type ShopLanguage } from "./shopLanguage";

export const LANG_STORAGE_KEY = "fm_lang";

type StoreLike = Pick<Storage, "getItem" | "setItem"> | null | undefined;

/**
 * Resolves active storefront language in priority order:
 * 1. Explicit `?lang=en|fr` URL query parameter
 * 2. Shopper's saved choice in `localStorage` (`fm_lang`)
 * 3. Store's default language (`design.language`)
 */
export function resolveShopperLanguage(opts: {
  design?: any;
  search?: string;
  store?: StoreLike;
} = {}): ShopLanguage {
  const search = opts.search ?? (typeof window !== "undefined" ? window.location.search : "");
  if (search) {
    try {
      const q = new URLSearchParams(search).get("lang")?.toLowerCase();
      if (q === "fr" || q === "en") return q;
    } catch { /* ignore malformed search */ }
  }
  try {
    const store = opts.store === undefined ? (typeof localStorage !== "undefined" ? localStorage : null) : opts.store;
    const saved = store?.getItem(LANG_STORAGE_KEY);
    if (saved === "fr" || saved === "en") return saved;
  } catch { /* storage blocked */ }
  return shopLanguageOf(opts.design);
}

/** Saves shopper's EN/FR choice and updates `<html lang>`. */
export function saveShopperLanguage(lang: ShopLanguage, store?: StoreLike): ShopLanguage {
  const clean: ShopLanguage = lang === "fr" ? "fr" : "en";
  try {
    const s = store === undefined ? (typeof localStorage !== "undefined" ? localStorage : null) : store;
    s?.setItem(LANG_STORAGE_KEY, clean);
  } catch { /* storage blocked */ }
  try {
    document.documentElement.lang = clean === "fr" ? "fr-CA" : "en";
  } catch { /* no document */ }
  return clean;
}

/** Reads `record[field + "Fr"]` when `lang === "fr"` and non-empty, otherwise falls back to `record[field]`. */
export function localizedField<T extends Record<string, any>>(
  record: T | null | undefined,
  field: string,
  lang: ShopLanguage,
): string {
  if (!record) return "";
  if (lang === "fr") {
    const fr = record[`${field}Fr`];
    if (typeof fr === "string" && fr.trim()) return fr;
  }
  const base = record[field];
  return typeof base === "string" ? base : "";
}

/** Returns a shallow design object bound to `lang` so `getCopy` renders in the chosen language. */
export function designWithLanguage<T extends Record<string, any>>(design: T, lang: ShopLanguage): T & { language: ShopLanguage; __shopperLang: ShopLanguage } {
  return { ...(design || ({} as T)), language: lang, __shopperLang: lang };
}
