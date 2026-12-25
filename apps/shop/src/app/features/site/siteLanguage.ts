// Which language this visit is in. A shop with more languages (src/shared/shopLanguages.ts) has the same pages under
// /es, /fr and so on: the first part of the address is the language, read once when the page opens and given to the
// router as part of its base, so every link inside the shop stays in it. Changing language opens the page again.
//
// A shopper's choice is remembered, so a bare link (an order email, a link the owner wrote in full) opens in it. Google
// reads each language at its own address and is never sent on, because it keeps no choice.
import { addLanguageWords } from "./storeCopy";
import { LANGUAGE_LOCALES, isShopLanguage, type ShopLanguage } from "../../../shared/shopLanguages";
import { ADDRESS_LANGUAGE, BASE, splitLanguage } from "./languageAddress";

export const LANGUAGE_KEY = "fm_lang";
const store = () => { try { return window.localStorage; } catch { return null; } };
const remember = (lang: ShopLanguage | null) => {
  try { if (lang) store()?.setItem(LANGUAGE_KEY, lang); else store()?.removeItem(LANGUAGE_KEY); } catch { /* not remembered */ }
};
const remembered = (): ShopLanguage | null => {
  try { const saved = store()?.getItem(LANGUAGE_KEY); return isShopLanguage(saved) ? saved : null; } catch { return null; }
};

const WORDS: Partial<Record<ShopLanguage, () => Promise<{ WORDS: Record<string, string> }>>> = {
  fr: () => import("./words/fr"),
  es: () => import("./words/es"),
  de: () => import("./words/de"),
};
/** The built-in words of a language that doesn't travel with the shop. A failed download leaves them in English. */
export async function loadLanguageWords(lang: ShopLanguage | null): Promise<void> {
  const load = lang && WORDS[lang];
  if (!load) return;
  try { addLanguageWords(lang, (await load()).WORDS); } catch { /* the shop still works, in English */ }
}

/** This same page in another language; `lang` null for the shop's own, which has no prefix. */
export function pageIn(lang: ShopLanguage | null, at: Pick<Location, "pathname" | "search" | "hash"> = window.location): string {
  const { rest } = splitLanguage(at.pathname);
  // A category's page is found by its name, so it stays the same page in every language.
  return `${BASE}${lang ? `/${lang}` : ""}${rest === "/" && lang ? "" : rest}${at.search}${at.hash}`;
}

/** The shopper picked a language. */
export function chooseLanguage(lang: ShopLanguage, primary: ShopLanguage): void {
  remember(lang === primary ? null : lang);
  window.location.assign(pageIn(lang === primary ? null : lang));
}

/** An address in a language this shop doesn't offer (it was switched off, or typed) opens the shop's own page. */
export function leaveLanguage(): void {
  remember(null);
  window.location.replace(pageIn(null));
}

/** Before anything is drawn: go to the language this shopper chose, or get its words. False when the page is leaving. */
export async function startLanguage(): Promise<boolean> {
  const { rest } = splitLanguage(window.location.pathname);
  if (/^\/admin(\/|$)/.test(rest) || new URLSearchParams(window.location.search).get("preview") === "true" || window.parent !== window) return true;
  if (!ADDRESS_LANGUAGE) {
    const chosen = remembered();
    if (!chosen) return true;
    window.location.replace(pageIn(chosen));
    return false;
  }
  remember(ADDRESS_LANGUAGE);
  document.documentElement.lang = LANGUAGE_LOCALES[ADDRESS_LANGUAGE];
  await loadLanguageWords(ADDRESS_LANGUAGE);
  return true;
}
