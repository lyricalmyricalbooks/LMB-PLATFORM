// Single source of truth connecting the Shop Designer (Studio) to the main app's feature switches:
// - Platform control-room switches (`platform/features` & `settings/website.featuresOff`, plus paused `closed`/`kept`).
// - Bookings (`platform/features.bookings`) kept distinct from Classes.
// - Ways to sell (`platform/features.ways` allowed + `firstWeek/start.ways` chosen).
// - Extra features (`settings/website.extras.<id>`).
// - Design toggles (`design.customerAccounts`).
//
// Every feature resolves to one of three states:
//   - "on": enabled for the shop right now (design-ahead: does not wait for `*Live` content).
//   - "turnOn": allowed by the platform and not paused, but the owner hasn't switched it on in Settings yet.
//   - "off": switched off by the platform or paused/closed to new customers — hidden everywhere in the designer.
import { useEffect, useMemo, useState } from "react";
import { accountsEnabled } from "../../features/site/customerAccounts";
import { isBilingual } from "../../features/site/shopLanguage";
import { adminFeatures, featureOn, type FeatureId } from "../../../shared/featureSwitches";
import { extraChoice, type ExtraId } from "../../../shared/extraFeatures";
import { WAY_IDS, WAYS, type WayId } from "../../../shared/waysToSell";
import { bookingsData } from "../bookingsApi";
import { extrasData } from "../extrasApi";
import { featuresData } from "../featuresApi";
import { waysData } from "../waysApi";
import type { HeaderPieceId } from "./headerPanel";
import type { FooterPieceId } from "./footerPanel";
import type { StudioPlace } from "./studioPlaces";

export type FeatureState = "on" | "turnOn" | "off";

export type StudioFeatureKey =
  | "bookings"
  | WayId
  | "repeats"
  | "trade"
  | "points"
  | "countries"
  | "languages"
  | "blog"
  | "reviews"
  | "launches"
  | "newsletter"
  | "wishlist"
  | "accounts"
  | "discounts"
  | "pickthree"
  | "giftcards"
  | "collections"
  | "filters"
  | "questions"
  | "friend"
  | "apps"
  | "backinstock"
  | "starterproducts"
  | "openingday"
  | "linkpage";

export type StudioFeatures = {
  /** Merged live `settings/website` over initial `settings` prop. */
  settings: any;
  /** True once live listeners have reported (or immediately in beforeShop mode). */
  ready: boolean;
  beforeShop: boolean;
  states: Record<StudioFeatureKey, FeatureState>;
  /** `accounts === "on" && accountsEnabled(design)` — controls Account page, checkout account offer, and account copy. */
  accountsLive: boolean;
  /** `discounts === "on" && pickthree === "on"` — controls Pick a set page (design-ahead rule). */
  setsOn: boolean;
  /** Whether a feature is paused/closed to new customers. */
  isPaused: (id: string) => boolean;
};

export type SectionFeatureInfo = {
  id: StudioFeatureKey;
  label: string;
  state: FeatureState;
  settingsPage?: string;
};

export type TurnOnShortcut = {
  id: StudioFeatureKey;
  label: string;
  group: "Ways to sell" | "Extra features";
  description: string;
  keywords: string;
  settingsAnchor: "gs-ways" | "gs-extras";
  settingsPage: "general#gs-ways" | "general#gs-extras";
  /** True when the feature adds a dedicated page inside All pages. */
  hasPage?: boolean;
};

export type FeaturePageLink = {
  featureId: "bookings" | "events" | "classes" | "giving" | "memberships" | "rentals" | "sets";
  live: boolean;
  statusLabel: string;
  hint: string;
  manageLabel: string;
  adminPlace: string;
};

export type SectionAdminLink = {
  hint: string;
  label: string;
  adminPlace: string;
};

export type FeatureInput = {
  settings?: any;
  design?: any;
  platform?: any;
  platformBookings?: boolean | null;
  waysAllowed?: WayId[] | null;
  waysChosen?: WayId[] | null;
  extrasSettings?: any;
  beforeShop?: boolean;
  ready?: boolean;
};

const WAY_LIVE_HINT: Partial<Record<WayId, string>> = {
  events: "eventsLive",
  classes: "classesLive",
  giving: "givingLive",
  memberships: "membershipsLive",
  rentals: "rentalsLive",
};

