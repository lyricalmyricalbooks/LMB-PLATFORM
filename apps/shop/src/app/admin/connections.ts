// What the shop's admin and the designer have in common (28 December 2026, Julian: "continue cross connecting the main app
// and the shop designer"). ONE list, read in both directions:
//   designer → admin   a setting's page says where the thing itself is kept, with a button that goes there (AdminLink.tsx)
//   admin → designer   a page lists where it shows on the website, each line opening that exact setting (OnYourWebsite.tsx)
// Pure, and never imports the designer: `connections.test.ts` checks that every page and every setting in it exists.
import { SPOTS } from "./helper/goTo";
import type { SettingAddress, StudioLocation } from "../lib/studioLocation";

/** Somewhere on the website: the designer's setting (`group/topic`, or `group/topic/key` for one exact setting). */
type Shown = { at: SettingAddress; label: string; /** Listed in the admin only: that page of the designer is mostly about something else. */ quiet?: true };
export type Connection = {
  /** What Dashboard's `openFromHelper` opens: a page, or `spot/<id>` for one part of it. */
  place: string;
  /** In the designer: what is kept there, and the button. */
  says: string; button: string;
  /** The same while one product's own page is shown in the designer: the button opens that product. */
  one?: { says: string; button: string };
  shown: Shown[];
  /** Its page has a website bar of its own (WebsiteVisibilityBar), so it gets no second list. */
  ownBar?: true;
};

