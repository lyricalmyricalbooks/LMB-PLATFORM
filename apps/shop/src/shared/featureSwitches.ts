// Which features the platform's control room has switched off for this shop (24 December 2026). The control room keeps the
// list (control-room/features.js) and writes the ids that are off to settings/website `featuresOff`, for the website and
// the server, and to platform/features { off, kept } for the admin. Nothing here ever deletes anything: a feature that
// comes back finds everything the shop made with it.
//
// Bookings and the six ways to sell have their own switches (waysToSell.ts); `closed.<id>` beside them means nobody new
// may start while the shop looks after what it already sold (`closedToNew`). settings/website `waysClosed` lists the ones
// the control room took away, so their links leave the website at once.
//
// Kept in step with the control room's list by control-room/features.test.js; featureSwitches.test.ts checks that every
// feature with no page and nothing on the website is stopped on the server by name.

type Entry = {
  /** The admin pages that go (nav ids, `settings/<page>`, `stockroom/<page>`). */
  pages?: string[];
  /** Tabs inside an admin page that go; the page itself stays, simpler. */
  tabs?: string[];
  /** Style controls the website reads, held at one value. */
  look?: Record<string, unknown>;
  /** Parts of the shopper pages that go (storefrontRegions.ts). */
  parts?: string[];
  /** Kinds of section that go from every page (SectionComponents.tsx). */
  sections?: string[];
  /** Only in the admin, and only once the control room says so (`on`, below): there is nothing for the server to stop. */
  asked?: boolean;
  /** Only how the admin shows something it has either way, on unless switched off: there is nothing for the server to stop. */
  view?: boolean;
  /** The rest of the website's settings. */
  settings?: (s: any) => any;
};

const without = (value: any, keys: string[]) => {
  if (!value || typeof value !== "object") return value;
  const next = { ...value };
  for (const key of keys) delete next[key];
  return next;
};

