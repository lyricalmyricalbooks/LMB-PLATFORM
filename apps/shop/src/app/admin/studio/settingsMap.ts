// How Studio presents its (very many) controls to a shop owner — a pure, UI-free map.
//
// Nothing here adds or removes a control: it only decides WHERE each existing Theme setting and
// Text & labels group appears (task-based headings, sub-sections inside big groups) and which values
// differ from the defaults ("changed" badges, "What I've changed", Reset to default). Every
// STYLE_GROUPS / COPY_SCHEMA group must sit under exactly one heading (settingsMap.test.ts), and any
// field not listed in a sub-section still shows under "More settings", so editing power is unchanged.

import { REGION_GROUPS } from "../../features/site/storefrontRegions";
import type { StudioOverlay } from "../../features/site/studioOverlay";
import { readStyle, type StyleField, type StyleGroup } from "./styleSchema";
import type { TopicIcon } from "./topicSpec";

/** Studio-only categories that are not STYLE_GROUPS (they have bespoke panels in StudioEditor). */
export const EXTRA_STYLE_CATEGORIES: Record<string, { title: string; blurb: string }> = {
  paymentIcons: { title: "Payment icons", blurb: "Which card and wallet logos the footer shows." },
};

export type SettingsHeading = {
  id: string; title: string; blurb: string; groups: string[]; advanced?: boolean;
  /** Starts a band of headings ("Site-wide design", "Parts of your shop"). */
  band?: string;
};

const REGION_IDS = REGION_GROUPS.map((g) => g.id);

/**
 * Style home, in the order a shopper meets the shop: the top of every page, the shop and
 * book pages, the bag and checkout, custom pages, the bottom of every page, pop-ups — then the
 * whole-site look (colours, fonts, buttons: one change restyles everything) and the advanced tools.
 * Each part is also editable by clicking it in the preview.
 */
export const THEME_HEADINGS: SettingsHeading[] = [
  { id: "top", band: "Parts of your shop, top to bottom", title: "Top of every page",
    blurb: "What shoppers see first: the announcement bar, logo and menu. Tip: click one in the preview to edit it there.",
    groups: ["header", "logo", "navlinks"] },
  { id: "shop", title: "Shop and product pages", blurb: "The grid of books, each book card, and each book's own page.",
    groups: ["products", "catalog", "catalogLayout", "labels", "productPage", "productCard"] },
  { id: "buy", title: "Bag, checkout & accounts", blurb: "Everything after a shopper presses Add to bag.",
    groups: ["cartDrawer", "checkout", "accounts"] },
  { id: "pages", title: "Custom pages & features", blurb: "Pages like About or Journal, and switching whole features on or off.",
    groups: ["customPages", "bookingsPage", "elements"] },
  { id: "bottom", title: "Bottom of every page", blurb: "The footer: links, social icons and small print.",
    groups: ["footer", "paymentIcons"] },
  { id: "popups", title: "Pop-ups & notices", blurb: "Windows and little messages that appear on top of the page.",
    groups: ["popup", "toasts"] },
  { id: "system", band: "Whole-site look", title: "", blurb: "Presets, colours, fonts, buttons and spacing used on every page. One change restyles the whole shop.",
    groups: ["colors", "schemes", "type", "buttons", "layout", "drawing", "effects", "riso", "tokens", "smallPrint"] },
  { id: "elements", band: "Advanced", title: "Fine-tune one element at a time", advanced: true,
    blurb: "Spacing, size, borders and visibility for a single element, per screen size. Quicker: click the element in the preview.",
    groups: REGION_IDS },
  { id: "code", title: "Custom code", advanced: true, blurb: "Your own CSS or scripts (public pages only).", groups: ["code"] },
];

/**
 * The little shop drawing at the top of Style: each block names a heading above and jumps
 * to it. `shape` only decides how the block is drawn. Pure data so the test can check every
 * block points at a real heading.
 */
