// The owner's own Text & labels in another language (inShopperLanguage.ts). A button they renamed ("Pop it in the basket")
// gives way to the built-in word of the language being read, which every shopper there understands. The words that are the
// shop's own voice (its name, its about line) stay as written until the owner writes them in that language too.
import { FRENCH_COPY } from "./frenchCopy";
import { builtInWord } from "./storeCopy";
import type { ShopLanguage, WebsiteWords } from "../../../shared/shopLanguages";

/** Text & labels that are the shop's voice, not a control: kept until translated, and listed for the owner to write. */
export const OWN_VOICE = new Set([
  "siteName", "siteDefaultTitle", "siteDefaultDescription", "seoTopics", "newsletterHeading", "newsletterText", "footerAbout", "footerCopyright", "footerWordmark",
  "footerLocation", "footerHours", "loadingTag", "loadingWordmarkA", "loadingWordmarkB", "loadingSub", "loadingStatus", "ucTag", "ucHeading", "ucHeadingAccent", "ucBody",
  "ucFootnote", "ucSoonBody", "maintenanceTitle", "maintenanceMessage", "maintenanceFooter", "journalTitle", "journalDescription", "historyBody", "historySubtext",
  "collectionIntroPublications", "collectionIntroBooks", "collectionIntroZines",
]);

export function ownersOwnWords(design: any, lang: ShopLanguage, words: WebsiteWords | null): { copy: Record<string, string>; flat: (design: any) => any } {
  const to = new Map((words?.words || []).map((row) => [row.from, row.to]));
  const gives = (key: string, value: string) => !to.has(value) && !!builtInWord(lang, key)
    && (!OWN_VOICE.has(key) || (lang !== "fr" && value === FRENCH_COPY[key]));
  const copy: Record<string, string> = {};
  for (const [key, value] of Object.entries((design?.copy || {}) as Record<string, unknown>)) {
    if (typeof value !== "string" || gives(key, value)) continue;
    copy[key] = to.get(value) ?? value;
  }
  // Text & labels saved the old way, straight on the design.
  const flat = (from: any) => {
    const drop = Object.keys(from).filter((key) => typeof design?.[key] === "string" && design[key] && gives(key, design[key]));
    return drop.length ? Object.fromEntries(Object.entries(from).filter(([key]) => !drop.includes(key))) : from;
  };
  return { copy, flat };
}
