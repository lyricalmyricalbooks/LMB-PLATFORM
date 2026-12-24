// What the short panel of a built-in page offers (StudioPagePart.tsx): its layouts, look and colours, by page. The keys
// belong to the page itself (features/site/pageLook.ts). Pure.
import { REGION_GROUPS } from "../../features/site/storefrontRegions";
import { siteKind } from "../../features/site/pageLook";
import { layerDesign, writeDesignValue } from "../../features/site/designModel";
import { collectStrings } from "./mediaLibrary";
import type { ElementRef } from "./elementCatalog";

export type PageLayout = { id: string; label: string; set: Record<string, any> };
export type PagePartSpec = {
  /** The page's name at the top of the panel. */
  title: string;
  layouts?: PageLayout[];
  /** Bookings: how the services are listed. */
  services?: boolean;
  /** Pages drawn by softPagesStyle.ts and checkoutSlipStyle.ts follow a look. */
  look?: boolean;
  /** The parts that can be shown or hidden, by their group in storefrontRegions.ts. */
  regions?: string;
  /** Said under the layouts when the photo shows only at some moments. */
  photoNote?: string;
  /** Clicking one of these opens the page's panel too: they are the page, for the owner. */
  main?: string[];
};

const PLAIN: PageLayout = { id: "", label: "No photo", set: { pagePhotoPlace: undefined } };
const BESIDE: PageLayout[] = [PLAIN, { id: "right", label: "Photo right", set: { pagePhotoPlace: "right" } }, { id: "left", label: "Photo left", set: { pagePhotoPlace: "left" } }];
const ABOVE: PageLayout[] = [PLAIN, { id: "top", label: "Photo on top", set: { pagePhotoPlace: "top" } }];

export const PAGE_PARTS: Record<string, PagePartSpec> = {
  accountPage: { title: "Account page", layouts: BESIDE, look: true, regions: "accountLayout", main: ["accountLogin"], photoNote: "The photo shows beside the sign-in, until someone signs in." },
  trackingPage: { title: "Order tracking page", layouts: BESIDE, look: true, regions: "trackingLayout", main: ["trackingForm"], photoNote: "The photo shows beside the look-up form, until an order opens." },
  wishlistPage: { title: "Wishlist page", layouts: BESIDE, look: true, regions: "wishlistLayout", main: ["wishlistEmpty"], photoNote: "The photo shows while the list is empty." },
  page404: { title: "Page not found", main: ["notFoundPanel"], layouts: [
    { id: "", label: "Centred", set: { notFoundDesign: "", pagePhotoPlace: undefined } }, { id: "large", label: "Large title", set: { notFoundDesign: "large", pagePhotoPlace: undefined } },
    ...BESIDE.slice(1)] },
  bookingsPage: { title: "Book a time page", layouts: ABOVE, services: true, regions: "bookingsLayout", main: ["bookingsServices"] },
  eventsPage: { title: "Events page", layouts: ABOVE, regions: "eventsLayout", main: ["eventsList"] },
  classesPage: { title: "Classes page", layouts: ABOVE, regions: "classesLayout", main: ["classesWeek"] },
  supportPage: { title: "Support page", layouts: ABOVE, regions: "supportLayout" },
  membershipPage: { title: "Membership page", layouts: ABOVE, regions: "membershipLayout" },
  rentalsPage: { title: "Rentals page", layouts: ABOVE, regions: "rentalsLayout" },
  setsPage: { title: "Pick a set page", layouts: ABOVE, regions: "setsLayout" },
  cartPage: { title: "Checkout", look: true, regions: "checkoutLayout" },
};
/** The photo itself (features/site/PagePhoto.tsx): clicking it opens the photos, like a photo anywhere else. */
export const PAGE_PHOTO = "Photo on this page";
export const WHOLE_PAGE = new Set([PAGE_PHOTO, "Account page", "Order tracking page", "Wishlist page", "Book a time page", "Events page", "Classes page", "Support page", "Membership page", "Rentals page", "Pick a set page", "Checkout"]);

/** The page's panel for a picked part, or null when the part has settings of its own. */
export function pagePartOf(templateId: string, element: Pick<ElementRef, "label" | "region"> | null): PagePartSpec | null {
  const spec = PAGE_PARTS[templateId];
  if (!spec || !element) return null;
  return (element.region ? spec.main?.includes(element.region) : WHOLE_PAGE.has(element.label)) ? spec : null;
}

