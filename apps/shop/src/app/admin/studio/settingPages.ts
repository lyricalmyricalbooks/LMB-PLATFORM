// Where a setting or a shop word can be seen, so picking it in Find turns the page in the preview to it. Pure.
import type { StudioOverlay } from "../../features/site/studioOverlay";
import { CATEGORY_PAGES } from "./settingsMap";

export type ShowsOn = { template?: string; overlay?: StudioOverlay };

/** The parts of built-in pages (storefrontRegions › REGION_GROUPS). */
const PART_PAGES: Record<string, string> = {
  catalogElements: "storefront", productContent: "productPage", reviewsLayout: "productPage", wishlistLayout: "wishlistPage", accountLayout: "accountPage",
  trackingLayout: "trackingPage", bookingsLayout: "bookingsPage", eventsLayout: "eventsPage", classesLayout: "classesPage", supportLayout: "supportPage",
  membershipLayout: "membershipPage", rentalsLayout: "rentalsPage", setsLayout: "setsPage", journalLayout: "journalPage",
  stripePaymentLayout: "cartPage", checkoutLayout: "cartPage", recoveryLayout: "page404",
};
const WORD_PAGES: Record<string, ShowsOn> = {
  "Product page": { template: "productPage" }, Reviews: { template: "productPage" }, Checkout: { template: "cartPage" }, Cart: { overlay: "cart" },
  "Before your first products": { template: "heroPage" }, "Catalog & empty states": { template: "storefront" }, "Search & filters": { template: "storefront" }, "Collection & wishlist pages": { template: "collectionPage" },
  "Customer account": { template: "accountPage" }, "Order tracking": { template: "trackingPage" }, "Bookings page": { template: "bookingsPage" },
  "Events page": { template: "eventsPage" }, "Classes page": { template: "classesPage" }, "Support page": { template: "supportPage" },
  "Membership page": { template: "membershipPage" }, "Rentals page": { template: "rentalsPage" }, "Pick a set page": { template: "setsPage" },
  "Blog page": { template: "journalPage" }, "Cookie banner": { overlay: "cookie" },
};
/** Words whose group is spread over several pages. */
const WORD_KEYS: [RegExp, ShowsOn][] = [
  [/^wishlist/, { template: "wishlistPage" }], [/^notFound/, { template: "page404" }], [/^search/, { overlay: "search" }],
];
/** Product cards and their badges are on all of these, so the page being looked at stays. */
const CARD_PAGES = new Set(["heroPage", "storefront", "collectionPage"]);
const CARD_GROUPS = new Set(["products", "labels"]);

export const styleShowsOn = (group: string): ShowsOn => CATEGORY_PAGES[group] || (PART_PAGES[group] ? { template: PART_PAGES[group] } : {});
export const wordShowsOn = (group: string, key = ""): ShowsOn =>
  WORD_KEYS.find(([test]) => test.test(key))?.[1] || WORD_PAGES[group] || {};

/** The page to turn to, or undefined when what is on screen already shows it (or it is on every page). */
export function pageToTurnTo(shows: ShowsOn, now: string, available: string[], group = ""): string | undefined {
  const want = shows.template;
  if (!want || !available.includes(want)) return undefined;
  const base = now.split("~")[0];
  if (base === want || (want === "page" && now.startsWith("page:")) || (CARD_GROUPS.has(group) && CARD_PAGES.has(base))
    // The shop page's own parts are on a category's and a collection's page too, and its banner is only there.
    || (group === "catalogElements" && base === "collectionPage")) return undefined;
  return want;
}
