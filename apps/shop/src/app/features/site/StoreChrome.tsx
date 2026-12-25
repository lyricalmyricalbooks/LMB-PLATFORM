import { createContext, useContext, type ReactNode } from "react";
import { layerDesign } from "./designModel";
import { StoreFooter } from "./StoreFooter";
import { StoreHeader } from "./StoreHeader";
import { useSiteData } from "./useSiteData";
import { bookingsMenu } from "./bookingsMenu";
import { PageTopPhoto } from "./PagePhoto";
import { pagePhoto } from "./pageLook";

/** Pages that had their own small title bar and no shop header before Studio 2.0 · 2.1. */
export type UtilitySurface = "wishlistPage" | "accountPage" | "trackingPage" | "bookingsPage" | "eventsPage" | "classesPage" | "supportPage" | "membershipPage" | "rentalsPage" | "setsPage" | "journalPage" | "bagPage" | "page404";

const InStoreChrome = createContext(false);

/**
 * True inside <StoreChrome> with the shop header showing. A page's own title bar then renders as a
 * plain row instead of a second `<header>`, so there is one banner landmark and Studio's page structure
 * lists it under Page, not Header.
 */
export const useInStoreChrome = () => useContext(InStoreChrome);

/**
 * Style › Header & announcement bar › "Show the shop header & footer on wishlist, account, order
 * tracking and missing pages" (`showStoreChromeOnUtilityPages`, on by default). A value on the
 * page's own canvas (design[surface]) wins over the root, like other page settings.
 */
export function storeChromeVisible(design: any, surface: UtilitySurface): boolean {
  if (!design) return false;
  return layerDesign(design, design[surface]).showStoreChromeOnUtilityPages !== false;
}

/**
 * The one storefront header and footer around the wishlist, account, order-tracking and 404 pages.
 * The wrapper element is always rendered (as `display: contents` while hidden or loading), so the page
 * inside never remounts when the setting or the site data changes.
 */
export function StoreChrome({ surface, children }: { surface: UtilitySurface; children: ReactNode }) {
  const { settings, pages, books, loading } = useSiteData();
  const design = settings?.design;
  // The blog never had a small title bar of its own, so it always has the shop's header.
  const visible = !loading && (surface === "journalPage" || storeChromeVisible(design, surface));
  const header = surface === "bookingsPage" ? bookingHeader(design) : design;
  // The missing page's photo can fill the screen from its very top: a see-through header then lies over it.
  const overPhoto = surface === "page404" && pagePhoto(layerDesign(design, design?.page404))?.place === "behind";
  return (
    <div data-fm-store={visible ? true : undefined} data-store-chrome={surface} className={visible ? "fm-page flex min-h-screen flex-col" : "contents"}>
      {visible && <StoreHeader overPhoto={overPhoto} design={header} pages={pages || []} books={books || []} settings={settings} />}
      {/* Always there, so the page inside never restarts. The page's own colours (pageLook.ts) go on what it holds. */}
      <div data-page-content className="contents">
        {!loading && <PageTopPhoto design={design} />}
        <InStoreChrome.Provider value={visible}>{children}</InStoreChrome.Provider>
      </div>
      {visible && <StoreFooter settings={settings} pages={pages || []} />}
    </div>
  );
}

/**
 * The booking menu's header on a phone (Booking menu plan, part 1): the logo and a menu button on one row, so the
 * first service sits near the top of the screen, as on a salon's own booking page opened from Instagram. Only when the
 * shop keeps the default tabs across the top; a menu style the owner picked stays.
 */
export function bookingHeader(design: any): any {
  if (!design || !bookingsMenu(design)) return design;
  const style = design.storefront?.mobileNavStyle ?? design.mobileNavStyle ?? "tabs";
  return style === "tabs" ? { ...design, storefront: { ...design.storefront, mobileNavStyle: "icon" } } : design;
}
