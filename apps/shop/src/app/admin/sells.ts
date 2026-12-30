// What a shop sells (plan 10.1, 28 October 2026): sign-up's "What do you sell?" answer (signup/form.js PUBLISHES,
// stored as `firstWeek/start` › `publishes`) shapes a new platform shop for what it sells.
//
// - A book answer (books, zines, comics, a mix), a skipped one or an unknown one changes nothing: today's words,
//   today's book fields, today's looks. That is the books-shop rule of plan 10.20.
// - Any other answer starts new products as that kind (the product editor's Product type) and, when the owner picks a
//   look (Choose your look, plan 6.3), puts starter words in the draft's Text & labels: "book" becomes "product" or
//   "item", "author" becomes "maker", the publishing-house blurbs become a plain shop's. Words the owner already
//   wrote are kept, and every starter word stays editable in Studio › Text & labels.
// Pure, so the welcome, the product editor and the tests share it.

import { DEFAULT_COPY } from "../features/site/storeCopy";
import { PLACEHOLDER_INSTAGRAM } from "../features/site/constants";
import { DEFAULT_SHOP_NAME, shopName } from "../../shared/shopIdentity";
import { DEFAULT_ANNOUNCEMENT, DEFAULT_HERO_SUBTITLE, DEFAULT_SHOP_DESCRIPTION, LEGACY_ANNOUNCEMENT, LEGACY_HERO_SUBTITLE, LEGACY_SHOP_DESCRIPTION } from "./defaultSettings";
import { firstHomeWords, isStartingWords } from "../../shared/firstWords";
import { sellsBooks, sellsServices, unusedBookMenu, wordsFor } from "../../shared/shopSells";

// The answers and the books-shop rule live in src/shared/shopSells.ts, which the server's emails use too.
export { SELLS, sellsBooks, startingKind } from "../../shared/shopSells";
export type { Sells } from "../../shared/shopSells";

/** What the shop sells now: the owner's own choice in Settings (`sells`) first, else the sign-up answer (`publishes`). */
export function currentSells(doc?: { sells?: string | null; publishes?: string | null } | null): string | null {
  return doc?.sells || doc?.publishes || null;
}

/** Text & labels keys that only show for books (book details, e-books, formats), so they keep their book words. */
export const BOOK_ONLY_COPY = new Set([
  "specPublished", "specPublisher", "specIsbn", "filterFormat_paperback", "filterFormat_hardcover", "filterFormat_ebook", "filterAuthorLabel",
  "accountEbook", "accountDigitalTitle", "accountDigitalText", "trackDigitalFormat",
]);

/** Starter words written out in full: the publishing-house blurbs and the short labels. */
const WRITTEN: Record<string, string> = {
  siteName: "Your Shop",
  siteDefaultTitle: "{name} — Independent shop",
  siteDefaultDescription: "{name} is an independent shop of carefully made things.",
  seoTopics: "",
  seoWishlistDescription: "Things you've saved for later from {name}.",
  seoBookLoadingTitle: "Product",
  seoAllTitle: "All products",
  seoAllDescription: "Everything {name} sells, in one place.",
  seoCollectionDescription: "Browse the {category} collection from {name}.",
  cartBoxSetIncludes: "Includes {count} items",
  relatedHeading: "You may also like",
  cartTabReminder: "({count}) Your picks are waiting",
  newsletterText: "New arrivals, limited runs and shop news — delivered quietly.",
  footerAbout: "An independent shop of carefully made things.",
  footerConnectHeading: "Help",
  pdpAskToggle: "Ask a question about this product",
  qaQuestionPlaceholder: "Ask about sizes, materials or delivery…",
  bookNotFound: "Product not found",
  categoryFallback: "Product",
  catalogEmpty: "No products match these filters.",
  catalogShowMore: "Show more",
  historyBody: "{name} is an independent shop. We make and choose every piece with care, from the first idea to the parcel at your door.",
  historySubtext: "Independent, small-batch and made to last.",
  loadingSub: "Shop / new arrivals",
  secondaryNavigationAria: "Shop information",
  collectionIntroPublications: "Everything from {name} in one place.",
  collectionIntroBooks: "",
  collectionIntroZines: "",
  wishlistSharedNote: "Someone shared these picks with you",
  filterSearchPlaceholder: "Search by name, maker, category…",
  filterSortAria: "Sort products",
  filterBarAria: "Filter products",
  searchPlaceholder: "Products, makers, collections…",
  searchBooksLabel: "Products",
  searchArtistBooks: "{count} products",
  searchArtistBook: "1 product",
  searchNoResultsHint: "Check the spelling, or try a maker's name, a product name or a colour.",
  trackEmailPlaceholder: "e.g. you@example.com",
  accountSubtitle: "Sign in to track your orders and check out faster.",
  coAccountText: "Sign in with {email} to follow your delivery and check out faster next time.",
  coErrEmailFormat: "Check your email address — we send your receipt there.",
  coErrFieldEmail: "Enter your email address — we send your receipt there.",
  reviewsEmpty: "Be the first to share your thoughts on this product.",
  qaEmpty: "No questions yet. Ask about options, materials, or shipping.",
  // Counting and choosing words (4 November 2026): copies, titles and editions are a book shop's.
  pdpInBagOne: "1 already in your bag",
  pdpInBagMany: "{count} already in your bag",
  pdpQuoteToggle: "Ordering many? Ask for a quote",
  pdpQuoteQuantity: "How many",
  pdpQuoteInvalid: "Please add your name, a valid email and how many you need.",
  pdpAddOnsTotal: "With extras: {price} each",
  bookFormatLabel: "Option",
  pdpEditionChoose: "Choose an option",
  pdpEditionMissing: "Please choose an option first.",
  productDescriptionLabel: "ABOUT THIS PRODUCT",
  specEdition: "Option",
  trackAddEdition: "Option",
  catalogCountOne: "{count} product",
  catalogCountMany: "{count} products",
  searchNoBooks: "No products match.",
};

