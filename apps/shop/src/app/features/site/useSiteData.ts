import { setBookingsLead, setBookingsLive } from "./bookingsLive";
import { shareSitePages } from "./sitePages";
import { shareAppBlocks } from "./appBlocks";
import { shareWelcomeOffer } from "./welcomeOffer";
import { setEventsLive } from "./eventsLive";
import { setClassesLive } from "./classesLive";
import { setGivingLive } from "./supportLive";
import { setMembershipsLive } from "./membershipLive";
import { setRentalsLive } from "./rentalsLive";
import { setShopSocial } from "./shopSocial";
import { useLocation } from "react-router";
import { consentAllows, CONSENT_EVENT } from "../../lib/consent";
import { noteOtherLanguages, noteShopLanguage } from "./shopLanguage";
import { inShopperLanguage } from "./inShopperLanguage";
import { otherLanguages } from "../../../shared/shopLanguages";
import { isLiveBook } from "./liveBook";
import { resolveSurfaceDesign } from "./surfaceDesign";
import { useCallback, useEffect, useMemo, useState } from "react";
import { publicApi } from "../../lib/publicApi";
import { funnelApi } from "../../lib/commerce";
import { DEFAULT_SETTINGS } from "./constants";
import { subscribePreview } from "./previewTab";
import { readSiteCache, writeSiteCache, SITE_CACHE_EVENT } from "./siteCache";
import type { Book, SiteSettings, Page } from "./types";
import { RISO_NOIR_TOKENS, withRisoNoirDefault } from "./risoNoir";
import { setSiteIdentity } from "../../lib/seo";
import { applyFavicon } from "./favicon";
import { applyCustomCode } from "./customCode";
import { configureGa4 } from "../../lib/ga4";
import { configureClarity } from "../../lib/clarity";
import { configureTawk } from "../../lib/tawkChat";
import { adIdsOf, configureAdPixels } from "../../lib/adPixels";
import { applyBackorderPolicy } from "./backorder";
import { countryPriceFor, priceBookFor } from "../../../shared/countryPrices";
import { useShopperRate } from "../../CurrencyContext";
import { shopCurrency } from "../../../lib/shopProfile";
import { withBundleStock } from "./bundleStock";
import { resolveProductRoutes } from "./productRoutes";
import { loadCatalog, newestFirst } from "./loadCatalog";
import { currentStorefrontData, fetchStorefrontDataFile } from "./storefrontDataFile";
import { inThemePreview, loadThemePreview } from "./themePreview";
import { isPost } from "./blogPosts";
import { withTryout } from "./tryout";
import { featureOn, soldHere, withFeaturesOff } from "../../../shared/featureSwitches";
import { withShopStartFor, withShopWordsFor } from "../../admin/sells";
import { leadsWithBooking, withServicesStorefront, withoutEarlyBanner } from "./servicesStorefront";
import { shopProfile } from "../../../lib/shopProfile";
import { setProductSells } from "../../lib/productHref";

const isPreviewUrl = () => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("preview") === "true";

/**
 * Latest Studio snapshot (preview only). Kept on window so components that mount later (cart drawer,
 * product page after navigation) start from the unsaved state, and so the late Firestore load never
 * overwrites what Studio sent.
 */
type PreviewSnapshot = { settings?: any; books?: Book[]; pages?: Page[] };
const previewSnapshot = (): PreviewSnapshot | null => (isPreviewUrl() ? (window as any).__studioPreviewState || null : null);

// One bootstrap request for the whole storefront, including route changes and
// StrictMode remounts. This is display data only; checkout still validates on the server.
const SITE_DATA_FRESH_MS = 30_000;
let siteDataRequest: Promise<[any[], any, any]> | null = null;
let siteDataLoadedAt = 0;
// The last successful read, so a page mounting just after it (the server-rendered landing page) starts with it.
let lastSiteData: [any[], any, any] | null = null;
function loadSiteData() {
  if (!siteDataRequest || Date.now() - siteDataLoadedAt >= SITE_DATA_FRESH_MS) {
    // Infinity marks an in-flight request, which every consumer should join.
    siteDataLoadedAt = Infinity;
    siteDataRequest = readSiteData().then(data => inShopperLanguage(data, publicApi.getWebsiteWords)).then(result => {
      siteDataLoadedAt = Date.now();
      lastSiteData = result;
      return result;
    }, error => {
      siteDataRequest = null;
      siteDataLoadedAt = 0;
      throw error;
    });
  }
  return siteDataRequest;
}