const PLATFORM_KEYS = [
  "blog", "reviews", "launches", "newsletter", "wishlist", "accounts", "discounts", "pickthree",
  "giftcards", "collections", "filters", "questions", "friend", "apps", "backinstock", "starterproducts", "openingday", "linkpage",
] as const satisfies readonly (FeatureId & StudioFeatureKey)[];

const EXTRA_KEYS = ["repeats", "trade", "points", "countries", "languages"] as const satisfies readonly (ExtraId & StudioFeatureKey)[];

const LIVE_SETTINGS_FIELDS = [
  "featuresOff", "waysClosed", "extras",
  "bookingsLive", "eventsLive", "classesLive", "givingLive", "membershipsLive", "rentalsLive", "setsLive",
  "social", "contactEmail", "storeName", "policies", "payments", "welcomeOffer", "collections",
  "shopFilters", "checkoutQuestions", "appBlocks", "languages", "countries", "currencies",
  "referrals", "linkPage", "accountChoices",
] as const;

function mergeLiveSettings(base: any, live: any): any {
  if (!live || typeof live !== "object") return base || {};
  const next = { ...(base || {}) };
  for (const key of LIVE_SETTINGS_FIELDS) {
    if (key in live) next[key] = live[key];
  }
  return next;
}

/** Pure resolver turning platform, owner-switch, and design inputs into one StudioFeatures snapshot. */
export function resolveStudioFeatures(input: FeatureInput): StudioFeatures {
  const beforeShop = Boolean(input.beforeShop);
  const merged = mergeLiveSettings(input.settings, input.extrasSettings);
  const { off, kept, closed } = adminFeatures(input.platform);
  const offSet = new Set<string>(off);
  const keptSet = new Set<string>(kept);
  const closedSet = new Set<string>(closed);
  if (Array.isArray(merged?.waysClosed)) {
    for (const id of merged.waysClosed) if (typeof id === "string") closedSet.add(id);
  }
  const isPaused = (id: string) => closedSet.has(id) || keptSet.has(id);

  const states = {} as Record<StudioFeatureKey, FeatureState>;

  // Standalone Bookings (kept distinct from Classes).
  const bookingsEnabled = input.platformBookings !== null && input.platformBookings !== undefined
    ? input.platformBookings === true
    : merged?.bookingsLive === true;
  states.bookings = bookingsEnabled && !isPaused("bookings") && !offSet.has("bookings") ? "on" : "off";

  // Ways to sell: allowed by platform AND chosen by owner.
  const hasLiveWaysAllowed = input.waysAllowed !== null && input.waysAllowed !== undefined;
  const hasLiveWaysChosen = input.waysChosen !== null && input.waysChosen !== undefined;
  for (const id of WAY_IDS) {
    if (isPaused(id) || offSet.has(id)) {
      states[id] = "off";
      continue;
    }
    const hintKey = WAY_LIVE_HINT[id];
    const hintOn = hintKey ? merged?.[hintKey] === true : false;
    const allowed = hasLiveWaysAllowed ? input.waysAllowed!.includes(id) : hintOn;
    const chosen = hasLiveWaysChosen ? input.waysChosen!.includes(id) : hintOn;
    if (!allowed) states[id] = "off";
    else if (chosen) states[id] = "on";
    else states[id] = beforeShop ? "off" : "turnOn";
  }

  // Extra features: allowed by platform (not in featuresOff / platform.off / paused), toggled by owner in Settings.
  for (const id of EXTRA_KEYS) {
    if (!featureOn(merged, id) || offSet.has(id) || isPaused(id)) {
      states[id] = "off";
      continue;
    }
    const choice = extraChoice(merged, id);
    states[id] = choice === true ? "on" : beforeShop ? "off" : "turnOn";
  }

  // Platform control-room switches.
  for (const id of PLATFORM_KEYS) {
    states[id] = featureOn(merged, id) && !offSet.has(id) && !isPaused(id) ? "on" : "off";
  }

  const ready = beforeShop || Boolean(input.ready);
  return {
    settings: merged,
    ready,
    beforeShop,
    states,
    accountsLive: states.accounts === "on" && accountsEnabled(input.design),
    setsOn: states.discounts === "on" && states.pickthree === "on",
    isPaused,
  };
}

