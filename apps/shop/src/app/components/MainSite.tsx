import { PAGES_BASE } from "../features/site/languageAddress";
import { m, AnimatePresence } from "motion/react";
import { Fragment, type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Heart, Plus, Zap } from "lucide-react";
import { queryFromSearch } from "../features/site/searchResultsLink";
import { catalogStateInUrlOn, catalogUrlSearch, readCatalogUrl } from "../features/site/catalogUrlState";
import { inEditorPreview } from "../lib/trackingGuard";
import { Link, useNavigate, useLocation, useNavigationType, useParams } from "react-router";
import { placeholderImage } from "../features/site/constants";
import { withShopStartFor } from "../admin/sells";
import { shopSocialLinks } from "../features/site/socialAccounts";
import { subscribePreview } from "../features/site/previewTab";
import { aspectRatioValue } from "../features/site/imageAspect";
import { getFilteredItems, getPublishedBooks, resolveLogoDesign, resolveLogoPosition } from "../features/site/selectors";
import type { Book } from "../features/site/types";
import { useSiteData } from "../features/site/useSiteData";
import { useSampleCards } from "../features/site/previewSample";
import { useBookFieldDefs } from "../features/site/useBookFieldDefs";
import { fieldBadges } from "../features/site/bookFields";
import { useShopBreak } from "../features/site/useShopBreak";
import { shopBreakWords } from "../features/site/shopBreak";
import { BootSplash } from "./BootSplash";
import { buildStorefrontTokenVars, STOREFRONT_TOKEN_CSS } from "../features/site/themeTokens";
import { themeStyleCss } from "../features/site/templateStyles";
import { softPagesCss } from "../features/site/softPagesStyle";
import { wantsHome } from "../features/site/homeLink";
import { getCopy } from "../features/site/storeCopy";
import { preorderActive } from "../features/site/preorder";
import { comingSoonActive } from "../features/site/comingSoon";
import { practiceHint } from "../lib/practiceHint";
import { buildNavItems, categoryNames, oneListItems, parentOf } from "../features/site/navItems";
import { storefrontCategories } from "../features/site/headerPieces";
import { collectionForSlug } from "../features/site/categoryMembership.mjs";
import { collectionCategoryFor, orderCollection } from "../features/site/collectionRules";
import { RADIUS_SCALES, siteCorner } from "../features/site/designTokens";
import { pageGridOn } from "../features/site/pageGrid";
import { openEdge, openFace } from "../features/site/buttonStyleEverywhere";
import { SHOP_PHOTO_AFTER, ShopGridPhoto, shopGridPhotoOn } from "../features/site/ShopGridPhoto";
import { catalogHeaderMaxWidth, contentMaxWidth } from "../features/site/headerNav";
import { shopPageLayout } from "../features/site/cardTypography";
import { WallBar, WallWords, wallPick, type WallBarItem } from "../features/site/ProductWall";
import { shopWallLarge, shopWallWords, wallCells, wallCellStyle, wallWordsAt } from "../features/site/wallLayout";
import { shopFilterBarCategories, shopFilterBarCounts, shopFilterBarInStock, shopFilterBarJoined, shopFilterBarWords, showShopFilterBar } from "../features/site/shopFilterBar";
import { StorefrontThemeStyle } from "../features/site/StorefrontThemeStyle";
import { StorefrontOverrides } from "../features/site/StorefrontOverrides";
import { contrastRatio, schemeButtonColors } from "../features/site/colorSchemes";
import { googleFontHref } from "../features/site/fonts";
import { useCurrency } from "../CurrencyContext";
import { useCart } from "../CartContext";
import { quickAddChoice } from "../features/site/buyable";
import { QuickView } from "../features/site/QuickView";
import { CardSwatches } from "../features/site/CardSwatches";
import { SectionList, GlobalSections, TemplateSections } from "./sectionRender";
import { SectionPageContext } from "./sectionCopy";
import { ProductPartsContext } from "./productParts";
import { ShopNote } from "./ShopNote";
import { shopPieces, type ShopPiece } from "../features/site/shopPieces";
import { useWishlist } from "../lib/wishlist";
import { displayPrice as cardDisplayPrice, showsSale, salePercentOff } from "../features/site/displayPrice";
import { useSEO } from "../lib/seo";
import { shopOrigin } from "../lib/canonicalUrl";
import { ga4FilterUse } from "../lib/ga4";
import { breadcrumbData, collectionStructuredData, leadSentences, profileLinks, seoTopicList, shopReturnsFrom, siteStructuredData } from "../lib/bookSeo";
import { useWideScreen } from "../features/site/useWideScreen";
import { CatalogControls, FILTER_PANEL_ID, applyCatalogControls, soldOutLastOn, appliedFilters, filterCounts, filterLayout, filterView, filtersActive, priceBounds, shopFilterSettings, EMPTY_FILTERS, type CatalogControlsProps, type CatalogFilterState, type SortKey } from "../features/site/CatalogControls";
import RecentlyViewedRow from "../features/site/RecentlyViewedRow";
import { bandHeading, bandVars, pageColour, productColour } from "../features/site/bandLayout";
import { HalfPicture } from "../features/site/Halves";
import { rowPhotos, rowVars } from "../features/site/rowLayout";
import { StoreHeader } from "../features/site/StoreHeader";
import { StoreFooter } from "../features/site/StoreFooter";
import { designNumber } from "../features/site/designNumber";
import { catalogAutoLoadOn, catalogPageSize, nextShown, pictureCards, shouldAutoLoad, visibleCount } from "../features/site/catalogPaging";
import { resolveMainDesign } from "../features/site/surfaceDesign";
import { categoryTemplateSurface, previewTemplate } from "../features/site/templateAlternates";
import { regionProps, regionVisible } from "../features/site/storefrontRegions";
import { fittedColumns } from "../features/site/merchandising";
import { inStudioPreview, useDesigning } from "../features/site/designing";
import { leadsWithBooking, neverTookBookings, withoutEarlyBanner } from "../features/site/servicesStorefront";
import { eachColour, filled, isWrapped, openingState, wrappedAttrs } from "../features/site/openingDay";
import { featureOn } from "../../shared/featureSwitches";
import { NewsletterBox } from "../features/site/NewsletterBox";
import { footerSignup } from "../features/site/footerStyle";
import { collectionIntro } from "../features/site/collectionIntro";
import { SoldOutBadge, soldOutCornerRoom, soldOutPhotoStyle } from "../features/site/SoldOutBadge";
import { gridPhotoSizes, photoSrcSet } from "../features/site/photoSources";
import CardHoverPhoto from "../features/site/CardHoverPhoto.tsx";
import { cardHoverPhoto } from "../features/site/cardHoverPhoto";
import { cardFormats } from "../features/site/cardFormats";
import { cardCreator } from "../features/site/cardCreator";
import { CardLines } from "../features/site/CardLines";
import CardRatingStars from "../features/site/CardRatingStars";
import { framingStyle } from "../features/site/photoFraming";
import { PhotoToneDefs } from "../features/site/PhotoToneDefs";
import { arrivedPrerendered } from "../lib/prerenderedPage";
import { PageHeadingFallback } from "./PageHeadingFallback";
import { productHref, productSegment } from "../lib/productHref";

const catNameForSEO = (category: any) => typeof category === "string" ? category : category?.name;

export { storefrontCategories };

// ──────────────────────────────
// Image with skeleton loader
// ──────────────────────────────
function SkeletonImage({ src, srcSet, sizes, alt, className, style, frameStyle, priority }: { src: string; srcSet?: string; sizes?: string; alt: string; className?: string; style?: CSSProperties; frameStyle?: CSSProperties; priority?: "high" | "eager" }) {
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  // A photo the browser already has (the page's own HTML loaded it, or an earlier visit) shows at once
  // instead of fading in again from the skeleton.
  useLayoutEffect(() => {
    const img = imgRef.current;
    if (img?.complete && img.naturalWidth > 0) setLoaded(true);
  }, [src]);
  return (
    <div className="relative w-full h-full" style={frameStyle}>
      {!loaded && (
        <div data-fm-skeleton className="absolute inset-0 fm-surface-2 animate-pulse" />
      )}
      <img
        ref={imgRef}
        data-fm-fade
        // The first row is on screen at once: fetch it straight away (the first photos first).
        loading={priority ? "eager" : "lazy"}
        src={src}
        srcSet={srcSet}
        sizes={sizes}
        alt={alt}
        fetchPriority={priority === "high" ? "high" : undefined}
        decoding="async"
        className={`${className} transition-opacity duration-500 ${loaded ? "opacity-100" : "opacity-0"}`}
        style={style}
        onLoad={() => setLoaded(true)}
      />
    </div>
  );
}

// ──────────────────────────────
// Maintenance splash
// ──────────────────────────────
// With `onBreak` (the plan is paused or closed, plan 6.7) it shows the platform's locked words (shopBreak.ts) in the
// shop's own look: the owner can't change them or turn the page off.
const LOCKED_KEYS: Record<string, "tag" | "title" | "message" | "footer"> = { maintenanceTag: "tag", maintenanceTitle: "title", maintenanceMessage: "message", maintenanceFooter: "footer" };
function MaintenancePage({ message, design, onBreak }: { message?: string; design?: any; onBreak?: ReturnType<typeof useShopBreak> }) {
  const debug = typeof window !== "undefined" && window.location.search.includes("debug=true");
  const adminPath = debug ? "/admin?debug=true" : "/admin";
  const locked = onBreak ? shopBreakWords(onBreak.state, onBreak.pause) : null;
  const c = (key: string) => (locked && LOCKED_KEYS[key] ? locked[LOCKED_KEYS[key]] : getCopy(design, key));

  return (
    <div data-fm-store data-studio-target="copy:Maintenance page" data-studio-label="Maintenance page" className="fm-page min-h-screen text-white flex flex-col items-center justify-center gap-6 text-center px-6">
      <StorefrontThemeStyle design={design} />
      <span className="rotate-1 border-2 border-[var(--rp-outline)] bg-[var(--accent)] px-4 py-2 text-[10px] font-black uppercase tracking-[0.28em] text-[var(--on-accent)] shadow-[4px_4px_0_var(--rp-shadow-color)]">
        {c("maintenanceTag")}
      </span>
      <h1 className="text-5xl md:text-7xl uppercase leading-none">{c("maintenanceTitle")}</h1>
      <p className="text-white/60 text-sm max-w-sm leading-relaxed">
        {(!locked && message) || c("maintenanceMessage")}
      </p>
      <div className="mt-4 flex flex-col items-center gap-6">
        <p className="text-[9px] tracking-[0.4em] text-white/40 uppercase">{c("maintenanceFooter")}</p>
        <Link
          to={adminPath}
          className="px-5 py-2.5 border-2 border-[var(--rp-outline)] text-[9px] tracking-[0.2em] uppercase font-bold text-white/60 hover:text-white hover:bg-white/10 transition-colors"
        >
          {c("maintenanceAdmin")}
        </Link>
      </div>
    </div>
  );
}

// ──────────────────────────────
// Hook for real-time theme sync
// ──────────────────────────────
// Studio's draft arrives as the raw design, so it gets the same start-of-shop treatment the storefront gives the saved
// one (admin/sells.ts withShopStartFor): a clothing shop's preview shows no books menu, exactly as its live site.
function useThemePreview(settings: any) {
  const initialDesign = settings?.design || {};
  const [designOverride, setDesignOverride] = useState<any>(null);
  const isPreview = window.location.search.includes("preview=true");

  useEffect(() => {
    // Studio's unsaved design (one shared listener, previewTab.ts). Nothing posts THEME_UPDATE on the old
    // "site_preview_updates" channel any more (the book editor sends BOOK_PREVIEW_UPDATE there, read by useSiteData).
    if (!isPreview) return;
    const stopPreview = subscribePreview((preview) => setDesignOverride(preview.design));
    window.parent.postMessage({ type: "PREVIEW_READY" }, window.location.origin);
    return stopPreview;
  }, [isPreview]);

  return useMemo(
    () => (designOverride ? withoutEarlyBanner(withShopStartFor({ ...(settings || {}), design: designOverride }), true).design : initialDesign),
    [designOverride, settings, initialDesign],
  );
}