export type ShopMapBlock = { heading: string; label: string; note: string; shape: "bar" | "body" | "foot" | "float" | "look" };
export const SHOP_MAP: ShopMapBlock[] = [
  { heading: "top", label: "Top of every page", note: "Announcement bar · logo · menu", shape: "bar" },
  { heading: "shop", label: "Shop and product pages", note: "Book grid · book page", shape: "body" },
  { heading: "buy", label: "Bag & checkout", note: "Bag · checkout · accounts", shape: "body" },
  { heading: "pages", label: "Custom pages", note: "About · Journal · features", shape: "body" },
  { heading: "bottom", label: "Bottom of every page", note: "Footer links · social", shape: "foot" },
  { heading: "popups", label: "Pop-ups & notices", note: "Pop-up · “Added to bag”", shape: "float" },
  { heading: "system", label: "Whole-site look", note: "Colours · fonts · buttons", shape: "look" },
];

/**
 * Where each part-of-the-shop category can be seen, for "Show on page": the page to open (none =
 * stay on the current page) and a pop-over to open first. Studio then selects the first part on that
 * page linked to the category, in the inspector.
 */
export const CATEGORY_PAGES: Record<string, { template?: string; overlay?: StudioOverlay }> = {
  header: {}, logo: {}, navlinks: {}, footer: {}, paymentIcons: {}, popup: { overlay: "popup" },
  products: { template: "storefront" }, catalog: { template: "storefront" }, labels: { template: "productPage" },
  catalogLayout: { template: "storefront" }, productPage: { template: "productPage" }, productCard: { template: "productPage" },
  cartDrawer: { overlay: "cart" }, checkout: { template: "cartPage" }, accounts: { template: "accountPage" },
  customPages: { template: "page" }, bookingsPage: { template: "bookingsPage" },
};

/** One plain-English line under each category name (falls back to the group's own hint). */
export const GROUP_BLURBS: Record<string, string> = {
  colors: "The main colours of every page: background, text, buttons and links.",
  schemes: "Ready-made colour pairs you can give to a section, book cards, the buy box or the bag.",
  toasts: "The little message that pops up after “Added to bag” or “Removed · Undo”: where, how big, what colour.",
  popup: "The window that opens over the page (a welcome or offer): when it opens, how often, where and how wide.",
  type: "The fonts and text sizes used on every page.",
  buttons: "How buttons look everywhere: style, colours and rounded corners.",
  logo: "Your logo or shop name at the top, plus the picture shown when someone shares your shop.",
  riso: "Which template draws your shop, and its outlines, shadows, ruled lines, photo frames and footer curve.",
  effects: "Animations when the page loads or scrolls, and what happens when you hover.",
  header: "The strip at the very top: its layout and colours, the announcement bar, and the search, wishlist and bag icons.",
  navlinks: "The menu links in the header: their size, colour and spacing, and the drop-down menus.",
  footer: "The bottom of every page: its layout, link groups, social icons and what it shows.",
  products: "The book cards in the shop: columns, photo shape, title, price and badges.",
  catalog: "The heading, category buttons and search bar above the book grid.",
  labels: "The small tags on books: Sale, New, Pre-order, Coming soon and Sold out.",
  productPage: "A book's own page: photo layout, the Add to bag button and extras.",
  productCard: "The bordered box with the price and Add to bag, plus the Description and Details tabs.",
  catalogLayout: "The big title at the top of the shop page, how covers are cropped, and menu spacing.",
  cartDrawer: "The bag that slides in from the side: size, colours, book rows and the checkout button.",
  checkout: "The checkout page: colours, fonts, form fields and what the order summary shows.",
  accounts: "Turn customer accounts (sign-in and order history) on or off.",
  bookingsPage: "The Book a time page: a calm menu of your services, or a bold card for each.",
  customPages: "One look for every page you create (About, Journal…): title, text, width and the line under the title.",
  layout: "How wide your content is and the space around it.",
  drawing: "A picture of your own that can sit in the footer, on the missing page and in the phone menu.",
  tokens: "Shop-wide scales for text size, spacing, rounded corners and the keyboard focus ring.",
  smallPrint: "The tiny labels and captions across the shop, all at once.",
  elements: "Switch whole parts on or off: Recently viewed, breadcrumbs, the cookie banner and the under-construction page.",
  code: "Your own CSS or scripts (public pages only).",
};