/**
 * The catalog file on Hosting when nothing changed since it was built (one Firestore read), else the Firestore
 * reads as always. Both give the same books, settings and pages (features/site/storefrontDataFile.ts).
 */
async function readSiteData(): Promise<[any[], any, any]> {
  // A preview that is the whole shop (the live demo shops, src/demoShop): its snapshot is all there is, so no database
  // or catalog file is read.
  const only = previewSnapshot();
  if (only && (window as any).__studioPreviewOnly === true) return [only.books || [], { ...DEFAULT_SETTINGS, ...(only.settings || {}) }, only.pages || []];
  const file = await currentStorefrontData(fetchStorefrontDataFile, publicApi.getCatalogVersion);
  if (file) return [newestFirst(file.books as any[]), await withTryout(publicApi.publicSettingsFrom(file.settings)), publicApi.sortPages(file.pages)];
  return Promise.all([
    loadCatalog((size, cursor) => publicApi.getStorefrontBooks(size, cursor)).then(newestFirst),
    publicApi.getPublicSettings().then(s => withTryout(s)),
    publicApi.getPublishedPages(),
  ]);
}

/**
 * Starts the shop data read early (main.tsx, landing on a server-rendered page). Null when nothing needs waiting
 * for: the Studio preview, a share preview, or this tab already has the data cached.
 */
export function preloadSiteData(): Promise<unknown> | null {
  if (typeof window === "undefined" || isPreviewUrl() || inThemePreview() || readSiteCache()) return null;
  return loadSiteData();
}

/** Data a just-finished early read already has, in the session cache's shape (never for previews). */
function preloadedSiteData() {
  if (!lastSiteData || isPreviewUrl() || inThemePreview()) return null;
  const [books, settings, pages] = lastSiteData;
  if (!Array.isArray(books) || !Array.isArray(pages) || !settings || typeof settings !== "object") return null;
  return { books, settings: { ...settings }, pages };
}

const NO_BOOKS: Book[] = [];

/** Two readings of the settings that differ in nothing but the design, which the designer changes many times a second. */
export function sameButDesign(a: any, b: any): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of keys) if (key !== "design" && key !== "draftDesign" && !Object.is(a[key], b[key])) return false;
  return true;
}

