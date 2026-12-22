// The built-in parts of a page, kept in the same list as its sections (Studio, stage two of "change it from the inside",
// 22 December 2026). The product page comes first: its photos and buy card ("Photos and buying"), the "You may also
// like" row, the reviews and the recently viewed row used to be fixed code above the page's sections. Now each is one
// entry of `productPage.sections` with its own type, so sections go above, between and below them, and they move and hide
// like any other section. What each part shows is still drawn by BookDetail.tsx, which hands it over through
// ProductPartsContext (components/productParts.tsx). The shop page came second, with one part ("Products": the title,
// the category buttons, the filters, the cards and Show more, shopPieces.ts) that sections go above and below. The shop page
// and the category pages share one list, `storefront.sections`; a section says where it shows with `settings.showOn`.
// Pure and storefront-safe.
import { layerDesign, surfaceChain } from "./designModel";
import { sectionHome, sectionsSurface } from "./templateAlternates";
import { REGION_DEVICES, regionKey, regionVisible } from "./storefrontRegions";

export type ProductPartType = "ProductMainSection" | "ProductRelatedSection" | "ProductReviewsSection" | "ProductRecentSection";
export type ShopPartType = "ShopMainSection";
export type PagePart = {
  type: ProductPartType | ShopPartType; id: string; label: string; hint: string;
  /** Always on the page, always shown: it can be moved and nothing else. */
  required?: boolean;
  /** The part's own box in the page's region settings (storefrontRegions.ts). */
  region?: string;
};

/** In the order the page has always shown them. */
export const PRODUCT_PARTS: PagePart[] = [
  { type: "ProductMainSection", id: "pdp-main", label: "Photos and buying", hint: "The photos, the price and the Add to bag button", required: true },
  { type: "ProductRelatedSection", id: "pdp-related", label: "You may also like", hint: "A row of other products", region: "relatedBooks" },
  { type: "ProductReviewsSection", id: "pdp-reviews", label: "Reviews", hint: "What shoppers said about this product", region: "productReviews" },
  { type: "ProductRecentSection", id: "pdp-recent", label: "Recently viewed", hint: "The products this shopper looked at before", region: "recentRow" },
];

/** The shop page's own part, on the shop page and on every category page. */
export const SHOP_PART: PagePart = { type: "ShopMainSection", id: "shop-main", label: "Products", hint: "The title, the filters and the product cards", required: true };

const BY_TYPE = new Map<string, PagePart>([...PRODUCT_PARTS, SHOP_PART].map(p => [p.type, p]));
export const partOf = (type: unknown): PagePart | undefined => BY_TYPE.get(String(type));
export const isPagePart = (type: unknown): boolean => BY_TYPE.has(String(type));
export const isRequiredPart = (type: unknown): boolean => Boolean(partOf(type)?.required);

export const isProductSurface = (surface: string) => surface === "productPage" || surface.startsWith("productPage~");

/** The shop page, the category pages and their alternate templates. */
export const isShopSurface = (surface: string) => surface === "storefront" || surface === "collectionPage" || surface.startsWith("collectionPage~");

type AnySection = { id: string; type: string; visible?: boolean; settings?: Record<string, any> };

/** Whether a part showed before it had an entry of its own: the older switches, read the way the page read them. */
function shownBefore(part: PagePart, design: any): boolean {
  if (part.required) return true;
  if (part.type === "ProductRelatedSection" && design?.showRelatedProducts === false) return false;
  if (part.type === "ProductRecentSection" && design?.showRecentlyViewed === false) return false;
  return !part.region || regionVisible(design, part.region);
}

/**
 * The list with every built-in part in it, once. A part that has no entry yet comes in where the page has always shown
 * it: the four parts first, then the page's own sections; one that is missing later joins the part before it. The very
 * same list comes back when nothing is missing. `design` is the page's resolved design (older switches decide whether a
 * new entry starts hidden); `suffix` keeps ids unique across alternate templates.
 */
export function withProductParts<T extends AnySection>(list: T[], design: any, suffix = ""): T[] {
  const seen = new Set<string>();
  let changed = false;
  let out = list.filter(s => {
    if (!isPagePart(s?.type)) return true;
    if (seen.has(s.type)) { changed = true; return false; }
    seen.add(s.type);
    return true;
  });
  out = out.map(s => {
    if (!isRequiredPart(s?.type) || s.visible !== false) return s;
    changed = true;
    return { ...s, visible: true };
  });
  PRODUCT_PARTS.forEach((part, i) => {
    if (seen.has(part.type)) return;
    changed = true;
    const before = PRODUCT_PARTS.slice(0, i).map(p => out.findIndex(s => s.type === p.type)).filter(at => at >= 0);
    const at = before.length ? Math.max(...before) + 1 : 0;
    const entry = { id: part.id + suffix, type: part.type, visible: shownBefore(part, design), settings: {} } as unknown as T;
    out = [...out.slice(0, at), entry, ...out.slice(at)];
  });
  return changed ? out : list;
}

/** The product page's sections for one surface (its default or an alternate template), parts included. */
export function productPageSections(design: any, surface: string): AnySection[] {
  const owner = sectionsSurface(design, surface);
  const list = Array.isArray(design?.[owner]?.sections) ? design[owner].sections : [];
  return withProductParts(list, resolved(design, owner), suffixOf(owner));
}

const resolved = (design: any, surface: string) => layerDesign(design, ...surfaceChain(surface).map(id => design?.[id]));
const suffixOf = (surface: string) => (surface.includes("~") ? `-${surface.split("~")[1]}` : "");