/** Live hook watching all main-app feature sources so Studio updates immediately without reloading. */
export function useStudioFeatures({ settings, design, enabled = true, beforeShop = false }: {
  settings: any;
  design: any;
  enabled?: boolean;
  beforeShop?: boolean;
}): StudioFeatures {
  const active = enabled && !beforeShop;
  const [platform, setPlatform] = useState<any>(undefined);
  const [platformBookings, setPlatformBookings] = useState<boolean | null>(null);
  const [waysAllowed, setWaysAllowed] = useState<WayId[] | null>(null);
  const [waysChosen, setWaysChosen] = useState<WayId[] | null>(null);
  const [extrasSettings, setExtrasSettings] = useState<any>(undefined);
  const [ticks, setTicks] = useState({ features: false, bookings: false, allowed: false, chosen: false, extras: false });

  useEffect(() => {
    if (!active) return;
    const stopFeatures = featuresData.watch(data => {
      setPlatform(data);
      setTicks(t => (t.features ? t : { ...t, features: true }));
    });
    const stopBookings = bookingsData.watchOn(on => {
      setPlatformBookings(on);
      setTicks(t => (t.bookings ? t : { ...t, bookings: true }));
    });
    const stopAllowed = waysData.watchAllowed(ways => {
      setWaysAllowed(ways);
      setTicks(t => (t.allowed ? t : { ...t, allowed: true }));
    });
    const stopChosen = waysData.watchChosen(ways => {
      setWaysChosen(ways);
      setTicks(t => (t.chosen ? t : { ...t, chosen: true }));
    });
    const stopExtras = extrasData.watch(data => {
      setExtrasSettings(data);
      setTicks(t => (t.extras ? t : { ...t, extras: true }));
    });
    return () => {
      stopFeatures();
      stopBookings();
      stopAllowed();
      stopChosen();
      stopExtras();
    };
  }, [active]);

  const ready = beforeShop || (ticks.features && ticks.bookings && ticks.allowed && ticks.chosen && ticks.extras);
  const accountsOn = accountsEnabled(design);
  return useMemo(() => resolveStudioFeatures({
    settings,
    design: { customerAccounts: accountsOn },
    platform,
    platformBookings: ticks.bookings ? platformBookings : null,
    waysAllowed: ticks.allowed ? waysAllowed : null,
    waysChosen: ticks.chosen ? waysChosen : null,
    extrasSettings,
    beforeShop,
    ready,
  }), [settings, accountsOn, platform, platformBookings, waysAllowed, waysChosen, extrasSettings, beforeShop, ready, ticks.bookings, ticks.allowed, ticks.chosen]);
}

// ── Page templates ───────────────────────────────────────────────────────────────────────────

export function isTemplateAvailable(f: StudioFeatures, templateId: string): boolean {
  const base = templateId.split("~")[0];
  switch (base) {
    case "bookingsPage": return f.states.bookings === "on";
    case "eventsPage": return f.states.events === "on";
    case "classesPage": return f.states.classes === "on";
    case "supportPage": return f.states.giving === "on";
    case "membershipPage": return f.states.memberships === "on";
    case "rentalsPage": return f.states.rentals === "on";
    case "setsPage": return f.setsOn;
    case "journalPage": return f.states.blog === "on";
    case "wishlistPage": return f.states.wishlist === "on";
    case "accountPage": return f.accountsLive;
    default: return true;
  }
}

// ── Sections & designs ───────────────────────────────────────────────────────────────────────

const BOOKING_ONLY_SECTIONS = new Set(["ServiceMenuSection", "BookingTeamSection", "BookCallSection", "BookingHoursSection"]);