export const FEATURE_SWITCHES = {
  repeats: { pages: ["repeats"], parts: ["productRepeat"], settings: (s) => ({ ...s, extras: { ...s.extras, repeats: false } }) },
  trade: { pages: ["trade"], parts: ["checkoutTrade"], settings: (s) => ({ ...s, extras: { ...s.extras, trade: false } }) },
  // Cards already bought are spent at checkout as always; the shop only stops selling and making new ones.
  giftcards: { pages: ["giftCards"] },
  paylinks: {},
  // Card pay links on invoices: functions/invoicePay.js makes no new one, admin/featuresApi.ts `useInvoiceLinks` takes the choice away.
  invoicelinks: {},
  till: { pages: ["stockroom/pos", "stockroom/qrcodes"] },
  collections: { pages: ["collections"], settings: (s) => ({ ...s, collections: [] }) },
  filters: { pages: ["filters"], look: { showCatalogControls: false }, settings: (s) => ({ ...s, shopFilters: null }) },
  launches: { pages: ["launches"], look: { showPdpLaunchList: false, showPdpLaunchCountdown: false }, parts: ["productEarlyAccess", "productLaunchList"], sections: ["LaunchSection"] },
  reviews: { pages: ["reviews"], look: { showCardRating: false }, parts: ["productReviews"], sections: ["ProductReviewsSection", "ClientReviewsSection"] },
  blog: { sections: ["BlogPostsSection"] },
  accounts: { pages: ["settings/accounts"], look: { customerAccounts: false }, parts: ["checkoutAccountOffer"] },
  questions: { pages: ["settings/questions"], parts: ["checkoutQuestions"], settings: (s) => ({ ...s, checkoutQuestions: [] }) },
  pickthree: { settings: (s) => ({ ...s, setsLive: false }) },
  // Online store's websites that open in the list (admin/StarterTry.tsx reads it by name, featuresApi.ts `useTryWebsites`).
  trywebsites: { view: true },
  // The admin's own lists, calendars and colour boxes, and the shop status, account and shop menus (admin/pickers/newMenus.tsx).
  newmenus: { asked: true },
  // The new way to start a shop (admin/overview/startWay.ts reads these by name, `startParts` below).
  newstart: { asked: true },
  startsite: { asked: true },
  drawings: { asked: true },
  firstweek: { asked: true },
  cardsmail: { asked: true },
  // Settings › Shipping by place and by product group (admin/shipping/ShipDesk.tsx; featuresApi.ts `useNewShipping`).
  newshipping: { asked: true },
  // Expenses › Receipt finder in place of the Receipts by email window (admin/stockroom/ReceiptFinder.tsx; featuresApi.ts `useReceiptFinder`).
  receiptfinder: { asked: true },
  // A product's "See it on your wall" (admin/WallSetting.tsx, features/site/extras/pdp-wall-view; featuresApi.ts `useWallView`).
  wallview: { asked: true, parts: ["productWallView"] },
  // Customers › Shop card: a card on the customer's phone, scanned at the till (admin/shopcard/ShopCardPage.tsx; functions/shopCard.js).
  shopcard: { asked: true, pages: ["shopCard"], parts: ["accountShopCard", "checkoutShopCard"], settings: (s) => ({ ...s, shopCard: { ...s.shopCard, on: false } }) },
  // The designer keeps the starter's samples until the shop has products (studio/standInProducts.ts reads this by name).
  starterproducts: { look: { fitFewProducts: false } },
  // Wrapped things and opening-day words until a shop has products (features/site/openingDay.ts), and the owner's welcome (studio/StudioWelcome.tsx).
  openingday: { look: { openingDay: false } },
  wishlist: { look: { hideHeaderWishlist: true, showCardWishlist: false, showPdpWishlist: false }, settings: (s) => ({ ...s, accountChoices: { ...s.accountChoices, savedProducts: false } }) },
  backinstock: {},
  nearyou: { settings: (s) => ({ ...s, shelf: null }) },
  discounts: { pages: ["discounts"], look: { cartDrawerShowDiscountCode: false }, parts: ["checkoutDiscount"], settings: (s) => ({ ...s, setsLive: false }) },
  newsletter: { pages: ["newsletter"], look: { hideNewsletter: true }, parts: ["newsletterPanel", "constructionSignup"], sections: ["NewsletterSection", "NewsletterPopupSection"], settings: (s) => ({ ...s, welcomeOffer: null }) },
  // "Write to everyone": functions/ownerMessage.js refuses, admin/featuresApi.ts `useWriteOn` takes the buttons away.
  writeall: {},
  friend: { pages: ["tellFriend"], parts: ["checkoutFriend", "accountFriend"], settings: (s) => ({ ...s, referrals: { ...s.referrals, on: false } }) },
  points: { pages: ["points"], parts: ["accountPoints", "accountBirthday", "bookingsPoints"], settings: (s) => ({ ...s, extras: { ...s.extras, points: false } }) },
  countries: { pages: ["countries"], settings: (s) => ({ ...s, extras: { ...s.extras, countries: false } }) },
  // English and French side by side was there before this list and stays.
  languages: { pages: ["languages"], settings: (s) => ({ ...s, extras: { ...s.extras, languages: false } }) },
  // Two tabs inside Analytics rather than a page: they go with the extra's own switch (extraFeatures.ts `extraChoice`).
  reports: { settings: (s) => ({ ...s, extras: { ...s.extras, reports: false } }) },
  // Dashboard.tsx passes `simple`: these tabs go, and Overview drops its reasons and next steps.
  insights: { tabs: ["an-sales", "an-customers"] },
  bringback: { pages: ["bringBack"] },
  welcome: { settings: (s) => ({ ...s, welcomeOffer: null }) },
  linkpage: { pages: ["linkPage"], settings: (s) => ({ ...s, linkPage: { ...s.linkPage, on: false } }) },
  campaign: { pages: ["campaignLinks"] },
  social: { pages: ["socialPosts"] },
  // An ad already running keeps going, and keeps its page (admin/featuresApi.ts); functions/adsLink.js starts no new one.
  ads: { pages: ["ads"], settings: (s) => ({ ...s, extras: { ...s.extras, ads: false } }) },
  channels: { pages: ["channels"] },
  searchcheck: { pages: ["searchCheck"] },
  // Dashboard.tsx passes `classic`: Marketing › Search goes back to its two views.
  onesearch: {},
  // The parts of that page added on 29 December 2026: "Can Google find you?" and where an old link goes when a product is deleted.
  searchfind: {},
  // "Is it working?" on the same page: what Google sold, new people, and pages that compete.
  searchsales: {},
  // Edit as a table and "Also worth a look" on the same page, and the monthly email about Google (functions/monthlySearch.js).
  searchtable: {},
  stockists: { pages: ["stockroom/consignment"] },
  invoices: { pages: ["stockroom/invoices", "stockroom/quotes", "stockroom/recurring"] },
  suppliers: { pages: ["reorder"] },
  tax: { pages: ["stockroom/books", "stockroom/reconcile", "stockroom/expenses", "stockroom/taxcenter", "stockroom/artists", "stockroom/bkreports"] },
  shares: { pages: ["stockroom/artists"] },
  sheet: { pages: ["stockroom/sheets"] },
  rules: { pages: ["settings/rules"] },
  apps: { pages: ["settings/apps"] },
  // Each app's list of what it got, Send again and the alert about a stopped app (admin/apps/SentList.tsx, admin/appTrouble.ts;
  // functions/appsLink.js refuses `again`).
  applog: {},
  google: { pages: ["settings/google"], settings: (s) => ({ ...s, shelf: null, analytics: without(s.analytics, ["ga4MeasurementId"]) }) },
  // The platform's own setting (Colophon's refer-a-shop), sent along with the rest while it is off.
  refer: { pages: ["settings/refer"] },
} as const satisfies Record<string, Entry>;