/** The line under the shop's name in a services shop's footer. */
export const SERVICES_ABOUT = "See our services and book a time online, any time.";

/** A services shop's starter words where a goods shop's would talk about made things (bookings plan 4, fix 2). */
const SERVICES_WRITTEN: Record<string, string> = {
  siteDefaultTitle: "{name} — Book online",
  siteDefaultDescription: "{name}: see our services and book a time online.",
  footerAbout: SERVICES_ABOUT,
  newsletterHeading: "Stay in touch",
  newsletterText: "News, openings and offers — now and then.",
};

/** Longer defaults where only a few words change: each pair must still match the default (the tests check). */
export const SWAPPED: Record<string, [string, string][]> = {
  trackPreorder: [["the last book", "the last item"]],
  trackPreorderTba: [["the book is out", "the item is out"]],
  trackReturn_inspected: [["Books inspected", "Items inspected"]],
  trackReqOpenReturn: [["send the books back", "send the items back"]],
  coShipMethodNote: [["these books", "these items"]],
  coFulfillmentTaxLocation: [["collected books", "collected items"]],
  coPreorderNotice: [["the last book", "the last item"]],
  coPreorderNoticeTba: [["the book is out", "the item is out"]],
  coBelowMinimum: [["another book", "another item"]],
  coHoldWarning: [["copies of one book", "of one item"], ["{count} copies of", "{count} of"]],
  coHoldLimit: [["as many copies set aside", "as many items set aside"]],
  coHoldWarningUnits: [["{count} copies in total", "{count} items in total"], ["{limit} copies at a time", "{limit} items at a time"]],
};

const swapped = (key: string) =>
  SWAPPED[key].reduce((text, [from, to]) => text.split(from).join(to), DEFAULT_COPY[key] || "");

/** The starter words for an answer, Text & labels key → words. Empty for a books shop. */
export function starterWords(answer?: string | null): Record<string, string> {
  if (sellsBooks(answer)) return {};
  const words: Record<string, string> = { ...WRITTEN, ...(sellsServices(answer) ? SERVICES_WRITTEN : {}) };
  for (const key of Object.keys(SWAPPED)) words[key] = swapped(key);
  return words;
}

/** The design with the answer's starter words under the owner's own: a key the owner already set is kept. */
export function withStarterWords<T extends Record<string, any>>(design: T, answer?: string | null): T {
  const words = starterWords(answer);
  // Read in another language (features/site/inShopperLanguage.ts), the shop has that language's own words already.
  if (!Object.keys(words).length || (design?.__shopperLang && design.__shopperLang !== "en")) return design;
  return { ...design, copy: { ...words, ...(design?.copy || {}) } };
}