/** Feature governing a section type (and optional design id or settings object). Null = always available. */
export function sectionFeatureInfo(f: StudioFeatures, type: string, designOrSettings?: string | Record<string, any>): SectionFeatureInfo | null {
  if (BOOKING_ONLY_SECTIONS.has(type)) return { id: "bookings", label: "Bookings", state: f.states.bookings };
  if (type === "BookTimeSection") {
    const isClassPhotos = designOrSettings === "BookTimeSection~photos"
      || (Boolean(designOrSettings) && typeof designOrSettings === "object" && designOrSettings.design === "photos");
    if (isClassPhotos) {
      if (f.states.bookings === "on" || f.states.classes === "on") return { id: f.states.bookings === "on" ? "bookings" : "classes", label: "Classes", state: "on" };
      return {
        id: "classes",
        label: "Classes & workshops",
        state: f.states.classes === "turnOn" ? "turnOn" : "off",
        ...(f.states.classes === "turnOn" ? { settingsPage: "general#gs-ways" } : {}),
      };
    }
    return { id: "bookings", label: "Bookings", state: f.states.bookings };
  }
  switch (type) {
    case "BlogPostsSection": return { id: "blog", label: "Blog", state: f.states.blog };
    case "LaunchSection": return { id: "launches", label: "Launches", state: f.states.launches };
    case "ProductReviewsSection":
    case "ClientReviewsSection": return { id: "reviews", label: "Reviews", state: f.states.reviews };
    case "NewsletterSection":
    case "NewsletterPopupSection": return { id: "newsletter", label: "Newsletter", state: f.states.newsletter };
    case "AppBlockSection": return { id: "apps", label: "Apps", state: f.states.apps };
    case "CollectionListSection":
    case "FeaturedCollectionSection": return { id: "collections", label: "Collections", state: f.states.collections };
    default: return null;
  }
}

export const isSectionDesignAvailable = (f: StudioFeatures, design: { id: string; type: string }): boolean => {
  const info = sectionFeatureInfo(f, design.type, design.id);
  return !info || info.state === "on";
};

export const isSectionAvailable = (f: StudioFeatures, section: { type: string; settings?: any }): boolean => {
  const info = sectionFeatureInfo(f, section.type, section.settings);
  return !info || info.state === "on";
};

// ── Header & footer pieces ───────────────────────────────────────────────────────────────────

export function headerPieceState(f: StudioFeatures, id: HeaderPieceId): { state: FeatureState; settingsPage?: string; label: string } {
  switch (id) {
    case "bookings": return { state: f.states.bookings, label: "Bookings" };
    case "events": return { state: f.states.events, settingsPage: "general#gs-ways", label: "Events & tickets" };
    case "classes": return { state: f.states.classes, settingsPage: "general#gs-ways", label: "Classes & workshops" };
    case "support": return { state: f.states.giving, settingsPage: "general#gs-ways", label: "Donations & tips" };
    case "saved": return { state: f.states.wishlist, label: "Wishlist" };
    // Stays "on" whenever the platform allows accounts so Add a piece › Account can switch customerAccounts back on.
    case "account": return { state: f.states.accounts, label: "Customer accounts" };
    // Display currency converter stays available independently of the `countries` fixed-price extra.
    default: return { state: "on", label: id };
  }
}

export function footerPieceState(f: StudioFeatures, id: FooterPieceId, design: any): { state: FeatureState; settingsPage?: string; label: string } {
  switch (id) {
    case "signup": return { state: f.states.newsletter, label: "Newsletter" };
    // English and French side-by-side always stays available (featureSwitches.ts).
    case "language": return isBilingual(design)
      ? { state: "on", label: "Language" }
      : { state: f.states.languages, settingsPage: "general#gs-extras", label: "More languages" };
    default: return { state: "on", label: id };
  }
}

// ── Regions, Style, Text & labels, and Product pieces ────────────────────────────────────────