// ──────────────────────────────
// Dynamic Font Loader
// ──────────────────────────────
function GoogleFontLoader({ font }: { font: string }) {
  useEffect(() => {
    if (!font) return;
    const linkId = `google-font-${font.replace(/\s+/g, "-").toLowerCase()}`;
    if (document.getElementById(linkId)) return;

    const link = document.createElement("link");
    link.id = linkId;
    link.rel = "stylesheet";
    link.href = googleFontHref(font);
    document.head.appendChild(link);
  }, [font]);
  return null;
}

// ──────────────────────────────
// Typography tokens — turns the editor's type settings into real CSS.
// Applied via a scoped <style> targeting [data-fm-store] so heading vs body
// fonts, weights, base size, line-height and tracking work site-wide without
// editing every component. (rem-based Tailwind sizes are left intact.)
// ──────────────────────────────
export function resolveTypography(design: any) {
  // Typography › "Theme font" overrides Body font (its label says so, and every other page already
  // reads it first through StorefrontThemeStyle); the home/catalog view read Body font first.
  const body = design?.font || design?.bodyFont || "Inter";
  const heading = design?.headingFont || design?.font || design?.bodyFont || "Inter";
  const base = design?.baseFontSize ?? (design?.fontSize === "sm" ? 15 : design?.fontSize === "lg" ? 18 : 16);
  const tracking =
    design?.letterSpacing === "ultra" ? "0.08em" : design?.letterSpacing === "wide" ? "0.03em" : "normal";
  const lineHeight = design?.lineHeight ?? 1.6;
  const headingWeight = design?.headingWeight ?? 800;
  const bodyWeight = design?.bodyWeight ?? 400;
  // Modular type scale (Type Scale Designer): a ratio like 1.25 computes h1–h6
  // from the base size. 0/undefined = off (Tailwind sizes stay untouched).
  const typeScale = design?.typeScale || 0;
  // Headings follow the words' spacing until they have their own (Heading letter spacing).
  const own = Number(design?.headingTracking);
  const headingTracking = own ? `${Math.max(-0.08, Math.min(0.2, own))}em` : tracking;
  return { body, heading, base, tracking, headingTracking, lineHeight, headingWeight, bodyWeight, typeScale };
}

function TypographyTokens({ design }: { design: any }) {
  const t = resolveTypography(design);
  // Global button colors — every CTA reads these vars unless a section
  // overrides its own accent.
  const btnBg = design?.buttonColor || design?.primaryColor || "#e8402a";
  const btnText = design?.buttonTextColor || "#100f0d";
  let css = `
[data-fm-store]{
  --body-font:'${t.body}',sans-serif;
  --heading-font:'${t.heading}',sans-serif;
  font-family:'${t.body}',sans-serif;
  font-size:${t.base}px;
  line-height:${t.lineHeight};
  font-weight:${t.bodyWeight};
  ${buildStorefrontTokenVars(design)}
  --btn-bg:${btnBg};
  --btn-text:${btnText};
  --bg-color:${design?.backgroundColor || "#000000"};
  --text-color:${design?.textColor || "#ffffff"};
  --link-hover-color:${design?.linkColorHover || "#ff6b55"};
  --border-color:${design?.borderColor || "rgba(255,255,255,0.05)"};
  --btn-hover-bg:${design?.buttonHoverBgColor || "#C1BBBB"};
  --btn-hover-text:${design?.buttonHoverTextColor || "#FFFFFF"};
  --badge-text-primary:${design?.badgeTextPrimary || "#000000"};
  --badge-bg-primary:${design?.badgeBgPrimary || "#F63737"};
  --badge-text-secondary:${design?.badgeTextSecondary || "#000000"};
  --badge-bg-secondary:${design?.badgeBgSecondary || "#E0E0E0"};
  --low-inventory-color:${design?.lowInventoryColor || "#056FFA"};
}
[data-fm-store] h1,[data-fm-store] h2,[data-fm-store] h3,[data-fm-store] h4,[data-fm-store] h5,[data-fm-store] h6{
  font-family:'${t.heading}',sans-serif;
  font-weight:${t.headingWeight};
  letter-spacing:${t.headingTracking};
}
[data-fm-store] a:hover, [data-fm-store] button.hover-text-accent:hover {
  color: var(--link-hover-color) !important;
}
/* Keep the legacy plain border-b tied to the configurable Border color. */
[data-fm-store] .border-b {
  border-color: var(--border-color) !important;
}
/* Style hover transitions for buttons */
[data-fm-store] button.store-btn-primary:hover, [data-fm-store] a.store-btn-primary:hover {
  background-color: var(--btn-hover-bg) !important;
  color: var(--btn-hover-text) !important;
}
/* Semantic token layer: remaps white/black alpha utilities + fm-* helpers. */
${STOREFRONT_TOKEN_CSS}
${themeStyleCss(design)}
${softPagesCss(design)}
`;
  if (t.typeScale) {
    const size = (steps: number) => Math.round(t.base * Math.pow(t.typeScale, steps) * 10) / 10;
    css += `
[data-fm-store] h1{font-size:${size(5)}px;line-height:1.1;}
[data-fm-store] h2{font-size:${size(4)}px;line-height:1.15;}
[data-fm-store] h3{font-size:${size(3)}px;line-height:1.2;}
[data-fm-store] h4{font-size:${size(2)}px;line-height:1.25;}
[data-fm-store] h5{font-size:${size(1)}px;line-height:1.3;}
[data-fm-store] h6{font-size:${t.base}px;line-height:1.4;}
`;
  }
  // Density system: one control rescales the vertical rhythm of every section.
  const density = design?.density;
  // Header & menu font: applies to the whole header (links, currency, cart). Empty = body font.
  const navFont = design?.navFont;
  if (navFont) css += `[data-fm-store] header[data-section="navigation"]{font-family:'${String(navFont).replace(/'/g, "")}',sans-serif;}\n`;
  if (density === "compact") {
    css += `[data-fm-store] [data-section-id] > section{padding-top:3rem;padding-bottom:3rem;}`;
  } else if (density === "spacious") {
    css += `[data-fm-store] [data-section-id] > section{padding-top:8.5rem;padding-bottom:8.5rem;}`;
  }
  return (
    <>
      <GoogleFontLoader font={t.body} />
      <GoogleFontLoader font={t.heading} />
      {navFont && <GoogleFontLoader font={navFont} />}
      {design?.wordmarkFont && <GoogleFontLoader font={design.wordmarkFont} />}
      <style>{css}</style>
      {/* Card title/price + small-print controls — the same layer every other storefront page renders. */}
      <StorefrontOverrides design={design} />
    </>
  );
}

// ──────────────────────────────
// Per-section helpers: font overrides + entrance animations
// ──────────────────────────────

// Section rendering helpers (SectionFontOverride, SectionReveal, sectionInWindow)
// and the GlobalSections component now live in ./sectionRender so they can be
// shared with the standalone storefront pages (product/collection/page/cart).
// GlobalSections is imported at the top of this file.

// ──────────────────────────────
// Main exported component
// ──────────────────────────────
/** The category a /collections/<slug> URL opens. An unknown or renamed slug opens every book, never the first category's books under the wrong URL. */
// A slug no category answers to may be one of the owner's collections (products round two, step 9): it opens drawn as a
// category holding just its products, in the owner's order.
function routeCollection(collectionSlug: string | undefined, categories: any[], collections: unknown): any {
  if (!collectionSlug || collectionSlug === "all") return undefined;
  const slugOf = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  const category = categories.find((c: any) => categoryNames(c).some((n: string) => slugOf(n) === collectionSlug));
  if (category) return category;
  const col = collectionForSlug(collectionSlug, collections);
  return col ? collectionCategoryFor(col, categories) : undefined;
}
function collectionCategory(collectionSlug: string, categories: any[], collections?: unknown): any {
  if (collectionSlug === "all") return "ALL";
  return routeCollection(collectionSlug, categories, collections) ?? "ALL";
}

/** A card's link on the shop page. A wrapped thing (openingDay.ts) has no page, so nothing for a search engine to follow. */
const ShopCardLink = ({ to, children }: { to: string; children: React.ReactNode }) => (to ? <Link to={to}>{children}</Link> : <a>{children}</a>);

/** How many places the shop page fills while the shop is opening (openingDay.ts), by its layout; two rows of cards otherwise. */
const OPEN_SHELF: Record<string, number> = { wall: 12, rows: 9, band: 8, line: 8, halves: 7 };