export const CONNECTIONS: Connection[] = [
  { place: "catalog", says: "The prices themselves are set on each book.", button: "Open Books", one: { says: "The price itself is set on the book.", button: "Open this book" }, shown: [
    { at: "products/price", label: "Prices on book cards" }, { at: "productCard/price", label: "Price and stock on a book’s page" },
    { at: "products/card", label: "Book cards", quiet: true } ] },
  { place: "catalog", says: "The words themselves are written on each book.", button: "Open Books", one: { says: "The words themselves are written on the book.", button: "Open this book" }, shown: [
    { at: "productCard/description", label: "Description on a book’s page" } ] },
  { place: "inventory", says: "How many you have is kept in Inventory.", button: "Open Inventory", shown: [
    { at: "products/soldOut", label: "“Sold out” on book cards" }, { at: "products/tags/lowStockCardThreshold", label: "“Only a few left” on book cards", quiet: true },
    { at: "productPage/under/lowStockProductThreshold", label: "“Only a few left” on a book’s page", quiet: true },
    { at: "catalog/order/soldOutLast", label: "Sold out goes last", quiet: true } ] },
  { place: "filters", says: "What shoppers can filter by is picked in Filters.", button: "Open Filters", shown: [
    { at: "catalog/filterBar", label: "Filter bar on the shop page" }, { at: "catalog/controls", label: "Search and sort", quiet: true } ] },
  { place: "launches", says: "Launch dates, and who is waiting, are in Launches.", button: "Open Launches", shown: [
    { at: "productPage/launches", label: "Countdowns and waiting lists" }, { at: "productCard/alert", label: "“Notify me” box" },
    { at: "labels/others", label: "“Pre-order” and “Coming soon” labels", quiet: true } ] },
  { place: "discounts", says: "Codes, sales and their dates are made in Discounts.", button: "Open Discounts", shown: [
    { at: "labels/sale", label: "“Sale” label" }, { at: "checkout/codes", label: "Discount box at checkout" },
    { at: "cartDrawer/extras/cartDrawerShowDiscountCode", label: "Discount code in the bag", quiet: true },
    { at: "productPage/launches/showPdpSaleCountdown", label: "Sale countdown", quiet: true } ] },
  { place: "giftCards", says: "Gift cards are in Gift cards.", button: "Open Gift cards", shown: [
    { at: "checkout/codes/showCheckoutGiftCardBox", label: "Gift card box at checkout", quiet: true } ] },
  { place: "reviews", says: "Reviews are checked in Reviews.", button: "Open Reviews", shown: [
    { at: "products/lines/showCardRating", label: "Stars on book cards", quiet: true } ] },
  { place: "newsletter", says: "Everyone who signs up is in Newsletter.", button: "Open Newsletter", shown: [
    { at: "footer/signup", label: "Sign-up box in the footer" } ] },
  { place: "spot/welcome-offer", says: "What people get for signing up is set in the welcome offer.", button: "Open the welcome offer", shown: [
    { at: "popup/when", label: "Pop-up window" } ] },
  { place: "searchCheck", says: "What Google shows for your shop is in Search.", button: "Open Search", shown: [
    { at: "logo/elsewhere", label: "Browser tab icon and shared picture" } ] },
  { place: "bookings", ownBar: true, says: "Your services and times are in Bookings.", button: "Open Bookings", shown: [ { at: "bookingsPage/list", label: "Service list" } ] },
  { place: "languages", says: "Languages are switched on in Languages.", button: "Open Languages", shown: [
    { at: "footer/hide/hideFooterLanguage", label: "Language picker in the footer", quiet: true } ] },
  { place: "countries", says: "Prices in other currencies are in Prices by country.", button: "Open Prices by country", shown: [
    { at: "footer/shows/showFooterCurrency", label: "Currency picker in the footer", quiet: true } ] },

  { place: "settings/shipping", says: "Prices and delivery places are set in Shipping.", button: "Open Shipping", shown: [
    { at: "productPage/delivery", label: "Delivery and pickup on a book’s page" }, { at: "cartDrawer/freeShip", label: "Free shipping bar in the bag" },
    { at: "checkout/notes/hideCheckoutFreeShipNudge", label: "Free shipping line at checkout", quiet: true } ] },
  { place: "settings/payments", says: "The ways to pay you take are set in Payments.", button: "Open Payments", shown: [
    { at: "productCard/paying", label: "Ways to pay on a book’s page" }, { at: "checkout/ways", label: "Ways to pay at checkout" },
    { at: "footer/payment", label: "Payment icons in the footer" }, { at: "cartDrawer/checkout/cartDrawerShowExpress", label: "Apple Pay and Google Pay in the bag", quiet: true } ] },
  { place: "settings/taxes", says: "Tax is set in Sales tax.", button: "Open Sales tax", shown: [
    { at: "productPage/under/showPdpTaxNote", label: "Tax and shipping line on a book’s page", quiet: true } ] },
  { place: "settings/questions", says: "Your own questions are in Checkout questions.", button: "Open Checkout questions", shown: [
    { at: "checkout/choices", label: "Notes, gifts and terms at checkout" } ] },
  { place: "settings/accounts", says: "What people can do once they sign in is set in Customer accounts.", button: "Open Customer accounts", shown: [
    { at: "accounts/accounts", label: "Signing in on your website" }, { at: "header/hide/hideHeaderAccount", label: "Account icon at the top", quiet: true } ] },
  { place: "spot/contact-email", says: "Your email and address are set in Settings.", button: "Change your details", shown: [
    { at: "footer/shows", label: "Contact details in the footer" } ] },
  { place: "spot/socials", says: "Your accounts are linked in Settings.", button: "Change your accounts", shown: [
    { at: "footer/social", label: "Social icons in the footer" }, { at: "header/icons/showSocialInHeader", label: "Social icons at the top", quiet: true } ] },
  { place: "spot/policies", says: "Your policies are written in Settings.", button: "Open your policies", shown: [
    { at: "productPage/tabs/showPdpPolicyTab", label: "Shipping and returns on a book’s page", quiet: true },
    { at: "checkout/choices/requireCheckoutTerms", label: "“I agree” before paying", quiet: true },
    { at: "footer/hide/hideFooterPolicies", label: "Policy links in the footer", quiet: true } ] },
  { place: "spot/status", says: "Opening and closing your shop is in Settings.", button: "Open or close your shop", shown: [
    { at: "elements/soon", label: "Coming-soon page" } ] },
];

/** The page a place is on: `spot/policies` is part of `settings/general`. */
export const pageOfPlace = (place: string): string => (place.startsWith("spot/") ? SPOTS[place.slice(5)]?.page || "" : place);