const REGION_FEATURES: Record<string, (f: StudioFeatures) => boolean> = {
  productRepeat: f => f.states.repeats === "on",
  checkoutTrade: f => f.states.trade === "on",
  accountTrade: f => f.states.trade === "on",
  accountRepeats: f => f.states.repeats === "on",
  productReviews: f => f.states.reviews === "on",
  productEarlyAccess: f => f.states.launches === "on",
  productLaunchList: f => f.states.launches === "on",
  checkoutAccountOffer: f => f.accountsLive,
  checkoutQuestions: f => f.states.questions === "on",
  checkoutDiscount: f => f.states.discounts === "on",
  bookingsCode: f => f.states.discounts === "on",
  eventsCode: f => f.states.discounts === "on",
  newsletterPanel: f => f.states.newsletter === "on",
  newsletterHeading: f => f.states.newsletter === "on",
  newsletterOffer: f => f.states.newsletter === "on",
  newsletterText: f => f.states.newsletter === "on",
  newsletterForm: f => f.states.newsletter === "on",
  newsletterButton: f => f.states.newsletter === "on",
  newsletterStatus: f => f.states.newsletter === "on",
  constructionSignup: f => f.states.newsletter === "on",
  checkoutShopCard: f => f.settings?.shopCard?.on === true,
  accountShopCard: f => f.settings?.shopCard?.on === true,
  checkoutFriend: f => f.states.friend === "on",
  accountFriend: f => f.states.friend === "on",
  accountPoints: f => f.states.points === "on",
  accountBirthday: f => f.states.points === "on",
  bookingsPoints: f => f.states.points === "on",
  productGiftCardForm: f => f.states.giftcards === "on",
  accountCards: f => f.states.giftcards === "on",
  checkoutGiftCard: f => f.states.giftcards === "on",
  bookingsGiftCard: f => f.states.giftcards === "on",
  accountBookings: f => f.states.bookings === "on",
  accountMembership: f => f.states.memberships === "on",
  accountLibrary: f => f.states.digital === "on",
  accountPlayer: f => f.states.digital === "on",
  accountDownloads: f => f.states.digital === "on",
  trackingDownloads: f => f.states.digital === "on",
  checkoutTip: f => f.states.giving === "on",
  accountSaved: f => f.states.wishlist === "on",
  membersOnlyBox: f => f.states.memberships === "on",
};

const REGION_PREFIX_RE = new RegExp(`^(${Object.keys(REGION_FEATURES).sort((a, b) => b.length - a.length).join("|")})(?:[A-Z]|$)`);

export const isRegionAvailable = (f: StudioFeatures, regionId: string): boolean => {
  const check = REGION_FEATURES[regionId];
  return check ? check(f) : true;
};

export function isStyleGroupAvailable(f: StudioFeatures, groupId: string): boolean {
  switch (groupId) {
    case "bookingsPage":
    case "bookingsLayout": return f.states.bookings === "on";
    case "eventsLayout": return f.states.events === "on";
    case "classesLayout": return f.states.classes === "on";
    case "supportLayout": return f.states.giving === "on";
    case "membershipLayout": return f.states.memberships === "on";
    case "rentalsLayout": return f.states.rentals === "on";
    case "setsLayout": return f.setsOn;
    case "journalLayout": return f.states.blog === "on";
    case "wishlistLayout": return f.states.wishlist === "on";
    case "reviewsLayout": return f.states.reviews === "on";
    // Keep Style › Accounts available whenever the platform allows accounts so the owner can turn them back on.
    case "accounts": return f.states.accounts === "on";
    case "accountLayout": return f.accountsLive;
    case "membersOnlyLayout": return f.states.memberships === "on";
    default: return true;
  }
}

export function isStyleFieldAvailable(f: StudioFeatures, fieldKey: string): boolean {
  if (fieldKey.startsWith("regions.")) {
    const match = REGION_PREFIX_RE.exec(fieldKey.slice("regions.".length));
    if (match && !isRegionAvailable(f, match[1])) return false;
  }
  if (/^(hideHeaderWishlist|showCardWishlist|showPdpWishlist|cartDrawerShowSaveForLater)$/.test(fieldKey)) return f.states.wishlist === "on";
  if (/^(hideNewsletter|footerSignup)/.test(fieldKey)) return f.states.newsletter === "on";
  if (fieldKey === "showCardRating") return f.states.reviews === "on";
  if (/^(showPdpLaunch|showPdpEarly|pdpEarly|pdpList)/.test(fieldKey)) return f.states.launches === "on";
  if (fieldKey === "cartDrawerShowDiscountCode") return f.states.discounts === "on";
  if (fieldKey === "showCatalogControls") return f.states.filters === "on";
  if (/^pdpTabOrder\d$/.test(fieldKey)) return true;
  return true;
}

export function isCopyGroupAvailable(f: StudioFeatures, groupName: string): boolean {
  switch (groupName) {
    case "Bookings page": return f.states.bookings === "on";
    case "Events page": return f.states.events === "on";
    case "Classes page": return f.states.classes === "on";
    case "Support page": return f.states.giving === "on";
    case "Membership page": return f.states.memberships === "on";
    case "Rentals page": return f.states.rentals === "on";
    case "Pick a set page": return f.setsOn;
    case "Blog page": return f.states.blog === "on";
    case "Reviews": return f.states.reviews === "on";
    case "Newsletter": return f.states.newsletter === "on";
    case "Customer account": return f.accountsLive;
    case "Link page": return f.states.linkpage === "on";
    default: return true;
  }
}