/** Starter words of ours that a design may still carry, replaced on 24 December 2026: they read as today's words. */
const RETIRED: Record<string, string> = { ucTag: "Workshop is busy", ucFootnote: "{name} — made with care" };
const withoutRetired = <T extends Record<string, any>>(design: T): T => {
  const copy = design.copy;
  if (!copy || typeof copy !== "object" || !Object.keys(RETIRED).some(key => copy[key] === RETIRED[key])) return design;
  return { ...design, copy: Object.fromEntries(Object.entries(copy).filter(([key, text]) => RETIRED[key] !== text)) };
};

/**
 * The design shoppers read, in the words of what the shop sells now (settings/website `sells`, which the server copies
 * from Settings › What you sell and the sign-up answer). A shop that sells something else gets the starter words under
 * its own; a shop that sells books again drops the starter words an earlier answer left (they are ours, not the
 * owner's: a word the owner changed is kept). No answer (an older shop the server hasn't copied yet) changes nothing.
 */
export function withShopWordsFor<T extends Record<string, any> | null | undefined>(saved: T, answer?: string | null): T {
  if (!saved) return saved;
  const design = withoutRetired(saved as Record<string, any>) as T & object;
  if (!answer) return design;
  if (!sellsBooks(answer)) return withStarterWords(design as Record<string, any>, answer) as T;
  const copy = (design as Record<string, any>).copy;
  if (!copy || typeof copy !== "object") return design;
  const ours = [starterWords("other"), starterWords("services")];
  const kept = Object.fromEntries(Object.entries(copy).filter(([key, text]) => !ours.some(words => key in words && text === words[key])));
  return Object.keys(kept).length === Object.keys(copy).length ? design : { ...design, copy: kept } as T;
}

/** The banner a shop starts with until its owner writes one: its kind's own line (books, other things or services). */
export function startingBanner(answer?: string | null): string {
  if (sellsServices(answer)) return SERVICES_ANNOUNCEMENT;
  return answer && !sellsBooks(answer) ? GOODS_ANNOUNCEMENT : DEFAULT_ANNOUNCEMENT;
}

/**
 * A starter's banner belongs to its made-up sample brand ("Free shipping on orders over $150"), so a real shop never
 * goes live promising it: the shop starts with its own kind's banner instead (Studio › Style › Announcement bar).
 * The demo and the previews keep the sample brand's line.
 */
export function withOwnBanner<T extends Record<string, any>>(design: T, theme: any, answer?: string | null): T {
  const sample = theme?.global?.announcementText;
  if (!sample || design?.announcementText !== sample) return design;
  return { ...design, announcementText: startingBanner(answer) };
}

/** The banner a shop that doesn't sell books starts with, until its owner writes one (Studio › Style › Announcement bar). */
export const GOODS_ANNOUNCEMENT = "AN INDEPENDENT SHOP OF CAREFULLY MADE THINGS";
/** The same for a services shop. */
export const SERVICES_ANNOUNCEMENT = "BOOK ONLINE ANY TIME";

const isBookHeroSubtitle = (text: unknown) => text === DEFAULT_HERO_SUBTITLE || text === LEGACY_HERO_SUBTITLE;
const isBookAnnouncement = (text: unknown) => text === DEFAULT_ANNOUNCEMENT || text === LEGACY_ANNOUNCEMENT;
const isBookDescription = (text: unknown) => text === DEFAULT_SHOP_DESCRIPTION || text === LEGACY_SHOP_DESCRIPTION;

export const typedName = (value: unknown): string => {
  const name = typeof value === "string" ? value.trim() : "";
  return name && name !== DEFAULT_SHOP_NAME ? name : "";
};

/**
 * The settings shoppers read, before the owner has changed the starting words (12 November 2026).
 * - Every shop: an unset site name is the Store name from Settings, else the name given at sign-up (`shopName` in
 *   settings/website, else the profile's), instead of the placeholder. The server's emails already did this (`pressName`).
 * - A shop that doesn't sell books: the starter words (`withShopWordsFor`), and the publishing-house banner, description
 *   and category menu are swapped for a plain shop's while they still equal the book defaults. Anything the owner typed
 *   is kept, and the stored settings are never changed.
 */
