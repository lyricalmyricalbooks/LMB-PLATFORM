import { layerDesign } from "./designModel";
import { withPageColours } from "./pageLook";
import { isProductPath } from "../../lib/productHref";

/** Resolve page overrides over root tokens; keep template trees available. */
// A stray "%" in a typed URL (e.g. /page/50%-off) must not crash the page.
const safeDecode = (value: string) => { try { return decodeURIComponent(value); } catch { return value; } };

export function resolveSurfaceDesign(design: any, pathname: string) {
  if (!design) return design;
  const template = isProductPath(pathname) ? "productPage"
    : pathname.startsWith("/collections/") ? "collectionPage"
    : pathname === "/checkout" ? "cartPage"
    // Pages with no surface of their own follow the shop, never the missing page's look.
    : /^\/((fr|en)\/)?(cart|links)(\/|$)/.test(pathname) ? null
    : pathname.startsWith("/page/") ? "page"
    : pathname === "/wishlist" ? "wishlistPage"
    : pathname === "/account" || pathname.startsWith("/account/") ? "accountPage"
    : pathname === "/track" ? "trackingPage"
    : pathname === "/book" || pathname.startsWith("/book/") ? "bookingsPage"
    : pathname === "/events" ? "eventsPage"
    : pathname === "/classes" ? "classesPage"
    : pathname === "/support" ? "supportPage"
    : pathname === "/membership" ? "membershipPage"
    : pathname === "/rentals" ? "rentalsPage"
    : pathname === "/sets" ? "setsPage"
    : /^\/((fr|en)\/)?journal(\/|$)/.test(pathname) ? "journalPage"
    : pathname !== "/" && !pathname.startsWith("/admin") ? "page404" : null;
  if (!template) return design;
  const custom = template === "page" ? design[`page:${safeDecode(pathname.slice(6))}`] : null;
  if (!design[template] && !custom) return template === "cartPage" ? withPageColours(design) : design;
  const own = layerDesign(design, design[template], custom);
  return template === "cartPage" ? withPageColours(own) : own;
}

/** MainSite owns home, catalog and routed collections; their tokens must follow the active canvas. */
// Alternate collection templates (Studio 2.8) bring their own sections only; collection pages style from the default.
export function resolveMainDesign(design: any, catalog: boolean, collection: boolean) {
  const base = design || {};
  const primary = collection || catalog ? base.storefront : base.heroPage;
  const local = collection ? base.collectionPage : null;
  return layerDesign(base, primary, local);
}

/** Product controls inherit catalog defaults, then retain the product canvas overrides (and an alternate's, 2.8). */
export function resolveProductDesign(design: any, productSurface = "productPage") {
  const base = design || {};
  return layerDesign(base, base.storefront, base.productPage, productSurface !== "productPage" ? base[productSurface] : null);
}