export function isCopyFieldAvailable(f: StudioFeatures, key: string): boolean {
  if (/^wishlist/i.test(key)) return f.states.wishlist === "on";
  if (/^(pdpRepeat|repeat)/i.test(key)) return f.states.repeats === "on";
  if (/^coTrade/i.test(key)) return f.states.trade === "on";
  if (/^coAccount/i.test(key)) return f.accountsLive;
  if (/^coDiscount/i.test(key)) return f.states.discounts === "on";
  if (/^accountShopCard/.test(key)) return f.settings?.shopCard?.on === true;
  if (/^(coFriend|accountFriend)/i.test(key)) return f.states.friend === "on";
  if (/^(accountPoints|accountBirthday|bookTimePoints)/i.test(key)) return f.states.points === "on";
  if (/^accountBookings/i.test(key)) return f.states.bookings === "on";
  if (/^(accountLibrary|accountDownload)/i.test(key)) return f.states.digital === "on";
  if (/^pdpGift/i.test(key)) return f.states.giftcards === "on";
  if (/^(pdpLaunch|pdpEarly|pdpList|pdpWait)/i.test(key)) return f.states.launches === "on";
  if (/^newsletter/i.test(key)) return f.states.newsletter === "on";
  if (/^cardRating/i.test(key)) return f.states.reviews === "on";
  if (/^bookTimeFooterLink$|^bookTimeNavLink$/i.test(key)) return f.states.bookings === "on";
  if (/^eventsFooterLink$|^eventsNavLink$/i.test(key)) return f.states.events === "on";
  if (/^classesFooterLink$|^classesNavLink$/i.test(key)) return f.states.classes === "on";
  if (/^supportFooterLink$|^supportNavLink$/i.test(key)) return f.states.giving === "on";
  if (/^membershipFooterLink$/i.test(key)) return f.states.memberships === "on";
  if (/^rentalsFooterLink$/i.test(key)) return f.states.rentals === "on";
  if (/^setsFooterLink$/i.test(key)) return f.setsOn;
  return true;
}

export function isProductPieceAvailable(f: StudioFeatures, pieceType: string): boolean {
  if (pieceType === "giftCard") return f.states.giftcards === "on";
  if (pieceType === "backInStock") return f.states.backinstock === "on";
  return true;
}

export function filterPlace(f: StudioFeatures, place: StudioPlace): StudioPlace | null {
  if (place.go === "footer:signup" && f.states.newsletter !== "on") return null;
  if (place.go === "copy:Reviews" && f.states.reviews !== "on") return null;
  if (place.go === "style:accounts") {
    if (f.states.accounts !== "on") return null;
    // When customer sign-in is toggled off, keep the place to turn it back on without navigating to the hidden Account page.
    return f.accountsLive ? place : { ...place, page: undefined };
  }
  if (place.page && !isTemplateAvailable(f, place.page)) return null;
  return place;
}

// ── Quiet Settings shortcuts (only for owner-toggleable "turnOn" features) ──────────────────

const SHORTCUT_META: {
  id: StudioFeatureKey;
  label: string;
  group: "Ways to sell" | "Extra features";
  description: string;
  keywords: string;
  hasPage?: boolean;
}[] = [
  ...WAYS.map(w => ({
    id: w.id as StudioFeatureKey,
    label: w.label,
    group: "Ways to sell" as const,
    description: w.line,
    keywords: `${w.label} ${w.id} turn on enable settings ${w.id === "giving" ? "support donations tips fundraiser" : w.id === "digital" ? "downloads files ebooks" : w.id === "classes" ? "workshops courses timetable" : w.id === "events" ? "tickets shows" : ""}`,
    hasPage: w.id !== "digital",
  })),
  { id: "repeats", label: "Repeat deliveries", group: "Extra features", description: "Customers get the same thing again every week or month.", keywords: "repeat deliveries subscriptions recurring auto ship turn on enable" },
  { id: "trade", label: "Trade accounts", group: "Extra features", description: "Other shops buy from you at trade prices.", keywords: "trade accounts wholesale b2b turn on enable" },
  { id: "points", label: "Points", group: "Extra features", description: "Customers earn points when they buy, then money off.", keywords: "points loyalty rewards birthday turn on enable" },
  { id: "countries", label: "Prices by country", group: "Extra features", description: "Set what people pay in US dollars, euros or pounds.", keywords: "prices by country currencies international turn on enable" },
  { id: "languages", label: "More languages", group: "Extra features", description: "Shoppers read your shop in Spanish, French or German.", keywords: "more languages translate multilingual turn on enable" },
];

