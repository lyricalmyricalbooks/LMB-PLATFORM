// Ad tracking codes: Meta (Facebook and Instagram), Pinterest, TikTok, Google Ads, Snapchat, Reddit and Microsoft, each
// set on its app's page (Settings › Apps) and published as `settings/website.analytics.<field>` (AD_FIELDS). Tied to the
// cookie banner: nothing loads or is sent until the shopper says yes to marketing cookies (consentAllows("marketing");
// undecided counts as yes only when the owner switched the banner off), and never in the Studio preview or a share link,
// in the owner's browser, for robots, or on admin, account and order tracking pages. A later "no" stops every event.
// What is sent: page views, and a product seen, added to the bag, checkout started and paid for, with product ids (the
// ones in the shop's product files, lib/feedItemId.mjs), prices and the total. Never names, emails or addresses.
// This file is the small part every page carries; the companies' own code is in adVendors.ts, fetched only when needed.
import { ROUTER_BASENAME } from "../features/site/languageAddress";
import { CONSENT_EVENT, consentAllows } from "./consent";
import { inEditorPreview } from "./trackingGuard";
import { inThemePreview } from "../features/site/themePreview";
import { isOwnerDevice, isShopOwner, looksAutomated } from "./ownerDevice";
import { restoredUser } from "../../lib/authSession";
import { feedItemId } from "./feedItemId.mjs";

export type AdCompany = "meta" | "pinterest" | "tiktok" | "google" | "snapchat" | "reddit" | "microsoft";
export type AdIds = Record<AdCompany, string>;
/** Where each company's code is saved, in `settings/website.analytics`. */
export const AD_FIELDS: Record<AdCompany, string> = {
  meta: "metaPixelId", pinterest: "pinterestTagId", tiktok: "tiktokPixelId", google: "googleAdsTag",
  snapchat: "snapchatPixelId", reddit: "redditPixelId", microsoft: "microsoftAdsTag",
};
export const AD_COMPANIES = Object.keys(AD_FIELDS) as AdCompany[];

const clean = (pattern: RegExp, fix: (v: string) => string = (v) => v) => (value: unknown): string => {
  const v = fix(String(value ?? "").trim());
  return pattern.test(v) ? v : "";
};
/** Each company's code as it shows it, or "" when what was given isn't one. */
export const cleanAdId: Record<AdCompany, (value: unknown) => string> = {
  /** Digits only (Events Manager). */
  meta: clean(/^\d{10,20}$/),
  /** Digits only (Ads › Conversions › Tag manager). */
  pinterest: clean(/^\d{10,16}$/),
  /** Capital letters and digits (Events Manager › Web events). */
  tiktok: clean(/^[A-Z0-9]{15,25}$/, (v) => v.toUpperCase()),
  /** "AW-123456789", or with the sale's own label: "AW-123456789/AbC-D_efG". */
  google: clean(/^AW-\d{6,15}(\/[A-Za-z0-9_-]{5,60})?$/, (v) => v.replace(/^aw-/i, "AW-")),
  /** Snapchat's long id with dashes. */
  snapchat: clean(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/, (v) => v.toLowerCase()),
  /** "t2_abc123" or "a2_abc123". */
  reddit: clean(/^[at]2_[a-z0-9]{3,30}$/),
  /** Digits only (Conversion tracking › UET tag). */
  microsoft: clean(/^\d{6,16}$/),
};

const eachCompany = (read: (c: AdCompany) => string): AdIds => Object.fromEntries(AD_COMPANIES.map((c) => [c, read(c)])) as AdIds;
/** The saved codes from a settings object (admin or public), cleaned. */
export const adIdsOf = (settings: any): AdIds => eachCompany((c) => cleanAdId[c](settings?.analytics?.[AD_FIELDS[c]]));

const BASE = ROUTER_BASENAME;
const BLOCKED = /^\/(admin|studio-fixture|account|track)(\/|\.|$)/;
/** Pages that never send anything to ad companies: the admin and pages with a shopper's own details. */
export function adsAllowedPath(path: string, base = BASE): boolean {
  let p = String(path || "/");
  if (base && (p === base || p.startsWith(`${base}/`))) p = p.slice(base.length) || "/";
  if (!p.startsWith("/")) p = `/${p}`;
  return !BLOCKED.test(p);
}

/** One product in an event. `groupId` is set when it is one edition of several. */
export type AdItem = { id: string; groupId: string; price: number; quantity: number };
export type AdStep = "view" | "add" | "checkout" | "purchase";
export type AdEvent = { items: AdItem[]; value: number; currency: string; orderId?: string };

const cents = (n: unknown) => Math.round((Number(n) || 0) * 100) / 100;
/** Bag or order lines as ad items. Gift cards aren't in the product files, so they count in the total only. */
export function adItems(lines: any): AdItem[] {
  return (Array.isArray(lines) ? lines : []).filter((l) => l?.id && l.productType !== "giftCard" && !l.giftCard && !l.giftCardDetails).slice(0, 50).map((l) => ({
    id: feedItemId(String(l.id), l.variantId), groupId: l.variantId ? feedItemId(String(l.id)) : "",
    price: cents(l.price), quantity: Math.max(1, Number(l.quantity) || 1),
  }));
}