/** The page a smaller part belongs to ("Order summary" on order tracking), for the way to its layouts and colours. */
export function pageAround(templateId: string, element: Pick<ElementRef, "region"> | null): PagePartSpec | null {
  const spec = PAGE_PARTS[templateId], group = spec && REGION_GROUPS.find(g => g.id === (spec.regions || "recoveryLayout"));
  return spec && element?.region && group?.regions.some(r => r.id === element.region) && !spec.main?.includes(element.region) ? spec : null;
}

/** Which layout the page has now. A photo that was never picked isn't drawn, so the page still counts as plain. */
export function pageLayoutNow(look: any, spec: PagePartSpec): string {
  const place = look?.pagePhotoUrl ? look?.pagePhotoPlace || "" : "";
  if (spec.layouts?.some(l => l.id && l.id === place)) return place;
  return spec.layouts?.some(l => l.id === "large") && look?.notFoundDesign === "large" ? "large" : "";
}

export const PAGE_LOOKS = [{ id: "lines", label: "Lines" }, { id: "soft", label: "Soft" }, { id: "quiet", label: "Quiet" }, { id: "open", label: "Open" }] as const;
export const siteLook = (design: any): string => siteKind(design) || "lines";
export const pageLookNow = (look: any, design: any): string => look?.pageLook || siteLook(design);

/** The page's design as it is drawn: the shop's, with the page's own on top. */
export const pageDesign = (design: any, surface: string): any => layerDesign(design, design?.[surface]);
/** Several of the page's own values at once. */
export const writePage = (design: any, surface: string, patch: Record<string, any>): any =>
  Object.entries(patch).reduce((d, [key, value]) => writeDesignValue(d, key, value, { surface }), design);

/** This page's look on every page like it: it becomes the shop's, and pages that had one of their own follow again. */
export function lookEverywhere(design: any, look: string): any {
  let next = writeDesignValue(design, "utilityPagesDesign", look === "lines" ? "" : look, "all");
  for (const id of Object.keys(PAGE_PARTS)) if (next?.[id]?.pageLook) next = writeDesignValue(next, "pageLook", undefined, { surface: id });
  return next;
}

/** The parts of this page the owner can show or hide: the ones on it now, and the ones already hidden. */
export function pageSwitches(spec: PagePartSpec, onPage: Set<string>, visible: (id: string) => boolean) {
  const group = REGION_GROUPS.find(g => g.id === spec.regions);
  return (group?.regions || []).filter(r => !r.required && !/navigation$/i.test(r.label)).map(r => ({ id: r.id, label: r.label, on: visible(r.id) }))
    .filter(r => onPage.has(r.id) || !r.on);
}

const PHOTO_KEY = /(image|photo|picture|poster)url$|^(image|photo|src|coverImage)$/i;
/** A photo to start with, so picking a photo layout shows one at once: the home page's first, else a product's. */
export function firstPhoto(design: any, books: any[] = []): string {
  const ok = (v: unknown): v is string => typeof v === "string" && /^(https?:\/\/|\/|data:image)/.test(v);
  const home = collectStrings([design?.hero, design?.heroPage?.sections, design?.homepageSections, design?.storefront?.sections, design?.sections])
    .find(s => PHOTO_KEY.test(String(s.path[s.path.length - 1])) && ok(s.value));
  if (home) return home.value;
  for (const b of books) for (const v of [b?.coverImage, b?.image, ...(Array.isArray(b?.images) ? b.images : [])]) { const url = typeof v === "string" ? v : v?.url || v?.src; if (ok(url)) return url; }
  return "";
}

// ── The bag ──────────────────────────────────────────────────────────────────
export const BAG_LABELS = new Set(["Cart drawer", "Bag page"]);
export const BAG_PLACES = [{ id: "right", label: "From the right" }, { id: "left", label: "From the left" }, { id: "page", label: "Its own page" }, { id: "full", label: "Whole screen" }] as const;
/** The bag's colours in the words ColourChoice uses, and back. */
export const bagColours = (design: any) => ({
  colorSchemeId: design?.elementSchemes?.cartDrawer, ownColours: design?.elementOwnColours?.cartDrawer, bgColor: design?.cartDrawerBg, headingColor: design?.cartDrawerText,
});
const BAG_KEYS: Record<string, string> = { colorSchemeId: "elementSchemes.cartDrawer", ownColours: "elementOwnColours.cartDrawer", bgColor: "cartDrawerBg", headingColor: "cartDrawerText" };
export const writeBagColours = (design: any, patch: Record<string, any>): any =>
  Object.entries(patch).reduce((d, [key, value]) => (BAG_KEYS[key] ? writeDesignValue(d, BAG_KEYS[key], value, "all") : d), design);