export function withShopStartFor<T extends Record<string, any>>(settings: T, signupName?: string | null): T {
  if (!settings) return settings;
  const sells = (settings as any).sells as string | undefined;
  const baseDesign: Record<string, any> = settings.design || {};
  const given = typedName(baseDesign.copy?.siteName) ? "" : typedName(settings.info?.name) || typedName(settings.shopName) || typedName(signupName);
  const named = given ? { ...baseDesign, copy: { ...(baseDesign.copy || {}), siteName: given } } : baseDesign;
  let design: Record<string, any> = withShopWordsFor(named, sells);
  // The starting hero slide is titled with the placeholder name: it follows the shop's name until the owner retitles it.
  const goods = Boolean(sells) && !sellsBooks(sells);
  const slides = design.hero?.slides;
  if (Array.isArray(slides) && slides.some((s: any) => s?.title === DEFAULT_SHOP_NAME || s?.subtitle === LEGACY_HERO_SUBTITLE || (goods && isBookHeroSubtitle(s?.subtitle)))) {
    design = { ...design, hero: { ...design.hero, slides: slides.map((s: any) => ({
      ...s,
      ...(s?.title === DEFAULT_SHOP_NAME ? { title: shopName(design) } : {}),
      ...(s?.subtitle === LEGACY_HERO_SUBTITLE ? { subtitle: DEFAULT_HERO_SUBTITLE } : {}),
      ...(goods && isBookHeroSubtitle(s?.subtitle) ? { subtitle: "NEW ARRIVALS" } : {}),
    })) } };
  }
  const out: Record<string, any> = { ...settings };
  if (settings.info && !typedName(settings.info.name)) out.info = { ...settings.info, name: shopName(design) };
  // The banner and description: the starting words for any shop, with the old one-publisher wording read as the new words.
  const services = sellsServices(sells);
  const bannerNow = services ? SERVICES_ANNOUNCEMENT : goods ? GOODS_ANNOUNCEMENT : DEFAULT_ANNOUNCEMENT;
  const starterBanner = (text: unknown) => isBookAnnouncement(text) || (services && text === GOODS_ANNOUNCEMENT);
  if (starterBanner(design.announcementText) && design.announcementText !== bannerNow) design = { ...design, announcementText: bannerNow };
  if (Array.isArray(settings.announcements) && starterBanner(settings.announcements[0]?.message) && settings.announcements[0].message !== bannerNow) {
    out.announcements = [{ ...settings.announcements[0], message: bannerNow }, ...settings.announcements.slice(1)];
  }
  if (out.info?.description === LEGACY_SHOP_DESCRIPTION) out.info = { ...out.info, description: DEFAULT_SHOP_DESCRIPTION };
  if (goods) {
    if (unusedBookMenu(design.categories, sells)) design = { ...design, categories: [] };
    if (isBookDescription(out.info?.description) || (services && out.info?.description === WRITTEN.siteDefaultDescription.replace("{name}", shopName(design)))) {
      out.info = { ...out.info, description: (services ? SERVICES_WRITTEN : WRITTEN).siteDefaultDescription.replace("{name}", shopName(design)) };
    }
  }
  // The made-up Instagram account the starting design used to carry: read as none, so shoppers aren't sent to a stranger's page.
  if (design.social?.instagram === PLACEHOLDER_INSTAGRAM) design = { ...design, social: { ...design.social, instagram: "" } };
  // Google's title and description for the home page say what the shop sells and where, until the owner writes their own.
  // A shop in two languages keeps the plain ones, which follow the shopper's language.
  const first = design.bilingual === true || design.__shopperLang ? null : firstHomeWords({ sells, city: settings.location?.city, country: settings.location?.country, language: design.language });
  if (first) {
    const name = shopName(design), saved = (key: string) => String(design.copy?.[key] ?? design[key] ?? "");
    if (isStartingWords(saved("siteDefaultTitle"), name)) design = { ...design, copy: { ...(design.copy || {}), siteDefaultTitle: first.title } };
    if (isStartingWords(String(out.info?.description ?? ""), name) && isStartingWords(saved("siteDefaultDescription"), name)) {
      design = { ...design, copy: { ...(design.copy || {}), siteDefaultDescription: first.description } };
      out.info = { ...out.info, description: first.description.replace("{name}", name) };
    }
  }
  if (design !== baseDesign) out.design = design;
  return out as T;
}

/** The setup guide's first-product step, in the shop's words. */
export function firstProductWords(answer?: string | null): { title: string; why: string } | null {
  if (sellsBooks(answer)) return null;
  return { title: "Add your first product", why: "A name, a price and a photo are enough to start. Sizes, colours and the rest can come later." };
}

// Admin words (plan 10.23): `goodsWords` lives in src/shared/shopSells.ts, which the server's reports use too.
export { goodsWords } from "../../shared/shopSells";

/** The admin's word function for a sign-up answer: unchanged for a books shop. */
export const adminWordsFor = wordsFor;