export function turnOnShortcuts(f: StudioFeatures): TurnOnShortcut[] {
  if (f.beforeShop) return [];
  return SHORTCUT_META
    .filter(m => f.states[m.id] === "turnOn")
    .map(m => {
      const settingsAnchor = m.group === "Ways to sell" ? "gs-ways" as const : "gs-extras" as const;
      return {
        ...m,
        settingsAnchor,
        settingsPage: `general#${settingsAnchor}` as "general#gs-ways" | "general#gs-extras",
      };
    });
}

// ── Feature page readiness & main-app management links ───────────────────────────────────────

export function pageTemplateForFeature(id: StudioFeatureKey): string | null {
  switch (id) {
    case "bookings": return "bookingsPage";
    case "events": return "eventsPage";
    case "classes": return "classesPage";
    case "giving": return "supportPage";
    case "memberships": return "membershipPage";
    case "rentals": return "rentalsPage";
    default: return null;
  }
}

export function featurePageLink(f: StudioFeatures, templateId: string): FeaturePageLink | null {
  const base = templateId.split("~")[0];
  const s = f.settings || {};
  switch (base) {
    case "bookingsPage": {
      if (f.states.bookings !== "on") return null;
      const live = s.bookingsLive === true;
      return { featureId: "bookings", live, statusLabel: live ? "Live on your shop" : "Ready to design", hint: live ? "Showing your booking services." : "Add a service in Bookings so shoppers can see this page.", manageLabel: "Open Bookings", adminPlace: "bookings" };
    }
    case "eventsPage": {
      if (f.states.events !== "on") return null;
      const live = s.eventsLive === true;
      return { featureId: "events", live, statusLabel: live ? "Live on your shop" : "Ready to design", hint: live ? "Showing your upcoming events." : "Create your first event so shoppers can see this page.", manageLabel: "Open Events", adminPlace: "events" };
    }
    case "classesPage": {
      if (f.states.classes !== "on") return null;
      const live = s.classesLive === true;
      return { featureId: "classes", live, statusLabel: live ? "Live on your shop" : "Ready to design", hint: live ? "Showing your class timetable." : "Add a class so shoppers can see this timetable.", manageLabel: "Open Classes", adminPlace: "classes" };
    }
    case "supportPage": {
      if (f.states.giving !== "on") return null;
      const live = s.givingLive === true;
      return { featureId: "giving", live, statusLabel: live ? "Live on your shop" : "Ready to design", hint: live ? "Showing your giving options." : "Set your amounts so shoppers can see this page.", manageLabel: "Open Donations & tips", adminPlace: "giving" };
    }
    case "membershipPage": {
      if (f.states.memberships !== "on") return null;
      const live = s.membershipsLive === true;
      return { featureId: "memberships", live, statusLabel: live ? "Live on your shop" : "Ready to design", hint: live ? "Showing your membership plans." : "Create your first plan so shoppers can see this page.", manageLabel: "Open Memberships", adminPlace: "memberships" };
    }
    case "rentalsPage": {
      if (f.states.rentals !== "on") return null;
      const live = s.rentalsLive === true;
      return { featureId: "rentals", live, statusLabel: live ? "Live on your shop" : "Ready to design", hint: live ? "Showing your rental items." : "Add a rental item so shoppers can see this page.", manageLabel: "Open Rentals", adminPlace: "rentals" };
    }
    case "setsPage": {
      if (!f.setsOn) return null;
      const live = s.setsLive === true;
      return { featureId: "sets", live, statusLabel: live ? "Live on your shop" : "Ready to design", hint: live ? "Showing your active set offers." : "Add a “Pick any three” offer in Discounts so shoppers see this page.", manageLabel: "Open Discounts", adminPlace: "discounts" };
    }
    default:
      return null;
  }
}