export function useSiteData() {
  const location = useLocation();
  const [cached] = useState(() => typeof window !== "undefined" ? readSiteCache() || preloadedSiteData() : null);
  const snap = previewSnapshot();
  const [books, setBooks] = useState<Book[]>(snap?.books || cached?.books || []);
  const [saved, setSettings] = useState<SiteSettings>(() => {
    const base = { ...(cached?.settings || DEFAULT_SETTINGS), ...(snap?.settings || {}) };
    const preview = isPreviewUrl() ? (window as any).__studioPreviewDesign : null;
    return preview ? { ...base, design: preview } : base;
  });
  // A feature the control room has off reads as one the shop never set up (shared/featureSwitches.ts).
  const settings = useMemo(() => withFeaturesOff(saved), [saved]);
  // The language choice in the header and footer reads the shop's other languages from here (shopLanguage.ts).
  noteOtherLanguages(otherLanguages(settings));
  const [savedPages, setPages] = useState<Page[]>(snap?.pages || cached?.pages || []);
  // No post opens anywhere while the blog is off.
  const pages = useMemo(() => (featureOn(settings, "blog") ? savedPages : savedPages.filter((page) => !isPost(page))), [savedPages, settings]);
  // Sections that list pages (Blog posts) read the newest list from here (sitePages.ts).
  useEffect(() => { shareSitePages(pages); }, [pages]);
  // App blocks (plan phase 4.5) read the shop's list of blocks from here (appBlocks.ts).
  useEffect(() => { shareAppBlocks((settings as any)?.appBlocks); }, [settings]);
  // The newsletter boxes say what joining gives from here (welcomeOffer.ts).
  useEffect(() => { shareWelcomeOffer(settings as any); }, [settings]);
  const [loading, setLoading] = useState(!cached && !snap);
  // True once this mount's own load has finished (cached content may be shown before that).
  const [fresh, setFresh] = useState(false);
  // The read failed (offline, blocked, refused): shown as an error with Retry, never as "not found".
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => { setLoadError(false); setFresh(false); setLoading(true); setAttempt(a => a + 1); }, []);

  useEffect(() => {
    let cancelled = false;
    let failed = false;

    async function loadData() {
      try {
        // A shared preview link (Studio 3.4) loads alongside the shop data.
        const sharedPreview = loadThemePreview(publicApi.getThemePreview);
        const [bookResponse, settingsResponse, pagesResponse] = await loadSiteData();

        if (cancelled) return;

        const safeBooks = Array.isArray(bookResponse) ? (bookResponse as unknown as Book[]) : [];
        const isPreview = typeof window !== 'undefined' && window.location.search.includes('preview=true');
        const safeSettings = { ...(settingsResponse || DEFAULT_SETTINGS) } as any;
        
        // Never let the late Firestore load overwrite what the Studio has already sent.
        if (isPreview) {
          safeSettings.design = (window as any).__studioPreviewDesign || safeSettings.design;
        }

        // Scheduled publishing and campaigns are published into `design` by the server (Studio 3.5); nothing to apply here.
        // Share preview: this visitor sees the shared, unpublished design instead (never cached, never counted).
        const shared = isPreview ? null : await sharedPreview;
        if (cancelled) return;
        if (shared) safeSettings.design = withRisoNoirDefault(shared.design);
        const sharing = inThemePreview();

        const safePages = Array.isArray(pagesResponse) ? (pagesResponse as Page[]) : [];

        // Preview: whatever Studio already sent (all books, unsaved page edits, settings) wins.
        const snapNow = previewSnapshot();
        setBooks(snapNow?.books || safeBooks);
        setSettings(snapNow?.settings ? { ...safeSettings, ...snapNow.settings, design: safeSettings.design } : safeSettings);
        setPages(snapNow?.pages || safePages);
        if (!isPreview && !sharing) writeSiteCache({
          books: safeBooks, 
          settings: safeSettings, 
          pages: safePages,
          cachedAt: new Date().toISOString() 
        });

        noteShopLanguage((safeSettings as any)?.design);
        const sessionKey = `fm_visit_${new Date().toISOString().split("T")[0]}`;
        if (!isPreview && !sharing && consentAllows("analytics") && !sessionStorage.getItem(sessionKey)) {
          publicApi.recordVisit();
          // Where the session came from and on what kind of screen (its own best-effort write).
          funnelApi.trackSession();
          sessionStorage.setItem(sessionKey, "true");
        }
        // Live visitors: every open tab, not only a session's first page (lib/liveVisitors.ts checks consent itself).
        if (!isPreview && !sharing) void import("../../lib/liveVisitors").then(m => m.startLivePings()).catch(() => {});
      } catch {
        if (cancelled) return;
        failed = true;
        console.warn("Using fallback data - backend connection unavailable.");
        setLoadError(true);
      } finally {
        // A failed read is not a fresh answer: pages must not turn into "not found" (and noindex) because of it.
        if (!cancelled) { setLoading(false); setFresh(!failed); }
      }
    }

    loadData();

    // Live Preview Listener
    const handleMessage = (event: MessageEvent) => {
      // BroadcastChannel events have an empty origin; only enforce the origin
      // check for window postMessage events.
      if (new URLSearchParams(window.location.search).get("preview") !== "true") return;
      if (event.origin && (event.origin !== window.location.origin || (window.parent !== window && event.source !== window.parent))) return;
      if (!event.data) return;

      if (event.data.type === "BOOK_PREVIEW_UPDATE" && event.data.book) {
        setBooks((prev) => {
          const updatedBook = event.data.book;
          const index = prev.findIndex(b => b.id === updatedBook.id);
          if (index !== -1) {
            const newBooks = [...prev];
            newBooks[index] = { ...newBooks[index], ...updatedBook };
            return newBooks;
          } else {
            return [updatedBook, ...prev];
          }
        });
      }
    };

    window.addEventListener("message", handleMessage);
    // Studio's unsaved snapshot (previewTab.ts keeps it on window for pages that mount later).
    const stopPreview = subscribePreview((preview) => {
      if (preview.type === "STUDIO_PREVIEW_STATE") {
        setSettings((prev) => ({ ...prev, ...(preview.settings || {}), design: preview.design }));
        if (preview.books) setBooks(preview.books);
        if (preview.pages) setPages(preview.pages);
        setLoading(false);
      } else {
        setSettings((prev) => ({ ...prev, design: preview.design }));
      }
    });

    // BroadcastChannel for cross-tab updates. Preview only (shoppers never need it), and guarded
    // because some browsers have no BroadcastChannel — a throw here would take down the whole page.
    let bc: BroadcastChannel | null = null;
    if (isPreviewUrl() && typeof BroadcastChannel !== "undefined") {
      try {
        bc = new BroadcastChannel("site_preview_updates");
        bc.onmessage = (event) => {
          handleMessage(event);
        };
      } catch {
        bc = null;
      }
    }

    return () => {
      cancelled = true;
      stopPreview();
      window.removeEventListener("message", handleMessage);
      try { bc?.close(); } catch { /* already closed */ }
    };
  }, [attempt]);

  // Studio › Style › Favicon on every storefront page, not only Home.
  useEffect(() => { applyFavicon(settings.design); }, [settings.design]);
  // Studio › Style › Custom code (public pages only; see customCode.ts).
  // Custom snippets are usually trackers: they wait for the shopper's analytics choice
  // and are re-applied the moment that choice changes.
  const [consentVersion, setConsentVersion] = useState(0);
  useEffect(() => {
    const bump = () => setConsentVersion(v => v + 1);
    window.addEventListener(CONSENT_EVENT, bump);
    return () => window.removeEventListener(CONSENT_EVENT, bump);
  }, []);
  useEffect(() => {
    applyCustomCode(consentAllows("analytics") ? settings.design : null, location.pathname);
  }, [settings.design, location.pathname, consentVersion]);
  // Google Analytics 4 (Settings › General › Google Analytics); lib/ga4.ts decides whether this visit may be counted.
  const ga4Id = (settings as any)?.analytics?.ga4MeasurementId;
  useEffect(() => { configureGa4(ga4Id); }, [ga4Id]);
  // Microsoft Clarity (Settings › General › Microsoft Clarity): same rule as Google, never on checkout/account/tracking.
  const clarityId = (settings as any)?.analytics?.clarityProjectId;
  useEffect(() => { configureClarity(clarityId); }, [clarityId]);
  // tawk.to live chat (Settings › Apps): only after a clear yes to cookies, never at checkout (lib/tawkChat.ts).
  const tawkChat = (settings as any)?.analytics?.tawkChat;
  useEffect(() => { configureTawk(tawkChat); }, [tawkChat]);
  // Ad tracking codes (Settings › General › Ad tracking): only after the shopper says yes to marketing (lib/adPixels.ts).
  const adKey = JSON.stringify(adIdsOf(settings));
  useEffect(() => { configureAdPixels(settings); }, [adKey]);

  // Prices by country (shared/countryPrices): the owner's own prices for the currency this shopper browses in. Done once,
  // here, so every page, the bag and checkout show what the server will charge.
  const shopper = useShopperRate();
  const home = shopCurrency();
  const countryOn = !!shopper && !!countryPriceFor(settings, shopper.currency, home);
  const forCountry = countryOn ? `${shopper!.currency}:${shopper!.rate}` : "";

  // Shoppers only ever see live books. Drafts/scheduled books show only inside a real
  // Studio preview (the editor's snapshot is present) — "?preview=true" alone isn't enough.
  const studioPreview = isPreviewUrl() && Boolean((window as any).__studioPreviewState);
  // What is sold, and at what price, never depends on the design: a colour being dragged must not price 300 products again.
  const [sellSettings, setSellSettings] = useState(settings);
  if (sellSettings !== settings && !sameButDesign(sellSettings, settings)) setSellSettings(settings);
  const sellableBooks = useMemo(() => {
    const now = new Date().toISOString();
    const visible = studioPreview ? books : books.filter(book => isLiveBook(book as any, now));
    // Box sets show the stock their books allow (parts are read from the whole catalog, drafts included, like the server).
    return resolveProductRoutes(withBundleStock(visible, books)).map(applyBackorderPolicy).filter(book => soldHere(sellSettings, book))
      .map(book => (countryOn ? priceBookFor(book, (book as any).id, sellSettings, shopper!.currency, shopper!.rate, home) : book));
  }, [books, studioPreview, sellSettings, forCountry]);

  // Shoppers read the shop's own name and the words of what it sells now (admin/sells.ts withShopStartFor), under the
  // owner's own words.
  const sells = (settings as any)?.sells as string | undefined;
  // Product links read /products/<slug> in a shop that doesn't sell books (lib/productHref.ts).
  setProductSells(sells);
  const started = useMemo(() => withoutEarlyBanner(withShopStartFor(settings, shopProfile.name), isPreviewUrl()), [settings]);
  const wordedDesign = started.design;
  // The header, phone menu and footer show "Book a time" while the shop takes bookings (bookingsLive.ts).
  const bookingsLive = (settings as any)?.bookingsLive === true;
  useEffect(() => { setBookingsLive(bookingsLive); }, [bookingsLive]);
  // The same for "Events" while the shop has events coming up (eventsLive.ts).
  const eventsLive = (settings as any)?.eventsLive === true;
  const eventsLiveUntil = (settings as any)?.eventsLiveUntil;
  useEffect(() => { setEventsLive(eventsLive, eventsLiveUntil); }, [eventsLive, eventsLiveUntil]);
  // And for "Classes" while the shop has a timetable to show (classesLive.ts).
  const classesLive = (settings as any)?.classesLive === true;
  useEffect(() => { setClassesLive(classesLive); }, [classesLive]);
  // And for "Support" while the shop takes gifts (supportLive.ts).
  const givingLive = (settings as any)?.givingLive === true;
  useEffect(() => { setGivingLive(givingLive); }, [givingLive]);
  const membershipsLive = (settings as any)?.membershipsLive === true;
  useEffect(() => { setMembershipsLive(membershipsLive); }, [membershipsLive]);
  const rentalsLive = (settings as any)?.rentalsLive === true;
  useEffect(() => { setRentalsLive(rentalsLive); }, [rentalsLive]);
  // The phone menu's social icons (shopSocial.ts), in the owner's order.
  useEffect(() => { setShopSocial(settings); }, [settings]);
  // A services shop with nothing on sale: a booking website, without the bag, wishlist, currency or shipping links.
  const shown = useMemo(() => withServicesStorefront(started, sellableBooks.length), [started, sellableBooks.length]);
  // A website that leads with booking shows a Book a time button in the header (bookingsLive.ts).
  const bookingsLead = leadsWithBooking(settings as any, sellableBooks.length);
  useEffect(() => { setBookingsLead(bookingsLead); }, [bookingsLead]);
  // A shop whose type is Services shows none of the products it had as a product shop: a product address then reads
  // "not found" and the grids are empty, the same set the site map lists (scripts/sitemapData.mjs listedProducts).
  const listedBooks = useMemo(() => ((settings as any)?.shopKind === "services" ? NO_BOOKS : sellableBooks), [settings, sellableBooks]);
  // Site name / default title / share image (Studio › Text & labels › Site & sharing) feed every page's <head>.
  // With no share image chosen, a page without a picture of its own is shared with the first product's photo, as the home page is.
  const sharePhoto = (listedBooks.find((b: any) => b?.photos?.[0]?.url) as any)?.photos[0].url as string | undefined;
  useEffect(() => { setSiteIdentity(wordedDesign, sharePhoto); }, [wordedDesign, sharePhoto]);
  return { books: listedBooks, settings: { ...shown, design: resolveSurfaceDesign(shown.design, location.pathname) }, pages, loading, fresh, loadError, retry };
}