/** The new way to start a shop and its parts, all `asked`: a shop that hasn't been told, or can't read it, starts as it always has. */
export const START_PARTS = ["newstart", "startsite", "drawings", "firstweek", "cardsmail"] as const;
export type StartPartId = (typeof START_PARTS)[number];
/** The parts this shop has, from platform/features. Nothing without the main one. */
export function startParts(platform: any): StartPartId[] {
  const on = Array.isArray(platform?.on) ? START_PARTS.filter((id) => platform.on.includes(id)) : [];
  return on.includes("newstart") ? on : [];
}

export type FeatureId = keyof typeof FEATURE_SWITCHES;
const entryOf = (id: string): Entry | null => (Object.prototype.hasOwnProperty.call(FEATURE_SWITCHES, id) ? (FEATURE_SWITCHES as Record<string, Entry>)[id] : null);
const idsIn = (value: unknown): FeatureId[] => (Array.isArray(value) ? value.filter((id): id is FeatureId => typeof id === "string" && !!entryOf(id)) : []);

/** The features that are off, from settings/website (`featuresOff`). */
export const featuresOff = (settings: any): FeatureId[] => idsIn(settings?.featuresOff);
/** Whether this shop has a feature. On unless the control room said otherwise. */
export const featureOn = (settings: any, id: FeatureId): boolean => !featuresOff(settings).includes(id);

/** The admin's side, from platform/features: what is off, which of those keep their page for what was already sold, and what this shop has only because it was told so. */
export function adminFeatures(platform: any): { off: FeatureId[]; kept: FeatureId[]; on: FeatureId[]; closed: string[] } {
  const off = idsIn(platform?.off);
  return { off, kept: idsIn(platform?.kept).filter((id) => off.includes(id)), on: idsIn(platform?.on), closed: Object.keys(platform?.closed || {}).filter((id) => platform.closed[id] === true) };
}
/** The admin pages that leave the menu. */
export function pagesOff({ off, kept }: { off: FeatureId[]; kept: FeatureId[] }): string[] {
  return [...new Set(off.filter((id) => !kept.includes(id)).flatMap((id) => entryOf(id)?.pages || []))];
}

