// More languages (an extra feature, Settings › General › Extra features). A shop is written in one language, English or
// French (`design.language`). With this on, shoppers can also read it in others: the built-in words of every button,
// form and message come ready (features/site/words/), and the owner writes the rest, their products, pages and headings.
//
// Where the owner's words live:
// - a product, page or post keeps its own, `translations.<lang>` ({ title, description, of }), beside the original;
// - the website's words are one short list per language, `settings/words-<lang>` { words: [{ from, to }], fields },
//   matched by the original text: a heading used twice is written once, and one the owner changes reads as unwritten.
// Pure: no Firebase, no page.
import { extraOn } from "./extraFeatures";

export const SHOP_LANGUAGES = ["en", "fr", "es", "de"] as const;
export type ShopLanguage = (typeof SHOP_LANGUAGES)[number];
/** Each language in its own words, for the shopper's choice. */
export const LANGUAGE_NAMES: Record<ShopLanguage, string> = { en: "English", fr: "Français", es: "Español", de: "Deutsch" };
/** What dates and prices follow in each. */
export const LANGUAGE_LOCALES: Record<ShopLanguage, string> = { en: "en", fr: "fr-CA", es: "es", de: "de" };

export const isShopLanguage = (value: unknown): value is ShopLanguage => SHOP_LANGUAGES.includes(value as ShopLanguage);

/** The language the shop itself is written in. */
export const primaryLanguage = (design: any): ShopLanguage => {
  const own = design?.__primaryLang ?? design?.language;
  return own === "fr" ? "fr" : "en";
};

/** The languages a shopper can choose besides the shop's own. */
export function otherLanguages(settings: any): ShopLanguage[] {
  const primary = primaryLanguage(settings?.design);
  const on = extraOn(settings, "languages") ? settings?.languages || {} : {};
  return SHOP_LANGUAGES.filter((lang) => lang !== primary
    && (on[lang] === true || (settings?.design?.bilingual === true && (lang === "en" || lang === "fr"))));
}

export type WebsiteWords = { words: { from: string; to: string }[]; fields: string[] };
/** How much one language's website words may hold: they travel with every visit in that language. */
export const MAX_WEBSITE_WORDS = 1500;
export const MAX_WORDS_LENGTH = 300_000;

const text = (value: unknown) => (typeof value === "string" ? value : "");

export function cleanWebsiteWords(raw: any): WebsiteWords {
  const words: WebsiteWords["words"] = [];
  const seen = new Set<string>();
  let length = 0;
  for (const row of Array.isArray(raw?.words) ? raw.words : []) {
    const from = text(row?.from), to = text(row?.to).trim();
    if (!from.trim() || !to || seen.has(from)) continue;
    length += from.length + to.length;
    if (words.length >= MAX_WEBSITE_WORDS || length > MAX_WORDS_LENGTH) break;
    seen.add(from);
    words.push({ from, to });
  }
  const fields = [...new Set<string>((Array.isArray(raw?.fields) ? raw.fields : []).filter((f: unknown) => typeof f === "string" && f))].slice(0, 400);
  return { words, fields };
}

/** A short mark of the original words, to tell the owner when they changed after they were translated. */
export function wordsMark(...parts: unknown[]): string {
  let hash = 5381;
  for (const char of parts.map(text).join("\u0001")) hash = ((hash * 33) ^ char.codePointAt(0)!) >>> 0;
  return hash.toString(36);
}

/** Never swapped: products are matched to a category by its name, whatever language the page is read in. */
const NAMES_THINGS = new Set(["categories", "collections"]);

/** A design (or menu, or list of announcements) with every text the owner translated swapped, in word settings only. */
export function withWebsiteWords<T>(value: T, words: WebsiteWords | null | undefined): T {
  if (!words?.words.length || !words.fields.length) return value;
  const to = new Map(words.words.map((row) => [row.from, row.to]));
  const fields = new Set(words.fields);
  const walk = (at: any): any => {
    if (Array.isArray(at)) {
      let changed = false;
      const next = at.map((item) => { const w = walk(item); if (w !== item) changed = true; return w; });
      return changed ? next : at;
    }
    if (!at || typeof at !== "object") return at;
    let next: any = null;
    for (const key of Object.keys(at)) {
      if (NAMES_THINGS.has(key)) continue;
      const item = at[key];
      const w = typeof item === "string" ? (fields.has(key) ? to.get(item) ?? item : item) : walk(item);
      if (w !== item) (next ||= { ...at })[key] = w;
    }
    return next || at;
  };
  return walk(value);
}

/** What a product, page or post keeps per language. `of` marks the original each part was written from (wordsMark). */
export type Translation = { title?: string; description?: string; body?: string; excerpt?: string; of?: Record<string, string> };

/** A product, page or post in this language: each part the owner wrote, the original for the rest. */
export function inLanguage<T extends Record<string, any>>(doc: T, lang: ShopLanguage): T {
  const own = doc?.translations?.[lang];
  if (!own || typeof own !== "object") return doc;
  const next: Record<string, any> = { ...doc };
  for (const key of ["title", "description", "body", "excerpt"]) if (text(own[key]).trim()) next[key] = own[key];
  // Search words written for the original would show the wrong language in Google: the translated name and text are used.
  if (text(own.title).trim() || text(own.description).trim() || text(own.body).trim()) {
    for (const key of ["seoTitle", "seoDescription", "metaTitle", "metaDescription"]) if (key in next) next[key] = text(own[key]);
  }
  return next as T;
}