/**
 * Design for chrome that renders outside the site-data pipeline (boot splash, cookie banner).
 * Reads the session cache written by useSiteData — no extra Firestore reads — and falls back
 * to the Riso Noir defaults on a first-ever visit.
 */
export function readCachedDesign(): Record<string, any> {
  const previewDesign = isPreviewUrl() ? (window as any).__studioPreviewDesign : null;
  const settings = withFeaturesOff(readSiteCache()?.settings as Record<string, any> | undefined);
  // In the same words as the pages around it: the shop's own name, and what it sells now.
  const design = (previewDesign ? withShopWordsFor(previewDesign) : settings?.design && withShopStartFor(settings, shopProfile.name).design) as Record<string, any> | undefined;
  const base = design && typeof design === "object" ? design : RISO_NOIR_TOKENS;
  return withRisoNoirDefault(base) || RISO_NOIR_TOKENS;
}

/**
 * readCachedDesign() that also follows Studio's unsaved design while previewing (cookie banner,
 * boot splash). Outside preview it is the cached published design, exactly as before.
 */
export function useLiveDesign(): Record<string, any> {
  const [design, setDesign] = useState<Record<string, any>>(() => readCachedDesign());
  // Live site: follow fresh settings as soon as they load (a first visit has no cache
  // yet, and a stale one could keep the under-construction wall up after it's switched off).
  useEffect(() => {
    if (isPreviewUrl()) return;
    const refresh = () => setDesign(readCachedDesign());
    window.addEventListener(SITE_CACHE_EVENT, refresh);
    return () => window.removeEventListener(SITE_CACHE_EVENT, refresh);
  }, []);
  useEffect(() => {
    if (!isPreviewUrl()) return;
    const stop = subscribePreview((preview) => setDesign(withRisoNoirDefault(withShopWordsFor(preview.design)) || preview.design));
    // A snapshot that arrived between the first render and this effect is already on window.
    setDesign(readCachedDesign());
    return stop;
  }, []);
  return design;
}