/** The hint each way (and Bookings) has the website show its link by; `waysClosed` puts it out. */
const WAY_HINTS: Record<string, Record<string, unknown>> = {
  bookings: { bookingsLive: false }, classes: { classesLive: false }, events: { eventsLive: false, eventPages: [] },
  giving: { givingLive: false, givingTips: [] }, memberships: { membershipsLive: false }, rentals: { rentalsLive: false },
};

/** True while a way to sell (or Bookings) takes nobody new, though the shop still looks after what it sold. */
export const closedToNew = (platform: any, id: string): boolean => platform?.closed?.[id] === true;

/** A gift card product is not sold while gift cards are off. */
export const soldHere = (settings: any, product: any): boolean => product?.productType !== "giftCard" || featureOn(settings, "giftcards");

/** Every page of a design with one style control held at a value: the shop's own, and any page that set its own. */
function holdLook(design: any, look: Record<string, unknown>) {
  const next = { ...design, ...look, storefront: { ...design.storefront, ...look } };
  const keys = Object.keys(look);
  for (const [name, page] of Object.entries<any>(design)) {
    if (name === "storefront" || !page || typeof page !== "object" || Array.isArray(page) || !keys.some((key) => key in page)) continue;
    next[name] = { ...page, ...Object.fromEntries(keys.filter((key) => key in page).map((key) => [key, look[key]])) };
  }
  return next;
}

/** The design with some parts hidden at every screen size, wherever a page keeps its own answers. */
function hideParts(design: any, parts: string[]) {
  const hidden = Object.fromEntries(parts.flatMap((id) => ["", "Tablet", "Mobile"].map((size) => [`${id}${size}Visible`, false])));
  const next = { ...design, regions: { ...design.regions, ...hidden } };
  for (const [name, page] of Object.entries<any>(design)) {
    if (page && typeof page === "object" && !Array.isArray(page) && page.regions && typeof page.regions === "object") next[name] = { ...page, regions: { ...page.regions, ...hidden } };
  }
  return next;
}

/** The design with some kinds of section left out of every page. */
function dropSections(design: any, kinds: string[]) {
  const keep = (list: any) => (Array.isArray(list) ? list.filter((one) => !kinds.includes(one?.type)) : list);
  const next = { ...design };
  for (const key of ["sections", "homepageSections"]) if (Array.isArray(design[key])) next[key] = keep(design[key]);
  for (const [name, page] of Object.entries<any>(design)) {
    if (page && typeof page === "object" && !Array.isArray(page) && Array.isArray(page.sections)) next[name] = { ...page, sections: keep(page.sections) };
  }
  return next;
}

/**
 * The shop's settings as its website and server should use them: a feature that is off reads as one the owner never set
 * up. Never save what this returns; the owner's own answers are in the settings it was given.
 */
export function withFeaturesOff<T>(settings: T): T {
  const off = featuresOff(settings);
  const closed = Array.isArray((settings as any)?.waysClosed) ? ((settings as any).waysClosed as unknown[]).filter((id): id is string => typeof id === "string") : [];
  if (!off.length && !closed.length) return settings;
  let next: any = Object.assign({ ...(settings as any) }, ...closed.map((id) => WAY_HINTS[id] || {}));
  let design: any = next.design && typeof next.design === "object" ? next.design : null;
  for (const id of off) {
    const one = entryOf(id)!;
    if (one.settings) next = one.settings(next);
    if (!design) continue;
    if (one.look) design = holdLook(design, one.look);
    if (one.parts) design = hideParts(design, one.parts);
    if (one.sections) design = dropSections(design, one.sections);
  }
  return design ? { ...next, design } : next;
}