export const blurbFor = (group: StyleGroup | undefined, id: string): string =>
  EXTRA_STYLE_CATEGORIES[id]?.blurb ?? GROUP_BLURBS[id] ?? group?.hint ?? "";

/** A category's name as owners read it: "Blog · layout & elements" is "Blog". */
export const categoryTitle = (id: string, title?: string): string => (EXTRA_STYLE_CATEGORIES[id]?.title || title || id).replace(/ · (content )?layout.*$/, "");

/** The picture beside each category, on the "Every setting" and "Text & labels" homes. */
export const CATEGORY_ICONS: Record<string, TopicIcon> = {
  header: "layout", logo: "logo", navlinks: "menu", products: "card", catalog: "search", catalogLayout: "letters", labels: "tag", productPage: "photo", productCard: "box",
  cartDrawer: "button", checkout: "price", accounts: "eye", customPages: "lines", bookingsPage: "clock", elements: "eye", footer: "layout", paymentIcons: "price", popup: "card", toasts: "words",
  colors: "colour", schemes: "colour", type: "letters", buttons: "button", layout: "space", drawing: "photo", effects: "move", riso: "edges", tokens: "order", smallPrint: "letters", code: "code",
  catalogElements: "search", productContent: "photo", wishlistLayout: "star", accountLayout: "inside", trackingLayout: "move", bookingsLayout: "clock", eventsLayout: "tag", classesLayout: "order", supportLayout: "star",
  membershipLayout: "tag", rentalsLayout: "clock", setsLayout: "card", journalLayout: "lines", membersOnlyLayout: "eye", passwordPageLayout: "edges", stripePaymentLayout: "price", checkoutLayout: "price", searchLayout: "search",
  reviewsLayout: "star", recoveryLayout: "soldOut", overlayLayout: "move",
  "Site & sharing": "link", Header: "menu", Footer: "layout", Newsletter: "mail", "Cookie banner": "eye", Sections: "list",
  "Catalog & empty states": "card", "Collection & wishlist pages": "star", "Search & filters": "search", "Product page": "photo", Reviews: "star",
  Cart: "button", Checkout: "price", "Order tracking": "move", "Bookings page": "clock", "Link page": "link", "Events page": "tag", "Classes page": "order", "Support page": "star", "Membership page": "tag", "Rentals page": "clock", "Pick a set page": "card", "Customer account": "inside",
  "Blog page": "lines", "Before your first products": "star", "Custom pages & 404": "soldOut", "Loading screen": "move", "Under construction": "clock", "Maintenance page": "clock",
};

/** The first few things in a category, so the right one is found without opening each: "Layout, colours". */
export function categoryHint(titles: string[], most = 28): string {
  const said = titles.map((t, i) => (i && !/^[“"A-Z]{2}|^[“"]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t));
  let n = said.length; while (n > 1 && said.slice(0, n).join(", ").length > most) n--;
  return said.slice(0, n).join(", ");
}

// ── "Changed from default" ────────────────────────────────────────────────

const same = (a: any, b: any) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** The value Reset to default restores: the site's default design, else nothing (= storefront default). */
export const defaultFor = (field: StyleField, defaults: any) => readStyle(defaults, field.key);

/** True when the owner (or a theme preset) set this control to something other than its default. */
export function isChanged(field: StyleField, design: any, defaults: any): boolean {
  const value = readStyle(design, field.key);
  if (value === undefined || value === null) return false;
  const base = defaultFor(field, defaults) ?? field.defaultValue;
  if (value === "" && (base === undefined || base === null || base === "")) return false;
  return !same(value, base);
}