const TOPIC = new Map(CONNECTIONS.flatMap((c) => c.shown.filter((s) => !s.quiet).map((s) => [s.at, c] as const)));

/**
 * Where the things on one page of settings are kept: `topics` holds the `group/topic` of every setting on it. Only when most
 * of them agree, so a page about many things never points at one. `has`: the pages this shop has.
 */
export function keptIn(topics: readonly (string | undefined)[], has: (page: string) => boolean): Connection | null {
  const counts = new Map<Connection, number>();
  for (const at of topics) { const c = at ? TOPIC.get(at as SettingAddress) : undefined; if (c) counts.set(c, (counts.get(c) || 0) + 1); }
  const [best] = [...counts].sort((a, b) => b[1] - a[1]);
  return best && best[1] * 2 > topics.length && has(pageOfPlace(best[0].place)) ? best[0] : null;
}

/** Where an admin page shows on the website, in the order of the list. */
export const shownOnWebsite = (page: string): { at: SettingAddress; label: string }[] =>
  CONNECTIONS.filter((c) => !c.ownBar && pageOfPlace(c.place) === page).flatMap((c) => c.shown.map(({ at, label }) => ({ at, label })));

/** The same connection while one product's page is shown: it leads to that product, not to the whole list. */
export const forProduct = (c: Connection | null, productId?: string): Connection | null =>
  c?.one && productId ? { ...c, ...c.one, place: `products/${productId}` } : c;

/** One line of "On your website": where in the designer it goes. */
export type WebsiteLink = { label: string; to: StudioLocation };

/** The parts of a product this list needs. */
type ProductLike = { slug?: string; status?: string; variants?: unknown; description?: unknown; comingSoon?: unknown; preorder?: unknown; isOnSale?: unknown };

/** One product on the website: its page, then only what this product shows there. Nothing until it is published. */
export function productOnWebsite(p: ProductLike | null | undefined): WebsiteLink[] {
  if (!p?.slug || p.status !== "published") return [];
  const page: StudioLocation = { templateId: "productPage", productSlug: p.slug };
  const at = (setting: SettingAddress, label: string): WebsiteLink => ({ label, to: { ...page, setting } });
  return [
    { label: "This book’s page", to: { ...page, leftTab: "sections" } },
    at("productPage/photos", "How its photos show"),
    at("productCard/price", "How its price shows"),
    ...(Array.isArray(p.variants) && p.variants.length > 1 ? [at("productCard/choices", "How its choices show")] : []),
    ...(String(p.description || "").trim() ? [at("productCard/description", "How its description shows")] : []),
    ...(p.isOnSale ? [at("labels/sale", "“Sale” label")] : []),
    ...(p.comingSoon || p.preorder ? [at("productPage/launches", "Countdown and waiting list")] : []),
  ];
}

/** What the person who placed this order sees on the website. A marketplace's or an old shop's order was never on it. */
export const orderOnWebsite = (order: { source?: unknown; elsewhere?: boolean }): WebsiteLink[] =>
  order.elsewhere || order.source === "import" ? [] : [
    { label: "Thank-you page after paying", to: { templateId: "cartPage", after: "paid", leftTab: "sections" } },
    { label: "Order tracking page", to: { templateId: "trackingPage", leftTab: "sections" } },
  ];

/** One collection on the website: its page and its products' cards. Nothing while it is hidden. */
export function collectionOnWebsite(c: { slug?: string; hidden?: boolean } | null | undefined): WebsiteLink[] {
  if (!c?.slug || c.hidden) return [];
  const page: StudioLocation = { templateId: "collectionPage", collectionSlug: c.slug };
  return [
    { label: "This collection’s page", to: { ...page, leftTab: "sections" } },
    { label: "How its books show", to: { ...page, setting: "products/card" } },
  ];
}

/** One of the shop's own pages opens as shoppers see it, as from Online store; a blog post opens on its words, where it is written and published. */
export const pageInDesigner = (p: { slug?: string; kind?: string }): StudioLocation =>
  p.kind === "post" ? { leftTab: "pages", writing: p.slug } : { templateId: `page:${p.slug}` };