export function sectionAdminLink(f: StudioFeatures, type: string, settings?: Record<string, any>): SectionAdminLink | null {
  if (BOOKING_ONLY_SECTIONS.has(type)) {
    return f.states.bookings === "on" ? { hint: "Services, team, and hours come from Bookings.", label: "Manage in Bookings", adminPlace: "bookings" } : null;
  }
  if (type === "BookTimeSection") {
    const isClassPhotos = Boolean(settings && typeof settings === "object" && settings.design === "photos");
    if (isClassPhotos && f.states.bookings !== "on" && f.states.classes === "on") {
      return { hint: "Classes and times come from Classes.", label: "Manage in Classes", adminPlace: "classes" };
    }
    return f.states.bookings === "on" ? { hint: "Services and times come from Bookings.", label: "Manage in Bookings", adminPlace: "bookings" } : null;
  }
  switch (type) {
    case "LaunchSection": return f.states.launches === "on" ? { hint: "Launch dates and lists come from Launches.", label: "Manage in Launches", adminPlace: "launches" } : null;
    case "CollectionListSection":
    case "FeaturedCollectionSection": return f.states.collections === "on" ? { hint: "Groups of products come from Collections.", label: "Manage in Collections", adminPlace: "collections" } : null;
    case "ProductReviewsSection":
    case "ClientReviewsSection": return f.states.reviews === "on" ? { hint: "Approved reviews come from Reviews.", label: "Manage in Reviews", adminPlace: "reviews" } : null;
    case "NewsletterSection":
    case "NewsletterPopupSection": return f.states.newsletter === "on" ? { hint: "Sign-ups and emails live in Newsletter.", label: "Manage in Newsletter", adminPlace: "newsletter" } : null;
    case "AppBlockSection": return f.states.apps === "on" ? { hint: "Connected app blocks live in Settings › Apps.", label: "Open Apps", adminPlace: "settings/apps" } : null;
    default: return null;
  }
}

// ── Non-destructive preview helpers ──────────────────────────────────────────────────────────

const SECTION_ARRAY_KEYS = ["sections", "homepageSections", "headerSections", "globalSections", "overlaySections"] as const;

/**
 * Preview-only copy of `design` with sections whose feature is off stripped out (matching real shoppers).
 * Never mutates or saves this back into the draft.
 */
export function previewDesignWithFeatures<T>(design: T, f: StudioFeatures): T {
  if (!design || typeof design !== "object") return design;
  let changed = false;
  const keep = (list: any[]) => {
    const next = list.filter(s => !s || typeof s !== "object" || isSectionAvailable(f, s));
    if (next.length !== list.length) changed = true;
    return next.length === list.length ? list : next;
  };
  const out: any = { ...(design as any) };
  for (const key of SECTION_ARRAY_KEYS) {
    if (Array.isArray(out[key])) out[key] = keep(out[key]);
  }
  for (const [key, val] of Object.entries<any>(out)) {
    if ((SECTION_ARRAY_KEYS as readonly string[]).includes(key)) continue;
    if (val && typeof val === "object" && !Array.isArray(val) && Array.isArray(val.sections)) {
      const nextSections = keep(val.sections);
      if (nextSections !== val.sections) out[key] = { ...val, sections: nextSections };
    }
  }
  return changed ? out : design;
}

/**
 * Preview-only settings reflecting live feature switches (`featuresOff`, `waysClosed`, `extras`) while preserving
 * real `*Live` flags for automatic storefront header/footer links.
 */
export function previewSettingsWithFeatures(settings: any, f: StudioFeatures): any {
  const base = mergeLiveSettings(settings, f.settings);
  const off = new Set<string>(Array.isArray(base.featuresOff) ? base.featuresOff : []);
  const closed = new Set<string>(Array.isArray(base.waysClosed) ? base.waysClosed : []);
  for (const id of PLATFORM_KEYS) {
    if (f.states[id] === "off") off.add(id);
  }
  for (const id of EXTRA_KEYS) {
    if (f.states[id] === "off") off.add(id);
  }
  for (const id of ["bookings", ...WAY_IDS] as const) {
    if (f.isPaused(id)) closed.add(id);
  }
  return {
    ...base,
    featuresOff: [...off],
    waysClosed: [...closed],
  };
}