/** A product page's item: the edition in the address, else the first one made (the files list editions, not the product). */
export function adProduct(book: any, price: number, search = typeof window === "undefined" ? "" : window.location.search): AdItem[] {
  const made = (Array.isArray(book?.variants) ? book.variants : []).filter((v: any) => v?.id && v.notMade !== true);
  const asked = new URLSearchParams(search).get("variant");
  const variant = made.find((v: any) => v.id === asked) || made[0];
  return adItems([{ ...book, variantId: variant?.id, price, quantity: 1 }]);
}

type Vendors = typeof import("./adVendors");
let ids: AdIds = eachCompany(() => "");
let vendors: Vendors | null = null;
let listening = false;
let owner: Promise<boolean> | null = null;
let lastPage = "";
/** The product on screen, so a shopper who says yes to cookies on its page is counted as having seen it. */
let onScreen: { path: string; event: AdEvent } | null = null;
/** Steps taken before the shop's settings arrived. */
let early: Array<[AdStep, AdEvent]> = [];

const anyId = () => AD_COMPANIES.some((c) => ids[c]);
const here = () => (typeof window === "undefined" ? "/" : window.location.pathname);

/** Whether ad companies may hear about this shopper right now. */
async function adsAllowed(): Promise<boolean> {
  if (typeof window === "undefined" || inEditorPreview() || inThemePreview() || !consentAllows("marketing") || isOwnerDevice() || looksAutomated()) return false;
  owner = owner || restoredUser(1500).then(u => !!u && isShopOwner(u.email)).catch(() => false);
  return !(await owner);
}

/** The companies' code with every set one started, or null when nothing may be sent. */
async function ready(): Promise<Vendors | null> {
  if (!anyId() || !(await adsAllowed())) return null;
  const code = await import("./adVendors").catch(() => null);
  if (!code || !consentAllows("marketing")) return null; // the shopper may have changed their mind while we waited
  vendors = code;
  code.startAds(ids);
  return code;
}

/** Called whenever the route changes (App.tsx): one page view per page, on public pages only. */
export async function adPixelsRoute(): Promise<void> {
  const path = here();
  if (!adsAllowedPath(path) || path === lastPage) return;
  const code = await ready();
  if (!code || here() !== path || path === lastPage) return;
  lastPage = path;
  code.sendPage();
}

/** Checkout started counts once for the same bag: coming back from the bank's page, or a reload, is not a new start. */
function sameBagAgain(event: AdEvent): boolean {
  const bag = JSON.stringify(event.items);
  try {
    if (window.sessionStorage.getItem("ad_checkout_bag") === bag) return true;
    window.sessionStorage.setItem("ad_checkout_bag", bag);
  } catch { /* storage unavailable: count it */ }
  return false;
}

/** One step towards a sale. Nothing is kept or sent for a shopper who hasn't agreed, except the product on screen. */
export async function adPixelsEvent(step: AdStep, event: AdEvent): Promise<void> {
  if (typeof window === "undefined") return;
  const path = here();
  // A paid order's page can be the order tracking one; it is sent with no page of its own.
  if (step !== "purchase" && !adsAllowedPath(path)) return;
  if (step === "purchase" ? !event.orderId || !(event.value >= 0) : !event.items.length) return;
  if (step === "view") onScreen = { path, event };
  if (!anyId()) { if (early.length < 10) early.push([step, event]); return; }
  await adPixelsRoute();
  const code = await ready();
  if (!code || (step === "checkout" && sameBagAgain(event))) return;
  code.sendStep(step, { ...event, value: cents(event.value), currency: /^[A-Z]{3}$/.test(event.currency) ? event.currency : "CAD" });
}

function consentChanged() {
  const yes = consentAllows("marketing");
  vendors?.sendConsent(yes);
  if (!yes) { lastPage = ""; early = []; return; }
  if (onScreen?.path === here()) void adPixelsEvent("view", onScreen.event);
  else void adPixelsRoute();
}

/** Called once the public settings are read. Missing or invalid codes keep that company off. */
export function configureAdPixels(settings: any) {
  if (typeof window === "undefined") return;
  const next = adIdsOf(settings);
  if (!AD_COMPANIES.some((c) => next[c])) return;
  ids = eachCompany((c) => ids[c] || next[c]);
  if (!listening) {
    listening = true;
    window.addEventListener(CONSENT_EVENT, consentChanged);
  }
  const waiting = early;
  early = [];
  if (!waiting.length) void adPixelsRoute();
  for (const [step, event] of waiting) void adPixelsEvent(step, event);
}

/** Test hook: forget the module state between tests. */
export function __resetAdPixelsForTests() {
  ids = eachCompany(() => "");
  if (typeof window !== "undefined") window.removeEventListener(CONSENT_EVENT, consentChanged);
  vendors?.__resetAdVendorsForTests();
  vendors = null; listening = false; owner = null; lastPage = ""; onScreen = null; early = [];
}
