// The places of the designer: everything a shop owner can change, sorted by the thing it changes. Find shows this
// list before a word is typed, and offers the matching places above single settings once one is.
import type { SearchEntry } from "./studioSearch";
import { filterPlace, type StudioFeatures } from "./studioFeatures";

export type StudioPlace = {
  title: string;
  /** Opens it: "nav:parts", "header:main", "footer:links", "bag", "action:history", or a click-to-edit target ("style:…", "copy:…"). */
  go: string;
  /** The page the designer turns to first, so the change can be seen. */
  page?: string;
  /** Other words an owner may type for it. */
  words?: string;
};
const p = (title: string, go: string, words?: string, page?: string): StudioPlace => ({ title, go, words, page });

export const STUDIO_PLACES: { id: string; title: string; places: StudioPlace[] }[] = [
  { id: "page", title: "This page", places: [
    p("Parts, top to bottom", "nav:parts", "sections order move reorder structure outline"), p("Add a part", "nav:add", "new section block insert"), p("All pages", "nav:pages", "page list new page")] },
  { id: "look", title: "The look", places: [
    p("Whole look", "nav:look", "theme style change everything"), p("Colours", "style:colors", "palette background text"), p("Fonts", "style:type", "typography letters headings"),
    p("Buttons", "style:buttons", "shape outline filled"), p("Space and width", "style:layout", "spacing margins padding wide narrow"), p("Movement", "style:effects", "animation scroll motion")] },
  { id: "header", title: "Top of every page", places: [
    p("Header", "header:main", "top bar layout"), p("Logo or shop name", "header:logo", "brand picture"), p("Menu", "header:links", "navigation links dropdown"), p("Announcement bar", "header:announcement", "strip banner notice")] },
  { id: "footer", title: "Bottom of every page", places: [
    p("Footer", "footer:main", "bottom layout"), p("Newsletter sign-up", "footer:signup", "email subscribe"), p("Social links", "footer:social", "instagram facebook tiktok"), p("Payment icons", "footer:payment", "visa cards wallets")] },
  { id: "products", title: "Products", places: [
    p("Product cards", "style:products", "grid photo price columns catalogue", "storefront"), p("Shop page title and categories", "style:catalog", "catalogue heading filter", "storefront"), p("Sale and sold out badges", "style:labels", "label sticker new preorder", "storefront"),
    p("Product page", "style:productPage", "photos gallery layout details", "productPage"), p("Price and Add to bag", "style:productCard", "buy box cart button size", "productPage"), p("Product page words", "copy:Product page", "text stock tabs", "productPage"), p("Reviews", "copy:Reviews", "stars rating", "productPage")] },
  { id: "bag", title: "Bag and checkout", places: [
    p("Bag", "bag", "cart basket drawer", "storefront"), p("Checkout page", "style:checkout", "payment colours", "cartPage"), p("Thank-you page", "paid", "order confirmed confirmation after paying receipt", "cartPage"), p("Empty bag page", "trouble:empty", "nothing in cart basket no products", "cartPage"), p("Card didn’t go through message", "trouble:coCardPaymentError", "refused declined failed", "cartPage"), p("Payment still processing page", "paid:processing", "bank debit pending waiting finalizing after paying", "cartPage"), p("Paying later page", "paid:later", "e-transfer cash cheque bank transfer payment instructions manual unpaid", "cartPage"), p("Checkout words", "copy:Checkout", "text shipping delivery", "cartPage"),
    p("Order tracking", "copy:Order tracking", "where is my order", "trackingPage"), p("Customer accounts", "style:accounts", "sign in login past orders", "accountPage")] },
  { id: "words", title: "Words and photos", places: [
    p("All words", "nav:text", "text labels copy wording"), p("Photos", "nav:media", "images pictures upload library")] },
  { id: "over", title: "Messages over the page", places: [
    p("Pop-up", "style:popup", "welcome offer window"), p("Small messages", "style:toasts", "added to bag toast notice"), p("Cookie notice", "copy:Cookie banner", "privacy consent")] },
  { id: "publish", title: "Before and after publishing", places: [
    p("Website check", "action:check", "problems mistakes links"), p("Earlier versions", "action:history", "history restore undo go back"), p("See it as a shopper", "action:preview-tab", "preview view website new tab"), p("Plan changes for a date", "action:schedule", "calendar schedule later")] },
];

/** Places and actions that require a real shop (hidden/guarded while designing before sign-up). */
export const SHOP_ONLY_PLACES = new Set(["nav:media", "action:history", "action:schedule", "action:preview-tab"]);
export const SHOP_ONLY_ACTIONS = new Set(["publish", "discard", "history", "schedule", "try-first", "preview-tab", "fill-page-seo"]);

/** Place groups filtered for the current mode and enabled features. */
export const placesFor = (beforeShop?: boolean, features?: StudioFeatures) => STUDIO_PLACES
  .map(g => ({
    ...g,
    places: g.places
      .filter(x => !beforeShop || !SHOP_ONLY_PLACES.has(x.go))
      .map(x => (features ? filterPlace(features, x) : x))
      .filter((x): x is StudioPlace => x !== null),
  }))
  .filter(g => g.places.length > 0);

/** The same places as search entries, so the words an owner types are understood the same way as for settings. */
export const PLACE_ENTRIES: SearchEntry[] = STUDIO_PLACES.flatMap(g => g.places.map(x => ({
  id: `place:${x.go}`, kind: "area" as const, title: x.title, where: g.title, keywords: x.words || "", target: { type: "place" as const, go: x.go, page: x.page },
})));

const NOT_A_PLACE = /^(designer|style|look|every setting|text & labels|more choices)$/i;
/** "Style › Every setting › Product page › Price" as an owner needs it: "Product page › Price". */
export const shortTrail = (trail: string) => trail.split(" › ").filter(x => !NOT_A_PLACE.test(x.trim())).filter((x, i, a) => x !== a[i - 1]).slice(-2).join(" › ");
/** A setting's name without what only its own box needs, or a long aside: "Price size · desktop (0 = automatic)" reads "Price size, on computers". */
export const plainName = (title: string) => title
  .replace(/\s*\((?=[^)]*(=|automatic|blank|empty|leave))[^)]*\)/gi, "")
  .replace(/\s*\([^)]{25,}\)/g, "")
  .replace(/\s*·\s*desktop\b/i, ", on computers").replace(/\s*·\s*tablet\b/i, ", on tablets").replace(/\s*·\s*(phone|mobile)\b/i, ", on phones");
/** The controls for one small piece of a page ("Fine-tune one element"): useful when asked for by name, noise above the real setting. */
export const oneSmallPiece = (e: SearchEntry) => /fine-tune/i.test(e.trail || e.where) || (e.target.type === "style" && Boolean(e.target.key?.startsWith("regions.")));