export default function MainSite({ setShowCatalog, showCatalog }: any) {
  // Landing here as server-rendered HTML: the books are already on screen, so they don't fade in a second time.
  const [skipEntrance] = useState(arrivedPrerendered);
  const navigate = useNavigate();
  const location = useLocation();
  const navigationType = useNavigationType();
  const { formatBookPrice, convertPrice, formatPrice } = useCurrency();
  const { addToCart } = useCart();
  const { books, settings, pages, loading, loadError, retry } = useSiteData();
  const fieldDefs = useBookFieldDefs(settings, books.some((b: any) => b?.custom && Object.keys(b.custom).length > 0));
  // The plan is paused or closed (plan 6.7): the fixed break page, whatever the owner's own settings say.
  const shopBreak = useShopBreak();

  // Auto-open catalog view when the editor previews the shop tab
  const isCatalogPreview = window.location.search.includes("catalog=true");
  useEffect(() => {
    if (isCatalogPreview && setShowCatalog) setShowCatalog(true);
  }, [isCatalogPreview, setShowCatalog]);
  // The designer goes from the shop page to Home inside one frame (openInFrame in studioWorkflow.ts): Home must open as Home again.
  useEffect(() => {
    if (location.pathname === "/" && !isCatalogPreview && location.state?.studioPage && setShowCatalog) setShowCatalog(false);
  }, [location, isCatalogPreview, setShowCatalog]);
  
  // Real-time preview override
  const activeDesign = useThemePreview(settings);
  
  const legacyDesign = activeDesign;
  const heroDesign = resolveMainDesign(legacyDesign, false, false);
  const onCollectionRoute = location.pathname.startsWith("/collections/");
  // "Skip straight to the shop" is known on the first render; waiting for the effect below to flip
  // showCatalog drew one frame with the Home layout and shifted the page (layout shift on load).
  const catalogOpen = showCatalog || legacyDesign?.showHero === false;
  const storefrontDesign = resolveMainDesign(legacyDesign, catalogOpen || isCatalogPreview, onCollectionRoute);
  const storefrontLogoDesign = resolveLogoDesign(legacyDesign.storefront, [legacyDesign.heroPage, legacyDesign]);
  const storefrontLogoPosition = resolveLogoPosition(legacyDesign.storefront, [legacyDesign.heroPage, legacyDesign]);

  // Prioritize global categories if they exist (new behavior), otherwise fall back to storefront or legacy
  // Published designs can outlive older editor schemas. Never let a malformed
  // legacy category value crash the storefront when returning from checkout.
  // Keyed on the categories' content: storefrontCategories() returns a new array every
  // render, which re-ran the category effects below on every render (a category click
  // snapped back on /collections pages, "ALL" never stuck, string lists looped).
  const categorySource = legacyDesign?.categories || activeDesign?.categories || storefrontDesign?.categories;
  const categoryKey = JSON.stringify(categorySource ?? null);
  const categories = useMemo(() => storefrontCategories(categorySource).map((cat: any, i: number) => {
    if (typeof cat === "string") {
      return { id: `cat-${i}`, name: cat, description: "", showInNav: true };
    }
    return cat;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [categoryKey]);
  // Categories and in-menu pages share one header bar; Studio › Menus › Header bar order sets the sequence.
  const navOrder = activeDesign?.navOrder || storefrontDesign?.navOrder || legacyDesign?.navOrder;
  // One list of menu links (Studio › Header and menu): a page hidden or renamed there is hidden or renamed here too.
  const navItems = useMemo(() => activeDesign?.navOneList === true ? oneListItems(activeDesign, categories, pages || [], "") : buildNavItems(categories, pages || [], navOrder),
    [categories, pages, navOrder, activeDesign]);

  // "Skip straight to the shop": the homepage shows the catalog. Remember when we forced
  // it, so switching the setting back (e.g. live in the Studio preview) returns to Home.
  const forcedCatalog = useRef(false);
  useEffect(() => {
    if (legacyDesign?.showHero === false && !showCatalog) {
      forcedCatalog.current = true;
      setShowCatalog(true);
    } else if (legacyDesign?.showHero !== false && showCatalog && forcedCatalog.current && !isCatalogPreview) {
      forcedCatalog.current = false;
      setShowCatalog(false);
    }
  }, [legacyDesign?.showHero, showCatalog, setShowCatalog, isCatalogPreview]);

  // With no shop categories at all, open on "ALL" (every book) instead of `undefined`, which matched
  // nothing. autoAll remembers that "ALL" was this fallback rather than the shopper's pick, so
  // categories that arrive later (catalog load, Studio edit) still open on the first one as before.
  // /collections/<slug> (header links on other pages, product breadcrumbs) opens this shop on that category.
  const { slug: collectionSlug } = useParams();
  // On a collection URL the first render already shows that category: starting on the first category and
  // switching in an effect drew one frame of the wrong books (a layout shift on load).
  const collectionsKey = JSON.stringify(settings?.collections ?? null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const shopCollectionList = useMemo(() => settings?.collections, [collectionsKey]);
  const [activeCategory, setActiveCategory] = useState<any>(() => (collectionSlug ? collectionCategory(collectionSlug, categories, shopCollectionList) : categories[0]) ?? "ALL");
  const autoAll = useRef(categories.length === 0);
  // Connected section fields (Studio 2.7) read the open category.
  const categoryContext = useMemo(() => ({ category: activeCategory && activeCategory !== "ALL" ? activeCategory : undefined }), [activeCategory]);
  const pickCategory = (cat: any) => {
    autoAll.current = false;
    setActiveCategory(cat);
    setShowCatalog(true);
  };

  useEffect(() => {
    if (!collectionSlug) return;
    pickCategory(collectionCategory(collectionSlug, categories, shopCollectionList));
  }, [collectionSlug, categories, shopCollectionList]);

  // Sync activeCategory if categories change
  useEffect(() => {
    // The route effect above owns selection on collection URLs, including first load.
    if (collectionSlug) return;
    if (categories.length === 0) {
      if (activeCategory !== "ALL") { autoAll.current = true; setActiveCategory("ALL"); }
      return;
    }
    if (activeCategory === "ALL") {
      if (autoAll.current) { autoAll.current = false; setActiveCategory(categories[0]); }
      return;
    }
    {
      const currentName = typeof activeCategory === "string" ? activeCategory : activeCategory?.name;
      const exists = categories.find((c: any) => c.name === currentName);
      if (!exists) {
        setActiveCategory(categories[0]);
      } else if (typeof activeCategory === "string" || activeCategory?.id !== exists.id) {
        // Update to full object if it was a string or outdated
        setActiveCategory(exists);
      }
    }
  }, [categories, collectionSlug]);

  // The category synchronization above compares stable names/IDs. Do not also
  // reset by object identity: a fresh catalog snapshot recreates category objects
  // and would overwrite the category selected by the collection-route effect.

  const baseFilteredItems = useMemo(
    () =>
      activeCategory === "ALL"
        ? getPublishedBooks(books)
        : activeCategory?.collection
          // A collection keeps its own order (the owner's, or its rule's sort): "Featured" reads it as the shop order.
          ? orderCollection(getFilteredItems(books, activeCategory, new Date().toISOString(), categories), activeCategory.collection).map((b: any, i: number) => ({ ...b, sortOrder: i }))
          : getFilteredItems(books, activeCategory, new Date().toISOString(), categories),
    [books, activeCategory, categories],
  );
  const publishedBooks = useMemo(() => getPublishedBooks(books), [books]);

  // Category filter chip counts ("ALL (8)", "EPHEMERA (2)", …)
  const categoryChipCounts = useMemo(() => {
    const nowISO = new Date().toISOString();
    const counts: Record<string, number> = { ALL: getPublishedBooks(books).length };
    for (const cat of categories) {
      const name = typeof cat === "string" ? cat : cat?.name;
      if (name) counts[name] = getFilteredItems(books, cat, nowISO, categories).length;
    }
    return counts;
  }, [books, categories]);

  // Catalog controls: search + sort + in-stock filter
  // "See all results" from the search pop-up arrives as /collections/all?q=…
  const urlQuery = queryFromSearch(location.search);
  const [searchQuery, setSearchQuery] = useState(urlQuery);
  // The header logo / shop name (HOME_LINK_STATE) returns to the shop's first view from any page, every click:
  // Home, or with "Show a Home page" off the first category. Keyed on the navigation, so a click on "/" counts too.
  const homeKey = wantsHome(location.state) ? location.key : null;
  useEffect(() => {
    if (!homeKey) return;
    setSearchQuery("");
    if (legacyDesign?.showHero !== false) setShowCatalog(false);
    else if (categories.length > 0) pickCategory(categories[0]);
    else { autoAll.current = true; setActiveCategory("ALL"); }
    window.scrollTo({ top: 0 });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [homeKey]);
  const [sort, setSort] = useState<SortKey>("featured");
  const [inStockOnly, setInStockOnly] = useState(false);
  // Format and price filters (Shopify-style); price boxes are typed in the shopper's currency.
  const [catalogFilters, setCatalogFilters] = useState<CatalogFilterState>(EMPTY_FILTERS);
  // Products › Filters: the owner's names, order, switches and colour groups (settings/website `shopFilters`).
  const filtersKey = JSON.stringify(settings?.shopFilters ?? null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const filterSettings = useMemo(() => shopFilterSettings(settings?.shopFilters), [filtersKey]);
  const catalogView = useMemo(() => filterView(baseFilteredItems, filterSettings), [baseFilteredItems, filterSettings]);
  const [besideOpen, setBesideOpen] = useState(true);
  // Phones and small tablets open the filters as a sheet, so the column beside the products is never drawn for them.
  const roomBeside = useWideScreen("(max-width:1023.98px)");
  const displayRate = convertPrice(1);

  // Studio › Style › Shop page heading & filters › Book order › keep search, sort and filters in the address (off by
  // default). Read once when the switch is on, then rewritten in place (replaceState keeps the router's own entry, so
  // Back from a book returns to the same view). Never in the Studio preview.
  const stateInUrl = catalogStateInUrlOn(storefrontDesign) && !inEditorPreview();
  const [urlStateReady, setUrlStateReady] = useState(false);
  useEffect(() => {
    if (!stateInUrl || urlStateReady || typeof window === "undefined") return;
    const fromUrl = readCatalogUrl(window.location.search);
    if (fromUrl.query) setSearchQuery(fromUrl.query);
    setSort(fromUrl.sort);
    setInStockOnly(fromUrl.inStockOnly);
    setCatalogFilters(fromUrl.filters);
    setUrlStateReady(true);
  }, [stateInUrl, urlStateReady]);
  // Going to another category, a search result or back: the view follows the new address, so a search or a filter from
  // the page before never hides products here. A link down the same page (#…) changes nothing. The sort and "in stock"
  // are how the shopper likes to look, so they stay unless Back returns to a page seen another way.
  const lastPlace = useRef({ key: location.key, pathname: location.pathname });
  useEffect(() => {
    const before = lastPlace.current;
    if (before.key === location.key) return;
    lastPlace.current = { key: location.key, pathname: location.pathname };
    if (location.hash && before.pathname === location.pathname) return;
    const to = readCatalogUrl(location.search);
    setSearchQuery(to.query);
    setCatalogFilters(to.filters);
    const named = new URLSearchParams(location.search);
    const back = stateInUrl && navigationType === "POP";
    if (back || named.has("sort")) setSort(to.sort);
    if (back || named.has("stock")) setInStockOnly(to.inStockOnly);
  }, [location, navigationType, stateInUrl]);
  useEffect(() => {
    if (!stateInUrl || !urlStateReady || typeof window === "undefined") return;
    const search = catalogUrlSearch(window.location.search, { query: searchQuery, sort, inStockOnly, filters: catalogFilters });
    if (search === window.location.search) return;
    try {
      window.history.replaceState(window.history.state, "", `${window.location.pathname}${search}${window.location.hash}`);
    } catch { /* Safari refuses very rapid rewrites; the next change writes it */ }
  }, [stateInUrl, urlStateReady, searchQuery, sort, inStockOnly, catalogFilters, location.pathname, location.search]);

  // Studio › Style › Shop page heading & filters › Book order (off by default).
  const soldOutLast = soldOutLastOn(storefrontDesign);
  const filteredItems = useMemo(() => {
    const applied = appliedFilters(catalogFilters, catalogView, displayRate);
    return applyCatalogControls(baseFilteredItems, searchQuery, sort, inStockOnly, applied.priceRange, applied.formats, applied.onSale, soldOutLast, applied.options, catalogView.colours);
  }, [baseFilteredItems, searchQuery, sort, inStockOnly, catalogFilters, catalogView, displayRate, soldOutLast]);

  // Studio › Style › Shop page heading & filters › "Show more books" paging (0 = every book).
  const pageSize = catalogPageSize(storefrontDesign);
  const [shownCount, setShownCount] = useState(0);
  const [autoRounds, setAutoRounds] = useState(0);
  // A new category, search, sort or filter starts again from the first page.
  useEffect(() => { setShownCount(0); setAutoRounds(0); }, [baseFilteredItems, searchQuery, sort, inStockOnly, catalogFilters]);
  const paged = visibleCount(filteredItems.length, pageSize, shownCount);
  const drawn = Math.min(paged, pictureCards());
  const pageItems = useMemo(() => filteredItems.slice(0, drawn), [filteredItems, drawn]);
  // While "Sold out" or the sale tags are being styled in the designer, the first cards show what they look like.
  // Default legacy storefronts into the requested photo-reference design. The
  // previous implementation only changed sites after a merchant manually applied
  // the preset, so existing published Firestore designs still rendered the old
  // catalog.
  const isReferenceCatalog = storefrontDesign?.catalogLayoutStyle !== "modern";
  const storefrontDesktopColumns = Math.max(2, Math.min(6, storefrontDesign?.productColumnsDesktop ?? (isReferenceCatalog ? 3 : 4)));
  const sampledItems = useSampleCards(pageItems);
  // Before its first products a shop's empty places hold wrapped things (openingDay.ts): the whole range only, never a filter's
  // or a search's results, and never in the designer, which shows its own samples there.
  // A shop whose products couldn't be read is not a new one; the designer hands over its own list, so its shopper view doesn't mind.
  const designing = useDesigning();
  const opening = loading || (loadError && !inStudioPreview()) || designing ? null : openingState(activeDesign, books, { signUp: featureOn(settings, "newsletter"), services: (settings as any)?.servicesStorefront === true,
    unopened: neverTookBookings(settings, inStudioPreview()) && leadsWithBooking(settings, books.length) });
  const openShelf = !!opening && !opening.sign && filteredItems.length === publishedBooks.length && !filtersActive(catalogFilters, searchQuery, inStockOnly, catalogView);
  const shownItems = openShelf ? filled(sampledItems, OPEN_SHELF[shopPageLayout(storefrontDesign)] ?? storefrontDesktopColumns * (storefrontDesktopColumns === 2 ? 3 : 2), opening, activeDesign, 0, shopPageLayout(storefrontDesign) === "band" ? eachColour : undefined) : sampledItems;
  // Studio › Shop page › A photo among the products: only while the whole range shows, so a filter or search is just its results.
  const gridPhotoFrom = shopGridPhotoOn(storefrontDesign, shownItems.length) && filteredItems.length === baseFilteredItems.length && !searchQuery
    ? storefrontDesign : null;
  // "Wall" (wallLayout.ts): every cell's size, counting the page's own words and that photo when they stand among the products.
  const onWall = shopPageLayout(storefrontDesign) === "wall";
  // "Colour bands" (bandLayout.ts): edge to edge as well, every product on its colour; a category's whole page has one.
  const onBand = shopPageLayout(storefrontDesign) === "band", onRows = shopPageLayout(storefrontDesign) === "rows", onLine = shopPageLayout(storefrontDesign) === "line", onHalves = shopPageLayout(storefrontDesign) === "halves", edgeToEdge = onWall || onBand || onRows || onLine || onHalves;
  /** The looks that write a row or a line of their own under each product: no badge on the photo, no small capitals. */
  const plainCards = onRows || onLine || onHalves;
  const bandHere = onBand ? pageColour(activeDesign, storefrontDesign, location.pathname, []) : "";
  // Studio › Style › Shop page heading & filters › Show more button › load by themselves (off by default).
  const autoLoad = catalogAutoLoadOn(storefrontDesign);
  const showMoreRef = useRef<HTMLDivElement>(null);
  const hasMoreBooks = paged < filteredItems.length;
  useEffect(() => {
    const el = showMoreRef.current;
    if (!el || !hasMoreBooks || !shouldAutoLoad(autoLoad, autoRounds) || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      setShownCount(count => nextShown(filteredItems.length, pageSize, count));
      setAutoRounds(rounds => rounds + 1);
    }, { rootMargin: "0px 0px 400px 0px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, [autoLoad, autoRounds, hasMoreBooks, filteredItems.length, pageSize]);

  const { has: isWished, toggle: toggleWish } = useWishlist();

  const getBookSlug = (book: Book) =>
    (book as any).slug || book.title?.toLowerCase().replace(/[^a-z0-9]+/g, "-");

  const routeCategory = collectionSlug === "all" ? { name: getCopy(activeDesign, "catalogAllCategories") } : routeCollection(collectionSlug, categories, shopCollectionList);
  const routeCategoryName = routeCategory?.name || "";
  // A collection keeps its own address; a category's is its current name (an old name's address leads here too).
  const routeSlug = collectionSlug === "all" ? "all" : routeCategory?.collection ? collectionSlug || "" : routeCategoryName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  useSEO({
    // Use category membership before shopper search/stock filters.
    noindex: !!urlQuery || onCollectionRoute && (!routeCategory || (collectionSlug === "all"
      ? publishedBooks.length === 0
      : getFilteredItems(books, routeCategory, new Date().toISOString(), categories).length === 0)),
    url: onCollectionRoute && routeCategory ? new URL(`${PAGES_BASE}collections/${routeSlug}`, shopOrigin()).href : undefined,
    title: collectionSlug === "all" ? getCopy(activeDesign, "seoAllTitle") : onCollectionRoute ? routeCategory?.seoTitle || getCopy(activeDesign, "seoCollectionTitle", { category: routeCategoryName }) : catalogOpen ? (getCopy(settings?.design, "seoArchiveTitle") || undefined) : undefined,
    // The category's own description, else the intro the page shows (Text & labels › Collection & wishlist
    // pages), else the generic Site & sharing sentence — so each collection has its own search snippet.
    description: collectionSlug === "all" ? leadSentences(collectionIntro(activeDesign, collectionSlug, routeCategory)) || getCopy(activeDesign, "seoAllDescription") : onCollectionRoute ? routeCategory?.seoDescription || routeCategory?.description || leadSentences(collectionIntro(activeDesign, collectionSlug, routeCategory)) || getCopy(activeDesign, "seoCollectionDescription", { category: routeCategoryName.toLowerCase() }) : settings?.info?.description,
    // Style › Logo & wordmark › Share image, else the first book's cover. Never `assets.profileUrl`: the shop's
    // default settings ship a 100px stock photo there, which became every shared/search preview of the home page.
    image: settings?.design?.shareImageUrl || publishedBooks.find((book: any) => book?.photos?.[0]?.url)?.photos?.[0]?.url || undefined,
    type: "website",
    jsonLd: (() => {
      const siteBase = new URL(PAGES_BASE, shopOrigin()).href;
      const siteName = settings?.info?.name || getCopy(settings?.design, "siteName");
      if (onCollectionRoute && routeCategory) {
        const collectionUrl = new URL(`collections/${routeSlug}`, siteBase).href;
        const collectionBooks = (collectionSlug === "all" ? publishedBooks : getFilteredItems(books, routeCategory, new Date().toISOString(), categories))
          .filter((book: any) => book.seoNoindex !== true)
          .map((book: any) => ({ name: book.title, url: new URL(`${productSegment()}/${encodeURIComponent(getBookSlug(book))}`, siteBase).href, image: book.photos?.[0]?.url }));
        return [
          collectionStructuredData({ name: routeCategoryName, description: collectionIntro(activeDesign, collectionSlug, routeCategory) || undefined, url: collectionUrl, books: collectionBooks }),
          breadcrumbData([{ name: getCopy(activeDesign, "breadcrumbHome"), url: siteBase }, { name: routeCategoryName, url: collectionUrl }]),
        ];
      }
      return siteStructuredData({
        name: siteName,
        url: siteBase,
        description: settings?.info?.description || getCopy(settings?.design, "siteDefaultDescription"),
        logo: storefrontLogoDesign?.logoUrl || settings?.design?.shareImageUrl,
        sameAs: [...shopSocialLinks(settings).map((l) => l.url), ...profileLinks(getCopy(settings?.design, "seoProfiles"))],
        sells: (settings as any)?.sells,
        topics: seoTopicList(getCopy(settings?.design, "seoTopics")),
        email: settings?.info?.email,
        area: { city: settings?.location?.city, region: settings?.location?.state, country: settings?.location?.country },
        returnPolicy: shopReturnsFrom(settings, siteBase),
      });
    })(),
  });


  const storefrontBg = storefrontDesign?.backgroundColor || "#000000";
  const storefrontText = storefrontDesign?.textColor || "#ffffff";
  const storefrontAccent = storefrontDesign?.primaryColor || "#e8402a";
  const storefrontButtonBg = storefrontDesign?.buttonColor || storefrontAccent;
  const storefrontButtonText = storefrontDesign?.buttonTextColor || "#100f0d";
  // Book cards following a colour scheme use its button roles (Style › Colour schemes).
  const cardButton = schemeButtonColors(storefrontDesign, "cards", { bg: storefrontButtonBg, text: storefrontButtonText });
  const storefrontMaxWidth = contentMaxWidth(storefrontDesign);
  const storefrontMobileColumns = Math.max(1, Math.min(3, storefrontDesign?.productColumnsMobile ?? 1));
  // Style › Design scales › Corner set, when chosen, gives shop cards its middle corner too.
  const storefrontCardRadius = Math.max(0, Math.min(30, siteCorner(storefrontDesign) ?? RADIUS_SCALES[storefrontDesign?.radiusScale]?.m ?? storefrontDesign?.cardRadius ?? 8));
  const storefrontGridGap = Math.max(8, Math.min(72, storefrontDesign?.catalogGridGap ?? 20));
  const storefrontHeaderMaxWidth = catalogHeaderMaxWidth(storefrontDesign);
  const storefrontImageFit = storefrontDesign?.catalogImageFit === "contain" ? "object-contain" : "object-cover";
  const storefrontTitleTransform = (storefrontDesign?.catalogTitleTransform || (isReferenceCatalog ? "none" : "uppercase")) as any;
  const catalogImageFocalX = Math.max(0, Math.min(100, storefrontDesign?.catalogImageFocalX ?? 50));
  const catalogImageFocalY = Math.max(0, Math.min(100, storefrontDesign?.catalogImageFocalY ?? 50));
  const storefrontButtonRadius = Math.max(0, Math.min(999, storefrontDesign?.buttonRadius ?? 999));
  const storefrontButtonStyle = storefrontDesign?.buttonStyle || "solid";
  const storefrontButtonUppercase = storefrontDesign?.buttonUppercase ?? true;
  const storefrontButtonShadow = storefrontDesign?.buttonShadow ?? true;

  const storefrontCtaText = storefrontDesign?.productCTA || "VIEW";
  // Same source as the book page (Text & labels override, then the Style label), so both pages agree.
  const soldOutLabel = getCopy(storefrontDesign, "soldOutLabel");
  const showCollectionMeta = storefrontDesign?.showCollectionMeta ?? true;
  const cardRuleWidth = Math.max(0, Math.min(8, storefrontDesign?.catalogCardRuleWidth ?? 2));
  // Studio › Style › Product cards & grid › Card style: editorial (default) · card (framed panel) · minimal (no frame, plain price).
  const cardStyle = (storefrontDesign?.productCardStyle || "editorial") as "card" | "minimal" | "editorial";
  const priceTagBoxed = (storefrontDesign?.catalogPriceStyle ?? (cardStyle === "minimal" ? "plain" : "boxed")) !== "plain";
  const priceOnHover = storefrontDesign?.showPriceOnHover === true;
  const showSoldOutBadge = storefrontDesign?.showSoldOutBadge ?? true;
  // Studio › Style › Product cards & grid › Quick add button (off by default).
  const showQuickAdd = storefrontDesign?.showQuickAdd === true;
  const quickAddRound = storefrontDesign?.quickAddStyle === "round";
  // Shopify-style quick view: off until the owner switches it on in Studio.
  const showQuickView = storefrontDesign?.showQuickView === true;
  const [quickViewBook, setQuickViewBook] = useState<any>(null);
  const showCardWishlist = storefrontDesign?.showCardWishlist !== false;
  const showSaleBadge = storefrontDesign?.showSaleBadge ?? true;
  // Studio › Style › Product cards & grid › Small tags on cards: "pill" draws coming soon, pre-order, sale, new and
  // "only a few left" as calm rounded labels in the website's own colours and body font (plan "Starters on a real shop",
  // part 3); the default keeps the small boxes.
  const pillTags = storefrontDesign?.cardTagStyle === "pill";
  const pillTag = (accent: boolean): CSSProperties => ({
    backgroundColor: storefrontDesign?.badgeBgPrimary || "var(--surface, var(--bg-color, #ffffff))",
    color: storefrontDesign?.badgeTextPrimary || (accent ? "var(--accent, #e8402a)" : "var(--text-color, #100f0d)"),
    fontFamily: "var(--body-font, inherit)",
    // A look's card rules (capitals, wide tracking, tiny type) are for its own boxes, not these labels.
    fontSize: 12, textTransform: "none", letterSpacing: 0,
  });
  // The low stock colour is for the card's own background. On a tag colour that hides it, the tag's own words colour stays.
  const lowStockInk: CSSProperties = storefrontDesign?.lowInventoryColor && (contrastRatio(storefrontDesign.lowInventoryColor, storefrontDesign.badgeBgPrimary || "") ?? 21) >= 4.5
    ? { color: storefrontDesign.lowInventoryColor } : {};
  const PILL_TAG = "fm-card-tag fm-card-tag-pill font-semibold leading-tight px-3 py-1.5 rounded-full";
  const showSalePercent = storefrontDesign?.showSalePercent ?? false;
  const showCardHoverPhoto = storefrontDesign?.showCardHoverPhoto === true;
  const showCardSwatches = storefrontDesign?.showCardSwatches === true;
  const showCardFormats = storefrontDesign?.showCardFormats === true;
  const showCardCreator = storefrontDesign?.showCardCreator === true;
  const showCardRating = storefrontDesign?.showCardRating === true;
  const showPreorderBadge = storefrontDesign?.showPreorderBadge ?? true;
  const showComingSoonBadge = storefrontDesign?.showComingSoonBadge ?? true;
  // Rounded tags read in sentence case ("Sale"); the small boxes keep capitals.
  const saleBadgeLabel = storefrontDesign?.saleBadgeLabel || (storefrontDesign?.cardTagStyle === "pill" ? "Sale" : "SALE");
  const showNewBadge = storefrontDesign?.showNewBadge ?? false;
  const newBadgeLabel = storefrontDesign?.newBadgeLabel || "NEW";
  const newBadgeDays = Math.max(1, Math.min(365, storefrontDesign?.newBadgeDays ?? 30));
  // Badges from the shop's own yes-or-no details (Books › edit › More details › Show as a badge).
  const showDetailBadges = storefrontDesign?.showDetailBadges ?? true;
  const showCatalogControls = (storefrontDesign?.showCatalogControls ?? !isReferenceCatalog) || !!urlQuery;
  const filtersBeside = showCatalogControls && filterLayout(storefrontDesign) === "beside";
  const catalogCounts = useMemo(() => {
    if (!showCatalogControls) return undefined;
    return filterCounts(baseFilteredItems, catalogView, { query: searchQuery, inStockOnly, ...appliedFilters(catalogFilters, catalogView, displayRate) });
  }, [showCatalogControls, baseFilteredItems, catalogView, searchQuery, inStockOnly, catalogFilters, displayRate]);
  const catalogPriceBounds = useMemo(() => priceBounds(baseFilteredItems, displayRate), [baseFilteredItems, displayRate]);
  // Style › Catalog page header & filters › shop filter bar (All · categories · In stock), off by default (filterBarOn below).
  // The line under the heading belongs to every-product listing; a category page shows the category's own words.
  // So does the page's heading: a category page is named by its category (Category Header below), never "All gear" above it.
  const namedCategory = onCollectionRoute && !!activeCategory && activeCategory !== "ALL";
  // "Plain words" filters stand on the heading's line everywhere, so there a category page's own name takes that line.
  const categoryOnLine = namedCategory && onCollectionRoute && shopFilterBarWords(storefrontDesign) && !(activeCategory as any)?.imageUrl;
  const catalogTitle = categoryOnLine ? catNameForSEO(activeCategory) : namedCategory ? "" : openShelf && !opening.own ? getCopy(activeDesign, "openingShop") : String(storefrontDesign?.catalogHeading || "").trim();
  const catalogIntro = categoryOnLine ? String(collectionIntro(activeDesign, collectionSlug, activeCategory) || "").trim() : !namedCategory && (!onCollectionRoute || collectionSlug === "all") ? String(storefrontDesign?.catalogIntro || "").trim() : "";
  const filterBarCounts = shopFilterBarCounts(storefrontDesign);
  const filterBarInStock = shopFilterBarInStock(storefrontDesign);
  // Parts with nothing to show stay out (plan "Starters on a real shop", idea 3): with no category to pick, an "All" chip
  // on its own picks nothing, so the chip rows drop it and the filter bar shows only In stock, or nothing.
  const filterBarCategories = shopFilterBarCategories(categories);
  const filterBarOn = showShopFilterBar(storefrontDesign) && (filterBarCategories.length > 0 || filterBarInStock);
  const chipCategories = categories.filter((c: any) => c.showInNav !== false);
  const chipPages = storefrontDesign?.categoryChipsShowPages !== false ? navItems.filter((i) => i.kind === "page") : [];
  

  const shopSectionSpacing = Math.max(24, Math.min(120, storefrontDesign?.sectionSpacing ?? 64));
  const imageAspect = storefrontDesign?.imageAspectRatio || (isReferenceCatalog ? "1:1" : "3:4");
  const imageAspectStyle = aspectRatioValue(imageAspect);
  // The grid shows the phone column count until 1024px (lg), then the desktop count: photos ask for that width.
  // Filters open beside the products take one column of a wide grid's room.
  const roomFor = filtersBeside && besideOpen && storefrontDesktopColumns >= 4 ? storefrontDesktopColumns - 1 : storefrontDesktopColumns;
  // A shop with two or three products shows them large, not beside a hole; a filter's few results keep the usual size.
  const gridColumns = Math.min(roomFor, Math.max(2, fittedColumns(filteredItems.length, roomFor, storefrontDesign?.fitFewProducts !== false && filteredItems.length === publishedBooks.length && !openShelf)));
  const gridSteps = [{ from: 0, cols: storefrontMobileColumns }, { from: 1024, cols: gridColumns }];
  const mobileColsClass = storefrontMobileColumns === 1 ? "grid-cols-1" : storefrontMobileColumns === 3 ? "grid-cols-3" : "grid-cols-2";
  const desktopColsClass =
    gridColumns === 2
      ? "lg:grid-cols-2"
      : gridColumns === 3
      ? "lg:grid-cols-3"
      : gridColumns === 5
      ? "lg:grid-cols-5"
      : gridColumns === 6
      ? "lg:grid-cols-6"
      : "lg:grid-cols-4";

  if (loading) {
    return (
      <BootSplash />
    );
  }

  // A paused or closed plan comes first: no practice order or setting steps past it.
  if (shopBreak) return <MaintenancePage design={activeDesign} onBreak={shopBreak} />;

  // Maintenance mode gate. The owner's practice order (plan 7.6) steps past it in their own browser; the server still
  // keeps checkout closed to everyone else.
  if (settings?.maintenance?.enabled && !practiceHint()) {
    return <MaintenancePage message={settings.maintenance.message} design={activeDesign} />;
  }

  // One storefront shell (Riso header, footer) for every view. "Home" swaps the catalog
  // grid for the Home template's sections; with no Home sections it shows the catalog.
  const homeSections: any[] = heroDesign.sections || heroDesign.homepageSections || activeDesign.homepageSections || [];
  const onHome = !catalogOpen && homeSections.length > 0;
  {
    // The products as the owner arranged them (Studio › Shop page › Products, features/site/shopPieces.ts): each piece is
    // drawn here, where the filters and the bag live, and the section list places the whole part among the page's sections.
    const drawShopProducts = () => {
      const pieces = shopPieces(storefrontDesign);
      const inPreview = inEditorPreview();
      // In Studio's preview each piece can be picked on its own. The wrapper takes no space and shoppers never get it.
      const piece = (id: string, node: ReactNode, key = id): ReactNode =>
        !inPreview || node === null || node === undefined || node === false ? node && <Fragment key={key}>{node}</Fragment>
          : <div key={key} data-fm-block={id} style={{ display: "contents" }}>{node}</div>;
      const titlePiece = pieces.find(p => p.type === "title")!;
      // The category buttons right after the title share its row, as they always have; moved elsewhere they get their own.
      const buttonsWithTitle = !titlePiece.hidden && pieces[pieces.indexOf(titlePiece) + 1]?.type === "categories";
      const categoryName = namedCategory ? catNameForSEO(activeCategory) : "";

      // The shop filter bar (Style › Shop page heading & filters): All · categories · In stock.
      // "Joined" (24 December's words bar has its own rule): one ruled row across the page, with a choice to pick on its right.
      const joined = shopFilterBarJoined(storefrontDesign);
      const barPick = joined && storefrontDesign?.shopFilterBarPick !== false ? wallPick(baseFilteredItems, storefrontDesign?.shopFilterBarPickName, filterSettings) : null;
      const barItems: WallBarItem[] = !joined ? [] : [
        ...(filterBarCategories.length ? [{ name: "ALL", value: "ALL" as any }, ...filterBarCategories.map((c: any) => ({ name: typeof c === "string" ? c : c.name, value: c }))] : []).map((chip: any) => {
          const current = chip.value === "ALL" ? activeCategory === "ALL" : (typeof activeCategory === "string" ? activeCategory : activeCategory?.name) === chip.name;
          return { key: chip.name, label: chip.value === "ALL" ? getCopy(activeDesign, "catalogAllCategories") : chip.name, count: filterBarCounts ? categoryChipCounts[chip.name] ?? 0 : undefined, current,
            onClick: () => { if (!current) ga4FilterUse("category", chip.value === "ALL" ? "all" : chip.name); pickCategory(chip.value); } };
        }),
        ...(filterBarInStock ? [{ key: "in-stock", label: getCopy(activeDesign, "filterInStock"), current: inStockOnly, onClick: () => { ga4FilterUse("in_stock", inStockOnly ? "off" : "on"); setInStockOnly(!inStockOnly); } }] : []),
      ];
      const pickedNow = barPick ? catalogFilters.options?.[barPick.key] ?? [] : [];
      const filterBar = joined ? (barItems.length || barPick) && (
        <WallBar label={getCopy(activeDesign, "filterBarAria")} items={barItems} pick={barPick} picked={pickedNow} target="style:catalog|menus:categories|copy:Search & filters" studioLabel="Shop filter bar"
          onPick={(key) => { ga4FilterUse("option", key); setCatalogFilters((f) => ({ ...f, options: { ...f.options, [barPick!.key]: pickedNow.includes(key) ? [] : [key] } })); }} />
      ) : filterBarOn ? (
      <div role="group" aria-label={getCopy(activeDesign, "filterBarAria")} data-studio-target="style:catalog|menus:categories|copy:Search & filters" data-studio-label="Shop filter bar" className="fm-filter-bar">
        {(filterBarCategories.length ? [{ name: "ALL", value: "ALL" as any }, ...filterBarCategories.map((c: any) => ({ name: typeof c === "string" ? c : c.name, value: c }))] : []).map((chip: any) => {
          const isActive = chip.value === "ALL"
            ? activeCategory === "ALL"
            : (typeof activeCategory === "string" ? activeCategory : activeCategory?.name) === chip.name;
          return (
            <button key={chip.name} type="button" onClick={() => { if (!isActive) ga4FilterUse("category", chip.value === "ALL" ? "all" : chip.name); pickCategory(chip.value); }} aria-pressed={isActive}>
              {chip.value === "ALL" ? getCopy(activeDesign, "catalogAllCategories") : chip.name}
              {filterBarCounts && ` · ${categoryChipCounts[chip.name] ?? 0}`}
            </button>
          );
        })}
        {filterBarInStock && (
          <button type="button" onClick={() => { ga4FilterUse("in_stock", inStockOnly ? "off" : "on"); setInStockOnly(!inStockOnly); }} aria-pressed={inStockOnly}>
            {getCopy(activeDesign, "filterInStock")}
          </button>
        )}
      </div>
      ) : null;

      // Category filter chips
      const chips = storefrontDesign?.showCategoryChips && (chipCategories.length > 0 || chipPages.length > 0) ? (
      <div data-studio-target="menus:categories|style:catalog" data-studio-label="Category chips" className="fm-cat-chips flex gap-2.5 flex-wrap mb-10">
        {(chipCategories.length ? [{ name: "ALL", value: "ALL" as any }, ...chipCategories.map((c: any) => ({ name: typeof c === "string" ? c : c.name, value: c }))] : []).map((chip: any) => {
          const isActive = chip.value === "ALL"
            ? activeCategory === "ALL"
            : (typeof activeCategory === "string" ? activeCategory : activeCategory?.name) === chip.name;
          const count = categoryChipCounts[chip.name] ?? 0;
          return (
            <button
              key={chip.name}
              onClick={() => pickCategory(chip.value)}
              aria-pressed={isActive}
              className={`fm-cat-chip rounded-full border px-4 py-2 ${plainCards ? "" : "text-[11px] uppercase"} font-bold tracking-[0.06em] transition-colors ${
                isActive ? "fm-active border-transparent" : "border-white/10 fm-muted hover:border-white/40"
              }`}
            >
              {chip.value === "ALL" ? getCopy(activeDesign, "catalogAllCategories") : chip.name}
              {storefrontDesign?.categoryChipShowCounts !== false && ` (${count})`}
            </button>
          );
        })}
        {chipPages.map((i: any) => (
          <Link
            key={i.key}
            to={`/page/${i.page.slug}`}
            className={`fm-cat-chip rounded-full border border-white/10 fm-muted hover:border-white/40 px-4 py-2 ${plainCards ? "" : "text-[11px] uppercase"} font-bold tracking-[0.06em] transition-colors`}
          >
            {i.label}
          </Link>
        ))}
      </div>
      ) : null;

      // Heading + count, with the filter bar beside them when the buttons follow the title.
      const headingBar = buttonsWithTitle && !joined ? filterBar : null;
      const heading = (catalogTitle || storefrontDesign?.showCatalogCount || headingBar || catalogIntro) ? (
      <div data-studio-target="style:catalog" data-studio-label="Catalog heading" data-collection-page={categoryOnLine && activeCategory.collection?.id || undefined} className={`fm-catalog-top flex justify-between flex-wrap gap-4 mb-8 ${headingBar ? "items-end" : "items-baseline"}`}>
        {(catalogTitle || storefrontDesign?.showCatalogCount) && (
          <div className="flex items-baseline flex-wrap gap-4">
            {catalogTitle && <h1 className="fm-catalog-heading text-3xl md:text-5xl tracking-tight m-0">{catalogTitle}</h1>}
            {storefrontDesign?.showCatalogCount && (
              <span className="text-xs fm-muted">
                {getCopy(activeDesign, filteredItems.length === 1 ? "catalogCountOne" : "catalogCountMany", { count: filteredItems.length })}
              </span>
            )}
          </div>
        )}
        {/* Style › Shop page heading & filters › "Line under the heading": a sentence about the range (shop page only). */}
        {catalogIntro && <p className="fm-catalog-intro fm-muted m-0 w-full max-w-2xl text-base leading-relaxed md:text-lg">{catalogIntro}</p>}
          {piece("categories", headingBar)}
        </div>
      ) : null;

      // A category page opens with its own name, words and picture.
      // A category's name and words are in the designer's Shop categories; a collection's are in the admin.
      const nameKeptIn = activeCategory?.collection ? "" : "|menus:categories";
      const categoryHeader = (
    <AnimatePresence mode="wait">
      {activeCategory && activeCategory !== "ALL" && (activeCategory.description || activeCategory.imageUrl || onCollectionRoute) && (
        <m.div
          key={activeCategory.id || activeCategory.name}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          {...regionProps("categoryBanner")}
          data-studio-target={regionProps("categoryBanner")["data-studio-target"] + nameKeptIn}
          data-collection-page={activeCategory.collection?.id || undefined}
          className="mb-16 space-y-8"
        >
          {activeCategory.imageUrl && (
            <div {...regionProps("categoryBannerImage")} className="aspect-[21/9] w-full rounded-2xl overflow-hidden border border-white/10 shadow-2xl">
              <img loading="lazy" src={activeCategory.imageUrl} decoding="async" className="w-full h-full object-cover" alt={activeCategory.name} />
            </div>
          )}
          <div className="max-w-3xl">
            {storefrontDesign?.showCollectionBreadcrumbs === true && (() => {
              // Style › Show or hide whole features › Breadcrumbs above a shop category: Home / Parent / Category.
              const parentId = parentOf(activeCategory, categories);
              const parent = parentId ? categories.find((c: any) => c?.id === parentId) : null;
              const sep = getCopy(activeDesign, "breadcrumbSeparator");
              const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
              return (
                <nav aria-label={getCopy(activeDesign, "breadcrumbAria")} data-studio-target="style:elements|copy:Collection & wishlist pages" data-studio-label="Category breadcrumb"
                  className="fm-collection-crumb flex flex-wrap items-center gap-2 mb-3 text-[11px] uppercase tracking-[0.16em] fm-muted">
                  <Link to="/" className="hover:underline">{getCopy(activeDesign, "breadcrumbHome")}</Link>
                  {parent?.name && <>{sep && <span aria-hidden="true">{sep}</span>}<Link to={`/collections/${slug(parent.name)}`} className="hover:underline">{parent.name}</Link></>}
                  {sep && <span aria-hidden="true">{sep}</span>}
                  <span aria-current="page">{activeCategory.name}</span>
                </nav>
              );
            })()}
            {/* On /collections/<slug> the category name is the page's single <h1> (in the prerendered HTML too). */}
            {onCollectionRoute ? (
              <h1 {...regionProps("categoryBannerTitle")} data-studio-target={regionProps("categoryBannerTitle")["data-studio-target"] + nameKeptIn} className="fm-catalog-heading text-3xl md:text-5xl font-bold tracking-tighter mb-4 uppercase">
                {activeCategory.name}
              </h1>
            ) : (
              <h2 {...regionProps("categoryBannerTitle")} data-studio-target={regionProps("categoryBannerTitle")["data-studio-target"] + nameKeptIn} className="fm-catalog-heading text-3xl md:text-5xl font-bold tracking-tighter mb-4 uppercase">
                {activeCategory.name}
              </h2>
            )}
            {(() => {
              const intro = onCollectionRoute ? collectionIntro(activeDesign, collectionSlug, activeCategory) : activeCategory.description;
              return intro ? (
                <p {...regionProps("categoryBannerText")} data-studio-target={regionProps("categoryBannerText")["data-studio-target"] + nameKeptIn} className="text-sm md:text-base text-white/60 leading-relaxed font-medium">
                  {intro}
                </p>
              ) : null;
            })()}
          </div>
        </m.div>
      )}
    </AnimatePresence>
      );

      const controls: CatalogControlsProps = {
        query: searchQuery, setQuery: setSearchQuery, sort, setSort, inStockOnly, setInStockOnly, resultCount: filteredItems.length, design: storefrontDesign,
        filters: catalogFilters, setFilters: setCatalogFilters, availableFormats: catalogView.availableFormats, showPrice: catalogView.showPrice,
        hasSale: catalogView.hasSale, optionFilters: catalogView.optionFilters, rows: catalogView.rows, counts: catalogCounts,
        // Prices are typed and shown in the shopper's currency; formatPrice takes the shop's.
        priceBounds: catalogPriceBounds, formatPrice: (amount) => formatPrice(amount / (displayRate || 1)), besideOpen, setBesideOpen,
      };
      const signUpBelow = !storefrontDesign?.hideNewsletter && (footerSignup(storefrontDesign) || (!onHome && regionVisible(storefrontDesign, "newsletterPanel")));
      const clearFilters = () => { setSearchQuery(""); setInStockOnly(false); setCatalogFilters(EMPTY_FILTERS); };

      // The wall: its cells in order. The page's words count as one while there are products to stand among.
      const wallName = categoryName || catalogTitle || getCopy(activeDesign, "navShopLabel");
      const wallNote = namedCategory ? String((onCollectionRoute ? collectionIntro(activeDesign, collectionSlug, activeCategory) : (activeCategory as any)?.description) || "").trim() : catalogIntro;
      const wallWords = onWall && shopWallWords(storefrontDesign) && !titlePiece.hidden && shownItems.length > 0 && !(namedCategory && (activeCategory as any)?.imageUrl);
      const wallAt = wallWordsAt(shownItems.length, storefrontDesign?.shopWallWordsAfter);
      const photoAt = gridPhotoFrom ? SHOP_PHOTO_AFTER : -1;
      const wall = onWall ? wallCells(shownItems.length + (wallWords ? 1 : 0) + (gridPhotoFrom ? 1 : 0), shopWallLarge(storefrontDesign) && !(wallWords && wallAt === 0), storefrontDesktopColumns, storefrontMobileColumns) : null;
      const cellOf = (index: number) => wall?.[index + (wallWords && index >= wallAt ? 1 : 0) + (photoAt >= 0 && index >= photoAt ? 1 : 0)];
      const wordsCell = wallWords ? (
        <WallWords as="h1" title={wallName} note={wallNote} cell={wall![wallAt + (photoAt >= 0 && wallAt > photoAt ? 1 : 0)]}
          attrs={{ "data-studio-target": namedCategory ? `style:catalog${nameKeptIn}` : "style:catalog", "data-studio-label": "Name of the page", "data-collection-page": activeCategory?.collection?.id || undefined }} />
      ) : null;
      const gridPhoto = gridPhotoFrom ? <ShopGridPhoto design={gridPhotoFrom} cell={wall ? wallCellStyle(wall[photoAt + (wallWords && wallAt <= photoAt ? 1 : 0)]) : undefined} /> : null;

      const draw = (p: ShopPiece): ReactNode => {
        switch (p.type) {
          case "title":
            // Hidden or left empty, the page still has a main heading for screen readers and search.
            if (p.hidden) return <h1 key={p.id} className="sr-only">{categoryName || catalogTitle || getCopy(activeDesign, "navShopLabel")}</h1>;
            // On the wall the page's name can stand in a cell of its own, among the products.
            if (wallWords) return buttonsWithTitle ? <Fragment key={p.id}>{piece("categories", <>{filterBar && (joined ? filterBar : <div className="fm-wall-loose">{filterBar}</div>)}{chips}</>, "chips")}</Fragment> : null;
            return (
              <Fragment key={p.id}>
                {collectionSlug === "all" && !catalogTitle && !namedCategory && <h1 className="sr-only">{getCopy(activeDesign, "navShopLabel")}</h1>}
                {piece(p.id, heading, "heading")}
                {onHalves && !categoryOnLine && piece(p.id, categoryHeader, "category")}
                {buttonsWithTitle && piece("categories", joined ? <>{filterBar}{chips}</> : chips, "chips")}
                {!onHalves && !categoryOnLine && piece(p.id, categoryHeader, "category")}
              </Fragment>
            );
          case "categories":
            return buttonsWithTitle ? null : piece(p.id, (filterBar || chips) && <>{filterBar && <div className={joined ? undefined : "mb-8"}>{filterBar}</div>}{chips}</>);
          case "filter":
            return piece(p.id, showCatalogControls && !openShelf && <CatalogControls {...controls} />);
          case "cards": {
            const cards = piece(p.id, <>
              {filteredItems.length === 0 && openShelf ? null : filteredItems.length === 0 && !loadError && !filtersActive(catalogFilters, searchQuery, inStockOnly, catalogView) ? (
                // Nothing was put here yet, so no filter is to blame.
                <div {...regionProps("catalogEmptyMessage")} data-shop-soon="" className="fm-shop-soon">
                  <p className="fm-shop-soon-title">{getCopy(storefrontDesign, "catalogSoon")}</p>
                  {signUpBelow && getCopy(storefrontDesign, "catalogSoonLine") && <p className="fm-muted">{getCopy(storefrontDesign, "catalogSoonLine")}</p>}
                </div>
              ) : filteredItems.length === 0 && (
                <p {...regionProps("catalogEmptyMessage")} className="py-20 text-center text-[10px] tracking-[0.4em] text-white/60 uppercase">
                  {getCopy(storefrontDesign, "catalogEmpty")}
                </p>
              )}
              {filteredItems.length === 0 && showCatalogControls && filtersActive(catalogFilters, searchQuery, inStockOnly, catalogView) && (
                <p className="-mt-12 pb-20 text-center">
                  <button type="button" onClick={clearFilters} data-studio-target="copy:Search & filters" data-studio-label="Clear filters button" className="min-h-11 px-4 text-sm underline underline-offset-4 hover:opacity-70">{getCopy(storefrontDesign, "filterClear")}</button>
                </p>
              )}

              <div data-ga-list={activeCategory && activeCategory !== "ALL" && catNameForSEO(activeCategory) ? `Shop · ${catNameForSEO(activeCategory)}` : "Shop"} data-studio-target="style:products|style:catalogLayout|copy:Catalog & empty states" data-studio-label="Product grid" data-shop-layout={shopPageLayout(storefrontDesign) || undefined} data-photos={onRows ? rowPhotos(storefrontDesign) : undefined} data-whole={plainCards && storefrontImageFit === "object-contain" ? "" : undefined} className={onWall ? (shownItems.length ? "fm-shop-grid fm-wall" : "") : onRows ? "fm-shop-grid fm-rows" : `fm-shop-grid grid ${mobileColsClass} ${desktopColsClass}`} style={onWall ? { "--wall-cols": storefrontDesktopColumns } as CSSProperties : onBand ? { gap: 0, "--band-cols": storefrontDesktopColumns, "--band-cols-phone": storefrontMobileColumns } as CSSProperties : onRows ? rowVars(storefrontDesign, shownItems.map((i: any) => i.title)) : shopPageLayout(storefrontDesign) === "ruled" || onLine ? { gap: 0 } : pageGridOn(storefrontDesign) ? undefined : { gap: storefrontGridGap, rowGap: Math.min(isReferenceCatalog ? Math.max(40, storefrontGridGap * 3) : shopSectionSpacing, storefrontGridGap * 1.5) }}>
                {wallAt === 0 && wordsCell}
                {shownItems.map((item: any, index: number) => {
                  const slug = getBookSlug(item);
                  const stock = item.stockLevel ?? 999;
                  // Coming soon books often have no stock yet: they get their own badge, never "Sold out".
                  const isComingSoon = comingSoonActive(item);
                  const isOutOfStock = !isComingSoon && stock === 0;
                  const isLowStock = stock > 0 && stock !== 999 && stock <= designNumber(activeDesign, "lowStockCardThreshold", 5);
                  // A book sold in editions shows its cheapest edition and never a SALE badge (formatBookPrice does the same).
                  const onSale = showsSale(item);
                  const displayPrice = cardDisplayPrice(item);
                  const isNewArrival = (() => {
                    if (!item.createdAt) return false;
                    const created = new Date(item.createdAt).getTime();
                    if (Number.isNaN(created)) return false;
                    return (Date.now() - created) <= newBadgeDays * 86_400_000;
                  })();
                  const wished = isWished(item.id);
                  return (
                    <Fragment key={item.id || index}>
                    {index === wallAt && index > 0 && wordsCell}
                    {gridPhoto && index === SHOP_PHOTO_AFTER && gridPhoto}
                    <m.article
                      initial={skipEntrance || edgeToEdge ? false : (storefrontDesign?.enableAnimations ?? true) ? { opacity: 0, y: 30 } : { opacity: 1, y: 0 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={(storefrontDesign?.enableAnimations ?? true)
                        // Stagger only the first rows: deep in a big catalog, cards must not sit invisible for seconds.
                        ? { duration: 0.8, delay: Math.min(index, 12) * 0.05, ease: [0.22, 1, 0.36, 1] }
                        : { duration: 0 }
                      }
                      // CSS transitions skip opacity/transform, which the entrance animation drives every frame.
                      {...wrappedAttrs(item)}
                      className={`fm-card group relative min-w-0 transition-[translate,background-color,border-color,box-shadow] duration-500 ${storefrontDesign?.productHoverEffect === "lift" ? "hover:-translate-y-2" : ""} ${cardStyle === "card" ? "fm-surface border border-white/10 p-3" : ""}`}
                      style={onWall ? wallCellStyle(cellOf(index)) : onBand ? bandVars(productColour(activeDesign, item), storefrontDesign) : cardStyle === "card" ? { borderRadius: storefrontCardRadius } : undefined}
                      data-out={plainCards && (isOutOfStock || isComingSoon) ? "" : undefined}
                      data-half-at={onHalves ? index : undefined}
                      data-large={onWall && index === 0 && (cellOf(0)?.phone === 2 || (cellOf(0)?.down ?? 1) > 1) && shopWallLarge(storefrontDesign) ? "" : undefined}
                      // Sizes, colours or other choices on this product: the starter walk opens its quick view (starterScreens.ts).
                      data-choices={Array.isArray(item.options) && item.options.length > 0 ? "true" : undefined}
                    >
                      {showCardWishlist && !isWrapped(item) && (
                      <button
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleWish(item.id); }}
                        aria-label={getCopy(activeDesign, wished ? "wishlistRemoveAria" : "wishlistAddAria")}
                        className={`absolute top-3 right-3 z-10 w-9 h-9 max-md:before:absolute max-md:before:-inset-1.5 max-md:before:content-[''] rounded-full backdrop-blur-md flex items-center justify-center transition-colors ${
                          wished
                            ? "fm-favorite-active border"
                            : "bg-black/40 text-white/70 border border-white/10 hover:text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"
                        }`}
                      >
                        <Heart size={13} fill={wished ? "currentColor" : "none"} />
                      </button>
                      )}
                      <ShopCardLink to={isWrapped(item) ? "" : productHref(slug)}>
                        <div data-no-photo={item.photos?.[0]?.url ? undefined : ""} className={`relative fm-surface fm-photo-frame mb-4 overflow-hidden ${isReferenceCatalog || cardStyle === "minimal" ? "" : "border border-white/5 shadow-2xl"}`} style={edgeToEdge ? undefined : { borderRadius: storefrontCardRadius, aspectRatio: imageAspectStyle }}>
                          <SkeletonImage
                            src={item.photos?.[0]?.url || placeholderImage(activeDesign, item)}
                            {...photoSrcSet(item.photos?.[0], gridPhotoSizes(gridSteps, { photo: item.photos?.[0], frame: imageAspect, cover: storefrontImageFit === "object-cover" }))}
                            alt={item.title}
                            priority={index < 2 ? "high" : index < 4 ? "eager" : undefined}
                            className={`w-full h-full ${storefrontImageFit} transition-transform duration-700 ease-out ${storefrontDesign?.productHoverEffect === "zoom" ? "group-hover:scale-110" : ""}`}
                            style={framingStyle(item.photos?.[0], { x: catalogImageFocalX, y: catalogImageFocalY })}
                            frameStyle={isOutOfStock && showSoldOutBadge ? soldOutPhotoStyle(storefrontDesign) : undefined}
                          />
                          <PhotoToneDefs photo={item.photos?.[0]} />
                          {showCardHoverPhoto && !(isOutOfStock && showSoldOutBadge) && (() => {
                            const second = cardHoverPhoto(item);
                            return second ? (
                              <CardHoverPhoto
                                photo={second}
                                sizes={gridPhotoSizes(gridSteps, { photo: second, frame: imageAspect, cover: storefrontImageFit === "object-cover" })}
                                className={`${storefrontImageFit} transition-[opacity,scale,transform] duration-700 ease-out ${storefrontDesign?.productHoverEffect === "zoom" ? "group-hover:scale-110" : ""}`}
                                focal={{ x: catalogImageFocalX, y: catalogImageFocalY }}
                              />
                            ) : null;
                          })()}
                          {isOutOfStock && showSoldOutBadge && !plainCards && <SoldOutBadge design={storefrontDesign} label={soldOutLabel} />}
                          {/* Status ribbons */}
                          <div className="absolute top-3 left-3 flex flex-col items-start gap-1.5" style={isOutOfStock && showSoldOutBadge ? { top: soldOutCornerRoom(storefrontDesign) || undefined } : undefined}>
                            {isComingSoon && showComingSoonBadge && !onLine && !onHalves && (
                              <span
                                data-studio-target="style:labels|copy:Product page"
                                data-studio-label="Coming soon badge"
                                style={pillTags ? pillTag(true) : { backgroundColor: storefrontDesign?.badgeBgPrimary || "var(--accent, #e8402a)", color: storefrontDesign?.badgeTextPrimary || "var(--on-accent, #100f0d)" }}
                                className={pillTags ? `fm-coming-soon-badge ${PILL_TAG}` : "fm-coming-soon-badge text-[8px] font-bold tracking-widest px-2 py-1 uppercase border border-white/10 rounded-sm"}
                              >
                                {getCopy(activeDesign, "comingSoonBadge")}
                              </span>
                            )}
                            {!isOutOfStock && !isComingSoon && showPreorderBadge && preorderActive(item) && (
                              <span
                                data-studio-target="style:labels|copy:Product page"
                                data-studio-label="Pre-order badge"
                                style={pillTags ? pillTag(true) : { backgroundColor: storefrontDesign?.badgeBgPrimary || "var(--accent, #e8402a)", color: storefrontDesign?.badgeTextPrimary || "var(--on-accent, #100f0d)" }}
                                className={pillTags ? `fm-preorder-badge ${PILL_TAG}` : "fm-preorder-badge text-[8px] font-bold tracking-widest px-2 py-1 uppercase border border-white/10 rounded-sm"}
                              >
                                {getCopy(activeDesign, "preorderBadge")}
                              </span>
                            )}
                            {!isOutOfStock && onSale && showSaleBadge && (
                              <span 
                                style={pillTags ? pillTag(true) : { backgroundColor: storefrontDesign?.badgeBgPrimary || "rgb(244 63 94 / 0.9)", color: storefrontDesign?.badgeTextPrimary || "#ffffff" }}
                                className={pillTags ? PILL_TAG : "text-[8px] font-bold tracking-widest px-2 py-1 uppercase border border-white/10 rounded-sm"}
                              >
                                {(() => { const pct = showSalePercent ? salePercentOff(item) : 0; return pct ? getCopy(activeDesign, "saleBadgePercent", { label: saleBadgeLabel, percent: pct }) : saleBadgeLabel; })()}
                              </span>
                            )}
                            {!isOutOfStock && isNewArrival && showNewBadge && (
                              <span 
                                style={pillTags ? pillTag(false) : { backgroundColor: storefrontDesign?.badgeBgPrimary || "rgb(16 185 129 / 0.9)", color: storefrontDesign?.badgeTextPrimary || "#000000" }}
                                className={pillTags ? PILL_TAG : "text-[8px] font-bold tracking-widest px-2 py-1 uppercase border border-white/10 rounded-sm"}
                              >
                                {newBadgeLabel}
                              </span>
                            )}
                            {showDetailBadges && fieldBadges(fieldDefs, item).map((b) => (
                              <span
                                key={b.key}
                                data-detail-badge={b.key}
                                data-studio-target="style:labels"
                                data-studio-label="Badge from your own detail"
                                style={pillTags ? pillTag(false) : { backgroundColor: storefrontDesign?.badgeBgPrimary || "var(--accent, #e8402a)", color: storefrontDesign?.badgeTextPrimary || "var(--on-accent, #100f0d)" }}
                                className={pillTags ? `fm-detail-badge ${PILL_TAG}` : "fm-detail-badge text-[8px] font-bold tracking-widest px-2 py-1 uppercase border border-white/10 rounded-sm"}
                              >
                                {b.label}
                              </span>
                            ))}
                            {!isOutOfStock && !isComingSoon && isLowStock && pillTags && (
                              <span style={{ ...pillTag(false), ...lowStockInk }} className={PILL_TAG}>
                                {getCopy(activeDesign, "onlyLeft", { count: stock })}
                              </span>
                            )}
                            {!isOutOfStock && !isComingSoon && isLowStock && !pillTags && (
                              <span 
                                style={{ 
                                  color: storefrontDesign?.lowInventoryColor || "#f59e0b",
                                  borderColor: `${storefrontDesign?.lowInventoryColor || "#f59e0b"}40`,
                                  backgroundColor: `${storefrontDesign?.lowInventoryColor || "#f59e0b"}15`
                                }}
                                className="flex items-center gap-1 border backdrop-blur-md text-[8px] tracking-widest px-2 py-1 uppercase rounded-full"
                              >
                                <Zap size={9} /> {getCopy(activeDesign, "onlyLeft", { count: stock })}
                              </span>
                            )}
                          </div>
                          {/* Hover overlay — show "VIEW" instead of add directly (not beside the round +, which already adds) */}
                          {!(showQuickAdd && quickAddRound) && <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-6">
                            <span
                              style={{
                                backgroundColor: storefrontButtonStyle === "solid" ? cardButton.bg : openFace(storefrontDesign),
                                color: storefrontButtonStyle === "solid" ? cardButton.text : cardButton.bg,
                                border: storefrontButtonStyle !== "solid" ? openEdge(storefrontDesign, cardButton.bg) : "none",
                                borderRadius: storefrontButtonRadius,
                              }}
                              className={`w-full py-3 text-[10px] tracking-[0.2em] font-bold text-center transform translate-y-4 group-hover:translate-y-0 transition-all duration-300 store-btn-primary ${storefrontButtonShadow ? "shadow-xl" : ""} ${storefrontButtonUppercase ? "uppercase" : ""}`}
                            >
                              {isOutOfStock ? soldOutLabel : isComingSoon ? getCopy(activeDesign, "comingSoonBadge") : storefrontCtaText}
                            </span>
                          </div>}
                        </div>
                        <div
                          data-studio-target="style:products"
                          data-studio-label="Card title & price"
                          className={cardRuleWidth > 0 ? "pt-3" : ""}
                          style={cardRuleWidth > 0 ? { borderTop: `${cardRuleWidth}px solid rgba(var(--fg-rgb), 0.85)` } : undefined}
                        >
                          <div className="fm-card-meta flex items-start justify-between gap-3">
                            <h3
                              className={`fm-card-title ${isReferenceCatalog ? "text-lg md:text-xl font-black tracking-tight" : "text-sm tracking-wider font-medium"} leading-tight min-w-0 break-words`}
                              style={{ color: storefrontDesign?.productTitleColor || storefrontText, textTransform: storefrontTitleTransform }}
                            >
                              {item.title}
                            </h3>
                            {displayPrice > 0 && (
                              <span
                                translate="no"
                                className={`fm-card-price-wrap shrink-0 flex flex-col items-end leading-none font-mono tabular-nums ${priceOnHover ? "opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100" : ""}`}
                                style={{ color: storefrontDesign?.productPriceColor || storefrontText }}
                              >
                                <span
                                  className={`fm-card-price ${priceTagBoxed ? "fm-card-price-tag px-2 py-1" : ""} text-sm md:text-base font-bold whitespace-nowrap`}
                                  style={priceTagBoxed ? { border: "2px solid currentColor" } : undefined}
                                >
                                  {formatBookPrice(item)}
                                </span>
                                {onSale && (
                                  <span className={`fm-card-price-old line-through opacity-50 ${onBand || onRows || onLine || onHalves ? "" : "mt-1 text-[10px]"}`}>{formatBookPrice(item, true)}</span>
                                )}
                              </span>
                            )}
                          </div>
                          <CardLines design={storefrontDesign} product={item} />
                          {plainCards && (isOutOfStock || isComingSoon) && <span className="fm-card-price-wrap fm-row-note">{isComingSoon ? getCopy(activeDesign, "comingSoonBadge") : soldOutLabel}</span>}
                          {showCardCreator && (() => {
                            const credit = cardCreator(item);
                            return credit ? (
                              <p className="fm-card-creator mt-1.5 text-xs leading-snug text-white/70 break-words">
                                <span className="sr-only">{getCopy(activeDesign, "cardCreatorLead")} </span>
                                {credit}
                              </p>
                            ) : null;
                          })()}
                          {showCardRating && item.id && (
                            <CardRatingStars
                              bookId={item.id}
                              label={r => getCopy(activeDesign, "cardRatingLabel", { average: r.average, count: r.count })}
                              countText={r => getCopy(activeDesign, "cardRatingCount", { average: r.average, count: r.count })}
                            />
                          )}
                          {showCardFormats && (() => {
                            const formats = cardFormats(item);
                            return formats.length ? (
                              <p className="fm-card-formats mt-2 font-mono text-[10px] uppercase tracking-[0.2em] text-white/50">
                                <span className="sr-only">{getCopy(activeDesign, "cardFormatsLead")} </span>
                                {formats.map(key => getCopy(activeDesign, "filterFormat_" + key)).join(" · ")}
                              </p>
                            ) : null;
                          })()}
                          {showCollectionMeta && (
                            <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.2em] text-white/50">
                              {item.genres?.[0] || item.categories?.[0] || getCopy(activeDesign, "categoryFallback")}
                            </p>
                          )}
                          {showCardSwatches && (
                            <CardSwatches product={item} design={activeDesign} centered={storefrontDesign?.cardDesign === "centred"} />
                          )}
                        </div>
                      </ShopCardLink>
                      {showQuickAdd && !isOutOfStock && !isWrapped(item) && (() => {
                        // A book with several editions, extras or a gift-card amount needs a choice first: send it to its page.
                        const needsChoice = (Array.isArray(item.variants) && item.variants.length > 1) || (Array.isArray(item.addOns) && item.addOns.length > 0) || item.productType === "giftCard" || (Array.isArray(item.bundleItems) && item.bundleItems.length > 0);
                        const choice = quickAddChoice(item);
                        if (quickAddRound) {
                          // A round + on the photo's corner (Style › Book cards in the shop grid › Add to bag button style): a
                          // layer the photo's size sits over the card, so the button lands on the photo whatever its shape.
                          if (!needsChoice && !choice.inStock) return null;
                          const roundClass = "fm-card-quickadd-round pointer-events-auto absolute right-3 bottom-3 w-9 h-9 max-md:before:absolute max-md:before:-inset-1.5 max-md:before:content-[''] rounded-full flex items-center justify-center text-lg leading-none transition-[background-color,color] shadow-sm";
                          const roundStyle = onRows ? undefined : { backgroundColor: "var(--bg-color, #ffffff)", color: "rgb(var(--fg-rgb, 17, 17, 17))" };
                          return (
                            <div className="pointer-events-none absolute inset-x-0 top-0 z-[2]" style={{ aspectRatio: imageAspectStyle }}>
                              {needsChoice ? (
                                <Link to={productHref(slug)} data-studio-target="style:products|copy:Product page" data-studio-label="Quick add button" aria-label={`${getCopy(activeDesign, "quickAddChoose")}: ${item.title}`} className={roundClass} style={roundStyle}>
                                  <Plus size={16} aria-hidden="true" />
                                </Link>
                              ) : (
                                <button type="button" data-studio-target="style:products|copy:Product page" data-studio-label="Quick add button" aria-label={getCopy(activeDesign, "sectionQuickAddAria", { title: item.title })} onClick={() => addToCart(item, choice.variant)} className={roundClass} style={roundStyle}>
                                  <Plus size={16} aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          );
                        }
                        const btnClass = "fm-card-quickadd mt-3 w-full min-h-[44px] flex items-center justify-center text-[10px] font-bold tracking-[0.2em] uppercase border border-current hover:opacity-80 transition-opacity";
                        if (needsChoice || !choice.inStock) {
                          return needsChoice ? <Link to={productHref(slug)} data-studio-target="style:products|copy:Product page" data-studio-label="Quick add button" className={btnClass}>{getCopy(activeDesign, "quickAddChoose")}</Link> : null;
                        }
                        return (
                          <button
                            type="button"
                            data-studio-target="style:products|copy:Product page"
                            data-studio-label="Quick add button"
                            onClick={() => addToCart(item, choice.variant)}
                            className={btnClass}
                          >
                            {getCopy(activeDesign, "quickAddButton")}
                          </button>
                        );
                      })()}
                      {showQuickView && !isWrapped(item) && (
                        <button
                          type="button"
                          data-studio-target="style:products|copy:Catalog & empty states"
                          data-studio-label="Quick view button"
                          onClick={() => setQuickViewBook(item)}
                          aria-haspopup="dialog"
                          className={`fm-card-quickview w-fit min-h-[44px] flex items-center text-sm underline underline-offset-4 hover:opacity-70 transition-opacity ${storefrontDesign?.cardDesign === "centred" ? "mx-auto" : ""}`}
                        >
                          {getCopy(activeDesign, "quickViewButton")}
                        </button>
                      )}
                    </m.article>
                    </Fragment>
                  );
                })}
                {wallAt > 0 && wallAt === shownItems.length && wordsCell}
              </div>
            </>);
            // Always the same wrapper, so opening and closing the filters never draws the products again.
            return filtersBeside ? (
              <div key="beside" className={besideOpen ? "lg:grid lg:grid-cols-[270px_minmax(0,1fr)] lg:items-start lg:gap-10" : undefined}>
                <aside id={FILTER_PANEL_ID} hidden={!besideOpen} aria-label={getCopy(storefrontDesign, "filterDrawerTitle")} className="max-lg:hidden">{roomBeside && piece("filter", <CatalogControls {...controls} part="panel" />, "panel")}</aside>
                <div className="min-w-0">{cards}</div>
              </div>
            ) : cards;
          }
          case "more":
            return piece(p.id, hasMoreBooks && (
              <div ref={showMoreRef} {...regionProps("catalogShowMore")} data-studio-target="style:catalog|copy:Catalog & empty states" data-studio-label="Show more books" className="fm-catalog-more mt-12 flex flex-col items-center gap-3">
                <p aria-live="polite" className="text-[10px] tracking-[0.2em] uppercase fm-muted">
                  {getCopy(activeDesign, "catalogShowingCount", { shown: paged, total: filteredItems.length })}
                </p>
                <button
                  type="button"
                  onClick={() => setShownCount(nextShown(filteredItems.length, pageSize, shownCount))}
                  className="min-h-[44px] px-8 py-3 text-[10px] font-bold tracking-[0.2em] uppercase border border-white/30 hover:opacity-80 transition-opacity"
                  style={{ borderRadius: storefrontButtonRadius }}
                >
                  {getCopy(activeDesign, "catalogShowMore")}
                </button>
              </div>
            ));
          default:
            return p.hidden ? null : piece(p.id, <ShopNote piece={p} category={categoryContext.category} preview={inPreview} />);
        }
      };
      // "Half and half": the product under the pointer large on one side, the page's own parts on the other (Halves.tsx).
      return onHalves ? (
        <div className="fm-hv fm-hv-shop" data-side="left" data-alone={shownItems.length ? undefined : ""}>
          <HalfPicture products={shownItems} design={storefrontDesign} colours={activeDesign} lead={typeof activeCategory === "object" ? activeCategory?.imageUrl : undefined} header eager />
          <div className="fm-hv-words">{pieces.map(draw)}</div>
        </div>
      ) : <>{pieces.map(draw)}</>;
    };

    return (
      <div
        data-seo-collection={!loading && onCollectionRoute && routeCategory && (collectionSlug === "all" ? activeCategory === "ALL" : catNameForSEO(activeCategory) === routeCategoryName) ? collectionSlug : undefined} data-fm-store data-studio-target="style:colors|style:type|style:layout" data-studio-label="Page background, colours & fonts"
        className="flex min-h-screen flex-col overflow-x-clip selection:bg-white selection:text-black"
        style={{ fontFamily: `'${resolveTypography(storefrontDesign).body}', sans-serif`, backgroundColor: storefrontBg, color: storefrontText }}
      >
        <TypographyTokens design={storefrontDesign} />
        {storefrontDesign?.customCss && <style>{storefrontDesign.customCss}</style>}
        {/* The shop could not be read and nothing was cached: say so with Retry instead of showing an empty shop. */}
        {loadError && books.length === 0 && (
          <div role="alert" {...regionProps("catalogLoadNotice")} className="flex flex-wrap items-center justify-center gap-4 px-6 py-3 text-center text-[11px] uppercase tracking-[0.2em]" style={{ backgroundColor: storefrontText, color: storefrontBg }}>
            <span>{getCopy(activeDesign, "catalogLoadError")}</span>
            <button type="button" onClick={retry} className="underline underline-offset-4">{getCopy(activeDesign, "catalogRetry")}</button>
          </div>
        )}
        {/* The one storefront header (announcement bar, logo, category bar, icons, phone menu, search). */}
        <StoreHeader
          design={activeDesign}
          pages={pages || []}
          books={books}
          shop={{
            surface: storefrontDesign,
            hero: heroDesign,
            logoDesign: storefrontLogoDesign,
            logoPosition: storefrontLogoPosition,
            categories,
            activeCategory,
            onPickCategory: pickCategory,
            showCatalog: catalogOpen,
            announcement: settings?.announcements?.[0]?.message,
            siteName: settings?.info?.name,
          }}
        />

        <PageHeadingFallback
          watch={`${onHome}|${collectionSlug || ""}`}
          text={collectionSlug === "all" ? getCopy(activeDesign, "seoAllTitle") : onCollectionRoute ? routeCategoryName : settings?.info?.name || getCopy(activeDesign, "siteName")}
        />
        {onHome ? (
          <main className="relative w-auto flex-1 overflow-hidden">
            <SectionList
              sections={homeSections}
              colorSchemes={heroDesign.colorSchemes?.length > 0 ? heroDesign.colorSchemes : activeDesign.colorSchemes}
              books={books}
              onCtaClick={() => setShowCatalog(true)}
              onProductClick={(book: any) =>
                navigate(productHref((book as any).slug || book.title?.toLowerCase().replace(/[^a-z0-9]+/g, "-")))
              }
              enableAnimations={heroDesign?.enableAnimations ?? true}
              dataSection="homepage"
              sharedBlocks={activeDesign.sharedBlocks || []}
              design={activeDesign}
              opening={opening}
            />
          </main>
        ) : (
        <main data-shop-wall={onWall ? "" : undefined} data-shop-look={onBand || plainCards ? shopPageLayout(storefrontDesign) : undefined} data-coloured={bandHere ? "" : undefined} className="fm-shop-main mx-auto w-full flex-1 px-6 py-12 md:py-20" style={{ ...(onBand || onRows ? bandHeading(storefrontDesign, activeCategory?.name || catalogTitle) : {}), ...(bandHere ? bandVars(bandHere, storefrontDesign) : {}), maxWidth: edgeToEdge ? "none" : isReferenceCatalog ? storefrontHeaderMaxWidth : storefrontMaxWidth }}>
          {/* The shop page's own sections with the products among them (Studio › Shop page) */}
          <ProductPartsContext.Provider value={{ ShopMainSection: drawShopProducts() }}>
          <SectionPageContext.Provider value={categoryContext}>
            <TemplateSections design={activeDesign} templateId={onCollectionRoute ? categoryTemplateSurface(activeDesign, categories.find((c: any) => c?.id && c.id === activeCategory?.id) || activeCategory, previewTemplate()) : "storefront"} shopPage={onCollectionRoute && collectionSlug !== "all" ? "category" : "shop"} books={books} />
          </SectionPageContext.Provider>
          </ProductPartsContext.Provider>
          {quickViewBook && <QuickView book={quickViewBook} design={activeDesign} onClose={() => setQuickViewBook(null)} />}
        </main>
        )}

        <GlobalSections
          design={activeDesign}
          books={books}
          onCtaClick={() => setShowCatalog(true)}
          onProductClick={(book: any) =>
            navigate(productHref((book as any).slug || book.title?.toLowerCase().replace(/[^a-z0-9]+/g, "-")))
          }
        />
        {!onHome && !activeDesign?.hideRecentlyViewed && <RecentlyViewedRow />}
        {!onHome && !activeDesign?.hideNewsletter && !footerSignup(storefrontDesign) && <NewsletterBox design={settings?.design} />}
        <StoreFooter settings={{ ...settings, design: storefrontDesign }} pages={pages} />
        {(storefrontDesign?.showPoweredBy ?? false) && (
          <p data-studio-target="copy:Header|style:footer" data-studio-label="Powered-by line" className="text-center pb-8 text-[9px] tracking-[0.3em] uppercase opacity-50">{getCopy(activeDesign, "poweredBy")}</p>
        )}

      </div>
    );
  }

}
