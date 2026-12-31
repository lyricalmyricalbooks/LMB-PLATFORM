// What the short panel of a built-in page offers (StudioPagePart.tsx): its layouts, look and colours, by page. The keys
// belong to the page itself (features/site/pageLook.ts). Pure.
import { lastPickShows } from "./lastPick";
import { REGION_GROUPS } from "../../features/site/storefrontRegions";
import { siteKind } from "../../features/site/pageLook";
import { layerDesign, writeDesignValue } from "../../features/site/designModel";
import { collectStrings } from "./mediaLibrary";
import type { ElementRef } from "./elementCatalog";

export type PageLayout = { id: string; label: string; set: Record<string, any>; /** The little drawing, when it isn't the id's own. */ art?: string };
/** Another row of pictures: how the services, or the posts, are laid out. */
export type PageChoice = { title: string; key: string; fallback: string; options: { id: string; label: string; art?: string }[]; /** Shows this side of the page in the preview when picked. */ shows?: "list" | "post" };
export type PagePartSpec = {
  /** The page's name at the top of the panel. */
  title: string;
  layouts?: PageLayout[];
  choices?: PageChoice[];
  /** One of the shop's own pages: its words are written under Pages. */
  own?: boolean;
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
const LARGE_TITLE = 128;
const NO_LAYOUT = { pagePhotoPlace: undefined, pageAlign: undefined, pageShowRule: undefined, pageTitleSizePx: undefined, pageTitleSizePxMobile: undefined };
const OWN_PAGE: PageLayout[] = [
  { id: "", label: "Like the rest", art: "words", set: NO_LAYOUT },
  { id: "centred", label: "Centred", art: "plain", set: { ...NO_LAYOUT, pageAlign: "center", pageShowRule: false } },
  { id: "large", label: "Large title", set: { ...NO_LAYOUT, pageShowRule: false, pageTitleSizePx: LARGE_TITLE, pageTitleSizePxMobile: 60 } },
  { id: "right", label: "Photo right", set: { ...NO_LAYOUT, pagePhotoPlace: "right" } },
  { id: "left", label: "Photo left", set: { ...NO_LAYOUT, pagePhotoPlace: "left" } },
  { id: "top", label: "Photo on top", set: { ...NO_LAYOUT, pagePhotoPlace: "top" } },
];
const ABOVE: PageLayout[] = [PLAIN, { id: "top", label: "Photo on top", set: { pagePhotoPlace: "top" } }];

export const PAGE_PARTS: Record<string, PagePartSpec> = {
  accountPage: { title: "Account page", layouts: BESIDE, look: true, regions: "accountLayout", main: ["accountLogin"], photoNote: "The photo shows beside the sign-in, until someone signs in." },
  trackingPage: { title: "Order tracking page", layouts: BESIDE, look: true, regions: "trackingLayout", main: ["trackingForm"], photoNote: "The photo shows beside the look-up form, until an order opens." },
  wishlistPage: { title: "Wishlist page", layouts: BESIDE, look: true, regions: "wishlistLayout", main: ["wishlistEmpty"], photoNote: "The photo shows while the list is empty." },
  page404: { title: "Page not found", main: ["notFoundPanel"], layouts: [
    { id: "", label: "Centred", set: { notFoundDesign: "", pagePhotoPlace: undefined } }, { id: "large", label: "Large title", set: { notFoundDesign: "large", pagePhotoPlace: undefined } },
    ...BESIDE.slice(1), { id: "behind", label: "Photo behind", set: { pagePhotoPlace: "behind" } }] },
  bookingsPage: { title: "Book a time page", layouts: ABOVE, choices: [{ title: "Services", key: "bookingsLayout", fallback: "menu", options: [{ id: "menu", label: "List" }, { id: "tiles", label: "Photo cards" }, { id: "cards", label: "Simple cards" }] }], regions: "bookingsLayout", main: ["bookingsServices"] },
  eventsPage: { title: "Events page", layouts: ABOVE, regions: "eventsLayout", main: ["eventsList"] },
  classesPage: { title: "Classes page", layouts: ABOVE, regions: "classesLayout", main: ["classesWeek"] },
  supportPage: { title: "Support page", layouts: ABOVE, regions: "supportLayout" },
  membershipPage: { title: "Membership page", layouts: ABOVE, regions: "membershipLayout" },
  rentalsPage: { title: "Rentals page", layouts: ABOVE, regions: "rentalsLayout" },
  setsPage: { title: "Pick a set page", layouts: ABOVE, regions: "setsLayout" },
  journalPage: { title: "Blog page", regions: "journalLayout", main: ["journalList", "journalPostBody"], choices: [
    { title: "The list", key: "pageJournalList", fallback: "", shows: "list", options: [{ id: "", label: "Photo cards", art: "tiles" }, { id: "list", label: "One a line", art: "menu" }, { id: "lead", label: "Newest large", art: "lead" }] },
    { title: "Each post", key: "pageJournalPost", fallback: "", shows: "post", options: [{ id: "", label: "Title first", art: "under" }, { id: "photo", label: "Photo first", art: "top" }, { id: "beside", label: "Side by side", art: "right" }] }] },
  cartPage: { title: "Checkout", look: true, regions: "checkoutLayout" },
};
/** The photo itself (features/site/PagePhoto.tsx): clicking it opens the photos, like a photo anywhere else. */
export const PAGE_PHOTO = "Photo on this page";
export const WHOLE_PAGE = new Set([PAGE_PHOTO, "Account page", "Order tracking page", "Wishlist page", "Book a time page", "Link page", "Events page", "Classes page", "Support page", "Membership page", "Rentals page", "Pick a set page", "Blog page", "Checkout"]);
/** The words between the header and the footer of a page the owner wrote (features/site/PageView.tsx). */
const OWN_PAGE_LABEL = "Page";

/** The page's panel for a picked part, or null when the part has settings of its own. */
export function pagePartOf(templateId: string, element: Pick<ElementRef, "label" | "region"> | null, hasWords = false): PagePartSpec | null {
  // A page whose words are one of its parts (hasWords) keeps them in that part, so a photo beside them is that part's own.
  if (templateId.startsWith("page:")) return element?.label === OWN_PAGE_LABEL && !element.region ? { title: "This page", own: true, layouts: hasWords ? OWN_PAGE.filter(l => l.id !== "right" && l.id !== "left") : OWN_PAGE } : null;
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
  return spec.layouts?.some(l => l.id === "large") && look?.notFoundDesign === "large" ? "large" : spec.own ? (look?.pageAlign === "center" ? "centred" : Number(look?.pageTitleSizePx) === LARGE_TITLE ? "large" : "") : "";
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
export function pageSwitches(spec: PagePartSpec, onPage: Set<string>, visible: (id: string) => boolean, available?: (id: string) => boolean) {
  const group = REGION_GROUPS.find(g => g.id === spec.regions);
  return (group?.regions || []).filter(r => !r.required && !/navigation$/i.test(r.label) && (!available || available(r.id))).map(r => ({ id: r.id, label: r.label, on: visible(r.id) }))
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
export const BAG_PLACES = [{ id: "right", label: "From the right" }, { id: "left", label: "From the left" }, { id: "page", label: "Its own page" }, { id: "full", label: "Whole screen" }, { id: "corner", label: "Top corner" }, { id: "middle", label: "Middle" }, { id: "bottom", label: "Bottom" }] as const;
/** The bag, the header and the footer keep their colours in the design itself: the same words ColourChoice uses, and back. */
const PLACE_COLOURS = { cartDrawer: ["cartDrawerBg", "cartDrawerText"], header: ["headerBg", "headerColor"], footer: ["footerBg", "footerTextColor"] } as const;
export type ColouredPlace = keyof typeof PLACE_COLOURS;
export const placeColours = (design: any, place: ColouredPlace) => ({
  colorSchemeId: design?.elementSchemes?.[place], ownColours: design?.elementOwnColours?.[place], bgColor: design?.[PLACE_COLOURS[place][0]], headingColor: design?.[PLACE_COLOURS[place][1]],
});
export const writePlaceColours = (design: any, place: ColouredPlace, patch: Record<string, any>): any => {
  const keys: Record<string, string> = { colorSchemeId: `elementSchemes.${place}`, ownColours: `elementOwnColours.${place}`, bgColor: PLACE_COLOURS[place][0], headingColor: PLACE_COLOURS[place][1] };
  return Object.entries(patch).reduce((d, [key, value]) => (keys[key] ? lastPickShows(writeDesignValue(d, keys[key], value, "all"), keys[key], value) : d), design);
};