export function changedFields(group: StyleGroup, design: any, defaults: any): StyleField[] {
  return group.fields.filter((f) => isChanged(f, design, defaults));
}

/** Changed-field counts for every category, plus the total (for badges and "What I've changed"). */
export function changedCounts(groups: StyleGroup[], design: any, defaults: any): { byGroup: Record<string, number>; total: number } {
  const byGroup: Record<string, number> = {};
  let total = 0;
  for (const g of groups) {
    const n = changedFields(g, design, defaults).length;
    if (n) { byGroup[g.id] = n; total += n; }
  }
  return { byGroup, total };
}

// ── Text & labels ─────────────────────────────────────────────────────────

export const TEXT_HEADINGS: { id: string; title: string; groups: string[] }[] = [
  { id: "everywhere", title: "Across the whole shop", groups: ["Site & sharing", "Header", "Footer", "Newsletter", "Cookie banner", "Sections"] },
  { id: "shop", title: "Shop and product pages", groups: ["Catalog & empty states", "Collection & wishlist pages", "Search & filters", "Product page", "Reviews"] },
  { id: "buy", title: "Bag, checkout & accounts", groups: ["Cart", "Checkout", "Order tracking", "Bookings page", "Events page", "Classes page", "Support page", "Membership page", "Rentals page", "Pick a set page", "Customer account"] },
  { id: "special", title: "Special pages & messages", groups: ["Link page", "Blog page", "Before your first products", "Custom pages & 404", "Loading screen", "Under construction", "Maintenance page"] },
];

export const TEXT_BLURBS: Record<string, string> = {
  "Site & sharing": "Your shop name, default page title and description for search and sharing.",
  Header: "Menu words, the phone menu button and header labels.",
  Footer: "Footer headings, policy links and small print.",
  Newsletter: "The email sign-up box.",
  "Cookie banner": "The cookie consent message and its buttons.",
  Sections: "Fallback words used inside page sections.",
  "Catalog & empty states": "Shop heading and the message when nothing matches.",
  "Collection & wishlist pages": "Category pages and the saved-books page.",
  "Search & filters": "The search box, filter and sort words.",
  "Product page": "Add to bag, stock lines, tabs and other book-page words.",
  Reviews: "Review form, ratings and moderation messages.",
  Cart: "The bag: heading, totals, buttons and empty-bag message.",
  Checkout: "Every checkout step, field, error and the payment area.",
  "Order tracking": "The order-tracking page and its status messages.",
  "Bookings page": "The page where customers book an appointment, and their booking link.",
  "Link page": "The page behind the link in your Instagram bio.",
  "Events page": "The page where customers see your events, get tickets and find their ticket codes.",
  "Classes page": "The page where customers see your class timetable and pick a class to sign up for.",
  "Support page": "The page where people give your shop a gift or a tip, and the thank-you they see after.",
  "Membership page": "The page listing your membership plans, where people join.",
  "Rentals page": "The page where people pick something to rent, choose when, and pay.",
  "Pick a set page": "The shelf of an offer like Any three for $60, and its lines in the bag and on product pages.",
  "Customer account": "Sign-in, account pages and their messages.",
  "Blog page": "The page that lists your posts, and each post.",
  "Before your first products": "What shoppers read while your shop has fewer than four products. See it as a shopper with the eye at the top.",
  "Custom pages & 404": "Missing-page message and custom-page helper words.",
  "Loading screen": "Words on the loading splash.",
  "Under construction": "The 'coming soon' page.",
  "Maintenance page": "The page shown while the shop is paused.",
};

/** Labels the owner rewrote (including deliberately blank ones). */
export function changedCopyCount(fields: { key: string }[], design: any): number {
  return fields.filter((f) => typeof design?.copy?.[f.key] === "string").length;
}