/** The whole design with the parts written into the product page and every alternate that has sections of its own. */
export function designWithProductParts(design: any): any {
  if (!design || typeof design !== "object" || Array.isArray(design)) return design;
  let next = design;
  const surfaces = ["productPage", ...Object.keys(design).filter(k => k.startsWith("productPage~") && Array.isArray(design[k]?.sections))];
  for (const surface of surfaces) {
    const list = Array.isArray(design[surface]?.sections) ? design[surface].sections : [];
    const full = productPageSections(design, surface);
    if (full !== list) next = { ...next, [surface]: { ...(design[surface] || {}), sections: full } };
  }
  return next;
}

/**
 * A part shown again really shows: an older "hidden everywhere" on its box is taken off. The recently viewed row is on
 * other pages too, so there it is only switched on for this page. Compares the lists before and after an edit.
 */
export function clearOldHides(before: any, after: any): any {
  let next = after;
  for (const surface of Object.keys(after || {}).filter(isProductSurface)) {
    const was = before?.[surface]?.sections, now = after[surface]?.sections;
    if (!Array.isArray(now) || was === now || !Array.isArray(was)) continue;
    for (const s of now as AnySection[]) {
      const part = partOf(s.type);
      if (!part?.region || s.visible === false || was.find((x: AnySection) => x.id === s.id)?.visible !== false) continue;
      if (regionVisible(resolved(next, surface), part.region)) continue;
      const keys = REGION_DEVICES.map(device => regionKey(part.region!, "Visible", device));
      if (part.type === "ProductRecentSection") {
        const own = next[surface] || {};
        next = { ...next, [surface]: { ...own, regions: { ...(own.regions || {}), ...Object.fromEntries(keys.map(k => [k, true])) } } };
        continue;
      }
      const strip = (obj: any) => {
        if (!obj?.regions || !keys.some(k => k in obj.regions)) return obj;
        const regions = Object.fromEntries(Object.entries(obj.regions).filter(([k]) => !keys.includes(k)));
        const { regions: _old, ...rest } = obj;
        return Object.keys(regions).length ? { ...rest, regions } : rest;
      };
      next = strip(next);
      for (const id of surfaceChain(surface)) if (next[id]) next = { ...next, [id]: strip(next[id]) };
    }
  }
  return next;
}

// ── the shop page ─────────────────────────────────────────────────────────────────────────
/** Where a section of the shared shop list shows. Unset = the shop page only, so a new section never crowds every category. */
export type ShowOn = "shop" | "all" | "categories";
export const showOnOf = (section: AnySection): ShowOn => {
  const v = section?.settings?.showOn;
  return v === "all" || v === "categories" ? v : "shop";
};

/** The list with the Products part in it, once and always shown. New to the list, it goes last: sections have always been above the products. */
function withShopPart<T extends AnySection>(list: T[], suffix = ""): T[] {
  const at = list.findIndex(s => s?.type === SHOP_PART.type);
  if (at < 0) return [...list, { id: SHOP_PART.id + suffix, type: SHOP_PART.type, visible: true, settings: {} } as unknown as T];
  const extra = list.some((s, i) => s?.type === SHOP_PART.type && i !== at);
  if (!extra && list[at].visible !== false) return list;
  return list.filter((s, i) => s?.type !== SHOP_PART.type || i === at).map((s, i) => (i === at && s.visible === false ? { ...s, visible: true } : s));
}

const listOf = (design: any, surface: string): AnySection[] => (Array.isArray(design?.[surface]?.sections) ? design[surface].sections : []);

/** The shared list: the shop page's own sections, then any the category pages still keep in a list of their own (older designs). */
function sharedShopList(design: any): AnySection[] {
  const own = listOf(design, "storefront");
  const taken = new Set(own.map(s => s?.id));
  const older = listOf(design, "collectionPage").filter(s => s && s.type !== SHOP_PART.type && !taken.has(s.id))
    .map(s => ({ ...s, settings: { ...(s.settings || {}), showOn: "categories" } }));
  if (!older.length) return withShopPart(own);
  const at = own.findIndex(s => s?.type === SHOP_PART.type);
  return withShopPart(at < 0 ? [...own, ...older] : [...own.slice(0, at), ...older, ...own.slice(at)]);
}

/** The sections of the shop page or a category page (`surface`), the Products part included. `page`: only what shows there. */
export function shopPageSections(design: any, surface: string, page?: "shop" | "category"): AnySection[] {
  const owner = sectionsSurface(design, surface);
  // An alternate template with sections of its own is for categories only, so everything on it shows.
  if (owner !== "storefront") return withShopPart(listOf(design, owner), suffixOf(owner));
  const list = sharedShopList(design);
  return page ? list.filter(s => isPagePart(s?.type) || showOnOf(s) === "all" || showOnOf(s) === (page === "shop" ? "shop" : "categories")) : list;
}

/** The whole design with the Products part in the shop list and in every category template that has sections of its own. */
export function designWithShopParts(design: any): any {
  if (!design || typeof design !== "object" || Array.isArray(design)) return design;
  let next = design;
  const put = (surface: string, full: AnySection[]) => {
    if (full !== design[surface]?.sections) next = { ...next, [surface]: { ...(design[surface] || {}), sections: full } };
  };
  put("storefront", sharedShopList(design));
  if (design.collectionPage && "sections" in design.collectionPage) {
    const { sections: _moved, ...rest } = design.collectionPage;
    next = { ...next, collectionPage: rest };
  }
  for (const surface of Object.keys(design)) if (surface.startsWith("collectionPage~") && Array.isArray(design[surface]?.sections)) put(surface, shopPageSections(design, surface));
  return next;
}

/** Every page's built-in parts (what a design is always given before it is edited or drawn). */
export const designWithParts = (design: any): any => designWithShopParts(designWithProductParts(design));
export { sectionHome };
